// La puerta del juego: entrar o crear la cuenta, con la Guía a un lado y las Novedades al otro. Lo que rechaza el servidor va junto al campo que toca y lo
// escrito no se pierde. Si la cuenta se crea pero no se puede entrar, se pasa a «Entrar» con el nick puesto. Su CSS, `estilos/entrada.css`.
import { version } from '../../package.json';
import changelog from '../../CHANGELOG.md?raw';
import { dibujo, figura } from '../dibujos/dibujos';
import { svgEmblema } from '../sigilo/emblemas';
import { leerNovedades } from './novedades';

/** El estado HTTP de un `ApiError` de `apiCliente.ts` (sin importarlo: esta pantalla no arrastra la sesión). */
const estadoDe = (err: unknown): number | undefined => {
  const s = err instanceof Error ? (err as Error & { status?: unknown }).status : undefined;
  return typeof s === 'number' ? s : undefined;
};

export interface AccionesAcceso {
  /** `POST /v1/registro`. */
  registrar: (nick: string, clave: string, codigo?: string) => Promise<void>;
  /** `POST /v1/sesiones` y lo que haga falta para seguir (guardar la sesión, enrutar). */
  entrar: (nick: string, clave: string) => Promise<void>;
  mensajeError: (err: unknown) => string;
  escapar: (s: string) => string;
}

type Campo = 'nick' | 'clave' | 'repetir' | 'codigo';
type Errores = Partial<Record<Campo, string>>;

const NICK = /^[\p{L}\p{N}_.-]{3,32}$/u;
const largoDe = (s: string): number => [...s].length;

/** Las comprobaciones del motor (`crates/acceso`, `validar`), antes de mandar. */
export function validarRegistro(nick: string, clave: string, repetir: string): Errores {
  const e: Errores = {};
  const n = nick.trim();
  if (!n) e.nick = 'Escribe un nick.';
  else if (largoDe(n) < 3 || largoDe(n) > 32) e.nick = 'El nick tiene de 3 a 32 caracteres.';
  else if (!NICK.test(n)) e.nick = 'Solo letras, cifras, «_», «-» o «.» (sin espacios).';
  const largo = largoDe(clave);
  if (!clave) e.clave = 'Escribe una contraseña.';
  else if (largo < 8) e.clave = `Al menos 8 caracteres (llevas ${largo}).`;
  else if (largo > 128) e.clave = 'Como mucho 128 caracteres.';
  if (!e.clave && repetir !== clave) e.repetir = 'No coincide con la contraseña.';
  return e;
}

const primeraMayuscula = (s: string): string => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** La Guía del jugador, `public/wiki/`, en otra pestaña para no perder lo escrito. */
export const tarjetaGuia = (base: string): string =>
  `<a class="ent-guia" href="${base}wiki/index.html" target="_blank" rel="noopener">${dibujo('guia')}<span><b>Guía del jugador</b><small>Tu héroe, tu primera plaza, reclutar y combatir, paso a paso</small></span></a>`;

const GUARDIAS: [string, string][] = [['espada_escudo_mediano', '#e0b23f'], ['lanza_escudo_redondo', '#4f8fe8'], ['arco_lanza', '#4fb39a'], ['hacha_dos_manos', '#d9493a']];
const guardia = (i: number): string => `<span style="--faccion:${GUARDIAS[i]![1]}">${figura(`h-${GUARDIAS[i]![0]}`, 208)}</span>`;

const fechaLarga = (iso: string): string => new Date(`${iso}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' });

export function montarAcceso(app: HTMLElement, a: AccionesAcceso, inicial: { nick?: string; error?: string } = {}): void {
  const e = a.escapar;
  const st = { crear: false, conCodigo: false, verClave: false, enviando: false, aviso: '', error: inicial.error ?? '', errores: {} as Errores };
  const escrito: Record<Campo, string> = { nick: inicial.nick ?? '', clave: '', repetir: '', codigo: '' };

  const campo = (id: string, c: Campo, etiqueta: string, autocompletar: string, { max = 128, ayuda = '', nota = '' } = {}): string => `<label class="ent-campo${st.errores[c] ? ' ent-mal' : ''}"><span>${etiqueta}</span>
      <span class="ent-in"><input id="${id}" data-campo="${c}" type="${(c === 'clave' || c === 'repetir') && !st.verClave ? 'password' : 'text'}" maxlength="${max}" autocomplete="${autocompletar}" spellcheck="false"${st.errores[c] ? ' aria-invalid="true"' : ''} />${nota}</span>
      ${st.errores[c] ? `<small class="ent-fallo" role="alert">${e(st.errores[c]!)}</small>` : ayuda ? `<small>${ayuda}</small>` : ''}</label>`;
  const ojo = (): string => `<button type="button" class="ent-ojo" data-ojo aria-pressed="${st.verClave}" aria-label="Ver la contraseña"><svg viewBox="0 0 100 100" aria-hidden="true">${svgEmblema('ojo_udyat', 'currentColor', 'none')}</svg></button>`;
  const enviar = (texto: string, mientras: string, id = ''): string => `<button type="submit" class="acto fuerte ent-gran"${id}${st.enviando ? ' disabled' : ''}>${st.enviando ? `<i class="ent-gira"></i>${mientras}` : texto}</button>`;
  const formulario = (): string => st.crear
    ? `<form id="form-registro" novalidate>
        ${campo('reg-nick', 'nick', 'Nick', 'username', { max: 32, ayuda: 'El de tu cuenta, no el de tu héroe. Letras, cifras, «_», «-» y «.»' })}
        ${campo('reg-clave', 'clave', 'Contraseña', 'new-password', { nota: ojo() })}
        <p class="ent-cuentas"><span>${'<i></i>'.repeat(8)}</span><small>Al menos 8</small></p>
        ${campo('reg-repetir', 'repetir', 'Otra vez la contraseña', 'new-password', { nota: '<i class="ent-ok" hidden>✓</i>' })}
        ${st.conCodigo ? campo('reg-codigo', 'codigo', 'Código de invitación', 'off', { ayuda: 'Te lo da quien lleva el servidor.' }) : '<button type="button" class="ent-enlace" data-codigo>Tengo un código de invitación</button>'}
        ${enviar('Crear cuenta', 'Creando la cuenta')}</form>`
    : `<form id="form-entrar" novalidate>
        ${campo('input-usuario', 'nick', 'Nick', 'username')}
        ${campo('input-clave', 'clave', 'Contraseña', 'current-password', { nota: ojo() })}
        ${enviar('Entrar', 'Entrando', ' id="btn-login-submit"')}</form>`;
  const novedades = leerNovedades(changelog).map((v) => `<section><h3>${v.fecha ? fechaLarga(v.fecha) : ''} <small>${e(v.version)}</small></h3><ul>${v.vinetas.map((t) => `<li>${e(t)}</li>`).join('')}</ul></section>`).join('');

  /** Lo escrito en el formulario que está en pantalla: también lo que puso el gestor de contraseñas. */
  const campos = (): HTMLInputElement[] => Array.from(app.querySelectorAll<HTMLInputElement>('[data-campo]'));
  const leer = (): void => { for (const i of campos()) escrito[i.dataset.campo as Campo] = i.value; };

  const pintarClave = (): void => {
    const n = largoDe(escrito.clave), ok = app.querySelector<HTMLElement>('.ent-ok');
    app.querySelector('.ent-cuentas')?.classList.toggle('ent-ya', n > 7);
    app.querySelectorAll('.ent-cuentas i').forEach((x, i) => x.classList.toggle('ll', i < n));
    if (ok) ok.hidden = !n || escrito.clave !== escrito.repetir;
  };

  const pintar = (foco?: Campo): void => {
    app.innerHTML = `<div class="ent ent-acceso${st.crear ? ' ent-crear' : ''}">
      <div class="ent-suelo"></div><div class="ent-guardia ent-gi">${guardia(0)}${guardia(1)}</div><div class="ent-guardia ent-gd">${guardia(2)}${guardia(3)}</div>
      <div class="ent-puerta"><div class="ent-dintel"><h1>Bronze Age Collapse</h1></div><div class="ent-vano"><div class="ent-hoja">
        <nav class="losa-lengua">${['Entrar', 'Crear cuenta'].map((t, i) => `<button type="button" data-crear="${i}" aria-pressed="${st.crear === !!i}">${t}</button>`).join('')}</nav>
        ${st.aviso ? `<p class="ent-nota">${e(st.aviso)}</p>` : ''}${st.error ? `<p class="ent-nota ent-roja" role="alert">${e(st.error)}</p>` : ''}
        ${formulario()}</div></div></div>
      <nav class="ent-sellos"><button type="button" data-novedades>${dibujo('rollo')}Novedades</button>${tarjetaGuia(import.meta.env.BASE_URL ?? '/')}</nav>
      <aside class="ent-novedades" aria-label="Novedades"><div class="ent-rollo"><div><h2>Novedades</h2>${novedades}</div><button type="button" class="losa-x" data-novedades aria-label="Cerrar">✕</button></div></aside>
      <small class="ent-version">Versión ${version}</small></div>`;
    // Las contraseñas no van en el HTML.
    for (const i of campos()) i.value = escrito[i.dataset.campo as Campo];
    pintarClave();
    cablear();
    const objetivo = foco ? app.querySelector<HTMLInputElement>(`[data-campo="${foco}"]`) : campos().find((i) => !i.value);
    objetivo?.focus();
    if (foco && st.errores[foco]) objetivo?.select();
  };

  /** Comprueba, manda y, si algo falla, lo pone junto a su campo. */
  const mandar = async (errores: Errores, accion: () => Promise<void>, alFallar: (err: unknown) => Campo | undefined): Promise<void> => {
    st.errores = errores; st.error = ''; st.aviso = '';
    const primero = (['nick', 'clave', 'repetir'] as const).find((c) => errores[c]);
    if (primero) { pintar(primero); return; }
    st.enviando = true; pintar();
    try { await accion(); } catch (err) { st.enviando = false; pintar(alFallar(err)); }
  };

  const cablear = (): void => {
    for (const i of campos()) i.addEventListener('input', () => {
      leer(); pintarClave();
      // al corregir un campo, su aviso se va
      const g = i.closest('.ent-mal');
      g?.classList.remove('ent-mal');
      g?.querySelector('.ent-fallo')?.remove();
    });
    app.querySelectorAll<HTMLButtonElement>('[data-crear]').forEach((b) => b.addEventListener('click', () => {
      const crear = b.dataset.crear === '1';
      if (crear === st.crear || st.enviando) return;
      leer();
      Object.assign(st, { crear, error: '', aviso: '', errores: {} });
      pintar();
    }));
    app.querySelector('[data-codigo]')?.addEventListener('click', () => { leer(); st.conCodigo = true; pintar('codigo'); });
    app.querySelector('[data-ojo]')?.addEventListener('click', (ev) => {
      st.verClave = !st.verClave;
      (ev.currentTarget as HTMLElement).setAttribute('aria-pressed', String(st.verClave));
      for (const i of campos()) if (i.dataset.campo === 'clave' || i.dataset.campo === 'repetir') i.type = st.verClave ? 'text' : 'password';
    });
    const rollo = app.querySelector('.ent-novedades');
    app.querySelectorAll('[data-novedades]').forEach((b) => b.addEventListener('click', () => rollo?.classList.toggle('ent-abierto')));
    rollo?.addEventListener('click', (ev) => { if (ev.target === rollo) rollo.classList.remove('ent-abierto'); });

    app.querySelector('#form-entrar')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (st.enviando) return;
      leer();
      escrito.nick = escrito.nick.trim();
      const errores: Errores = {};
      if (!escrito.nick) errores.nick = 'Escribe tu nick.';
      if (!escrito.clave) errores.clave = 'Escribe tu contraseña.';
      void mandar(errores, () => a.entrar(escrito.nick, escrito.clave), (err) => {
        if (estadoDe(err) !== 401) { st.error = a.mensajeError(err); return undefined; }
        st.errores.clave = 'Nick o contraseña incorrectos.';
        return 'clave';
      });
    });

    app.querySelector('#form-registro')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (st.enviando) return;
      leer();
      const nick = escrito.nick.trim(), codigo = escrito.codigo.trim();
      let creada = false;
      void mandar(validarRegistro(nick, escrito.clave, escrito.repetir), async () => {
        await a.registrar(nick, escrito.clave, codigo || undefined);
        creada = true;
        await a.entrar(nick, escrito.clave);
      }, (err) => {
        const status = estadoDe(err);
        if (creada) {
          st.crear = false;
          st.aviso = `Cuenta «${nick}» creada. Entra con tu contraseña.`;
          st.error = a.mensajeError(err);
          return 'clave';
        }
        const msg = status === undefined ? a.mensajeError(err) : primeraMayuscula((err as Error).message);
        if (status === 409) { st.errores.nick = 'Ese nick ya existe: elige otro.'; return 'nick'; }
        if (status === 403) {
          st.conCodigo = true;
          st.errores.codigo = codigo ? 'El código de invitación no coincide.' : 'Este servidor pide un código de invitación.';
          return 'codigo';
        }
        if (status === 400 && /nick/i.test(msg)) { st.errores.nick = `${msg}.`; return 'nick'; }
        if (status === 400 && /clave/i.test(msg)) { st.errores.clave = `${msg.replace(/^La clave/, 'La contraseña')}.`; return 'clave'; }
        st.error = status === 400 ? msg : a.mensajeError(err);
        return undefined;
      });
    });
  };

  pintar();
}
