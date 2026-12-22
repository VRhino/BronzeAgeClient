// «Mercado de la plaza» en la ficha del MAPA: tomar en persona una orden de la plaza (`comerciarEnPlaza`, backend Doc 3.3 y
// `Comercio_Fisico_Definicion.md`). Exige una columna PROPIA a la puerta de la plaza y ser su Líder; el servidor «sirve lo que puede»
// (el tope real sale de la orden, el almacén de la plaza, su oro, tu carro y lo que llevas) y devuelve `{ cantidad, valor, comision }`.
// Aquí solo se avisa de lo evidente (sin columna, lejos, no Líder, caducada): el que decide es el servidor y su rechazo se enseña tal cual.
import { bloqueDeDatos, radioDePuerta, type ProyeccionJugador } from '../apiCliente';
import { aLaPuerta, distanciaAlBorde } from './puerta';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { ayuda } from './ayuda';

type Escapar = (valor: string) => string;

interface ContextoMercado {
  ejecutarConDatos: (tipo: string, params: object) => Promise<{ error: string | null; datos?: unknown }>;
  aviso: (texto: string) => void;
}

const num = (n: number): string => n.toFixed(1);

/** La comisión del mostrador (Comercio_Caravanas §8.3) que paga quien toma la orden: `tasaMismaFaccion` en su Facción; si no, `tasaExterna` × las políticas
 * de la plaza. `null` sin el balance. */
export function tasaDelMostrador(mismaFaccion: boolean, factorExterno: number): number | null {
  const c = bloqueDeDatos<{ tasaMismaFaccion?: number; tasaExterna?: number }>('COMISION');
  const t = mismaFaccion ? c?.tasaMismaFaccion : c?.tasaExterna;
  return t === undefined ? null : mismaFaccion ? t : t * factorExterno;
}

export const pctComision = (tasa: number): string => `${Math.round(tasa * 1000) / 10} %`;

/** El oro de tomar `q` de la orden con la comisión, hacia arriba como el motor: en una venta lo que pagas, en una compra lo que cobras. */
const textoCoste = (q: number, precio: number, venta: boolean, tasa: number): string => `🪙 ${Math.ceil(Math.max(0, Math.floor(q)) * precio * (venta ? 1 + tasa : 1 - tasa) - 1e-9)}`;

export const cifra = (n: number): string => String(Math.round(n * 10) / 10);
/** El tooltip del sello: de dónde sale el total del botón. */
const detalleComision = (q: number, precio: number, venta: boolean, tasa: number): string => {
  const n = Math.max(0, Math.floor(q)), signo = venta ? '+' : '−';
  return [`${n} × ${precio.toFixed(3)} = ${cifra(n * precio)} 🪙`, `⚖️ ${pctComision(tasa)} de comisión = ${signo}${cifra(n * precio * tasa)} 🪙`, `${venta ? 'Pagas' : 'Cobras'} ${textoCoste(q, precio, venta, tasa)} (${(precio * (venta ? 1 + tasa : 1 - tasa)).toFixed(3)} c/u)`].join('\n');
};

/** Lo que falta para caducar, en tiempo de MUNDO (como el panel de órdenes de la plaza propia). */
const falta = (ms: number): string => (ms >= 3_600_000 ? `${Math.round(ms / 3_600_000)} h` : ms >= 60_000 ? `${Math.round(ms / 60_000)} min` : `${Math.max(0, Math.round(ms / 1000))} s`);

/** Por qué no se puede tomar ninguna orden de esta plaza ahora; vacío = se puede. */
function motivoGeneral(p: ProyeccionJugador, plazaId: string): string {
  const columna = p.ejercitos.find((e) => e.participantes.some((x) => x.heroeId === p.heroeId));
  const plaza = [...p.asentamientosAvistados, ...p.asentamientos].find((a) => a.id === plazaId);
  if (!columna || !plaza) return 'Sal al mundo con tu columna y plántala a la puerta de la plaza.';
  // Sin Mercado activo no hay órdenes que servir: desde fuera solo se sabe eso (`mercadoActivo`, motor 0e283fb); dentro, por sus edificios.
  const conMercado = 'mercadoActivo' in plaza && plaza.mercadoActivo !== undefined ? plaza.mercadoActivo : plaza.edificios?.some((x) => x.tipo === 'mercado' && x.estado === 'activo');
  if (conMercado === false) return 'Esa plaza no tiene un Mercado activo.';
  const d = Math.ceil(distanciaAlBorde(p, columna.posicionActual, plaza.posicion));
  if (!aLaPuerta(p, columna.posicionActual, plaza.posicion)) return `Acércate a la puerta: estás a ${d} del borde de la plaza y se comercia a ${radioDePuerta()}.`;
  if (columna.liderId !== p.heroeId) return 'Solo el Líder de la columna comercia con su carro.';
  return '';
}

export function htmlMercadoDePlaza(p: ProyeccionJugador, plazaId: string, e: Escapar): string {
  const ordenes = (p.ordenes ?? []).filter((o) => o.asentamientoId === plazaId && o.estado === 'activa');
  if (ordenes.length === 0) return '';
  const general = motivoGeneral(p, plazaId);
  const plaza = [...p.asentamientosAvistados, ...p.asentamientos].find((a) => a.id === plazaId);
  // shortcut: de una plaza ajena no se ven sus políticas y la tasa externa va sin su factor; si llegan, multiplicarla por su factorComisionExterna.
  const tasa = tasaDelMostrador(plaza?.faccionId === p.faccionId, 1);
  // Una fila por orden: icono, qué y cuánto (con la barra de lo cumplido), cantidad a tomar y el botón. Rediseño 2026-11-18: antes, una tarjeta por
  // orden con la cantidad y el botón a todo el ancho (dos órdenes por pantalla en un móvil).
  const fila = (o: (typeof ordenes)[number]): string => {
    const pendiente = Math.max(0, o.cantidad - o.cantidadCumplida);
    const caducada = p.instante >= o.expiraEn;
    const motivo = general || (caducada ? 'La orden ha caducado.' : '');
    const titulo = motivo ? ` title="${e(motivo)}"` : '';
    const nombre = e(RECURSO_NOMBRE[o.recurso] ?? o.recurso);
    const hecho = o.cantidad > 0 ? Math.min(1, o.cantidadCumplida / o.cantidad) : 0;
    const venta = o.tipo === 'venta';
    const coste = tasa === null ? '' : `<small class="mp-coste" data-orden-coste="${e(o.id)}" data-precio="${o.precioUnitario}" data-tasa="${tasa}" data-venta="${venta}">${textoCoste(pendiente, o.precioUnitario, venta, tasa)}</small>`;
    const sello = tasa === null ? '' : `<span class="obra-chip" tabindex="0" data-tip="efecto:" data-orden-sello="${e(o.id)}" data-nombre="Comisión ${plaza?.faccionId === p.faccionId ? 'en tu Facción' : 'con otra Facción'}" data-detalle="${e(detalleComision(pendiente, o.precioUnitario, venta, tasa))}">⚖️ ${venta ? '+' : '−'}${pctComision(tasa)}</span>`;
    return `<div class="mp-fila ${o.tipo}" data-orden-fila="${e(o.id)}">
      <span class="orden-ficha-icono">${RECURSO_ICONO[o.recurso] ?? '📦'}<i>${venta ? '▲' : '▼'}</i></span>
      <span class="mp-cuerpo"><b>${nombre}</b><small>${Math.floor(pendiente)}/${Math.floor(o.cantidad)} · 🪙 ${o.precioUnitario.toFixed(2)} · ⏳ ${caducada ? 'caducada' : falta(o.expiraEn - p.instante)}</small><span class="obra-barra"><i style="width:${(hecho * 100).toFixed(1)}%"></i></span></span>
      <span class="mp-cuenta"><input class="form-input mp-cantidad" type="number" min="1" step="1" value="${Math.max(1, Math.floor(pendiente))}" data-orden-cantidad="${e(o.id)}" aria-label="Cantidad de ${nombre}" ${motivo ? 'disabled' : ''}${titulo} />${sello}</span>
      <button class="btn-primary mp-tomar" type="button" data-orden-tomar="${e(o.id)}"${motivo ? ' disabled' : ''}${titulo}>${venta ? 'Comprar' : 'Vender'}${coste}</button>
      ${motivo && !general ? `<span class="mp-motivo">${e(motivo)}</span>` : ''}
    </div>`;
  };
  const columna = (tipo: 'venta' | 'compra', titulo: string, nota: string, vacio: string): string => {
    const lista = ordenes.filter((o) => o.tipo === tipo);
    return `<section class="mp-col"><div class="obra-titulo"><span class="faction-kicker">${titulo}</span><span class="obra-chip">${lista.length}</span><small class="mp-nota">${nota}</small></div>
      ${lista.length ? lista.map(fila).join('') : `<p class="mapa-lista-vacia">${vacio}</p>`}</section>`;
  };
  // El motivo general (el mismo para todas las órdenes) sale una vez, no en cada fila.
  return `<strong class="heroe-sub">Mercado de la plaza${ayuda('mapa:mercado-plaza', 'Tomas la orden en persona con tu carro: pagas o cobras en oro del carro, más la comisión de la plaza. Se sirve lo que se pueda.')}</strong>
    ${general ? `<p class="mapa-lista-vacia">${e(general)}</p>` : ''}
    <div class="mp-cols">${columna('venta', 'Venden', 'tú compras', 'Nadie vende ahora.')}${columna('compra', 'Piden', 'tú vendes', 'Nadie pide ahora.')}</div>`;
}

export function cablearMercadoDePlaza(cont: HTMLElement, plazaId: string, ctx: ContextoMercado, heroeId: string): void {
  cont.querySelectorAll<HTMLElement>('[data-orden-coste]').forEach((coste) => {
    const campo = Array.from(cont.querySelectorAll<HTMLInputElement>('[data-orden-cantidad]')).find((i) => i.dataset.ordenCantidad === coste.dataset.ordenCoste);
    const sello = Array.from(cont.querySelectorAll<HTMLElement>('[data-orden-sello]')).find((i) => i.dataset.ordenSello === coste.dataset.ordenCoste);
    campo?.addEventListener('input', () => {
      const cuenta = [Number(campo.value) || 0, Number(coste.dataset.precio), coste.dataset.venta === 'true', Number(coste.dataset.tasa)] as const;
      coste.textContent = textoCoste(...cuenta);
      if (sello) sello.dataset.detalle = detalleComision(...cuenta);
    });
  });
  cont.querySelectorAll<HTMLButtonElement>('[data-orden-tomar]').forEach((boton) => boton.addEventListener('click', async () => {
    const ordenId = boton.dataset.ordenTomar!;
    const campo = Array.from(cont.querySelectorAll<HTMLInputElement>('[data-orden-cantidad]')).find((i) => i.dataset.ordenCantidad === ordenId);
    const cantidad = Number(campo?.value);
    const error = cont.querySelector<HTMLElement>('#mapa-seleccion-error');
    if (!(cantidad > 0)) { if (error) error.textContent = 'Pon una cantidad positiva.'; return; }
    boton.disabled = true;
    const { error: mensaje, datos } = await ctx.ejecutarConDatos('comerciarEnPlaza', { heroeId, asentamientoId: plazaId, ordenId, cantidad });
    if (mensaje) {
      boton.disabled = false;
      if (error) error.textContent = mensaje;
      ctx.aviso(mensaje);
      return;
    }
    if (error) error.textContent = '';
    const d = datos as { cantidad: number; valor: number; comision: number } | undefined;
    ctx.aviso(d ? `Servido: ${num(d.cantidad)} por ${num(d.valor)} de oro (comisión ${num(d.comision)}).` : 'Orden tomada.');
  }));
}
