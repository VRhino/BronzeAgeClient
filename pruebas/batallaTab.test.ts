// La pantalla del Tab de la batalla (`src/batalla/tab.ts`).
import { describe, expect, test, vi } from 'vitest';
import type { DatosDelTab } from '../src/batalla/tab';
import type { BloqueVisto, CarroVisto, HeroeVisto, Lado } from '../servidor-batalla/protocolo';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { htmlTab } = await import('../src/batalla/tab');

const heroe = (id: string, lado: Lado, extra: Partial<HeroeVisto> = {}): HeroeVisto => ({ id, lado, nombre: `Heroe ${id}`, clase: 'hacha', nivel: 5, faccionId: 'tirinto', estado: 'conectado', unido: false, ...extra });
const bloque = (id: string, lado: Lado, de: string | null, soldados: number, iniciales: number, abatidos = 0, extra: Partial<BloqueVisto> = {}): BloqueVisto => ({
  id, lado, nombre: 'Milicia', x: 0, y: 0, rumbo: 0, frente: 9, fondo: 3.6, columnas: 9, formacion: 'linea', heroe: false, sinFuerza: false,
  soldados, moral: 100, estado: 'firme', tropaId: 'milicia_lanceros', iniciales, de, abatidos, hace: 'quieto' as BloqueVisto['hace'], ruta: [], blanco: null, tiros: null, ...extra,
});
const carro = (id: string, de: Lado, dueno: Lado): CarroVisto => ({ id, x: 0, y: 0, de, dueno, progreso: 0, tomando: null, disputado: false, asegurando: 0, asegurado: null });

const heroes = [...['a1', 'a2', 'a3'].map((i) => heroe(i, 'atacante')), ...['d1', 'd2', 'd3'].map((i) => heroe(i, 'defensor'))];
const bloques = [
  bloque('b1', 'atacante', 'a1', 20, 25, 7), bloque('b2', 'atacante', 'a1', 0, 10, 2), bloque('b3', 'atacante', 'a2', 30, 30, 4), bloque('b4', 'atacante', 'a3', 11, 12, 1),
  bloque('c1', 'defensor', 'd1', 14, 25, 5), bloque('c2', 'defensor', 'd2', 9, 20, 3), bloque('c3', 'defensor', 'd3', 22, 22, 0), bloque('c4', 'defensor', null, 12, 25, 31),
];
const datos = (extra: Partial<DatosDelTab> = {}): DatosDelTab => ({
  fase: 'en_curso', lado: 'atacante', yo: 'a1', titulo: 'Asalto a una caravana', reloj: '8:42', heroes, bloques, carros: [], suministros: [], rendicion: null,
  sinHeroe: { atacante: 'Bandidos', defensor: 'Escolta de la caravana' }, nombreFaccion: (id) => id ?? 'sin Facción', nombreClase: (id) => id, ...extra,
});
const filas = (html: string): string[] => html.split('<div class="tf').slice(1);

describe('el Tab de la batalla', () => {
  test('en combate: dos columnas con una fila por héroe, sus cifras y la fila sin héroe del enemigo', () => {
    const html = htmlTab(datos());
    expect(html).toContain('class="tl mio"');
    expect(html).toContain('class="tl suyo"');
    expect(html).toContain('batalla-tab-minimapa');
    const a1 = filas(html).find((f) => f.includes('Heroe a1'))!;
    expect(a1).toContain('(tú)');
    expect(a1).toContain('<span class="tf-n">20<small>/35</small></span><span class="tf-n">15</span><span class="tf-n abat">9</span>'); // en pie, caídos, abatidos
    expect(filas(html).find((f) => f.includes('Heroe d1'))).toContain('14<small>/25</small></span><span class="tf-n">11</span><span class="tf-n abat">5</span>');
    const escolta = filas(html).find((f) => f.includes('Escolta de la caravana'))!;
    expect(escolta).toContain('Sin héroe');
    expect(filas(html).filter((f) => f.includes('Sin héroe'))).toHaveLength(1); // los atacantes no tienen bloques sin héroe
    expect(html).toContain('⚔ 3/3');
  });

  test('un héroe que salió va apagado; un bloque sin fuerza no hace fila sin héroe', () => {
    const html = htmlTab(datos({ heroes: heroes.map((h) => (h.id === 'a2' ? { ...h, estado: 'salio' as const } : h)), bloques: [...bloques, bloque('s', 'atacante', null, 0, 0, 0, { sinFuerza: true })] }));
    expect(filas(html).find((f) => f.includes('Heroe a2'))).toContain(' fuera');
    expect(html).toContain('⚔ 2/3');
    expect(html).not.toContain('Bandidos');
  });

  test('en la preparación: solo tu bando, sin Caídos ni Abatidos y sin nada del enemigo', () => {
    const html = htmlTab(datos({ fase: 'preparacion', heroes: heroes.filter((h) => h.lado === 'atacante'), bloques: bloques.filter((b) => b.lado === 'atacante') }));
    expect(html).toContain('Heroe a1');
    expect(html).not.toContain('Heroe d1');
    expect(html).not.toContain('class="tl suyo"');
    expect(html).not.toMatch(/Caídos|Abatidos|Defienden|El enemigo|Rendición|Carros/);
    expect(html).toContain('para empezar');
  });

  test('los carros robados: `de` distinto de `dueno`', () => {
    const html = htmlTab(datos({ carros: [carro('1', 'defensor', 'atacante'), carro('2', 'defensor', 'atacante'), carro('3', 'atacante', 'atacante'), carro('4', 'atacante', 'defensor')] }));
    expect(html).toContain('tuyos 3 · suyos 1');
    expect(html).toContain('has robado 2');
    expect(html).toContain('te han robado 1');
  });

  test('los suministros y la rendición', () => {
    const s = { id: 's', x: 0, y: 0, radio: 20, de: 'defensor' as const, dueno: null, progreso: 38.4, tomando: 'atacante' as const, disputado: false };
    const html = htmlTab(datos({ suministros: [s, { ...s, id: 't', dueno: 'atacante', tomando: null }], rendicion: { atacante: { votos: 0, conectados: 3 }, defensor: { votos: 2, conectados: 3 } } }));
    expect(html).toContain('lo estás tomando: 38 %');
    expect(html).toContain('tu bando 0 de 3 · el suyo 2 de 3');
  });

  test('los nombres que vienen de fuera se escapan', () => {
    const html = htmlTab(datos({ titulo: '<b>x</b>', heroes: heroes.map((h) => (h.id === 'a2' ? { ...h, nombre: '<img src=x onerror=alert(1)>' } : h)), sinHeroe: { atacante: '', defensor: '<i>"escolta"</i>' } }));
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<i>"escolta"');
    expect(html).toContain('&#60;img src=x onerror=alert(1)&#62;');
    expect(html).toContain('&#60;b&#62;x&#60;/b&#62;');
  });
});
