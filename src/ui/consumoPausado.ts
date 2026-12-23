// Pausar el consumo de un bien en una plaza (`pausarConsumo { asentamientoId, recurso, pausado }`): la población y la guarnición dejan de comerlo, su clase
// pierde el empuje que daba y nada lo sustituye. Lo pausan el Gobernador o el Tesorero, residentes y dentro, tocando su plato en La comida › La mesa.
// Lo pausado llega en `Asentamiento.consumoPausado` y lo ve toda la Facción.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento } from '../tiposDominio';
import { dentroDePlaza, resideEnPlaza, tieneCargoEnPlaza } from './cargosPlaza';

/** Los bienes de consumo, en el orden del catálogo (`BIENES_DE_CONSUMO.bienes`; sin el bloque, los seis del motor). */
const BIENES_DE_SERIE = ['trigo', 'carne', 'pan', 'queso', 'vino', 'cerveza', 'aceite', 'aceiteSesamo'];
export function bienesDeConsumo(): string[] {
  const bienes = bloqueDeDatos<{ bienes?: Record<string, unknown> }>('BIENES_DE_CONSUMO')?.bienes;
  const lista = bienes ? Object.keys(bienes) : [];
  return lista.length ? lista : BIENES_DE_SERIE;
}

/** ¿Pausa el consumo en `a`? El Gobernador o el Tesorero, que residen en ella y están dentro (`Cargo(GOBERNADOR_O_TESORERO)` del motor). */
export const pausaConsumo = (p: ProyeccionJugador, a: Asentamiento): boolean =>
  !a.tomada && resideEnPlaza(p, a) && dentroDePlaza(p, a) && (tieneCargoEnPlaza(p, a, 'gobernador') || tieneCargoEnPlaza(p, a, 'tesorero'));

const nombre = (r: string): string => RECURSO_NOMBRE[r] ?? r;
const icono = (r: string): string => RECURSO_ICONO[r] ?? '📦';

/** Lo pausado en una línea («🥩 Carne y 🍞 Pan»), o `''`. */
export function textoPausados(a: Asentamiento): string {
  const l = (a.consumoPausado ?? []).map((r) => `${icono(r)} ${nombre(r)}`);
  return l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`;
}

/** La línea del letrero de la Nutrición (barra de la plaza y ventana de Facción), o `null` sin nada pausado. */
export function lineaDeNutricion(a: Asentamiento): string | null {
  return a.consumoPausado?.length ? `Consumo pausado: ${textoPausados(a)}. No se come y nada lo sustituye.` : null;
}

/** «2/min» o «0.25/min»: lo que se come por minuto, con hasta dos decimales (la guarnición pequeña come menos de una unidad). */
const porMinuto = (n: number): string => `${+n.toFixed(2)}/min`;

/** «🌾 Trigo 2/min, 🥩 Carne 0.5/min», o `''` si no come nada. */
export function textoComida(c: Record<string, number> | undefined): string {
  const l = Object.entries(c ?? {}).filter(([, n]) => n > 0).map(([r, n]) => `${icono(r)} ${nombre(r)} ${porMinuto(n)}`);
  return l.join(', ');
}
