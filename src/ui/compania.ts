// Compañía (Docs/Mechanics/Grupos_Y_Chat.md del motor, §3 y §5): la ventana del grupo, los amigos y los bloqueados, y la tira del grupo en pantalla. En la interfaz el `jefe` del contrato se llama «Líder».
// Las invitaciones, con su reloj, son placas de `prisa.ts`. Su CSS, en `estilos/compania.css`.
import { pedirFichaDeHeroe, type ProyeccionJugador } from '../apiCliente';
import type { MiembroDeGrupo, PersonaSocial, Social } from '../contrato/social';
import { dibujoA } from '../dibujos/dibujos';
import { mostrar } from './avisos';
import { nombrePlaza } from './baseComun';
import { colorDeFaccion } from './faccionLogica';
import { nombreDelRango } from './mercenarios';
import type { Ejecutar } from './panelCarro';
import { acto, banda, cabecera, cinta, cuantos, escapar, letrero } from './piezas';
import { cablearPlacas, htmlPlaca, htmlPlacas } from './prisa';
import { pintar } from './repintado';
import { alTocar, clasesDeAmigos, cuerpoConFicha, mandar, nada, persona, type Pintado } from './ventanaPlaza';

export type PestanaCompania = 'grupo' | 'amigos' | 'bloqueados';
export interface ContextoCompania {
  proyeccion: ProyeccionJugador; social: Social; conectados: ReadonlySet<string>; cuerpo: HTMLElement; ejecutar: Ejecutar; repintar: () => void; cerrar: () => void; susurrar: (id: string, nombre: string) => void;
}
type Datos = Pick<ContextoCompania, 'proyeccion' | 'social' | 'conectados'>;

const MAX_GRUPO = 5, MAX_LISTA = 100;
const vista: { pestana: PestanaCompania; sel: string; busca: string } = { pestana: 'grupo', sel: '', busca: '' };
export const ambitoCompania = (): string => `compania-${vista.pestana}`;
/** Lleva la ventana a un compañero de tu grupo. */
export function elegirEnCompania(id: string): void { Object.assign(vista, { pestana: 'grupo', sel: id, busca: '' }); }

/** Lo que espera respuesta: invitaciones, solicitudes de entrada (solo las trae el motor al Líder) y peticiones de amistad. Es la cuenta de su estandarte. */
export const pendientesDeCompania = (s: Social): number => s.invitaciones.length + (s.grupo?.solicitudes.length ?? 0) + s.solicitudesRecibidas.length;
const miembro = (s: Social, id: string): MiembroDeGrupo | undefined => s.grupo?.miembros.find((m) => m.id === id);
/** Invita el Líder, mientras quede sitio, y quien va por su cuenta. */
export const puedeInvitar = (s: Social, yoId: string): boolean => !s.grupo || (s.grupo.liderId === yoId && s.grupo.miembros.length < MAX_GRUPO);

/** Nivel y Facción de quien está en el mundo: los da el servidor si se piden. */
const fichas = new Map<string, string>();
export const fichaPublica = (id: string): string => fichas.get(id) ?? '';
export const pedirFicha = (id: string, alLlegar: () => void): void => void pedirFichaDeHeroe(id).then((x) => { fichas.set(id, `${x.faccionNombre ? escapar(x.faccionNombre) : 'Sin Facción'}, nivel ${x.nivel}`); if (x.clase) clasesDeAmigos.set(id, x.clase); alLlegar(); }, () => {});

/** El yelmo de alguien, del color de su Facción si se sabe. */
const yelmo = (p: ProyeccionJugador, id: string, alto: number): string => {
  const suya = id === p.heroeId ? p.faccionId : p.facciones.find((f) => f.ciudadanosIds?.includes(id))?.id;
  return dibujoA('casco', alto, suya ? colorDeFaccion(p, suya) : '#8f897b');
};
const donde = (p: ProyeccionJugador, m: MiembroDeGrupo): [string, string] => (m.batallaId ? ['batalla', 'En batalla'] : m.plazaId ? ['ciudad2', plazaConNombre(p, m.plazaId)] : ['mapa', 'Por el mundo']);
const plazaConNombre = (p: ProyeccionJugador, id: string): string => { const n = nombrePlaza(p, id); return n === id ? 'En una plaza' : `En ${n}`; };
const lugar = (p: ProyeccionJugador, m: MiembroDeGrupo): string => { const [d, t] = donde(p, m); return `<small class="cp-lugar${m.batallaId ? ' cp-lid' : ''}">${dibujoA(d, 16)}${escapar(t)}</small>`; };
const rango = (r: number): string => `<i class="cp-ran">${r}</i>`;
const campo = (orden: string, texto: string, boton: string): string =>
  `<div class="fa-busca cp-campo"><input type="text" maxlength="40" autocomplete="off" spellcheck="false" value="${escapar(vista.busca)}" placeholder="${texto}" aria-label="${texto}" data-cp-nombre="${orden}"><button type="button" class="vp-liso fa-si" data-cp-pide="${orden}">${boton}</button></div>`;

const SUELO = '<svg viewBox="0 0 600 210" preserveAspectRatio="none" aria-hidden="true"><path d="M0 104Q90 62 190 96T390 84T600 90V210H0Z" fill="#b9bf8a"/><path d="M0 128Q160 98 330 122T600 112V210H0Z" fill="#a3ad6c"/><path d="M0 150Q200 136 400 147T600 142V210H0Z" fill="#c9a466"/><path d="M0 176Q200 162 400 172T600 166V188Q400 194 200 186T0 198Z" fill="#e2c78e"/></svg>';
const VENTAJAS = `<div class="cp-pros"><span${letrero('+10 % de experiencia', ['La ganan el héroe y sus tropas cuando peleáis juntos.'])} tabindex="0">${dibujoA('laurel', 30)}+10 % de experiencia</span><span>${dibujoA('halcon', 30)}Os veis en el mapa</span><span>${dibujoA('defensa', 30)}No os atacáis</span></div>`;

/** Tus amigos que están en el mundo y no van contigo, para invitarlos de un toque. */
function atajos({ proyeccion: p, social: s, conectados }: Datos): string {
  const CABEN = 12, l = s.amigos.filter((a) => conectados.has(a.id) && !miembro(s, a.id));
  return l.length ? `<div class="cp-ataj">${l.slice(0, CABEN).map((a) => `<button type="button" data-cp-invita="${escapar(a.nombre)}">${yelmo(p, a.id, 24)}${escapar(a.nombre)}</button>`).join('')}${l.length > CABEN ? `<small>y ${l.length - CABEN} más: escribe su nombre</small>` : ''}</div>` : '';
}

function grupo(d: Datos): string {
  const { proyeccion: p, social: s } = d, g = s.grupo, placas = htmlPlacas(p, (x) => x.gente === true), invitar = `${campo('invitarAGrupo', 'Nombre de un héroe', 'Invitar')}${atajos(d)}`;
  if (!g) {
    return `${placas}<div class="cp-sala cp-solo">${SUELO}<div><span class="cp-uno">${persona(p, p.heroeId, 96)}<b>Vas por tu cuenta</b></span></div></div>${VENTAJAS}
      ${cinta('Junta un grupo')}${invitar}<div class="bp-lin"><button type="button" class="vp-liso" data-cp-pide="pedirEntrarEnGrupo">Pedir entrar en el suyo</button></div>`;
  }
  const mando = g.liderId === p.heroeId, sitios = MAX_GRUPO - g.miembros.length, hueco = '<u></u><b>Sitio libre</b>';
  return `${placas}<div class="cp-sala">${SUELO}<div>${g.miembros.map((m) => `<button type="button" class="cp-uno" ${abre(m.id)}>${m.id === g.liderId ? `<i class="cp-cor">${dibujoA('corona', 24)}</i>` : ''}<span>${persona(p, m.id, 104)}<em>${m.nivel}</em></span><b>${
    m.id === p.heroeId ? 'Tú' : escapar(m.nombre)}</b>${lugar(p, m)}<span class="cp-sus">${m.mercenarios.map((x) => rango(x.rango)).join('')}</span></button>`).join('')}${
    (mando ? `<button type="button" class="cp-uno cp-hue" data-cp-mira>${hueco}</button>` : `<span class="cp-uno cp-hue">${hueco}</span>`).repeat(sitios)}</div></div>${VENTAJAS}
    ${!mando ? `<p class="fa-pie">Invita ${escapar(miembro(s, g.liderId)?.nombre ?? 'el Líder')}, que es el Líder.</p>` : sitios ? `${cinta('Invitar')}${invitar}` : '<p class="fa-pie">El grupo está lleno.</p>'}`;
}

function amigos({ proyeccion: p, social: s, conectados }: Datos): string {
  const q = vista.busca.trim().toLowerCase(), l = s.amigos.filter((a) => a.nombre.toLowerCase().includes(q)), si = l.filter((a) => conectados.has(a.id)), no = l.filter((a) => !conectados.has(a.id));
  const piden = s.solicitudesRecibidas.map((x) => htmlPlaca(p, {
    clave: `amistad:${x.id}`, dibujo: 'reunion', figura: persona(p, x.id, 54), titulo: `${x.nombre} quiere ser tu amigo`, texto: 'Os veréis en esta lista.',
    si: { texto: 'Sí', orden: 'responderAmistad', params: { heroeId: x.id, si: true } }, no: { texto: 'No', orden: 'responderAmistad', params: { heroeId: x.id, si: false } },
  }));
  return `${piden.length ? `<div class="av-prisa">${piden.join('')}</div>` : ''}${campo('pedirAmistad', 'Nombre de un héroe', 'Pedir amistad')}${s.solicitudesEnviadas.length ? `<p class="cp-env">Aún no han contestado: ${s.solicitudesEnviadas.map((x) => escapar(x.nombre)).join(', ')}.</p>` : ''}
    ${si.length ? `${cinta(`En el mundo: ${si.length}`)}<div class="cp-ami">${si.map((a) => `<div><button type="button" ${abre(a.id)}><span class="av-med">${yelmo(p, a.id, 28)}</span><b>${escapar(a.nombre)}</b></button><button type="button" class="cp-voz" data-cp-susurra="${escapar(a.id)}" aria-label="Susurrar a ${escapar(a.nombre)}"${letrero('Susurrar', ['Solo lo lee esa persona.'])}>${dibujoA('voz', 24)}</button></div>`).join('')}</div>` : ''}
    ${no.length ? `${cinta(`Fuera del mundo: ${no.length}`)}<div class="cp-lejos">${no.map((a) => `<button type="button" ${abre(a.id)}>${yelmo(p, a.id, 22)}${escapar(a.nombre)}</button>`).join('')}</div>` : ''}
    ${!s.amigos.length ? nada('reunion', 'Aún no tienes amigos', 'Escribe el nombre de un héroe y pídeselo.') : !l.length ? '<p class="fa-pie">Ningún amigo se llama así.</p>' : `<p class="fa-pie">${s.amigos.length} de ${MAX_LISTA} amigos</p>`}`;
}

const bloqueados = ({ proyeccion: p, social: s }: Datos): string => (s.bloqueados.length
  ? `<p class="fa-pie">No ves lo que escriben ni pueden escribirte. En el mundo todo sigue igual, y no lo saben.</p><div class="cp-blo">${s.bloqueados.map((b) => `<span>${yelmo(p, b.id, 30)}<b>${escapar(b.nombre)}</b><button type="button" class="vp-liso" data-cp-libra="${escapar(b.id)}">Desbloquear</button></span>`).join('')}</div><p class="fa-pie">${s.bloqueados.length} de ${MAX_LISTA}</p>`
  : nada('candado', 'No has bloqueado a nadie', 'Para bloquear, toca un nombre en el chat.'));

const abre = (id: string): string => `data-cp-ver="${escapar(id)}" aria-pressed="${vista.sel === id}"`;
/** La ficha de un compañero o de un amigo, con lo que puedes hacer. */
function ficha({ proyeccion: p, social: s, conectados }: Datos): string | undefined {
  const m = miembro(s, vista.sel), amigo = s.amigos.find((a) => a.id === vista.sel), x: PersonaSocial | undefined = m ?? amigo;
  if (!x) return undefined;
  const yo = x.id === p.heroeId, mando = s.grupo?.liderId === p.heroeId, on = Boolean(m) || conectados.has(x.id), id = escapar(x.id);
  const boton = (atributo: string, texto: string, clase = ''): string => `<button type="button" class="vp-liso ${clase}" ${atributo}="${id}">${texto}</button>`;
  return `<div class="bp-fc"><span class="bp-gra">${persona(p, x.id, 84)}</span><span><b>${escapar(x.nombre)}</b>${m ? `${m.faccionNombre ? escapar(m.faccionNombre) : 'Sin Facción'}, nivel ${m.nivel}` : on ? fichaPublica(x.id) : ''}${m && x.id === s.grupo!.liderId ? ', Líder del grupo' : ''}<small>${
    m ? `${escapar(donde(p, m)[1])}.` : on ? 'En el mundo.' : 'Fuera del mundo.'}</small></span></div>
    ${m?.mercenarios.length ? `<div class="cp-mer">${m.mercenarios.map((c) => `<span${letrero(c.nombre, [`${nombreDelRango(c.rango)}, nivel ${c.nivel}.`])} tabindex="0">${rango(c.rango)}<b>${escapar(c.nombre)}</b>nivel ${c.nivel}</span>`).join('')}</div>` : ''}
    <div class="bp-act">${yo ? '' : `${on ? boton('data-cp-susurra', 'Susurrar', 'fa-si') : ''}${m && mando ? `${boton('data-cp-manda', 'Darle el mando')}${boton('data-cp-echa', 'Echarlo', 'mal')}` : ''}${!m && on && puedeInvitar(s, p.heroeId) ? `<button type="button" class="vp-liso" data-cp-invita="${escapar(x.nombre)}">Invitar al grupo</button>` : ''}${
      amigo ? boton('data-cp-deja', 'Quitar amistad', 'mal') : s.solicitudesEnviadas.some((a) => a.id === x.id) ? '<span class="fa-mot">Aún no ha contestado</span>' : `<button type="button" class="vp-liso" data-cp-amista="${escapar(x.nombre)}">Pedir amistad</button>`}`}</div>`;
}

const CERRAR = 'data-cp-cerrar';
const PESTANAS: [PestanaCompania, string, string][] = [['grupo', 'Grupo', 'compania'], ['amigos', 'Amigos', 'reunion'], ['bloqueados', 'Bloqueados', 'candado']];
export function htmlCompania(d: Datos): string {
  const s = d.social, cuentas: Record<PestanaCompania, number> = { grupo: s.invitaciones.length + (s.grupo?.solicitudes.length ?? 0), amigos: s.solicitudesRecibidas.length, bloqueados: 0 };
  const x: Pintado = { html: { grupo, amigos, bloqueados }[vista.pestana](d), ficha: vista.pestana === 'bloqueados' ? undefined : ficha(d) };
  return `<section class="losa vp bp fa cp" role="dialog" aria-label="Compañía">${cabecera('Compañía', CERRAR, 'compania')}${banda}
    <nav class="losa-lengua bp-pes fa-pes">${PESTANAS.map(([id, nombre, dibujo]) => `<button type="button" data-cp-ir="${id}" aria-pressed="${id === vista.pestana}">${dibujoA(dibujo, 30)}<span>${nombre}</span>${cuentas[id] ? `<i>${cuentas[id]}</i>` : ''}</button>`).join('')}</nav>
    ${cuerpoConFicha(x)}${s.grupo && vista.pestana === 'grupo' ? `<div class="losa-pie">${acto('Salir del grupo', 'data-cp-sale')}</div>` : ''}${banda}</section>`;
}

/** Lo que se dice al pedir algo por su nombre. */
export const HECHO: Record<string, (nombre: string) => string> = {
  invitarAGrupo: (n) => `Invitación enviada: ${n} tiene un minuto para contestar.`, pedirEntrarEnGrupo: (n) => `Petición enviada: decide quien lleve el grupo de ${n}.`, pedirAmistad: (n) => `Petición enviada: espera a que ${n} conteste.`,
  bloquear: (n) => `Ya no ves lo que escribe ${n}.`,
};
export function cablearCompania(c: ContextoCompania): void {
  const ve = (cambio: Partial<typeof vista>): void => { Object.assign(vista, cambio); c.repintar(); }, elNombre = c.cuerpo.querySelector<HTMLInputElement>('[data-cp-nombre]');
  const pide = async (orden: string, nombre: string, b: HTMLElement): Promise<void> => {
    if (!nombre) return elNombre?.focus();
    if (await mandar(c, b, orden, { nombre })) { mostrar(HECHO[orden]!(nombre)); ve({ busca: '' }); }
  };
  const manda = (atributo: string, orden: string): void => alTocar(c.cuerpo, atributo, (heroeId, b) => void mandar(c, b, orden, { heroeId }).then((si) => { if (si) ve({ sel: '' }); }));
  alTocar(c.cuerpo, CERRAR, c.cerrar);
  alTocar(c.cuerpo, 'data-cp-ir', (x) => ve({ pestana: x as PestanaCompania, sel: '', busca: '' }));
  alTocar(c.cuerpo, 'data-cp-ver', (x) => {
    ve({ sel: vista.sel === x ? '' : x });
    if (vista.sel && c.conectados.has(x)) pedirFicha(x, c.repintar);
  });
  alTocar(c.cuerpo, 'data-ficha-x', () => ve({ sel: '' }));
  alTocar(c.cuerpo, 'data-cp-mira', () => elNombre?.focus());
  alTocar(c.cuerpo, 'data-cp-pide', (orden, b) => void pide(orden, elNombre?.value.trim() ?? '', b));
  alTocar(c.cuerpo, 'data-cp-invita', (nombre, b) => void pide('invitarAGrupo', nombre, b));
  alTocar(c.cuerpo, 'data-cp-amista', (nombre, b) => void pide('pedirAmistad', nombre, b));
  alTocar(c.cuerpo, 'data-cp-susurra', (id) => { const x = miembro(c.social, id) ?? c.social.amigos.find((a) => a.id === id); if (x) c.susurrar(id, x.nombre); });
  manda('data-cp-manda', 'pasarMandoDelGrupo');
  manda('data-cp-echa', 'expulsarDelGrupo');
  manda('data-cp-deja', 'quitarAmistad');
  manda('data-cp-libra', 'desbloquear');
  alTocar(c.cuerpo, 'data-cp-sale', (_, b) => void mandar(c, b, 'salirDelGrupo', {}));
  elNombre?.addEventListener('input', () => { vista.busca = elNombre.value; if (vista.pestana === 'amigos') c.repintar(); });
  elNombre?.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') void pide(elNombre.dataset.cpNombre!, elNombre.value.trim(), elNombre); });
  cablearPlacas(c.cuerpo);
}

// --- La tira del grupo -------------------------------------------------------------------------------------------------------------------------

/** Una ficha por integrante, uno mismo incluido, y debajo, sangrados, los mercenarios que manda. Solo se dice dónde está quien combate. */
export function htmlTira(p: ProyeccionJugador, s: Social): string {
  return (s.grupo?.miembros ?? []).map((m) => `<section${m.batallaId ? ' class="cp-lid"' : ''}><button type="button" data-tira-ver="${escapar(m.id)}"><span class="cp-ava">${yelmo(p, m.id, 28)}<i>${m.nivel}</i></span><span><b>${escapar(m.nombre)}</b>${m.batallaId ? '<em>En batalla</em>' : ''}</span>${
    m.id === s.grupo!.liderId ? dibujoA('corona', 18) : ''}</button>${m.mercenarios.map((x) => `<span class="cp-sub"${letrero(x.nombre, [`${nombreDelRango(x.rango)}, nivel ${x.nivel}.`])}>${rango(x.rango)}${escapar(x.nombre)}<small>${x.nivel}</small></span>`).join('')}</section>`).join('');
}

const CLAVE_PLEGADA = 'bronzeage.tiraGrupo.plegada';
/** Pinta (o quita) la tira en la columna de la izquierda. El asa la pliega y se recuerda en este navegador. */
export function pintarTira(p: ProyeccionJugador, s: Social, ver: (id: string) => void): void {
  const sitio = document.querySelector<HTMLElement>('.asent-izq, .mu-izq'), html = htmlTira(p, s);
  let el = document.querySelector<HTMLElement>('.cp-tira');
  if (!sitio || !html) { el?.remove(); return; }
  if (!el) {
    el = document.createElement('aside');
    el.className = 'cp-tira vp';
    el.setAttribute('aria-label', 'Tu grupo');
    sitio.append(el);
  }
  let plegada = false;
  try { plegada = localStorage.getItem(CLAVE_PLEGADA) === '1'; } catch { /* sin almacenamiento: abierta */ }
  const raiz = el;
  pintar(raiz, `<button type="button" class="cp-asa" data-tira-asa aria-expanded="${!plegada}" aria-label="${plegada ? 'Desplegar' : 'Plegar'} el grupo, de ${cuantos(s.grupo!.miembros.length, 'héroe')}">${dibujoA('compania', 28)}</button>${plegada ? '' : `<div>${html}</div>`}`, () => {
    alTocar(raiz, 'data-tira-ver', ver);
    alTocar(raiz, 'data-tira-asa', () => {
      try { localStorage.setItem(CLAVE_PLEGADA, plegada ? '0' : '1'); } catch { /* sin almacenamiento: no se pliega */ }
      pintarTira(p, s, ver);
    });
  });
}
