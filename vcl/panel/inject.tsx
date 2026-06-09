// Host-page injection for the Visual Control panel.
// Runs in the host DOM and mounts an isolated <iframe> that loads the panel app.
// No React, no Tailwind, no shadcn — pure DOM + inline styles to avoid leaking
// any styles or libraries into the host page.

const ROOT_ID = 'vcl-host-root';
const PANEL_URL = '/vcl/panel-app/index.html';
const Z = '2147483647';

let mounted = false;
let inspectOn = false;

type InspectModule = typeof import('./inspect-host');
let inspectModulePromise: Promise<InspectModule> | null = null;

function loadInspect(): Promise<InspectModule> {
  if (!inspectModulePromise) {
    inspectModulePromise = import('./inspect-host');
  }
  return inspectModulePromise;
}

interface PanelRefs {
  root: HTMLDivElement;
  button: HTMLButtonElement;
  wrapper: HTMLDivElement;
  iframe: HTMLIFrameElement;
}

let refs: PanelRefs | null = null;

function isOpen(): boolean {
  return refs?.wrapper.style.display === 'block';
}

function setOpen(open: boolean): void {
  if (!refs) return;
  refs.wrapper.style.display = open ? 'block' : 'none';
  refs.button.setAttribute('aria-pressed', String(open));
}

function onMessage(ev: MessageEvent): void {
  if (ev.origin !== window.location.origin) return;
  const data = ev.data as { type?: unknown; owner?: unknown } | null;
  if (!data || typeof data !== 'object') return;
  const type = data.type;
  if (type === 'vcl-close') {
    setOpen(false);
    return;
  }
  if (type === 'vcl-inspect-on') {
    if (inspectOn) return;
    inspectOn = true;
    loadInspect().then((mod) => {
      if (!inspectOn) return;
      mod.startInspect({
        onPick: (owner: string) => {
          const win = refs?.iframe.contentWindow;
          if (!win) return;
          win.postMessage(
            { type: 'vcl-inspect-pick', owner },
            window.location.origin
          );
        },
      });
    });
    return;
  }
  if (type === 'vcl-inspect-off') {
    if (!inspectOn) return;
    inspectOn = false;
    if (inspectModulePromise) {
      inspectModulePromise.then((mod) => mod.stopInspect());
    }
    return;
  }
  if (type === 'vcl-locate' && typeof data.owner === 'string') {
    const owner = data.owner;
    loadInspect().then((mod) => mod.locate(owner));
    return;
  }
}

function onKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && isOpen()) setOpen(false);
}

function cleanup(): void {
  if (!refs) return;
  window.removeEventListener('message', onMessage);
  window.removeEventListener('keydown', onKeydown);
  if (inspectOn && inspectModulePromise) {
    inspectModulePromise.then((mod) => mod.stopInspect());
  }
  inspectOn = false;
  refs.root.remove();
  refs = null;
  mounted = false;
}

export function mountPanel(): void {
  if (mounted) return;
  if (document.getElementById(ROOT_ID)) {
    mounted = true;
    return;
  }

  const root = document.createElement('div');
  root.id = ROOT_ID;
  root.style.cssText =
    `position:fixed;inset:0;pointer-events:none;z-index:${Z}`;

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Tweakr';
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', 'Toggle Tweakr panel');
  button.style.cssText =
    'position:fixed;bottom:16px;right:16px;height:28px;padding:0 10px;' +
    'background:#fff;color:#000;border:1px solid #999;border-radius:6px;' +
    'font:11px system-ui,-apple-system,sans-serif;cursor:pointer;' +
    'box-shadow:0 1px 3px rgba(0,0,0,.15);pointer-events:auto';
  button.addEventListener('mouseenter', () => {
    button.style.background = '#f2f2f2';
  });
  button.addEventListener('mouseleave', () => {
    button.style.background = '#fff';
  });
  button.addEventListener('click', () => setOpen(!isOpen()));

  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'position:fixed;top:0;right:0;bottom:0;width:360px;' +
    'pointer-events:auto;box-shadow:-8px 0 24px rgba(0,0,0,.18);display:none';

  const iframe = document.createElement('iframe');
  iframe.src = PANEL_URL;
  iframe.title = 'Tweakr';
  iframe.style.cssText =
    'width:100%;height:100%;border:0;background:transparent;display:block';

  wrapper.appendChild(iframe);
  root.appendChild(button);
  root.appendChild(wrapper);
  document.body.appendChild(root);

  refs = { root, button, wrapper, iframe };
  mounted = true;

  window.addEventListener('message', onMessage);
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('beforeunload', cleanup, { once: true });
}
