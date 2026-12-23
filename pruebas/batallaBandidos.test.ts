// Los campamentos de bandidos con escena (`src/batalla/campo/bandidos.ts`). El de nivel 1, «Los merodeadores»: sus tres grupos en su sitio
// del plano con un solo suministro de nadie, lo que no se pisa, cómo vigilan (`vigilar`, ia.ts) y sus consejos (`consejos.ts`). Las tres
// escenas del nivel 2: la bandera, los escondidos y los carros que huyen. El nivel 3 y el saqueo de caravana, con su plantilla de siempre.
import { describe, expect, test } from 'vitest';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { distancia, escondido, final, ladoTocado, ordenar, paso, pisable, repartoDeCarros, REGLAS, type Batalla, type Bloque } from '../servidor-batalla/reglas';
import { sueloDe } from '../servidor-batalla/solidos';
import type { BloqueVisto, Paso } from '../servidor-batalla/protocolo';
import { colocarBandidos, ESCENA_BANDIDOS_1 as E, escenaDeBandidos, escenaDelCampamento } from '../src/batalla/campo/bandidos';
import { ZONA, zonaDelCampo, type Spawns } from '../src/batalla/campo/generador';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { consejoDe, type Consejos } from '../src/batalla/consejos';
import { ticketDe } from './batalla/tickets';
import datosJson from './plaza/datos.json';

const datos = datosDe(datosJson as unknown as Parameters<typeof datosDe>[0]);
const SPAWNS: Spawns = { atacante: { x: -100, y: 60 }, defensor: { x: 100, y: -60 }, puntos: [], eje: { x: -0.857, y: 0.514 }, giro: 0, distancia: 117, radio: 25 };
const b1 = colocarBandidos(SPAWNS, E);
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
    const t = ticketDe('bandidos-1'), c = campoDelTicket(t), sp = c.spawns!, en = colocarBandidos(sp, E).en, b = { noSePisa: sueloDe(t, c).noSePisa } as Batalla;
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
  const t = ticketDe('bandidos-1'), c = campoDelTicket(t), suelo = sueloDe(t, c), en = colocarBandidos(c.spawns!, E).en;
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

describe('el nivel 2', () => {
  const escena = (k: string) => escenaDeBandidos(ticketDe(`bandidos-2-${k}`))!;
  const nueva = (k: string) => crearBatalla(ticketDe(`bandidos-2-${k}`), datos, SPAWNS, 600);
  const enLa = (k: string, q: number[]) => colocarBandidos(SPAWNS, escena(k)).en(q);
  /** Lo que queda de la batalla: tus escuadras, la primera en (u, v) del plano de la escena, y del defensor solo los grupos `quedan`. */
  const solo = (b: Batalla, k: string, q: number[], quedan: number[]) => {
    const [a, otra] = tuyas(b);
    Object.assign(a!, enLa(k, q));
    Object.assign(otra!, enLa(k, escena(k).placa));
    b.bloques = b.bloques.filter((x) => x.lado === 'atacante' || quedan.some((n) => x.id === `bandidos-${n}`));
    delete b.pelea;
    return a!;
  };

  test.each(['emboscada', 'paso', 'carros'])('«%s»: sus grupos, y se pisa lo que hay que pisar', (k) => {
    const t = ticketDe(`bandidos-2-${k}`), e = escena(k), c = campoDelTicket(t), en = colocarBandidos(c.spawns!, e).en, b = Object.assign(crearBatalla(t, datos, c.spawns!, c.jugable), sueloDe(t, c));
    expect(b.bloques.filter((x) => x.lado === 'defensor').map((x) => [x.tropa.id, x.soldados])).toEqual(e.grupos.map((g) => [g.tropa, g.hombres]));
    for (const q of [...e.grupos.map((g) => g.en), ...(e.carros ?? []), ...(e.bandera ? [e.bandera] : []), ...e.caminos.flatMap((w) => w.puntos.slice(1, -1))]) expect(pisable(b, en(q)), `${q}`).toBe(true);
    // y en el minimapa se ven sus bosques y su camino
    const zona = (q: number[]) => { const p = en(q); return zonaDelCampo(c, p.x, p.y); };
    expect(e.bosques.map(zona)).toEqual(e.bosques.map(() => ZONA.bosqueCerrado));
    expect(zona(e.caminos[0]!.puntos[3]!)).toBe(ZONA.camino);
  }, 30_000);

  test('la misma id da siempre la misma escena; con muchas, salen las tres', () => {
    expect(escenaDelCampamento('bandidos-7', 2)).toBe(escenaDelCampamento('bandidos-7', 2));
    expect(new Set(Array.from({ length: 30 }, (_, i) => escenaDelCampamento(`bandidos-${i}`, 2)!.nombre)).size).toBe(3);
    expect(escenaDelCampamento('bandidos-7', 3)).toBeNull();
  });

  test('la bandera: 30 s solos dentro ganan', () => {
    const b = nueva('paso'), lejos = grupo(b, 1);
    solo(b, 'paso', escena('paso').bandera!, [1]);
    Object.assign(lejos, enLa('paso', [-120, 120]), { mando: { humano: 'nadie' } });
    segundos(b, 29);
    expect(final(b)).toBeNull();
    segundos(b, 1.5);
    expect(final(b)).toEqual({ ganador: 'atacante', razon: 'bandera_base' });
  });

  test('la bandera: a los 3 s de tomarla salen todos, también los que guardan su sitio', () => {
    const b = nueva('paso'), g = grupo(b, 1);
    solo(b, 'paso', escena('paso').bandera!, [1]);
    segundos(b, 2.5);
    expect([g.vigia!.alerta, g.vigia!.guarda]).toEqual([false, 16]);
    segundos(b, 3.5);
    expect([g.vigia!.alerta, g.vigia!.guarda]).toEqual([true, undefined]);
  });

  test('los escondidos: no se ven ni se dejan atacar; al pisar la trampa, sí', () => {
    const b = nueva('emboscada'), [g2, g3] = [grupo(b, 2), grupo(b, 3)], a = solo(b, 'emboscada', [-10, 100], [1, 2, 3]);
    expect([escondido(g2), escondido(g3), escondido(grupo(b, 1))]).toEqual([true, true, false]);
    a.mando = { humano: 'yo' };
    expect(ordenar(b, 'yo', a.id, { atacar: g2.id })).toBe('no_existe');
    segundos(b, 4.5);
    expect([escondido(g2), escondido(g3)]).toEqual([true, true]);
    Object.assign(a, enLa('emboscada', [6, 0]));
    delete b.pelea;
    segundos(b, 4.5);
    expect([escondido(g2), escondido(g3), ordenar(b, 'yo', a.id, { atacar: g2.id })]).toEqual([false, false, null]);
  });

  test('los escondidos: si cae todo lo que se ve, saltan', () => {
    const b = nueva('emboscada'), [g1, g2] = [grupo(b, 1), grupo(b, 2)];
    solo(b, 'emboscada', [-10, 100], [1, 2, 3]);
    segundos(b, 2.5);
    expect(escondido(g2)).toBe(true);
    Object.assign(g1, { soldados: 0, estado: 'muerto' });
    segundos(b, 4.5);
    expect(escondido(g2)).toBe(false);
  });

  test('los carros: andan con su escolta, se paran contigo al lado y se toman', () => {
    const b = nueva('carros'), [c0, c1] = b.carros!, escolta = grupo(b, 3), antes = [c0!.x, c0!.y, escolta.x, escolta.y];
    solo(b, 'carros', escena('carros').placa, [1, 2, 3, 4]);
    segundos(b, 10);
    expect(Math.hypot(c0!.x - antes[0]!, c0!.y - antes[1]!)).toBeGreaterThan(8);
    expect(Math.hypot(escolta.x - antes[2]!, escolta.y - antes[3]!)).toBeGreaterThan(3);
    // a 10 m del segundo, sin nadie más: se para y es tuyo
    const a = tuyas(b)[0]!;
    b.bloques = b.bloques.filter((x) => x.lado === 'atacante' || x.id === 'bandidos-1');
    Object.assign(grupo(b, 1), enLa('carros', [-150, 150]), { mando: { humano: 'nadie' } });
    Object.assign(a, { x: c1!.x + 8, y: c1!.y });
    delete b.pelea;
    const quieto = [c1!.x, c1!.y];
    segundos(b, 2);
    expect([c1!.x, c1!.y]).toEqual(quieto);
    segundos(b, 30);
    expect(c1!.dueno).toBe('atacante');
  });

  test('los carros: 2 tomados ganan, 2 escapados pierden, y el resultado va sin ellos', () => {
    const toma = nueva('carros'), escapa = nueva('carros');
    toma.carros!.slice(0, 2).forEach((c) => (c.dueno = 'atacante'));
    expect(final(toma)).toEqual({ ganador: 'atacante', razon: 'carros_tomados' });
    escapa.carros!.slice(0, 2).forEach((c) => c.huye!.splice(0));
    paso(escapa, REGLAS.paso);
    expect(final(escapa)).toEqual({ ganador: 'defensor', razon: 'carros_escapados' });
    expect(repartoDeCarros(escapa, 'defensor')).toEqual([]);
  });
});

test('el nivel 3 y el saqueo de caravana de nivel 1 siguen con su plantilla', () => {
  const saqueo = ticketDe('saqueo-caravana'), c = saqueo.contextoEstrategico!.tipo;
  if (c.case === 'saqueoCaravana') c.value.nivel = 1;
  const de = (b: Batalla) => b.bloques.filter((x) => x.id.startsWith('bandidos-')).map((x) => [x.tropa.id, x.soldados, !!x.vigia]);
  expect(de(crearBatalla(ticketDe('campamento'), datos, SPAWNS, 600))).toEqual([1, 2, 3].map(() => ['milicia_lanceros', 20, false]));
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
