// La tanda del 19-11 (cliente 0.221.0, motor ca67e25): lo que come la plaza, la ventana «Almacén» a la puerta (0.222.0) y el Tesorero con el almacén cerrado.
import { describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento } from '../src/tiposDominio';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { CantidadesSchema } from '../src/contrato/gen/bronzeage/v1/common_pb';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { plazaDeContrato } = await import('../src/motor/proyeccion');
const { textoComida } = await import('../src/ui/consumoPausado');
const { htmlAlmacenes, sitioPersonal, htmlAlmacenPuerta, sitioDePlaza, sitioDePueblo } = await import('../src/ui/almacenPuerta');

const e = (t: string): string => t;

const proy = (o: { lider?: boolean } = {}): ProyeccionJugador =>
  ({
    heroeId: 'heroe-1', faccionId: 'f-1', instante: 0,
    heroe: { id: 'heroe-1', ubicacion: { tipo: 'ejercito' }, escuadrones: [] },
    facciones: [{ id: 'f-1', nombre: 'Casa', miembros: [{ heroeId: 'heroe-1', cargos: [], participacion: 0 }] }],
    ejercitos: [{ id: 'ej-1', liderId: o.lider === false ? 'heroe-2' : 'heroe-1', participantes: [{ heroeId: 'heroe-1' }], posicionActual: { x: 5, y: 5 }, suministro: { madera: 10 } }],
    asentamientos: [], asentamientosAvistados: [], campamentosMercenarios: [],
  }) as unknown as ProyeccionJugador;

describe('lo que come la plaza', () => {
  test('los campos 59 y 60 llegan a la proyección en unidades por minuto, y la saciedad desde el primer paso de minuto', () => {
    const pb = create(AsentamientoSchema, {
      id: 'as-1',
      comidaPoblacion: create(CantidadesSchema, { porId: { trigo: 2000n, carne: 500n } }),
      comidaGuarnicion: create(CantidadesSchema, { porId: { carne: 250n } }),
      saciedad: 1_450_000n,
    });
    const { asentamiento: a } = plazaDeContrato(pb, 0);
    expect(a.comidaPoblacion).toEqual({ trigo: 2, carne: 0.5 });
    expect(a.comidaGuarnicion).toEqual({ carne: 0.25 });
    expect(a.saciedad).toBe(1.45);
    expect(textoComida(a.comidaPoblacion)).toContain('2/min');
    expect(textoComida(a.comidaPoblacion)).toContain('0.5/min');
    expect(plazaDeContrato(create(AsentamientoSchema, { id: 'as-1' }), 0).asentamiento.saciedad).toBeUndefined();
  });
});

describe('la ventana «Almacén» a la puerta', () => {
  const plaza = (x: Partial<Asentamiento> = {}) => ({ id: 'as-1', nombre: 'Micenas', almacen: { trigo: { cantidad: 40 }, cobre: { cantidad: 0 } }, ...x }) as unknown as Asentamiento;
  const flechas = (html: string, r: string): string => html.match(new RegExp(`data-carga-fila="${r}"[^>]*>`))?.[0] ?? '';

  test('es la pieza de «Salir al mundo»: una fila por bien con algo (almacén | flechas | carro) y la tira de carga', () => {
    const html = htmlAlmacenPuerta(proy(), sitioDePlaza(proy(), plaza()), e);
    expect(html).toContain('data-carga-fila="trigo" data-hay="40" data-ya="0"');
    expect(html).toContain('data-carga-fila="madera" data-hay="0" data-ya="10"');
    expect(html).not.toContain('data-carga-fila="cobre"');
    expect(html).toContain('data-carga-tira');
    expect(html).toContain('data-carga-dejable="1"');
    expect(html).not.toContain('Confirmar');
  });

  test('cada flecha manda su orden al momento: sacar de la plaza y dejar en ella', () => {
    const s = sitioDePlaza(proy(), plaza());
    expect(s.sacar('trigo', 10)).toEqual(['cargarDePlaza', { asentamientoId: 'as-1', recurso: 'trigo', cantidad: 10 }]);
    expect(s.dejar('madera', 5)).toEqual(['dejarEnPlaza', { asentamientoId: 'as-1', recurso: 'madera', cantidad: 5 }]);
  });

  test('cerrado a los ciudadanos: las flechas de sacar salen apagadas con su motivo (sí el Tesorero)', () => {
    const cerrada = { almacenCerradoACiudadanos: true };
    const s = sitioDePlaza(proy(), plaza(cerrada));
    expect(flechas(htmlAlmacenPuerta(proy(), s, e), 'trigo')).toContain('data-motivo-sube="El Gobernador ha cerrado');
    expect(flechas(htmlAlmacenPuerta(proy(), s, e), 'madera')).not.toContain('data-motivo-baja');
    const t = sitioDePlaza(proy(), plaza({ ...cerrada, cargos: { tesoreroId: 'heroe-1' } } as Partial<Asentamiento>));
    expect(flechas(htmlAlmacenPuerta(proy(), t, e), 'trigo')).not.toContain('data-motivo-sube');
  });

  test('en un pueblo solo se deja lo que produce, hasta su capacidad', () => {
    const s = sitioDePueblo({ id: 'pueblo-4', almacen: { cobre: 25 }, capacidad: 30 }, 'Cobre de Micenas', ['cobre']);
    const html = htmlAlmacenPuerta(proy(), s, e);
    expect(flechas(html, 'madera')).toContain('data-motivo-baja="El pueblo solo guarda lo que produce."');
    expect(flechas(html, 'cobre')).toContain('data-hueco="5"');
    expect(html).toContain('Al pueblo solo se le deja lo que produce');
    expect(s.sacar('cobre', 10)).toEqual(['cargarDePueblo', { puebloId: 'pueblo-4', recurso: 'cobre', cantidad: 10 }]);
    expect(s.dejar('cobre', 5)).toEqual(['dejarEnPueblo', { puebloId: 'pueblo-4', recurso: 'cobre', cantidad: 5 }]);
  });
});

describe('la ventana «Almacén» por dentro (0.223.0)', () => {
  const conPersonal = (o: { lider?: boolean } = {}): ProyeccionJugador => {
    const p = proy(o) as unknown as { heroe: Record<string, unknown> };
    p.heroe.almacenPersonal = { cobre: 30, trigo: 0 };
    p.heroe.capacidadAlmacenPersonal = 35;
    return p as unknown as ProyeccionJugador;
  };

  test('el almacén personal: sacar y guardar con su orden por recurso, hasta su capacidad', () => {
    const p = conPersonal();
    const s = sitioPersonal(p);
    expect(s.sacar('cobre', 10)).toEqual(['sacarDelAlmacenPersonal', { recurso: 'cobre', cantidad: 10 }]);
    expect(s.dejar('madera', 10)).toEqual(['guardarEnAlmacenPersonal', { recurso: 'madera', cantidad: 10 }]);
    expect(htmlAlmacenPuerta(p, s, e)).toContain('data-carga-fila="madera" data-hay="0" data-ya="10" data-hueco="5"');
  });

  test('solo el Líder de la columna mueve el carro con el almacén personal', () => {
    const p = conPersonal({ lider: false });
    const html = htmlAlmacenPuerta(p, sitioPersonal(p), e);
    expect(html).toMatch(/data-carga-fila="cobre"[^>]*data-motivo-sube="Solo el Líder/);
    expect(html).toMatch(/data-carga-fila="madera"[^>]*data-motivo-baja="Solo el Líder/);
  });

  test('con dos almacenes sale el selector; con uno, no', () => {
    const p = conPersonal();
    const plaza = sitioPlaza();
    const dos = htmlAlmacenes(p, [plaza, sitioPersonal(p)], e);
    expect(dos).toContain('data-alm-sitio="plaza:as-1"');
    expect(dos).toContain('Personal ↔ carro');
    expect(dos).toMatch(/data-alm-sitio="plaza:as-1" aria-pressed="true"/);
    expect(htmlAlmacenes(p, [sitioPersonal(p)], e)).not.toContain('data-alm-sitio');
  });

  const sitioPlaza = () => sitioDePlaza(proy(), { id: 'as-1', nombre: 'Micenas', almacen: { trigo: { cantidad: 40 } } } as unknown as Asentamiento);
});
