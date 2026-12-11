// «Ejército a 0»: tras entrar en tu plaza con un ejército, sus escuadras siguen en tu columna y salen contigo (motor: `validar_salida`, `retoma`) aunque no elijas
// ninguna del campamento: se enseñan como «ya vienen contigo», cuentan para el Liderazgo y no bloquean salir ni convocar. Y la Caravana de Fundación que espera
// se lleva de entrada, haya plaza o no.
import { describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { LugarDeSalida } from '../src/ui/ventanaSalida';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
vi.mock('../src/ui/repintado', () => ({ pintar: (raiz: { html?: string }, html: string) => { raiz.html = html; } }));

const { pintarVentanaSalida, reiniciarVentanaSalida } = await import('../src/ui/ventanaSalida');
const { htmlPreparacion } = await import('../src/ui/convocatoria');

const e = (s: string): string => s;
const escuadra = (id: string, contenedor: object, coste = 3) => ({ id, nombre: `Esc ${id}`, tropaId: 'lanceros', cantidad: 20, nivel: 1, moral: 100, costeLiderazgo: coste, enGuarnicion: false, contenedor });
const plaza = { id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: { x: 1, y: 1 }, heroesFundadoresIds: ['h'] };
const proy = (escuadrones: object[], extra: object = {}): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, miConvocatoriaId: null, convocatorias: [], caravanas: [], campamentosMercenarios: [],
  asentamientos: [plaza], asentamientosAvistados: [], asentamientosConocidos: [],
  ejercitos: [{ id: 'ej-1', tipo: 'personal', liderId: 'h', participantes: [{ heroeId: 'h' }] }],
  heroe: { id: 'h', liderazgoBase: 10, loadouts: [], escuadrones, ...extra },
}) as unknown as ProyeccionJugador;

const columna = { tipo: 'ejercito', ejercitoId: 'ej-1' };
const campamento = { tipo: 'campamento' };

function ventana(p: ProyeccionJugador, l: LugarDeSalida): string {
  reiniciarVentanaSalida();
  const raiz = { html: '', classList: { toggle() {} }, querySelector: () => null, querySelectorAll: () => [] };
  pintarVentanaSalida(raiz as unknown as HTMLElement, p, l, async () => null, () => {}, () => {}, e);
  return raiz.html;
}
const residencia = { tipo: 'residencia', asentamiento: plaza } as unknown as LugarDeSalida;

describe('la tropa de tu columna al salir de tu plaza', () => {
  it('«Salir al mundo»: las de la columna salen como «ya vienen contigo» y cuentan para el Liderazgo', () => {
    const html = ventana(proy([escuadra('s-1', columna), escuadra('s-2', campamento)]), residencia);
    expect(html).toContain('ya viene contigo, en tu columna');
    expect(html).not.toContain('data-salida-quitar="s-1"');
    expect(html).toContain('data-salida-quitar="s-2"');
    expect(html).toContain('Liderazgo 6 / 10');
  });

  it('con una caravana enganchada a tu columna, su carga se gestiona en la carga de la salida', () => {
    const p = proy([]);
    (p.ejercitos[0] as { caravanasAdjuntasIds?: string[] }).caravanasAdjuntasIds = ['car-1'];
    (p as { caravanas: object[] }).caravanas = [{ id: 'car-1', tipo: 'comercial', estado: 'adjunta', contenido: { madera: 30 } }];
    const html = ventana(p, residencia);
    expect(html).toContain('Caravanas de tu columna');
    expect(html).toContain('data-cc="cargar"');
  });

  it('sin tropa en el campamento, la de la columna basta: no hay aviso de «sin tropa» y se puede salir', () => {
    const html = ventana(proy([escuadra('s-1', columna)]), residencia);
    expect(html).toContain('Liderazgo 3 / 10');
    expect(html).not.toContain('No tienes tropa libre');
    expect(html).not.toMatch(/data-salida-ir[^>]*disabled/);
  });

  it('lo que ya viene en la columna quita sitio a lo que se añade', () => {
    const html = ventana(proy([escuadra('s-1', columna, 8), escuadra('s-2', campamento, 3)]), residencia);
    // el loadout activo no existe: «todo lo que quepa»; 8 + 3 pasa de 10, así que la del campamento no entra sola
    expect(html).not.toContain('data-salida-quitar="s-2"');
    expect(html).toContain('Liderazgo 8 / 10');
  });
});

describe('«Ejército en preparación» con tu columna', () => {
  const conv = { id: 'c-1', soyLider: true, liderId: 'h', politicaDeUnion: 'aceptar', lugar: { tipo: 'asentamiento', id: 'as-1' }, peticiones: [],
    integrantes: [{ heroeId: 'h', escuadronIds: [], tropaIds: [], tropas: [], carga: {} }] };
  const preparado = (escuadrones: object[]) => htmlPreparacion(proy(escuadrones, {}) && ({ ...proy(escuadrones), miConvocatoriaId: 'c-1', convocatorias: [conv] } as unknown as ProyeccionJugador), e)!;

  it('con solo la tropa de la columna no se dice «sin ninguna escuadra no sales» y se puede partir', () => {
    const { pie } = preparado([escuadra('s-1', columna)]);
    expect(pie).toContain('ya vienen contigo');
    expect(pie).not.toContain('Sin ninguna escuadra no sales');
    expect(pie).toContain('Liderazgo 3 / 10');
    expect(pie).not.toMatch(/data-conv="partir"[^>]*disabled/);
  });

  it('sin ninguna escuadra, ni en la columna ni elegida, sigue el aviso', () => {
    expect(preparado([escuadra('s-2', campamento)]).pie).toContain('Sin ninguna escuadra no sales');
  });
});

describe('la Caravana de Fundación que espera se lleva por defecto', () => {
  const lugar = { tipo: 'campamento', campamento: { id: 'camp-1', residentesIds: ['h'] } } as unknown as LugarDeSalida;
  const caravana = { id: 'car-1', tipo: 'construccion', estado: 'disponible', origenCampamentoId: 'camp-1', faccionId: 'f-1', contenido: {} };

  it('con la Facción ya con plaza, sale marcada y el botón dice «Salir con la caravana»', () => {
    const con = ventana({ ...proy([]), caravanas: [caravana] } as unknown as ProyeccionJugador, lugar);
    expect(con).toContain('data-salida-caravana checked');
    expect(con).toContain('Salir con la caravana');
    expect(con).toContain('Sales como ejército');
  });
});

describe('de visita, la Caravana de Fundación de la plaza sale marcada', () => {
  it('se engancha al salir sin tocar nada; desmarcarla la deja', async () => {
    const { engancharAlSalir, reiniciarCaravanasDeSalida } = await import('../src/ui/caravanasDeSalida');
    reiniciarCaravanasDeSalida();
    const p = {
      ...proy([]), caravanas: [{ id: 'car-9', tipo: 'construccion', estado: 'disponible', origenAsentamientoId: 'as-1', contenido: {} }],
      ejercitos: [{ id: 'ej-1', tipo: 'ejercito', liderId: 'h', participantes: [{ heroeId: 'h' }], caravanasAdjuntasIds: [] }],
    } as unknown as ProyeccionJugador;
    const ordenes: [string, object][] = [];
    await engancharAlSalir(p, { tipo: 'plazaAjena', asentamiento: plaza } as unknown as LugarDeSalida, async (t, x) => { ordenes.push([t, x]); return null; });
    expect(ordenes).toEqual([['adjuntarCaravana', { ejercitoId: 'ej-1', caravanaId: 'car-9', heroeId: 'h' }]]);
  });
});
