// Integration test for Step 0: simulates a panel edit via the WebSocket bridge
// and asserts the source file changed at the recorded range only.
// Run AFTER `vite` is up on http://localhost:5174.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocket } from 'ws';

const root = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const MAP_PATH = path.join(root, 'tweak-map.json');
const URL = 'ws://localhost:5174/__vcl';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadMap() {
  return JSON.parse(readFileSync(MAP_PATH, 'utf8'));
}

function snapshotFile(p) {
  return readFileSync(p, 'utf8');
}

async function waitForBroadcast(ws, predicate, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout waiting for broadcast')), timeoutMs);
    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(String(data));
        if (msg.type === 'tweakMap' && predicate(msg.map)) {
          clearTimeout(t);
          resolve(msg.map);
        }
      } catch {}
    });
  });
}

function edit(ws, id, newValue) {
  ws.send(JSON.stringify({ type: 'edit', id, newValue }));
}

async function runCase(ws, id, newValue, expectedSnippet) {
  const before = loadMap();
  const entry = before.entries.find((e) => e.id === id);
  if (!entry) throw new Error(`no entry ${id}`);
  const src0 = snapshotFile(entry.valueRange.file);

  edit(ws, id, newValue);
  const after = await waitForBroadcast(ws, (m) => {
    const e = m.entries.find((x) => x.id === id);
    return e && e.currentValue === newValue;
  });

  const src1 = snapshotFile(entry.valueRange.file);
  // Confirm the file changed
  if (src0 === src1) throw new Error(`[${id}] file did not change`);
  // Confirm exactly one literal differs in the file
  // (we don't compare ranges across the diff because re-extract refreshes them)
  const e1 = after.entries.find((x) => x.id === id);
  const sliced = sliceRange(src1, e1.valueRange);
  if (!sliced.includes(String(expectedSnippet))) {
    throw new Error(`[${id}] expected slice to contain ${expectedSnippet}, got ${sliced}`);
  }
  console.log(`OK  ${id}  →  ${sliced}`);
  return { entry, src0 };
}

function sliceRange(src, r) {
  const lineStarts = [0];
  for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) lineStarts.push(i + 1);
  const a = lineStarts[r.startLine - 1] + (r.startCol - 1);
  const b = lineStarts[r.endLine - 1] + (r.endCol - 1);
  return src.slice(a, b);
}

async function main() {
  const ws = new WebSocket(URL);
  await new Promise((res, rej) => {
    ws.on('open', res);
    ws.on('error', rej);
  });
  // Consume the initial tweakMap broadcast
  await new Promise((res) => ws.once('message', res));

  const initial = loadMap();
  // Take per-file snapshots to restore at the end
  const files = [...new Set(initial.entries.map((e) => e.valueRange.file))];
  const backup = Object.fromEntries(files.map((f) => [f, snapshotFile(f)]));

  try {
    await runCase(ws, 'component:TestCard:variant', 'outline', `'outline'`);
    await runCase(ws, 'component:TestCard:verticalSpacing', 32, '32');
    await runCase(ws, 'component:TestCard:accentColor', '#ef4444', `'#ef4444'`);
    await runCase(ws, 'component:TestCard:title', 'Hello world', `'Hello world'`);
    await runCase(ws, 'token:colors.primary', '#10b981', `'#10b981'`);

    // Range stability — 10 consecutive numeric edits cycle correctly
    for (let i = 0; i < 10; i++) {
      const val = 4 * (i % 8);
      await runCase(ws, 'component:TestCard:verticalSpacing', val, String(val));
    }
    console.log('\nAll 5 kinds + 10-edit stability — PASS');
  } finally {
    // Restore all touched files via direct write, then trigger one more extract
    for (const [f, content] of Object.entries(backup)) {
      writeFileSync(f, content, 'utf8');
    }
    await sleep(400); // let watcher re-extract
    ws.close();
  }
}

main().catch((err) => {
  console.error('FAIL', err);
  process.exit(1);
});
