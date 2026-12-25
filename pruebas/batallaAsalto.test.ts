// La máquina que ataca (docs/Batallas_Por_Individuos.md, «La máquina que ataca»): en una batalla con muro, el atacante de la IA reparte escalas
// y torres; lo que las batallas enteras entre máquinas no enseñan: no le quita a un humano el juego al que va, lleva el suyo al tramo con menos
// defensores y su caballería espera fuera hasta que haya una puerta abierta.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { heroe, MESAS } from './batalla/tickets';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { sueloDe } from '../servidor-batalla/solidos';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { cogerEscala, ponerMuro } from '../servidor-batalla/muro';
import { pensarIa } from '../servidor-batalla/ia';
import { cabezaDe, pieDe, pisaEn, sitioDeEscala } from '../servidor-batalla/escalas';
import { paso, pisable, REGLAS, type Batalla, type Bloque } from '../servidor-batalla/reglas';
import { SUELO } from '../src/batalla/campo/pueblo';
import datosJson from './plaza/datos.json';

type P = { x: number; y: number };
const datos = datosDe(datosJson as never);
const lejos = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);

/** El fuerte ya empezado; el atacante, de la IA (menos la escuadra `humana`, si se da); el defensor, a mano y quieto. */
function fuerte(at: [string, number][], de: [string, number][], humana?: number): Batalla {
  const t = create(BattleTicketSchema, { battleId: 'asalto', ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 },
    atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', at)] }, defensor: { participantes: [heroe('d1', 'D1', 'espada_escudo_mediano', de)] },
    contextoEstrategico: { tipo: MESAS.fuerte!.contexto } });
  const c = campoDelTicket(t), s = sueloDe(t, c), b = crearBatalla(t, datos, c.spawns!, c.jugable);
  b.noSePisa = s.noSePisa;
  b.solidos = s.solidos;
  alSeco(b, c.spawns!);
  ponerMuro(b, c.spawns!, 2);
  b.bloques.forEach((x, k) => (x.mando = x.lado === 'atacante' && k !== humana ? { ia: x.lado } : ({ humano: 'yo' } as never)));
  return b;
}
const de = (b: Batalla, lado: string, n = 0) => b.bloques.filter((x) => x.lado === lado)[n]!;
const correr = (b: Batalla, s: number, cada?: () => boolean | void) => { for (let i = 0; i < s / REGLAS.paso; i++) { paso(b, REGLAS.paso); if (cada?.()) return; } };

describe('la máquina que ataca', { timeout: 300_000 }, () => {
  test('no le quita a un humano el juego de escalas al que va: coge otro', () => {
    const b = fuerte([['milicia_lanceros', 25], ['milicia_lanceros', 25], ['milicia_lanceros', 25], ['milicia_lanceros', 25]], [['milicia_lanceros', 25]], 0);
    const h = de(b, 'atacante', 0), e = b.escalas![0]!;
    expect(cogerEscala(b, 'yo', h.id, e.id)).toBeNull();
    correr(b, 6);
    expect(e.cogiendo ?? e.lleva).toBe(h.id);
    const ia = b.bloques.filter((x) => x.lado === 'atacante' && x !== h).map((x) => x.id);
    expect(b.escalas!.some((x) => x !== e && ia.includes((x.cogiendo ?? x.lleva)!))).toBe(true);
  });

  test('lleva su juego al tramo con menos defensores, no al más cercano si está lleno', () => {
    const b = fuerte([['milicia_lanceros', 25], ['milicia_lanceros', 25], ['milicia_lanceros', 25]], [['milicia_lanceros', 25], ['milicia_lanceros', 25]]);
    // una escuadra de la IA coge un juego (otra, la torre; la tercera, a la puerta) y, antes de que elija, el defensor llena lo alto del muro más
    // cercano a ella
    correr(b, 120, () => b.escalas!.some((e) => e.estado === 'llevada'));
    const e = b.escalas!.find((x) => x.estado === 'llevada')!;
    expect(e).toBeDefined();
    const a = b.bloques.find((x) => x.id === e.lleva)!;
    const cercano = b.pisos!.muros.filter((m) => m.fuera).reduce((m, x) => (lejos(a, x) < lejos(a, m) ? x : m));
    for (const [k, d] of b.bloques.filter((x) => x.lado === 'defensor').entries())
      Object.assign(d, { x: cercano.x + k * 4, y: cercano.y, piso: 2, orden: { quieto: true }, cola: [], hombres: undefined, rastro: undefined, ruta: undefined });
    Object.assign(e, { sitio: undefined });
    correr(b, 4, () => !!e.sitio);
    expect(e.sitio).toBeDefined();
    expect(lejos(pieDe(e.sitio!), cercano)).toBeGreaterThan(20);
  });

  test('la escuadra que apoya su escala sube por ella: no se queda a medias a 6 m de la cabeza', () => {
    // la máquina solo coge un juego si le queda otra escuadra: la segunda va a la puerta
    const b = fuerte([['milicia_lanceros', 25], ['milicia_lanceros', 25]], [['milicia_lanceros', 25]]);
    // un solo juego y sin torre
    b.torres = [];
    b.escalas!.length = 1;
    let lleva: string | undefined;
    correr(b, 900, () => {
      lleva = b.escalas![0]!.lleva ?? lleva;
      return b.escalas![0]!.estado === 'puesta';
    });
    expect(b.escalas![0]!.estado).toBe('puesta');
    const a = b.bloques.find((x) => x.id === lleva)!;
    correr(b, 40, () => a.piso === 2);
    expect(a.piso).toBe(2);
  });

  test('en una subida del muro, la que iba a una puerta sigue a ella y la que iba a una escala sigue a la escala', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor'), q = b.pisos!;
    Object.assign(d, { x: b.jugable / 2 - 15, y: b.jugable / 2 - 15 });
    // una escala apoyada a entre 20 y 60 m de una subida del muro
    const s = q.subidas[0]!, m = q.muros.filter((x) => x.fuera && lejos(x, s) > 20 && lejos(x, s) < 60).find((x) => sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), x, [])?.vale)!;
    const c = sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), m, [])!.c, e = b.escalas![0]!;
    Object.assign(e, { estado: 'puesta', lado: 'atacante', sitio: c });
    const meta = (piso: number) => {
      Object.assign(a, { x: s.x, y: s.y, piso });
      b.iaEn = 0;
      pensarIa(b, 0);
      return (a.orden as { mover: P }).mover;
    };
    // la que iba desde abajo a la escala sigue yendo al pisar una subida de camino
    expect(lejos(meta(1), cabezaDe(c))).toBeLessThan(1);
    expect(lejos(meta(3), cabezaDe(c))).toBeLessThan(1);
    // quien está arriba va a un torreón; al pisar la subida, o el suelo de camino, sigue yendo
    const torreon = meta(2);
    expect(b.puertas!.some((p) => lejos(torreon, p.torreon) < 1)).toBe(true);
    for (const piso of [3, 1]) expect(lejos(meta(piso), torreon)).toBeLessThan(1);
    // sin torreón que tomar, la que ya subió no vuelve a la escala: si no, subía y bajaba sin fin
    for (const p of b.puertas!) p.rota = true;
    for (const piso of [3, 1]) {
      a.orden = { quieto: true };
      meta(piso);
      expect('mover' in a.orden && lejos((a.orden as { mover: P }).mover, cabezaDe(c)) < 1).toBe(false);
    }
  });

  test('el atacante no cambia de escuadra una escala porque otra quede más cerca de camino', () => {
    const b = fuerte([['milicia_lanceros', 25], ['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), q = b.pisos!;
    Object.assign(de(b, 'defensor'), { x: b.jugable / 2 - 15, y: b.jugable / 2 - 15 });
    const m = q.muros.filter((x) => x.fuera).find((x) => sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), x, [])?.vale)!;
    const c = sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), m, [])!.c;
    [b.torres, b.escalas!.length] = [[], 1];
    Object.assign(b.escalas![0]!, { estado: 'puesta', lado: 'atacante', sitio: c });
    const suyos = b.bloques.filter((x) => x.lado === 'atacante'), pie = pieDe(c);
    const [uno, dos] = suyos as [Bloque, Bloque];
    const sube = () => {
      b.iaEn = 0;
      pensarIa(b, 0);
      return suyos.filter((x) => 'mover' in x.orden && lejos(x.orden.mover, cabezaDe(c)) < 1).map((x) => x.id);
    };
    Object.assign(uno, { x: pie.x + 20, y: pie.y });
    Object.assign(dos, { x: pie.x + 40, y: pie.y });
    expect(sube()).toEqual([uno.id]);
    Object.assign(uno, { x: pie.x + 50 });
    expect(sube()).toEqual([uno.id]);
  });

  test('el defensor no cambia de escuadra un sitio porque otra quede más cerca de camino', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25], ['milicia_lanceros', 25], ['milicia_lanceros', 25], ['milicia_lanceros', 25]]), q = b.pisos!;
    const suyos = b.bloques.filter((x) => x.lado === 'defensor');
    for (const x of b.bloques) x.mando = x.lado === 'defensor' ? { ia: x.lado } : ({ humano: 'yo' } as never);
    Object.assign(de(b, 'atacante'), { x: b.jugable / 2 - 15, y: b.jugable / 2 - 15 });
    const m = q.muros.filter((x) => x.fuera).find((x) => sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), x, [])?.vale)!;
    const c = sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), m, [])!.c;
    Object.assign(b.escalas![0]!, { estado: 'puesta', lado: 'atacante', sitio: c });
    const enLaEscala = () => {
      b.iaEn = 0;
      pensarIa(b, 0);
      return suyos.find((x) => 'mover' in x.orden && lejos(x.orden.mover, cabezaDe(c)) < 1)!;
    };
    const a = enLaEscala();
    expect(a).toBeDefined();
    // va de camino a la escalera y se aleja en planta: otra queda más cerca de la cabeza
    Object.assign(a, { x: c.x + 200, y: c.y });
    expect(enLaEscala().id).toBe(a.id);
  });

  test('su caballería espera fuera, junto a su bandera, mientras no haya una puerta abierta', () => {
    const b = fuerte([['milicia_lanceros', 25], ['exploradores_caballo', 10]], [['milicia_lanceros', 25]]);
    const c = b.bloques.find((x) => x.lado === 'atacante' && x.tropa.id === 'exploradores_caballo') as Bloque, base = b.banderas!.find((f) => f.de === 'atacante')!;
    correr(b, 60);
    expect(b.puertas!.some((p) => p.fuera && (p.abierta || p.rota))).toBe(false);
    expect(lejos(c, base)).toBeLessThan(REGLAS.guardia.radio + 10);
  });

  test('los arqueros que cubren el asalto van a donde se pisa, aunque haya una casa en la recta al muro', () => {
    const b = fuerte([['arqueros', 20], ['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), q = b.pisos!, a = de(b, 'atacante');
    const m = q.muros.filter((x) => x.fuera).find((x) => sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), x, [])?.vale)!;
    const e = Object.assign(b.escalas![0]!, { estado: 'llevada', lleva: de(b, 'atacante', 1).id, sitio: sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), m, [])!.c });
    b.torres = [];
    b.escalas = [e];
    // a 120 m del tramo, y nadie a tiro
    const pie = pieDe(e.sitio), g = Math.atan2(pie.y - e.sitio.y, pie.x - e.sitio.x);
    Object.assign(a, { x: e.sitio.x + Math.cos(g) * 120, y: e.sitio.y + Math.sin(g) * 120, hombres: undefined });
    const manda = () => { b.iaEn = 0; pensarIa(b, REGLAS.paso); return (a.orden as { mover: P }).mover; };
    const recto = manda();
    // una casa de 12 m donde iban a ponerse
    const r = (b.noSePisa = { ...b.noSePisa!, celdas: b.noSePisa!.celdas.slice() });
    for (let j = 0; j < r.n; j++) for (let i = 0; i < r.n; i++) if (Math.max(Math.abs((i + 0.5) * r.celda - r.lado / 2 - recto.x), Math.abs((j + 0.5) * r.celda - r.lado / 2 - recto.y)) < 6) r.celdas[j * r.n + i] = SUELO.noSePisa;
    expect(pisable(b, recto)).toBe(false);
    const otro = manda();
    expect(pisable(b, otro)).toBe(true);
    expect(lejos(otro, e.sitio)).toBeCloseTo(lejos(recto, e.sitio), 1);
  });
});
