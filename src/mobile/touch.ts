import { MOBILE } from './device.ts';

/**
 * Touch controls for games written for a pad, or for a keyboard and mouse. A thumb stick that starts wherever the left
 * thumb lands, buttons, and (for the games with a free camera) the right side of the screen to look round. What the
 * thumbs do comes out as a standard gamepad through navigator.getGamepads(), as key events, or both, so a
 * game's own input code reads it like any other device. A real pad, once connected, takes over and these hide.
 */

export interface TouchButton {
  label: string;
  /** centre, in design pixels from the right (or left) edge and from the bottom (or top) one */
  right?: number;
  left?: number;
  bottom?: number;
  top?: number;
  size?: number;
  color?: string;
  /** standard-mapping pad buttons held while it's down */
  pad?: number[];
  /** key code held while it's down */
  key?: string;
  /** called on the way down (true) and up (false) */
  on?: (down: boolean) => void;
  /** dragging from this button also looks round (a fire button) */
  look?: boolean;
  /** shown only when this says so (checked a few times a second) */
  when?: () => boolean;
}

export interface TouchConfig {
  /** 'steer' only goes left and right */
  stick?: 'free' | 'steer';
  /** the stick, −1…1, y down as on a pad; also on the pad's left stick */
  onStick?: (x: number, y: number) => void;
  /** the right side of the screen: pixels dragged */
  onLook?: (dx: number, dy: number) => void;
  buttons: TouchButton[];
  /** is the player driving something right now (not in a menu)? */
  visible: () => boolean;
  /** the game's own "F  Open" line: shown again as a button that presses the key it names (<kbd>F</kbd>) */
  prompt?: () => HTMLElement | null;
  /** stacking, for pages whose HUD has buttons of its own */
  z?: number;
}

const css = `
.njt { position: fixed; inset: 0; pointer-events: none; opacity: 0; visibility: hidden; transition: opacity .18s; font: 800 13px/1 system-ui, sans-serif; color: #fff; -webkit-user-select: none; user-select: none; }
.njt.on { opacity: 1; visibility: visible; }
.njt.on .njt-zone, .njt.on .njt-b { pointer-events: auto; }
.njt * { touch-action: none; -webkit-tap-highlight-color: transparent; }
.njt-zone { position: absolute; bottom: 0; }
.njt-zone.l { left: 0; width: 42%; top: 24%; }
.njt-zone.r { right: 0; width: 58%; top: 14%; }
.njt-stick { position: absolute; width: calc(116px * var(--k)); height: calc(116px * var(--k)); margin: calc(-58px * var(--k)) 0 0 calc(-58px * var(--k)); box-sizing: border-box; border: 2px solid #ffffff4a; border-radius: 50%; background: #0a0d1433; pointer-events: none; opacity: .55; }
.njt-stick.x { height: calc(64px * var(--k)); margin-top: calc(-32px * var(--k)); border-radius: 99px; width: calc(150px * var(--k)); margin-left: calc(-75px * var(--k)); }
.njt-stick.held { opacity: 1; }
.njt-stick i { position: absolute; left: 50%; top: 50%; width: calc(50px * var(--k)); height: calc(50px * var(--k)); margin: calc(-25px * var(--k)) 0 0 calc(-25px * var(--k)); border-radius: 50%; background: #ffffffd0; box-shadow: 0 2px 10px #0007; }
.njt-b { position: absolute; display: grid; place-items: center; box-sizing: border-box; padding: 0; border: 1.5px solid #ffffff55; border-radius: 50%; background: var(--c, #0a0d14); background: color-mix(in srgb, var(--c, #0a0d14) 58%, transparent); color: #fff; text-shadow: 0 1px 3px #000a; letter-spacing: .02em; }
.njt-b.down { background: var(--c, #0a0d14); border-color: #fff; transform: scale(.94); }
.njt-b[hidden], .njt-prompt:empty { display: none; }
.njt-prompt { position: absolute; left: 50%; bottom: calc(14px + env(safe-area-inset-bottom)); transform: translateX(-50%); display: flex; gap: 14px; align-items: center; max-width: 44vw; padding: 13px 18px; box-sizing: border-box; border: 1.5px solid #ffffff55; border-radius: 16px; background: #0a0d14c4; font-size: 14px; line-height: 1.25; }
.njt.on .njt-prompt.key { pointer-events: auto; }
.njt-prompt.down { background: #0a0d14; border-color: #fff; }
.njt-prompt kbd { display: inline-block; min-width: 1em; margin-right: 5px; padding: 3px 7px; border-radius: 6px; background: #fff; color: #0a0d14; font: inherit; text-align: center; }
`;

const RADIUS = 48;
/** the stick, and the buttons held, of the controls on screen */
const pad = { on: false, axes: [0, 0, 0, 0], held: new Set<number>(), t: 0 };
let buzzed = 0;
const actuator = {
  type: 'dual-rumble',
  effects: ['dual-rumble'],
  // (a phone's motor is on or off: only the real knocks reach it, and not in a stream)
  playEffect(_: string, o: { duration?: number; strongMagnitude?: number }) {
    const now = performance.now();
    if ((o.strongMagnitude ?? 0) > 0.55 && now - buzzed > 220) {
      buzzed = now;
      navigator.vibrate?.(Math.min(40, o.duration ?? 20));
    }
    return Promise.resolve('complete');
  },
  reset: () => Promise.resolve('complete'),
};

function virtualPad(): Gamepad {
  return {
    id: 'NJ Touch',
    index: 0,
    connected: true,
    mapping: 'standard',
    timestamp: pad.t,
    axes: pad.axes.slice(),
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pad.held.has(i), touched: pad.held.has(i), value: pad.held.has(i) ? 1 : 0 })),
    vibrationActuator: actuator,
  } as unknown as Gamepad;
}

const nativePads = navigator.getGamepads?.bind(navigator);
const realPad = () => !!nativePads && Array.from(nativePads()).some((p) => p?.connected);
let patched = false;
function patchPads() {
  if (patched) return;
  patched = true;
  navigator.getGamepads = () => (realPad() ? nativePads!() : pad.on ? [virtualPad()] : []);
}

/**
 * Phones have no pointer lock, and the shooters pause without it: on touch the "lock" is just whether the game has the
 * controls, given when it asks and taken back by exitPointerLock or by leaving the app.
 */
export function touchPointerLock() {
  if (!MOBILE) return;
  let el: Element | null = null;
  const set = (e: Element | null) => {
    if (el === e) return;
    el = e;
    queueMicrotask(() => document.dispatchEvent(new Event('pointerlockchange')));
  };
  Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => el });
  Element.prototype.requestPointerLock = function (this: Element) {
    set(this);
    return Promise.resolve();
  } as typeof Element.prototype.requestPointerLock;
  document.exitPointerLock = () => set(null);
  document.addEventListener('visibilitychange', () => document.hidden && set(null));
}

const send = (code: string, down: boolean) => {
  // (dispatched where the browser would: at the focused element, bubbling up to window)
  (document.body ?? window).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true, cancelable: true }));
};

/** a key pressed and let go, for on-screen buttons that stand in for one */
export function tapKey(code: string) {
  send(code, true);
  setTimeout(() => send(code, false), 60);
}

export function touchControls(cfg: TouchConfig) {
  if (!MOBILE) return;
  patchPads();
  const st = document.createElement('style');
  st.textContent = css;
  document.head.append(st);
  const root = document.createElement('div');
  root.className = 'njt';
  root.style.zIndex = String(cfg.z ?? 30);
  root.setAttribute('aria-label', 'Controles por toque');
  document.body.append(root);

  let k = 1;
  const size = () => {
    k = Math.max(0.78, Math.min(1.45, Math.min(innerHeight / 400, innerWidth / 760)));
    root.style.setProperty('--k', String(k));
  };
  size();
  addEventListener('resize', size);

  // ---- the stick
  let stickId = -1;
  let ox = 0;
  let oy = 0;
  let stick: HTMLElement | null = null;
  let knob: HTMLElement | null = null;
  const setStick = (x: number, y: number) => {
    pad.axes[0] = x;
    pad.axes[1] = y;
    pad.t = performance.now();
    cfg.onStick?.(x, y);
    if (knob) knob.style.transform = `translate(${x * RADIUS * k}px, ${y * RADIUS * k}px)`;
  };
  const rest = () => {
    stickId = -1;
    if (!stick) return;
    stick.classList.remove('held');
    stick.style.left = `calc(${96 * k}px + env(safe-area-inset-left))`;
    stick.style.top = `calc(100% - ${92 * k}px - env(safe-area-inset-bottom))`;
    setStick(0, 0);
  };
  if (cfg.stick) {
    const steer = cfg.stick === 'steer';
    const zone = document.createElement('div');
    zone.className = 'njt-zone l';
    root.append(zone);
    stick = document.createElement('div');
    stick.className = 'njt-stick' + (steer ? ' x' : '');
    knob = document.createElement('i');
    stick.append(knob);
    root.append(stick);
    addEventListener('resize', rest);
    const move = (e: PointerEvent) => {
      const R = RADIUS * k;
      let x = (e.clientX - ox) / R;
      let y = steer ? 0 : (e.clientY - oy) / R;
      const l = Math.hypot(x, y);
      if (l > 1) {
        x /= l;
        y /= l;
        // the base follows a thumb that wanders past the edge, so turning back answers at once
        ox = e.clientX - x * R;
        if (!steer) oy = e.clientY - y * R;
        stick!.style.left = ox + 'px';
        stick!.style.top = oy + 'px';
      }
      setStick(x, y);
    };
    zone.addEventListener('pointerdown', (e) => {
      if (stickId >= 0) return;
      stickId = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      ox = e.clientX;
      oy = e.clientY;
      stick!.style.left = ox + 'px';
      stick!.style.top = oy + 'px';
      stick!.classList.add('held');
      setStick(0, 0);
    });
    zone.addEventListener('pointermove', (e) => e.pointerId === stickId && move(e));
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(ev, (e) => e.pointerId === stickId && rest());
  }

  // ---- looking round
  const looks = new Map<number, [number, number]>();
  const look = (e: PointerEvent) => {
    const p = looks.get(e.pointerId);
    if (!p) return;
    cfg.onLook?.(e.clientX - p[0], e.clientY - p[1]);
    p[0] = e.clientX;
    p[1] = e.clientY;
  };
  if (cfg.onLook) {
    const zone = document.createElement('div');
    zone.className = 'njt-zone r';
    root.append(zone);
    zone.addEventListener('pointerdown', (e) => {
      zone.setPointerCapture(e.pointerId);
      looks.set(e.pointerId, [e.clientX, e.clientY]);
    });
    zone.addEventListener('pointermove', look);
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(ev, (e) => looks.delete(e.pointerId));
  }

  // ---- the buttons
  interface Live { b: TouchButton; el: HTMLButtonElement; by: Set<number> }
  const live: Live[] = [];
  /** which button each finger is on: sliding from one to the next changes over without lifting (gas to brake) */
  const finger = new Map<number, Live>();
  const syncPad = () => {
    pad.held.clear();
    for (const l of live) if (l.by.size) for (const n of l.b.pad ?? []) pad.held.add(n);
    pad.t = performance.now();
  };
  const press = (l: Live, id: number) => {
    finger.set(id, l);
    l.by.add(id);
    if (l.by.size > 1) return;
    l.el.classList.add('down');
    syncPad();
    if (l.b.key) send(l.b.key, true);
    l.b.on?.(true);
    navigator.vibrate?.(8);
  };
  const release = (id: number) => {
    const l = finger.get(id);
    if (!l) return;
    finger.delete(id);
    l.by.delete(id);
    if (l.by.size) return;
    l.el.classList.remove('down');
    syncPad();
    if (l.b.key) send(l.b.key, false);
    l.b.on?.(false);
  };
  for (const b of cfg.buttons) {
    const el = document.createElement('button');
    el.className = 'njt-b';
    el.textContent = b.label;
    el.tabIndex = -1;
    const s = b.size ?? 56;
    el.style.width = el.style.height = `calc(${s}px * var(--k))`;
    el.style.fontSize = `calc(${Math.min(15, (s * 1.25) / Math.max(3.4, b.label.length))}px * var(--k))`;
    if (b.color) el.style.setProperty('--c', b.color);
    for (const side of ['left', 'right', 'top', 'bottom'] as const)
      if (b[side] !== undefined) el.style[side] = `calc(${b[side]! - s / 2}px * var(--k) + env(safe-area-inset-${side}))`;
    root.append(el);
    const l: Live = { b, el, by: new Set() };
    live.push(l);
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      press(l, e.pointerId);
      if (b.look) looks.set(e.pointerId, [e.clientX, e.clientY]);
    });
    el.addEventListener('pointermove', (e) => {
      if (b.look) return look(e);
      if (!finger.has(e.pointerId)) return;
      const over = live.find((o) => !o.b.look && !o.el.hidden && (r => Math.hypot(e.clientX - (r.left + r.right) / 2, e.clientY - (r.top + r.bottom) / 2) < r.width / 2)(o.el.getBoundingClientRect()));
      if (over && over !== finger.get(e.pointerId)) {
        release(e.pointerId);
        press(over, e.pointerId);
      }
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      el.addEventListener(ev, (e) => {
        release(e.pointerId);
        looks.delete(e.pointerId);
      });
  }
  // ---- the prompt
  const chip = document.createElement('div');
  chip.className = 'njt-prompt';
  let chipKey = '';
  let chipHtml = '';
  if (cfg.prompt) {
    root.append(chip);
    chip.addEventListener('pointerdown', (e) => {
      if (chipKey) return;
      // the key touched, or the first one the line names
      const over = (e.target as HTMLElement).closest('kbd') ?? (e.target as HTMLElement).querySelector('kbd') ?? chip.querySelector('kbd');
      const name = over?.textContent?.trim() ?? '';
      if (name === 'LMB') return cfg.buttons.find((b) => b.look)?.on?.(true);
      chipKey = /^[A-Z]$/.test(name) ? 'Key' + name : /^\d$/.test(name) ? 'Digit' + name : name;
      if (!chipKey) return;
      chip.setPointerCapture(e.pointerId);
      chip.classList.add('down');
      send(chipKey, true);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) chip.addEventListener(ev, () => dropChip());
  }
  const dropChip = () => {
    if (chipKey) send(chipKey, false);
    chipKey = '';
    chip.classList.remove('down');
    cfg.buttons.find((b) => b.look)?.on?.(false);
  };
  // (no mouse events made up from the touches, no long-press menu)
  root.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  addEventListener('touchstart', (e) => {
    if (pad.on && e.target instanceof HTMLCanvasElement) e.preventDefault();
  }, { passive: false });
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  const letGo = () => {
    for (const id of [...finger.keys()]) release(id);
    looks.clear();
    dropChip();
    rest();
  };
  const check = () => {
    const on = cfg.visible() && !document.hidden && !realPad();
    if (on !== pad.on) {
      pad.on = on;
      root.classList.toggle('on', on);
      if (!on) letGo();
    }
    if (on && cfg.prompt) {
      const p = cfg.prompt();
      const html = p ? p.innerHTML : '';
      if (html !== chipHtml) {
        chip.innerHTML = chipHtml = html;
        chip.classList.toggle('key', !!chip.querySelector('kbd'));
      }
    }
    if (on)
      for (const l of live)
        if (l.b.when) {
          const hide = !l.b.when();
          if (hide !== l.el.hidden) {
            l.el.hidden = hide;
            if (hide) for (const id of [...l.by]) release(id);
          }
        }
  };
  rest();
  check();
  setInterval(check, 120);
  addEventListener('blur', letGo);
}

/** two fingers on a canvas as the mouse wheel (for the games that zoom with it); true while they are down */
export function pinchZoom(canvas: HTMLElement): () => boolean {
  if (!MOBILE) return () => false;
  const pts = new Map<number, [number, number]>();
  let was = 0;
  const dist = () => {
    const [a, b] = [...pts.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  // (on window, in the capture phase: before the game's own handlers, which ask whether a pinch is on)
  addEventListener('pointerdown', (e) => {
    if (e.target !== canvas || e.pointerType !== 'touch') return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) was = dist();
  }, true);
  addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size !== 2) return;
    const d = dist();
    const a = [...pts.values()];
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: Math.log(was / Math.max(1, d)) * 830, clientX: (a[0][0] + a[1][0]) / 2, clientY: (a[0][1] + a[1][1]) / 2, bubbles: true, cancelable: true }));
    was = d;
  }, true);
  const up = (e: PointerEvent) => {
    // (after the game's own pointerup, so the last finger of a pinch isn't taken for a tap)
    if (pts.delete(e.pointerId) && pts.size === 1) tail = true;
    if (!pts.size) setTimeout(() => (tail = false));
  };
  let tail = false;
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', up, true);
  return () => pts.size > 1 || tail;
}
