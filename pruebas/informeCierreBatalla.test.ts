// El informe de una batalla jugada en el navegador (Víctor, 2026-12-14: tras ganar, la campana decía «Nada que contar todavía»): al aplicar el
// resultado, el motor solo manda a cada héroe su `heroe.cierre_batalla`, y el cliente no lo escuchaba.
import { expect, test } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { EventoDominio } from '../src/tiposDominio';
import { texto } from './plaza/contexto';

// `apiCliente` lee `location` al cargar
(globalThis as Record<string, unknown>).location = { protocol: 'http:', host: 'x', hostname: 'x', search: '' };
const { informeDeEvento } = await import('../src/ui/informeCombate');
const { htmlParte } = await import('../src/ui/parteCombate');

const proyeccion = {
  heroeId: 'heroe-1', facciones: [], directorioFacciones: [], ejercitos: [], asentamientos: [], asentamientosAvistados: [], nombresDeCompaneros: {}, heroesVisibles: [],
  heroe: { escuadrones: [{ id: 'escuadra-4', nombre: 'Lanceros del río', tropaId: 'milicia_lanceros' }] },
  batallas: [{ battleId: 'b-1', estado: 'aplicada', contexto: { tipo: 'campamento_bandidos', nivel: 2 }, ladoPropio: 'atacante' }],
} as unknown as ProyeccionJugador;

const cierre = (payload: Record<string, unknown>): EventoDominio => ({
  codigo: 'heroe.cierre_batalla', mensaje: '', version: 90, heroesIds: ['heroe-1'], momento: '2026-12-14T12:00:00Z',
  payload: { battleId: 'b-1', heroeId: 'heroe-1', ganaSuBando: 1, herido: 0, monedas: 12, experiencia: 4000, botin: [['madera', 30_000]], perdidoDelCarro: [], objetos: [], objetosPerdidos: [], escuadras: [['escuadra-4', 19, 6, 4000]], ...payload },
} as EventoDominio);

test('ganar a unos bandidos en el navegador da su informe: el rival, las bajas por escuadra y el botín, sin poderes', () => {
  const i = informeDeEvento(cierre({}), 'heroe-1', proyeccion)!;
  expect(i).toMatchObject({ tipo: 'bandidos', resultado: 'victoria', teAtacaron: false, rivalNombre: 'Bandidos de nivel 2', jugada: true, quedasHerido: false });
  expect(i.propio.bajas).toEqual([{ escuadronId: 'escuadra-4', tropaId: 'milicia_lanceros', antes: 25, despues: 19 }]);
  const html = htmlParte(proyeccion, i);
  expect(html).toContain('data-nombre="Lanceros del río"');
  expect(html).toContain('data-nombre="Madera"');
  expect(texto(html)).toMatch(/^Victoria.*Caen 6 de 25 .*Bandidos de nivel 2.*Botín.*30/);
  expect(texto(html)).not.toContain('Fuerza');
});

test('perderla: derrota, lo que sale del carro y el héroe herido, sin botín', () => {
  const i = informeDeEvento(cierre({ ganaSuBando: 0, herido: 1, monedas: 0, botin: [], perdidoDelCarro: [['trigo', 20_000]] }), 'heroe-1', proyeccion)!;
  expect(i).toMatchObject({ resultado: 'derrota', cargaPerdida: 20, quedasHerido: true });
  expect(i.botin).toBeUndefined();
  expect(texto(htmlParte(proyeccion, i))).toMatch(/^Derrota.*Quedas herido.*Pierdes del carro/);
});

test('el cierre de otro héroe no es tuyo', () => {
  expect(informeDeEvento(cierre({ heroeId: 'heroe-2' }), 'heroe-1', proyeccion)).toBeNull();
});
