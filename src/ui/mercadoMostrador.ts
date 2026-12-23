// El mercado de una plaza con tu carro: se toman en persona las órdenes que tiene abiertas (`comerciarEnPlaza`, Comercio_Caravanas §8.3). Su CSS, en `estilos/comercio.css`.
// Pide una columna tuya a la puerta y ser su Líder.
import { radioDePuerta, type ProyeccionJugador } from '../apiCliente';
import { carreta, dibujoA } from '../dibujos/dibujos';
import type { Asentamiento, OrdenMercado } from '../tiposDominio';
import { carroDe } from './almacenPuerta';
import { mostrar as mostrarAviso } from './avisos';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { barra, colorDePlaza, decimal, fichas, nombreDePlaza, plazo, porciento, tasaDelMostrador, trato } from './mercadoComun';
import { cuantoTomas, cuentaDelMostrador } from './mercadoLogica';
import { colgado, cumplido, precioColgado, puesto, SENTIDOS } from './mercadoPuestos';
import { acto, escapar, letrero } from './piezas';
import { aLaPuerta, distanciaAlBorde } from './puerta';
import { cablearReglas, htmlRegla, vivo, type Regla } from './regla';
import { factorDePoliticas } from './tipsPlaza';
import { alTocar, FLECHA, mandar, nombreDeRecurso, reloj, type Pintado } from './ventanaPlaza';

/** La orden elegida y cuánto de ella. */
let elegida: { id: string; cantidad: number } | null = null;

export const ordenesAbiertas = (p: ProyeccionJugador, plazaId: string): OrdenMercado[] => (p.ordenes ?? []).filter((o) => o.asentamientoId === plazaId && o.estado === 'activa' && p.instante < o.expiraEn);

/** Por qué no se puede tomar ninguna; vacío, se puede. */
function motivoSinMostrador(p: ProyeccionJugador, plazaId: string): string {
  const columna = p.ejercitos.find((e) => e.participantes.some((x) => x.heroeId === p.heroeId)), plaza = [...p.asentamientosAvistados, ...p.asentamientos].find((a) => a.id === plazaId);
  if (!columna || !plaza) return 'Para comprar o vender trae tu columna y su carro.';
  const conMercado = 'mercadoActivo' in plaza && plaza.mercadoActivo !== undefined ? plaza.mercadoActivo : plaza.edificios?.some((x) => x.tipo === 'mercado' && x.estado === 'activo');
  if (conMercado === false) return 'Esa plaza no tiene un Mercado activo.';
  if (!aLaPuerta(p, columna.posicionActual, plaza.posicion)) return `Acércate a la puerta: estás a ${Math.ceil(distanciaAlBorde(p, columna.posicionActual, plaza.posicion))} y se comercia a ${radioDePuerta()}.`;
  return columna.liderId === p.heroeId ? '' : 'Solo el Líder de la columna comercia con su carro.';
}

// shortcut: de una plaza ajena no se ven sus políticas y la comisión de fuera va sin su factor; si llegan, multiplicarla por su `factorComisionExterna`.
const tasaDe = (p: ProyeccionJugador, a: Asentamiento): number => tasaDelMostrador(a.faccionId === p.faccionId, factorDePoliticas(a, 'factorComisionExterna'));

function htmlTomar({ proyeccion: p, asentamiento: a }: ContextoPlaza, o: OrdenMercado, general: string): string {
  const vende = o.tipo === 'venta', tasa = tasaDe(p, a), { cuanto, motivo } = cuantoTomas(o, carroDe(p), tasa), q = Math.max(1, Math.min(elegida!.cantidad, cuanto));
  elegida!.cantidad = q;
  const { valor, comision, mueve } = cuentaDelMostrador(o, q, tasa), oro: [string, string, string] = ['oro', miles(mueve), vende ? 'Pagas' : 'Cobras'], bien: [string, string, string] = [o.recurso, miles(q), vende ? 'Te llevas' : 'Das'];
  const pega = general || (cuanto ? '' : motivo === 'No llevas' ? `No llevas ${nombreDeRecurso(o.recurso)}` : motivo);
  return `<div class="bp-fc">${dibujoA(`r-${o.recurso}`, 58)}<span><b>${vende ? 'Venden' : 'Piden'} ${escapar(nombreDeRecurso(o.recurso))}</b><small>${miles(o.cantidad - o.cantidadCumplida)} a ${decimal(o.precioUnitario)} de oro cada una. ${reloj(plazo(o.expiraEn - p.instante))}</small></span></div>
    ${pega ? `<p class="me-pega">${pega}</p>` : `${vivo('toma', `${vende ? trato(oro, bien, FLECHA) : trato(bien, oro, FLECHA)}<div class="me-parte"><span>${miles(Math.round(vende ? valor : mueve))}</span><span style="width:${Math.max(16, Math.round(tasa * 100))}%">${decimal(Math.round(comision * 10) / 10)}</span></div><p class="me-hoy">${decimal(Math.round(comision * 10) / 10)} de comisión para ${nombreDePlaza(p, a.id)}</p>`)}
      ${htmlRegla('toma', dibujoA(`r-${o.recurso}`, 28), 'Cuánto', { vale: q, min: 1, max: cuanto, poner: () => {} })}<div class="bp-lin">${acto(vende ? 'Comprar' : 'Vender', 'data-tomar', { id: 'moneda', clase: 'fuerte' })}</div>`}`;
}

export function htmlMostrador(c: ContextoPlaza): Pintado {
  const { proyeccion: p, asentamiento: a } = c, general = motivoSinMostrador(p, a.id), ordenes = ordenesAbiertas(p, a.id), tasa = tasaDe(p, a), carro = carroDe(p), lleva = Object.values(carro.bienes).reduce((t, n) => t + n, 0);
  const llevo = (r: string): number => Math.floor(carro.bienes[r] ?? 0), o = ordenes.find((x) => x.id === elegida?.id);
  const mio = general ? `${dibujoA('columna', 50)}<span class="me-bol"><b>Puedes mirar</b>${escapar(general)}</span>`
    : `${carreta('basico', 'buey', Object.keys(carro.bienes).filter((r) => r !== 'oro' && llevo(r)).slice(0, 3), 0.62)}<span class="me-bol"><span class="me-chips">${fichas(carro.bienes) || 'Tu carro va vacío'}</span><span class="me-cg">${barra(lleva / carro.capacidad)}<u>${miles(lleva)} de ${miles(carro.capacidad)}</u></span></span>`;
  return {
    html: `<div class="me-mio">${mio}<span class="me-tasa"${letrero(`Comisión del ${porciento(tasa)}`, [`La paga quien viene con su carro y se queda en la plaza. Con los de tu Facción es el ${porciento(tasaDelMostrador(true))}.`])} tabindex="0">${dibujoA('comision', 50, colorDePlaza(p, a.id))}<b>${porciento(tasa)}</b></span></div>
      <div class="me-puestos">${SENTIDOS.map((t) => { const vende = t === 'venta'; return puesto(t, `<h3>${vende ? 'Venden' : 'Piden'}</h3><small>${vende ? 'Tú compras' : 'Tú vendes'}</small>`, ordenes.filter((x) => x.tipo === t).map((x) => { const quedan = x.cantidad - x.cantidadCumplida; return colgado(x.recurso, `data-orden="${escapar(x.id)}"`, x.id === elegida?.id, `${cumplido(quedan / x.cantidad, `${vende ? 'quedan' : 'quieren'} ${miles(quedan)}`)}${precioColgado(x.precioUnitario)}${!vende && !general && llevo(x.recurso) ? `<span class="me-llevas">Llevas ${miles(llevo(x.recurso))}</span>` : reloj(plazo(x.expiraEn - p.instante))}`); }).join('') || '<p class="vp-nadie">Nadie ahora</p>'); }).join('')}</div>`,
    ficha: o && htmlTomar(c, o, general),
  };
}

export function cablearMostrador(c: ContextoPlaza): void {
  const { cuerpo, proyeccion: p, asentamiento: a, refrescar } = c, orden = (): OrdenMercado | undefined => ordenesAbiertas(p, a.id).find((x) => x.id === elegida?.id);
  alTocar(cuerpo, 'data-orden', (id) => { elegida = elegida?.id === id ? null : { id, cantidad: Infinity }; refrescar(); });
  alTocar(cuerpo, 'data-ficha-x', () => { elegida = null; refrescar(); });
  cablearReglas(cuerpo, (): Record<string, Regla | undefined> => { const o = orden(); return { toma: o && { vale: elegida!.cantidad, min: 1, max: cuantoTomas(o, carroDe(p), tasaDe(p, a)).cuanto, poner: (n) => { elegida!.cantidad = n; } } }; }, () => htmlMostrador(c).ficha ?? '', refrescar);
  alTocar(cuerpo, 'data-tomar', async (_v, b) => {
    const o = orden();
    if (!o) return;
    const cantidad = elegida!.cantidad, { mueve } = cuentaDelMostrador(o, cantidad, tasaDe(p, a));
    if (!await mandar(c, b, 'comerciarEnPlaza', { heroeId: p.heroeId, asentamientoId: a.id, ordenId: o.id, cantidad })) return;
    elegida = null;
    mostrarAviso(`${o.tipo === 'venta' ? 'Compras' : 'Vendes'} ${miles(cantidad)} de ${nombreDeRecurso(o.recurso)} por ${miles(mueve)} de oro, con la comisión.`);
    refrescar();
  });
}
