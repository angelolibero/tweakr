import fs from 'node:fs';
import path from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';
import type { EditMessage, TweakEntry, TweakMap } from '../shared/types';
import { extractComponent } from './extractComponent';
import { extractTokens } from './extractTokens';
import { injectOwnerMarker } from './injectMarker';

interface Bridge {
  setMap(map: TweakMap): void;
  broadcast(map: TweakMap): void;
  onEdit(handler: (msg: EditMessage) => void | Promise<void>): void;
}

const COMPONENTS_REL = 'src/components';
const TOKENS_REL = 'src/index.css';
const MAP_REL = 'tweak-map.json';

function listTsxFiles(dir: string, root?: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.tsx'));
  // Sort by import order in App.tsx so the panel matches the page layout.
  if (root) {
    const appPath = path.join(root, 'src/App.tsx');
    if (fs.existsSync(appPath)) {
      const src = fs.readFileSync(appPath, 'utf8');
      const orderMap = new Map<string, number>();
      const re = /from\s+['"]\.\/components\/([^'"]+)['"]/g;
      let m: RegExpExecArray | null;
      let i = 0;
      while ((m = re.exec(src)) !== null) {
        orderMap.set(m[1] + '.tsx', i++);
      }
      files.sort((a, b) => (orderMap.get(a) ?? 999) - (orderMap.get(b) ?? 999));
    }
  }
  return files.map((f) => path.join(dir, f));
}

export function visualControlLayer(): Plugin {
  let root = process.cwd();

  return {
    name: 'visual-control-layer',
    // Run before @vitejs/plugin-react's JSX transform so we mark JSX while it's
    // still TSX source — the React plugin will then compile our marked elements.
    enforce: 'pre',
    // Dev-only: the marker is for inspect mode in the browser; production
    // builds should ship clean HTML without these data attributes.
    apply: 'serve',
    configResolved(config) {
      root = config.root || process.cwd();
    },
    transform(code, id, options) {
      // Skip SSR and non-source contexts; only mutate browser-bound code.
      if (options?.ssr) return null;
      if (!id.endsWith('.tsx')) return null;
      // Strip query strings (e.g. `?import`) before path comparison.
      const cleanId = id.split('?')[0];
      if (cleanId.includes('/node_modules/')) return null;
      const compDir = path.join(root, COMPONENTS_REL) + path.sep;
      if (!cleanId.startsWith(compDir)) return null;
      const transformed = injectOwnerMarker(cleanId, code);
      if (transformed == null) return null;
      return { code: transformed, map: null };
    },
    async configureServer(server: ViteDevServer) {
      // Lazy-load sibling modules; they're built by another agent in parallel.
      const { createBridge } = (await import('../bridge/devMiddleware')) as {
        createBridge: (server: ViteDevServer) => Bridge;
      };
      const { writeTweak } = (await import('../bridge/writer')) as {
        writeTweak: (
          entry: TweakEntry,
          newValue: string | number | boolean,
          subKey?: string,
        ) => Promise<void> | void;
      };

      const bridge = createBridge(server);
      let current: TweakMap = { version: 1, generatedAt: new Date().toISOString(), entries: [] };

      const refresh = async (): Promise<void> => {
        const entries: TweakEntry[] = [];
        const compDir = path.join(root, COMPONENTS_REL);
        for (const file of listTsxFiles(compDir, root)) {
          const src = fs.readFileSync(file, 'utf8');
          entries.push(...extractComponent(file, src));
        }
        const tokensFile = path.join(root, TOKENS_REL);
        if (fs.existsSync(tokensFile)) {
          const src = fs.readFileSync(tokensFile, 'utf8');
          entries.push(...extractTokens(tokensFile, src));
        }
        current = { version: 1, generatedAt: new Date().toISOString(), entries };
        fs.writeFileSync(path.join(root, MAP_REL), JSON.stringify(current, null, 2) + '\n', 'utf8');
        bridge.setMap(current);
        bridge.broadcast(current);
      };

      await refresh();

      bridge.onEdit(async (msg) => {
        const entry = current.entries.find((e) => e.id === msg.id);
        if (!entry) {
          // eslint-disable-next-line no-console
          console.warn(
            `[vcl] edit for unknown id: ${msg.id}${msg.subKey ? ` (subKey: ${msg.subKey})` : ''}`,
          );
          return;
        }
        try {
          await writeTweak(entry, msg.newValue, msg.subKey);
          await refresh();
        } catch (err) {
          // eslint-disable-next-line no-console
          console.error(
            `[vcl] writeTweak failed for id=${msg.id}${msg.subKey ? ` subKey=${msg.subKey}` : ''}:`,
            err,
          );
        }
      });

      server.watcher.on('change', (file) => {
        const abs = path.resolve(file);
        const compAbs = path.join(root, COMPONENTS_REL);
        const tokensAbs = path.join(root, TOKENS_REL);
        if (abs === tokensAbs || (abs.startsWith(compAbs + path.sep) && abs.endsWith('.tsx'))) {
          void refresh();
        }
      });
    },
  };
}
