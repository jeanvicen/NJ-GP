import { touchControls, touchPointerLock } from '../mobile/touch.ts';
import type { Game } from './game/game';

/** a finger covers less glass than a mouse covers desk */
const LOOK = 2.2;

/** Port Palmera under two thumbs: walk or steer on the left, look on the right, and buttons for whatever you're on. */
export function palmeraTouch(game: Game) {
  const i = game.input;
  const open = (id: string) => !!document.getElementById(id)?.classList.contains('open');
  const list = () => open('phone') || open('rail');
  const shelf = () => game.shop?.open || open('garage');
  const flying = () => !!game.chopper?.flying;
  const car = () => !!game.player.vehicle && !flying() && !list();
  const foot = () => !game.player.vehicle && !flying() && !list() && !shelf();
  const armed = () => foot() && game.player.weapon !== 'fist';
  const digit = (n: number) => ({ label: String(n), key: 'Digit' + n, right: 40 + ((n - 1) % 3) * 58, bottom: 150 - Math.floor((n - 1) / 3) * 58, size: 50, when: shelf });
  touchPointerLock();
  touchControls({
    stick: 'free',
    visible: () => game.mode === 'play',
    prompt: () => {
      const p = document.getElementById('prompt');
      return p && !p.classList.contains('hidden') ? p : null;
    },
    onStick: (x, y) => {
      i.stick.x = Math.abs(x) > 0.15 ? x : 0;
      i.stick.y = Math.abs(y) > 0.15 ? y : 0;
      // pushed right to the edge: run
      if (foot() && Math.hypot(x, y) > 0.93) i.virtual.add('ShiftLeft');
      else i.virtual.delete('ShiftLeft');
    },
    onLook: (dx, dy) => {
      i.mouseDX += dx * LOOK;
      i.mouseDY += dy * LOOK;
    },
    buttons: [
      // on foot
      {
        label: 'FOGO', right: 62, bottom: 92, size: 86, color: '#d8324a', look: true, when: foot,
        on: (down) => {
          i.lmb = down;
          if (down) i.lmbPressed = true;
        },
      },
      { label: 'PULO', key: 'Space', right: 152, bottom: 50, size: 62, when: foot },
      { label: 'MIRA', right: 48, bottom: 180, size: 58, when: armed, on: (down) => down && (i.rmb = !i.rmb) },
      { label: 'RECAR', key: 'KeyR', right: 118, bottom: 166, size: 52, when: armed },
      { label: 'ARMA', key: 'KeyE', right: 154, bottom: 122, size: 52, when: foot },
      // driving
      { label: 'GÁS', key: 'KeyW', right: 60, bottom: 74, size: 90, color: '#ff6f61', when: car },
      { label: 'FREIO', key: 'KeyS', right: 158, bottom: 52, size: 72, when: car },
      { label: 'MÃO', key: 'Space', right: 138, bottom: 134, size: 58, when: car },
      { label: 'SAIR', key: 'KeyF', right: 44, bottom: 168, size: 54, when: car },
      { label: 'BUZ', key: 'KeyH', right: 208, bottom: 118, size: 46, when: car },
      { label: 'RÁDIO', key: 'KeyE', right: 232, bottom: 56, size: 46, when: car },
      // in the air
      { label: 'SOBE', key: 'Space', right: 60, bottom: 130, size: 78, when: flying },
      { label: 'DESCE', key: 'ShiftLeft', right: 60, bottom: 44, size: 70, when: flying },
      // the phone and the clothes rail
      { label: '▲', key: 'ArrowUp', right: 128, bottom: 168, size: 56, when: list },
      { label: '▼', key: 'ArrowDown', right: 128, bottom: 46, size: 56, when: list },
      { label: '◀', key: 'ArrowLeft', right: 190, bottom: 107, size: 56, when: list },
      { label: '▶', key: 'ArrowRight', right: 66, bottom: 107, size: 56, when: list },
      { label: 'OK', key: 'Enter', right: 128, bottom: 107, size: 56, color: '#1f9d6b', when: list },
      { label: 'VOLTA', key: 'Backspace', right: 46, bottom: 46, size: 52, when: list },
      // the gun shop and the garage sell by number
      ...[1, 2, 3, 4, 5, 6].map(digit),
      { label: 'SAIR', key: 'KeyB', right: 40, bottom: 210, size: 50, when: () => !!game.shop?.open },
      { label: 'CEL', key: 'KeyC', left: 262, top: 28, size: 44 },
      { label: 'II', key: 'KeyP', left: 314, top: 28, size: 44 },
    ],
  });
}
