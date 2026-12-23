// La Cantera y las minas suben de nivel (motor c1ad93d, contrato 0.22.0; cliente 0.201.0): del 1 al 3 con `mejorarAldea`, la orden de la aldea,
// solo el Gobernador o el Maestro de Obras de la madre y solo con la madre en el nivel operativo que pide el siguiente. Su nivel llega en
// `nivelAldea`, lo que saca va por el `factor` del nivel y la mejora en marcha es una obra `mejoraAldea` con `destinoId` = el pueblo.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { botones, contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { ObraDeMapa, PuebloDeMapa } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { cupo, htmlCuerpoPueblo, nombreDeObra, nombreDePueblo, siguienteDeExtractor, factorDeExtractor, mediaDeExtractor } = await import('../src/ui/pueblos');
const { cablearFicha, fichaDePueblo } = await import('../src/ui/fichaTerritorio');
const { explicarError } = await import('../src/ui/erroresServidor');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('PUEBLOS_EXTRACTORES', listo)) listo(); });
});

const esc = (s: string): string => s;
const mina = (nivel: number | undefined, o: Partial<PuebloDeMapa> = {}): PuebloDeMapa =>
  ({ id: 'pueblo-4', tipo: 'minaEstano', madreId: 'as-1', propio: true, posicion: { x: 58, y: 50 }, almacen: { estano: 30 }, capacidad: 1000, nivelAldea: nivel, ...o }) as PuebloDeMapa;
const mejora = (destinoId: string): ObraDeMapa =>
  ({ id: 'obra-9', tipo: 'mejoraAldea', madreId: 'as-1', propia: true, posicion: { x: 58, y: 50 }, destinoId, requerido: { madera: 180, piedra: 60 }, entregado: { madera: 20 } }) as unknown as ObraDeMapa;

/** Una plaza de nivel `nivel` con esos pueblos y obras; `cargo: null`, quien mira no gestiona. */
const contexto = (pueblos: PuebloDeMapa[], obras: ObraDeMapa[], o: { cargo?: null; nivel?: number } = {}) =>
  contextoDe({ nivel: o.nivel ?? 2, posicion: { x: 50, y: 50 }, cargos: o.cargo === null ? {} : { gobernadorId: 'h' } }, { pueblos, obrasDeMapa: obras, asentamientosConocidos: [], asentamientosAvistados: [] }, { cargo: o.cargo === null ? null : 'gobernador' });
const ficha = (x: PuebloDeMapa, o: { cargo?: null; nivel?: number } = {}, obras: ObraDeMapa[] = []): string => fichaDePueblo(contexto([x], obras, o), x);

describe('la Cantera y las minas por nivel: la ficha de Territorio', () => {
  test('el Gobernador con la madre en nivel 2 puede subirla: su coste, lo que gana y el nivel de ahora', () => {
    const html = ficha(mina(1));
    expect(html).toContain('data-subir>Subir a nivel II');
    expect(html).toContain('<span class="vp-medalla">I</span>');
    expect(texto(html)).toMatch(/Mina de estaño ✎ a 8 u .*Nivel II Saca el doble que al empezar y pide el doble de gente a la plaza \(ahora, ×1\)\. 180 60/);
  });

  test('subirla manda `mejorarAldea` con el pueblo', () => {
    const { cuerpo, tocar } = botones(), c = { ...contexto([mina(1)], []), cuerpo };
    cablearFicha(c, 'pueblo-4');
    tocar('data-subir');
    expect(c.ejecutar).toHaveBeenCalledWith('mejorarAldea', { heroeId: 'h', puebloId: 'pueblo-4' });
  });

  test('con la madre por debajo del nivel que pide el siguiente, no hay botón', () => {
    expect(ficha(mina(1), { nivel: 1 })).not.toContain('data-subir');
    expect(ficha(mina(2), { nivel: 2 })).not.toContain('data-subir');
    expect(ficha(mina(2), { nivel: 3 })).toContain('data-subir>Subir a nivel III');
  });

  test('sin cargo de obras, en el nivel máximo o con la mejora en marcha, tampoco', () => {
    expect(ficha(mina(1), { cargo: null })).not.toContain('data-subir');
    expect(ficha(mina(3), { nivel: 5 })).not.toContain('data-subir');
    expect(ficha(mina(1), {}, [mejora('pueblo-4')])).not.toContain('data-subir');
  });

  test('con la mejora en marcha, su ficha enseña lo que ya le han llevado y lo que falta', () => {
    expect(texto(ficha(mina(1), {}, [mejora('pueblo-4')]))).toMatch(/Sube a nivel II 20 de 180 0 de 60 .*Falta 160 de madera y 60 de piedra\./);
  });

  test('la obra de la mejora se llama por lo que sube, y no ocupa sitio', () => {
    const c = contexto([mina(1), mina(2, { id: 'pueblo-5', tipo: 'cantera', almacen: { piedra: 10 } })], [mejora('pueblo-4'), { ...mejora('pueblo-5'), id: 'obra-10' }]);
    expect(c.proyeccion.obrasDeMapa!.map((o) => nombreDeObra(o, c.proyeccion))).toEqual(['Mejora de la mina a nivel 2', 'Mejora de la cantera a nivel 3']);
    expect(cupo(c.proyeccion, c.asentamiento).usados).toBe(2);
    const aldea = { ...mina(1), id: 'pueblo-6', tipo: 'aldeaAgricola', cultivo: 'trigo' } as PuebloDeMapa;
    expect(nombreDeObra(mejora('pueblo-6'), { ...c.proyeccion, pueblos: [aldea] } as ProyeccionJugador)).toBe('Mejora de aldea');
  });
});

describe('la Cantera y las minas por nivel: nombre, datos y dentro', () => {
  test('el nombre lleva el nivel si llega (un extractor de antes, sin él, no)', () => {
    expect(nombreDePueblo(mina(2))).toBe('Mina de estaño (nivel 2)');
    expect(nombreDePueblo(mina(undefined))).toBe('Mina de estaño');
  });

  test('el factor y el siguiente nivel salen de PUEBLOS_EXTRACTORES.extractor', () => {
    expect([1, 2, 3].map((n) => factorDeExtractor(mina(n)))).toEqual([1, 2, 3]);
    expect(siguienteDeExtractor(mina(1), { nivel: 2, nivelActual: 2 })).toMatchObject({ nivel: 2, factor: 2, nivelMadre: 2, coste: { madera: 180, piedra: 60 } });
    // el nivel operativo es el que cuenta: una plaza de nivel 2 subiendo al 3 aún no deja el 3
    expect(siguienteDeExtractor(mina(2), { nivel: 3, nivelActual: 2 })).toBeUndefined();
    expect(siguienteDeExtractor(mina(3), { nivel: 5 })).toBeUndefined();
    expect(siguienteDeExtractor({ ...mina(1), tipo: 'aldeaAgricola' } as PuebloDeMapa, { nivel: 5 })).toBeUndefined();
  });

  test('dentro del pueblo: su nivel y lo que saca; «Mejorar» solo para quien tiene cargo de obras en la madre', () => {
    const c = contexto([mina(1)], []);
    const gobernador = htmlCuerpoPueblo(c.proyeccion, mina(1), 'resumen', esc);
    expect(gobernador).toContain('Nivel 1: saca lo de serie.');
    expect(gobernador).toContain('data-pueblo-dentro="mejorar"');
    expect(gobernador).toContain('Mejorar a nivel 2');
    const otro = contexto([mina(2)], [], { cargo: null, nivel: 3 });
    const sinCargo = htmlCuerpoPueblo(otro.proyeccion, mina(2), 'resumen', esc);
    expect(sinCargo).toContain('Nivel 2: saca el doble que en el nivel 1.');
    expect(sinCargo).not.toContain('data-pueblo-dentro="mejorar"');
    // el Maestro de Obras de la madre, desde su ficha de miembro de la Facción
    const maestro = { ...otro.proyeccion, facciones: [{ id: 'f', miembros: [{ heroeId: 'h', cargos: ['maestroObras@as-1'] }] }] } as unknown as ProyeccionJugador;
    expect(htmlCuerpoPueblo(maestro, mina(2), 'resumen', esc)).toContain('Mejorar a nivel 3');
    const conObra = { ...c.proyeccion, obrasDeMapa: [mejora('pueblo-4')] } as ProyeccionJugador;
    const enMarcha = htmlCuerpoPueblo(conObra, mina(1), 'resumen', esc);
    expect(enMarcha).toContain('Tiene una mejora en marcha');
    expect(enMarcha).not.toContain('data-pueblo-dentro="mejorar"');
  });

  test('los rechazos nuevos hablan del pueblo, no de la aldea', () => {
    expect(explicarError('pueblo.nivel_insuficiente')).toContain('no sube por encima del nivel de su plaza');
    expect(explicarError('pueblo.mejora_en_curso')).toBe('Ese pueblo ya se está mejorando.');
    expect(explicarError('pueblo.nivel_maximo')).toBe('Ese pueblo ya está en su nivel máximo.');
    expect(explicarError('pueblo.no_esta_activo')).toBe('El pueblo aún no está terminado.');
  });
});

describe('playtest del 2026-12-07: por qué no sale «subir» y lo que saca de verdad', () => {
  test('con la madre por debajo, la ficha dice qué nivel tiene que rendir en vez de callar', () => {
    expect(ficha(mina(1), { nivel: 1 })).toContain('tiene que rendir como nivel 2 (ahora rinde como 1)');
    expect(ficha(mina(1), { nivel: 2 })).not.toContain('tiene que rendir como');
  });

  test('dentro, quien no tiene cargo de obras sabe quién lo sube', () => {
    const c = contexto([mina(1)], [], { cargo: null });
    expect(htmlCuerpoPueblo(c.proyeccion, mina(1), 'resumen', esc)).toContain('Lo suben de nivel el Gobernador o el Maestro de Obras');
  });

  test('la media: el nodo se vacía al ritmo de la mina y para 10 minutos', () => {
    expect(mediaDeExtractor(10, 100, 10)).toBe(5);
    expect(mediaDeExtractor(30, 300, 10)).toBe(15);
    expect(mediaDeExtractor(10, undefined, 10)).toBeUndefined();
  });
});
