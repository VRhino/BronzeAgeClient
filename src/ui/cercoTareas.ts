// Lo que suma en el tablón de un cerco (`Participacion.md` y `Cerco.md` del motor), en el campamento y en la ciudad cercada: qué es cada tarea, cuánto da y qué encargo del mando la pide.
import { bloqueDeDatos } from '../apiCliente';
import type { CercoDeMapa, ObjetivoEncargo, TareaDeCerco, TipoEncargo } from '../tiposDominio';
import { miles } from './juegoVisual';

type Reglas = Record<TareaDeCerco | 'trigoPorEntrega' | 'materialesPorEntrega' | 'cargaDeEscolta', number>;
const reglas = (): Partial<Reglas> => bloqueDeDatos<{ cerco?: Reglas }>('ENCARGOS')?.cerco ?? {};
export const puntosDe = (t: TareaDeCerco): number => reglas()[t] ?? 0;
/** Cuánto hay que dejar para que cuente una vez. */
export const porEntrega = (t: TareaDeCerco): number => (t === 'abastecer' ? reglas().trigoPorEntrega : t === 'materiales' ? reglas().materialesPorEntrega : undefined) ?? 0;

/** `encima`: lo que se dibuja sobre lo otro. */
export interface Tarea { dibujo: string; encima?: string; nombre: string; cada: string; que: string }

/** Las tareas de un bando, en su orden. */
export function tareasDe(c: CercoDeMapa, dentro: boolean): [TareaDeCerco, Tarea][] {
  const cada = (t: TareaDeCerco): string => `cada ${miles(porEntrega(t))}`, hora = `a las ${c.hora}:00`;
  return dentro ? [
    ['abastecer', { dibujo: 'r-trigo', nombre: 'Traer trigo', cada: cada('abastecer'), que: 'Todo el que dejes en el almacén de la ciudad.' }],
    ['materiales', { dibujo: 'r-piedra', nombre: 'Cerrar brechas', cada: cada('materiales'), que: 'La madera y la piedra que dejes mientras falten para cerrar una brecha.' }],
    ['salida', { dibujo: 'general', nombre: 'Ganar una salida', cada: 'cada victoria', que: 'Vencer a quien esté en su campamento.' }],
    ['asalto', { dibujo: 'defensa', nombre: 'Estar en la defensa', cada: hora, que: 'Basta con estar dentro de la ciudad a la hora, aunque no quede sitio para pelear.' }],
  ] : [
    ['abastecer', { dibujo: 'r-trigo', nombre: 'Traer trigo', cada: cada('abastecer'), que: 'Todo el que dejes en el almacén del campamento. Lo que no quepa no cuenta.' }],
    ['materiales', { dibujo: 'r-madera', nombre: 'Madera y piedra', cada: cada('materiales'), que: 'Mientras hagan falta para la próxima brecha, para un arma de asedio o para ampliar el almacén.' }],
    ['escolta', { dibujo: 'caravana', nombre: 'Escoltar', cada: 'una vez al día', que: `Llegar en un ejército que trae ${miles(reglas().cargaDeEscolta ?? 0)} de carga que aquí haga falta. No cuenta para su Líder.` }],
    ['convoy', { dibujo: 'caravana', encima: 'batalla', nombre: 'Cortar convoyes', cada: 'cada victoria', que: 'Ganar a una caravana que entre o salga de la ciudad, o cerca a una columna suya, de sus aliados o de quien esté en guerra con vosotros. Cada rival cuenta una vez al día.' }],
    ['salida', { dibujo: 'defensa', nombre: 'Rechazar una salida', cada: 'cada victoria', que: 'Ganar defendiendo el campamento.' }],
    ['asalto', { dibujo: 'ariete', nombre: 'Estar en el asalto', cada: hora, que: 'Basta con estar dentro del campamento a la hora, aunque no quede sitio para pelear.' }],
  ];
}

/** Con qué encargo la pide el mando. */
export const TIPO_DE_TAREA: Record<TareaDeCerco, TipoEncargo> = { abastecer: 'material', materiales: 'material', escolta: 'escolta', convoy: 'ataque', salida: 'salida', asalto: 'asalto' };
export const tareaDe = (o: ObjetivoEncargo): TareaDeCerco => (o.recurso ? (o.recurso === 'trigo' ? 'abastecer' : 'materiales') : (Object.keys(TIPO_DE_TAREA) as TareaDeCerco[]).find((t) => TIPO_DE_TAREA[t] === o.tipo)!);
