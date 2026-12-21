// La aldea de trigo de nivel 1 en batalla con su planta del juego (`src/batalla/campo/aldea.ts`): la escala sale del frente de la milicia de lanceros en línea, las casas,
// el corral y la cerca de las granjas no se pisan, a la granja del centro se entra por sus cuatro aberturas y a
// cada campamento solo por su puerta.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { BattleTicketSchema, PuebloEnBatallaSchema, TipoEstructuraOcupable } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { ANCHO_DE_CALLE, aplanarHuellas, distanciaDeArranque, HOLGURA, LLANO, trazadoDeAldea } from '../src/batalla/campo/aldea';
import { alturaDelCampo } from '../src/batalla/campo/generador';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { trazadoDelTicket } from '../src/batalla/campo/pueblo';
import { estampar, SUELO, type Rejilla } from '../src/batalla/campo/pueblo';
import { REGLAS } from '../servidor-batalla/reglas';
import { buscarCamino, enRecta, sueloEn } from '../servidor-batalla/camino';
import { columnasPara, frente, paso, pisable, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { idConTrazado, ticketDe } from './batalla/tickets';
import datosJson from './plaza/datos.json';
const datos = datosDe(datosJson as unknown as Parameters<typeof datosDe>[0]);

const LADO = 2000, CELDA = 4, N = LADO / CELDA;
const spawnsCon = (eje: { x: number; y: number }) => ({ atacante: { x: eje.x * 275, y: eje.y * 275 }, defensor: { x: -eje.x * 275, y: -eje.y * 275 }, eje, puntos: [], giro: 0, distancia: 275, radio: 25 });
const trigo1 = create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel: 1, recurso: 'trigo', cultivo: 'trigo' });
const EJES = [{ x: 1, y: 0 }, { x: 0, y: -1 }, { x: Math.SQRT1_2, y: Math.SQRT1_2 }, { x: Math.cos(1), y: Math.sin(1) }];
/** Un punto delante de la puerta de un campamento, a 10 m: la puerta da a la aldea por el eje de la planta más cercano. */
const delanteDe = (cm: { centro: { x: number; y: number }; eje: { x: number; y: number }; lado: number }, c: { x: number; y: number }) => {
  const u = cm.eje, v = { x: -u.y, y: u.x }, dx = cm.centro.x - c.x, dy = cm.centro.y - c.y, px = dx * u.x + dy * u.y, py = dx * v.x + dy * v.y;
  const d = Math.abs(px) >= Math.abs(py) ? { x: -Math.sign(px) * u.x, y: -Math.sign(px) * u.y } : { x: -Math.sign(py) * v.x, y: -Math.sign(py) * v.y };
  return { x: cm.centro.x + d.x * (cm.lado / 2 + 10), y: cm.centro.y + d.y * (cm.lado / 2 + 10) };
};
const estampada = (eje: { x: number; y: number }, pueblo = trigo1) => {
  const t = trazadoDeAldea(pueblo, spawnsCon(eje) as never)!, r: Rejilla = { lado: LADO, celda: CELDA, n: N, celdas: new Uint8Array(N * N) };
  estampar(t, r);
  return { t, r };
};
const tropa: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia de lanceros', velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 800, dano: { perforante: 64, cortante: 0, contundente: 0 }, penetracion: { perforante: 0, cortante: 0, contundente: 0 }, defensa: { perforante: 0, cortante: 0, contundente: 0 }, alivio: { perforante: 0, cortante: 0, contundente: 0 }, bloqueo: 0, cadencia: 1.5, alcance: 2 } };

describe('la aldea de trigo de nivel 1 en batalla', () => {
  test('una calle mide lo que una escuadra de milicia de lanceros (25) en línea, y de ahí la escala', () => {
    const b = { tropa, formacion: 'linea', columnas: columnasPara('milicia_lanceros', 'linea', 25), soldados: 25 } as Bloque;
    expect(ANCHO_DE_CALLE).toBeCloseTo(frente(b), 6);
    expect(ANCHO_DE_CALLE).toBeCloseTo(13 * 1.05, 6);
    expect(trazadoDeAldea(trigo1, spawnsCon(EJES[0]!) as never)!.planta!.metrosPorUl).toBeCloseTo(ANCHO_DE_CALLE / 3, 6);
  });

  test('en el campo grande, las placas a la holgura del borde de la aldea y los campamentos detrás; los demás pueblos, a 150 m', () => {
    const ticket = (pueblo: typeof trigo1) => create(BattleTicketSchema, { battleId: 'b', contextoEstrategico: { tipo: { case: 'saqueoPueblo', value: { puebloId: 'p', punto: { x: 5000n, y: 7000n }, pueblo } } } });
    const t = ticket(trigo1), c = campoDelTicket(t), traz = trazadoDelTicket(t, c.spawns!)!, k = traz.planta!.metrosPorUl;
    const borde = traz.planta!.escena.radio * k;
    expect(c.spawns!.distancia - borde).toBeGreaterThanOrEqual(HOLGURA - 1);
    for (const l of ['atacante', 'defensor'] as const) {
      const cm = traz.campamentos[l];
      // el frente del campamento (su puerta), más allá de la placa: lejos del borde de la aldea, y dentro del campo
      expect(Math.hypot(cm.centro.x - traz.centro.x, cm.centro.y - traz.centro.y) - cm.lado / 2 - borde).toBeGreaterThanOrEqual(HOLGURA);
      expect(Math.hypot(cm.centro.x, cm.centro.y) + cm.lado / 2).toBeLessThan(c.jugable / 2);
    }
    expect(campoDelTicket(ticket(create(PuebloEnBatallaSchema, { ...trigo1, nivel: 4 }))).spawns!.distancia).toBe(150);
    expect(c.jugable).toBe(1000);
  }, 30_000); // dos campos generados: 2–2,5 s cada uno, más con la suite entera

  test('el campo, llano bajo la aldea y hasta `LLANO.desde` más allá; desde cada campamento se llega a la base del otro', () => {
    const t = create(BattleTicketSchema, { battleId: 'b', contextoEstrategico: { tipo: { case: 'saqueoPueblo', value: { puebloId: 'p', punto: { x: 5000n, y: 7000n }, pueblo: trigo1 } } } });
    const c = campoDelTicket(t), traz = trazadoDelTicket(t, c.spawns!)!, R = traz.planta!.escena.radio * traz.planta!.metrosPorUl + LLANO.desde;
    const h0 = alturaDelCampo(c, traz.centro.x, traz.centro.y);
    for (let a = 0; a < 2 * Math.PI; a += 0.3) for (const f of [0.3, 0.6, 0.95]) expect(alturaDelCampo(c, traz.centro.x + Math.cos(a) * R * f, traz.centro.y + Math.sin(a) * R * f)).toBeCloseTo(h0, 3);
    const r: Rejilla = { lado: c.lado, celda: c.celdaZonas, n: c.nZonas, celdas: new Uint8Array(c.nZonas * c.nZonas) };
    estampar(traz, r);
    expect(buscarCamino(r, traz.suministros.atacante, traz.banderas.defensor, 400)).not.toBeNull();
    expect(buscarCamino(r, traz.suministros.defensor, traz.banderas.atacante, 400)).not.toBeNull();
  }, 30_000);

  test('las de cultivo de nivel 1 a 3, con la planta de la de trigo y sus campos de su cultivo (el del centro, de trigo), y las ganaderas con la suya; las demás, todavía sin su planta', () => {
    expect(trazadoDeAldea(create(PuebloEnBatallaSchema, { ...trigo1, nivel: 4 }), spawnsCon(EJES[0]!) as never)).toBeNull();
    // la ganadera, con la suya: sus corrales (2, 3 y 4) y, en vez de campos, pastos
    for (const nivel of [1, 2, 3]) {
      const g = trazadoDeAldea(create(PuebloEnBatallaSchema, { ...trigo1, nivel, cultivo: 'ganado', recurso: 'ganado' }), spawnsCon(EJES[0]!) as never)!;
      expect(g.planta!.escena.edificios.filter((e) => e.tipo === 'corral' && !e.edificioId.startsWith('complejo'))).toHaveLength(nivel + 1);
    }
    const vid = trazadoDeAldea(create(PuebloEnBatallaSchema, { ...trigo1, cultivo: 'vid', recurso: 'vid' }), spawnsCon(EJES[0]!) as never)!;
    expect(vid.planta!.escena.cultivo).toBe('vid');
    expect(trazadoDeAldea(create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR, nivel: 1, recurso: 'madera' }), spawnsCon(EJES[0]!) as never)).toBeNull();
  });

  // la de mina (trazado A): las placas en las banderas de su mapa, en L respecto a la X; la roca y la explanada, alzadas en el campo y con
  // muros que no se cruzan; desde cada placa y cada campamento se llega a la X y, por las rampas, al suministro de la explanada
  // (y la B2: la roca atravesada parte la aldea; la explanada, fuera, al pie de la cresta norte. Sus campamentos no van en L)
  // (y la cantera, con los mismos trazados)
  test.each([1, 2, 3].flatMap((n) => ['a', 'b'].flatMap((t) => ['cobre', 'piedra'].map((r) => [n, t, r]))))('la de mina de nivel %i, trazado %s, de %s: con su relieve, y se llega a la X y a la explanada', (nivel, trazado, recurso) => {
    // la muestra de saqueo de la mesa, con sus escuadras, en una mina de ese nivel y trazado
    const t = ticketDe('saqueo-pueblo'), v = t.contextoEstrategico!.tipo.value as { puebloId: string; pueblo: { nivel: number; recurso: string } };
    [v.puebloId, v.pueblo.nivel, v.pueblo.recurso] = [idConTrazado(trazado as 'a' | 'b'), nivel as number, recurso as string];
    const c = campoDelTicket(t), traz = trazadoDelTicket(t, c.spawns!)!, X = traz.centro, A = c.spawns!.atacante, D = c.spawns!.defensor;
    const a = { x: A.x - X.x, y: A.y - X.y }, d = { x: D.x - X.x, y: D.y - X.y };
    if (trazado === 'a') expect(Math.abs(Math.atan2(a.x * d.y - a.y * d.x, a.x * d.x + a.y * d.y))).toBeLessThan(2); // en L, no de frente
    expect(traz.cerca.length).toBeGreaterThan(20);
    const explanada = traz.afueras![1]!;
    expect(alturaDelCampo(c, explanada.x, explanada.y) - alturaDelCampo(c, X.x, X.y)).toBeCloseTo(2 * traz.planta!.metrosPorUl, 0);
    // el círculo de toma del suministro de la explanada, entero arriba; y el de cada bandera, entero a su altura (Víctor, 2026-12-21: se tomaba desde abajo)
    for (const [p, que] of [[explanada, 'explanada'], [traz.banderas.centro, 'X'], [traz.banderas.atacante, 'atacante'], [traz.banderas.defensor, 'defensor']] as const) {
      const h = alturaDelCampo(c, p.x, p.y), radio = que === 'explanada' ? REGLAS.suministro.radio : REGLAS.bandera.radio;
      for (let k = 0; k < 24; k++) expect(Math.abs(alturaDelCampo(c, p.x + radio * Math.cos(k * Math.PI / 12), p.y + radio * Math.sin(k * Math.PI / 12)) - h), `círculo de ${que}`).toBeLessThan(1);
    }
    // el otro neutral, en la aldea, a la altura de la X y a menos de 140 m de ella (Víctor, 2026-12-21: junto al corral quedaba muy apartado)
    const neutral = traz.afueras![0]!;
    expect(Math.abs(alturaDelCampo(c, neutral.x, neutral.y) - alturaDelCampo(c, X.x, X.y))).toBeLessThan(1);
    expect(Math.hypot(neutral.x - X.x, neutral.y - X.y)).toBeLessThan(140);
    const r: Rejilla = { lado: c.lado, celda: c.celdaZonas, n: c.nZonas, celdas: new Uint8Array(c.nZonas * c.nZonas) };
    estampar(traz, r);
    // el círculo de cada bandera de campamento, entero en el llano: nada de roca ni explanada (Víctor, 2026-12-21)
    for (const l of ['atacante', 'defensor'] as const) {
      const b = traz.banderas[l], h = alturaDelCampo(c, b.x, b.y);
      for (let k = 0; k < 12; k++) expect(Math.abs(alturaDelCampo(c, b.x + c.spawns!.radio * Math.cos(k * Math.PI / 6), b.y + c.spawns!.radio * Math.sin(k * Math.PI / 6)) - h), `${l} bandera`).toBeLessThan(1);
    }
    // la fila con que el servidor empieza delante de cada placa: entera en el llano, sin roca, muro ni empalizada debajo
    for (const b of crearBatalla(t, datos, c.spawns!, c.jugable).bloques) {
      const placa = c.spawns![b.lado], h = alturaDelCampo(c, placa.x, placa.y), lx = -Math.sin(b.rumbo), ly = Math.cos(b.rumbo);
      for (const s of [-0.5, 0, 0.5]) {
        const x = b.x + lx * frente(b) * s, y = b.y + ly * frente(b) * s;
        expect(Math.abs(alturaDelCampo(c, x, y) - h), `${b.lado} fila`).toBeLessThan(1);
        expect(r.celdas[Math.floor((y + r.lado / 2) / r.celda) * r.n + Math.floor((x + r.lado / 2) / r.celda)], `${b.lado} fila`).not.toBe(SUELO.noSePisa);
      }
    }
    for (const l of ['atacante', 'defensor'] as const) for (const desde of [traz.banderas[l], delanteDe(traz.campamentos[l], X)]) {
      expect(buscarCamino(r, desde, X, 400), `${l} a la X`).not.toBeNull();
      expect(buscarCamino(r, desde, explanada, 400), `${l} a la explanada`).not.toBeNull();
    }
  }, 30_000);

  test.each(EJES)('casas, corral y cercas no se pisan; desde cada placa y cada campamento se llega al centro (eje %o)', (eje) => {
    const { t, r } = estampada(eje);
    for (const c of t.casas) expect(sueloEn(r, c)).toBe(SUELO.noSePisa);
    expect(sueloEn(r, t.centro)).toBe(SUELO.libre);
    for (const l of ['atacante', 'defensor'] as const) {
      expect(buscarCamino(r, t.banderas[l], t.centro, 400), `${l} placa`).not.toBeNull();
      expect(buscarCamino(r, t.suministros[l], t.centro, 400), `${l} campamento`).not.toBeNull();
    }
  });

  // las de nivel 2 y 3, con su planta: más granjas (4 y 6), con su cerca, y más grandes: las placas, más lejos
  test.each([[2, 4], [3, 6]])('la de nivel %i, con su planta (%i granjas): casas y cercas no se pisan, y desde cada placa y campamento se llega al centro', (nivel, granjas) => {
    const pueblo = create(PuebloEnBatallaSchema, { ...trigo1, nivel });
    for (const eje of EJES) {
      const { t, r } = estampada(eje, pueblo);
      expect(t.planta!.escena.edificios.filter((e) => e.tipo === 'granja')).toHaveLength(granjas);
      expect(t.planta!.escena.nivelMadre).toBe(nivel);
      for (const c of t.casas) expect(sueloEn(r, c)).toBe(SUELO.noSePisa);
      for (const l of ['atacante', 'defensor'] as const) {
        expect(buscarCamino(r, t.banderas[l], t.centro, 400), `${l} placa`).not.toBeNull();
        expect(buscarCamino(r, t.suministros[l], t.centro, 400), `${l} campamento`).not.toBeNull();
      }
    }
    expect(distanciaDeArranque(pueblo)).toBeGreaterThan(distanciaDeArranque(trigo1)!);
  });

  test('a la granja del centro se entra por cualquiera de sus cuatro aberturas; a la otra granja, no se entra', () => {
    const { t, r } = estampada(EJES[0]!), k = t.planta!.metrosPorUl, g = t.planta!.giro;
    // de la planta (ul) al campo: la aldea va girada
    const en = (x: number, y: number) => ({ x: t.centro.x + (x * Math.cos(g) - y * Math.sin(g)) * k, y: t.centro.y + (x * Math.sin(g) + y * Math.cos(g)) * k });
    // de fuera (a 4,5 ul del centro, en la calle) al centro en línea recta, por cada frente
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(enRecta(r, en(dx! * 4.5, dy! * 4.5), t.centro), `${dx},${dy}`).toBe(true);
    // en diagonal, por la esquina, no
    expect(enRecta(r, en(4, 4), t.centro)).toBe(false);
    // la granja del norte (y = −12 ul): su cerca cerrada
    expect(enRecta(r, t.centro, en(0, -12))).toBe(false);
  });

  test('a un campamento se entra por la puerta, que da a la aldea; por detrás, no', () => {
    const { t, r } = estampada(EJES[0]!);
    const cm = t.campamentos.atacante, delante = delanteDe(cm, t.centro), detras = { x: 2 * cm.centro.x - delante.x, y: 2 * cm.centro.y - delante.y };
    expect(enRecta(r, detras, cm.centro)).toBe(false);
    // desde delante de la puerta, sí; y desde la bandera, a un lado de la puerta, por el camino
    expect(enRecta(r, delante, cm.centro)).toBe(true);
    expect(buscarCamino(r, t.banderas.atacante, cm.centro, 400)).not.toBeNull();
    expect(buscarCamino(r, detras, cm.centro, 400)!.length).toBeGreaterThan(1);
  });

  test('una escuadra de milicia de lanceros entra en la granja del centro sin pisar nada que no se pisa', () => {
    const { t, r } = estampada(EJES[0]!);
    const b: Bloque = {
      id: 'b', squadId: 'b', lado: 'atacante', nombre: 'b', mando: { humano: 'yo' }, tropa, nivel: 0, x: t.banderas.atacante.x, y: t.banderas.atacante.y, rumbo: Math.PI,
      columnas: columnasPara('milicia_lanceros', 'linea', 25), formacion: 'linea', permitidas: ['linea'], soldados: 25, iniciales: 25, herida: 0, moral: 100, moralInicial: 100,
      estado: 'firme', rehecho: false, orden: { mover: t.centro }, ignorar: [], dia: 1, vistos: [],
    };
    const bt: Batalla = { bloques: [b], t: 0, jugable: 800, duracion: 900, huida: { atacante: { x: 1, y: 0 }, defensor: { x: -1, y: 0 } }, noSePisa: r };
    for (let i = 0; i < 4000 && 'mover' in b.orden; i++) {
      paso(bt);
      expect(pisable(bt, b)).toBe(true);
    }
    expect(Math.hypot(b.x - t.centro.x, b.y - t.centro.y)).toBeLessThan(0.5);
  });
});

// El terreno de alrededor de la vista 3D de un asentamiento (`ciudad3d/vista.ts`) aplana el campo solo bajo lo construido con `aplanarHuellas`.
test('aplanarHuellas deja llano lo construido (a la media de debajo), con su margen, y el relieve de siempre a un talud de distancia (más largo si el desnivel lo pide)', () => {
  const n = 201, paso = 10, lado = (n - 1) * paso, alturas = new Float32Array(n * n), lamina = new Float32Array(n * n).fill(NaN);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) alturas[k] = 0.05 * i * paso + 20 * Math.sin(j / 7);
  lamina[0] = 1; // un punto con agua no se toca
  const antes = Float32Array.from(alturas), c = { lado, nAlturas: n, pasoAlturas: paso, alturas, lamina } as never;
  const en = (x: number, y: number) => Math.round((y + lado / 2) / paso) * n + Math.round((x + lado / 2) / paso);
  const casa = { x0: 100, y0: -50, x1: 160, y1: 0 }, margen = 15, talud = 60;
  const cota = aplanarHuellas(c, [casa, { ...casa, x0: -900, x1: -880 }], margen, talud);
  for (const [x, y] of [[100, -50], [160, 0], [130, -25], [100 - margen, -50], [-890, -20]] as const) expect(alturas[en(x, y)]).toBeCloseTo(cota, 5);
  for (const [x, y] of [[160 + margen + 6 * talud, 0], [500, 500]] as const) expect(alturas[en(x, y)]).toBe(antes[en(x, y)]);
  expect(alturas[0]).toBe(antes[0]);
});

// La granja de Lámpsaco (Víctor, 2026-12-19): en una ladera fuerte el talud no aplana el campo entero hacia el rellano ni sale en pared.
test('aplanarHuellas en una ladera de 0,8 m/m: el relieve vuelve antes de 600 m y el talud no llega al doble de la ladera', () => {
  const n = 601, paso = 2, lado = (n - 1) * paso, alturas = new Float32Array(n * n), lamina = new Float32Array(n * n).fill(NaN);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) alturas[k] = 0.8 * i * paso;
  const antes = Float32Array.from(alturas), c = { lado, nAlturas: n, pasoAlturas: paso, alturas, lamina } as never;
  aplanarHuellas(c, [{ x0: -40, y0: -40, x1: 40, y1: 40 }], 13.65, 54.6);
  const fila = 300 * n;
  for (const i of [0, n - 1]) expect(alturas[fila + i]).toBeCloseTo(antes[fila + i]!, 0);
  let peor = 0;
  for (let i = 1; i < n; i++) peor = Math.max(peor, (alturas[fila + i]! - alturas[fila + i - 1]!) / paso);
  expect(peor).toBeLessThan(2 * 0.8);
});
