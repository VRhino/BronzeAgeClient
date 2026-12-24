// La muralla de una plaza sobre lomas (la plaza real de `ciudad.bin`, con adarve, en su sitio del mundo): entre dos celdas vecinas, un escalón
// como mucho y por el adarve en rampa; las escalas que se ofrecen llegan del suelo al borde; las torres, donde su puente casa con el muro.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { create, fromBinary } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { alturaDelCampo, crearTicket, PARAMETROS, type Mundo } from '../src/batalla/campo/generador';
import { arribaDePlaza, ESCALON, plazaEnCampo, plazaSobreRelieve } from '../src/batalla/campo/plaza';
import { vecinasDeMuro } from '../src/ciudad3d/murallas';
import { ESCALA, sitioDeEscala } from '../servidor-batalla/escalas';
import { TORRE } from '../servidor-batalla/torres';
import { CIUDAD3D } from '../src/ciudad3d/config';

const CELDA = 3 * CIUDAD3D.metrosPorUl;
import { fotoDeAsentamiento, MESAS, recorteDelLugar } from './batalla/tickets';

const a = fromBinary(AsentamientoSchema, readFileSync('pruebas/ciudad3d/ciudades/ciudad.bin'));

for (const [nombre, amp] of [['suaves', 0.3], ['fuertes', 1]] as const) test(`con lomas ${nombre}, el adarve sin saltos, y las escalas y las torres llegan`, { timeout: 120_000 }, () => {
  const mundo: Mundo = {
    ancho: 200, alto: 200, celda: 4, alturaEn: (x, y) => 490 + amp * (25 * Math.sin(x / 2.5) + 15 * Math.cos(y / 3.5)), aguaEn: () => false, marEn: () => false,
    terrenoCelda: () => 4, bosqueCelda: () => 0, fertilidadCelda: () => 128, rios: [],
  };
  const lugar = crearTicket(mundo, { x: 100, y: 100 }, { atacante: null, defensor: null }, 'lomas', PARAMETROS, { tipo: 'campo_abierto', solitarios: false });
  const foto = Object.assign(fotoDeAsentamiento(a), { centro: { x: 100_000n, y: 100_000n }, recorte: recorteDelLugar(lugar) });
  const t = create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, mapa: { case: 'mapaAsentamiento', value: foto } });
  const c = campoDelTicket(t), suelo = (x: number, y: number) => alturaDelCampo(c, x, y), f = plazaSobreRelieve(plazaEnCampo(t, c.spawns!)!, suelo);
  const centros = f.celdas.map((q) => suelo(q.x, q.y));
  // sobre lomas de verdad: la muralla sube y baja
  expect(Math.max(...centros) - Math.min(...centros)).toBeGreaterThan(10);
  // entre dos vecinas del anillo, un escalón como mucho; junto a una puerta o una torre, ninguno. Y de centro a centro, a pasos de medio metro,
  // lo alto del adarve no salta más de medio metro
  const de = (q: { x: number; y: number }) => { const dx = q.x - f.centro.x, dy = q.y - f.centro.y, cg = Math.cos(f.giro), sg = Math.sin(f.giro); return { x: dx * cg + dy * sg, y: -dx * sg + dy * cg }; };
  const vecinas = vecinasDeMuro(f.celdas.map(de), CELDA);
  let peor = 0, pasos = 0;
  f.celdas.forEach((q, i) => vecinas[i]!.forEach((j) => {
    const r = f.celdas[j]!, llano = q.clase !== 'muro' || r.clase !== 'muro';
    expect(Math.abs(centros[i]! - centros[j]!)).toBeLessThanOrEqual((llano ? 0 : ESCALON) + 0.01);
    const n = Math.ceil(Math.hypot(r.x - q.x, r.y - q.y) / 0.5);
    let antes: number | null = null;
    for (let s = 0; s <= n; s++) {
      const h = arribaDePlaza(f, q.x + ((r.x - q.x) * s) / n, q.y + ((r.y - q.y) * s) / n, suelo);
      if (h !== null && antes !== null) { peor = Math.max(peor, Math.abs(h - antes)); pasos++; }
      antes = h;
    }
  }));
  expect(pasos).toBeGreaterThan(1000);
  expect(peor).toBeLessThanOrEqual(0.5);
  // las escalas que se ofrecen (por fuera, en cada trozo de muro): lo que suben, no más que el muro y un escalón
  const ofrecidas = f.muros.filter((m) => m.fuera).flatMap((m) => { const s = sitioDeEscala(f, f.banderas.base, () => true, m, []); return s?.vale ? [s.c] : []; });
  expect(ofrecidas.length).toBeGreaterThan(5);
  for (const e of ofrecidas) {
    const ux = Math.cos(e.giro), uy = Math.sin(e.giro), arriba = arribaDePlaza(f, e.x + ux * (e.ancho / 2 - ESCALA.dentro / 2), e.y + uy * (e.ancho / 2 - ESCALA.dentro / 2), suelo);
    expect(arriba).not.toBeNull();
    expect(arriba! - suelo(e.x - (ux * e.ancho) / 2, e.y - (uy * e.ancho) / 2)).toBeLessThanOrEqual(f.arriba + ESCALON);
  }
  // las torres: su pie, a un escalón o menos de la altura del pie del muro (la torre, alta para el más alto de sus sitios, baja el puente al borde
  // del suyo); y, si la plaza se queda sin sitios, un juego de escalas más por torre (`ponerMuroDePlaza`)
  for (const s of f.asedio) {
    const d = s.cara + TORRE.lado / 2, arriba = arribaDePlaza(f, s.x - s.nx * (s.cara - 1), s.y - s.ny * (s.cara - 1), suelo)!;
    expect(Math.abs(arriba - f.arriba - suelo(s.x + s.nx * d, s.y + s.ny * d))).toBeLessThanOrEqual(ESCALON + 0.01);
  }
  console.log(`lomas ${nombre}: muro de ${Math.min(...centros).toFixed(1)} a ${Math.max(...centros).toFixed(1)} m, paso mayor ${peor.toFixed(2)} m, ${ofrecidas.length} escalas de ${f.muros.filter((m) => m.fuera).length} tramos, ${f.asedio.length} torres de ${plazaEnCampo(t, c.spawns!)!.asedio.length + plazaEnCampo(t, c.spawns!)!.masAsedio.length} sitios`);
});
