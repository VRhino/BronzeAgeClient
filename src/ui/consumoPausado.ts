// Pausar el consumo de un bien por plaza (motor 906fb24, contrato 0.21.0; cliente 0.199.0). El Gobernador o el Tesorero, residentes y dentro,
// pausan o reanudan en la ventana del Estado (antes, la del Almacén; Víctor 2026-12-02) el consumo de un bien de consumo (`pausarConsumo { asentamientoId, recurso,
// pausado }`): la población deja de comerlo y su clase pierde el empuje al crecimiento que daba, nada lo sustituye y la guarnición
// tampoco lo come. Sirve para guardarlo y venderlo. Lo pausado llega en `Asentamiento.consumoPausado` (dentro y, para las plazas de tu Facción, desde
// fuera): lo ven todos los de dentro en el Estado, en el letrero de la Nutrición y en la ventana de Facción. El trigo también se pausa (motor 2026-12-02): queda para los víveres y las recetas.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento } from '../tiposDominio';
import { ayuda } from './ayuda';
import { mostrar as mostrarAviso } from './avisos';
import { dentroDePlaza, resideEnPlaza, tieneCargoEnPlaza } from './cargosPlaza';
import { factorDePoliticas } from './tipsPlaza';

type Escapar = (valor: string) => string;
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

/** El bloque de la ventana del Estado: a quien pausa, un interruptor por bien (los que la plaza tiene o produce, y los pausados); a los demás, solo lo pausado. */
export function htmlPausarConsumo(p: ProyeccionJugador, a: Asentamiento, e: Escapar): string {
  const pausados = new Set(a.consumoPausado ?? []);
  if (!pausaConsumo(p, a)) {
    return pausados.size ? `<div class="almacen-consumo"><div class="obra-titulo"><span class="faction-kicker">Consumo pausado</span></div>
      <p class="asent-lado-nota">${e(textoPausados(a))}: la población no lo come y nada lo sustituye. Lo deciden el Gobernador y el Tesorero.</p></div>` : '';
  }
  const almacen = a.almacen ?? {};
  const bienes = bienesDeConsumo().filter((r) => pausados.has(r) || (almacen[r]?.cantidad ?? 0) >= 1 || (almacen[r]?.produccion ?? almacen[r]?.producido ?? 0) > 0);
  const info = ayuda('plaza:pausar-consumo', 'Pausado, la población no come ese bien y su tipo de población pierde lo que le hacía crecer, y nada lo sustituye: si los demás bienes no llegan, hay hambre. La guarnición tampoco come un bien pausado. Sirve para guardarlo y venderlo; el trigo pausado queda para los víveres y las recetas.');
  const filas = bienes.map((r) => {
    const pausado = pausados.has(r);
    return `<label class="interruptor consumo-pausa${pausado ? ' pausado' : ''}" title="${e(pausado ? `Pausado: la población no come ${nombre(r).toLowerCase()}` : `Clic para que la población deje de comer ${nombre(r).toLowerCase()}`)}">
        <input type="checkbox" data-consumo-pausar="${e(r)}"${pausado ? ' checked' : ''} />
        <span class="interruptor-pista" aria-hidden="true"><i></i></span><span>${icono(r)} ${e(nombre(r))}</span><small>${pausado ? 'pausado' : 'se come'}</small>
      </label>`;
  }).join('');
  return `<div class="almacen-consumo">
      <div class="obra-titulo"><span class="faction-kicker">Pausar consumo</span>${pausados.size ? `<span class="obra-chip" title="Bienes con el consumo pausado">⏸ ${pausados.size}</span>` : ''}${info}</div>
      ${filas ? `<div class="consumo-pausas">${filas}</div>` : '<p class="mapa-lista-vacia">La plaza no tiene ni produce ningún bien de consumo todavía.</p>'}
    </div>`;
}

/** Cablea los interruptores: cada cambio manda `pausarConsumo`; si el servidor lo rechaza, vuelve atrás. */
export function cablearPausarConsumo(raiz: ParentNode, a: Asentamiento, ejecutar: Ejecutar): void {
  raiz.querySelectorAll<HTMLInputElement>('[data-consumo-pausar]').forEach((c) => c.addEventListener('change', async () => {
    c.disabled = true;
    const mensaje = await ejecutar('pausarConsumo', { asentamientoId: a.id, recurso: c.dataset.consumoPausar!, pausado: c.checked });
    c.disabled = false;
    if (mensaje !== null) { c.checked = !c.checked; mostrarAviso(mensaje, true); }
  }));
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

/** Las líneas del letrero de la Nutrición: qué come la población y qué la guarnición. */
export function lineasDeComida(a: Asentamiento): string[] {
  const poblacion = textoComida(a.comidaPoblacion);
  const guarnicion = textoComida(a.comidaGuarnicion);
  return [
    ...(poblacion ? [`Come la población: ${poblacion}.`] : []),
    ...(guarnicion ? [`Come la guarnición: ${guarnicion}.`] : []),
  ];
}

/** Lo que la población necesita comer por minuto y lo que le llega (Víctor 2026-12-02: sin nada que comer el motor manda la toma vacía y no se veía cuánto hace falta).
 * La necesidad es la del motor (Economia_Construccion §9): habitantes × `POBLACION.consumoComidaPorHabitante` × `factorConsumoComida` de las políticas, dividida por la
 * saciedad. `null` si come lo que necesita o no hay población.
 * shortcut: la saciedad se toma como si cada bien que come cubriera su parte entera (cota baja de la necesidad: exacta sin nada que comer, por lo bajo con poca
 * comida); que el motor mande la necesidad aparte cuando se pueda tocar. */
export function hambreDePlaza(a: Asentamiento): { necesita: number; llega: number } | null {
  const habitantes = (a.poblacion?.pesants ?? 0) + (a.poblacion?.artesanos ?? 0) + (a.poblacion?.nobleza ?? 0);
  if (!habitantes || a.comidaPoblacion === undefined) return null;
  const porHabitante = bloqueDeDatos<{ consumoComidaPorHabitante?: number }>('POBLACION')?.consumoComidaPorHabitante ?? 0.1;
  const bienes = bloqueDeDatos<{ bienes?: Record<string, { aporte?: number }> }>('BIENES_DE_CONSUMO')?.bienes ?? {};
  const comidos = Object.entries(a.comidaPoblacion).filter(([, n]) => n > 0);
  const saciedad = 1 + comidos.reduce((t, [r]) => t + (bienes[r]?.aporte ?? 0), 0);
  const necesita = (habitantes * porHabitante * factorDePoliticas(a, 'factorConsumoComida')) / saciedad;
  const llega = comidos.reduce((t, [, n]) => t + n, 0);
  return llega < necesita * 0.99 ? { necesita, llega } : null;
}

/** La ficha de hambre y, debajo, los bienes que sirven: los básicos (el grueso) y los de acompañamiento, cada uno con lo que hay o si está pausado. */
function htmlHambre(a: Asentamiento, h: { necesita: number; llega: number }, e: Escapar): string {
  const bienes = bloqueDeDatos<{ bienes?: Record<string, { categoria?: string }> }>('BIENES_DE_CONSUMO')?.bienes ?? {};
  const pausados = new Set(a.consumoPausado ?? []);
  const ficha = (r: string): string => {
    const hay = Math.floor(a.almacen?.[r]?.cantidad ?? 0);
    const estado = pausados.has(r) ? 'pausado' : hay ? `hay ${hay}` : 'no hay';
    return `<span class="obra-chip comida-sirve${pausados.has(r) ? ' pausado' : hay ? '' : ' vacio'}" title="${e(`${nombre(r)}: ${estado}`)}">${icono(r)} ${e(nombre(r))} <small>${e(estado)}</small></span>`;
  };
  const de = (basico: boolean): string => bienesDeConsumo().filter((r) => (bienes[r]?.categoria === 'basico') === basico).map(ficha).join('');
  return `<div class="reserva-ficha comida-hambre" title="${e(`La población necesita ${porMinuto(h.necesita)} de comida y le llega ${porMinuto(h.llega)}`)}">
      <span class="reserva-icono" aria-hidden="true">🍞</span>
      <span class="reserva-cuerpo"><b>Pasa hambre</b><small>necesita ${porMinuto(h.necesita)}</small></span>
      <span class="comida-valor">llega ${porMinuto(h.llega)}</span>
    </div>
    <div class="comida-sirven"><small>Lo que come (el grueso, a partes iguales):</small>${de(true)}</div>
    <div class="comida-sirven"><small>Acompaña y sacia más:</small>${de(false)}</div>`;
}

/** El bloque «Lo que come la plaza» de la ventana del Estado (todos los de dentro lo ven); `''` si no llega. Cada bien, una ficha como las de la
 * reserva de la Tesorería (icono, nombre, lo que hay y lo que se come), la población y la guarnición en rejillas aparte (Víctor 2026-12-02). */
export function htmlComidaDePlaza(a: Asentamiento, e: Escapar): string {
  if (a.comidaPoblacion === undefined && a.comidaGuarnicion === undefined) return '';
  const hambre = hambreDePlaza(a);
  const grupo = (quien: string, c: Record<string, number> | undefined, guarnicion = false): string => {
    const fichas = Object.entries(c ?? {}).filter(([, n]) => n > 0).map(([r, n]) => `<div class="reserva-ficha" title="${e(`${nombre(r)}: se comen ${porMinuto(n)}`)}">
        <span class="reserva-icono" aria-hidden="true">${icono(r)}</span>
        <span class="reserva-cuerpo"><b>${e(nombre(r))}</b><small>hay ${Math.floor(a.almacen?.[r]?.cantidad ?? 0)}</small></span>
        <span class="comida-valor">▼ ${porMinuto(n)}</span>
      </div>`).join('');
    const rejilla = fichas ? `<div class="reserva-rejilla">${fichas}</div>` : '';
    const nada = '<p class="mapa-lista-vacia">No come nada.</p>';
    const resto = guarnicion ? (fichas ? '' : hambre ? '<p class="mapa-lista-vacia">También pasa hambre: come de los básicos que deja la población.</p>' : nada)
      : hambre ? htmlHambre(a, hambre, e) : fichas ? '' : nada;
    return `<div class="comida-grupo"><span class="comida-quien">${quien}</span>${rejilla}${resto}</div>`;
  };
  const info = ayuda('plaza:lo-que-come', 'Lo que se come cada minuto al ritmo de ahora. Todos los tipos de población comen todos los bienes: los básicos a partes iguales y, si uno falta, lo ponen los demás. Cuanta más variedad, más sacia la comida y menos se come. La guarnición come después, de los básicos que queden.');
  return `<div class="almacen-consumo">
      <div class="obra-titulo"><span class="faction-kicker">Lo que come la plaza</span>${info}</div>
      ${grupo('👥 Población', a.comidaPoblacion)}${(a.guarnicion?.length || Object.keys(a.comidaGuarnicion ?? {}).length) ? grupo('🛡 Guarnición', a.comidaGuarnicion, true) : ''}
    </div>`;
}
