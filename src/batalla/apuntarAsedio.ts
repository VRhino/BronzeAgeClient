/** Lo que dice el cursor sobre una pieza de asedio (las escalas, la torre o el ariete), con tus escuadras `elegidas` (Víctor, 2026-12-25): si
 * el clic derecho la coge y, si no, por qué (puesta o arrimada, por dónde se sube); null si no hay nada que decir. Las mismas reglas
 * que `cogerEscala` y `empujarTorre` (servidor-batalla/muro.ts). */
export function cogerPieza(p: { tipo: 'escalas' | 'torre' | 'ariete'; estado: string; lleva?: string }, elegidas: { id: string; aPie: boolean; carga?: 'escalas' | 'torre'; arriba?: boolean }[]): { texto: string; vale: boolean } | null {
  if (p.estado === 'puesta' || p.estado === 'arrimada') return elegidas.some((b) => b.aPie && !b.arriba) ? { texto: 'Para subir, clic derecho en lo alto del muro', vale: false } : null;
  if (elegidas.some((b) => b.id === p.lleva)) return null;
  if (p.estado === 'rota') return { texto: 'Rota', vale: false };
  if (p.estado !== 'suelo' && p.estado !== 'parada') return p.lleva ? { texto: 'Ya la lleva otra escuadra', vale: false } : null;
  if (!elegidas.some((b) => b.aPie)) return { texto: 'Solo la cogen las escuadras de a pie', vale: false };
  if (elegidas.every((b) => !b.aPie || b.carga === 'escalas' || (b.carga && p.tipo !== 'escalas'))) return { texto: 'Esa escuadra ya lleva otra pieza', vale: false };
  return { texto: `Clic derecho: ${{ escalas: 'coger las escalas', torre: 'empujar la torre', ariete: 'empujar el ariete' }[p.tipo]}`, vale: true };
}
