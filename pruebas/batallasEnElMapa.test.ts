// Las batallas en el mapa: mientras una batalla está activa se ve ella y no las columnas que tiene dentro; al cerrarse, vuelven las columnas.
import { describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import type { ProyeccionJugador } from '../src/apiCliente';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { EstadoBatalla, LadoId } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { MensajeDeServidorSchema, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';
import { Almacen } from '../src/contrato/almacen';
import { proyectar } from '../src/motor/proyeccion';
import { bandidosEnElMapa } from '../src/mundo/bandidos';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { htmlFichaBatalla } = await import('../src/ui/panelBatalla');

const m = (x: unknown): MensajeDeServidor['cuerpo'] => create(MensajeDeServidorSchema, x as never).cuerpo;
const proyeccion = (a: Almacen) => proyectar({ almacen: a, bienvenida: { heroeId: 'heroe-1', faccionId: 'f-1' } as never, ahora: 0, gameId: 'x', mapaId: 'm' }) as ProyeccionJugador;

function mundo(estado: EstadoBatalla): Almacen {
  const a = new Almacen();
  const ejercito = (id: string, heroeId: string, faccionId: string) => ({ cuerpo: { case: 'ejercito', value: { id, faccionId, liderId: heroeId, participantes: [{ heroeId }], posicion: { x: 1000n, y: 1000n } } } });
  a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_HEROE, id: 'heroe-1' }, version: 1n, entidades: [{ cuerpo: { case: 'heroe', value: { id: 'heroe-1', faccionId: 'f-1' } } }, ejercito('ej-1', 'heroe-1', 'f-1')] } } }));
  a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_VISTA, id: 'f-1' }, version: 1n, entidades: [ejercito('ej-2', 'heroe-2', 'f-2'), ejercito('ej-3', 'heroe-3', 'f-3')] } } }));
  a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_BATALLA, id: 'b-1' }, version: 1n, entidades: [{ cuerpo: { case: 'batalla', value: {
    id: 'b-1', estado, punto: { x: 2000n, y: 3000n }, ladoPropio: LadoId.ATACANTE, bloqueoEjercitoIds: ['ej-1', 'ej-2'],
    ticket: { contextoEstrategico: { tipo: { case: 'campoAbierto', value: { solitarios: false } } }, atacante: { faccionId: 'f-1', participantes: [{ heroeId: 'heroe-1' }] }, defensor: { faccionId: 'f-2', participantes: [{ heroeId: 'heroe-2' }] } },
  } } }] } } }));
  return a;
}

describe('las batallas en el mapa', () => {
  test('una batalla en curso se ve en su punto, y las columnas que tiene dentro no', () => {
    const p = proyeccion(mundo(EstadoBatalla.BATALLA_EN_CURSO));
    expect(p.batallas).toEqual([{ battleId: 'b-1', estado: 'en_curso', contexto: { tipo: 'campo_abierto', columnas: 'ejercitos' }, punto: { x: 2, y: 3 },
      bandos: { atacante: { faccionId: 'f-1', heroes: 1, capacidadMaxima: 0 }, defensor: { faccionId: 'f-2', heroes: 1, capacidadMaxima: 0 } }, ladoPropio: 'atacante', bloqueoCaravanaIds: [] }]);
    expect(p.ejercitos.map((e) => [e.id, e.enBatalla])).toEqual([['ej-1', 'b-1']]);
    expect(p.ejercitosAvistados?.map((e) => e.id)).toEqual(['ej-3']);
  });

  test('cerrada la batalla, ya no se ve y las columnas vuelven al mapa', () => {
    const p = proyeccion(mundo(EstadoBatalla.BATALLA_FALLIDA));
    expect(p.batallas).toEqual([]);
    expect(p.ejercitos.map((e) => [e.id, e.enBatalla])).toEqual([['ej-1', undefined]]);
    expect(p.ejercitosAvistados?.map((e) => e.id).sort()).toEqual(['ej-2', 'ej-3']);
  });

  // Víctor, 2026-12-14: el campamento atacado por otro no cambiaba en el mapa y al clicarlo solo salía «Atacar». Quien no combate recibe la batalla
  // sin ticket, con su resumen (contrato 0.72.0), y antes el cliente la tiraba.
  function contraBandidos(heroes: number): ProyeccionJugador {
    const a = new Almacen();
    a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_HEROE, id: 'heroe-1' }, version: 1n, entidades: [{ cuerpo: { case: 'heroe', value: { id: 'heroe-1', faccionId: 'f-1' } } }] } } }));
    a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_VISTA, id: 'f-1' }, version: 1n, entidades: [
      { cuerpo: { case: 'campamentoBandidos', value: { id: 'band-7', posicion: { x: 2000n, y: 3000n }, nivel: 2 } } },
      { cuerpo: { case: 'campamentoBandidos', value: { id: 'band-8', posicion: { x: 9000n, y: 3000n }, nivel: 1 } } },
      { cuerpo: { case: 'batalla', value: {
        id: 'b-2', estado: EstadoBatalla.BATALLA_EN_CURSO, punto: { x: 2000n, y: 3000n }, bloqueoCampamentoId: 'band-7', ladoParaUnirse: LadoId.ATACANTE,
        resumen: { contexto: { tipo: { case: 'campamentoBandidos', value: { campamentoId: 'band-7', nivel: 2 } } }, atacante: { faccionId: 'f-2', heroes, capacidadMaxima: 5 }, defensor: { capacidadMaxima: 5 } },
      } } },
    ] } } }));
    return proyeccion(a);
  }

  test('quien no combate ve la batalla contra bandidos en lugar del campamento, y puede unirse', () => {
    const p = contraBandidos(1);
    expect(p.batallas).toEqual([{ battleId: 'b-2', estado: 'en_curso', contexto: { tipo: 'campamento_bandidos', campamentoId: 'band-7', nivel: 2 }, punto: { x: 2, y: 3 },
      bandos: { atacante: { faccionId: 'f-2', heroes: 1, capacidadMaxima: 5 }, defensor: { faccionId: null, heroes: 0, capacidadMaxima: 5 } }, ladoParaUnirse: 'atacante', bloqueoCampamentoId: 'band-7', bloqueoCaravanaIds: [] }]);
    expect(bandidosEnElMapa(p).map((c) => c.id)).toEqual(['band-8']);
    const ficha = htmlFichaBatalla(p, p.batallas[0]!, '');
    expect(ficha).toContain('Contra Bandidos II');
    expect(ficha).toContain('1 de 5 héroes');
    expect(ficha).toMatch(/class="[^"]*fuerte[^"]*"[^>]*data-unirse-lado=""(?! disabled)/);
  });

  test('con el bando lleno, «Unirme» sale apagado y dice que no queda hueco', () => {
    const p = contraBandidos(5);
    const ficha = htmlFichaBatalla(p, p.batallas[0]!, '');
    expect(ficha).toMatch(/data-unirse-lado="" disabled/);
    expect(ficha).toContain('No queda hueco');
  });
});
