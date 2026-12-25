// Los campamentos de bandidos con escena (`src/batalla/campo/bandidos.ts`). El de nivel 1, «Los merodeadores»: sus tres grupos en su sitio
// del plano con un solo suministro de nadie, lo que no se pisa, cómo vigilan (`vigilar`, ia.ts) y sus consejos (`consejos.ts`). Las tres
// escenas del nivel 2: la bandera, los escondidos y los carros que huyen. Las dos del nivel 3: la alarma, los que oyen, la patrulla, los
// refuerzos, la ruta, la empalizada y el carro robado. Las dos del nivel 4: el caudillo, `sale`, `sigue`, el corral y las escuadras que
// caen en la roca. Las dos del nivel 5: las banderas de la fortaleza y sus muros, las hogueras, las oleadas, `puesto` y `forma`. El
// saqueo de caravana, con su plantilla de siempre.
import { describe, expect, test } from 'vitest';
import { alSeco, crearBatalla, datosDe, resultadoDe } from '../servidor-batalla/batalla';
import { create } from '@bufbuild/protobuf';
import { BattleServerAssignmentSchema, BattleTicketSchema, RazonVictoria } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { distancia, escondido, final, hombresDe, ladoTocado, ordenar, paso, pisable, repartoDeCarros, REGLAS, type Batalla, type Bloque } from '../servidor-batalla/reglas';
import { sueloDe } from '../servidor-batalla/solidos';
import type { BloqueVisto, Paso } from '../servidor-batalla/protocolo';
import { colocarBandidos, ESCENA_BANDIDOS_1 as E, escenaDeBandidos, escenaDelCampamento } from '../src/batalla/campo/bandidos';
import { ZONA, zonaDelCampo, type Spawns } from '../src/batalla/campo/generador';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { consejoDe, type Consejos } from '../src/batalla/consejos';
import { avisosDe, avisosDeBanderas, textoDelFin } from '../src/batalla/estado';
import { SUELO } from '../src/batalla/campo/pueblo';
import { heroe, MESAS, ticketDe } from './batalla/tickets';
import datosJson from './plaza/datos.json';

const datos = datosDe(datosJson as unknown as Parameters<typeof datosDe>[0]);
const SPAWNS: Spawns = { atacante: { x: -100, y: 60 }, defensor: { x: 100, y: -60 }, puntos: [], eje: { x: -0.857, y: 0.514 }, giro: 0, distancia: 117, radio: 25 };
const b1 = colocarBandidos(SPAWNS, E);
const redondo = (p: { x: number; y: number }) => [Math.round(p.x), Math.round(p.y)];
const grupo = (b: Batalla, n: number) => b.bloques.find((x) => x.id === `bandidos-${n}`)!;
/** Los hombres de una escuadra completa: los que lleva cada grupo de bandidos (Víctor, 2026-12-25). */
const completa = (id: string) => datos.tropas.find((t) => t.id === id)!.unidadesPorDefecto;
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
    expect(b.bloques.filter((x) => x.lado === 'defensor').map((x) => [x.id, x.tropa.id, x.soldados, ...redondo(x)])).toEqual(E.grupos.map((g, i) => [`bandidos-${i + 1}`, g.tropa, completa(g.tropa), ...redondo(b1.en(g.en))]));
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

/** Las mesas de las escenas del nivel `nivel` (`bandidos-<nivel>-<k>`): su escena, una batalla nueva, un punto del plano en el campo y lo que
 * queda de la batalla: tus escuadras, la primera en (u, v) del plano de la escena, y del defensor solo los grupos `quedan`. */
function enNivel(nivel: number) {
  const escena = (k: string) => escenaDeBandidos(ticketDe(`bandidos-${nivel}-${k}`))!;
  const nueva = (k: string) => crearBatalla(ticketDe(`bandidos-${nivel}-${k}`), datos, SPAWNS, 600);
  const enLa = (k: string, q: number[]) => colocarBandidos(SPAWNS, escena(k)).en(q);
  const solo = (b: Batalla, k: string, q: number[], quedan: number[]) => {
    const [a, otra] = tuyas(b);
    Object.assign(a!, enLa(k, q));
    Object.assign(otra!, enLa(k, escena(k).placa));
    b.bloques = b.bloques.filter((x) => x.lado === 'atacante' || quedan.some((n) => x.id === `bandidos-${n}`));
    delete b.pelea;
    return a!;
  };
  return { escena, nueva, enLa, solo };
}

describe('el nivel 2', () => {
  const { escena, nueva, enLa, solo } = enNivel(2);

  test.each(['emboscada', 'paso', 'carros'])('«%s»: sus grupos, y se pisa lo que hay que pisar', (k) => {
    const t = ticketDe(`bandidos-2-${k}`), e = escena(k), c = campoDelTicket(t), en = colocarBandidos(c.spawns!, e).en, b = Object.assign(crearBatalla(t, datos, c.spawns!, c.jugable), sueloDe(t, c));
    expect(b.bloques.filter((x) => x.lado === 'defensor').map((x) => [x.tropa.id, x.soldados])).toEqual(e.grupos.map((g) => [g.tropa, completa(g.tropa)]));
    for (const q of [...e.grupos.map((g) => g.en), ...(e.carros ?? []), ...(e.bandera ? [e.bandera] : []), ...e.caminos.flatMap((w) => w.puntos.slice(1, -1))]) expect(pisable(b, en(q)), `${q}`).toBe(true);
    // y en el minimapa se ven sus bosques y su camino
    const zona = (q: number[]) => { const p = en(q); return zonaDelCampo(c, p.x, p.y); };
    expect(e.bosques.map(zona)).toEqual(e.bosques.map(() => ZONA.bosqueCerrado));
    expect(zona(e.caminos[0]!.puntos[3]!)).toBe(ZONA.camino);
  }, 30_000);

  test('la misma id da siempre la misma escena; con muchas, salen las tres', () => {
    expect(escenaDelCampamento('bandidos-7', 2)).toBe(escenaDelCampamento('bandidos-7', 2));
    expect(new Set(Array.from({ length: 30 }, (_, i) => escenaDelCampamento(`bandidos-${i}`, 2)!.nombre)).size).toBe(3);
    expect(escenaDelCampamento('bandidos-7', 6)).toBeNull();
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

describe('el nivel 3', () => {
  const { escena, nueva, enLa, solo } = enNivel(3);

  test.each(['guarida', 'rescate'])('«%s»: sus grupos, y se pisa lo que hay que pisar; la empalizada, no', (k) => {
    const t = ticketDe(`bandidos-3-${k}`), e = escena(k), c = campoDelTicket(t), en = colocarBandidos(c.spawns!, e).en, b = Object.assign(crearBatalla(t, datos, c.spawns!, c.jugable), sueloDe(t, c));
    expect(b.bloques.filter((x) => x.lado === 'defensor').map((x) => [x.tropa.id, x.soldados])).toEqual(e.grupos.map((g) => [g.tropa, completa(g.tropa)]));
    for (const q of [...e.grupos.flatMap((g) => [g.en, ...(g.patrulla ?? []), ...(g.ruta ?? [])]), ...(e.carros ?? []), ...(e.casa ? [e.casa] : []), ...(e.bandera ? [e.bandera] : [])]) expect(pisable(b, en(q)), `${q}`).toBe(true);
    // shortcut: la rejilla marca cada tramo cada 0,5 m y en diagonal puede saltarse una celda (lo para `solidos`); basta con que se marque
    for (const [a, z] of e.empalizadas ?? []) expect([0.25, 0.5, 0.75].some((f) => !pisable(b, en([a![0]! + (z![0]! - a![0]!) * f, a![1]! + (z![1]! - a![1]!) * f]))), `${a}`).toBe(true);
  }, 30_000);

  test('el río del rescate: se cruza andando, solo por sus dos vados, y cada uno deja pasar al menos 12 m', () => {
    const t = ticketDe('bandidos-3-rescate'), e = escena('rescate'), c = campoDelTicket(t), en = colocarBandidos(c.spawns!, e).en, r = sueloDe(t, c).noSePisa, o = r.lado / 2;
    const { eje, ancho, vados } = e.rio!;
    /** El tramo del eje en `x` del plano: su punto y su dirección (unitaria). */
    const enEje = (x: number) => {
      const i = eje.findIndex((q) => q[0]! > x), [a, z] = [eje[i - 1]!, eje[i]!], l = Math.hypot(z[0]! - a[0]!, z[1]! - a[1]!), f = (x - a[0]!) / (z[0]! - a[0]!);
      return { y: a[1]! + (z[1]! - a[1]!) * f, u: [(z[0]! - a[0]!) / l, (z[1]! - a[1]!) / l] as const };
    };
    const celda = (p: { x: number; y: number }) => Math.floor((p.y + o) / r.celda) * r.n + Math.floor((p.x + o) / r.celda);
    const centro = (k: number) => ({ x: (k % r.n + 0.5) * r.celda - o, y: (Math.floor(k / r.n) + 0.5) * r.celda - o });
    /** ¿Se va de la placa al carro de celda pisable en celda pisable, dentro del campo, sin las de a menos de `tapar` m de los vados? */
    const llega = (tapar: number) => {
      const tapados = vados.map(([x]) => en([x!, enEje(x!).y])), L = c.jugable / 2;
      const vale = (k: number) => { const q = centro(k); return Math.abs(q.x) < L && Math.abs(q.y) < L && r.celdas[k] !== SUELO.noSePisa && tapados.every((v) => Math.hypot(q.x - v.x, q.y - v.y) >= tapar); };
      const meta = celda(en(e.carros![0]!)), visto = new Uint8Array(r.n * r.n), cola = [celda(en(e.placa))];
      for (let k = cola.pop(); k !== undefined; k = cola.pop()) {
        if (k === meta) return true;
        for (const v of [k - 1, k + 1, k - r.n, k + r.n]) if (v >= 0 && v < visto.length && !visto[v] && vale(v)) cola.push(v), (visto[v] = 1);
      }
      return false;
    };
    expect([llega(0), llega(25)]).toEqual([true, false]);
    // de orilla a orilla de cada vado, a ±6 m de su centro a lo largo del río
    for (const [x] of vados) {
      const { y, u } = enEje(x!);
      for (let s = -6; s <= 6; s += 1) for (let d = -ancho; d <= ancho; d += 1) expect(r.celdas[celda(en([x! + u[0] * s - u[1] * d, y + u[1] * s + u[0] * d]))], `${x} ${s} ${d}`).not.toBe(SUELO.noSePisa);
    }
  }, 30_000);

  test('la alarma: la da el primero que ve; el que oye sale sus segundos después, aunque no vea a nadie', () => {
    const b = nueva('guarida'), [g1, g3] = [grupo(b, 1), grupo(b, 3)];
    solo(b, 'guarida', [15, 35], [1, 3]);
    segundos(b, 2.5);
    expect([g1.vigia!.alerta, b.alarma !== undefined, g3.vigia!.alerta]).toEqual([true, true, false]);
    segundos(b, 3);
    expect(g3.vigia!.alerta).toBe(false);
    segundos(b, 4);
    expect(g3.vigia!.alerta).toBe(true);
  });

  test('la patrulla anda ida y vuelta por sus puntos sin alertarse', () => {
    const b = nueva('guarida'), g = grupo(b, 4), [ida, vuelta] = [enLa('guarida', [34, 40]), enLa('guarida', [60, -72])];
    solo(b, 'guarida', escena('guarida').placa, [4]);
    let [a, z] = [Infinity, Infinity];
    for (let s = 0; s < 300; s += 5) {
      segundos(b, 5);
      [a, z] = [Math.min(a, Math.hypot(g.x - ida.x, g.y - ida.y)), Math.min(z, Math.hypot(g.x - vuelta.x, g.y - vuelta.y))];
    }
    expect([a < 8, z < 8, g.vigia!.alerta]).toEqual([true, true, false]);
  }, 30_000);

  test('los refuerzos: escondidos aunque caigan los demás, sin acabar la batalla; llegan a los 45 y a los 60 s de la alarma', () => {
    const b = nueva('rescate'), a = solo(b, 'rescate', [9, -30], [1, 2, 3, 4]), [g1, g2, g3, g4] = [1, 2, 3, 4].map((n) => grupo(b, n));
    a.mando = { humano: 'yo' };
    expect([escondido(g3!), escondido(g4!), ordenar(b, 'yo', a.id, { atacar: g3!.id })]).toEqual([true, true, 'no_existe']);
    segundos(b, 2.5);
    const alarma = b.alarma!;
    [g1, g2].forEach((g) => Object.assign(g!, { soldados: 0, estado: 'muerto' }));
    segundos(b, 6);
    expect([escondido(g3!), final(b)]).toEqual([true, null]);
    segundos(b, alarma + 44 - b.t);
    expect(escondido(g3!)).toBe(true);
    segundos(b, 4);
    expect([escondido(g3!), escondido(g4!)]).toEqual([false, true]);
    segundos(b, alarma + 63 - b.t);
    expect(escondido(g4!)).toBe(false);
  }, 30_000);

  test('la ruta: ya alertado, corre por ella; con alguien a menos de 28 m, va a por él', () => {
    const b = nueva('rescate'), g = grupo(b, 4), a = solo(b, 'rescate', escena('rescate').placa, [4]);
    Object.assign(g.vigia!, { alerta: true, oculto: undefined });
    segundos(b, 2.5);
    expect(g.orden).toEqual({ mover: enLa('rescate', [96, 24]), correr: true });
    Object.assign(a, { x: g.x + 15, y: g.y });
    delete b.pelea;
    segundos(b, 2);
    expect(['atacar' in g.orden, g.vigia!.ruta]).toEqual([true, undefined]);
  });

  test('el carro robado: quieto con ellos; tomado, vuelve solo hacia casa; en casa, ganas', () => {
    const b = nueva('rescate'), c = b.carros![0]!, a = solo(b, 'rescate', escena('rescate').placa, [3]), casa = enLa('rescate', escena('rescate').casa!);
    // el que queda, quieto y lejos: que no acabe la batalla
    grupo(b, 3).mando = { humano: 'nadie' };
    expect([c.de, c.dueno]).toEqual(['atacante', 'defensor']);
    const antes = [c.x, c.y];
    segundos(b, 5);
    expect([c.x, c.y]).toEqual(antes);
    Object.assign(a, { x: c.x + 8, y: c.y });
    delete b.pelea;
    segundos(b, 31);
    expect(c.dueno).toBe('atacante');
    Object.assign(a, enLa('rescate', escena('rescate').placa));
    delete b.pelea;
    const lejos = Math.hypot(c.x - casa.x, c.y - casa.y);
    segundos(b, 10);
    expect(lejos - Math.hypot(c.x - casa.x, c.y - casa.y)).toBeGreaterThan(5);
    expect(final(b)).toBeNull();
    c.huye!.splice(0);
    paso(b, REGLAS.paso);
    expect([c.asegurado, final(b)]).toEqual(['atacante', { ganador: 'atacante', razon: 'carros_tomados' }]);
  }, 30_000);

  test('un grupo que cae donde no se pisa se acerca al centro del plano', () => {
    const b = nueva('rescate'), g = grupo(b, 3), c = b.centro!, n = 60, celdas = new Uint8Array(n * n);
    for (let k = 0; k < n * n; k++) if (Math.hypot((k % n + 0.5) * 10 - 300 - c.x, (Math.floor(k / n) + 0.5) * 10 - 300 - c.y) > 150) celdas[k] = SUELO.noSePisa;
    b.noSePisa = { lado: 600, celda: 10, n, celdas };
    expect(pisable(b, g)).toBe(false);
    alSeco(b, SPAWNS);
    expect([pisable(b, g), g.vigia!.puesto]).toEqual([true, { x: g.x, y: g.y }]);
  });

  test('el aviso de los que salen de donde no se veían, una vez; y el fin del rescate', () => {
    const e = (id: string) => ({ id, lado: 'defensor', estado: 'firme' }) as BloqueVisto;
    expect(avisosDe([e('a')], [e('a'), e('b'), e('c')], 'atacante', '¡Emboscada!')).toEqual(['¡Emboscada!']);
    expect(avisosDe([], [e('a')], 'atacante', '¡Emboscada!')).toEqual([]);
    expect(textoDelFin({ ganador: 'atacante', razon: 'carros_tomados', carros: [], escuadras: [] } as never, 'atacante', true).detalle).toBe('El carro está a salvo.');
  });
});

describe('el nivel 4', () => {
  const { escena, nueva, enLa, solo } = enNivel(4);
  const conSuelo = (t: ReturnType<typeof ticketDe>) => { const c = campoDelTicket(t); return Object.assign(crearBatalla(t, datos, c.spawns!, c.jugable), sueloDe(t, c), { spawns: c.spawns! }); };

  test.each(['caudillo', 'campamento'])('«%s»: sus grupos, y se pisa lo que hay que pisar; el corral, no', (k) => {
    const t = ticketDe(`bandidos-4-${k}`), e = escena(k), c = campoDelTicket(t), b = Object.assign(crearBatalla(t, datos, c.spawns!, c.jugable), sueloDe(t, c)), en = colocarBandidos(c.spawns!, e).en;
    expect(b.bloques.filter((x) => x.lado === 'defensor').map((x) => [x.tropa.id, x.soldados])).toEqual(e.grupos.map((g) => [g.tropa, completa(g.tropa)]));
    for (const q of [...e.grupos.flatMap((g) => [g.en, ...(g.ruta ?? [])]), ...(e.suministros ?? [])]) expect(pisable(b, en(q)), `${q}`).toBe(true);
    for (const s of colocarBandidos(c.spawns!, e).corral) expect([0.25, 0.5, 0.75].some((f) => !pisable(b, { x: s.a.x + (s.b.x - s.a.x) * f, y: s.a.y + (s.b.y - s.a.y) * f }))).toBe(true);
    expect(colocarBandidos(c.spawns!, e).corral.length).toBe(e.corral ? 13 : 0);
  }, 30_000);

  test('si la escuadra del caudillo huye, ganas; al motor, como objetivos capturados', () => {
    const b = nueva('caudillo'), g = grupo(b, 3);
    expect([g.heroe, g.nombre, final(b)]).toEqual(['caudillo', 'El caudillo', null]);
    g.estado = 'desbandada';
    expect(final(b)).toEqual({ ganador: 'atacante', razon: 'caudillo' });
    expect(resultadoDe(ticketDe('bandidos-4-caudillo'), create(BattleServerAssignmentSchema, { intentoAsignacionId: 'i' }), [], 'atacante', 'caudillo', [], 0, 1, 'v', []).razon).toBe(RazonVictoria.OBJETIVOS_CAPTURADOS);
    expect(textoDelFin({ ganador: 'atacante', razon: 'caudillo', carros: [], escuadras: [] } as never, 'atacante').detalle).toBe('El caudillo ha huido.');
  });

  test('`sale`: a sus segundos sale andando hacia ti; a menos de 40 m, corriendo', () => {
    const b = nueva('caudillo'), g = grupo(b, 1), a = solo(b, 'caudillo', escena('caudillo').placa, [1]);
    b.bloques = b.bloques.filter((x) => x === a || x === g);
    segundos(b, 14);
    expect(g.vigia!.alerta).toBe(false);
    segundos(b, 5);
    expect([g.vigia!.alerta, g.orden]).toEqual([true, { atacar: a.id, correr: false }]);
    Object.assign(a, { x: g.x + 30, y: g.y });
    delete b.pelea;
    segundos(b, 2);
    expect(g.orden).toEqual({ atacar: a.id, correr: true });
  });

  test('`sigue`: va 40 m detrás del suyo mientras no tenga a nadie a 30 m; luego, a por el más cercano', () => {
    const b = nueva('caudillo'), [g1, g3] = [grupo(b, 1), grupo(b, 3)], a = solo(b, 'caudillo', escena('caudillo').placa, [1, 3]), h = b.huida.defensor;
    segundos(b, 19);
    const m = (g3.orden as { mover: { x: number; y: number } }).mover;
    expect(Math.hypot(m.x - g1.x - h.x * 40, m.y - g1.y - h.y * 40)).toBeLessThan(5);
    Object.assign(a, { x: g1.x - h.x * 20, y: g1.y - h.y * 20 });
    delete b.pelea;
    segundos(b, 2);
    expect('atacar' in g3.orden).toBe(true);
  });

  test('`ruta` con `sale`: corre por ella; alertado antes de tiempo, la pierde', () => {
    const b = nueva('caudillo'), [g4, g5] = [grupo(b, 4), grupo(b, 5)];
    solo(b, 'caudillo', escena('caudillo').placa, [4, 5]);
    g5.soldados--;
    segundos(b, 2.5);
    expect([g5.vigia!.alerta, g5.vigia!.ruta, g4.vigia!.alerta]).toEqual([true, undefined, false]);
    segundos(b, 10);
    expect(g4.orden).toEqual({ mover: enLa('caudillo', [-168, -40]), correr: true });
  });

  test('alertado el caudillo, los que guardan dejan de guardar y salen; él no', () => {
    const b = nueva('campamento'), [g1, g3] = [grupo(b, 1), grupo(b, 3)];
    solo(b, 'campamento', escena('campamento').placa, [1, 2, 3]);
    segundos(b, 2.5);
    expect([g1.vigia!.alerta, g1.vigia!.guarda]).toEqual([false, 24]);
    g3.vigia!.alerta = true;
    segundos(b, 2);
    expect([g1.vigia!.alerta, g1.vigia!.guarda, g3.vigia!.guarda]).toEqual([true, undefined, 24]);
  });

  test('los jinetes salen del corral por su abertura', () => {
    const b = conSuelo(ticketDe('bandidos-4-campamento')), g = grupo(b, 4), e = escena('campamento'), [cx, cy, r] = e.corral!, centro = colocarBandidos(b.spawns, e).en([cx!, cy!]);
    solo(b, 'campamento', e.placa, [4]);
    b.alarma = 0;
    segundos(b, 40);
    expect(Math.hypot(g.x - centro.x, g.y - centro.y)).toBeGreaterThan(r! + 5);
    expect(hombresDe(g).every((p) => pisable(b, p))).toBe(true);
  }, 30_000);

  test('con tres héroes, ninguna escuadra empieza en la roca', () => {
    const tres = ['yo', 'h2', 'h3'].map((id) => heroe(id, id, 'lanza_escudo_redondo', [['lanceros_mimbre', 25], ['lanceros_mimbre', 25], ['arqueros', 20]]));
    const t = create(BattleTicketSchema, { battleId: 'mesa', ticketRevision: 1, atacante: { participantes: tres }, defensor: {}, contextoEstrategico: { tipo: MESAS['bandidos-4-caudillo']!.contexto }, reglas: { duracionMaximaSegundos: 1800 } });
    const b = conSuelo(t);
    alSeco(b, b.spawns);
    const tuyas = b.bloques.filter((x) => x.lado === 'atacante');
    expect(tuyas.length).toBe(9);
    expect(tuyas.flatMap(hombresDe).filter((p) => !pisable(b, p)).length).toBe(0);
  }, 30_000);
});

describe('el nivel 5', () => {
  const { escena, nueva, enLa, solo } = enNivel(5);
  const conSuelo = (t: ReturnType<typeof ticketDe>) => { const c = campoDelTicket(t); return Object.assign(crearBatalla(t, datos, c.spawns!, c.jugable), sueloDe(t, c), { spawns: c.spawns! }); };
  const suyos = (b: Batalla) => b.bloques.filter((x) => x.lado === 'defensor').length;
  const bandera = (b: Batalla, id: string) => b.banderas!.find((f) => f.id === id)!;

  test.each(['fortaleza', 'hogueras'])('«%s»: sus grupos, dos héroes, y se pisa lo que hay que pisar; los muros, no', (k) => {
    const t = ticketDe(`bandidos-5-${k}`), e = escena(k), b = conSuelo(t), en = colocarBandidos(b.spawns, e).en;
    expect(b.bloques.filter((x) => x.lado === 'defensor').map((x) => [x.tropa.id, x.soldados])).toEqual(e.grupos.map((g) => [g.tropa, completa(g.tropa)]));
    expect([tuyas(b).length, b.oleada!.reserva.length]).toEqual([6, e.oleada!.max]);
    for (const q of [...e.grupos.map((g) => g.en), ...(e.banderas ?? []).map(([, x, y]) => [x, y]), ...(e.hogueras ?? []).flatMap((h) => [h.en, h.sale]), ...(e.oleada!.sale ? [e.oleada!.sale] : [])]) expect(pisable(b, en(q)), `${q}`).toBe(true);
    for (const [a, z] of e.muros ?? []) expect([0.25, 0.5, 0.75].some((f) => !pisable(b, en([a![0]! + (z![0]! - a![0]!) * f, a![1]! + (z![1]! - a![1]!) * f]))), `${a}`).toBe(true);
  }, 30_000);

  test('la fortaleza: a la de dentro se entra andando por la puerta y por cada una de las dos brechas, y por nada más', () => {
    const t = ticketDe('bandidos-5-fortaleza'), e = escena('fortaleza'), c = campoDelTicket(t), en = colocarBandidos(c.spawns!, e).en, r = sueloDe(t, c).noSePisa, o = r.lado / 2, L = c.jugable / 2;
    const celda = (p: { x: number; y: number }) => Math.floor((p.y + o) / r.celda) * r.n + Math.floor((p.x + o) / r.celda);
    const centro = (k: number) => ({ x: (k % r.n + 0.5) * r.celda - o, y: (Math.floor(k / r.n) + 0.5) * r.celda - o });
    const huecos = [[[-10, -4], [10, -4]], [[68, -59], [67, -76]], [[-46, -99], [-58, -87]]].map((h) => h.map(en));
    const aTramo = (p: { x: number; y: number }, [a, z]: { x: number; y: number }[]) => {
      const dx = z!.x - a!.x, dy = z!.y - a!.y, f = Math.max(0, Math.min(1, ((p.x - a!.x) * dx + (p.y - a!.y) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(a!.x + dx * f - p.x, a!.y + dy * f - p.y);
    };
    /** ¿Se va de la placa a la bandera de dentro con solo esos huecos abiertos? */
    const llega = (abiertos: number[]) => {
      const vale = (k: number) => { const q = centro(k); return Math.abs(q.x) < L && Math.abs(q.y) < L && r.celdas[k] !== SUELO.noSePisa && huecos.every((h, i) => abiertos.includes(i) || aTramo(q, h) > 3); };
      const meta = celda(en([0, -62])), visto = new Uint8Array(r.n * r.n), cola = [celda(en(e.placa))];
      for (let k = cola.pop(); k !== undefined; k = cola.pop()) {
        if (k === meta) return true;
        for (const v of [k - 1, k + 1, k - r.n, k + r.n]) if (v >= 0 && v < visto.length && !visto[v] && vale(v)) cola.push(v), (visto[v] = 1);
      }
      return false;
    };
    expect([llega([]), llega([0]), llega([1]), llega([2])]).toEqual([false, true, true, true]);
  }, 30_000);

  test('la de dentro no se toma mientras tengan alguna de las de fuera; con las tres, ganas', () => {
    const b = nueva('fortaleza'), [A, B, C] = ['A', 'B', 'C'].map((l) => bandera(b, `defensor-${l}`));
    expect([C!.base, C!.bloqueada, C!.toma, A!.base]).toEqual([true, true, undefined, false]);
    solo(b, 'fortaleza', [0, -62], [1]);
    Object.assign(grupo(b, 1), enLa('fortaleza', [150, 150]), { mando: { humano: 'nadie' } });
    delete b.oleada;
    segundos(b, 5);
    A!.dueno = 'atacante';
    segundos(b, 5);
    expect([C!.bloqueada, C!.progreso]).toEqual([true, 0]);
    B!.dueno = 'atacante';
    segundos(b, 30);
    expect([C!.dueno, final(b)]).toEqual(['defensor', null]);
    segundos(b, 31);
    expect([C!.dueno, final(b)]).toEqual(['atacante', { ganador: 'atacante', razon: 'bandera_base' }]);
  });

  test('las oleadas de la fortaleza: a los 30 s de la alarma, una cada 60 s, andando; ninguna sin las de fuera, y hasta 4', () => {
    const b = nueva('fortaleza'), e = escena('fortaleza');
    solo(b, 'fortaleza', e.placa, []);
    b.alarma = 0;
    segundos(b, 29);
    expect(suyos(b)).toBe(0);
    segundos(b, 4);
    const o = b.bloques.at(-1)!;
    expect([suyos(b), o.tropa.id, o.soldados, redondo(o.vigia!.puesto), o.vigia!.alerta]).toEqual([1, 'milicia_lanceros', completa('milicia_lanceros'), redondo(enLa('fortaleza', e.oleada!.sale!)), true]);
    expect(o.orden).toMatchObject({ correr: false });
    segundos(b, 60);
    expect(suyos(b)).toBe(2);
    bandera(b, 'defensor-A').dueno = bandera(b, 'defensor-B').dueno = 'atacante';
    segundos(b, 120);
    expect(suyos(b)).toBe(2);
    bandera(b, 'defensor-B').dueno = 'defensor';
    segundos(b, 300);
    expect(suyos(b)).toBe(4);
  });

  test('las oleadas de las hogueras: una por cada encendida, desde la suya', () => {
    const b = nueva('hogueras'), e = escena('hogueras');
    solo(b, 'hogueras', e.placa, []);
    b.alarma = 0;
    segundos(b, 33);
    expect(suyos(b)).toBe(3);
    bandera(b, 'hoguera-1').dueno = 'atacante';
    segundos(b, 60);
    expect([suyos(b), b.bloques.slice(-2).map((x) => redondo(x.vigia!.puesto))]).toEqual([5, [redondo(enLa('hogueras', e.hogueras![1]!.sale)), redondo(enLa('hogueras', e.hogueras![2]!.sale))]]);
  });

  test('el que guarda una bandera: va a por quien tiene a menos de 45 m y si no, vuelve a ella; perdida, a por el más cercano', () => {
    const b = nueva('fortaleza'), g = grupo(b, 1), a = solo(b, 'fortaleza', [-100, 50], [1]), v = g.vigia!;
    v.alerta = true;
    Object.assign(a, { x: g.x + 30, y: g.y });
    delete b.pelea;
    segundos(b, 2);
    expect(g.orden).toMatchObject({ atacar: a.id });
    Object.assign(g, { x: v.puesto.x + 10, y: v.puesto.y });
    Object.assign(a, { x: v.puesto.x + 70, y: v.puesto.y });
    delete b.pelea;
    segundos(b, 2);
    expect(g.orden).toEqual({ mover: v.puesto, rumbo: v.rumbo });
    bandera(b, 'defensor-A').dueno = 'atacante';
    segundos(b, 2);
    expect(g.orden).toMatchObject({ atacar: a.id });
  });

  test('la hoguera se apaga en 15 s y no se vuelve a encender; con las tres apagadas, ganas', () => {
    const b = nueva('hogueras'), e = escena('hogueras'), h = bandera(b, 'hoguera-1'), a = solo(b, 'hogueras', e.hogueras![0]!.en, [7]), c = grupo(b, 7);
    c.mando = { humano: 'nadie' };
    delete b.oleada;
    segundos(b, 14);
    expect(h.dueno).toBe('defensor');
    segundos(b, 1.5);
    expect(h.dueno).toBe('atacante');
    Object.assign(a, enLa('hogueras', e.placa));
    Object.assign(c, enLa('hogueras', e.hogueras![0]!.en));
    delete b.pelea;
    segundos(b, 20);
    expect([h.dueno, final(b)]).toEqual(['atacante', null]);
    bandera(b, 'hoguera-2').dueno = bandera(b, 'hoguera-3').dueno = 'atacante';
    expect(final(b)).toEqual({ ganador: 'atacante', razon: 'hogueras' });
    expect(resultadoDe(ticketDe('bandidos-5-hogueras'), create(BattleServerAssignmentSchema, { intentoAsignacionId: 'i' }), [], 'atacante', 'hogueras', [], 0, 1, 'v', []).razon).toBe(RazonVictoria.OBJETIVOS_CAPTURADOS);
    expect(textoDelFin({ ganador: 'atacante', razon: 'hogueras', carros: [], escuadras: [] } as never, 'atacante').detalle).toBe('Has apagado las tres hogueras.');
  });

  test('en las hogueras, que huya el caudillo no gana la batalla', () => {
    const b = nueva('hogueras'), c = grupo(b, 7);
    expect([c.heroe, c.nombre, b.caudillo]).toEqual(['caudillo', 'El caudillo', undefined]);
    c.estado = 'desbandada';
    expect(final(b)).toBeNull();
  });

  test('`forma`: los del muro de escudos se quedan en él aunque nadie les tire', () => {
    const b = nueva('fortaleza'), g = grupo(b, 3);
    expect([g.formacion, grupo(b, 4).formacion]).toEqual(['muro_escudos', 'muro_escudos']);
    solo(b, 'fortaleza', [0, 10], [3]);
    g.vigia!.alerta = true;
    segundos(b, 6);
    expect(g.formacion).toBe('muro_escudos');
  });

  test('los avisos: cada hoguera apagada, con las que quedan; y cada oleada, como refuerzos', () => {
    const h = (id: string, dueno: 'atacante' | 'defensor') => ({ id, x: 0, y: 0, radio: 20, de: 'defensor', base: false, bloqueada: false, hoguera: true, dueno, progreso: 0, tomando: null, disputado: false }) as const;
    expect(avisosDeBanderas([h('hoguera-1', 'defensor'), h('hoguera-2', 'defensor')], [h('hoguera-1', 'atacante'), h('hoguera-2', 'defensor')], 'atacante')).toEqual(['Has apagado una hoguera. Queda una.']);
    const v = (id: string, lado: 'atacante' | 'defensor') => ({ id, lado, x: 0, y: 0, estado: 'firme' }) as BloqueVisto;
    expect(avisosDe([v('yo-1', 'atacante'), v('bandidos-1', 'defensor')], [v('yo-1', 'atacante'), v('bandidos-1', 'defensor'), v('bandidos-8', 'defensor')], 'atacante', 'Les llegan refuerzos.')).toEqual(['Les llegan refuerzos.']);
  });
});

test('el saqueo de caravana sigue con su plantilla', () => {
  const saqueo = ticketDe('saqueo-caravana'), c = saqueo.contextoEstrategico!.tipo;
  if (c.case === 'saqueoCaravana') c.value.nivel = 1;
  const de = (b: Batalla) => b.bloques.filter((x) => x.id.startsWith('bandidos-')).map((x) => [x.tropa.id, x.soldados, !!x.vigia]);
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
