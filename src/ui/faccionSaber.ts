// Facción › Saber: las tecnologías por Eras y por temas, cada una un medallón con el aro que ha llenado el mundo. Su ficha dice lo que falta, lo que abre y lo que cuesta; la aprende el Rey dentro
// de la capital, y la paga el almacén de ella. La siguiente Era se ve al aprender el 30 % de la última.
import { bloqueDeDatos, catalogoDeTecnologia, type ParteLogro, type ProyeccionJugador } from '../apiCliente';
import { dibujoA, figura } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento, CondicionHito } from '../tiposDominio';
import {
  adoptadasEn, BRUTO, CANON_CORTO, ciudadesDe, cupoEra, datosDelArbol, disponer, duracionDeEra, EFECTO_CORTO, eraOrd, erasOrdenadas, estadoDe, estadoDesdeProyeccion, grafoDe, HITO_PUEBLO, mayuscula, metalDe,
  parteCumplida, partesLogro, tecsDeEra, textoContador, ultimaEraVisible, umbralDe, type EstadoArbol, type EstadoCarta, type Grafo,
} from './arbolTecnologias';
import { barra } from './casillaObjeto';
import { confirmar } from './dialogo';
import { abre, chapa, ir, lista, ROMANO, vista, type PestanaDeFaccion } from './faccionComun';
import { misCiudades } from './faccionCiudades';
import { miFaccion, soyRey } from './faccionLogica';
import { acto, cinta, escapar, letrero, tropa, tropitas } from './piezas';
import { dibujoDeFormacion } from './progresionEscuadra';
import { alTocar, cuantoHay, mandar, nada, nombreDeRecurso } from './ventanaPlaza';

interface Arbol { G: Grafo; E: EstadoArbol; visible: number }
const arbolDe = (p: ProyeccionJugador, alCargar?: () => void): Arbol | null => {
  const D = datosDelArbol(alCargar), E = estadoDesdeProyeccion(p);
  return D && E && { G: grafoDe(D), E, visible: ultimaEraVisible(D, E.adoptadas) };
};
const aprendibles = (p: ProyeccionJugador): string[] => { const t = p.tecnologia?.propias; return t ? t.aparecidas.filter((id) => !t.adoptadas.includes(id)) : []; };
export const saberPide = (p: ProyeccionJugador): number => (soyRey(p) ? aprendibles(p).length : 0);

const CLASE: Record<EstadoCarta, string> = { adoptada: 'ya', adoptable: 'puede', revelada: 'aeda', logro: 'hito', bloqueada: 'mundo', futura: 'fut' };
const NOMBRE: Record<EstadoCarta, [string, string]> = {
  adoptada: ['Lo sabéis', '#477a2a'], adoptable: ['Podéis aprenderla', '#a8772a'], revelada: ['La cuenta un Aeda', '#6a4a9a'], logro: ['Os falta algo', '#8a5a34'], bloqueada: ['Al mundo le falta', '#6b5638'], futura: ['Aún no es su Era', '#4d4238'],
};

/** Lo que lleva el mundo de una parte del logro de un saber: entera si ya lo tenéis o lo podéis tener, aunque después haya más ciudades y pida más. */
function llevan({ G, E }: Arbol, id: string, x: ParteLogro, u: number): number {
  return E.adoptadas.includes(id) || E.aparecidas.includes(id) || E.reveladas.has(id) || parteCumplida(G, E, id, x) ? u : Math.min(E.contadores?.[x.contador] ?? 0, u);
}
/** Cuánto del logro del mundo está hecho, de 0 a 1. */
function avanceDelMundo(a: Arbol, id: string): number {
  const l = partesLogro(a.G.D.tec[id]!);
  return l.length ? l.reduce((t, x) => { const u = umbralDe(a.G, a.E, id, x); return t + (u === undefined ? 0 : llevan(a, id, x, u) / Math.max(1, u)); }, 0) / l.length : 1;
}
/** Lo que el mundo lleva de una parte del logro; sin meta todavía, cuándo se sabrá. */
function delMundo(a: Arbol, id: string, x: ParteLogro): string {
  const u = umbralDe(a.G, a.E, id, x), que = escapar(textoContador(x.contador)), era = eraOrd(a.G.D, a.G.D.tec[id]!.era), n = (v: number): string => v.toLocaleString('es-ES');
  if (u === undefined) return `<div><small><b>${mayuscula(que)}</b>. ${era > eraOrd(a.G.D, a.E.eraMundo) ? `Cuánto hará falta se sabrá al empezar la Era ${ROMANO[era]}.` : 'Cuánto hará falta se sabrá al tercer día de la partida, según las ciudades que haya.'}</small></div>`;
  const v = llevan(a, id, x, u), ciudades = `Contaban ${n(ciudadesDe(a.G, a.E, id) ?? 0)}: las que tenían a alguien que había jugado en la última semana.`;
  const pide = x.porPlaza ? [`${n(x.porPlaza)} por cada ciudad del mundo.`, ciudades] : x.unaDeCada ? [`Una de cada ${x.unaDeCada} ciudades del mundo, de ${x.minimo} a ${x.maximo}.`, ciudades] : [];
  return `<div>${barra(v / Math.max(1, u), v >= u ? '' : 'o')}<small${pide.length ? letrero('Entre todas las Facciones', pide) : ''}><b>${n(Math.floor(v))}</b> de ${n(u)} ${que}</small></div>`;
}

/** Con qué dibujo se enseña lo que no abre ninguna tropa o tiene uno mejor; las demás, con la primera tropa que abren. */
const DIBUJO: Record<string, string> = {
  canteria: 'r-piedra', instituciones_civicas: 'e-salaConsejo', metalurgia_cobre: 'r-lingoteCobre', aleacion_bronce: 'r-lingoteBronce', bronce_calidad_militar: 'r-armaBronceCalidad', forja_hierro_temprana: 'r-armaHierro',
  bronce_laminado: 'r-armaduraBronceCalidad', forja_hierro_estandarizada: 'r-armaHierroCalidad', acero_templado: 'yunque', carpinteria_militar: 'e-carpinteria', trabajos_asedio: 'ariete', camino_real: 'caravana',
  logistica_campana: 'alijo', cuerpo_oficiales: 'c-general', ejercito_permanente: 'ejercito', panoplia_bronce: 't-hequetai', pantalla_escaramuzadores: 't-peltastas',
};
function dibujoDeSaber(G: Grafo, id: string, alto: number): string {
  if (id === 'disciplina_formacion') return dibujoDeFormacion('muro_escudos', Math.round(alto * 0.72));
  const primera = G.D.tropas.find((t) => t.tecnologia === id), d = DIBUJO[id] ?? (primera ? `t-${primera.id}` : 'lira');
  return d.startsWith('t-') ? figura(d, Math.round(alto * 1.08)) : dibujoA(d, Math.round(alto * 0.9));
}
/** El medallón de un saber: su dibujo, el aro con lo que lleva el mundo y la marca de su estado. */
function medallon(a: Arbol, id: string, alto: number): string {
  const e = estadoDe(a.G, a.E, id), marca = e === 'adoptada' ? '<i></i>' : e === 'revelada' ? `<i>${dibujoA('lira', 18)}</i>` : e === 'futura' ? `<i>${dibujoA('candado', 16)}</i>` : '';
  return `<span class="fa-med e-${CLASE[e]}" style="--h:${alto}px;--a:${Math.round(avanceDelMundo(a, id) * 360)}deg"><span>${dibujoDeSaber(a.G, id, alto - 14)}</span>${marca}</span>`;
}

// ---------------------------------------------------------------- lo que os toca a vosotros

const edificioDeNivel = (tipo: string, nivel = 1): string => `${EDIFICIO_NOMBRE[tipo] ?? tipo}${nivel > 1 ? ` de nivel ${ROMANO[nivel] ?? nivel}` : ''}`;
function textoDeHito(G: Grafo, c: CondicionHito): string {
  switch (c.tipo) {
    case 'edificio': return HITO_PUEBLO[c.edificio] ? mayuscula(HITO_PUEBLO[c.edificio]!) : `${edificioDeNivel(c.edificio, c.nivelInterno)} en alguna ciudad`;
    case 'tecnologia': return G.D.tec[c.id]?.nombre ?? c.id;
    case 'recursoEnCapital': return `${RECURSO_NOMBRE[c.recurso] ?? c.recurso} en el almacén de la capital`;
    case 'capitalEnNivel': return `La capital en nivel ${ROMANO[c.nivel] ?? c.nivel}, con ${edificioDeNivel(c.conEdificio)}`;
    case 'yacimientoEnTerritorio': return `Un yacimiento de ${nombreDeRecurso(c.recurso)} en vuestras tierras`;
    case 'escuadrasVivas': return `${c.cantidad} escuadras con soldados entre todos`;
    case 'heroesEnFaccion': return `${c.cantidad} ciudadanos`;
    case 'plazaEnNivel': return `Una ciudad de nivel ${ROMANO[c.nivel] ?? c.nivel}`;
    case 'nivelFaccion': return `La Facción en nivel ${c.nivel}`;
    case 'columnasEnMarcha': return `${c.cantidad} columnas en marcha a la vez`;
    case 'edificioEnPlazaDeNivel': return `${edificioDeNivel(c.edificio, c.nivelInterno)} en una ciudad de nivel ${ROMANO[c.nivelPlaza] ?? c.nivelPlaza}`;
  }
}
/** Si lo cumplís ya, con lo que sabe el cliente; `undefined` si no lo sabe (el motor solo lo dice de las que ha contado un Aeda). */
export function cumpleHito(p: ProyeccionJugador, adoptadas: string[], c: CondicionHito): boolean | undefined {
  const f = miFaccion(p), ciudades = misCiudades(p), capital = ciudades.find((a) => a.id === p.tecnologia?.capitalId);
  const tiene = (a: Asentamiento | undefined, tipo: string, nivel = 1): boolean => a?.edificios.some((e) => e.tipo === tipo && e.estado === 'activo' && (e.nivelInterno ?? 1) >= nivel) ?? false;
  switch (c.tipo) {
    case 'edificio': return HITO_PUEBLO[c.edificio] ? undefined : ciudades.some((a) => tiene(a, c.edificio, c.nivelInterno));
    case 'tecnologia': return adoptadas.includes(c.id);
    case 'recursoEnCapital': return Boolean(capital && cuantoHay(capital, c.recurso) >= 1);
    case 'capitalEnNivel': return Boolean(capital && capital.nivel >= c.nivel && tiene(capital, c.conEdificio));
    case 'plazaEnNivel': return ciudades.some((a) => a.nivel >= c.nivel);
    case 'nivelFaccion': return (f?.nivel ?? 0) >= c.nivel;
    case 'heroesEnFaccion': return (f?.ciudadanosIds?.length ?? 0) >= c.cantidad;
    case 'edificioEnPlazaDeNivel': return ciudades.some((a) => a.nivel >= c.nivelPlaza && tiene(a, c.edificio, c.nivelInterno));
    default: return undefined;
  }
}
function vuestro(p: ProyeccionJugador, { G, E }: Arbol, id: string): { c: CondicionHito; cumple: boolean | undefined }[] {
  const r = E.reveladas.get(id), l = r?.hito.length ? r.hito : G.D.tec[id]!.hito, hecho = E.adoptadas.includes(id) || E.aparecidas.includes(id);
  return l.map((c, i) => ({ c, cumple: hecho || (r?.hito.length ? r.cumplidas[i] ?? false : cumpleHito(p, E.adoptadas, c)) }));
}
/** En una línea, qué le falta a un saber que aún no tenéis. */
function queLeFalta(p: ProyeccionJugador, a: Arbol, id: string): string {
  const e = estadoDe(a.G, a.E, id);
  if (e === 'adoptable') return 'Podéis aprenderla ya';
  if (e === 'bloqueada') return partesLogro(a.G.D.tec[id]!).some((x) => umbralDe(a.G, a.E, id, x) === undefined) ? 'Aún no se sabe cuánto pide' : `El mundo va al ${Math.floor(avanceDelMundo(a, id) * 100)}\u00a0%`;
  const falta = vuestro(p, a, id).find((x) => !x.cumple);
  return falta ? `Os falta: ${textoDeHito(a.G, falta.c)}` : 'Os falta algo';
}
/** Lo próximo que podéis aprender: lo que ya se puede y, detrás, lo que más cerca tiene el mundo. Cada uno lleva a su ficha. */
export function htmlLoProximo(p: ProyeccionJugador): string {
  const a = arbolDe(p);
  if (!a) return '';
  const orden: EstadoCarta[] = ['adoptable', 'revelada', 'logro', 'bloqueada'], de = (id: string): number => orden.indexOf(estadoDe(a.G, a.E, id));
  const l = [...a.G.nodos.values()].filter((n) => n.era <= a.visible && de(n.id) >= 0).map((n) => n.id).sort((x, y) => de(x) - de(y) || avanceDelMundo(a, y) - avanceDelMundo(a, x)).slice(0, 3);
  return l.length ? `${cinta('Lo próximo que podéis aprender')}<div class="fa-prox">${l.map((id) => `<button type="button" ${ir('saber', id)}>${medallon(a, id, 50)}<span><b>${escapar(a.G.D.tec[id]!.nombre)}</b>${escapar(queLeFalta(p, a, id))}</span></button>`).join('')}</div>` : '';
}
/** El aviso del Rey con lo que ya se puede aprender. */
export function saberPorAprender(p: ProyeccionJugador): { id: string; nombre: string; dibujo: string } | null {
  const a = arbolDe(p), id = aprendibles(p)[0];
  return a && id && a.G.D.tec[id] ? { id, nombre: a.G.D.tec[id]!.nombre, dibujo: dibujoDeSaber(a.G, id, 32) } : null;
}
export const cuantosSaberes = (p: ProyeccionJugador): { n: number; era: number } => {
  const D = datosDelArbol();
  return { n: p.tecnologia?.propias?.adoptadas.length ?? 0, era: D && p.tecnologia ? eraOrd(D, p.tecnologia.era) : 1 };
};

// ---------------------------------------------------------------- el árbol

const ALTO_FILA = 96, ALTO_TITULO = 30;

function htmlArbol(a: Arbol): string {
  const { G, E, visible } = a, D = G.D, lay = disponer(G, visible), mundo = eraOrd(D, E.eraMundo), ANCHO = lay.NCOL < 5 ? 108 : 80, ancho = ANCHO * lay.NCOL, sel = G.nodos.has(vista.sel) ? vista.sel : null;
  let y = 0;
  const pos = new Map<string, [number, number]>(), carriles = lay.carriles.filter((c) => c.visible), titulos: string[] = [];
  for (const c of carriles) {
    titulos.push(`<h4 style="top:${y}px"><span>${escapar(c.nombre)}</span></h4>`);
    for (const id of c.tecs) { const n = G.nodos.get(id)!; if (n.col !== undefined) pos.set(id, [n.col * ANCHO + ANCHO / 2, y + ALTO_TITULO + n.fila! * ALTO_FILA + 32]); }
    y += ALTO_TITULO + c.filas! * ALTO_FILA;
  }
  const previas = (id: string): string[] => G.nodos.get(id)!.preds.map((x) => x.de);
  const via = new Set<string>(), sube = (id: string): void => { if (via.has(id)) return; via.add(id); previas(id).forEach(sube); };
  if (sel) sube(sel);
  const linea = (de: string, a2: string, clase: string): string => {
    const [x1, y1] = pos.get(de)!, [x2, y2] = pos.get(a2)!, m = (x1 + x2) / 2;
    return `<path class="${clase}" d="M${x1} ${y1}${y1 === y2 ? `L${x2} ${y2}` : `C${m} ${y1} ${m} ${y2} ${x2} ${y2}`}"/>`;
  };
  const mismo = (x: string, z: string): boolean => G.nodos.get(x)!.carril === G.nodos.get(z)!.carril, ids = [...pos.keys()];
  const eras = lay.erasVis.map((x) => ({ x, ancho: lay.colsEra[x.orden]!, clase: x.orden > mundo ? 'fa-gris' : x.orden === mundo ? 'on' : '' })), ultima = erasOrdenadas(D).at(-1)?.orden ?? 1;
  return `<div class="fa-rio"><div class="fa-arbol" style="width:${ancho}px"><div class="fa-eras">${eras.map(({ x, ancho: w, clase }) => `<span class="${clase}" style="flex:${w}"${letrero(`Era ${ROMANO[x.orden] ?? x.orden}, ${x.nombre}`, [
    `Cada saber cuesta ${lista(Object.entries(D.tarifa[x.id] ?? {}).map(([r, n]) => `${n.toLocaleString('es-ES')} de ${nombreDeRecurso(r)}`))}.`, `${mayuscula(duracionDeEra(x, ultima))}.`])} tabindex="0"><b>${ROMANO[x.orden] ?? x.orden}</b>${escapar(x.nombre)}</span>`).join('')}</div>
    <div class="fa-lienzo" style="height:${y}px"><div class="fa-fondo">${eras.map(({ ancho: w, clase }) => `<i class="${clase === 'fa-gris' ? clase : ''}" style="flex:${w}"></i>`).join('')}</div>
      <svg viewBox="0 0 ${ancho} ${y}" width="${ancho}" height="${y}" aria-hidden="true">${ids.flatMap((id) => previas(id).filter((q) => mismo(q, id)).map((q) => linea(q, id, E.adoptadas.includes(q) ? 'si' : ''))).join('')}${[...via].flatMap((id) => previas(id).map((q) => linea(q, id, 'via'))).join('')}</svg>
      ${titulos.join('')}
      ${ids.map((id) => {
        const [x, alto] = pos.get(id)!, n = escapar(D.tec[id]!.nombre), fuera = previas(id).some((q) => !mismo(q, id) && !E.adoptadas.includes(q));
        return `<button type="button" class="fa-tec e-${CLASE[estadoDe(G, E, id)]}${via.has(id) ? ' via' : ''}" ${abre(id)} style="left:${x}px;top:${alto}px">${medallon(a, id, 56)}<b>${n}</b>${fuera ? '<u>+</u>' : ''}</button>`;
      }).join('')}</div></div></div>`;
}

function pintar(a: Arbol): string {
  const { G, E, visible } = a, D = G.D, eras = erasOrdenadas(D), ultima = eras.at(-1)?.orden ?? 1, actual = eras.find((x) => x.id === E.eraMundo), detras = eras.find((x) => x.orden === visible + 1), hay = new Set([...G.nodos.values()].filter((n) => n.era <= visible).map((n) => CLASE[estadoDe(G, E, n.id)]));
  const leyenda = ([['ya', 'Lo sabéis'], ['puede', 'Podéis'], ['aeda', 'La cuenta un Aeda'], ['hito', 'Os falta algo'], ['mundo', 'Al mundo le falta'], ['fut', 'Aún no es su Era']] as const).filter(([c]) => hay.has(c)).map(([c, t]) => `<span><i class="e-${c}"></i>${t}</span>`).join('');
  return `${actual ? `<div class="fa-mundo">${dibujoA('aedas', 46)}<span><b>El mundo está en la Era ${ROMANO[actual.orden] ?? actual.orden}, ${escapar(actual.nombre)}</b>${mayuscula(duracionDeEra(actual, ultima))}.${actual.orden < ultima ? ' Acaba antes si entre todos se cumplen sus logros.' : ''}</span></div>` : ''}
    <div class="fa-ley">${leyenda}</div>${htmlArbol(a)}
    ${detras ? `<div class="fa-cuarta">${dibujoA('porton', 54)}<span><b>Era ${ROMANO[detras.orden] ?? detras.orden}, ${escapar(detras.nombre)}</b>Veréis sus ${tecsDeEra(D, detras.orden).length} saberes al aprender ${cupoEra(D, visible)} de la ${ROMANO[visible] ?? visible}. Lleváis ${adoptadasEn(D, E.adoptadas, visible)}.</span></div>` : ''}
    <details class="fa-det"${logrosAbiertos ? ' open' : ''}><summary>Lo que ya ha logrado el mundo</summary><div>${E.logros.map((l) => `<span>${dibujoA('laurel', 20)}${l.umbral.toLocaleString('es-ES')} ${escapar(textoContador(l.contador))}</span>`).join('') || '<p class="fa-nadie">Nada todavía.</p>'}</div></details>`;
}
/** Si están abiertos los logros del mundo: se conserva al repintar. */
let logrosAbiertos = false;

// ---------------------------------------------------------------- la ficha de un saber

/** Lo que abre un saber: el dibujo, qué es y a qué alto. */
function cosasQueAbre({ G }: Arbol, id: string): [string, string, number][] {
  const D = G.D, k = D.tec[id]!, metal = metalDe(id);
  const niveles = Object.entries(D.edificios).flatMap(([t, x]) => [...(x.construir.tec === id ? [[t, 0] as const] : []), ...Object.entries(x.niveles).filter(([, l]) => l.tec === id).map(([n]) => [t, Number(n)] as const)]);
  const EFECTO: Record<string, [string, string]> = { disciplina_formacion: ['defensa', 'Muro de escudos y otras formaciones cerradas'], ejercito_permanente: ['ejercito', EFECTO_CORTO.ejercito_permanente!], logistica_campana: ['alijo', EFECTO_CORTO.logistica_campana!], instituciones_civicas: ['ciudad4', 'Ciudades de nivel IV'] };
  return [
    ...D.tropas.filter((t) => t.tecnologia === id).map((t): [string, string, number] => [`t-${t.id}`, t.nombre, 62]),
    ...niveles.map(([t, n]): [string, string, number] => [`e-${t}`, `${EDIFICIO_NOMBRE[t] ?? t}${n ? ` ${ROMANO[n] ?? n}` : ''}`, 48]),
    ...Object.entries(D.recetas).filter(([, r]) => r.tec === id).map(([r]): [string, string, number] => [`r-${r}`, RECURSO_NOMBRE[r] ?? r, 40]),
    ...Object.entries(BRUTO).filter(([, r]) => r.tec === id).map(([r]): [string, string, number] => [`r-${r}`, `Sacar ${nombreDeRecurso(r)}`, 40]),
    ...(k.bonusProduccion ? [[`r-${k.bonusProduccion.recurso}`, `${RECURSO_NOMBRE[k.bonusProduccion.recurso] ?? k.bonusProduccion.recurso} ×${String(k.bonusProduccion.factor).replace('.', ',')}`, 42] as [string, string, number]] : []),
    ...(EFECTO[id] ? [[...EFECTO[id]!, 42] as [string, string, number]] : []),
    ...(metal ? [['armeria', `Equipo de héroe de ${metal}`, 42] as [string, string, number]] : []),
    ...(CANON_CORTO[id] ? [['ariete', `${CANON_CORTO[id]}, aún sin efecto`, 42] as [string, string, number]] : []),
  ];
}
const dibujoDeCosa = (dib: string, alto: number): string => (dib.startsWith('t-') ? tropa(dib.slice(2), alto) : dibujoA(dib, alto));
function loQueAbre(a: Arbol, id: string): string {
  const l = cosasQueAbre(a, id);
  return l.length ? `<div class="fa-abren">${l.map(([dib, texto, alto]) => `<span>${dibujoDeCosa(dib, alto)}<small>${escapar(texto)}</small></span>`).join('')}</div>` : '';
}

/** Un saber para las demás ventanas: su nombre, su Era, su medallón, en pequeño lo que abre y los que hay que aprender antes. */
export function saber(p: ProyeccionJugador, id: string, alto: number, alCargar?: () => void): { nombre: string; era: number; medallon: string; abre: string; antes: string[] } | null {
  const a = arbolDe(p, alCargar), k = a?.G.D.tec[id];
  if (!a || !k) return null;
  return {
    nombre: k.nombre, era: a.G.nodos.get(id)?.era ?? 1, medallon: medallon(a, id, alto),
    abre: cosasQueAbre(a, id).map(([dib, texto, h]) => (dib.startsWith('t-') ? dibujoDeCosa(dib, 46) : `<span tabindex="0"${letrero(texto)}>${dibujoDeCosa(dib, Math.round(h * 0.78))}</span>`)).join(''),
    antes: k.hito.flatMap((c) => (c.tipo === 'tecnologia' && !a.E.adoptadas.includes(c.id) ? [a.G.D.tec[c.id]?.nombre ?? c.id] : [])),
  };
}

function ficha(p: ProyeccionJugador, a: Arbol, id: string): string {
  const { G, E, visible } = a, D = G.D, n = G.nodos.get(id)!, k = n.d, e = estadoDe(G, E, id), partes = partesLogro(k), capital = misCiudades(p).find((x) => x.id === p.tecnologia?.capitalId), coste = Object.entries(D.tarifa[k.era] ?? {}), hay = (r: string): number => (capital ? cuantoHay(capital, r) : 0);
  const venta = catalogoDeTecnologia()?.AEDAS.venta, aeda = e === 'revelada' && venta && eraOrd(D, k.era) <= venta.ordenEraMaximo ? (D.tarifa[k.era]?.oro ?? 0) * venta.factorOro : null;
  const antes = e === 'bloqueada' ? G.logroDe(id).filter((q) => (G.nodos.get(q)?.era ?? 99) <= visible) : [], abren = loQueAbre(a, id);
  const piden = D.tropas.filter((t) => t.tecnologia !== id && G.accTropa.get(t.id)?.tecs.has(id) && [...G.accTropa.get(t.id)!.tecs.keys()].every((q) => (G.nodos.get(q)?.era ?? 0) <= visible)).map((t) => t.id);
  const falta = coste.filter(([r, c]) => c > hay(r)), dentro = capital && p.heroe.ubicacion.tipo === 'asentamiento' && p.heroe.ubicacion.asentamientoId === capital.id, nombreCapital = escapar(capital?.nombre ?? '');
  const accion = e !== 'adoptable' ? '' : !soyRey(p) ? '<span class="fa-mot">La aprende el Rey, dentro de la capital.</span>' : !capital ? '<span class="fa-mot">La paga la capital: fundad antes vuestra primera ciudad.</span>'
    : falta.length ? `<span class="fa-mot">En ${nombreCapital} ${falta.length > 1 || falta[0]![1] - hay(falta[0]![0]) !== 1 ? 'faltan' : 'falta'} ${lista(falta.map(([r, c]) => `${Math.ceil(c - hay(r)).toLocaleString('es-ES')} de ${nombreDeRecurso(r)}`))}.</span>`
      : !dentro ? `<span class="fa-mot">Entra en ${nombreCapital} para aprenderla.</span>` : acto('Aprenderla', `data-fa-aprende="${escapar(id)}"`, { clase: 'fuerte' });
  return `<div class="bp-fc">${medallon(a, id, 78)}<span><b>${escapar(k.nombre)}</b>${chapa(...NOMBRE[e])}<small>Era ${ROMANO[eraOrd(D, k.era)] ?? ''}, ${escapar(D.eras[k.era]?.nombre ?? '')}</small></span></div>
    ${k.deArranque ? '<p class="fa-pie">Toda Facción la sabe desde que nace.</p>' : ''}
    ${partes.length ? `<div class="fa-req"><h4>El mundo</h4>${partes.map((x) => delMundo(a, id, x)).join('')}
      ${antes.length ? `<p>Alguien del mundo ha de saber antes ${escapar(lista(antes.map((q) => D.tec[q]!.nombre)))}.</p>` : ''}${aeda === null ? '' : `<p>${dibujoA('lira', 24)}La descubrió otra Facción y os la ha contado un Aeda. Uno de paso por vuestra ciudad os la vende por ${aeda.toLocaleString('es-ES')} de oro, sin pediros lo de abajo.</p>`}</div>` : ''}
    ${k.hito.length ? `<div class="fa-req"><h4>Vosotros</h4><ul>${vuestro(p, a, id).map(({ c, cumple }) => { const dentroLi = `<i class="${cumple ? 'si' : cumple === undefined ? 'nose' : ''}"></i>${escapar(textoDeHito(G, c))}`; return `<li>${c.tipo === 'tecnologia' && !cumple && (G.nodos.get(c.id)?.era ?? 99) <= visible ? `<button type="button" class="fa-lig" ${ir('saber', c.id)}>${dentroLi}</button>` : `<span>${dentroLi}</span>`}</li>`; }).join('')}</ul></div>` : ''}
    ${abren || piden.length ? `<div class="fa-req">${abren ? `<h4>Abre</h4>${abren}` : ''}${piden.length ? `<h4>Hace falta para</h4>${tropitas(piden, 44)}` : ''}</div>` : ''}
    ${e === 'adoptada' || e === 'futura' || !coste.length ? '' : `<div class="fa-cuesta"><small>${capital ? `Lo paga ${nombreCapital}` : 'Cuesta'}</small>${coste.map(([r, c]) => `<span class="${capital && c > hay(r) ? 'no' : ''}">${dibujoA(`r-${r}`, 28)}<b>${c.toLocaleString('es-ES')}</b>${capital ? `<small>hay ${Math.floor(hay(r)).toLocaleString('es-ES')}</small>` : ''}</span>`).join('')}</div>`}
    ${accion ? `<div class="bp-act">${accion}</div>` : ''}`;
}

export const PESTANA_SABER: PestanaDeFaccion = {
  pintar: (p, repintar) => {
    const a = arbolDe(p, repintar);
    if (!a) return { html: nada('aeda', 'Un momento', 'Está llegando lo que sabéis.') };
    const n = a.G.nodos.get(vista.sel);
    return { html: pintar(a), ficha: n && n.era <= a.visible ? ficha(p, a, n.id) : undefined };
  },
  cablear: (c) => {
    c.cuerpo.querySelector('.fa-det')?.addEventListener('toggle', (ev) => { logrosAbiertos = (ev.currentTarget as HTMLDetailsElement).open; });
    alTocar(c.cuerpo, 'data-fa-aprende', async (tecnologiaId, b) => {
      const p = c.proyeccion, k = datosDelArbol()?.tec[tecnologiaId];
      if (!k) return;
      const coste = lista(Object.entries(bloqueDeDatos<Record<string, Record<string, number>>>('TARIFA_ADOPCION')?.[k.era] ?? {}).map(([r, n]) => `${n.toLocaleString('es-ES')} de ${nombreDeRecurso(r)}`));
      if (await confirmar(`${misCiudades(p).find((x) => x.id === p.tecnologia?.capitalId)?.nombre ?? 'La capital'} paga ${coste}.`, { titulo: `¿Aprender ${k.nombre}?`, aceptar: 'Aprenderla' })) await mandar(c, b, 'adoptarTecnologia', { faccionId: p.faccionId, tecnologiaId });
    });
  },
};
