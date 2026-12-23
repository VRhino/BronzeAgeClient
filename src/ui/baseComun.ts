// Lo que comparten las pestañas de Tu base (`basePersonal.ts`): lo que reciben, lo que pintan y de dónde eres.
import type { ProyeccionJugador } from '../apiCliente';
import { nombreDeCampamento } from '../mundo/analisisCampamento';
import { estadoCliente } from './estadoCliente';
import type { VentanaPlaza } from './ganchos';
import type { InformeDeCombate } from './informeCombate';
import type { Ejecutar } from './panelCarro';
import type { Pintado } from './ventanaPlaza';

/** Lo que Tu base pide fuera de ella (lo pone `main.ts`). */
export interface ContextoBase {
  proyeccion: ProyeccionJugador;
  cuerpo: HTMLElement;
  ejecutar: Ejecutar;
  repintar: () => void;
  cerrar: () => void;
  abrirFaccion: (pestana: 'miembros' | 'diplomacia') => void;
  abrirInforme: (i: InformeDeCombate) => void;
  /** Cierra la base y centra el mapa en ese punto. */
  verEnMapa: (punto: { x: number; y: number }) => void;
  /** Lleva a esa ventana del sitio donde estás, o `null` si aquí no la hay. */
  irA: (ventana: VentanaPlaza, parte?: string) => (() => void) | null;
  abrirCronica: () => void;
  /** Los ajustes del cliente; con `encendido`, una palanca. */
  ajustes: { nombre: string; encendido?: boolean; hacer: () => void }[];
  cerrarSesion: () => void;
}

export interface PestanaDeBase { pintar: (c: ContextoBase) => Pintado; cablear: (c: ContextoBase) => void; soltar?: () => void }

/** Una plaza que el cliente conoce, por su id. */
export const plaza = (p: ProyeccionJugador, id: string): { nombre?: string; posicion?: { x: number; y: number } } | undefined =>
  [...p.asentamientos, ...(p.plazasPropias ?? []), ...p.asentamientosAvistados].find((a) => a.id === id);
export const nombrePlaza = (p: ProyeccionJugador, id: string): string => plaza(p, id)?.nombre ?? id;
export const nombreCampamento = (p: ProyeccionJugador, id: string): string => `el campamento ${nombreDeCampamento(estadoCliente.mapaCache?.mapa, p.campamentosMercenarios, id)}`;

/** Donde vive el héroe: su nombre, si es plaza o campamento y dónde está. */
export function residencia(p: ProyeccionJugador): { id: string; nombre: string; tipo: 'plaza' | 'campamento'; posicion?: { x: number; y: number } } | null {
  const id = p.heroe.residenciaId ?? p.asentamientos.find((a) => a.casasCompradas?.includes(p.heroeId))?.id ?? p.campamentosMercenarios.find((c) => c.residentesIds.includes(p.heroeId))?.id;
  if (!id) return null;
  return id.startsWith('camp-') ? { id, nombre: nombreCampamento(p, id), tipo: 'campamento', posicion: p.campamentosMercenarios.find((c) => c.id === id)?.posicion } : { id, nombre: nombrePlaza(p, id), tipo: 'plaza', posicion: plaza(p, id)?.posicion };
}
