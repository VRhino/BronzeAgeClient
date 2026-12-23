// El campamento de bandidos de nivel 1, «Los merodeadores» (`src/batalla/campo/bandidos.ts`): sus tres grupos en su sitio del plano con un
// solo suministro de nadie, lo que no se pisa, cómo vigilan (`vigilar`, ia.ts) y sus consejos (`consejos.ts`). El nivel 2 y el saqueo de
// caravana, con su plantilla de siempre.
import { describe, expect, test } from 'vitest';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { distancia, ladoTocado, paso, pisable, REGLAS, type Batalla, type Bloque } from '../servidor-batalla/reglas';
import { sueloDe } from '../servidor-batalla/solidos';
import type { BloqueVisto, Paso } from '../servidor-batalla/protocolo';
import { colocarBandidos, ESCENA_BANDIDOS_1 as E } from '../src/batalla/campo/bandidos';
import type { Spawns } from '../src/batalla/campo/generador';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { consejoDe, type Consejos } from '../src/batalla/consejos';
import { ticketDe } from './batalla/tickets';
import datosJson from './plaza/datos.json';

const datos = datosDe(datosJson as unknown as Parameters<typeof datosDe>[0]);
const SPAWNS: Spawns = { atacante: { x: -100, y: 60 }, defensor: { x: 100, y: -60 }, puntos: [], eje: { x: -0.857, y: 0.514 }, giro: 0, distancia: 117, radio: 25 };
const b1 = colocarBandidos(SPAWNS);
const redondo = (p: { x: number; y: number }) => [Math.round(p.x), Math.round(p.y)];
const grupo = (b: Batalla, n: number) => b.bloques.find((x) => x.id === `bandidos-${n}`)!;
const tuyas = (b: Batalla) => b.bloques.filter((x) => x.lado === 'atacante');

/** Las escuadras del héroe: la primera en (u, v) del plano, mirando a `rumbo`; la otra, en la placa. */
function poner(b: Batalla, u: number, v: number, rumbo = 0): Bloque {
  const [a, otra] = tuyas(b);
  Object.assign(a!, b1.en([u, v]), { rumbo });
  Object.assign(otra!, b1.en(E.placa));
  delete b.pelea;
  return a!;
}
const segundos = (b: Batalla, s: number) => { for (let t = 0; t < s; t += REGLAS.paso) paso(b, REGLAS.paso); };

describe('el nivel 1', () => {
  test('sale con sus tres grupos en su sitio y un solo suministro, de nadie; sin banderas', () => {
    const b = crearBatalla(ticketDe('bandidos-1'), datos, SPAWNS, 600);
    expect(redondo(b1.en(E.placa))).toEqual(redondo(SPAWNS.atacante));
    expect(b.bloques.filter((x) => x.lado === 'defensor').map((x) => [x.id, x.tropa.id, x.soldados, ...redondo(x)])).toEqual(E.grupos.map((g, i) => [`bandidos-${i + 1}`, g.tropa, g.hombres, ...redondo(b1.en(g.en))]));
    expect(b.suministros!.map((s) => [s.dueno, ...redondo(s)])).toEqual([[null, ...redondo(b1.en(E.suministros[0]!))]]);
    expect(b.banderas).toBeUndefined();
  });

  test('las rocas y la barricada no se pisan; los grupos, el suministro y el camino, sí', () => {
    const t = ticketDe('bandidos-1'), c = campoDelTicket(t), sp = c.spawns!, en = colocarBandidos(sp).en, b = { noSePisa: sueloDe(t, c).noSePisa } as Batalla;
    for (const q of [[0, 0], [86, 28], [35.5, 15]]) expect(pisable(b, en(q)), `${q}`).toBe(false);
    for (const q of [...E.grupos.map((g) => g.en), ...E.suministros, ...E.caminos[0]!.puntos.slice(1, -1)]) expect(pisable(b, en(q)), `${q}`).toBe(true);
  }, 20_000);

  test('no se mueven con el enemigo lejos ni con uno a más de 6 m por detrás', () => {
    const b = crearBatalla(ticketDe('bandidos-1'), datos, SPAWNS, 600), l = grupo(b, 2), atras = { x: -Math.cos(E.grupos[1]!.rumbo), y: -Math.sin(E.grupos[1]!.rumbo) };
    const antes = b.bloques.filter((x) => x.lado === 'defensor').map(redondo);
    segundos(b, 6);
    expect(b.bloques.filter((x) => x.lado === 'defensor').map(redondo)).toEqual(antes);
    // por la espalda de los leñadores, a poco más de 6 m de borde a borde
    let d = 3, a = poner(b, 52 + atras.x * d, -2 + atras.y * d);
    while (distancia(a, l) <= 6.5) a = poner(b, 52 + atras.x * (d += 0.5), -2 + atras.y * d);
    segundos(b, 6);
    expect([l.vigia!.alerta, ...redondo(l)]).toEqual([false, ...antes[1]!]);
  });

  test('se alertan al ver a alguien de frente o al perder un hombre, aunque sea de lejos', () => {
    const b = crearBatalla(ticketDe('bandidos-1'), datos, SPAWNS, 600), [g, , m] = [grupo(b, 1), grupo(b, 2), grupo(b, 3)];
    poner(b, -24 + Math.cos(E.grupos[0]!.rumbo) * 25, 50 + Math.sin(E.grupos[0]!.rumbo) * 25);
    m.soldados--;
    segundos(b, 4.5);
    expect([g.vigia!.alerta, 'atacar' in g.orden, grupo(b, 2).vigia!.alerta, m.vigia!.alerta, 'atacar' in m.orden]).toEqual([true, true, false, true, true]);
  });
});

describe('en el campo del ticket, con su suelo', () => {
  const t = ticketDe('bandidos-1'), c = campoDelTicket(t), suelo = sueloDe(t, c), en = colocarBandidos(c.spawns!).en;
  const batalla = () => Object.assign(crearBatalla(t, datos, c.spawns!, c.jugable), suelo);

  test('los granjeros en desbandada salen del campo sin quedarse en la roca', () => {
    const b = batalla(), g = grupo(b, 1);
    Object.assign(g, { estado: 'desbandada', moral: 0 });
    for (let s = 0; s < 120 && g.estado === 'desbandada'; s += 1) segundos(b, 1);
    expect(g.estado).toBe('fuera');
  }, 30_000);

  // y pega: sus hombres cierran contra el blanco aunque ninguno lo alcance todavía (`tocaSuBlanco`)
  test('una escuadra que llega por la senda pega por la espalda a los leñadores', () => {
    const b = batalla(), l = grupo(b, 2), [a, otra] = tuyas(b);
    Object.assign(a!, en(E.caminos[1]!.puntos[4]!), { orden: { atacar: l.id, correr: true }, mando: { ia: 'atacante' } });
    Object.assign(otra!, en(E.placa));
    delete b.pelea;
    let pego = false;
    for (let s = 0; s < 40 && !pego; s += REGLAS.paso) {
      const antes = l.herida + l.soldados * 1e6;
      paso(b, REGLAS.paso);
      pego = l.herida + l.soldados * 1e6 !== antes && ladoTocado(l, a!) === 'retaguardia';
    }
    expect(pego).toBe(true);
  }, 30_000);
});

test('el nivel 2 y el saqueo de caravana de nivel 1 siguen con su plantilla', () => {
  const saqueo = ticketDe('saqueo-caravana'), c = saqueo.contextoEstrategico!.tipo;
  if (c.case === 'saqueoCaravana') c.value.nivel = 1;
  const de = (b: Batalla) => b.bloques.filter((x) => x.id.startsWith('bandidos-')).map((x) => [x.tropa.id, x.soldados, !!x.vigia]);
  expect(de(crearBatalla(ticketDe('campamento'), datos, SPAWNS, 600))).toEqual([['milicia_lanceros', 15, false], ['milicia_lanceros', 15, false]]);
  expect(de(crearBatalla(saqueo, datos, SPAWNS, 600))).toEqual([['milicia_lanceros', 10, false]]);
});

describe('los consejos', () => {
  const bloque = (id: string, lado: 'atacante' | 'defensor', x: number, y: number, extra: Partial<BloqueVisto> = {}) =>
    ({ id, lado, x, y, rumbo: 0, frente: 6, fondo: 3, soldados: 6, iniciales: 6, estado: 'firme', hace: 'quieto', ...extra }) as BloqueVisto;
  const pasoCon = (granjeros: Partial<BloqueVisto> = {}): Paso => ({
    fase: 'en_curso', plazo: null, carros: [], banderas: [], rendicion: null, suministros: [],
    bloques: [bloque('tuya', 'atacante', -200, 0), bloque('bandidos-1', 'defensor', 0, 0, granjeros), bloque('bandidos-2', 'defensor', 100, 0), bloque('bandidos-3', 'defensor', 200, 0)],
  });
  const nuevos = (hechos: number[] = []): Consejos => ({ hechos: new Set(hechos), saltados: new Set(), ataco: false });

  test('sale, se cumple y no vuelve; el saltado se quita y vuelve en la siguiente', () => {
    const c = nuevos();
    expect(consejoDe(c, pasoCon(), 'atacante', ['tuya'])).toBe(0);
    c.ataco = true;
    expect(consejoDe(c, pasoCon(), 'atacante', ['tuya'])).toBeNull();
    expect(consejoDe(nuevos([...c.hechos]), pasoCon(), 'atacante', ['tuya'])).toBeNull();
    // sin mandar atacar, los granjeros caen: se salta el primero y sale el del carro
    const otra = nuevos();
    expect(consejoDe(otra, pasoCon({ estado: 'desbandada' }), 'atacante', ['tuya'])).toBe(1);
    expect([[...otra.hechos], [...otra.saltados]]).toEqual([[], [0]]);
    expect(consejoDe(nuevos(), pasoCon(), 'atacante', ['tuya'])).toBe(0);
  });
});
