// Las avanzadas (la atalaya, el fuerte y la ciudadela): sus reglas, su nombre y lo que se hace con ellas a su puerta. Se entra con la columna, como en un pueblo; por dentro las pinta
// `lugarDeFuera.ts`. Guarnecer, retirar, depositar y repostar se hacen dentro o a la puerta; elegir la tropa de serie, el Gobernador de la madre dentro de ella o de la avanzada. Mejorar, reparar,
// destruir y cancelar su obra son de la madre: Territorio (`fichaTerritorio.ts`).
import { bloqueDeDatos, capacidadDeViveres, tropasReclutables, type ProyeccionJugador, type TropaReclutable } from '../apiCliente';
import type { Asentamiento, AvanzadaDeMapa, Point } from '../tiposDominio';
import type { AccionPuerta, VentanaPuerta } from './accionesPuerta';
import { sitioDeAvanzada, type SitioAlmacen } from './almacenPuerta';
import { columnaALaPuerta, miColumna } from './ejercitos';
import { hayQueGuardar, ventanaDeGuarnicion } from './guarnicionDeFuera';
import type { Ejecutar } from './panelCarro';
import { ventanaDeTrasvase } from './panelAlmacen';

const ETAPA: Record<number, string> = { 1: 'Atalaya', 2: 'Fuerte', 3: 'Ciudadela' };
const CLAVE: Record<number, string> = { 1: 'atalaya', 2: 'fuerte', 3: 'ciudadela' };
/** `AVANZADA` de Combate: cupo de guarnición por héroe (Liderazgo), la de serie por escalón, la tropa por defecto y lo que tarda en reponerse. */
interface ReglasDeCombate { radioProteccionBandidos?: Record<string, number>; cupoGuarnicion?: Record<string, number>; guarnicionDeSerie?: Record<string, Record<string, number>>; tropaPorDefecto?: string; reposicionMinutos?: number }
/** `AVANZADAS` de Economía: nivel de la madre por etapa, capacidad de almacén, fracción de la reparación y las obras. */
interface ReglasDeObra { cupoPorNivelDeLaMadre?: number; distanciaALaMadre?: number; nivelMadre?: Record<string, number>; capacidadAlmacen?: Record<string, number>; fraccionReparacion?: number; obras?: Record<string, { costo?: Record<string, number>; minutos?: number }> }
export const reglasDeCombate = (): ReglasDeCombate | null => bloqueDeDatos<ReglasDeCombate>('AVANZADA');
export const reglasDeObra = (): ReglasDeObra | null => bloqueDeDatos<ReglasDeObra>('AVANZADAS');
/** `ZONA_INFLUENCIA`: hasta dónde empuja la frontera cada cosa, la separación con lo que construye otra Facción, y la tierra que siempre es de una ciudad (`nucleoCiudad`) y de lo demás (`sitio`). */
interface ReglasDeZona { empuje: Record<string, number>; nucleoCiudad: number; separacionAjena: number; sitio: number }
export const reglasDeZona = (): ReglasDeZona => bloqueDeDatos<ReglasDeZona>('ZONA_INFLUENCIA') ?? { empuje: {}, nucleoCiudad: 15, separacionAjena: 8, sitio: 4 };
/** Hasta dónde ve cada cosa quieta (`VISION`). */
interface ReglasDeVision { avanzada: Record<string, number>; ciudad: number; pueblo: number }
export const reglasDeVision = (): ReglasDeVision => bloqueDeDatos<ReglasDeVision>('VISION') ?? { avanzada: { atalaya: 24, fuerte: 30, ciudadela: 36 }, ciudad: 20, pueblo: 12 };

export const nombreDeEtapa = (etapa: number): string => ETAPA[etapa] ?? 'Avanzada';
/** «la atalaya», «el fuerte». */
export const nombreConArticulo = (etapa: number): string => `${etapa === 2 ? 'el' : 'la'} ${nombreDeEtapa(etapa).toLowerCase()}`;
export const dibujoDeAvanzada = (etapa: number): string => ['o-avanzada', 'o-avanzada', 'o-mejoraAvanzada', 'ciudadela'][etapa] ?? 'o-avanzada';
export const claveDeEtapa = (etapa: number): string => CLAVE[etapa] ?? 'atalaya';

/** La avanzada en la que está el héroe, si está dentro de una. */
export function avanzadaActual(p: ProyeccionJugador): AvanzadaDeMapa | undefined {
  const u = p.heroe.ubicacion;
  return u.tipo === 'avanzada' ? (p.avanzadas ?? []).find((x) => x.id === u.avanzadaId) : undefined;
}

/** La plaza madre, si se conoce (propia, avistada o recordada), con su nombre. */
export function madreDe(p: ProyeccionJugador, x: { madreId: string }): { a?: Asentamiento; nombre: string; faccionId?: string } {
  const a = p.asentamientos.find((q) => q.id === x.madreId) ?? (p.asentamientosAvistados.find((q) => q.id === x.madreId) as Asentamiento | undefined);
  const c = p.asentamientosConocidos.find((q) => q.asentamientoId === x.madreId);
  return { a, nombre: a?.nombre ?? c?.nombre ?? 'su plaza madre', faccionId: a?.faccionId ?? c?.faccionId };
}

/** Unas ruinas cuya ciudad ya no existe. */
export const sinDueno = (p: ProyeccionJugador, x: AvanzadaDeMapa): boolean => x.enRuinas && !madreDe(p, x).faccionId;

/** Los pueblos, avanzadas y obras de otras Facciones, y las ruinas que ya no son de nadie. */
export function construidoPorOtros(p: ProyeccionJugador): { posicion: Point; faccionId?: string; ruinas: boolean }[] {
  return [
    ...(p.pueblos ?? []).filter((x) => !x.propio), ...(p.avanzadas ?? []).filter((x) => !x.propia),
    ...(p.obrasDeMapa ?? []).filter((o) => !o.propia && (o.tipo === 'pueblo' || o.tipo === 'aldea' || o.tipo === 'avanzada')),
  ].map((x) => ({ posicion: x.posicion, faccionId: madreDe(p, x).faccionId, ruinas: 'enRuinas' in x && sinDueno(p, x) }));
}

// ocupada por los rebeldes pierde entrada, guarnecer, carga y reposición de serie (Orden_Publico §10)
export const operativa = (x: AvanzadaDeMapa): boolean => !x.enRuinas && x.incidente?.tipo !== 'ocupacion';

/** ¿Va con ella la Facción de la madre? La tuya, aliada o en vasallaje (en un sentido o en el otro): las que el motor deja entrar. */
function puertaAbierta(p: ProyeccionJugador, x: AvanzadaDeMapa): boolean {
  return x.propia || faccionAmiga(p, madreDe(p, x).faccionId);
}

/** ¿Es la Facción `f` aliada o vasalla de la tuya (en un sentido o en el otro)? Las que el motor deja entrar en lo suyo. */
export function faccionAmiga(p: ProyeccionJugador, f: string | undefined | null): boolean {
  if (!f || !p.faccionId) return false;
  return (p.relaciones ?? []).some((r) => r.estado === 'activa' && (r.tipo === 'alianza' || r.tipo === 'vasallaje')
    && ((r.faccionAId === f && r.faccionBId === p.faccionId) || (r.faccionBId === f && r.faccionAId === p.faccionId)));
}

// ---------------------------------------------------------------- en el mapa, con tu columna a su puerta

/** Su almacén, para dejar en él lo de tu carro; nada en la atalaya, ni sin columna. */
export function almacenDeAvanzada(p: ProyeccionJugador, x: AvanzadaDeMapa): SitioAlmacen | undefined {
  const c = miColumna(p);
  return c && x.propia && operativa(x) && Object.values(x.capacidad ?? {}).some((n) => n > 0) ? sitioDeAvanzada(c.id, x, `${x.etapa === 2 ? 'del' : 'de la'} ${nombreDeEtapa(x.etapa).toLowerCase()}`) : undefined;
}
/** ¿Se llenan los víveres con su trigo? Solo el Líder, y si queda sitio en ellos. */
export function llenaViveres(p: ProyeccionJugador, x: AvanzadaDeMapa): boolean {
  const c = miColumna(p);
  return c !== undefined && operativa(x) && (c.liderId === p.heroeId || c.participantes.length === 1) && (x.almacen?.trigo ?? 0) >= 1 && capacidadDeViveres() * Math.max(1, c.participantes.length) - Math.floor(p.heroe.viveres ?? 0) >= 1;
}

/** Lo que se hace desde su carta: entrar (el que va solo o el Líder) y llenar los víveres actúan al pulsarlos; la guarnición y el almacén abren su ventana. Lo que no se puede no sale. */
export function puertaDeAvanzada(p: ProyeccionJugador, x: AvanzadaDeMapa, ejecutar: Ejecutar, repintar: () => void): { acciones: AccionPuerta[]; ventanas: Record<string, () => VentanaPuerta>; nota: string } {
  const mi = miColumna(p), acciones: AccionPuerta[] = [], ventanas: Record<string, () => VentanaPuerta> = {};
  if (!mi || !operativa(x) || !puertaAbierta(p, x) || !columnaALaPuerta(p, x.posicion)) return { acciones, ventanas, nota: '' };
  const solo = mi.participantes.length === 1, lider = solo || mi.liderId === p.heroeId, almacen = almacenDeAvanzada(p, x);
  if (lider) acciones.push({ id: 'entrar', etiqueta: solo ? 'Entrar' : 'Entrar con el ejército', icono: 'puerta', principal: true });
  if (llenaViveres(p, x)) acciones.push({ id: 'viveres', etiqueta: 'Llenar víveres', icono: 'r-trigo', titulo: `Llena los víveres de tu columna con el trigo de su almacén (hay ${Math.floor(x.almacen!.trigo!)}).` });
  if (x.propia && hayQueGuardar(p, x)) {
    acciones.push({ id: 'guarnicion', etiqueta: 'Guarnición', icono: 'defensa', ventana: true, titulo: 'Deja o recoge tropa de tu columna sin entrar.' });
    ventanas.guarnicion = () => ventanaDeGuarnicion(p, x, ejecutar);
  }
  if (almacen && Object.entries(mi.suministro ?? {}).some(([r, n]) => n >= 1 && !almacen.motivoDejar(r))) {
    acciones.push({ id: 'almacen', etiqueta: 'Almacén', icono: 'e-almacen', ventana: true, titulo: 'Deja en su almacén lo que lleva tu carro sin entrar.' });
    ventanas.almacen = () => ventanaDeTrasvase(p, [almacen], ejecutar, repintar);
  }
  return { acciones, ventanas, nota: lider ? '' : 'Solo el Líder hace entrar al ejército.' };
}

/** Las escuadras de serie de su etapa, por escalón, con la tropa elegida o la de por defecto. */
export function serie(x: AvanzadaDeMapa): { escalon: number; escuadras: number; tropaId: string }[] {
  const r = reglasDeCombate();
  const porEscalon = r?.guarnicionDeSerie?.[claveDeEtapa(x.etapa)] ?? {};
  return Object.entries(porEscalon).map(([k, n]) => ({ escalon: Number(k), escuadras: n, tropaId: x.tropaPorEscalon?.[Number(k)] ?? r?.tropaPorDefecto ?? '' }))
    .sort((a, b) => a.escalon - b.escalon);
}

/** Las tropas entre las que elige el Gobernador para un escalón: las que la plaza madre recluta (tecnología de la Facción y edificio), y la de ahora. */
export function tropasDeSerie(p: ProyeccionJugador, x: AvanzadaDeMapa, s: { escalon: number; tropaId: string }): TropaReclutable[] {
  const madre = madreDe(p, x).a, adoptadas = p.tecnologiasAdoptadas ?? [], niveles: Record<string, number> = {};
  for (const b of madre?.edificios ?? []) if (b.estado === 'activo' && (b.ambito ?? 'asentamiento') === 'asentamiento') niveles[b.tipo] = Math.max(niveles[b.tipo] ?? 0, b.nivelInterno ?? 1);
  const recluta = (t: TropaReclutable): boolean => adoptadas.includes(t.tecnologia) && (t.edificio === 'centroUrbano' || !madre || (niveles[t.edificio] ?? 0) >= t.nivelRequerido);
  return (tropasReclutables() ?? []).filter((t) => t.escalon === s.escalon && (recluta(t) || t.id === s.tropaId));
}
