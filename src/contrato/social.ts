// Lo social del héroe propio (grupo, amigos, bloqueados, invitaciones) leído del almacén: el `HEROE` trae sus listas y la entidad `Grupo` el grupo.
// Es solo lectura y no sabe de pantallas. Los nombres salen de `nombresHeroes`; los plazos (`vence_en_ms`) se dan como lo que falta desde `ahoraMs`
// (el reloj de mundo de la sesión, en ms del contrato).
import { TipoEntidad } from './gen/bronzeage/v1/common_pb';
import { clave, type Almacen } from './almacen';

export interface MiembroDeGrupo {
  id: string;
  nombre: string;
  nivel: number;
  faccionNombre: string | null;
  /** Dónde está: dentro de una plaza, combatiendo, o en el mapa (ambos nulos). */
  plazaId: string | null;
  batallaId: string | null;
  /** Los que manda (su Séquito), en su orden de prioridad. `rango`: 1 a 5, 0 sin ficha. */
  mercenarios: { id: string; nombre: string; nivel: number; rango: number }[];
}

export interface SolicitudDeGrupo { id: string; nombre: string; nivel: number; faltaMs: number }

export interface GrupoVista {
  id: string;
  liderId: string;
  /** En orden de entrada. */
  miembros: MiembroDeGrupo[];
  /** Solo las ve el líder (el motor no las manda a los demás). */
  solicitudes: SolicitudDeGrupo[];
}

export interface InvitacionDeGrupo { grupoId: string; deId: string; deNombre: string; faltaMs: number }

export interface PersonaSocial { id: string; nombre: string }

export interface Social {
  grupo: GrupoVista | null;
  invitaciones: InvitacionDeGrupo[];
  amigos: PersonaSocial[];
  solicitudesRecibidas: PersonaSocial[];
  solicitudesEnviadas: PersonaSocial[];
  bloqueados: PersonaSocial[];
}

/** El estado social del héroe `heroeId`, o `null` si su `HEROE` aún no ha llegado. `ahoraMs`: `sesion.ahoraMundo()`. */
export function leerSocial(almacen: Almacen, heroeId: string, ahoraMs: number): Social | null {
  const cuerpo = almacen.ambitos.get(`HEROE:${heroeId}`)?.entidades.get(clave(TipoEntidad.HEROE, heroeId));
  if (cuerpo?.case !== 'heroe') return null;
  const h = cuerpo.value;
  const nombre = (id: string): string => almacen.nombresHeroes.get(id) ?? id;
  const persona = (id: string): PersonaSocial => ({ id, nombre: nombre(id) });
  const faltan = (vence: bigint): number => Math.max(0, Number(vence) - ahoraMs);

  let grupo: GrupoVista | null = null;
  if (h.grupoId) {
    const g = almacen.ambitos.get(`HEROE:${heroeId}`)?.entidades.get(clave(TipoEntidad.GRUPO, h.grupoId));
    if (g?.case === 'grupo') {
      grupo = {
        id: g.value.id,
        liderId: g.value.jefeId,
        miembros: g.value.miembros.map((m) => ({
          id: m.heroeId, nombre: m.nombre || nombre(m.heroeId), nivel: m.nivel, faccionNombre: m.faccionNombre ?? null, plazaId: m.plazaId ?? null, batallaId: m.batallaId ?? null,
          mercenarios: m.mercenarios.map((x) => ({ id: x.heroeId, nombre: x.nombre || nombre(x.heroeId), nivel: x.nivel, rango: x.rango })),
        })),
        solicitudes: g.value.solicitudes.map((s) => ({ id: s.heroeId, nombre: s.nombre || nombre(s.heroeId), nivel: s.nivel, faltaMs: faltan(s.venceEnMs) })),
      };
    }
  }
  return {
    grupo,
    invitaciones: h.invitacionesGrupo.map((i) => ({ grupoId: i.grupoId, deId: i.deHeroeId, deNombre: i.deNombre || nombre(i.deHeroeId), faltaMs: faltan(i.venceEnMs) })),
    amigos: h.amigos.map(persona),
    solicitudesRecibidas: h.solicitudesAmistadRecibidas.map(persona),
    solicitudesEnviadas: h.solicitudesAmistadEnviadas.map(persona),
    bloqueados: h.bloqueados.map(persona),
  };
}
