// La ficha de una tropa: quién es, lo que cuesta y lo que hace en batalla. Es la misma en Reclutar de la plaza y del campamento. Su CSS, en `estilos/reclutar.css`.
import { costeDeLiderazgo, tropasReclutables, type CombateDeTropa, type ProyeccionJugador, type PorTipoDeDano, type TropaReclutable } from '../apiCliente';
import { dibujoA, figura } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import { BRUTO, datosDelArbol, ultimaEraVisible } from './arbolTecnologias';
import { barra, GOLPES } from './casillaObjeto';
import { ROMANO } from './fichaCombate';
import { grafoDe, nombreEdificio } from './grafoTropas';
import { miles } from './juegoVisual';
import { cuantos, escapar, letrero, tier, tropa } from './piezas';
import { rarezaDeTropa } from './tropaConColor';
import { adoptadasDe, cifra, FLECHA } from './ventanaPlaza';

/** Los plegables abiertos, que siguen así al repintar. */
const abiertos = new Set<string>();
const plegable = (id: string, titulo: string, html: string): string => `<details class="ra-det" data-plegable="${id}"${abiertos.has(id) ? ' open' : ''}><summary>${titulo}</summary>${html}</details>`;
export const recordarPlegables = (cuerpo: HTMLElement): void => cuerpo.querySelectorAll<HTMLDetailsElement>('[data-plegable]').forEach((d) => d.addEventListener('toggle', () => { abiertos[d.open ? 'add' : 'delete'](d.dataset.plegable!); }));

/** De dónde sale una materia prima. */
const origenDe = (r: string): string[] => (BRUTO[r] ? [`Viene de ${BRUTO[r].donde}`] : []);
/** Lo que se gasta y lo que hay. */
export const ranura = (imagen: string, pide: number, hay: number, nombre: string, detalle: string[] = []): string =>
  `<span class="ra-ran${hay < pide ? ' ra-no' : ''}" tabindex="0"${letrero(nombre, [`Pide ${miles(pide)} y hay ${miles(hay)}`, ...detalle])}>${imagen}<b>${miles(pide)}</b><small>${hay < pide ? `Faltan ${miles(pide - hay)}` : `Hay ${miles(hay)}`}</small></span>`;
export const ranuraDeRecurso = (r: string, pide: number, hay: number): string => ranura(dibujoA(`r-${r}`, 38), pide, hay, RECURSO_NOMBRE[r] ?? r, origenDe(r));

export function cabezaDeTropa(t: TropaReclutable, donde: string): string {
  const cifras: [number, string, string][] = [[t.unidadesPorDefecto, 'hombres', 'Los que forman la tropa completa'], [costeDeLiderazgo(t.id), 'Liderazgo', 'Lo que pesa al llevarla contigo'], [t.poderBase ?? 0, 'poder', 'Lo que vale en batalla']];
  return `<div class="bp-fc ra-fc"><span class="bp-fig">${figura(`t-${t.id}`, 92)}</span><span><b>${escapar(t.nombre)}</b>${tier(t.id)}<small>${escapar(donde)}</small>
    <span class="ra-tres">${cifras.map(([n, que, detalle]) => `<span${letrero(que[0]!.toUpperCase() + que.slice(1), [detalle])}><b>${cifra(n)}</b>${que}</span>`).join('')}</span></span></div>`;
}

const mayor = (x: PorTipoDeDano): number => Math.max(x.perforante, x.cortante, x.contundente);
/** Las cifras de una tropa en batalla, enteras. `mas`: otras que van delante (HTML). */
export function cifrasDeCombate(c: CombateDeTropa, mas = ''): string {
  const tabla: [string, PorTipoDeDano, string][] = [['Daño', c.dano, ''], ['Atraviesa', c.penetracion, ' %'], ['Defensa', c.defensa, ' %'], ['Alivio', c.alivio, ' %']];
  return `<table class="ra-tab"><thead><tr><td></td>${GOLPES.map(([, id, n]) => `<th scope="col">${dibujoA(id, 24)}${n}</th>`).join('')}</tr></thead><tbody>${
    tabla.map(([nombre, x, unidad]) => `<tr><th scope="row">${nombre}</th>${GOLPES.map(([g]) => `<td${x[g] ? '' : ' class="ra-cero"'}>${cifra(x[g])}${unidad}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="ra-otras">${mas}<span>Un golpe cada <b>${cifra(c.cadencia)} s</b></span><span>Alcance <b>${cifra(c.alcance)} m</b></span><span>Bloqueo <b>${cifra(c.bloqueo)}</b></span>${c.municion ? `<span>Puntería <b>${cifra(c.precision ?? 0)}</b></span><span>Tiros <b>${c.municion}</b></span>` : ''}</p>`;
}
function enBatalla(t: TropaReclutable, c: CombateDeTropa): string {
  const todas = tropasReclutables() ?? [], tope = (de: (x: TropaReclutable) => number | undefined): number => Math.max(1, ...todas.map((x) => de(x) ?? 0));
  const fila = (id: string, nombre: string, de: (x: TropaReclutable) => number | undefined, detalle: string, unidad = ''): string => {
    const valor = de(t) ?? 0;
    return `<span class="ra-bar"${letrero(nombre, [detalle])}>${dibujoA(id, 26)}<em>${nombre}</em>${barra(valor / tope(de), 'o')}<b>${cifra(valor)}${unidad}</b></span>`;
  };
  const [, dibujoDelGolpe, golpe] = GOLPES.find(([g]) => c.dano[g] === mayor(c.dano))!, lejos = Boolean(c.municion);
  return `<h4 class="bp-h4">En batalla</h4><div class="ra-bars">${[
    fila('vitalidad', 'Vida', (x) => x.combate?.vida, 'La de cada hombre'), fila(dibujoDelGolpe, 'Pega', (x) => x.combate && mayor(x.combate.dano), `Sobre todo, de ${golpe.toLowerCase()}`),
    fila('objetivo', 'Atraviesa', (x) => x.combate && mayor(x.combate.penetracion), 'La defensa del rival que no cuenta', ' %'),
    lejos ? fila('t-arqueros', 'Alcance', (x) => (x.combate?.municion ? x.combate.alcance : 0), `${c.municion} tiros cada hombre`, ' m') : fila('armadura', 'Se cubre', (x) => x.combate?.bloqueo, 'Lo que aguanta el escudo'),
    fila('defensa', 'Defensa', (x) => x.combate && mayor(x.combate.defensa), 'Lo que para de cada golpe', ' %'), fila('columna', 'Velocidad', (x) => x.velocidad, 'En marcha'),
  ].join('')}</div>
  ${plegable('cifras', 'Todas las cifras', cifrasDeCombate(c))}`;
}

/** De dónde sale el equipo de una tropa: cada pieza con su taller y lo que gasta, hasta lo que se saca de la tierra. */
function cadena(t: TropaReclutable, adoptadas: string[]): string {
  const D = datosDelArbol();
  if (!D) return '';
  const vistas = new Set<string>(), ver = (r: string): void => { if (!vistas.has(r) && D.recetas[r]) { vistas.add(r); Object.keys(D.recetas[r].consume).forEach(ver); } };
  Object.keys(t.costoEquipo).forEach(ver);
  return [...vistas].map((r) => {
    const { edificio, nivel, tec, consume } = D.recetas[r]!;
    return `<div class="ra-cad"><span class="ra-de">${Object.entries(consume).map(([x, n]) => `<span tabindex="0"${letrero(RECURSO_NOMBRE[x] ?? x, [`${cifra(n)} por cada unidad`, ...origenDe(x)])}>${dibujoA(`r-${x}`, 26)}<b>${cifra(n)}</b></span>`).join('')}</span>${FLECHA}
      <span class="ra-tal">${dibujoA(`e-${edificio}`, 34)}<small>${escapar(nombreEdificio(edificio))} ${ROMANO[nivel] ?? nivel}</small>${tec && !adoptadas.includes(tec) ? `<small class="ra-ojo">Pide ${escapar(D.tec[tec]?.nombre ?? tec)}</small>` : ''}</span>${FLECHA}<span class="ra-sale">${dibujoA(`r-${r}`, 34)}<small>${escapar(RECURSO_NOMBRE[r] ?? r)}</small></span></div>`;
  }).join('');
}

/** De qué tropas viene y a cuáles lleva, hasta donde llega la vista de su Facción. */
function parientes(t: TropaReclutable, adoptadas: string[]): string {
  const D = datosDelArbol();
  if (!D) return '';
  const G = grafoDe(D), n = G.nodos.get(t.id)!, hasta = ultimaEraVisible(D, adoptadas), de = n.todos.map((x) => x.de), a = n.hijosTodos.filter((x) => G.nodos.get(x)!.era <= hasta);
  const grupo = (titulo: string, ids: string[]): string => (ids.length ? `<h4 class="bp-h4">${titulo}</h4><div class="ra-minis">${ids.map((x) => `<span>${tropa(x, 50)}<small>${escapar(G.nodos.get(x)!.d.nombre)}</small></span>`).join('')}</div>` : '');
  return de.length || a.length ? plegable('parientes', a.length ? `Abre camino a ${cuantos(a.length, 'tropa')}` : 'De dónde viene', `${grupo('Viene de', de)}${grupo('Lleva a', a)}`) : '';
}

/** Lo que va debajo de lo que cuesta: cómo pelea, de dónde sale su equipo (`equipo`, si lo pone la plaza) y a qué tropas lleva. */
export function detalleDeTropa(p: ProyeccionJugador, t: TropaReclutable, equipo: boolean): string {
  const adoptadas = adoptadasDe(p) ?? [], de = equipo ? cadena(t, adoptadas) : '';
  return `${t.combate ? enBatalla(t, t.combate) : ''}${de ? plegable('equipo', 'De dónde sale su equipo', de) : ''}${parientes(t, adoptadas)}`;
}

/** Una tropa de pie en su patio: los hombres que tienes de ella, su lámina, su nombre y `pie`. */
export const enSuPatio = (t: TropaReclutable, hombres: number | undefined, elegida: boolean, apagada: boolean, pie: string): string =>
  `<button type="button" class="ra-tro con-ti ${rarezaDeTropa(t.id)}${apagada ? ' ra-pobre' : ''}" data-tropa="${escapar(t.id)}" aria-pressed="${elegida}">${
    hombres === undefined ? '' : `<span class="ra-pend${hombres < t.unidadesPorDefecto ? ' ra-baja' : ''}">${hombres}<small>/${t.unidadesPorDefecto}</small></span>`}<span class="ra-pie">${figura(`t-${t.id}`, 74)}</span><b>${escapar(t.nombre)}</b><small>${pie}</small></button>`;
/** El patio de un edificio, con su tropa en el suelo de piedra. */
export const patio = (dib: string, nombre: string, texto: string, tropas: string, falta = false): string =>
  `<section class="ra-patio${falta ? ' ra-falta' : ''}"><div class="ra-casa">${dibujoA(dib, 88)}<span><b>${escapar(nombre)}</b>${escapar(texto)}</span></div><div class="ra-suelo">${tropas}</div></section>`;
