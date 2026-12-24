// Tu base › Héroe: quién eres, tus atributos y sus puntos, tus cargos, dónde estás y dónde vives.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { dibujoA, dibujoEn } from '../dibujos/dibujos';
import type { AtributoHeroe, HeroeProyectado } from '../tiposDominio';
import { nombreCampamento, nombrePlaza, plaza, residencia, type ContextoBase, type PestanaDeBase } from './baseComun';
import { usar } from './baseEquipo';
import { ATRIBUTOS } from './casillaObjeto';
import { clasesDeHeroe, nombreDeClase, NOMBRE_DE_ATRIBUTO, textoDeArmaduras } from './clasesHeroe';
import { efectosDelHeroe, pintarEfectos, SOLO_JUGANDO } from './efectosHeroe';
import { miles } from './juegoVisual';
import { cifrasDe, horasDeMedalla, medallasDeHeroe, motivoDeLugar } from './objetosHeroe';
import { acto, cinta, cuantos, escapar, heroe, letrero } from './piezas';
import { progresoDeNivel } from './progresionHeroe';
import { nombreDePueblo } from './pueblos';
import { alTocar, fila, mandar, palanca } from './ventanaPlaza';

/** Minutos que le quedan de Herido a tu héroe (Doc 5.16.4), o `null` si está sano. */
export function minutosHerido(proyeccion: ProyeccionJugador): number | null {
  const hasta = proyeccion.heroe.heridoHasta;
  return hasta !== undefined && hasta > proyeccion.instante ? Math.ceil((hasta - proyeccion.instante) / 60_000) : null;
}

/** Los puntos de atributo que vas poniendo, aún sin confirmar. */
let reparto: Partial<Record<AtributoHeroe, number>> = {};
const puestos = (): number => Object.values(reparto).reduce((t, n) => t + (n ?? 0), 0);
let ajustando = false;

/** El Liderazgo de un nivel, como el motor (`Heroe::liderazgo_base`). */
function liderazgoDelNivel(nivel: number): number | null {
  const l = bloqueDeDatos<{ base: number; tope: number; nivelDelTope: number }>('LIDERAZGO');
  return l && l.base + Math.trunc(((l.tope - l.base) * (Math.min(nivel, l.nivelDelTope) - 1)) / (l.nivelDelTope - 1));
}

/** Lo que trae el nivel siguiente y, más adelante, la próxima habilidad. */
function loQueViene(h: HeroeProyectado): string {
  const r = bloqueDeDatos<{ nivelDeTope: number; habilidadesEnNivel: number[]; perksEnNivel: number[] }>('PROGRESION_HEROE');
  if (!r || h.nivel >= r.nivelDeTope) return '';
  const ahora = liderazgoDelNivel(h.nivel), luego = liderazgoDelNivel(h.nivel + 1), mas = ahora !== null && luego !== null ? luego - ahora : 0;
  const proxima = [...r.habilidadesEnNivel.map((n) => [n, 'habilidad'] as const), ...r.perksEnNivel.map((n) => [n, 'mejora'] as const)].filter(([n]) => n > h.nivel).sort(([a], [b]) => a - b)[0];
  return `<p class="bp-sig">${dibujoA('brote', 24)}<span>Al nivel ${h.nivel + 1}: <b>1 punto</b>${mas ? ` y <b>${mas} de Liderazgo</b>` : ''}.${proxima ? ` Al ${proxima[0]}, una ${proxima[1]} de batalla.` : ''}</span></p>`;
}

/** Lo que te estorba, con su cuenta, y la medalla que llevas o las que puedes usar aquí. */
function loQueTeAfecta(p: ProyeccionJugador): string {
  const l = efectosDelHeroe(p), puesta = l.find((x) => x.id === 'medalla'), tienes = p.heroe.medalla || motivoDeLugar(p) ? [] : medallasDeHeroe(p.heroe);
  return `<div class="bp-afe">${l.filter((x) => x.malo).map((x) => `<div class="bp-avi r" data-efecto="${x.id}">${dibujoEn(x.dibujo, 34)}<p><b>${x.nombre}.</b> ${x.texto}</p><b class="bp-que" data-queda></b></div>`).join('')}${
    puesta ? `<div class="bp-mdl" data-efecto="medalla">${dibujoEn(puesta.dibujo, 58)}<span><b>${puesta.nombre}</b><span class="bp-bar o" style="--l:var(--queda)"></span><small>Dura aún <span data-queda></span>. ${SOLO_JUGANDO}</small></span></div>` : ''}${
    tienes.length ? `<div class="bp-mdl bp-mdt"><span><b>Tus medallas</b><small>Más experiencia en cada batalla, durante ${horasDeMedalla()} de juego.</small></span><span class="bp-mds">${tienes.map(({ item, pct }) =>
      `<button type="button" data-medalla="${item.casillaInventario}" aria-label="Usar una medalla del ${pct} por ciento. Tienes ${item.cantidad}">${dibujoEn(`ob-${item.itemDefinitionId}`, 40)}<b>+${pct} %</b><i>${item.cantidad}</i></button>`).join('')}</span></div>` : ''}</div>`;
}

function atributos(h: HeroeProyectado): string {
  const puntos = h.puntosDeAtributoSinGastar;
  if (puestos() > puntos) reparto = {};
  const quedan = puntos - puestos();
  return `${cinta('Atributos')}${puntos ? `<p class="bp-gema"><i></i>${quedan ? `<span><b>${quedan}</b> ${quedan === 1 ? 'punto' : 'puntos'} por repartir</span>` : 'Todos puestos. Confirma abajo.'}</p>` : ''}
    <div class="bp-atrs">${ATRIBUTOS.map((a) => {
      const pones = reparto[a] ?? 0, tuyo = h.atributosBase[a] + pones, equipo = Object.values(h.equipamiento).reduce((t, x) => t + (x ? cifrasDe(x).atributos?.[a] ?? 0 : 0), 0), nombre = NOMBRE_DE_ATRIBUTO[a];
      return `<div class="bp-atr${pones ? ' bp-va' : ''}"${letrero(nombre, [`${tuyo} ${tuyo === 1 ? 'tuyo' : 'tuyos'} y ${equipo} de lo que llevas puesto`])} tabindex="0">${dibujoA(a, 40)}<b>${tuyo + equipo}</b><span>${nombre}</span><small>${equipo ? `+${equipo} equipo` : 'sin equipo'}</small>${
        puntos ? `<span class="bp-mm"><button type="button" data-atr-menos="${a}" aria-label="Quitar un punto de ${nombre}"${pones ? '' : ' disabled'}>−</button><em>${pones || ''}</em><button type="button" data-atr-mas="${a}" aria-label="Poner un punto en ${nombre}"${quedan ? '' : ' disabled'}>+</button></span>` : ''}</div>`;
    }).join('')}</div>`;
}

const CARGO: Record<string, [string, string]> = {
  rey: ['corona', 'Rey'], embajador: ['c-embajador', 'Embajador'], gobernador: ['c-gobernador', 'Gobernador'], maestroObras: ['c-maestroObras', 'Maestro de Obras'],
  maestroCaravanas: ['c-maestroCaravanas', 'Maestro de Caravanas'], tesorero: ['c-tesorero', 'Tesorero'], general: ['c-general', 'General'],
};
/** Tus cargos (`rey`, `embajador`, `gobernador@as-3`…): cada uno lleva a lo que manda. */
function cargos(p: ProyeccionJugador): string {
  const mios = p.facciones.find((f) => f.id === p.faccionId)?.miembros?.find((m) => m.heroeId === p.heroeId)?.cargos ?? [];
  return mios.length ? `${cinta('Tus cargos')}<div class="bp-cargos">${mios.map((c) => {
    const [clave, sitio] = c.split('@') as [string, string?], [id, nombre] = CARGO[clave] ?? ['corona', clave];
    return `<button type="button" data-cargo="${escapar(c)}"><span class="bp-sel">${dibujoA(id, 40)}</span><span><b>${escapar(nombre)}</b>${sitio ? `de ${escapar(nombrePlaza(p, sitio))}` : 'de tu Facción'}</span></button>`;
  }).join('')}</div>` : '';
}

/** Dónde está el héroe: su dibujo y cómo se dice. */
function estas(p: ProyeccionJugador): [string, string] {
  const u = p.heroe.ubicacion;
  switch (u.tipo) {
    case 'asentamiento': return ['ciudad1', `Estás en ${nombrePlaza(p, u.asentamientoId)}`];
    case 'mercenarios': return ['mercenarios', `Estás en ${nombreCampamento(p, u.campamentoId)}`];
    case 'pueblo': { const x = p.pueblos?.find((q) => q.id === u.puebloId); return ['o-pueblo', `Estás en ${x ? nombreDePueblo(x) : 'un pueblo'}`]; }
    case 'avanzada': { const x = p.avanzadas?.find((q) => q.id === u.avanzadaId); return ['o-avanzada', `Estás en una avanzada${x ? ` de ${nombrePlaza(p, x.madreId)}` : ''}`]; }
    case 'cerco': return ['cerco', 'Estás en el campamento del cerco'];
    case 'caravana': return ['caravana', 'Vas con una caravana'];
    default: return ['columna', 'Vas en tu columna'];
  }
}

function donde({ proyeccion: p, irA }: ContextoBase): string {
  const [id, texto] = estas(p), r = residencia(p);
  return `${cinta('Dónde')}${fila(dibujoA(id, 44), texto, '')}
    ${fila(dibujoA('hogar', 44), r ? `Vives en ${r.nombre}` : 'No vives en ningún sitio', r ? 'Aquí se guardan tu tropa y tus cosas.' : 'Puedes hacer tu base en una ciudad de tu Facción.')}
    <div class="bp-lin">${r?.posicion ? '<button type="button" class="vp-liso" data-casa-mapa>Verla en el mapa</button>' : ''}${irA('base') ? '<button type="button" class="vp-liso" data-ir="base">Cambiar de residencia</button>' : ''}</div>`;
}

export const PESTANA_HEROE: PestanaDeBase = {
  pintar: (c) => {
    const { proyeccion: p, repintar, ajustes } = c, h = p.heroe, clase = clasesDeHeroe(repintar)?.find((c) => c.id === h.classDefinitionId), herido = minutosHerido(p), x = progresoDeNivel(h, repintar), faccion = p.facciones.find((f) => f.id === p.faccionId);
    return {
      html: `<div class="bp-yo"><div class="bp-podio${herido === null ? '' : ' bp-mal'}">${heroe(h.classDefinitionId, 160, 'y')}<span class="vp-medalla"${letrero(`Nivel ${h.nivel}`)}>${h.nivel}</span>${herido === null ? '' : '<span class="bp-herida">Herido</span>'}</div>
          <div class="bp-quien"><h3>${escapar(h.displayName)}</h3><p>${escapar(nombreDeClase(h.classDefinitionId))}${clase ? `, armadura ${textoDeArmaduras(clase)}` : ''}${faccion ? `. ${escapar(faccion.nombre)}` : ''}</p>
            <div class="bp-xp">${x ? `<span class="bp-cta" role="img" aria-label="${x.pct} por ciento">${Array.from({ length: 10 }, (_, i) => `<i${i < Math.round(x.pct / 10) ? ' class="ll"' : ''}></i>`).join('')}</span><small>${Math.floor(x.lleva)} de ${x.pide} para el nivel ${h.nivel + 1}</small>` : `<small>Faltan ${Math.ceil(h.experienciaHaciaSiguienteNivel)} para el nivel ${h.nivel + 1}</small>`}</div>
            <div class="bp-dos"><span${letrero('Liderazgo', ['Cuánta tropa puedes llevar contigo. Sube con el nivel.'])} tabindex="0">${dibujoA('corona', 28)}<b>${h.liderazgoBase}</b>Liderazgo</span><span${letrero('Monedas', ['Las ganas combatiendo y pagan contratos de mercenario y equipo. 100 monedas valen 1 de oro.'])} tabindex="0">${dibujoA('moneda', 28)}<b>${miles(h.monedas)}</b>Monedas</span></div>
            ${loQueViene(h)}</div></div>
        ${loQueTeAfecta(p)}
        ${atributos(h)}${cargos(p)}${donde(c)}
        <div class="bp-lin bp-pie"><button type="button" class="vp-liso" data-cronica>Crónica</button><button type="button" class="vp-liso" data-ajustes>Ajustes</button><button type="button" class="vp-liso" data-cerrar-sesion>Cerrar sesión</button></div>`,
      pie: puestos() ? `<div class="losa-pie">${acto('Deshacer', 'data-atr-deshacer')}${acto(h.puntosDeAtributoSinGastar > puestos() ? `Confirmar, ${cuantos(puestos(), 'punto')}` : 'Confirmar', 'data-atr-confirmar', { clase: 'fuerte' })}</div>` : undefined,
      ficha: ajustando ? `<h4 class="bp-h4">Ajustes</h4><div class="bp-aju">${ajustes.map((a, i) => (a.encendido === undefined ? `<button type="button" class="vp-liso" data-ajuste="${i}">${escapar(a.nombre)}</button>` : `<div class="bp-int"><span>${escapar(a.nombre)}</span>${palanca(a.encendido, a.nombre, `data-ajuste="${i}"`)}</div>`)).join('')}</div>` : undefined,
    };
  },
  cablear: (c) => {
    const { cuerpo, proyeccion: p, repintar } = c;
    pintarEfectos();
    alTocar(cuerpo, 'data-medalla', (casilla, b) => void usar(c, b, p.heroe.inventario.find((x) => x.casillaInventario === Number(casilla))!));
    const poner = (a: AtributoHeroe, n: number): void => { reparto[a] = Math.max(0, (reparto[a] ?? 0) + n); repintar(); };
    alTocar(cuerpo, 'data-atr-mas', (a) => poner(a as AtributoHeroe, 1));
    alTocar(cuerpo, 'data-atr-menos', (a) => poner(a as AtributoHeroe, -1));
    alTocar(cuerpo, 'data-atr-deshacer', () => { reparto = {}; repintar(); });
    alTocar(cuerpo, 'data-atr-confirmar', async (_v, b) => {
      const manda = Object.fromEntries(Object.entries(reparto).filter(([, n]) => n));
      if (await mandar(c, b, 'repartirPuntos', { atributos: manda })) { reparto = {}; repintar(); }
    });
    alTocar(cuerpo, 'data-cargo', (cargo) => irAlCargo(c, cargo));
    alTocar(cuerpo, 'data-casa-mapa', () => c.verEnMapa(residencia(p)!.posicion!));
    alTocar(cuerpo, 'data-cronica', c.abrirCronica);
    alTocar(cuerpo, 'data-ajustes', () => { ajustando = !ajustando; repintar(); });
    alTocar(cuerpo, 'data-ficha-x', () => { ajustando = false; repintar(); });
    alTocar(cuerpo, 'data-ajuste', (i) => { c.ajustes[Number(i)]!.hacer(); });
    alTocar(cuerpo, 'data-cerrar-sesion', c.cerrarSesion);
  },
  soltar: () => { reparto = {}; ajustando = false; },
};

function irAlCargo(c: ContextoBase, cargo: string): void {
  const [clave, sitio] = cargo.split('@');
  if (!sitio) return c.abrirFaccion(clave === 'embajador' ? 'diplomacia' : 'gente');
  const aqui = c.proyeccion.asentamientos[0]?.id === sitio ? c.irA('gobierno') : null, punto = plaza(c.proyeccion, sitio)?.posicion;
  if (aqui) aqui();
  else if (punto) c.verEnMapa(punto);
}

