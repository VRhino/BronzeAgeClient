// Los almacenes que se tocan con el carro: el de una plaza o un pueblo de tu Facción (a la puerta o dentro) y el tuyo. Cada uno dice lo que guarda, lo que le cabe y con qué órdenes se
// saca y se deja; los pinta `htmlTrasvase` (`panelAlmacen.ts`).
import type { ProyeccionJugador } from '../apiCliente';
import { capacidadDeCarga } from '../apiCliente';
import { RECURSO_NOMBRE } from '../paletas';
import { soyRecluta } from './faccionLogica';
import { almacenPersonalAMano } from './panelCarro';
import { bienesDeConsumo } from './consumoPausado';

/** Lo que cabe en el carro de quien aún no tiene columna (`LOGISTICA.capacidadCarroPorJugador`, que el motor no publica). */
const CAPACIDAD_CARRO = 500;

/** El sitio de la puerta: su almacén, lo que cabe en él y las órdenes para sacar y dejar. */
export interface SitioAlmacen {
  /** `plaza:as-1`, `pueblo:pueblo-4`, `avanzada:av-2` o `personal`. */
  clave: string;
  nombre: string;
  almacen: Record<string, number>;
  /** Lo que cabe aún de `r` en el almacén (la plaza, por recurso; el pueblo, en total). */
  hueco: (r: string, almacen: Record<string, number>) => number;
  /** Por qué no se saca nada (almacén cerrado), o `null`. */
  motivoSacar: string | null;
  /** Por qué no se deja `r` (en un pueblo, lo que no produce), o `null`. */
  motivoDejar: (r: string) => string | null;
  /** La nota del carro cuando lleva cosas que aquí no se dejan. */
  notaDejar?: string;
  /** `null`: lo que hay se ve y no se saca. */
  sacar: ((r: string, n: number) => [string, object]) | null;
  dejar: (r: string, n: number) => [string, object];
}

const nombre = (r: string): string => RECURSO_NOMBRE[r] ?? r;
const suma = (x: Record<string, number>): number => Object.values(x).reduce((t, n) => t + n, 0);

const NO_SACA = 'Eres Recluta: aquí puedes dejar, pero no sacar.';

function columnaDe(p: ProyeccionJugador) {
  return p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
}

/** El carro: el de tu columna o, dentro de tu residencia sin ella, el que traes contigo (`heroe.carro`, entrar no lo vacía). */
export function carroDe(p: ProyeccionJugador): { bienes: Record<string, number>; capacidad: number } {
  const col = columnaDe(p);
  return col ? { bienes: col.suministro ?? {}, capacidad: capacidadDeCarga(col, p.caravanas) } : { bienes: p.heroe.carro ?? {}, capacidad: CAPACIDAD_CARRO };
}

/** El sitio de una plaza de tu Facción vista a la puerta. Sacar: ciudadano; cerrado, el Gobernador o el Tesorero. Dejar: hasta su capacidad. */
export function sitioDePlaza(p: ProyeccionJugador, a: { id: string; nombre?: string | null; faccionId?: string | null; almacen?: Record<string, { cantidad: number; capacidad?: number }>; almacenCerradoACiudadanos?: boolean; cargos?: { gobernadorId?: string | null; tesoreroId?: string | null }; tomada?: unknown }): SitioAlmacen {
  // el cargo, por la ficha de la plaza o por los cargos de tu Facción (`gobernador@as-1`, `tesorero@as-1`)
  const yo = p.facciones.find((f) => f.id === p.faccionId)?.miembros?.find((m) => m.heroeId === p.heroeId);
  const conCargo = [a.cargos?.gobernadorId, a.cargos?.tesoreroId].includes(p.heroeId) || Boolean(yo?.cargos.some((c) => c === `gobernador@${a.id}` || c === `tesorero@${a.id}`));
  const ciudadano = !a.faccionId || a.faccionId === p.faccionId;
  const capacidad = (r: string): number => a.almacen?.[r]?.capacidad ?? Infinity;
  return {
    clave: `plaza:${a.id}`,
    nombre: 'Almacén de la plaza',
    almacen: Object.fromEntries(Object.entries(a.almacen ?? {}).map(([r, v]) => [r, v.cantidad])),
    hueco: (r, almacen) => capacidad(r) - (almacen[r] ?? 0),
    motivoSacar: a.tomada ? 'La plaza está tomada por los rebeldes: no se saca nada de su almacén, solo se puede dejar comida.' : !ciudadano ? 'Solo sus ciudadanos sacan de este almacén; si es de una Facción aliada o vasalla, puedes dejarle lo del carro.' : soyRecluta(p) ? NO_SACA
      : a.almacenCerradoACiudadanos && !conCargo ? 'El Gobernador ha cerrado el almacén a los ciudadanos: no se saca al carro, pero se puede dejar.' : null,
    motivoDejar: (r) => (a.tomada && !bienesDeConsumo().includes(r) ? 'La plaza está tomada por los rebeldes: solo se puede dejar comida.' : a.almacen?.[r] || r in RECURSO_NOMBRE ? null : 'Este almacén no guarda eso.'),
    sacar: (r, n) => ['cargarDePlaza', { asentamientoId: a.id, recurso: r, cantidad: n }],
    dejar: (r, n) => ['dejarEnPlaza', { asentamientoId: a.id, recurso: r, cantidad: n }],
  };
}

/** El sitio de un pueblo de tu Facción a la puerta: se saca lo que haya; se deja solo lo que produce, hasta su capacidad (compartida). */
export function sitioDePueblo(p: ProyeccionJugador, x: { id: string; almacen: Record<string, number>; capacidad: number }, nombreDelPueblo: string, produce: string[]): SitioAlmacen {
  return {
    clave: `pueblo:${x.id}`,
    nombre: `Almacén de ${nombreDelPueblo}`,
    almacen: x.almacen,
    hueco: (_r, almacen) => x.capacidad - suma(almacen),
    motivoSacar: soyRecluta(p) ? NO_SACA : null,
    motivoDejar: (r) => (produce.includes(r) ? null : 'El pueblo solo guarda lo que produce.'),
    notaDejar: `Al pueblo solo se le deja lo que produce: ${produce.map(nombre).join(', ')}.`,
    sacar: (r, n) => ['cargarDePueblo', { puebloId: x.id, recurso: r, cantidad: n }],
    dejar: (r, n) => ['dejarEnPueblo', { puebloId: x.id, recurso: r, cantidad: n }],
  };
}

/** El almacén de un fuerte o una ciudadela: se deja lo que quepa de cada cosa y no se saca nada. */
export function sitioDeAvanzada(ejercitoId: string, x: { id: string; almacen?: Record<string, number>; capacidad?: Record<string, number> }, nombreDeLaAvanzada: string): SitioAlmacen {
  return {
    clave: `avanzada:${x.id}`,
    nombre: `Almacén ${nombreDeLaAvanzada}`,
    almacen: x.almacen ?? {},
    hueco: (r, almacen) => (x.capacidad?.[r] ?? 0) - (almacen[r] ?? 0),
    motivoSacar: null,
    motivoDejar: (r) => (x.capacidad?.[r] ? null : 'Aquí no se guarda eso.'),
    sacar: null,
    dejar: (r, n) => ['depositarEnAvanzada', { ejercitoId, avanzadaId: x.id, recurso: r, cantidad: n }],
  };
}

/** Tu almacén personal (en tu residencia, o con tu columna a su puerta): solo el Líder de la columna mueve el carro; hasta su capacidad, compartida. */
export function sitioPersonal(p: ProyeccionJugador): SitioAlmacen {
  const col = columnaDe(p);
  const motivo = col && col.liderId !== p.heroeId ? 'Solo el Líder de la columna mueve lo del carro.' : null;
  const capacidad = p.heroe.capacidadAlmacenPersonal ?? Infinity;
  return {
    clave: 'personal',
    nombre: 'Tu almacén',
    almacen: p.heroe.almacenPersonal ?? {},
    hueco: (_r, almacen) => capacidad - suma(almacen),
    motivoSacar: motivo,
    motivoDejar: () => motivo,
    sacar: (r, n) => ['sacarDelAlmacenPersonal', { recurso: r, cantidad: n }],
    dejar: (r, n) => ['guardarEnAlmacenPersonal', { recurso: r, cantidad: n }],
  };
}

/** Los almacenes a mano dentro de una plaza: el suyo y, en tu residencia, el personal. */
export function sitiosDentroDePlaza(p: ProyeccionJugador, a: Parameters<typeof sitioDePlaza>[1]): SitioAlmacen[] {
  return [sitioDePlaza(p, a), ...(almacenPersonalAMano(p) ? [sitioPersonal(p)] : [])];
}
