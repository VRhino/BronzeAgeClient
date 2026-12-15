import { describe, expect, it } from 'vitest';
import { moverHombres, RADIO_A_PIE, type Hombre } from '../servidor-batalla/hombres';
import { choca, solidosDe, type Solidos } from '../servidor-batalla/solidos';
import type { Trazado } from '../src/batalla/campo/pueblo';
import { enElCampo, sitios } from '../src/batalla/soldados';

const LATERAL = 1.05, DT = 0.25, V = 1.5;
// los sólidos con su índice, de un trazado de mentira con esas casas y esa cerca, en un campo de 200 m sin agua
const S = (cajas: Solidos['cajas'], tramos: Solidos['tramos']): Solidos =>
  solidosDe({ casas: cajas, cerca: tramos, extraccion: null, campamentos: { atacante: { tramos: [] }, defensor: { tramos: [] } } } as unknown as Trazado,
    { lado: 200, celda: 4, n: 50, celdas: new Uint8Array(2500) });
const caja = (x: number, y: number, ancho: number, fondo: number) => ({ x, y, ancho, fondo, giro: 0 }) as Solidos['cajas'][number];
const tramo = (ax: number, ay: number, bx: number, by: number) => ({ a: { x: ax, y: ay }, b: { x: bx, y: by } }) as Solidos['tramos'][number];

/** Una milicia en línea (30 hombres, 10 de frente) con el ancla andando de x=0 a x=`hasta` por y=0 (y diez metros más de remate). */
function marchar(s: Solidos, hasta: number, vAncla = V, vEscuadra = vAncla) {
  const sit = sitios('linea', 30, 10, 10 * LATERAL, 3 * LATERAL, 'x');
  const ancla = { x: 0, y: 0, rumbo: 0 };
  const sitiosEn = () => sit.map((q) => enElCampo(ancla, q));
  const hombres: Hombre[] = sitiosEn().map((p) => ({ ...p }));
  const rastro = [{ x: 0, y: 0 }];
  let choques = 0, rezagoMax = 0;
  for (let t = 0; t < 400; t++) {
    if (ancla.x < hasta) ancla.x = Math.min(hasta, ancla.x + vAncla * DT);
    rastro.push({ x: ancla.x, y: 0 });
    if (rastro.length > 40) rastro.shift();
    const rez = moverHombres(hombres, sitiosEn(), rastro, s, { velocidad: ancla.x < hasta ? vEscuadra : 0, radio: RADIO_A_PIE, dt: DT });
    rezagoMax = Math.max(rezagoMax, rez);
    choques += hombres.filter((h) => choca(s, h, RADIO_A_PIE)).length;
  }
  const lejos = Math.max(...hombres.map((h, i) => Math.hypot(h.x - sitiosEn()[i]!.x, h.y - sitiosEn()[i]!.y)));
  return { hombres, lejos, choques, rezagoMax, sitiosEn };
}

describe('moverHombres', () => {
  it('cruza la puerta de 6,8 m de una empalizada sin chocar y acaba en sus sitios', () => {
    const s = S([], [tramo(20, -60, 20, -3.4), tramo(20, 3.4, 20, 60)]);
    const r = marchar(s, 40);
    expect(r.choques).toBe(0);
    expect(r.lejos).toBeLessThan(0.3);
  });

  it('cruza una calle más estrecha que su frente sin chocar y acaba en sus sitios', () => {
    const s = S([caja(25, 5.5, 20, 6), caja(25, -5.5, 20, 6)], []); // calle de 5 m entre dos casas
    const r = marchar(s, 50);
    expect(r.choques).toBe(0);
    expect(r.lejos).toBeLessThan(0.3);
  });

  it('en campo abierto marchando en formación no se desvía de su sitio ni se junta con sus compañeros', () => {
    const sit = sitios('linea', 30, 10, 10 * LATERAL, 3 * LATERAL, 'x');
    const ancla = { x: 0, y: 0, rumbo: 0 };
    const hombres: Hombre[] = sit.map((q) => ({ ...enElCampo(ancla, q) }));
    for (let t = 0; t < 40; t++) {
      ancla.x += V * DT;
      const dest = sit.map((q) => enElCampo(ancla, q));
      moverHombres(hombres, dest, [{ x: ancla.x, y: 0 }], S([], []), { velocidad: V, radio: RADIO_A_PIE, dt: DT });
      if (t >= 4) hombres.forEach((h, i) => expect(Math.hypot(h.x - dest[i]!.x, h.y - dest[i]!.y)).toBeLessThan(0.25));
    }
    for (let i = 0; i < 30; i++) for (let j = i + 1; j < 30; j++) {
      expect(Math.hypot(hombres[i]!.x - hombres[j]!.x, hombres[i]!.y - hombres[j]!.y)).toBeGreaterThan(2 * RADIO_A_PIE - 0.05);
    }
  });

  it('el rezago crece si el ancla va más rápido de lo que los hombres alcanzan', () => {
    const lento = marchar(S([], []), 200, 1.5).rezagoMax, rapido = marchar(S([], []), 200, 4, 1.5).rezagoMax;
    // un paso del ancla (0,375 m) como mucho: los hombres andan después que ella
    expect(lento).toBeLessThan(0.4);
    expect(rapido).toBeGreaterThan(1.5);
  });

  it('dobla la esquina de una cerca sin estirarse en fila de a uno: a lo ancho, siempre más del 60 % del frente', () => {
    const s = S([], [tramo(-60, 6, 5, 6)]), sit = sitios('linea', 30, 10, 10 * LATERAL, 3 * LATERAL, 'x');
    const ancla = { x: -40, y: 0, rumbo: 0 }, en = () => sit.map((q) => enElCampo(ancla, q)), rastro = [{ x: -40, y: 0 }];
    const hombres: Hombre[] = en().map((p) => ({ ...p }));
    let ancho = Infinity;
    for (let t = 0; t < 200; t++) {
      const meta = ancla.x < 10 ? { x: 10, y: 0 } : { x: 10, y: 60 }, dx = meta.x - ancla.x, dy = meta.y - ancla.y, d = Math.hypot(dx, dy) || 1;
      ancla.x += (dx / d) * Math.min(d, V * DT); ancla.y += (dy / d) * Math.min(d, V * DT); ancla.rumbo = Math.atan2(dy, dx);
      if (Math.hypot(rastro.at(-1)!.x - ancla.x, rastro.at(-1)!.y - ancla.y) > 1) rastro.push({ x: ancla.x, y: ancla.y });
      moverHombres(hombres, en(), rastro.slice(-40), s, { velocidad: V, radio: RADIO_A_PIE, dt: DT, lados: sit.map((q) => q.lado) });
      if (hombres.every((h) => h.y > 6)) ancho = Math.min(ancho, Math.max(...hombres.map((h) => h.x)) - Math.min(...hombres.map((h) => h.x)));
    }
    expect(ancho).toBeGreaterThan(0.6 * 10 * LATERAL);
  });

  it('cuesta poco: 30 hombres en la calle', () => {
    const s = S([caja(25, 5.5, 20, 6), caja(25, -5.5, 20, 6)], []);
    const sit = sitios('linea', 30, 10, 10 * LATERAL, 3 * LATERAL, 'x');
    const ancla = { x: 25, y: 0, rumbo: 0 }, dest = sit.map((q) => enElCampo(ancla, q));
    const hombres: Hombre[] = sit.map((q) => ({ ...enElCampo({ x: 10, y: 0, rumbo: 0 }, q) }));
    const rastro = Array.from({ length: 40 }, (_, k) => ({ x: 10 + k * 0.375, y: 0 }));
    const t0 = performance.now();
    for (let k = 0; k < 200; k++) moverHombres(hombres, dest, rastro, s, { velocidad: V, radio: RADIO_A_PIE, dt: DT });
    console.log(`moverHombres 30 hombres en la calle: ${((performance.now() - t0) / 200).toFixed(3)} ms por llamada`);
  });
});
