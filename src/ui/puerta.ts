// LA PUERTA ES TODO EL CONTORNO (motor 23-11-2026, «Tamaños y distancias del mapa», tanda 2): estar «a la puerta» de una plaza, un pueblo, una aldea,
// una avanzada o un campamento es estar a `MOVIMIENTO.radioPuerta` (1 u) o menos de su BORDE, por cualquier lado: a `radio + radioPuerta` del centro,
// con el radio de `TAMANOS_MAPA.radio` (la plaza por nivel y muralla, la aldea por nivel, la avanzada por etapa). Atacar y unirse a una batalla se
// miden igual desde el borde (`radioEncuentro`). Los sitios del cliente que decidían esto con la distancia al centro llaman aquí.
import { bloqueDeDatos, radioDePuerta, type ProyeccionJugador } from '../apiCliente';
import { ETAPA, fijarFuenteDeTamanos, RADIOS_DE_SERIE, radioDePlaza, radios, tabla, type RadiosDelMapa } from '../mundo/tamanos';

fijarFuenteDeTamanos(() => bloqueDeDatos<{ radio?: RadiosDelMapa }>('TAMANOS_MAPA')?.radio);

type Punto = { x: number; y: number };

const cerca = (a: Punto, b: Punto): boolean => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;

/**
 * El radio del lugar que está en `punto` (su borde, desde su centro): una plaza (propia, avistada o recordada), un campamento de mercenarios o de
 * bandidos, un pueblo o una aldea, una avanzada o una obra de mapa. Se busca por posición, que es lo que sabe quien pregunta; 0 si no hay nada
 * (la puerta vuelve a ser la de siempre, medida desde el punto).
 */
export function radioDelLugarEn(p: ProyeccionJugador, punto: Punto): number {
  const R = radios();
  const plaza = (p.asentamientos ?? []).find((a) => cerca(a.posicion, punto));
  if (plaza) return radioDePlaza(plaza.nivel, (plaza.recintos?.length ?? 0) > 0);
  const ajena = (p.asentamientosAvistados ?? []).find((a) => cerca(a.posicion, punto));
  if (ajena) return radioDePlaza(ajena.nivel, ajena.tieneMuralla === true);
  const recordada = (p.asentamientosConocidos ?? []).find((a) => cerca(a.posicion, punto));
  if (recordada) return radioDePlaza(recordada.nivel, false);
  if ((p.campamentosMercenarios ?? []).some((c) => cerca(c.posicion, punto))) return R.campamentoMercenarios ?? RADIOS_DE_SERIE.campamentoMercenarios;
  const pueblo = (p.pueblos ?? []).find((x) => cerca(x.posicion, punto));
  if (pueblo) return pueblo.tipo.startsWith('aldea') ? tabla(R.aldea, pueblo.nivelAldea ?? 1, RADIOS_DE_SERIE.aldea) : (R.pueblo ?? RADIOS_DE_SERIE.pueblo);
  const avanzada = (p.avanzadas ?? []).find((x) => cerca(x.posicion, punto));
  if (avanzada) return tabla(R.avanzada, ETAPA[Math.min(3, Math.max(1, avanzada.etapa)) - 1]!, RADIOS_DE_SERIE.avanzada);
  const obra = (p.obrasDeMapa ?? []).find((o) => cerca(o.posicion, punto));
  if (obra) return obra.tipo === 'avanzada' ? tabla(R.avanzada, 'atalaya', RADIOS_DE_SERIE.avanzada) : obra.tipo === 'aldea' ? tabla(R.aldea, 1, RADIOS_DE_SERIE.aldea) : (R.pueblo ?? RADIOS_DE_SERIE.pueblo);
  if ((p.campamentosBandidos ?? []).some((c) => cerca(c.posicion, punto))) return R.campamentoBandidos ?? RADIOS_DE_SERIE.campamentoBandidos;
  if ((p.alijos ?? []).some((c) => cerca(c.posicion, punto))) return R.alijo ?? RADIOS_DE_SERIE.alijo;
  return 0;
}

/** Cuánto falta, desde `desde`, para tocar el borde del lugar que está en `punto` (0 si ya está dentro del contorno). */
export function distanciaAlBorde(p: ProyeccionJugador, desde: Punto, punto: Punto): number {
  return Math.max(0, Math.hypot(desde.x - punto.x, desde.y - punto.y) - radioDelLugarEn(p, punto));
}

/** ¿Está `desde` a la puerta del lugar de `punto`: a `radioPuerta` o menos de su borde, por el lado que sea? */
export function aLaPuerta(p: ProyeccionJugador, desde: Punto, punto: Punto): boolean {
  return distanciaAlBorde(p, desde, punto) <= radioDePuerta() + 1e-9;
}
export { radioDePlaza };
