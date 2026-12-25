// Defensa › Muralla: la de la plaza dibujada (y, mientras se amplía, también la que crece), cómo va su obra y lo que se puede levantar, cambiar o ampliar. La obra se paga tramo a tramo del almacén y se para si falta material.
import { bloqueDeDatos } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { dibujoDeMuralla } from '../dibujos/muralla';
import type { Asentamiento, Recinto } from '../tiposDominio';
import { fraccionArrasado } from './arrasada';
import { factorDeDecisiones, factorDeObra } from './decisiones';
import { confirmar } from './dialogo';
import type { ContextoPlaza } from './ganchos';
import { cuentaAtras, duracion } from './juegoVisual';
import { adobes, cinta, cuantos, dato, escapar, lacre, letrero } from './piezas';
import { edificiosFuera } from './rejilla';
import { alTocar, efecto, faltan, fila, mandar, nada, precio, reloj } from './ventanaPlaza';

interface ReglasMuralla { nivelAsentamientoPorNivelDeRecinto: Record<string, number>; tarifaPorCelda: Record<string, Record<string, number>>; bonoDefensaPorNivel: Record<string, number>; minutosPorCelda: Record<string, number>; factorPuerta: number; factorTorre: number; arrabalMinimo: number }
const reglas = (alCargar?: () => void): ReglasMuralla | null => bloqueDeDatos<ReglasMuralla>('MURALLA', alCargar);

export const MURO = ['', 'Empalizada', 'Muro de piedra', 'Muralla con adarve'];

/** La muralla que se mira (la de ahora o la ampliada), de qué plaza. */
let mirado: { plaza: string; id: string } | null = null;

const enPie = (r: Recinto): number => r.avance / Math.max(1, r.celdas.length);
export const cerrado = (r: Recinto): boolean => enPie(r) >= 1;
/** La muralla que se puede levantar por primera vez en una plaza de ese nivel. */
export const nivelDeMurallaCon = (nivelDePlaza: number): number => Number(Object.entries(reglas()?.nivelAsentamientoPorNivelDeRecinto ?? {}).find(([, n]) => n === nivelDePlaza)?.[0] ?? 0);
const nivelDe = (a: Asentamiento): number => a.nivelActual ?? a.nivel;
const minutosPorTramo = (a: Asentamiento, x: ReglasMuralla, nivel: number): number => x.minutosPorCelda[nivel]! * factorDeDecisiones(a, 'factorTiempoMuralla') * factorDeObra(a);

/** Las puertas de una muralla: varias celdas seguidas son una sola. */
export function puertasDe(r: Recinto): number {
  const sueltas = r.celdas.filter((x) => x.clase === 'puerta');
  let n = 0;
  while (sueltas.length) {
    const pila = [sueltas.pop()!];
    for (n += 1; pila.length;) {
      const c = pila.pop()!;
      for (let i = sueltas.length - 1; i >= 0; i -= 1) if (Math.abs(sueltas[i]!.col - c.col) + Math.abs(sueltas[i]!.row - c.row) === 1) pila.push(...sueltas.splice(i, 1));
    }
  }
  return n;
}

/** Lo que cuesta un tramo: levantarlo, la tarifa de su nivel; cambiarlo, lo que va de una a otra. */
function costeDeTramo(a: Asentamiento, x: ReglasMuralla, nivel: number, cambio = false): Record<string, number> {
  const antes = cambio ? x.tarifaPorCelda[nivel - 1] : undefined, factor = factorDeDecisiones(a, 'factorCosteMuralla');
  return Object.fromEntries(Object.entries(x.tarifaPorCelda[nivel] ?? {}).map(([r, n]) => [r, (n - (antes?.[r] ?? 0)) * factor]).filter(([, n]) => (n as number) > 0));
}

const porCiento = (bono: number): string => `+${Math.round((bono - 1) * 100)} %`;

/** La obra de una muralla: lo que va, el tramo de ahora o por qué está parada, y lo que cuesta cada tramo. Al ampliar, los tramos que valen de la de `antes` ni se pagan ni tardan. */
function obra(c: ContextoPlaza, x: ReglasMuralla, r: Recinto, parada: boolean, antes?: Recinto): string {
  const { asentamiento: a } = c, sube = r.mejorandoA !== undefined, nivel = r.mejorandoA ?? r.nivel, hechos = sube ? r.mejoradas ?? 0 : r.avance, valen = new Set(antes?.nivel === nivel ? antes.celdas.map((y) => `${y.col},${y.row},${y.clase}`) : []), quedan = r.celdas.slice(hechos).filter((y) => !valen.has(`${y.col},${y.row},${y.clase}`)).length;
  const parte = r.arrasado ? fraccionArrasado() : 1, coste = Object.fromEntries(Object.entries(costeDeTramo(a, x, nivel, sube)).map(([k, n]) => [k, n * parte])), tramo = minutosPorTramo(a, x, nivel) * parte, clase = r.celdas[hechos]?.clase, veces = clase === 'puerta' ? x.factorPuerta : clase === 'torre' ? x.factorTorre : 1;
  const falta = faltan(a, Object.fromEntries(Object.entries(coste).map(([k, n]) => [k, n * veces])));
  const como = parada ? `<em>${falta.length ? `Falta ${falta.join(' y ')}.` : 'Lo que hay está en la reserva.'} Sigue sola en cuanto ${falta.length === 1 ? 'llegue' : 'lleguen'}.</em>` : `El próximo tramo, en ${cuentaAtras(r.siguienteCeldaEn)}. ${quedan > 1 ? `Quedan ${quedan}, ${duracion(quedan * tramo)} en total.` : 'Es el último.'}`;
  return `<div class="vp-mejo vp-obra2">${adobes(hechos / r.celdas.length)}<p>${como}</p><span class="vp-cada"${letrero('Cada tramo', [`Una torre cuesta como ${x.factorTorre} tramos y una puerta, como ${x.factorPuerta}.`])}>Cada tramo${precio(a, coste)}${reloj(duracion(tramo))}</span></div>`;
}

export function htmlMuralla(c: ContextoPlaza): { html: string } {
  const { asentamiento: a, proyeccion: p } = c, x = reglas(c.refrescar), anillos = a.recintos ?? [], manda = c.resideAqui && c.cargo !== null;
  if (!x) return { html: '' };
  const i = Math.max(0, mirado?.plaza === a.id && anillos.some((r) => r.id === mirado!.id) ? anillos.findIndex((r) => r.id === mirado!.id) : anillos.length - 1), r = anillos[i], libre = anillos.every((y) => cerrado(y) && y.mejorandoA === undefined);
  const antes = i > 0 ? anillos[0] : undefined, t = p.trazadoPorAsentamiento?.[a.id];
  let html = `<div class="vp-plano">${dibujoDeMuralla(anillos, i, t)}${anillos.length > 1 ? `<div class="vp-anis">${anillos.map((y, k) => `<button type="button" data-anillo="${escapar(y.id)}" aria-pressed="${k === i}">${k ? 'La ampliada' : 'La de ahora'}</button>`).join('')}</div>` : ''}</div>`;
  if (r) {
    const sube = r.mejorandoA !== undefined, enObra = sube || !cerrado(r), parada = enObra && !(r.siguienteCeldaEn !== undefined && r.siguienteCeldaEn > p.instante);
    const orden = a.ordenPublico?.factores.find((f) => f.id === 'muralla')?.puntos ?? 0, puertas = puertasDe(r), bono = x.bonoDefensaPorNivel[r.nivel] ?? 1;
    const que = sube ? `Se cambia por ${MURO[r.mejorandoA!]!.toLowerCase()}. Mientras, defiende la de antes` : r.arrasado ? 'La arrasaron. Se levanta sola, a mitad de precio' : enObra ? (antes ? 'Crece hasta los barrios de fuera. Mientras, defiende la de ahora' : 'Se está levantando') : `Defiende la plaza${orden > 0 ? ` y suma ${orden} al Orden` : ''}`;
    html += `${fila(dibujoA(`muro${r.nivel}`, 54), MURO[r.nivel] ?? '', que, parada ? lacre('Parada', 'r') : r.arrasado ? lacre('Caída', 'r') : enObra ? lacre('En obra', 'a') : lacre('Cerrada', 'v'))}
      <div class="datos cuatro"${letrero('La defensa', [`Da ${porCiento(bono)} entre sus puertas: cuantas más, más floja.`])}>${dato(porCiento(1 + (bono - 1) / Math.max(1, puertas)), cerrado(r) || sube ? 'de defensa' : 'al cerrarse')}${dato(puertas, puertas === 1 ? 'puerta' : 'puertas')}${dato(r.celdas.filter((y) => y.clase === 'torre').length, 'torres')}${dato(r.celdas.length, 'tramos')}</div>
      ${enObra ? obra(c, x, r, parada, antes) : ''}`;
    const otro = r.nivel + 1, cabe = x.tarifaPorCelda[otro] && nivelDe(a) >= (x.nivelAsentamientoPorNivelDeRecinto[otro] ?? Infinity);
    if (manda && libre && cabe) html += `<div class="vp-linea2"><button type="button" class="vp-liso gr" data-cambiar-muro="${escapar(r.id)}">${dibujoA(`muro${otro}`, 34)}<span><b>Cambiar a ${MURO[otro]!.toLowerCase()}</b><small>${porCiento(1 + ((x.bonoDefensaPorNivel[otro] ?? 1) - 1) / Math.max(1, puertas))} de defensa, ${duracion(minutosPorTramo(a, x, otro))} cada tramo</small></span></button></div>`;
    if (manda && !cerrado(r) && c.cargo === 'gobernador') html += `<div class="vp-linea2"><button type="button" class="vp-liso mal" data-dejar-muro="${escapar(r.id)}">Abandonar la ${antes ? 'ampliación' : 'obra'}</button></div>`;
  } else if (!manda) html += nada('defensa', 'Sin muralla', 'La levantan el Gobernador o el Maestro de Obras.');
  if (manda && libre) {
    const fuera = r && t ? edificiosFuera(a, t, r) : 0;
    if (r && fuera < x.arrabalMinimo) html += cinta('Ampliar la muralla') + nada(`muro${r.nivel}`, 'Aún abarca la ciudad', `Se amplía cuando hay ${x.arrabalMinimo} edificios fuera. Ahora hay ${fuera}.`);
    else {
      const caben = Object.keys(x.tarifaPorCelda).map(Number).filter((n) => n >= (r?.nivel ?? 1) && nivelDe(a) >= (x.nivelAsentamientoPorNivelDeRecinto[n] ?? Infinity));
      html += `${cinta(r ? 'Ampliar la muralla' : 'Levantar la muralla')}<div class="vp-solar tres">${caben.map((n) => `<button type="button" class="vp-edif" data-trazar="${n}"${letrero(MURO[n]!, [r ? `Crece hasta abarcar los ${fuera} edificios de fuera.` : 'Rodea la ciudad.', 'Trazarla es gratis: se paga tramo a tramo.', `Una torre cuesta como ${x.factorTorre} tramos y una puerta, como ${x.factorPuerta}.`, 'Su defensa se reparte entre las puertas.'])}>${dibujoA(`muro${n}`, 56)}<b>${MURO[n]}</b>${efecto(true, `Defensa ${porCiento(x.bonoDefensaPorNivel[n] ?? 1)}`)}<span class="vp-cada">Cada tramo</span>${precio(a, costeDeTramo(a, x, n))}${reloj(duracion(minutosPorTramo(a, x, n)))}</button>`).join('')}</div>`;
    }
  }
  return { html };
}

export function cablearMuralla(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a } = c, base = { asentamientoId: a.id, cargo: c.cargo };
  alTocar(cuerpo, 'data-anillo', (id) => { mirado = { plaza: a.id, id }; c.refrescar(); });
  alTocar(cuerpo, 'data-cambiar-muro', (recintoId, b) => void mandar(c, b, 'mejorarRecinto', { ...base, recintoId }));
  alTocar(cuerpo, 'data-trazar', async (nivel, b) => {
    const amplia = (a.recintos ?? []).length > 0, como = `${MURO[Number(nivel)] === 'Muro de piedra' ? 'un' : 'una'} ${MURO[Number(nivel)]!.toLowerCase()}`;
    if (!(await confirmar(`Trazarla es gratis. La obra se paga tramo a tramo del almacén, y se para si falta material.${amplia ? ' Los tramos de ahora que valgan no se pagan otra vez. Mientras, defiende la de ahora; al cerrarse la nueva, desaparece.' : ''}`, { titulo: amplia ? `¿Ampliar la muralla con ${como}?` : `¿Levantar ${como}?`, aceptar: amplia ? 'Ampliar' : 'Levantar' }))) return;
    if (await mandar(c, b, 'comprometerRecinto', { ...base, nivel: Number(nivel) })) mirado = null;
  });
  alTocar(cuerpo, 'data-dejar-muro', async (recintoId, b) => {
    const r = a.recintos?.find((y) => y.id === recintoId), amplia = r !== a.recintos?.[0];
    if (await confirmar(`Se pierde todo lo levantado${r ? `, ${cuantos(r.avance, 'tramo')},` : ''} y no se devuelve nada.${amplia ? ' La muralla de ahora se queda como está.' : ''}`, { titulo: `¿Abandonar la ${amplia ? 'ampliación' : 'obra'}?`, aceptar: 'Abandonarla', peligro: true })) await mandar(c, b, 'abandonarRecinto', { asentamientoId: a.id, recintoId });
  });
}

/** Hasta que la plaza llega al nivel de la empalizada no hay muralla que mirar. */
export const hayMuralla = ({ asentamiento: a }: ContextoPlaza): boolean => (a.recintos ?? []).length > 0 || nivelDe(a) >= (reglas()?.nivelAsentamientoPorNivelDeRecinto['1'] ?? 2);
