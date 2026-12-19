// El Séquito en el cliente (entrada 82, 0.239.0): lo que el cliente adelanta para enseñar solo lo que se puede hacer (`src/ui/sequitoReglas.ts`).
import { create } from '@bufbuild/protobuf';
import { describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { ContratoMercenario, HeroeProyectado } from '../src/tiposDominio';
import { AsentamientoSchema, ContratoSchema, EquipamientoSchema, EscuadraDelSequitoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { traducirOrden } from '../src/motor/ordenes';
import { plazaDeContrato } from '../src/motor/proyeccion';
import { juntos, moverEnLista, nivelesDePlaza, plazasLibres, puedeJuramentar, sequitoDelEjercito, xpParaNivel } from '../src/ui/sequitoReglas';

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

test('tu Séquito en el ejército: los que van en el tuyo y los que se pueden añadir', () => {
  const h = { sequito: [{ mercenarioId: 'a', convocatoriaId: 'c1' }, { mercenarioId: 'b', convocatoriaId: 'c2' }, { mercenarioId: 'c', disponibleParaEjercito: true }, { mercenarioId: 'd' }] } as unknown as HeroeProyectado;
  const r = sequitoDelEjercito(h, 'c1');
  expect(r.van.map((x) => x.mercenarioId)).toEqual(['a']);
  expect(r.disponibles.map((x) => x.mercenarioId)).toEqual(['c']);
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

  test('el panel Tropas enseña todas las escuadras con su Reponer dentro, y atenúa lo que no alcanza ni hay precio', async () => {
    const { htmlSequito, cablearSequito } = await import('../src/ui/sequito');
    const pintar = (c: ContratoMercenario, monedas: number) => ({ heroeId: 'h1', instante: 0, heroe: { monedas, sequito: [c], cesiones: [], mando: { xp: 0, nivel: 1, plazas: 1 } }, heroesVisibles: [], facciones: [], nombresDeCompaneros: {} } as unknown as ProyeccionJugador);
    // abre el panel con el clic de su botón, sin DOM
    const abrir = (p: ProyeccionJugador) => {
      let clic = () => {};
      const boton = { dataset: { seqPanel: 'tropas', merc: 'h7' }, addEventListener: (_: string, f: () => void) => { clic = f; } };
      cablearSequito({ querySelectorAll: (q: string) => (q === '[data-seq-panel]' ? [boton] : []), querySelector: () => null } as unknown as HTMLElement, p, async () => null, () => {});
      clic();
    };
    const p = pintar(delMotor(), 450);
    abrir(p);
    const html = htmlSequito(p, (t) => t);
    expect(html).toContain('12/20');
    expect(html).toMatch(/data-seq-reponer="h7"(?![^>]*data-escuadra)[^>]*disabled title="Te faltan 450 monedas"[^>]*>Reponer todo · 💰 900/);
    expect(html).toMatch(/data-escuadra="e1"(?![^>]*disabled)[^>]*>Reponer 8 · 💰 400/);
    expect(html).toMatch(/data-escuadra="e2"[^>]*disabled[^>]*>Reponer 15 · 💰 500/);
    expect(html).not.toMatch(/data-seq-reponer="h7" data-escuadra="e3"/);
    expect(html).not.toContain('<div class="seq-seccion">Tropa');
  });
});

describe('la carta del Séquito: Contigo y Guardar', () => {
  test('ofrece Contigo y Guardar, no «Ir a»; una orden guardar dada muestra su etiqueta', async () => {
    vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
    const { htmlSequito } = await import('../src/ui/sequito');
    const p = {
      heroeId: 'h1', faccionId: 'f-1', facciones: [], instante: 0, heroesVisibles: [], nombresDeCompaneros: { h7: 'Arnth' }, asentamientos: [], asentamientosConocidos: [], asentamientosAvistados: [], pueblos: [], avanzadas: [], caravanas: [], ejercitos: [], convocatorias: [], ejercitosAvistados: [], caravanasAvistadas: [], campamentosMercenarios: [],
      heroe: { id: 'h1', ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, monedas: 0, mando: { xp: 0, nivel: 1, plazas: 1 }, lealtades: [], escuadrones: [],
        sequito: [{ mercenarioId: 'h7', trabajo: 'servicio_personal', orden: { tipo: 'guardar', objetivo: { campo: 'asentamientoId', id: 'as-1' } }, escuadras: [] }] },
    } as unknown as ProyeccionJugador;
    const html = htmlSequito(p, (s) => s);
    expect(html).toContain('data-seq-orden="conmigo"');
    expect(html).toContain('data-seq-orden="guardar"');
    expect(html).not.toContain('data-seq-orden="ir_a"');
    expect(html).toContain('<strong>Guardar</strong>');
  });
});
