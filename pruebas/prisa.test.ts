// Las placas de lo que corre prisa (`ui/prisa.ts`): qué se pregunta, qué manda cada respuesta y que no contestar es lo del «no».
import { expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Social } from '../src/contrato/social';
import { contextoDe } from './plaza/contexto';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { placasDe } = await import('../src/ui/prisa');

const proy = (heroe: object, p: Partial<ProyeccionJugador> = {}): ProyeccionJugador => contextoDe({}, { nombresDeCompaneros: { h2: 'Bea' }, ...p, heroe: heroe as never }).proyeccion;
const mudanza = (extra: object = {}) => proy({ mudanzaAlFundar: { ejercitoId: 'ej-1', punto: { x: 0, y: 0 }, venceEn: 61_000, ...extra } });

test('mudarse al fundar: quien no contesta se queda', () => {
  const [x] = placasDe(mudanza(), 1000);
  expect(x?.reloj?.segundos).toBe(60);
  expect(x?.si).toMatchObject({ orden: 'responderMudanzaAlFundar', params: { heroeId: 'h', mudarse: true } });
  expect(x?.no).toMatchObject({ params: { heroeId: 'h', mudarse: false } });
});
test('contestada o vencida, no se pregunta', () => {
  expect(placasDe(mudanza({ yaContestado: true }), 1000)).toEqual([]);
  expect(placasDe(mudanza({ venceEn: 500 }), 1000)).toEqual([]);
});
test('una caravana llamada a casa: quien no contesta la entrega', () => {
  const p = proy({ llamadasCaravana: [{ caravanaId: 'car-4', llamadaPor: 'h2', venceEn: 31_000 }] }, { caravanas: [{ id: 'car-4', nombre: 'La lenta', tipo: 'comercial' }] as never }), [x] = placasDe(p, 1000);
  expect(`${x?.titulo} ${x?.texto}`).toMatch(/La lenta.*Bea/);
  expect(x?.si).toMatchObject({ orden: 'responderLlamadaDeCaravana', params: { caravanaId: 'car-4', entregar: false } });
  expect(x?.no).toMatchObject({ params: { caravanaId: 'car-4', entregar: true } });
});
test('las invitaciones de grupo y las solicitudes de entrada, y primero lo que antes acaba', () => {
  const social: Social = {
    grupo: { id: 'g', liderId: 'h', miembros: [], solicitudes: [{ id: 'tero', nombre: 'Tero', nivel: 6, faltaMs: 41_000 }] }, invitaciones: [{ grupoId: 'g9', deId: 'kal', deNombre: 'Kal', faltaMs: 14_000 }],
    amigos: [], solicitudesRecibidas: [], solicitudesEnviadas: [], bloqueados: [],
  };
  const l = placasDe(mudanza(), 1000, social);
  expect(l.map((x) => x.reloj?.segundos)).toEqual([14, 41, 60]);
  expect(l[0]?.si).toMatchObject({ orden: 'responderInvitacionGrupo', params: { grupoId: 'g9', si: true } });
  expect(l[1]?.no).toMatchObject({ orden: 'responderSolicitudGrupo', params: { heroeId: 'tero', si: false } });
});
test('quien te persigue, sin reloj, detrás de lo que lo tiene y con su ficha a un toque', () => {
  const [antes, x] = placasDe(proy({ mudanzaAlFundar: { ejercitoId: 'ej-1', punto: { x: 0, y: 0 }, venceEn: 61_000 } }, { ejercitosAvistados: [{ id: 'ej-9', teSigue: true, participantes: 1, heroeIds: ['h2'] }, { id: 'ej-8', participantes: 1, heroeIds: [] }] as never }), 1000);
  expect(x).toMatchObject({ titulo: 'Bea te persigue', ver: 'ej-9', roja: true });
  expect(x?.reloj).toBeUndefined();
  expect(antes?.reloj).toBeDefined();
});
