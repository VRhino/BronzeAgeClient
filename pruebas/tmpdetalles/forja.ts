// Banco TEMPORAL (19-12): tienda de la Armería con la mochila (puntos 4 y 5). ?caso=tienda|consumible|aedas &v=hoy|nuevo
import { alListo, caso, escapar } from './comun';
import type { ProyeccionJugador } from '../../src/apiCliente';
import type { Asentamiento, ItemInstancia } from '../../src/tiposDominio';
import { aplicarAyudas } from '../../src/ui/ayuda';

const hoy = new URLSearchParams(location.search).get('v') === 'hoy';
const pieza = (id: string, casilla: number, cantidad = 1): ItemInstancia => ({ itemDefinitionId: id, casillaInventario: casilla, cantidad }) as ItemInstancia;
const a = { id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', posicion: { x: 0, y: 0 }, edificios: [{ id: 'e1', tipo: 'armeria', estado: 'activo' }], armeriaActiva: true, metalesArmeria: ['inicio', 'cobre'], forja: {}, cargos: {} } as unknown as Asentamiento;
const proy = {
  heroeId: 'heroe-1', faccionId: 'f-1',
  heroe: {
    id: 'heroe-1', classDefinitionId: 'arco_lanza', residenciaId: 'as-1', monedas: 1840, ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' },
    escuadrones: [{ id: 'esc-1', nombre: 'Lanceros de Pilos', nivel: 3 }, { id: 'esc-2', nombre: 'Arqueros de Tirinto', nivel: 5 }],
    inventario: [pieza('lanza_escudo_redondo_cobre', 0), pieza('casco_ligera_cobre', 1), pieza('torso_ligera_cobre', 2), pieza('medalla_tropa_pequena', 3, 4), pieza('medalla_heroe_pequena', 4, 2), pieza('plano_2', 5, 2), pieza('crisol', 6, 5), pieza('montura_tiro', 7)],
    almacenObjetos: [], almacenPersonal: {}, carro: {},
    equipamiento: { arma: pieza('arco_lanza_cobre', 0), casco: null, torso: null, guantes: null, pantalones: null, botas: null, montura: null },
  },
  asentamientos: [{ id: 'as-1', casasCompradas: ['heroe-1'] }], campamentosMercenarios: [], ejercitos: [], relaciones: [], facciones: [{ id: 'f-1', nombre: 'Casa de Micenas', reyId: 'heroe-1' }],
  tecnologia: { era: 'polis_imperios', propias: { adoptadas: [], aparecidas: [] }, reveladas: [], logros: [], epicasPosibles: [] },
} as unknown as ProyeccionJugador;

alListo(async () => {
  if (caso === 'aedas') {
    const { textoDeHechoAeda } = hoy ? await import('../../src/ui/aedasHoy.tmp') : await import('../../src/ui/aedas');
    const p = { faccionId: 'f-1', asentamientos: [{ id: 'as-1', nombre: 'Micenas' }], facciones: [] } as unknown as ProyeccionJugador;
    const t = textoDeHechoAeda({ codigo: 'aedas.venta', asentamientoId: 'as-1', payload: { faccionId: 'f-1', aedaId: 'aeda-3', tecnologia: 'aleacion_bronce', precio: 200000 } } as never, p)!;
    document.querySelector('.asent-ventana')!.remove();
    const el = document.createElement('div'); el.className = 'aviso-global'; el.setAttribute('role', 'status'); el.textContent = t.texto; document.body.appendChild(el);
    return;
  }
  const m = await (hoy ? import('../../src/ui/armeriaHoy.tmp') : import('../../src/ui/armeria'));
  const cuerpo = document.getElementById('cuerpo')!;
  const pintar = (): void => { cuerpo.innerHTML = m.htmlArmeria(proy, a, true, 'tienda', escapar); m.cablearArmeria(cuerpo, a, async () => null, pintar); aplicarAyudas(cuerpo); };
  pintar();
  const casilla = caso === 'consumible' ? 3 : 0;
  cuerpo.querySelector<HTMLButtonElement>(`[data-arm-ver-venta="${casilla}"]`)!.click();
});
