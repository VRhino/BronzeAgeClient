// Lo que no atraviesan los hombres de una batalla, con su forma de verdad (docs/Batallas_Por_Individuos.md §5.1): las casas y la extracción
// como cajas giradas, la cerca y las empalizadas como tramos, y el agua honda y los acantilados de la rejilla. Datos planos: salen del hilo
// del campo (`campoAparte.ts`) por `postMessage`.
// shortcut: firmas de §5.3 con una versión ingenua (recorre todo, sin índice por cubos); la sustituye la de verdad de la ola 1
import { SUELO, type Caja, type Rejilla, type Trazado, type Tramo } from '../src/batalla/campo/pueblo';

interface P {
  x: number;
  y: number;
}

export interface Solidos {
  cajas: Caja[];
  tramos: Tramo[];
  /** El agua honda y los acantilados: las celdas de la rejilla que no se pisan (sin las del pueblo, que van en cajas y tramos). */
  rejilla: Rejilla | null;
}

/** Los sólidos de un campo: los del trazado (si hay pueblo) y lo que no se pisa de la rejilla. */
export function solidosDe(trazado: Trazado | null, noSePisa: Rejilla): Solidos {
  const cajas = trazado ? [...trazado.casas, ...(trazado.extraccion ? [trazado.extraccion] : [])] : [];
  const tramos = trazado ? [...trazado.cerca, ...trazado.campamentos.atacante.tramos, ...trazado.campamentos.defensor.tramos] : [];
  return { cajas, tramos, rejilla: noSePisa };
}

/** La distancia de `p` a la caja `c` (0 dentro). */
function aCaja(c: Caja, p: P): number {
  const cg = Math.cos(c.giro), sg = Math.sin(c.giro), dx = p.x - c.x, dy = p.y - c.y;
  const u = Math.abs(dx * cg + dy * sg) - c.ancho / 2, v = Math.abs(-dx * sg + dy * cg) - c.fondo / 2;
  return Math.hypot(Math.max(u, 0), Math.max(v, 0));
}

function aTramo(t: Tramo, p: P): number {
  const dx = t.b.x - t.a.x, dy = t.b.y - t.a.y, l2 = dx * dx + dy * dy || 1;
  const f = Math.max(0, Math.min(1, ((p.x - t.a.x) * dx + (p.y - t.a.y) * dy) / l2));
  return Math.hypot(t.a.x + dx * f - p.x, t.a.y + dy * f - p.y);
}

function enRejilla(r: Rejilla, p: P): boolean {
  const i = Math.floor((p.x + r.lado / 2) / r.celda), j = Math.floor((p.y + r.lado / 2) / r.celda);
  return i >= 0 && j >= 0 && i < r.n && j < r.n && r.celdas[j * r.n + i] === SUELO.noSePisa;
}

/** ¿Un hombre de radio `radio` en `p` toca algún sólido? */
export function choca(s: Solidos, p: P, radio: number): boolean {
  if (s.rejilla && enRejilla(s.rejilla, p)) return true;
  return s.cajas.some((c) => aCaja(c, p) < radio) || s.tramos.some((t) => aTramo(t, p) < radio);
}

/** El punto libre más cercano a `p` para un hombre de radio `radio` (`p` si ya lo está). */
export function sacar(s: Solidos, p: P, radio: number): P {
  if (!choca(s, p, radio)) return p;
  for (let d = 0.1; d < 20; d += 0.1) for (let k = 0; k < 16; k++) {
    const q = { x: p.x + Math.cos((k * Math.PI) / 8) * d, y: p.y + Math.sin((k * Math.PI) / 8) * d };
    if (!choca(s, q, radio)) return q;
  }
  return p;
}

/** ¿El segmento a→b, con ese radio, no toca nada? */
export function despejado(s: Solidos, a: P, b: P, radio: number): boolean {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 0.25));
  for (let k = 0; k <= n; k++) if (choca(s, { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, radio)) return false;
  return true;
}
