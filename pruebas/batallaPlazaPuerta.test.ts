// La puerta de la plaza en la batalla, la de la visita: el mismo eje (`ejeDePuerta`, de frente a su calle aunque el muro doble a su lado) y su
// paso libre de lado a lado, del ancho que se ve (de pilar a pilar): la de una celda de `pruebas/ciudad3d/ciudades/ciudad.bin` y la de dos de
// `nueva-seco-redonda.bin`, sin nada en medio (Víctor, 2026-12-25).
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { create, fromBinary } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { plazaEnCampo } from '../src/batalla/campo/plaza';
import { SUELO } from '../src/batalla/campo/pueblo';
import { sueloDe } from '../servidor-batalla/solidos';
import { ciudadEnVista } from '../src/ciudad3d/estado';
import { CIUDAD3D } from '../src/ciudad3d/config';
import { PILAR } from '../src/ciudad3d/acabados';
import { ejeDePuerta, vecinasDeMuro } from '../src/ciudad3d/murallas';
import { plazaDeContrato } from '../src/motor/proyeccion';
import { fotoDeAsentamiento, MESAS } from './batalla/tickets';

for (const [nombre, celdas] of [['ciudad', 1], ['nueva-seco-redonda', 2]] as const) test(`${nombre}: la puerta de la batalla tiene el eje de la de la visita, y su paso queda libre de lado a lado, del ancho que se ve`, { timeout: 60_000 }, () => {
  const a = fromBinary(AsentamientoSchema, readFileSync(`pruebas/ciudad3d/ciudades/${nombre}.bin`));
  const { asentamiento, trazado } = plazaDeContrato(a, 0);
  const visita = ciudadEnVista(asentamiento, trazado, { instante: 0, epoca: asentamiento.estiloEpoca })!;
  const t = create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, mapa: { case: 'mapaAsentamiento', value: fotoDeAsentamiento(a) } });
  const c = campoDelTicket(t), f = plazaEnCampo(t, c.spawns!)!, { noSePisa: r } = sueloDe(t, c), k = CIUDAD3D.metrosPorUl;
  const cs = [...visita.recintos].sort((x, y) => y.nivel - x.nivel || y.celdas.length - x.celdas.length)[0]!.celdas, vs = vecinasDeMuro(cs, 3);
  const i = cs.findIndex((q) => q.clase === 'puerta'), p = f.puertas[0]!;
  // el eje de la visita (en su plano, girado como la plaza en el campo) y el de la batalla
  const e0 = ejeDePuerta(cs[i]!, vs[i]!.map((j) => cs[j]!), { x: 1, y: 0 }), ev = { x: e0.x * Math.cos(f.giro) - e0.y * Math.sin(f.giro), y: e0.x * Math.sin(f.giro) + e0.y * Math.cos(f.giro) };
  const l = Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);
  expect(Math.abs(((p.b.x - p.a.x) / l) * ev.x + ((p.b.y - p.a.y) / l) * ev.y)).toBeCloseTo(1, 6);
  // el paso: de 20 m por fuera a 20 m por dentro, libre en todo lo ancho que se ve (menos 1,2 m de cada lado: la rejilla, de 1 m y girada, cierra la celda que roza un pilar con medio metro de holgura)
  const libre = (q: { x: number; y: number }) => r.celdas[Math.floor(q.y + r.lado / 2) * r.n + Math.floor(q.x + r.lado / 2)] === SUELO.libre;
  const u = { x: (p.b.x - p.a.x) / l, y: (p.b.y - p.a.y) / l }, en = (a2: number, b2: number) => ({ x: p.centro.x + u.x * a2 + p.n.x * b2, y: p.centro.y + u.y * a2 + p.n.y * b2 });
  const medio = (celdas * 3 * k - PILAR) / 2;
  for (let b2 = -20; b2 <= 20; b2 += 0.5) for (let a2 = -medio + 1.2; a2 <= medio - 1.2; a2 += 0.5) expect(libre(en(a2, b2)), `${a2}, ${b2}`).toBe(true);
  // y en medio del muro, lo libre mide lo que se ve (10,65 o 24,3 m): ni más, ni menos
  let ancho = 0;
  for (let a2 = -medio - 3; a2 <= medio + 3; a2 += 0.25) if (libre(en(a2, 0))) ancho += 0.25;
  expect(ancho).toBeGreaterThan(2 * medio - 1.5);
  expect(ancho).toBeLessThan(2 * medio + 1.5);
});
