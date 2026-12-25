// Las reglas de una ruta de caravana, sin interfaz: dónde se puede parar, qué se deja y se recoge en cada sitio, y con cuánto va cargada. Son las de Comercio_Caravanas §5.8 del motor; quien valida es el servidor.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import type { Asentamiento, Caravana, Encargo, ParadaEncargo } from '../tiposDominio';
import { comerciaCon, oroDelCircuito, recursosDeParadaAjena } from './comercioEntreFacciones';
import { columnaALaPuerta } from './ejercitos';
import { datosCiudad } from './etiquetaCiudad';
import { estaDentro, mandaLaFlota } from './flotaLogica';
import { BIENES, decimal } from './mercadoComun';
import { enGuerraCon } from './mercenarios';
import { nombreDeRecurso } from './ventanaPlaza';

/** Las paradas que puede tener una ruta, el origen incluido. */
export const MAX_PARADAS = 5;
export type Lado = 'dejar' | 'recoger';
/** Una parada: la ciudad, lo que deja (`tope` sin poner: todo lo que lleve) y lo que recoge; los precios, solo en la de otra Facción. */
export interface Parada extends ParadaEncargo { plaza: string }
export const paradaEn = (plaza: string): Parada => ({ plaza, dejar: [], recoger: [], esperarExistencias: false, desecharSobrante: false });
export const copiaDe = (x: ParadaEncargo | undefined, plaza: string): Parada => ({ ...paradaEn(plaza), ...x, plaza, dejar: (x?.dejar ?? []).map((l) => ({ ...l })), recoger: (x?.recoger ?? []).map((l) => ({ ...l })) });
/** Las paradas de un encargo ya dado, desde su origen. */
export const paradasDe = (origen: string, k: Encargo): Parada[] => [copiaDe(k.paradaOrigen, origen), copiaDe(k.paradaDestino, k.destinoAsentamientoId), ...(k.masParadas ?? []).map((m) => copiaDe(m.parada, m.asentamientoId))];

/** Por qué no puedes dar ni cambiar rutas en esta plaza, o `null` si puedes: con cargo, residiendo, y dentro o con tu columna a la puerta. */
export function motivoSinEncargo(p: ProyeccionJugador, a: Asentamiento, reside: boolean): string | null {
  if (!mandaLaFlota(p, a)) return 'Las rutas las llevan el Gobernador, el Tesorero y el Maestro de Caravanas.';
  if (!reside) return 'Solo quien vive en la ciudad manda sus caravanas.';
  return estaDentro(p, a) || columnaALaPuerta(p, a.posicion) ? null : 'Tienes que estar dentro de la ciudad o con tu columna a su puerta.';
}

const nombre = (p: ProyeccionJugador, plaza: string): string => datosCiudad(p, plaza).nombre;
export const esAjena = (p: ProyeccionJugador, plaza: string): boolean => datosCiudad(p, plaza).faccionId !== p.faccionId;
/** El almacén de una plaza de tu Facción, si te llega. */
export const almacenDe = (p: ProyeccionJugador, plaza: string): Asentamiento['almacen'] => (p.asentamientos.find((x) => x.id === plaza) ?? p.plazasPropias?.find((x) => x.id === plaza))?.almacen;
/** Lo que hay de un bien en una plaza de tu Facción; `null` si no se sabe. */
export const hayEn = (p: ProyeccionJugador, plaza: string, r: string): number | null => { const x = almacenDe(p, plaza); return x ? Math.floor(x[r]?.cantidad ?? 0) : null; };
export const mejorOrden = (p: ProyeccionJugador, plaza: string, lado: Lado, r: string): { precio: number; pendiente: number; aCambio?: boolean } | undefined => recursosDeParadaAjena(p, plaza, lado).find((o) => o.recurso === r);

/** La primera parada que se repite con la siguiente, contando la vuelta; -1 si ninguna. */
export const seguidas = (ruta: Parada[]): number => (ruta.length < 2 ? -1 : ruta.findIndex((x, i) => x.plaza === ruta[(i + 1) % ruta.length]!.plaza));

/** Por qué no se puede parar en `plaza` en el sitio `i` de la ruta; vacío si se puede. */
export function pegaDeParar(p: ProyeccionJugador, ruta: Parada[], plaza: string, i: number): string {
  const origen = ruta[0]!.plaza, antes = ruta[i - 1]?.plaza, luego = ruta[i + 1]?.plaza ?? origen, { faccionId } = datosCiudad(p, plaza);
  if (faccionId && enGuerraCon(p).has(faccionId)) return 'Estáis en guerra: no se comercia.';
  if (esAjena(p, plaza)) {
    if (!comerciaCon(p, faccionId)) return 'Sin acuerdo comercial, alianza o vasallaje no se comercia.';
    if (!recursosDeParadaAjena(p, plaza, 'dejar').length && !recursosDeParadaAjena(p, plaza, 'recoger').length) return 'Hoy no compra ni vende nada en su Mercado.';
  }
  if (i >= MAX_PARADAS) return `Cinco paradas como mucho, contando ${nombre(p, origen)}.`;
  if (plaza === antes) return plaza === origen ? 'De aquí sale la caravana. Elige otra ciudad.' : 'La caravana ya está parando ahí.';
  return plaza === luego ? (luego === origen ? `La vuelta a ${nombre(p, origen)} ya va sola.` : 'Quedaría dos veces seguidas.') : '';
}

type Carga = Record<string, number>;
const suma = (c: Carga): number => Object.values(c).reduce((t, n) => t + n, 0);
/** Una vuelta entera: con qué llega a cada parada, con cuánto sale, lo más que llega a cargar y lo que le queda al volver. `trae`, lo que lleva al empezar; `cabe`, lo que carga la caravana. */
export function vuelta(ruta: Parada[], trae: Carga = {}, cabe = Infinity): { llega: Carga[]; sale: number[]; pico: number; queda: Carga; mueve: number[][] } {
  const a: Carga = { ...trae }, llega: Carga[] = [], sale: number[] = [], mueve: number[][] = [];
  for (const x of ruta) {
    llega.push({ ...a });
    const antes = suma(a);
    for (const l of x.dejar) a[l.recurso] = Math.max(0, (a[l.recurso] ?? 0) - (l.tope ?? Infinity));
    const queda = suma(a);
    for (const l of x.recoger) a[l.recurso] = (a[l.recurso] ?? 0) + Math.min(l.cantidad, Math.max(0, cabe - suma(a)));
    sale.push(suma(a));
    mueve.push([antes - queda, suma(a) - queda]);
  }
  return { llega, sale, pico: Math.max(0, ...sale), queda: a, mueve };
}
/** Ya en marcha: sin parar, cada vuelta empieza con lo que en la anterior quedó a bordo para dejarlo más adelante. */
export function enMarcha(ruta: Parada[], modo: Encargo['modo'], cabe: number): ReturnType<typeof vuelta> & { trae?: Carga } {
  const v = vuelta(ruta);
  if (modo === 'envio' || v.pico > cabe) return v;
  const trae = Object.fromEntries(Object.entries(v.queda).filter(([r]) => ruta.some((x) => x.dejar.some((l) => l.recurso === r))));
  return { ...vuelta(ruta, trae, cabe), trae };
}
/** Los minutos de cargar y descargar en toda la vuelta: por carro que haga falta para lo que se mueve y, como poco, lo que dura una parada. */
export function minutosDeCarga(mueve: number[][], carros: number, cabe: number): number {
  const k = bloqueDeDatos<{ tiempoCargaMinutosPorCarro?: number; tiempoDescargaMinutosPorCarro?: number; paradaMinimaMinutos?: number }>('ENCARGO'), usa = (n: number): number => (n > 0 && cabe ? Math.min(carros, Math.ceil((n * carros) / cabe)) : 0);
  return mueve.reduce((t, [baja, sube]) => t + Math.max(k?.paradaMinimaMinutos ?? 0, usa(baja!) * (k?.tiempoDescargaMinutosPorCarro ?? 0) + usa(sube!) * (k?.tiempoCargaMinutosPorCarro ?? 0)), 0);
}

export const seRecoge = (ruta: Parada[], r: string): boolean => ruta.some((x) => x.recoger.some((l) => l.recurso === r));
/** Quita lo que se dejaba y ya no recoge ninguna parada; devuelve qué era, para contarlo. */
export function podar(p: ProyeccionJugador, ruta: Parada[]): string[] {
  const fuera: string[] = [];
  for (const x of ruta) x.dejar = x.dejar.filter((l) => l.recurso === 'oro' || seRecoge(ruta, l.recurso) || !fuera.push(`${nombreDeRecurso(l.recurso)} en ${nombre(p, x.plaza)}`));
  return fuera;
}
/** Lo de una parada, a la medida de su ciudad: en una de otra Facción solo lo que allí compran o venden, con su precio; en una tuya, sin precios. */
export function encajar(p: ProyeccionJugador, x: Parada): void {
  const ajena = esAjena(p, x.plaza);
  x.dejar = x.dejar.flatMap(({ recurso, tope }) => { const o = ajena ? mejorOrden(p, x.plaza, 'dejar', recurso) : undefined; return !ajena ? [{ recurso, tope }] : o ? [{ recurso, tope, precioMin: o.precio }] : []; });
  x.recoger = x.recoger.flatMap(({ recurso, cantidad }) => { const o = ajena ? mejorOrden(p, x.plaza, 'recoger', recurso) : undefined; return !ajena ? (hayEn(p, x.plaza, recurso) === 0 ? [] : [{ recurso, cantidad }]) : o ? [{ recurso, cantidad, precioMax: o.precio }] : []; });
  if (ajena) x.esperarExistencias = x.desecharSobrante = false;
}
/** ¿Hay hoy una orden en esa ciudad que valga con el precio puesto? */
export function hayTrato(p: ProyeccionJugador, plaza: string, lado: Lado, r: string, precio: number | undefined): boolean {
  const o = mejorOrden(p, plaza, lado, r);
  return Boolean(o && precio && (lado === 'dejar' ? o.precio >= precio : o.precio <= precio));
}

/** Lo que se deja en una parada donde solo lo quieren a cambio de algo, y no se recoge nada. */
const sinCambio = (p: ProyeccionJugador, x: Parada, r: string): boolean => esAjena(p, x.plaza) && !x.recoger.length && Boolean(mejorOrden(p, x.plaza, 'dejar', r)?.aCambio);

/** Lo que impide dar la ruta, en el orden en que lo mira el motor; vacío si se puede. */
export function pegaDeLaRuta(p: ProyeccionJugador, ruta: Parada[], cabe: number): string {
  if (ruta.length < 2) return 'Falta adónde va: toca una ciudad';
  const s = seguidas(ruta);
  if (s >= 0) return `${nombre(p, ruta[s]!.plaza)} sale dos veces seguidas`;
  for (const x of ruta) {
    if (!esAjena(p, x.plaza)) continue;
    if (!x.dejar.length && !x.recoger.length) return `En ${nombre(p, x.plaza)} hay que vender o comprar algo`;
    for (const l of x.dejar) if (!hayTrato(p, x.plaza, 'dejar', l.recurso, l.precioMin)) return `En ${nombre(p, x.plaza)} nadie paga ${nombreDeRecurso(l.recurso)} a ${decimal(l.precioMin ?? 0)}`;
    for (const l of x.dejar) if (sinCambio(p, x, l.recurso)) return `En ${nombre(p, x.plaza)} no pagan ${nombreDeRecurso(l.recurso)} con oro: compra allí algo a cambio`;
    for (const l of x.recoger) if (!hayTrato(p, x.plaza, 'recoger', l.recurso, l.precioMax)) return `En ${nombre(p, x.plaza)} nadie vende ${nombreDeRecurso(l.recurso)} a ${decimal(l.precioMax ?? 0)}`;
  }
  if (!ruta.some((x) => x.recoger.length)) return 'Falta qué se lleva';
  const sobra = vuelta(ruta).pico - cabe;
  return sobra > 0 ? `No cabe: sobran ${decimal(Math.ceil(sobra))}` : '';
}

/** Lo que conviene saber de una línea, y no impide nada. */
export function avisoDeLinea(p: ProyeccionJugador, ruta: Parada[], modo: Encargo['modo'], cabe: number, i: number, lado: Lado, r: string): string {
  const x = ruta[i]!, ajena = esAjena(p, x.plaza), orden = ajena ? mejorOrden(p, x.plaza, lado, r)?.pendiente ?? 0 : null;
  if (lado === 'recoger') {
    const n = x.recoger.find((l) => l.recurso === r)?.cantidad ?? 0, hay = orden ?? hayEn(p, x.plaza, r);
    return hay === null || n <= hay ? '' : ajena ? `Hoy solo quedan ${decimal(hay)}.` : x.esperarExistencias ? `Hay ${decimal(hay)}: esperará a que haya ${decimal(n)}.` : `Hay ${decimal(hay)}: se lleva lo que haya.`;
  }
  const llega = enMarcha(ruta, modo, cabe).llega[i]![r] ?? 0, tope = x.dejar.find((l) => l.recurso === r)?.tope, va = Math.min(tope ?? llega, llega), hueco = almacenDe(p, x.plaza)?.[r], sitio = orden ?? (hueco?.capacidad ? Math.max(0, Math.floor(hueco.capacidad - hueco.cantidad)) : Infinity);
  if (sinCambio(p, x, r)) return 'No lo pagan con oro: compra aquí algo a cambio.';
  if (!llega) return r === 'oro' ? '' : 'Aquí llega sin nada de esto.';
  if (tope !== undefined && tope > llega) return `Llega solo con ${decimal(llega)}.`;
  if (va > sitio) return ajena ? `Hoy solo quieren ${decimal(sitio)}: lo demás sigue a bordo.` : `Caben ${decimal(sitio)}: ${x.desecharSobrante ? 'lo demás se tira' : 'lo demás sigue a bordo'}.`;
  return i && !vuelta(ruta).llega[i]![r] ? 'En la primera vuelta aún no lo lleva: lo deja desde la segunda.' : '';
}

/** Lo que se puede dejar o recoger en una parada: en una de otra Facción, lo que hoy compra o vende; en una tuya, lo que llega a bordo o lo que hay en su almacén (si no se sabe, todo). */
export function sePuede(p: ProyeccionJugador, ruta: Parada[], modo: Encargo['modo'], cabe: number, i: number, lado: Lado): { r: string; hay: number | null; precio?: number }[] {
  const x = ruta[i]!, puestos = new Set(x[lado].map((l) => l.recurso));
  const ofrece = esAjena(p, x.plaza) ? recursosDeParadaAjena(p, x.plaza, lado).filter((o) => o.recurso !== 'oro').map((o) => ({ r: o.recurso, hay: o.pendiente, precio: o.precio }))
    : lado === 'recoger' ? BIENES.map((r) => ({ r, hay: hayEn(p, x.plaza, r) })).filter((y) => y.hay === null || y.hay >= 1)
      : BIENES.map((r) => ({ r, hay: enMarcha(ruta.map((y, j) => (j === i ? { ...y, dejar: [...y.dejar, { recurso: r }] } : y)), modo, cabe).llega[i]![r] ?? 0 })).filter((y) => y.hay > 0);
  return ofrece.filter((y) => !puestos.has(y.r));
}
/** La parada tuya más cercana antes de la `i` donde hay de ese bien; -1 si ninguna. */
export function fuenteDe(p: ProyeccionJugador, ruta: Parada[], i: number, r: string): number {
  for (let n = 1; n < ruta.length; n++) {
    const j = (i - n + ruta.length) % ruta.length;
    if (!esAjena(p, ruta[j]!.plaza) && hayEn(p, ruta[j]!.plaza, r) !== 0) return j;
  }
  return -1;
}
/** Cuánto recoger de entrada: hasta 100, lo que haya y lo que aún quepa. */
export const cuantoRecoger = (ruta: Parada[], cabe: number, hay: number | null): number => Math.max(1, Math.min(100, hay ?? 100, Math.max(1, Math.floor(cabe - vuelta(ruta).pico))));

/** El oro de una vuelta: lo que cobra y paga el tesoro de la capital, con la comisión, y cuánto hay en él (`null` si no se sabe). */
export function oroDeLaVuelta(p: ProyeccionJugador, ruta: Parada[], modo: Encargo['modo'], cabe: number): { paga: number; cobra: number; hay: number | null; falta: boolean } {
  const capital = p.facciones.find((f) => f.id === p.faccionId)?.capitalId ?? p.tecnologia?.capitalId ?? ruta[0]!.plaza, hay = hayEn(p, capital, 'oro');
  const tasa = bloqueDeDatos<{ tasaExterna?: number }>('COMISION')?.tasaExterna ?? 0, cuentas = oroDelCircuito(p, ruta.map((x) => x.plaza), ruta, ruta.map((x) => esAjena(p, x.plaza)), tasa, hay ?? Infinity, enMarcha(ruta, modo, cabe).trae);
  return { paga: cuentas.reduce((t, x) => t + (x?.paga ?? 0), 0), cobra: cuentas.reduce((t, x) => t + (x?.cobra ?? 0), 0), hay, falta: cuentas.some((x) => x && x.saldo < 0) };
}

/** Una parada como va al servidor: sin líneas vacías ni precios fuera de otra Facción; `undefined` si no hace nada. */
function paraEnviar(p: ProyeccionJugador, x: Parada): ParadaEncargo | undefined {
  const ajena = esAjena(p, x.plaza), recoger = x.recoger.filter((l) => l.cantidad > 0).map((l) => ({ recurso: l.recurso, cantidad: l.cantidad, precioMax: ajena ? l.precioMax : undefined })), dejar = x.dejar.map((l) => ({ recurso: l.recurso, tope: l.tope, precioMin: ajena ? l.precioMin : undefined }));
  return recoger.length || dejar.length ? { recoger, esperarExistencias: x.esperarExistencias, dejar, desecharSobrante: x.desecharSobrante } : undefined;
}
/** La ruta como la piden `encargarCaravana` y `cambiarEncargo`. */
export function encargoPara(p: ProyeccionJugador, c: Pick<Caravana, 'id'>, ruta: Parada[], salirEnMs?: number): object {
  const [origen, destino, ...mas] = ruta;
  return { caravanaId: c.id, destinoAsentamientoId: destino!.plaza, salirEnMs, paradaOrigen: paraEnviar(p, origen!), paradaDestino: paraEnviar(p, destino!), masParadas: mas.map((x) => ({ asentamientoId: x.plaza, parada: paraEnviar(p, x) })) };
}

/** La ruta con su parada `i` una posición antes (−1) o después (1); `null` si no se puede. */
export function movida(ruta: Parada[], i: number, d: number): Parada[] | null {
  const j = i + d, q = [...ruta];
  if (i < 1 || j < 1 || j >= q.length) return null;
  [q[i], q[j]] = [q[j]!, q[i]!];
  return seguidas(q) < 0 ? q : null;
}
/** La ruta sin su parada `i`; si así una ciudad queda dos veces seguidas, se quita la segunda. */
export function sinParada(ruta: Parada[], i: number): Parada[] {
  const q = ruta.filter((_, j) => j !== i);
  for (let s = seguidas(q); s >= 0; s = seguidas(q)) q.splice(s + 1 < q.length ? s + 1 : s, 1);
  return q;
}
