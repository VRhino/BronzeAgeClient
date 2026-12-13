import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({ textosDeMisiones: () => null }));
import type { ProyeccionJugador } from '../src/apiCliente';
import { recompensasMision } from '../src/motor/proyeccion';
import { textoDeMision } from '../src/ui/misiones';
import { textoDeEspera, vueltaABase } from '../src/ui/volverABase';

const columna = (extra: object = {}) => ({ id: 'e1', tipo: 'personal', participantes: [{ heroeId: 'h', unidoEn: 0 }], ...extra }) as never;
const proy = (heroe: object = {}) => ({ instante: 1_000_000, heroeId: 'h', heroe: { residenciaId: 'as-1', ...heroe }, asentamientos: [{ id: 'as-1', nombre: 'Alba' }], asentamientosAvistados: [] }) as unknown as ProyeccionJugador;

describe('Volver a la base: cuándo se ofrece', () => {
  it('héroe con columna personal en el mapa y residencia: lista, con el nombre de la plaza', () => {
    expect(vueltaABase(proy(), columna())).toEqual({ estado: 'lista', destino: 'Alba' });
  });
  it('con el enfriamiento ya pasado o justo cumplido, también', () => {
    expect(vueltaABase(proy({ volverABaseDesde: 1_000_000 }), columna())?.estado).toBe('lista');
  });
  it('en enfriamiento dice cuánto falta', () => {
    expect(vueltaABase(proy({ volverABaseDesde: 1_000_000 + 3 * 3_600_000 + 20 * 60_000 }), columna())).toEqual({ estado: 'enfriamiento', faltaMs: 12_000_000 });
    expect(textoDeEspera(12_000_000)).toBe('3 h 20 min');
    expect(textoDeEspera(45 * 60_000)).toBe('45 min');
  });
  it('en un ejército, sin residencia, dentro de un lugar o en formación: no se ofrece', () => {
    expect(vueltaABase(proy(), columna({ tipo: 'ejercito' }))).toBeNull();
    expect(vueltaABase(proy(), columna({ participantes: [{ heroeId: 'h' }, { heroeId: 'o' }] }))).toBeNull();
    expect(vueltaABase(proy({ residenciaId: undefined }), columna())).toBeNull();
    expect(vueltaABase(proy(), columna({ dentroDe: 'as-2' }))).toBeNull();
    expect(vueltaABase(proy(), columna({ formacion: { expiraEn: 1 } }))).toBeNull();
  });
  it('un campamento de mercenarios sin nombre conocido', () => {
    expect(vueltaABase(proy({ residenciaId: 'camp-4' }), columna())).toEqual({ estado: 'lista', destino: 'tu campamento' });
  });
});

describe('Recompensas de misión', () => {
  it('un objeto pasa, con su cantidad en piezas; un tipo desconocido no', () => {
    const r = recompensasMision([{ tipo: 'objeto', clave: 'medalla', cantidad: 2n }, { tipo: 'tropa', clave: 'milicia_lanceros', cantidad: 25n }, { tipo: 'rareza', cantidad: 1n }] as never);
    expect(r).toEqual([{ tipo: 'objeto', clave: 'medalla', cantidad: 2 }, { tipo: 'tropa', clave: 'milicia_lanceros', cantidad: 25 }]);
  });
});

describe('Título de misión', () => {
  it('el título propio manda sobre el de reserva; sin él, el de siempre', () => {
    expect(textoDeMision('H1', { titulo: 'Mi misión', texto: 'Haz algo.' })).toMatchObject({ titulo: 'Mi misión', texto: 'Haz algo.' });
    expect(textoDeMision('H1', { titulo: 'Mi misión' }).texto).toBe(textoDeMision('H1').texto); // solo el título: el texto de siempre se queda
    expect(textoDeMision('H1', {}).titulo).toBe('Primeros pasos');
  });
});
