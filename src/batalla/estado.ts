// Lo que el cliente saca de los pasos del servidor de batallas (docs/Analisis_Batallas_Bandidos.md §4.4), puro: los bloques entre los dos
// últimos pasos, para que se muevan suaves y no a saltos de 250 ms, y los avisos que deja cada paso nuevo.
import type { BanderaVisto, BloqueVisto, CarroVisto, Fin, Lado, SuministroVisto } from '../../servidor-batalla/protocolo';
import { viva } from './seleccion';

/** Un paso tal como llegó: cuándo (ms, `performance.now()`) y sus bloques. */
export interface Toma {
  t: number;
  bloques: BloqueVisto[];
}

/** Los bloques en el instante `t`, entre la toma de antes y la de ahora: la posición y el rumbo (por el giro más corto) interpolados; lo
 * demás, lo de ahora. Fuera del intervalo, se queda en el extremo. */
export function entre(antes: Toma | null, ahora: Toma, t: number): BloqueVisto[] {
  if (!antes || ahora.t <= antes.t) return ahora.bloques;
  const k = Math.min(1, Math.max(0, (t - antes.t) / (ahora.t - antes.t)));
  const previo = new Map(antes.bloques.map((b) => [b.id, b]));
  return ahora.bloques.map((b) => {
    const p = previo.get(b.id);
    if (!p) return b;
    const giro = Math.atan2(Math.sin(b.rumbo - p.rumbo), Math.cos(b.rumbo - p.rumbo));
    return { ...b, x: p.x + (b.x - p.x) * k, y: p.y + (b.y - p.y) * k, rumbo: p.rumbo + giro * k };
  });
}

/** Cómo llama el jugador de `lado` a un suministro: el de su bando, el del enemigo o uno que empieza sin dueño (los de un campamento y las afueras de una aldea). */
export const nombreDelSuministro = (s: SuministroVisto, lado: Lado) => (/^(carro|afueras)-/.test(s.id) ? 'un suministro' : s.de === lado ? 'tu suministro' : 'el suministro enemigo');

/** Cómo llama el jugador de `lado` a una bandera: la base de uno de los dos bandos, la del centro de un pueblo o la bandera con su letra. */
export const nombreDeLaBandera = (b: BanderaVisto, lado: Lado) => (b.hoguera ? 'una hoguera' : b.base ? (b.de === lado ? 'tu base' : 'la base enemiga') : b.centro ? 'la bandera del centro' : `la bandera ${b.id.slice(-1)}`);

/** Los avisos de los puntos que se toman (suministros y banderas), de un paso al siguiente: el que cambia de dueño y el que el enemigo empieza a tomarte. */
function avisosDePuntos<T extends { id: string; dueno: Lado | null; tomando: Lado | null }>(antes: T[], ahora: T[], lado: Lado, nombreDe: (p: T) => string): string[] {
  const previo = new Map(antes.map((s) => [s.id, s])), avisos: string[] = [];
  for (const s of ahora) {
    const p = previo.get(s.id), nombre = nombreDe(s);
    if (!p) continue;
    if (s.dueno !== p.dueno) avisos.push(s.dueno === lado ? `Has tomado ${nombre}.` : `El enemigo ha tomado ${nombre}.`);
    else if (s.tomando && s.tomando !== lado && p.tomando !== s.tomando && s.dueno === lado) avisos.push(`El enemigo está tomando ${nombre}.`);
  }
  return avisos;
}

/** Los avisos de los suministros, de un paso al siguiente. */
export const avisosDeSuministros = (antes: SuministroVisto[], ahora: SuministroVisto[], lado: Lado): string[] => avisosDePuntos(antes, ahora, lado, (s) => nombreDelSuministro(s, lado));

/** Los avisos de las banderas, de un paso al siguiente: los de un suministro y, además, el que bloquea o desbloquea la base del defensor; las
 * hogueras, la que se apaga y cuántas quedan. */
export function avisosDeBanderas(antes: BanderaVisto[], ahora: BanderaVisto[], lado: Lado): string[] {
  const previo = new Map(antes.map((b) => [b.id, b])), avisos = avisosDePuntos(antes.filter((b) => !b.hoguera), ahora.filter((b) => !b.hoguera), lado, (b) => nombreDeLaBandera(b, lado));
  const encendidas = ahora.filter((b) => b.hoguera && b.dueno === b.de).length;
  for (const b of ahora) {
    const p = previo.get(b.id);
    if (b.hoguera && p && b.dueno !== p.dueno) avisos.push(`${b.dueno === lado ? 'Has apagado' : 'El enemigo ha apagado'} una hoguera. ${['No queda ninguna.', 'Queda una.'][encendidas] ?? `Quedan ${encendidas}.`}`);
    if (p && b.bloqueada !== p.bloqueada) avisos.push(`${b.de === lado ? 'Tu base' : 'La base enemiga'} ${b.bloqueada ? 'vuelve a estar bloqueada' : 'ya se puede tomar'}.`);
  }
  return avisos;
}

/** Lo que pasó de un paso al siguiente, para el jugador de `lado`: tus bloques que vacilan, huyen, se rehacen o caen, y los enemigos que huyen;
 * con `aparece`, ese aviso (una vez) si sale un enemigo que no se veía cuando ya se veía alguno (en un campamento de bandidos, los escondidos). */
export function avisosDe(antes: BloqueVisto[], ahora: BloqueVisto[], lado: Lado, aparece?: string): string[] {
  const previo = new Map(antes.map((b) => [b.id, b])), avisos: string[] = [];
  for (const b of ahora) {
    const p = previo.get(b.id);
    if (!p && aparece && b.lado !== lado && antes.some((x) => x.lado !== lado) && !avisos.includes(aparece)) avisos.push(aparece);
    if (!p || p.estado === b.estado) continue;
    if (b.lado !== lado) {
      if (b.estado === 'desbandada') avisos.push(`¡El enemigo huye! (${b.nombre})`);
    } else if (b.estado === 'muerto') avisos.push(`${b.nombre} ha caído.`);
    else if (b.estado === 'fuera') avisos.push(`${b.nombre} ha salido del campo.`);
    else if (b.estado === 'desbandada') avisos.push(`¡${b.nombre} huye!`);
    else if (p.estado === 'desbandada') avisos.push(`${b.nombre} se rehace.`);
    else if (b.estado === 'vacilante') avisos.push(`${b.nombre} vacila.`);
  }
  return avisos;
}

/** Los avisos de los carros (§3.10.1), de un paso al siguiente: el que cambia de manos, el que se asegura y el tuyo que el enemigo empieza a tomar. */
export function avisosDeCarros(antes: CarroVisto[], ahora: CarroVisto[], lado: Lado): string[] {
  const previo = new Map(antes.map((c) => [c.id, c])), avisos: string[] = [];
  for (const c of ahora) {
    const p = previo.get(c.id);
    if (!p) continue;
    if (c.escapado && !p.escapado) avisos.push('Se ha escapado un carro.');
    else if (c.asegurado && !p.asegurado) avisos.push(c.asegurado === lado ? 'Has asegurado un carro.' : 'El enemigo ha asegurado un carro.');
    else if (c.dueno !== p.dueno) avisos.push(c.dueno === lado ? 'Has tomado un carro.' : 'El enemigo te ha quitado un carro.');
    else if (c.dueno === lado && c.tomando && !p.tomando) avisos.push('El enemigo está tomando uno de tus carros.');
  }
  return avisos;
}

/** Tus escuadras (las de `lado`) que reciben ataque en este paso, para que su carta parpadee: pierden hombres, les dispara una escuadra enemiga de
 * tiro (`blanco`) o luchan (`hace`) pegadas a un enemigo que no es de tiro. */
// shortcut: pegadas = a menos que la suma de los radios de los dos bloques (su media diagonal), sin medir de borde a borde; con `distanciaEntre` si se ve que parpadea sin razón
export function atacadas(antes: BloqueVisto[], ahora: BloqueVisto[], lado: Lado): string[] {
  const previo = new Map(antes.map((b) => [b.id, b])), enemigos = ahora.filter((e) => e.lado !== lado && viva(e));
  const radio = (b: BloqueVisto) => Math.hypot(b.frente, b.fondo) / 2;
  return ahora.filter((b) => b.lado === lado && viva(b) && (b.soldados < (previo.get(b.id)?.soldados ?? 0) || enemigos.some((e) => e.blanco === b.id
    || (e.tiros === null && e.hace === 'combate' && b.hace === 'combate' && Math.hypot(e.x - b.x, e.y - b.y) <= radio(e) + radio(b) + 1)))).map((b) => b.id);
}

/** Lo recién perdido por una escuadra: el % de hombres que tenía (`de`) y el que tiene (`a`), y cuándo (ms). Se enseña en otro tono en su barra y se vacía. */
export interface Perdida { de: number; a: number; t: number }
/** Cuánto dura lo recién perdido en la barra (ms): el vaciado de la carta (`bc-vaciar`) dura 1,2 s. */
export const PERDIDA_MS = 1200;

/** Pasa a `perdidas` las bajas de `antes` a `ahora` (si ya había una en curso, sigue desde donde empezó) y quita las que ya se vaciaron. */
export function anotarPerdidas(perdidas: Map<string, Perdida>, antes: BloqueVisto[], ahora: BloqueVisto[], t: number): void {
  const previo = new Map(antes.map((b) => [b.id, b])), pct = (b: BloqueVisto) => (b.iniciales ? (100 * b.soldados) / b.iniciales : 0);
  for (const [id, p] of perdidas) if (t - p.t >= PERDIDA_MS) perdidas.delete(id);
  for (const b of ahora) {
    const p = previo.get(b.id);
    if (p && b.soldados < p.soldados) perdidas.set(b.id, { de: perdidas.get(b.id)?.de ?? pct(p), a: pct(b), t });
  }
}

/** Las fuerzas de cada bando: los hombres en pie (sin el héroe suelto) y con los que entraron, para la barra de arriba. */
export function fuerzas(bloques: BloqueVisto[], lado: Lado): { tuyos: { quedan: number; de: number }; suyos: { quedan: number; de: number } } {
  const de = (l: boolean) => {
    const bs = bloques.filter((b) => (b.lado === lado) === l && !b.sinFuerza);
    return { quedan: bs.filter(viva).reduce((n, b) => n + b.soldados, 0), de: bs.reduce((n, b) => n + b.iniciales, 0) };
  };
  return { tuyos: de(true), suyos: de(false) };
}

/** La pantalla de fin para el jugador de `lado`: el título (victoria, derrota o empate), por qué acabó y, en una caravana, cuántos carros se
 * queda cada bando. `rescate`: en un campamento de bandidos, los carros tomados son el robado, que ha vuelto a casa. */
export function textoDelFin(f: Fin, lado: Lado, rescate = false): { titulo: string; detalle: string } {
  const razon = {
    aniquilacion: !f.ganador ? 'Los dos bandos quedaron deshechos.' : f.ganador === lado ? 'Habéis deshecho al enemigo.' : 'El enemigo os ha deshecho.',
    tiempo_agotado: f.carros.length ? 'Se acabó el tiempo: cada carro se queda con el último bando que lo controló.' : 'Se acabó el tiempo: el defensor aguanta.',
    rendicion: f.ganador === lado ? 'El enemigo se rindió.' : 'Tu bando se rindió.',
    todos_asegurados: 'Todos los carros están asegurados.',
    bandera_base: f.ganador === lado ? 'Has tomado la bandera base del enemigo.' : 'El enemigo ha tomado tu bandera base.',
    carros_tomados: rescate ? 'El carro está a salvo.' : 'Has tomado sus carros.',
    carros_escapados: 'Se han escapado dos carros.',
    caudillo: 'El caudillo ha huido.',
    hogueras: 'Has apagado las tres hogueras.',
  }[f.razon];
  const tuyos = f.carros.filter((c) => c.lado === lado).length;
  const carros = f.carros.length ? ` Te quedas con ${tuyos} ${tuyos === 1 ? 'carro' : 'carros'}; el enemigo, con ${f.carros.length - tuyos}.` : '';
  return { titulo: !f.ganador ? 'Empate' : f.ganador === lado ? 'Victoria' : 'Derrota', detalle: `${razon}${carros}` };
}

/** Un clic de elegir sobre la escuadra `id` (o sobre nada): sin tecla, solo esa; con Mayús, la suma; con Ctrl (⌘ en Mac), la suma o la
 * quita sin tocar las demás (Víctor, 2026-12-14). Cambia `elegidos`. */
export function elegir(elegidos: Set<string>, id: string | null, teclas: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }): void {
  if (teclas.ctrlKey || teclas.metaKey) {
    if (id && !elegidos.delete(id)) elegidos.add(id);
    return;
  }
  if (!teclas.shiftKey) elegidos.clear();
  if (id) elegidos.add(id);
}
