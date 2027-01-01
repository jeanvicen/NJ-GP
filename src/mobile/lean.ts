import { Frustum, Object3D, Sphere, type BufferGeometry, type Matrix4 } from 'three';
import { MOBILE, pace, tiny } from './device.ts';

/**
 * What a phone's processor is spared, in every game at once (imported by shell.ts, before any game's own code):
 *
 * - Draws: whatever would cover a pixel or two is not drawn. A bottle across a ward costs the processor as much as a car.
 * - Frames: never more than about 60 a second on a 120 Hz screen, and an even 30 rather than an uneven 40.
 * - Sound: the audio thread has a few ms for each block, and a block that is late is a crackle. Longer blocks, half the
 *   sample rate, no oversampling, short reverbs and plain panning leave it several times the room.
 */

/** reverb kept, in seconds */
const TAIL = 0.4;

const sphere = new Sphere();

function leanDraws() {
  const P = Frustum.prototype as unknown as {
    setFromProjectionMatrix(m: Matrix4, ...a: unknown[]): Frustum;
    intersectsObject(o: Object3D): boolean;
  };
  // (the view's own w and scale, read off the matrix the frustum is made from: one frustum is reused for every camera)
  const view = new WeakMap<object, Float64Array>();
  const set = P.setFromProjectionMatrix;
  P.setFromProjectionMatrix = function (this: Frustum, m: Matrix4, ...a: unknown[]) {
    let v = view.get(this);
    if (!v) view.set(this, (v = new Float64Array(5)));
    const e = m.elements;
    v[0] = e[3];
    v[1] = e[7];
    v[2] = e[11];
    v[3] = e[15];
    v[4] = Math.hypot(e[1], e[5], e[9]);
    return set.call(this, m, ...a);
  };
  P.intersectsObject = function (this: Frustum, o: Object3D) {
    const own = (o as unknown as { boundingSphere?: Sphere | null }).boundingSphere;
    const g = (o as unknown as { geometry: BufferGeometry }).geometry;
    if (own === null) (o as unknown as { computeBoundingSphere(): void }).computeBoundingSphere();
    else if (own === undefined && g.boundingSphere === null) g.computeBoundingSphere();
    sphere.copy((o as unknown as { boundingSphere?: Sphere }).boundingSphere ?? g.boundingSphere!).applyMatrix4(o.matrixWorld);
    const v = view.get(this);
    if (v) {
      const c = sphere.center;
      const w = v[0] * c.x + v[1] * c.y + v[2] * c.z + v[3];
      // (an empty sphere is a geometry that is yet to be filled: left to the frustum)
      if (sphere.radius > 0 && w > sphere.radius && sphere.radius * v[4] < tiny.size * w) return false;
    }
    return this.intersectsSphere(sphere);
  };
}

/** What hasn't moved is not placed again; what is hidden isn't either, and catches up, with all that hangs from it, when it is next shown. */
function leanScene() {
  type Node = Object3D & { _late?: boolean; _at?: Float64Array; _in?: Object3D | null };
  const moved = (o: Node): boolean => {
    const p = o.position, q = o.quaternion, s = o.scale;
    let a = o._at;
    if (!a) o._at = a = new Float64Array(10).fill(NaN);
    else if (a[0] === p.x && a[1] === p.y && a[2] === p.z && a[3] === q.x && a[4] === q.y && a[5] === q.z && a[6] === q.w && a[7] === s.x && a[8] === s.y && a[9] === s.z && o._in === o.parent) return false;
    a[0] = p.x;
    a[1] = p.y;
    a[2] = p.z;
    a[3] = q.x;
    a[4] = q.y;
    a[5] = q.z;
    a[6] = q.w;
    a[7] = s.x;
    a[8] = s.y;
    a[9] = s.z;
    o._in = o.parent;
    return true;
  };
  Object3D.prototype.updateMatrixWorld = function (this: Object3D, force?: boolean) {
    if (this.matrixAutoUpdate && (moved(this) || this.parent === null)) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.matrixWorldAutoUpdate === true) {
        if (this.parent === null) this.matrixWorld.copy(this.matrix);
        else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      }
      this.matrixWorldNeedsUpdate = false;
      force = true;
    }
    const c = this.children;
    for (let i = 0, l = c.length; i < l; i++) {
      const o = c[i] as Node;
      if (!o.visible) {
        o._late = true;
      } else if (o._late) {
        o._late = false;
        o.updateMatrixWorld(true);
      } else o.updateMatrixWorld(force);
    }
  };
}

function evenFrames() {
  const native = window.requestAnimationFrame.bind(window);
  let queue = new Map<number, FrameRequestCallback>();
  let id = 0, asked = false;
  let last = -1e9, seen = 0, hz = 60;
  let gaps: number[] = [];
  // the frames drawn in this two-second window, and how many windows running have been slow
  let from = 0, drawn = 0, slow = 0, stall = false;

  const tick = (t: number) => {
    asked = false;
    if (seen && t > seen) {
      gaps.push(t - seen);
      if (t - seen > 250) stall = true;
    }
    seen = t;
    // the screen's own rate, from the shortest gaps
    if (gaps.length >= 90) {
      gaps.sort((a, b) => a - b);
      hz = Math.max(60, Math.min(240, 1000 / gaps[9]));
      gaps = [];
    }
    const every = pace.fps === 30 ? Math.round(hz / 30) : hz > 100 ? Math.round(hz / 60) : 1;
    if (every > 1 && t - last < ((every - 0.5) * 1000) / hz) return ask();
    last = t;
    drawn++;
    if (t - from > 2000) {
      const fps = (drawn * 1000) / (t - from);
      // (a window with a stall in it is loading; the games lower their resolution first, which takes a few seconds)
      if (stall || document.hidden) slow = 0;
      else slow = fps < 48 ? slow + 1 : 0;
      if (slow >= 5) pace.fps = 30;
      from = t;
      drawn = 0;
      stall = false;
    }
    const now = queue;
    queue = new Map();
    for (const f of now.values()) {
      try {
        f(t);
      } catch (e) {
        reportError(e);
      }
    }
  };
  const ask = () => {
    if (asked) return;
    asked = true;
    native(tick);
  };
  window.requestAnimationFrame = (f) => {
    queue.set(++id, f);
    ask();
    return id;
  };
  window.cancelAnimationFrame = (n) => {
    queue.delete(n);
  };
}

function leanSound() {
  const W = window as unknown as Record<string, unknown>;
  const AC = (window.AudioContext ?? W.webkitAudioContext) as typeof AudioContext | undefined;
  if (!AC || typeof AudioWorkletNode === 'undefined') return;
  // (iPhones play at the hardware's rate: another one is a resampler with crackles of its own)
  const rate = /Android/i.test(navigator.userAgent) ? { sampleRate: 24000 } : {};
  class LeanContext extends AC {
    constructor(o: AudioContextOptions = {}) {
      super({ ...o, ...rate, latencyHint: 0.1 });
    }
  }
  W.AudioContext = LeanContext;
  if (W.webkitAudioContext) W.webkitAudioContext = LeanContext;

  const short = (b: AudioBuffer | null | undefined) => {
    if (!b || b.duration <= TAIL) return b;
    const n = Math.floor(TAIL * b.sampleRate);
    const s = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate });
    for (let c = 0; c < b.numberOfChannels; c++) {
      const from = b.getChannelData(c), to = s.getChannelData(c);
      for (let i = 0; i < n; i++) to[i] = from[i] * (1 - i / n);
    }
    return s;
  };
  W.ConvolverNode = class extends ConvolverNode {
    constructor(c: BaseAudioContext, o: ConvolverOptions = {}) {
      super(c, { ...o, buffer: short(o.buffer) });
    }
  };
  const buf = Object.getOwnPropertyDescriptor(ConvolverNode.prototype, 'buffer') ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(ConvolverNode.prototype), 'buffer');
  const make = BaseAudioContext.prototype.createConvolver;
  BaseAudioContext.prototype.createConvolver = function () {
    const n = make.call(this);
    if (buf?.set && buf.get) Object.defineProperty(n, 'buffer', { get: () => buf.get!.call(n), set: (b: AudioBuffer | null) => buf.set!.call(n, short(b)) });
    return n;
  };
  const Shaper = WaveShaperNode;
  W.WaveShaperNode = class extends Shaper {
    constructor(c: BaseAudioContext, o: WaveShaperOptions = {}) {
      super(c, { ...o, oversample: 'none' });
    }
  };
  const over = Object.getOwnPropertyDescriptor(Shaper.prototype, 'oversample');
  if (over?.set) Object.defineProperty(Shaper.prototype, 'oversample', { ...over, set() {} });
  const pan = Object.getOwnPropertyDescriptor(PannerNode.prototype, 'panningModel');
  if (pan?.set) Object.defineProperty(PannerNode.prototype, 'panningModel', { ...pan, set(this: PannerNode) { pan.set!.call(this, 'equalpower'); } });
}

if (MOBILE) {
  leanDraws();
  leanScene();
  evenFrames();
  try {
    leanSound();
  } catch (e) {
    console.warn('[audio] left as it is', e);
  }
}
