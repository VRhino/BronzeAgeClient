// Salir al mundo › La carga: qué caravanas salen contigo, qué llevan tu carro y ellas, y los víveres.
import { capacidadDeViveres } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import type { Caravana } from '../tiposDominio';
import { carroDe } from './almacenPuerta';
import { soyRecluta } from './faccionLogica';
import { mostrar as mostrarAviso } from './avisos';
import { carroALaVista } from './baseBienes';
import { barra } from './casillaObjeto';
import { miColumna } from './ejercitos';
import { viveresDe } from './hudMundo';
import { miles } from './juegoVisual';
import { cablearTrasvase, htmlTrasvase, lleno, vasija } from './panelAlmacen';
import { cinta, escapar, letrero } from './piezas';
import { carroDeCaravana } from './salidaFormacion';
import { bodegaDe, hayCaravanas, marcarCaravana, meterEn, nombreDeVagon, pasoDe, quienes, seElige, sitiosDeCarga, tomada, vagones, type Salida, type Vagon } from './salidaLogica';
import { cifraVelocidad } from './velocidadColumna';
import { alTocar, cupo, mandar, nombre } from './ventanaPlaza';
import type { ContextoSalida } from './ventanaSalida';

/** Qué carga se mira: la de tu carro o la de una caravana que sale contigo. */
let mirada = 'carro';
/** Cuánto pasa cada toque. */
const PUNADO = 50;

const queSeMira = (l: Vagon[]): Vagon | undefined => l.find((x) => x.va && x.c.id === mirada);
const plazaDe = (s: Salida) => (s.l.tipo === 'residencia' || s.l.tipo === 'plazaAjena' ? s.l.asentamiento : undefined);
/** El almacén de la plaza con el que se carga una caravana; en otra Facción, fuera de una plaza o si eres Recluta, ninguno. */
const almacenPara = (s: Salida, c: Caravana) => { const a = plazaDe(s); return a && c.tipo === 'comercial' && a.faccionId === s.p.faccionId && !tomada(s) && !soyRecluta(s.p) ? a : undefined; };

const sePuedeDejar = (x: Vagon): boolean => !x.puesta || x.soltable;

function tarjeta(id: string, vista: boolean, si: boolean, titulo: string, imagen: string, lleva: number, cabe: number | null, fundacion = false, quitable = false): string {
  return `<div class="st-tarj${si ? ' si' : ''}${vista ? ' st-vista' : ''}"><button type="button" data-vagon="${escapar(id)}" aria-pressed="${si}"${letrero(titulo, [!si ? 'Se queda. Toca para llevártela.' : vista && quitable ? 'Sale contigo. Toca para dejarla aquí.' : 'Sale contigo. Toca para ver su carga.'])}><span class="st-vi">${imagen}</span><b>${escapar(titulo)}</b>${
    fundacion ? '<small>Llena, para fundar</small>' : `${cabe ? barra(lleva / cabe, 'o') : ''}<small>${miles(lleva)}${cabe === null ? '' : ` de ${miles(cabe)}`}</small>`}</button>${si ? '<u>✓</u>' : ''}</div>`;
}

function htmlDeCaravana(s: Salida, x: Vagon): string {
  const { c, puesta } = x, { dentro, mete, lleva, cabe } = bodegaDe(s, c), a = almacenPara(s, c), casa = plazaDe(s)?.id === c.origenAsentamientoId, fundacion = c.tipo === 'construccion';
  const toca = (r: string, n: number, atributo: string, que: string): string => `<button type="button" ${atributo}="${r}"${letrero(RECURSO_NOMBRE[r] ?? r, [que])}>${dibujoA(`r-${r}`, 38)}<b>${miles(n)}</b></button>`;
  const quieto = (r: string, n: number): string => `<span class="st-fijo"${letrero(RECURSO_NOMBRE[r] ?? r)} tabindex="0">${dibujoA(`r-${r}`, 38)}<b>${miles(n)}</b></span>`;
  const van = Object.entries(dentro).filter(([, n]) => n >= 1).map(([r, n]) => (puesta && a ? toca(r, n, 'data-descargar', `Toca para bajar ${PUNADO}.`) : quieto(r, n))).join('') + Object.entries(mete).map(([r, n]) => toca(r, n, 'data-no-meter', `Se carga al salir. Toca para quitar ${PUNADO}.`)).join('');
  const hay = Object.keys(RECURSO_NOMBRE).map((r): [string, number] => [r, Math.floor((a?.almacen?.[r]?.cantidad ?? 0) - (mete[r] ?? 0))]).filter(([, n]) => n >= 1), llena = cabe !== null && lleva >= cabe;
  return `<div class="vp-carro"><span class="vp-carga">${van || '<small>La caravana va vacía</small>'}</span>${carroDeCaravana(c, 0.72)}${fundacion || cabe === null ? '' : cupo(lleva, cabe)}</div>
    ${fundacion ? '<p class="vp-pista">Lleva lo justo para fundar una ciudad. No se le puede quitar nada.</p>' : ''}
    ${a && hay.length ? `${cinta('Almacén de la plaza')}<div class="vp-estante">${hay.map(([r, n]) => `<button type="button" class="vp-bien" data-meter="${r}"${llena ? ' disabled' : ''}${letrero(RECURSO_NOMBRE[r]!, [`Toca para subir ${PUNADO} a la caravana.`])}>${vasija(r, lleno(a, r))}<b>${miles(n)}</b></button>`).join('')}</div>` : ''}
    ${!sePuedeDejar(x) ? '' : `<div class="st-solo3"><button type="button" class="vp-liso" data-dejar="${escapar(c.id)}"${letrero('Dejarla aquí', [!puesta ? 'Se queda donde estaba.' : fundacion ? 'Vuelve a esperar aquí.' : casa ? 'Vuelve a la flota: su carga pasa al almacén.' : 'La recogen los vecinos de su ciudad.'])}>Dejarla aquí</button></div>`}`;
}

function htmlViveres(s: Salida): string {
  const { p, l } = s, columna = miColumna(p), caben = capacidadDeViveres() * Math.max(1, columna?.participantes.length ?? 1), hay = Math.floor(p.heroe.viveres ?? 0), pasan = columna ? viveresDe(p, columna, capacidadDeViveres()).pasan : 0;
  const llena = l.tipo === 'residencia' && !tomada(s) ? 'La ciudad te los llena al salir, con su trigo.' : l.tipo === 'campamento' ? 'El campamento te los llena gratis.' : hay ? 'De aquí come tu columna por el camino.' : 'Si sales así, tu tropa deserta.';
  const boton = hay >= caben ? '' : l.tipo === 'campamento' ? '<button type="button" class="vp-liso" data-llenar>Llenar</button>' : pasan ? '<button type="button" class="vp-liso" data-echar-trigo>Echar trigo del carro</button>' : '';
  return `${cinta('Tus víveres')}<div class="st-viv">${dibujoA('r-trigo', 58)}<span><b>${hay ? `${miles(hay)} de ${miles(caben)}` : 'Sin comida'}</b>${barra(hay / (caben || 1), hay < caben / 5 ? 'r' : '')}<small>${llena}</small></span>${boton}</div>`;
}

export function htmlSalidaCarga(s: Salida): string {
  const { p, l, c } = s, l1 = vagones(s), x = queSeMira(l1), sitios = sitiosDeCarga(s), carro = carroDe(p), lleva = Object.values(carro.bienes).reduce((t, n) => t + Math.floor(n), 0);
  const conEjercito = Boolean(c) || !seElige(s), van = l1.some((y) => y.va);
  const elige = l1.length ? `${cinta('Qué sale contigo')}<div class="st-llevo">${tarjeta('carro', !x, true, 'Tu carro', dibujoA('caravana', 58), lleva, Math.floor(carro.capacidad))}${l1.map((y) => { const { lleva: n, cabe } = bodegaDe(s, y.c); return tarjeta(y.c.id, y === x, y.va, nombreDeVagon(y.c), carroDeCaravana(y.c, 0.44), n, cabe, y.c.tipo === 'construccion', sePuedeDejar(y)); }).join('')}</div>
      <p class="st-nota">${dibujoA('ejercito', 32)}${van ? `Con caravana ${conEjercito ? 'vais' : 'sales en ejército,'} a su paso: ${cifraVelocidad(pasoDe(s, quienes(s)).valor)} al minuto.` : `Toca una caravana para llevártela.${conEjercito ? '' : ' Saldrás en ejército.'}`}</p>`
    : c && !c.soyLider && hayCaravanas(s) ? `<p class="st-nota">${dibujoA('corona', 28)}Las caravanas las elige ${nombre(p, c.liderId)}, que es el Líder.</p>` : '';
  const guardia = p.heroe.escuadrones.some((e) => (l.tipo === 'pueblo' && e.contenedor.tipo === 'pueblo' && e.contenedor.puebloId === l.pueblo.id) || (l.tipo === 'avanzada' && e.contenedor.tipo === 'avanzada' && e.contenedor.avanzadaId === l.avanzada.id));
  return `${elige}${x ? htmlDeCaravana(s, x) : sitios.length ? htmlTrasvase(p, sitios).html : carroALaVista(p)}${htmlViveres(s)}
    ${guardia ? `<p class="st-nota">${dibujoA('defensa', 32)}La tropa que dejaste guardando este sitio se queda.</p>` : ''}`;
}

export function cablearSalidaCarga(s: ContextoSalida): void {
  const { p, l, cuerpo, ejecutar, repintar } = s, x = queSeMira(vagones(s)), ejercitoId = miColumna(p)?.id, plaza = plazaDe(s);
  if (!x) cablearTrasvase(s, p, sitiosDeCarga(s), repintar);
  const dejar = async (v: Vagon, b: HTMLElement): Promise<void> => {
    if (!v.puesta) marcarCaravana(s, v.c.id, false);
    else if (!(await mandar({ ejecutar }, b, 'soltarCaravana', { ejercitoId, caravanaId: v.c.id, heroeId: p.heroeId }))) return;
    else mostrarAviso(`${nombreDeVagon(v.c)} se queda aquí.`);
    mirada = 'carro';
    repintar();
  };
  alTocar(cuerpo, 'data-vagon', (id, b) => {
    if (x?.c.id === id) { if (sePuedeDejar(x)) void dejar(x, b); return; }
    mirada = id;
    if (id !== 'carro' && !vagones(s).find((y) => y.c.id === id)?.va) marcarCaravana(s, id, true);
    repintar();
  });
  alTocar(cuerpo, 'data-llenar', (_v, b) => { if (l.tipo === 'campamento') void mandar(s, b, 'repostarEnCampamento', { campamentoId: l.campamento.id }); });
  alTocar(cuerpo, 'data-echar-trigo', (_v, b) => void mandar(s, b, 'pasarAViveres', { cantidad: viveresDe(p, miColumna(p)!, capacidadDeViveres()).pasan }));
  if (!x) return;
  const base = { ejercitoId, caravanaId: x.c.id, asentamientoId: plaza?.id };
  alTocar(cuerpo, 'data-meter', (r, b) => {
    if (x.puesta) { void mandar(s, b, 'cargarCaravana', { ...base, recurso: r, cantidad: Math.min(PUNADO, Math.floor(plaza?.almacen?.[r]?.cantidad ?? 0)) }); return; }
    meterEn(s, x.c, r, PUNADO);
    repintar();
  });
  alTocar(cuerpo, 'data-no-meter', (r) => { meterEn(s, x.c, r, -PUNADO); repintar(); });
  alTocar(cuerpo, 'data-descargar', (r, b) => void mandar(s, b, 'descargarCaravana', { ...base, recurso: r, cantidad: Math.min(PUNADO, Math.floor(x.c.contenido?.[r] ?? 0)) }));
  alTocar(cuerpo, 'data-dejar', (_id, b) => void dejar(x, b));
}
