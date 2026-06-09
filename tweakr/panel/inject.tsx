// Host-page injection for the Tweakr panel.
// Runs in the host DOM and mounts an isolated <iframe> that loads the panel app.
// No React, no Tailwind, no shadcn — pure DOM + inline styles + one scoped
// <style> tag so we never leak anything into the host page. Every rule is
// namespaced under #tweakr-host-root, so it cannot reach host elements.

const ROOT_ID = 'tweakr-host-root';
const STYLE_ID = 'tweakr-host-style';
const PANEL_URL = '/tweakr/panel-app/index.html';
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

// Scoped styling for the floating trigger. Hover / press / open states live
// here as real CSS so the interactions feel native instead of JS-jittery.
const HOST_CSS = `
#${ROOT_ID} .tweakr-trigger {
  position: fixed;
  bottom: 18px;
  right: 18px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 13px 0 11px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 9999px;
  background: rgba(28, 28, 30, 0.66);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  backdrop-filter: blur(20px) saturate(180%);
  color: #f5f5f7;
  font: 590 12.5px/1 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif;
  letter-spacing: -0.01em;
  cursor: pointer;
  pointer-events: auto;
  box-shadow:
    0 8px 24px -6px rgba(0, 0, 0, 0.5),
    0 1px 2px rgba(0, 0, 0, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  transition:
    transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1),
    background 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease;
  -webkit-font-smoothing: antialiased;
}
#${ROOT_ID} .tweakr-trigger svg {
  width: 15px;
  height: 15px;
  stroke: #22d3ee;
  transition: stroke 0.18s ease;
}
#${ROOT_ID} .tweakr-trigger:hover {
  background: rgba(42, 42, 46, 0.78);
  transform: translateY(-1px);
  box-shadow:
    0 14px 32px -8px rgba(0, 0, 0, 0.6),
    0 1px 2px rgba(0, 0, 0, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
}
#${ROOT_ID} .tweakr-trigger:active {
  transform: translateY(0) scale(0.97);
}
#${ROOT_ID} .tweakr-trigger[aria-pressed="true"] {
  border-color: rgba(34, 211, 238, 0.55);
  box-shadow:
    0 8px 24px -6px rgba(0, 0, 0, 0.5),
    0 0 0 1px rgba(34, 211, 238, 0.25),
    0 0 20px -2px rgba(34, 211, 238, 0.45);
}
#${ROOT_ID} .tweakr-trigger[aria-pressed="true"] svg {
  stroke: #67e8f9;
}
#${ROOT_ID} .tweakr-panel {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 384px;
  max-width: 92vw;
  pointer-events: none;
  opacity: 0;
  transform: translateX(105%);
  border-left: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: -16px 0 50px -12px rgba(0, 0, 0, 0.55);
  transition:
    transform 0.3s cubic-bezier(0.32, 0.72, 0, 1),
    opacity 0.24s ease;
  will-change: transform;
}
#${ROOT_ID} .tweakr-panel[data-open="true"] {
  opacity: 1;
  transform: translateX(0);
  pointer-events: auto;
}
@media (prefers-reduced-motion: reduce) {
  #${ROOT_ID} .tweakr-trigger,
  #${ROOT_ID} .tweakr-panel {
    transition: none;
  }
}
`;

// The classic "sliders" glyph — instantly reads as "controls / fine-tuning".
const TRIGGER_SVG = `
<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <line x1="21" y1="4" x2="14" y2="4"/><line x1="10" y1="4" x2="3" y2="4"/>
  <line x1="21" y1="12" x2="12" y2="12"/><line x1="8" y1="12" x2="3" y2="12"/>
  <line x1="21" y1="20" x2="16" y2="20"/><line x1="12" y1="20" x2="3" y2="20"/>
  <line x1="14" y1="2" x2="14" y2="6"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="16" y1="18" x2="16" y2="22"/>
</svg>`;

function isOpen(): boolean {
  return refs?.wrapper.dataset.open === 'true';
}

function setOpen(open: boolean): void {
  if (!refs) return;
  refs.wrapper.dataset.open = String(open);
  refs.button.setAttribute('aria-pressed', String(open));
}

function onMessage(ev: MessageEvent): void {
  if (ev.origin !== window.location.origin) return;
  const data = ev.data as { type?: unknown; owner?: unknown } | null;
  if (!data || typeof data !== 'object') return;
  const type = data.type;
  if (type === 'tweakr-close') {
    setOpen(false);
    return;
  }
  if (type === 'tweakr-inspect-on') {
    if (inspectOn) return;
    inspectOn = true;
    loadInspect().then((mod) => {
      if (!inspectOn) return;
      mod.startInspect({
        onPick: (owner: string) => {
          const win = refs?.iframe.contentWindow;
          if (!win) return;
          win.postMessage(
            { type: 'tweakr-inspect-pick', owner },
            window.location.origin
          );
        },
      });
    });
    return;
  }
  if (type === 'tweakr-inspect-off') {
    if (!inspectOn) return;
    inspectOn = false;
    if (inspectModulePromise) {
      inspectModulePromise.then((mod) => mod.stopInspect());
    }
    return;
  }
  if (type === 'tweakr-locate' && typeof data.owner === 'string') {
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
  document.getElementById(STYLE_ID)?.remove();
  refs = null;
  mounted = false;
}

export function mountPanel(): void {
  if (mounted) return;
  if (document.getElementById(ROOT_ID)) {
    mounted = true;
    return;
  }

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = HOST_CSS;
    document.head.appendChild(style);
  }

  const root = document.createElement('div');
  root.id = ROOT_ID;
  root.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:${Z}`;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tweakr-trigger';
  button.innerHTML = `${TRIGGER_SVG}<span>Tweakr</span>`;
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', 'Toggle Tweakr panel');
  button.addEventListener('click', () => setOpen(!isOpen()));

  const wrapper = document.createElement('div');
  wrapper.className = 'tweakr-panel';
  wrapper.dataset.open = 'false';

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
