// La muralla de una plaza sobre lomas (la plaza real de `ciudad.bin`, con adarve, en su sitio del mundo): entre dos celdas vecinas, un escalón
// como mucho y por el adarve en escalones, los que se ven; las escalas que se ofrecen llegan del suelo al borde; las torres, donde su puente casa con el muro.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { create, fromBinary } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { alturaDelCampo, crearTicket, PARAMETROS, type Mundo } from '../src/batalla/campo/generador';
import { arribaDePlaza, ciudadDePlaza, dePlano, ESCALON, plazaEnCampo, plazaSobreRelieve } from '../src/batalla/campo/plaza';
import { montarMurallas, vecinasDeMuro } from '../src/ciudad3d/murallas';
import { Piezas } from '../src/ciudad3d/piezas';
import { alzarPiezas } from '../src/batalla/vistaCampo';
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
  // lo alto del adarve no salta más de un escalón de 35 cm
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
  expect(peor).toBeLessThanOrEqual(0.36);
  // lo que se pisa es lo que se ve: en cada punto del paso, lo alto de sus losas
  const p = new Piezas(), ciudad = ciudadDePlaza(f), k = CIUDAD3D.metrosPorUl, cg = Math.cos(f.giro), sg = Math.sin(f.giro);
  const alturaEn = (u: number, v: number) => suelo(f.centro.x + (u * cg - v * sg) * k, f.centro.y + (u * sg + v * cg) * k) / k;
  montarMurallas(p, ciudad.recintos.map((r) => ({ ...r, lado: 3 })), undefined, false, [], alturaEn);
  const losas = alzarPiezas(p.lista, ciudad, alturaEn).filter((q) => q.fabrica === 'losas');
  let vistos = 0;
  for (const m of f.muros) for (const [a, b] of [[-0.4, 0], [-0.2, 0.3], [0.03, -0.3], [0.2, 0.1], [0.4, 0]] as const) {
    const x = m.x + Math.cos(m.giro) * a * m.ancho - Math.sin(m.giro) * b * m.fondo, y = m.y + Math.sin(m.giro) * a * m.ancho + Math.cos(m.giro) * b * m.fondo, q = dePlano(f, { x, y });
    const pisado = arribaDePlaza(f, x, y, suelo)!;
    const alto = Math.max(...losas.filter((l) => { const dx = q.x / k - l.x, dy = q.y / k - l.z, c = Math.cos(l.giro), s = Math.sin(l.giro); return Math.abs(dx * c + dy * s) <= l.ancho / 2 && Math.abs(-dx * s + dy * c) <= l.fondo / 2; }).map((l) => (l.y + l.alto) * k).filter((h) => h < pisado + 2)); // lo de más arriba, lo alto de una torre
    if (!Number.isFinite(alto)) continue; // en el canto de una losa, medio palmo más corta que el muro
    expect(Math.abs(alto - 0.09 - pisado), `${x.toFixed()}, ${y.toFixed()}`).toBeLessThan(0.36);
    vistos++;
  }
  expect(vistos).toBeGreaterThan(4 * f.muros.length);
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
