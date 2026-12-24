// Facción › Gente: las sillas del Rey y del Embajador, la puerta (`faccionPuerta.ts`), los Reclutas por ascender, los ejércitos que están fuera y todos los ciudadanos, los que más han hecho delante.
import { bloqueDeDatos, horasDeEnfriamientoDeIngresoEnFaccion, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { Ejercito, Faccion } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { nombreCampamento } from './baseComun';
import { barra } from './casillaObjeto';
import { confirmar } from './dialogo';
import { cablearPanelEjercito, ejercitosDeLaFaccion, miColumna, MINIMO_FORMACION, motivoParaUnirse } from './ejercitos';
import { textoEnTiempoReal } from './estadoCliente';
import { abre, chapa, enCrudo, lista, verMas, vista, type PestanaDeFaccion } from './faccionComun';
import { acojo, mandoEnRecluta, miFaccion, plazasConocidas, puedeTenerCargo, soyRey, type Miembro } from './faccionLogica';
import { cablearPuerta, htmlPuerta, olvidarPuerta } from './faccionPuerta';
import { nombreDeHeroe } from './nombres';
import { CARGOS } from './panelGobierno';
import { cinta, cuantos, escapar, lacre } from './piezas';
import { alTocar, FLECHA, mandar, nombre, persona } from './ventanaPlaza';

const DE_ENTRADA = 10;
/** Si se enseña a todos o solo a los que más han hecho. */
let todos = false, todosReclutas = false;

/** Los ciudadanos, por lo que han hecho; `soloElegibles`: los que pueden tener cargo. */
export const porMeritos = (f: Faccion, soloElegibles = false): Miembro[] => (f.miembros ?? []).filter((m) => !soloElegibles || puedeTenerCargo(m)).sort((a, b) => b.participacion - a.participacion);
export const gentePide = (p: ProyeccionJugador): number => (acojo(p) ? miFaccion(p)?.solicitudes?.length ?? 0 : 0);

function viveEn(p: ProyeccionJugador, id?: string): string {
  if (!id) return 'Sin casa';
  if (id.startsWith('camp-')) return `Vive en ${p.campamentosMercenarios.some((c) => c.id === id) ? nombreCampamento(p, id) : 'un campamento'}`;
  return `Vive en ${plazasConocidas(p).find((x) => x.id === id)?.nombre || id}`;
}
/** Los cargos de un ciudadano con su plaza («Gobernador de Ugarit»). */
const cargosDeMiembro = (p: ProyeccionJugador, m: Miembro): string[] => m.cargos.map((c) => {
  const [cargo, donde] = c.split('@'), que = cargo === 'rey' ? 'Rey' : cargo === 'embajador' ? 'Embajador' : CARGOS[cargo as keyof typeof CARGOS]?.nombre ?? cargo!;
  return donde ? `${que} de ${plazasConocidas(p).find((x) => x.id === donde)?.nombre || donde}` : que;
});

const CARGO = { rey: { nombre: 'Rey', dibujo: 'corona', orden: 'asignarRey' }, embajador: { nombre: 'Embajador', dibujo: 'c-embajador', orden: 'asignarEmbajador' } } as const;
type CargoDeFaccion = keyof typeof CARGO;

function silla(p: ProyeccionJugador, cargo: CargoDeFaccion): string {
  const f = miFaccion(p)!, id = cargo === 'rey' ? f.reyId : f.embajadorId, D = CARGO[cargo];
  const falta = cargo === 'rey' && f.relevoReyEn !== undefined ? f.relevoReyEn - p.instante : Infinity;
  return `<div class="fa-silla${cargo === 'rey' ? ' fa-gran' : ''}">${id ? persona(p, id, 92) : `<span class="fa-nadie2">${dibujoA('casco', 40)}</span>`}<span><small>${dibujoA(D.dibujo, 24)}${D.nombre}</small><b>${id ? nombre(p, id) : 'Sin designar'}</b>${
    soyRey(p) && elegibles(p, cargo).length ? `<button type="button" class="vp-liso" ${abre(`n/${cargo}`)}>${cargo === 'rey' ? 'Ceder el trono' : id ? 'Cambiar' : 'Nombrar'}</button>` : ''}${falta < avisoDeRelevo() ? `<em>Lleva días fuera. Si no vuelve en ${textoEnTiempoReal(Math.max(0, falta))}, el trono pasa a otro.</em>` : ''}</span></div>`;
}
/** Cuánto antes de perder el trono se avisa de que el Rey no aparece: lo que tarda en perder sus cargos un Gobernador. */
const avisoDeRelevo = (): number => (bloqueDeDatos<{ relevoCargosHoras?: number }>('CIUDADANIA')?.relevoCargosHoras ?? 120) * 3_600_000;
/** A quién se puede dar ese cargo: a un ciudadano que no sea mercenario ni Recluta ni lo tenga ya. */
const elegibles = (p: ProyeccionJugador, cargo: CargoDeFaccion): Miembro[] => { const f = miFaccion(p)!; return porMeritos(f, true).filter((m) => m.heroeId !== (cargo === 'rey' ? f.reyId : f.embajadorId)); };

const UNION = { aceptar: ['Entra quien quiera', 'abierto'], preguntar: ['Lo decide su Líder en 10 s', 'lider'], rechazar: ['No admite a nadie', 'cerrado'] } as const;
const ESTADO: Record<Ejercito['estado'], string> = { marchando: 'En marcha', estacionado: 'Acampado', regresando: 'De vuelta' };

function ejercito(p: ProyeccionJugador, c: Ejercito): string {
  const mi = miColumna(p), mio = mi?.id === c.id, politica = c.politicaDeUnion ?? 'rechazar', motivo = motivoParaUnirse(p, c), lejos = mi && !mio ? Math.round(Math.hypot(mi.posicionActual.x - c.posicionActual.x, mi.posicionActual.y - c.posicionActual.y)) : 0;
  const unirse = mio ? '<span class="bp-si">Ya vas con ellos</span>' : politica === 'rechazar' ? '' : motivo ? `<small>${escapar(motivo)}</small>` : `<button type="button" class="vp-liso fa-une" data-unirse-ejercito="${escapar(c.id)}">${politica === 'preguntar' ? 'Pedir unirme' : 'Unirme'}</button>`;
  const van = [...c.participantes].sort((a, b) => Number(b.heroeId === c.liderId) - Number(a.heroeId === c.liderId));
  return `<div class="fa-ej"><span class="fa-hs">${van.slice(0, 4).map((x) => persona(p, x.heroeId, 58)).join('')}</span><span class="fa-ejt"><b>${c.formacion ? 'Se forma el ejército' : 'Ejército'} de ${c.liderId ? nombre(p, c.liderId) : 'nadie'}</b>
      <small>${cuantos(van.length, 'héroe')}${c.formacion ? `; hacen falta ${MINIMO_FORMACION} en ${textoEnTiempoReal(c.formacion.expiraEn - p.instante)}` : ''}${lejos ? `, a ${lejos} de ti` : ''}.</small><em class="fa-u-${UNION[politica][1]}">${UNION[politica][0]}</em></span>
    ${lacre(c.formacion ? 'Se forma' : ESTADO[c.estado], c.formacion ? 'a' : 'v')}<span class="fa-ejb">${c.dentroDe ? '' : `<button type="button" class="vp-liso" data-fa-mapa="${c.posicionActual.x},${c.posicionActual.y}">Ver en el mapa</button>`}${unirse}</span></div>`;
}

/** El muñeco de un ciudadano; un Recluta, aún sin los colores. */
const muneco = (p: ProyeccionJugador, m: Miembro, alto: number): string => (m.rango === 'recluta' ? enCrudo(persona(p, m.heroeId, alto)) : persona(p, m.heroeId, alto));

function ciudadano(p: ProyeccionJugador, m: Miembro, i: number, max: number): string {
  const yo = m.heroeId === p.heroeId, cargos = cargosDeMiembro(p, m);
  const dentro = `<i>${i + 1}</i>${muneco(p, m, 44)}<span><b>${nombre(p, m.heroeId)}${yo ? ' (tú)' : ''}</b><small>${m.marca ? chapa('Mercenario', '#8a6a1a') : m.rango === 'recluta' ? chapa('Recluta', '#8c7350') : ''}${escapar(cargos.length ? lista(cargos) : viveEn(p, m.residenciaId))}</small></span><span class="fa-pts">${barra(m.participacion / max, 'o')}<b>${m.participacion}</b></span>`;
  return soyRey(p) && !m.marca && !yo ? `<button type="button" class="fa-gen" ${abre(`p/${m.heroeId}`)}>${dentro}</button>` : `<div class="fa-gen${yo ? ' fa-yo' : ''}">${dentro}</div>`;
}

function pintar(p: ProyeccionJugador): string {
  const f = miFaccion(p)!, mi = miColumna(p), fuera = [...(mi && (mi.tipo === 'ejercito' || mi.formacion) ? [mi] : []), ...ejercitosDeLaFaccion(p)], l = porMeritos(f), max = l[0]?.participacion || 1, tope = f.capacidad?.miembrosMaximo, reclutas = l.filter((m) => mandoEnRecluta(p, m)), demas = l.filter((m) => !reclutas.includes(m));
  return `<div class="fa-sillas">${silla(p, 'rey')}${silla(p, 'embajador')}</div>${cinta('Vuestra puerta')}${htmlPuerta(p)}
    ${reclutas.length ? `${cinta(`${cuantos(reclutas.length, 'Recluta')} por ascender`)}<div class="fa-recs">${(todosReclutas ? reclutas : reclutas.slice(0, DE_ENTRADA)).map((m) => `<button type="button" ${abre(`p/${m.heroeId}`)}>${muneco(p, m, 62)}<b>${nombre(p, m.heroeId)}</b><small>${escapar(viveEn(p, m.residenciaId))}</small><small>${cuantos(m.participacion, 'punto')}</small></button>`).join('')}</div>${verMas(reclutas.length, DE_ENTRADA, todosReclutas, 'data-fa-reclutas')}` : ''}
    ${cinta('En campaña')}${fuera.length ? `<div class="fa-ejs">${fuera.map((c) => ejercito(p, c)).join('')}</div>` : '<p class="fa-nadie">Ningún ejército de la Facción está fuera.</p>'}
    <div class="fa-abre">${dibujoA('puerta', 40)}<span><b>${f.admiteOtrasEnAtaques ? 'Cualquiera puede unirse a vuestros ataques' : 'Solo los vuestros y sus amigos se unen a vuestros ataques'}</b>${soyRey(p) ? '' : 'Lo decide el Rey.'}</span>${soyRey(p) ? `<button type="button" class="vp-liso" data-fa-admite="${f.admiteOtrasEnAtaques ? 'no' : 'si'}">${f.admiteOtrasEnAtaques ? 'Cerrarlos' : 'Abrirlos'}</button>` : ''}</div>
    ${cinta(`${cuantos(l.length, 'ciudadano')}${tope ? ` de ${tope}` : ''}`)}<div class="fa-gens">${(todos ? demas : demas.slice(0, DE_ENTRADA)).map((m, i) => ciudadano(p, m, i, max)).join('')}</div>
    ${verMas(demas.length, DE_ENTRADA, todos, 'data-fa-todos')}`;
}

const echar = (m: Miembro): string => `<button type="button" class="vp-liso mal" data-fa-echa="${escapar(m.heroeId)}">Echarlo</button>`;
function fichaDeRecluta(p: ProyeccionJugador, m: Miembro): string {
  return `<div class="bp-fc fa-fre"><span class="fa-asc">${muneco(p, m, 88)}${FLECHA}${persona(p, m.heroeId, 88)}</span><span><b>${nombre(p, m.heroeId)}</b><small>Recluta. ${escapar(viveEn(p, m.residenciaId))}. Ha sumado ${cuantos(m.participacion, 'punto')}.</small><small>Si lo asciendes, podrá sacar del almacén, crear caravanas, tener cargos, fundar y empezar guerras.</small></span></div>
    <div class="bp-act"><button type="button" class="vp-liso fa-si" data-fa-asciende="${escapar(m.heroeId)}">Ascenderlo</button>${echar(m)}</div>`;
}
function fichaDePersona(p: ProyeccionJugador, m: Miembro): string {
  const cargos = cargosDeMiembro(p, m), da = (cargo: CargoDeFaccion): string => `data-fa-pon="${cargo}/${escapar(m.heroeId)}"`;
  return `<div class="bp-fc">${persona(p, m.heroeId, 96)}<span><b>${nombre(p, m.heroeId)}</b><small>${escapar(viveEn(p, m.residenciaId))}. ${cargos.length ? `${escapar(lista(cargos))}.` : 'No tiene cargo.'}</small><small>Ha sumado ${cuantos(m.participacion, 'punto')} por la Facción.</small></span></div>
    <div class="bp-act">${m.heroeId === miFaccion(p)?.embajadorId ? '' : `<button type="button" class="vp-liso" ${da('embajador')}>Nombrar Embajador</button>`}<button type="button" class="vp-liso mal" ${da('rey')}>Cederle el trono</button>${echar(m)}</div>`;
}
function fichaDeNombrar(p: ProyeccionJugador, cargo: CargoDeFaccion): string {
  const l = elegibles(p, cargo);
  return `<div class="bp-fc">${dibujoA(CARGO[cargo].dibujo, 60)}<span><b>${cargo === 'rey' ? '¿A quién le cedes el trono?' : '¿Quién será tu Embajador?'}</b><small>${cargo === 'rey' ? 'Dejas de ser Rey en el acto.' : 'Propone tratos y declara guerras en tu nombre.'}</small></span></div>
    ${l.length ? `<div class="fa-elige">${l.map((m) => `<button type="button" data-fa-pon="${cargo}/${escapar(m.heroeId)}">${persona(p, m.heroeId, 60)}<b>${m.heroeId === p.heroeId ? 'Tú' : nombre(p, m.heroeId)}</b><small>${escapar(cargosDeMiembro(p, m)[0] ?? cuantos(m.participacion, 'punto'))}</small></button>`).join('')}</div>` : '<p class="fa-nadie">Nadie más puede todavía: ni los Reclutas ni los mercenarios.</p>'}`;
}
function ficha(p: ProyeccionJugador): string | undefined {
  const [que, id] = vista.sel.split('/');
  if (que === 'n') return soyRey(p) ? fichaDeNombrar(p, id as CargoDeFaccion) : undefined;
  const m = que === 'p' ? miFaccion(p)?.miembros?.find((x) => x.heroeId === id) : undefined;
  return m && (mandoEnRecluta(p, m) ? fichaDeRecluta(p, m) : soyRey(p) && !m.marca ? fichaDePersona(p, m) : undefined);
}

export const PESTANA_GENTE: PestanaDeFaccion = {
  pintar: (p) => ({ html: pintar(p), ficha: ficha(p) }),
  cablear: (c) => {
    const { cuerpo, proyeccion: p } = c, faccionId = p.faccionId;
    cablearPanelEjercito(cuerpo, p, c.ejecutar, (m) => mostrarAviso(m));
    alTocar(cuerpo, 'data-fa-todos', () => { todos = !todos; c.repintar(); });
    alTocar(cuerpo, 'data-fa-reclutas', () => { todosReclutas = !todosReclutas; c.repintar(); });
    cablearPuerta(c);
    alTocar(cuerpo, 'data-fa-asciende', async (heroeId, b) => { if (await mandar(c, b, 'ascenderRecluta', { faccionId, heroeId })) { mostrarAviso(`${nombreDeHeroe(p, heroeId)} lleva ya vuestros colores.`); vista.sel = ''; c.repintar(); } });
    alTocar(cuerpo, 'data-fa-echa', async (heroeId, b) => {
      const m = miFaccion(p)?.miembros?.find((x) => x.heroeId === heroeId), pierde = [...(m?.residenciaId?.startsWith('as-') ? ['su casa'] : []), ...(m?.cargos.length ? ['sus cargos'] : [])];
      if (!await confirmar(`${pierde.length ? `Pierde ${pierde.join(' y ')}, y en` : 'En'} ${horasDeEnfriamientoDeIngresoEnFaccion()} h no podrá pedir ingreso en otra Facción.`, { titulo: `¿Echar a ${nombreDeHeroe(p, heroeId)}?`, aceptar: 'Echarlo', peligro: true })) return;
      if (await mandar(c, b, 'expulsarDeFaccion', { faccionId, heroeId })) { vista.sel = ''; c.repintar(); }
    });
    alTocar(cuerpo, 'data-fa-admite', (x, b) => void mandar(c, b, 'admitirOtrasFacciones', { faccionId, admitir: x === 'si' }));
    alTocar(cuerpo, 'data-fa-pon', async (x, b) => {
      const [cargo, heroeId] = x.split('/') as [CargoDeFaccion, string];
      if (cargo === 'rey' && !await confirmar(`El trono pasa a ${nombreDeHeroe(p, heroeId)} y dejas de ser Rey en el acto. Solo te lo puede devolver quien lo tenga.`, { titulo: '¿Ceder el trono?', aceptar: 'Ceder el trono', peligro: true })) return;
      if (await mandar(c, b, CARGO[cargo].orden, { faccionId, heroeId })) { vista.sel = ''; c.repintar(); }
    });
  },
  soltar: () => { todos = todosReclutas = false; olvidarPuerta(); },
};
