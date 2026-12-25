// La caravana «en taller» (0.261.14; ventana nueva en la 0.271.106): los carros, los animales y la escolta se tocan allí; sacarla pide un carro con su animal; una caravana en el taller
// no se ofrece para nada más. Y los carros sueltos de la plaza, que se enganchan desde allí.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const almacenamiento = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => almacenamiento.get(k) ?? null, setItem: (k: string, v: string) => void almacenamiento.set(k, v) });

const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { cablearCaravanas, htmlCaravanas } = await import('../src/ui/mercadoFlota');
const { caravanasLibres } = await import('../src/ui/flotaLogica');
const { mirando } = await import('../src/ui/mercadoComun');
const { traducirOrden } = await import('../src/motor/ordenes');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const AQUI = { x: 0, y: 0 };
const buey = { tipoCarro: 'basico', animal: 'buey' };
const a = { edificios: [{ id: 'm', tipo: 'mercado', estado: 'activo', nivelInterno: 1 }], almacen: { madera: { cantidad: 100, capacidad: 1000 }, oro: { cantidad: 100, capacidad: 1000 } }, cargos: { tesoreroId: 'h' }, carrosLibres: [buey] } as never;
const car = (id: string, estado: string, carros: object[] = [buey], extra: object = {}) => ({ id, tipo: 'comercial', origenAsentamientoId: 'as-1', estado, posicionActual: AQUI, carros, ...extra });
const flota = (caravanas: object[], plaza: object = a) => { const c = contextoDe(plaza, { caravanas } as never); return { c, ...enUso(htmlCaravanas, cablearCaravanas, c) }; };
/** La ventana con esa caravana abierta. */
const una = async (x: { id: string }, plaza?: object, otras: object[] = []) => { mirando.caravana = null; const f = flota([x, ...otras], plaza); await f.toca('data-caravana', x.id); return f; };

describe('qué se puede según dónde esté', () => {
  test('en casa: «Al taller», y ni carros ni escolta que tocar', async () => {
    const { ve } = await una(car('car-1', 'disponible'));
    expect(ve()).toContain('data-al-taller');
    expect(ve()).not.toMatch(/data-(terminar|deshacer|otro-carro|carro|suelto|escoltar)[ =]/);
  });
  test('en el taller: sacarla, deshacerla, otro carro, los sueltos y la escolta', async () => {
    const { ve } = await una(car('car-2', 'en_taller'));
    for (const x of ['data-terminar', 'data-deshacer', 'data-otro-carro', 'data-carro="0"', 'data-suelto="0"', 'data-escoltar']) expect(ve(), x).toContain(x);
    expect(texto(ve())).toContain('En el taller del carretero');
    expect(ve()).not.toContain('data-al-taller');
  });
  test('sin un carro con su animal no se saca, y dice por qué; ni se manda a ningún sitio', async () => {
    const sin = await una(car('car-3', 'en_taller', [{ tipoCarro: 'basico' }]));
    expect(sin.ve()).toMatch(/data-terminar[^>]* disabled/);
    expect(texto(sin.ve())).toContain('Ponle un carro con su animal');
    expect((await una(car('car-3', 'en_taller'))).ve()).not.toMatch(/data-terminar[^>]* disabled/);
    expect((await una(car('car-3', 'disponible', [{ tipoCarro: 'basico' }]))).ve()).not.toMatch(/data-enviar|data-dar-ruta/);
  });
  test('un Recluta ni la crea, ni la toca en el taller, ni la manda; escoltarla y descargarla, sí', async () => {
    const abre = async (x: { id: string }): Promise<string> => {
      mirando.caravana = null;
      const c = contextoDe(a, { caravanas: [x], facciones: [{ id: 'f', miembros: [{ heroeId: 'h', rango: 'recluta', cargos: [] }] }] } as never, { cargo: null }), f = enUso(htmlCaravanas, cablearCaravanas, c);
      expect(f.ve()).not.toContain('data-crear');
      expect(texto(f.ve())).toContain('Los Reclutas no llevan la flota');
      await f.toca('data-caravana', x.id);
      return f.ve();
    };
    const taller = await abre(car('car-2', 'en_taller')), casa = await abre(car('car-1', 'disponible', [buey], { contenido: { trigo: 10 } }));
    expect(taller + casa).not.toMatch(/data-(terminar|deshacer|otro-carro|carro|suelto|al-taller|enviar|dar-ruta|renombrar)[ =]/);
    expect(taller).toContain('data-escoltar');
    expect(casa).toContain('data-bajar="trigo"');
  });
  test('con ruta no va al taller', async () => {
    const encargo = { modo: 'ruta', destinoAsentamientoId: 'as-2', paradaActual: 'destino', vueltas: 0, fase: '' };
    expect((await una(car('car-4', 'en_transito', [buey], { encargo }))).ve()).not.toContain('data-al-taller');
  });
});

describe('crear, fabricar y terminar', () => {
  test('«Crear» abre la nueva en el taller con el carro por elegir; al sacarla, ya no es nueva', async () => {
    const antes = flota([car('car-1', 'en_taller')]);
    await antes.toca('data-crear');
    expect(antes.c.ejecutar).toHaveBeenCalledWith('crearCaravana', { asentamientoId: 'as-1' });
    const luego = flota([car('car-1', 'en_taller'), car('car-7', 'en_taller', [])]);
    expect(texto(luego.ve())).toContain('Caravana 7');
    await luego.toca('data-fabricar');
    expect(vi.mocked(luego.c.ejecutar).mock.calls).toEqual([['agregarCarroCaravana', { caravanaId: 'car-7', tipoCarro: 'basico' }], ['comprarAnimalCaravana', { caravanaId: 'car-7', carroIndice: 0, tipoAnimal: 'buey' }]]);
    const lista = await una(car('car-7', 'en_taller'));
    expect(texto(lista.ve())).toContain('Terminarla');
    await lista.toca('data-terminar');
    expect(lista.c.ejecutar).toHaveBeenCalledWith('terminarCaravana', { caravanaId: 'car-7' });
    expect(texto(lista.ve())).toContain('Sacarla del taller');
  });
  test('sin con qué pagarlo, «Fabricar» sale apagado', async () => {
    const f = await una(car('car-8', 'en_taller'), { ...(a as object), almacen: { madera: { cantidad: 100, capacidad: 1000 } } });
    await f.toca('data-otro-carro');
    expect(f.ve()).toMatch(/data-fabricar[^>]* disabled/);
    expect(texto(f.ve())).toContain('oro');
  });
  test('un carro sin animal pide elegirlo, y se puede pasar a otra que esté en el taller', async () => {
    const f = await una(car('car-9', 'en_taller', [buey, { tipoCarro: 'basico' }]), a, [car('car-10', 'en_taller')]);
    await f.toca('data-carro', '1');
    expect([...f.ve().matchAll(/data-animal="(\w+)"/g)].map((m) => m[1])).toEqual(['buey', 'caballo', 'camello']);
    await f.toca('data-pasar', 'car-10');
    expect(f.c.ejecutar).toHaveBeenCalledWith('moverCarroCaravana', { desdeCaravanaId: 'car-9', haciaCaravanaId: 'car-10', carroIndice: 1 });
  });
  test('las órdenes se traducen', () => {
    expect(traducirOrden('llevarCaravanaAlTaller', { caravanaId: 'car-2' })).toMatchObject({ case: 'llevarCaravanaAlTaller', value: { caravanaId: 'car-2' } });
    expect(traducirOrden('terminarCaravana', { caravanaId: 'car-2' })).toMatchObject({ case: 'terminarCaravana', value: { caravanaId: 'car-2' } });
  });
});

describe('los carros sueltos', () => {
  test('cuentan en el cupo, en azul; con él lleno no se hacen más, pero los sueltos se enganchan', async () => {
    const dos = { ...(a as object), carrosLibres: [buey, { tipoCarro: 'reforzado', animal: 'caballo' }] };
    const cuentas = (h: string): string[] => [...h.split('Carros ')[1]!.split('</span>')[0]!.matchAll(/<i class="(\w*)">/g)].map((m) => m[1]!);
    expect(cuentas(flota([car('car-24', 'en_taller')]).ve())).toEqual(['ll', 'su', '']);
    expect(cuentas(flota([car('car-24', 'en_taller')], dos).ve())).toEqual(['ll', 'su', 'su']);
    const f = await una(car('car-24', 'en_taller'), dos);
    expect(f.ve()).not.toContain('data-otro-carro');
    await f.toca('data-suelto', '1');
    expect(f.ve()).toContain('data-destruir');
    await f.toca('data-enganchar');
    expect(f.c.ejecutar).toHaveBeenCalledWith('asignarCarroLibre', { caravanaId: 'car-24', carroIndice: 1 });
  });
});

describe('en el taller no se ofrece para nada más', () => {
  const cs = [car('car-1', 'disponible'), car('car-2', 'en_taller')];
  test('ir a por una orden lejos', () => expect(caravanasLibres(flota(cs).c.proyeccion, flota(cs).c.asentamiento).map((x) => x.caravana.id)).toEqual(['car-1']));
});
