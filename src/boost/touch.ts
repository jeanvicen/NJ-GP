import { touchControls } from '../mobile/touch.ts';
import type { Game } from './game.ts';

/** Boostball under two thumbs, on the pad's own buttons (boost drives too, so one thumb is enough to go flat out). */
export function boostTouch(game: Game) {
  touchControls({
    stick: 'free',
    visible: () => !game.controls.menuMode,
    buttons: [
      { label: 'GÁS', pad: [7], right: 58, bottom: 62, size: 84 },
      { label: 'BOOST', pad: [1, 7], right: 58, bottom: 158, size: 76, color: '#ff7a1f' },
      { label: 'PULO', pad: [0], right: 150, bottom: 112, size: 76, color: '#2f7bff' },
      { label: 'DRIFT', pad: [2], right: 144, bottom: 34, size: 56 },
      { label: 'RÉ', pad: [6], right: 212, bottom: 48, size: 56 },
      { label: 'BOLA', pad: [3], right: 226, bottom: 116, size: 48 },
      { label: 'II', pad: [9], right: 30, top: 28, size: 42 },
      { label: '↺', pad: [8], right: 80, top: 28, size: 42 },
    ],
  });
}
