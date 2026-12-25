// La tabla única de teclas de la batalla (`src/batalla/teclas.ts`): qué acción es cada pulsación, cambiarlas sin repetir, guardarlas y leerlas.
import { expect, test, vi } from 'vitest';
import { ACCIONES, accionDe, asignar, cargarTeclas, nombreDeTecla, POR_DEFECTO, type Tabla } from '../src/batalla/teclas';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { htmlRiel } = await import('../src/batalla/hud');
const { htmlTeclas } = await import('../src/batalla/panelTeclas');

const e = (code: string, o: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean } = {}) => ({ code, ctrlKey: false, metaKey: false, altKey: false, ...o });
const ok = (r: ReturnType<typeof asignar>): Tabla => ('tabla' in r ? r.tabla : (() => { throw new Error(r.error); })());

test('las teclas de fábrica no se repiten (Ctrl+A y A son distintas) y son las de siempre', () => {
  const t = POR_DEFECTO(), claves = ACCIONES.map((a) => `${a.ctrl ? '^' : ''}${t[a.id]}`);
  expect(new Set(claves).size).toBe(ACCIONES.length);
  expect([t.camAdelante, t.alto, t.retirada, t.carrera, t.jabalinas, t.formacion1, t.formacion5, t.lineas, t.mapa, t.ociosa, t.quitar, t.grupo1, t.grupo9]).toEqual(['KeyW', 'KeyH', 'KeyR', 'KeyC', 'KeyL', 'F1', 'F6', 'Space', 'Tab', 'Period', 'Backspace', 'Digit1', 'Digit9']);
});

test('qué acción es cada pulsación: por la tecla física; Ctrl+A elige todo, la A sola es cámara; con Ctrl o Alt (del navegador) no hay acción', () => {
  const t = POR_DEFECTO();
  expect(accionDe(t, e('KeyH'))).toBe('alto');
  expect(accionDe(t, e('KeyL'))).toBe('jabalinas');
  expect(accionDe(t, e('Digit3'))).toBe('grupo3');
  expect(accionDe(t, e('KeyA'))).toBe('camIzquierda');
  expect(accionDe(t, e('KeyA', { ctrlKey: true }))).toBe('todas');
  expect(accionDe(t, e('KeyA', { metaKey: true }))).toBe('todas');
  expect(accionDe(t, e('KeyH', { ctrlKey: true }))).toBeNull();
  expect(accionDe(t, e('Digit3', { altKey: true }))).toBeNull();
  expect(accionDe(t, e('KeyJ'))).toBeNull();
});

test('cambiar una tecla: la acción responde a la nueva y no a la vieja; repetir una, una reservada o una fija se rechaza diciendo por qué', () => {
  const t = ok(asignar(POR_DEFECTO(), 'alto', 'KeyJ'));
  expect([accionDe(t, e('KeyJ')), accionDe(t, e('KeyH'))]).toEqual(['alto', null]);
  // la tecla que acaba de quedar libre se puede dar a otra
  expect(ok(asignar(t, 'retirada', 'KeyH')).retirada).toBe('KeyH');
  expect(asignar(POR_DEFECTO(), 'alto', 'KeyR')).toEqual({ error: 'R ya es «Retirada».' });
  expect(asignar(POR_DEFECTO(), 'alto', 'F10')).toEqual({ error: 'F10 no se puede usar: tiene otro uso.' });
  // F4 es de otro panel, salvo para la formación que la trae de fábrica
  expect(ok(asignar(ok(asignar(POR_DEFECTO(), 'formacion4', 'KeyN')), 'formacion4', 'F4')).formacion4).toBe('F4');
  expect(asignar(POR_DEFECTO(), 'alto', 'ShiftLeft')).toHaveProperty('error');
  expect(asignar(POR_DEFECTO(), 'todas', 'KeyN')).toEqual({ error: 'Esa tecla no se puede cambiar.' });
  // la tabla de partida no se toca
  expect(POR_DEFECTO().alto).toBe('KeyH');
});

test('las teclas guardadas: se leen sobre las de fábrica; si no se leen o repiten una tecla, vale la de fábrica', () => {
  const guardada = (o: object) => JSON.stringify(o);
  expect(cargarTeclas(null)).toEqual(POR_DEFECTO());
  expect(cargarTeclas('no es json')).toEqual(POR_DEFECTO());
  expect(cargarTeclas(guardada({ alto: 'KeyJ', desconocida: 'KeyP' }))).toEqual({ ...POR_DEFECTO(), alto: 'KeyJ' });
  // un valor que no es texto se ignora; la fija no cambia
  expect(cargarTeclas(guardada({ alto: 7, todas: 'KeyN' }))).toEqual(POR_DEFECTO());
  // dos acciones con la misma tecla: de fábrica entera
  expect(cargarTeclas(guardada({ alto: 'KeyR' }))).toEqual(POR_DEFECTO());
  // Intro es del chat: una tabla guardada con Intro en «Quitar selección» (la de fábrica de antes) vuelve a la de fábrica en esa acción, y no se puede dar
  expect(cargarTeclas(guardada({ ...POR_DEFECTO(), quitar: 'Enter', alto: 'KeyJ' }))).toEqual({ ...POR_DEFECTO(), alto: 'KeyJ' });
  expect(asignar(POR_DEFECTO(), 'alto', 'Enter')).toEqual({ error: 'Intro no se puede usar: tiene otro uso.' });
  // lo que guarda el panel (la tabla entera) vuelve igual
  const t = ok(asignar(POR_DEFECTO(), 'carrera', 'KeyN'));
  expect(cargarTeclas(JSON.stringify(t))).toEqual(t);
});

test('el panel enseña cada acción con su tecla, marca la que espera tecla y dice por qué no valió la última; el riel enseña las teclas cambiadas', () => {
  const t = ok(asignar(POR_DEFECTO(), 'alto', 'KeyJ'));
  const html = htmlTeclas(t, 'retirada', 'J ya es «Alto».', false, 'alta', false);
  for (const a of ACCIONES) if (a.id !== 'gizmos') expect(html).toContain(`data-tecla="${a.id}"`);
  // los gizmos, solo en la mesa
  expect(html).not.toContain('data-tecla="gizmos"');
  expect(htmlTeclas(t, null, '', true, 'alta', false)).toContain('data-tecla="gizmos"');
  expect(html).toContain('bk-tecla esperando" data-tecla="retirada"');
  expect(html).toContain('J ya es «Alto».');
  expect(html).toContain('Ctrl y A');
  // con el dedo, los gestos en vez de las teclas
  const dedo = htmlTeclas(t, null, '', false, 'alta', true);
  expect(dedo).toContain('Con el dedo');
  expect(dedo).not.toMatch(/data-tecla|Clic derecho/);
  expect(htmlTeclas(t, null, '', false, 'alta', false)).not.toContain('bk-error');
  expect(htmlRiel({ fase: 'en_curso', modos: [{ modo: 'guardia', activo: false }], teclas: t })).toContain('<kbd>J</kbd>');
  expect(htmlRiel({ fase: 'en_curso', modos: [{ modo: 'guardia', activo: false }] })).toContain('<kbd>G</kbd>');
  expect(nombreDeTecla('Space')).toBe('Espacio');
  expect(nombreDeTecla('Digit4')).toBe('4');
});

test('el panel de teclas lleva la calidad de la imagen, con la elegida marcada', () => {
  const html = htmlTeclas(POR_DEFECTO(), null, '', false, 'media', false);
  expect(html).toContain('data-calidad="media" aria-pressed="true"');
  expect(html).toContain('data-calidad="alta" aria-pressed="false"');
});
