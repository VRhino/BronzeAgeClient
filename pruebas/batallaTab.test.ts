// Los dos bandos frente a frente, la tecla Tab (`src/batalla/tab.ts`).
import { describe, expect, test, vi } from 'vitest';
import type { DatosDelTab } from '../src/batalla/tab';
import type { BloqueVisto, CarroVisto, HeroeVisto, Lado } from '../servidor-batalla/protocolo';
import { ticketDe } from './batalla/tickets';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { htmlTab } = await import('../src/batalla/tab');
const { losDosBandos, sinHeroe } = await import('../src/batalla/entrar');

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
  sinHeroe: () => 'Escolta de la caravana', bandos: { mio: '', suyo: '', enemigo: 'Los hititas' }, nombreFaccion: (id) => id ?? '', nombreClase: (id) => id,
  relacionDe: (h) => (h.lado === 'defensor' ? 'enemigo' : h.id === 'a1' ? 'tuyo' : h.id === 'a2' ? 'mercenario' : 'aliado'), ...extra,
});
const filas = (html: string): string[] => html.split('<div class="bn-fila').slice(1);
/** De una fila: los que le quedan, de cuántos, y los que ha abatido. */
const cifras = (fila: string): string[] => [fila.match(/data-nombre="En pie" data-detalle="([^"]*)"/)![1]!, fila.match(/bn-abat"[^>]*>.*?<\/svg>(\d+)/)?.[1] ?? '-'];
const cuenta = (html: string, nombre: string): string[] => [...html.match(new RegExp(`data-nombre="${nombre}".*?</div>`))![0].matchAll(/<b[^>]*>(.*?)<\/b>/g)].map((m) => m[1]!);

describe('los dos bandos', () => {
  test('en el saqueo de una caravana, los que atacan son los bandidos y las tropas sin héroe que la defienden, su escolta', () => {
    expect(losDosBandos(ticketDe('saqueo-caravana'), 'defensor').enemigo).toBe('Bandidos');
    const html = htmlTab(datos({ lado: 'defensor', sinHeroe: (l) => sinHeroe('saqueoCaravana', l)!, heroes: heroes.filter((h) => h.lado === 'defensor'), bloques: [...bloques.filter((b) => b.lado === 'defensor'), bloque('bandidos-1', 'atacante', null, 25, 25, 0)] }));
    expect(filas(html).slice(-2).map((f) => f.match(/<b>(.*?)<\/b>/)![1])).toEqual(['Escolta de la caravana', 'Bandidos']);
  });

  test('en combate: una fila por héroe, tú el primero, con lo que le queda y lo que ha abatido, y la de las tropas sin héroe', () => {
    const html = htmlTab(datos());
    expect(html).toContain('bn-lado mio');
    expect(html).toContain('bn-lado suyo');
    expect(html).toContain('bn-mapa');
    const [yo, merc, aliado, d1] = filas(html);
    expect(yo).toMatch(/^ bt-tuyo.*>Tú</s);
    expect(cifras(yo!)).toEqual(['20 de 35', '9']);
    expect(merc).toMatch(/^ bt-mercenario.*Tu mercenario/s);
    expect(aliado).toContain('Heroe a3');
    expect(cifras(d1!)).toEqual(['14 de 25', '5']);
    expect(filas(html).filter((f) => f.includes('Escolta de la caravana'))).toHaveLength(1); // los atacantes no tienen tropas sin héroe
    expect(html).toContain('3 héroes');
  });

  test('un héroe que salió va apagado; un bloque sin fuerza no hace fila sin héroe', () => {
    const html = htmlTab(datos({ heroes: heroes.map((h) => (h.id === 'a2' ? { ...h, estado: 'salio' as const } : h)), bloques: [...bloques, bloque('s', 'atacante', null, 0, 0, 0, { sinFuerza: true })] }));
    expect(filas(html).find((f) => f.includes('Heroe a2'))).toMatch(/^ bt-mercenario ido.*Se fue/s);
    expect(html).toContain('2 de 3 héroes');
    expect(filas(html).filter((f) => f.includes('Escolta de la caravana'))).toHaveLength(1);
  });

  test('en la preparación: el otro bando tapado, sin abatidos ni nada suyo', () => {
    const html = htmlTab(datos({ fase: 'preparacion', heroes: heroes.filter((h) => h.lado === 'atacante'), bloques: bloques.filter((b) => b.lado === 'atacante') }));
    expect(filas(html)).toHaveLength(3);
    expect(html).toContain('bn-lado suyo tapado');
    expect(html).toContain('No se ve hasta empezar');
    expect(html).not.toMatch(/bn-abat|Votos|Carros/);
    expect(html).toContain('para empezar');
  });

  test('los carros de cada bando, con los robados: `de` distinto de `dueno`', () => {
    const html = htmlTab(datos({ carros: [carro('1', 'defensor', 'atacante'), carro('2', 'defensor', 'atacante'), carro('3', 'atacante', 'atacante'), carro('4', 'atacante', 'defensor')] }));
    expect(cuenta(html, 'Carros')).toEqual(['3', '1']);
    expect(html).toContain('Habéis robado 2.');
    expect(html).toContain('Os han robado 1.');
  });

  test('los suministros y la rendición', () => {
    const s = { id: 's', x: 0, y: 0, radio: 20, de: 'defensor' as const, dueno: null, progreso: 38.4, tomando: 'atacante' as const, disputado: false };
    const html = htmlTab(datos({ suministros: [s, { ...s, id: 't', dueno: 'atacante', tomando: null }], rendicion: { atacante: { votos: 0, conectados: 3 }, defensor: { votos: 2, conectados: 3 } } }));
    expect(cuenta(html, 'Suministros')).toEqual(['1', '1', '0']);
    expect(cuenta(html, 'Votos para rendirse')).toEqual(['0/3', '2/3']);
  });

  test('los nombres que vienen de fuera se escapan', () => {
    const html = htmlTab(datos({ titulo: '<b>x</b>', heroes: heroes.map((h) => (h.id === 'a2' ? { ...h, nombre: '<img src=x onerror=alert(1)>' } : h)), sinHeroe: () => '<i>"escolta"</i>' }));
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<i>"escolta"');
    expect(html).toContain('&#60;img src=x onerror=alert(1)&#62;');
    expect(html).toContain('&#60;b&#62;x&#60;/b&#62;');
  });
});
