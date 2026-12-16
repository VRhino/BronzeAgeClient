// «Compañía»: la ventana del grupo de hasta 5 héroes y de amigos y bloqueados, la tira del grupo (a la izquierda, a media altura) y los avisos de
// invitación y solicitud (Docs/Mechanics/Grupos_Y_Chat.md del motor, §3 y §5; maqueta aprobada por Víctor). Piezas puras que reciben `e` (escapar
// HTML) y `cablear…` que pone los eventos. En la interfaz el `jefe` del contrato se llama «líder». Estilos: `estilos/compania.css`.
import type { MiembroDeGrupo, Social } from '../contrato/social';
import { insigniaDeRango, medallonNivel } from './juegoVisual';

type Escapar = (valor: string) => string;
/** Lanza una orden; devuelve el mensaje de error legible del servidor o `null` si salió bien (y ya refresca la pantalla). */
type Ejecutar = (tipo: string, params: object) => Promise<string | null>;

export type PestanaCompania = 'grupo' | 'amigos' | 'bloqueados';

const MAX_GRUPO = 5;
const MAX_LISTA = 100;
/** Lo que viven una invitación y una solicitud (`GRUPO.invitacionSegundos`), para el anillo. */
const VIDA_MS = 60_000;
const COLOR_AZUL = '#5a9bc2', COLOR_VERDE = '#7fc25a', COLOR_ROJO = '#cf5330', COLOR_GRIS = '#6f6350';
const PESTANAS: [PestanaCompania, string][] = [['grupo', 'Grupo'], ['amigos', 'Amigos'], ['bloqueados', 'Bloqueados']];

/** El punto de color de cada pestaña: Grupo azul si estoy en uno; Amigos verde si alguno está conectado; Bloqueados siempre rojo. */
export function coloresDePestanas(social: Social, conectados: ReadonlySet<string>): Record<PestanaCompania, string> {
  return {
    grupo: social.grupo ? COLOR_AZUL : COLOR_GRIS,
    amigos: social.amigos.some((a) => conectados.has(a.id)) ? COLOR_VERDE : COLOR_GRIS,
    bloqueados: COLOR_ROJO,
  };
}

/** Lo que espera respuesta: invitaciones, solicitudes de entrada (solo las trae el motor al líder) y peticiones de amistad. Es la insignia de la barra. */
export const pendientesDeCompania = (s: Social): number => s.invitaciones.length + (s.grupo?.solicitudes.length ?? 0) + s.solicitudesRecibidas.length;

const puedeInvitar = (s: Social, yoId: string): boolean => !s.grupo || (s.grupo.liderId === yoId && s.grupo.miembros.length < MAX_GRUPO);

// --- Piezas ------------------------------------------------------------------------------------------------------------------------------------

const CORONA = '<svg class="compania-corona" width="16" height="12" viewBox="0 0 24 18" fill="#9db84a" role="img" aria-label="Líder del grupo"><title>Líder del grupo</title><path d="M3 15C-1 9 1 3 6 1M21 15c4-6 2-12-3-14" fill="none" stroke="#9db84a" stroke-width="1.5"/><ellipse cx="3" cy="11" rx="2.4" ry="1.2" transform="rotate(-60 3 11)"/><ellipse cx="4" cy="6" rx="2.4" ry="1.2" transform="rotate(-30 4 6)"/><ellipse cx="21" cy="11" rx="2.4" ry="1.2" transform="rotate(60 21 11)"/><ellipse cx="20" cy="6" rx="2.4" ry="1.2" transform="rotate(30 20 6)"/></svg>';

/** Dónde está un compañero: en batalla, en una plaza (con su nombre si se sabe) o en el mapa. */
function dondeEsta(m: MiembroDeGrupo, nombreDePlaza: ((id: string) => string) | undefined): string {
  if (m.batallaId) return '⚔ En batalla';
  if (!m.plazaId) return 'En el mapa';
  const nombre = nombreDePlaza?.(m.plazaId);
  return nombre ? `En ${nombre}` : 'En una plaza';
}

const medallon = (m: { nivel: number; batallaId?: string | null }): string => medallonNivel(m.nivel, m.batallaId ? 'en-batalla' : '');

/** El anillo de 60 s que se vacía (animación CSS con `faltaMs` de duración) y el número, que lleva `animarRelojes`. */
function reloj(faltaMs: number): string {
  const ini = (94 * (1 - Math.min(1, faltaMs / VIDA_MS))).toFixed(1);
  return `<span class="compania-reloj" data-falta-ms="${Math.round(faltaMs)}" title="Caduca solo"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="pista" cx="18" cy="18" r="15"/><circle class="vida" cx="18" cy="18" r="15" style="--ini:${ini};--dur:${Math.round(faltaMs)}ms"/></svg><b>${Math.ceil(faltaMs / 1000)}</b></span>`;
}

const botonesDeRespuesta = (atributo: string, id: string, e: Escapar): string =>
  `<span class="compania-acc"><button class="btn-primary" type="button" ${atributo}="${e(id)}" data-si="1">Aceptar</button><button class="btn-secondary" type="button" ${atributo}="${e(id)}" data-si="0">Rechazar</button></span>`;

const kicker = (texto: string, cinta = ''): string => `<div class="compania-kicker"><span>${texto}</span>${cinta ? `<span class="compania-cinta">${cinta}</span>` : ''}</div>`;

const campo = (clave: string, etiqueta: string, boton: string): string =>
  `<div class="compania-campo"><input type="text" maxlength="40" autocomplete="off" spellcheck="false" placeholder="${etiqueta}" aria-label="${etiqueta}" data-compania-nombre="${clave}"><button class="btn-primary" type="button" data-compania-enviar="${clave}">${boton}</button></div>`;

// --- Pestaña Grupo -----------------------------------------------------------------------------------------------------------------------------

function htmlGrupo(social: Social, o: { yoId: string; conectados: ReadonlySet<string>; nombreDePlaza?: (id: string) => string }, e: Escapar): string {
  const g = social.grupo;
  const invitar = (): string => {
    if (!puedeInvitar(social, o.yoId)) return '';
    const enGrupo = new Set(g?.miembros.map((m) => m.id));
    const atajos = social.amigos.filter((a) => o.conectados.has(a.id) && !enGrupo.has(a.id));
    return `${campo('invitar', 'Invitar a… (nombre de alguien conectado)', 'Invitar')}${atajos.length ? `<p class="compania-nota">Amigos conectados: ${atajos.map((a) => `<button class="compania-atajo" type="button" data-compania-atajo="${e(a.nombre)}">${e(a.nombre)}</button>`).join(' · ')}</p>` : ''}`;
  };
  if (!g) {
    return `<p class="compania-nota">Aún no tienes grupo. Hasta cinco héroes, de cualquier Facción: juntos no se atacan, veis las columnas de los demás y ganáis más experiencia peleando uno al lado de otro.</p>${invitar()}${campo('entrar', 'Pedir entrar en el grupo de… (nombre de un miembro)', 'Pedir')}`;
  }
  const soyLider = g.liderId === o.yoId;
  const filas = g.miembros.map((m) => {
    const yo = m.id === o.yoId;
    const acciones = soyLider && !yo
      ? `<span class="compania-acc"><button class="btn-secondary" type="button" data-compania-mando="${e(m.id)}" title="Pasar el mando" aria-label="Pasar el mando a ${e(m.nombre)}">♛</button><button class="btn-secondary" type="button" data-compania-expulsar="${e(m.id)}" title="Expulsar" aria-label="Expulsar a ${e(m.nombre)}">✕</button></span>`
      : '';
    return `<div class="compania-fila">${medallon(m)}<div class="compania-f"><div class="compania-nm">${e(m.nombre)}${yo ? ' <small>(tú)</small>' : ''}${m.id === g.liderId ? ` ${CORONA}` : ''}</div><div class="compania-sub">${m.id === g.liderId ? 'Líder · ' : ''}${e(dondeEsta(m, o.nombreDePlaza))}</div></div>${acciones}</div>`;
  }).join('');
  const solicitudes = soyLider && g.solicitudes.length
    ? `<div class="compania-sep"></div>${kicker('Piden entrar')}${g.solicitudes.map((s) => `<div class="compania-fila">${medallonNivel(s.nivel)}<div class="compania-f"><div class="compania-nm">${e(s.nombre)}</div><div class="compania-sub">Pide unirse</div></div>${reloj(s.faltaMs)}${botonesDeRespuesta('data-compania-solicitud', s.id, e)}</div>`).join('')}`
    : '';
  return `${kicker('Tu grupo', `${g.miembros.length} de ${MAX_GRUPO}`)}${filas}<div class="compania-sep"></div>
    <div class="compania-bono"><span class="compania-bono-cifra">+10 %</span><span class="compania-nota">de experiencia por estar en grupo (héroe y tropas)</span></div>${solicitudes}${soyLider ? invitar() : ''}
    <div class="compania-pie"><button class="btn-secondary" type="button" data-compania-salir>Salir del grupo</button></div>`;
}

// --- Pestañas Amigos y Bloqueados --------------------------------------------------------------------------------------------------------------

function htmlAmigos(social: Social, yoId: string, conectados: ReadonlySet<string>, e: Escapar): string {
  const invitable = puedeInvitar(social, yoId);
  const enGrupo = new Set(social.grupo?.miembros.map((m) => m.id));
  const peticiones = social.solicitudesRecibidas.length
    ? `${kicker('Piden tu amistad')}${social.solicitudesRecibidas.map((p) => `<div class="compania-fila"><div class="compania-f"><div class="compania-nm">${e(p.nombre)}</div></div>${botonesDeRespuesta('data-compania-amistad', p.id, e)}</div>`).join('')}<div class="compania-sep"></div>`
    : '';
  // los conectados primero (el orden dentro de cada mitad es el del servidor)
  const amigos = [...social.amigos.filter((a) => conectados.has(a.id)), ...social.amigos.filter((a) => !conectados.has(a.id))];
  const filas = amigos.map((a) => {
    const on = conectados.has(a.id);
    const acciones = `${on ? `<button class="btn-secondary" type="button" data-compania-susurrar="${e(a.nombre)}">Susurrar</button>` : ''}${on && invitable && !enGrupo.has(a.id) ? `<button class="btn-secondary" type="button" data-compania-invitar="${e(a.nombre)}">Invitar al grupo</button>` : ''}<button class="btn-secondary" type="button" data-compania-quitar="${e(a.id)}">Quitar amistad</button>`;
    return `<div class="compania-fila${on ? '' : ' fuera'}"><i class="compania-lampara${on ? '' : ' apagada'}" aria-hidden="true"></i><div class="compania-f"><div class="compania-nm">${e(a.nombre)}</div><div class="compania-sub">${on ? 'En el mundo' : 'Fuera del mundo'}</div></div><span class="compania-acc">${acciones}</span></div>`;
  }).join('');
  const esperando = social.solicitudesEnviadas.length ? `<p class="compania-nota">Esperando respuesta de: ${social.solicitudesEnviadas.map((p) => e(p.nombre)).join(', ')}.</p>` : '';
  return `${peticiones}${kicker('Tus amigos', `${social.amigos.length} de ${MAX_LISTA}`)}${filas || '<p class="compania-nota">Aún no tienes amigos: pide amistad por su nombre.</p>'}${esperando}${campo('amistad', 'Pedir amistad a… (nombre)', 'Pedir')}`;
}

function htmlBloqueados(social: Social, e: Escapar): string {
  const filas = social.bloqueados.map((b) => `<div class="compania-fila fuera"><div class="compania-f"><div class="compania-nm">${e(b.nombre)}</div></div><span class="compania-acc"><button class="btn-secondary" type="button" data-compania-desbloquear="${e(b.id)}">Desbloquear</button></span></div>`).join('');
  return `${kicker('Bloqueados', `${social.bloqueados.length} de ${MAX_LISTA}`)}<p class="compania-nota">No ves nada suyo en el chat, no te escriben, no te piden amistad ni grupo. El juego sigue igual: os seguís viendo en el mapa. Él no lo sabe.</p>${filas || '<p class="compania-nota">No tienes a nadie bloqueado.</p>'}`;
}

// --- La ventana --------------------------------------------------------------------------------------------------------------------------------

/** El último rechazo del servidor, para que sobreviva a un repintado y se vaya al cambiar de pestaña, acertar o cerrar. */
let avisoGuardado = '';

export function htmlCompania(social: Social, o: { pestana: PestanaCompania; yoId: string; conectados: ReadonlySet<string>; nombreDePlaza?: (id: string) => string; aviso?: string }, e: Escapar): string {
  const colores = coloresDePestanas(social, o.conectados);
  const sellos: Record<PestanaCompania, number> = { grupo: social.grupo?.liderId === o.yoId ? social.grupo.solicitudes.length : 0, amigos: social.solicitudesRecibidas.length, bloqueados: 0 };
  const pestanas = PESTANAS.map(([id, nombre]) => `<button type="button" role="tab" class="faccion-pestana${id === o.pestana ? ' activo' : ''}" aria-selected="${id === o.pestana}" data-compania-pestana="${id}" style="--c:${colores[id]}">${nombre}${sellos[id] ? ` <span class="faccion-aviso">${sellos[id]}</span>` : ''}</button>`).join('');
  const cuerpo = o.pestana === 'grupo' ? htmlGrupo(social, o, e) : o.pestana === 'amigos' ? htmlAmigos(social, o.yoId, o.conectados, e) : htmlBloqueados(social, e);
  const aviso = o.aviso ?? avisoGuardado;
  return `<div class="compania" role="dialog" aria-label="Compañía">
    <div class="asent-ventana-cab"><div class="asent-ventana-titulo"><h2>Compañía</h2></div><button class="asent-ventana-cerrar" type="button" data-cerrar-compania aria-label="Cerrar">✕</button></div>
    <nav class="faccion-pestanas" role="tablist">${pestanas}</nav>
    <div class="compania-cuerpo">${cuerpo}<p class="compania-aviso" role="alert" data-compania-aviso>${e(aviso)}</p></div></div>`;
}

const relojes = new WeakMap<HTMLElement, number>();

/** Pone al día los números de los anillos de `raiz` cada segundo; el temporizador se limpia solo cuando `raiz` ya no está en el documento o no queda ningún anillo. */
function animarRelojes(raiz: HTMLElement): void {
  const tic = (): void => {
    const quedan = raiz.querySelectorAll<HTMLElement>('[data-falta-ms]');
    if (!raiz.isConnected || quedan.length === 0) { clearInterval(relojes.get(raiz)); relojes.delete(raiz); return; }
    quedan.forEach((el) => {
      const hasta = (el.dataset.hasta ??= String(Date.now() + Number(el.dataset.faltaMs)));
      const b = el.querySelector('b');
      if (b) b.textContent = String(Math.max(0, Math.ceil((Number(hasta) - Date.now()) / 1000)));
    });
  };
  if (!relojes.has(raiz)) relojes.set(raiz, window.setInterval(tic, 1000));
  tic();
}

/** Cablea la ventana pintada en `panel`. Una orden con error lo enseña en la propia ventana, sin cerrarla. */
export function cablearCompania(panel: HTMLElement, op: { ejecutar: Ejecutar; susurrar: (nombre: string) => void; cambiarPestana: (p: PestanaCompania) => void; repintar: () => void; cerrar: () => void }): void {
  animarRelojes(panel);
  const aviso = panel.querySelector<HTMLElement>('[data-compania-aviso]');
  /** Lanza la orden desde un botón; con error lo muestra, y con éxito olvida el aviso. */
  const lanzar = async (boton: HTMLButtonElement, tipo: string, params: object): Promise<void> => {
    boton.disabled = true;
    const error = await op.ejecutar(tipo, params);
    avisoGuardado = error ?? '';
    if (aviso) aviso.textContent = avisoGuardado;
    boton.disabled = false;
    if (!error) op.repintar();
  };
  const alPulsar = (selector: string, atributo: string, hacer: (b: HTMLButtonElement, valor: string) => void): void =>
    panel.querySelectorAll<HTMLButtonElement>(selector).forEach((b) => b.addEventListener('click', () => hacer(b, b.getAttribute(atributo) ?? '')));
  panel.querySelector('[data-cerrar-compania]')?.addEventListener('click', () => { avisoGuardado = ''; op.cerrar(); });
  alPulsar('[data-compania-pestana]', 'data-compania-pestana', (_, p) => { avisoGuardado = ''; op.cambiarPestana(p as PestanaCompania); });
  alPulsar('[data-compania-susurrar]', 'data-compania-susurrar', (_, nombre) => op.susurrar(nombre));
  alPulsar('[data-compania-invitar]', 'data-compania-invitar', (b, nombre) => void lanzar(b, 'invitarAGrupo', { nombre }));
  alPulsar('[data-compania-quitar]', 'data-compania-quitar', (b, heroeId) => void lanzar(b, 'quitarAmistad', { heroeId }));
  alPulsar('[data-compania-desbloquear]', 'data-compania-desbloquear', (b, heroeId) => void lanzar(b, 'desbloquear', { heroeId }));
  alPulsar('[data-compania-mando]', 'data-compania-mando', (b, heroeId) => void lanzar(b, 'pasarMandoDelGrupo', { heroeId }));
  alPulsar('[data-compania-expulsar]', 'data-compania-expulsar', (b, heroeId) => void lanzar(b, 'expulsarDelGrupo', { heroeId }));
  alPulsar('[data-compania-salir]', 'data-compania-salir', (b) => void lanzar(b, 'salirDelGrupo', {}));
  alPulsar('[data-compania-solicitud]', 'data-compania-solicitud', (b, heroeId) => void lanzar(b, 'responderSolicitudGrupo', { heroeId, si: b.dataset.si === '1' }));
  alPulsar('[data-compania-amistad]', 'data-compania-amistad', (b, heroeId) => void lanzar(b, 'responderAmistad', { heroeId, si: b.dataset.si === '1' }));
  alPulsar('[data-compania-atajo]', 'data-compania-atajo', (_, nombre) => {
    const c = panel.querySelector<HTMLInputElement>('[data-compania-nombre="invitar"]');
    if (c) { c.value = nombre; c.focus(); }
  });
  const ordenDeCampo: Record<string, string> = { invitar: 'invitarAGrupo', entrar: 'pedirEntrarEnGrupo', amistad: 'pedirAmistad' };
  panel.querySelectorAll<HTMLInputElement>('[data-compania-nombre]').forEach((c) => {
    const boton = panel.querySelector<HTMLButtonElement>(`[data-compania-enviar="${c.dataset.companiaNombre}"]`);
    const enviar = (): void => {
      const nombre = c.value.trim();
      if (boton && nombre) void lanzar(boton, ordenDeCampo[c.dataset.companiaNombre ?? '']!, { nombre }).then(() => { if (!avisoGuardado) c.value = ''; });
    };
    boton?.addEventListener('click', enviar);
    c.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') enviar(); });
  });
}

// --- La tira del grupo -------------------------------------------------------------------------------------------------------------------------

/** Una ficha por integrante, uno mismo incluido, y debajo, sangrados, los mercenarios que manda (escudo de su rango, nombre y nivel): escudo de nivel (aro rojo en batalla), nombre (con corona si es el líder), dónde está y su lámpara. Vacía sin grupo. */
export function htmlTiraDelGrupo(social: Social, e: Escapar, nombreDePlaza?: (id: string) => string): string {
  const g = social.grupo;
  if (!g) return '';
  const mercenario = (x: MiembroDeGrupo['mercenarios'][number]): string =>
    `<div class="compania-merc">${insigniaDeRango(x.rango, 18)}<span class="compania-nm">${e(x.nombre)}</span><small>Nv ${x.nivel}</small></div>`;
  const fichas = g.miembros.map((m) =>
    `<div class="compania-ficha${m.batallaId ? ' en-batalla' : ''}">${medallon(m)}<div class="compania-f"><div class="compania-nm">${e(m.nombre)}${m.id === g.liderId ? ` ${CORONA}` : ''}</div><div class="compania-sub">${e(dondeEsta(m, nombreDePlaza))}</div></div><i class="compania-lampara" aria-hidden="true"></i></div>${m.mercenarios.map(mercenario).join('')}`).join('');
  return `<div class="compania-tira" aria-label="Tu grupo">${fichas}</div>`;
}

// --- Los avisos: invitaciones recibidas y solicitudes de entrada -----------------------------------------------------------------------------

/** Lo que el servidor contestó mal a cada aviso (por su clave), para que sobreviva a un repintado. */
const erroresDeAviso = new Map<string, string>();

/** Arriba al centro: una placa por invitación recibida y por solicitud de entrada (el motor solo se las manda al líder), con su anillo de 60 s. */
export function htmlAvisosSociales(social: Social, e: Escapar): string {
  const placa = (clave: string, anillo: string, texto: string, sub: string, botones: string): string =>
    `<div class="compania-aviso-placa" role="alert">${anillo}<div class="compania-aviso-texto"><div>${texto}</div><div class="compania-sub">${sub}</div>${botones}<p class="compania-aviso" data-aviso-error="${e(clave)}">${e(erroresDeAviso.get(clave) ?? '')}</p></div></div>`;
  const invitaciones = social.invitaciones.map((i) => placa(`inv:${i.grupoId}`, reloj(i.faltaMs), `<b>${e(i.deNombre)}</b> te invita a su grupo`, 'Hasta cinco héroes, de cualquier Facción', botonesDeRespuesta('data-aviso-invitacion', i.grupoId, e)));
  const solicitudes = (social.grupo?.solicitudes ?? []).map((s) => placa(`sol:${s.id}`, reloj(s.faltaMs), `<b>${e(s.nombre)}</b> pide entrar en tu grupo`, `Nivel ${s.nivel}`, botonesDeRespuesta('data-aviso-solicitud', s.id, e)));
  return [...invitaciones, ...solicitudes].join('');
}

export function cablearAvisosSociales(contenedor: HTMLElement, ejecutar: Ejecutar): void {
  animarRelojes(contenedor);
  const alPulsar = (selector: string, prefijo: string, tipo: string, parametro: string): void =>
    contenedor.querySelectorAll<HTMLButtonElement>(selector).forEach((b) => b.addEventListener('click', async () => {
      const id = b.getAttribute(selector.slice(1, -1)) ?? '';
      const clave = `${prefijo}:${id}`;
      b.disabled = true;
      const error = await ejecutar(tipo, { [parametro]: id, si: b.dataset.si === '1' });
      if (error) erroresDeAviso.set(clave, error); else erroresDeAviso.delete(clave);
      const linea = Array.from(contenedor.querySelectorAll<HTMLElement>('[data-aviso-error]')).find((l) => l.dataset.avisoError === clave);
      if (linea) linea.textContent = error ?? '';
      b.disabled = false;
    }));
  alPulsar('[data-aviso-invitacion]', 'inv', 'responderInvitacionGrupo', 'grupoId');
  alPulsar('[data-aviso-solicitud]', 'sol', 'responderSolicitudGrupo', 'heroeId');
}
