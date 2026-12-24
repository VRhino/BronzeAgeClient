// Gobierno › Decisiones: las cinco estelas de la ciudad, una por nivel, las cartas entre las que elige su Gobernador y lo que cambian las tomadas (`decisiones.ts`).
import { dibujoA } from '../dibujos/dibujos';
import type { Asentamiento } from '../tiposDominio';
import { nivelPerdido } from './arrasada';
import { catalogoDeDecisiones, decisionDe, decisionesVigentes, efectosDe, type Decision } from './decisiones';
import { confirmar } from './dialogo';
import { estaDentro } from './flotaLogica';
import type { ContextoPlaza } from './ganchos';
import { acto, cinta, escapar, lacre } from './piezas';
import { alTocar, efecto, mandar, nombre, type Pintado } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

const TEMA = ['', 'La forma de la ciudad', 'De qué vive', 'Cómo se defiende', 'Cómo viaja', 'Cómo comercia'];
const NIVELES = [1, 2, 3, 4, 5];

/** El nivel de la decisión que su Gobernador puede tomar ya, el más bajo; 0 si no hay ninguna. */
export const decisionPorTomar = ({ proyeccion: p, asentamiento: a }: Pick<ContextoPlaza, 'proyeccion' | 'asentamiento'>): number =>
  (!a.tomada && a.cargos?.gobernadorId === p.heroeId && estaDentro(p, a) && a.casasCompradas?.includes(p.heroeId) ? nivelesPorElegir(a)[0] ?? 0 : 0);
const nivelesPorElegir = (a: Asentamiento): number[] => [...new Set((a.decisionesElegibles ?? []).flatMap((id) => decisionDe(id)?.nivel ?? []))].sort();
const tomadaEn = (a: Asentamiento, nivel: number): Decision | undefined => catalogoDeDecisiones().find((d) => d.nivel === nivel && a.decisiones?.includes(d.id));

/** La cinta de la plaza que avisa a su Gobernador de que hay una por tomar. */
export const cintaDeDecision = (c: ContextoPlaza): string => {
  const n = decisionPorTomar(c);
  return n ? `<span class="de-cinta">${dibujoA('gobierno', 40)}<span><strong>La ciudad pide una decisión</strong>La del nivel ${romano(n)}. Es para siempre.</span>${acto('Elegir', 'data-cinta-ir="gobierno:decisiones"')}</span>` : '';
};

/** La estela que se mira, de qué plaza; sin tocar ninguna, la que se puede elegir. */
let mirada: { plaza: string; nivel: number } | null = null;
const laMirada = (c: ContextoPlaza): number => (mirada?.plaza === c.asentamiento.id ? mirada.nivel : decisionPorTomar(c));

const efectos = (d: Decision): string => `<span class="de-ef">${efectosDe(d).map(([bueno, t]) => efecto(bueno, t)).join('')}</span>`;

function estela(c: ContextoPlaza, nivel: number): string {
  const { asentamiento: a } = c, d = tomadaEn(a, nivel), falta = !d && nivelesPorElegir(a).includes(nivel), perdida = !d && !falta && nivel <= nivelPerdido(a);
  return `<button type="button" class="de-estela de-n${nivel} ${d ? '' : falta ? 'de-falta' : perdida ? 'de-rota' : 'de-lejos'}" data-estela="${nivel}" aria-pressed="${laMirada(c) === nivel}"><span class="de-losa">${d ? dibujoA(`decision-${d.id}`, 58) : falta ? '<b>?</b>' : dibujoA('candado', 30)}</span><i class="vp-medalla">${romano(nivel)}</i><small>${escapar(d ? d.nombre : falta ? 'Por elegir' : perdida ? 'Se perdió' : TEMA[nivel]!)}</small></button>`;
}

function cartas(c: ContextoPlaza, nivel: number): string {
  const { proyeccion: p, asentamiento: a } = c, suya = tomadaEn(a, nivel), falta = !suya && nivelesPorElegir(a).includes(nivel), elige = falta && decisionPorTomar(c) > 0, gobernador = a.cargos?.gobernadorId;
  const titulo = suya ? `Nivel ${romano(nivel)}: ${TEMA[nivel]!.toLowerCase()}` : elige ? 'Elige una, para siempre' : falta ? 'Aún sin elegir' : nivel <= nivelPerdido(a) ? `Se elige otra vez al volver al nivel ${romano(nivel)}` : `Se elige al llegar al nivel ${romano(nivel)}`;
  const opciones = catalogoDeDecisiones().filter((d) => d.nivel === nivel);
  const quien = !gobernador ? 'La elige el Gobernador: la silla está vacía.' : gobernador === p.heroeId ? 'La eliges tú, desde dentro y con tu base aquí.' : `La elige el Gobernador, ${nombre(p, gobernador)}.`;
  return `${cinta(titulo)}<div class="de-cartas de-${opciones.length}">${opciones.map((d) => {
    const dentro = `${dibujoA(`decision-${d.id}`, opciones.length > 2 ? 92 : 108)}<b>${escapar(d.nombre)}</b>${efectos(d)}${d === suya ? lacre('Elegida', 'v') : ''}`;
    return elige ? `<button type="button" class="vp-edif" data-decidir="${escapar(d.id)}">${dentro}</button>` : `<span class="vp-edif${suya && d !== suya ? ' de-no' : ''}">${dentro}</span>`;
  }).join('')}</div>${falta && nivel === 1 ? '<p class="vp-pista">Lo ya construido no se mueve: manda en lo que se levante desde ahora.</p>' : ''}${falta && !elige ? `<p class="vp-pista">${quien}</p>` : ''}`;
}

/** Lo que cambian en la ciudad las tomadas: a la izquierda lo que gana, a la derecha lo que paga. */
function resumen(a: Asentamiento): string {
  const suyas = decisionesVigentes(a).flatMap((d) => efectosDe(d).map(([bueno, t]) => ({ d, bueno, t })));
  const lado = (bueno: boolean): string => suyas.filter((x) => x.bueno === bueno).map(({ d, t }) => `<span class="de-cambia${bueno ? '' : ' mal'}">${dibujoA(`decision-${d.id}`, 30)}<span>${escapar(t)}</span></span>`).join('');
  return suyas.length ? `${cinta(`Lo que cambian en ${a.nombre ?? 'la ciudad'}`)}<div class="de-resumen"><div>${lado(true)}</div><div>${lado(false)}</div></div>` : '';
}

export function htmlDecisiones(c: ContextoPlaza): Pintado {
  if (!catalogoDeDecisiones(c.refrescar).length) return { html: '' };
  const nivel = laMirada(c);
  return { html: `<div class="de-fila">${NIVELES.map((n) => estela(c, n)).join('')}</div>${nivel ? cartas(c, nivel) : ''}${resumen(c.asentamiento)}` };
}

export function cablearDecisiones(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a } = c;
  alTocar(cuerpo, 'data-estela', (n) => { mirada = { plaza: a.id, nivel: laMirada(c) === Number(n) ? 0 : Number(n) }; c.refrescar(); });
  alTocar(cuerpo, 'data-decidir', async (id, b) => {
    const d = decisionDe(id)!;
    if (!(await confirmar(`${efectosDe(d).map(([, t]) => t).join('. ')}. Es para siempre${d.nivel > 1 ? `: solo se vuelve a elegir si la ciudad pierde el nivel ${romano(d.nivel)} y lo recupera` : ''}.`, { titulo: `¿Elegir ${d.nombre}?`, aceptar: 'Elegirla' }))) return;
    if (await mandar(c, b, 'elegirDecision', { asentamientoId: a.id, decisionId: id })) mirada = null;
  });
}
