// Prestar equipo a un mercenario del Séquito: solo se ofrece lo que el motor aceptaría (la armadura de su clase, y un arma que admita la armadura que lleva puesta).
import { beforeAll, expect, test, vi } from 'vitest';
import { botones, contextoDe } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ContextoBase } from '../src/ui/baseComun';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const { bloqueDeDatos } = await import('../src/apiCliente');
const { PESTANA_SEQUITO } = await import('../src/ui/sequito');

beforeAll(async () => { for (const b of ['CLASES_HEROE', 'OBJETOS']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); }); });

const pieza = (itemDefinitionId: string, casillaInventario: number) => ({ itemDefinitionId, casillaInventario, cantidad: 1 });
/** Lo que se le ofrece a uno de arco y lanza con esa armadura puesta. */
function ofrece(equipo: object): string[] {
  const { proyeccion } = contextoDe({}, { heroe: {
    monedas: 0, mando: { xp: 0, nivel: 1, plazas: 1 }, lealtades: [], cesiones: [], inventario: [pieza('dagas_cobre', 0), pieza('torso_ligera_cobre', 1), pieza('torso_pesada_cobre', 2)],
    sequito: [{ mercenarioId: 'h7', trabajo: 'servicio_personal', orden: { tipo: 'unirse', objetivo: { heroeId: 'h' } }, escuadras: [], ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, equipamiento: { arma: pieza('arco_lanza_cobre', 0), ...equipo } }],
  } } as never), b = botones(), c = { proyeccion, cuerpo: b.cuerpo, ejecutar: vi.fn(), irA: () => null, repintar: () => {} } as unknown as ContextoBase;
  PESTANA_SEQUITO.cablear(c);
  b.tocar('data-parte-merc', 'equipo');
  return [...PESTANA_SEQUITO.pintar(c).html.matchAll(/data-presta="(\d)"/g)].map((m) => m[1]!);
}

test('la armadura, del peso de su clase; el arma, solo si admite la que lleva puesta', () => {
  expect(ofrece({})).toEqual(['0', '1']);
  expect(ofrece({ torso: pieza('torso_ligera_cobre', 0) })).toEqual(['0', '1']);
  // las dagas solo admiten armadura ligera
  expect(ofrece({ torso: pieza('torso_media_cobre', 0) })).toEqual(['1']);
});
