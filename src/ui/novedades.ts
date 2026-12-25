// Las Novedades del acceso, sacadas del CHANGELOG. Las usan la pantalla (`pantallaAcceso.ts`) y el recorte que va en el paquete (`vite.config.ts`).
export interface Novedad { version: string; fecha?: string; vinetas: string[] }

/** Una versión en la que el jugador no nota nada: no se enseña. */
const NADA = /^Nada (que se vea|cambia a la vista|nuevo para el jugador)/;

/** Las `n` últimas versiones con algo que contar al jugador: las viñetas de su bloque `Novedades:`, hasta la primera línea que no lo es. */
export function leerNovedades(md: string, n = 3): Novedad[] {
  const r: Novedad[] = [];
  for (const entrada of md.replace(/\r\n/g, '\n').split(/^## /m).slice(1)) {
    const lineas = entrada.split('\n'), i = lineas.findIndex((l) => l.trim() === 'Novedades:');
    if (i < 0) continue;
    const fin = lineas.findIndex((l, k) => k > i && !l.startsWith('- '));
    const vinetas = lineas.slice(i + 1, fin < 0 ? undefined : fin).map((l) => l.slice(2).trim());
    if (vinetas.every((t) => NADA.test(t))) continue;
    const cabeza = /^\[([^\]]+)\](?:\s*—\s*(\d{4}-\d{2}-\d{2}))?/.exec(lineas[0]!);
    r.push({ version: cabeza?.[1] ?? lineas[0]!.trim(), fecha: cabeza?.[2], vinetas });
    if (r.length === n) break;
  }
  return r;
}
