// Saqueo de caravanas con convocatoria (0.261.19, contrato 0.66.0): la batalla llega a la proyección, quién ve el aviso urgente, la cuenta atrás, el texto,
// el «¡Asaltada!» de la flota y el contexto de la ficha de la batalla.
import { describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { contextoDe } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { BatallaVisible } from '../src/tiposDominio';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { EstadoBatalla, LadoId } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { OrigenCampamento } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { MensajeDeServidorSchema, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const { bloqueDeDatos } = await import('../src/apiCliente');
await new Promise<void>((listo) => { if (bloqueDeDatos('BATALLA', listo)) listo(); });
const { Almacen } = await import('../src/contrato/almacen');
const { proyectar, EPOCA_CONTRATO } = await import('../src/motor/proyeccion');
const { convocatoriaDelHecho, esSaqueo, faseDelAviso, fraccionQueQueda, impideUnirseASaqueo, reloj, saqueoDeCaravana, segundosParaEntrar, textoAsaltada, textoDelAviso, veElAviso } = await import('../src/ui/saqueo');
const { avisarDeConvocatoriaDeSaqueo, placasDe } = await import('../src/ui/prisa');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { htmlFichaBatalla } = await import('../src/ui/panelBatalla');
const { htmlCaravanas } = await import('../src/ui/mercadoFlota');

const AHORA = EPOCA_CONTRATO + 1_000_000;
const batalla = (o: Partial<BatallaVisible> = {}): BatallaVisible => ({
  battleId: 'b-1', estado: 'convocando', contexto: { tipo: 'saqueo_caravana', campamentoId: 'band-1', nivel: 2, origen: 'exterior', caravanaIds: ['car-1'] }, punto: { x: 20, y: 20 },
  bandos: { atacante: { faccionId: null, heroes: 0, capacidadMaxima: 0 }, defensor: { faccionId: 'f-1', heroes: 0, capacidadMaxima: 5 } },
  convocatoriaHasta: AHORA + 24_000, ladoParaUnirse: 'defensor', bloqueoCaravanaIds: ['car-1'], ...o,
});
const proy = (batallas: BatallaVisible[], extra: object = {}): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: AHORA, facciones: [{ id: 'f-1', nombre: 'Los Atridas' }], acuerdos: [], pueblos: [], ejercitos: [], heroesVisibles: [], nombresDeCompaneros: { m: 'Hektor' },
  heroe: { displayName: 'Víctor', ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [] },
  asentamientos: [{ id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: { x: 0, y: 0 }, nivel: 3, casasCompradas: ['h'], edificios: [{ tipo: 'mercado', estado: 'activo', nivelInterno: 1 }], almacen: {}, cargos: { tesoreroId: 'h' } },
    { id: 'as-2', nombre: 'Eretria', faccionId: 'f-1', posicion: { x: 50, y: 0 }, nivel: 2, edificios: [] }],
  asentamientosAvistados: [], asentamientosConocidos: [], batallas,
  caravanas: [{ id: 'car-1', nombre: 'Caravana de Eretria', origenAsentamientoId: 'as-1', destinoAsentamientoId: 'as-2', tipo: 'comercial', estado: 'en_transito', posicionActual: { x: 20, y: 20 }, carros: [], escolta: [{ tropaId: 't', cantidad: 2, heroeId: 'h' }], escoltaMercenarios: [{ heroeId: 'm', escuadras: [] }] }],
  ...extra,
}) as never;

describe('la batalla llega a la proyección', () => {
  test('estado, contexto del saqueo, convocatoria, lado para unirse y caravanas paradas', () => {
    const almacen = new Almacen();
    const aplicar = (tipo: AmbitoTipo, id: string, entidades: unknown[]) => almacen.aplicar(create(MensajeDeServidorSchema, { cuerpo: { case: 'foto', value: { ambito: { tipo, id }, version: 1n, entidades } } } as never).cuerpo as MensajeDeServidor['cuerpo']);
    aplicar(AmbitoTipo.AMBITO_HEROE, 'heroe-1', [
      { cuerpo: { case: 'heroe', value: { id: 'heroe-1', displayName: 'V', faccionId: 'f-1' } } },
      { cuerpo: { case: 'batalla', value: {
        id: 'bat-1', estado: EstadoBatalla.BATALLA_CONVOCANDO, punto: { x: 20_000n, y: 30_000n }, convocatoriaHastaMs: 5_000n, ladoParaUnirse: LadoId.DEFENSOR, bloqueoCaravanaIds: ['car-1'],
        ticket: {
          atacante: { capacidadMaxima: 0 }, defensor: { faccionId: 'f-1', capacidadMaxima: 5 },
          contextoEstrategico: { tipo: { case: 'saqueoCaravana', value: { campamentoId: 'band-1', nivel: 2, origen: OrigenCampamento.ORIGEN_DESCONTENTO, caravanas: [{ caravanaId: 'car-1' }] } } },
        },
      } } },
    ]);
    const p = proyectar({ almacen, bienvenida: { heroeId: 'heroe-1', faccionId: 'f-1' } as never, ahora: 0, gameId: 'x', mapaId: 'm' }) as ProyeccionJugador;
    const b = p.batallas[0]!;
    expect([b.battleId, b.estado, b.punto, b.convocatoriaHasta, b.ladoParaUnirse, b.ladoPropio, b.bloqueoCaravanaIds]).toEqual(['bat-1', 'convocando', { x: 20, y: 30 }, EPOCA_CONTRATO + 5_000, 'defensor', undefined, ['car-1']]);
    expect(b.contexto).toEqual({ tipo: 'saqueo_caravana', campamentoId: 'band-1', nivel: 2, origen: 'descontento', caravanaIds: ['car-1'] });
    expect(b.bandos).toEqual({ atacante: { faccionId: null, heroes: 0, capacidadMaxima: 0 }, defensor: { faccionId: 'f-1', heroes: 0, capacidadMaxima: 5 } });
    expect(esSaqueo(b)).toBe(true);
  });
});

describe('el aviso urgente', () => {
  test('el hecho trae la batalla y la caravana con su sufijo Id, y empiezaEn pasa a ms de época', () => {
    expect(convocatoriaDelHecho({ campamentoId: 'band-1', caravanaId: 'car-1', battleId: 'b-1', nivel: 2, empiezaEn: 7_000 })).toEqual({ battleId: 'b-1', caravanaId: 'car-1', empiezaEn: EPOCA_CONTRATO + 7_000 });
    expect(convocatoriaDelHecho({ caravanaId: 'car-1' })).toBeNull();
  });

  test('lo ve un héroe de la Facción que no combate ya; no el de otra Facción, ni sin Facción, ni con la batalla cerrada', () => {
    const c = { battleId: 'b-1', caravanaId: 'car-1' };
    expect(veElAviso(proy([batalla()]), c)).toBe(true);
    expect(veElAviso(proy([]), c)).toBe(true); // la batalla aún no llegó a la proyección: el hecho basta
    expect(veElAviso(proy([batalla()], { faccionId: 'f-2' }), c)).toBe(false);
    expect(veElAviso(proy([batalla()], { faccionId: undefined }), c)).toBe(false);
    expect(veElAviso(proy([batalla({ ladoPropio: 'defensor' })]), c)).toBe(false);
    expect(veElAviso(proy([batalla({ estado: 'aplicada' })]), c)).toBe(false);
    expect(veElAviso(null, c)).toBe(false);
  });

  test('la cuenta atrás va en segundos reales y se vacía con la convocatoria', () => {
    expect(segundosParaEntrar(AHORA + 24_000, AHORA)).toBe(24);
    expect(segundosParaEntrar(AHORA + 23_100, AHORA)).toBe(24);
    expect(segundosParaEntrar(AHORA - 1, AHORA)).toBe(0);
    expect(reloj(24)).toBe('0:24');
    expect(reloj(75)).toBe('1:15');
    expect(fraccionQueQueda(AHORA + 15_000, AHORA)).toBeCloseTo(0.5); // BATALLA.convocatoriaSegundos = 30
    expect(fraccionQueQueda(AHORA - 5, AHORA)).toBe(0);
  });

  test('con la convocatoria abierta: reloj; pasada, «Entrar» si la batalla sigue y admite entrar; si no, nada', () => {
    const c = { battleId: 'b-1', caravanaId: 'car-1' };
    expect(faseDelAviso(proy([batalla()]), c, AHORA)).toEqual({ fase: 'convocatoria', segundos: 24, fraccion: 0.8 });
    expect(faseDelAviso(proy([]), { ...c, empiezaEn: AHORA + 10_000 }, AHORA)).toMatchObject({ fase: 'convocatoria', segundos: 10 });
    const tarde = proy([batalla({ estado: 'en_curso', convocatoriaHasta: AHORA - 1_000 })]);
    expect(faseDelAviso(tarde, c, AHORA)).toEqual({ fase: 'entrar' });
    expect(faseDelAviso(proy([batalla({ estado: 'en_curso', convocatoriaHasta: AHORA - 1_000, ladoParaUnirse: undefined })]), c, AHORA)).toBeNull();
    expect(faseDelAviso(proy([batalla({ estado: 'aplicada', convocatoriaHasta: AHORA - 1_000 })]), c, AHORA)).toBeNull();
    expect(faseDelAviso(proy([batalla({ ladoPropio: 'defensor' })]), c, AHORA)).toBeNull(); // ya te uniste: el aviso se va
    expect(faseDelAviso(proy([]), c, AHORA)).toBeNull();
  });

  test('el texto nombra el destino de la caravana; sin ella a la vista, a tu Facción', () => {
    expect(textoDelAviso(proy([batalla()]), 'car-1')).toBe('Asaltan tu caravana de Eretria');
    expect(textoDelAviso(proy([batalla()]), 'car-9')).toBe('Asaltan una caravana de tu Facción');
  });

  test('el aviso lleva el reloj con los segundos y «Unirse»; pasada la convocatoria, «Entrar» sin reloj', () => {
    const nodo = { innerHTML: '', querySelector: () => nodo, querySelectorAll: () => [] } as unknown as HTMLElement;
    vi.stubGlobal('document', { querySelector: () => nodo, querySelectorAll: () => [] });
    estadoCliente.proyeccionUltima = proy([batalla()], { ejercitosAvistados: [] });
    avisarDeConvocatoriaDeSaqueo({ caravanaId: 'car-1', battleId: 'b-1', empiezaEn: 0 });
    const [a] = placasDe(proy([batalla()], { ejercitosAvistados: [] }), AHORA);
    expect(a).toMatchObject({ titulo: '¡Bandidos!', texto: 'Asaltan tu caravana de Eretria.', roja: true, reloj: { segundos: 24, parte: 0.8 }, si: { texto: 'Unirse', orden: 'unirseABatalla', params: { heroeId: 'h', battleId: 'b-1' } } });
    const [b] = placasDe(proy([batalla({ estado: 'en_curso', convocatoriaHasta: AHORA - 1_000 })], { ejercitosAvistados: [] }), AHORA);
    expect(b?.si?.texto).toBe('Entrar');
    expect(b?.reloj).toBeUndefined();
    vi.unstubAllGlobals();
  });
});

describe('«¡Asaltada!» en la flota', () => {
  const flota = (p: ProyeccionJugador): string => htmlCaravanas({ ...contextoDe({}), proyeccion: p, asentamiento: p.asentamientos[0]! }).html;
  test('la caravana parada por un saqueo se reconoce por bloqueoCaravanaIds, y solo con contexto de saqueo y batalla abierta', () => {
    expect(saqueoDeCaravana(proy([batalla()]), 'car-1')?.battleId).toBe('b-1');
    expect(saqueoDeCaravana(proy([batalla()]), 'car-2')).toBeUndefined();
    expect(saqueoDeCaravana(proy([batalla({ contexto: { tipo: 'asedio' } })]), 'car-1')).toBeUndefined();
    expect(saqueoDeCaravana(proy([batalla({ estado: 'aplicada' })]), 'car-1')).toBeUndefined();
  });

  test('con cuenta atrás mientras se convoca; ya empezada, «en batalla»', () => {
    expect(textoAsaltada(batalla(), AHORA)).toBe('¡Asaltada! · 0:24');
    expect(textoAsaltada(batalla({ estado: 'en_curso' }), AHORA)).toBe('¡Asaltada! · en batalla');
    expect(textoAsaltada(batalla({ convocatoriaHasta: AHORA - 1 }), AHORA)).toBe('¡Asaltada! · en batalla');
  });

  test('su carta de la flota lo lleva, y la protegida lo dice cuando ya no está asaltada', () => {
    const p = proy([batalla()]);
    const h = flota(p);
    expect(h).toContain('¡Asaltada! · 0:24');
    const despues = proy([batalla({ estado: 'aplicada' })], { caravanas: [{ ...p.caravanas[0]!, protegidaHasta: AHORA + 60 * 60_000 }] });
    const h2 = flota(despues);
    expect(h2).not.toContain('Asaltada');
    expect(h2).toContain('A salvo de bandidos');
  });
});

describe('ficha de la batalla del saqueo', () => {
  test('«Saqueo de caravana», nivel del campamento, lo que queda para entrar y la escolta', () => {
    const h = htmlFichaBatalla(proy([batalla()]), batalla(), impideUnirseASaqueo(batalla()));
    expect(h).toContain('Saqueo de caravana');
    expect(h).toContain('Se reúnen los héroes.');
    expect(h).toContain('Asaltan Bandidos II.');
    expect(h).toContain('<b>0:24</b> para entrar');
    expect(h).toContain('--l:80.0%');
    expect(h).toContain('<small><b>2</b>tuyos</small>');
    expect(h).toContain('<b>Hektor</b>');
    expect(h).toContain('data-unirse-lado=""');
    expect(h).not.toContain('disabled');
  });

  test('ya en curso no hay reloj; si el motor no te deja unirte, el botón sale deshabilitado con el motivo', () => {
    const b = batalla({ estado: 'en_curso', ladoParaUnirse: undefined });
    const h = htmlFichaBatalla(proy([b]), b, impideUnirseASaqueo(b));
    expect(h).not.toContain('para entrar');
    expect(h).toContain('disabled');
    expect(h).toContain('Ahora no puedes unirte a esta batalla');
  });

  test('la ficha de un asedio no cambia', () => {
    const b = batalla({ contexto: { tipo: 'asedio', asentamientoId: 'as-2' } });
    const h = htmlFichaBatalla(proy([b]), b, '');
    expect(h).toContain('Asedio');
    expect(h).not.toContain('Asaltan');
  });
});
