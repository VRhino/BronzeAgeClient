// La tanda del 19-11 (cliente 0.221.0, motor ca67e25): lo que come la plaza, la ventana «Almacén» a la puerta (0.222.0) y el Tesorero con el almacén cerrado.
import { describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { botones, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento } from '../src/tiposDominio';
import type { SitioAlmacen } from '../src/ui/almacenPuerta';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { CantidadesSchema } from '../src/contrato/gen/bronzeage/v1/common_pb';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { plazaDeContrato } = await import('../src/motor/proyeccion');
const { sitioPersonal, sitioDePlaza, sitioDePueblo } = await import('../src/ui/almacenPuerta');
const { cablearTrasvase, htmlTrasvase } = await import('../src/ui/panelAlmacen');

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
    expect(plazaDeContrato(create(AsentamientoSchema, { id: 'as-1' }), 0).asentamiento.saciedad).toBeUndefined();
  });
});

/** El almacén abierto con el carro: `ve`, su HTML; `toca`, un clic en lo que esté a la vista. Los toques mueven de 10 en 10 si no se dice otra cosa. */
function abierto(p: ProyeccionJugador, sitios: SitioAlmacen[]) {
  const ejecutar = vi.fn(async () => null), ve = (): string => htmlTrasvase(p, sitios).html;
  const toca = (atributo: string, valor: string): void => { expect(ve()).toContain(`${atributo}="${valor}"`); const b = botones(); cablearTrasvase({ cuerpo: b.cuerpo, ejecutar }, p, sitios, () => {}); b.tocar(atributo, valor); };
  toca('data-punado', '10');
  return { ve, toca, ejecutar };
}
/** El botón de ese bien, con sus atributos. */
const boton = (html: string, atributo: string): string => html.match(new RegExp(`<button[^>]*${atributo}[^>]*>`))?.[0] ?? '';

describe('la ventana «Almacén» a la puerta', () => {
  const plaza = (x: Partial<Asentamiento> = {}) => ({ id: 'as-1', nombre: 'Micenas', almacen: { trigo: { cantidad: 40 }, cobre: { cantidad: 0 }, madera: { cantidad: 95, capacidad: 100 } }, ...x }) as unknown as Asentamiento;

  test('lo que hay en la plaza y lo que va en el carro; lo que no hay, no sale', () => {
    const html = abierto(proy(), [sitioDePlaza(proy(), plaza())]).ve();
    expect(html).toContain('data-subir="trigo"');
    expect(html).toContain('data-bajar="madera"');
    expect(html).not.toContain('cobre');
    expect(html).not.toContain('data-sitio');
  });

  test('cada toque manda su orden al momento: el puñado, lo que quede o lo que quepa', () => {
    const f = abierto(proy(), [sitioDePlaza(proy(), plaza())]);
    f.toca('data-subir', 'trigo');
    expect(f.ejecutar).toHaveBeenLastCalledWith('cargarDePlaza', { asentamientoId: 'as-1', recurso: 'trigo', cantidad: 10 });
    f.toca('data-punado', '50');
    f.toca('data-subir', 'trigo');
    expect(f.ejecutar).toHaveBeenLastCalledWith('cargarDePlaza', { asentamientoId: 'as-1', recurso: 'trigo', cantidad: 40 });
    f.toca('data-bajar', 'madera'); // caben 5
    expect(f.ejecutar).toHaveBeenLastCalledWith('dejarEnPlaza', { asentamientoId: 'as-1', recurso: 'madera', cantidad: 5 });
  });

  test('cerrado a los ciudadanos: no se saca y dice por qué, pero se deja; el Tesorero, sí saca', () => {
    const cerrada = { almacenCerradoACiudadanos: true };
    const html = abierto(proy(), [sitioDePlaza(proy(), plaza(cerrada))]).ve();
    expect(texto(html)).toContain('No se puede sacar El Gobernador ha cerrado');
    expect(html).not.toContain('data-subir');
    expect(boton(html, 'data-bajar="madera"')).not.toContain('disabled');
    expect(abierto(proy(), [sitioDePlaza(proy(), plaza({ ...cerrada, cargos: { tesoreroId: 'heroe-1' } } as Partial<Asentamiento>))]).ve()).toContain('data-subir="trigo"');
  });

  test('un Recluta deja en la plaza y en el pueblo, pero no saca', () => {
    const p = proy();
    p.facciones[0]!.miembros![0]!.rango = 'recluta';
    for (const sitio of [sitioDePlaza(p, plaza()), sitioDePueblo(p, { id: 'pueblo-4', almacen: { madera: 25 }, capacidad: 30 }, 'Madera de Micenas', ['madera'])]) {
      const html = abierto(p, [sitio]).ve();
      expect(html).not.toContain('data-subir');
      expect(boton(html, 'data-bajar="madera"')).not.toContain('disabled');
    }
  });

  test('en un pueblo solo se deja lo que produce, hasta su capacidad', () => {
    const p = proy();
    p.ejercitos[0]!.suministro = { madera: 10, cobre: 8 };
    const f = abierto(p, [sitioDePueblo(p, { id: 'pueblo-4', almacen: { cobre: 25 }, capacidad: 30 }, 'Cobre de Micenas', ['cobre'])]);
    expect(boton(f.ve(), 'data-bajar="madera"')).toContain('disabled');
    expect(boton(f.ve(), 'data-bajar="madera"')).toContain('El pueblo solo guarda lo que produce.');
    expect(f.ve()).toContain('Al pueblo solo se le deja lo que produce');
    f.toca('data-bajar', 'cobre');
    expect(f.ejecutar).toHaveBeenLastCalledWith('dejarEnPueblo', { puebloId: 'pueblo-4', recurso: 'cobre', cantidad: 5 });
    f.toca('data-subir', 'cobre');
    expect(f.ejecutar).toHaveBeenLastCalledWith('cargarDePueblo', { puebloId: 'pueblo-4', recurso: 'cobre', cantidad: 10 });
  });
});

describe('la ventana «Almacén» por dentro (0.223.0)', () => {
  const conPersonal = (o: { lider?: boolean } = {}): ProyeccionJugador => {
    const p = proy(o) as unknown as { heroe: Record<string, unknown> };
    p.heroe.almacenPersonal = { cobre: 30, trigo: 0 };
    p.heroe.capacidadAlmacenPersonal = 35;
    return p as unknown as ProyeccionJugador;
  };
  const sitioPlaza = () => sitioDePlaza(proy(), { id: 'as-1', nombre: 'Micenas', almacen: { trigo: { cantidad: 40 } } } as unknown as Asentamiento);

  test('el almacén personal: sacar y guardar con su orden, hasta su capacidad', () => {
    const p = conPersonal(), f = abierto(p, [sitioPersonal(p)]);
    f.toca('data-subir', 'cobre');
    expect(f.ejecutar).toHaveBeenLastCalledWith('sacarDelAlmacenPersonal', { recurso: 'cobre', cantidad: 10 });
    f.toca('data-bajar', 'madera'); // caben 5
    expect(f.ejecutar).toHaveBeenLastCalledWith('guardarEnAlmacenPersonal', { recurso: 'madera', cantidad: 5 });
  });

  test('solo el Líder de la columna mueve el carro con el almacén personal', () => {
    const p = conPersonal({ lider: false }), html = abierto(p, [sitioPersonal(p)]).ve();
    expect(texto(html)).toContain('No se puede sacar Solo el Líder');
    expect(boton(html, 'data-bajar="madera"')).toContain('disabled');
  });

  test('con dos almacenes se elige con cuál se mueve el carro', () => {
    const p = conPersonal(), f = abierto(p, [sitioPlaza(), sitioPersonal(p)]);
    expect(boton(f.ve(), 'data-sitio="plaza:as-1"')).toContain('aria-pressed="true"');
    expect(f.ve()).toContain('data-subir="trigo"');
    f.toca('data-sitio', 'personal');
    expect(f.ve()).toContain('data-subir="cobre"');
  });
});
