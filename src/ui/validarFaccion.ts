// Lo que impide fundar una Facción, dicho antes de mandarlo: el motor solo da el primer fallo y aquí salen todos los que se ven con lo que trae la proyección. Quien decide es él.
import type { ProyeccionJugador } from '../apiCliente';
import type { Sigilo } from '../tiposDominio';

/** Idénticos a ojos del motor: el color del borde no cuenta si no hay borde. */
const mismoSigilo = (a: Sigilo, b: Sigilo): boolean => (['formaId', 'campoId', 'emblemaId', 'colorPrimarioId', 'colorSecundarioId', 'colorEmblemaId', 'orlaId'] as const).every((k) => a[k] === b[k]) && (a.orlaId === 'ninguna' || a.colorOrlaId === b.colorOrlaId);

/** Todos los motivos por los que el motor rechazaría este nombre y este escudo; vacío = nada que objetar desde aquí. */
export function motivosParaCrearFaccion(p: ProyeccionJugador, nombre: string, sigilo: Sigilo): string[] {
  const limpio = nombre.trim().toLowerCase(), todas = [...p.facciones, ...(p.directorioFacciones ?? [])], motivos: string[] = [];
  if (!limpio) motivos.push('Ponle un nombre.');
  else if (todas.some((f) => f.nombre.trim().toLowerCase() === limpio)) motivos.push('Ese nombre ya lo tiene otra Facción.');
  if (sigilo.colorPrimarioId === sigilo.colorSecundarioId) motivos.push('El color principal y el secundario tienen que ser distintos.');
  const suya = todas.find((f) => f.sigilo && mismoSigilo(f.sigilo, sigilo));
  if (suya) motivos.push(`${suya.nombre} ya lleva ese escudo. Cambia alguna pieza o algún color.`);
  return motivos;
}
