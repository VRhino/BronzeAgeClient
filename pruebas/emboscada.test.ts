// La emboscada que pierdes avisa (cliente 0.255.4): `bandidos.caravana_interceptada` llegaba y no salía nada, y la caravana (la de Fundación también)
// y parte de la tropa se perdían sin que el jugador se enterara. Sin DOM.
import { describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { procesar, historialDeAvisos } = await import('../src/ui/avisos');

describe('la emboscada de los bandidos', () => {
  test('a tu columna: aviso urgente con la caravana perdida y las bajas', () => {
    procesar({ codigo: 'bandidos.caravana_interceptada', mensaje: '', version: 40, payload: { ejercitoId: 'ej-201', campamentoId: 'band-7', caravanaId: 'car-1', bajasEscolta: 6 } }, 'heroe-1', 'recuperado');
    const a = historialDeAvisos()[0]!;
    expect(a.texto).toBe('Los bandidos os emboscan y se llevan la caravana; caen 6 de tu tropa.');
    expect(a).toMatchObject({ titulo: 'Emboscada', categoria: 'combate', urgente: true, clase: 'peligro' });
  });

  test('a una caravana suelta y sin bajas', () => {
    procesar({ codigo: 'bandidos.caravana_interceptada', mensaje: '', version: 41, asentamientoId: 'as-1', payload: { caravanaId: 'car-2', bajasEscolta: 0 } }, 'heroe-1', 'recuperado');
    expect(historialDeAvisos()[0]!.texto).toBe('Los bandidos asaltan una caravana y se la llevan con su carga.');
  });
});
