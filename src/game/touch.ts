import { touchControls } from '../mobile/touch.ts';
import type { Game } from './Game.ts';

/** The racing game under two thumbs: the wheel on the left, the pedals and the wheel's buttons on the right. */
export function raceTouch(game: Game) {
  const racing = () => game['state'] === 'race' || game['state'] === 'intro';
  const manual = () => game['race']?.player.car.assists.autoGear === false;
  touchControls({
    stick: 'steer',
    visible: racing,
    buttons: [
      { label: 'GÁS', pad: [7], right: 62, bottom: 84, size: 92, color: '#c01f33' },
      { label: 'FREIO', pad: [6], right: 160, bottom: 58, size: 74 },
      { label: 'ERS', pad: [0], right: 48, bottom: 178, size: 58, color: '#14803c' },
      { label: 'DRS', pad: [3], right: 118, bottom: 160, size: 58, color: '#1f5fd0' },
      { label: '+', pad: [5], right: 186, bottom: 134, size: 48, when: manual },
      { label: '−', pad: [4], right: 238, bottom: 88, size: 48, when: manual },
      { label: 'CÂM', pad: [12], left: 40, bottom: 196, size: 46 },
      { label: 'BOX', pad: [13], left: 96, bottom: 196, size: 46 },
      { label: '↺', pad: [8], left: 152, bottom: 196, size: 46 },
      { label: 'II', pad: [9], left: 40, bottom: 250, size: 46 },
    ],
  });
}
