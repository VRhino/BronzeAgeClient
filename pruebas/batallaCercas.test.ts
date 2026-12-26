// Las cercas y los espacios abiertos de una ciudad en la batalla (docs/Cercas_De_Ciudad.md): los mismos que en la visita, sólidos, y sin cortar
// el paso a nada.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { create, fromBinary } from '@bufbuild/protobuf';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { despejado, sueloDe } from '../servidor-batalla/solidos';
import { planoDePlaza, PLAZA, plazaEnCampo } from '../src/batalla/campo/plaza';
import { SUELO } from '../src/batalla/campo/pueblo';
import type { P } from '../src/batalla/campo/generador';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { plazaEnVista } from '../src/ciudad3d/manzanas';
import { AsentamientoSchema, type Asentamiento } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { plazaDeContrato } from '../src/motor/proyeccion';
import { CIUDADES_NUEVAS, ficheroDe } from './batalla/ciudadesNuevas';
import { fotoDeAsentamiento, MESAS } from './batalla/tickets';
import datosJson from './plaza/datos.json';

const datos = datosDe(datosJson as never);

const ciudad = (id: string) => fromBinary(AsentamientoSchema, readFileSync(`pruebas/ciudad3d/ciudades/${ficheroDe(id)}.bin`));
const asedioDe = (a: Asentamiento) => create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, mapa: { case: 'mapaAsentamiento', value: fotoDeAsentamiento(a) } });

test.each(Object.keys(CIUDADES_NUEVAS))('%s: las cercas y los espacios de la batalla son los de la visita', (id) => {
  const a = ciudad(id), { asentamiento, trazado } = plazaDeContrato(a, 0);
  expect(planoDePlaza(asedioDe(a))!.manzanas).toEqual(plazaEnVista(asentamiento, trazado, { instante: 0 })!.manzanas);
});

describe.each(['seco-redonda', 'seco-larga'])('%s', (id) => {
  const t = asedioDe(ciudad(id));
  const c = campoDelTicket(t), f = plazaEnCampo(t, c.spawns!)!, { noSePisa: r, solidos } = sueloDe(t, c), celda = (p: P) => Math.floor((p.y + r.lado / 2) / r.celda) * r.n + Math.floor((p.x + r.lado / 2) / r.celda);

  test('los huecos cerrados y las cercas no se pisan, y desde la base se llega andando a las puertas, las subidas, las banderas y los suministros', () => {
    const visto = new Uint8Array(r.celdas.length), cola = [celda(f.banderas.base)];
    visto[cola[0]!] = 1;
    for (const i of cola) for (const j of [i + 1, i - 1, i + r.n, i - r.n]) if (!visto[j] && r.celdas[j] === SUELO.libre) { visto[j] = 1; cola.push(j); }
    const cerca = (p: P, m: number) => { for (let x = -m; x <= m; x++) for (let y = -m; y <= m; y++) if (visto[celda({ x: p.x + x, y: p.y + y })]) return true; return false; };
    for (const { a, b } of f.cercas) {
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, l = Math.hypot(b.x - a.x, b.y - a.y), n = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
      expect(despejado(solidos, { x: m.x - n.x, y: m.y - n.y }, { x: m.x + n.x, y: m.y + n.y }, 0.1)).toBe(false);
    }
    for (const p of [...f.puertas.map((q) => q.centro), ...f.subidas]) expect(cerca(p, 12)).toBe(true);
    for (const p of [...Object.values(f.banderas), ...Object.values(f.suministros), ...f.neutrales]) expect(cerca(p, 2)).toBe(true);
  });

  test('hay un suministro de nadie en cada uno de los dos espacios más grandes, lejos de los demás puntos', () => {
    const de = crearBatalla(t, datos, c.spawns!, c.jugable).suministros!.filter((s) => s.dueno === null);
    expect(de.map(({ x, y }) => ({ x, y }))).toEqual(f.neutrales);
    expect(de).toHaveLength(2);
    for (const n of f.neutrales) for (const p of [...Object.values(f.banderas), ...Object.values(f.suministros)]) expect(Math.hypot(p.x - n.x, p.y - n.y)).toBeGreaterThanOrEqual(PLAZA.entreSuministros - 0.01);
  });
});
