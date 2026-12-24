// La ventana de Avisos: lo que corre prisa (`prisa.ts`), lo que te ha pasado (`avisos.ts`), con su informe si fue un combate (`parteCombate.ts`), y la Crónica del mundo (`cronica.ts`).
// Su CSS, en `estilos/avisos.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA, dibujoEn } from '../dibujos/dibujos';
import { avisosNoLeidos, borrarAvisos, CATEGORIAS, historialDeAvisos, informeDe, marcarAvisosLeidos, type CategoriaAviso, type EntradaAviso } from './avisos';
import { cablearCronica, htmlCronica } from './cronica';
import { diaDe, fechaReal } from './estadoCliente';
import type { InformeDeCombate } from './informeCombate';
import { hace } from './informePlaza';
import { medallasDeHeroe, motivoDeLugar } from './objetosHeroe';
import { htmlParte } from './parteCombate';
import { acto, banda, cabecera, cinta, escapar, letrero } from './piezas';
import { cablearPlacas, htmlPlacas } from './prisa';
import { alTocar, nada } from './ventanaPlaza';

export interface ContextoAvisos {
  proyeccion: ProyeccionJugador; cuerpo: HTMLElement; repintar: () => void; cerrar: () => void;
  verEnMapa: (punto: { x: number; y: number }) => void; verMision: (clave: string) => void; verPropuestas: () => void; verMedallas: () => void;
}

const vista: { pestana: 'tuyos' | 'mundo'; cat: CategoriaAviso | ''; informe: InformeDeCombate | null } = { pestana: 'tuyos', cat: '', informe: null };
export const ambitoAvisos = (): string => `avisos-${vista.informe ? 'informe' : vista.pestana + vista.cat}`;
/** Lleva la ventana a un informe, a la Crónica o, sin nada, a lo tuyo. */
export function elegirEnAvisos(que: InformeDeCombate | 'mundo' | '' = ''): void {
  Object.assign(vista, typeof que === 'string' ? { pestana: que || 'tuyos', informe: null } : { pestana: 'tuyos', informe: que });
}

const DE_CATEGORIA: Record<CategoriaAviso, string> = { combate: 'batalla', diplomacia: 'relacion', orden: 'levanta', movimientos: 'ejercito', inteligencia: 'halcon', economia: 'moneda', aedas: 'lira' };
/** El dibujo de cada aviso, por su título; los demás, el de su categoría. */
const DE_TITULO: Record<string, string> = {
  'Pidieron tu plano': 'plano', 'Ejército en preparación': 'reunion', Nivel: 'laurel', Botín: 'cofre', Objeto: 'cofre', Armería: 'armeria', Forja: 'forjaViva', 'Misión cumplida': 'misiones', 'Recompensa de misión': 'misiones',
  Emboscada: 'bandidos2', Bandidos: 'bandidos2', Obras: 'construir', Prestigio: 'laurel', Raciones: 'hogar', Hambre: 'hambre', Caravanas: 'caravana', 'Caravana perdida': 'caravana', 'Carros perdidos': 'caravana', 'Encargo terminado': 'caravana',
  'Orden público': 'orden', 'Plaza tomada': 'tomada', Saqueo: 'bandidos3', Reposición: 'columna', 'Tropa cedida': 'columna', 'Se acabó tu medalla': 'ob-medalla_heroe_pequena', Deserción: 'columna', Mercenarios: 'contrato',
};
const dibujoDe = (a: EntradaAviso): string => {
  const i = informeDe(a);
  return i ? (i.tipo === 'bandidos' ? `bandidos${Math.max(1, Math.min(3, i.nivel || 1))}` : 'batalla') : DE_TITULO[a.titulo ?? ''] ?? (a.clave?.startsWith('cerco.') ? 'cerco' : DE_CATEGORIA[a.categoria]);
};
const DE_CLASE = { peligro: 'Te atacaron', combate: 'Combate', baja: 'Bajas', mirada: 'Te observaron' } as const;

/** Lo que se puede hacer con un aviso: qué lleva escrito el botón y qué abre. */
function botonDe(p: ProyeccionJugador, a: EntradaAviso): [string, (c: ContextoAvisos) => void] | null {
  const i = informeDe(a), mision = /^mision\.cumplida\|(as-|f-)?.*\|(.+)$/.exec(a.clave ?? '');
  if (i) return ['Ver el combate', (c) => { vista.informe = i; c.repintar(); }];
  if (a.punto) return ['Ver en el mapa', (c) => c.verEnMapa(a.punto!)];
  if (mision) return ['Ver la misión', (c) => c.verMision(`${mision[1] === 'as-' ? 'plaza' : mision[1] ? 'faccion' : 'heroe'}:${mision[2]}`)];
  if (a.clave === 'medalla') return !p.heroe.medalla && !motivoDeLugar(p) && medallasDeHeroe(p.heroe).length ? ['Usar otra', (c) => c.verMedallas()] : null;
  return a.categoria === 'diplomacia' && a.clase === 'peligro' ? ['Ver la propuesta', (c) => c.verPropuestas()] : null;
}

const fecha = (p: ProyeccionJugador, a: EntradaAviso): number => (a.momento ? fechaReal(Date.parse(a.momento), p.instante) : a.hasta);
const hora = (ms: number): string => new Date(ms).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
const cuando = (p: ProyeccionJugador, a: EntradaAviso): string => {
  const t = fecha(p, a);
  return a.veces > 1 && a.desde && hora(a.desde) !== hora(a.hasta) ? `${hora(a.desde)} a ${hora(a.hasta)}` : Date.now() - t < MS_DE_IMPORTANTE ? hace(Date.now() - t) : hora(t);
};
const linea = (p: ProyeccionJugador, a: EntradaAviso, i: number): string => {
  const titulo = a.informe?.titulo ?? a.titulo ?? DE_CLASE[a.clase], boton = botonDe(p, a);
  return `<div class="av-avi${a.urgente ? ' av-urg' : ''}${a.leido ? '' : ' av-nuevo'}"><span class="av-med">${dibujoEn(dibujoDe(a), 34)}</span><span><b>${escapar(titulo)}</b>${escapar(a.texto)}${
    boton ? `<button type="button" class="av-ir" data-av-ir="${i}">${boton[0]}</button>` : ''}</span><span class="av-hora">${cuando(p, a)}${a.veces > 1 ? `<b${letrero(`${a.veces} veces`, ['Los que son iguales se juntan en uno.'])} tabindex="0">×${a.veces}</b>` : ''}</span><button type="button" class="av-x" data-av-borra="${i}" aria-label="Borrar: ${escapar(titulo)}">✕</button></div>`;
};

/** Cuánto está arriba lo urgente antes de pasar a su día. */
const MS_DE_IMPORTANTE = 12 * 3_600_000;
const delFiltro = (a: EntradaAviso): boolean => !vista.cat || a.categoria === vista.cat;
function paraTi(p: ProyeccionJugador): string {
  const todos = historialDeAvisos(), l = todos.map((a, i) => ({ a, i, dia: diaDe(fecha(p, a)) })).filter(({ a }) => delFiltro(a)), importante = l.filter(({ a }) => a.urgente && Date.now() - fecha(p, a) < MS_DE_IMPORTANTE), resto = l.filter((x) => !importante.includes(x));
  const cat = (id: CategoriaAviso | '', nombre: string, dibujo: string): string => {
    const suyos = todos.filter((a) => a.categoria === id), n = suyos.filter((a) => !a.leido).length;
    return `<button type="button" data-av-cat="${id}" aria-pressed="${vista.cat === id}"${id && !suyos.length ? ' disabled' : ''}><span class="av-med">${dibujoEn(dibujo, 30)}${n ? `<i>${n}</i>` : ''}</span><span>${nombre}</span></button>`;
  };
  const grupo = (titulo: string, g: typeof l): string => (g.length ? `${cinta(titulo)}${g.map(({ a, i }) => linea(p, a, i)).join('')}` : '');
  return `${htmlPlacas(p)}<div class="av-cats">${cat('', 'Todo', 'avisos')}${CATEGORIAS.map(([id, nombre]) => cat(id, nombre, DE_CATEGORIA[id])).join('')}</div>${
    l.length ? `${grupo('Importante', importante)}${[...new Set(resto.map((x) => x.dia))].map((d) => grupo(d, resto.filter((x) => x.dia === d))).join('')}` : nada('avisos', 'No hay nada nuevo', 'Aquí queda lo que pase mientras no miras.')}`;
}

const CERRAR = 'data-av-cerrar';
export function htmlAvisos(p: ProyeccionJugador): string {
  const i = vista.informe, mundo = vista.pestana === 'mundo', l = historialDeAvisos().filter(delFiltro), n = avisosNoLeidos();
  const marco = (cab: string, cuerpo: string): string => `<section class="losa vp bp av" role="dialog" aria-label="Avisos">${cab}${banda}${cuerpo}${banda}</section>`;
  if (i) return marco(cabecera(i.titulo, CERRAR, '', '<button type="button" class="losa-x av-vuelve" data-av-vuelve aria-label="Volver a los avisos">‹</button>'), `<div class="losa-cuerpo">${htmlParte(p, i)}</div>`);
  const pestana = (id: string, nombre: string, d: string, cuenta: number): string => `<button type="button" data-av-pes="${id}" aria-pressed="${id === vista.pestana}">${dibujoA(d, 30)}<span>${nombre}</span>${cuenta ? `<i>${cuenta}</i>` : ''}</button>`;
  return marco(cabecera('Avisos', CERRAR, 'avisos'), `<nav class="losa-lengua bp-pes fa-pes">${pestana('tuyos', 'Para ti', 'avisos', n)}${pestana('mundo', 'Crónica del mundo', 'era', 0)}</nav>
    <div class="losa-cuerpo">${mundo ? htmlCronica(p) : paraTi(p)}</div>${mundo || !l.length ? '' : `<div class="losa-pie">${acto('Dar por vistos', 'data-av-vistos', { apagado: l.every((a) => a.leido) })}${acto('Borrar los vistos', 'data-av-limpia', { apagado: !l.some((a) => a.leido) })}</div>`}`);
}

/** Cuánto se ve lo urgente antes de darlo por visto. */
const MS_DE_URGENTE = 4000;
export function cablearAvisos(c: ContextoAvisos): void {
  // Lo pintado, por su puesto: lo que llegue mientras tanto no cambia a quién toca cada botón.
  const l = [...historialDeAvisos()], ambito = ambitoAvisos(), ve = (cambio: Partial<typeof vista>): void => { Object.assign(vista, cambio); c.repintar(); };
  alTocar(c.cuerpo, CERRAR, () => { vista.informe = null; c.cerrar(); });
  alTocar(c.cuerpo, 'data-av-vuelve', () => ve({ informe: null }));
  alTocar(c.cuerpo, 'data-av-pes', (x) => ve({ pestana: x as typeof vista.pestana }));
  alTocar(c.cuerpo, 'data-av-cat', (x) => ve({ cat: x as CategoriaAviso | '' }));
  alTocar(c.cuerpo, 'data-av-ir', (i) => { const a = l[Number(i)]!; marcarAvisosLeidos((x) => x === a); botonDe(c.proyeccion, a)?.[1](c); });
  alTocar(c.cuerpo, 'data-av-borra', (i) => borrarAvisos((x) => x === l[Number(i)]));
  alTocar(c.cuerpo, 'data-av-vistos', () => marcarAvisosLeidos(delFiltro));
  alTocar(c.cuerpo, 'data-av-limpia', () => borrarAvisos((a) => a.leido && delFiltro(a)));
  cablearPlacas(c.cuerpo);
  if (vista.informe) return;
  if (vista.pestana === 'mundo') { cablearCronica(c.cuerpo, c.repintar); return; }
  setTimeout(() => { if (c.cuerpo.isConnected && !c.cuerpo.hidden && ambitoAvisos() === ambito) marcarAvisosLeidos((a) => a.urgente && delFiltro(a) && l.includes(a)); }, MS_DE_URGENTE);
}
