// El defensor sube a su muro y baja de él (docs/Batallas_Por_Individuos.md, «Las plazas») en la plaza de `pruebas/ciudad3d/ciudades/ciudad.bin`,
// con el palacio fuera de la muralla.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { create, fromBinary } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { aCajaDePlaza, planoDePlaza, plazaEnCampo, type Plaza } from '../src/batalla/campo/plaza';
import { sueloDe } from '../servidor-batalla/solidos';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { ponerMuroDePlaza } from '../servidor-batalla/muro';
import { ordenar, paso, pisoDe, REGLAS, type Batalla } from '../servidor-batalla/reglas';
import { crearTicket, PARAMETROS, type Mundo } from '../src/batalla/campo/generador';
import { fotoDeAsentamiento, heroe, MESAS, recorteDelLugar, YO } from './batalla/tickets';
import datosJson from './plaza/datos.json';

type P = { x: number; y: number };
const a = fromBinary(AsentamientoSchema, readFileSync('pruebas/ciudad3d/ciudades/ciudad.bin')), datos = datosDe(datosJson as never);
const lejos = (p: P, q: P) => Math.hypot(p.x - q.x, p.y - q.y);
const correr = (b: Batalla, s: number, hasta: () => boolean) => { for (let i = 0; i < s / REGLAS.paso; i++) { paso(b, REGLAS.paso); if (hasta()) return i * REGLAS.paso; } return Infinity; };

/** Un mundo de lomas sin agua, con la plaza en (100, 100), en su sitio (como `batallaPlazaComoLaVisita.test.ts`). */
const LOMAS: Mundo = {
  ancho: 200, alto: 200, celda: 4, alturaEn: (x, y) => 490 + 25 * Math.sin(x / 2.5) + 15 * Math.cos(y / 3.5), aguaEn: () => false, marEn: () => false,
  terrenoCelda: () => 4, bosqueCelda: () => 0, fertilidadCelda: () => 128, rios: [],
};

/** La batalla en `ciudad.bin`, en las lomas, sin empezar. */
function enLasLomas(): { b: Batalla; f: Plaza } {
  const tropas: [string, number][] = [['milicia_lanceros', 20]];
  const lugar = crearTicket(LOMAS, { x: 100, y: 100 }, { atacante: null, defensor: null }, 'lomas', PARAMETROS, { tipo: 'campo_abierto', solitarios: false });
  const t = create(BattleTicketSchema, { battleId: 'subida', ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 }, contextoEstrategico: { tipo: MESAS.asedio!.contexto as never },
    atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', tropas)] }, defensor: { participantes: [heroe(YO, 'Yo', 'espada_escudo_mediano', tropas)] },
    mapa: { case: 'mapaAsentamiento', value: Object.assign(fotoDeAsentamiento(a), { centro: { x: 100_000n, y: 100_000n }, recorte: recorteDelLugar(lugar) }) } });
  const c = campoDelTicket(t), s = sueloDe(t, c), b = crearBatalla(t, datos, c.spawns!, c.jugable), f = plazaEnCampo(t, c.spawns!)!;
  b.noSePisa = s.noSePisa;
  b.solidos = s.solidos;
  alSeco(b, c.spawns!);
  ponerMuroDePlaza(b, f);
  return { b, f };
}

test('en ciudad.bin, ninguna subida se mete en el muro, su rellano da a él, y la base queda dentro de la muralla', { timeout: 60_000 }, () => {
  const { f } = enLasLomas();
  expect(f.subidas.length).toBeGreaterThanOrEqual(3);
  for (const s of f.subidas) {
    const ux = Math.cos(s.giro), uy = Math.sin(s.giro), A = s.ancho / 2, F = s.fondo / 2;
    const muro = (a: number, b: number) => f.lienzos.some((m) => aCajaDePlaza(m, { x: s.x + ux * a - uy * b, y: s.y + uy * a + ux * b }) === 0);
    let dentro = 0;
    for (let a = 1 - A; a < A; a += 1) for (let b = 1 - F; b < F; b += 1) if (muro(a, b)) dentro++;
    expect(dentro, `la subida de ${s.x.toFixed()}, ${s.y.toFixed()}`).toBe(0);
    expect(muro(A + 1, 0) || [1, -1].some((l) => muro(A - 1, l * (F + 1)) && muro(A - f.tope + 1, l * (F + 1)))).toBe(true);
  }
  expect(f.dentro(f.banderas.base)).toBe(true);
});

test('el plano de una ciudad de nivel 5 sale en menos de 2 s: la página se para mientras tanto', () => {
  const foto = fotoDeAsentamiento(fromBinary(AsentamientoSchema, readFileSync('pruebas/ciudad3d/ciudades/nueva-seco-redonda.bin')));
  const t = create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, mapa: { case: 'mapaAsentamiento', value: foto } }), t0 = performance.now();
  expect(planoDePlaza(t)!.subidasPosibles.length).toBeGreaterThan(1000);
  expect(performance.now() - t0).toBeLessThan(2000);
});

test('en ciudad.bin, una escuadra del defensor sube al muro por la subida más cercana a su base', { timeout: 600_000 }, () => {
  const { b, f } = enLasLomas(), d = b.bloques.find((x) => x.lado === 'defensor')!, s = [...f.subidas].sort((x, y) => lejos(x, d) - lejos(y, d))[0]!;
  const adarve = [...f.lienzos].sort((x, y) => lejos(x, s) - lejos(y, s))[0]!, arriba = () => (d.hombres ?? []).filter((h) => pisoDe(h) === 2).length;
  let porElla = false;
  expect(ordenar(b, YO, d.id, { mover: adarve, piso: 2 })).toBeNull();
  expect(correr(b, 300, () => ((porElla ||= aCajaDePlaza(s, d) === 0), arriba() >= 0.8 * d.hombres!.length))).toBeLessThan(300);
  expect(porElla).toBe(true);
});

test('en ciudad.bin, una escuadra del defensor va de su base a la puerta, sube al adarve y vuelve a bajar a la base', { timeout: 600_000 }, () => {
  const { b, f } = enLasLomas();
  const d = b.bloques.find((x) => x.lado === 'defensor')!, p = f.puertas[0]!, base = { x: d.x, y: d.y };
  const boca = { x: p.centro.x - p.n.x * 12, y: p.centro.y - p.n.y * 12 };
  // lo alto: el tramo de muro más cercano a la puerta, sin ser su torreón
  const adarve = f.lienzos.filter((m) => lejos(m, p.centro) > 15).sort((x, y) => lejos(x, p.centro) - lejos(y, p.centro))[0]!;
  // casi todos (lo alto de un tramo no da para toda la formación: alguno se queda al pie)
  const todos = (piso: number, q: P, r: number, parte = 1) => () => (d.hombres ?? []).filter((h) => pisoDe(h) === piso && lejos(h, q) < r).length >= parte * (d.hombres ?? [1]).length;
  expect(ordenar(b, YO, d.id, { mover: boca })).toBeNull();
  expect(correr(b, 300, () => lejos(d, boca) < 8)).toBeLessThan(300);
  expect(ordenar(b, YO, d.id, { mover: adarve, piso: 2 })).toBeNull();
  expect(correr(b, 300, todos(2, adarve, 25, 0.8))).toBeLessThan(300);
  expect(ordenar(b, YO, d.id, { mover: base })).toBeNull();
  expect(correr(b, 400, todos(1, base, 30))).toBeLessThan(400);
});
