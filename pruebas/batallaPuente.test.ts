// El tablero de los puentes de la plaza (`tableroDe`, `src/batalla/campo/puente.ts`): por encima del agua en toda su huella, y a la altura de la calle
// en sus dos puntas.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { create, fromBinary } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { alturaDelCampo, crearTicket, generarCampo, PARAMETROS, recortar, type Mundo } from '../src/batalla/campo/generador';
import { alturaDePuente, planoDePlaza, plazaEnCampo } from '../src/batalla/campo/plaza';
import { tableroDe } from '../src/batalla/campo/puente';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { enElPueblo } from '../src/batalla/vistaCampo';
import { campoNatural } from '../src/ciudad3d/aplanado';
import { fotoDeAsentamiento, MESAS, recorteDelLugar } from './batalla/tickets';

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

test('en una ciudad con puente se entra en él sin escalón, aunque la orilla vaya de lado, y no hay árboles en el muro ni en las calles', { timeout: 60_000 }, () => {
  // el río de 93 m al norte de la ciudad, que baja con el terreno hacia el este
  const mundo: Mundo = {
    ancho: 200, alto: 200, alturaEn: (x) => 500 - (x - 100) * 4, aguaEn: () => false, marEn: () => false, celda: 4, terrenoCelda: () => 3, bosqueCelda: () => 255, fertilidadCelda: () => 128,
    rios: [{ puntos: [{ x: 0, y: 97.9 }, { x: 100, y: 97.9 }, { x: 200, y: 97.9 }], vados: [], anchos: [1.24, 1.24, 1.24] }],
  };
  const lugar = crearTicket(mundo, { x: 100, y: 100 }, { atacante: null, defensor: null }, 'puente', PARAMETROS, { tipo: 'campo_abierto', solitarios: false });
  const foto = Object.assign(fotoDeAsentamiento(fromBinary(AsentamientoSchema, readFileSync('pruebas/ciudad3d/ciudades/nueva-rio-3.bin'))), { centro: { x: 100_000n, y: 100_000n }, recorte: recorteDelLugar(lugar) });
  const t = create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, mapa: { case: 'mapaAsentamiento', value: foto } });
  const c = campoDelTicket(t), f = plazaEnCampo(t, c.spawns!)!;
  expect(f.puentes).toHaveLength(1);
  const b = f.puentes[0]!, alto = tableroDe(b, c), ux = Math.cos(b.giro), uy = Math.sin(b.giro);
  for (const s of [-b.ancho / 2, b.ancho / 2]) for (const l of [-10, 0, 10]) expect(Math.abs(alto(s) - alturaDelCampo(c, b.x + ux * s - uy * l, b.y + uy * s + ux * l))).toBeLessThan(0.3);
  const sinArboles = enElPueblo({ plaza: f } as never);
  expect([...f.muros, ...f.calles].filter((m) => !sinArboles(m.x, m.y))).toEqual([]);
});

test('el agua cierra la muralla de una ciudad de río aunque la del recorte se aparte una celda de la del motor', { timeout: 30_000 }, () => {
  // el río de verdad de rio-3, junto a la ciudad
  const rio = [[-100, -2.89], [-6.96, -2.89], [-4.72, -2.88], [-2.48, -2.93], [-0.24, -2.92], [1.99, -2.74], [4.21, -2.49], [6.45, -2.43], [100, -2.43]];
  const mundo: Mundo = {
    ancho: 200, alto: 200, alturaEn: () => 500, aguaEn: () => false, marEn: () => false, celda: 4, terrenoCelda: () => 3, bosqueCelda: () => 0, fertilidadCelda: () => 128,
    rios: [{ puntos: rio.map(([x, y]) => ({ x: 100 + x!, y: 100 + y! })), vados: [], anchos: rio.map(() => 1.235) }],
  };
  const lugar = crearTicket(mundo, { x: 100, y: 100 }, { atacante: null, defensor: null }, 'rio', PARAMETROS, { tipo: 'campo_abierto', solitarios: false });
  const foto = Object.assign(fotoDeAsentamiento(fromBinary(AsentamientoSchema, readFileSync('pruebas/ciudad3d/ciudades/nueva-rio-3.bin'))), { centro: { x: 100_000n, y: 100_000n }, recorte: recorteDelLugar(lugar) });
  const f = planoDePlaza(create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, mapa: { case: 'mapaAsentamiento', value: foto } }))!;
  expect([f.banderas.base, f.banderas.a, f.banderas.b].map(f.dentro)).toEqual([true, true, true]);
  expect(f.subidas.length).toBeGreaterThan(10);
});

test('en la visita el río corre por donde lo cuenta el motor, aunque el fondo del valle quede al lado', { timeout: 30_000 }, () => {
  // un río de norte a sur a 150 m del asentamiento, con el valle otros 150 m más allá
  const mundo: Mundo = {
    ancho: 200, alto: 200, alturaEn: (x) => 100 + Math.abs(x - 104) * 20, aguaEn: () => false, marEn: () => false, celda: 4, terrenoCelda: () => 3, bosqueCelda: () => 0, fertilidadCelda: () => 128,
    rios: [{ puntos: [{ x: 102, y: 0 }, { x: 102, y: 100 }, { x: 102, y: 200 }], vados: [] }],
  };
  const { campo: c, sitio } = campoNatural(mundo, { x: 100, y: 100 }, 200), n = c.nAlturas;
  const xs = [...c.lamina.keys()].filter((k) => !Number.isNaN(c.lamina[k]!)).map((k) => (k % n) * c.pasoAlturas - c.lado / 2 - sitio.x);
  expect(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - 150)).toBeLessThan(8);
});
