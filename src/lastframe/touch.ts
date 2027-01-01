import { touchControls, touchPointerLock } from '../mobile/touch.ts';
import type { Game } from './game.ts';

/** a finger covers less glass than a mouse covers desk */
const LOOK = 1.7;

/** The officer under two thumbs. Doors, boards, charges and revives are on the prompt itself: tap (or hold) it. */
export function officerTouch(game: Game) {
  const i = game.input;
  const key = (code: string, down: boolean) => (down ? i.keys.add(code) : i.keys.delete(code));
  touchPointerLock();
  touchControls({
    stick: 'free',
    visible: () => game.inMatch && !!document.pointerLockElement,
    prompt: () => document.querySelector<HTMLElement>('.prompt .acts'),
    onStick: (x, y) => {
      key('KeyW', y < -0.35);
      key('KeyS', y > 0.35);
      key('KeyD', x > 0.35);
      key('KeyA', x < -0.35);
      // pushed right to the edge: run
      key('ShiftLeft', y < -0.8 && Math.hypot(x, y) > 0.95);
    },
    onLook: (dx, dy) => {
      i.dx += dx * LOOK;
      i.dy += dy * LOOK;
    },
    buttons: [
      {
        label: 'FOGO', right: 66, bottom: 92, size: 88, color: '#c8322b', look: true,
        on: (down) => {
          i.fire = down;
          if (down) i.firePressed = true;
        },
      },
      { label: 'MIRA', right: 48, bottom: 182, size: 62, on: (down) => down && (i.ads = !i.ads) },
      { label: 'RECAR', key: 'KeyR', right: 120, bottom: 166, size: 54 },
      { label: 'AGACHA', right: 158, bottom: 42, size: 58, on: (down) => down && key('KeyC', !i.keys.has('KeyC')) },
      { label: 'PULO', key: 'Space', right: 156, bottom: 110, size: 56 },
      { label: 'TROCA', key: 'Digit1', right: 218, bottom: 76, size: 50, when: () => game.me.cur !== 0 },
      { label: 'TROCA', key: 'Digit2', right: 218, bottom: 76, size: 50, when: () => game.me.cur === 0 },
      { label: 'FRAG', key: 'KeyG', right: 42, bottom: 248, size: 48, when: () => game.me.nades.frag > 0 },
      { label: 'FLASH', key: 'KeyV', right: 98, bottom: 230, size: 48, when: () => game.me.nades.flash > 0 },
      { label: 'CURA', key: 'KeyH', right: 180, bottom: 170, size: 50, color: '#1f8a55', when: () => game.me.wraps > 0 && game.me.hp < 100 },
      { label: 'CHUTE', key: 'KeyZ', left: 40, bottom: 206, size: 46 },
      { label: 'LUZ', key: 'KeyT', left: 94, bottom: 206, size: 46 },
      { label: 'KIT', key: 'KeyX', left: 148, bottom: 206, size: 46 },
      { label: 'CÂM', key: 'KeyB', left: 202, bottom: 206, size: 46 },
      { label: 'II', left: 40, bottom: 260, size: 44, on: (down) => down && document.exitPointerLock() },
    ],
  });
}
