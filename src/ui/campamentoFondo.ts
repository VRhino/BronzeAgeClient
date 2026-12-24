// «Para fundar»: la Caravana de Fundación que la Facción sin plaza compra entre todos en el campamento (`costoDeRefundacion`). El motor manda el fondo sumado por Facción, sin decir quién puso
// qué; al sacar, solo devuelve lo tuyo.
import { costoDeRefundacion, type ProyeccionJugador } from '../apiCliente';
import { carreta, dibujo, dibujoA } from '../dibujos/dibujos';
import type { CampamentoMercenarios } from '../tiposDominio';
import { carroDe } from './almacenPuerta';
import { barra } from './casillaObjeto';
import { vivesEn } from './campamento';
import { fuentesDePago } from './columnaQuePaga';
import { soyRecluta } from './faccionLogica';
import type { ContextoCampamento } from './ganchos';
import { miles } from './juegoVisual';
import { nombreDeBien } from './mercadoComun';
import { acto, hueco, lacre } from './piezas';
import { alTocar, fila, mandar, nada, type Pintado } from './ventanaPlaza';

/** Lo que se pone o se saca con cada toque. */
const PASO = 10;

type Lado = 'almacen' | 'carro';
/** De dónde pones, en orden: tu almacén, si vives aquí, y el carro que llevas. */
const lados = (p: ProyeccionJugador, c: CampamentoMercenarios): [Lado, Record<string, number>][] =>
  fuentesDePago(p, c).map((f): [Lado, Record<string, number>] => (f.pagarCon === 'carro' ? ['carro', carroDe(p).bienes] : ['almacen', p.heroe.almacenPersonal ?? {}])).sort(([a], [b]) => a.localeCompare(b));

/** Lo que hay que mandar para poner hasta `n` de `r`: una orden por lado. */
function poner(p: ProyeccionJugador, c: CampamentoMercenarios, r: string, n: number): { recurso: string; cantidad: number; lado: Lado }[] {
  let queda = n;
  return lados(p, c).flatMap(([lado, bienes]) => {
    const cantidad = Math.min(queda, Math.floor(bienes[r] ?? 0));
    queda -= cantidad;
    return cantidad >= 1 ? [{ recurso: r, cantidad, lado }] : [];
  });
}

/** Lo que pide la caravana, material a material, con lo que hay en el fondo, y si ya está comprada. */
function cuentas(p: ProyeccionJugador, c: CampamentoMercenarios, alCargar?: () => void) {
  const precio = costoDeRefundacion(alCargar), fondo = c.fondos[p.faccionId ?? ''] ?? {}, hay = (r: string): number => Math.floor(fondo[r] ?? 0);
  const partes = Object.entries(precio ?? {}).map(([r, de]) => ({ r, de, hay: Math.min(de, hay(r)), falta: Math.max(0, de - hay(r)) }));
  return { precio, partes, deMas: Object.keys(fondo).filter((r) => hay(r) >= 1 && !(precio && r in precio)).map((r) => ({ r, hay: hay(r) })), completo: precio !== null && partes.every((x) => !x.falta), caravana: p.caravanas.find((k) => k.origenCampamentoId === c.id && k.faccionId === p.faccionId) };
}

export function htmlFondo({ proyeccion: p, campamento: c, refrescar }: ContextoCampamento): Pintado {
  const { precio, partes, deMas, completo, caravana } = cuentas(p, c, refrescar);
  if (!precio) return { html: nada('caravana', 'Un momento', 'Cargando el precio de la caravana.') };
  const van = partes.reduce((t, x) => t + x.hay, 0), de = partes.reduce((t, x) => t + x.de, 0), lista = Boolean(caravana), dentro = caravana?.estado === 'disponible', recluta = soyRecluta(p);
  const escena = `<div class="st-acampa st-obra">${dibujo('sala-noche')}<div>${carreta('basico', 'buey', partes.filter((x) => lista || x.hay).map((x) => x.r), 1.15)}</div>${lista ? lacre('Lista', 'v') : ''}</div>`;
  const sacar = (r: string, hay: number): string => (hay >= 1 ? `<button type="button" class="st-mm" data-sacar="${r}" aria-label="Sacar ${Math.min(PASO, hay)} de ${nombreDeBien(r)}">−${Math.min(PASO, hay)}</button>` : '');
  if (lista) {
    return {
      html: `${escena}<div class="st-enc">${dibujoA('hogar', 44)}<span><b>${dentro ? 'Vuestra Caravana de Fundación espera aquí dentro' : 'Vuestra Caravana de Fundación ya ha salido'}</b>${dentro ? recluta ? 'Se la lleva cualquiera de tu Facción que no sea Recluta.' : 'Se la lleva cualquiera de tu Facción al salir, menos los Reclutas.' : caravana?.titularId === p.heroeId ? 'La llevas tú: busca un buen sitio y fundad.' : 'La lleva uno de los tuyos.'}</span></div>`,
      pie: dentro && !recluta ? `<div class="losa-pie">${acto('Salir con ella', 'data-salir-con-ella', { id: 'puerta', clase: 'fuerte' })}</div>` : undefined,
    };
  }
  const tengo = (r: string): number => lados(p, c).reduce((t, [, bienes]) => t + Math.floor(bienes[r] ?? 0), 0);
  return {
    html: `${escena}<div class="st-viv st-recl"><span></span><span><b>Lleváis ${miles(van)} de ${miles(de)}</b>${barra(van / de, 'o')}<small>Entre todos los de tu Facción. Lo tuyo lo puedes sacar hasta que se compre.</small></span></div>
      ${partes.map((x) => { const n = Math.min(PASO, x.falta, tengo(x.r)); return `<div class="st-ponF${x.falta ? '' : ' si'}">${hueco(`r-${x.r}`, x.hay / x.de)}<span class="st-que"><b>${nombreDeBien(x.r)}</b>${barra(x.hay / x.de, x.falta ? 'o' : '')}<small>${x.falta ? `${miles(x.hay)} de ${miles(x.de)}. Tú tienes ${miles(tengo(x.r))}` : 'Completo'}</small></span>${sacar(x.r, x.hay)}${
        x.falta ? `<button type="button" class="st-mm" data-poner="${x.r}" aria-label="Poner ${n} de ${nombreDeBien(x.r)}"${n ? '' : ' disabled'}>+${n || Math.min(PASO, x.falta)}</button>` : lacre('Hecho', 'v')}</div>`; }).join('')}
      ${deMas.map((x) => fila(dibujoA(`r-${x.r}`, 34), nombreDeBien(x.r), `Hay ${miles(x.hay)} de más: la caravana no lo pide.`, sacar(x.r, x.hay))).join('')}`,
    pie: `<div class="losa-pie">${completo && recluta ? '<span class="st-pega">Ya está todo. La compra alguien que no sea Recluta.</span>' : completo ? acto('Comprar la caravana', 'data-comprar-caravana', { id: 'caravana', clase: 'fuerte' })
      : partes.some((x) => x.falta && tengo(x.r)) ? acto('Poner todo lo que llevas', 'data-poner-todo', { id: 'alijo', clase: 'fuerte' }) : '<span class="st-pega">No llevas nada de lo que falta. Cómpralo en el Mercado.</span>'}</div>`,
  };
}

export function cablearFondo(c: ContextoCampamento): void {
  const { proyeccion: p, campamento, cuerpo } = c, { partes } = cuentas(p, campamento);
  /** Una orden por material y lado, en fila; para en el primer rechazo. */
  const enFila = async (b: HTMLElement, ordenes: ReturnType<typeof poner>): Promise<void> => { for (const x of ordenes) if (!(await mandar(c, b, 'aportarARefundacion', x))) return; };
  alTocar(cuerpo, 'data-poner', (r, b) => void enFila(b, poner(p, campamento, r, Math.min(PASO, partes.find((x) => x.r === r)!.falta))));
  alTocar(cuerpo, 'data-poner-todo', (_v, b) => void enFila(b, partes.flatMap((x) => poner(p, campamento, x.r, x.falta))));
  alTocar(cuerpo, 'data-sacar', (r, b) => void mandar(c, b, 'retirarDeRefundacion', { recurso: r, cantidad: Math.min(PASO, Math.floor(campamento.fondos[p.faccionId!]?.[r] ?? 0)), lado: vivesEn(p, campamento) ? 'almacen' : 'carro' }));
  alTocar(cuerpo, 'data-comprar-caravana', (_v, b) => void mandar(c, b, 'comprarCaravanaDeRefundacion', {}));
  alTocar(cuerpo, 'data-salir-con-ella', () => c.salir());
}
