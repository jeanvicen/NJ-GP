import type { Material, Texture, WebGLRenderer } from 'three';

/**
 * One answer, for every game, to "is this a phone or a tablet?", and what a phone's GPU is asked
 * to carry. A tab that takes several hundred MB of textures is closed by iOS and Android, so
 * the sizes here are about staying alive first and frame rate second.
 * `?touch=1` / `?touch=0` forces it either way (tests, hybrids).
 */
const forced = new URLSearchParams(location.search).get('touch');
const ua = navigator.userAgent;
export const MOBILE: boolean =
  forced !== null
    ? forced !== '0'
    : /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
      // (an iPad reports itself as a Mac; it has a touch screen)
      (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

/**
 * A page whose panels were drawn for a computer is laid out that many CSS pixels wide on a phone held sideways, and shrunk
 * to fit by the browser: <meta name="viewport" data-wide="1150" …> (applied by shell.ts).
 */
export const WIDE = Number(document.querySelector<HTMLElement>('meta[name=viewport]')?.dataset.wide ?? 0);
/** the frame rate a phone is being held to (see lean.ts): 60, or an even 30 once it has shown it can't keep 60 */
export const pace = { fps: 60 };

/** the smallest thing drawn on a phone: its radius, as a part of half the picture's height (see lean.ts; a game full of small things raises it) */
export const tiny = { size: 0.014 };

let inShadows = false;
/**
 * Merged stand-ins that are only there for the shadow maps: the picture went through every triangle of them to draw
 * nothing. On a phone their material is there while the shadows are being drawn, and not otherwise.
 */
export function shadowOnly<M extends Material>(m: M): M {
  if (MOBILE) Object.defineProperty(m, 'visible', { get: () => inShadows, set() {}, configurable: true });
  return m;
}
/** the renderer whose shadow pass shadowOnly() goes by */
export function watchShadows(r: WebGLRenderer) {
  if (!MOBILE) return;
  const draw = r.shadowMap.render;
  r.shadowMap.render = function (...a) {
    inShadows = true;
    try {
      draw.apply(this, a);
    } finally {
      inShadows = false;
    }
  };
}

/** CSS pixels there are really there, per CSS pixel of the page: the resolution is counted in the former */
const REAL = MOBILE && WIDE ? Math.min(1, Math.max(screen.width, screen.height) / WIDE) : 1;

/**
 * Cap every image a renderer uploads: three scales down whatever is over `maxTextureSize` as it goes to
 * the GPU (each halving is a quarter of the memory). Data textures are left as they are. Does nothing on a computer.
 */
export function capTextures(r: WebGLRenderer, max: number) {
  if (!MOBILE) return;
  const c = r.capabilities as { maxTextureSize: number; maxCubemapSize: number };
  c.maxTextureSize = Math.min(c.maxTextureSize, max);
  c.maxCubemapSize = Math.min(c.maxCubemapSize, max);
}

/** Send these to the GPU now under a cap of their own (baked light, which a small copy would smear from wall to wall). */
export function uploadAt(r: WebGLRenderer, max: number, list: (Texture | null | undefined)[]) {
  if (!MOBILE) return;
  const c = r.capabilities as { maxTextureSize: number };
  const was = c.maxTextureSize;
  c.maxTextureSize = max;
  for (const t of list) if (t) r.initTexture(t);
  c.maxTextureSize = was;
}

/**
 * The render resolution on a phone (canvas pixels per CSS pixel), following the frame rate: down quickly when it sags,
 * up a step at a time while it holds, and no more climbing for a while after a step that cost frames.
 */
export class PhoneRes {
  readonly max = Math.min(window.devicePixelRatio || 1, 1.5) * REAL;
  ratio: number;
  private t = 0;
  private n = 0;
  private hold = 0;
  private raised = false;
  private readonly min: number;
  constructor(start = 1, min = 0.6) {
    this.min = min * REAL;
    this.ratio = Math.min(this.max, start * REAL);
  }
  /** once a frame, with the unclamped seconds since the last; true when `ratio` has changed */
  tick(dt: number): boolean {
    // (a long gap is a load or a tab coming back, not the GPU)
    if (dt > 0.5 || document.hidden) {
      this.t = this.n = 0;
      return false;
    }
    this.t += dt;
    this.n++;
    if (this.t < 1.5) return false;
    const fps = ((this.n / this.t) * 60) / pace.fps;
    this.hold -= this.t;
    this.t = this.n = 0;
    const was = this.ratio;
    if (fps < 45) {
      this.ratio = Math.max(this.min, was - (fps < 28 ? 0.25 : 0.12));
      if (this.raised) this.hold = 40;
      this.raised = false;
    } else if (fps > 56 && this.hold <= 0) {
      this.ratio = Math.min(this.max, was + 0.1);
      this.raised = this.ratio !== was;
    } else this.raised = false;
    return Math.abs(this.ratio - was) > 1e-3;
  }
}
