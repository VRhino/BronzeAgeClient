// Banco TEMPORAL (19-12): ventana «Salir al mundo». ?caso=carro (puntos 8) | ajena (punto 13).
import './comun';
import { alListo, caso, escapar } from './comun';
import type { ProyeccionJugador } from '../../src/apiCliente';
import { estadoCliente } from '../../src/ui/estadoCliente';
import { pintarVentanaSalida, type LugarDeSalida } from '../../src/ui/ventanaSalida';

const esc = (id: string, tropaId: string, nombre: string, cantidad: number, contenedor: object, coste = 4) =>
  ({ id, tropaId, nombre, nivel: 2, moral: 90, cantidad, costeLiderazgo: coste, contenedor, enGuarnicion: false });
const plaza = (extra: object) => ({ id: 'as-1', nombre: 'Pilos', faccionId: 'f-1', posicion: { x: 100, y: 100 }, casasCompradas: ['h-1'], almacen: Object.fromEntries(Object.entries({ trigo: 820, madera: 340, piedra: 150, cobre: 90, estano: 45, piel: 60, pan: 120, aceite: 30 }).map(([r, n]) => [r, { cantidad: n }])), ...extra });
const columna = { id: 'ej-1', liderId: 'h-1', participantes: [{ heroeId: 'h-1' }], suministro: { trigo: 90, madera: 40 }, posicionActual: { x: 100, y: 101 }, tipo: 'columna' };
const base = (extra: object): ProyeccionJugador => ({
  heroeId: 'h-1', faccionId: 'f-1', instante: 1000, convocatorias: [], miConvocatoriaId: null, caravanas: [], campamentosMercenarios: [], facciones: [], heroesVisibles: [], asentamientosAvistados: [],
  nombresDeCompaneros: { 'h-2': 'Telémaco' },
  heroe: { displayName: 'Aedas de Pilos', liderazgoBase: 20, viveres: 120, carro: {}, almacenPersonal: {}, loadouts: [], escuadrones: [], ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' } },
  asentamientos: [plaza({})], ejercitos: [], asentamientosConocidos: [], acuerdos: [], ...extra }) as unknown as ProyeccionJugador;

alListo(() => {
  const raiz = document.querySelector<HTMLElement>('.salida-ventana')!;
  document.querySelector<HTMLElement>('.salida-velo')!.hidden = false;
  let p: ProyeccionJugador, l: LugarDeSalida;
  if (caso === 'ajena' || caso === 'contigo') {
    const contigo = caso === 'contigo'; // punto 13: Telémaco va «Contigo» (sin carta propia) y sus escuadras salen en TU carta
    const col = (id: string, tropa: string, n: string, c: number) => esc(id, tropa, n, c, { tipo: 'ejercito', ejercitoId: 'ej-1' });
    const a = plaza({ id: 'as-3', nombre: 'Tirinte', casasCompradas: [] });
    p = base({
      asentamientos: [a], ejercitos: [columna],
      heroe: { displayName: 'Aedas de Pilos', liderazgoBase: 20, viveres: 120, carro: {}, almacenPersonal: {}, loadouts: [], ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-3' },
        sequito: [{ mercenarioId: 'h-2', faccionId: 'f-1', trabajo: 'acompanar', firmadoPorId: 'h-1', puestoFirma: 'rey', campamentoBaseId: 'c-1', renombre: 0, comandanteId: 'h-1', ...(contigo ? { orden: { tipo: 'unirse', objetivo: { campo: 'heroeId', valor: 'h-1' } } } : {}), escuadras: [{ id: 'm1', tropaId: 'arqueros_cortos', cantidad: 12, unidades: 15, nivel: 2, liderazgo: 3, enLoadoutActivo: true }, { id: 'm2', tropaId: 'milicia_lanceros', cantidad: 20, unidades: 20, nivel: 1, liderazgo: 4, enLoadoutActivo: true }] }],
        escuadrones: [col('e1', 'milicia_lanceros', 'Lanceros de Pilos', 25), col('e2', 'espadachines_bronce', 'Espadas de bronce', 20), col('e3', 'hacheros_ligeros', 'Hacheros', 18)] },
      miConvocatoriaId: 'cv-1',
      convocatorias: [{ id: 'cv-1', lugar: { tipo: 'asentamiento', id: 'as-3' }, liderId: 'h-1', politicaDeUnion: 'aceptar', creadaEn: 900, peticiones: [], soyLider: true, soyIntegrante: true,
        integrantes: [{ heroeId: 'h-1', unidoEn: 900, escuadronIds: [], tropaIds: [], tropas: [], carga: {} }, ...(contigo ? [] : [{ heroeId: 'h-2', unidoEn: 950, escuadronIds: [], tropaIds: [], tropas: [], carga: {} }])] }],
    });
    l = { tipo: 'plazaAjena', asentamiento: a } as unknown as LugarDeSalida;
  } else if (caso === 'campamento') {
    const camp = (id: string, tropa: string, n: string, c: number) => esc(id, tropa, n, c, { tipo: 'campamento' });
    const c = { id: 'c-1', nombre: 'Campamento de Aedas', residentesIds: ['h-1'], posicion: { x: 100, y: 100 }, faccionId: 'f-1' };
    p = base({ heroe: { displayName: 'Aedas de Pilos', liderazgoBase: 20, viveres: 120, carro: { trigo: 120, madera: 60, cobre: 40 }, almacenPersonal: { trigo: 300, madera: 80, piedra: 50, cobre: 20 }, loadouts: [], ubicacion: { tipo: 'campamento', campamentoId: 'c-1' },
      escuadrones: [camp('e1', 'milicia_lanceros', 'Lanceros de Pilos', 25), camp('e2', 'espadachines_bronce', 'Espadas de bronce', 20)] } });
    l = { tipo: 'campamento', campamento: c } as unknown as LugarDeSalida;
  } else {
    const camp = (id: string, tropa: string, n: string, c: number) => esc(id, tropa, n, c, { tipo: 'campamento' });
    // Una caravana enganchada a la columna (la que se carga del almacén de la plaza, `htmlCaravanasEnPlaza`).
    const colCaravana = { ...columna, caravanasAdjuntasIds: ['cv-1'] };
    p = base({ ejercitos: [colCaravana], caravanas: [{ id: 'cv-1', nombre: 'Caravana de Pilos', tipo: 'comercio', estado: 'adjunta', faccionId: 'f-1', capacidad: 200, contenido: { trigo: 60, madera: 40 } }],
      heroe: { displayName: 'Aedas de Pilos', liderazgoBase: 20, viveres: 120, carro: { trigo: 120, madera: 60, cobre: 40 }, almacenPersonal: {}, loadouts: [], ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' },
      escuadrones: [camp('e1', 'milicia_lanceros', 'Lanceros de Pilos', 25), camp('e2', 'espadachines_bronce', 'Espadas de bronce', 20)] } });
    l = { tipo: 'residencia', asentamiento: p.asentamientos[0] } as unknown as LugarDeSalida;
  }
  (estadoCliente as { proyeccionUltima: unknown }).proyeccionUltima = p;
  const ejecutar = async (tipo: string, params: object) => { console.log('ORDEN', tipo, JSON.stringify(params)); return null; };
  const repintar = (): void => pintarVentanaSalida(raiz, p, l, ejecutar, () => undefined, repintar, escapar);
  repintar();
  if (new URLSearchParams(location.search).has('alta')) raiz.style.height = 'min(860px, calc(100% - 40px))'; // ventana más alta (captura «alta»)
});
