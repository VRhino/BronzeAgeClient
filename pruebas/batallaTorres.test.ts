// Las torres de asedio (docs/Batallas_Por_Individuos.md, «Las torres de asedio»): una en el fuerte y dos en la ciudadela, junto a la base
// del atacante; una escuadra de a pie la empuja (a 1 m/s con 20 hombres, más despacio con menos) hasta un sitio marcado, la arrima y baja el
// puente, por el que se pasa de 5 en fondo; los tiros y los golpes la rompen (con una escuadra de arqueros tirándole llega, con dos cae casi
// al llegar) y, si cae con gente dentro, muere la mitad; si la escuadra huye, la torre se queda y otra la coge; y el defensor de la IA le tira
// y manda gente a donde se arrima.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { create, fromBinary } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { fotoDeAsentamiento, heroe, MESAS } from './batalla/tickets';
import { planoDePlaza } from '../src/batalla/campo/plaza';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { sueloDe } from '../servidor-batalla/solidos';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { arrimarTorre, danarTorre, empujarTorre, ponerMuro } from '../servidor-batalla/muro';
import { pisaEn, sitioDeEscala } from '../servidor-batalla/escalas';
import { arrimoDe, pieDeCarril, reservados, subidaDeTorre, TORRE } from '../servidor-batalla/torres';
import { aCaja } from '../servidor-batalla/solidos';
import { ordenar, paso, pisable, pisoDe, REGLAS, type Batalla, type Bloque } from '../servidor-batalla/reglas';
import type { Etapa } from '../src/batalla/campo/fuerte';
import datosJson from './plaza/datos.json';

type P = { x: number; y: number };
const datos = datosDe(datosJson as never);

/** Una batalla del fuerte (o de la ciudadela) ya empezada, con las escuadras de cada lado (cada una de un héroe) y mandada a mano; con
 * `ia`, la del defensor la manda la IA. */
function fuerte(at: [string, number][], de: [string, number][], ia = false, mesa: 'fuerte' | 'ciudadela' | 'atalaya' = 'fuerte'): Batalla {
  const t = create(BattleTicketSchema, { battleId: 'torres', ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 },
    atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', at)] }, defensor: { participantes: [heroe('d1', 'D1', 'espada_escudo_mediano', de)] },
    contextoEstrategico: { tipo: MESAS[mesa]!.contexto } });
  const c = campoDelTicket(t), s = sueloDe(t, c), b = crearBatalla(t, datos, c.spawns!, c.jugable);
  b.noSePisa = s.noSePisa;
  b.solidos = s.solidos;
  alSeco(b, c.spawns!);
  if (mesa !== 'atalaya') ponerMuro(b, c.spawns!, (mesa === 'ciudadela' ? 3 : 2) as Etapa); // como el servidor: la atalaya no tiene muro
  for (const x of b.bloques) x.mando = ia && x.lado === 'defensor' ? { ia: x.lado } : ({ humano: 'yo' } as never);
  return b;
}
const de = (b: Batalla, lado: string, n = 0) => b.bloques.filter((x) => x.lado === lado)[n]!;
function poner(x: Bloque, p: P, piso: number, rumbo: number) {
  Object.assign(x, { x: p.x, y: p.y, piso, rumbo, orden: { quieto: true }, cola: [], hombres: undefined, rastro: undefined, ruta: undefined });
}
const rincon = (b: Batalla, k = 0) => ({ x: b.jugable / 2 - 15 - k * 25, y: b.jugable / 2 - 15 });
const correr = (b: Batalla, s: number, cada?: () => boolean | void) => { for (let i = 0; i < s / REGLAS.paso; i++) { paso(b, REGLAS.paso); if (cada?.()) return i * REGLAS.paso; } return s; };
const lejos = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);

/** La torre `k` (y su sitio `n`), con la escuadra `a` detrás, a `atras` m del pie del carril (o donde está, sin `atras`): la coge y la manda al
 * sitio. */
function empujar(b: Batalla, a: Bloque, k = 0, n = 0, atras?: number) {
  const t = b.torres![k]!, s = b.pisos!.obra.asedio[n]!;
  if (atras !== undefined) Object.assign(t, { ...pieDeCarril(s), ...{ x: pieDeCarril(s).x + s.nx * atras, y: pieDeCarril(s).y + s.ny * atras } }, { rumbo: Math.atan2(-s.ny, -s.nx) });
  poner(a, { x: t.x - Math.cos(t.rumbo) * 8, y: t.y - Math.sin(t.rumbo) * 8 }, 1, t.rumbo);
  expect(empujarTorre(b, 'yo', a.id, t.id)).toBeNull();
  correr(b, 5, () => t.estado === 'empujada');
  expect(t.estado).toBe('empujada');
  expect(arrimarTorre(b, 'yo', a.id, n)).toBeNull();
  return { t, s };
}
/** Las escuadras del defensor `ks` en lo alto del muro, junto al sitio `s`, de cara al campo; las demás, en un rincón. */
function aLoAlto(b: Batalla, s: { x: number; y: number; nx: number; ny: number }, ks: number[]) {
  b.bloques.filter((x) => x.lado === 'defensor').forEach((x, k) => {
    const j = ks.indexOf(k), v = j * 8 - 4;
    if (j < 0) poner(x, rincon(b, k), 1, 0);
    else poner(x, { x: s.x - s.nx * 3 + s.ny * v, y: s.y - s.ny * 3 - s.nx * v }, 2, Math.atan2(s.ny, s.nx));
  });
}

describe('las torres de asedio', { timeout: 300_000 }, () => {
  test('desde donde sale, con una escuadra de arqueros tirándole desde el muro llega y se arrima; a los que empujan no les da', () => {
    const b = fuerte([['milicia_lanceros', 20]], [['arqueros', 20], ['arqueros', 20]]), a = de(b, 'atacante');
    aLoAlto(b, b.pisos!.obra.asedio[0]!, [0]);
    const { t } = empujar(b, a);
    correr(b, 900, () => t.estado === 'arrimada' || t.estado === 'rota');
    expect(t.estado).toBe('arrimada');
    expect(t.vida / TORRE.vida).toBeGreaterThan(0.25);
    expect(a.soldados).toBe(20);
  });

  test('con dos escuadras de arqueros tirándole cae casi al llegar', () => {
    const b = fuerte([['milicia_lanceros', 20]], [['arqueros', 20], ['arqueros', 20]]), a = de(b, 'atacante'), s = b.pisos!.obra.asedio[0]!;
    aLoAlto(b, s, [0, 1]);
    const { t } = empujar(b, a);
    correr(b, 900, () => t.estado === 'arrimada' || t.estado === 'rota');
    expect(t.estado).toBe('rota');
    expect(lejos(t, arrimoDe(s))).toBeLessThan(30);
  });

  test('con 20 hombres va a 1 m/s; con 10, más despacio', () => {
    const v = (n: number) => {
      const b = fuerte([['milicia_lanceros', n]], [['milicia_lanceros', 20]]), a = de(b, 'atacante');
      aLoAlto(b, b.pisos!.obra.asedio[0]!, []);
      const { t, s } = empujar(b, a, 0, 0, 40), d0 = lejos(t, pieDeCarril(s));
      correr(b, 20);
      return (d0 - lejos(t, pieDeCarril(s))) / 20;
    };
    const [v20, v10] = [v(20), v(10)];
    expect(v20).toBeGreaterThan(0.85);
    expect(v20).toBeLessThan(1.05);
    expect(v10).toBeLessThan(v20 * 0.8);
  });

  test('una en el fuerte y dos en la ciudadela, ninguna en la atalaya; solo se arrima en un sitio marcado y libre', () => {
    expect(fuerte([['milicia_lanceros', 20]], [['milicia_lanceros', 20]], false, 'atalaya').torres ?? []).toEqual([]);
    const c = fuerte([['milicia_lanceros', 20], ['milicia_lanceros', 20]], [['milicia_lanceros', 20]], false, 'ciudadela');
    expect(c.torres!.filter((t) => !t.ariete)).toHaveLength(2);
    expect(c.pisos!.obra.asedio).toHaveLength(2);
    // cada una frente a su sitio, a unos 150 m (no menos de 100, fuera de tiro) y en suelo que se pisa
    for (const x of [c, fuerte([['milicia_lanceros', 20]], [['milicia_lanceros', 20]])]) x.torres!.filter((t) => !t.ariete).forEach((t, i) => {
      const d = lejos(t, x.pisos!.obra.asedio[i]!);
      expect(d).toBeGreaterThan(100);
      expect(d).toBeLessThan(165);
      expect(pisable(x, t)).toBe(true);
    });
    const b = fuerte([['milicia_lanceros', 20]], [['milicia_lanceros', 20]]), a = de(b, 'atacante'), t = b.torres![0]!;
    expect(b.torres!.filter((t) => !t.ariete)).toHaveLength(1);
    expect(arrimarTorre(b, 'yo', a.id, 0)).toBe('sin_torre');
    poner(a, { x: t.x - Math.cos(t.rumbo) * 8, y: t.y - Math.sin(t.rumbo) * 8 }, 1, t.rumbo);
    expect(empujarTorre(b, 'yo', a.id, t.id)).toBeNull();
    correr(b, 5, () => t.estado === 'empujada');
    expect(arrimarTorre(b, 'yo', a.id, 1)).toBe('no_se_arrima');
    expect(empujarTorre(b, 'yo', de(b, 'defensor').id, t.id)).toBe('sin_torre');
  });

  test('donde se arrima una torre no se apoya una escala, mientras quede una entera', () => {
    const b = fuerte([['milicia_lanceros', 20]], [['milicia_lanceros', 20]]), q = b.pisos!, ahi = (p: P, no: Parameters<typeof sitioDeEscala>[4]) => sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), p, no);
    // un trozo de muro donde vale una escala, marcado también para una torre
    const m = q.muros.find((x) => x.fuera && ahi(x, [])?.vale)!, g = ahi(m, [])!.c.giro, s = { x: m.x, y: m.y, nx: -Math.cos(g), ny: -Math.sin(g), cara: m.fondo / 2 };
    const vale = () => ahi(m, reservados(b.torres, [s]))!.vale;
    expect(vale()).toBe(false);
    b.torres!.find((t) => !t.ariete)!.estado = 'rota';
    expect(vale()).toBe(true);
  });

  test('arrimada, baja el puente: se sube andando, de 5 en fondo, y se llega arriba en formación', () => {
    const b = fuerte([['milicia_lanceros', 20]], [['milicia_lanceros', 20]]), a = de(b, 'atacante');
    aLoAlto(b, b.pisos!.obra.asedio[0]!, []);
    const { t, s } = empujar(b, a, 0, 0, 0);
    correr(b, 80, () => t.estado === 'arrimada');
    expect(t.estado).toBe('arrimada');
    const c = subidaDeTorre(s), dentro = { x: s.x - s.nx * 6, y: s.y - s.ny * 6 };
    expect(ordenar(b, 'yo', a.id, { mover: dentro, piso: 2 })).toBeNull();
    let fila = 0;
    // en la cara del muro, de lado a lado del puente
    const enCara = (h: P) => Math.abs((h.x - s.x) * s.nx + (h.y - s.y) * s.ny - s.cara) < 0.5 && Math.abs(-(h.x - s.x) * s.ny + (h.y - s.y) * s.nx) < c.fondo;
    const tt = correr(b, 90, () => ((fila = Math.max(fila, a.hombres!.filter(enCara).length)), a.hombres!.every((h) => pisoDe(h) === 2)));
    expect(a.hombres!.every((h) => pisoDe(h) === 2)).toBe(true);
    expect(fila).toBeLessThanOrEqual(5);
    expect(tt).toBeLessThan(90);
    expect(a.estado).toBe('firme');
  });

  test('si huye la escuadra que la empuja, la torre se queda donde está y otra la coge', () => {
    const b = fuerte([['milicia_lanceros', 20], ['milicia_lanceros', 20]], [['milicia_lanceros', 20]]), [x, y] = [de(b, 'atacante'), de(b, 'atacante', 1)];
    aLoAlto(b, b.pisos!.obra.asedio[0]!, []);
    const { t } = empujar(b, x, 0, 0, 30);
    correr(b, 5);
    [x.heroe, x.moral] = [undefined, 0];
    correr(b, 10, () => t.estado === 'parada');
    expect(t.estado).toBe('parada');
    const aqui = { x: t.x, y: t.y };
    correr(b, 5);
    expect(lejos(t, aqui)).toBe(0);
    poner(y, { x: t.x - Math.cos(t.rumbo) * 8, y: t.y - Math.sin(t.rumbo) * 8 }, 1, t.rumbo);
    expect(empujarTorre(b, 'yo', y.id, t.id)).toBeNull();
    correr(b, 5, () => t.estado === 'empujada');
    expect(t.lleva).toBe(y.id);
  });

  test('si cae con gente en el puente, muere la mitad de los que hay en él', () => {
    const b = fuerte([['milicia_lanceros', 20]], [['milicia_lanceros', 20]]), a = de(b, 'atacante');
    aLoAlto(b, b.pisos!.obra.asedio[0]!, []);
    const { t, s } = empujar(b, a, 0, 0, 0);
    correr(b, 80, () => t.estado === 'arrimada');
    expect(ordenar(b, 'yo', a.id, { mover: { x: s.x - s.nx * 6, y: s.y - s.ny * 6 }, piso: 2 })).toBeNull();
    const c = subidaDeTorre(s), enElla = () => a.hombres!.filter((h) => pisoDe(h) === 3 && aCaja(c, h) <= 0).length;
    correr(b, 30, () => enElla() >= 6);
    const n = enElla(), antes = a.soldados;
    expect(n).toBeGreaterThanOrEqual(6);
    expect(danarTorre(b, t, TORRE.vida)).toBe(true);
    expect(t.estado).toBe('rota');
    expect(antes - a.soldados).toBe(Math.ceil(n / 2));
    expect(a.hombres!.some((h) => pisoDe(h) === 3)).toBe(false);
  });

  test('los arqueros del defensor de la IA suben al muro junto al sitio adonde va la torre, y le quitan vida', () => {
    const b = fuerte([['milicia_lanceros', 20]], [['arqueros', 20]], true), a = de(b, 'atacante'), s = b.pisos!.obra.asedio[0]!, x = de(b, 'defensor');
    const { t } = empujar(b, a);
    correr(b, 400, () => t.estado === 'arrimada');
    expect(x.piso).toBe(2);
    expect(lejos(x, s)).toBeLessThan(35);
    expect(t.vida).toBeLessThan(TORRE.vida * 0.9);
  });

  test('a la carrera, desde su campamento, la arrima en menos de 6 minutos; empujándola no corre', () => {
    const b = fuerte([['milicia_lanceros', 20]], [['milicia_lanceros', 20]]), a = de(b, 'atacante'), t = b.torres![0]!;
    expect(empujarTorre(b, 'yo', a.id, t.id, true)).toBeNull();
    let ir = 0;
    correr(b, 600, () => {
      if (t.estado === 'empujada' && !ir) [ir] = [b.t, arrimarTorre(b, 'yo', a.id, 0)];
      if (ir) expect('correr' in a.orden && a.orden.correr).toBeFalsy();
      return t.estado === 'arrimada';
    });
    expect(t.estado).toBe('arrimada');
    expect(b.t).toBeLessThan(360);
  });

  test('con la torre aún parada, los arqueros del defensor de la IA ya la esperan en lo alto del muro de su sitio más cercano', () => {
    const b = fuerte([['milicia_lanceros', 20]], [['arqueros', 20]], true), s = b.pisos!.obra.asedio[0]!, x = de(b, 'defensor');
    correr(b, 180);
    expect(b.torres![0]!.estado).toBe('parada');
    expect(x.piso).toBe(2);
    expect(lejos(x, s)).toBeLessThan(35);
  });

  test('el defensor de la IA tira a los que la empujan y manda una escuadra a lo alto del muro de su sitio', () => {
    const b = fuerte([['milicia_lanceros', 20], ['milicia_lanceros', 20]], [['arqueros', 20], ['milicia_lanceros', 20], ['milicia_lanceros', 20]], true), a = de(b, 'atacante');
    const s = b.pisos!.obra.asedio[0]!;
    aLoAlto(b, s, [0]);
    poner(de(b, 'atacante', 1), { x: s.x + s.nx * 30 + s.ny * 25, y: s.y + s.ny * 30 - s.nx * 25 }, 1, 0);
    empujar(b, a, 0, 0, 20);
    let va = false, tira = false;
    correr(b, 40, () => {
      va ||= b.bloques.some((x) => x.lado === 'defensor' && 'mover' in x.orden && x.orden.piso === 2 && lejos(x.orden.mover, s) < 2);
      tira ||= de(b, 'defensor').blanco === a.id;
      return va && tira;
    });
    expect(va).toBe(true);
    expect(tira).toBe(true);
  });
});

test('si los tramos más largos del muro quedan donde el atacante no llega, la torre va a otro al que sí llega (la ciudad del río estrecho)', () => {
  const foto = fotoDeAsentamiento(fromBinary(AsentamientoSchema, readFileSync('pruebas/ciudad3d/ciudades/nueva-rio-estrecho.bin')));
  const t = create(BattleTicketSchema, { contextoEstrategico: { tipo: MESAS.asedio!.contexto as never }, mapa: { case: 'mapaAsentamiento', value: foto } });
  const todos = planoDePlaza(t)!, sitios = [...todos.asedio, ...todos.masAsedio], lejosDe = (q: P) => sitios.every((s) => lejos(s, q) > 30);
  const fuera = todos.celdas.flatMap((q, i) => (lejosDe(q) ? [i] : [])), f = planoDePlaza(t, { puerta: 0, fuera })!;
  expect(sitios).toHaveLength(12);
  expect(f.asedio.length).toBeGreaterThan(0);
  expect([...f.asedio, ...f.masAsedio].every(lejosDe)).toBe(true);
});
