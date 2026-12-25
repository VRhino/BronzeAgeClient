// Las batallas en el muro del fuerte (docs/Batallas_Por_Individuos.md, «El muro»): cada uno en su piso, el suelo o lo alto del muro; se forma
// y se pelea arriba; nadie pega a otro piso, tampoco bajo un torreón; el tiro desde arriba llega más lejos y el pretil para la mitad de lo que
// sube (no al de una subida); las puertas se rompen, se toman con su torreón y no se cierran con alguien en la boca; se huye por la subida, y
// por otra puerta si se cierra la suya; nadie se queda en otro piso que su escuadra; y la IA atacante rompe la puerta de fuera y, si hace falta,
// una de dentro.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { heroe, MESAS } from './batalla/tickets';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { sueloDe } from '../servidor-batalla/solidos';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { CLASE, mandarPuerta, ponerMuro, PUERTA } from '../servidor-batalla/muro';
import { ALTURA, enElMuro, final, ordenar, paso, pisoDe, REGLAS, type Batalla, type Bloque } from '../servidor-batalla/reglas';
import datosJson from './plaza/datos.json';

type P = { x: number; y: number };
const datos = datosDe(datosJson as never);

/** Una batalla del fuerte con las escuadras `at` y `de`, ya empezada y mandada a mano; con `ia`, la mandan las dos IA. */
function fuerte(at: [string, number][], de: [string, number][], ia = false): Batalla {
  const t = create(BattleTicketSchema, { battleId: 'muro', ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 },
    atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', at)] }, defensor: { participantes: [heroe('d1', 'D1', 'espada_escudo_mediano', de)] },
    contextoEstrategico: { tipo: MESAS.fuerte!.contexto } });
  const c = campoDelTicket(t), s = sueloDe(t, c), b = crearBatalla(t, datos, c.spawns!, c.jugable);
  b.noSePisa = s.noSePisa;
  b.solidos = s.solidos;
  alSeco(b, c.spawns!);
  ponerMuro(b, c.spawns!);
  for (const x of b.bloques) x.mando = ia ? { ia: x.lado } : ({ humano: 'yo' } as never);
  return b;
}
const de = (b: Batalla, lado: string, tropa?: string) => b.bloques.find((x) => x.lado === lado && (!tropa || x.tropa.id === tropa) && x.soldados > 0)!;
const clase = (b: Batalla, p: P) => { const r = b.noSePisa!; return b.pisos!.clase[Math.floor((p.y + r.lado / 2) / r.celda) * r.n + Math.floor((p.x + r.lado / 2) / r.celda)]; };
/** Una orden de mover a `p` en lo alto del muro. */
const alMuro = (p: P, rumbo?: number): { mover: P; piso: number; rumbo?: number; columnas?: number } => ({ mover: { x: p.x, y: p.y }, piso: 2, ...(rumbo !== undefined && { rumbo }) });
/** Pone `x` en `p`, en `piso`, quieto y de cara a `rumbo`; sus hombres nacen en su sitio en el paso siguiente. */
function poner(x: Bloque, p: P, piso: number, rumbo: number, columnas?: number) {
  Object.assign(x, { x: p.x, y: p.y, piso, rumbo, orden: { quieto: true }, cola: [], hombres: undefined, rastro: undefined, ruta: undefined, ...(columnas && { columnas }) });
}
/** Un rincón del campo, lejos de todo: donde se deja a la escuadra que no juega. */
const rincon = (b: Batalla) => ({ x: b.jugable / 2 - 15, y: b.jugable / 2 - 15 });
const correr = (b: Batalla, s: number, cada?: () => void) => { for (let i = 0; i < s / REGLAS.paso; i++) { paso(b, REGLAS.paso); cada?.(); } };
/** Un trozo largo del paso del muro: su medio, su dirección a lo largo y, a `d` m por cada lado, dos puntos de muro (sin torreón). */
function paseo(b: Batalla, d: number) {
  for (const m of b.pisos!.muros) {
    const u = { x: Math.cos(m.giro), y: Math.sin(m.giro) }, a = { x: m.x - u.x * d, y: m.y - u.y * d }, z = { x: m.x + u.x * d, y: m.y + u.y * d };
    if ([m, a, z].every((p) => clase(b, p) === CLASE.muro)) return { m, a, z, giro: m.giro };
  }
  throw new Error('no hay un paso de muro tan largo');
}

describe('el muro', { timeout: 120_000 }, () => {
  test('una milicia de 25, de través en el paso, forma 12 de frente; de cara al campo, todo el paso de hondo', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), x = de(b, 'defensor'), { m, giro } = paseo(b, 10);
    expect(enElMuro(b, x, alMuro(m, giro)).columnas).toBe(12);
    const campo = enElMuro(b, x, alMuro(m));
    expect(campo.rumbo).toBeCloseTo(Math.atan2(Math.cos(giro), -Math.sin(giro)));
    expect(Math.ceil(25 / campo.columnas!)).toBeLessThanOrEqual(m.fondo);
  });

  test('la caballería no sube al muro', () => {
    const b = fuerte([['exploradores_caballo', 10]], [['milicia_lanceros', 25]]), { m } = paseo(b, 6);
    expect(ordenar(b, 'yo', de(b, 'atacante').id, { mover: { x: m.x, y: m.y }, piso: 2 })).toBe('no_se_pisa');
  });

  test('dos milicias pelean en formación arriba del muro, y ninguno se cae al suelo', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor'), { a: pa, z, giro } = paseo(b, 11);
    poner(d, z, 2, giro + Math.PI, 12);
    poner(a, pa, 2, giro, 12);
    let abajo = 0;
    expect(ordenar(b, 'yo', a.id, { atacar: d.id })).toBeNull();
    correr(b, 60, () => (abajo += [a, d].flatMap((x) => x.hombres ?? []).filter((h) => pisoDe(h) !== 2).length));
    expect(abajo).toBe(0);
    expect(a.soldados).toBeLessThan(25);
    expect(d.soldados).toBeLessThan(25);
  });

  test('nadie pega a otro piso, tampoco bajo el torreón de una puerta; en el mismo sitio y el mismo piso, sí', () => {
    for (const [pa, pd, pegan] of [[1, 2, false], [2, 2, true]] as const) {
      const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor');
      const t = b.puertas!.find((p) => !p.fuera)!.torreon, n = { x: -Math.sin(t.giro), y: Math.cos(t.giro) };
      expect(clase(b, t)).toBe(CLASE.bajoTorreon);
      poner(a, { x: t.x + n.x * 1.5, y: t.y + n.y * 1.5 }, pa, Math.atan2(-n.y, -n.x), 8);
      poner(d, { x: t.x - n.x * 1.5, y: t.y - n.y * 1.5 }, pd, Math.atan2(n.y, n.x), 8);
      correr(b, 20);
      expect(a.soldados + d.soldados < 50).toBe(pegan);
    }
  });

  test('la que ataca desde el pie a una del muro no se queda cerrando abajo: sube por su subida y pelea arriba', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor'), { m, giro } = paseo(b, 11);
    // a, al pie del muro por el lado del suelo, justo debajo de d
    const n = { x: -Math.sin(giro), y: Math.cos(giro) }, k = [1, -1].find((k) => clase(b, { x: m.x + n.x * k * 12, y: m.y + n.y * k * 12 }) === CLASE.suelo)!;
    let pie = 4;
    while (clase(b, { x: m.x + n.x * k * pie, y: m.y + n.y * k * pie }) !== CLASE.suelo) pie += 0.5;
    poner(d, m, 2, giro, 8);
    poner(a, { x: m.x + n.x * k * (pie + 1), y: m.y + n.y * k * (pie + 1) }, 1, Math.atan2(-n.y * k, -n.x * k), 8);
    correr(b, 1);
    expect(ordenar(b, 'yo', a.id, { atacar: d.id })).toBeNull();
    correr(b, 40);
    expect(pisoDe(a)).toBe(2);
    expect(d.soldados).toBeLessThan(25);
  });

  test('el tiro: desde el muro al suelo llega un 20 % más lejos; desde el suelo, el pretil para la mitad, pero no al de una subida', () => {
    expect(ALTURA).toEqual({ alcance: 1.2, pretil: 0.5 });
    const b = fuerte([['arqueros', 20]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor'), { m } = paseo(b, 6);
    const fuera = Math.atan2(Math.cos(m.giro), -Math.sin(m.giro)), al = a.tropa.combate.alcance;
    // desde arriba, a 1,1 veces su alcance: le tira
    poner(a, m, 2, fuera, 10);
    poner(d, { x: m.x + Math.cos(fuera) * al * 1.1, y: m.y + Math.sin(fuera) * al * 1.1 }, 1, fuera + Math.PI, 10);
    let tiros = 0;
    correr(b, 10, () => (tiros += a.disparos?.length ?? 0));
    expect(tiros).toBeGreaterThan(0);
    // desde el suelo, al mismo sitio: no llega
    const b2 = fuerte([['arqueros', 20]], [['milicia_lanceros', 25]]), a2 = de(b2, 'atacante'), d2 = de(b2, 'defensor');
    poner(a2, { x: m.x + Math.cos(fuera) * al * 1.1, y: m.y + Math.sin(fuera) * al * 1.1 }, 1, fuera + Math.PI, 10);
    poner(d2, { x: m.x + Math.cos(fuera) * al * 2.2, y: m.y + Math.sin(fuera) * al * 2.2 }, 1, fuera, 10);
    let tiros2 = 0;
    correr(b2, 10, () => (tiros2 += a2.disparos?.length ?? 0));
    expect(tiros2).toBe(0);
    // lo que da en un hombre, del suelo al muro y del suelo a una subida, con la parte que acierta por precisión y distancia
    const acierto = (piso: number, p: P) => {
      const b3 = fuerte([['arqueros', 20]], [['milicia_lanceros', 25]]), a3 = de(b3, 'atacante'), d3 = de(b3, 'defensor');
      const v = { x: Math.cos(fuera) * 0.4 * al, y: Math.sin(fuera) * 0.4 * al };
      poner(d3, p, piso, fuera, 6);
      poner(a3, { x: p.x + v.x, y: p.y + v.y }, 1, fuera + Math.PI, 10);
      d3.tropa = { ...d3.tropa, combate: { ...d3.tropa.combate, vida: 1e9 } };
      let si = 0, todos = 0;
      correr(b3, 120, () => { for (const t of a3.disparos ?? []) [si, todos] = [si + +t.acierta, todos + 1]; });
      return si / todos;
    };
    const subida = b.pisos!.subidas[0]!;
    const muro = acierto(2, m), enSubida = acierto(3, subida), suelo = acierto(1, { x: m.x + Math.cos(fuera) * 60, y: m.y + Math.sin(fuera) * 60 });
    expect(muro / suelo).toBeGreaterThan(0.4);
    expect(muro / suelo).toBeLessThan(0.6);
    expect(enSubida / suelo).toBeGreaterThan(0.85);
  });
});

describe('las puertas', { timeout: 120_000 }, () => {
  test.each([1, 2])('sin ariete, una puerta cerrada tarda 7 min en caer con 20 hombres pegados, y los mismos con más: %i escuadras; rota, no se cierra', (cuantas) => {
    const b = fuerte(Array.from({ length: cuantas }, () => ['hoplitas_ciudadanos', 20] as [string, number]), [['milicia_lanceros', 25]]), p = b.puertas!.find((x) => x.fuera)!;
    const n = { x: p.hoja.x - p.torreon.x, y: p.hoja.y - p.torreon.y }, l = Math.hypot(n.x, n.y), f = { x: p.hoja.x + (n.x / l) * 2.5, y: p.hoja.y + (n.y / l) * 2.5 };
    poner(de(b, 'defensor'), rincon(b), 1, 0);
    b.bloques.filter((x) => x.lado === 'atacante').forEach((x, i) => poner(x, { x: f.x + (n.x / l) * i * 4, y: f.y + (n.y / l) * i * 4 }, 1, Math.atan2(-n.y, -n.x), 10));
    let t = 0;
    correr(b, 460, () => (t ||= p.rota ? b.t : 0));
    expect(t).toBeGreaterThan(415);
    expect(t).toBeLessThan(430);
    expect(p.abierta).toBe(true);
    expect(mandarPuerta(b, p.dueno, p.id, false)).toBe('puerta_rota');
  });

  test('quien aguanta 20 s solo en el torreón de una puerta pasa a mandarla', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), p = b.puertas!.find((x) => x.fuera)!;
    poner(a, p.torreon, 2, p.torreon.giro, 8);
    expect(mandarPuerta(b, 'atacante', p.id, true)).toBe('no_es_tuyo');
    correr(b, PUERTA.toma - 2);
    expect(p.dueno).toBe('defensor');
    correr(b, 4);
    expect(p.dueno).toBe('atacante');
    expect(mandarPuerta(b, 'atacante', p.id, true)).toBeNull();
    expect(p.abierta).toBe(true);
  });

  test.each([[0, 'mover'], [30, 'atacar']] as const)('los tiradores de la máquina no se paran a tirar en la boca de una puerta rota: a %i m de ella, %s', (fuera, orden) => {
    const b = fuerte([['arqueros', 20], ['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), p = b.puertas!.find((x) => x.fuera)!, a = de(b, 'atacante', 'arqueros');
    const l = Math.hypot(p.hoja.x - p.torreon.x, p.hoja.y - p.torreon.y), n = { x: (p.hoja.x - p.torreon.x) / l, y: (p.hoja.y - p.torreon.y) / l }, en = (d: number) => ({ x: p.torreon.x + n.x * d, y: p.torreon.y + n.y * d }), g = Math.atan2(-n.y, -n.x);
    [p.rota, p.abierta] = [true, true];
    poner(a, en(fuera), 1, g);
    poner(de(b, 'atacante', 'milicia_lanceros'), en(-25), 1, g);
    poner(de(b, 'defensor'), en(fuera - 40), 1, g + Math.PI);
    a.mando = { ia: 'atacante' };
    b.iaEn = 0;
    paso(b, REGLAS.paso);
    expect(Object.keys(a.orden)).toContain(orden);
  });

  test('una puerta no se cierra con alguien en su boca: la orden espera a que quede libre', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), d = de(b, 'defensor'), p = b.puertas!.find((x) => !x.fuera)!;
    expect(mandarPuerta(b, 'defensor', p.id, true)).toBeNull();
    poner(d, p.hoja, 1, p.hoja.giro, 8);
    correr(b, 1);
    expect(mandarPuerta(b, 'defensor', p.id, false)).toBeNull();
    correr(b, 2);
    expect(p.abierta).toBe(true);
    const lejos = { x: p.torreon.x + (p.torreon.x - p.hoja.x) * 5, y: p.torreon.y + (p.torreon.y - p.hoja.y) * 5 };
    poner(d, lejos, 1, 0);
    correr(b, 1);
    expect(p.abierta).toBe(false);
  });
});

describe('los caminos y la huida', { timeout: 120_000 }, () => {
  test('de un sitio del muro a otro, por el muro: no baja nunca', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), d = de(b, 'defensor'), { a, z, giro } = paseo(b, 11);
    poner(d, a, 2, giro, 12);
    correr(b, 1);
    expect(ordenar(b, 'yo', d.id, { mover: z, piso: 2, rumbo: giro })).toBeNull();
    let abajo = 0;
    correr(b, 30, () => (abajo += d.piso === 2 ? 0 : 1));
    expect(abajo).toBe(0);
    expect(Math.hypot(d.x - z.x, d.y - z.y)).toBeLessThan(2);
  });

  test('la que huye del muro baja por su subida más cercana; con la subida tomada, se queda y pelea', () => {
    for (const tomada of [false, true]) {
      const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor'), s = b.pisos!.subidas[0]!;
      const arriba = { x: s.x + Math.cos(s.giro) * (s.ancho / 2 - 3), y: s.y + Math.sin(s.giro) * (s.ancho / 2 - 3) }, abajo = { x: s.x - Math.cos(s.giro) * (s.ancho / 2 + 6), y: s.y - Math.sin(s.giro) * (s.ancho / 2 + 6) };
      poner(d, arriba, 2, s.giro, 6);
      poner(a, tomada ? s : abajo, tomada ? 3 : 1, s.giro + Math.PI, 6);
      if (!tomada) poner(a, rincon(b), 1, 0);
      correr(b, 1);
      // sin el aura de su héroe, que le devolvería la moral
      [d.heroe, d.moral] = [undefined, 0];
      // 10 s: después, la que le tapa la subida puede acabar huyendo ella
      let bajo = false, huyo = false;
      correr(b, tomada ? 10 : 20, () => void ([bajo, huyo] = [bajo || d.hombres!.every((h) => pisoDe(h) === 1), huyo || d.estado === 'desbandada']));
      expect([bajo, huyo]).toEqual([!tomada, !tomada]);
    }
  });

  test('acorralada en la subida misma, no llega a huir; y el héroe que huye resta una sola vez por huida', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25], ['milicia_lanceros', 25]]), a = de(b, 'atacante'), s = b.pisos!.subidas[0]!;
    const [d, otra] = b.bloques.filter((x) => x.lado === 'defensor' && x.soldados > 0) as [Bloque, Bloque];
    expect(d.heroe).toBeDefined();
    const arriba = { x: s.x + Math.cos(s.giro) * (s.ancho / 2 - 3), y: s.y + Math.sin(s.giro) * (s.ancho / 2 - 3) }, lejos = { x: -b.jugable / 2 + 15, y: -b.jugable / 2 + 15 };
    poner(otra, rincon(b), 1, 0);
    /** Un paso con `d` en lo alto de su subida (`piso`) y el atacante en ella o lejos. */
    const conBajada = (cortada: boolean, piso: number) => {
      poner(d, arriba, piso, s.giro, 6);
      poner(a, cortada ? s : lejos, cortada ? 3 : 1, s.giro + Math.PI, 6);
      [d.moral, d.estado] = [0, d.estado === 'desbandada' ? 'desbandada' : 'vacilante'];
      paso(b, REGLAS.paso);
    };
    const antes = otra.moral;
    conBajada(true, 3);
    expect([d.estado, otra.moral]).toEqual(['vacilante', antes]);
    conBajada(false, 2);
    const trasHuir = otra.moral;
    expect(d.estado).toBe('desbandada');
    expect(trasHuir).toBeLessThan(antes);
    conBajada(true, 2); // se la cortan otra vez
    expect(d.estado).toBe('vacilante');
    conBajada(false, 2); // y se le abre: la misma huida, que ya restó
    expect([d.estado, otra.moral]).toEqual(['desbandada', trasHuir]);
  });

  test('la que huye por una puerta que se le cierra delante sale por otra', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor');
    for (const p of b.puertas!) expect(mandarPuerta(b, 'defensor', p.id, true)).toBeNull();
    poner(a, rincon(b), 1, 0);
    correr(b, 1);
    [d.heroe, d.moral] = [undefined, 0];
    let cerrada: string | undefined;
    correr(b, 360, () => {
      // que no se rehaga
      d.moral = 0;
      const p = !cerrada && b.puertas!.find((p) => p.fuera && Math.hypot(p.hoja.x - d.x, p.hoja.y - d.y) < 45);
      if (p) [cerrada] = [p.id, mandarPuerta(b, 'defensor', p.id, false)];
    });
    expect(cerrada).toBeDefined();
    expect(b.puertas!.find((p) => p.id === cerrada)!.abierta).toBe(false);
    expect(d.estado).toBe('fuera');
  });

  test('en una subida, uno arriba y otro abajo pelean, y uno de los dos pasa', () => {
    const b = fuerte([['hoplitas_ciudadanos', 30]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor'), s = b.pisos!.subidas[0]!;
    const u = { x: Math.cos(s.giro), y: Math.sin(s.giro) }, arriba = { x: s.x + u.x * (s.ancho / 2 - 3), y: s.y + u.y * (s.ancho / 2 - 3) };
    poner(d, { x: s.x - u.x * 2, y: s.y - u.y * 2 }, 3, s.giro + Math.PI, 6);
    poner(a, { x: s.x - u.x * (s.ancho / 2 + 4), y: s.y - u.y * (s.ancho / 2 + 4) }, 1, s.giro, 6);
    correr(b, 1);
    expect(ordenar(b, 'yo', a.id, { mover: arriba, piso: 2 })).toBeNull();
    correr(b, 120);
    expect(a.soldados + d.soldados).toBeLessThan(55);
    expect(a.piso === 2 || d.estado === 'desbandada' || !d.soldados || a.estado === 'desbandada').toBe(true);
  });

  test('en una batalla de la IA en el fuerte, nadie se queda en otro piso que su escuadra fuera de una subida', () => {
    // al pie de la puerta alta el suelo de arriba linda con el muro: el que pasaba del uno al otro se quedaba arriba, solo, y su escuadra abajo
    const b = fuerte([['hoplitas_ciudadanos', 30], ['espadachines_bronce', 30], ['arqueros', 20]], [['espadachines_bronce', 30], ['honderos', 20], ['lanceros_pesados', 20]], true);
    const fuera = new Map<object, number>();
    let peor = 0;
    correr(b, 300, () => {
      for (const x of b.bloques) for (const h of x.hombres ?? []) {
        const solo = pisoDe(h) !== 3 && pisoDe(x) !== 3 && !(pisoDe(h) & pisoDe(x));
        fuera.set(h, solo ? (fuera.get(h) ?? 0) + REGLAS.paso : 0);
        peor = Math.max(peor, fuera.get(h)!);
      }
    });
    expect(peor).toBeLessThan(10);
  });

  test('con la de fuera abierta y las de dentro cerradas, la IA atacante va a romper una de dentro', () => {
    const b = fuerte([['hoplitas_ciudadanos', 30]], [['milicia_lanceros', 25]], true), a = de(b, 'atacante'), d = de(b, 'defensor');
    const p = b.puertas!.find((q) => q.nombre === 'puerta')!, dentro = b.puertas!.filter((q) => !q.fuera);
    // sin la X, el defensor cierra las de dentro (empiezan cerradas)
    b.banderas!.find((f) => f.de === 'defensor' && !f.base)!.dueno = 'atacante';
    // la de fuera, tomada por el atacante: abierta y ya no la cierra el defensor
    p.dueno = 'atacante';
    expect(mandarPuerta(b, 'atacante', p.id, true)).toBeNull();
    poner(a, { x: p.hoja.x, y: p.hoja.y }, 1, 0);
    poner(d, rincon(b), 1, 0);
    // la puerta alta, a unos 150 m de la de fuera
    correr(b, 180);
    expect(Math.min(...dentro.map((q) => q.vida))).toBeLessThan(PUERTA.vida);
  });
});
