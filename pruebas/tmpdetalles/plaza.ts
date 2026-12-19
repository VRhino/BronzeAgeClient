// Banco TEMPORAL (19-12): la plaza por dentro: blasón arriba a la izquierda y ficha de edificio a la derecha. ?caso=blason|exceso|rinde|mejora|armeria
import { alListo, caso, escapar } from './comun';
import { htmlBlasonHud, htmlEfectosIconos, poblacionDelBlason } from '../../src/ui/hudPlaza';
import { htmlCabeceraEdificio, htmlDetalleEdificio, htmlFicha } from '../../src/ui/vistaCiudad';
import { htmlAscensoPlaza } from '../../src/ui/panelCentro';
import { htmlCabeceraNivel, htmlExplicacionRinde, PESTANAS_NIVEL } from '../../src/ui/ventanaNivel';
import { aplicarAyudas } from '../../src/ui/ayuda';
import { svgSigilo } from '../../src/sigilo/sigilo';
import type { Asentamiento } from '../../src/tiposDominio';
import type { ProyeccionJugador } from '../../src/apiCliente';

const COMIDA = { politica: 'normal', estado: 'bien', coberturaInstantanea: 1, coberturaMedia: 1, tramoDesde: 80, mortalidad: false, umbralRecuperacion: 40, enRecuperacion: false, bonusBonanza: 1, crecimiento: 1, talleres: 1, recaudacion: 1 };
const viviendas = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo' }));
const plaza = (x: Partial<Asentamiento> = {}): Asentamiento =>
  ({ id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', nivel: 3, posicion: { x: 5, y: 5 }, edificios: viviendas(12), poblacion: { pesants: 150, artesanos: 60, nobleza: 5 }, nutricionPoblacion: 100, comida: COMIDA, almacen: {}, cargos: { gobernadorId: 'h1' }, ...x }) as unknown as Asentamiento;

function blason(a: Asentamiento, nivelActual?: number, efectos?: string): string {
  return htmlBlasonHud({ efectos, nombre: a.nombre!, faccion: 'Casa de los Atridas', escudo: svgSigilo(undefined, 64), nivel: a.nivel, nivelActual, renombrar: false, editando: false, residencia: 'dentro', capital: 'si', abierto: null, ascenso: 'abrir', poblacion: poblacionDelBlason(a) }, escapar);
}
const proy = (a: Asentamiento, adoptadas: string[] = ['metalurgia_cobre', 'aleacion_bronce']): ProyeccionJugador =>
  ({ heroeId: 'h1', asentamientos: [a], tecnologia: { propias: { adoptadas } }, produccionDeAsentamiento: [] }) as unknown as ProyeccionJugador;


alListo(() => {
  const izq = document.querySelector<HTMLElement>('.asent-blason')!;
  const ficha = document.querySelector<HTMLElement>('.asent-ficha')!;
  const base = plaza();
  const alm = { madera: { cantidad: 900 }, piedra: { cantidad: 120 }, cuero: { cantidad: 80 } };
  if (caso === 'blason') izq.innerHTML = blason(base);
  else if (caso === 'efectos') {
    // el blasón con hambre pasada y escasez, como en la captura de Víctor; ?viejo=1 quita el data-tip (el letrero de CSS de antes)
    const a = plaza({ nombre: 'Gezer', nutricionPoblacion: 20, comida: { ...COMIDA, estado: 'escasez', coberturaMedia: 0.62, crecimiento: 0, enRecuperacion: true } } as Partial<Asentamiento>);
    izq.innerHTML = blason(a, undefined, htmlEfectosIconos(a, escapar));
    if (new URLSearchParams(location.search).has('viejo')) izq.querySelectorAll('[data-tip]').forEach((x) => x.removeAttribute('data-tip'));
  }
  else if (caso === 'exceso') izq.innerHTML = blason(plaza({ poblacion: { pesants: 330, artesanos: 120, nobleza: 10 } }));
  else if (caso === 'rinde') izq.innerHTML = blason(plaza({ nivel: 4, nivelActual: 3, rachaMantenimientoSano: 12 } as Partial<Asentamiento>), 3);
  else if (caso === 'rinde-v2' || caso === 'rinde-v2-sin-pago') {
    // la ventana de ascenso como en main.ts, con la explicación encima
    const a = plaza({ nivel: 4, nivelActual: 3, rachaMantenimientoSano: caso === 'rinde-v2' ? 12 : 0, edificios: [...viviendas(12), { id: 'cu', tipo: 'centroUrbano', estado: 'activo' }] } as Partial<Asentamiento>);
    izq.innerHTML = blason(a, 3);
    document.querySelector('.plaza-3d')!.insertAdjacentHTML('beforeend', `<section class="asent-ventana asent-edificios" role="dialog" data-ancho="grande"><header class="asent-ventana-cab"><div class="asent-ventana-titulo">${htmlCabeceraNivel({ escudo: svgSigilo(undefined, 40), nombre: a.nombre!, faccion: 'Casa de los Atridas', nivel: a.nivel }, escapar)}</div><button class="asent-ventana-cerrar" type="button">✕</button></header><div class="asent-edif-cuerpo"><div class="asent-tabs asent-subtabs">${Object.entries(PESTANAS_NIVEL).map(([id, n]) => `<button class="asent-tab${id === 'subir' ? ' activo' : ''}" type="button">${n}</button>`).join('')}</div><div class="asent-lado-cuerpo">${htmlExplicacionRinde(a.nivel, 3, a.rachaMantenimientoSano!, escapar)}${htmlAscensoPlaza(proy(a), a, true, escapar)}</div></div></section>`);
  }
  else if (caso === 'rinde-sin-pago') izq.innerHTML = blason(plaza({ nivel: 4, nivelActual: 3 } as Partial<Asentamiento>), 3);
  else if (caso === 'mejora' || caso === 'mejora-sin-cargo') {
    const a = plaza({ nivel: 2, nivelActual: 2, almacen: alm, cargos: caso === 'mejora' ? { gobernadorId: 'h1' } : {}, edificios: [...viviendas(4), { id: 'arm1', tipo: 'armeria', estado: 'activo', nivelInterno: 2, receta: 'armaMadera' }, { id: 'f1', tipo: 'fundicion', estado: 'activo', nivelInterno: 1 }] } as Partial<Asentamiento>);
    ficha.innerHTML = htmlFicha(proy(a), a, a.edificios!.find((x) => x.id === 'arm1')!, escapar);
  } else if (caso === 'mejora-detalle' || caso === 'mejora-lista-detalle' || caso === 'ficha-v3' || caso === 'mejora-falta' || caso === 'armeria' || caso === 'armeria-detalle' || caso === 'simple-detalle' || caso === 'simple') {
    const simple = caso.startsWith('simple');
    // armería N2 → N3 pide plaza N3 y fundición N2: «mejora-detalle» (fundición N1, falta algo), «mejora-lista-detalle» y «ficha-v3» (todo ✓); si no, armería N3 (el tope del catálogo)
    const mejorable = caso.startsWith('mejora') || caso === 'ficha-v3';
    const a = plaza({ nivel: 3, nivelActual: 3, almacen: alm, edificios: [...viviendas(4), { id: 'arm1', tipo: 'armeria', estado: 'activo', nivelInterno: mejorable ? 2 : 3, receta: 'armaMadera' }, { id: 'm1', tipo: 'granero', estado: 'activo', nivelInterno: 1 }, { id: 'f1', tipo: 'fundicion', estado: 'activo', nivelInterno: caso === 'mejora-detalle' || caso === 'mejora-falta' ? 1 : 2 }] } as Partial<Asentamiento>);
    const ed = a.edificios!.find((x) => x.id === (simple ? 'm1' : 'arm1'))!;
    ficha.innerHTML = htmlFicha(proy(a), a, ed, escapar);
    if (caso.endsWith('detalle')) {
      const v = document.querySelector<HTMLElement>('.asent-ventana')!;
      v.hidden = false;
      v.querySelector('.asent-ventana-titulo')!.innerHTML = htmlCabeceraEdificio(ed, escapar);
      v.querySelector('.asent-lado-cuerpo')!.innerHTML = htmlDetalleEdificio(proy(a), a, ed, escapar);
    }
  }
  aplicarAyudas(document.body);
  if (new URLSearchParams(location.search).get('abrir')) document.querySelector<HTMLElement>('.ayuda-btn')?.click();
});
