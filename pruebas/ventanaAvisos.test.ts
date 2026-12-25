// La ventana de Avisos (`ui/ventanaAvisos.ts`): importante y por días, por categorías, y borrar o dar por visto solo lo que se está mirando.
import { beforeEach, expect, test, vi } from 'vitest';
import { botones, contextoDe, texto } from './plaza/contexto';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
const { anotar, historialDeAvisos, procesar, reiniciarAvisos } = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { cablearAvisos, htmlAvisos } = await import('../src/ui/ventanaAvisos');

const { proyeccion } = contextoDe({}), verEnMapa = vi.fn();
const ve = (): string => htmlAvisos(proyeccion), quedan = (): string[] => historialDeAvisos().map((a) => a.texto);
async function toca(atributo: string, valor = ''): Promise<void> {
  expect(ve()).toContain(valor ? `${atributo}="${valor}"` : atributo);
  const b = botones();
  cablearAvisos({ proyeccion, cuerpo: b.cuerpo, repintar: () => {}, cerrar: () => {}, verEnMapa, verMision: () => {}, verPropuestas: () => {}, verMedallas: () => {} });
  await b.tocar(atributo, valor);
}
const nuevo = (que: string, categoria: 'economia' | 'combate', urgente: boolean, extra: object = {}): void => anotar({ version: 1, texto: que, clase: 'mirada', categoria, urgente, ...extra }, 'recuperado');
beforeEach(() => { reiniciarAvisos(); nuevo('Uno.', 'economia', false); nuevo('Dos.', 'combate', true, { punto: { x: 4, y: 5 } }); });

test('lo urgente, en Importante; lo demás, por su día', () => {
  expect(texto(ve())).toMatch(/Importante.*Dos\..*Hoy.*Uno\./);
});
test('el botón de un aviso lleva a su sitio y lo da por visto', async () => {
  await toca('data-av-ir', '0');
  expect(verEnMapa).toHaveBeenCalledWith({ x: 4, y: 5 });
  expect(historialDeAvisos().map((a) => a.leido)).toEqual([true, false]);
});
test('dar por vistos y borrar los vistos tocan solo la categoría que miras', async () => {
  await toca('data-av-cat', 'economia');
  expect(texto(ve())).not.toContain('Dos.');
  await toca('data-av-vistos');
  await toca('data-av-cat', '');
  expect(historialDeAvisos().map((a) => a.leido)).toEqual([false, true]);
  await toca('data-av-limpia');
  expect(quedan()).toEqual(['Dos.']);
});
test('cada uno se borra con su ✕', async () => {
  await toca('data-av-borra', '1');
  expect(quedan()).toEqual(['Dos.']);
});
test('te avisa de lo que otros deciden sobre ti en una Facción, y no de lo que deciden sobre los demás', () => {
  estadoCliente.proyeccionUltima = contextoDe({}, { directorioFacciones: [{ id: 'f-2', nombre: 'Hatti' }] } as never).proyeccion;
  const hecho = (codigo: string, heroeId: string, version: number): void => procesar({ codigo, version, mensaje: '', payload: { heroeId, faccionId: 'f-2' } }, 'h', 'recuperado');
  ['faccion.ciudadania_union', 'faccion.solicitud_denegada', 'faccion.ascenso', 'faccion.expulsado'].forEach((codigo, i) => { hecho(codigo, 'h', 10 + i); hecho(codigo, 'h-9', 20 + i); });
  const suyos = quedan().filter((x) => x.includes('Hatti'));
  expect(suyos).toHaveLength(4);
  expect(suyos).toContain('Te echan de Hatti.');
  estadoCliente.proyeccionUltima = null;
});
