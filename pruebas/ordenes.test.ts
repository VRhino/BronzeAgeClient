import { describe, expect, it } from 'vitest';
import { traducirOrden } from '../src/motor/ordenes';

// Los objetivos del REST (`{ tipo, id }`) contra los `oneof tipo` del contrato, que se llaman igual que su discriminante.
describe('traducirOrden: objetivos', () => {
  it('atacar un campamento de bandidos', () => {
    const o = traducirOrden('atacar', { heroeId: 'heroe-1', objetivo: { tipo: 'campamento', id: 'band-1' } });
    expect(o).toMatchObject({ case: 'atacar', value: { heroeId: 'heroe-1', objetivo: { tipo: { case: 'campamentoId', value: 'band-1' } } } });
  });

  it('marchar a una plaza', () => {
    const o = traducirOrden('marcharA', { heroeId: 'heroe-1', objetivo: { tipo: 'asentamiento', id: 'as-3' } });
    expect(o).toMatchObject({ value: { objetivo: { tipo: { case: 'asentamientoId', value: 'as-3' } } } });
  });

  it('marchar a un punto, en milésimas', () => {
    const o = traducirOrden('marcharA', { heroeId: 'heroe-1', objetivo: { tipo: 'punto', punto: { x: 1.5, y: 2 } } });
    expect(o).toMatchObject({ value: { objetivo: { tipo: { case: 'punto', value: { x: 1500n, y: 2000n } } } } });
  });
});

// El índice de un carro es `sint64` en el contrato pero el motor lo lee como entero tal cual, no en milésimas.
describe('traducirOrden: índices de carro', () => {
  it('comprar animal para el segundo carro', () => {
    const o = traducirOrden('comprarAnimalCaravana', { caravanaId: 'car-2', carroIndice: 1, tipoAnimal: 'buey' });
    expect(o).toMatchObject({ value: { caravanaId: 'car-2', carroIndice: 1n, tipoAnimal: 'buey' } });
  });

  it('mover el tercer carro', () => {
    const o = traducirOrden('moverCarroCaravana', { desdeCaravanaId: 'car-2', haciaCaravanaId: 'car-3', carroIndice: 2 });
    expect(o).toMatchObject({ value: { carroIndice: 2n } });
  });

  it('las cantidades siguen en milésimas', () => {
    const o = traducirOrden('colocarOrdenMercado', { asentamientoId: 'as-1', tipo: 'venta', recurso: 'trigo', cantidad: 5 });
    expect(o).toMatchObject({ value: { cantidad: 5000n } });
  });
});

// El carro frente al almacén de la plaza donde se está dentro (motor 1dad4ab).
describe('traducirOrden: carro y almacén de la plaza', () => {
  it('cargar de la plaza, en milésimas', () => {
    const o = traducirOrden('cargarDePlaza', { asentamientoId: 'as-3', recurso: 'madera', cantidad: 40 });
    expect(o).toMatchObject({ case: 'cargarDePlaza', value: { asentamientoId: 'as-3', recurso: 'madera', cantidad: 40000n } });
  });

  it('dejar en la plaza', () => {
    const o = traducirOrden('dejarEnPlaza', { asentamientoId: 'as-3', recurso: 'trigo', cantidad: 5 });
    expect(o).toMatchObject({ case: 'dejarEnPlaza', value: { cantidad: 5000n } });
  });

  it('cerrar el almacén a los ciudadanos', () => {
    const o = traducirOrden('cerrarAlmacenACiudadanos', { asentamientoId: 'as-3', cerrado: true });
    expect(o).toMatchObject({ case: 'cerrarAlmacenACiudadanos', value: { asentamientoId: 'as-3', cerrado: true } });
  });
});

// Encargos de caravana (motor 2c4bca6): paradas anidadas en milésimas y la hora de salida como instante del contrato.
describe('traducirOrden: encargos de caravana', () => {
  it('dar un envío a una plaza ajena con precios y hora', () => {
    const salir = Date.UTC(2026, 0, 2);
    const o = traducirOrden('encargarCaravana', {
      caravanaId: 'car-2', destinoAsentamientoId: 'as-9', modo: 'envio', salirEnMs: salir,
      paradaOrigen: { recoger: [{ recurso: 'oro', cantidad: 50 }], esperarExistencias: true, dejar: [], desecharSobrante: false },
      paradaDestino: { recoger: [{ recurso: 'cobre', cantidad: 20, precioMax: 1.5 }], esperarExistencias: false, dejar: [{ recurso: 'trigo', tope: 100, precioMin: 0.8 }], desecharSobrante: false },
    });
    expect(o).toMatchObject({
      case: 'encargarCaravana',
      value: {
        caravanaId: 'car-2', destinoAsentamientoId: 'as-9', modo: 'envio', salirEnMs: 86_400_000n,
        paradaOrigen: { recoger: [{ recurso: 'oro', cantidad: 50_000n }], esperarExistencias: true },
        paradaDestino: { recoger: [{ recurso: 'cobre', cantidad: 20_000n, precioMax: 1_500_000n }], dejar: [{ recurso: 'trigo', tope: 100_000n, precioMin: 800_000n }] },
      },
    });
  });

  it('cancelar el encargo', () => {
    expect(traducirOrden('cancelarEncargo', { caravanaId: 'car-2' })).toMatchObject({ case: 'cancelarEncargo', value: { caravanaId: 'car-2' } });
  });
});

// Mercenarios por contrato (2026-12-12): se contrata sin objetivo (temporal | permanente | servicio_personal); el objetivo es el `oneof` de `ObjetivoMercenario` solo al ordenar.
describe('traducirOrden: mercenarios', () => {
  it('contratar a un temporal, sin objetivo', () => {
    const o = traducirOrden('contratarMercenario', { mercenarioId: 'heroe-31', trabajo: 'temporal', plazoDias: 7 });
    expect(o).toMatchObject({ case: 'contratarMercenario', value: { mercenarioId: 'heroe-31', trabajo: 'temporal', plazoDias: 7 } });
    expect(Object.keys(o.value as object)).not.toContain('objetivo');
  });

  it('contratar a un permanente con su residencia, sin plazo ni objetivo', () => {
    expect(traducirOrden('contratarMercenario', { mercenarioId: 'heroe-31', trabajo: 'permanente', residenciaAsentamientoId: 'as-4' })).toMatchObject({
      value: { trabajo: 'permanente', residenciaAsentamientoId: 'as-4' },
    });
  });

  it('pagar la firma con el almacén personal, y la orden sin pagar_con si no se dice (motor 2b2c2a58)', () => {
    expect(traducirOrden('contratarMercenario', { mercenarioId: 'heroe-31', trabajo: 'temporal', plazoDias: 3, pagarCon: 'almacenPersonal' })).toMatchObject({
      value: { pagarCon: 'almacenPersonal' },
    });
    const sin = traducirOrden('contratarMercenario', { mercenarioId: 'heroe-31', trabajo: 'temporal', plazoDias: 3, pagarCon: undefined });
    expect((sin.value as { pagarCon?: string }).pagarCon).toBeUndefined();
  });

  it('ordenar a varios atacar unos bandidos', () => {
    expect(traducirOrden('ordenarMercenario', { mercenarioIds: ['heroe-21', 'heroe-23'], tipo: 'atacar', objetivo: { campamentoId: 'bandidos-3' } })).toMatchObject({
      case: 'ordenarMercenario', value: { mercenarioIds: ['heroe-21', 'heroe-23'], tipo: 'atacar', objetivo: { tipo: { case: 'campamentoId', value: 'bandidos-3' } } },
    });
  });

  it('terminar la orden de varios', () => {
    expect(traducirOrden('terminarOrdenMercenario', { mercenarioIds: ['heroe-21', 'heroe-23'] })).toMatchObject({
      case: 'terminarOrdenMercenario', value: { mercenarioIds: ['heroe-21', 'heroe-23'] },
    });
  });

  it('valorar y mudar', () => {
    expect(traducirOrden('valorarMercenario', { mercenarioId: 'heroe-31', buena: true })).toMatchObject({ value: { mercenarioId: 'heroe-31', buena: true } });
    expect(traducirOrden('mudarMercenario', { mercenarioId: 'heroe-23', asentamientoId: 'as-1' })).toMatchObject({ value: { asentamientoId: 'as-1' } });
  });
});

describe('órdenes del Séquito de la 4.ª ola', () => {
  it('las nuevas existen en el contrato y llevan sus campos', () => {
    expect(traducirOrden('elegirPiezaDeMercenario', { mercenarioId: 'm1', hueco: 'casco' })).toMatchObject({ case: 'elegirPiezaDeMercenario', value: { mercenarioId: 'm1', hueco: 'casco' } });
    expect(traducirOrden('repartirPuntosDeMercenario', { mercenarioId: 'm1', atributos: { fuerza: 2 } })).toMatchObject({ value: { mercenarioId: 'm1', atributos: { fuerza: 2n } } });
    expect(traducirOrden('elegirPremioDeTropa', { mercenarioId: 'm1', tropaId: 'lancero' })).toMatchObject({ value: { tropaId: 'lancero' } });
    expect(traducirOrden('recogerDeLaConsigna', { casilla: 2 })).toMatchObject({ value: { casilla: 2 } });
    for (const t of ['juramentarMercenario', 'anadirAlEjercito', 'quitarDelEjercito']) expect(traducirOrden(t, { mercenarioId: 'm1' })).toMatchObject({ case: t });
  });
});
