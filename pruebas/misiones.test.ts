// Las misiones que sigues en pantalla (`ui/misiones.ts`) y su ventana (`ui/ventanaMisiones.ts`).
import { beforeEach, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import { botones, contextoDe, texto } from './plaza/contexto';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.mock('../src/ui/avisos', () => ({ mostrar: () => {} }));
const guardado = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) });
const { actualizarSeguimiento, alternarSeguida, misionesPorReclamar, seguidas, seguimientoDe } = await import('../src/ui/misiones');
const { cablearVentanaMisiones, elegirMision, htmlMisiones } = await import('../src/ui/ventanaMisiones');

const m = (id: string, estado = 'activa', extra: object = {}) => ({ id, titulo: `Misión ${id}`, texto: 'Hazlo', estado, condiciones: [{ contador: 'bandidos', umbral: 4, avance: 1 }], recompensas: [], participacion: 0, recompensaExperiencia: 0, ...extra });
/** Una individual del tablón de tu plaza, que tú ya has cogido. */
const cogida = (id: string) => ({ definicion: { id, tipo: 'individual', duracion: 'diaria', titulo: `Tablón ${id}`, texto: 'Hazlo', explicacion: '', limiteSemanal: 0, recompensas: [], participacion: 0, experiencia: 0 }, estado: 'activa', hasta: 1e9, aceptadasSemana: 1, aportes: {}, condiciones: [], aceptaciones: [{ heroeId: 'h', estado: 'en_curso', condiciones: [{ contador: 'bandidos', umbral: 2, avance: 0 }] }] });
const proy = (heroe: object[], tablon: object[] = [], heroeId = 'h'): ProyeccionJugador => contextoDe({ tablon: { misiones: tablon, renovacionDiaria: 1e6, renovacionSemanal: 1e7, catalogo: [], conEleccion: false, diariasIds: [], semanalesIds: [], elegidasDiariasIds: [], elegidasSemanalesIds: [] } as never }, { heroeId, misiones: { heroe, plaza: [], faccion: [], plazaId: 'as-1' } as never }).proyeccion;
const claves = (p: ProyeccionJugador): string[] => seguidas(p).map((x) => x.clave), avisar = vi.fn();
let n = 0;
beforeEach(() => { guardado.clear(); avisar.mockClear(); n++; });

test('la primera vez se siguen tres tuyas sin avisar; las nuevas avisan y solo entran si caben', () => {
  const yo = `h${n}`;
  actualizarSeguimiento(proy([m('A'), m('B'), m('C'), m('D')], [], yo), avisar);
  expect(claves(proy([m('A'), m('B'), m('C'), m('D')], [], yo))).toEqual(['heroe:A', 'heroe:B', 'heroe:C']);
  expect(avisar).not.toHaveBeenCalled();
  const p = proy([m('A', 'reclamada'), m('B'), m('C'), m('D'), m('E')], [], yo);
  actualizarSeguimiento(p, avisar);
  expect(avisar.mock.calls).toEqual([['Nueva misión: Misión E']]);
  expect(claves(p)).toEqual(['heroe:B', 'heroe:C']);
  alternarSeguida(p, 'heroe:D');
  expect(seguimientoDe(p, 'heroe:E')).toEqual({ seguida: false, lleno: true, nueva: true });
});
test('la que coges de un tablón sale en pantalla, y se va cuando el tablón se renueva', () => {
  actualizarSeguimiento(proy([m('A')]), avisar);
  const con = proy([m('A')], [cogida('T1')]);
  actualizarSeguimiento(con, avisar);
  expect(claves(con)).toEqual(['heroe:A', 'tablon:as-1:T1']);
  const sin = proy([m('A')]);
  actualizarSeguimiento(sin, avisar);
  expect(claves(sin)).toEqual(['heroe:A']);
});
test('la ventana recoge el premio de las tuyas; las hechas van en coronas, al final', async () => {
  const p = proy([m('A', 'cumplida'), m('B', 'reclamada')]), ejecutar = vi.fn(async () => null), h = htmlMisiones(p);
  expect(misionesPorReclamar(p)).toBe(1);
  expect(texto(h)).toMatch(/Misión A.*Recoger.*Hechas: 1/);
  const b = botones();
  cablearVentanaMisiones({ proyeccion: p, cuerpo: b.cuerpo, ejecutar, repintar: () => {}, cerrar: () => {}, abrirTablonDeFaccion: () => {} });
  await b.tocar('data-mision-cobrar', 'heroe:A');
  expect(ejecutar).toHaveBeenCalledWith('reclamarRecompensa', { duenoId: 'h', misionId: 'A' });
  elegirMision(p, 'heroe:B');
  expect(texto(htmlMisiones(p))).toContain('Premio recogido');
});
