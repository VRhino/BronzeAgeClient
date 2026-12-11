// Misiones «Hechas» siempre cerradas de serie, y Avisos: borrar cada uno, borrar los leídos de una sección y marcar uno leído al pulsarlo.
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({ textosDeMisiones: () => null, bloqueDeDatos: () => null, consultarEventos: async () => [], tropasReclutables: () => null }));
(globalThis as Record<string, unknown>).localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
import type { ProyeccionJugador } from '../src/apiCliente';
const { htmlPanelMisiones } = await import('../src/ui/misiones');
const { anotar, borrarAviso, borrarAvisosLeidos, historialDeAvisos, marcarAvisoLeido, reiniciarAvisos } = await import('../src/ui/avisos');
const { htmlAvisos } = await import('../src/ui/panelAvisos');

const esc = (s: string): string => s;

describe('Misiones: Hechas', () => {
  it('cerradas aunque la misión abierta sea una hecha', () => {
    const mision = (id: string, estado: string) => ({ id, estado, condiciones: [], recompensas: [] });
    const p = { heroeId: 'h', misiones: { heroe: [mision('H1', 'reclamada')], plaza: [], faccion: [] } } as unknown as ProyeccionJugador;
    const html = htmlPanelMisiones(p, esc);
    expect(html).toContain('diario-hechas');
    expect(html).toContain('data-plegable="diario-hechas:heroe"');
    expect(html).not.toMatch(/data-plegable="diario-hechas:heroe" open/);
  });
});

const nuevo = (texto: string, categoria: 'economia' | 'combate', urgente: boolean) =>
  anotar({ version: 1, texto, clase: 'mirada', categoria, urgente }, 'recuperado');

describe('Avisos: borrar y leer', () => {
  it('cada fila lleva su ×, «Borrar leídos» solo con leídos, y pulsar marca leído', () => {
    reiniciarAvisos();
    nuevo('uno', 'economia', false);
    nuevo('dos', 'combate', true);
    let html = htmlAvisos(historialDeAvisos(), esc);
    expect(html.match(/data-borrar-aviso=/g)).toHaveLength(2);
    expect(html).not.toContain('data-borrar-leidos');
    marcarAvisoLeido(0); // el más reciente: «dos» (urgente)
    html = htmlAvisos(historialDeAvisos(), esc);
    expect(html).toContain('data-borrar-leidos="urgentes"');
    expect(html).not.toContain('data-borrar-leidos="economia"');
    borrarAvisosLeidos('economia'); // no hay leídos ahí: no toca nada
    expect(historialDeAvisos()).toHaveLength(2);
    borrarAvisosLeidos('urgentes');
    expect(historialDeAvisos().map((a) => a.texto)).toEqual(['uno']);
    borrarAviso(0);
    expect(historialDeAvisos()).toHaveLength(0);
  });
});
