// Las teclas de la batalla, en una sola tabla (acción → tecla física, `KeyboardEvent.code`): la batalla (`vista.ts`) y la cámara
// (`vistaCampo.ts`) preguntan aquí qué acción es cada pulsación; el panel de teclas (`hud.ts`) la enseña y deja cambiarla. Pura, sin DOM.

/** Una acción de teclado: su nombre y su sección en el panel, su tecla de fábrica, si lleva Ctrl y si no se puede cambiar. Con Mayús, algunas hacen otra
 * cosa (grupo: guardar; ociosas: elegirlas todas; cámara: ×3), pero Mayús no se configura. */
export interface Accion { id: string; nombre: string; seccion: string; tecla: string; ctrl?: true; fija?: true }

const en = (seccion: string, acciones: Omit<Accion, 'seccion'>[]): Accion[] => acciones.map((a) => ({ ...a, seccion }));

const grupos = Array.from({ length: 9 }, (_, i) => ({ id: `grupo${i + 1}`, nombre: `Grupo ${i + 1}`, tecla: `Digit${i + 1}` }));
// las de `FORMACION`, en su orden; sin el testudo (Víctor, 2026-12-21), su F5 queda libre y las demás guardan su tecla
const formaciones = [['En reposo', 'F1'], ['Línea', 'F2'], ['Dispersa', 'F3'], ['Muro de escudos', 'F4'], ['Cuña', 'F6'], ['Compacta', 'F7'], ['Cuadro', 'F8']].map(([n, t], i) => ({ id: `formacion${i + 1}`, nombre: n!, tecla: t! }));

export const ACCIONES: Accion[] = [
  ...en('Cámara', [
  { id: 'camAdelante', nombre: 'Cámara adelante', tecla: 'KeyW' }, { id: 'camAtras', nombre: 'Cámara atrás', tecla: 'KeyS' },
  { id: 'camIzquierda', nombre: 'Cámara a la izquierda', tecla: 'KeyA' }, { id: 'camDerecha', nombre: 'Cámara a la derecha', tecla: 'KeyD' },
  { id: 'camGiraIzq', nombre: 'Girar a la izquierda', tecla: 'KeyQ' }, { id: 'camGiraDer', nombre: 'Girar a la derecha', tecla: 'KeyE' },
  { id: 'camSube', nombre: 'Subir la cámara', tecla: 'KeyZ' }, { id: 'camBaja', nombre: 'Bajar la cámara', tecla: 'KeyX' },
  { id: 'seguir', nombre: 'Seguir a la escuadra', tecla: 'KeyF' }]),
  ...en('Órdenes', [{ id: 'alto', nombre: 'Alto', tecla: 'KeyH' }, { id: 'retirada', nombre: 'Retirada', tecla: 'KeyR' }, { id: 'carrera', nombre: 'A la carrera', tecla: 'KeyC' }, { id: 'jabalinas', nombre: 'Lanzar jabalinas', tecla: 'KeyL' },
    { id: 'recargar', nombre: 'Retirarse y recargar', tecla: 'KeyY' }, { id: 'empujar', nombre: '¡Empujad! (muro de escudos)', tecla: 'KeyP' },
    { id: 'guardia', nombre: 'Guardia', tecla: 'KeyG' }, { id: 'escaramuza', nombre: 'Escaramuza', tecla: 'KeyV' }, { id: 'voluntad', nombre: 'Disparar a voluntad', tecla: 'KeyT' },
    { id: 'choque', nombre: 'Al choque', tecla: 'KeyB' }, { id: 'volver', nombre: 'Cargar y volver', tecla: 'KeyM' }]),
  ...en('Formaciones', formaciones),
  ...en('Selección', [{ id: 'todas', nombre: 'Todo el ejército', tecla: 'KeyA', ctrl: true, fija: true }, { id: 'quitar', nombre: 'Quitar selección', tecla: 'Backspace' }, { id: 'ociosa', nombre: 'Escuadra ociosa', tecla: 'Period' }]),
  ...en('Grupos', grupos),
  ...en('Pantalla', [{ id: 'lineas', nombre: 'Ver adónde van', tecla: 'Space' }, { id: 'mapa', nombre: 'Mapa y héroes', tecla: 'Tab' }, { id: 'teclas', nombre: 'Este panel', tecla: 'KeyK' },
    { id: 'rendimiento', nombre: 'Rendimiento', tecla: 'F10', fija: true }, { id: 'gizmos', nombre: 'Gizmos', tecla: 'F11', fija: true }]),
];

/** La tecla de cada acción (por su `id`). */
export type Tabla = Record<string, string>;

export const POR_DEFECTO = (): Tabla => Object.fromEntries(ACCIONES.map((a) => [a.id, a.tecla]));

/** Teclas que tienen otro dueño (el chat, Intro, desde el 16-12: antes era «Quitar selección»; el panel de rendimiento, los gizmos, el de administración, la
 * mesa) o cancelan (solo la acción que las trae de fábrica, F4 en la formación, la puede tener); y las que son solo modificador. */
const RESERVADAS = ['Enter', 'NumpadEnter', 'Escape', 'F4', 'F9', 'F10', 'F11', 'F12'];
const MODIFICADORES = /^(Shift|Control|Alt|Meta|OS)(Left|Right)?$/;

/** Cómo se llama una tecla en el panel: «W», «F3», «Espacio», «1»… */
export function nombreDeTecla(code: string): string {
  const raros: Record<string, string> = { Space: 'Espacio', Enter: 'Intro', Period: '.', Comma: ',', Tab: 'Tab', Backspace: 'Retroceso', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Minus: '-', Equal: '=', Slash: '/', Backquote: '`', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\' };
  return raros[code] ?? code.replace(/^(Key|Digit|Numpad)/, (m) => (m === 'Numpad' ? 'Núm ' : ''));
}

/** Cambia la tecla de `accion` a `code`: devuelve la tabla nueva, o por qué no (`error`, en palabras para el jugador). */
export function asignar(tabla: Tabla, accion: string, code: string): { tabla: Tabla } | { error: string } {
  const a = ACCIONES.find((x) => x.id === accion);
  if (!a || a.fija) return { error: 'Esa tecla no se puede cambiar.' };
  if (MODIFICADORES.test(code) || (RESERVADAS.includes(code) && code !== a.tecla)) return { error: `${nombreDeTecla(code)} no se puede usar: tiene otro uso.` };
  const dueno = ACCIONES.find((x) => x.id !== accion && !x.ctrl && tabla[x.id] === code);
  if (dueno) return { error: `${nombreDeTecla(code)} ya es «${dueno.nombre}».` };
  return { tabla: { ...tabla, [accion]: code } };
}

/** La tabla guardada (`texto`, JSON de acción → tecla), completada con las de fábrica; si no se lee o repite una tecla, la de fábrica entera. */
// shortcut: si una tecla guardada choca con una acción nueva se vuelve a la tabla de fábrica entera; con un parche por acción si llegan a ser muchas
export function cargarTeclas(texto: string | null): Tabla {
  const base = POR_DEFECTO();
  let guardada: unknown;
  try { guardada = texto ? JSON.parse(texto) : {}; } catch { return base; }
  if (!guardada || typeof guardada !== 'object') return base;
  const tabla = { ...base };
  for (const a of ACCIONES) {
    const c = (guardada as Record<string, unknown>)[a.id];
    // una reservada guardada (Intro en «Quitar selección», de antes del chat) se queda en la de fábrica
    if (!a.fija && typeof c === 'string' && c && (!RESERVADAS.includes(c) || c === a.tecla)) tabla[a.id] = c;
  }
  // ninguna tecla repetida (lo guardado salió de `asignar`, que no deja repetir; si no, se ha tocado a mano)
  const claves = ACCIONES.map((a) => `${a.ctrl ? '^' : ''}${tabla[a.id]}`);
  return new Set(claves).size === claves.length ? tabla : base;
}

/** La acción de una pulsación: las de Ctrl, con Ctrl (o Cmd) y su tecla; las demás, sin Ctrl, Cmd ni Alt (que son del navegador). */
export function accionDe(tabla: Tabla, e: Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'altKey'>): string | null {
  const ctrl = e.ctrlKey || e.metaKey;
  return ACCIONES.find((a) => tabla[a.id] === e.code && !!a.ctrl === ctrl && (ctrl || !e.altKey))?.id ?? null;
}
