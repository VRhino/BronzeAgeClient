// Las banderas de cada tipo de batalla (`servidor-batalla/banderas.ts`, docs/Analisis_Batallas_Bandidos.md §3.12): qué suministros y banderas
// trae cada tipo, dónde caen, y cómo las lee el cliente (avisos, fin y cima del HUD).
import { describe, expect, test, vi } from 'vitest';
import { alSeco, crearBatalla, datosDe, resultadoDe } from '../servidor-batalla/batalla';
import { BANDERAS_POR_TIPO } from '../servidor-batalla/banderas';
import type { BanderaVisto, Paso } from '../servidor-batalla/protocolo';
import type { Spawns } from '../src/batalla/campo/generador';
import { avisosDeBanderas, textoDelFin } from '../src/batalla/estado';
import { RazonVictoria, BattleServerAssignmentSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { create } from '@bufbuild/protobuf';
import { MESAS, ticketDe } from './batalla/tickets';
import datosJson from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { htmlMetas } = await import('../src/batalla/hud');

const datos = datosDe(datosJson as unknown as Parameters<typeof datosDe>[0]);
// el defensor abajo (y = 100), el atacante arriba (y = −100) y el eje del defensor al atacante, hacia y negativas
const SPAWNS: Spawns = { atacante: { x: 0, y: -100 }, defensor: { x: 0, y: 100 }, puntos: [], eje: { x: 0, y: -1 }, giro: 0, distancia: 100, radio: 25 };
const redondo = (p: { x: number; y: number }) => [Math.round(p.x), Math.round(p.y)];
// el asedio de la mesa trae la plaza (batallaPlaza.test.ts); sin ella, el de un ticket con el mapa de referencia
const sinPlaza = () => Object.assign(ticketDe('asedio'), { mapa: { case: undefined } });

describe('las banderas por tipo de batalla', () => {
  // las de un pueblo, con las banderas de su trazado: en batallaPuebloBanderas.test.ts; las de las avanzadas, en batallaFuerte.test.ts y
  // batallaAvanzadas.test.ts; las de bandidos con escena, en batallaBandidos.test.ts
  test.each(Object.entries(MESAS).filter(([k, m]) => !['atalaya', 'fuerte', 'ciudadela'].includes(k) && !k.startsWith('bandidos-') && !(m.contexto.value && 'pueblo' in m.contexto.value && m.contexto.value.pueblo)))('la mesa «%s»', (tipo, mesa) => {
    const t = ticketDe(tipo), b = crearBatalla(t, datos, SPAWNS, 600), plan = BANDERAS_POR_TIPO[mesa.contexto.case!];
    // el del centro ya no existe
    expect(b.suministros!.some((s) => s.id === 'centro')).toBe(false);
    if (!plan) {
      expect(b.banderas).toBeUndefined();
      expect(b.suministros!.map((s) => [s.id, s.de, s.dueno, ...redondo(s)])).toEqual([['atacante', 'atacante', 'atacante', 0, -100], ['defensor', 'defensor', 'defensor', 0, 100]]);
      return;
    }
    // el atacante, con su base; el defensor, con sus banderas y la base la última; cada bandera con un suministro del mismo bando a 25 m
    const n = plan.defensor.length;
    expect(b.banderas!.map((f) => [f.id, f.base, f.dueno])).toEqual([['atacante-A', true, 'atacante'], ...plan.defensor.map((_, i) => [`defensor-${'ABC'[i]}`, i === n - 1, 'defensor'])]);
    expect(b.suministros!.map((s) => s.id)).toEqual(b.banderas!.map((f) => f.id));
    for (const f of b.banderas!) {
      const s = b.suministros!.find((x) => x.id === f.id)!;
      // en una plaza (la mesa del asedio), en lo abierto más cercano, de 15 a 40 m
      const d = Math.round(Math.hypot(s.x - f.x, s.y - f.y));
      expect([s.de, t.mapa.case === 'mapaAsentamiento' ? d >= 15 && d <= 40 : d]).toEqual([f.de, t.mapa.case === 'mapaAsentamiento' ? true : 25]);
    }
  });

  test('el asedio: A y B delante de la placa del defensor, su base C en ella y la base del atacante en la suya', () => {
    const b = crearBatalla(sinPlaza(), datos, SPAWNS, 600);
    expect(b.banderas!.map((f) => [f.id, ...redondo(f)])).toEqual([['atacante-A', 0, -100], ['defensor-A', -45, 30], ['defensor-B', 45, 30], ['defensor-C', 0, 100]]);
  });

  test('la base del defensor sale bloqueada desde la preparación; la del atacante, no', () => {
    const b = crearBatalla(sinPlaza(), datos, SPAWNS, 600);
    expect(b.banderas!.map((f) => [f.id, f.bloqueada])).toEqual([['atacante-A', false], ['defensor-A', false], ['defensor-B', false], ['defensor-C', true]]);
  });

  test('las que caen en agua honda se acercan a su placa', () => {
    const b = crearBatalla(sinPlaza(), datos, SPAWNS, 600);
    // agua honda en la franja 0 ≤ y < 60 (celdas de 10 m desde −300): caen la A y la B del defensor (y = 30)
    const n = 60, celdas = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) celdas[j * n + i] = -300 + j * 10 >= 0 && -300 + j * 10 < 60 ? 1 : 0;
    b.noSePisa = { lado: 600, celda: 10, n, celdas };
    alSeco(b, SPAWNS);
    expect(b.banderas!.every((f) => f.y < 0 || f.y >= 60)).toBe(true);
    expect(b.suministros!.every((s) => s.y < 0 || s.y >= 60)).toBe(true);
  });

  test('tomar la base cierra el resultado con los objetivos capturados', () => {
    const t = sinPlaza(), a = create(BattleServerAssignmentSchema, { intentoAsignacionId: 'i' });
    expect(resultadoDe(t, a, [], 'atacante', 'bandera_base', [], 0, 1, 'v', []).razon).toBe(RazonVictoria.OBJETIVOS_CAPTURADOS);
  });
});

const bandera = (extra: Partial<BanderaVisto> = {}): BanderaVisto => ({ id: 'defensor-A', x: 0, y: 0, radio: 20, de: 'defensor', base: false, bloqueada: false, dueno: 'defensor', progreso: 0, tomando: null, disputado: false, ...extra });

describe('las banderas en el cliente', () => {
  test('los avisos: la que cambia de dueño, la tuya que empiezan a tomar y la base que se bloquea o desbloquea', () => {
    const base = bandera({ id: 'defensor-C', base: true, bloqueada: true });
    expect(avisosDeBanderas([bandera()], [bandera({ dueno: 'atacante' })], 'atacante')).toEqual(['Has tomado la bandera A.']);
    expect(avisosDeBanderas([bandera()], [bandera({ dueno: 'atacante' })], 'defensor')).toEqual(['El enemigo ha tomado la bandera A.']);
    expect(avisosDeBanderas([bandera()], [bandera({ tomando: 'atacante', progreso: 1 })], 'defensor')).toEqual(['El enemigo está tomando la bandera A.']);
    expect(avisosDeBanderas([base], [{ ...base, bloqueada: false }], 'atacante')).toEqual(['La base enemiga ya se puede tomar.']);
    expect(avisosDeBanderas([{ ...base, bloqueada: false }], [base], 'atacante')).toEqual(['La base enemiga vuelve a estar bloqueada.']);
    expect(avisosDeBanderas([{ ...base, bloqueada: false }], [{ ...base, bloqueada: false, dueno: 'atacante' }], 'defensor')).toEqual(['El enemigo ha tomado tu base.']);
  });

  test('el fin por bandera base, para quien la toma y para quien la pierde', () => {
    const fin = { ganador: 'atacante' as const, razon: 'bandera_base' as const, carros: [], escuadras: [] };
    expect(textoDelFin(fin, 'atacante').detalle).toBe('Has tomado la bandera base del enemigo.');
    expect(textoDelFin(fin, 'defensor')).toEqual({ titulo: 'Derrota', detalle: 'El enemigo ha tomado tu bandera base.' });
  });

  test('bajo la cima, las banderas de tu lado al del enemigo, con su dueño, el candado de la base bloqueada y las tomas en marcha', () => {
    const paso: Paso = {
      fase: 'en_curso', plazo: null, bloques: [], suministros: [], carros: [], rendicion: null,
      banderas: [bandera({ x: 50, dueno: 'atacante', tomando: 'atacante', progreso: 40 }), bandera({ id: 'defensor-C', x: 100, base: true, bloqueada: true }), bandera({ id: 'atacante-A', x: 0, de: 'atacante', dueno: 'atacante', base: true })],
    };
    const metas = (p: Paso) => htmlMetas(p, 'atacante', { x: 1, y: 0 }, new Set(), false, ''), html = metas(paso);
    expect([...html.matchAll(/class="bt-meta (\w+)/g)].map((m) => m[1])).toEqual(['mio', 'mio', 'suyo']);
    expect(html.match(/d-candado/g)).toHaveLength(1);
    expect(html).toContain('Aún no se puede tomar.');
    expect(html).toContain('Tomáis la bandera A <b>40 %</b>');
    expect(metas({ ...paso, banderas: [] })).not.toContain('bt-meta');
    // acabada la batalla, las banderas se siguen viendo, pero sin tomas
    const acabada = metas({ ...paso, fase: 'acabada' });
    expect(acabada).toContain('bt-meta');
    expect(acabada).not.toContain('bt-tomas');
  });
});
