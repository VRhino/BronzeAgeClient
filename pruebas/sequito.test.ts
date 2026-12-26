// El Séquito en el cliente (entrada 82, 0.239.0): lo que el cliente adelanta para enseñar solo lo que se puede hacer (`src/ui/sequitoReglas.ts`).
import { create } from '@bufbuild/protobuf';
import { describe, expect, test, vi } from 'vitest';
import { botones } from './plaza/contexto';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { ContextoBase } from '../src/ui/baseComun';
import type { ContratoMercenario, HeroeProyectado } from '../src/tiposDominio';
import { AsentamientoSchema, ContratoSchema, EquipamientoSchema, EscuadraDelSequitoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { traducirOrden } from '../src/motor/ordenes';
import { plazaDeContrato } from '../src/motor/proyeccion';
import { juntos, moverEnLista, nivelesDePlaza, plazasLibres, puedeJuramentar, xpParaNivel } from '../src/ui/sequitoReglas';

const reglas = { plazas: [{ nivel: 50, plazas: 4 }, { nivel: 1, plazas: 1 }, { nivel: 25, plazas: 3 }, { nivel: 10, plazas: 2 }], costeBase: 100, costePorNivel: 20 };
const u = (x: object) => x as HeroeProyectado['ubicacion'];
const yo = (ubicacion: object) => ({ heroeId: 'h1', heroe: { ubicacion: u(ubicacion) } }) as unknown as ProyeccionJugador;
const merc = (ubicacion?: object) => ({ mercenarioId: 'h7', ubicacion: ubicacion && u(ubicacion) }) as ContratoMercenario;

describe('Mando', () => {
  test('la XP de cada nivel, como Mechanics §3.4 (el 10 → 1.620, el 25 → 7.920, el 50 → 28.420)', () => {
    expect([1, 10, 25, 50].map((n) => xpParaNivel(n, reglas))).toEqual([0, 1620, 7920, 28420]);
  });
  test('los niveles que abren cada plaza, de la primera a la última', () => expect(nivelesDePlaza(reglas)).toEqual([1, 10, 25, 50]));
});

describe('juntos', () => {
  test('dentro de la misma plaza, sí', () => {
    expect(juntos(yo({ tipo: 'asentamiento', asentamientoId: 'as-1' }), merc({ tipo: 'asentamiento', asentamientoId: 'as-1' }))).toBe(true);
  });
  test('en otra plaza, sin saber dónde está o en la misma columna, no', () => {
    expect(juntos(yo({ tipo: 'asentamiento', asentamientoId: 'as-1' }), merc({ tipo: 'asentamiento', asentamientoId: 'as-2' }))).toBe(false);
    expect(juntos(yo({ tipo: 'asentamiento', asentamientoId: 'as-1' }), merc())).toBe(false);
    expect(juntos(yo({ tipo: 'columna', ejercitoId: 'ej-1' }), merc({ tipo: 'columna', ejercitoId: 'ej-1' }))).toBe(false);
  });
});

test('plazas libres: las del Mando menos el Séquito y las cesiones aceptadas', () => {
  const h = { mando: { xp: 0, nivel: 25, plazas: 3 }, sequito: [{}], cesiones: [{ aceptada: true }, { aceptada: false }] } as unknown as HeroeProyectado;
  expect(plazasLibres(h)).toBe(1);
  expect(plazasLibres({ ...h, sequito: [{}, {}, {}] } as unknown as HeroeProyectado)).toBe(0);
});

test('mover en la lista de prioridad', () => {
  expect(moverEnLista(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
  expect(moverEnLista(['a', 'b', 'c'], 'a', 9)).toEqual(['b', 'c', 'a']);
});

describe('jurarlo', () => {
  const p = (valor: number) => ({ heroe: { lealtades: [{ mercenarioId: 'h7', valor, descuentoPct: 0 }] } }) as unknown as ProyeccionJugador;
  const c = (x: object) => ({ mercenarioId: 'h7', trabajo: 'servicio_personal', ...x }) as ContratoMercenario;
  test('personal, con la lealtad al tope y sin juramentar: sí', () => expect(puedeJuramentar(p(100), c({}))).toBe(true));
  test('sin el tope, juramentado ya, cedido o acabando: no', () => {
    expect(puedeJuramentar(p(99), c({}))).toBe(false);
    expect(puedeJuramentar(p(100), c({ juramentado: true }))).toBe(false);
    expect(puedeJuramentar(p(100), c({ trabajo: 'permanente' }))).toBe(false);
    expect(puedeJuramentar(p(100), c({ finAplazado: 'plazo' }))).toBe(false);
  });
});

describe('reponer la tropa del mercenario (contrato 0.43.0)', () => {
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
  const esc = (id: string, cantidad: number, precioReponer?: bigint) => create(EscuadraDelSequitoSchema, { id, tropaId: 'lancero', cantidad, unidades: 20, precioReponer });
  const delMotor = () => plazaDeContrato(create(AsentamientoSchema, { id: 'as-1', contratos: [create(ContratoSchema, { mercenarioId: 'h7', equipamiento: create(EquipamientoSchema, {}), precioReponerTodo: 900n, escuadras: [esc('e1', 12, 400n), esc('e2', 5, 500n), esc('e3', 20)] })] }), 0).asentamiento.contratos![0]!;

  test('la proyección lleva unidades, el precio de cada escuadra y el total; sin precio, nada', () => {
    const c = delMotor();
    expect(c.precioReponerTodo).toBe(900);
    expect(c.escuadras!.map((x) => [x.unidades, x.precioReponer])).toEqual([[20, 400], [20, 500], [20, undefined]]);
  });

  test('la orden llega como reponer_mercenario, con o sin escuadra', () => {
    expect(traducirOrden('reponerMercenario', { mercenarioId: 'h7', escuadraId: 'e1' })).toMatchObject({ case: 'reponerMercenario', value: { mercenarioId: 'h7', escuadraId: 'e1' } });
    expect(traducirOrden('reponerMercenario', { mercenarioId: 'h7' }).value).not.toHaveProperty('escuadraId');
  });

  test('sus tropas: cada una con su «Reponer», apagado si no alcanza, y sin él si está entera', async () => {
    const { mira, tocar } = await sequito({ sequito: [delMotor()], monedas: 450 });
    tocar('data-parte-merc', 'tropas');
    const html = mira();
    expect(html).toContain('12<small>/20</small>');
    expect(html).toMatch(/data-cura-todas disabled/);
    expect(html).toMatch(/data-cura="e1"(?![^>]*disabled)/);
    expect(html).toMatch(/data-cura="e2"[^>]*disabled/);
    expect(html).not.toContain('data-cura="e3"');
  });
});

/** La pestaña Séquito sin DOM, con ese héroe. */
async function sequito(heroe: object) {
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
  const { PESTANA_SEQUITO } = await import('../src/ui/sequito'), b = botones(), ejecutar = vi.fn(async () => null);
  const proyeccion = {
    heroeId: 'h1', faccionId: 'f-1', facciones: [], instante: 0, heroesVisibles: [], nombresDeCompaneros: { h7: 'Arnth' }, asentamientos: [{ id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', posicion: { x: 0, y: 0 } }], asentamientosConocidos: [], asentamientosAvistados: [], pueblos: [], avanzadas: [], caravanas: [], ejercitos: [], convocatorias: [], ejercitosAvistados: [], campamentosBandidos: [], relaciones: [],
    heroe: { id: 'h1', ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, monedas: 0, mando: { xp: 0, nivel: 1, plazas: 1 }, lealtades: [], cesiones: [], escuadrones: [], inventario: [], ...heroe },
  } as unknown as ProyeccionJugador;
  const c = { proyeccion, cuerpo: b.cuerpo, ejecutar, irA: () => null, repintar: () => PESTANA_SEQUITO.cablear(c) } as unknown as ContextoBase;
  PESTANA_SEQUITO.cablear(c);
  return { tocar: b.tocar, ejecutar, mira: () => PESTANA_SEQUITO.pintar(c).html };
}

test('su contrato: el nivel, la barra del rango y el renombre que lleva, aunque el mercenario no esté a la vista', async () => {
  const ficha = { rango: 2, rangoId: 'veterano', renombre: 120, renombreSiguienteRango: 300 };
  const { asentamiento: { contratos } } = plazaDeContrato(create(AsentamientoSchema, { id: 'as-1', contratos: [create(ContratoSchema, { mercenarioId: 'h7', trabajo: 'servicio_personal', nivel: 6, renombre: 50, ficha })] }));
  const { mira, tocar } = await sequito({ sequito: contratos });
  tocar('data-parte-merc', 'contrato');
  expect(mira()).toContain('Tuyo, nivel 6');
  expect(mira()).toContain('Renombre 120');
  expect(mira()).toContain('Le faltan 180 para subir de rango. Al acabar su contrato gana 50 más.');
});

test('sus órdenes: Contigo o Que guarde un sitio, con la que tiene marcada', async () => {
  const { mira, tocar, ejecutar } = await sequito({ sequito: [{ mercenarioId: 'h7', trabajo: 'servicio_personal', orden: { tipo: 'guardar', objetivo: { campo: 'asentamientoId', id: 'as-1' } }, escuadras: [] }] });
  tocar('data-parte-merc', 'ordenes');
  expect(mira()).toContain('data-orden="contigo" aria-pressed="false"');
  expect(mira()).toContain('data-orden="guardar" aria-pressed="true"');
  expect(mira()).toMatch(/data-guarda="asentamientoId:as-1" aria-pressed="true"/);
  await tocar('data-orden', 'contigo');
  expect(ejecutar).toHaveBeenCalledWith('ordenarMercenario', { mercenarioIds: ['h7'], tipo: 'unirse', objetivo: { heroeId: 'h1' } });
});
