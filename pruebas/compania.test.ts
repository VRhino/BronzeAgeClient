// «Compañía» (`ui/compania.ts`): qué puede hacer cada uno en el grupo, los amigos y los bloqueados, y la tira del grupo.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { MiembroDeGrupo, Social } from '../src/contrato/social';
import { botones, contextoDe, texto } from './plaza/contexto';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.mock('../src/ui/avisos', () => ({ mostrar: () => {} }));
const { cablearCompania, elegirEnCompania, htmlCompania, htmlTira, pendientesDeCompania } = await import('../src/ui/compania');
const { traducirOrden } = await import('../src/motor/ordenes');
const { clasesDeAmigos, persona } = await import('../src/ui/ventanaPlaza');

const miembro = (id: string, extra: Partial<MiembroDeGrupo> = {}): MiembroDeGrupo => ({ id, nombre: id.toUpperCase(), nivel: 5, faccionNombre: null, plazaId: null, batallaId: null, mercenarios: [], ...extra });
const vacio: Social = { grupo: null, invitaciones: [], amigos: [], solicitudesRecibidas: [], solicitudesEnviadas: [], bloqueados: [] };
/** Un grupo de `n`; tú eres `h`. */
const conGrupo = (liderId: string, n = 3, extra: Partial<Social> = {}): Social => ({ ...vacio, grupo: { id: 'g', liderId, miembros: ['h', 'ana', 'bea', 'cai', 'dan'].slice(0, n).map((id) => miembro(id)), solicitudes: [] }, ...extra });
const personas = (...ids: string[]) => ids.map((id) => ({ id, nombre: id.toUpperCase() }));

function ventana(social: Social, conectados: string[] = []) {
  const { proyeccion } = contextoDe({}), datos = { proyeccion, social, conectados: new Set(conectados) }, susurrar = vi.fn();
  const ejecutar = vi.fn(async (orden: string, d: Record<string, unknown>) => { traducirOrden(orden, d); return null; }), ve = (): string => htmlCompania(datos);
  return { ve, lee: () => texto(ve()), ejecutar, susurrar, toca: async (atributo: string, valor = ''): Promise<void> => {
    expect(ve()).toContain(valor ? `${atributo}="${valor}"` : atributo);
    const b = botones();
    cablearCompania({ ...datos, cuerpo: b.cuerpo, ejecutar, repintar: () => {}, cerrar: () => {}, susurrar });
    await b.tocar(atributo, valor);
  } };
}
beforeEach(() => elegirEnCompania(''));

test('lo pendiente suma invitaciones, solicitudes de entrada y peticiones de amistad', () => {
  const s = conGrupo('h', 2, { invitaciones: [{ grupoId: 'g2', deId: 'k', deNombre: 'K', faltaMs: 5 }], solicitudesRecibidas: personas('p', 'q') });
  s.grupo!.solicitudes.push({ id: 'x', nombre: 'X', nivel: 1, faltaMs: 5 });
  expect(pendientesDeCompania(s)).toBe(4);
  expect(pendientesDeCompania(vacio)).toBe(0);
});

test('quien no se ve sale con su clase si se sabe (compañero, o amigo con la ficha pedida) y si no, en sombra', () => {
  const { proyeccion: p } = contextoDe({}, { clasesDeCompaneros: { ana: 'dagas' } });
  expect(persona(p, 'ana', 50)).toContain('h-dagas');
  expect(persona(p, 'bea', 50)).toContain('vp-sombra');
  clasesDeAmigos.set('bea', 'arco_lanza');
  expect(persona(p, 'bea', 50)).toContain('h-arco_lanza');
  clasesDeAmigos.clear();
});

describe('el grupo', () => {
  test('el Líder da el mando y echa a los demás; un miembro, no, y nadie a sí mismo', async () => {
    const lider = ventana(conGrupo('h'));
    await lider.toca('data-cp-ver', 'ana');
    await lider.toca('data-cp-manda', 'ana');
    await lider.toca('data-cp-ver', 'bea');
    await lider.toca('data-cp-echa', 'bea');
    expect(lider.ejecutar.mock.calls).toEqual([['pasarMandoDelGrupo', { heroeId: 'ana' }], ['expulsarDelGrupo', { heroeId: 'bea' }]]);
    elegirEnCompania('h');
    expect(lider.ve()).not.toMatch(/data-cp-(manda|echa)/);
    elegirEnCompania('ana');
    expect(ventana(conGrupo('ana')).ve()).not.toMatch(/data-cp-(manda|echa)/);
  });
  test('solo invita el Líder, y mientras quede sitio', () => {
    expect(ventana(conGrupo('h')).ve()).toContain('data-cp-pide="invitarAGrupo"');
    expect(ventana(conGrupo('h', 5)).lee()).toContain('El grupo está lleno.');
    const miembroRaso = ventana(conGrupo('ana'));
    expect(miembroRaso.ve()).not.toContain('data-cp-pide');
    expect(miembroRaso.lee()).toContain('Invita ANA, que es el Líder.');
  });
  test('sin grupo se invita o se pide entrar por nombre; los amigos que están en el mundo, de un toque', async () => {
    const v = ventana({ ...vacio, amigos: personas('ana', 'bea') }, ['ana']);
    expect(v.ve()).toContain('data-cp-pide="pedirEntrarEnGrupo"');
    expect(v.ve()).not.toContain('data-cp-invita="BEA"');
    expect(v.ve()).not.toContain('data-cp-sale');
    await v.toca('data-cp-invita', 'ANA');
    expect(v.ejecutar.mock.calls).toEqual([['invitarAGrupo', { nombre: 'ANA' }]]);
  });
  test('dice dónde está cada uno, y su plaza si se conoce', () => {
    const s = conGrupo('h', 4);
    Object.assign(s.grupo!.miembros[1]!, { batallaId: 'b' });
    Object.assign(s.grupo!.miembros[2]!, { plazaId: 'as-1' });
    Object.assign(s.grupo!.miembros[3]!, { plazaId: 'as-99' });
    const h = ventana(s).lee();
    for (const x of ['En batalla', 'En Micenas', 'En una plaza', 'Por el mundo']) expect(h).toContain(x);
  });
});

describe('amigos y bloqueados', () => {
  test('a quien está en el mundo se le susurra y se le invita; a quien no, solo se le quita la amistad', async () => {
    const v = ventana({ ...vacio, amigos: personas('ana', 'bea') }, ['ana']);
    await v.toca('data-cp-ir', 'amigos');
    await v.toca('data-cp-ver', 'ana');
    await v.toca('data-cp-susurra', 'ana');
    expect(v.susurrar).toHaveBeenCalledWith('ana', 'ANA');
    expect(v.ve()).toContain('data-cp-invita="ANA"');
    await v.toca('data-cp-ver', 'bea');
    expect(v.ve()).not.toMatch(/data-cp-(susurra="bea"|invita)/);
    await v.toca('data-cp-deja', 'bea');
    expect(v.ejecutar.mock.calls).toEqual([['quitarAmistad', { heroeId: 'bea' }]]);
  });
  test('un miembro raso no invita a sus amigos', async () => {
    const v = ventana(conGrupo('ana', 3, { amigos: personas('cai') }), ['cai']);
    await v.toca('data-cp-ir', 'amigos');
    await v.toca('data-cp-ver', 'cai');
    expect(v.ve()).not.toContain('data-cp-invita');
  });
  test('las peticiones de amistad van arriba, con Sí y No', async () => {
    const v = ventana({ ...vacio, amigos: personas('ana'), solicitudesRecibidas: personas('pol') });
    await v.toca('data-cp-ir', 'amigos');
    expect(v.ve()).toContain('data-prisa-si="amistad:pol"');
    expect(v.lee().indexOf('POL quiere ser tu amigo')).toBeLessThan(v.lee().indexOf('ANA'));
  });
  test('desde Bloqueados solo se desbloquea', async () => {
    const v = ventana({ ...vacio, bloqueados: personas('xan') });
    await v.toca('data-cp-ir', 'bloqueados');
    expect(v.ve()).not.toContain('data-cp-nombre');
    await v.toca('data-cp-libra', 'xan');
    expect(v.ejecutar.mock.calls).toEqual([['desbloquear', { heroeId: 'xan' }]]);
  });
});

describe('la tira del grupo', () => {
  const { proyeccion } = contextoDe({});
  test('sin grupo no sale nada', () => expect(htmlTira(proyeccion, vacio)).toBe(''));
  test('una ficha por integrante, tú incluido (Víctor 16-12), y solo se dice dónde está quien combate', () => {
    const s = conGrupo('ana');
    Object.assign(s.grupo!.miembros[1]!, { batallaId: 'b' });
    Object.assign(s.grupo!.miembros[2]!, { plazaId: 'as-1' });
    const h = htmlTira(proyeccion, s);
    expect(h.match(/data-tira-ver/g)).toHaveLength(3);
    expect(texto(h)).toBe('5 H 5 ANA En batalla 5 BEA');
  });
  test('debajo de cada uno, los mercenarios que manda con su rango y su nivel (Víctor 16-12)', () => {
    const s = conGrupo('h', 2);
    s.grupo!.miembros[0]!.mercenarios.push({ id: 'm1', nombre: 'Lykos', nivel: 7, rango: 3 });
    expect(texto(htmlTira(proyeccion, s))).toBe('5 H 3 Lykos 7 5 ANA');
  });
});
