// «Quién eres»: los héroes de cada clase de pie y, de la elegida, sus atributos, con qué nace, qué armadura lleva y su nombre. Su CSS, `estilos/nacer.css`.
import type { TropaReclutable } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { ATRIBUTOS, dibujoDeObjeto } from './casillaObjeto';
import { equipoInicial, NOMBRE_DE_ATRIBUTO, type ClaseHeroe, type FichaObjeto } from './clasesHeroe';
import { escapar, heroe, letrero, tropa } from './piezas';

const ARMADURAS = { ligera: ['Ligera', 'r-cuero'], media: ['Media', 'r-armaduraIntermedia'], pesada: ['Pesada', 'r-armaduraBronce'] } as const;
const COMO_PELEA: Record<string, string> = {
  lanza_escudo_redondo: 'Aguanta en primera línea detrás de su escudo.', espada_escudo_mediano: 'Vale para todo y elige entre dos armaduras.', arco_lanza: 'Hiere de lejos y se defiende con la lanza.',
  hacha_dos_manos: 'Pega más fuerte que nadie, sin escudo.', dagas: 'El más ágil, y el menos protegido.',
};

/** `levas`: las tropas con las que nace todo héroe. */
export function htmlQuien(clases: readonly ClaseHeroe[], elegida: string, objetos: readonly FichaObjeto[], levas: readonly TropaReclutable[], nombre: string, falla: string): string {
  const c = clases.find((x) => x.id === elegida)!, tope = Math.max(...clases.flatMap((x) => ATRIBUTOS.map((a) => x.atributosBase[a])));
  return `<section class="ent-friso" aria-label="Elige tu clase">${clases.map((x) => `<button type="button" class="ent-uno" data-clase="${escapar(x.id)}" aria-pressed="${x === c}">${heroe(x.id, 270, x === c ? 'y' : '')}<b>${escapar(x.nombre)}</b></button>`).join('')}</section>
    <section class="ent-tabla"><div><h2>${escapar(c.nombre)}</h2><p>${COMO_PELEA[c.id] ?? ''}</p>
        <div class="ent-atributos">${ATRIBUTOS.map((a) => `<span>${dibujo(a)}<b>${NOMBRE_DE_ATRIBUTO[a]}</b><u aria-label="${c.atributosBase[a]} de ${tope}">${Array.from({ length: tope }, (_, i) => `<i${i < c.atributosBase[a] ? ' class="ll"' : ''}></i>`).join('')}</u></span>`).join('')}</div></div>
      <div><h3>Nace con</h3><div class="ent-equipo">${equipoInicial(c, objetos).map((o) => `<span tabindex="0"${letrero(o.nombre)}>${dibujoDeObjeto(o.id, 46)}</span>`).join('')}</div>
        <div class="ent-levas">${levas.map((t) => `<span>${tropa(t.id, 54, ['Tuyos desde el primer día.'])}<b>${t.unidadesPorDefecto}</b><small>${escapar(t.nombre.toLowerCase())}</small></span>`).join('')}
          <span${letrero('Vale de contrato', ['Paga siete días de un mercenario.'])}>${dibujo('ob-vale_contrato_7d')}<b>7 días</b><small>de mercenario</small></span></div></div>
      <div><h3>Qué armadura lleva</h3><div class="ent-armaduras">${(['ligera', 'media', 'pesada'] as const).map((k) => {
        const [n, id] = ARMADURAS[k], va = c.armaduras.includes(k);
        return `<span${va ? '' : ' class="ent-no"'}${letrero(`Armadura ${n.toLowerCase()}`, [!va ? 'No puede llevarla.' : k === c.armaduraInicial ? 'Empieza con ella.' : 'También puede llevarla.'])}>${dibujo(id)}<b>${n}</b></span>`;
      }).join('')}</div>
        <label class="ent-campo${falla ? ' ent-mal' : ''}"><span>Cómo se llama</span><span class="ent-in"><input id="input-nombre-heroe" value="${escapar(nombre)}" maxlength="24" autocomplete="off" spellcheck="false" placeholder="El nombre de tu héroe"${falla ? ' aria-invalid="true"' : ''}></span>${falla ? `<small class="ent-fallo" role="alert">${escapar(falla)}</small>` : ''}</label></div></section>
    <footer class="ent-abajo"><button type="button" class="acto fuerte ent-gran" data-paso="2">Elegir dónde nace</button></footer>`;
}
