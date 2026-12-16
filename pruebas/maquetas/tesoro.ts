// Maqueta 5: la ficha del Tesoro en la plaza (datos inventados, estilos reales).
import { iconoEdificio } from '../../src/ui/iconosEdificio';
import { miles } from '../../src/ui/juegoVisual';

const NIV = { 1: { cap: 20000, prot: 2000, oro: 2 }, 2: { cap: 60000, prot: 12000, oro: 5, plaza: 3, obra: '6 h', coste: '🪵 150 · 🪨 100' }, 3: { cap: 150000, prot: 45000, oro: 10, plaza: 4, obra: '24 h', coste: '🪵 450 · 🪨 200' } } as const;

export function pintar(caso: string): void {
  const n = caso === 'tesoro-2' ? 2 : 1;
  const ahora = NIV[n], sig = NIV[(n + 1) as 2 | 3];
  const tregua = caso === 'tesoro-saqueado';
  const oro = 5400;
  const css = `<style>
    .mq-tes-cifras { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .mq-tes-cifras div { display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; border: 1px solid var(--bronce-osc); border-radius: 2px; background: rgba(0,0,0,.25); }
    .mq-tes-cifras span { font-size: .66rem; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); }
    .mq-tes-cifras strong { color: var(--oro-claro); font-size: 1.05rem; } .mq-tes-cifras small { color: var(--pergamino); font-size: .72rem; }
    .mq-tes-barra { position: relative; height: 14px; border-radius: 2px; background: #140d07; box-shadow: inset 0 0 0 1px #6b4a29; overflow: hidden; }
    .mq-tes-barra .hay { position: absolute; inset: 0 auto 0 0; background: linear-gradient(90deg, #8a6a3c, var(--oro)); }
    .mq-tes-barra .salvo { position: absolute; inset: 0 auto 0 0; border-right: 2px solid #f3ead8; background: repeating-linear-gradient(135deg, rgba(255,240,190,.45) 0 4px, transparent 4px 8px); }
    .mq-tes-ley { display: flex; justify-content: space-between; font-size: .7rem; color: var(--pergamino); margin-top: 3px; }
    .mq-tregua { display: block; padding: 8px 10px; border: 1px solid #4f7a3a; border-radius: 2px; background: rgba(40,70,30,.25); color: #cfe8c0; font-size: .78rem; }
    .mq-tregua b { color: #9fd08a; }
  </style>`;
  const pct = (v: number) => `${Math.min(100, (v / (ahora.cap + 800)) * 100).toFixed(1)}%`;
  document.head.insertAdjacentHTML('beforeend', css);
  document.getElementById('app')!.innerHTML = `<div style="display:flex;justify-content:flex-end;align-items:flex-start;min-height:100vh;background:#1b140d">
  <aside class="asent-ficha" style="width:460px;margin:24px">
    <div class="asent-lado-cabecera"><span class="faction-kicker">${iconoEdificio('tesoro', 18)} Tesoro</span><button type="button" class="asent-ficha-cerrar">✕</button></div>
    <div class="asent-ficha-grid"><div><span>Nivel</span><strong>${n}</strong></div><div><span>Estado</span><strong>Activo</strong></div></div>
    <div class="ficha-mejora">
      <span class="faction-kicker">El oro de la plaza <span title="El Tesoro amplía cuánto oro cabe en la plaza y guarda una parte a salvo: esa parte no se la puede llevar un saqueo.">ⓘ</span></span>
      <div class="mq-tes-barra"><i class="hay" style="width:${pct(oro)}"></i><i class="salvo" style="width:${pct(ahora.prot)}"></i></div>
      <div class="mq-tes-ley"><span>🔒 ${miles(Math.min(oro, ahora.prot))} a salvo · ⚔ ${miles(Math.max(0, oro - ahora.prot))} se pueden saquear</span><span>🪙 ${miles(oro)} / ${miles(ahora.cap + 800)}</span></div>
      <div class="mq-tes-cifras">
        <div><span>Guarda</span><strong>+${miles(ahora.cap)}</strong><small>de oro más en el almacén</small></div>
        <div><span>Protege</span><strong>🔒 ${miles(ahora.prot)}</strong><small>no se pueden saquear</small></div>
        <div><span>Mantenimiento</span><strong>🪙 ${ahora.oro}/min</strong><small>sale del almacén de la plaza</small></div>
        <div><span>Tras un saqueo</span><strong>🛡 24 h</strong><small>sin que se le pueda volver a saquear</small></div>
      </div>
      ${tregua ? `<div class="mq-tregua">🛡 Saqueado hace 5 h 40 min. <b>No se puede volver a saquear hasta dentro de 18 h 20 min.</b></div>` : ''}
    </div>
    ${sig ? `<div class="ficha-mejora">
      <span class="faction-kicker">Mejorar a N${n + 1}</span>
      <p class="asent-lado-nota">Guarda ${miles(sig.cap)} (+${miles(sig.cap - ahora.cap)}) · protege ${miles(sig.prot)} · mantenimiento ${sig.oro} de oro/min. Pide la plaza en nivel ${sig.plaza}.</p>
      <div class="ficha-mejora-coste"><span class="vn-ficha">${sig.coste}</span><small class="ficha-mejora-tiempo">⏳ ${sig.obra}</small></div>
      <button class="btn-primary" type="button">⬆ Mejorar a N${n + 1}</button>
    </div>` : ''}
  </aside></div>`;
}
