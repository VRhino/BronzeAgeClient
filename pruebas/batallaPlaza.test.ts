// El asalto a una plaza (fase 6): la plaza real del ticket en el campo, su muralla por nivel (sin ella, empalizada, piedra, adarve) con sus
// brechas, sus banderas y lo que hace la máquina con ellas. Las batallas enteras entre máquinas (sin escuadras paradas, el coste del paso) se miran
// aparte; esto es lo que no enseñan.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { BattleTicketSchema, FaseDeAsalto } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { fotoDePlaza, heroe, MESAS } from './batalla/tickets';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { planoDePlaza, plazaEnCampo, PLAZA } from '../src/batalla/campo/plaza';
import { sueloDe } from '../servidor-batalla/solidos';
import { alSeco, crearBatalla, datosDe, objetivosDe } from '../servidor-batalla/batalla';
import { ponerMuroDePlaza } from '../servidor-batalla/muro';
import { ESCALA } from '../servidor-batalla/escalas';
import { TORRE } from '../servidor-batalla/torres';
import { bloqueada, paso, REGLAS, type Batalla } from '../servidor-batalla/reglas';
import datosJson from './plaza/datos.json';

type P = { x: number; y: number };
const datos = datosDe(datosJson as never);
const lejos = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const tropas: [string, number][] = [['milicia_lanceros', 30], ['milicia_lanceros', 30]], ctx = MESAS.asedio!.contexto as { case: 'asedio'; value: object };

/** El asedio de la plaza de nivel `nivel` (1..5) con `brechas` brechas, ya empezado y con las dos máquinas. */
function asedio(nivel: number, brechas = 0, fase = FaseDeAsalto.UNICA, puertaAbierta = false): { b: Batalla; f: NonNullable<ReturnType<typeof plazaEnCampo>> } {
  const t = create(BattleTicketSchema, { battleId: `plaza-${nivel}-${brechas}-${fase}`, ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 },
    atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', tropas)] }, defensor: { participantes: [heroe('d1', 'D1', 'espada_escudo_mediano', tropas)] },
    contextoEstrategico: { tipo: { ...ctx, value: { ...ctx.value, fase, puertaAbierta } } as never }, mapa: { case: 'mapaAsentamiento', value: fotoDePlaza(nivel, brechas) } });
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
    expect(b.torres!.length).toBe(TORRE.torres.piedra);
    const fl = (id: string) => b.banderas!.find((x) => x.id === id)!;
    expect(bloqueada(b.banderas!, fl('defensor-C'))).toBe(true);
    fl('defensor-A').dueno = 'atacante';
    expect(bloqueada(b.banderas!, fl('defensor-C'))).toBe(true);
    fl('defensor-B').dueno = 'atacante';
    expect(bloqueada(b.banderas!, fl('defensor-C'))).toBe(false);
  });

  test('empalizada: no se sube; la máquina la golpea y una escuadra tumba un trozo en un minuto, por donde se entra', () => {
    const { b } = asedio(2);
    expect(b.escalas!.length).toBe(0);
    expect(b.torres!.length).toBe(0);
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

  test('las calles y los caminos del ticket llegan a la plaza tal cual; sin ellos, ninguno (la vista los deduce)', () => {
    const ticket = (foto: object) => create(BattleTicketSchema, { contextoEstrategico: { tipo: ctx as never }, mapa: { case: 'mapaAsentamiento', value: foto as never } });
    expect(planoDePlaza(ticket(fotoDePlaza(3, 0)))!.calles).toBeUndefined();
    const calles = [{ x: 3, y: 6, ancho: 3, alto: 3 }], caminos = [{ x: -30, y: 0, ancho: 9, alto: 3 }], p = planoDePlaza(ticket(Object.assign(fotoDePlaza(3, 0), { calles, caminos })))!;
    expect([p.calles, p.caminos]).toEqual([calles, caminos]);
  });

  test('el Tesoro de una plaza va al resultado como el objetivo `tesoro`, con quien tiene su bandera', () => {
    const { b } = asedio(5);
    expect(objetivosDe(b, [])).toEqual([{ id: 'tesoro', lado: 'defensor' }]);
    b.banderas!.find((x) => x.id === 'tesoro')!.dueno = 'atacante';
    expect(objetivosDe(b, [])).toEqual([{ id: 'tesoro', lado: 'atacante' }]);
  });

  test('con la única brecha al otro lado de la plaza, el atacante no da la vuelta: va con las escalas', () => {
    const { b } = asedio(3, 1);
    correr(b, 300, () => b.escalas!.some((e) => e.estado !== 'suelo'));
    expect(b.escalas!.some((e) => e.estado !== 'suelo')).toBe(true);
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
