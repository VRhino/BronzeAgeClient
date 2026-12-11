// El aviso de misión cumplida/reclamada usa el título que trae el hecho (motor 0.98), no el id («PRD42»), aunque el tablón no esté a la vista.
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({ textosDeMisiones: () => null, bloqueDeDatos: () => null, consultarEventos: async () => [], tropasReclutables: () => null }));
(globalThis as Record<string, unknown>).localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
import type { EventoDominio } from '../src/apiCliente';
const { procesar, historialDeAvisos, reiniciarAvisos } = await import('../src/ui/avisos');

describe('Aviso de misión recurrente', () => {
  it('cumplida y reclamada enseñan el título del hecho', () => {
    reiniciarAvisos();
    const evento = (codigo: string, version: number) => ({ codigo, version, momento: 0, mensaje: '', payload: { mision: 'PRD42', titulo: 'Produce 500 de madera', dueno: 'as-1' } }) as unknown as EventoDominio;
    procesar(evento('mision.cumplida', 1), 'h', 'recuperado');
    procesar(evento('mision.reclamada', 2), 'h', 'recuperado');
    const textos = historialDeAvisos().map((a) => a.texto).join('\n');
    expect(textos).toContain('Produce 500 de madera');
    expect(textos).not.toContain('PRD42');
  });
});
