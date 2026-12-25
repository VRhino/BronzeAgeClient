// El campamento de mercenarios por dentro: qué ventanas hay según vivas allí o estés de paso, con qué pagas en su Mercado y la Caravana de Fundación que se compra entre todos.
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { botones, contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { CampamentoMercenarios } from '../src/tiposDominio';
import type { ContextoCampamento } from '../src/ui/ganchos';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
vi.mock('../src/ui/dialogo', () => ({ confirmar: async () => true }));
vi.mock('../src/ui/avisos', async (original) => ({ ...(await original<object>()), mostrar: vi.fn() }));

const { costoDeRefundacion } = await import('../src/apiCliente');
const { bolsaDe, cablearCampamento, htmlBarraCampamento, htmlBlasonCampamento, htmlCampamento, plazaDeCampamento, ventanasDeCampamento } = await import('../src/ui/campamento');
const { cablearMercadoDeCampamento, htmlMercadoDeCampamento } = await import('../src/ui/campamentoMercado');
const { cablearFondo, htmlFondo } = await import('../src/ui/campamentoFondo');
const { elegirPago } = await import('../src/ui/baseTropas');

beforeAll(async () => { await new Promise<void>((listo) => { if (costoDeRefundacion(listo)) listo(); }); });
beforeEach(() => { elegirPago('almacenPersonal'); });

interface Caso { vive?: boolean; carro?: Record<string, number>; almacen?: Record<string, number>; p?: object; c?: Partial<CampamentoMercenarios> }
/** Dentro del campamento con tu columna: de paso, o viviendo en él. */
function dentro({ vive = false, carro = { oro: 100 }, almacen = { oro: 900 }, p = {}, c = {} }: Caso = {}): ContextoCampamento {
  const campamento = { id: 'camp-1', posicion: { x: 0, y: 0 }, origen: 1, edificios: ['barracon', 'vivienda', 'vivienda'], residentesIds: vive ? ['h', 'heroe-3'] : ['heroe-3'], eligieronComoInicial: 0, mercado: { madera: 200, trigo: 80, cobre: 0 }, fondos: {}, ...c } as CampamentoMercenarios;
  const base = contextoDe({}, {
    campamentosMercenarios: [campamento], asentamientos: [], ejercitos: [{ id: 'ej-1', liderId: 'h', participantes: [{ heroeId: 'h' }], posicionActual: { x: 0, y: 0 }, suministro: carro }],
    mercadoCampamento: { precios: { madera: 0.5, trigo: 0.4, cobre: 2, oro: 1 }, cupoRestante: { madera: 30 }, ...(vive ? { reclutamiento: { tropas: [], poblacion: 60, topePoblacion: 90 } } : {}) }, ...p,
    heroe: { classDefinitionId: 'arco_lanza', viveres: 12, residenciaId: vive ? 'camp-1' : null, ubicacion: { tipo: 'mercenarios', campamentoId: 'camp-1' }, almacenPersonal: almacen, capacidadAlmacenPersonal: 1000, escuadrones: [] },
  } as never);
  return { ...base, asentamiento: plazaDeCampamento(campamento), campamento, ejecutarConDatos: vi.fn(async () => ({ error: null, datos: { cantidad: 10, oro: 5 } })) } as unknown as ContextoCampamento;
}
/** Una ventana del campamento en uso. */
const abre = <C extends ContextoCampamento>(html: (c: C) => { html: string }, cablear: (c: C) => void, c: C) => ({ c, ...enUso(html as never, cablear as never, c) });

describe('qué hay y para quién', () => {
  const ids = (x: Caso): string[] => { const c = dentro(x); return ventanasDeCampamento(c.proyeccion, c.campamento).map(([id]) => id); };
  test('reclutar, solo si vives allí; mercenarios, solo si se ofrece alguno', () => {
    expect(ids({})).toEqual(['base', 'tablon', 'mercado', 'armeria', 'taberna', 'fondo']);
    expect(ids({ vive: true, c: { tablon: [{ heroeId: 'heroe-30' }] as never } })).toEqual(['base', 'tablon', 'reclutamiento', 'mercado', 'armeria', 'mercenarios', 'taberna', 'fondo']);
  });
  test('sin Facción no hay taberna ni caravana; con una ciudad de tu Facción, ni caravana ni tablón', () => {
    expect(ids({ p: { faccionId: null } })).toEqual(['base', 'tablon', 'mercado', 'armeria']);
    expect(ids({ p: { asentamientosConocidos: [{ asentamientoId: 'as-1', faccionId: 'f', posicion: { x: 0, y: 0 } }] } })).toEqual(['base', 'mercado', 'armeria', 'taberna']);
  });
  test('arriba dice si vives allí, cuántos viven y, en la barra, con qué pagas, los víveres y los reclutas', () => {
    const paso = dentro(), casa = dentro({ vive: true });
    expect(texto(htmlBlasonCampamento(paso.proyeccion, paso.campamento))).toContain('Estás de paso 1 héroe vive aquí');
    expect(texto(htmlBlasonCampamento(casa.proyeccion, casa.campamento))).toContain('Vives aquí 2 héroes viven aquí');
    expect(texto(htmlBarraCampamento(paso.proyeccion, paso.campamento))).toMatch(/^100 12 \//);
    expect(texto(htmlBarraCampamento(casa.proyeccion, casa.campamento))).toMatch(/^900 12 \/ \d+ 60 \/ 90$/);
  });
  test('de paso te puedes mudar; viviendo allí, ya no se ofrece', async () => {
    const f = abre(htmlCampamento, cablearCampamento, dentro());
    await f.toca('data-vivir');
    expect(f.c.ejecutar).toHaveBeenCalledWith('residirEnCampamento', { heroeId: 'h', campamentoId: 'camp-1' });
    expect(f.ve()).toMatch(/data-ir="reclutamiento" disabled/);
    const casa = htmlCampamento(dentro({ vive: true })).html;
    expect(casa).not.toContain('data-vivir');
    expect(casa).toContain('data-ir="reclutamiento">');
  });
});

describe('el Mercado del campamento', () => {
  const mercado = (x?: Caso) => abre(htmlMercadoDeCampamento, cablearMercadoDeCampamento, dentro(x));
  const enVenta = (h: string): string[] => [...h.matchAll(/data-bien="(\w+)"/g)].map((m) => m[1]!);
  /** El clic en «Comprar», que escucha la tarjeta entera. */
  const comprar = async (c: ContextoCampamento): Promise<void> => {
    let clic: (ev: unknown) => unknown = () => {};
    const b = botones(), cuerpo = { ...b.cuerpo, querySelectorAll: b.cuerpo.querySelectorAll, querySelector: (s: string) => (s === '.st-compra' ? { addEventListener: (_: string, g: typeof clic) => { clic = g; } } : null) };
    cablearMercadoDeCampamento({ ...c, cuerpo: cuerpo as never });
    await clic({ target: { closest: () => ({ disabled: false }) } });
  };
  beforeEach(async () => { const f = mercado({ vive: true }); if (htmlMercadoDeCampamento(f.c).ficha) { const b = botones(); cablearMercadoDeCampamento({ ...f.c, cuerpo: b.cuerpo }); await b.tocar('data-ficha-x'); } });

  test('de paso ve todo lo que se vende, menos el trigo, y paga con su carro', async () => {
    const f = mercado();
    expect(enVenta(f.ve()).sort()).toEqual(['cobre', 'madera']);
    expect(f.ve()).not.toContain('data-pagar');
    await f.toca('data-bien', 'madera');
    expect(texto(f.ve())).toContain('Comprar 10 por 5');
    expect(texto(f.ve())).not.toContain('Hoy te venden');
    await comprar(f.c);
    expect(f.c.ejecutarConDatos).toHaveBeenCalledWith('comprarEnCampamento', { recurso: 'madera', cantidad: 10, campamentoId: 'camp-1', pagarCon: 'carro' });
  });
  test('quien vive allí paga con su almacén o con su carro, compra trigo y tiene un tope al día', async () => {
    const f = mercado({ vive: true });
    expect(enVenta(f.ve())).toContain('trigo');
    await f.toca('data-bien', 'madera');
    expect(texto(f.ve())).toContain('Hoy te venden 30 más');
    await comprar(f.c);
    expect(f.c.ejecutarConDatos).toHaveBeenCalledWith('comprarEnCampamento', expect.objectContaining({ pagarCon: 'almacenPersonal' }));
    await f.toca('data-pagar', 'carro');
    expect(bolsaDe(f.c.proyeccion, f.c.campamento)?.con).toBe('carro');
    expect(enVenta(f.ve())).not.toContain('trigo');
  });
  test('lo que no puedes comprar dice por qué', async () => {
    const porque = async (x: Caso, bien: string): Promise<string> => { const f = mercado(x); await f.toca('data-bien', bien); const t = texto(f.ve()); expect(f.ve()).not.toContain('data-comprar'); await f.toca('data-bien', bien); return t; };
    expect(await porque({}, 'cobre')).toContain('No queda: hay que esperar a que repongan.');
    expect(await porque({ carro: {} }, 'madera')).toContain('No te llega el oro ni para una.');
    expect(await porque({ carro: { oro: 100, piedra: 401 } }, 'madera')).toContain('No cabe nada más en el carro de tu columna.');
    expect(await porque({ vive: true, p: { mercadoCampamento: { precios: { madera: 0.5 }, cupoRestante: { madera: 0 } } } }, 'madera')).toContain('Ya has comprado todo lo que te venden hoy.');
  });
  test('sin columna y sin vivir allí no hay con qué pagar', () => {
    expect(texto(mercado({ p: { ejercitos: [] } }).ve())).toContain('No llevas con qué pagar');
  });
});

describe('la Caravana de Fundación entre todos', () => {
  const fondo = (x?: Caso) => abre(htmlFondo, cablearFondo, dentro(x));
  const precio = (): Record<string, number> => costoDeRefundacion()!;
  /** Todo lo que pide, salvo `menos` de madera. */
  const casi = (menos: number): Record<string, number> => ({ ...precio(), madera: precio()['madera']! - menos });

  test('se pone de 10 en 10, o lo que falte, con lo que llevas', async () => {
    const f = fondo({ carro: { madera: 40 } });
    await f.toca('data-poner', 'madera');
    expect(f.c.ejecutar).toHaveBeenCalledWith('aportarARefundacion', { recurso: 'madera', cantidad: 10, lado: 'carro' });
    const poco = fondo({ carro: { madera: 40 }, c: { fondos: { f: casi(3) } } });
    await poco.toca('data-poner', 'madera');
    expect(poco.c.ejecutar).toHaveBeenCalledWith('aportarARefundacion', { recurso: 'madera', cantidad: 3, lado: 'carro' });
    expect(fondo({ carro: {} }).ve()).toMatch(/data-poner="madera"[^>]* disabled/);
  });
  test('quien vive allí pone primero de su almacén y después de su carro', async () => {
    const f = fondo({ vive: true, almacen: { madera: 4 }, carro: { madera: 40 } });
    await f.toca('data-poner', 'madera');
    await vi.waitFor(() => expect(f.c.ejecutar).toHaveBeenCalledTimes(2));
    expect((f.c.ejecutar as ReturnType<typeof vi.fn>).mock.calls.map(([, x]) => x)).toEqual([{ recurso: 'madera', cantidad: 4, lado: 'almacen' }, { recurso: 'madera', cantidad: 6, lado: 'carro' }]);
  });
  test('«Poner todo» no pone más de lo que falta', async () => {
    const f = fondo({ carro: { madera: 9999, oro: 50 }, c: { fondos: { f: casi(25) } } });
    await f.toca('data-poner-todo');
    expect((f.c.ejecutar as ReturnType<typeof vi.fn>).mock.calls).toEqual([['aportarARefundacion', { recurso: 'madera', cantidad: 25, lado: 'carro' }]]);
  });
  test('lo puesto se saca, y vuelve a donde guardas las cosas', async () => {
    const f = fondo({ c: { fondos: { f: { madera: 7 } } } }), casa = fondo({ vive: true, c: { fondos: { f: { madera: 70 } } } });
    await f.toca('data-sacar', 'madera');
    expect(f.c.ejecutar).toHaveBeenCalledWith('retirarDeRefundacion', { recurso: 'madera', cantidad: 7, lado: 'carro' });
    await casa.toca('data-sacar', 'madera');
    expect(casa.c.ejecutar).toHaveBeenCalledWith('retirarDeRefundacion', { recurso: 'madera', cantidad: 10, lado: 'almacen' });
  });
  test('completo, se compra; ya comprada, se sale con ella mientras siga dentro', async () => {
    const f = fondo({ c: { fondos: { f: precio() } } });
    expect(f.ve()).not.toContain('data-poner');
    await f.toca('data-comprar-caravana');
    expect(f.c.ejecutar).toHaveBeenCalledWith('comprarCaravanaDeRefundacion', {});
    const lista = (estado: string) => fondo({ p: { caravanas: [{ id: 'car-9', tipo: 'construccion', origenCampamentoId: 'camp-1', faccionId: 'f', estado }] } as Partial<ProyeccionJugador> });
    const l = lista('disponible');
    await l.toca('data-salir-con-ella');
    expect(l.c.salir).toHaveBeenCalled();
    expect(lista('en_viaje').ve()).not.toContain('data-salir-con-ella');
  });
});
