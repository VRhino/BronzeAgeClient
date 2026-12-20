// La falange (Víctor, 2026-12-20): los falangitas solo forman en dispersa, línea (3 filas) y cuadro (4 filas), y en línea y en cuadro se
// afianzan (el brace; el del cuadro, mejorado: +30 % de daño, hasta 4 enemigos por hombre, ×3 a la caballería que le carga).
import { expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { ticketDe, YO } from './batalla/tickets';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { FORMACIONES_FALANGE, formar, paso, REGLAS } from '../servidor-batalla/reglas';

const spawns = { atacante: { x: -150, y: 0 }, defensor: { x: 150, y: 0 }, eje: { x: -1, y: 0 }, radio: 30 };
const falange = () => {
  const b = crearBatalla(ticketDe('falange'), datosDe(datos as never), spawns as never, 600);
  alSeco(b, spawns as never);
  return { b, f: b.bloques.find((x) => x.tropa.id === 'falangitas')! };
};

test('solo dispersa, línea y cuadro', () => {
  expect(falange().f.permitidas).toEqual(FORMACIONES_FALANGE);
  expect(FORMACIONES_FALANGE).toEqual(['dispersa', 'linea', 'cuadro']);
});

test('en línea, 3 filas de fondo; en cuadro, 4; y en las dos se afianzan quietos', () => {
  const { b, f } = falange();
  b.bloques = [f];
  for (const [formacion, filas] of [['linea', 3], ['cuadro', 4]] as const) {
    expect(formar(b, YO, f.id, formacion)).toBeNull();
    for (let k = 0; k < 80; k++) paso(b);
    expect(Math.ceil(f.soldados / f.columnas)).toBe(filas);
    expect(f.afianzada).toBe(true);
  }
  expect(REGLAS.braceCuadro).toEqual({ ...REGLAS.brace, dano: 1.3, blancos: 4, contraCarga: 3 });
});
