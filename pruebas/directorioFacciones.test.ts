// La 0.255.0 (motor del 2026-12-08): el directorio de Facciones llega como una entidad por Facción y después solo la que cambia. Sin DOM.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import type { ProyeccionJugador } from '../src/apiCliente';
import { AmbitoTipo, TipoEntidad } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { MensajeDeServidorSchema, TipoCambio, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';
import { Almacen } from '../src/contrato/almacen';
import { proyectar } from '../src/motor/proyeccion';

const m = (x: unknown): MensajeDeServidor['cuerpo'] => create(MensajeDeServidorSchema, x as never).cuerpo;
const vista = { tipo: AmbitoTipo.AMBITO_VISTA, id: 'f-1' };
const faccion = (id: string, nombre: string, ciudadanos: number) => ({ cuerpo: { case: 'faccionDelDirectorio', value: { id, nombre, ciudadanos } } });
const proyeccion = (a: Almacen) => proyectar({ almacen: a, bienvenida: { heroeId: 'heroe-1', faccionId: 'f-1' } as never, ahora: 0, gameId: 'x', mapaId: 'm' }) as ProyeccionJugador;
const directorio = (a: Almacen) => proyeccion(a).directorioFacciones;

describe('el directorio de Facciones, una entidad por Facción', () => {
  test('junta las que llegan, por número, y sigue los cambios de una sola', () => {
    const a = new Almacen();
    a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_HEROE, id: 'heroe-1' }, version: 1n, entidades: [{ cuerpo: { case: 'heroe', value: { id: 'heroe-1', faccionId: 'f-1' } } }] } } }));
    a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: vista, version: 1n, entidades: [] } } }));
    expect(directorio(a)).toBeUndefined();

    a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: vista, version: 1n, entidades: [faccion('f-10', 'Hatti', 3), faccion('f-2', 'Atridas', 5), faccion('f-1', 'Casa de Minos', 2)] } } }));
    expect(directorio(a)?.map((f) => [f.id, f.nombre, f.ciudadanos])).toEqual([['f-1', 'Casa de Minos', 2], ['f-2', 'Atridas', 5], ['f-10', 'Hatti', 3]]);

    a.aplicar(m({ cuerpo: { case: 'delta', value: { ambito: vista, desde: 1n, hasta: 2n, cambios: [
      { tipo: TipoCambio.CAMBIO_ACTUALIZA, entidad: TipoEntidad.FACCION_DEL_DIRECTORIO, id: 'f-2', reemplaza: true, datos: faccion('f-2', 'Atridas', 6) },
      { tipo: TipoCambio.CAMBIO_QUITA, entidad: TipoEntidad.FACCION_DEL_DIRECTORIO, id: 'f-10' },
    ] } } }));
    expect(directorio(a)?.map((f) => [f.id, f.ciudadanos])).toEqual([['f-1', 2], ['f-2', 6]]);
  });

  test('a quien echan de su Facción se queda sin ella, aunque entrara al juego con una', () => {
    const a = new Almacen(), heroe = (value: object) => ({ cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_HEROE, id: 'heroe-1' }, version: 1n, entidades: [{ cuerpo: { case: 'heroe', value: { id: 'heroe-1', ...value } } }] } } });
    a.aplicar(m(heroe({ faccionId: 'f-1' })));
    expect(proyeccion(a).faccionId).toBe('f-1');
    a.aplicar(m(heroe({})));
    expect(proyeccion(a).faccionId).toBeNull();
  });
});
