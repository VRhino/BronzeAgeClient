// Lo que decide el HTML del HUD de la batalla (`src/batalla/hud.ts`): las cartas, la barra de órdenes, los dos bandos de la cima y lo que se disputa.
import { describe, expect, test, vi } from 'vitest';
import type { BanderaVisto, BloqueVisto, CarroVisto, Paso } from '../servidor-batalla/protocolo';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { htmlCarta, htmlDetalle, htmlCartaCarro, htmlCeder, htmlCima, htmlEstera, htmlMandos, htmlMetas, htmlRiel, modosDe, conCaballeria, vaADisparar } = await import('../src/batalla/hud');

const b = (id: string, extra: Partial<BloqueVisto> = {}): BloqueVisto => ({
  id, lado: 'atacante', nombre: 'Milicia', x: 0, y: 0, rumbo: 0, frente: 9, fondo: 3.6, columnas: 9, formacion: 'linea', heroe: false, sinFuerza: false,
  soldados: 25, moral: 100, estado: 'firme', tropaId: 'milicia_lanceros', iniciales: 25, de: null, abatidos: 0, hace: 'quieto', ruta: [], blanco: null, tiros: null, ...extra,
});
const paso = (bloques: BloqueVisto[], fase: Paso['fase'] = 'en_curso'): Paso => ({ fase, plazo: null, bloques, suministros: [], banderas: [], carros: [], rendicion: null });
const BANDOS = { mio: '', suyo: '', enemigo: 'Los hititas' };
const hacia = { x: 1, y: 0 };

describe('la carta', () => {
  test('parpadea (atacada) solo si está en pie', () => {
    expect(htmlCarta(b('a'), false, undefined)).not.toContain('atacada');
    expect(htmlCarta(b('a'), false, undefined, null, true)).toMatch(/class="bc-carta[^"]* atacada"/);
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
  const carla = { id: 'carla', nombre: 'Carla', clase: 'dagas' };
  test('la que cediste no se elige: lleva a quién y un clic la recupera', () => {
    const cedida = htmlCarta(b('a'), false, undefined, null, false, null, 'Carla');
    expect(cedida).toContain('cedida" type="button" data-recuperar="a"');
    expect(cedida).toMatch(/class="bc-mando">.*Carla<\/span>/);
    expect(cedida).not.toContain('data-bloque');
  });

  test('sin aliados no hay botón; abierto, uno por aliado', () => {
    expect(htmlCeder([], true)).toBe('');
    expect(htmlCeder([carla], false)).not.toContain('data-ceder');
    expect(htmlCeder([carla], true)).toMatch(/data-ceder="carla">.*Carla/);
    // con las elegidas todas prestadas, en su sitio, devolverlas
    expect(htmlCeder([], false, true)).toContain('data-orden="devolver"');
  });

  test('la retirada, apagada si solo llevas escuadras cedidas', () => {
    const boton = (retirable: boolean) => htmlRiel({ fase: 'en_curso', retirable }).match(/<button[^>]*data-orden="retirada"[^>]*>/)![0];
    expect(boton(false)).toContain('disabled');
    expect(boton(false)).toContain('Solo su dueño puede retirarlas.');
    expect(boton(true)).not.toContain('disabled');
  });

  test('las cartas van sueltas bajo el nombre de su dueño, que las elige todas; el de los carros no elige', () => {
    expect(htmlEstera('mercenario', 'Zakar', ['A', 'B'])).toMatch(/bt-mercenario"><button[^>]*data-todas.*>Zakar<\/button><div>AB<\/div>/);
    expect(htmlEstera('aliado', 'Carros', [], true)).not.toContain('data-todas');
  });
});

const carro: CarroVisto = { id: 'car-1:0', x: 0, y: 0, de: 'atacante', dueno: 'atacante', progreso: 0, tomando: null, disputado: false, asegurando: 0, asegurado: null };
describe('las cartas de carro y las marcas de grupo', () => {
  test('el carro tuyo se elige por su carta; tomándolo el enemigo avisa; asegurado, no se elige', () => {
    expect(htmlCartaCarro(carro, true)).toMatch(/bc-carro elegida.*data-carro="car-1:0"/s);
    expect(htmlCartaCarro({ ...carro, tomando: 'defensor', progreso: 40 }, false)).toMatch(/bc-carro tomando.*width:60%/s);
    const seguro = htmlCartaCarro({ ...carro, asegurado: 'atacante' }, false);
    expect(seguro).toContain('disabled');
    expect(seguro).toContain('A salvo');
    expect(seguro).not.toContain('data-carro');
    // el que tiene elegido otro de tu bando: no se elige, y dice quién
    const ajeno = htmlCartaCarro(carro, false, null, 'Eva');
    expect(ajeno).toMatch(/disabled.*<span class="bc-mando">Eva<\/span>/s);
    expect(ajeno).not.toContain('data-carro');
  });

  test('la carta lleva los números de sus grupos y el corte del tramo', () => {
    const html = htmlCarta(b('a'), false, undefined, null, false, null, null, { grupos: [1, 3], corte: true });
    expect(html).toMatch(/class="bc-carta[^"]* corte"/);
    expect(html).toContain('<em class="bc-num">1 3</em>');
    expect(htmlCarta(b('a'), false, undefined)).not.toContain('bc-num');
  });
});

describe('los dos bandos de la cima', () => {
  const bs = [b('a1', { soldados: 20 }), b('a2', { soldados: 10, iniciales: 10 }), b('d1', { lado: 'defensor', soldados: 15, iniciales: 30 })];
  const cifras = (html: string) => [...html.matchAll(/bt-bando (mio|suyo)[^>]*>.*?<small>(.*?)<\/small><b>(.*?)<\/b>/gs)].map((m) => m.slice(1));

  test('los hombres en pie de cada uno, tuyo a la izquierda, con un escudo por cada décima parte que le queda', () => {
    const html = htmlCima(paso(bs), 'atacante', 100, 0.5, BANDOS);
    expect(cifras(html)).toEqual([['mio', 'Vosotros', '30<em>/35</em>'], ['suyo', 'Los hititas', '15<em>/30</em>']]);
    expect(html.match(/class="ll"/g)).toHaveLength(9 + 5);
    // desde el otro bando, al revés
    expect(cifras(htmlCima(paso(bs), 'defensor', 100, 0.5, BANDOS))[0]![2]).toBe('15<em>/30</em>');
  });

  test('antes de empezar no se ve al enemigo: tus tropas y «Oculto», sin escudos', () => {
    const html = htmlCima(paso(bs, 'preparacion'), 'atacante', 100, 0.5, BANDOS);
    expect(cifras(html)).toEqual([['mio', 'Atacáis', '2 tropas'], ['suyo', 'Los hititas', 'Oculto']]);
    expect(html).not.toContain('bt-escudos');
  });

  test('el reloj avisa cuando quedan 30 segundos', () => {
    const conPlazo = { ...paso(bs), plazo: 1 };
    expect(htmlCima(conPlazo, 'atacante', 95, 0.5, BANDOS)).toContain('<b>1:35</b>');
    expect(htmlCima(conPlazo, 'atacante', 95, 0.5, BANDOS)).not.toContain('bt-reloj poco');
    expect(htmlCima(conPlazo, 'atacante', 30, 0.1, BANDOS)).toContain('bt-reloj poco');
  });
});

describe('lo que se disputa', () => {
  test('los carros: los vuestros a la izquierda y los suyos a la derecha, y una cinta por cada uno que se toma o se pone a salvo', () => {
    const p = { ...paso([]), carros: [{ ...carro, id: 'd', de: 'defensor', dueno: 'atacante', asegurando: 15 }, { ...carro, id: 'a', tomando: 'defensor', progreso: 40 }] as CarroVisto[] };
    const html = htmlMetas(p, 'atacante', hacia, new Set(), false, '');
    expect([...html.matchAll(/aria-label="([^"]*carro[^"]*)"|data-letrero="([^"]*carro[^"]*)"|(<u><\/u>)/g)].length).toBeGreaterThan(0);
    expect(html.indexOf('Un carro vuestro')).toBeLessThan(html.indexOf('<u></u>'));
    expect(html.indexOf('Un carro suyo')).toBeGreaterThan(html.indexOf('<u></u>'));
    expect(html).toContain('Se lo habéis robado.');
    expect(html).toContain('El enemigo toma un carro vuestro <b>40 %</b>');
    expect(html).toContain('Ponéis a salvo un carro <b>15 de 60 s</b>');
  });

  test('las hogueras de los bandidos: encendida, apagándose y apagada; y el carro que se escapa', () => {
    const hoguera = { id: 'h', x: 0, y: 0, radio: 20, de: 'defensor', dueno: 'defensor', progreso: 0, tomando: null, disputado: false, base: false, bloqueada: false, hoguera: true };
    const p = { ...paso([]), banderas: [hoguera, { ...hoguera, tomando: 'atacante', progreso: 40 }, { ...hoguera, dueno: 'atacante' }] as BanderaVisto[] };
    const html = htmlMetas(p, 'atacante', hacia, new Set(), false, '');
    expect(html).toContain('Encendida: llama a más bandidos.');
    expect(html).toContain('Apagáis una hoguera <b>40 %</b>');
    expect(html.match(/ apagado"/g)).toHaveLength(1);
    const ido = htmlMetas({ ...paso([]), carros: [{ ...carro, de: 'defensor', dueno: 'defensor', asegurado: 'defensor', escapado: true }] as CarroVisto[] }, 'atacante', hacia, new Set(), false, '');
    expect(ido).toContain('Se ha escapado.');
    expect(ido).not.toContain('salvo');
  });

  test('antes de empezar, el botón «Listo»; dicho, espera a los demás', () => {
    expect(htmlMetas(paso([], 'preparacion'), 'atacante', hacia, new Set(), false, 'Coloca')).toMatch(/data-listo aria-pressed="false">.*Listo<.*Coloca/s);
    expect(htmlMetas(paso([], 'preparacion'), 'atacante', hacia, new Set(), true, '')).toMatch(/data-listo aria-pressed="true" disabled>.*Esperando a los demás/s);
  });
});

test('rendirse: solo si la batalla lo admite, y pide que lo confirmes', async () => {
  const { POR_DEFECTO } = await import('../src/batalla/teclas');
  expect(htmlMandos(POR_DEFECTO(), false, null, false, false)).not.toContain('rendirse');
  const votos = { votos: 1, conectados: 3 };
  expect(htmlMandos(POR_DEFECTO(), false, votos, false, false)).toContain('<em>1/3</em>');
  expect(htmlMandos(POR_DEFECTO(), false, votos, false, false)).not.toContain('data-mando="pedir"');
  expect(htmlMandos(POR_DEFECTO(), false, votos, false, true)).toContain('data-mando="pedir"');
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
    const riel = (fase: Paso['fase'], modos = modosDe([{ ...honderos, guardia: true }])) => htmlRiel({ fase, modos });
    const html = riel('en_curso');
    expect(html).toMatch(/class="bt-sello activo" data-modo="guardia" aria-pressed="true"/);
    expect(html).toContain('<kbd>G</kbd>');
    expect(html).toContain('<kbd>V</kbd>');
    expect(html).toContain('<kbd>T</kbd>');
    expect(html).toMatch(/class="bt-sello" data-modo="escaramuza" aria-pressed="false"/);
    expect(riel('preparacion')).toContain('data-modo="escaramuza"');
    expect(riel('preparacion')).not.toContain('data-orden');
    expect(riel('acabada')).toBe('');
    expect(riel('en_curso', [])).not.toContain('data-modo');
  });
});

describe('afianzada (brace): un estado, no una orden', () => {
  test('el riel no tiene botón de afianzar', () => {
    expect(htmlRiel({ fase: 'en_curso' })).not.toContain('afianzar');
  });

  test('la ficha lo dice en lo que hace ahora', () => {
    expect(htmlDetalle(b('a', { afianzada: true, hace: 'quieto' }), undefined, true)).toContain('Afianzados');
    expect(htmlDetalle(b('a', { hace: 'quieto' }), undefined, true)).not.toContain('Afianzados');
  });

  test('la carta enseña el escudo mientras está en pie', () => {
    expect(htmlCarta(b('a'), false, undefined)).not.toContain('d-b-guardia');
    expect(htmlCarta(b('a', { afianzada: true }), false, undefined)).toContain('d-b-guardia');
    expect(htmlCarta(b('a', { afianzada: true, estado: 'muerto' }), false, undefined)).not.toContain('d-b-guardia');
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
