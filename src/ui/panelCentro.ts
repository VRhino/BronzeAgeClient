// La ciudad › Subir de nivel, y la población de la plaza por clases. El motor no dice qué falta para subir: se cuenta aquí con sus mismos requisitos (`NIVEL_ASENTAMIENTO`,
// `ASCENSO_ASENTAMIENTO` y la cesta de `ORDEN_PUBLICO`).
import type { ProyeccionJugador } from '../apiCliente';
import { bloqueDeDatos } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento } from '../tiposDominio';
import { arrasados, dibujoRoto, nivelPerdido } from './arrasada';
import { catalogoDeDecisiones } from './decisiones';
import { confirmar } from './dialogo';
import type { ContextoPlaza } from './ganchos';
import { enumerar } from './informeCombate';
import { ahora, cuentaAtras, duracion, miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import { reglas as reglasDeOrden } from './ordenPublico';
import { cerrado, MURO, nivelDeMurallaCon } from './panelMuralla';
import { acto, adobes, cinta, escapar, letrero } from './piezas';
import { cuposConNivel } from './pueblos';
import { alTocar, candado, cifra, cuantoHay, fila, mandar, reloj } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

interface RequisitoNivel { poblacion?: number; pesants?: number; artesanos?: number; edificios?: string[]; pueblosActivos?: number; nivelInternoMinimo?: Record<string, number>; recintoCompletoNivelMinimo?: number }
interface NivelAsentamiento { nivelMaximo?: number; requisitos?: Record<string, RequisitoNivel>; techoPoblacion?: Record<string, number> }
interface AscensoAsentamiento { porNivelObjetivo?: Record<string, { costo: Record<string, number>; obraMinutos: number }> }
interface DefEdificio { capacidadPesants?: number; capacidadArtesanos?: number; requisitoNivelAsentamientoConstruccion?: number; niveles?: Record<string, { capacidadNobles?: number }> }

const deNivel = (alCargar?: () => void): NivelAsentamiento | null => bloqueDeDatos<NivelAsentamiento>('NIVEL_ASENTAMIENTO', alCargar);
const deAscenso = (alCargar?: () => void): AscensoAsentamiento | null => bloqueDeDatos<AscensoAsentamiento>('ASCENSO_ASENTAMIENTO', alCargar);
const catalogo = (alCargar?: () => void): Record<string, DefEdificio> | null => bloqueDeDatos<Record<string, DefEdificio>>('EDIFICIO_CATALOGO', alCargar);
/** El nivel más alto de una plaza. */
export const nivelMaximo = (alCargar?: () => void): number => deNivel(alCargar)?.nivelMaximo ?? 5;

// ---------------------------------------------------------------- subir de nivel

/** `falta`: cómo se dice en el pie cuando no se cumple. `roto`: el edificio está, pero arrasado. */
interface Requisito { ok: boolean; id: string; valor: string; nombre: string; falta: string; detalle?: string[]; roto?: string }

/** Lo que pide subir a `objetivo`, menos la cesta y el coste. */
function requisitosDe(p: ProyeccionJugador, a: Asentamiento, objetivo: number): Requisito[] {
  const r = deNivel()?.requisitos?.[String(objetivo)] ?? {}, pob = a.poblacion ?? { pesants: 0, artesanos: 0, nobleza: 0 };
  // como el motor: habitantes enteros por clase, y luego la suma
  const [pesants, artesanos, nobles] = [pob.pesants, pob.artesanos, pob.nobleza].map(Math.floor) as [number, number, number], total = pesants + artesanos + nobles;
  const gente = (id: string, hay: number, pide: number | undefined, nombre: string, detalle?: string[]): Requisito[] => (pide ? [{ ok: hay >= pide, id, valor: `${miles(hay)} de ${miles(pide)}`, nombre, falta: 'gente', detalle }] : []);
  const pueblos = (p.pueblos ?? []).filter((x) => x.propio && x.madreId === a.id).length, muro = r.recintoCompletoNivelMinimo, cupo = p.facciones.find((f) => f.id === a.faccionId)?.cuposDeNivel?.find((x) => x.nivel === objetivo);
  return [
    ...gente('g-pesants', total, r.poblacion, 'almas', [`${miles(pesants)} campesinos, ${miles(artesanos)} artesanos y ${miles(nobles)} nobles`]),
    ...gente('g-pesants', pesants, r.pesants, 'campesinos'), ...gente('g-artesanos', artesanos, r.artesanos, 'artesanos'),
    ...(r.edificios ?? []).map((tipo) => {
      const nivel = r.nivelInternoMinimo?.[tipo] ?? 1, suyos = a.edificios.filter((x) => x.tipo === tipo), ok = suyos.some((x) => x.estado === 'activo' && (x.nivelInterno ?? 1) >= nivel), roto = !ok && suyos.some((x) => x.arrasado && (x.nivelInterno ?? 1) >= nivel), nombre = EDIFICIO_NOMBRE[tipo] ?? tipo;
      return { ok, id: `e-${tipo}`, valor: nombre, nombre: roto ? 'por rehacer' : nivel > 1 ? `de nivel ${romano(nivel)}` : ok ? 'en pie' : suyos.length ? 'aún no está en pie' : 'sin levantar', falta: 'edificios', ...(roto && { roto: tipo }) };
    }),
    ...(r.pueblosActivos ? [{ ok: pueblos >= r.pueblosActivos, id: 'o-pueblo', valor: `${pueblos} de ${r.pueblosActivos}`, nombre: 'pueblos o aldeas', falta: 'pueblos' }] : []),
    ...(muro ? [{ ok: (a.recintos ?? []).some((x) => x.nivel >= muro && cerrado(x)), id: `muro${muro}`, valor: MURO[muro]!, nombre: 'con el anillo cerrado', falta: 'muralla' }] : []),
    ...(cupo ? [{ ok: cupo.ocupadas < cupo.cupo, id: `ciudad${objetivo}`, valor: `${cupo.ocupadas} de ${cupo.cupo}`, nombre: `plazas de nivel ${romano(objetivo)}`, falta: 'sitio en tu Facción', detalle: ['Cuántas caben depende del nivel de la Facción.'] }] : []),
  ];
}

/** Los bienes que la gente tiene que comer para subir a `objetivo`, y si los comió enteros el último minuto. */
const cestaDe = (a: Asentamiento, objetivo: number): [string, number][] => (reglasDeOrden()?.cesta ?? []).filter((x) => x.nivel <= objetivo).flatMap((x) => x.bienes).map((b) => [b, a.cesta?.[b] ?? 0]);
const costeDe = (objetivo: number): Record<string, number> => deAscenso()?.porNivelObjetivo?.[String(objetivo)]?.costo ?? {};

/** Lo que falta para subir, en palabras; vacío, se puede pedir ya. */
function loQueFalta(p: ProyeccionJugador, a: Asentamiento, objetivo: number): string[] {
  return [...new Set([
    ...requisitosDe(p, a, objetivo).filter((x) => !x.ok).map((x) => x.falta), ...(cestaDe(a, objetivo).some(([, n]) => n < 1) ? ['comida en la mesa'] : []),
    ...(Object.entries(costeDe(objetivo)).some(([r, n]) => cuantoHay(a, r) < n) ? ['materiales'] : []),
  ])];
}

/** Si ya se puede pedir la subida: el medallón del blasón brilla. */
export function ascensoPosible(p: ProyeccionJugador, a: Asentamiento, alCargar?: () => void): boolean {
  if (!deNivel(alCargar) || !deAscenso(alCargar) || a.ascenso || a.nivel >= nivelMaximo()) return false;
  return !loQueFalta(p, a, a.nivel + 1).length;
}

/** Lo que hay frente a lo que se pide de cada recurso: la casilla se llena con lo que hay. */
export const casillasDeCoste = (a: Asentamiento, coste: Record<string, number>): string => `<div class="vp-mats vp-coste">${Object.entries(coste).map(([r, n]) => {
  const hay = cuantoHay(a, r), falta = Math.ceil(n - hay);
  return `<span class="${falta > 0 ? 'vp-falta' : 'si'}" style="--l:${Math.min(100, Math.round((hay / n) * 100))}%"${letrero(RECURSO_NOMBRE[r] ?? r, [`Hay ${miles(hay)}. Hacen falta ${miles(n)}.`])} tabindex="0">${dibujoA(`r-${r}`, 32)}<b>${miles(n)}</b><small>${falta > 0 ? `Faltan ${miles(falta)}` : 'Hay'}</small></span>`;
}).join('')}</div>`;

/** Un requisito con su sello. */
export const pide = (ok: boolean, imagen: string, valor: string, nombre: string, detalle?: string[]): string =>
  `<span class="vp-pide${ok ? ' si' : ''}"${detalle ? `${letrero(nombre, detalle)} tabindex="0"` : ''}>${imagen}<b>${escapar(valor)}</b><small>${escapar(nombre)}</small></span>`;

/** Lo que trae el nivel `n`: cuánta gente, cuántos pueblos, qué muralla y qué edificios. */
function htmlLoQueTrae(a: Asentamiento, n: number): string {
  const vuelve = n <= nivelPerdido(a), decision = catalogoDeDecisiones().find((d) => d.nivel === n), techo = deNivel()?.techoPoblacion ?? {}, antes = cuposConNivel(a.nivel), luego = cuposConNivel(n), muro = nivelDeMurallaCon(n);
  const mas = (id: string, valor: string, nombre: string): string => `<span>${dibujoA(id, 60)}<b>${valor}</b><small>${nombre}</small></span>`;
  const nuevos = Object.entries(catalogo() ?? {}).filter(([, d]) => d.requisitoNivelAsentamientoConstruccion === n).map(([t]) => t);
  return `${cinta(vuelve ? `Al volver al nivel ${romano(n)}` : `Con el nivel ${romano(n)}`)}<div class="vp-trae">${techo[n] ? mas('e-vivienda', `${miles(techo[n])} almas`, `hoy caben ${miles(techo[a.nivel] ?? 0)}`) : ''}${luego.pueblos ? mas('o-pueblo', `${luego.pueblos} pueblos`, `hoy caben ${antes.pueblos ?? 0}`) : ''}${luego.avanzadas ? mas('o-avanzada', `${luego.avanzadas} avanzadas`, `hoy caben ${antes.avanzadas ?? 0}`) : ''}${decision ? mas(`decision-${decision.id}`, vuelve ? 'La decisión' : 'Otra decisión', vuelve ? 'se elige de nuevo' : 'para siempre') : ''}</div>
    ${nuevos.length || muro ? `<div class="vp-mvs vp-nuevos">${muro ? `<span class="vp-mv">${dibujoA(`muro${muro}`, 28)}<span>${MURO[muro]}</span></span>` : ''}${nuevos.map((t) => `<span class="vp-mv">${dibujoA(`e-${t}`, 28)}<span>${escapar(EDIFICIO_NOMBRE[t] ?? t)}</span></span>`).join('')}</div>` : ''}`;
}

/** Lo que llega por minuto no paga el nivel nuevo (`insolvenciaAscenso`): avisa, no impide subir. */
function htmlSolvencia(a: Asentamiento, objetivo: number): string {
  const lista = a.insolvenciaAscenso ?? [];
  return lista.length ? `<div class="vp-avi vp-ojo">${dibujoA('pilar', 34)}<p><b>El nivel ${romano(objetivo)} no se pagaría solo.</b> ${lista.map((x) => `Llegan ${cifra(x.llega)} de ${escapar((RECURSO_NOMBRE[x.recurso] ?? x.recurso).toLowerCase())} por minuto y gastaría ${cifra(x.pide)}.`).join(' ')}</p></div>` : '';
}

export function htmlSubir(c: ContextoPlaza): { html: string; pie?: string } {
  const { proyeccion: p, asentamiento: a } = c, perdido = nivelPerdido(a), caida = arrasados(a).length && a.nivel < 4 ? 'arrasada' : 'ciudad', techo = nivelMaximo(c.refrescar), asc = deAscenso(c.refrescar), objetivo = a.nivel + 1, obra = a.ascenso, actual = a.nivelActual ?? a.nivel, sanos = bloqueDeDatos<{ minutosSanosParaRecuperarNivel?: number }>('MANTENIMIENTO', c.refrescar)?.minutosSanosParaRecuperarNivel;
  if (!deNivel() || !asc) return { html: '' };
  const etapas = `<div class="vp-etapas vp-niv">${Array.from({ length: techo }, (_, i) => i + 1).map((n) => `<div class="vp-eta ${n < a.nivel ? 'fue' : n === a.nivel ? 'es' : n === objetivo ? 'va' : ''}${n > a.nivel && n <= perdido ? ' cayo' : ''}"${n > a.nivel && n <= perdido ? `${letrero(`Nivel ${romano(n)}`, ['Lo perdió cuando la arrasaron.'])} tabindex="0"` : ''}>${dibujoA(`${n === a.nivel ? caida : 'ciudad'}${n}`, 38 + n * 9)}<i class="vp-medalla">${romano(n)}</i></div>`).join('')}</div>`;
  const rinde = actual !== a.nivel ? `<button type="button" class="vp-fila grave" data-ver-mantenimiento>${dibujoA('pilar', 44)}<span><b>Rinde como nivel ${romano(actual)}</b>No se pagó entero el mantenimiento.${sanos ? ` Sube un nivel cuando se pague ${duracion(sanos)} seguidos.` : ''}</span>${sanos ? `<span class="vp-vara vp-roja" style="--l:${Math.min(100, Math.round(((a.rachaMantenimientoSano ?? 0) / sanos) * 100))}%"></span>` : ''}</button>` : '';
  if (obra) {
    const total = obra.completaEn - obra.iniciadoEn;
    return { html: `${etapas}<div class="vp-mejo vp-alzando"><b>Sube a nivel ${romano(obra.nivelObjetivo)}</b>${adobes(total > 0 ? Math.max(0, Math.min(1, (ahora() - obra.iniciadoEn) / total)) : 1)}<p>Faltan ${cuentaAtras(obra.completaEn)}. Mientras tanto la plaza funciona igual. Si la conquistan antes, se pierde la obra.</p></div>${rinde}${htmlLoQueTrae(a, obra.nivelObjetivo)}` };
  }
  if (objetivo > techo) return { html: `${etapas}${rinde}<div class="vp-avi">${dibujoA('corona', 34)}<p><b>Es el nivel más alto.</b> La plaza no puede subir más.</p></div>` };
  const cesta = cestaDe(a, objetivo), resta = a.ordenPublico?.factores.find((f) => f.id === 'cesta')?.puntos ?? 0, coste = costeDe(objetivo), falta = loQueFalta(p, a, objetivo), gobernador = a.cargos?.gobernadorId;
  const pie = c.cargo !== 'gobernador' ? `<p class="vp-mandan">${dibujoA('c-gobernador', 28)}${gobernador ? `Lo pide el Gobernador, ${escapar(nombreDeHeroe(p, gobernador))}.` : 'Lo pide el Gobernador, y no hay.'}</p>`
    : falta.length ? `<p class="vp-mandan">${candado(26)}Aún no se puede: falta ${enumerar(falta)}.</p>`
      : `${acto(`${objetivo <= perdido ? 'Volver al' : 'Subir a'} nivel ${romano(objetivo)}`, 'data-subir', { id: 'corona', clase: 'fuerte' })}<span class="vp-tarda">${reloj(duracion(asc.porNivelObjetivo?.[String(objetivo)]?.obraMinutos ?? 0))}</span>`;
  return {
    html: `${etapas}${rinde}${htmlLoQueTrae(a, objetivo)}
      ${cinta('Qué pide')}<div class="vp-pides">${requisitosDe(p, a, objetivo).map((x) => pide(x.ok, x.roto ? dibujoRoto(x.roto, 56) : dibujoA(x.id, 56), x.valor, x.nombre, x.detalle)).join('')}</div>
      ${cesta.length ? `<div class="vp-cesta"><b>La gente come de todo</b><span>${cesta.map(([b, n]) => `<i class="${n >= 1 ? 'si' : ''}"${letrero(RECURSO_NOMBRE[b] ?? b, [n >= 1 ? 'Lo come toda la plaza.' : n > 0 ? `Solo llega para ${Math.floor(n * 100)} de cada 100.` : 'No llega a la mesa.'])} tabindex="0">${dibujoA(`r-${b}`, 32)}</i>`).join('')}</span></div>${resta < 0 ? fila(dibujoA('orden', 34), '', `Lo que falta en la mesa le resta <b class="vp-baja">${cifra(-resta)}</b> al Orden.`, '<button type="button" class="vp-liso" data-ver-orden>Ver el Orden</button>') : ''}` : ''}
      ${cinta('Qué cuesta')}${casillasDeCoste(a, coste)}${htmlSolvencia(a, objetivo)}`,
    pie: `<div class="losa-pie">${pie}</div>`,
  };
}

export function cablearSubir(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a } = c, objetivo = a.nivel + 1, minutos = deAscenso()?.porNivelObjetivo?.[String(objetivo)]?.obraMinutos ?? 0;
  alTocar(cuerpo, 'data-ver-mantenimiento', () => c.ir('mantenimiento'));
  alTocar(cuerpo, 'data-ver-orden', () => c.ir('orden'));
  alTocar(cuerpo, 'data-subir', async (_v, b) => {
    if (await confirmar(`Los materiales se pagan ahora y tarda ${duracion(minutos)}. Si conquistan la plaza antes de acabar, se pierde lo pagado.`, { titulo: `¿${objetivo <= nivelPerdido(a) ? 'Volver al' : 'Subir a'} nivel ${romano(objetivo)}?`, aceptar: 'Empezar la obra' })) await mandar(c, b, 'solicitarAscenso', { asentamientoId: a.id });
  });
}

// ---------------------------------------------------------------- la población

/** Una clase de la población: cuántos hay, cuántos caben (`null` sin el catálogo) y lo que pide el nivel siguiente. `vivienda`: vive en Viviendas (la nobleza, en el Palacio). */
interface ClaseDePoblacion { id: 'pesants' | 'artesanos' | 'nobleza'; nombre: string; tiene: number; sitio: number | null; meta?: number; vivienda?: true }

/** El total con el techo del nivel, lo que pide en total el nivel siguiente, lo que cabe en una Vivienda (dicho) y las clases con su sitio. */
interface PoblacionDePlaza { total: number; techo?: number; nivelMeta: number; metaTotal?: number; porVivienda: string; clases: ClaseDePoblacion[] }

/** La población de la plaza (`null` si no llega, como en una plaza ajena): campesinos y artesanos caben en las Viviendas en pie y la nobleza, en el Palacio. */
export function poblacionDePlaza(a: Asentamiento, alCargar?: () => void): PoblacionDePlaza | null {
  if (!a.poblacion) return null;
  const reqs = deNivel(alCargar), cat = catalogo(alCargar), pob = a.poblacion;
  const viviendas = a.edificios.filter((x) => x.tipo === 'vivienda' && x.estado === 'activo').length, palacio = a.edificios.find((x) => x.tipo === 'palacio' && x.estado === 'activo');
  const meta = reqs?.requisitos?.[String(a.nivel + 1)], casa = cat?.vivienda;
  const clases: ClaseDePoblacion[] = [
    { id: 'pesants', nombre: 'Campesinos', tiene: pob.pesants, sitio: casa?.capacidadPesants !== undefined ? viviendas * casa.capacidadPesants : null, meta: meta?.pesants || undefined, vivienda: true },
    { id: 'artesanos', nombre: 'Artesanos', tiene: pob.artesanos, sitio: casa?.capacidadArtesanos !== undefined ? viviendas * casa.capacidadArtesanos : null, meta: meta?.artesanos || undefined, vivienda: true },
  ];
  if (pob.nobleza > 0 || palacio) clases.push({ id: 'nobleza', nombre: 'Nobles', tiene: pob.nobleza, sitio: cat ? (palacio ? cat.palacio?.niveles?.[String(palacio.nivelInterno ?? 1)]?.capacidadNobles ?? 0 : 0) : null });
  return { total: pob.pesants + pob.artesanos + pob.nobleza, techo: reqs?.techoPoblacion?.[String(a.nivel)], nivelMeta: a.nivel + 1, metaTotal: meta?.poblacion, porVivienda: casa ? `Caben ${casa.capacidadPesants ?? 0} campesinos y ${casa.capacidadArtesanos ?? 0} artesanos.` : '', clases };
}
