// EL EQUIPO, LA MOCHILA Y EL ALMACÉN DE OBJETOS DEL HÉROE (0.206.0, motor 457c278; Heroe_Y_Tropa §4.5 y §4.6, Objetos_Del_Heroe §3).
//  - Siete huecos: arma (siempre puesta: no se quita), casco, torso, guantes, pantalones, botas y montura. La clase del héroe es la de su arma, y la
//    clase dice qué pesos de armadura admite (`CLASES_HEROE.armaduras`).
//  - La mochila (72 casillas) y el almacén de objetos de la residencia (144): cada pieza en su casilla fija, lo apilable junto en una.
//  - Las órdenes: `equiparObjeto { casilla }`, `desequiparObjeto { hueco }` y `usarObjeto { casilla, escuadronId? }` dentro de una plaza (también
//    ajena), un pueblo o un campamento y sin ninguna escuadra en batalla (D2); `guardarObjeto` y `sacarObjeto { casilla, cantidad }` solo dentro de
//    la residencia (D22). Regla de interfaz: cada acción sale solo donde se puede, y con la mochila llena no se ofrece nada que mande una pieza a ella.
// Las cifras de cada pieza salen de su ficha (`OBJETOS`) o, si es forjada, de sus `estadisticas`, ya por su calidad. Aquí no se copia ninguna cifra.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import type { Escuadron, HeroeProyectado, ItemInstancia, SlotEquipo } from '../tiposDominio';
import { catalogoDeObjetos, clasesDeHeroe, fichaDeObjeto, type AtributoDeClase, type CombateDeObjeto, type FichaObjeto, type PorTipoDeGolpe } from './clasesHeroe';
import { claveDeRareza } from './fichaCombate';
import { cuantos } from './piezas';

export type DondeObjeto = 'mochila' | 'almacen';

/** Los siete huecos, en el orden de la pantalla. */
export const HUECOS: readonly [SlotEquipo, string][] = [['arma', 'Arma'], ['casco', 'Casco'], ['torso', 'Torso'], ['guantes', 'Guantes'], ['pantalones', 'Pantalones'], ['botas', 'Botas'], ['montura', 'Montura']];
const ATRIBUTOS: readonly AtributoDeClase[] = ['fuerza', 'destreza', 'armadura', 'vitalidad'];

// ── Lo que dice el catálogo ──

export const casillasDe = (donde: DondeObjeto): number => (donde === 'mochila' ? catalogoDeObjetos()?.casillasMochila ?? 72 : catalogoDeObjetos()?.casillasAlmacen ?? 144);
export const piezasDe = (h: HeroeProyectado, donde: DondeObjeto): ItemInstancia[] => (donde === 'mochila' ? h.inventario : h.almacenObjetos ?? []);
/** Casillas libres en la mochila o en el almacén. */
export const libresEn = (h: HeroeProyectado, donde: DondeObjeto): number => Math.max(0, casillasDe(donde) - piezasDe(h, donde).length);
export const nombreDeObjeto = (id: string): string => fichaDeObjeto(id)?.nombre ?? id.replace(/_/g, ' ');

/** Las cifras de una pieza: las de su ficha o, si es forjada, las suyas (`estadisticas`, ya por la calidad). */
export function cifrasDe(item: Pick<ItemInstancia, 'itemDefinitionId' | 'estadisticas'>): CombateDeObjeto {
  const base = fichaDeObjeto(item.itemDefinitionId)?.combate ?? {};
  const est = item.estadisticas ?? [];
  if (!est.length) return base;
  const v = (n: string): number => est.find((x) => x.nombre === n)?.valor ?? 0;
  const terna = (pre: string): PorTipoDeGolpe => ({ perforante: v(`${pre}Perforante`), cortante: v(`${pre}Cortante`), contundente: v(`${pre}Contundente`) });
  const tiene = (pre: string): boolean => est.some((x) => x.nombre.startsWith(pre));
  return {
    ...base,
    atributos: Object.fromEntries(ATRIBUTOS.map((a) => [a, v(a)])),
    ...(tiene('dano') ? { dano: terna('dano'), penetracion: terna('penetracion') } : {}),
    ...(tiene('defensa') ? { defensa: terna('defensa'), salud: v('salud') } : {}),
  };
}

export const minutosDeMedalla = (): number => bloqueDeDatos<{ medallaMinutos: number }>('HEROE')?.medallaMinutos ?? 120;
export const horasDeMedalla = (): string => cuantos(minutosDeMedalla() / 60, 'hora');
/** Las medallas del héroe de la mochila, de la que menos da a la que más, cada una en su casilla. */
export const medallasDeHeroe = (h: HeroeProyectado): { item: ItemInstancia; pct: number }[] =>
  h.inventario.flatMap((item) => { const pct = fichaDeObjeto(item.itemDefinitionId)?.efecto?.experienciaHeroePct; return pct ? [{ item, pct }] : []; }).sort((a, b) => a.pct - b.pct);

/** Lo que hace un consumible, en una línea. */
export function textoDeEfecto(f: FichaObjeto): string {
  const x = f.efecto;
  if (x?.experienciaTropa) return `Da ${x.experienciaTropa} de experiencia a una escuadra tuya que no esté en el nivel 10.`;
  if (x?.experienciaHeroePct) return `Un ${x.experienciaHeroePct}\u00a0% más de experiencia en cada batalla, durante ${horasDeMedalla()} de juego. Solo puedes llevar una.`;
  if (x?.monturaDe?.length) return `Una montura: ${x.monturaDe.map((m) => `${nombreDeObjeto(m.objeto)} (${Math.round(m.probabilidad * 100)}\u00a0%)`).join(', ')}. Va a la mochila; si no cabe, al almacén de objetos.`;
  return '';
}

// ── Dónde se puede ──

/** Por qué no se puede equipar, quitar ni usar aquí (D2), o `null` si se puede. */
export function motivoDeLugar(p: ProyeccionJugador): string | null {
  const u = p.heroe.ubicacion.tipo;
  if (u !== 'asentamiento' && u !== 'pueblo' && u !== 'mercenarios') return 'El equipo se cambia dentro de una plaza, un pueblo o un campamento.';
  if (p.heroe.escuadrones.some((s) => s.enBatalla)) return 'Tienes una escuadra en batalla: el equipo no se toca hasta que acabe.';
  return null;
}

/** Dentro de la plaza o del campamento donde reside: el único sitio donde se abre su almacén de objetos (D22). */
export function dentroDeSuResidencia(p: ProyeccionJugador): boolean {
  const u = p.heroe.ubicacion, r = p.heroe.residenciaId;
  return Boolean(r) && ((u.tipo === 'asentamiento' && u.asentamientoId === r) || (u.tipo === 'mercenarios' && u.campamentoId === r));
}

/** Los pesos de armadura que admite la clase del arma puesta. */
function pesosDeLaClase(h: HeroeProyectado): string[] {
  const clase = fichaDeObjeto(h.equipamiento.arma?.itemDefinitionId ?? '')?.clase ?? h.classDefinitionId;
  return clasesDeHeroe()?.find((c) => c.id === clase)?.armaduras ?? [];
}

/** Las armaduras puestas que no admite el arma de esa clase. */
export function armadurasQueSobran(equipo: Partial<Record<SlotEquipo, { itemDefinitionId: string } | null>>, clase: string | undefined): SlotEquipo[] {
  const admite = clasesDeHeroe()?.find((c) => c.id === clase)?.armaduras ?? [];
  return (['casco', 'torso', 'guantes', 'pantalones', 'botas'] as const).filter((x) => {
    const p = equipo[x];
    const peso = p ? fichaDeObjeto(p.itemDefinitionId)?.tipoArmadura : undefined;
    return p && peso && !admite.includes(peso);
  });
}

/** Cuántas piezas volverían a la mochila al equipar esta: la que había en el hueco y, con un arma de otra clase, las armaduras que esa clase no admite. */
export function vuelvenAlEquipar(h: HeroeProyectado, f: FichaObjeto): number {
  if (f.tipo === 'arma') return 1 + armadurasQueSobran(h.equipamiento, f.clase).length;
  return f.hueco && h.equipamiento[f.hueco as SlotEquipo] ? 1 : 0;
}

/** Las escuadras que pueden recibir una medalla de tropa: las suyas, por debajo del nivel 10. */
const escuadrasParaMedalla = (h: HeroeProyectado): Escuadron[] => h.escuadrones.filter((s) => s.nivel < 10);

export type AccionDeObjeto =
  | { accion: 'equipar'; casilla: number; vuelven: number }
  | { accion: 'usar'; casilla: number; escuadras?: Escuadron[] }
  | { accion: 'guardar' | 'sacar'; casilla: number; cantidad: number }
  | { accion: 'quitar'; hueco: SlotEquipo };

/** Lo que se puede hacer ahora con la pieza de esa casilla (o puesta en ese hueco): solo lo que el motor aceptaría. */
export function accionesDe(p: ProyeccionJugador, donde: DondeObjeto | 'equipo', clave: number | SlotEquipo): AccionDeObjeto[] {
  const h = p.heroe;
  const lugar = motivoDeLugar(p) === null;
  const residencia = dentroDeSuResidencia(p);
  const r: AccionDeObjeto[] = [];
  if (donde === 'equipo') {
    const hueco = clave as SlotEquipo;
    if (lugar && hueco !== 'arma' && h.equipamiento[hueco] && libresEn(h, 'mochila') >= 1) r.push({ accion: 'quitar', hueco });
    return r;
  }
  const item = piezasDe(h, donde).find((x) => x.casillaInventario === clave);
  const f = item ? fichaDeObjeto(item.itemDefinitionId) : undefined;
  if (!item || !f) return r;
  if (donde === 'mochila') {
    if (lugar && (f.tipo === 'arma' || f.tipo === 'montura' || (f.tipo === 'armadura' && pesosDeLaClase(h).includes(f.tipoArmadura ?? '')))) {
      const vuelven = vuelvenAlEquipar(h, f);
      // la casilla de la pieza que se pone queda libre para la que vuelve
      if (vuelven <= libresEn(h, 'mochila') + 1) r.push({ accion: 'equipar', casilla: item.casillaInventario, vuelven });
    }
    if (lugar && f.tipo === 'consumible') {
      if (f.efecto?.experienciaTropa) { const escuadras = escuadrasParaMedalla(h); if (escuadras.length) r.push({ accion: 'usar', casilla: item.casillaInventario, escuadras }); }
      else if (!f.efecto?.experienciaHeroePct || !h.medalla) r.push({ accion: 'usar', casilla: item.casillaInventario });
    }
    const cabe = libresEn(h, 'almacen') >= 1 || (f.apilable && (h.almacenObjetos ?? []).some((x) => x.itemDefinitionId === item.itemDefinitionId));
    if (residencia && cabe) r.push({ accion: 'guardar', casilla: item.casillaInventario, cantidad: item.cantidad });
  } else {
    const cabe = libresEn(h, 'mochila') >= 1 || (f.apilable && h.inventario.some((x) => x.itemDefinitionId === item.itemDefinitionId));
    if (residencia && cabe) r.push({ accion: 'sacar', casilla: item.casillaInventario, cantidad: item.cantidad });
  }
  return r;
}

// ── Pantalla ──

/** La clase CSS del color de su rareza (`r-rara`…). */
export const rarezaDeObjeto = (id: string): string => { const t = fichaDeObjeto(id)?.tier; return t ? `r-${claveDeRareza(t)}` : 'r-ninguna'; };
/** La armadura de un peso que la clase de tu héroe no admite: no se la puede poner. */
export function noSePuedePoner(h: HeroeProyectado, id: string): boolean {
  const f = fichaDeObjeto(id);
  return !!f && f.tipo === 'armadura' && !!f.tipoArmadura && !pesosDeLaClase(h).includes(f.tipoArmadura);
}

// ── Avisos ──

const ORIGEN_BOTIN: Record<string, string> = {
  unity: 'de la batalla', bandidos: 'del campamento de bandidos', diaria: 'de la diaria', alijo: 'del alijo', mercenario: 'por tu rango de mercenario', mision: 'de la misión',
};
const lista = (x: unknown): [string, number][] => (Array.isArray(x) ? x.filter((y): y is [string, number] => Array.isArray(y) && typeof y[0] === 'string').map(([o, n]) => [o, Number(n)]) : []);
const enPalabras = (l: [string, number][]): string => l.map(([o, n]) => `${n > 1 ? `${n} × ` : ''}${nombreDeObjeto(o)}`).join(', ');

/** El aviso de `heroe.botin { origen, mochila, almacen, perdido }`: qué fue a la mochila, qué al almacén y qué se perdió. */
export function textoDeBotinDeObjetos(payload: Record<string, unknown>): string {
  const de = ORIGEN_BOTIN[String(payload.origen)] ?? '';
  const [m, a, x] = [lista(payload.mochila), lista(payload.almacen), lista(payload.perdido)];
  const llega = m.length + a.length > 0;
  const partes = [m.length ? `a la mochila ${enPalabras(m)}` : '', a.length ? `al almacén de objetos (la mochila estaba llena) ${enPalabras(a)}` : '', x.length ? `${llega ? 'y ' : ''}se pierde ${enPalabras(x)}, que no cabía` : ''].filter(Boolean);
  return `Botín ${de}: ${partes.join('; ') || 'nada'}.`.replace(/\s+:/, ':');
}

/** El aviso de `heroe.objeto_usado { objeto, escuadra?, montura?, destino? }`. */
export function textoDeObjetoUsado(payload: Record<string, unknown>, escuadras: readonly Escuadron[]): string {
  const objeto = nombreDeObjeto(String(payload.objeto ?? '')), pct = fichaDeObjeto(String(payload.objeto))?.efecto?.experienciaHeroePct;
  if (pct) return `Llevas una medalla: un ${pct}\u00a0% más de experiencia en cada batalla, durante ${horasDeMedalla()} de juego.`;
  if (payload.montura) {
    const destino = payload.destino === 'almacen' ? 'va a tu almacén de objetos (la mochila estaba llena)' : payload.destino === 'perdido' ? 'se pierde: no cabía en la mochila ni en el almacén' : 'va a tu mochila';
    return `Abres el ${objeto}: sale un ${nombreDeObjeto(String(payload.montura))}, que ${destino}.`;
  }
  if (payload.escuadra !== undefined) {
    const id = String(payload.escuadra);
    const s = escuadras.find((x) => x.id === id || x.id === `esc-${id}`);
    return `Usas la ${objeto}${s ? ` con ${s.nombre}` : ''}.`;
  }
  return `Usas la ${objeto}.`;
}
