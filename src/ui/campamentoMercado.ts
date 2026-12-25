// El Mercado del campamento: su puesto, con lo que vende en baldas, y la ficha del bien elegido con cuánto comprar. Quien vive aquí paga con su almacén o con su carro y tiene un cupo diario
// de algunos bienes; quien está de paso, solo con su carro. El trigo no se vende para el carro.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { RECURSOS_RAROS } from '../paletas';
import type { CampamentoMercenarios } from '../tiposDominio';
import { mostrar } from './avisos';
import { bolsaDe, cablearPagarCon, htmlPagarCon, vivesEn } from './campamento';
import type { ContextoCampamento } from './ganchos';
import { miles } from './juegoVisual';
import { decimal, nombreDeBien } from './mercadoComun';
import { letrero } from './piezas';
import { cablearReglas, htmlRegla, vivo, type Regla } from './regla';
import { alTocar, nada, type Pintado } from './ventanaPlaza';

let elegido: string | null = null, cantidad = 10;

const DE_LA_TIERRA = ['madera', 'piedra', 'trigo'];
const BALDAS: [string, (r: string) => boolean][] = [
  ['De la tierra', (r) => DE_LA_TIERRA.includes(r)], ['Del monte y la mina', (r) => !DE_LA_TIERRA.includes(r) && !RECURSOS_RAROS.has(r)], ['Raros, para las tecnologías', (r) => RECURSOS_RAROS.has(r)],
];

/** Un bien en venta: cuánto queda, a cómo está, cuánto más te venden hoy (`Infinity`, sin cupo) y cuánto puedes comprar ahora. */
interface EnVenta { recurso: string; queda: number; precio: number; hoy: number; puedes: number }
function loQueVende(p: ProyeccionJugador, c: CampamentoMercenarios): EnVenta[] {
  const m = p.mercadoCampamento, bolsa = bolsaDe(p, c), alCarro = bolsa?.con !== 'almacenPersonal', oro = Math.floor(bolsa?.bienes.oro ?? 0);
  const sitio = Math.floor((bolsa?.cabe ?? 0) - Object.values(bolsa?.bienes ?? {}).reduce((t, n) => t + n, 0));
  return Object.entries(m?.precios ?? {}).filter(([r]) => r !== 'oro' && r in c.mercado && !(alCarro && r === 'trigo')).map(([recurso, precio]) => {
    const queda = Math.floor(c.mercado[recurso] ?? 0), hoy = vivesEn(p, c) ? m?.cupoRestante[recurso] ?? Infinity : Infinity;
    let puedes = Math.max(0, Math.min(queda, hoy, Math.floor(oro / precio)));
    while (puedes > 0 && (cuesta(precio, puedes) > oro || puedes - cuesta(precio, puedes) > sitio)) puedes--;
    return { recurso, queda, precio, hoy, puedes };
  });
}
/** El motor cobra hacia arriba (Comercio_Caravanas §9.2). */
const cuesta = (precio: number, n: number): number => Math.ceil(n * precio - 1e-9);

function delElegido(p: ProyeccionJugador, c: CampamentoMercenarios): EnVenta | undefined {
  return loQueVende(p, c).find((x) => x.recurso === elegido);
}

export function htmlMercadoDeCampamento({ proyeccion: p, campamento: c }: ContextoCampamento): Pintado {
  const venta = loQueVende(p, c), oro = bolsaDe(p, c)?.bienes.oro ?? 0;
  if (!venta.length) return { html: nada('mercado', 'El puesto está vacío', 'El campamento repone cada pocas horas.') };
  const x = delElegido(p, c);
  return {
    html: `${htmlPagarCon(p, c)}<div class="me-puesto st-puesto"><div class="me-toldo"></div>${BALDAS.map(([titulo, es]) => {
      const suyos = venta.filter((v) => es(v.recurso));
      return suyos.length ? `<h4>${titulo}</h4><div class="st-balda">${suyos.map((v) => {
        const agotado = v.hoy < 1 || v.queda < 1;
        return `<span><button type="button" class="st-art${agotado ? ' st-ago' : ''}" data-bien="${v.recurso}" aria-pressed="${elegido === v.recurso}"${letrero(nombreDeBien(v.recurso), [v.queda < 1 ? 'No queda: hay que esperar a que repongan.' : v.hoy < 1 ? 'Hoy ya no te venden más.' : `Quedan ${miles(v.queda)}.`])}>${dibujoA(`r-${v.recurso}`, 42)}<b>${miles(v.queda)}</b></button><span class="st-eti${oro < v.precio ? ' no' : ''}">${decimal(v.precio)}${dibujoA('r-oro', 13)}</span></span>`;
      }).join('')}</div>` : '';
    }).join('')}</div>
      <p class="vp-pista">${bolsaDe(p, c)?.con === 'almacenPersonal' ? 'El campamento repone cada pocas horas.' : 'El trigo no se vende para el carro: tus víveres te los llenan gratis.'}</p>`,
    ficha: x && htmlFichaDeBien(p, c, x),
  };
}

function htmlFichaDeBien(p: ProyeccionJugador, c: CampamentoMercenarios, x: EnVenta): string {
  const nombre = nombreDeBien(x.recurso), bolsa = bolsaDe(p, c), oro = Math.floor(bolsa?.bienes.oro ?? 0), hay = Math.floor(bolsa?.bienes[x.recurso] ?? 0), n = Math.min(cantidad, x.puedes), pagas = cuesta(x.precio, n);
  const motivo = !bolsa ? 'No llevas con qué pagar.' : x.queda < 1 ? 'No queda: hay que esperar a que repongan.' : x.hoy < 1 ? 'Ya has comprado todo lo que te venden hoy.' : oro < x.precio ? 'No te llega el oro ni para una.' : `No cabe nada más en ${bolsa.donde}.`;
  const pasa = (id: string, titulo: string, de: number, a: number, clase = ''): string => `<span${letrero(titulo, [`De ${miles(de)} a ${miles(a)}.`])} tabindex="0">${dibujoA(id, 30)}<b>${miles(de)}</b><i>›</i><b${clase}>${miles(a)}</b></span>`;
  return `<div class="st-enc">${dibujoA(`r-${x.recurso}`, 58)}<span><b>${nombre}</b><small>${miles(x.queda)} en venta, a ${decimal(x.precio)} de oro</small>${x.hoy < Infinity ? `<small>Hoy te venden <strong>${miles(x.hoy)}</strong> más</small>` : ''}</span></div>
    ${x.puedes < 1 ? `<p class="st-pide">${motivo}</p>` : `<div class="st-compra">${htmlRegla('compra', dibujoA(`r-${x.recurso}`, 30), `Cuánto ${nombre.toLowerCase()}`, regla(x))}${
      vivo('compra', `<div class="st-cuenta">${pasa('r-oro', 'Tu oro', oro, oro - pagas)}${pasa(`r-${x.recurso}`, nombre, hay, hay + n, ' class="st-mas"')}</div><button type="button" class="acto fuerte" data-comprar><span>Comprar ${miles(n)} por <b class="st-oro">${miles(pagas)}${dibujoA('r-oro', 20)}</b></span></button>`)}</div>`}`;
}

const regla = (x: EnVenta): Regla => ({ vale: Math.min(cantidad, x.puedes), min: 1, max: x.puedes, poner: (n) => { cantidad = n; } });

export function cablearMercadoDeCampamento(c: ContextoCampamento): void {
  const { proyeccion: p, campamento, cuerpo, refrescar } = c, x = delElegido(p, campamento);
  cablearPagarCon(c);
  alTocar(cuerpo, 'data-bien', (r) => { elegido = elegido === r ? null : r; cantidad = 10; refrescar(); });
  alTocar(cuerpo, 'data-ficha-x', () => { elegido = null; refrescar(); });
  if (!x) return;
  cablearReglas(cuerpo, () => ({ compra: regla(x) }), () => htmlFichaDeBien(p, campamento, x), refrescar);
  cuerpo.querySelector('.st-compra')?.addEventListener('click', async (ev) => {
    const boton = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-comprar]');
    if (!boton) return;
    boton.disabled = true;
    const r = await c.ejecutarConDatos('comprarEnCampamento', { recurso: x.recurso, cantidad: Math.min(cantidad, x.puedes), campamentoId: campamento.id, pagarCon: bolsaDe(p, campamento)?.con });
    boton.disabled = false;
    if (r.error) { mostrar(r.error, true); return; }
    const d = r.datos as { cantidad?: number; oro?: number } | undefined;
    mostrar(d?.cantidad === undefined ? 'Compra hecha.' : `Compras ${miles(d.cantidad)} de ${nombreDeBien(x.recurso).toLowerCase()} por ${miles(d.oro ?? 0)} de oro.`);
    refrescar();
  });
}
