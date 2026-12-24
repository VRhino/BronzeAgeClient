// Lo que comparten la ventana de Misiones, el rollo de las que sigues y los tablones: el dibujo de cada misión, sus premios, su avance, el banderín de seguirla y cobrarla.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA, dibujoEn, figura } from '../dibujos/dibujos';
import { mostrar as mostrarAviso } from './avisos';
import { barra, dibujoDeObjeto } from './casillaObjeto';
import { dibujoDeTrato, escudo } from './faccionComun';
import { alternarSeguida, laMision, nombreDeContador, seguimientoDe, type MisionVista } from './misiones';
import type { Ejecutar } from './panelCarro';
import { acto, escapar, letrero } from './piezas';
import { textoDePremios, type Premio } from './recompensasMision';
import { alTocar, mandar } from './ventanaPlaza';

type Condicion = MisionVista['condiciones'][number];

const TROPA: Record<string, string> = { infanteria: 'lanceros_mimbre', tiro: 'arqueros', caballeria: 'exploradores_caballo' };
const DIBUJO: Record<string, string> = {
  salidas: 'puerta', llegadas: 'objetivo', repostajes: 'r-trigo', ciudadania: 'territorio', escuadrones: 'columna', uniones: 'reunion', batallas: 'batalla', bandidos: 'bandidos2', alijos: 'alijo',
  entregas: 'construir', atributos: 'fuerza', fundaciones: 'ciudad2', aldeas: 'o-aldea', mercado: 'e-mercado', barracon: 'e-barracon',
  nivel: 'ciudad3', pueblos: 'o-pueblo', artesanos: 'martillo', nobles: 'corona', recintos: 'defensa', avanzadas: 'o-mejoraAvanzada', asedios: 'ariete', defensas: 'defensa', victorias: 'laurel',
  bandidos_acompanado: 'carpa', en_ciudad_propia: 'hogar', caravana_de_fundacion: 'caravana', caravana_reunida: 'caravana', trigo_dejado: 'r-trigo', ciudad_fundada: 'ciudad1', encargos_cobrados: 'tribuna', encargo_propio_cumplido: 'tribuna',
  ciudades_visitadas: 'ciudad3', gente: 'reunion', capital: 'ciudad1', cargos: 'c-embajador', tecnologias: 'lira', decisiones: 'e-salaConsejo', tratos: 'contrato', conquistas: 'tomada', epicas: 'aedas',
};
const dibujoDeCondicion = (p: ProyeccionJugador, contador: string, alto: number): string =>
  (TROPA[contador] ? figura(`t-${TROPA[contador]}`, alto) : contador === 'aliados' ? dibujoDeTrato(p, 'alianza', '', alto * 0.75) : dibujoEn(DIBUJO[contador] ?? 'misiones', alto));
/** El dibujo de una misión para un hueco de `alto`: el de lo que pide o, si pide varias tropas, un ejército. */
export const dibujoDeMision = (p: ProyeccionJugador, m: Pick<MisionVista, 'condiciones' | 'dibujo'>, alto: number): string =>
  (m.dibujo ? dibujoEn(m.dibujo.id, alto, m.dibujo.color) : m.condiciones.length > 1 && m.condiciones.every((c) => TROPA[c.contador]) ? dibujoEn('ejercito', alto) : dibujoDeCondicion(p, m.condiciones[0]?.contador ?? '', alto));

const LLANO: Partial<Record<Premio['tipo'], string>> = { participacion: 'laurel', oro: 'r-oro', monedas: 'moneda' };
export function dibujoDePremio(p: ProyeccionJugador, x: Premio, alto: number): string {
  return x.tipo === 'objeto' ? dibujoDeObjeto(x.clave!, alto) : x.tipo === 'tropa' ? figura(`t-${x.clave}`, alto + 8) : x.tipo === 'xp' && p.faccionId ? escudo(p, p.faccionId, alto) : dibujoA(LLANO[x.tipo] ?? (x.tipo === 'xp' ? 'territorio' : `r-${x.clave}`), alto);
}
export const htmlPremios = (p: ProyeccionJugador, l: Premio[]): string => `<span class="fa-pre">${l.map((x) => `<span${x.hoyNo ? ' class="no"' : ''}${letrero(`${x.cifra} ${x.nombre}`, [`${x.hoyNo ?? x.destino}.`])} tabindex="0">${dibujoDePremio(p, x, 24)}<b>+${escapar(x.cifra)}</b></span>`).join('')}</span>`;

const cuenta = (c: Condicion): string => `${Math.min(c.avance, c.umbral)} de ${c.umbral}`;
/** Una barra por cada cosa que pide. Con varias, y con `dibujos`, su dibujo en vez de la barra. */
export const avance = (p: ProyeccionJugador, cs: Condicion[], dibujos = false): string => cs.map((c) =>
  `<span class="fa-av">${dibujos && cs.length > 1 ? dibujoDeCondicion(p, c.contador, 26) : barra(c.avance / Math.max(1, c.umbral), c.avance >= c.umbral ? '' : 'o')}<b${letrero(nombreDeContador(c.contador))} tabindex="0">${cuenta(c)}</b></span>`).join('');
/** Lo que pide, en su ficha: dibujo, barra y cuenta. */
const objetivos = (p: ProyeccionJugador, cs: Condicion[]): string => `<div class="ms-obj">${cs.map((c) =>
  `<span>${dibujoDeCondicion(p, c.contador, 32)}<span>${barra(c.avance / Math.max(1, c.umbral), c.avance >= c.umbral ? '' : 'o')}<small>${escapar(nombreDeContador(c.contador))}</small></span><b>${cuenta(c)}</b></span>`).join('')}</div>`;

/** El banderín que la pone en pantalla o la quita. */
export function banderin(p: ProyeccionJugador, clave: string, titulo: string): string {
  const s = seguimientoDe(p, clave);
  return `<button type="button" class="ms-band" data-mision-seguir="${escapar(clave)}" aria-pressed="${s.seguida}" aria-label="${s.seguida ? 'Dejar de seguir' : 'Seguir'} ${escapar(titulo)}"${s.lleno ? ' disabled' : ''}${
    letrero(s.seguida ? 'La sigues' : 'Seguirla', [s.seguida ? 'Sale en pantalla. Toca para quitarla.' : s.lleno ? 'Ya sigues tres. Quita alguna antes.' : 'Saldrá siempre en pantalla.'])}>${dibujo(s.seguida ? 'banderin' : 'banderinNo')}</button>`;
}
export const botonCobrar = (clave: string): string => `<button type="button" class="vp-liso fa-si" data-mision-cobrar="${escapar(clave)}">Recoger</button>`;

/** La ficha de una misión: qué es, lo que pide con lo que lleva, los premios y a dónde van, y cobrarla o seguirla. */
export function fichaDeMision(p: ProyeccionJugador, m: MisionVista): string {
  const s = seguimientoDe(p, m.clave), entero = (x: Premio): string => `${x.tipo === 'objeto' || x.tipo === 'tropa' ? `${x.nombre}. ` : ''}${x.destino}.`;
  const accion = m.estado === 'reclamada' ? '<span class="bp-si">Premio recogido</span>'
    : m.estado === 'cumplida' ? (m.quien ? `<span class="fa-mot">${m.quien}.</span>` : acto('Recoger el premio', `data-mision-cobrar="${escapar(m.clave)}"`, { clase: 'fuerte' }))
    : `<button type="button" class="vp-liso" data-mision-seguir="${escapar(m.clave)}"${s.lleno ? ' disabled' : ''}>${s.seguida ? 'Quitarla de la pantalla' : s.lleno ? 'Ya sigues tres' : 'Seguirla en pantalla'}</button>`;
  return `<div class="bp-fc"><span class="ms-gra">${dibujoDeMision(p, m, 72)}</span><span><b>${escapar(m.titulo)}</b><small>${escapar(m.texto)}</small>${m.explicacion ? `<small>${escapar(m.explicacion)}</small>` : ''}</span></div>
    ${m.estado === 'reclamada' ? '' : objetivos(p, m.condiciones)}<div class="ms-van">${m.premios.map((x) => `<span>${dibujoDePremio(p, x, 34)}<b>+${escapar(x.cifra)}</b><small>${escapar(entero(x))}</small></span>`).join('')}</div>
    <div class="bp-act">${accion}</div>`;
}

/** Cobra un encargo y dice lo que trae; la participación la tienes desde que lo cumpliste. */
export async function cobrarEncargo(c: { ejecutar: Ejecutar }, b: HTMLElement, encargoId: string, premios: readonly Premio[]): Promise<void> {
  if (await mandar(c, b, 'cobrarEncargo', { encargoId })) mostrarAviso(`Premio recogido: ${textoDePremios(premios.filter((x) => x.tipo !== 'participacion'))}.`);
}

/** Cobra una misión y dice lo que trae. Devuelve si salió bien. */
export async function cobrarMision(c: { ejecutar: Ejecutar }, b: HTMLElement, m: MisionVista): Promise<boolean> {
  const cobrada = await mandar(c, b, 'reclamarRecompensa', { duenoId: m.duenoId, misionId: m.id });
  if (cobrada) mostrarAviso(`Premio recogido: ${textoDePremios(m.premios)}.`);
  return cobrada;
}

/** Cablea los banderines y los botones de cobrar una misión que hay en `raiz`. */
export function cablearMisiones(raiz: HTMLElement, p: ProyeccionJugador, ejecutar: Ejecutar, repintar: () => void): void {
  alTocar(raiz, 'data-mision-seguir', (clave) => { alternarSeguida(p, clave); repintar(); });
  alTocar(raiz, 'data-mision-cobrar', async (clave, b) => {
    const m = laMision(p, clave);
    if (m?.dueno === 'tablon') await cobrarEncargo({ ejecutar }, b, m.id, m.premios);
    else if (m) await cobrarMision({ ejecutar }, b, m);
  });
}
