// La plaza de la batalla, la misma ciudad que la de la visita: una plaza real del motor (`pruebas/ciudad3d/ciudades/ciudad.bin`, de nivel 5 y
// con adarve), por la visita (`plazaDeContrato` y `plazaEnVista`, como `main.ts`, sin los minutos de obra del catálogo) y por la foto del
// ticket (`fotoDeAsentamiento`, como la hace el motor, y `ciudadDePlaza`, como la pinta la batalla).
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { create, fromBinary } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { SigiloSchema } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { alturaDelCampo, crearTicket, PARAMETROS, type Mundo } from '../src/batalla/campo/generador';
import { ciudadDePlaza, planoDePlaza, plazaEnCampo } from '../src/batalla/campo/plaza';
import { sueloDe } from '../servidor-batalla/solidos';
import { buscarCamino } from '../servidor-batalla/camino';
import { CIUDAD3D } from '../src/ciudad3d/config';
import { plazaEnVista } from '../src/ciudad3d/manzanas';
import { plazaDeContrato, sigilo } from '../src/motor/proyeccion';
import { fotoDeAsentamiento, MESAS, recorteDelLugar } from './batalla/tickets';

const a = fromBinary(AsentamientoSchema, readFileSync('pruebas/ciudad3d/ciudades/ciudad.bin'));

test('la ciudad de la batalla de una plaza es la de su visita: edificios, muralla, calles, caminos, nivel, época, sigilo y cercas', () => {
  const sello = create(SigiloSchema, { formaId: 'escudo', campoId: 'liso', emblemaId: 'toro', colorPrimarioId: 'rojo', colorSecundarioId: 'oro', colorEmblemaId: 'negro' });
  const { asentamiento, trazado } = plazaDeContrato(a, 0);
  const visita = plazaEnVista(asentamiento, trazado, { instante: 0, epoca: asentamiento.estiloEpoca, sigilo: sigilo(sello) })!;
  const t = create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, defensor: { sigilo: sello }, mapa: { case: 'mapaAsentamiento', value: fotoDeAsentamiento(a) } });
  const batalla = ciudadDePlaza(plazaEnCampo(t, campoDelTicket(t).spawns!)!);
  expect(visita.recintos.length && visita.calles.length && visita.edificios.length).toBeTruthy();
  // salvo cuándo acaba cada obra, que la foto no trae y no se dibuja (lo que se dibuja es su avance, a medias sin el catálogo en las dos)
  const sinFin = (c: typeof visita) => ({ ...c, edificios: c.edificios.map(({ completaEn: _, ...e }) => e) });
  expect(sinFin(batalla)).toEqual(sinFin(visita));
});

/** Un mundo de lomas sin agua (de 450 a 530 m), con la plaza en (100, 100). */
const LOMAS: Mundo = {
  ancho: 200, alto: 200, celda: 4, alturaEn: (x, y) => 490 + 25 * Math.sin(x / 2.5) + 15 * Math.cos(y / 3.5), aguaEn: () => false, marEn: () => false,
  terrenoCelda: () => 4, bosqueCelda: () => 0, fertilidadCelda: () => 128, rios: [],
};

test('con su recorte, la plaza queda en su sitio del mundo y con su norte, sobre el relieve, cada casa en su rellano', { timeout: 60_000 }, () => {
  const sitio = { x: 100, y: 100 }, lugar = crearTicket(LOMAS, sitio, { atacante: null, defensor: null }, 'lomas', PARAMETROS, { tipo: 'campo_abierto', solitarios: false });
  const foto = Object.assign(fotoDeAsentamiento(a), { centro: { x: 100_000n, y: 100_000n }, recorte: recorteDelLugar(lugar) });
  const t = create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, mapa: { case: 'mapaAsentamiento', value: foto } });
  const c = campoDelTicket(t), f = plazaEnCampo(t, c.spawns!)!, k = CIUDAD3D.metrosPorUl, e = PARAMETROS.escala_campo;
  // en su sitio: el origen de su plano, donde está en el mundo; sin girar
  expect(f.giro).toBeCloseTo(0, 9);
  expect([c.recorte.centro.x + f.centro.x / e, c.recorte.centro.y + f.centro.y / e]).toEqual([expect.closeTo(100, 6), expect.closeTo(100, 6)]);
  // sobre el relieve: de una punta a otra de la ciudad sube y baja; bajo cada casa, llano (su rellano)
  const bajo = (u: number, v: number) => alturaDelCampo(c, f.centro.x + u * k, f.centro.y + v * k);
  const cotas = f.edificios.map((x) => bajo(x.u, x.v));
  expect(Math.max(...cotas) - Math.min(...cotas)).toBeGreaterThan(5);
  for (const x of f.edificios) {
    const mu = (x.ancho * 3) / 2 - 0.6, mv = (x.alto * 3) / 2 - 0.6, h = [[-mu, -mv], [mu, -mv], [-mu, mv], [mu, mv]].map(([du, dv]) => bajo(x.u + du!, x.v + dv!));
    expect(Math.max(...h) - Math.min(...h)).toBeLessThan(0.3);
  }
});

test('junto al agua, la plaza sigue en su sitio: con el mar delante de su única puerta, el atacante nace en tierra, a 170 m o más del muro y con camino a ella', { timeout: 120_000 }, () => {
  const sitio = { x: 100, y: 100 }, e = PARAMETROS.escala_campo;
  const ticket = (m: Mundo) => {
    const lugar = crearTicket(m, sitio, { atacante: null, defensor: null }, 'costa', PARAMETROS, { tipo: 'campo_abierto', solitarios: false });
    const foto = Object.assign(fotoDeAsentamiento(a), { centro: { x: 100_000n, y: 100_000n }, recorte: recorteDelLugar(lugar) });
    return create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, mapa: { case: 'mapaAsentamiento', value: foto } });
  };
  // el mar, desde 120 m delante de la puerta principal (la placa iría a 170) (del plano, que tiene el origen en el sitio y su norte)
  const g = planoDePlaza(ticket(LOMAS))!.puertas[0]!, corte = g.centro.x * g.n.x + g.centro.y * g.n.y + 120;
  const mar = (x: number, y: number) => ((x - sitio.x) * g.n.x + (y - sitio.y) * g.n.y) * e > corte;
  const COSTA: Mundo = { ...LOMAS, alturaEn: (x, y) => (mar(x, y) ? 400 : LOMAS.alturaEn(x, y)), aguaEn: mar, marEn: mar };
  const t = ticket(COSTA), c = campoDelTicket(t), f = plazaEnCampo(t, c.spawns!)!;
  expect(f.giro).toBeCloseTo(0, 9);
  expect([c.recorte.centro.x + f.centro.x / e, c.recorte.centro.y + f.centro.y / e]).toEqual([expect.closeTo(100, 6), expect.closeTo(100, 6)]);
  expect(f.puertas.length).toBe(1);
  expect(c.spawns!.frente?.atacante).toBeDefined();
  const p = f.puertas[0]!, A = c.spawns!.atacante, { noSePisa } = sueloDe(t, c);
  expect(Math.min(...f.celdas.map((q) => Math.hypot(A.x - q.x, A.y - q.y)))).toBeGreaterThanOrEqual(170);
  expect(mar(c.recorte.centro.x + A.x / e, c.recorte.centro.y + A.y / e)).toBe(false);
  expect(buscarCamino(noSePisa, A, { x: p.centro.x + p.n.x * 20, y: p.centro.y + p.n.y * 20 }, c.jugable / 2, 13.65)).not.toBeNull();
  // y la bandera del atacante y sus escalas, con él
  expect(f.banderas.atacante).toEqual(A);
});

test('con media muralla y el agua cerrando el resto, las casas de la orilla quedan dentro aunque estén lejos del último muro', { timeout: 60_000 }, () => {
  const e = PARAMETROS.escala_campo, CELDA = 13.65, ciudad = fromBinary(AsentamientoSchema, readFileSync('pruebas/ciudad3d/ciudades/ciudad.bin')), r = ciudad.recintos.at(-1)!;
  const filas = r.celdas.filter((q) => q.col === 0).map((q) => q.fila), norte = Math.min(...filas), sur = Math.max(...filas), oeste = Math.min(...r.celdas.map((q) => q.col));
  r.celdas = r.celdas.filter((q) => q.col >= 0);
  const mar = (x: number, y: number) => { const c = ((x - 100) * e) / CELDA, f = ((y - 100) * e) / CELDA; return c < 1 && (c < oeste || f < norte + 1 || f > sur); };
  const COSTA: Mundo = { ...LOMAS, alturaEn: (x, y) => (mar(x, y) ? 400 : LOMAS.alturaEn(x, y)), aguaEn: mar, marEn: mar };
  const lugar = crearTicket(COSTA, { x: 100, y: 100 }, { atacante: null, defensor: null }, 'costa', PARAMETROS, { tipo: 'campo_abierto', solitarios: false });
  const foto = Object.assign(fotoDeAsentamiento(ciudad), { centro: { x: 100_000n, y: 100_000n }, recorte: recorteDelLugar(lugar) });
  const p = planoDePlaza(create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, mapa: { case: 'mapaAsentamiento', value: foto } }))!;
  const orilla = p.edificios.map((q) => ({ x: (q.u / 3) * CELDA, y: (q.v / 3) * CELDA })).filter((q) => q.x < -9 * CELDA && q.x > (oeste + 1) * CELDA && q.y > (norte + 1) * CELDA && q.y < sur * CELDA);
  expect(orilla.length).toBeGreaterThan(0);
  expect(orilla.filter((q) => !p.dentro(q))).toEqual([]);
  expect(p.dentro({ x: -0.5 * CELDA, y: (norte - 1.5) * CELDA })).toBe(false);
});
