// El tablón de corcho de una plaza (ventana de Misiones) o de una Facción (ventana de Facción): lo de hoy, lo de la semana y, para quien lo elige, lo de la semana que viene. La lógica, en `tablonLogica.ts`.
import type { ProyeccionJugador } from '../apiCliente';
import type { MisionRecurrente } from '../tiposDominio';
import { textoEnTiempoReal } from './estadoCliente';
import { avance, banderin, htmlPremios } from './misionesPiezas';
import { nombreDeHeroe } from './nombres';
import type { Ejecutar } from './panelCarro';
import { acto, cinta, escapar, lacre, letrero } from './piezas';
import { CARGO_NOMBRE, eligesTu, estadoDeTablon, laTuya, MAX_ELEGIDAS, misCargos, premiosDeTablon, quienCobra, type DuenoTablon, type Duracion } from './tablonLogica';
import { alTocar, mandar, persona, type Pintado } from './ventanaPlaza';

/** Lo que se va eligiendo para la semana que viene; `null` si no se está eligiendo. */
let borrador: Record<Duracion, string[]> | null = null;
export const soltarTablon = (): void => { borrador = null; };

const APORTAN = 6;
/** Una hoja clavada. `tira`: las que nadie ha cogido, más pequeñas. */
function hoja(p: ProyeccionJugador, d: DuenoTablon, m: MisionRecurrente, tira: boolean): string {
  const x = m.definicion, grupal = x.tipo === 'grupal', estado = estadoDeTablon(p, m), acabada = m.hasta <= p.instante, mia = laTuya(p, m), ajena = x.cargo !== undefined && !misCargos(p, d).has(x.cargo);
  const llena = x.limiteSemanal > 0 && m.aceptadasSemana >= x.limiteSemanal, sello = estado === 'cumplida' ? lacre('Cumplida', 'a') : estado === 'reclamada' ? lacre('Cobrada', 'v') : estado === 'caducada' || acabada ? lacre('Se acabó') : '';
  const aportes = Object.entries(m.aportes).filter(([, n]) => n > 0).sort(([, a], [, b]) => b - a), quienes = !grupal ? (x.limiteSemanal && !tira ? `<small>${m.aceptadasSemana} de ${x.limiteSemanal} esta semana</small>` : '')
    : aportes.length ? `<div class="fa-ap">${aportes.slice(0, APORTAN).map(([id, n]) => `<span${letrero(nombreDeHeroe(p, id), [`Ha puesto ${n}.`])} tabindex="0">${persona(p, id, 34)}<b>${n}</b></span>`).join('')}${aportes.length > APORTAN ? `<small>y ${aportes.length - APORTAN} más</small>` : ''}</div>` : '<small>Entre todos. Nadie ha empezado.</small>';
  const cobra = grupal ? quienCobra(p, d.tipo, d.id) : '', titulo = x.titulo || x.id;
  const accion = estado === 'cumplida' ? (cobra ? `<small class="fa-mot">${cobra}</small>` : `<button type="button" class="vp-liso fa-si" data-tablon-cobra="${escapar(x.id)}">Recoger</button>`)
    : mia?.estado === 'en_curso' ? banderin(p, `tablon:${d.id}:${x.id}`, titulo)
    : grupal || mia || acabada ? '' : ajena ? `<small class="fa-mot">Solo el ${CARGO_NOMBRE[x.cargo!] ?? x.cargo}</small>` : llena ? '<small class="fa-mot">Cogida ya todas las veces de esta semana</small>' : `<button type="button" class="vp-liso fa-si" data-tablon-acepta="${escapar(x.id)}"${tira && x.limiteSemanal ? letrero(titulo, [`Van ${m.aceptadasSemana} de ${x.limiteSemanal} esta semana.`]) : ''}>Aceptarla</button>`;
  return `<div class="fa-mis${tira ? ' ms-tira' : ''}${estado === 'reclamada' || estado === 'caducada' || (acabada && estado !== 'cumplida') || ((ajena || llena) && !mia) ? ' fa-gris' : ''}"><i></i><h4>${escapar(titulo)}</h4><p${x.explicacion ? ` tabindex="0"${letrero(titulo, [x.explicacion])}` : ''}>${escapar(x.texto)}</p>
    ${avance(p, grupal ? m.condiciones : mia?.condiciones ?? [])}${quienes}${htmlPremios(p, premiosDeTablon(x, d))}${sello}${accion}</div>`;
}

/** El corcho de un día o de una semana: primero lo que has cogido o hacéis entre todos; lo libre, debajo y en tiras. */
function corcho(p: ProyeccionJugador, d: DuenoTablon, duracion: Duracion): string {
  const t = d.tablon, diaria = duracion === 'diaria', peso = (m: MisionRecurrente): number => ({ cumplida: 0, en_curso: 1, reclamada: 3, caducada: 3 })[estadoDeTablon(p, m) ?? 'en_curso'] + Number(m.hasta <= p.instante);
  const l = t.misiones.filter((m) => m.definicion.duracion === duracion).sort((a, b) => peso(a) - peso(b)), libre = (m: MisionRecurrente): boolean => m.definicion.tipo === 'individual' && !laTuya(p, m);
  const grandes = l.filter((m) => !libre(m)), tiras = l.filter(libre);
  return `<div class="fa-corcho"><h3>${diaria ? 'Hoy' : 'Esta semana'}<small>Cambian en ${textoEnTiempoReal((diaria ? t.renovacionDiaria : t.renovacionSemanal) - p.instante)}</small></h3>${l.length ? '' : '<p class="fa-nadie">Ninguna ahora.</p>'}${
    grandes.length ? `<div>${grandes.map((m) => hoja(p, d, m, false)).join('')}</div>` : ''}${tiras.length ? `<div class="ms-tiras">${tiras.map((m) => hoja(p, d, m, true)).join('')}</div>` : ''}</div>`;
}

function htmlElegir(p: ProyeccionJugador, { tablon: t }: DuenoTablon, b: Record<Duracion, string[]>): string {
  return `<p class="fa-pie">Elige hasta ${MAX_ELEGIDAS} para cada día y ${MAX_ELEGIDAS} para la semana. Empiezan en ${textoEnTiempoReal(t.renovacionSemanal - p.instante)}.${t.conEleccion ? '' : ' Si no eliges, salen las de la primera lista.'}</p>${(['diaria', 'semanal'] as const).map((q) => `${cinta(`${q === 'diaria' ? 'Cada día' : 'Para toda la semana'}: ${b[q].length} de ${MAX_ELEGIDAS}`)}<div class="fa-lista">${
    t.catalogo.filter((x) => x.duracion === q).map((x) => { const si = b[q].includes(x.id); return `<button type="button" data-tablon-marca="${q}:${escapar(x.id)}" aria-pressed="${si}"${!si && b[q].length >= MAX_ELEGIDAS ? ' disabled' : ''}><i></i><span><b>${escapar(x.titulo || x.id)}</b>${escapar(x.texto)}</span><em>${x.tipo === 'grupal' ? 'Entre todos' : x.cargo ? `Solo el ${CARGO_NOMBRE[x.cargo] ?? x.cargo}` : 'Cada uno'}</em></button>`; }).join('')}</div>`).join('')}`;
}

/** El tablón; `mas` (HTML) va debajo, salvo mientras se elige. */
export function pintarTablon(p: ProyeccionJugador, d: DuenoTablon, mas: string): Pintado {
  const elige = eligesTu(p, d);
  if (borrador && elige) return { html: htmlElegir(p, d, borrador), pie: `<div class="losa-pie">${acto('Dejarlo como estaba', 'data-tablon-elige="no"')}${acto('Guardar', 'data-tablon-elige="guarda"', { clase: 'fuerte' })}</div>` };
  return { html: `${corcho(p, d, 'diaria')}${corcho(p, d, 'semanal')}${elige && d.tablon.catalogo.length ? '<div class="bp-lin"><button type="button" class="vp-liso" data-tablon-elige="si">Elegir las de la semana que viene</button></div>' : ''}${mas}` };
}

export function cablearTablon(c: { cuerpo: HTMLElement; ejecutar: Ejecutar; repintar: () => void }, { id: duenoId, tablon: t }: DuenoTablon): void {
  alTocar(c.cuerpo, 'data-tablon-acepta', (misionId, b) => void mandar(c, b, 'aceptarMision', { duenoId, misionId }));
  alTocar(c.cuerpo, 'data-tablon-cobra', (misionId, b) => void mandar(c, b, 'reclamarRecompensa', { duenoId, misionId }));
  alTocar(c.cuerpo, 'data-tablon-marca', (x) => {
    const [q, id] = x.split(':') as [Duracion, string], l = borrador?.[q];
    if (!l) return;
    if (l.includes(id)) l.splice(l.indexOf(id), 1); else l.push(id);
    c.repintar();
  });
  alTocar(c.cuerpo, 'data-tablon-elige', async (que, b) => {
    if (que === 'guarda' && borrador && !await mandar(c, b, 'elegirTablon', { duenoId, diariasIds: borrador.diaria, semanalesIds: borrador.semanal })) return;
    borrador = que === 'si' ? { diaria: [...(t.conEleccion ? t.elegidasDiariasIds : t.diariasIds)], semanal: [...(t.conEleccion ? t.elegidasSemanalesIds : t.semanalesIds)] } : null;
    c.repintar();
  });
}
