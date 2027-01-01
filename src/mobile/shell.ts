import { MOBILE, WIDE } from './device.ts';
import './lean.ts';

/**
 * What makes a game page behave like an app on a phone: full screen and landscape from the first touch, the screen
 * kept awake, no zooming or text selection under the thumbs, a "turn your phone" card in portrait, and
 * a way back when the system takes the GPU away. Imported first by every game's page.
 */

const css = `
html, body { overscroll-behavior: none; -webkit-text-size-adjust: 100%; }
body { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
input, textarea { -webkit-user-select: text; user-select: text; }
canvas { touch-action: none; }
html.njm *, html.njm *::before, html.njm *::after { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
#loading.done { animation: njm-gone 0s 1.5s forwards; }
#loading.done *, #loading.done *::before, #loading.done *::after { animation: none !important; }
/* (one pulsing dot, even on a panel that is faded out, has the page repainted over the game every frame: pulses play once) */
html.njm body > :not(#loading):not(.njm-card) *:not([class*="spin"]), html.njm body > :not(#loading):not(.njm-card) *::before, html.njm body > :not(#loading):not(.njm-card) *::after { animation-iteration-count: 1 !important; }
@keyframes njm-gone { to { visibility: hidden; } }
.njm-card { position: fixed; inset: 0; z-index: 2147483000; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 28px; box-sizing: border-box; text-align: center; background: #06070af2; color: #fff; font: 500 16px/1.4 system-ui, sans-serif; }
.njm-card.on { display: flex; }
.njm-card b { font-size: 22px; }
.njm-card button { margin-top: 6px; min-height: 46px; padding: 0 22px; border: 1px solid #ffffff4d; border-radius: 12px; background: #ffffff14; color: #fff; font: 600 15px system-ui, sans-serif; }
.njm-card button.main { background: #e3172b; border-color: transparent; }
.njm-phone { width: 46px; height: 78px; border: 3px solid #fff; border-radius: 10px; animation: njm-turn 2.4s ease-in-out infinite; }
@keyframes njm-turn { 0%, 25% { transform: none; } 60%, 100% { transform: rotate(-90deg); } }
@media (prefers-reduced-motion: reduce) { .njm-phone { animation: none; transform: rotate(-90deg); } }
`;

function card(html: string): HTMLElement {
  const e = document.createElement('div');
  e.className = 'njm-card';
  e.innerHTML = html;
  document.body.append(e);
  return e;
}

/** full screen, then landscape (Android only allows the lock in full screen; iOS has neither in a tab, both when installed) */
async function takeScreen() {
  const root = document.documentElement;
  const installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  try {
    // (in full screen Chrome lays the page out at the phone's own width, whatever its viewport tag says: those pages stay in the tab)
    if (!installed && !WIDE && !document.fullscreenElement) await root.requestFullscreen?.({ navigationUI: 'hide' });
  } catch { /* refused: play in the tab */ }
  try {
    await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('landscape');
  } catch { /* not supported */ }
}

let lock: { released: boolean } | null = null;
async function stayAwake() {
  if (document.hidden || (lock && !lock.released)) return;
  try {
    lock = (await (navigator as unknown as { wakeLock?: { request(t: 'screen'): Promise<{ released: boolean }> } }).wakeLock?.request('screen')) ?? null;
  } catch { /* low battery, or not supported */ }
}

function start() {
  // (for the games' own style sheets: what changes on a phone hangs from this class)
  document.documentElement.classList.add('njm');
  const st = document.createElement('style');
  st.textContent = css;
  document.head.append(st);

  // the pages drawn for a computer: laid out wide while the phone is sideways (see WIDE)
  const view = document.querySelector<HTMLMetaElement>('meta[name=viewport]');
  if (WIDE && view) {
    const plain = view.content;
    const sideways = matchMedia('(orientation: landscape)');
    const fit = () => {
      const wide = sideways.matches && Math.max(screen.width, screen.height) < WIDE;
      view.content = wide ? `width=${WIDE}, user-scalable=no, viewport-fit=cover` : plain;
    };
    sideways.addEventListener('change', fit);
    fit();
  }

  // (every page asks for the offline copy, not only the first one)
  navigator.serviceWorker?.register('./service-worker.js', { scope: './' }).catch(() => {});

  // (click, not pointerdown: a touch only counts as a gesture for full screen once it ends)
  addEventListener('click', () => void stayAwake(), { once: true });
  addEventListener('touchend', (e) => {
    // (the keyboard would be closed again by the change of screen)
    if ((e.target as HTMLElement).closest?.('input, textarea, a')) return;
    if (!document.fullscreenElement) void takeScreen();
  }, { passive: true });
  document.addEventListener('visibilitychange', () => void (lock && stayAwake()));
  // iOS zooms the page on a pinch whatever the viewport tag says
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });

  const turn = card('<i class="njm-phone"></i><b>Gire o celular</b><span>Este jogo foi feito para a tela deitada.</span><button>Continuar assim</button>');
  let anyway = false;
  // (the games' menu itself is fine upright)
  const check = () => turn.classList.toggle('on', !anyway && !document.getElementById('picker') && innerHeight > innerWidth * 1.05 && !(document.activeElement instanceof HTMLInputElement));
  turn.querySelector('button')!.addEventListener('click', () => {
    anyway = true;
    check();
  });
  addEventListener('resize', check);
  void (window as unknown as { __apexPick?: Promise<void> }).__apexPick?.then(() => setTimeout(check, 1500));
  check();

  // the GPU taken away (memory, or a long time in the background): three rebuilds what it can when the context
  // comes back by itself; if it hasn't in a few seconds, offer the reload rather than a frozen picture
  let lost: HTMLElement | null = null;
  let timer = 0;
  addEventListener('webglcontextlost', () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (!lost) {
        lost = card('<b>O celular pausou os gráficos</b><span>Faltou memória de vídeo. Feche outros apps e recarregue: seu progresso salvo continua aqui.</span><button class="main">Recarregar</button>');
        lost.querySelector('button')!.addEventListener('click', () => location.reload());
      }
      lost.classList.add('on');
    }, 4000);
  }, true);
  addEventListener('webglcontextrestored', () => {
    clearTimeout(timer);
    lost?.classList.remove('on');
  }, true);
}

if (MOBILE) start();
