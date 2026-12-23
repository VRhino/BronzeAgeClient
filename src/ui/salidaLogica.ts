// Salir al mundo, sin interfaz: de dónde se sale, con qué tropa y qué caravanas, quién va, a qué paso y con qué órdenes. Decide el motor (`nucleo/salidas.rs`, `nucleo/convocatorias.rs`).
import type { ProyeccionJugador } from '../apiCliente';
import type { Asentamiento, AvanzadaDeMapa, CampamentoMercenarios, Caravana, ContratoMercenario, Convocatoria, Ejercito, Escuadron, PuebloDeMapa } from '../tiposDominio';
import { sitioPersonal, sitiosDentroDePlaza, type SitioAlmacen } from './almacenPuerta';
import { ejercitosDeLaFaccion, miColumna, tropaDe } from './ejercitos';
import { capacidadDeCaravana, mismoSitio, nombreDeCaravana } from './flotaLogica';
import { mercenariosParaEjercito } from './mercenarios';
import type { Ejecutar } from './panelCarro';
import { aLaPuerta } from './puerta';
import { escuadrasQueLleva } from './sequitoLleva';
import { juntos } from './sequitoReglas';
import { piezaDeCaravana, piezaDeTropa, velocidadDePiezas, type VelocidadEstimada } from './velocidadColumna';

export type LugarDeSalida =
  | { tipo: 'residencia'; asentamiento: Asentamiento }
  | { tipo: 'plazaAjena'; asentamiento: Asentamiento }
  | { tipo: 'campamento'; campamento: CampamentoMercenarios }
  | { tipo: 'pueblo'; pueblo: PuebloDeMapa }
  | { tipo: 'avanzada'; avanzada: AvanzadaDeMapa };

/** Una salida: de dónde y, si se prepara un ejército allí, su convocatoria. */
export interface Salida { p: ProyeccionJugador; l: LugarDeSalida; c?: Convocatoria }

const plazaDe = (l: LugarDeSalida): Asentamiento | undefined => (l.tipo === 'residencia' || l.tipo === 'plazaAjena' ? l.asentamiento : undefined);
/** ¿Es una plaza de tu Facción? */
const enCasa = ({ p, l }: Salida): boolean => Boolean(p.faccionId) && plazaDe(l)?.faccionId === p.faccionId;
export const tomada = (s: Salida): boolean => plazaDe(s.l)?.tomada !== undefined;

/** ¿Se convoca aquí un ejército o se une uno a otro? Solo con Facción: en tu residencia, en un campamento o de visita en una plaza de los tuyos. */
export const admiteEjercito = (p: ProyeccionJugador, l: LugarDeSalida): boolean => Boolean(p.faccionId) && (l.tipo === 'residencia' || l.tipo === 'campamento' || (l.tipo === 'plazaAjena' && l.asentamiento.faccionId === p.faccionId));
export const salidaDe = (p: ProyeccionJugador, l: LugarDeSalida): Salida => ({ p, l, c: admiteEjercito(p, l) && p.miConvocatoriaId ? (p.convocatorias ?? []).find((c) => c.id === p.miConvocatoriaId) : undefined });
/** ¿Se elige la tropa? Donde vives; en el resto se sale con la columna tal cual. */
export const seElige = ({ p, l }: Salida): boolean => l.tipo === 'residencia' || (l.tipo === 'campamento' && l.campamento.residentesIds.includes(p.heroeId));
/** ¿Mandas tú lo que hace el ejército? */
const mandas = ({ c }: Salida): boolean => !c || c.soyLider;

// ---------------------------------------------------------------- tu tropa

/** Lo elegido, fuera del HTML para que el sondeo no se lo lleve. `clave` es el sitio: en otro se empieza de nuevo. */
let eleccion: { clave: string; ids: string[]; grupo: string | null } | null = null;
/** Las caravanas que se han marcado o desmarcado, y lo que se va a meter en cada una al salir. */
const marcas = new Map<string, boolean>(), porMeter = new Map<string, Record<string, number>>();

/** Quién puede unirse a tu ejército; con `nadie` se sale sin convocar. */
export type QuienEntra = 'nadie' | 'aceptar' | 'preguntar';
let entra: QuienEntra = 'nadie';
export const quienEntra = (): QuienEntra => entra;
export const dejarEntrar = (x: QuienEntra): void => { entra = x; };

/** Se llama al abrir la ventana: vuelve a cargar el grupo activo. */
export function reiniciarSalida(): void {
  eleccion = null;
  entra = 'nadie';
  marcas.clear();
  porMeter.clear();
}

const sumaLiderazgo = (l: Escuadron[]): number => l.reduce((t, s) => t + s.costeLiderazgo, 0);
const deLaColumna = (p: ProyeccionJugador): Escuadron[] => { const col = miColumna(p); return col ? p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === col.id && s.cantidad > 0) : []; };
/** Las que ya van en tu columna, parada en la puerta: salen contigo sin elegirlas y cuentan para el Liderazgo. */
export const fijas = (s: Salida): Escuadron[] => (seElige(s) ? deLaColumna(s.p) : []);
/** Las que se pueden elegir. */
export const libres = (s: Salida): Escuadron[] => (seElige(s) ? s.p.heroe.escuadrones.filter((x) => x.contenedor.tipo === 'campamento' && !x.enGuarnicion && x.cantidad > 0) : []);

/** De una lista, en orden, las que caben en tu Liderazgo: la que se pasaría no entra, y las siguientes que sí quepan, sí. */
function queCaben(s: Salida, lista: Escuadron[]): Escuadron[] {
  let libre = s.p.heroe.liderazgoBase - sumaLiderazgo(fijas(s));
  return lista.filter((x) => { if (x.costeLiderazgo > libre) return false; libre -= x.costeLiderazgo; return true; });
}
const porId = (lista: Escuadron[], ids: string[]): Escuadron[] => ids.flatMap((id) => lista.find((x) => x.id === id) ?? []);

/** Las escuadras de un grupo que están aquí y caben; si no hay ninguna, todas las que quepan. */
export function delGrupo(s: Salida, id: string | null): string[] {
  const hay = libres(s), suyas = porId(hay, s.p.heroe.loadouts.find((x) => x.id === id)?.squadIds ?? []);
  return queCaben(s, suyas.length ? suyas : hay).map((x) => x.id);
}

const claveDe = (l: LugarDeSalida): string => `${l.tipo}:${l.tipo === 'campamento' ? l.campamento.id : l.tipo === 'pueblo' ? l.pueblo.id : l.tipo === 'avanzada' ? l.avanzada.id : l.asentamiento.id}`;
function miEleccion(s: Salida): NonNullable<typeof eleccion> {
  const clave = claveDe(s.l), { loadouts } = s.p.heroe;
  if (eleccion?.clave !== clave) { const grupo = (loadouts.find((x) => x.activo) ?? loadouts[0])?.id ?? null; eleccion = { clave, grupo, ids: delGrupo(s, grupo) }; }
  return eleccion;
}

/** Las que has elegido, en orden de combate: en un ejército, las que tiene guardadas; si no, las de esta ventana que sigan aquí y quepan. */
export function elegidas(s: Salida): Escuadron[] {
  if (!seElige(s)) return [];
  const mio = s.c?.integrantes.find((x) => x.heroeId === s.p.heroeId);
  return mio ? porId(libres(s), mio.escuadronIds) : queCaben(s, porId(libres(s), miEleccion(s).ids));
}
export const grupoElegido = (s: Salida): string | null => miEleccion(s).grupo;

/** Cambia tu tropa: en un ejército se guarda al momento (`cambiarSeleccionDeConvocatoria`). Devuelve el rechazo. */
export async function elegirTropa({ p, l, c }: Salida, ids: string[], ejecutar: Ejecutar, grupo?: string): Promise<string | null> {
  const x = miEleccion({ p, l, c });
  if (grupo) x.grupo = grupo;
  if (!c) { x.ids = ids; return null; }
  return ejecutar('cambiarSeleccionDeConvocatoria', { heroeId: p.heroeId, escuadronIds: ids, carga: {} });
}

/** ¿Llevas otra tropa que la del grupo elegido (contando solo las suyas que están aquí)? */
export function grupoCambiado(s: Salida): boolean {
  const g = s.p.heroe.loadouts.find((x) => x.id === grupoElegido(s)), van = elegidas(s).map((x) => x.id), aqui = porId(libres(s), g?.squadIds ?? []).map((x) => x.id);
  return Boolean(g && van.length) && (aqui.length !== van.length || aqui.some((id) => !van.includes(id)));
}

/** Tu tropa que sale: la de tu columna y la que eliges o, donde no se elige, la de la columna. */
const miTropa = (s: Salida): Escuadron[] => (seElige(s) ? [...fijas(s), ...elegidas(s)] : deLaColumna(s.p));
export const liderazgoUsado = (s: Salida): number => sumaLiderazgo(miTropa(s));
export const tePasas = (s: Salida): boolean => seElige(s) && liderazgoUsado(s) > s.p.heroe.liderazgoBase;

// ---------------------------------------------------------------- las caravanas

/** Una caravana que va o puede ir contigo. `puesta`: ya va en tu columna; `soltable`: esa se puede dejar aquí. */
export interface Vagon { c: Caravana; va: boolean; puesta: boolean; soltable: boolean }

const esFundacion = (c: Caravana): boolean => c.tipo === 'construccion';
export const nombreDeVagon = (c: Caravana): string => (esFundacion(c) ? 'Caravana de Fundación' : nombreDeCaravana(c));

/** Las que esperan aquí y tu ejército puede llevarse: la de Fundación de este sitio y, en una plaza de tu Facción, las libres de su flota y las que otro ejército dejó. */
function esperan(s: Salida): Caravana[] {
  const { p, l, c } = s, col = miColumna(p), plaza = plazaDe(l);
  // de visita sin convocar, solo las engancha el Líder de un ejército ya hecho
  if (!admiteEjercito(p, l) || tomada(s) || (l.tipo === 'plazaAjena' && !c && !(col?.tipo === 'ejercito' && col.liderId === p.heroeId && !col.formacion))) return [];
  return p.caravanas.filter((x) => (esFundacion(x)
    ? x.estado === 'disponible' && x.faccionId === p.faccionId && !col?.caravanaFundacionId && (plaza ? x.origenAsentamientoId === plaza.id : l.tipo === 'campamento' && x.origenCampamentoId === l.campamento.id)
    : plaza && !x.encargo && mismoSitio(x.posicionActual, plaza.posicion) && (x.estado === 'aparcada' || (x.estado === 'disponible' && x.origenAsentamientoId === plaza.id))));
}
/** ¿Hay caravanas que el Líder puede llevarse? */
export const hayCaravanas = (s: Salida): boolean => esperan(s).length > 0;

/** La de Fundación sale marcada sin tocarla (decidido por Víctor), menos al salir tú solo de casa. */
const vaDeEntrada = ({ l, c }: Salida, x: Caravana): boolean => esFundacion(x) && (l.tipo !== 'residencia' || Boolean(c));

export function vagones(s: Salida): Vagon[] {
  const { p, l } = s, col = miColumna(p), ids = new Set([...(col?.caravanasAdjuntasIds ?? []), ...(col?.caravanaFundacionId ? [col.caravanaFundacionId] : [])]);
  const soltable = (c: Caravana): boolean => col?.liderId === p.heroeId && (esFundacion(c) ? (l.tipo === 'campamento' ? c.origenCampamentoId === l.campamento.id : c.origenAsentamientoId === plazaDe(l)?.id) : enCasa(s));
  return [
    ...p.caravanas.filter((c) => ids.has(c.id)).map((c) => ({ c, va: true, puesta: true, soltable: soltable(c) })),
    ...(mandas(s) ? esperan(s).filter((c) => !ids.has(c.id)).map((c) => ({ c, va: marcas.get(c.id) ?? vaDeEntrada(s, c), puesta: false, soltable: false })) : []),
  ];
}
export const queVan = (s: Salida): Caravana[] => vagones(s).filter((x) => x.va).map((x) => x.c);

/** Marca o desmarca una de las que esperan. Comercial va una como mucho (decidido por Víctor), salvo de visita con tu ejército. */
export function marcarCaravana(s: Salida, id: string, va: boolean): void {
  const una = va && !(s.l.tipo === 'plazaAjena' && !s.c), x = s.p.caravanas.find((c) => c.id === id);
  if (una && x && !esFundacion(x)) esperan(s).filter((c) => !esFundacion(c)).forEach((c) => marcas.set(c.id, false));
  marcas.set(id, va);
}

const total = (m: Record<string, number>): number => Object.values(m).reduce((t, n) => t + n, 0);
/** Lo que llevará una caravana al salir: lo que ya tiene dentro y lo que se le va a meter; `cabe` es `null` si no se sabe. */
export function bodegaDe(s: Salida, c: Caravana): { dentro: Record<string, number>; mete: Record<string, number>; lleva: number; cabe: number | null } {
  const plaza = plazaDe(s.l), dentro = c.contenido ?? {}, mete = porMeter.get(c.id) ?? {};
  return { dentro, mete, lleva: Math.floor(total(dentro) + total(mete)), cabe: c.capacidad ?? (plaza ? capacidadDeCaravana(c, plaza) : null) };
}
/** Suma (o quita) `n` de `r` a lo que se va a meter en una que aún no va enganchada, sin pasar de lo que cabe ni de lo que hay. */
export function meterEn(s: Salida, c: Caravana, r: string, n: number): void {
  const { mete, lleva, cabe } = bodegaDe(s, c), hay = Math.floor(plazaDe(s.l)?.almacen?.[r]?.cantidad ?? 0), ya = mete[r] ?? 0, queda = Math.max(0, Math.min(hay, ya + n, cabe === null ? Infinity : ya + cabe - lleva));
  const { [r]: _, ...resto } = mete;
  porMeter.set(c.id, queda ? { ...resto, [r]: queda } : resto);
}

// ---------------------------------------------------------------- el carro

/** Los almacenes de donde se carga tu carro aquí: el de la plaza de tu Facción y el tuyo. */
export function sitiosDeCarga(s: Salida): SitioAlmacen[] {
  const plaza = plazaDe(s.l);
  if (plaza) return enCasa(s) && !tomada(s) && (seElige(s) || miColumna(s.p)) ? sitiosDentroDePlaza(s.p, plaza) : [];
  return s.l.tipo === 'campamento' && seElige(s) ? [sitioPersonal(s.p)] : [];
}

// ---------------------------------------------------------------- quién va

/** Un héroe que sale. `hombres` es `null` si no se sabe cuántos lleva; `suyos`: los mercenarios que van con él. */
export interface Fila { id: string; yo?: boolean; aSueldo?: boolean; tropas: string[]; hombres: number | null; suyos: Fila[] }

const hombresDe = (l: { cantidad: number }[]): number => l.reduce((t, x) => t + x.cantidad, 0);
const conTropa = (id: string, l: { tropaId: string; cantidad: number }[]): Fila => { const vivas = l.filter((x) => x.cantidad > 0); return { id, tropas: vivas.map((x) => x.tropaId), hombres: hombresDe(vivas), suyos: [] }; };

/** ¿Tiene la orden de ir contigo? */
const vaContigo = (p: ProyeccionJugador, m: ContratoMercenario): boolean => m.orden?.tipo === 'unirse' && m.orden.objetivo?.campo === 'heroeId' && m.orden.objetivo.id === p.heroeId;
/** Los de tu Séquito que están aquí contigo. */
export const sequitoAqui = ({ p }: Salida): ContratoMercenario[] => (p.heroe.sequito ?? []).filter((m) => juntos(p, m));
/** ¿Sale este mercenario tuyo contigo? */
export const sale = ({ p, c }: Salida, m: ContratoMercenario): boolean => vaContigo(p, m) || (c !== undefined && m.convocatoriaId === c.id);

/** Quién sale, de delante a atrás: el primero es el Líder. */
export function quienes(s: Salida): Fila[] {
  const { p, c } = s, col = miColumna(p), mios = p.heroe.sequito ?? [], enColumna = (id: string): boolean => Boolean(col?.participantes.some((x) => x.heroeId === id));
  const yo: Fila = { ...conTropa(p.heroeId, miTropa(s)), yo: true, suyos: mios.filter((m) => enColumna(m.mercenarioId) || (juntos(p, m) && sale(s, m))).map((m) => conTropa(m.mercenarioId, escuadrasQueLleva(m))) };
  const mio = (id: string): boolean => mios.some((m) => m.mercenarioId === id);
  if (c) {
    const plaza = new Set(mercenariosParaEjercito(p, c).van.map((x) => x.mercenarioId));
    return c.integrantes.filter((x) => !mio(x.heroeId)).map((x) => {
      if (x.heroeId === p.heroeId) return yo;
      const visto = p.heroesVisibles.find((h) => h.heroeId === x.heroeId), aSueldo = plaza.has(x.heroeId) || visto?.fichaMercenario !== undefined;
      const tropas = x.tropaIds.filter(Boolean), todas = x.tropas.length === x.escuadronIds.length;
      return !tropas.length && visto?.escuadrasQueLleva.length ? { ...conTropa(x.heroeId, visto.escuadrasQueLleva), aSueldo } : { id: x.heroeId, aSueldo, tropas, hombres: todas ? hombresDe(x.tropas) : null, suyos: [] };
    });
  }
  if (seElige(s) || !col) return [yo];
  const orden = col.participantes.filter((x) => !mio(x.heroeId)).sort((a, b) => Number(b.heroeId === col.liderId) - Number(a.heroeId === col.liderId) || a.unidoEn - b.unidoEn);
  return orden.map((x) => { if (x.heroeId === p.heroeId) return yo; const l = tropaDe(p, col, x.heroeId); return l ? conTropa(x.heroeId, l) : { id: x.heroeId, tropas: [], hombres: null, suyos: [] }; });
}
export const todos = (filas: Fila[]): Fila[] => filas.flatMap((x) => [x, ...x.suyos]);

/** El paso al que se irá: el de lo más lento que sale. */
export const pasoDe = (s: Salida, filas: Fila[]): VelocidadEstimada =>
  velocidadDePiezas([...todos(filas).flatMap((x) => x.tropas.map(piezaDeTropa)), ...queVan(s).map(piezaDeCaravana)], miColumna(s.p)?.marchaForzada === true);

// ---------------------------------------------------------------- salir

/** ¿Puede tu columna entrar en el ejército de otro? Solo una personal tuya, o ninguna. */
const puedesUnirte = (p: ProyeccionJugador): boolean => { const col = miColumna(p); return !col || (col.tipo === 'personal' && !col.formacion && col.participantes.length === 1); };
/** Los ejércitos que se preparan aquí y te admiten; el de un mercenario solo admite mercenarios. */
export const abiertas = ({ p, c }: Salida): Convocatoria[] => (c || !puedesUnirte(p) ? [] : (p.convocatorias ?? []).filter((x) => !p.facciones.find((f) => f.id === p.faccionId)?.miembros?.some((m) => m.heroeId === x.liderId && m.marca)));

/** Los ejércitos ya hechos que esperan a la puerta de tu plaza y te admiten: te sumas con la tropa que elijas, sin salir antes. */
export const enLaPuerta = (s: Salida): Ejercito[] => (s.l.tipo !== 'residencia' || s.c || !libres(s).length ? [] : ejercitosDeLaFaccion(s.p).filter((x) => x.tipo === 'ejercito' && !x.formacion && (x.politicaDeUnion ?? 'rechazar') !== 'rechazar' && aLaPuerta(s.p, x.posicionActual, plazaDe(s.l)!.posicion)));

/** Lo elegido, para salir, convocar o unirse: la carga ya está en el carro y se va con él. */
export const seleccion = (s: Salida): { escuadronIds: string[]; carga: Record<string, number> } => ({ escuadronIds: elegidas(s).map((x) => x.id), carga: {} });

export const convocar = (s: Salida, ejecutar: Ejecutar): Promise<string | null> => ejecutar('convocarEjercito', { heroeId: s.p.heroeId, politicaDeUnion: entra, ...seleccion(s) });

/** Los `caravanas` de `partirConvocatoria`: las comerciales que se enganchan, con lo que se les mete. */
const alPartir = (l: Caravana[]): { caravanaId: string; carga: Record<string, number> }[] => l.filter((c) => !esFundacion(c)).map((c) => ({ caravanaId: c.id, carga: porMeter.get(c.id) ?? {} }));

/** Manda las órdenes de salir. `error`: por qué no se sale; `avisos`: lo que se quedó atrás aunque hayas salido. */
export async function salir(s: Salida, ejecutar: Ejecutar): Promise<{ error: string | null; avisos: string[] }> {
  const { p, l, c } = s, { heroeId } = p, nuevas = vagones(s).filter((x) => x.va && !x.puesta).map((x) => x.c), fundacion = nuevas.find(esFundacion)?.id;
  const conFundacion = fundacion ? { caravanaFundacionId: fundacion } : {}, partir = (): Promise<string | null> => ejecutar('partirConvocatoria', { heroeId, ...conFundacion, caravanas: alPartir(nuevas) });
  const bien = (error: string | null) => ({ error, avisos: [] });
  if (c) return bien(await partir());
  switch (l.tipo) {
    case 'residencia':
      // una caravana solo la lleva un ejército: se convoca y se parte seguido
      return bien(nuevas.length ? await ejecutar('convocarEjercito', { heroeId, politicaDeUnion: 'preguntar', ...seleccion(s) }) ?? await partir() : await ejecutar('salirAlMundo', { asentamientoId: l.asentamiento.id, heroeId, ...seleccion(s) }));
    case 'campamento': return bien(await ejecutar('salirDelCampamento', { campamentoId: l.campamento.id, heroeId, ...seleccion(s), ...(fundacion ? { politicaDeUnion: 'aceptar', ...conFundacion } : {}) }));
    case 'pueblo': return bien(await ejecutar('salirDePueblo', { heroeId, puebloId: l.pueblo.id }));
    case 'avanzada': return bien(await ejecutar('salirDeAvanzada', { heroeId, avanzadaId: l.avanzada.id }));
    case 'plazaAjena': {
      const error = await ejecutar('salirDeAsentamiento', { asentamientoId: l.asentamiento.id, heroeId }), ejercitoId = miColumna(p)?.id, avisos: string[] = [];
      if (error) return bien(error);
      // el motor las engancha con la columna ya a la puerta
      for (const x of nuevas) {
        const no = await ejecutar('adjuntarCaravana', { ejercitoId, caravanaId: x.id, heroeId });
        if (no) { avisos.push(`${nombreDeVagon(x)} se ha quedado. ${no}`); continue; }
        for (const [recurso, cantidad] of Object.entries(porMeter.get(x.id) ?? {})) {
          const falla = await ejecutar('cargarCaravana', { ejercitoId, caravanaId: x.id, asentamientoId: l.asentamiento.id, recurso, cantidad });
          if (falla) avisos.push(falla);
        }
      }
      return { error: null, avisos };
    }
  }
}
