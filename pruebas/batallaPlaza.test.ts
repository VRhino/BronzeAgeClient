// El asalto a una plaza (fase 6): la plaza real del ticket en el campo, su muralla por nivel (sin ella, empalizada, piedra, adarve) con sus
// brechas, sus banderas y lo que hace la máquina con ellas. Las batallas enteras entre máquinas (sin escuadras paradas, el coste del paso) se miran
// aparte; esto es lo que no enseñan.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { BattleTicketSchema, FaseDeAsalto } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { fotoDePlaza, heroe, MESAS } from './batalla/tickets';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { plazaEnCampo, PLAZA } from '../src/batalla/campo/plaza';
import { CIUDAD3D } from '../src/ciudad3d/config';
import { sueloDe } from '../servidor-batalla/solidos';
import { alSeco, crearBatalla, datosDe, objetivosDe } from '../servidor-batalla/batalla';
import { mandarPuerta, ponerMuroDePlaza } from '../servidor-batalla/muro';
import { ESCALA, sitioDeEscala } from '../servidor-batalla/escalas';
import { TORRE } from '../servidor-batalla/torres';
import { bloqueada, paso, REGLAS, type Batalla } from '../servidor-batalla/reglas';
import datosJson from './plaza/datos.json';

type P = { x: number; y: number };
const datos = datosDe(datosJson as never);
const lejos = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const tropas: [string, number][] = [['milicia_lanceros', 30], ['milicia_lanceros', 30]], ctx = MESAS.asedio!.contexto as { case: 'asedio'; value: object };

/** El asedio de la plaza de nivel `nivel` (1..5) con `brechas` brechas, ya empezado y con las dos máquinas. */
function asedio(nivel: number, brechas = 0, fase = FaseDeAsalto.UNICA, puertaAbierta = false, armas = { escalas: 4, arietes: 1, torres: 1 }, at = tropas): { b: Batalla; f: NonNullable<ReturnType<typeof plazaEnCampo>> } {
  const t = create(BattleTicketSchema, { battleId: `plaza-${nivel}-${brechas}-${fase}`, ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 },
    atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', at)] }, defensor: { participantes: [heroe('d1', 'D1', 'espada_escudo_mediano', tropas)] },
    contextoEstrategico: { tipo: { ...ctx, value: { ...ctx.value, fase, puertaAbierta, armas } } as never }, mapa: { case: 'mapaAsentamiento', value: fotoDePlaza(nivel, brechas) } });
  const c = campoDelTicket(t), s = sueloDe(t, c), b = crearBatalla(t, datos, c.spawns!, c.jugable), f = plazaEnCampo(t, c.spawns!)!;
  b.noSePisa = s.noSePisa;
  b.solidos = s.solidos;
  alSeco(b, c.spawns!);
  if (f.nivel) ponerMuroDePlaza(b, f);
  b.bloques.forEach((x) => (x.mando = { ia: x.lado }));
  return { b, f };
}
const correr = (b: Batalla, s: number, hasta?: () => boolean) => { for (let i = 0; i < s / REGLAS.paso; i++) { paso(b, REGLAS.paso); if (hasta?.()) return; } };

describe('el asalto a una plaza', { timeout: 600_000 }, () => {
  test('piedra: el defensor nace dentro y el atacante fuera de tiro; la base no se toma hasta que caen la A y la B; 4 escalas y 1 torre', () => {
    const { b, f } = asedio(3);
    for (const x of b.bloques) expect(f.dentro(x), x.id).toBe(x.lado === 'defensor');
    const boca = f.puertas[0]!.centro;
    for (const x of b.bloques.filter((y) => y.lado === 'atacante')) expect(lejos(x, boca)).toBeGreaterThan(PLAZA.fueraDeTiro - 40);
    expect(b.escalas!.length).toBe(ESCALA.juegos.piedra);
    expect(b.torres!.filter((t) => !t.ariete).length).toBe(TORRE.torres.piedra);
    const fl = (id: string) => b.banderas!.find((x) => x.id === id)!;
    expect(bloqueada(b.banderas!, fl('defensor-C'))).toBe(true);
    fl('defensor-A').dueno = 'atacante';
    expect(bloqueada(b.banderas!, fl('defensor-C'))).toBe(true);
    fl('defensor-B').dueno = 'atacante';
    expect(bloqueada(b.banderas!, fl('defensor-C'))).toBe(false);
  });

  test('piedra sin sitio para su torre (en cuesta, `plazaSobreRelieve`): un juego de escalas más en su lugar', () => {
    const { b, f } = asedio(3), sin = { ...f, asedio: [], masAsedio: [] };
    b.escalas = [];
    b.torres = [];
    ponerMuroDePlaza(b, sin);
    expect(b.torres!.filter((t) => !t.ariete).length).toBe(0);
    expect(b.escalas!.length).toBe(ESCALA.juegos.piedra + TORRE.torres.piedra);
  });

  test('van las armas que se armaron en el cerco: los arietes, uno al lado de otro; las torres, a los sitios más cercanos; sin ninguna, nada', () => {
    const { b, f } = asedio(5, 0, FaseDeAsalto.UNICA, false, { escalas: 8, arietes: 2, torres: 3 }), arietes = b.torres!.filter((t) => t.ariete), base = f.banderas.atacante;
    expect(b.escalas!.length).toBe(8);
    expect(b.torres!.length - arietes.length).toBe(3);
    expect(arietes.length).toBe(2);
    expect(lejos(arietes[0]!, arietes[1]!)).toBeGreaterThan(5);
    const lejanias = [...f.asedio, ...f.masAsedio].map((s) => lejos(s, base));
    expect(lejanias).toEqual([...lejanias].sort((x, y) => x - y));
    // la que no tiene sitio, como un juego de escalas más
    ponerMuroDePlaza(b, { ...f, asedio: f.asedio.slice(0, 1) });
    expect([b.escalas!.length, b.torres!.filter((t) => !t.ariete).length]).toEqual([10, 1]);
    const nada = asedio(5, 0, FaseDeAsalto.UNICA, false, { escalas: 0, arietes: 0, torres: 0 }).b;
    expect([nada.escalas!.length, nada.torres!.length]).toEqual([0, 0]);
  });

  test('rota la puerta, la máquina que ya llevaba escalas y torre acaba de ponerlas, y suelta el ariete', () => {
    const { b } = asedio(5, 0, FaseDeAsalto.UNICA, false, { escalas: 1, arietes: 1, torres: 1 }, Array.from({ length: 5 }, () => ['milicia_lanceros', 30] as [string, number]));
    const e = b.escalas![0]!, torre = b.torres!.find((t) => !t.ariete)!, ariete = b.torres!.find((t) => t.ariete)!;
    // una escuadra junto a cada pieza, para que las cojan a la vez
    b.bloques.filter((x) => x.lado === 'atacante').slice(0, 3).forEach((x, i) => {
      const { x: px, y } = [e, torre, ariete][i]!;
      Object.assign(x, { x: px, y, hombres: undefined, rastro: undefined, ruta: undefined });
    });
    correr(b, 30, () => e.estado === 'llevada' && torre.estado === 'empujada' && ariete.estado === 'empujada');
    expect([e.estado, torre.estado, ariete.estado]).toEqual(['llevada', 'empujada', 'empujada']);
    Object.assign(b.puertas!.find((p) => p.fuera)!, { rota: true, abierta: true, vida: 0 });
    correr(b, 600, () => e.estado === 'puesta' && torre.estado === 'arrimada');
    expect([e.estado, torre.estado, ariete.estado]).toEqual(['puesta', 'arrimada', 'parada']);
  });

  test('rota la puerta, los arqueros de la máquina entran tras los suyos, y una sola escuadra guarda su base', () => {
    const { b, f } = asedio(5, 0, FaseDeAsalto.UNICA, false, { escalas: 1, arietes: 0, torres: 1 }, [...Array.from({ length: 5 }, () => ['milicia_lanceros', 30] as [string, number]), ['arqueros', 20]]);
    const de = b.bloques.filter((x) => x.lado === 'atacante'), arqueros = de.find((x) => x.tropa.combate.municion)!, base = b.banderas!.find((x) => x.de === 'atacante')!, puerta = b.puertas!.find((p) => p.fuera)!;
    mandarPuerta(b, 'defensor', puerta.id, true);
    puerta.rota = true;
    const guardan = new Set<string>();
    correr(b, 600, () => {
      for (const x of de) if (x.guardia && x.puesto && lejos(x.puesto, base) < 1) guardan.add(x.id);
      return f.dentro(arqueros);
    });
    expect(f.dentro(arqueros)).toBe(true);
    expect(guardan.size).toBe(1);
  });

  test('en las torres que flanquean una puerta no se apoya una escala', () => {
    const { f } = asedio(5), puertas = f.celdas.filter((q) => q.clase === 'puerta');
    const junto = f.celdas.filter((q) => q.clase === 'muro' && !q.brecha && puertas.some((p) => lejos(p, q) < 3 * CIUDAD3D.metrosPorUl * 1.1));
    expect(junto.length).toBeGreaterThan(1);
    for (const q of junto) expect(sitioDeEscala(f, f.banderas.base, () => true, q, [])?.vale ?? false).toBe(false);
  });

  test('empalizada: no se sube; la máquina la golpea y una escuadra tumba un trozo en un minuto, por donde se entra', () => {
    const { b } = asedio(2);
    expect(b.escalas!.length).toBe(0);
    expect(b.torres!.filter((t) => !t.ariete).length).toBe(0);
    correr(b, 400, () => b.estacas!.some((e) => e.vida <= 0));
    const caida = b.estacas!.find((e) => e.vida <= 0);
    expect(caida).toBeDefined();
    expect(b.t).toBeLessThan(400);
  });

  test('con una brecha de su lado, el defensor la guarda por dentro y el atacante entra por ella, sin escalas', () => {
    // la plaza 4 con dos: una junto a la puerta principal y otra al otro lado
    const { b, f } = asedio(4, 2);
    expect(b.brechas!.length).toBe(2);
    const guardadas = () => b.brechas!.every((h) => b.bloques.some((x) => x.lado === 'defensor' && lejos(x, h) < 40));
    correr(b, 300, guardadas);
    expect(guardadas()).toBe(true);
    correr(b, 600, () => b.bloques.some((x) => x.lado === 'atacante' && x.soldados > 0 && f.dentro(x)));
    expect(b.bloques.some((x) => x.lado === 'atacante' && x.soldados > 0 && f.dentro(x))).toBe(true);
    expect(b.escalas!.every((e) => e.estado === 'suelo')).toBe(true);
  });

  test('empalizada con la puerta principal abierta y tomada: el atacante entra por ella sin tumbar ninguna estaca', () => {
    // tomada, para que el defensor no la cierre (lo mismo que rota)
    const { b, f } = asedio(2, 0, FaseDeAsalto.UNICA, true);
    b.puertas![0]!.dueno = 'atacante';
    correr(b, 400, () => b.bloques.some((x) => x.lado === 'atacante' && x.soldados > 0 && f.dentro(x)));
    expect(b.bloques.some((x) => x.lado === 'atacante' && x.soldados > 0 && f.dentro(x))).toBe(true);
    expect(b.estacas!.every((e) => e.vida > 0)).toBe(true);
  });

  test('el Tesoro de una plaza va al resultado como el objetivo `tesoro`, con quien tiene su bandera', () => {
    const { b } = asedio(5);
    expect(objetivosDe(b, [])).toEqual([{ id: 'tesoro', lado: 'defensor' }]);
    b.banderas!.find((x) => x.id === 'tesoro')!.dueno = 'atacante';
    expect(objetivosDe(b, [])).toEqual([{ id: 'tesoro', lado: 'atacante' }]);
  });

  test('con la única brecha al otro lado de la plaza, el atacante no da la vuelta: va al muro, con las escalas, la torre o el ariete', () => {
    const { b } = asedio(3, 1);
    const asalta = () => b.escalas!.some((e) => e.estado !== 'suelo') || b.torres!.some((t) => t.estado !== 'parada');
    correr(b, 300, asalta);
    expect(asalta()).toBe(true);
  });

  test('el interior de una plaza de nivel 5: el muro es del atacante, con sus puertas abiertas, y él nace dentro de la principal', () => {
    const { b, f } = asedio(5, 0, FaseDeAsalto.INTERIOR);
    expect(b.puertas!.every((p) => p.abierta && p.dueno === 'atacante')).toBe(true);
    expect(b.escalas!.length + b.torres!.length).toBe(0);
    for (const x of b.bloques.filter((y) => y.lado === 'atacante')) expect(f.dentro(x), x.id).toBe(true);
    // y hay calle de por medio: A y B, y el defensor, a 150 m o más del atacante
    for (const g of [f.banderas.a, f.banderas.b]) expect(lejos(g, f.placas.atacante)).toBeGreaterThanOrEqual(PLAZA.calle - 1);
    for (const x of b.bloques.filter((y) => y.lado === 'atacante')) for (const y of b.bloques.filter((z) => z.lado === 'defensor')) expect(lejos(x, y)).toBeGreaterThan(150);
  });
});
