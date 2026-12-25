// La entrada al juego: los nichos de las partidas (`ui/pantallaPartidas.ts`) y crear el héroe, quién es (`ui/nacerQuien.ts`) y dónde nace (`ui/nacer.ts`, `ui/nacerDonde.ts`).
import { beforeAll, describe, expect, test, vi } from 'vitest';
import type { PartidaListada, TropaReclutable } from '../src/apiCliente';
import type { MapaGenerado } from '../src/terreno';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { catalogoDeObjetos, clasesDeHeroe } = await import('../src/ui/clasesHeroe');
const { htmlNicho } = await import('../src/ui/pantallaPartidas');
const { htmlQuien } = await import('../src/ui/nacerQuien');
const { campamentosDe } = await import('../src/ui/nacer');
const { cercaDe, htmlFichaCamp, htmlFrente, htmlTira } = await import('../src/ui/nacerDonde');

beforeAll(async () => {
  for (const b of ['CLASES_HEROE', 'OBJETOS']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); });
});

const texto = (h: string): string => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tropa = (id: string, tecnologia: string, nivelRequerido = 1): TropaReclutable => ({ id, nombre: id, edificio: 'barracon', escalon: 2, nivelRequerido, tecnologia, unidadesPorDefecto: 30 }) as unknown as TropaReclutable;

describe('las partidas', () => {
  const partida = (x: Partial<PartidaListada>): PartidaListada => ({ gameId: 'mundo', nombre: 'Mundo', estado: 'activa', membresia: null, heroe: null, ...x });
  test('tu héroe, con su nivel y su Facción; sin él, si ya entraste o no', () => {
    const con = htmlNicho(partida({ membresia: { jugadorId: 'j' }, heroe: { id: 'h', nombre: 'Ajax <b>', nivel: 7, clase: 'dagas', faccion: null } }), true);
    expect(texto(con)).toContain('Ajax &#60;b&#62; Sin Facción');
    expect(con).toContain('aria-label="Nivel 7"');
    expect(con).toContain('aria-pressed="true"');
    expect(con).not.toContain('ent-sombra');
    expect(texto(htmlNicho(partida({ membresia: { jugadorId: 'j' } }), false))).toContain('Aún sin héroe');
    expect(htmlNicho(partida({}), false)).toContain('ent-sombra');
    expect(texto(htmlNicho(partida({}), false))).toContain('Aún no has entrado');
  });
});

describe('quién eres', () => {
  const pintar = (nombre = '', falla = ''): string => htmlQuien(clasesDeHeroe()!, 'arco_lanza', catalogoDeObjetos()!.objetos, [tropa('leñadores', '')], nombre, falla);
  test('las cinco clases y, de la elegida, sus armaduras, con qué nace y sus tropas', () => {
    const h = pintar();
    expect([...h.matchAll(/data-clase="(\w+)"/g)]).toHaveLength(5);
    expect(h).toContain('data-clase="arco_lanza" aria-pressed="true"');
    expect(h).toContain('Arco compuesto y lanza de pacotilla');
    expect(h).toContain('Caballo de tiro');
    expect(h.match(/No puede llevarla/g)).toHaveLength(1); // ligera y media, pesada no
    expect(texto(h)).toContain('30 leñadores');
  });
  test('el nombre que falla se queda escrito y dice por qué', () => {
    const h = pintar('Ajax "el grande"', 'Ya hay un héroe con ese nombre. Elige otro.');
    expect(h).toContain('value="Ajax &#34;el grande&#34;"');
    expect(h).toContain('aria-invalid="true"');
    expect(texto(h)).toContain('Ya hay un héroe con ese nombre');
  });
});

describe('dónde naces', () => {
  // 100 × 100 celdas de 4 u, llanas y fértiles, con dos campamentos: el cobre, junto al primero
  const celdas = 100 * 100, raster = (v: number) => ({ columnas: 100, filas: 100, celda: 4, datos: new Uint8Array(celdas).fill(v) });
  const mapa = {
    version: 1, config: { ancho: 400, alto: 400, seed: 0 }, bosques: [], parcelas: [], rios: [], bandidos: [{ id: 'b', posicion: { x: 60, y: 100 }, nivel: 2 }],
    nodos: [{ id: 'n0', tipo: 'cobre', rareza: 'comun', posicion: { x: 80, y: 100 }, cantidadInicial: 1 }, ...[0, 1, 2].map((i) => ({ id: `p${i}`, tipo: 'piedra', rareza: 'comun', posicion: { x: 101 + i, y: 101 }, cantidadInicial: 1 }))],
    campamentos: [{ id: 'campamento-0', posicion: { x: 100, y: 100 }, origen: 0 }, { id: 'campamento-1', posicion: { x: 300, y: 300 }, origen: 0 }],
    rasters: { terreno: raster(3), fertilidad: raster(204) },
  } as unknown as MapaGenerado;
  const camp = (n: number, residentes = 0) => ({ id: `camp-${n}`, posicion: { x: 0, y: 0 }, origen: 0, residentes, eligieronComoInicial: 0 });
  const o = {
    campamentos: [camp(0), camp(1, 9)], edificiosMilitares: () => ({ lista: ['barracon'], nivel: 2 }), deArranque: (t: string) => t === 'inicio',
    tropas: () => [tropa('honderos', 'inicio'), tropa('hoplitas', 'bronce'), tropa('de_nivel_tres', 'inicio', 3)],
  };

  test('sin el mapa ya se elige; con él, se recomienda el mejor y se sabe qué tropa da', () => {
    expect(campamentosDe(o, null).map((x) => [x.abierto, x.analisis, x.recomendado])).toEqual([[true, null, true], [true, null, false]]);
    const [a, b] = campamentosDe(o, mapa);
    expect([a!.recomendado, b!.recomendado]).toEqual([true, false]);
    expect([a!.ya, a!.luego].map((l) => l.map((t) => t.id))).toEqual([['honderos'], ['hoplitas']]);
    expect(a!.vecino!.i).toBe(1);
  });

  test('en el playtest solo se nace en `camp-3`: los demás se miran, y es el recomendado aunque otro valga más', () => {
    const l = campamentosDe({ ...o, campamentos: [camp(0), camp(3)] }, mapa);
    expect(l.map((x) => [x.abierto, x.recomendado])).toEqual([[false, false], [true, true]]);
    const h = htmlFichaCamp(l[0]!, { varios: false, hayMapa: true, naciendo: false });
    expect(h).toMatch(/data-nacer[^>]*disabled/);
    expect(texto(h)).toContain('Cerrado en esta prueba');
    expect(h).not.toContain('data-comparar');
    expect(htmlTira(l, [1]).match(/data-camp=/g)).toHaveLength(1);
  });

  test('frente a frente, gana el que tiene más y nadie si se ve igual', () => {
    const [a, b] = campamentosDe(o, mapa), h = htmlFrente([[a!, 0], [b!, 1]]);
    const fila = (t: string): string => h.split('<div class="ent-fila2">').find((x) => x.includes(`<em>${t}</em>`))!;
    expect(fila('Gente').indexOf('ent-gana')).toBeLessThan(fila('Gente').indexOf('<em>'));
    expect(fila('Gente')).toContain('ent-gana');
    expect(fila('Fertilidad')).not.toContain('ent-gana');
  });

  test('de cerca se ven sus yacimientos, con la piedra aclarada, y las guaridas', () => {
    expect(cercaDe(campamentosDe(o, mapa)[0]!)).toHaveLength(3); // el cobre, una piedra de las tres y la guarida
  });
});
