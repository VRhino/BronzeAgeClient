// Lo que decide el HTML del HUD de la batalla (`src/batalla/hud.ts`): la carta que avisa y su barra de hombres, la barra de fuerzas de la cima y
// los botones de modo del riel.
import { describe, expect, test, vi } from 'vitest';
import type { BloqueVisto, Paso } from '../servidor-batalla/protocolo';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { htmlCarta, htmlDetalle, htmlCartaCarro, htmlCeder, htmlCima, htmlRiel, modosDe, conCaballeria, vaADisparar } = await import('../src/batalla/hud');

const b = (id: string, extra: Partial<BloqueVisto> = {}): BloqueVisto => ({
  id, lado: 'atacante', nombre: 'Milicia', x: 0, y: 0, rumbo: 0, frente: 9, fondo: 3.6, columnas: 9, formacion: 'linea', heroe: false, sinFuerza: false,
  soldados: 25, moral: 100, estado: 'firme', tropaId: 'milicia_lanceros', iniciales: 25, de: null, abatidos: 0, hace: 'quieto', ruta: [], blanco: null, tiros: null, ...extra,
});
const paso = (bloques: BloqueVisto[], fase: Paso['fase'] = 'en_curso'): Paso => ({ fase, plazo: null, bloques, suministros: [], banderas: [], carros: [], rendicion: null });

describe('la carta', () => {
  test('parpadea (atacada) solo si está en pie', () => {
    expect(htmlCarta(b('a'), false, undefined)).not.toContain('atacada');
    expect(htmlCarta(b('a'), false, undefined, null, true)).toContain('bc-carta atacada');
    expect(htmlCarta(b('a', { estado: 'muerto' }), false, undefined, null, true)).not.toContain('atacada');
  });

  test('la barra de hombres enseña lo recién perdido, con de dónde a dónde va y por dónde lleva el vaciado; sin pérdida, no', () => {
    expect(htmlCarta(b('a', { soldados: 20 }), false, undefined)).not.toContain('perdido');
    const html = htmlCarta(b('a', { soldados: 20 }), false, undefined, null, false, { de: 100, a: 80, t: 0, hace: 0.5 });
    expect(html).toContain('class="perdido" style="--de:100%;--a:80%;animation-delay:-0.5s"');
    expect(html).toContain('<i style="width:80%"></i>');
  });
});

describe('ceder el mando a un aliado', () => {
  test('la que cediste no se elige: lleva a quién y un clic la recupera; la que te ceden, de quién es', () => {
    const cedida = htmlCarta(b('a'), false, undefined, null, false, null, { a: 'Carla' });
    expect(cedida).toContain('cedida" type="button" data-recuperar="a"');
    expect(cedida).toContain('<span class="bc-mando">→ Carla</span>');
    // la etiqueta va abajo, en el sitio del nivel
    expect(htmlCarta(b('a'), false, { nivel: 3, experiencia: 0 }, null, false, null, { de: 'Ana' })).not.toContain('bc-nivel');
    const prestada = htmlCarta(b('a'), false, undefined, null, false, null, { de: 'Ana' });
    expect(prestada).toContain('data-bloque="a"');
    expect(prestada).toContain('<span class="bc-mando">de Ana</span>');
  });

  test('sin aliados no hay botón; abierto, uno por aliado', () => {
    expect(htmlCeder([], true)).toBe('');
    expect(htmlCeder([{ id: 'carla', nombre: 'Carla' }], false)).not.toContain('data-ceder');
    expect(htmlCeder([{ id: 'carla', nombre: 'Carla' }], true)).toContain('data-ceder="carla">Carla</button>');
    // con las elegidas todas prestadas, en su sitio, devolverlas
    expect(htmlCeder([], false, true)).toContain('data-orden="devolver"');
  });

  test('la retirada, apagada si solo llevas escuadras cedidas', () => {
    expect(htmlRiel('en_curso', [], null, false, false, null, false, [], undefined, false)).toMatch(/data-orden="retirada" title="Solo su dueño puede retirarlas" disabled/);
  });
});

describe('las cartas de carro y las marcas de grupo', () => {
  const carro = { id: 'car-1:0', x: 0, y: 0, de: 'atacante', dueno: 'atacante', progreso: 40, tomando: null, disputado: false, asegurando: 0, asegurado: null } as const;

  test('el carro tuyo se elige por su carta; tomándolo el enemigo avisa; asegurado, no se elige', () => {
    expect(htmlCartaCarro(carro, true)).toMatch(/bc-carro elegida.*data-carro="car-1:0"/s);
    expect(htmlCartaCarro({ ...carro, tomando: 'defensor' }, false)).toContain('bc-carro tomando');
    const seguro = htmlCartaCarro({ ...carro, asegurado: 'atacante' }, false);
    expect(seguro).toContain('disabled');
    expect(seguro).not.toContain('data-carro');
    // el que tiene elegido otro de tu bando: no se elige, y dice quién
    const ajeno = htmlCartaCarro(carro, false, null, 'Eva');
    expect(ajeno).toMatch(/disabled.*<span class="bc-mando">Eva<\/span>/s);
    expect(ajeno).not.toContain('data-carro');
  });

  test('la carta lleva los números de sus grupos y el corte del tramo', () => {
    const html = htmlCarta(b('a'), false, undefined, null, false, null, null, { grupos: [1, 3], corte: true });
    expect(html).toContain('bc-carta corte');
    expect(html).toContain('>1·3</i>');
    expect(htmlCarta(b('a'), false, undefined)).not.toContain('bc-num');
  });
});

describe('la barra de fuerzas de la cima', () => {
  const bs = [b('a1', { soldados: 20 }), b('a2', { soldados: 10, iniciales: 10 }), b('d1', { lado: 'defensor', soldados: 15, iniciales: 30 })];

  test('enseña los hombres en pie de cada bando, tuyo a la izquierda, con lo que llenan', () => {
    const html = htmlCima(paso(bs), 'atacante', 100, 0.5, null);
    expect(html).toContain('<b class="a">30</b><span class="bt-fuerza a"><i style="width:86%"></i></span><span class="bt-fuerza d"><i style="width:50%"></i></span><b class="d">15</b>');
    // desde el otro bando, al revés
    expect(htmlCima(paso(bs), 'defensor', 100, 0.5, null)).toContain('<b class="a">15</b>');
  });

  test('antes de empezar no se enseña (no se ve al enemigo); acabada, sí; y no estorba a los carros', () => {
    expect(htmlCima(paso(bs, 'preparacion'), 'atacante', 100, 0.5, null)).not.toContain('bt-fuerzas');
    expect(htmlCima(paso(bs, 'acabada'), 'atacante', 0, 0, null)).toContain('bt-fuerzas');
    const conCarros = htmlCima({ ...paso(bs), carros: [{ id: 'car-1:0', x: 0, y: 0, de: 'atacante', dueno: 'atacante', progreso: 0, tomando: null, disputado: false, asegurando: 0, asegurado: null }] }, 'atacante', 100, 0.5, null);
    expect(conCarros).toContain('bt-fuerzas');
    expect(conCarros).toContain('Tus carros');
  });
});

describe('los modos del riel', () => {
  const lanceros = b('l'), honderos = b('h', { tropaId: 'honderos', tiros: 30 });

  test('solo se ofrecen los que la tropa puede usar: la guardia, a todas; los demás, a las de tiro', () => {
    expect(modosDe([])).toEqual([]);
    expect(modosDe([lanceros]).map((m) => m.modo)).toEqual(['guardia']);
    expect(modosDe([honderos]).map((m) => m.modo)).toEqual(['guardia', 'escaramuza', 'voluntad']);
    expect(modosDe([lanceros, honderos]).map((m) => m.modo)).toEqual(['guardia', 'escaramuza', 'voluntad']);
    // Al choque, solo las montadas que tiran y cargan (carros, jinetes escitas), encendido si lo están
    const carros = b('c', { tropaId: 'carros_guerra', tiros: 24 });
    expect(modosDe([carros]).map((m) => m.modo)).toEqual(['guardia', 'escaramuza', 'voluntad', 'choque', 'volver']);
    // Cargar y volver, solo la caballería
    expect(modosDe([b('j', { tropaId: 'jinetes_asirios' })]).map((m) => m.modo)).toEqual(['guardia', 'volver']);
    expect(conCaballeria([b('j', { tropaId: 'jinetes_asirios' })]) && !conCaballeria([lanceros])).toBe(true);
    expect(modosDe([{ ...carros, alChoque: true }]).find((m) => m.modo === 'choque')!.activo).toBe(true);
    // la que no está en pie o va sin soldados no cuenta
    expect(modosDe([b('x', { estado: 'muerto', tiros: 3 }), b('y', { sinFuerza: true, tiros: 3 })])).toEqual([]);
  });

  test('encendidos solo si lo están todas las que lo usan; Disparar a voluntad, de serie', () => {
    expect(modosDe([honderos])).toEqual([{ modo: 'guardia', activo: false }, { modo: 'escaramuza', activo: false }, { modo: 'voluntad', activo: true }]);
    const en = { ...honderos, guardia: true, escaramuza: true, sinVoluntad: true };
    expect(modosDe([en])).toEqual([{ modo: 'guardia', activo: true }, { modo: 'escaramuza', activo: true }, { modo: 'voluntad', activo: false }]);
    // la guardia, en todas; la escaramuza, solo mira a las de tiro
    expect(modosDe([lanceros, en]).map((m) => m.activo)).toEqual([false, true, false]);
  });

  test('el riel pinta un botón por modo con su tecla, encendido el activo; sin modos o acabada la batalla, ninguno', () => {
    const riel = (fase: Paso['fase'], modos = modosDe([{ ...honderos, guardia: true }])) => htmlRiel(fase, [], null, false, false, null, false, modos);
    const html = riel('en_curso');
    expect(html).toContain('bc-modo activo" type="button" data-modo="guardia"');
    expect(html).toContain('<kbd>G</kbd>');
    expect(html).toContain('<kbd>V</kbd>');
    expect(html).toContain('<kbd>T</kbd>');
    expect(html).not.toContain('bc-modo activo" type="button" data-modo="escaramuza"');
    expect(riel('preparacion')).toContain('data-modo="escaramuza"');
    expect(riel('acabada')).not.toContain('data-modo');
    expect(riel('en_curso', [])).not.toContain('data-modo');
  });
});

describe('afianzada (brace): un estado, no una orden', () => {
  test('el riel no tiene botón de afianzar', () => {
    expect(htmlRiel('en_curso', [], null, false, false, null, false, [], undefined, true)).not.toContain('afianzar');
  });

  test('la ficha lo dice en lo que hace ahora', () => {
    expect(htmlDetalle(b('a', { afianzada: true, hace: 'quieto' }), undefined, true)).toContain('Afianzados');
    expect(htmlDetalle(b('a', { hace: 'quieto' }), undefined, true)).not.toContain('Afianzados');
  });

  test('la carta enseña el icono mientras está en pie', () => {
    expect(htmlCarta(b('a'), false, undefined)).not.toContain('Afianzada');
    expect(htmlCarta(b('a', { afianzada: true }), false, undefined)).toContain('title="Afianzada');
    expect(htmlCarta(b('a', { afianzada: true, estado: 'muerto' }), false, undefined)).not.toContain('Afianzada');
  });
});

test('el cursor sobre un enemigo es el arco si alguna elegida le va a disparar (Víctor, 0.271.51); si no, la espada', () => {
  const arqueros = b('a', { tropaId: 'arqueros', tiros: 12 }), lanzas = b('l');
  expect(vaADisparar([arqueros, lanzas], false)).toBe(true);
  expect(vaADisparar([arqueros], true)).toBe(false); // Alt: al cuerpo a cuerpo
  expect(vaADisparar([b('a', { tropaId: 'arqueros', tiros: 0 })], false)).toBe(false); // sin flechas
  expect(vaADisparar([b('e', { tropaId: 'jinetes_escitas', tiros: 12, alChoque: true })], false)).toBe(false);
  expect(vaADisparar([b('j', { tropaId: 'escaramuzadores_jabalina', tiros: 3 })], false)).toBe(false); // las jabalinas, con su habilidad
  expect(vaADisparar([lanzas], false)).toBe(false);
});
