// El chat por canales: un botón con sello de no leídos y, abierto, una tablilla con pestañas, entrada de una línea y las lentejas de la ráfaga.
// Se suscribe él mismo al chat en tiempo real; lo que no hace por sí mismo (grupo, amistad, bloqueo) lo pide por `AccionesDeNombre`.
// Maqueta aprobada: secciones 1-4 y 8 de grupos-amigos-chat.html. Estilos: `estilos/chat.css`. Lógica sin DOM: `chatLogica.ts`.
import { alChatTiempoReal, datosSociales, hablarEnChat, pedirFichaDeHeroe } from '../apiCliente';
import { CanalChat } from '../contrato/gen/bronzeage/v1/session_pb';
import { medallonNivel } from './juegoVisual';
import {
  CuboDeRitmo, HistorialChat, MAX_LETRAS, canalesDisponibles, cargarHistorial, claveDeCanal, guardarHistorial,
  type ContextoChat, type PestanaChat,
} from './chatLogica';

export interface AccionesDeNombre {
  invitarAGrupo(nombre: string): void;
  pedirEntrarEnGrupo(nombre: string): void;
  pedirAmistad(nombre: string): void;
  quitarAmistad(heroeId: string): void;
  bloquear(nombre: string): void;
  esAmigo(heroeId: string): boolean;
  soyLider(): boolean;
  enGrupo(): boolean;
}

type ContextoDeMontaje = ContextoChat & { yoId: string; yoNombre: string; regionNombre?: string; lugarNombre?: string };
interface Opciones { contexto: () => ContextoDeMontaje; acciones: AccionesDeNombre; escapar: (s: string) => string }

/** Bajo estas medidas (móvil apaisado) el chat arranca cerrado. */
const PANTALLA_CHICA = '(max-height: 820px), (max-width: 820px)';
const AVISO_MS = 6000;
const ICONO_CHAT = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 5h16v11H11l-5 4v-4H4z" stroke-linejoin="round"/><path d="M8 9h8M8 12h5" stroke-linecap="round"/></svg>';
const hora = (ms: number): string => new Date(ms).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
const sello = (n: number): string => (n > 0 ? `<span class="chat-sello">${n > 9 ? '9+' : n}</span>` : '');

export function montarChat(raiz: HTMLElement, op: Opciones): { actualizar(): void; susurrarA(id: string, nombre: string): void; destruir(): void } {
  const { acciones, escapar: e } = op;
  raiz.classList.add('chat-raiz');
  raiz.innerHTML = `
    <button type="button" class="chat-boton" title="Chat (Intro)" aria-label="Abrir el chat"></button>
    <section class="chat-tablilla" aria-label="Chat">
      <div class="chat-cab"><div class="chat-pestanas" role="tablist"></div><button type="button" class="chat-cerrar" title="Cerrar el chat (Esc)" aria-label="Cerrar el chat">✕</button></div>
      <div class="chat-cuerpo" role="log" aria-live="polite"></div>
      <div class="chat-aviso" role="alert" hidden></div>
      <div class="chat-entrada"><span class="chat-canal"></span><input class="chat-texto" type="text" autocomplete="off" spellcheck="false" placeholder="Escribe y pulsa Intro…" aria-label="Mensaje"><span class="chat-cuenta"></span><span class="chat-rafaga" title="Mensajes que puedes mandar seguidos"></span></div>
    </section>`;
  const $ = <T extends HTMLElement>(s: string): T => raiz.querySelector<T>(s)!;
  const boton = $('.chat-boton'), pestanasEl = $('.chat-pestanas'), cuerpo = $('.chat-cuerpo');
  const avisoEl = $('.chat-aviso'), canalEl = $('.chat-canal'), entrada = $<HTMLInputElement>('.chat-texto'), cuentaEl = $('.chat-cuenta'), rafagaEl = $('.chat-rafaga');
  boton.innerHTML = ICONO_CHAT;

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
  let menu: HTMLElement | null = null;

  const bloqueados = (): Set<string> => new Set(datosSociales()?.bloqueados.map((p) => p.id));
  const guardar = (): void => { if (yoId) guardarHistorial(yoId, historial); };
  const pestanaActiva = (): PestanaChat | undefined => pestanas.find((p) => p.clave === activa);

  function aviso(texto: string): void {
    clearTimeout(temporizadorAviso);
    avisoEl.textContent = texto;
    avisoEl.hidden = !texto;
    if (texto) temporizadorAviso = window.setTimeout(() => aviso(''), AVISO_MS);
  }

  function pintarPestanas(): void {
    pestanasEl.innerHTML = pestanas.map((p) => `<button type="button" role="tab" class="faccion-pestana chat-pestana${p.clave === activa ? ' activo' : ''}" data-clave="${e(p.clave)}" style="--c:${p.color}" aria-selected="${p.clave === activa}">${e(p.nombre)}${sello(historial.noLeidos(p.clave))}</button>`).join('');
  }

  function pintarMensajes(): void {
    const ocultos = bloqueados();
    const color = pestanaActiva()?.color ?? '';
    cuerpo.innerHTML = historial.mensajes(activa).filter((m) => !ocultos.has(m.autorId)).map((m) => (m.sistema
      ? `<div class="chat-msg chat-sistema">${e(m.texto)}</div>`
      : `<div class="chat-msg"><time>${hora(m.horaMs)}</time><b class="chat-nombre" style="color:${color}" data-id="${e(m.autorId)}" data-nombre="${e(m.autorNombre)}">${e(m.autorNombre)}</b> ${e(m.texto)}</div>`)).join('');
    cuerpo.scrollTop = cuerpo.scrollHeight;
  }

  function pintarEntrada(): void {
    const p = pestanaActiva();
    canalEl.textContent = p?.interlocutorId ? `Privado: ${p.nombre}` : (p?.nombre ?? '');
    canalEl.style.color = p?.color ?? '';
    const n = [...entrada.value].length;
    cuentaEl.textContent = n >= MAX_LETRAS - 40 ? `${n}/${MAX_LETRAS}` : '';
    cuentaEl.classList.toggle('al', n > MAX_LETRAS);
    if (!p) return;
    const { lentejas, tope, faltaMs } = cubo.estado(p.canal);
    rafagaEl.innerHTML = Array.from({ length: tope }, (_, i) => `<s${i < lentejas ? '' : ' class="v"'}></s>`).join('');
    clearTimeout(temporizadorRecarga);
    if (faltaMs > 0) temporizadorRecarga = window.setTimeout(pintarEntrada, faltaMs + 30);
  }

  function pintarBoton(): void {
    const sinLeer = historial.totalNoLeidos(pestanas.map((p) => p.clave));
    boton.innerHTML = ICONO_CHAT + sello(sinLeer);
    boton.setAttribute('aria-label', sinLeer ? `Abrir el chat, ${sinLeer} sin leer` : 'Abrir el chat');
  }

  function pintar(): void {
    raiz.classList.toggle('abierto', abierto);
    pintarBoton();
    if (!abierto) return;
    historial.marcarLeido(activa);
    pintarPestanas();
    pintarMensajes();
    pintarEntrada();
  }

  function elegir(clave: string): void {
    activa = clave;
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
    abierto = true;
    pintar();
    entrada.focus();
  }
  function cerrar(): void {
    cerrarMenu();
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
    const llegada = c.lugar === 'mapa' ? (c.regionNombre ? `Entras en la región de ${c.regionNombre}` : '') : `Entras en ${c.lugarNombre ?? (c.lugar === 'batalla' ? 'la batalla' : 'la plaza')}`;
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

  // ---- menú de nombre y tarjeta ----
  function cerrarMenu(): void { menu?.remove(); menu = null; }

  function colocar(el: HTMLElement, x: number, y: number): void {
    raiz.append(el);
    el.style.left = `${Math.max(4, Math.min(x, innerWidth - el.offsetWidth - 4))}px`;
    el.style.top = `${Math.max(4, Math.min(y - el.offsetHeight, innerHeight - el.offsetHeight - 4))}px`;
    menu = el;
  }

  function abrirMenu(id: string, nombre: string, x: number, y: number): void {
    cerrarMenu();
    const sociales = datosSociales();
    const deMiGrupo = !!sociales?.grupo?.miembros.some((m) => m.id === id);
    const items: [string, string, string][] = [['susurrar', '✉', 'Susurrar']];
    if (!deMiGrupo && (acciones.soyLider() || !acciones.enGrupo())) items.push(['invitar', '⚑', 'Invitar al grupo']);
    if (!acciones.enGrupo()) items.push(['pedirEntrar', '⤷', 'Pedir entrar en su grupo']);
    if (acciones.esAmigo(id)) items.push(['quitarAmistad', '✂', 'Quitar amistad']);
    else if (!sociales?.solicitudesEnviadas.some((p) => p.id === id)) items.push(['pedirAmistad', '✚', 'Pedir amistad']);
    items.push(['bloquear', '⊘', 'Bloquear']);
    const el = document.createElement('div');
    el.className = 'chat-menu';
    el.dataset.id = id;
    el.dataset.nombre = nombre;
    el.innerHTML = `<div class="chat-menu-cab">${e(nombre)}</div>${items.map(([a, i, t]) => `<button type="button" class="chat-menu-it" data-accion="${a}"><span class="ic">${i}</span>${t}</button>`).join('')}`;
    colocar(el, x, y);
  }

  function hacer(accion: string, id: string, nombre: string, it: HTMLElement): void {
    if (accion === 'bloquear' && !it.classList.contains('confirmar')) {
      // bloquear no avisa a la otra parte y no se deshace al vuelo: pide un segundo clic
      it.classList.add('confirmar');
      it.innerHTML = '<span class="ic">⊘</span>¿Seguro? Otro clic para bloquear';
      return;
    }
    cerrarMenu();
    if (accion === 'susurrar') susurrarA(id, nombre);
    else if (accion === 'invitar') acciones.invitarAGrupo(nombre);
    else if (accion === 'pedirEntrar') acciones.pedirEntrarEnGrupo(nombre);
    else if (accion === 'pedirAmistad') acciones.pedirAmistad(nombre);
    else if (accion === 'quitarAmistad') acciones.quitarAmistad(id);
    else if (accion === 'bloquear') { acciones.bloquear(nombre); pintar(); }
  }

  function abrirTarjeta(id: string, nombre: string, x: number, y: number): void {
    // si no se puede (no conectado), el servidor ya manda su rechazo por el chat y sale en el aviso
    pedirFichaDeHeroe(id).then((f) => {
      cerrarMenu();
      const el = document.createElement('div');
      el.className = 'chat-menu chat-tarjeta';
      el.innerHTML = `${medallonNivel(f.nivel)}<div><h4>${e(f.nombre || nombre)}</h4><div>${f.faccionNombre ? `Facción: <b>${e(f.faccionNombre)}</b>` : 'Sin Facción'}</div><div>Nivel ${f.nivel}</div></div>`;
      colocar(el, x, y);
    }, () => {});
  }

  // ---- eventos ----
  raiz.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    const pestana = t.closest<HTMLElement>('.chat-pestana');
    const nombre = t.closest<HTMLElement>('.chat-nombre');
    const item = t.closest<HTMLElement>('.chat-menu-it');
    if (t.closest('.chat-boton')) abrir();
    else if (t.closest('.chat-cerrar')) cerrar();
    else if (pestana) { cerrarMenu(); elegir(pestana.dataset.clave!); }
    else if (item && menu) hacer(item.dataset.accion!, menu.dataset.id!, menu.dataset.nombre!, item);
    else if (nombre && nombre.dataset.id !== yoId) {
      if (ev.shiftKey) abrirTarjeta(nombre.dataset.id!, nombre.dataset.nombre!, ev.clientX, ev.clientY);
      else abrirMenu(nombre.dataset.id!, nombre.dataset.nombre!, ev.clientX, ev.clientY);
    }
  });
  // el menú y la tarjeta se van con un clic fuera
  const clicFuera = (ev: PointerEvent): void => { if (menu && !menu.contains(ev.target as Node) && !(ev.target as HTMLElement).closest('.chat-nombre')) cerrarMenu(); };
  document.addEventListener('pointerdown', clicFuera);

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
    if (ev.key === 'Escape' && (abierto || menu)) { if (menu) cerrarMenu(); else cerrar(); }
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
    destruir(): void {
      quitarEscucha();
      document.removeEventListener('pointerdown', clicFuera);
      document.removeEventListener('keydown', teclas);
      clearTimeout(temporizadorAviso);
      clearTimeout(temporizadorRecarga);
      cerrarMenu();
      raiz.classList.remove('chat-raiz', 'abierto');
      raiz.innerHTML = '';
    },
  };
}
