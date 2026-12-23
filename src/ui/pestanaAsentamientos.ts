import { radioZonaInicial, type ProyeccionJugador } from '../apiCliente';
import { sitiosDeAldea, type SitiosDeAldea } from '../mundo/fertilidad';
import { dentro } from '../mundo/fronteras';
import { fuentesOcupadas, ocupadosParaAldea, reglasDeAldea } from './pueblos';
import { estadoCliente } from './estadoCliente';

/** Dónde cabría la aldea agrícola si se funda en `posicion`: dentro de la zona con la que nace la plaza. */
export function sitiosDeAldeaAlFundar(posicion: { x: number; y: number }): SitiosDeAldea | null {
  const mapa = estadoCliente.mapaCache?.mapa;
  const p = estadoCliente.proyeccionUltima;
  if (!mapa || !p) return null;
  const { fertilidadMinima, separacionAPlaza, separacionAPueblo } = reglasDeAldea();
  // La plaza nueva también ocupa: la aldea va a `separacionAPlaza` de ella.
  return sitiosDeAldea(mapa, { centro: posicion, radio: radioZonaInicial() }, { ...ocupadosParaAldea(p), plazas: [...ocupadosParaAldea(p).plazas, posicion] }, fertilidadMinima, { plaza: separacionAPlaza, pueblo: separacionAPueblo });
}

export type EstadoParcela = 'libre' | 'ocupada' | 'ajena';
export interface ParcelaAlFundar { centro: { x: number; y: number }; estado: EstadoParcela }

/** Las parcelas de bosque dentro del círculo de fundar: `libre` (cabría una Leñera de la plaza nueva), `ocupada` (ya tiene una Leñera que el cliente
 * conoce) o `ajena` (cae en la zona de otra plaza conocida, que no la cede). De las plazas ajenas no se ven sus Leñeras: las de dentro de su zona
 * cuentan como ajenas y las que no se conocen cuentan como libres. */
export function parcelasAlFundar(posicion: { x: number; y: number }): ParcelaAlFundar[] {
  const mapa = estadoCliente.mapaCache?.mapa;
  const p = estadoCliente.proyeccionUltima;
  if (!mapa || !p) return [];
  const radio = radioZonaInicial();
  const estado = clasificadorDeParcelas(p, true);
  return (mapa.parcelas ?? [])
    .filter((x) => Math.hypot(x.centro.x - posicion.x, x.centro.y - posicion.y) <= radio)
    .map((x) => ({ centro: x.centro, estado: estado(x) }));
}

/** Qué se sabe de cada parcela de bosque con la proyección `p`: `ocupada` si tiene una Leñera conocida, `ajena` si cae en la zona de otra
 * plaza conocida y si no `libre`. Para fundar (`fundando`) cuentan como ajenas las de cualquier zona, también las de tu Facción, que la plaza
 * nueva no puede tomar; en la capa del modo mapa una de la zona de tu Facción sin Leñera es libre: cabe una vuestra. Se guarda por parcela. */
export function clasificadorDeParcelas(p: ProyeccionJugador, fundando = false): (x: { id: string; centro: { x: number; y: number } }) => EstadoParcela {
  const ocupadas = fuentesOcupadas(p);
  const zonas: ((q: { x: number; y: number }) => boolean)[] = [
    ...p.asentamientos.filter((a) => a.zonaReal && (fundando || a.faccionId !== p.faccionId)).map((a) => (q: { x: number; y: number }) => dentro(a.zonaReal!, q)),
    ...(p.asentamientosAvistados ?? []).filter((a) => (fundando || a.faccionId !== p.faccionId)).map((a) => (q: { x: number; y: number }) => dentro(a.zona, q)),
    ...(p.asentamientosConocidos ?? []).filter((a) => a.radioPotencial && (fundando || a.faccionId !== p.faccionId)).map((a) => (q: { x: number; y: number }) => Math.hypot(q.x - a.posicion.x, q.y - a.posicion.y) <= a.radioPotencial!),
  ];
  const memo = new Map<string, EstadoParcela>();
  return (x) => {
    let e = memo.get(x.id);
    if (!e) memo.set(x.id, (e = ocupadas.has(x.id) ? 'ocupada' : zonas.some((z) => z(x.centro)) ? 'ajena' : 'libre'));
    return e;
  };
}

