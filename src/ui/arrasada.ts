// Lo arrasado de una ciudad: qué queda por rehacer, en qué orden, lo que cuesta y el nivel de ciudad que pide. Se levanta solo, según alcanza el almacén.
import { bloqueDeDatos } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { Asentamiento, Edificio } from '../tiposDominio';
import { factorDeObra } from './decisiones';
import { romano } from './ventanaHeroeAjeno';

interface Def { costo?: Record<string, number>; tiempoConstruccionMinutos?: number; requisitoNivelAsentamientoConstruccion?: number; niveles?: Record<string, { costoMejora?: Record<string, number>; obraMinutos?: number; requisitoNivelAsentamiento?: number }> }
const defDe = (tipo: string): Def => bloqueDeDatos<Record<string, Def>>('EDIFICIO_CATALOGO')?.[tipo] ?? {};
const mejorasDe = (e: Edificio): number[] => Array.from({ length: (e.nivelInterno ?? 1) - 1 }, (_, i) => i + 2);
const nivelDe = (a: Asentamiento): number => a.nivelActual ?? a.nivel;

/** Lo que se paga y se tarda al rehacer, sobre lo que costó. */
export const fraccionArrasado = (): number => bloqueDeDatos<{ fraccionReconstruccionArrasado?: number }>('OCUPACION')?.fraccionReconstruccionArrasado ?? 1;
/** Los minutos de catálogo de subir un tipo de edificio a ese nivel. */
export const minutosDeMejora = (tipo: string, nivel: number): number => {
  const d = defDe(tipo);
  return d.niveles?.[nivel]?.obraMinutos ?? (d.tiempoConstruccionMinutos ?? 0) * (bloqueDeDatos<{ multiplicadorPorNivel?: number }>('MEJORA_EDIFICIO')?.multiplicadorPorNivel ?? 2) ** (nivel - 1);
};

/** Los arrasados: primero los que ya se levantan y luego los demás, en el orden en que les toca. */
export const arrasados = (a: Asentamiento): Edificio[] => (a.edificios ?? []).filter((e) => e.arrasado).sort((x, y) => Number(y.estado === 'en_construccion') - Number(x.estado === 'en_construccion') || (y.prioridad ?? 0) - (x.prioridad ?? 0));
/** El nivel de ciudad que hace falta para levantarlo: el suyo o el de sus mejoras, la que espera en la cola incluida; el mayor. */
export const nivelQuePide = (e: Edificio): number => Math.max(defDe(e.tipo).requisitoNivelAsentamientoConstruccion ?? 1, ...[...mejorasDe(e), e.mejoraEnCola ?? 1].map((n) => defDe(e.tipo).niveles?.[n]?.requisitoNivelAsentamiento ?? 1));
/** Lo que espera en la cola: su turno o, si la ciudad perdió el nivel que pide, recuperarlo. */
export const quEspera = (a: Asentamiento, e: Edificio): string => (nivelQuePide(e) > nivelDe(a) ? `Espera a que la ciudad vuelva a nivel ${romano(nivelQuePide(e))}.` : 'Espera su turno en la cola.');
/** Los que esperan su turno para levantarse, sin los que piden un nivel que la ciudad ya no tiene. */
export const filaDeRehacer = (a: Asentamiento): Edificio[] => arrasados(a).filter((e) => e.estado === 'en_cola' && nivelQuePide(e) <= nivelDe(a));
/** El nivel más alto que se sabe que la ciudad tuvo, por lo que quedó sin poder rehacerse; 0 si no perdió ninguno. */
export const nivelPerdido = (a: Asentamiento): number => { const n = Math.max(0, ...arrasados(a).map(nivelQuePide)); return n > nivelDe(a) ? n : 0; };

export function costeDeRehacer(e: Edificio): Record<string, number> {
  const d = defDe(e.tipo), total: Record<string, number> = { ...d.costo };
  for (const n of mejorasDe(e)) for (const [r, x] of Object.entries(d.niveles?.[n]?.costoMejora ?? {})) total[r] = (total[r] ?? 0) + x;
  return Object.fromEntries(Object.entries(total).map(([r, x]) => [r, Math.ceil(x * fraccionArrasado())]));
}
export const minutosDeRehacer = (a: Asentamiento, e: Edificio): number =>
  Math.max(1, Math.round(mejorasDe(e).reduce((t, n) => t + minutosDeMejora(e.tipo, n), defDe(e.tipo).tiempoConstruccionMinutos ?? 0) * factorDeObra(a) * fraccionArrasado()));

/** El edificio, roto: el suyo partido y tiznado, con humo y cascotes. */
export const dibujoRoto = (tipo: string, alto: number): string => `<span class="ar-roto">${dibujoA(`e-${tipo}`, alto)}${dibujoA('escombro', alto)}</span>`;
