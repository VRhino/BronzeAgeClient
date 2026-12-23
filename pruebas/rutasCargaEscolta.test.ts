// Carga y escolta a la vista (peticiones del playtest 2026-12-07, §5 y §7): la ruta enseña lo que lleva la caravana y quién la guarda; sin el cargo no se toca la ruta, pero sí se le da
// escolta mientras espera en casa, tropa tuya o los mercenarios que puedes mandar; y el Maestro la llama a casa si va con un ejército (motor 0.99).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { cablearCaravanas, htmlCaravanas } = await import('../src/ui/mercadoFlota');
const { cablearRutas, htmlRutas } = await import('../src/ui/mercadoRutas');
const { mirando } = await import('../src/ui/mercadoComun');
const { htmlCaravanasAdjuntas } = await import('../src/ui/caravanasAdjuntas');
const { textoDeHechoMercenario } = await import('../src/ui/mercenarios');
const { explicarError: textoDeRechazo } = await import('../src/ui/erroresServidor');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const AQUI = { x: 0, y: 0 };
const EN_PLAZA = { tipo: 'asentamiento', asentamientoId: 'as-1' };
const parada = { recoger: [], esperarExistencias: false, dejar: [], desecharSobrante: false };
const encargo = { modo: 'ruta', destinoAsentamientoId: 'as-2', paradaOrigen: parada, paradaDestino: parada, vueltas: 0, paradaActual: 'origen', fase: '', cancelado: false };
const caravana = (extra: object = {}) => ({
  id: 'car-1', tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'esperando', posicionActual: AQUI, encargo, contenido: { trigo: 40 }, carros: [{ tipoCarro: 'basico', animal: 'buey' }],
  escoltaIds: ['esc-1'], escolta: [{ tropaId: 'lancero', cantidad: 12, heroeId: 'h2' }], escoltaLiderazgo: { usado: 10, cupo: 100 }, ...extra,
});
const contexto = (c: object, plaza: object = {}, p: object = {}) => contextoDe({ cargos: { gobernadorId: 'otro' }, ...plaza } as never, {
  caravanas: [c], nombresDeCompaneros: { h2: 'Hektor', 'heroe-6': 'Aquiles' }, facciones: [{ id: 'f', miembros: [{ heroeId: 'h', residenciaId: 'as-1', cargos: [] }] }], ...p,
  heroe: { ubicacion: EN_PLAZA, escuadrones: [{ id: 'esc-9', nombre: 'Mi escuadra', tropaId: 'lancero', cantidad: 5, costeLiderazgo: 5, enGuarnicion: false, contenedor: { tipo: 'campamento' } }], ...(p as { heroe?: object }).heroe },
} as never);
const rutas = (...x: Parameters<typeof contexto>) => enUso(htmlRutas, cablearRutas, contexto(...x));
const flota = async (...x: Parameters<typeof contexto>) => { mirando.caravana = null; const f = enUso(htmlCaravanas, cablearCaravanas, contexto(...x)); await f.toca('data-caravana', 'car-1'); return f; };
const verEscolta = async (...x: Parameters<typeof contexto>) => { const f = await flota(...x); await f.toca('data-escoltar'); return f; };

describe('la ruta, para quien vive en la plaza', () => {
  it('sin cargo: ve lo que lleva y quién la guarda, puede darle escolta y no toca la ruta', () => {
    const h = rutas(caravana()).ve();
    expect(texto(h)).toMatch(/40 de 500/);
    expect(h).toContain('data-escolta');
    expect(h).not.toMatch(/data-(cambiar|ultima|ya)[ >]/);
    expect(texto(h)).toContain('Las rutas las llevan el Gobernador, el Tesorero y el Maestro de Caravanas.');
  });
  it('en camino, la escolta se ve y no se cambia', async () => {
    expect(rutas(caravana({ estado: 'en_transito' })).ve()).not.toContain('data-escolta');
    const h = (await flota(caravana({ estado: 'en_transito' }))).ve();
    expect(texto(h)).toContain('12 hombres, de Hektor');
    expect(h).not.toContain('data-escoltar');
  });
  it('con el cargo se cambia, se le da la última vuelta y se la manda volver', () => {
    const h = rutas(caravana(), { cargos: { gobernadorId: 'h' } }).ve();
    for (const x of ['data-cambiar', 'data-ultima', 'data-ya']) expect(h, x).toContain(x);
  });

  it('una plaza sin ninguna caravana puede mirar una ciudad del mapa', () => {
    const c = contextoDe({}, { asentamientosConocidos: [{ asentamientoId: 'as-2', nombre: 'Tirinto', faccionId: 'f', posicion: { x: 40, y: 0 } }], plazasPropias: [], caminos: [] } as never);
    htmlRutas(c).mapa!.tocar('as-2');
    expect(texto(htmlRutas(c).html)).toContain('Tirinto');
    expect(htmlRutas(c).pie).toContain('Ninguna caravana libre en casa');
    enUso(htmlRutas, cablearRutas, c).toca('data-dejar');
  });
});

describe('los mercenarios en la escolta', () => {
  const contrato = (id: string, extra: object = {}) => ({ mercenarioId: id, trabajo: 'permanente', ubicacion: EN_PLAZA, ...extra });
  const rey = { facciones: [{ id: 'f', miembros: [{ heroeId: 'h', residenciaId: 'as-1', cargos: ['rey'] }] }] };
  const ofrecidos = async (...x: Parameters<typeof contexto>): Promise<(string | undefined)[]> => [...(await verEscolta(...x)).ve().matchAll(/data-meter="([^"]+)"/g)].map((m) => m[1]);
  it('los de tu Séquito que están en la plaza, y no los que están en otra', async () => {
    const sequito = [contrato('heroe-6', { comandanteId: 'h', trabajo: 'servicio_personal' }), contrato('heroe-7', { comandanteId: 'h', ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-9' } })];
    expect(await ofrecidos(caravana(), {}, { heroe: { sequito } })).toEqual(['heroe-6']);
  });
  it('los de la plaza, solo a quien puede mandarlos; y no dos veces el que ya va', async () => {
    const plaza = { contratos: [contrato('heroe-6')] };
    expect(await ofrecidos(caravana(), plaza, rey)).toEqual(['heroe-6']);
    expect(await ofrecidos(caravana(), plaza)).toEqual([]);
    const va = await verEscolta(caravana({ escoltaMercenarios: [{ heroeId: 'heroe-6', escuadras: [] }] }), plaza, rey);
    expect(va.ve()).toContain('data-despide="heroe-6"');
    expect(va.ve()).not.toContain('data-meter');
  });
  it('en camino se ven con su tropa y no se sacan', async () => {
    const h = (await flota(caravana({ estado: 'en_transito', escoltaMercenarios: [{ heroeId: 'heroe-6', escuadras: [{ tropaId: 'lancero', cantidad: 12, heroeId: 'heroe-6' }] }] }), {}, rey)).ve();
    expect(texto(h)).toMatch(/Aquiles .*12/);
    expect(h).not.toMatch(/data-(meter|despide)/);
  });
  it('los hechos y los rechazos tienen texto', () => {
    expect(textoDeHechoMercenario('mercenarios.entra_en_caravana', { mercenario: 6, caravana: 1 }, null)).toContain('entra en una caravana');
    expect(textoDeHechoMercenario('mercenarios.sale_de_caravana', { mercenario: 6, caravana: 1, enLaPlaza: 1 }, null)).toContain('en la plaza');
    expect(textoDeHechoMercenario('mercenarios.sale_de_caravana', { mercenario: 6, caravana: 1, enLaPlaza: 0 }, null)).toContain('en el mapa');
    for (const c of ['mercenario.no_esta_presente', 'mercenario.ya_va_en_caravana', 'mercenario.no_va_en_la_caravana']) expect(textoDeRechazo(c)).not.toBe(c);
  });
});

describe('llamarla a casa', () => {
  it('la que va con un ejército o está en otra plaza, y solo quien manda la flota', async () => {
    const fuera = (estado: string) => caravana({ estado, encargo: undefined, posicionActual: { x: 300, y: 200 } });
    for (const estado of ['adjunta', 'aparcada']) {
      expect((await flota(fuera(estado), { cargos: { maestroCaravanasId: 'h' } })).ve(), estado).toContain('data-llamar');
      expect((await flota(fuera(estado), { cargos: { generalId: 'h' } })).ve(), estado).not.toContain('data-llamar');
    }
  });
});

describe('lo que llevas en el mundo', () => {
  it('enseña la escolta de sus caravanas escuadra a escuadra', () => {
    const col = { id: 'ej-1', tipo: 'ejercito', liderId: 'h', participantes: [{ heroeId: 'h' }], caravanasAdjuntasIds: ['car-1'], escuadronIds: [], posicionActual: AQUI, estado: 'quieto' };
    expect(htmlCaravanasAdjuntas(contexto(caravana({ estado: 'adjunta' }), {}, { ejercitos: [col] }).proyeccion)).toContain('<b>12</b>de Hektor');
  });
});
