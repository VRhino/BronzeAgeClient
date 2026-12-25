import { fronteraPrevista, techosDeZona, type ProyeccionJugador } from '../apiCliente';
import { sitiosDeAldea, type SitiosDeAldea } from '../mundo/fertilidad';
import { dentroDe, type Contornos } from '../mundo/fronteras';
import { fuentesOcupadas, ocupadosParaAldea, reglasDeAldea } from './pueblos';
import { estadoCliente } from './estadoCliente';

type Punto = { x: number; y: number };

/** Lo que hay que moverse para que la tierra de antes ya no valga mientras llega la nueva. */
const DE_AL_LADO = 1.5;
let vista: { centro: Punto; tierra: Contornos } | null = null;
/** La tierra con la que nacería una ciudad en `centro`. Hasta que contesta el servidor (y entonces llama a `alLlegar`), la última si es de al lado o, si no, el círculo de lo que mide. */
export function tierraAlFundar(centro: Punto, alLlegar: () => void): Contornos {
  const q = { x: Math.round(centro.x * 2) / 2, y: Math.round(centro.y * 2) / 2 }, tierra = fronteraPrevista('', q, 1, alLlegar);
  if (tierra?.length) { if (vista?.tierra !== tierra) vista = { centro: q, tierra }; }
  else if (!vista || Math.hypot(vista.centro.x - q.x, vista.centro.y - q.y) > DE_AL_LADO) vista = { centro: q, tierra: [Array.from({ length: 64 }, (_, k) => ({ x: q.x + techosDeZona()[0]! * Math.cos((k * Math.PI) / 32), y: q.y + techosDeZona()[0]! * Math.sin((k * Math.PI) / 32) }))] };
  return vista!.tierra;
}

/** Dónde cabría la aldea agrícola si se funda en `posicion` y la ciudad nace con esa `tierra`. */
export function sitiosDeAldeaAlFundar(posicion: Punto, tierra: Contornos): SitiosDeAldea | null {
  const mapa = estadoCliente.mapaCache?.mapa;
  const p = estadoCliente.proyeccionUltima;
  if (!mapa || !p) return null;
  const { fertilidadMinima, separacionAPlaza } = reglasDeAldea();
  // La plaza nueva también ocupa: la aldea va a `separacionAPlaza` de ella.
  return sitiosDeAldea(mapa, { zona: tierra }, [...ocupadosParaAldea(p), { tipo: 'plaza', centro: posicion, radio: separacionAPlaza }], fertilidadMinima);
}

export type EstadoParcela = 'libre' | 'ocupada' | 'ajena';
export interface ParcelaAlFundar { centro: { x: number; y: number }; estado: EstadoParcela }

/** Las parcelas de bosque dentro de la tierra con la que nacería la ciudad: `libre` (cabría una Leñera de la plaza nueva), `ocupada` (ya tiene una Leñera que el cliente
 * conoce) o `ajena` (cae en la zona de otra plaza conocida, que no la cede). De las plazas ajenas no se ven sus Leñeras: las de dentro de su zona
 * cuentan como ajenas y las que no se conocen cuentan como libres. */
export function parcelasAlFundar(tierra: Contornos): ParcelaAlFundar[] {
  const mapa = estadoCliente.mapaCache?.mapa;
  const p = estadoCliente.proyeccionUltima;
  if (!mapa || !p) return [];
  const estado = clasificadorDeParcelas(p, true), dentro = dentroDe(tierra);
  return (mapa.parcelas ?? [])
    .filter((x) => dentro(x.centro))
    .map((x) => ({ centro: x.centro, estado: estado(x) }));
}

/** Qué se sabe de cada parcela de bosque con la proyección `p`: `ocupada` si tiene una Leñera conocida, `ajena` si cae en la zona de otra
 * plaza conocida y si no `libre`. Para fundar (`fundando`) cuentan como ajenas las de cualquier zona, también las de tu Facción, que la plaza
 * nueva no puede tomar; en la capa del modo mapa una de la zona de tu Facción sin Leñera es libre: cabe una vuestra. Se guarda por parcela. */
export function clasificadorDeParcelas(p: ProyeccionJugador, fundando = false): (x: { id: string; centro: { x: number; y: number } }) => EstadoParcela {
  const ocupadas = fuentesOcupadas(p);
  const zonas = [...p.asentamientos.map((a) => ({ faccionId: a.faccionId, zona: a.zonaReal })), ...(p.asentamientosAvistados ?? []), ...(p.asentamientosConocidos ?? [])]
    .filter((a) => a.zona && (fundando || a.faccionId !== p.faccionId)).map((a) => dentroDe(a.zona!));
  const memo = new Map<string, EstadoParcela>();
  return (x) => {
    let e = memo.get(x.id);
    if (!e) memo.set(x.id, (e = ocupadas.has(x.id) ? 'ocupada' : zonas.some((z) => z(x.centro)) ? 'ajena' : 'libre'));
    return e;
  };
}

