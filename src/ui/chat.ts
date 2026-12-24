// El chat por canales: un botón con la cuenta de lo no leído y, abierto, una tablilla de cera con los canales en la hoja de la izquierda. Tocar un nombre abre su tarjeta, con lo que se puede hacer.
// Se suscribe él mismo al chat en tiempo real; lo de grupos, amistad y bloqueo son órdenes. Estilos: `estilos/chat.css`. Lógica sin DOM: `chatLogica.ts`.
import { alChatTiempoReal, datosSociales, hablarEnChat } from '../apiCliente';
import { CanalChat } from '../contrato/gen/bronzeage/v1/session_pb';
import { dibujoA } from '../dibujos/dibujos';
import {
  CuboDeRitmo, HistorialChat, MAX_LETRAS, canalesDisponibles, cargarHistorial, claveDeCanal, guardarHistorial,
  type ContextoChat, type PestanaChat,
} from './chatLogica';
import { fichaPublica, pedirFicha, puedeInvitar } from './compania';
import { escapar, letrero } from './piezas';
import { pintar as pintarSiCambia } from './repintado';

type ContextoDeMontaje = ContextoChat & { yoId: string; regionNombre?: string };
interface Opciones { contexto: () => ContextoDeMontaje; ordenar: (tipo: string, params: { nombre?: string; heroeId?: string }) => void }

/** Bajo estas medidas (móvil apaisado) el chat arranca cerrado. */
const PANTALLA_CHICA = '(max-height: 820px), (max-width: 820px)';
const AVISO_MS = 6000;
const hora = (ms: number): string => new Date(ms).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
const cuenta = (n: number): string => (n > 0 ? `<u>${n > 9 ? '9+' : n}</u>` : '');

export function montarChat(raiz: HTMLElement, op: Opciones): { actualizar(): void; susurrarA(id: string, nombre: string): void; cerrar(): void; destruir(): void } {
  raiz.classList.add('chat-raiz');
  raiz.innerHTML = `
    <button type="button" class="chat-boton"></button>
    <section class="ch-tabla" aria-label="Chat"><nav aria-label="Canales"></nav><div class="ch-cera">
      <header><b></b><button type="button" class="ch-x" data-ch-cierra aria-label="Cerrar el chat">✕</button></header>
      <div class="ch-dichos" role="log" aria-live="polite" tabindex="0"></div><div class="ch-con" hidden></div><p class="ch-falla" role="alert" hidden></p>
      <div class="ch-di"><span${letrero('Mensajes seguidos', ['Cada uno gasta una ficha. Vuelven solas.'])}></span><input type="text" autocomplete="off" spellcheck="false" placeholder="Escribe aquí"><small></small><button type="button" data-ch-di aria-label="Enviar">${dibujoA('voz', 24)}</button></div>
    </div></section>`;
  const $ = <T extends HTMLElement>(s: string): T => raiz.querySelector<T>(s)!;
  const boton = $('.chat-boton'), canalesEl = $('nav'), cera = $('.ch-cera'), titulo = $('header b'), cuerpo = $('.ch-dichos'), tarjeta = $('.ch-con');
  const avisoEl = $('.ch-falla'), entrada = $<HTMLInputElement>('.ch-di input'), cuentaEl = $('.ch-di small'), rafagaEl = $('.ch-di span');

  let abierto = !matchMedia(PANTALLA_CHICA).matches;
  let yoId = '';
  let historial = new HistorialChat();
  const cubo = new CuboDeRitmo();
  let pestanas: PestanaChat[] = [];
  let activa = '';
  let sitio = '';
  /** En batalla casi todas las teclas son de la batalla: el chat arranca cerrado, Intro lo abre y, al enviar, se cierra y las devuelve (Víctor 16-12). */
  let enBatalla = false;
  let ultimoCanal: CanalChat | null = null;
  let temporizadorAviso = 0;
  let temporizadorRecarga = 0;
  /** De quién es la tarjeta abierta. `seguro`: ya se ha tocado «Bloquear» una vez. */
  let con: { id: string; nombre: string; seguro?: boolean } | null = null;

  const bloqueados = (): Set<string> => new Set(datosSociales()?.bloqueados.map((p) => p.id));
  const guardar = (): void => { if (yoId) guardarHistorial(yoId, historial); };
  const pestanaActiva = (): PestanaChat | undefined => pestanas.find((p) => p.clave === activa);

  function aviso(texto: string): void {
    clearTimeout(temporizadorAviso);
    avisoEl.textContent = texto;
    avisoEl.hidden = !texto;
    if (texto) temporizadorAviso = window.setTimeout(() => aviso(''), AVISO_MS);
  }

  function pintarCanales(): void {
    const p = pestanaActiva();
    cera.style.setProperty('--co', p?.color ?? '');
    titulo.textContent = p?.nombre ?? '';
    entrada.setAttribute('aria-label', `Escribir en ${p?.nombre ?? 'el chat'}`);
    pintarSiCambia(canalesEl, pestanas.map((x) => `<button type="button" data-ch-canal="${escapar(x.clave)}" aria-pressed="${x.clave === activa}" style="--co:${x.color}"><i></i><span>${escapar(x.nombre)}</span>${cuenta(historial.noLeidos(x.clave))}</button>`).join(''));
  }

  function pintarMensajes(): void {
    const ocultos = bloqueados(), alFinal = cuerpo.dataset.canal !== activa || cuerpo.scrollHeight - cuerpo.scrollTop - cuerpo.clientHeight < 40;
    cuerpo.dataset.canal = activa;
    cuerpo.innerHTML = historial.mensajes(activa).filter((m) => !ocultos.has(m.autorId)).map((m) => (m.sistema
      ? `<p class="ch-sis">${escapar(m.texto)}</p>`
      : `<p><time>${hora(m.horaMs)}</time>${m.autorId === yoId ? `<b>${escapar(m.autorNombre)}</b>` : `<button type="button" data-ch-con="${escapar(m.autorId)}">${escapar(m.autorNombre)}</button>`} ${escapar(m.texto)}</p>`)).join('') || '<p class="ch-sis">Nadie ha dicho nada todavía.</p>';
    if (alFinal) cuerpo.scrollTop = cuerpo.scrollHeight;
  }

  function pintarTarjeta(): void {
    const s = datosSociales();
    tarjeta.hidden = !con || !s;
    if (!con || !s) return;
    const { id } = con, b = (accion: string, texto: string, clase = ''): string => `<button type="button" class="${clase}" data-ch-hace="${accion}">${texto}</button>`;
    tarjeta.innerHTML = `<b>${escapar(con.nombre)}</b><small>${fichaPublica(id)}</small><button type="button" class="ch-x" data-ch-suelta aria-label="Cerrar">✕</button><div>${b('susurra', 'Susurrar')}${
      puedeInvitar(s, yoId) && !s.grupo?.miembros.some((m) => m.id === id) ? b('invitarAGrupo', 'Invitar al grupo') : ''}${s.grupo ? '' : b('pedirEntrarEnGrupo', 'Entrar en su grupo')}${
      s.amigos.some((a) => a.id === id) ? b('quitarAmistad', 'Quitar amistad') : s.solicitudesEnviadas.some((a) => a.id === id) ? '' : b('pedirAmistad', 'Pedir amistad')}${b('bloquear', con.seguro ? '¿Seguro? Toca otra vez' : 'Bloquear', 'mal')}</div>`;
  }

  function pintarEntrada(): void {
    const p = pestanaActiva(), quedan = MAX_LETRAS - [...entrada.value].length;
    cuentaEl.textContent = quedan <= 40 ? String(quedan) : '';
    if (!p) return;
    const { lentejas, tope, faltaMs } = cubo.estado(p.canal);
    rafagaEl.innerHTML = Array.from({ length: tope }, (_, i) => `<i${i < lentejas ? ' class="si"' : ''}></i>`).join('');
    clearTimeout(temporizadorRecarga);
    if (faltaMs > 0) temporizadorRecarga = window.setTimeout(pintarEntrada, faltaMs + 30);
  }

  function pintarBoton(): void {
    const sinLeer = historial.totalNoLeidos(pestanas.map((p) => p.clave));
    boton.innerHTML = dibujoA('voz', 34) + cuenta(sinLeer);
    boton.setAttribute('aria-label', sinLeer ? `Abrir el chat, ${sinLeer} sin leer` : 'Abrir el chat');
  }

  function pintar(): void {
    raiz.classList.toggle('abierto', abierto);
    pintarBoton();
    if (!abierto) return;
    historial.marcarLeido(activa);
    pintarCanales();
    pintarMensajes();
    pintarTarjeta();
    pintarEntrada();
  }

  function elegir(clave: string): void {
    activa = clave;
    con = null;
    pintar();
  }

  function abrir(): void {
    abierto = true;
    pintar();
    entrada.focus();
  }
  /** Abre el chat en la conversación privada con ese héroe. */
  function susurrarA(id: string, nombre: string): void {
    historial.abrirPrivado(id, nombre);
    guardar();
    sincronizar();
    activa = claveDeCanal(CanalChat.CANAL_PRIVADO, id);
    con = null;
    abierto = true;
    pintar();
    entrada.focus();
  }
  function cerrar(): void {
    con = null;
    abierto = false;
    if (document.activeElement instanceof HTMLElement && raiz.contains(document.activeElement)) document.activeElement.blur();
    pintar();
  }

  // ---- el sitio: la línea de sistema y qué pestañas hay ----
  function sincronizar(): void {
    const c = op.contexto();
    if (c.yoId !== yoId) {
      yoId = c.yoId;
      historial = yoId ? cargarHistorial(yoId) : new HistorialChat();
      activa = '';
      sitio = '';
    }
    if (c.lugar === 'batalla' && !enBatalla) cerrar();
    enBatalla = c.lugar === 'batalla';
    pestanas = canalesDisponibles(c, historial.privados());
    if (!pestanas.some((p) => p.clave === activa)) activa = pestanas[0]?.clave ?? '';
    const llegada = c.lugar === 'mapa' ? (c.regionNombre ? `Entras en la región de ${c.regionNombre}` : '') : `Entras en ${c.lugar === 'batalla' ? 'la batalla' : c.dentro ?? 'la plaza'}`;
    if (llegada && pestanas[0] && `${c.lugar}:${llegada}` !== sitio) {
      sitio = `${c.lugar}:${llegada}`;
      // al recargar con lo guardado, la misma llegada no se repite
      if (historial.mensajes(pestanas[0].clave).at(-1)?.texto !== llegada) historial.agregar(pestanas[0].clave, { horaMs: Date.now(), autorId: '', autorNombre: '', texto: llegada, sistema: true });
      guardar();
    }
  }

  // ---- lo que llega ----
  const quitarEscucha = alChatTiempoReal((ev) => {
    if (ev.tipo === 'rechazo') {
      if (ultimoCanal !== null) { if (ev.codigo === 'chat.demasiado_rapido') cubo.vaciar(ultimoCanal); else cubo.devolver(ultimoCanal); }
      aviso(ev.mensaje);
      if (abierto) pintarEntrada();
    } else if (ev.tipo === 'dicho') {
      sincronizar();
      const clave = historial.recibir(ev, yoId, bloqueados(), abierto && claveDeCanal(ev.canal, ev.autorId === yoId ? ev.destinoId : ev.autorId) === activa);
      if (clave === null) return;
      guardar();
      sincronizar();
      pintar();
    }
  });

  /** Manda lo escrito; `false` si no salió (se queda escrito, con el aviso de por qué). */
  function enviar(): boolean {
    const p = pestanaActiva();
    const texto = entrada.value.trim();
    if (!p || !texto) return false;
    if ([...texto].length > MAX_LETRAS) { aviso(`Tu mensaje pasa de ${MAX_LETRAS} letras: acórtalo.`); return false; }
    if (!hablarEnChat(p.canal, texto, p.interlocutorId ?? '')) { aviso('No hay conexión con la partida: no se ha enviado.'); return false; }
    ultimoCanal = p.canal;
    cubo.gastar(p.canal);
    entrada.value = '';
    aviso('');
    pintarEntrada();
    return true;
  }

  /** Lo que se hace desde la tarjeta de un nombre. Bloquear no se deshace al vuelo: pide tocarlo dos veces. */
  function hacer(accion: string): void {
    if (!con) return;
    const { id, nombre, seguro } = con;
    if (accion === 'susurra') return susurrarA(id, nombre);
    if (accion === 'bloquear' && !seguro) { con.seguro = true; return pintarTarjeta(); }
    op.ordenar(accion, accion === 'quitarAmistad' ? { heroeId: id } : { nombre });
    con = null;
    pintarTarjeta();
  }

  // ---- eventos ----
  raiz.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest('button'), d = b?.dataset;
    if (!b || !d) return;
    if (b === boton) abrir();
    else if (d.chCierra !== undefined) cerrar();
    else if (d.chCanal) elegir(d.chCanal);
    else if (d.chDi !== undefined) { if (enviar() && enBatalla) cerrar(); }
    else if (d.chHace) hacer(d.chHace);
    else if (d.chSuelta !== undefined) { con = null; pintarTarjeta(); }
    else if (d.chCon) {
      con = con?.id === d.chCon ? null : { id: d.chCon, nombre: b.textContent! };
      pintarTarjeta();
      // si no se puede (no está en el mundo), el servidor lo dice por el chat y sale debajo
      if (con) pedirFicha(con.id, pintarTarjeta);
    }
  });

  // mientras se escribe, ninguna tecla llega al juego
  for (const tipo of ['keydown', 'keyup', 'keypress'] as const) entrada.addEventListener(tipo, (ev) => ev.stopPropagation());
  entrada.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && !ev.isComposing) {
      ev.preventDefault();
      const escrito = !!entrada.value.trim();
      if (escrito && !enviar()) return;
      if (enBatalla) cerrar();
      else if (!escrito) entrada.blur();
    }
    else if (ev.key === 'Escape') cerrar();
  });
  entrada.addEventListener('input', pintarEntrada);

  const teclas = (ev: KeyboardEvent): void => {
    if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === 'Escape' && abierto) { if (con) { con = null; pintarTarjeta(); } else cerrar(); }
    else if (ev.key === 'Enter') {
      const a = document.activeElement;
      // en batalla, Intro es siempre del chat, también con el foco en un botón de la batalla (que si no lo pulsaría)
      if (a && a !== document.body && a.matches(enBatalla ? 'input, textarea, select, [contenteditable]' : 'input, textarea, select, button, [contenteditable]')) return;
      ev.preventDefault();
      abrir();
    }
  };
  document.addEventListener('keydown', teclas);

  sincronizar();
  pintar();

  return {
    /** Con cada refresco de la proyección: solo se repinta si cambió qué canales hay o dónde está el jugador; los mensajes llegan por su cuenta. */
    actualizar(): void {
      const firma = (): string => `${sitio}#${pestanas.map((p) => p.clave).join('|')}`;
      const antes = firma();
      sincronizar();
      if (firma() !== antes) pintar();
    },
    susurrarA,
    cerrar,
    destruir(): void {
      quitarEscucha();
      document.removeEventListener('keydown', teclas);
      clearTimeout(temporizadorAviso);
      clearTimeout(temporizadorRecarga);
      raiz.classList.remove('chat-raiz', 'abierto');
      raiz.innerHTML = '';
    },
  };
}
