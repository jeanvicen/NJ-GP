import { touchControls } from '../mobile/touch.ts';

/** Tracksmith's car under two thumbs. */
export function raceTouch(driving: () => boolean) {
  touchControls({
    stick: 'steer',
    visible: driving,
    buttons: [
      { label: 'GÁS', pad: [7], right: 62, bottom: 74, size: 96, color: '#ff5a3c' },
      { label: 'FREIO', pad: [6], right: 164, bottom: 52, size: 76 },
      { label: 'DRIFT', pad: [0], right: 146, bottom: 136, size: 60, color: '#8a5cf0' },
      { label: 'DO ZERO', key: 'KeyR', left: 46, bottom: 196, size: 52 },
      { label: 'VOLTAR', key: 'Enter', left: 108, bottom: 196, size: 52 },
      { label: 'CÂM', key: 'KeyC', left: 166, bottom: 196, size: 46 },
      { label: 'II', key: 'Escape', left: 220, bottom: 196, size: 46 },
    ],
  });
}
