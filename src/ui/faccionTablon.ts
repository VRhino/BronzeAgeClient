// Facción › Tablón: las misiones de hoy y de la semana (las de cada uno se aceptan; las de todos las cobra el Rey), las hazañas del reino y, para el Rey, elegir lo de la semana que viene.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA, figura } from '../dibujos/dibujos';
import type { CondicionRecurrente, Mision, MisionRecurrente, Tablon } from '../tiposDominio';
import { barra, dibujoDeObjeto } from './casillaObjeto';
import { textoEnTiempoReal } from './estadoCliente';
import { abre, dibujoDeTrato, escudo, vista, type PestanaDeFaccion } from './faccionComun';
import { miFaccion, soyRey } from './faccionLogica';
import { cablearMisiones, nombreDeContador, seguimientoDe, textoDeMision } from './misiones';
import { nombreDeHeroe } from './nombres';
import { acto, cinta, escapar, lacre, letrero } from './piezas';
import { premiosDeMision, type Premio } from './recompensasMision';
import { CARGO_NOMBRE, MAX_ELEGIDAS, misCargos, premios, type DuenoTablon } from './tablon';
import { alTocar, mandar, nada, persona } from './ventanaPlaza';

type Duracion = 'diaria' | 'semanal';
/** Lo que el Rey va eligiendo para la semana que viene; `null` si no está eligiendo. */
let borrador: Record<Duracion, string[]> | null = null;

const dueno = (p: ProyeccionJugador, tablon: Tablon): DuenoTablon => ({ tipo: 'faccion', id: p.faccionId!, tablon });
const estadoDe = (p: ProyeccionJugador, m: MisionRecurrente): MisionRecurrente['estado'] => (m.definicion.tipo === 'grupal' ? m.estado : m.aceptaciones.find((a) => a.heroeId === p.heroeId)?.estado);
/** Lo que tu héroe puede cobrar ya: lo suyo del tablón y, si es Rey, lo de todos y las hazañas. */
export const porCobrar = (p: ProyeccionJugador): string[] => [
  ...(miFaccion(p)?.tablon?.misiones ?? []).filter((m) => estadoDe(p, m) === 'cumplida' && (m.definicion.tipo === 'individual' || soyRey(p))).map((m) => m.definicion.titulo),
  ...(soyRey(p) ? (p.misiones?.faccion ?? []).filter((m) => m.estado === 'cumplida').map((m) => textoDeMision(m.id, m).titulo) : []),
];
export const tablonPide = (p: ProyeccionJugador): number => porCobrar(p).length;

function dibujoDePremio(p: ProyeccionJugador, x: Premio, alto: number): string {
  return x.tipo === 'objeto' ? dibujoDeObjeto(x.clave!, alto) : x.tipo === 'tropa' ? figura(`t-${x.clave}`, alto + 8) : x.tipo === 'recurso' ? dibujoA(`r-${x.clave}`, alto) : x.tipo === 'oro' ? dibujoA('r-oro', alto) : escudo(p, p.faccionId!, alto);
}
const htmlPremios = (p: ProyeccionJugador, l: Premio[]): string => `<span class="fa-pre">${l.map((x) => `<span${letrero(`${x.cifra} ${x.nombre}`, [`${x.destino}.`])} tabindex="0">${dibujoDePremio(p, x, 24)}<b>+${escapar(x.cifra)}</b></span>`).join('')}</span>`;

const avance = (cs: CondicionRecurrente[]): string => cs.map((c) => `<span class="fa-av">${barra(c.avance / Math.max(1, c.umbral), c.avance >= c.umbral ? '' : 'o')}<b${letrero(nombreDeContador(c.contador))}>${Math.min(c.avance, c.umbral)} de ${c.umbral}</b></span>`).join('');

const APORTAN = 6;
function mision(p: ProyeccionJugador, d: DuenoTablon, m: MisionRecurrente): string {
  const x = m.definicion, grupal = x.tipo === 'grupal', estado = estadoDe(p, m), acabada = m.hasta <= p.instante, mia = m.aceptaciones.find((a) => a.heroeId === p.heroeId), ajena = x.cargo !== undefined && !misCargos(p, d).has(x.cargo);
  const llena = x.limiteSemanal > 0 && m.aceptadasSemana >= x.limiteSemanal, sello = estado === 'cumplida' ? lacre('Cumplida', 'a') : estado === 'reclamada' ? lacre('Cobrada', 'v') : estado === 'caducada' || acabada ? lacre('Se acabó') : '';
  const aportes = Object.entries(m.aportes).filter(([, n]) => n > 0).sort(([, a], [, b]) => b - a), quienes = !grupal ? (x.limiteSemanal ? `<small>${m.aceptadasSemana} de ${x.limiteSemanal} esta semana</small>` : '')
    : aportes.length ? `<div class="fa-ap">${aportes.slice(0, APORTAN).map(([id, n]) => `<span${letrero(nombreDeHeroe(p, id), [`Ha puesto ${n}.`])} tabindex="0">${persona(p, id, 34)}<b>${n}</b></span>`).join('')}${aportes.length > APORTAN ? `<small>y ${aportes.length - APORTAN} más</small>` : ''}</div>` : `<small>Entre todos.${m.condiciones.some((c) => c.avance > 0) ? '' : ' Nadie ha empezado.'}</small>`;
  const accion = estado === 'cumplida' ? (!grupal || soyRey(p) ? `<button type="button" class="vp-liso fa-si" data-fa-cobra="${escapar(x.id)}">Cobrar</button>` : '<small class="fa-mot">La cobra el Rey</small>')
    : grupal || mia || acabada ? '' : ajena ? `<small class="fa-mot">Solo el ${CARGO_NOMBRE[x.cargo!] ?? x.cargo}</small>` : llena ? '<small class="fa-mot">No quedan esta semana</small>' : `<button type="button" class="vp-liso fa-si" data-fa-acepta="${escapar(x.id)}">Aceptarla</button>`;
  return `<div class="fa-mis${estado === 'reclamada' || estado === 'caducada' || (acabada && estado !== 'cumplida') || (ajena && !mia) ? ' fa-gris' : ''}"><i></i><h4>${escapar(x.titulo || x.id)}</h4><p${x.explicacion ? ` tabindex="0"${letrero(x.titulo || x.id, [x.explicacion])}` : ''}>${escapar(x.texto)}</p>
    ${avance(grupal ? m.condiciones : mia?.condiciones ?? [])}${quienes}${htmlPremios(p, premios(x, d))}${sello}${accion}</div>`;
}

function corcho(p: ProyeccionJugador, d: DuenoTablon, duracion: Duracion): string {
  const t = d.tablon, diaria = duracion === 'diaria', l = t.misiones.filter((m) => m.definicion.duracion === duracion).sort((a, b) => Number(a.hasta <= p.instante) - Number(b.hasta <= p.instante));
  return `<div class="fa-corcho"><h3>${diaria ? 'Hoy' : 'Esta semana'}<small>Cambian en ${textoEnTiempoReal((diaria ? t.renovacionDiaria : t.renovacionSemanal) - p.instante)}</small></h3><div>${l.map((m) => mision(p, d, m)).join('') || '<p class="fa-nadie">Ninguna ahora.</p>'}</div></div>`;
}

function htmlElegir(p: ProyeccionJugador, d: DuenoTablon, b: Record<Duracion, string[]>): string {
  const t = d.tablon;
  return `<p class="fa-pie">Elige hasta ${MAX_ELEGIDAS} para cada día y ${MAX_ELEGIDAS} para la semana. Empiezan en ${textoEnTiempoReal(t.renovacionSemanal - p.instante)}.${t.conEleccion ? '' : ' Si no eliges, salen las de la primera lista.'}</p>${(['diaria', 'semanal'] as const).map((q) => `${cinta(`${q === 'diaria' ? 'Cada día' : 'Para toda la semana'}: ${b[q].length} de ${MAX_ELEGIDAS}`)}<div class="fa-lista">${
    t.catalogo.filter((x) => x.duracion === q).map((x) => { const si = b[q].includes(x.id); return `<button type="button" data-fa-marca="${q}:${escapar(x.id)}" aria-pressed="${si}"${!si && b[q].length >= MAX_ELEGIDAS ? ' disabled' : ''}><i></i><span><b>${escapar(x.titulo || x.id)}</b>${escapar(x.texto)}</span><em>${x.tipo === 'grupal' ? 'Entre todos' : x.cargo ? `Solo el ${CARGO_NOMBRE[x.cargo] ?? x.cargo}` : 'Cada uno'}</em></button>`; }).join('')}</div>`).join('')}`;
}

// ---------------------------------------------------------------- las hazañas

const HAZANA: Record<string, string> = { F1: 'ciudad1', F2: 'c-embajador', F3: 'ciudad2', F4: 'ciudad4', F5: 'lira', F6: 'misiones', F7: 'mercado', F8: 'caravana', F10: 'bandidos2', F11: 'batalla', F12: 'aedas' };
const dibujoDeHazana = (p: ProyeccionJugador, id: string, alto: number): string => (id === 'F9' ? dibujoDeTrato(p, 'alianza', '', alto) : dibujoA(HAZANA[id] ?? 'laurel', alto));
const ORDEN: Mision['estado'][] = ['cumplida', 'activa', 'reclamada'];
const hazanas = (p: ProyeccionJugador): Mision[] => [...(p.misiones?.faccion ?? [])].sort((a, b) => ORDEN.indexOf(a.estado) - ORDEN.indexOf(b.estado));
const premiosDeHazana = (m: Mision): Premio[] => premiosDeMision({ xp: m.recompensaExperiencia }, m.recompensas, 'faccion');
const CLASE: Record<Mision['estado'], string> = { cumplida: 'hecha', activa: 'curso', reclamada: 'cobrada' };

function htmlHazanas(p: ProyeccionJugador): string {
  const l = hazanas(p);
  return l.length ? `${cinta('Hazañas del reino')}<div class="fa-haz">${l.map((m) => {
    const s = seguimientoDe(p, 'faccion', m.id), c = m.condiciones[0];
    return `<button type="button" class="e-${CLASE[m.estado]}" ${abre(`h/${m.id}`)}><span>${dibujoDeHazana(p, m.id, 40)}</span><b>${escapar(textoDeMision(m.id, m).titulo)}</b>${m.estado === 'reclamada' ? '<i></i>' : `<small>${m.estado === 'cumplida' ? 'Cumplida' : c ? `${Math.min(c.avance, c.umbral)} de ${c.umbral}` : ''}${s.seguida ? ', la sigues' : ''}</small>`}${s.nueva && m.estado !== 'reclamada' ? '<em>Nueva</em>' : ''}</button>`;
  }).join('')}</div>` : '';
}
function fichaDeHazana(p: ProyeccionJugador, m: Mision): string {
  const t = textoDeMision(m.id, m), s = seguimientoDe(p, 'faccion', m.id);
  return `<div class="bp-fc">${dibujoDeHazana(p, m.id, 72)}<span><b>${escapar(t.titulo)}</b><small>${escapar(t.texto)}</small>${t.explicacion ? `<small>${escapar(t.explicacion)}</small>` : ''}</span></div>
    <div class="fa-cond">${m.condiciones.map((c) => `<div>${barra(c.avance / Math.max(1, c.umbral), c.avance >= c.umbral ? '' : 'o')}<small><b>${Math.min(c.avance, c.umbral)}</b> de ${c.umbral} ${escapar(nombreDeContador(c.contador))}</small></div>`).join('')}${htmlPremios(p, premiosDeHazana(m))}</div>
    <div class="bp-act">${m.estado === 'reclamada' ? '<span class="bp-si">Hecha y cobrada</span>' : `<button type="button" class="vp-liso" data-mision-seguir="faccion:${escapar(m.id)}"${s.lleno ? ' disabled' : ''}>${s.seguida ? 'Dejar de seguirla' : s.lleno ? 'Ya sigues tres' : 'Seguirla en pantalla'}</button>`}${m.estado !== 'cumplida' ? '' : soyRey(p) ? acto('Cobrar', `data-mision-reclamar="${escapar(m.id)}" data-dueno="faccion"`, { clase: 'fuerte' }) : '<span class="fa-mot">La cobra el Rey.</span>'}</div>`;
}

export const PESTANA_TABLON: PestanaDeFaccion = {
  pintar: (p) => {
    const tablon = miFaccion(p)?.tablon, m = p.misiones?.faccion.find((x) => vista.sel === `h/${x.id}`);
    if (!tablon) return { html: htmlHazanas(p) || nada('misiones', 'Un momento', 'Está llegando el tablón.') };
    const d = dueno(p, tablon);
    if (borrador && soyRey(p)) return { html: htmlElegir(p, d, borrador), pie: `<div class="losa-pie">${acto('Dejarlo como estaba', 'data-fa-elige="no"')}${acto('Guardar', 'data-fa-elige="guarda"', { clase: 'fuerte' })}</div>` };
    return {
      html: `<div data-dueno="faccion">${corcho(p, d, 'diaria')}${corcho(p, d, 'semanal')}${soyRey(p) && tablon.catalogo.length ? '<div class="bp-lin"><button type="button" class="vp-liso" data-fa-elige="si">Elegir las de la semana que viene</button></div>' : ''}${htmlHazanas(p)}</div>`,
      ficha: m && fichaDeHazana(p, m),
    };
  },
  cablear: (c) => {
    const { cuerpo, proyeccion: p } = c, duenoId = p.faccionId, t = miFaccion(p)?.tablon;
    cablearMisiones(cuerpo, p, c.ejecutar, c.repintar);
    alTocar(cuerpo, 'data-fa-acepta', (misionId, b) => void mandar(c, b, 'aceptarMision', { duenoId, misionId }));
    alTocar(cuerpo, 'data-fa-cobra', (misionId, b) => void mandar(c, b, 'reclamarRecompensa', { duenoId, misionId }));
    alTocar(cuerpo, 'data-fa-marca', (x) => {
      const [q, id] = x.split(':') as [Duracion, string], l = borrador?.[q];
      if (!l) return;
      if (l.includes(id)) l.splice(l.indexOf(id), 1); else l.push(id);
      c.repintar();
    });
    alTocar(cuerpo, 'data-fa-elige', async (que, b) => {
      if (que === 'guarda' && borrador && !await mandar(c, b, 'elegirTablon', { duenoId, diariasIds: borrador.diaria, semanalesIds: borrador.semanal })) return;
      borrador = que === 'si' && t ? { diaria: [...(t.conEleccion ? t.elegidasDiariasIds : t.diariasIds)], semanal: [...(t.conEleccion ? t.elegidasSemanalesIds : t.semanalesIds)] } : null;
      c.repintar();
    });
  },
  soltar: () => { borrador = null; },
};
