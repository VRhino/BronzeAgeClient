// Tu base › Equipo: lo que llevas puesto, lo que pegas y aguantas con ello, la mochila y el almacén de objetos. Las reglas, en `objetosHeroe.ts`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { ItemInstancia, SlotEquipo } from '../tiposDominio';
import { residencia, type ContextoBase, type PestanaDeBase } from './baseComun';
import { cabezaDeCosa, cifrasDeCosa, cosa, cuantasDe, GOLPES } from './casillaObjeto';
import { catalogoDeObjetos, fichaDeObjeto, nombreDeClase, type FichaObjeto, type PorTipoDeGolpe } from './clasesHeroe';
import { confirmar } from './dialogo';
import { miles } from './juegoVisual';
import { accionesDe, casillasDe, cifrasDe, dentroDeSuResidencia, HUECOS, libresEn, motivoDeLugar, nombreDeObjeto, noSePuedePoner, piezasDe, textoDeEfecto, vuelvenAlEquipar, type AccionDeObjeto, type DondeObjeto } from './objetosHeroe';
import { acto, cuantos, escapar, heroe, letrero, tropa } from './piezas';
import { alTocar, cifra, mandar } from './ventanaPlaza';

let bolsa: DondeObjeto = 'mochila';
/** La pieza elegida: de qué bolsa (o puesta) y en qué casilla o hueco. */
let elegida: { donde: DondeObjeto | 'equipo'; clave: number | SlotEquipo } | null = null;
let cuantas = 1;

const elegidaEn = (p: ProyeccionJugador): ItemInstancia | null | undefined =>
  elegida && (elegida.donde === 'equipo' ? p.heroe.equipamiento[elegida.clave as SlotEquipo] : piezasDe(p.heroe, elegida.donde).find((x) => x.casillaInventario === elegida!.clave));
const seLleva = (f: FichaObjeto): boolean => f.tipo === 'arma' || f.tipo === 'armadura' || f.tipo === 'montura';
const marcada = (donde: DondeObjeto | 'equipo', clave: number | SlotEquipo): boolean => elegida?.donde === donde && elegida.clave === clave;

function puesto({ heroe: h }: ProyeccionJugador): string {
  const suma = (de: (c: ReturnType<typeof cifrasDe>) => number | undefined): number => HUECOS.reduce((t, [x]) => { const i = h.equipamiento[x]; return t + (i ? de(cifrasDe(i)) ?? 0 : 0); }, 0);
  const arma = h.equipamiento.arma ? cifrasDe(h.equipamiento.arma) : {}, montura = h.equipamiento.montura ? cifrasDe(h.equipamiento.montura) : null;
  const golpes = (de: (g: keyof PorTipoDeGolpe) => number, detalle: (g: keyof PorTipoDeGolpe) => string): string =>
    GOLPES.map(([g, id, n]) => `<span${letrero(n, [detalle(g)])} tabindex="0">${dibujoA(id, 24)}<b>${cifra(de(g))}</b>${n}</span>`).join('');
  return `<div class="bp-arm"><div class="bp-mun"><div class="bp-luz">${heroe(h.classDefinitionId, 156, 'y')}</div>${HUECOS.map(([hueco, nombre]) => {
    const x = h.equipamiento[hueco];
    return x ? cosa(x, { atributos: `data-ver="equipo:${hueco}" aria-pressed="${marcada('equipo', hueco)}"`, alto: hueco === 'montura' ? 46 : 50, clase: `bp-${hueco}`, detalle: nombre }) : `<span class="bp-cosa bp-vac bp-${hueco}">${nombre}</span>`;
  }).join('')}</div>
    <div class="bp-tot"><h4>Pegas</h4>${golpes((g) => arma.dano?.[g] ?? 0, (g) => `Atraviesa ${cifra(arma.penetracion?.[g] ?? 0)} de defensa`)}
      <h4>Aguantas</h4>${golpes((g) => suma((c) => c.defensa?.[g]), () => 'Lo que te quita tu armadura de cada golpe')}<span class="bp-larga">${dibujoA('vitalidad', 24)}<b>+${miles(suma((c) => c.salud))}</b>Salud</span>
      ${montura ? `<h4>Cabalgas</h4><span class="bp-larga">${dibujoA('ob-montura_tiro', 24)}<b>${cifra(montura.galope ?? 0)}</b>al galope</span>` : ''}</div></div>`;
}

const BOLSAS: [DondeObjeto, string, string][] = [['mochila', 'Mochila', 'misiones'], ['almacen', 'Almacén', 'alijo']];
function bolsas(p: ProyeccionJugador): string {
  const h = p.heroe, lista = [...piezasDe(h, bolsa)].sort((a, b) => a.casillaInventario - b.casillaInventario), libres = libresEn(h, bolsa), r = residencia(p);
  return `<div class="bp-bolsas">${BOLSAS.map(([id, nombre, dib]) => `<button type="button" data-bolsa="${id}" aria-pressed="${bolsa === id}">${dibujoA(dib, 26)}<span><b>${nombre}</b>${piezasDe(h, id).length} de ${casillasDe(id)}</span></button>`).join('')}</div>
    ${bolsa === 'almacen' && !dentroDeSuResidencia(p) ? `<div class="bp-avi">${dibujoA('candado', 34)}<p>${r ? `<b>Tu almacén está en ${escapar(r.nombre)}.</b> Solo se abre dentro.` : '<b>No tienes almacén.</b> Va con tu casa.'}</p></div>` : ''}
    <div class="bp-rej">${lista.map((x) => {
      const mueve = accionesDe(p, bolsa, x.casillaInventario).some((a) => a.accion === 'guardar' || a.accion === 'sacar');
      return cosa(x, { atributos: `data-ver="${bolsa}:${x.casillaInventario}" aria-pressed="${marcada(bolsa, x.casillaInventario)}"${mueve ? ` data-arrastra="${x.casillaInventario}:${x.cantidad}"` : ''}`, velo: noSePuedePoner(h, x.itemDefinitionId) });
    }).join('')}${'<span class="bp-cosa bp-hue"></span>'.repeat(Math.max(0, Math.min(24 - lista.length, libres)))}</div>
    <p class="vp-pista">${libres ? `${libres === 1 ? 'Queda' : 'Quedan'} ${cuantos(libres, 'hueco')}.` : bolsa === 'mochila' ? 'La mochila está llena: haz hueco para quitarte o sacar algo.' : 'El almacén está lleno.'}${lista.length ? ' Toca algo para ver qué es.' : ''}</p>`;
}

/** Ponerse o usar esa pieza de la mochila: su botón, a qué tropa darla si es una medalla y, si no se puede, por qué. */
export function ponerla(p: ProyeccionJugador, x: ItemInstancia, f: FichaObjeto): { boton: string; tropas: string; motivo: string } {
  const a = accionesDe(p, 'mochila', x.casillaInventario).find((y) => y.accion === 'equipar' || y.accion === 'usar'), con = (boton: string, tropas = '', motivo = ''): ReturnType<typeof ponerla> => ({ boton, tropas, motivo });
  if (a?.accion === 'equipar') return con(acto(f.tipo === 'montura' ? 'Montar' : 'Equipar', 'data-equipar', { clase: 'fuerte' }));
  if (a?.accion === 'usar') return a.escuadras
    ? con('', `<div class="bp-aq">${a.escuadras.map((s) => `<button type="button" data-usar="${escapar(s.id)}">${tropa(s.tropaId, 50, ['Dársela a esta tropa'])}<small>Nivel ${s.nivel}</small></button>`).join('')}</div>`)
    : con(acto(f.efecto?.monturaDe ? 'Abrir el cofre' : 'Usarla', 'data-usar=""', { clase: 'fuerte' }));
  if (!seLleva(f) && f.tipo !== 'consumible') return con('');
  return con('', '', motivoDeLugar(p) ?? (noSePuedePoner(p.heroe, f.id) ? `Con ${nombreDeClase(p.heroe.classDefinitionId).toLowerCase()} no se lleva armadura ${f.tipoArmadura}.`
    : seLleva(f) ? 'No cabe en la mochila lo que te quitarías.' : f.efecto?.experienciaHeroePct ? 'Ya llevas una medalla: espera a que se acabe.' : 'No tienes ninguna tropa por debajo del nivel 10.'));
}
/** Cablea los botones de `ponerla`; `puesta`, tras equiparla. */
export function cablearPonerla(c: Pick<ContextoBase, 'cuerpo' | 'proyeccion' | 'ejecutar'>, pieza: () => ItemInstancia, puesta: () => void): void {
  const { heroe: h } = c.proyeccion;
  alTocar(c.cuerpo, 'data-equipar', async (_v, b) => {
    const { itemDefinitionId, casillaInventario: casilla } = pieza(), f = fichaDeObjeto(itemDefinitionId)!, vuelven = vuelvenAlEquipar(h, f);
    if (f.tipo === 'arma' && f.clase !== h.classDefinitionId && !(await confirmar(`Peleas con ${nombreDeClase(f.clase ?? '').toLowerCase()}. ${vuelven > 1 ? `Vuelven a la mochila tu arma y ${cuantos(vuelven - 1, 'pieza')} de armadura que esa clase no lleva.` : 'Tu arma vuelve a la mochila.'}`, { titulo: '¿Cambiar de clase?', aceptar: 'Equipar' }))) return;
    if (await mandar(c, b, 'equiparObjeto', { casilla })) puesta();
  });
  // con más de una en la pila, sigue elegida
  alTocar(c.cuerpo, 'data-usar', (escuadronId, b) => void usar(c, b, pieza(), escuadronId));
}
/** Usa un consumible de la mochila; la medalla del héroe, tras preguntarlo: solo se lleva una y no se quita. */
export async function usar(c: Pick<ContextoBase, 'ejecutar'>, b: HTMLElement, { itemDefinitionId, casillaInventario: casilla }: ItemInstancia, escuadronId = ''): Promise<void> {
  const f = fichaDeObjeto(itemDefinitionId);
  if (f?.efecto?.experienciaHeroePct && !(await confirmar(textoDeEfecto(f), { titulo: '¿Usar la medalla?', aceptar: 'Usarla' }))) return;
  await mandar(c, b, 'usarObjeto', { casilla, ...(escuadronId ? { escuadronId } : {}) });
}

/** La ficha de la pieza elegida: sus cifras frente a la que llevas y lo que se puede hacer con ella. */
function ficha({ proyeccion: p, irA }: ContextoBase): string | undefined {
  const x = elegidaEn(p), f = x ? fichaDeObjeto(x.itemDefinitionId) : undefined, h = p.heroe;
  if (!elegida || !x || !f) { elegida = null; return undefined; }
  const { donde, clave } = elegida, frente = seLleva(f) && donde !== 'equipo' ? h.equipamiento[f.hueco as SlotEquipo] : null;
  const venta = catalogoDeObjetos()?.ventaPct, otra = donde === 'mochila' && f.tipo === 'arma' && f.clase !== h.classDefinitionId, acciones = accionesDe(p, donde, clave);
  cuantas = Math.min(cuantas, x.cantidad);
  const puede = (x: AccionDeObjeto['accion']): boolean => acciones.some((a) => a.accion === x), { tropas, boton, motivo: noSePone } = donde === 'mochila' ? ponerla(p, x, f) : { tropas: '', boton: '', motivo: '' };
  const ir = donde === 'mochila' && f.tipo === 'material' && irA('armeria') ? acto('Ir a la Forja', 'data-ir="armeria:forja"') : donde === 'mochila' && f.tipo === 'vale' && irA('mercenarios') ? acto('Ver mercenarios', 'data-ir="mercenarios"') : '';
  const motivo = donde === 'almacen' ? (dentroDeSuResidencia(p) ? (acciones.length ? '' : 'La mochila está llena.') : 'El almacén solo se abre donde vives.')
    : donde === 'equipo' ? motivoDeLugar(p) ?? (clave !== 'arma' && !acciones.length ? 'La mochila está llena.' : '') : noSePone;
  return `${cabezaDeCosa(x, `${otra ? ` <strong>Cambia tu clase a ${escapar(nombreDeClase(f.clase ?? '').toLowerCase())}.</strong>` : ''}${venta && f.precio > 1 ? ` La tienda paga ${miles(Math.floor((f.precio * venta) / 100))}.` : ''}`)}
    ${seLleva(f) ? cifrasDeCosa(x, frente) : ''}${frente ? `<p class="vp-pista">Frente a lo que llevas: ${escapar(nombreDeObjeto(frente.itemDefinitionId))}.</p>` : ''}
    ${tropas}
    ${motivo ? `<p class="vp-pista bp-rojo">${escapar(motivo)}</p>` : ''}
    <div class="bp-act">${puede('guardar') || puede('sacar') ? cuantasDe(cuantas, x.cantidad) : ''}${boton}${puede('guardar') ? acto('Al almacén', 'data-guardar') : ''}${puede('sacar') ? acto('A la mochila', 'data-sacar', { clase: 'fuerte' }) : ''}${puede('quitar') ? acto('Quitársela', 'data-quitar') : ''}${ir}</div>`;
}

export const PESTANA_EQUIPO: PestanaDeBase = {
  pintar: (c) => ({ html: `${puesto(c.proyeccion)}${bolsas(c.proyeccion)}`, ficha: ficha(c) }),
  cablear: (c) => {
    const { cuerpo, proyeccion: p, repintar } = c, casilla = elegida?.clave;
    const manda = async (b: HTMLElement, tipo: string, params: object): Promise<void> => { if (await mandar(c, b, tipo, params)) { elegida = null; repintar(); } };
    alTocar(cuerpo, 'data-bolsa', (v) => { bolsa = v as DondeObjeto; repintar(); });
    alTocar(cuerpo, 'data-ver', (v) => {
      const [donde, x] = v.split(':') as [DondeObjeto | 'equipo', string], clave = donde === 'equipo' ? x as SlotEquipo : Number(x);
      elegida = marcada(donde, clave) ? null : { donde, clave };
      cuantas = elegidaEn(p)?.cantidad ?? 1;
      repintar();
    });
    alTocar(cuerpo, 'data-ficha-x', () => { elegida = null; repintar(); });
    alTocar(cuerpo, 'data-cuantas', (n) => { cuantas = Number(n); repintar(); });
    cablearPonerla(c, () => elegidaEn(p)!, () => { elegida = null; repintar(); });
    alTocar(cuerpo, 'data-quitar', (_v, b) => void manda(b, 'desequiparObjeto', { hueco: casilla }));
    alTocar(cuerpo, 'data-guardar', (_v, b) => void manda(b, 'guardarObjeto', { casilla, cantidad: cuantas }));
    alTocar(cuerpo, 'data-sacar', (_v, b) => void manda(b, 'sacarObjeto', { casilla, cantidad: cuantas }));
    cablearArrastre(cuerpo, (casillaDe, cantidad, b) => void manda(b, bolsa === 'mochila' ? 'guardarObjeto' : 'sacarObjeto', { casilla: casillaDe, cantidad }));
  },
  soltar: () => { elegida = null; },
};

/** Arrastrar una pieza a la otra bolsa: con el ratón al mover unos píxeles; con el dedo, tras mantener pulsado (si no, es desplazarse). Lleva la pila entera. */
function cablearArrastre(cuerpo: HTMLElement, soltarEn: (casilla: number, cantidad: number, celda: HTMLElement) => void): void {
  const destino = cuerpo.querySelector<HTMLElement>(`[data-bolsa="${bolsa === 'mochila' ? 'almacen' : 'mochila'}"]`);
  cuerpo.querySelectorAll<HTMLButtonElement>('[data-arrastra]').forEach((celda) => {
    let id = -1, x0 = 0, y0 = 0, listo = false, espera = 0;
    let fantasma: HTMLElement | null = null;
    const sobre = (ev: PointerEvent): boolean => document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-bolsa]') === destino;
    const limpiar = (): void => {
      clearTimeout(espera);
      fantasma?.remove();
      fantasma = null;
      destino?.classList.remove('bp-suelta', 'bp-encima');
      document.removeEventListener('pointermove', alMover);
      document.removeEventListener('pointerup', alSoltar);
      document.removeEventListener('pointercancel', limpiar);
      listo = false;
      id = -1;
    };
    const alMover = (ev: PointerEvent): void => {
      if (ev.pointerId !== id) return;
      if (!fantasma) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) <= (ev.pointerType === 'mouse' ? 6 : 10)) return;
        // con el dedo, moverse antes de la espera es desplazar la lista, no arrastrar
        if (ev.pointerType !== 'mouse' && !listo) { limpiar(); return; }
        fantasma = document.createElement('div');
        fantasma.className = 'bp-fantasma';
        fantasma.innerHTML = celda.querySelector('.bp-ob')?.outerHTML ?? '';
        document.body.append(fantasma);
        destino?.classList.add('bp-suelta');
      }
      fantasma.style.left = `${ev.clientX}px`;
      fantasma.style.top = `${ev.clientY}px`;
      destino?.classList.toggle('bp-encima', sobre(ev));
    };
    const alSoltar = (ev: PointerEvent): void => {
      if (ev.pointerId !== id) return;
      const fue = Boolean(fantasma), llega = fue && sobre(ev);
      limpiar();
      if (!fue) return;
      // el clic que sigue a soltar no debe elegir la pieza
      const frenar = (c: Event): void => { c.stopImmediatePropagation(); c.preventDefault(); };
      window.addEventListener('click', frenar, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', frenar, true), 80);
      if (!llega) return;
      const [casilla, cantidad] = celda.dataset.arrastra!.split(':').map(Number);
      soltarEn(casilla!, cantidad!, celda);
    };
    celda.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || id !== -1) return;
      id = ev.pointerId; x0 = ev.clientX; y0 = ev.clientY;
      document.addEventListener('pointermove', alMover);
      document.addEventListener('pointerup', alSoltar);
      document.addEventListener('pointercancel', limpiar);
      if (ev.pointerType !== 'mouse') espera = window.setTimeout(() => { listo = true; navigator.vibrate?.(15); }, 350);
    });
    // ya arrastrando con el dedo, que la lista no se desplace
    celda.addEventListener('touchmove', (ev) => { if (fantasma) ev.preventDefault(); }, { passive: false });
    celda.addEventListener('contextmenu', (ev) => { if (fantasma || listo) ev.preventDefault(); });
  });
}
