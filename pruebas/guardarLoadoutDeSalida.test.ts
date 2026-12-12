// «Guardar» el loadout desde Salir al mundo: solo lleva las escuadras que están aquí. Las de fuera (guarnición, escolta, columna) se sumaban
// al Liderazgo en el motor y lo rechazaba («superarías tu Liderazgo») aunque la barra dijera que cabía.
import { describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { LugarDeSalida } from '../src/ui/ventanaSalida';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
vi.mock('../src/ui/avisos', () => ({ mostrar: () => {} }));
vi.mock('../src/ui/repintado', () => ({ pintar: (_raiz: unknown, _html: string, cablear?: () => void) => { cablear?.(); } }));

const { pintarVentanaSalida, reiniciarVentanaSalida } = await import('../src/ui/ventanaSalida');

const plaza = { id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: { x: 1, y: 1 }, casasCompradas: ['h'] };
const escuadra = (id: string, o: object = {}) => ({ id, nombre: `Esc ${id}`, tropaId: 'lanceros', cantidad: 20, nivel: 1, moral: 100, costeLiderazgo: 3, enGuarnicion: false, contenedor: { tipo: 'campamento' }, ...o });
const p = {
  heroeId: 'h', faccionId: 'f-1', instante: 0, miConvocatoriaId: null, convocatorias: [], caravanas: [], campamentosMercenarios: [],
  asentamientos: [plaza], asentamientosAvistados: [], asentamientosConocidos: [], ejercitos: [],
  heroe: {
    id: 'h', liderazgoBase: 10, loadouts: [{ id: 'l-1', displayName: 'Asalto', activo: true, squadIds: ['s-1', 's-2', 's-3'] }],
    // s-1 está aquí; s-2 en la guarnición; s-3 escoltando una caravana: ambas siguen siendo suyas
    escuadrones: [escuadra('s-1'), escuadra('s-2', { enGuarnicion: true }), escuadra('s-3', { contenedor: { tipo: 'caravana' } })],
  },
} as unknown as ProyeccionJugador;

describe('guardar el loadout desde Salir al mundo', () => {
  it('manda solo las escuadras de aquí, no las que están en guarnición o escolta', async () => {
    reiniciarVentanaSalida();
    let guardar: (() => Promise<void>) | undefined;
    const boton = { disabled: false, addEventListener: (_: string, f: () => Promise<void>) => { guardar = () => f.call(boton, { currentTarget: boton } as unknown as Event); } };
    const raiz = { classList: { toggle() {} }, querySelector: (s: string) => (s === '[data-salida-guardar]' ? boton : null), querySelectorAll: () => [] };
    const enviado: [string, { squadIds?: string[] }][] = [];
    const ejecutar = async (tipo: string, params: object) => { enviado.push([tipo, params]); return null; };
    pintarVentanaSalida(raiz as unknown as HTMLElement, p, { tipo: 'residencia', asentamiento: plaza } as unknown as LugarDeSalida, ejecutar, () => {}, () => {}, (s) => s);
    await guardar!();
    expect(enviado).toEqual([['guardarLoadout', { loadoutId: 'l-1', displayName: 'Asalto', squadIds: ['s-1'] }]]);
  });
});
