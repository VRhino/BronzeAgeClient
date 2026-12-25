// Las decisiones de la ciudad: una por nivel y para siempre. Cuáles hay y lo que cambia cada una salen de `DECISIONES_DE_CIUDAD`; los puntos de Orden, de `ORDEN_PUBLICO`.
import { bloqueDeDatos } from '../apiCliente';
import type { Asentamiento } from '../tiposDominio';
import { reglas as reglasDelOrden } from './ordenPublico';

export interface Decision { id: string; nivel: number; nombre: string; [campo: string]: string | number }
interface ReglasDecisiones { catalogo: Decision[]; viaRapida: { factorTiempoConstruccion: number } }
const reglas = (alCargar?: () => void): ReglasDecisiones | null => bloqueDeDatos<ReglasDecisiones>('DECISIONES_DE_CIUDAD', alCargar);

export const catalogoDeDecisiones = (alCargar?: () => void): Decision[] => reglas(alCargar)?.catalogo ?? [];
export const decisionDe = (id: string): Decision | undefined => catalogoDeDecisiones().find((d) => d.id === id);
/** Las tomadas que hoy hacen algo: en manos de los rebeldes, ninguna. */
export const decisionesVigentes = (a: Asentamiento, alCargar?: () => void): Decision[] => (a.tomada ? [] : catalogoDeDecisiones(alCargar).filter((d) => a.decisiones?.includes(d.id)));
/** Lo que multiplican entre todas en `campo` (`factorFlota`, `factorCosteMuralla`...); 1 si nada lo toca. */
export const factorDeDecisiones = (a: Asentamiento, campo: string, alCargar?: () => void): number => decisionesVigentes(a, alCargar).reduce((t, d) => t * (typeof d[campo] === 'number' ? d[campo] : 1), 1);
/** Lo que multiplica la duración de las obras: solo cambia con la herramienta de administración. */
export const factorDeObra = (a: Asentamiento): number => (a.viaRapida ? reglas()?.viaRapida.factorTiempoConstruccion ?? 1 : 1);

/** Lo que cambia cada campo, con el cambio en `#`. El tiempo de la muralla va siempre con su precio. */
const TEXTO: Record<string, string> = {
  factorCosteMuralla: 'Muralla # en precio y tiempo', factorCrecimientoPoblacion: 'La gente crece #', factorProduccionTalleres: 'Talleres #', factorEspacioComercio: 'Espacio de comercio #',
  factorProduccionTrigo: 'Trigo #', factorRecaudacion: 'Impuestos #', factorCostoReclutamiento: 'Armar a la tropa cuesta #', factorCupoGuarnicion: 'Guarnición #', factorFlota: 'Caravanas y carros #',
  factorCapacidadCaravana: 'Carga de cada carro #', factorVelocidadCaravana: 'Caravanas # de velocidad', factorComisionExterna: 'Comisión #',
};
const MENOS_ES_MEJOR = ['factorCosteMuralla', 'factorCostoReclutamiento'];
const conSigno = (n: number): string => `${n < 0 ? '−' : '+'}${Math.abs(n)}`;

/** Lo que una decisión gana (`true`) y lo que paga, primero lo bueno. */
export function efectosDe(d: Decision): [boolean, string][] {
  const orden = reglasDelOrden()?.decisiones[d.id];
  const lista = Object.entries(TEXTO).flatMap(([campo, texto]): [boolean, string][] => {
    const v = d[campo];
    if (typeof v !== 'number') return [];
    return [[v > 1 !== MENOS_ES_MEJOR.includes(campo), campo === 'factorEspacioComercio' && v === 2 ? 'El doble de espacio de comercio' : texto.replace('#', `${conSigno(Math.round((v - 1) * 100))}\u00a0%`)]];
  });
  if (orden) lista.push([orden > 0, `Orden ${conSigno(orden)}`]);
  if (d.factorFlota) lista.push([false, 'Hay que comprarlos y escoltarlos']);
  return lista.sort(([x], [y]) => Number(y) - Number(x));
}
