// Las misiones, sin pintar (`Docs/Mechanics/Misiones.md`): las tuyas, las de la plaza donde estás dentro, las de tu Facción y los encargos que has cogido de un tablón. Las primeras se activan solas al
// cumplirse su previa. «Seguir» una la fija en pantalla (`misionesEnPantalla.ts`): se guarda en este navegador, por partida y héroe. La recompensa se pide con `reclamarRecompensa`.
import { textosDeMisiones, type ProyeccionJugador } from '../apiCliente';
import type { EncargoDeTablon, Mision } from '../tiposDominio';
import { estadoCliente } from './estadoCliente';
import { premiosDeEncargo, premiosDeMision, type CobroMision, type Premio } from './recompensasMision';
import { aLaVista, blancoDelEncargo, claveDeEncargo, cobrablesDeTablon, cuanto, hecho, laTuya, pasaDeMedallas, plazoDe, porCobrarDe, quienCobra, tablonDePlaza, tablones, titulo, type DuenoTablon } from './tablonLogica';

/** Lo que se sigue como mucho a la vez (decisión de Víctor del 2026-10-27). */
export const MAX_SEGUIDAS = 3;

/** Textos de reserva mientras el motor no publique su catálogo en `GET /v1/datos` (pedido el 2026-10-27; allí mandan los suyos). */
const TEXTOS: Record<string, { titulo: string; texto: string }> = {
  H1: { titulo: 'Primeros pasos', texto: 'Sal al mundo desde tu plaza o tu campamento.' },
  H3: { titulo: 'Hasta el final del camino', texto: 'Marcha y llega a tu destino.' },
  H4: { titulo: 'Repostar', texto: 'Rellena los víveres de tu columna en una plaza, una avanzada o un campamento.' },
  H5: { titulo: 'Ciudadano', texto: 'Entra en una Facción.' },
  H6: { titulo: 'Tu primera escuadra', texto: 'Recluta una escuadra nueva.' },
  H7: { titulo: 'Un ejército de verdad', texto: 'Recluta 50 de infantería, 25 de tiro y 10 de caballería.' },
  H8: { titulo: 'Juntos', texto: 'Únete a un ejército o a una convocatoria.' },
  H9: { titulo: 'Bautismo de fuego', texto: 'Combate en una batalla.' },
  H10: { titulo: 'Limpieza de caminos', texto: 'Destruye un campamento de bandidos.' },
  H11: { titulo: 'Tesoro escondido', texto: 'Abre un alijo.' },
  H12: { titulo: 'Manos a la obra', texto: 'Entrega materiales a la obra de un pueblo o de una avanzada.' },
  H13: { titulo: 'Forjar al héroe', texto: 'Reparte tus puntos de atributo.' },
  A1: { titulo: 'La aldea', texto: 'Funda una aldea agrícola.' },
  A2: { titulo: 'Abrir el mercado', texto: 'Ten un Mercado activo.' },
  A3: { titulo: 'Primer barracón', texto: 'Ten un Barracón activo.' },
  A4: { titulo: 'Crecer', texto: 'Sube la plaza a nivel 2.' },
  A5: { titulo: 'El primer pueblo', texto: 'Completa un pueblo.' },
  A6: { titulo: 'Oficios', texto: 'Ten algún artesano.' },
  A7: { titulo: 'Murallas', texto: 'Completa un recinto de la muralla.' },
  A8: { titulo: 'Avanzada', texto: 'Completa una avanzada.' },
  A9: { titulo: 'Ciudad', texto: 'Sube la plaza a nivel 3.' },
  A10: { titulo: 'Nobleza', texto: 'Ten algún noble.' },
  A11: { titulo: 'Resistir', texto: 'Resiste un asedio.' },
  F1: { titulo: 'Una capital', texto: 'Funda la primera plaza de tu Facción.' },
  F2: { titulo: 'Repartir cargos', texto: 'Nombra un Embajador o un cargo local.' },
  F3: { titulo: 'Expansión', texto: 'Funda 2 plazas.' },
  F4: { titulo: 'Un reino', texto: 'Funda 5 plazas.' },
  F5: { titulo: 'Progreso', texto: 'Adopta una tecnología.' },
  F6: { titulo: 'Gobernar', texto: 'Elige la decisión de una ciudad.' },
  F7: { titulo: 'Comercio', texto: 'Cierra un trato con otra Facción.' },
  F8: { titulo: 'Rutas comerciales', texto: 'Cierra 5 tratos con otras Facciones.' },
  F9: { titulo: 'Aliados', texto: 'Acepta una alianza.' },
  F10: { titulo: 'Paz en la región', texto: 'Destruid 5 campamentos de bandidos.' },
  F11: { titulo: 'Conquista', texto: 'Conquista una plaza.' },
  F12: { titulo: 'Cantares', texto: 'Empieza una épica.' },
};

/** Cómo se lee cada contador bajo su barra («12 / 50 infantería»). */
const CONTADOR: Record<string, string> = {
  salidas: 'salidas', llegadas: 'llegadas', repostajes: 'repostajes', ciudadania: 'Facción', escuadrones: 'escuadras nuevas',
  infanteria: 'infantería', tiro: 'tiro', caballeria: 'caballería', uniones: 'uniones', batallas: 'batallas', bandidos: 'campamentos de bandidos',
  alijos: 'alijos', entregas: 'entregas', atributos: 'repartos de atributos', mercado: 'Mercado', barracon: 'Barracón', nivel: 'nivel', pueblos: 'pueblos',
  artesanos: 'artesanos', nobles: 'nobles', recintos: 'recintos', avanzadas: 'avanzadas', asedios: 'asedios resistidos', aldeas: 'aldeas', capital: 'capital',
  cargos: 'cargos', fundaciones: 'fundaciones', tecnologias: 'tecnologías', decisiones: 'decisiones', tratos: 'tratos', aliados: 'alianzas',
  conquistas: 'conquistas', epicas: 'épicas', carga: 'entregado', horas: 'horas de guardia', encargo: 'por cumplir',
};

/** Título y texto de una misión: los del motor (catálogo de `GET /v1/datos`) si ya los publica, si no los de reserva. */
export function textoDeMision(id: string, propio?: { titulo?: string; texto?: string }): { titulo: string; texto: string; explicacion?: string } {
  const delMotor = textosDeMisiones();
  const base = delMotor?.misiones[id] ?? TEXTOS[id] ?? { titulo: id, texto: '' };
  return { ...base, ...(propio?.titulo && { titulo: propio.titulo }), ...(propio?.texto && { texto: propio.texto }) };
}

/** El nombre de un contador bajo su barra: el del motor si ya lo publica, si no el de reserva. */
export function nombreDeContador(c: string): string {
  return textosDeMisiones()?.contadores[c] ?? CONTADOR[c] ?? c;
}

type DuenoCadena = 'heroe' | 'plaza' | 'faccion';
export type DuenoMision = DuenoCadena | 'tablon';
const DUENOS: readonly DuenoMision[] = ['heroe', 'plaza', 'faccion', 'tablon'];

/** Una misión como se enseña, venga de donde venga. */
export interface MisionVista extends Pick<Mision, 'id' | 'estado' | 'condiciones'> {
  /** La que la distingue de todas: «heroe:H7», «tablon:as-3:encargo-2». */
  clave: string;
  dueno: DuenoMision;
  duenoId: string;
  titulo: string;
  texto: string;
  explicacion?: string;
  premios: Premio[];
  /** Por qué no la cobras tú; vacío, si la cobras tú. */
  quien: string;
  /** De un encargo, la cosa a la que apunta. */
  dibujo?: { id: string; color: string };
}

/** Las de la guía de quien llega (`capitulos.ts`) y las del tablón del campamento (`tablonCampamento.ts`): van en su sitio, no con las demás. */
export const esDeGuia = (id: string): boolean => /^C\d/.test(id);
export const esDelCampamento = (id: string): boolean => /^T\d/.test(id);

const COBRO: Record<DuenoCadena, CobroMision> = { heroe: 'personal', plaza: 'plaza', faccion: 'faccion' };

/** Un encargo que has cogido, como una misión más. */
function deEncargo(p: ProyeccionJugador, d: DuenoTablon, e: EncargoDeTablon): MisionVista[] {
  const mia = laTuya(p, e), b = blancoDelEncargo(p, d, e.objetivo), plazo = plazoDe(p, e.hasta), guardia = e.objetivo.tipo === 'guarnicion', enHoras = (n: number): number => (guardia ? Math.floor(n / 60) : Math.floor(n));
  return !mia || (mia.cumplida && !porCobrarDe(p, e)) ? [] : [{
    clave: claveDeEncargo(d, e), dueno: 'tablon', duenoId: d.id, id: e.id, titulo: titulo(e.objetivo, b), texto: `${cuanto({ ...e, puestos: 1 }).filter(Boolean).join(' ')}, ${plazo.ya ? `quedan ${plazo.texto}` : `${mia.cumplida ? 'se recoge ' : ''}hasta ${plazo.texto}`}.`,
    estado: mia.cumplida ? 'cumplida' : 'activa', condiciones: [{ contador: guardia ? 'horas' : e.objetivo.recurso ? 'carga' : 'encargo', avance: enHoras(hecho(p, e, mia)), umbral: enHoras(e.cantidad) }],
    premios: premiosDeEncargo(e.paga), quien: mia.cumplida && pasaDeMedallas(p, e) ? 'Mañana lo recoges' : '', dibujo: { id: b.dibujo, color: b.color },
  }];
}

/** Las misiones de un dueño que se ven ahora. */
export function misionesDe(p: ProyeccionJugador, dueno: DuenoMision): MisionVista[] {
  if (dueno === 'tablon') return tablones(p).flatMap((d) => aLaVista(p, d).flatMap((e) => deEncargo(p, d, e)));
  const m = p.misiones, duenoId = dueno === 'heroe' ? p.heroeId : dueno === 'plaza' ? m?.plazaId : p.faccionId;
  if (!duenoId) return [];
  const quien = dueno === 'heroe' ? '' : quienCobra(p, dueno, duenoId);
  return (m?.[dueno] ?? []).map((x) => ({
    clave: `${dueno}:${x.id}`, dueno, duenoId, id: x.id, ...textoDeMision(x.id, x), estado: x.estado, condiciones: x.condiciones, quien,
    premios: premiosDeMision({ participacion: x.participacion, xp: x.recompensaExperiencia }, x.recompensas, COBRO[dueno]),
  }));
}
export const laMision = (p: ProyeccionJugador, clave: string): MisionVista | undefined => misionesDe(p, clave.split(':')[0] as DuenoMision).find((m) => m.clave === clave);

const cumplidas = (p: ProyeccionJugador, dueno: DuenoMision): number => misionesDe(p, dueno).filter((m) => m.estado === 'cumplida' && !m.quien).length;
/** Lo que puedes cobrar tú en cada pestaña: las tuyas, con tus encargos; las de la plaza, con los de su tablón. */
export const porCobrar = (p: ProyeccionJugador, dueno: DuenoCadena): number => cumplidas(p, dueno) + (dueno === 'heroe' ? cumplidas(p, 'tablon') : dueno === 'plaza' ? cobrablesDeTablon(p, tablonDePlaza(p)).length : 0);
/** Lo que avisa el estandarte de Misiones. */
export const misionesPorReclamar = (p: ProyeccionJugador): number => DUENOS.reduce((n, d) => n + cumplidas(p, d), 0);

/** Lo hecho de una misión, de 0 a 1. */
export const parteHecha = (m: Pick<MisionVista, 'condiciones'>): number => (m.condiciones.length ? m.condiciones.reduce((s, c) => s + Math.min(1, c.avance / Math.max(1, c.umbral)), 0) / m.condiciones.length : 1);

// ---------------------------------------------------------------- seguir (en este navegador, por partida y héroe)

interface Seguimiento { seguidas: string[]; conocidas: string[]; nuevas: string[]; plegado: boolean }
let seguimiento: Seguimiento | null = null;
let claveSeguimiento = '';

function cargarSeguimiento(p: ProyeccionJugador): Seguimiento | null {
  const clave = `bac_misiones_${estadoCliente.gameIdActivo}_${p.heroeId}`;
  if (clave === claveSeguimiento && seguimiento) return seguimiento;
  claveSeguimiento = clave;
  try {
    seguimiento = JSON.parse(localStorage.getItem(clave) ?? 'null') as Seguimiento | null;
  } catch {
    seguimiento = null;
  }
  return seguimiento;
}

function guardarSeguimiento(): void {
  try { localStorage.setItem(claveSeguimiento, JSON.stringify(seguimiento)); } catch { /* sin almacenamiento: dura lo que la pestaña */ }
}

/**
 * Tras cada proyección: lo que aparece nuevo se marca y se avisa; las tuyas y las que coges de un tablón entran solas en pantalla mientras haya hueco. La primera vez (héroe o navegador
 * nuevos) no avisa de nada.
 */
export function actualizarSeguimiento(p: ProyeccionJugador, avisar: (texto: string) => void): void {
  const previo = cargarSeguimiento(p), todas = DUENOS.flatMap((d) => misionesDe(p, d)).filter((m) => m.dueno !== 'heroe' || !(esDeGuia(m.id) || esDelCampamento(m.id))), vivas = todas.filter((m) => m.estado !== 'reclamada');
  if (!previo) {
    seguimiento = { seguidas: vivas.filter((m) => m.dueno === 'heroe').slice(0, MAX_SEGUIDAS).map((m) => m.clave), conocidas: vivas.map((m) => m.clave), nuevas: [], plegado: false };
    guardarSeguimiento();
    return;
  }
  const antes = JSON.stringify(previo);
  for (const m of vivas) {
    if (previo.conocidas.includes(m.clave)) continue;
    previo.conocidas.push(m.clave);
    if (m.dueno !== 'tablon') { previo.nuevas.push(m.clave); avisar(`Nueva misión: ${m.titulo}`); }
    if ((m.dueno === 'heroe' || m.dueno === 'tablon') && previo.seguidas.length < MAX_SEGUIDAS) previo.seguidas.push(m.clave);
  }
  // se dejan las cobradas y las de un tablón a la vista que ya no están (las que no se ven ahora siguen siendo tuyas, salvo las de un cerco, que se ven siempre); una de tablón se puede volver a coger: se olvida
  const viva = new Set(vivas.map((m) => m.clave)), vistos = new Set(tablones(p).map((d) => d.id));
  const fuera = (k: string): boolean => !viva.has(k) && (k.startsWith('tablon:') ? vistos.has(k.split(':')[1]!) || k.startsWith('tablon:cerco-') : todas.some((m) => m.clave === k));
  previo.seguidas = previo.seguidas.filter((k) => !fuera(k));
  previo.conocidas = previo.conocidas.filter((k) => !k.startsWith('tablon:') || !fuera(k));
  if (JSON.stringify(previo) !== antes) guardarSeguimiento();
}

/** Las que sigues y se ven ahora. */
export const seguidas = (p: ProyeccionJugador): MisionVista[] => (cargarSeguimiento(p)?.seguidas ?? []).flatMap((k) => { const m = laMision(p, k); return m && m.estado !== 'reclamada' ? [m] : []; });

/** Si sigues en pantalla una misión, si ya no te caben más y si aún no la has visto. */
export function seguimientoDe(p: ProyeccionJugador, clave: string): { seguida: boolean; lleno: boolean; nueva: boolean } {
  const s = cargarSeguimiento(p), seguida = s?.seguidas.includes(clave) ?? false;
  return { seguida, lleno: !seguida && seguidas(p).length >= MAX_SEGUIDAS, nueva: s?.nuevas.includes(clave) ?? false };
}

/** Sigue una misión o la deja. Si no caben, sale la primera que ahora no se ve. */
export function alternarSeguida(p: ProyeccionJugador, clave: string): void {
  const s = cargarSeguimiento(p);
  if (!s) return;
  if (s.seguidas.includes(clave)) s.seguidas = s.seguidas.filter((k) => k !== clave);
  else {
    if (s.seguidas.length >= MAX_SEGUIDAS) { const i = s.seguidas.findIndex((k) => !laMision(p, k)); if (i < 0) return; s.seguidas.splice(i, 1); }
    s.seguidas.push(clave);
  }
  guardarSeguimiento();
}

/** Lo nuevo de un dueño, ya visto. */
export function verNuevas(p: ProyeccionJugador, dueno: DuenoMision): void {
  const s = cargarSeguimiento(p);
  if (!s?.nuevas.some((k) => k.startsWith(`${dueno}:`))) return;
  s.nuevas = s.nuevas.filter((k) => !k.startsWith(`${dueno}:`));
  guardarSeguimiento();
}

export const rolloPlegado = (p: ProyeccionJugador): boolean => cargarSeguimiento(p)?.plegado ?? false;
export function plegarRollo(p: ProyeccionJugador): void {
  const s = cargarSeguimiento(p);
  if (!s) return;
  s.plegado = !s.plegado;
  guardarSeguimiento();
}
