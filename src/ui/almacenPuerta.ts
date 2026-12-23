// La ventana «Almacén» de la puerta (0.222.0, Víctor 2026-11-19: «modificar la interfaz a ventana centrada en Desktop y full en móvil con los
// elementos de almacén con su icono a la izquierda y con cada clic sobre uno suma 10 al lado contrario, y del otro lado igual»; «se confirma al
// final»; «la transferencia debería ser bidireccional»). A la puerta de una plaza o un pueblo de tu Facción, con tu columna parada y siendo su
// Líder: a la izquierda el almacén del sitio, a la derecha el carro de la columna. Después (Víctor 2026-12-19, unificar con «Salir al mundo»): se pinta
// con la pieza de `cargaDeSalida` (flechas, arrastre, tira de carga) en modo «al momento»: cada flecha manda su orden, ya sin borrador ni «Confirmar».
// 0.223.0 (Víctor 2026-11-19, «reutilizar en la interfaz de dentro de la plaza», opción 2): la misma ventana por dentro, con un selector arriba
// cuando hay más de un almacén a mano: «Plaza ↔ carro» y «Personal ↔ carro» (`htmlAlmacenes`). Dentro del pueblo (Carga), el del pueblo; en tu
// residencia y a su puerta, el personal (`guardarEnAlmacenPersonal` / `sacarDelAlmacenPersonal { recurso, cantidad }`, solo el Líder).
// Órdenes (motor 2026-11-19, nucleo 0.50.0): plaza `cargarDePlaza` / `dejarEnPlaza { asentamientoId, recurso, cantidad }`; pueblo
// `cargarDePueblo` / `dejarEnPueblo { puebloId, recurso, cantidad }` (en el pueblo solo se deja lo que produce).
import type { ProyeccionJugador } from '../apiCliente';
import { capacidadDeCarga } from '../apiCliente';
import { RECURSO_NOMBRE } from '../paletas';
import { aplicarAyudas } from './ayuda';
import { almacenPersonalAMano } from './panelCarro';
import { CAPACIDAD_CARRO_SALIDA, cablearCargaDeSalida, htmlCargaDeSalida } from './cargaDeSalida';
import { cablearCaravanasAdjuntas, htmlCaravanasEnPlaza } from './caravanasAdjuntas';
import { bienesDeConsumo } from './consumoPausado';

type Escapar = (valor: string) => string;
type Ejecutar = (tipo: string, params: object) => Promise<string | null>;

/** El sitio de la puerta: su almacén, lo que cabe en él y las órdenes para sacar y dejar. */
export interface SitioAlmacen {
  /** `plaza:as-1` o `pueblo:pueblo-4`: el borrador de cada sitio va aparte. */
  clave: string;
  nombre: string;
  /** El texto de su botón en el selector, cuando hay varios (`Plaza ↔ carro`). */
  etiqueta?: string;
  almacen: Record<string, number>;
  /** Lo que cabe aún de `r` en el almacén (la plaza, por recurso; el pueblo, en total). */
  hueco: (r: string, almacen: Record<string, number>) => number;
  /** Por qué no se saca nada (almacén cerrado), o `null`. */
  motivoSacar: string | null;
  /** Por qué no se deja `r` (en un pueblo, lo que no produce), o `null`. */
  motivoDejar: (r: string) => string | null;
  /** La nota del carro cuando lleva cosas que aquí no se dejan. */
  notaDejar?: string;
  sacar: (r: string, n: number) => [string, object];
  dejar: (r: string, n: number) => [string, object];
}

const nombre = (r: string): string => RECURSO_NOMBRE[r] ?? r;
const suma = (x: Record<string, number>): number => Object.values(x).reduce((t, n) => t + n, 0);

function columnaDe(p: ProyeccionJugador) {
  return p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
}

/** El carro: el de tu columna o, dentro de tu residencia sin ella, el que traes contigo (`heroe.carro`, entrar no lo vacía). */
export function carroDe(p: ProyeccionJugador): { bienes: Record<string, number>; capacidad: number; titulo: string } {
  const col = columnaDe(p);
  return col ? { bienes: col.suministro ?? {}, capacidad: capacidadDeCarga(col, p.caravanas), titulo: 'Carro de tu columna' } : { bienes: p.heroe.carro ?? {}, capacidad: CAPACIDAD_CARRO_SALIDA, titulo: 'Tu carro' };
}

/** El cuerpo de la ventana: la pieza de «Salir al mundo» (almacén | flechas | carro, con su tira de carga) en modo «al momento»; cada flecha manda su orden. */
export function htmlAlmacenPuerta(p: ProyeccionJugador, s: SitioAlmacen, e: Escapar): string {
  const c = carroDe(p);
  const almacen = Object.fromEntries(Object.entries(s.almacen).map(([r, n]) => [r, Math.floor(n)]));
  const lleva = Object.entries(c.bienes).some(([r, n]) => n >= 1 && s.motivoDejar(r));
  const nota = (t: string): string => `<p class="asent-lado-nota">${e(t)}</p>`;
  return `<div class="alm-puerta" data-alm-clave="${e(s.clave)}">
    ${s.motivoSacar ? nota(s.motivoSacar) : ''}${s.notaDejar && lleva ? nota(s.notaDejar) : ''}
    ${htmlCargaDeSalida(almacen, `el ${s.nombre.replace(/^./, (l) => l.toLowerCase())}`, e, c.bienes, {}, c.capacidad, c.titulo, true, false, { hueco: (r) => s.hueco(r, almacen), motivoSacar: s.motivoSacar, motivoDejar: s.motivoDejar })}
    <p class="faction-error" data-alm-error role="alert"></p>
  </div>`;
}

/** Las flechas de la ventana: cada una manda su orden (`cargarDePlaza`, `dejarEnPueblo`…) y, si el servidor la rechaza, se ve el error. `raiz` es el cuerpo de la ventana. */
export function cablearAlmacenPuerta(raiz: HTMLElement, s: SitioAlmacen, ejecutar: Ejecutar): void {
  const caja = raiz.querySelector<HTMLElement>('.alm-puerta');
  if (!caja) return;
  const mandar = async ([tipo, params]: [string, object]): Promise<void> => {
    const m = await ejecutar(tipo, params);
    const x = caja.querySelector<HTMLElement>('[data-alm-error]');
    if (x) x.textContent = m ?? '';
  };
  cablearCargaDeSalida(caja, (r, n) => mandar(s.dejar(r, n)), undefined, (r, n) => mandar(s.sacar(r, n)));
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
    nombre: `Almacén de ${a.nombre ?? a.id}`,
    etiqueta: 'Plaza ↔ carro',
    almacen: Object.fromEntries(Object.entries(a.almacen ?? {}).map(([r, v]) => [r, v.cantidad])),
    hueco: (r, almacen) => capacidad(r) - (almacen[r] ?? 0),
    motivoSacar: a.tomada ? 'La plaza está tomada por los rebeldes: no se saca nada de su almacén, solo se puede dejar comida.' : !ciudadano ? 'Solo sus ciudadanos sacan de este almacén; si es de una Facción aliada o vasalla, puedes dejarle lo del carro.'
      : a.almacenCerradoACiudadanos && !conCargo ? 'El Gobernador ha cerrado el almacén a los ciudadanos: no se saca al carro, pero se puede dejar.' : null,
    motivoDejar: (r) => (a.tomada && !bienesDeConsumo().includes(r) ? 'La plaza está tomada por los rebeldes: solo se puede dejar comida.' : a.almacen?.[r] || r in RECURSO_NOMBRE ? null : 'Este almacén no guarda eso.'),
    sacar: (r, n) => ['cargarDePlaza', { asentamientoId: a.id, recurso: r, cantidad: n }],
    dejar: (r, n) => ['dejarEnPlaza', { asentamientoId: a.id, recurso: r, cantidad: n }],
  };
}

/** El sitio de un pueblo de tu Facción a la puerta: se saca lo que haya; se deja solo lo que produce, hasta su capacidad (compartida). */
export function sitioDePueblo(x: { id: string; almacen: Record<string, number>; capacidad: number }, nombreDelPueblo: string, produce: string[]): SitioAlmacen {
  return {
    clave: `pueblo:${x.id}`,
    nombre: `Almacén de ${nombreDelPueblo}`,
    almacen: x.almacen,
    hueco: (_r, almacen) => x.capacidad - suma(almacen),
    motivoSacar: null,
    motivoDejar: (r) => (produce.includes(r) ? null : 'El pueblo solo guarda lo que produce.'),
    notaDejar: `Al pueblo solo se le deja lo que produce: ${produce.map(nombre).join(', ')}.`,
    sacar: (r, n) => ['cargarDePueblo', { puebloId: x.id, recurso: r, cantidad: n }],
    dejar: (r, n) => ['dejarEnPueblo', { puebloId: x.id, recurso: r, cantidad: n }],
  };
}

/** Tu almacén personal (en tu residencia, o con tu columna a su puerta): solo el Líder de la columna mueve el carro; hasta su capacidad, compartida. */
export function sitioPersonal(p: ProyeccionJugador): SitioAlmacen {
  const col = columnaDe(p);
  const motivo = col && col.liderId !== p.heroeId ? 'Solo el Líder de la columna mueve lo del carro.' : null;
  const capacidad = p.heroe.capacidadAlmacenPersonal ?? Infinity;
  return {
    clave: 'personal',
    nombre: 'Almacén personal',
    etiqueta: 'Personal ↔ carro',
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

/** El almacén elegido en el selector, por grupo de sitios. */
const elegidos = new Map<string, string>();
const grupo = (sitios: SitioAlmacen[]): string => sitios.map((s) => s.clave).join('|');
function elegido(sitios: SitioAlmacen[]): SitioAlmacen {
  const k = elegidos.get(grupo(sitios));
  return sitios.find((s) => s.clave === k) ?? sitios[0]!;
}

/** Lo de debajo de la ventana según el sitio: en la plaza, cerrar el almacén (el Gobernador); en el personal sin columna, «Todo al almacén personal». */
function pieDe(p: ProyeccionJugador, s: SitioAlmacen, e: Escapar): string {
  if (s.clave.startsWith('plaza:')) {
    const id = s.clave.slice('plaza:'.length);
    const a = p.asentamientos.find((x) => x.id === id);
    const yo = p.facciones.find((f) => f.id === p.faccionId)?.miembros?.find((m) => m.heroeId === p.heroeId);
    if (!a || !yo?.cargos.includes(`gobernador@${id}`)) return '';
    return `<label class="asent-toggle"><input type="checkbox" data-almacen-cerrar="${e(id)}"${a.almacenCerradoACiudadanos ? ' checked' : ''} /> Cerrar el almacén a los ciudadanos (no sacan al carro)</label>`;
  }
  if (s.clave === 'personal' && !columnaDe(p) && Object.values(p.heroe.carro ?? {}).some((n) => n >= 1)) {
    return '<button class="btn-secondary" type="button" data-vaciar-carro>Todo al almacén personal</button>';
  }
  return '';
}

/** La ventana con el selector arriba («Plaza ↔ carro», «Personal ↔ carro») si hay más de un almacén a mano; con uno, la de la puerta tal cual. */
export function htmlAlmacenes(p: ProyeccionJugador, sitios: SitioAlmacen[], e: Escapar): string {
  if (!sitios.length) return '';
  const s = elegido(sitios);
  const selector = sitios.length > 1
    ? `<div class="asent-tabs alm-selector">${sitios.map((x) => `<button class="asent-tab${x === s ? ' activo' : ''}" type="button" data-alm-sitio="${e(x.clave)}"${x === s ? ' aria-pressed="true"' : ''}>${e(x.etiqueta ?? x.nombre)}</button>`).join('')}</div>`
    : '';
  const pie = pieDe(p, s, e);
  // En el almacén de una plaza (a la puerta o dentro), las caravanas enganchadas se cargan de él
  const caravanas = s.clave.startsWith('plaza:') ? htmlCaravanasEnPlaza(p, s.clave.slice('plaza:'.length), e) : '';
  return `<div class="alm-varios">${selector}${htmlAlmacenPuerta(p, s, e)}${pie ? `<div class="alm-extra">${pie}</div>` : ''}${caravanas}</div>`;
}

/** Los clics de `htmlAlmacenes`: el selector cambia de almacén (cada uno guarda su borrador) y el resto, como en la puerta. */
export function cablearAlmacenes(raiz: HTMLElement, p: ProyeccionJugador, sitios: SitioAlmacen[], ejecutar: Ejecutar, e: Escapar): void {
  const caja = raiz.querySelector<HTMLElement>('.alm-varios');
  if (!caja || !sitios.length) return;
  const cablearDentro = (): void => {
    cablearAlmacenPuerta(caja, elegido(sitios), ejecutar);
    cablearCaravanasAdjuntas(caja, p, ejecutar);
    const error = (m: string | null): void => { const x = caja.querySelector<HTMLElement>('[data-alm-error]'); if (x) x.textContent = m ?? ''; };
    caja.querySelector<HTMLButtonElement>('[data-vaciar-carro]')?.addEventListener('click', async (ev) => {
      (ev.currentTarget as HTMLButtonElement).disabled = true;
      error(await ejecutar('vaciarCarro', { heroeId: p.heroeId }));
    });
    caja.querySelector<HTMLInputElement>('[data-almacen-cerrar]')?.addEventListener('change', async (ev) => {
      const c = ev.currentTarget as HTMLInputElement;
      error(await ejecutar('cerrarAlmacenACiudadanos', { asentamientoId: c.dataset.almacenCerrar!, cerrado: c.checked }));
    });
  };
  caja.querySelector('.alm-selector')?.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-alm-sitio]');
    if (!b) return;
    elegidos.set(grupo(sitios), b.dataset.almSitio!);
    caja.innerHTML = new DOMParser().parseFromString(htmlAlmacenes(p, sitios, e), 'text/html').querySelector('.alm-varios')!.innerHTML;
    aplicarAyudas(caja);
    // el selector es nuevo: se vuelve a cablear todo
    cablearAlmacenes(raiz, p, sitios, ejecutar, e);
  });
  cablearDentro();
}
