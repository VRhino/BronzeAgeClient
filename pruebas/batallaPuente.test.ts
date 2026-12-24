// El tablero de los puentes de la plaza (`tableroDe`, `src/batalla/campo/plaza.ts`): por encima del agua en toda su huella, y a la altura de la calle
// en sus dos puntas.
import { expect, test } from 'vitest';
import { alturaDelCampo, generarCampo, recortar, type Mundo } from '../src/batalla/campo/generador';
import { alturaDePuente } from '../src/batalla/campo/plaza';

test('el agua no pasa por encima del puente, aunque el río baje de un lado al otro y las orillas queden más bajas que el agua', { timeout: 30_000 }, () => {
  // un río que cruza el campo de norte a sur, cuesta abajo
  const mundo: Mundo = {
    ancho: 200, alto: 200, alturaEn: (_, y) => 100 - (y - 100) * 0.6, aguaEn: () => false, marEn: () => false, celda: 4, terrenoCelda: () => 3, bosqueCelda: () => 0, fertilidadCelda: () => 128,
    rios: [{ puntos: [{ x: 100, y: 0 }, { x: 100, y: 100 }, { x: 100, y: 200 }], vados: [] }],
  };
  const c = generarCampo(recortar(mundo, { x: 100, y: 100 }), { atacante: null, defensor: null }), n = c.nAlturas, en = (k: number) => ({ x: -c.lado / 2 + (k % n) * c.pasoAlturas, y: -c.lado / 2 + Math.floor(k / n) * c.pasoAlturas });
  const mojados = [...c.lamina.keys()].filter((k) => !Number.isNaN(c.lamina[k]!)).map((k) => ({ ...en(k), agua: c.lamina[k]! })), cerca = mojados.filter((q) => Math.abs(q.y) <= 13.5);
  const x0 = Math.min(...cerca.map((q) => q.x)) - 7, x1 = Math.max(...cerca.map((q) => q.x)) + 7, puente = { x: (x0 + x1) / 2, y: 0, ancho: x1 - x0, fondo: 27, giro: 0 };
  // como en rio-3: las orillas, un metro por debajo del agua más alta
  const alta = Math.max(...cerca.map((q) => q.agua)), alturas = c.alturas.slice();
  for (let k = 0; k < n * n; k++) if (Number.isNaN(c.lamina[k]!)) alturas[k] = Math.min(alturas[k]!, alta - 1);
  const campo = { ...c, alturas }, f = { puentes: [puente] };
  expect(alta - Math.min(...cerca.map((q) => q.agua))).toBeGreaterThan(0.5);
  for (const q of cerca) expect(alturaDePuente(f, q.x, q.y, campo)! - q.agua).toBeGreaterThan(0.3);
  for (const x of [x0 + 0.01, x1 - 0.01]) expect(Math.abs(alturaDePuente(f, x, 0, campo)! - alturaDelCampo(campo, x, 0))).toBeLessThan(1);
  expect(alturaDePuente(f, x0 - 5, 0, campo)).toBeNull();
});
