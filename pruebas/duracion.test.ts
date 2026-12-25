// Un tiempo en minutos dicho en palabras: se redondea antes de partirlo, para no decir «4 h 60 min».
import { expect, it } from 'vitest';
import { duracion } from '../src/ui/juegoVisual';
import { medirRitmoDeMundo, ritmoDelMundo } from '../src/ui/estadoCliente';

it('redondea el total, no cada parte', () => {
  expect([40, 135, 299.7, 1439.8, 4559].map(duracion)).toEqual(['40 min', '2 h 15 min', '5 h', '1 d', '3 d 4 h']);
});

it('la demora de la red no mueve los plazos: el ritmo del mundo es entero', () => {
  medirRitmoDeMundo(0, 0);
  medirRitmoDeMundo(2100, 2000);
  expect(ritmoDelMundo()).toBe(1);
  medirRitmoDeMundo(2100 + 19_700, 4000);
  expect(ritmoDelMundo()).toBe(10);
});
