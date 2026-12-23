// La obra de una aldea dice qué aldea es (0.257.0, motor contrato 0.53.0): antes salía siempre «Obra de aldea agrícola» con el trigo, también la ganadera.
import { describe, expect, test, vi } from 'vitest';
import type { ObraDeMapa } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });

const { nombreDeObra, obraDeFuera } = await import('../src/ui/pueblos');
const { htmlObrasHud } = await import('../src/ui/hudPlaza');

const obra = (cultivo?: string): ObraDeMapa => ({ id: 'obra-1', madreId: 'as-1', propia: true, tipo: 'aldea', posicion: { x: 0, y: 0 }, requerido: { madera: 100 }, entregado: {}, ...(cultivo ? { cultivo } : {}) });

describe('la obra de una aldea', () => {
  test('con el cultivo del motor, su nombre y su dibujo', () => {
    expect(nombreDeObra(obra('ganado'), null)).toBe('Obra de aldea ganadera');
    expect(obraDeFuera(obra('ganado'))).toEqual({ id: 'o-aldeaGanado', nombre: 'Aldea ganadera' });
    expect(nombreDeObra(obra('vid'), null)).toBe('Obra de aldea de viñas');
    expect(obraDeFuera(obra('trigo')).id).toBe('o-aldea');
  });
  test('sin él (el motor de antes), neutra: ni agrícola ni trigo', () => {
    expect(nombreDeObra(obra(), null)).toBe('Obra de aldea');
    expect(obraDeFuera(obra()).nombre).toBe('Aldea');
  });
  test('la fila del HUD de la plaza, igual', () => {
    const a = { id: 'as-1', edificios: [] } as never;
    expect(htmlObrasHud(a, (s) => s, false, [obra('ganado')])).toContain('Aldea ganadera');
    expect(htmlObrasHud(a, (s) => s, false, [obra()])).not.toContain('agrícola');
  });
});
