// La guía de quien llega (motor, `Tutorial_Elige_Casa.md`): seis capítulos que son misiones de tu héroe; del tercero al quinto dependen de lo elegido en «Elige casa». Aquí, sin pintar, por cuál vas,
// qué pasos tiene y qué hace su botón. La pinta `guia.ts`; lo que hace cada botón, en `main.ts`.
import { bloqueDeDatos, costoDeRefundacion, distanciasDeFundar, type ProyeccionJugador } from '../apiCliente';
import type { CampamentoBandido, CampamentoMercenarios, ObraDeMapa, Point, RamaDeLaGuia, RecompensaMision } from '../tiposDominio';
import { campamentoActual, vivesEn } from './campamento';
import { tieneCargoEnPlaza, type CargoDePlaza } from './cargosPlaza';
import { miColumna } from './ejercitos';
import { estadoCliente } from './estadoCliente';
import { nuestrasCiudades, soyRecluta, soyRey } from './faccionLogica';
import type { VentanaPlaza } from './ganchos';
import { misionesDe, textoDeMision } from './misiones';
import { distancia } from './pueblos';
import { aLaPuerta } from './puerta';
import { premiosDeMision, type Premio } from './recompensasMision';
import { pides, tablonDePlaza } from './tablonLogica';

/** Lo que hace el botón de un paso. */
export type AccionDeGuia =
  | { tipo: 'cartas' | 'salir' | 'fundar' | 'tablon' }
  | { tipo: 'faccion'; lado: 'entrar' | 'crear' }
  | { tipo: 'ventana'; ventana: VentanaPlaza; parte?: string }
  | { tipo: 'bandidos' | 'obra'; id: string; posicion: Point }
  | { tipo: 'marchar' | 'mapa'; posicion: Point }
  | { tipo: 'entrar'; en: { campamentoId: string } | { asentamientoId: string } };
type Boton = [texto: string, accion: AccionDeGuia];
export interface BienPedido { recurso: string; hay: number; de: number }
export interface PasoDeGuia { texto: string; hecho: boolean; nota?: string; bienes?: BienPedido[]; boton?: Boton }
export interface Capitulo {
  n: number;
  /** La misión por cobrar. */
  mision?: string;
  titulo: string;
  para: string;
  dibujo: string;
  estado: 'hecho' | 'saltado' | 'cobrar' | 'ahora' | 'luego';
  pasos: PasoDeGuia[];
  premios: Premio[];
  /** Con uno de sus pasos basta. */
  basta: boolean;
  /** Le falta la carta de «Elige casa». */
  sinCarta: boolean;
}
export type Precio = Record<string, number> | null;

const MISIONES: readonly (readonly string[])[] = [['C1'], ['C2'], ['C3U', 'C3F'], ['C4U', 'C4F'], ['C5U', 'C5F'], ['C6']];
export const CAPITULOS = MISIONES.length;
const DIBUJO = ['bandidos1', 'carpa', 'hogar', 'r-trigo', 'tribuna', 'reunion'];
const PARA: Record<string, string> = {
  C1: 'Los de nivel I son los más flojos.', C2: 'Con un mercenario os lleváis el doble de madera.', C3U: 'Entras y vives en su ciudad.', C3F: 'Con tu mercenario la llenas en media hora.',
  C4U: 'Sin trigo, la gente pasa hambre.', C4F: 'Lo primero, comer y tener piedra.', C5U: 'Pagan en oro, medallas y planos.', C5F: 'Así pide ayuda tu ciudad.', C6: 'Haz una de las tres.',
};
const laMisionDe = (n: number, rama: RamaDeLaGuia | undefined): string | undefined => { const l = MISIONES[n - 1]!; return l.length === 1 ? l[0] : rama && l[rama === 'unirse' ? 0 : 1]; };

// ---------------------------------------------------------------- lo que lleva cada paso

/** Tu campamento: donde vives, en el que estás o el que conozcas. */
const tuCampamento = (p: ProyeccionJugador): CampamentoMercenarios | undefined => p.campamentosMercenarios.find((c) => c.residentesIds.includes(p.heroeId)) ?? campamentoActual(p) ?? p.campamentosMercenarios[0];
const enElMundo = (p: ProyeccionJugador): Point | undefined => (p.heroe.ubicacion.tipo === 'columna' ? miColumna(p)?.posicionActual : undefined);

/** Lleva a esa ventana de tu campamento: la abre, entra en él o marcha hasta su puerta. */
function enTuCampamento(p: ProyeccionJugador, texto: string, ventana: VentanaPlaza): Boton | undefined {
  const c = tuCampamento(p), yo = enElMundo(p);
  if (!c) return undefined;
  if (campamentoActual(p)?.id === c.id) return [texto, { tipo: 'ventana', ventana }];
  if (!yo) return ['Salir al mundo', { tipo: 'salir' }];
  return aLaPuerta(p, yo, c.posicion) ? ['Entrar en el campamento', { tipo: 'entrar', en: { campamentoId: c.id } }] : ['Volver al campamento', { tipo: 'marchar', posicion: c.posicion }];
}
const buscarCasa = (p: ProyeccionJugador): Boton => ['Ver quién busca gente', campamentoActual(p) ? { tipo: 'ventana', ventana: 'tablon' } : { tipo: 'faccion', lado: 'entrar' }];
const verElTablon = (p: ProyeccionJugador): Boton => (p.faccionId ? ['Ver el tablón', { tipo: 'tablon' }] : buscarCasa(p));
/** Lleva a esa ventana de tu ciudad, o te enseña el camino. */
function enTuCiudad(p: ProyeccionJugador, texto: string, accion: AccionDeGuia): Boton | undefined {
  const a = p.asentamientos[0], yo = enElMundo(p), cerca = nuestrasCiudades(p, yo ?? tuCampamento(p)?.posicion)[0];
  if (!p.faccionId) return buscarCasa(p);
  if (a?.faccionId === p.faccionId) return [texto, accion];
  if (cerca && yo && aLaPuerta(p, yo, cerca.posicion)) return ['Entrar en la ciudad', { tipo: 'entrar', en: { asentamientoId: cerca.id } }];
  return cerca && ['Ver el camino', { tipo: 'mapa', posicion: cerca.posicion }];
}
/** Los bandidos a por los que ir: los del campamento de mercenarios antes que otros más cercanos; con `flojos`, los de menos nivel. */
export function bandidosParaIr(p: ProyeccionJugador, flojos: boolean): CampamentoBandido | undefined {
  const c = tuCampamento(p), yo = enElMundo(p) ?? c?.posicion ?? { x: 0, y: 0 }, orden = (x: CampamentoBandido): number => Number(x.campamentoMercenariosId !== c?.id);
  return [...(p.campamentosBandidos ?? [])].sort((a, b) => (flojos ? a.nivel - b.nivel : 0) || orden(a) - orden(b) || distancia(a.posicion, yo) - distancia(b.posicion, yo))[0];
}
function aPorBandidos(p: ProyeccionJugador, texto: string, hecho: boolean, flojos = false): PasoDeGuia {
  if (!enElMundo(p)) return { texto, hecho, boton: ['Salir a por ellos', { tipo: 'salir' }] };
  const x = bandidosParaIr(p, flojos);
  return x ? { texto, hecho, boton: ['Ir a por ellos', { tipo: 'bandidos', id: x.id, posicion: x.posicion }] } : { texto, hecho, nota: 'Búscalos alrededor de tu campamento.' };
}

/** El último Fondo visto en cada campamento: fuera de él puede no llegar, y lo reunido no debe bajar por eso. */
const fondosVistos = new Map<string, Record<string, number>>();
function fondoDe(p: ProyeccionJugador, c: CampamentoMercenarios): Record<string, number> {
  const clave = `${c.id}|${p.faccionId}`, ahora = c.fondos[p.faccionId ?? ''];
  if (ahora) fondosVistos.set(clave, ahora);
  return ahora ?? fondosVistos.get(clave) ?? {};
}
/** Lo que tienes a mano: tu carro y, si vives donde estás, tu almacén. */
export function aMano(p: ProyeccionJugador, vives: boolean): Record<string, number> {
  const suma: Record<string, number> = {};
  for (const [r, n] of [vives ? p.heroe.almacenPersonal : {}, miColumna(p)?.suministro ?? p.heroe.carro].flatMap((x) => Object.entries(x ?? {}))) suma[r] = (suma[r] ?? 0) + Math.floor(n);
  return suma;
}
export const pedidos = (precio: Precio, hay: Record<string, number>): BienPedido[] => Object.entries(precio ?? {}).map(([recurso, de]) => ({ recurso, de, hay: Math.min(de, Math.floor(hay[recurso] ?? 0)) }));

const CREARLA: Boton = ['Crear tu Facción', { tipo: 'faccion', lado: 'crear' }];
const laCaravana = (p: ProyeccionJugador) => p.caravanas.find((k) => k.tipo === 'construccion' && k.faccionId === p.faccionId);
function llenarla(p: ProyeccionJugador, precio: Precio): PasoDeGuia {
  const texto = 'Llena la caravana', c = tuCampamento(p);
  if (laCaravana(p)) return { texto, hecho: true };
  if (!p.faccionId) return { texto, hecho: false, boton: CREARLA };
  if (!c) return { texto, hecho: false };
  const bienes = pedidos(precio, fondoDe(p, c)), faltan = bienes.filter((x) => x.hay < x.de), llevas = aMano(p, vivesEn(p, c));
  if (bienes.length && !faltan.length) return soyRecluta(p) ? { texto, hecho: false, bienes, nota: 'Ya está todo. La compra alguien que no sea Recluta.' } : { texto, hecho: false, bienes, nota: 'Ya está todo: cómprala.', boton: enTuCampamento(p, 'Comprarla', 'fondo') };
  if (faltan.some((x) => (llevas[x.recurso] ?? 0) >= 1)) return { texto, hecho: false, bienes, boton: enTuCampamento(p, 'Poner lo que llevas', 'fondo') };
  return { ...aPorBandidos(p, texto, false), bienes };
}
function fundarla(p: ProyeccionJugador, hecho: boolean, precio: Precio): PasoDeGuia {
  const texto = 'Funda tu ciudad', k = laCaravana(p), columna = miColumna(p), recluta = soyRecluta(p);
  if (hecho) return { texto, hecho };
  if (columna?.caravanaFundacionId && columna.liderId === p.heroeId && !recluta) return { texto, hecho, nota: `Lejos de otras ciudades, y a ${distanciasDeFundar().campamentos} o más de un campamento.`, boton: ['Elegir dónde', { tipo: 'fundar' }] };
  if (!k) return { nota: 'Os habéis quedado sin caravana: llenad otra.', ...llenarla(p, precio), texto };
  if (k.estado !== 'disponible') return { texto, hecho, nota: k.estado === 'adjunta' ? 'La lleva un ejército de los tuyos: funda su Líder.' : 'Tu caravana vuelve sola a su campamento.' };
  if (recluta) return { texto, hecho, nota: 'La caravana espera en el campamento. Se la lleva alguien que no sea Recluta.' };
  return { texto, hecho, nota: 'La caravana espera en el campamento: sal como ejército y te la llevas.', boton: campamentoActual(p) ? ['Salir con la caravana', { tipo: 'salir' }] : enTuCampamento(p, '', 'fondo') };
}

/** Lo que manda una silla de tu ciudad: si no la tienes, antes toca sentarse. */
function conSilla(p: ProyeccionJugador, paso: PasoDeGuia, ...sillas: CargoDePlaza[]): PasoDeGuia {
  const a = p.asentamientos[0];
  if (paso.hecho || !a || a.faccionId !== p.faccionId || sillas.some((s) => tieneCargoEnPlaza(p, a, s))) return paso;
  return soyRey(p) ? { ...paso, nota: 'Antes, siéntate de Gobernador.', boton: ['Ver las sillas', { tipo: 'ventana', ventana: 'gobierno', parte: 'cargos' }] } : { ...paso, nota: 'Lo hace el Gobernador: pídele al Rey esa silla.', boton: undefined };
}

/** Levantar una aldea o una cantera: marcarla en tu ciudad y, con la obra ya en el mapa, llevarle lo que pide. */
function levantar(p: ProyeccionJugador, texto: string, hecho: boolean, esEsa: (o: ObraDeMapa) => boolean): PasoDeGuia {
  const o = hecho ? undefined : p.obrasDeMapa?.find((x) => x.propia && esEsa(x));
  if (!o) return conSilla(p, { texto, hecho, boton: enTuCiudad(p, 'Abrir Territorio', { tipo: 'ventana', ventana: 'territorio' }) }, 'gobernador', 'maestroObras');
  if (o.terminaEn !== undefined) return { texto, hecho, nota: 'La obra ya tiene todo: espera a que acabe.' };
  return { texto, hecho, nota: 'Llévale a la obra lo que le falta, en tu carro.', bienes: pedidos(o.requerido, o.entregado), boton: enElMundo(p) ? ['Ir a la obra', { tipo: 'obra', id: o.id, posicion: o.posicion }] : ['Salir con ello', { tipo: 'salir' }] };
}

const PASOS: Record<string, (p: ProyeccionJugador, ya: (contador: string) => boolean, precio: Precio) => PasoDeGuia[]> = {
  C1: (p, ya) => [aPorBandidos(p, 'Gana a unos bandidos de nivel I', ya('bandidos'), true)],
  C2: (p, ya) => [
    { texto: 'Contrata a un mercenario', hecho: Boolean(p.heroe.sequito?.length), boton: enTuCampamento(p, 'Ver quién se ofrece', 'mercenarios') },
    aPorBandidos(p, 'Gana a otros bandidos con él', ya('bandidos_acompanado')),
  ],
  C3U: (p, ya) => [
    { texto: 'Entra en una Facción', hecho: Boolean(p.faccionId), boton: buscarCasa(p) },
    { texto: 'Viaja a su ciudad', hecho: ya('en_ciudad_propia'), boton: enTuCiudad(p, '', { tipo: 'salir' }) },
  ],
  C3F: (p, _ya, precio) => [{ texto: 'Crea tu Facción', hecho: Boolean(p.faccionId), boton: CREARLA }, llenarla(p, precio)],
  C4U: (p, ya) => [{ texto: 'Deja trigo en el almacén', hecho: ya('trigo_dejado'), nota: aMano(p, p.heroe.residenciaId === p.asentamientos[0]?.id)['trigo'] ? undefined : 'Tráelo en tu carro: lo guardan los bandidos.', boton: enTuCiudad(p, 'Abrir el almacén', { tipo: 'ventana', ventana: 'almacen', parte: 'carro' }) }],
  C4F: (p, ya, precio) => [
    fundarla(p, ya('ciudad_fundada'), precio),
    levantar(p, 'Levanta una aldea', ya('aldea_en_pie'), (o) => o.tipo === 'aldea'),
    levantar(p, 'Levanta una cantera', ya('cantera_en_pie'), (o) => o.tipo === 'pueblo' && estadoCliente.mapaCache?.mapa.nodos.find((n) => n.id === o.nodoId)?.tipo === 'piedra'),
    conSilla(p, { texto: 'Elige el trazado', hecho: ya('trazado_elegido'), boton: enTuCiudad(p, 'Elegirlo', { tipo: 'ventana', ventana: 'gobierno', parte: 'decisiones' }) }, 'gobernador'),
  ],
  C5U: (p, ya) => [
    { texto: 'Coge un encargo del tablón', hecho: misionesDe(p, 'tablon').length > 0, boton: verElTablon(p) },
    { texto: 'Cúmplelo y recoge el premio', hecho: ya('encargos_cobrados'), boton: verElTablon(p) },
  ],
  C5F: (p, ya) => {
    const d = tablonDePlaza(p), cuelga: PasoDeGuia = { texto: 'Cuelga un encargo para tu ciudad', hecho: d?.tablon.encargos.some((e) => e.autorId === p.heroeId) ?? false, boton: verElTablon(p) };
    return [d && !pides(p, d).length ? conSilla(p, cuelga) : cuelga, { texto: 'Cúmplelo tú', hecho: ya('encargo_propio_cumplido'), boton: verElTablon(p) }];
  },
  C6: (p) => {
    const yo = enElMundo(p), boton: Boton = yo ? ['Ver quién hay cerca', { tipo: 'mapa', posicion: yo }] : ['Salir al mundo', { tipo: 'salir' }];
    return ['Mira de cerca una columna', 'Escolta una caravana', 'Pelea con otro jugador'].map((texto) => ({ texto, hecho: false, boton }));
  },
};

// ---------------------------------------------------------------- los capítulos

/** Las misiones del catálogo del motor, para los premios de los capítulos que aún no te han llegado. */
const premiosDe = (id: string | undefined): Premio[] => {
  const l = bloqueDeDatos<{ heroe: { id: string; recompensas?: (Pick<RecompensaMision, 'tipo' | 'cantidad'> & Partial<Record<'objeto' | 'recurso', string>>)[] }[] }>('MISIONES')?.heroe.find((m) => m.id === id)?.recompensas;
  return premiosDeMision({}, (l ?? []).map((r) => ({ tipo: r.tipo, cantidad: r.cantidad, clave: r.objeto ?? r.recurso })), 'personal');
};

/** Por qué capítulo vas: el primero que tengas por cobrar o, si no, el que te toca; `null`, si ya los pasaste todos. */
export function capituloActual(p: ProyeccionJugador): { n: number; mision?: string } | null {
  for (const [i, ids] of MISIONES.entries()) { const m = p.misiones?.heroe.find((x) => ids.includes(x.id) && x.estado === 'cumplida'); if (m) return { n: i + 1, mision: m.id }; }
  return p.heroe.capitulo ? { n: p.heroe.capitulo } : null;
}
/** Los seis capítulos y por cuál vas. */
export function guiaDe(p: ProyeccionJugador, alCargar?: () => void): { va: Capitulo; todos: Capitulo[] } | null {
  const va = capituloActual(p), rama = p.heroe.rama;
  if (!va) return null;
  const precio = costoDeRefundacion(alCargar);
  const todos = MISIONES.map((ids, i): Capitulo => {
    const n = i + 1, suyas = p.misiones?.heroe.filter((m) => ids.includes(m.id)) ?? [], id = suyas[0]?.id ?? laMisionDe(n, rama), toca = n === va.n;
    const estado = p.heroe.capitulosSaltados?.includes(n) ? 'saltado' : toca ? (va.mision ? 'cobrar' : 'ahora') : n < va.n || suyas.some((m) => m.estado !== 'activa') ? 'hecho' : 'luego';
    const ya = (contador: string): boolean => suyas[0]?.condiciones.some((c) => c.contador === contador && c.avance >= c.umbral) ?? false, basta = id === 'C6';
    const pasos = !id || (basta && estado === 'cobrar') ? [] : PASOS[id]!(p, ya, precio);
    return {
      n, mision: toca ? va.mision : undefined, titulo: textoDeMision(id ?? ids[0]!).titulo, dibujo: DIBUJO[i]!, estado, basta, sinCarta: !id, premios: premiosDe(id ?? ids[0]),
      para: id ? PARA[id]! : n === 3 ? 'Únete a una Facción o funda la tuya.' : 'Depende de la casa que elijas.',
      pasos: toca && !va.mision ? pasos : pasos.map(({ texto }) => ({ texto, hecho: estado === 'hecho' || estado === 'cobrar' })),
    };
  });
  return { va: todos[va.n - 1]!, todos };
}
/** El paso que toca ahora: el primero sin hacer. */
export const pasoQueToca = (c: Capitulo): PasoDeGuia | undefined => (c.estado === 'ahora' ? c.pasos.find((x) => !x.hecho) : undefined);
/** Los bandidos a los que manda el paso de ahora: en el mundo llevan una flecha. */
export function bandidosDeLaGuia(p: ProyeccionJugador): string | null {
  const g = guiaDe(p), a = g && pasoQueToca(g.va)?.boton?.[1];
  return a?.tipo === 'bandidos' ? a.id : null;
}
