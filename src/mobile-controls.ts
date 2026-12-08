const mobile = matchMedia('(pointer: coarse) and (max-width: 900px)');
const style = document.createElement('style');
style.textContent = `
@media (pointer: coarse) and (max-width: 900px) {
  #apex-touch-controls { position: fixed; inset: auto 0 max(14px, env(safe-area-inset-bottom)) 0; z-index: 30; display:none; align-items:end; justify-content:space-between; padding:0 14px; pointer-events:none; font:600 12px/1 system-ui,sans-serif; color:#fff; user-select:none; -webkit-user-select:none; }
  #apex-touch-controls.on { display:flex; }
  #apex-touch-controls .group { display:flex; align-items:end; gap:9px; pointer-events:auto; }
  #apex-touch-controls .stack { display:grid; gap:8px; }
  #apex-touch-controls button { width:58px; height:58px; border:1px solid #ffffff55; border-radius:18px; background:#090c12bd; color:#fff; font:700 12px system-ui,sans-serif; touch-action:none; -webkit-tap-highlight-color:transparent; box-shadow:0 3px 14px #0008; }
  #apex-touch-controls button.wide { width:68px; height:72px; }
  #apex-touch-controls button.gas { background:#b21d2dbd; }
  #apex-touch-controls button:active, #apex-touch-controls button.down { background:#ff2b3fdb; transform:scale(.96); }
  #apex-touch-controls button:focus-visible { outline:3px solid white; outline-offset:2px; }
  @media (orientation:portrait) { #apex-touch-controls:after { content:'Gire o celular para jogar'; position:fixed; inset:0 0 auto; padding:12px; text-align:center; background:#090c12d9; pointer-events:none; } }
}
`;
document.head.append(style);
const root = document.createElement('div');
root.id = 'apex-touch-controls';
root.setAttribute('aria-label', 'Controles por toque');
root.innerHTML = `<div class="group"><button data-key="ArrowLeft" aria-label="Virar à esquerda">◀</button><button data-key="ArrowRight" aria-label="Virar à direita">▶</button></div><div class="group"><div class="stack"><button data-key="Space" aria-label="DRS">DRS</button><button data-key="ShiftLeft" aria-label="ERS">ERS</button></div><div class="stack"><button data-key="KeyC" aria-label="Mudar câmera">CÂM</button><button data-key="Escape" aria-label="Pausar corrida">PAUSA</button></div><div class="stack"><button class="wide" data-key="ArrowDown" aria-label="Frear">FREIO</button><button class="wide gas" data-key="ArrowUp" aria-label="Acelerar">GÁS</button></div></div>`;
document.body.append(root);
const keyFor = new Map();
function send(code, type) { window.dispatchEvent(new KeyboardEvent(type, { code, bubbles:true, cancelable:true })); }
root.querySelectorAll('button[data-key]').forEach(button => {
  const code = button.dataset.key;
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (keyFor.has(event.pointerId)) return;
    keyFor.set(event.pointerId, code);
    button.classList.add('down');
    try { button.setPointerCapture(event.pointerId); } catch {}
    send(code, 'keydown');
  });
  const release = event => {
    if (keyFor.get(event.pointerId) !== code) return;
    keyFor.delete(event.pointerId);
    button.classList.remove('down');
    send(code, 'keyup');
  };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
});
function releaseAll() { for (const [id, code] of keyFor) { send(code, 'keyup'); keyFor.delete(id); } root.querySelectorAll('.down').forEach(b => b.classList.remove('down')); }
window.addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
let hud;
const update = () => {
  hud = hud || document.getElementById('hud');
  const visible = mobile.matches && !!hud?.classList.contains('on');
  if (root.classList.contains('on') !== visible) root.classList.toggle('on', visible);
};
new MutationObserver(update).observe(document.body, { childList:true, subtree:true, attributes:true, attributeFilter:['class'] });
mobile.addEventListener('change', update);
update();
