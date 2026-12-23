// Las reglas de la Armería (Heroe_Y_Tropa §4.6, Objetos_Del_Heroe §3.3 y §3.4 del motor): qué vende la tienda, qué se puede forjar y a quién se abre la forja. Se pinta en
// `armeriaTienda.ts` y `armeriaForja.ts`.
import { catalogoDeTecnologia, type ProyeccionJugador } from '../apiCliente';
import { RECURSO_NOMBRE } from '../paletas';
import type { AperturaForja, Asentamiento, GrupoForja, ItemInstancia } from '../tiposDominio';
import { catalogoDeObjetos, type FichaObjeto } from './clasesHeroe';
import { columnaQuePaga } from './columnaQuePaga';
import { miles } from './juegoVisual';
import { libresEn, nombreDeObjeto } from './objetosHeroe';

/** Tu grupo en la plaza, como el de la puerta: tu Facción, aliados (alianza o vasallaje), enemigos (guerra) o neutrales. */
export type GrupoDeForja = 'misma' | GrupoForja;

/** Los grupos de fuera, por orden. */
export const GRUPOS_DE_FUERA: readonly [GrupoForja, string][] = [['aliados', 'Aliados y vasallos'], ['neutrales', 'Neutrales'], ['enemigos', 'Enemigos']];

/** Tu grupo respecto de la plaza `a` (`grupo_de_puerta` del motor): por la Facción y las relaciones activas entre las dos. */
export function grupoEnPlaza(p: ProyeccionJugador, a: Pick<Asentamiento, 'faccionId'>): GrupoDeForja {
  if (p.faccionId && a.faccionId === p.faccionId) return 'misma';
  if (!p.faccionId || !a.faccionId) return 'neutrales';
  const entre = (x: string, y: string): boolean => (x === p.faccionId && y === a.faccionId) || (x === a.faccionId && y === p.faccionId);
  const activas = (p.relaciones ?? []).filter((r) => r.estado === 'activa' && entre(r.faccionAId, r.faccionBId));
  if (activas.some((r) => r.tipo === 'guerra')) return 'enemigos';
  if (activas.some((r) => r.tipo === 'alianza' || r.tipo === 'vasallaje')) return 'aliados';
  return 'neutrales';
}

/** La forja para tu grupo: la misma Facción, siempre abierta y sin recargo; los de fuera, lo que puso la plaza (de partida, cerrada). */
export function aperturaPara(a: Pick<Asentamiento, 'forja'>, g: GrupoDeForja): AperturaForja {
  if (g === 'misma') return { abierta: true, recargoPct: 0 };
  return a.forja?.[g] ?? { abierta: false, recargoPct: catalogoDeObjetos()?.forja?.recargoInicialPct ?? 100 };
}

/** El impuesto de forjar una pieza de tier `tier` con el recargo `recargoPct` (`impuestoPorTier × (100 + r) / 100`, hacia abajo), o `null` sin datos. */
export function impuestoDeForja(tier: number, recargoPct: number): number | null {
  const base = catalogoDeObjetos()?.forja?.impuestoPorTier[String(tier)];
  return base === undefined ? null : Math.floor((base * (100 + recargoPct)) / 100);
}

/** El `orden` de la Era del mundo (1 a 5), de `ERAS`; 1 sin datos. */
export function ordenDeEraDelMundo(p: ProyeccionJugador): number {
  const era = p.tecnologia?.era;
  return (era ? catalogoDeTecnologia()?.ERAS?.[era]?.orden : undefined) ?? 1;
}
/** La Era que pide forjar una pieza de ese tier (0: ninguna). */
export const eraDelTier = (tier: number): number => catalogoDeObjetos()?.forja?.eraPorTier[String(tier)] ?? 0;

/** Los metales que no piden tecnología (`metales` del catálogo a `null`): `inicio` y, desde el motor 2026-11-19, `recluta`. */
function metalesLibres(): string[] {
  const m = catalogoDeObjetos()?.metales;
  return m ? Object.entries(m).filter(([, t]) => t === null).map(([k]) => k) : ['inicio', 'recluta'];
}

/** ¿Abre la Armería de esta plaza el metal de la pieza? Las monturas y los metales sin tecnología (inicio, recluta) siempre. */
function metalAbierto(a: Pick<Asentamiento, 'metalesArmeria'>, f: FichaObjeto): boolean {
  return f.tipo === 'montura' || !f.metal || metalesLibres().includes(f.metal) || (a.metalesArmeria ?? []).includes(f.metal);
}

/** Lo que vende la tienda de esta plaza: armas, armaduras y monturas hasta `tiendaHastaTier`, con su metal abierto y sin las que no se venden
 * (`enTienda: false`, las armaduras de inicio). En un campamento de mercenarios `a` no abre metales: solo lo que no pide tecnología. */
export function piezasDeTienda(a: Pick<Asentamiento, 'metalesArmeria'>): FichaObjeto[] {
  const cat = catalogoDeObjetos();
  const hasta = cat?.tiendaHastaTier ?? 2;
  return (cat?.objetos ?? []).filter((f) => (f.tipo === 'arma' || f.tipo === 'armadura' || f.tipo === 'montura') && f.tier !== null && f.tier <= hasta && f.enTienda !== false && metalAbierto(a, f));
}

/** Lo que te paga la tienda por una unidad: `ventaPct` del precio de su ficha, hacia abajo. */
export const precioDeVenta = (f: Pick<FichaObjeto, 'precio'>): number => Math.floor((f.precio * (catalogoDeObjetos()?.ventaPct ?? 50)) / 100);

/** Los materiales que tienes a mano para forjar en esta plaza (`Nucleo::carro_dentro`): en tu residencia, tu almacén personal y tu carro (el de la
 * columna que llevas, si vas en una); en otra plaza, el carro de la columna con la que entraste. */
export function materialesAMano(p: ProyeccionJugador, resideAqui: boolean): { recursos: Record<string, number>; donde: string } {
  const columna = columnaQuePaga(p);
  const carro = columna ? columna.suministro ?? {} : resideAqui ? p.heroe.carro ?? {} : {};
  const personal = resideAqui ? p.heroe.almacenPersonal ?? {} : {};
  const recursos: Record<string, number> = { ...personal };
  for (const [r, n] of Object.entries(carro)) recursos[r] = (recursos[r] ?? 0) + n;
  const donde = resideAqui ? `de tu almacén personal y, lo que falte, de ${columna ? 'el carro de tu columna' : 'tu carro'}` : columna ? 'del carro de la columna con la que entraste' : 'de ningún sitio: no entraste con tu columna';
  return { recursos, donde };
}

/** Cuántas hay de una pieza en la mochila (todas sus casillas). */
export const enMochila = (inv: readonly ItemInstancia[], id: string): number => inv.filter((x) => x.itemDefinitionId === id).reduce((t, x) => t + x.cantidad, 0);

/** Una receta que se puede forjar en esta plaza: su impuesto con tu recargo y lo que te falta para forjarla ya (vacío: se puede). */
export interface RecetaEnForja { f: FichaObjeto; tier: number; impuesto: number; faltan: string[] }

/**
 * Las recetas de esta plaza para ti, si su forja está abierta a tu grupo: las piezas con receta (tiers II a V) de los metales que abre su Armería
 * y cuyo tier ya abrió la Era del mundo. Cada una dice lo que te falta: el plano, los crisoles, una casilla en la mochila (la del plano o los
 * crisoles cuenta si se gastan enteros), los materiales a mano y las monedas del impuesto.
 */
export function recetasDeForja(p: ProyeccionJugador, a: Asentamiento, resideAqui: boolean): RecetaEnForja[] {
  const cat = catalogoDeObjetos();
  if (!cat?.forja) return [];
  const ap = aperturaPara(a, grupoEnPlaza(p, a));
  if (!ap.abierta) return [];
  const era = ordenDeEraDelMundo(p);
  const mano = materialesAMano(p, resideAqui).recursos;
  const inv = p.heroe.inventario;
  const monedas = p.heroe.monedas ?? 0;
  const libres = libresEn(p.heroe, 'mochila');
  return cat.objetos.filter((f) => f.forja && f.tier !== null && f.tier >= 2 && metalAbierto(a, f) && eraDelTier(f.tier) <= era).map((f) => {
    const r = f.forja!, tier = f.tier!;
    const impuesto = impuestoDeForja(tier, ap.recargoPct) ?? 0;
    const plano = `plano_${r.plano}`;
    const [planos, crisoles] = [enMochila(inv, plano), enMochila(inv, 'crisol')];
    const faltan: string[] = [];
    if (planos < 1) faltan.push(`un ${nombreDeObjeto(plano)}`);
    if (crisoles < r.crisoles) faltan.push(`${r.crisoles - crisoles} ${r.crisoles - crisoles === 1 ? 'crisol' : 'crisoles'}`);
    const sueltan = (planos === 1 ? 1 : 0) + (r.crisoles > 0 && crisoles === r.crisoles ? 1 : 0);
    if (libres + sueltan < 1) faltan.push('una casilla libre en la mochila');
    for (const [m, n] of Object.entries(r.materiales)) {
      const hay = Math.floor(mano[m] ?? 0);
      if (hay < n) faltan.push(`${n - hay} de ${RECURSO_NOMBRE[m] ?? m}`);
    }
    if (monedas < impuesto) faltan.push(`${miles(impuesto - monedas)} monedas`);
    return { f, tier, impuesto, faltan };
  });
}

/** ¿Puede este héroe abrir y cerrar la forja de la plaza? El Tesorero o el Gobernador, residente y dentro. */
export function puedeAbrirLaForja(p: ProyeccionJugador, a: Asentamiento, resideAqui: boolean): boolean {
  const u = p.heroe.ubicacion;
  const dentro = u.tipo === 'asentamiento' && u.asentamientoId === a.id;
  return dentro && resideAqui && (a.cargos?.tesoreroId === p.heroeId || a.cargos?.gobernadorId === p.heroeId);
}

/** La Armería de un campamento de mercenarios, que solo es tienda, como plaza de mentira que no abre ningún metal. */
export const armeriaDeCampamento = (id: string): Asentamiento => ({ id, metalesArmeria: [] } as unknown as Asentamiento);

const valor = (x: unknown): number => Number(x ?? 0);
/** El texto de los hechos de la Armería: `heroe.objeto_comprado`, `heroe.objeto_vendido`, `heroe.objeto_forjado` y `asentamiento.forja_configurada`. */
export function textoDeHechoArmeria(codigo: string, d: Record<string, unknown>, nombrePlaza: (id: string) => string): string | null {
  const objeto = nombreDeObjeto(String(d.objeto ?? ''));
  switch (codigo) {
    case 'heroe.objeto_comprado': return `Compras ${objeto} por ${miles(valor(d.precio))} monedas. Va a tu mochila.`;
    case 'heroe.objeto_vendido': return `Vendes ${valor(d.cantidad) > 1 ? `${valor(d.cantidad)} × ` : ''}${objeto} por ${miles(valor(d.cobro))} monedas.`;
    case 'heroe.objeto_forjado': return `Forjas ${objeto} con una calidad del ${valor(d.calidad)} %. Pagas ${miles(valor(d.impuesto))} monedas de impuesto al fondo de la plaza.`;
    case 'asentamiento.forja_configurada': {
      const g = GRUPOS_DE_FUERA.find(([x]) => x === d.grupo)?.[1].toLowerCase() ?? String(d.grupo ?? '');
      const plaza = nombrePlaza(String(d.plaza ?? ''));
      return valor(d.abierta) ? `La forja de ${plaza} se abre a los ${g}, ${valor(d.recargo) ? `con un recargo del ${valor(d.recargo)} %` : 'sin recargo'}.` : `La forja de ${plaza} se cierra a los ${g}.`;
    }
    default: return null;
  }
}
