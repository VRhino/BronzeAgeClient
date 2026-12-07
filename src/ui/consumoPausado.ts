// Pausar el consumo de un bien por plaza (motor 906fb24, contrato 0.21.0; cliente 0.199.0). El Gobernador o el Tesorero, residentes y dentro,
// pausan o reanudan en la ventana del Estado (antes, la del Almacén; Víctor 2026-12-02; desde 0.251.1, tocando el hueco del bien en la despensa) el consumo de un bien de consumo (`pausarConsumo { asentamientoId, recurso,
// pausado }`): la población deja de comerlo y su clase pierde el empuje al crecimiento que daba, nada lo sustituye y la guarnición
// tampoco lo come. Sirve para guardarlo y venderlo. Lo pausado llega en `Asentamiento.consumoPausado` (dentro y, para las plazas de tu Facción, desde
// fuera): lo ven todos los de dentro en el Estado, en el letrero de la Nutrición y en la ventana de Facción. El trigo también se pausa (motor 2026-12-02): queda para los víveres y las recetas.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { dentroDePlaza, resideEnPlaza, tieneCargoEnPlaza } from './cargosPlaza';

type Ejecutar = (tipo: string, params: object) => Promise<string | null>;

/** Los bienes de consumo, en el orden del catálogo (`BIENES_DE_CONSUMO.bienes`; sin el bloque, los seis del motor). */
const BIENES_DE_SERIE = ['trigo', 'carne', 'pan', 'queso', 'vino', 'cerveza', 'aceite', 'aceiteSesamo'];
export function bienesDeConsumo(): string[] {
  const bienes = bloqueDeDatos<{ bienes?: Record<string, unknown> }>('BIENES_DE_CONSUMO')?.bienes;
  const lista = bienes ? Object.keys(bienes) : [];
  return lista.length ? lista : BIENES_DE_SERIE;
}

/** ¿Pausa el consumo en `a`? El Gobernador o el Tesorero, que residen en ella y están dentro (`Cargo(GOBERNADOR_O_TESORERO)` del motor). */
export const pausaConsumo = (p: ProyeccionJugador, a: Asentamiento): boolean =>
  resideEnPlaza(p, a) && dentroDePlaza(p, a) && (tieneCargoEnPlaza(p, a, 'gobernador') || tieneCargoEnPlaza(p, a, 'tesorero'));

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

/** Cablea los huecos de la despensa (0.251.1: sin bloque propio, Víctor 2026-12-07): un clic o Intro en el hueco pausa o reanuda ese bien con
 * `pausarConsumo`; el repintado trae el estado nuevo y un rechazo sale flotando. */
export function cablearPausarConsumo(raiz: ParentNode, a: Asentamiento, ejecutar: Ejecutar): void {
  raiz.querySelectorAll<HTMLElement>('[data-consumo-pausar]').forEach((h) => {
    const cambiar = async (): Promise<void> => {
      if (h.classList.contains('enviando')) return;
      h.classList.add('enviando');
      const mensaje = await ejecutar('pausarConsumo', { asentamientoId: a.id, recurso: h.dataset.consumoPausar!, pausado: h.getAttribute('aria-pressed') !== 'true' });
      h.classList.remove('enviando');
      if (mensaje !== null) mostrarAviso(mensaje, true);
    };
    h.addEventListener('click', () => void cambiar());
    h.addEventListener('keydown', (ev) => { if ((ev as KeyboardEvent).key === 'Enter' || (ev as KeyboardEvent).key === ' ') { ev.preventDefault(); void cambiar(); } });
  });
}

// Lo que come la plaza (motor 2026-11-19, contrato 0.30.0; cliente 0.221.0, pedido de Víctor: «se vea el consumo de alimentos de una plaza»). Llega en
// `comidaPoblacion` y `comidaGuarnicion` por minuto y así se enseña, como el resto (Víctor 2026-12-02; hasta 0.231.0, por hora), la población y la guarnición en líneas aparte.

/** «2/min» o «0.25/min»: lo que se come por minuto, con hasta dos decimales (la guarnición pequeña come menos de una unidad). */
const porMinuto = (n: number): string => `${+n.toFixed(2)}/min`;

/** «🌾 Trigo 2/min, 🥩 Carne 0.5/min», o `''` si no come nada. */
export function textoComida(c: Record<string, number> | undefined): string {
  const l = Object.entries(c ?? {}).filter(([, n]) => n > 0).map(([r, n]) => `${icono(r)} ${nombre(r)} ${porMinuto(n)}`);
  return l.join(', ');
}
