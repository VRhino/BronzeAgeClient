// Territorio: la ficha de cada cosa de fuera de la muralla (un pueblo o una aldea, una avanzada, una obra o un yacimiento libre) y lo que se le puede ordenar. Las reglas las pone el motor; las cifras, `/v1/datos`.
import { dibujoA, dibujoDeNodo, figura } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import type { ProyeccionJugador } from '../apiCliente';
import type { AvanzadaDeMapa, Escuadron, ObraDeMapa, PuebloDeMapa } from '../tiposDominio';
import { claveDeEtapa, dibujoDeAvanzada, nombreDeEtapa, reglasDeCombate, reglasDeObra, serie, tropasDeSerie } from './avanzadas';
import { tieneCargoEnPlaza } from './cargosPlaza';
import { confirmar } from './dialogo';
import { deLaColumna, miColumna, nombreDeTropa } from './ejercitos';
import type { ContextoPlaza } from './ganchos';
import { claseDe, motivoSinRecuperar, ocupada, poderDeRebeldes, recuperacionTuya, umbralDeOcupacion, umbralDeResistencia } from './incidentes';
import { cuentaAtras, duracion, miles } from './juegoVisual';
import { reglas as reglasDelOrden, textoDeOrden } from './ordenPublico';
import { puntosDeEscoltaDelCarro } from './flotaLogica';
import { acto, adobes, cinta, cuantos, dato, escapar, lacre, letrero, tropa, tropitas } from './piezas';
import {
  NOMBRE_DE_NODO, avanceDeObraDeFuera, costeCarro, costeDeExtractorNuevo, cultivo, cultivoDe, cupo, dibujoDePueblo, distancia, esAldea, factorDeExtractor, faltan, fichaDelCarro, madreQueFaltaParaSubir, nivelDePueblo, nombreDeObra, nombreSinNivel,
  obraSobre, ofertaMejoraDeCarro, piezasDeAldea, puebloDeObra, rebanoDe, reglasDePueblos, siguienteDeExtractor, textoDeSaqueo, textoMadreQueFalta, textoMedia, tipoSinNivel, veces, type NodoLibre } from './pueblos';
import { rarezaDeTropa } from './tropaConColor';
import { FLECHA, alTocar, cablearNombre, campoDeNombre, cartaDeEscuadra, cifra, cuantoHay, cupoDeTropa, enPuntos, fila, liderazgo, mandar, nombre, persona, precio, reloj } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

/** Lo desplegado en la ficha: el nombre a medio cambiar, la escolta del carro o el escalón cuya tropa se elige. */
let desplegado: '' | 'nombre' | 'escolta' | number = '';
export const plegar = (): void => { desplegado = ''; };

export const LLEVAR = `<p class="vp-pista vp-lleva">${dibujoA('columna', 30)}<span>Pedirlo es gratis. Los materiales los lleva una columna de tu Facción hasta la obra.</span></p>`;
const manda = (c: ContextoPlaza): boolean => c.cargo !== null && c.resideAqui;
const lejos = (c: ContextoPlaza, x: { posicion: { x: number; y: number } }): string => `a ${Math.round(distancia(x.posicion, c.asentamiento.posicion))} u`;
/** «la» de una aldea o una avanzada, «lo» de un pueblo minero. */
const la = (x: PuebloDeMapa | AvanzadaDeMapa): string => ('tipo' in x && !esAldea(x) ? 'lo' : 'la'), La = (x: PuebloDeMapa | AvanzadaDeMapa): string => (la(x) === 'lo' ? 'Lo' : 'La');
const LAPIZ = '<button type="button" class="vp-lapiz" data-lapiz aria-label="Cambiar el nombre">✎</button>';
const cabeza = (titulo: string, sub: string, fin = '', lapiz = false): string =>
  `<div class="vp-tit"><button type="button" class="vp-atras" data-lugar="" aria-label="Volver al territorio">‹</button>${lapiz && desplegado === 'nombre' ? campoDeNombre(titulo) : `<h3>${escapar(titulo)}${lapiz ? LAPIZ : ''}<small>${escapar(sub)}</small></h3>`}${fin}</div>`;
const conDibujo = (id: string, alto: number, valor: string, que: string): string => dato(valor, que).replace('<b>', `${dibujoA(id, alto)}<b>`);
const liso = (atributos: string, texto: string, clase = ''): string => `<button type="button" class="vp-liso ${clase}" ${atributos}>${texto}</button>`;

/** Lo que piden los rebeldes o la resistencia de una estructura, y cómo se acaba. */
export function incidente(c: ContextoPlaza, x: PuebloDeMapa | AvanzadaDeMapa): string {
  const i = x.incidente, p = c.proyeccion;
  if (!i) return '';
  const cifras = reglasDelOrden()?.incidentes, clase = claseDe(x), resta = (n?: number): string => (n ? ` Resta ${Math.abs(n)} al Orden.` : ''), hasta = (n?: number): string => (n === undefined ? '' : ` cuando el Orden pase de ${textoDeOrden(n)}.`);
  if (i.tipo === 'resistencia') {
    const fin = hasta(umbralDeResistencia());
    return fila(dibujoA('levanta', 44), 'La gente se resiste', `${clase === 'aldea' ? 'Sigue dando comida igual.' : 'Saca la mitad.'}${resta(cifras?.resistenciaPuntos)}${fin && ` Se acaba sola${fin}`}`, '', 'grave');
  }
  const fin = hasta(umbralDeOcupacion()), poder = poderDeRebeldes(clase, i.gravedad), mia = recuperacionTuya(p, x), motivo = motivoSinRecuperar(p, x), propia = c.asentamiento.faccionId === p.faccionId;
  return `${fila(dibujoA('levanta', 44), `${La(x)} tienen los rebeldes`, `${clase === 'atalaya' ? 'No vigila ni deja entrar.' : 'No produce y su carro no se mueve.'}${poder ? ` Su fuerza es ${miles(poder)}.` : ''}${resta(cifras?.ocupacionPuntos)}${fin && ` Se van solos${fin}`}`, `<span${letrero('Gravedad')} tabindex="0">${enPuntos(i.gravedad, 4)}</span>`, 'grave')}
    ${!propia ? '' : mia ? fila(dibujoA('columna', 34), `Vas a recuperar${la(x)}`, `La lucha empieza en ${mia.segundos} s.`, liso(`data-no-recuperar="${escapar(mia.batalla.battleId)}"`, 'Dejarlo', 'mal'))
    : `<div class="vp-fin2">${acto(`Recuperar${la(x)}`, `data-recuperar="${escapar(x.id)}"`, { id: 'batalla', clase: 'fuerte', apagado: motivo !== '' })}</div>${motivo ? `<p class="vp-pista">${escapar(motivo)}</p>` : ''}`}`;
}
export const atacada = (c: ContextoPlaza, x: PuebloDeMapa | AvanzadaDeMapa, dentro: string): string => {
  if (!x.batallaId) return '';
  const b = c.proyeccion.batallas?.find((y) => y.battleId === x.batallaId), fac = c.proyeccion.facciones.find((f) => f.id === b?.bandos.atacante.faccionId);
  return fila(dibujoA('batalla', 44), fac ? `${La(x)} ataca ${fac.nombre}` : 'Se lucha a sus puertas', dentro, b?.convocatoriaHasta ? lacre(cuentaAtras(b.convocatoriaHasta), 'r') : '', 'grave');
};

/** Los materiales de una obra, con lo que ya le han llevado, y cómo va. */
export function obra(c: ContextoPlaza, o: ObraDeMapa): string {
  const falta = Object.entries(faltan(o)), avance = avanceDeObraDeFuera(o, c.proyeccion);
  const dejar = manda(c) ? `<div class="vp-linea2">${liso(`data-dejar-obra="${escapar(o.id)}"`, 'Dejar la obra', 'mal')}</div>` : '';
  if (o.terminaEn !== undefined) return `<div class="vp-mejo vp-alzando">${avance === null ? '' : adobes(avance)}<p>${avance === null ? '' : `Va por el ${Math.floor(avance * 100)} %. `}Faltan ${cuentaAtras(o.terminaEn)}.${o.tipo === 'mejoraAldea' ? ' Mientras tanto sigue dando lo mismo.' : ''}</p></div>${dejar}`;
  const mats = Object.entries(o.requerido).map(([r, n]) => { const hay = Math.min(n, o.entregado[r] ?? 0); return `<span class="${hay >= n ? 'si' : ''}" style="--l:${n ? Math.round((hay / n) * 100) : 100}%"${letrero(RECURSO_NOMBRE[r] ?? r)}>${dibujoA(`r-${r}`, 30)}<b>${miles(hay)}</b><small>de ${miles(n)}</small></span>`; }).join('');
  return `<div class="vp-mats">${mats}</div><div class="vp-mejo">${adobes(avance ?? 0)}<p>${falta.length ? `<em>Falta ${falta.map(([r, n]) => `${miles(n)} de ${(RECURSO_NOMBRE[r] ?? r).toLowerCase()}`).join(' y ')}.</em> Lo lleva una columna de tu Facción.` : 'Tiene todo: empieza enseguida.'}</p></div>${dejar}`;
}
const sello = (o: ObraDeMapa): string => (o.terminaEn !== undefined ? lacre(cuentaAtras(o.terminaEn), 'a') : lacre('Espera', 'r'));

export const fichaDeObra = (c: ContextoPlaza, o: ObraDeMapa): string => cabeza(nombreDeObra(o, c.proyeccion), `En obra, ${lejos(c, o)}`, sello(o)) + obra(c, o);

export function fichaDeNodo(c: ContextoPlaza, n: NodoLibre): string {
  const cabe = (() => { const { usados, total } = cupo(c.proyeccion, c.asentamiento); return total === null || usados < total; })();
  const titulo = cabeza(`${NOMBRE_DE_NODO[n.tipo]?.[0] ?? n.tipo}`, `Yacimiento, a ${Math.round(n.d)} u`);
  if (n.pide) return titulo + fila(dibujoA(dibujoDeNodo(n.tipo), 44), 'Todavía no', `Pide ${escapar(n.pide)}.`);
  const { coste, minutos, saca } = costeDeExtractorNuevo(n.tipo);
  return `${titulo}${fila(dibujoA('o-pueblo', 48), 'Aquí cabe un pueblo minero', `Hasta ${saca} de ${n.tipo === 'estano' ? 'estaño' : n.tipo} por minuto al empezar.`)}
    ${!manda(c) ? '' : !cabe ? '<p class="vp-pista">No queda sitio para más pueblos: sube la ciudad de nivel o quita uno.</p>'
    : `<div class="vp-pagar">${precio(null, coste)}${reloj(duracion(minutos))}<small>Con su carro</small></div>${LLEVAR}<div class="vp-fin2">${acto('Marcar el pueblo', `data-marcar="${escapar(n.id)}"`, { id: 'o-pueblo', clase: 'fuerte' })}</div>`}`;
}

// ---------------------------------------------------------------- un pueblo o una aldea

export function rinde(c: ContextoPlaza, x: PuebloDeMapa): string {
  const ratio = c.asentamiento.manoDeObra?.ratioPesants ?? 1, da = Object.entries(x.produccion ?? {}).filter(([, n]) => n > 0), dentro = Object.entries(x.almacen).filter(([, n]) => n > 0), guarda = dentro.reduce((t, [, n]) => t + n, 0), k = x.capacidad > 0 ? Math.min(1, guarda / x.capacidad) : 0;
  const principal = da[0]?.[0] ?? dentro[0]?.[0] ?? 'madera';
  // shortcut: lo que daría con toda la gente sale de dividir por `ratioPesants` (el motor manda lo que rinde ya con él); a ratio 0 no hay cifra.
  const barras = da.map(([r, n]) => `<span style="--l:${Math.round(ratio * 100)}%"${letrero(RECURSO_NOMBRE[r] ?? r, ratio < 1 ? ['A la plaza le faltan campesinos.'] : [])}>${dibujoA(`r-${r}`, 34)}<b>${cifra(n)}</b><small>${ratio > 0 && ratio < 1 ? `de ${cifra(n / ratio)} ` : ''}por minuto</small></span>`).join('');
  return `<div class="vp-rinde">${barras}<div class="vp-silo"><span style="--l:${Math.round(k * 100)}%">${dibujoA(`r-${principal}`, 36)}</span><p><b>${miles(guarda)}</b> de ${miles(x.capacidad)}<br>${k >= 1 ? '<em>Lleno: no entra más</em>' : 'guardados'}</p></div></div>
    ${dentro.length > 1 ? `<p class="vp-pista">${precio(null, Object.fromEntries(dentro))}</p>` : ''}${textoMedia(x) ? `<p class="vp-pista">${escapar(textoMedia(x))}</p>` : ''}`;
}

export function tierra(c: ContextoPlaza, x: PuebloDeMapa): string {
  const r = rebanoDe(x), cult = cultivo(cultivoDe(x)), n = esAldea(x) ? reglasDePueblos()?.aldea?.niveles?.[String(nivelDePueblo(x))] : undefined;
  const lista = [
    x.fertilidad !== undefined && cult.granjas ? conDibujo('fertil', 26, `${Math.round(x.fertilidad * 100)} de 100`, 'fertilidad') : '',
    n && cult.granjas ? conDibujo('e-granja', 28, String(n.granjas), n.granjas === 1 ? 'granja' : 'granjas') : '',
    n && cult.corrales ? conDibujo('e-corral', 28, String(n.corrales), n.corrales === 1 ? 'corral' : 'corrales') : '',
    r ? conDibujo('vaca', 28, `${Math.floor(r.cabezas)}${r.tope ? ` de ${r.tope}` : ''}`, 'cabezas') : '',
  ].filter(Boolean);
  let compra = '';
  const { asentamiento: a, proyeccion: p } = c, faltan = r?.pie ? Math.floor(r.pie - r.cabezas) : 0;
  if (r?.oro && faltan > 0 && c.resideAqui && !a.tomada && !ocupada(x) && (tieneCargoEnPlaza(p, a, 'gobernador') || tieneCargoEnPlaza(p, a, 'tesorero'))) {
    const n = Math.min(faltan, Math.floor(cuantoHay(a, 'oro') / r.oro)) || faltan, coste = { oro: n * r.oro };
    compra = fila(dibujoA('vaca', 36), 'Rebaño pequeño', `Se pueden comprar ${cuantos(faltan, 'cabeza')} más.${precio(a, coste)}`, `<button type="button" class="vp-liso" data-cabezas="${n}"${cuantoHay(a, 'oro') < coste.oro ? ' disabled' : ''}>Comprar ${n}</button>`, 'vp-aj2');
  }
  return `${lista.length ? `<div class="datos">${lista.join('')}</div>` : ''}${compra}`;
}

const CARRO: Record<string, string> = { disponible: 'Espera en el pueblo', preparando: 'Está cargando', en_transito: 'Va a la plaza', retornando: 'Vuelve vacío', adjunta: 'Va enganchado a una columna', aparcada: 'Está aparcado', en_taller: 'Está en el taller' };

export function carro(c: ContextoPlaza, x: PuebloDeMapa): string {
  const { proyeccion: p, asentamiento: a } = c, puede = manda(c) && !ocupada(x), coste = costeCarro();
  if (!x.carroId) return fila(dibujoA('caravana', 36), 'Se quedó sin carro', `Lo que saca se queda aquí. La plaza pone otro en cuanto pueda pagarlo.${coste ? precio(a.almacen ? a : null, coste) : ''}`, puede ? liso('data-carro', 'Poner otro') : '');
  const f = fichaDelCarro(p, x);
  if (!f) return fila(dibujoA('caravana', 36), 'Tiene su carro', 'Lleva a la plaza lo que saca.');
  const k = f.carro, va = k.estado === 'en_transito' || k.estado === 'retornando', total = distancia(x.posicion, a.posicion), parte = va && total ? Math.min(0.92, Math.max(0.08, distancia(k.posicionActual, x.posicion) / total)) : 0.08;
  const carga = Object.fromEntries(Object.entries(k.contenido ?? {}).filter(([, n]) => n >= 1)), mejora = puede ? ofertaMejoraDeCarro(p, a, x) : undefined;
  return `<div class="vp-camino2">${dibujoA(dibujoDePueblo(x), 36)}<span class="vp-senda"><span style="left:${Math.round(parte * 100)}%">${dibujoA('caravana', 32)}</span></span>${dibujoA(`ciudad${a.nivelActual ?? a.nivel}`, 46)}</div>
    <p class="vp-pista">${CARRO[k.estado ?? ''] ?? 'Va y viene de la plaza'}${Object.keys(carga).length ? ` con ${precio(null, carga)}` : ''}.${f.capacidad ? ` Caben ${miles(f.capacidad)}${f.tipo === 'reforzado' ? ': es un carro reforzado' : ''}.` : ''}</p>
    ${mejora ? fila(dibujoA('e-carpinteria', 40), 'Hacerlo reforzado', `Pasarían a caber ${miles(mejora.reforzada)}.${precio(a, mejora.costo)}`, liso('data-reforzar', 'Mejorarlo'), 'vp-aj2') : ''}
    ${escolta(c, x, k)}`;
}

/** La escolta se pone desde tu campamento o, dentro del pueblo, desde tu columna. */
function escolta(c: ContextoPlaza, x: PuebloDeMapa, k: NonNullable<ReturnType<typeof fichaDelCarro>>['carro']): string {
  const { proyeccion: p, asentamiento: a } = c, dentro = p.heroe.ubicacion.tipo === 'pueblo' && p.heroe.ubicacion.puebloId === x.id, lado = dentro ? miColumna(p) && 'columna' : c.resideAqui && 'campamento', van = (k.escolta ?? []).filter((s) => s.tropaId), mercenarios = k.escoltaMercenarios ?? [], parado = k.estado === 'disponible';
  const mias = p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'escolta' && s.contenedor.caravanaId === k.id), libres = dentro ? deLaColumna(p) : p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'campamento' && !s.enGuarnicion && s.cantidad > 0);
  const cabe = k.escoltaLiderazgo?.cupo ?? puntosDeEscoltaDelCarro(a) ?? 0, uso = k.escoltaLiderazgo?.usado ?? mias.reduce((t, s) => t + s.costeLiderazgo, 0), abierta = desplegado === 'escolta' && parado;
  const tropas = [...van.map((s) => tropa(s.tropaId, 46, [cuantos(s.cantidad, 'hombre'), ...(s.heroeId === p.heroeId ? ['Es tuya'] : [`De ${nombre(p, s.heroeId)}`])])), ...mercenarios.map((m) => persona(p, m.heroeId, 46, 'm') + tropitas(m.escuadras.map((s) => s.tropaId), 46))].join('');
  const carta = (s: Escuadron, pone: boolean): string => { const no = pone && uso + s.costeLiderazgo > cabe; return cartaDeEscuadra(s, pone ? 'data-escoltar' : 'data-no-escoltar', no ? 'No cabe' : pone ? 'Que vaya' : 'Que vuelva', no); };
  return `${fila(dibujoA('defensa', 32), 'Escolta', tropas ? 'Va con el carro' : 'El carro va solo', `<span class="tropitas">${tropas}</span>${lado && parado ? liso('data-escolta', abierta ? 'Listo' : 'Cambiar') : ''}`, 'vp-aj2')}
    ${lado && !parado ? '<p class="vp-pista">Se cambia cuando el carro espera en el pueblo.</p>' : ''}
    ${abierta ? `${cupoDeTropa(uso, cabe)}<div class="vp-dos"><div><h4>Con el carro</h4><div class="vp-cola">${mias.map((s) => carta(s, false)).join('') || '<p class="vp-nadie">Nadie</p>'}</div></div><div class="campo"><h4>En tu ${lado}</h4><div class="vp-cola">${libres.map((s) => carta(s, true)).join('') || '<p class="vp-nadie">Nadie</p>'}</div></div></div>` : ''}`;
}

/** Tus escuadras de guardia en un pueblo o una avanzada, y cuántas hay de otros héroes. */
export function deGuardia(p: ProyeccionJugador, x: PuebloDeMapa | AvanzadaDeMapa): { mias: Escuadron[]; otras: number } {
  const mias = p.heroe.escuadrones.filter(({ contenedor: k }) => (k.tipo === 'pueblo' ? k.puebloId : k.tipo === 'avanzada' ? k.avanzadaId : '') === x.id);
  return { mias, otras: Math.max(0, (x.guarnicionJugadoresIds?.length ?? 0) - mias.length) };
}
export const deOtros = (otras: number): string => (otras ? `<p class="vp-pista">Y ${cuantos(otras, 'escuadra')} de otros héroes de tu Facción.</p>` : '');
/** Cuándo vuelve el siguiente de la tropa propia de un pueblo, si le faltan hombres. */
export const vuelven = (p: ProyeccionJugador, x: PuebloDeMapa): string => (x.guarnicionReponeEn && x.guarnicionReponeEn > p.instante ? `Les faltan hombres: el siguiente llega en ${cuentaAtras(x.guarnicionReponeEn)}.` : '');

function defensa(c: ContextoPlaza, x: PuebloDeMapa): string {
  const p = c.proyeccion, aldea = esAldea(x), { mias, otras } = deGuardia(p, x);
  return `${cinta(`Quién ${la(x)} defiende`)}${fila(dibujoA('defensa', 32), aldea ? 'Sus granjeros' : 'Sus mineros', `Para dejar tropa tuya, ve con tu columna. ${vuelven(p, x)}`, `<span class="tropitas">${tropa(aldea ? 'granjeros' : 'mineros', 48)}${mias.map((s) => tropa(s.tropaId, 48, [cuantos(s.cantidad, 'hombre'), 'Es tuya'])).join('')}</span>`, 'vp-aj2')}
    ${deOtros(otras)}`;
}

/** Lo que gana y lo que pide el nivel siguiente; `falta`: por qué la plaza aún no lo deja. */
export function subida(c: ContextoPlaza, x: PuebloDeMapa): { html: string; nivel?: number } {
  const a = c.asentamiento, nivel = nivelDePueblo(x) + 1, cult = cultivo(cultivoDe(x)), aldea = esAldea(x) ? reglasDePueblos()?.aldea?.niveles?.[String(nivel)] : undefined, mina = siguienteDeExtractor(x, a), falta = madreQueFaltaParaSubir(x, a);
  if (falta) return { html: `<p class="vp-pista">${escapar(textoMadreQueFalta(falta, a.nombre ?? 'la plaza'))}</p>` };
  const sig = aldea ?? mina;
  if (!sig) return { html: '' };
  return { nivel, html: `<div class="vp-mejo"><b>Nivel ${romano(nivel)}</b><p>${aldea ? `Tendrá ${piezasDeAldea(cult, aldea)}.` : `Saca ${veces(mina!.factor)} que al empezar y pide ${veces(mina!.factor)} de gente a la plaza (ahora, ×${factorDeExtractor(x)}).`}</p>${precio(null, sig.coste ?? {})}${reloj(duracion(sig.obraMinutos ?? 0))}</div>` };
}

export function fichaDePueblo(c: ContextoPlaza, x: PuebloDeMapa): string {
  const o = obraSobre(c.proyeccion, x.id), propio = x.propio, sub = `${x.nombre ? `${tipoSinNivel(x)}, ` : ''}${lejos(c, x)}`;
  const fin = ocupada(x) ? lacre('Rebeldes', 'r') : x.batallaId ? lacre('Ataque', 'r') : propio ? `<span class="vp-medalla">${romano(nivelDePueblo(x))}</span>` : '';
  const cabecera = cabeza(nombreSinNivel(x), sub, fin, c.cargo === 'gobernador' && c.resideAqui), saqueo = textoDeSaqueo(c.proyeccion, x);
  const males = atacada(c, x, propio ? 'Resiste con los que hay dentro.' : '') + incidente(c, x) + (saqueo ? fila(dibujoA('levanta', 44), ...saqueo, '', 'grave') : '');
  if (!propio) return cabecera + (males || fila(dibujoA(dibujoDePueblo(x), 48), 'Lo que se ve desde fuera', 'Lo que guarda y quién lo defiende no se sabe.'));
  const libre = !ocupada(x), sube = libre && !o ? subida(c, x) : { html: '' };
  return `${cabecera}${males}${libre ? rinde(c, x) + tierra(c, x) : ''}${cinta('El carro')}${carro(c, x)}${libre ? defensa(c, x) : ''}
    ${o ? cinta(`Sube a nivel ${romano(nivelDePueblo(x) + 1)}`) + obra(c, o) : manda(c) ? sube.html : ''}
    ${manda(c) ? `<div class="vp-linea2">${sube.nivel ? liso('data-subir', `Subir a nivel ${romano(sube.nivel)}`) : ''}${liso('data-destruir', 'Destruir', 'mal')}</div>` : ''}`;
}

// ---------------------------------------------------------------- una avanzada

/** Los tres pasos de algo que crece, con el de ahora encendido. */
const tira = (ahora: number, pasos: [string, string, string][]): string =>
  `<div class="vp-etapas">${pasos.map(([dib, nombre, que], i) => `<span class="vp-eta ${i + 1 === ahora ? 'es' : i + 1 < ahora ? 'fue' : ''}">${dibujoA(dib, 50 + i * 10)}<b>${nombre}</b><small>${que}</small></span>`).join(FLECHA)}</div>`;

/** Las tres etapas de una avanzada. */
export function etapas(ahora: number): string {
  const combate = reglasDeCombate(), economia = reglasDeObra();
  return tira(ahora, [1, 2, 3].map((n) => {
    const k = claveDeEtapa(n), guarda = economia?.capacidadAlmacen?.[k] ?? 0, cabe = combate?.cupoGuarnicion?.[k], limpio = combate?.radioProteccionBandidos?.[k];
    return [dibujoDeAvanzada(n), nombreDeEtapa(n), `${cabe ? liderazgo(cabe) : ''}<br>${guarda ? `guarda ${miles(guarda)}` : 'no guarda nada'}${limpio ? `<br>sin bandidos a ${limpio} u` : ''}`];
  }));
}
/** Los tres niveles de un pueblo o una aldea. */
export const niveles = (x: PuebloDeMapa): string => tira(nivelDePueblo(x), [1, 2, 3].map((n) => {
  const aldea = esAldea(x) ? reglasDePueblos()?.aldea?.niveles?.[String(n)] : undefined, factor = reglasDePueblos()?.extractor?.niveles?.[String(n)]?.factor ?? n;
  return [dibujoDePueblo(x), `Nivel ${romano(n)}`, aldea ? piezasDeAldea(cultivo(cultivoDe(x)), aldea) : esAldea(x) ? '' : factor === 1 ? 'lo que da al empezar' : `saca ${veces(factor)}`];
}));

/** La tropa que la plaza pone en una avanzada; el Gobernador la cambia tocándola. */
export function deSerie(c: Pick<ContextoPlaza, 'proyeccion' | 'cargo' | 'resideAqui'>, x: AvanzadaDeMapa): string {
  const p = c.proyeccion, elige = c.cargo === 'gobernador' && c.resideAqui, filas = serie(x), total = filas.reduce((t, s) => t + s.escuadras, 0), hay = x.guarnicionSerieIds?.length ?? total, minutos = reglasDeCombate()?.reposicionMinutos;
  const unidad = (s: (typeof filas)[number]): string => (elige && tropasDeSerie(p, x, s).length > 1
    ? `<button type="button" class="${rarezaDeTropa(s.tropaId)}" data-escalon="${s.escalon}" aria-pressed="${desplegado === s.escalon}"${letrero(nombreDeTropa(s.tropaId), ['Toca para poner otra.'])}>${figura(`t-${s.tropaId}`, 48)}</button>` : tropa(s.tropaId, 48));
  const abierta = filas.find((s) => s.escalon === desplegado);
  return `${total ? fila(dibujoA('defensa', 34), 'De la plaza', hay < total ? `Quedan ${hay} de ${total}${minutos ? `: vuelve una cada ${duracion(minutos)}` : ''}.` : elige ? 'Toca una para cambiarla.' : 'Siempre están.', `<span class="tropitas">${filas.map((s) => unidad(s).repeat(s.escuadras)).join('')}</span>`, 'vp-aj2') : ''}
    ${elige && abierta ? `<div class="vp-cola">${tropasDeSerie(p, x, abierta).map((t) => `<button type="button" class="vp-cand tropita ${rarezaDeTropa(t.id)}" data-serie="${escapar(t.id)}" aria-pressed="${t.id === abierta.tropaId}">${figura(`t-${t.id}`, 58)}<small>${escapar(t.nombre)}</small></button>`).join('')}</div>` : ''}`;
}

function guarda(c: ContextoPlaza, x: AvanzadaDeMapa): string {
  const p = c.proyeccion, { mias, otras } = deGuardia(p, x);
  return `${cinta('Quién la guarda')}${deSerie(c, x)}
    ${mias.length ? fila(persona(p, p.heroeId, 46), 'Tuya', liderazgo(mias.reduce((t, s) => t + s.costeLiderazgo, 0)), `<span class="tropitas">${mias.map((s) => tropa(s.tropaId, 48, [cuantos(s.cantidad, 'hombre')])).join('')}</span>`, 'vp-aj2') : ''}
    ${deOtros(otras)}`;
}

export function fichaDeAvanzada(c: ContextoPlaza, x: AvanzadaDeMapa): string {
  const a = c.asentamiento, o = obraSobre(c.proyeccion, x.id), libre = !ocupada(x), r = reglasDeObra(), sig = claveDeEtapa(x.etapa + 1), obraSig = x.etapa < 3 ? r?.obras?.[sig] : undefined, pide = r?.nivelMadre?.[sig] ?? 1, cabe = Math.max(0, ...Object.values(x.capacidad ?? {}));
  const cabecera = cabeza(nombreDeEtapa(x.etapa), lejos(c, x), x.batallaId ? lacre('Ataque', 'r') : !libre ? lacre('Rebeldes', 'r') : x.enRuinas ? lacre('En ruinas', 'r') : o ? lacre('En obra', 'a') : lacre('En pie', 'v')), males = atacada(c, x, x.propia ? 'Resiste con los que hay dentro.' : '') + incidente(c, x);
  if (!x.propia) return `${cabecera}${etapas(x.enRuinas ? 0 : x.etapa)}${males}`;
  const reparar = Object.fromEntries(Object.entries(r?.obras?.[claveDeEtapa(x.etapa)]?.costo ?? {}).map(([k, n]) => [k, Math.ceil(n * (r?.fraccionReparacion ?? 0.5))]));
  const dentro = Object.fromEntries(Object.entries(x.almacen ?? {}).filter(([, n]) => n >= 1));
  const obras = o ? cinta(o.tipo === 'reparacion' ? 'La reparación' : `Lo que falta para ser ${nombreDeEtapa(x.etapa + 1).toLowerCase()}`) + obra(c, o) : '';
  const cuerpo = x.enRuinas
    ? `${fila(dibujoA('ruinas', 44), 'No funciona nada', x.invulnerableHasta && x.invulnerableHasta > c.proyeccion.instante ? `Nadie puede atacarla en ${cuentaAtras(x.invulnerableHasta)}.` : 'Ni vigila ni guarda.')}${obras || (manda(c) ? `<div class="vp-pagar">${precio(null, reparar)}</div>${LLEVAR}<div class="vp-fin2">${acto('Repararla', 'data-reparar', { id: 'construir', clase: 'fuerte' })}</div>` : '')}`
    : `${libre ? guarda(c, x) : ''}${cabe ? `${cinta('Lo que guarda')}<p class="vp-pista">${Object.keys(dentro).length ? precio(null, dentro) : 'No hay nada.'} Caben ${miles(cabe)} de cada cosa.</p>` : ''}${obras}
      ${!o && obraSig && libre && manda(c) ? `<div class="vp-mejo"><b>Hacerla ${nombreDeEtapa(x.etapa + 1).toLowerCase()}</b>${precio(null, obraSig.costo ?? {})}${reloj(duracion(obraSig.minutos ?? 0))}${(a.nivelActual ?? a.nivel) < pide ? `<p><em>La ciudad tiene que estar a nivel ${romano(pide)}.</em></p>` : ''}</div>` : ''}`;
  const crece = !o && obraSig && libre && !x.enRuinas && (a.nivelActual ?? a.nivel) >= pide;
  return `${cabecera}${etapas(x.enRuinas ? 0 : x.etapa)}${males}${cuerpo}${manda(c) ? `<div class="vp-linea2">${crece ? liso('data-crecer', 'Empezar la obra') : ''}${liso('data-destruir', 'Destruir', 'mal')}</div>` : ''}`;
}

// ---------------------------------------------------------------- lo que hace cada botón

export function cablearFicha(c: ContextoPlaza, id: string): void {
  const { proyeccion: p, asentamiento: a, cuerpo } = c, heroeId = p.heroeId, esAvanzada = id.startsWith('av-'), donde = esAvanzada ? { heroeId, avanzadaId: id } : { heroeId, puebloId: id }, carroId = p.pueblos?.find((x) => x.id === id)?.carroId ?? '';
  const pliega = (x: typeof desplegado): void => { desplegado = desplegado === x ? '' : x; c.refrescar(); };
  const orden = (atributo: string, tipo: string, params: object = donde): void => alTocar(cuerpo, atributo, (_v, b) => void mandar(c, b, tipo, params));
  const seguro = async (b: HTMLElement, titulo: string, texto: string, aceptar: string, tipo: string, params: object): Promise<void> => { if (await confirmar(texto, { titulo, aceptar, cancelar: 'Volver', peligro: true })) await mandar(c, b, tipo, params); };

  alTocar(cuerpo, 'data-lapiz', () => pliega('nombre'));
  cablearNombre(cuerpo, async (b, nombreNuevo) => { if (await mandar(c, b, 'renombrarPueblo', { puebloId: id, nombre: nombreNuevo })) pliega('nombre'); }, () => pliega('nombre'));
  orden('data-recuperar', 'recuperarEstructura');
  alTocar(cuerpo, 'data-no-recuperar', (battleId, b) => void mandar(c, b, 'cancelarBatalla', { battleId }));
  orden('data-subir', 'mejorarAldea');
  orden('data-carro', 'reponerCarroDeAcarreo');
  orden('data-reforzar', 'mejorarCarroDeAcarreo');
  orden('data-crecer', 'mejorarAvanzada');
  orden('data-reparar', 'repararAvanzada');
  alTocar(cuerpo, 'data-cabezas', (n, b) => void mandar(c, b, 'comprarCabezas', { asentamientoId: a.id, puebloId: id, cantidad: Number(n) }));
  alTocar(cuerpo, 'data-escolta', () => pliega('escolta'));
  alTocar(cuerpo, 'data-escoltar', (s, b) => void mandar(c, b, 'asignarEscolta', { caravanaId: carroId, heroeId, escuadronIds: [s] }));
  alTocar(cuerpo, 'data-no-escoltar', (s, b) => void mandar(c, b, 'quitarEscolta', { caravanaId: carroId, heroeId, escuadronIds: [s] }));
  alTocar(cuerpo, 'data-escalon', (n) => pliega(Number(n)));
  alTocar(cuerpo, 'data-serie', async (tropaId, b) => { if (await mandar(c, b, 'elegirTropaDeAvanzada', { heroeId, avanzadaId: id, tropaId })) pliega(''); });
  alTocar(cuerpo, 'data-destruir', (_v, b) => void (esAvanzada
    ? seguro(b, '¿Destruir la avanzada?', 'Se pierde lo que guarda. La tropa vuelve a los campamentos de sus héroes.', 'Destruirla', 'destruirAvanzada', donde)
    : seguro(b, '¿Destruir el pueblo?', 'Se pierde lo que guarda y lo que costó.', 'Destruirlo', 'destruirPueblo', donde)));
  alTocar(cuerpo, 'data-dejar-obra', (obraId, b) => {
    const tipo = p.obrasDeMapa?.find((o) => o.id === obraId)?.tipo;
    // la obra de algo nuevo es ya ese pueblo o esa avanzada: se destruye; la de algo que está en pie se cancela
    const [que, params] = tipo === 'avanzada' ? ['destruirAvanzada', { heroeId, avanzadaId: obraId.replace(/^obra-/, 'av-') }] : tipo === 'pueblo' || tipo === 'aldea' ? ['destruirPueblo', { heroeId, puebloId: puebloDeObra(obraId) }] : ['cancelarObra', { heroeId, obraId }];
    void seguro(b, '¿Dejar la obra?', 'Se pierde lo entregado y no se devuelve nada.', 'Dejarla', que as string, params as object);
  });
}
