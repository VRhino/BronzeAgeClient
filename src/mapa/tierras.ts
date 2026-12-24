// Las tierras de cada Facción en el mapa: un solo relleno por Facción, la frontera por fuera y una linde discontinua entre sus provincias.
import type { ProyeccionJugador } from '../apiCliente';
import { partirFronteras, sentidoDe, type Contornos } from '../mundo/fronteras';
import { zonasConocidas } from '../mundo/zonasRecordadas';

interface Tierra { faccionId: string; relleno: Path2D; borde: Path2D; lindes: Path2D }

const linea = (camino: Path2D, puntos: readonly { x: number; y: number }[]): void => puntos.forEach((q, i) => (i ? camino.lineTo(q.x, q.y) : camino.moveTo(q.x, q.y)));
/** Los contornos, todos girando igual: así dos provincias que se pisan se rellenan una vez y los huecos siguen siéndolo. */
function rellenar(camino: Path2D, contornos: Contornos): void {
  const alReves = sentidoDe(contornos) < 0;
  for (const c of contornos) { linea(camino, alReves ? [...c].reverse() : c); camino.closePath(); }
}

let hechas: { de: readonly unknown[]; clave: string; tierras: Tierra[] } | null = null;
function tierrasDe(p: ProyeccionJugador): Tierra[] {
  const de = [p.asentamientosAvistados, p.asentamientosConocidos, p.zonasFusionadas, p.plazasPropias, p.faccionId];
  if (hechas?.de.every((x, i) => x === de[i])) return hechas.tierras;
  const zonas = zonasConocidas(p), mias = (p.zonasFusionadas ?? []).filter((z) => z.faccionId === p.faccionId && z.contornos.length > 0), clave = JSON.stringify([zonas, mias]);
  if (hechas?.clave === clave) { hechas.de = de; return hechas.tierras; }
  const tierras = new Map<string, Tierra>(), deFaccion = (faccionId: string): Tierra => {
    let t = tierras.get(faccionId);
    if (!t) tierras.set(faccionId, (t = { faccionId, relleno: new Path2D(), borde: new Path2D(), lindes: new Path2D() }));
    return t;
  };
  for (const z of mias) { const t = deFaccion(z.faccionId); rellenar(t.relleno, z.contornos); for (const c of z.contornos) { linea(t.borde, c); t.borde.closePath(); } }
  const fundida = (faccionId: string): boolean => mias.length > 0 && faccionId === p.faccionId;
  for (const z of zonas) if (!fundida(z.faccionId)) rellenar(deFaccion(z.faccionId).relleno, z.contornos);
  for (const t of partirFronteras(zonas)) {
    const { faccionId } = zonas[t.zona]!;
    if (t.tipo === 'interior') linea(deFaccion(faccionId).lindes, t.puntos);
    else if (!fundida(faccionId)) linea(deFaccion(faccionId).borde, t.puntos);
  }
  hechas = { de, clave, tierras: [...tierras.values()] };
  return hechas.tierras;
}

/** Pinta las tierras de las Facciones que pasan `cuales`; los grosores van en píxeles. */
export function pintarTierras(ctx: CanvasRenderingContext2D, p: ProyeccionJugador, escala: number, color: (faccionId: string) => string, cuales: (faccionId: string) => boolean): void {
  const traza = (camino: Path2D, ancho: number, tinta: string, rayas: number[] = []): void => { ctx.lineWidth = ancho / escala; ctx.strokeStyle = tinta; ctx.setLineDash(rayas.map((r) => r / escala)); ctx.stroke(camino); };
  const suyas = tierrasDe(p).filter((t) => cuales(t.faccionId));
  ctx.save();
  ctx.scale(escala, escala);
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const { relleno, borde, faccionId } of suyas) {
    const c = color(faccionId);
    ctx.save();
    ctx.clip(relleno);
    ctx.fillStyle = `${c}30`;
    ctx.fill(relleno);
    for (const [ancho, alfa] of [[26, '26'], [15, '34'], [8, '55']] as const) traza(borde, ancho, c + alfa);
    ctx.restore();
  }
  for (const { lindes, faccionId } of suyas) { traza(lindes, 3.4, '#1a100866'); traza(lindes, 1.7, color(faccionId), [7, 5]); }
  for (const { borde, faccionId } of suyas) { traza(borde, 5.8, '#1a1008'); traza(borde, 3.2, color(faccionId)); traza(borde, 3.2, '#ffffff40'); }
  ctx.restore();
}
