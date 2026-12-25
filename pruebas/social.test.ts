// `leerSocial`: lo social del héroe propio leído del almacén (el HEROE y la entidad Grupo, ambos en el ámbito HEROE).
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { MensajeDeServidorSchema } from '../src/contrato/gen/bronzeage/v1/session_pb';
import { Almacen } from '../src/contrato/almacen';
import { leerSocial } from '../src/contrato/social';
import { BienvenidaSchema } from '../src/contrato/gen/bronzeage/v1/session_pb';
import { heroePropioId, proyectar } from '../src/motor/proyeccion';


function almacen(heroe: object, grupo?: object): Almacen {
  const a = new Almacen();
  const entidades = [{ cuerpo: { case: 'heroe', value: { id: 'h-1', ...heroe } } }, ...(grupo ? [{ cuerpo: { case: 'grupo', value: grupo } }] : [])];
  a.aplicar(create(MensajeDeServidorSchema, { cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_HEROE, id: 'h-1' }, version: 1n, entidades } } } as never).cuerpo);
  a.nombresHeroes.set('h-2', 'Aristeo').set('h-3', 'Melitta').set('h-4', 'Doro').set('h-5', 'Thero');
  return a;
}

describe('leerSocial', () => {
  test('sin el HEROE propio todavía, no hay nada que leer', () => {
    expect(leerSocial(new Almacen(), 'h-1', 0)).toBeNull();
  });

  test('un héroe sin relaciones: todo vacío y sin grupo', () => {
    expect(leerSocial(almacen({}), 'h-1', 0)).toEqual({ grupo: null, invitaciones: [], amigos: [], solicitudesRecibidas: [], solicitudesEnviadas: [], bloqueados: [] });
  });

  test('amigos, solicitudes y bloqueados salen con su nombre de `nombresHeroes` (el id si no se conoce)', () => {
    const s = leerSocial(almacen({ amigos: ['h-2', 'h-9'], solicitudesAmistadRecibidas: ['h-5'], solicitudesAmistadEnviadas: ['h-4'], bloqueados: ['h-3'] }), 'h-1', 0)!;
    expect(s.amigos).toEqual([{ id: 'h-2', nombre: 'Aristeo' }, { id: 'h-9', nombre: 'h-9' }]);
    expect(s.solicitudesRecibidas).toEqual([{ id: 'h-5', nombre: 'Thero' }]);
    expect(s.solicitudesEnviadas).toEqual([{ id: 'h-4', nombre: 'Doro' }]);
    expect(s.bloqueados).toEqual([{ id: 'h-3', nombre: 'Melitta' }]);
  });

  test('las invitaciones y las solicitudes de entrada dicen lo que falta para vencer según el reloj de mundo, sin bajar de 0', () => {
    const a = almacen(
      { grupoId: 'grupo-1', invitacionesGrupo: [{ grupoId: 'grupo-7', deHeroeId: 'h-2', deNombre: '', venceEnMs: 70_000n }, { grupoId: 'grupo-8', deHeroeId: 'h-3', deNombre: 'Mel', venceEnMs: 50_000n }] },
      { id: 'grupo-1', jefeId: 'h-1', miembros: [], solicitudes: [{ heroeId: 'h-5', nombre: '', nivel: 6, venceEnMs: 90_000n }] },
    );
    const s = leerSocial(a, 'h-1', 60_000)!;
    expect(s.invitaciones).toEqual([{ grupoId: 'grupo-7', deId: 'h-2', deNombre: 'Aristeo', faltaMs: 10_000 }, { grupoId: 'grupo-8', deId: 'h-3', deNombre: 'Mel', faltaMs: 0 }]);
    expect(s.grupo?.solicitudes).toEqual([{ id: 'h-5', nombre: 'Thero', nivel: 6, faltaMs: 30_000 }]);
  });

  test('el grupo: líder (el `jefe` del contrato), miembros en orden con su sitio y la solicitud con su nombre', () => {
    const a = almacen({ grupoId: 'grupo-1' }, { id: 'grupo-1', jefeId: 'h-2', miembros: [
      { heroeId: 'h-2', nombre: 'Aristeo', nivel: 11, faccionNombre: 'Tirinto', plazaId: 'as-1' },
      { heroeId: 'h-1', nombre: '', nivel: 9, batallaId: 'b-1' },
      { heroeId: 'h-4', nombre: 'Doro', nivel: 4, mercenarios: [{ heroeId: 'h-8', nombre: 'Lykos', nivel: 7, rango: 3 }, { heroeId: 'h-5', nombre: '', nivel: 2, rango: 0 }] },
    ], solicitudes: [] });
    const g = leerSocial(a, 'h-1', 0)!.grupo!;
    expect(g.liderId).toBe('h-2');
    expect(g.miembros).toEqual([
      { id: 'h-2', nombre: 'Aristeo', nivel: 11, faccionNombre: 'Tirinto', plazaId: 'as-1', batallaId: null, mercenarios: [] },
      { id: 'h-1', nombre: 'h-1', nivel: 9, faccionNombre: null, plazaId: null, batallaId: 'b-1', mercenarios: [] },
      // los mercenarios de cada uno, con el nombre de `nombresHeroes` si no viene
      { id: 'h-4', nombre: 'Doro', nivel: 4, faccionNombre: null, plazaId: null, batallaId: null, mercenarios: [{ id: 'h-8', nombre: 'Lykos', nivel: 7, rango: 3 }, { id: 'h-5', nombre: 'Thero', nivel: 2, rango: 0 }] },
    ]);
  });

  test('con `grupoId` pero sin la entidad Grupo en el almacén (aún no llegó), no hay grupo', () => {
    expect(leerSocial(almacen({ grupoId: 'grupo-1' }), 'h-1', 0)?.grupo).toBeNull();
  });
});

describe('heroePropioId', () => {
  test('cuenta nueva: la Bienvenida llega sin héroe y el que se crea en la sesión sale de su ámbito HEROE (Compañía vacía y sin chat, Víctor 16-12)', () => {
    const sinHeroe = create(BienvenidaSchema, {});
    expect(heroePropioId(sinHeroe, new Almacen())).toBeUndefined();
    expect(heroePropioId(sinHeroe, almacen({}))).toBe('h-1');
    expect(leerSocial(almacen({}), heroePropioId(sinHeroe, almacen({}))!, 0)).not.toBeNull();
  });

  test('con héroe en la Bienvenida, manda ese', () => {
    expect(heroePropioId(create(BienvenidaSchema, { heroeId: 'h-7' }), almacen({}))).toBe('h-7');
  });
});

describe('la clase de los que no se ven', () => {
  test('la de los de tu grupo y la de los de tu Facción llegan a `clasesDeCompaneros`; con un motor que no la manda, no', () => {
    const a = almacen({ faccionId: 'f-1', grupoId: 'grupo-1' }, { id: 'grupo-1', jefeId: 'h-2', miembros: [{ heroeId: 'h-2', clase: 'dagas' }, { heroeId: 'h-4' }] });
    const faccion = { cuerpo: { case: 'faccion', value: { id: 'f-1', miembros: [{ heroeId: 'h-3', clase: 'arco_lanza' }, { heroeId: 'h-5' }] } } };
    a.aplicar(create(MensajeDeServidorSchema, { cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_FACCION, id: 'f-1' }, version: 1n, entidades: [faccion] } } } as never).cuerpo);
    const p = proyectar({ almacen: a, bienvenida: { heroeId: 'h-1', faccionId: 'f-1' } as never, ahora: 0, gameId: 'x', mapaId: 'm' });
    expect(p).toMatchObject({ clasesDeCompaneros: { 'h-2': 'dagas', 'h-3': 'arco_lanza' } });
    expect(Object.keys((p as { clasesDeCompaneros: object }).clasesDeCompaneros)).toEqual(['h-2', 'h-3']);
  });
});
