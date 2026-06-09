// Host-side inspect runtime: hover -> accent frame + label, click -> onPick(owner).
// Pure DOM, inline styles only. No React, no Tailwind.
// Tracks elements with `data-tweakr-owner` attribute (injected by Slot E1).

// Cyan — matches the panel's --primary so inspect feels part of Tweakr.
const ACCENT = 'oklch(0.73 0.14 208)';
const ACCENT_INK = 'oklch(0.2 0 0)';
const Z = '2147483646';
const SELECTOR = '[data-tweakr-owner]';
const PANEL_ROOT_ID = 'tweakr-host-root';

interface State {
  frame: HTMLDivElement;
  label: HTMLDivElement;
  target: HTMLElement | null;
  owner: string | null;
  rafPending: boolean;
  lastEvent: { x: number; y: number } | null;
  prevCursor: string;
  onPick: (owner: string) => void;
  onMove: (ev: MouseEvent) => void;
  onScroll: () => void;
  onResize: () => void;
  onClick: (ev: MouseEvent) => void;
}

let state: State | null = null;
let flashEl: HTMLDivElement | null = null;
let flashTimer: number | null = null;

function isInsidePanel(el: Element | null): boolean {
  if (!el) return false;
  const root = document.getElementById(PANEL_ROOT_ID);
  return !!root && root.contains(el);
}

function hide(s: State): void {
  s.frame.style.display = 'none';
  s.label.style.display = 'none';
  s.target = null;
  s.owner = null;
}

function positionFor(s: State, el: HTMLElement, owner: string): void {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) {
    hide(s);
    return;
  }
  s.frame.style.display = 'block';
  s.frame.style.left = `${r.left}px`;
  s.frame.style.top = `${r.top}px`;
  s.frame.style.width = `${r.width}px`;
  s.frame.style.height = `${r.height}px`;

  s.label.textContent = `≡ ${owner}`;
  s.label.style.display = 'block';
  const labelH = s.label.offsetHeight || 14;
  const above = r.top - labelH - 2;
  if (above >= 0) {
    s.label.style.top = `${above}px`;
    s.label.style.borderRadius = '3px 3px 3px 0';
  } else {
    s.label.style.top = `${r.top}px`;
    s.label.style.borderRadius = '0 3px 3px 3px';
  }
  s.label.style.left = `${r.left}px`;
}

function updateFromPoint(s: State, x: number, y: number): void {
  // Temporarily hide frame so it doesn't shadow elementFromPoint.
  const prevDisp = s.frame.style.display;
  s.frame.style.display = 'none';
  const hit = document.elementFromPoint(x, y);
  s.frame.style.display = prevDisp;

  if (!hit || isInsidePanel(hit)) return hide(s);
  const owned = (hit as Element).closest(SELECTOR) as HTMLElement | null;
  if (!owned) return hide(s);
  const owner = owned.getAttribute('data-tweakr-owner');
  if (!owner) return hide(s);
  s.target = owned;
  s.owner = owner;
  positionFor(s, owned, owner);
}

function schedule(s: State): void {
  if (s.rafPending) return;
  s.rafPending = true;
  requestAnimationFrame(() => {
    s.rafPending = false;
    if (!state) return;
    const ev = s.lastEvent;
    if (ev) updateFromPoint(s, ev.x, ev.y);
  });
}

export function startInspect(opts: { onPick: (owner: string) => void }): void {
  if (state) return;

  const frame = document.createElement('div');
  frame.setAttribute('data-tweakr-inspect', 'frame');
  frame.style.cssText =
    `position:fixed;left:0;top:0;width:0;height:0;` +
    `border:1.5px solid ${ACCENT};box-sizing:border-box;` +
    `box-shadow:0 0 0 1px rgba(6,182,212,.18),0 4px 16px -4px rgba(6,182,212,.35);` +
    `border-radius:2px;` +
    `pointer-events:auto;z-index:${Z};display:none;background:rgba(6,182,212,.06);`;

  const label = document.createElement('div');
  label.setAttribute('data-tweakr-inspect', 'label');
  label.style.cssText =
    `position:fixed;left:0;top:0;background:${ACCENT};color:${ACCENT_INK};` +
    `font:600 10px/1 -apple-system,BlinkMacSystemFont,ui-sans-serif,system-ui;` +
    `padding:3px 7px;letter-spacing:-0.01em;` +
    `border-radius:4px 4px 4px 0;white-space:nowrap;` +
    `box-shadow:0 2px 6px -1px rgba(0,0,0,.3);pointer-events:none;` +
    `z-index:${Z};display:none;`;

  document.body.appendChild(frame);
  document.body.appendChild(label);

  const prevCursor = document.documentElement.style.cursor;
  document.documentElement.style.cursor = 'crosshair';

  const s: State = {
    frame, label, target: null, owner: null,
    rafPending: false, lastEvent: null, prevCursor,
    onPick: opts.onPick,
    onMove: () => {}, onScroll: () => {}, onResize: () => {}, onClick: () => {},
  };

  s.onMove = (ev: MouseEvent) => {
    s.lastEvent = { x: ev.clientX, y: ev.clientY };
    schedule(s);
  };
  s.onScroll = () => { if (s.target && s.owner) positionFor(s, s.target, s.owner); };
  s.onResize = () => { if (s.target && s.owner) positionFor(s, s.target, s.owner); };
  s.onClick = (ev: MouseEvent) => {
    if (!s.owner) return;
    ev.stopPropagation();
    ev.preventDefault();
    s.onPick(s.owner);
  };

  document.addEventListener('mousemove', s.onMove, true);
  document.addEventListener('scroll', s.onScroll, true);
  window.addEventListener('resize', s.onResize, true);
  frame.addEventListener('click', s.onClick, true);
  frame.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation();
    ev.preventDefault();
  }, true);

  state = s;
}

export function stopInspect(): void {
  const s = state;
  if (!s) return;
  document.removeEventListener('mousemove', s.onMove, true);
  document.removeEventListener('scroll', s.onScroll, true);
  window.removeEventListener('resize', s.onResize, true);
  s.frame.remove();
  s.label.remove();
  document.documentElement.style.cursor = s.prevCursor;
  state = null;
}

export function locate(owner: string): void {
  const el = document.querySelector(
    `[data-tweakr-owner="${CSS.escape(owner)}"]`
  ) as HTMLElement | null;
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });

  if (flashEl) { flashEl.remove(); flashEl = null; }
  if (flashTimer !== null) { clearTimeout(flashTimer); flashTimer = null; }

  const flash = document.createElement('div');
  const r = el.getBoundingClientRect();
  flash.style.cssText =
    `position:fixed;left:${r.left}px;top:${r.top}px;` +
    `width:${r.width}px;height:${r.height}px;` +
    `border:2px solid ${ACCENT};border-radius:3px;box-sizing:border-box;` +
    `box-shadow:0 0 0 1px rgba(6,182,212,.2),0 0 24px -2px rgba(6,182,212,.5);` +
    `pointer-events:none;z-index:${Z};background:rgba(6,182,212,.07);` +
    `opacity:1;transition:opacity 1100ms ease-out;`;
  document.body.appendChild(flash);
  flashEl = flash;

  requestAnimationFrame(() => { if (flashEl === flash) flash.style.opacity = '0'; });
  flashTimer = window.setTimeout(() => {
    if (flashEl === flash) { flash.remove(); flashEl = null; }
    flashTimer = null;
  }, 900);
}
