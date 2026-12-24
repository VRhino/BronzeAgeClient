// Los encargos de un tablón, sin pintar (Participacion.md del motor): quién los cuelga, a dónde pueden apuntar, cómo se llaman y qué falta para colgar, aceptar o cobrar uno.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import type { Seleccion } from '../mapa/cosas';
import { bandidosEnElMapa } from '../mundo/bandidos';
import { relacionCon } from '../mundo/relacion';
import type { AceptacionEncargo, Asentamiento, CercoDeMapa, EncargoDeTablon, ObjetivoEncargo, ObraDeMapa, PagaEncargo, Point, TablonDeEncargos, TareaDeCerco, TipoEncargo } from '../tiposDominio';
import { madreDe, nombreConArticulo, operativa } from './avanzadas';
import { resideEnPlaza } from './cargosPlaza';
import { cuandoToca, diaDe, mandaEn, reglasCerco } from './cercoReglas';
import { porEntrega, TIPO_DE_TAREA, tareaDe } from './cercoTareas';
import { rotuloDe } from './eleccionClic';
import { textoEnTiempoReal } from './estadoCliente';
import { misCiudades } from './faccionCiudades';
import { colorDeFaccion, miFaccion, nombreDeFaccion, soyRecluta } from './faccionLogica';
import { enCamino, nombreDeCaravana } from './flotaLogica';
import { miles } from './juegoVisual';
import { lugarDe, nombreDeBien } from './mercadoComun';
import { nombreDeHeroe } from './nombres';
import { nombreDeObra, nombreSinNivel } from './pueblos';

/** De quién es el tablón: una ciudad (`as-N`), una Facción (`f-N`) o un cerco (`cerco-N`). */
export interface DuenoTablon { tipo: 'plaza' | 'faccion' | 'cerco'; id: string; tablon: TablonDeEncargos }

const HORA = 3_600_000, DIA = 24 * HORA;
interface Reglas { plazoMaximoDias: number; medallasHeroePorDia: number; encargosConParticipacionPorDia: number; cupoPorNivel: [number, number, number, number][] }
export const reglasDeEncargos = (alCargar?: () => void): Reglas => bloqueDeDatos<Reglas>('ENCARGOS', alCargar) ?? { plazoMaximoDias: 7, medallasHeroePorDia: 5, encargosConParticipacionPorDia: 5, cupoPorNivel: [] };

export const CARGO_NOMBRE: Record<string, string> = {
  rey: 'Rey', embajador: 'Embajador', gobernador: 'Gobernador', maestroObras: 'Maestro de Obras', maestroCaravanas: 'Maestro de Caravanas', tesorero: 'Tesorero', general: 'General',
};

// ---------------------------------------------------------------- los tablones

const laCiudad = (p: ProyeccionJugador, id: string): Asentamiento | undefined => [...p.asentamientos, ...(p.plazasPropias ?? [])].find((a) => a.id === id);
const deCiudad = (a: Asentamiento | undefined): DuenoTablon | undefined => a?.encargos && { tipo: 'plaza', id: a.id, tablon: a.encargos };
/** El tablón de la ciudad donde estás dentro o, si no estás en ninguna, el de la ciudad donde vives. */
export const tablonDePlaza = (p: ProyeccionJugador): DuenoTablon | undefined => deCiudad(p.heroe.ubicacion.tipo === 'asentamiento' ? p.asentamientos[0] : laCiudad(p, p.heroe.residenciaId ?? ''));
export function tablonDeFaccion(p: ProyeccionJugador): DuenoTablon | undefined {
  const f = miFaccion(p);
  return f?.encargos && { tipo: 'faccion', id: f.id, tablon: f.encargos };
}
export const tablonDeCerco = (c: CercoDeMapa): DuenoTablon | undefined => c.encargos && { tipo: 'cerco', id: c.id, tablon: c.encargos };
const elCerco = (p: ProyeccionJugador, d: DuenoTablon): CercoDeMapa | undefined => (d.tipo === 'cerco' ? p.cercos?.find((c) => c.id === d.id) : undefined);
/** Todos los que ves: los de vuestras ciudades, el de tu Facción y los de sus cercos. */
export const tablones = (p: ProyeccionJugador): DuenoTablon[] => [...new Map([...(p.plazasPropias ?? []), ...p.asentamientos].map((a) => [a.id, a])).values()].flatMap((a) => deCiudad(a) ?? []).concat(tablonDeFaccion(p) ?? [], (p.cercos ?? []).flatMap((c) => tablonDeCerco(c) ?? []));

const contratado = (p: ProyeccionJugador): boolean => Boolean(miFaccion(p)?.miembros?.find((m) => m.heroeId === p.heroeId)?.marca);
/** ¿Es tu tablón? El de la ciudad donde vives, el de tu Facción y los de sus cercos. */
export const esTuyo = (p: ProyeccionJugador, d: DuenoTablon): boolean => { const a = laCiudad(p, d.id); return !contratado(p) && (d.tipo === 'faccion' || (d.tipo === 'cerco' ? elCerco(p, d)?.atacanteId === p.faccionId : Boolean(a && resideEnPlaza(p, a)))); };

/** Tus cargos en ese tablón. */
function misCargos(p: ProyeccionJugador, d: DuenoTablon): Set<string> {
  const f = miFaccion(p), r = new Set<string>();
  if (d.tipo === 'faccion') { if (f?.reyId === p.heroeId) r.add('rey'); if (f?.embajadorId === p.heroeId) r.add('embajador'); }
  else for (const [k, id] of Object.entries(laCiudad(p, d.id)?.cargos ?? {})) if (id === p.heroeId) r.add(k.replace(/Id$/, ''));
  return r;
}
export const TIPOS: readonly TipoEncargo[] = ['material', 'porte', 'escolta', 'limpieza', 'guarnicion', 'ataque'];
const OFICIO: Record<string, readonly TipoEncargo[]> = {
  gobernador: TIPOS, rey: TIPOS, embajador: TIPOS, maestroObras: ['material'], tesorero: ['material', 'porte'], maestroCaravanas: ['porte', 'escolta'], general: ['escolta', 'limpieza', 'guarnicion', 'ataque'],
};
/** Lo que puedes pedir tú en ese tablón. */
export function pides(p: ProyeccionJugador, d: DuenoTablon): TipoEncargo[] {
  const c = elCerco(p, d);
  if (c) return contratado(p) || !mandaEn(p, c) ? [] : [...new Set(Object.values(TIPO_DE_TAREA))];
  const mios = [...misCargos(p, d)].flatMap((c) => OFICIO[c] ?? []);
  return contratado(p) || laCiudad(p, d.id)?.tomada ? [] : TIPOS.filter((t) => mios.includes(t));
}
/** Medallas y planos solo los promete el Gobernador en su ciudad. */
export const premias = (p: ProyeccionJugador, d: DuenoTablon): boolean => misCargos(p, d).has('gobernador') && !contratado(p);

/** Todo lo que reparte la ciudad con su nivel: las medallas, cada día; los planos, cada semana. */
export function cupoDe(p: ProyeccionJugador, d: DuenoTablon): Record<Premio, number> {
  const de = reglasDeEncargos().cupoPorNivel[(laCiudad(p, d.id)?.nivel ?? 1) - 1];
  return Object.fromEntries(PREMIOS.map((k, i) => [k, de?.[i] ?? 0])) as Record<Premio, number>;
}

/** Por qué no cobras tú lo que es de todos los de una ciudad o una Facción; vacío, si lo cobras tú. Sin Gobernador, vale cualquier vecino. */
export function quienCobra(p: ProyeccionJugador, tipo: 'plaza' | 'faccion', id: string | undefined): string {
  if (tipo === 'faccion') return miFaccion(p)?.reyId === p.heroeId ? '' : 'La cobra el Rey';
  const a = id ? laCiudad(p, id) : undefined, g = a?.cargos?.gobernadorId;
  if (g) return g === p.heroeId ? '' : 'La cobra el Gobernador';
  return a && resideEnPlaza(p, a) ? '' : 'La cobra un vecino';
}

// ---------------------------------------------------------------- a dónde apuntan

/** Un sitio, una caravana, un campamento o un enemigo: lo que se puede poner en un encargo. */
export interface Blanco { id: string; sel: Seleccion; nombre: string; dibujo: string; color: string; detalle: string; donde?: Point; falta: Record<string, number> }

const min = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
const numero = (id: string): string => id.slice(id.indexOf('-') + 1);
const obraDe = (p: ProyeccionJugador, id: string): ObraDeMapa | undefined => (p.obrasDeMapa ?? []).find((o) => o.id === `obra-${numero(id)}`);
const sitioDeObra = (o: ObraDeMapa): string => `${['pueblo', 'aldea', 'mejoraAldea'].includes(o.tipo) ? 'pueblo' : 'av'}-${numero(o.id)}`;

/** Lo que se toca en el mapa para ver a dónde apunta. */
function seleccionDe(p: ProyeccionJugador, id: string): Seleccion {
  const obra = { tipo: 'obraMapa', id: `obra-${numero(id)}` };
  switch (id.slice(0, id.indexOf('-'))) {
    case 'pueblo': return (p.pueblos ?? []).some((x) => x.id === id) ? { tipo: 'puebloMapa', id } : obra;
    case 'av': return (p.avanzadas ?? []).some((x) => x.id === id) ? { tipo: 'avanzadaMapa', id } : obra;
    case 'car': return { tipo: p.caravanas.some((c) => c.id === id) ? 'caravana' : 'caravanaAjena', id };
    case 'band': return { tipo: 'campamento', id };
    case 'ej': return { tipo: 'ejercitoAjeno', id };
    default: return { tipo: 'asentamiento', id };
  }
}
/** El encargo que apuntaría a lo que has tocado en el mapa. */
export const objetivoDe = (p: ProyeccionJugador, sel: Seleccion): string => { const o = sel.tipo === 'obraMapa' ? p.obrasDeMapa?.find((x) => x.id === sel.id) : undefined; return o ? sitioDeObra(o) : sel.id; };

const RUMBO = ['al este', 'al sureste', 'al sur', 'al suroeste', 'al oeste', 'al noroeste', 'al norte', 'al noreste'];
const lejos = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
/** «al norte de Gibala»: hacia dónde cae de vuestra ciudad más cercana. */
function rumboDe(p: ProyeccionJugador, q: Point): string {
  const a = [...misCiudades(p)].sort((x, y) => lejos(x.posicion, q) - lejos(y.posicion, q))[0];
  return a ? `${RUMBO[(Math.round(Math.atan2(q.y - a.posicion.y, q.x - a.posicion.x) / (Math.PI / 4)) + 8) % 8]} de ${a.nombre ?? 'tu ciudad'}` : '';
}

export function blancoDe(p: ProyeccionJugador, id: string): Blanco {
  const sel = seleccionDe(p, id), r = rotuloDe(p, sel), en = (x: { madreId: string }): string => `de ${madreDe(p, x).nombre}`, deLaTuya = colorDeFaccion(p, p.faccionId ?? '');
  const deOtra = (f: string | undefined): string => (f ? colorDeFaccion(p, f) : deLaTuya), casa = (x: { madreId: string }): string => deOtra(madreDe(p, x).faccionId);
  const blanco = (nombre: string, color: string, donde?: Point, detalle = r.detalle, dibujo = r.icono): Blanco => ({ id, sel, nombre, dibujo, color, detalle, donde, falta: loQueFalta(p, id) });
  switch (sel.tipo) {
    case 'puebloMapa': { const x = p.pueblos!.find((y) => y.id === id)!; return blanco(x.nombre || `la ${min(nombreSinNivel(x))}`, casa(x), x.posicion); }
    case 'avanzadaMapa': { const x = p.avanzadas!.find((y) => y.id === id)!; return blanco(`${nombreConArticulo(x.etapa)} ${en(x)}`, casa(x), x.posicion, x.enRuinas ? 'En ruinas' : ''); }
    case 'obraMapa': { const o = obraDe(p, id); return blanco(o ? `la ${min(nombreDeObra(o, p))}` : 'una obra', o ? casa(o) : deLaTuya, o?.posicion); }
    case 'caravana': { const c = p.caravanas.find((x) => x.id === id)!; return blanco(nombreDeCaravana(c), deLaTuya, c.posicionActual, ''); }
    case 'caravanaAjena': { const c = p.caravanasAvistadas?.find((x) => x.id === id); return blanco(c ? `la caravana de ${nombreDeFaccion(p, c.faccionId ?? '')}` : 'una caravana', deOtra(c?.faccionId), c?.posicionActual, ''); }
    case 'campamento': { const c = p.campamentosBandidos.find((x) => x.id === id); return blanco(c ? rumboDe(p, c.posicion) : 'ya dispersos', '', c?.posicion, c ? `Nivel ${c.nivel}` : ''); }
    case 'ejercitoAjeno': { const e = p.ejercitosAvistados?.find((x) => x.id === id); return blanco(e ? `${e.tipo === 'ejercito' ? 'el ejército' : 'la columna'} de ${nombreDeFaccion(p, e.faccionId ?? '')}` : 'una columna que ya no veis', deOtra(e?.faccionId), e?.posicionActual, '', e?.tipo === 'ejercito' ? 'ejercitoEn' : 'columnaEn'); }
    default: { const f = [...p.asentamientos, ...(p.plazasPropias ?? []), ...p.asentamientosAvistados].find((a) => a.id === id)?.faccionId ?? p.asentamientosConocidos.find((a) => a.asentamientoId === id)?.faccionId; return blanco(r.titulo, deOtra(f), lugarDe(p, id), f === p.faccionId ? '' : nombreDeFaccion(p, f ?? '')); }
  }
}

/** A dónde apunta un encargo ya colgado. En un cerco, lo que se trae y lo que se guarda es su campamento. */
export function blancoDelEncargo(p: ProyeccionJugador, d: DuenoTablon, o: ObjetivoEncargo): Blanco {
  const c = o.tipo === 'escolta' || o.tipo === 'ataque' ? undefined : elCerco(p, d);
  return c ? { id: c.id, sel: { tipo: 'cerco', id: c.id }, nombre: 'el campamento', dibujo: 'cerco', color: colorDeFaccion(p, c.atacanteId), detalle: `a las ${c.hora}:00`, donde: c.posicion, falta: c.faltanEnElCampamento } : blancoDe(p, o.objetivoId);
}

/** Lo que le falta de cada cosa: a una obra, sus materiales; a una ciudad, lo que ella misma pide. */
function loQueFalta(p: ProyeccionJugador, id: string): Record<string, number> {
  const o = obraDe(p, id);
  if (id.startsWith('as-')) return Object.fromEntries((laCiudad(p, id)?.encargos?.borradores ?? []).filter((b) => b.objetivo.objetivoId === id && b.objetivo.recurso).map((b) => [b.objetivo.recurso!, b.cantidad * b.puestos]));
  return Object.fromEntries(Object.entries(o && o.terminaEn === undefined && sitioDeObra(o) === id ? o.requerido : {}).map(([r, n]) => [r, Math.ceil(n - (o!.entregado[r] ?? 0))] as const).filter(([, n]) => n > 0));
}

/** A dónde puede apuntar cada tipo en ese tablón: primero lo que algo necesita y, después, lo más cercano. */
export function blancosDe(p: ProyeccionJugador, d: DuenoTablon, tipo: TipoEncargo): Blanco[] {
  const ciudades = misCiudades(p), suyas = new Set(d.tipo === 'faccion' ? ciudades.map((a) => a.id) : [d.id]), cerco = elCerco(p, d), casa = cerco?.posicion ?? lugarDe(p, d.tipo === 'faccion' ? miFaccion(p)?.capitalId ?? '' : d.id);
  const enGuerra = (f: string | undefined | null): boolean => relacionCon(p, f ?? undefined) === 'guerra', deEnemiga = (x: { madreId: string }): boolean => enGuerra(madreDe(p, x).faccionId);
  const sitios = (): string[] => [...suyas, ...(p.pueblos ?? []).filter((x) => suyas.has(x.madreId)).map((x) => x.id), ...(p.avanzadas ?? []).filter((x) => suyas.has(x.madreId) && operativa(x)).map((x) => x.id)];
  const ids: Partial<Record<TipoEncargo, () => string[]>> = {
    material: () => (cerco ? [] : [...(p.obrasDeMapa ?? []).filter((o) => o.propia && suyas.has(o.madreId) && o.terminaEn === undefined).map(sitioDeObra), ...sitios()]),
    porte: () => [d.id, ...ciudades.map((a) => a.id)].filter((id) => id.startsWith('as-')),
    escolta: () => p.caravanas.filter((c) => c.tipo !== 'acarreo' && (c.encargo || enCamino(c))).sort((a, b) => Number(suyas.has(b.origenAsentamientoId)) - Number(suyas.has(a.origenAsentamientoId))).map((c) => c.id),
    limpieza: () => bandidosEnElMapa(p).map((c) => c.id),
    guarnicion: () => sitios().filter((id) => laCiudad(p, id)?.cupoGuarnicion !== 0),
    ataque: () => (cerco ? [...p.ejercitosAvistados, ...(p.caravanasAvistadas ?? [])].filter((x) => x.faccionId === cerco.defensoraId).map((x) => x.id) : [
      ...p.asentamientosAvistados.filter((a) => enGuerra(a.faccionId)).map((a) => a.id), ...p.asentamientosConocidos.filter((a) => enGuerra(a.faccionId)).map((a) => a.asentamientoId), ...(p.pueblos ?? []).filter(deEnemiga).map((x) => x.id),
      ...(p.avanzadas ?? []).filter(deEnemiga).map((x) => x.id), ...p.ejercitosAvistados.filter((e) => enGuerra(e.faccionId)).map((e) => e.id), ...(p.caravanasAvistadas ?? []).filter((c) => enGuerra(c.faccionId)).map((c) => c.id),
    ]),
  };
  const a = (b: Blanco): number => (casa && b.donde ? lejos(casa, b.donde) : 0), l = [...new Set(ids[tipo]?.())].map((id) => blancoDe(p, id));
  return tipo === 'escolta' ? l : l.sort((x, y) => Number(Object.keys(y.falta).length > 0) - Number(Object.keys(x.falta).length > 0) || a(x) - a(y));
}

// ---------------------------------------------------------------- cómo se lee

const deCarga = (t: TipoEncargo): boolean => t === 'porte' || t === 'material';
export function titulo(o: ObjetivoEncargo, b: Blanco): string {
  const bien = nombreDeBien(o.recurso ?? '');
  return { material: `${bien} para ${b.nombre}`, porte: `${bien} a ${b.nombre}`, escolta: `Escoltar a ${b.nombre}`, limpieza: `Bandidos ${b.nombre}`, guarnicion: `Guardar ${b.nombre}`, ataque: `Contra ${b.nombre}`, salida: `Guardar ${b.nombre}`, asalto: `Todos dentro ${b.detalle}` }[o.tipo];
}
/** Una cantidad en lo que se cuenta: horas de guardia o piezas. */
export const enSuyo = (o: ObjetivoEncargo, n: number): string => (o.tipo === 'guarnicion' ? (n >= 1 ? textoEnTiempoReal(n * 60_000) : 'nada') : miles(Math.floor(n)));
/** Lo que pide: la cifra y de qué. */
export function cuanto(e: Pick<EncargoDeTablon, 'objetivo' | 'cantidad' | 'puestos'>): [string, string] {
  const o = e.objetivo, cada = e.puestos > 1 ? ', cada uno' : '';
  if (deCarga(o.tipo)) return [enSuyo(o, e.cantidad), `de ${nombreDeBien(o.recurso ?? '').toLowerCase()}${cada}`];
  if (o.tipo === 'guarnicion') return [enSuyo(o, e.cantidad), `con tropa tuya dentro${cada}`];
  return ['', { escolta: 'Que llegue contigo', limpieza: 'Estar en la victoria', ataque: 'Ganar una batalla', salida: 'Ganar si salen a por él', asalto: 'Estar allí a esa hora' }[o.tipo as 'escolta']];
}
/** «el viernes», o lo que queda si es menos de un día. */
export const plazoDe = (p: ProyeccionJugador, hasta: number): { ya: boolean; texto: string } => (hasta - p.instante < DIA ? { ya: true, texto: textoEnTiempoReal(hasta - p.instante) } : { ya: false, texto: diaDe(hasta) });

/** Lo hecho por uno. El motor no cuenta la guardia hasta que acaba: aquí, desde que empezó. */
export const hecho = (p: ProyeccionJugador, e: EncargoDeTablon, a: AceptacionEncargo): number =>
  (a.cumplida ? e.cantidad : e.objetivo.tipo === 'guarnicion' ? (a.desde ? Math.min(e.cantidad, (p.instante - a.desde) / 60_000) : 0) : Math.min(e.cantidad, a.avance));

// ---------------------------------------------------------------- los tuyos

/** Con lo que se sigue en pantalla (`misiones.ts`). */
const hayPaga = (x: PagaEncargo): boolean => x.monedas > 0 || PREMIOS.some((k) => x[k] > 0);
export const claveDeEncargo = (d: DuenoTablon, e: EncargoDeTablon): string => `tablon:${d.id}:${e.id}`;
export const laTuya = (p: ProyeccionJugador, e: EncargoDeTablon): AceptacionEncargo | undefined => e.aceptaciones.find((a) => a.heroeId === p.heroeId);
export const porCobrarDe = (p: ProyeccionJugador, e: EncargoDeTablon): boolean => { const a = laTuya(p, e); return Boolean(a?.cumplida && !a.cobrada && hayPaga(e.paga)); };
/** Lo del tablón que puedes cobrar ya. */
export const cobrablesDeTablon = (p: ProyeccionJugador, d: DuenoTablon | undefined): EncargoDeTablon[] => (d?.tablon.encargos ?? []).filter((e) => porCobrarDe(p, e) && !pasaDeMedallas(p, e));
/** Los que se enseñan: los abiertos y, cerrados, los que te falta cobrar. */
export const aLaVista = (p: ProyeccionJugador, d: DuenoTablon): EncargoDeTablon[] => d.tablon.encargos.filter((e) => (e.cerrado || e.hasta <= p.instante ? porCobrarDe(p, e) : true));
/** Los de un mapa: los abiertos de tus tablones y los que ya son tuyos. */
export const encargosDelMapa = (p: ProyeccionJugador): { d: DuenoTablon; e: EncargoDeTablon }[] =>
  tablones(p).flatMap((d) => { const tuyo = esTuyo(p, d) || pides(p, d).length > 0; return aLaVista(p, d).filter((e) => { const a = laTuya(p, e); return a ? !a.cumplida : tuyo; }).map((e) => ({ d, e })); });

/** Lo que se cuenta de un tablón: lo nuevo, lo que has cogido y lo que pediste. */
export function avisoDeEncargo(p: ProyeccionJugador, codigo: string, q: { encargoId?: string; heroeId?: string }): { titulo: string; texto: string; urgente: boolean; punto?: Point } | null {
  const x = tablones(p).flatMap((d) => d.tablon.encargos.map((e) => ({ d, e }))).find(({ e }) => e.id === q.encargoId);
  if (!x) return null;
  const { d, e } = x, b = blancoDelEncargo(p, d, e.objetivo), que = `«${titulo(e.objetivo, b)}»`, mia = laTuya(p, e), pedido = e.autorId === p.heroeId, yo = q.heroeId === p.heroeId, quien = nombreDeHeroe(p, q.heroeId ?? '');
  const di = (cabeza: string, texto: string, urgente = false): ReturnType<typeof avisoDeEncargo> => ({ titulo: cabeza, texto, urgente, punto: b.donde });
  switch (codigo) {
    case 'encargo.colgado': return pedido || !esTuyo(p, d) ? null : di('Nuevo encargo', `Piden ${que}, hasta ${diaDe(e.hasta)}.`);
    case 'encargo.aceptado': return pedido && !yo ? di('Tu encargo', `${quien} va a por ${que}.`) : null;
    case 'encargo.cumplido': return yo ? di('Encargo cumplido', `¡Has cumplido ${que}!${hayPaga(e.paga) ? ' Recoge el premio en Misiones.' : ''}`, true) : pedido ? di('Tu encargo', `${quien} ha cumplido ${que}.`) : null;
    case 'encargo.premiado': return mia && !mia.cobrada ? di('Más premio', `El Gobernador añade premio a ${que}.`) : null;
    case 'encargo.cerrado': case 'encargo.vencido': return mia && !mia.cumplida ? di('Encargo cerrado', `Se acabó ${que} sin que lo cumplieras.`) : null;
    default: return null;
  }
}

/** Por qué no puedes coger uno; vacío, si puedes. */
export function porQueNo(p: ProyeccionJugador, d: DuenoTablon, e: EncargoDeTablon): string {
  if (!esTuyo(p, d)) return contratado(p) ? 'Solo ciudadanos' : d.tipo === 'cerco' ? 'Solo su Facción' : 'Solo vecinos';
  if (e.aceptaciones.length >= e.puestos) return 'Completo';
  return e.objetivo.origenId && soyRecluta(p) ? 'Solo Miembros' : '';
}
/** ¿Se pasa hoy de medallas del héroe si lo cobra? */
export const pasaDeMedallas = (p: ProyeccionJugador, e: EncargoDeTablon): boolean => e.paga.medallasHeroe > 0 && (p.heroe.medallasDeEncargosHoy ?? 0) + e.paga.medallasHeroe > reglasDeEncargos().medallasHeroePorDia;
/** Lo retira quien lo colgó, el Gobernador o el Rey, mientras nadie lo haya cogido. */
export const retirable = (p: ProyeccionJugador, d: DuenoTablon, e: EncargoDeTablon): boolean =>
  !e.cerrado && !e.aceptaciones.length && (e.autorId === p.heroeId || premias(p, d) || (d.tipo !== 'plaza' && esTuyo(p, d) && miFaccion(p)?.reyId === p.heroeId));

// ---------------------------------------------------------------- colgar uno

/** Un encargo por colgar; `dias`, hasta cuándo. */
export interface PorColgar { objetivo: ObjetivoEncargo; cantidad: number; puestos: number; dias: number; paga: PagaEncargo; texto: string }
export type Premio = Exclude<keyof PagaEncargo, 'monedas'>;
export const PREMIOS: readonly Premio[] = ['medallasHeroe', 'medallasUnidad', 'planos2', 'planos3'];
const NOMBRE_PREMIO: Record<Premio, [string, string]> = { medallasHeroe: ['medallas del héroe', 'hoy'], medallasUnidad: ['medallas de tropa', 'hoy'], planos2: ['planos de tier II', 'esta semana'], planos3: ['planos de tier III', 'esta semana'] };

/** El porte sale del almacén de quien lo paga, salvo que sea para él. */
const origenDe = (p: ProyeccionJugador, d: DuenoTablon, destino: string): { origenId?: string } => { const o = d.tipo === 'plaza' ? d.id : miFaccion(p)?.capitalId; return o && o !== destino ? { origenId: o } : {}; };

export function porColgar(p: ProyeccionJugador, d: DuenoTablon, tipo: TipoEncargo, b: Blanco, recurso?: string): PorColgar {
  const r = recurso ?? Object.keys(b.falta)[0] ?? 'madera', puestos = 3;
  return {
    objetivo: { tipo, objetivoId: b.id, ...(deCarga(tipo) ? { recurso: r } : {}), ...(tipo === 'porte' ? origenDe(p, d, b.id) : {}) },
    cantidad: deCarga(tipo) ? Math.max(20, Math.ceil((b.falta[r] ?? 300) / 3)) : tipo === 'guarnicion' ? 24 * 60 : 1, puestos, dias: 3,
    paga: { monedas: Math.min(50, Math.floor((d.tablon.fondo ?? Infinity) / puestos / 10) * 10), medallasHeroe: 0, medallasUnidad: 0, planos2: 0, planos3: 0 }, texto: '',
  };
}
/** Lo que os falta ahora, listo para colgar. */
export const borradoresDe = (p: ProyeccionJugador, d: DuenoTablon): PorColgar[] =>
  d.tablon.borradores.filter((x) => pides(p, d).includes(x.objetivo.tipo)).map((x) => ({ ...porColgar(p, d, x.objetivo.tipo, blancoDe(p, x.objetivo.objetivoId)), ...x }));

/** Lo que puede pedir ahora el mando de un cerco: solo lo que hace falta y lo que hay a la vista. */
export const tareasQuePides = (p: ProyeccionJugador, d: DuenoTablon): TareaDeCerco[] => (Object.keys(TIPO_DE_TAREA) as TareaDeCerco[]).filter((t) =>
  (t === 'materiales' ? Object.keys(elCerco(p, d)?.faltanEnElCampamento ?? {}).length : t === 'escolta' || t === 'convoy' ? blancosDe(p, d, TIPO_DE_TAREA[t]).length : diasDe(p, d, TIPO_DE_TAREA[t]).length));
export function porColgarEnCerco(p: ProyeccionJugador, d: DuenoTablon, t: TareaDeCerco): PorColgar {
  const c = elCerco(p, d)!, tipo = TIPO_DE_TAREA[t], recurso = t === 'abastecer' ? 'trigo' : t === 'materiales' ? Object.keys(c.faltanEnElCampamento)[0] : undefined;
  return {
    objetivo: { tipo, objetivoId: recurso ? c.asentamientoId : blancosDe(p, d, tipo)[0]?.id ?? '', ...(recurso ? { recurso } : {}) }, cantidad: porEntrega(t) || 1, puestos: 3, dias: diasDe(p, d, tipo)[0]!,
    paga: { monedas: 0, medallasHeroe: 0, medallasUnidad: 0, planos2: 0, planos3: 0 }, texto: '',
  };
}

export const abiertos = (d: DuenoTablon): number => d.tablon.encargos.filter((e) => !e.cerrado).length;
/** Lo que se aparta para pagar a todos. */
export const enTotal = (paga: Partial<PagaEncargo>, personas: number): PagaEncargo => ({ monedas: 0, medallasHeroe: 0, medallasUnidad: 0, planos2: 0, planos3: 0, ...Object.fromEntries(Object.entries(paga).map(([k, n]) => [k, n * personas])) });
/** Por qué no alcanza para pagarlo; vacío, si alcanza. */
function noAlcanza(d: DuenoTablon, g: PagaEncargo): string {
  const { fondo, cupo } = d.tablon;
  if (fondo !== undefined && g.monedas > fondo) return `Harían falta ${miles(g.monedas)} monedas y hay ${miles(fondo)}.`;
  const x = PREMIOS.find((k) => g[k] > (cupo?.[k] ?? 0));
  return x ? `Solo quedan ${cupo?.[x] ?? 0} ${NOMBRE_PREMIO[x][0]} ${NOMBRE_PREMIO[x][1]}.` : '';
}
export const nombreDePremio = (k: Premio): string => NOMBRE_PREMIO[k][0];
export const cuandoVuelve = (k: Premio): string => NOMBRE_PREMIO[k][1];
export const noSeCuelga = (d: DuenoTablon, x: PorColgar): string => (abiertos(d) >= d.tablon.abiertosMaximo ? 'No queda sitio en el tablón.' : noAlcanza(d, enTotal(x.paga, x.puestos)));

/** Los días que se pueden elegir. */
export function diasDe(p: ProyeccionJugador, d: DuenoTablon, tipo: TipoEncargo): number[] {
  const c = tipo === 'asalto' && elCerco(p, d), r = c && reglasCerco(), desde = c && r ? cuandoToca(p, c, r) : 0;
  return Array.from({ length: reglasDeEncargos().plazoMaximoDias }, (_, i) => i + 1).filter((n) => p.instante + n * DIA > desde);
}
/** La orden de colgarlo. Las cantidades viajan en milésimas; los minutos de guardia y las veces, tal cual. */
export const ordenDeColgar = (d: DuenoTablon, x: PorColgar): object => ({
  duenoId: d.id, objetivo: x.objetivo, cantidad: deCarga(x.objetivo.tipo) ? x.cantidad : x.cantidad / 1000, puestos: x.puestos, plazoMs: x.dias * DIA, paga: x.paga, texto: x.texto.trim(),
});
/** De cuánto en cuánto cambia la cantidad, y entre qué topes. */
export const pasoDe = (d: DuenoTablon, x: PorColgar): { paso: number; tope: number } =>
  (x.objetivo.tipo === 'guarnicion' ? { paso: 6 * 60, tope: x.dias * 24 * 60 } : { paso: (d.tipo === 'cerco' && porEntrega(tareaDe(x.objetivo))) || 20, tope: 1000 });
