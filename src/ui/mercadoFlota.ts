// Las caravanas de la plaza: la flota, cada una con sus carros, su carga y su escolta, el taller y mandarla a otra ciudad. Reglas en Comercio_Caravanas §3 y §5 del motor. Su CSS, en `estilos/comercio.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { carreta, dibujoA, figura } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE } from '../paletas';
import type { Asentamiento, Caravana, CaravanaPerdida } from '../tiposDominio';
import { mostrar as mostrarAviso, TEXTO_CAUSA_PERDIDA } from './avisos';
import { destinosDeCaravanaSimple } from './comercioEntreFacciones';
import { confirmar } from './dialogo';
import { nombreDeTropa } from './ejercitos';
import { datosCiudad } from './etiquetaCiudad';
import {
  aparcadasEn, apuntarCreada, capacidadDe, cargaDe, carrosLlenos, circuitoDe, clavePerdida, cupoEn, datosDeFlota, enCamino, enLaPlaza, esperaEnCasa, esperaParaCrear, estaDentro, flotaDe, fuenteDeEscolta, fuerzaDelCarro,
  mandaLaFlota, mismoSitio, nombreDeCaravana, ocultarPerdida, olvidarCreada, perdidasVisibles, preparacionDe, recienCreada, resideEn, tiran, velocidadDe, type DatosDeFlota,
} from './flotaLogica';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import type { Mapa } from './mapaDeRutas';
import { barra, BIENES, ciudad, colorDePlaza, decimal, ficha, fichas, lugarDe, mirando, nombreDeBien, nombreDePlaza, plazasPorCercania, plazo, vasija, volver } from './mercadoComun';
import { accionesDeCarros } from './mercadoLogica';
import { htmlParadas, minutosEntre, situacionEnRuta, trazarRuta } from './mercadoRutas';
import { mercenariosParaCaravana, puedeSacarDeCaravana } from './mercenarios';
import { acto, cinta, cuantos, datos, escapar, lacre, letrero } from './piezas';
import { cablearReglas, htmlRegla, vivo, type Regla } from './regla';
import { motivoSinEncargo } from './rutasLogica';
import { saqueoDeCaravana, textoAsaltada } from './saqueo';
import { rarezaDeTropa } from './tropaConColor';
import { alTocar, cablearNombre, campoDeNombre, cartaDeEscuadra, cuantoHay, cupo, cupoDeTropa, fila, liderazgo, mandar, motivoDePago, nada, nombre, nombreDeRecurso, palanca, persona, precio, reloj, type Pintado } from './ventanaPlaza';

const CARRO: Record<string, string> = { basico: 'Básico', reforzado: 'Reforzado' };
const ANIMAL: Record<string, string> = { buey: 'Buey', caballo: 'Caballo', camello: 'Camello' };

type Elegido = { t: 'carro' | 'suelto'; i: number } | { t: 'nuevo'; tipo: string; animal: string } | { t: 'escolta' } | { t: 'carga'; r: string; n: number; sube: boolean };
let elegido: Elegido | null = null;
let envio: { destino: string | null; carga: Record<string, number>; r: string | null } | null = null;
let nombrando = false;
/** Las que había en el taller al pulsar «Crear»: la que aparezca después es la nueva. */
let creandoDesde: { plaza: string; antes: Set<string> } | null = null;
const limpiar = (): void => { elegido = envio = null; nombrando = false; };

const total = (carga: Record<string, number>): number => Object.values(carga).reduce((t, n) => t + n, 0);
const llevaDe = (c: Caravana): [string, number][] => Object.entries(c.contenido ?? {}).filter(([, n]) => n >= 1);
const esDeOtra = (c: Caravana, a: Asentamiento): boolean => c.origenAsentamientoId !== a.id;
const sitioEnAlmacen = (a: Asentamiento, r: string): number => { const x = a.almacen?.[r]; return x && x.capacidad > 0 ? Math.max(0, Math.floor(x.capacidad - x.cantidad)) : Infinity; };

// ---------------------------------------------------------------- los dibujos

export function tren(p: ProyeccionJugador, c: Caravana, escala: number, { solo, sinEscolta }: { solo?: number; sinEscolta?: boolean } = {}): string {
  const color = colorDePlaza(p, c.origenAsentamientoId), carga = llevaDe(c).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([r]) => r);
  const carros = (c.carros ?? []).slice(0, solo).map((r) => carreta(r.tipoCarro, r.animal, r.animal ? carga : [], escala, color)).join('');
  return `<span class="me-tren">${carros || '<em>Sin carros todavía</em>'}${sinEscolta ? '' : (c.escolta ?? []).filter((x) => x.tropaId).map((x) => figura(`t-${x.tropaId}`, Math.round(84 * escala))).join('')}</span>`;
}

/** De qué ciudad a cuál va, y por dónde (de 0 a 1). */
function tramoDe(p: ProyeccionJugador, c: Caravana): { de: string; a: string; parte: number } | null {
  if (!enCamino(c)) return null;
  const k = circuitoDe(c), casa = c.origenAsentamientoId, vuelve = c.estado === 'retornando';
  const a = k ? k.plazas[k.actual] : vuelve ? casa : c.destinoAsentamientoId, de = k ? k.plazas[(k.actual || k.plazas.length) - 1] : vuelve ? c.destinoAsentamientoId : casa;
  const o = de && lugarDe(p, de), d = a && lugarDe(p, a);
  if (!o || !d) return null;
  const dx = d.x - o.x, dy = d.y - o.y;
  return { de: de!, a: a!, parte: Math.min(1, Math.max(0, ((c.posicionActual.x - o.x) * dx + (c.posicionActual.y - o.y) * dy) / (dx * dx + dy * dy || 1))) };
}
function escena(p: ProyeccionJugador, c: Caravana, escala: number): string {
  const t = tramoDe(p, c), h = Math.round(74 * escala), va = t && Math.round(t.parte * 100);
  return t ? `<span class="me-senda">${ciudad(p, t.de, h)}<span class="me-cam"><span style="left:${va}%;transform:translateX(-${va}%)">${tren(p, c, escala * 0.52)}</span></span>${ciudad(p, t.a, h)}</span>` : tren(p, c, escala);
}

/** Dónde está y qué hace, y su sello. */
function situacion(c: Caravana, { proyeccion: p, asentamiento: a }: ContextoPlaza): { dice: string; sello: string } {
  const aqui = nombreDePlaza(p, a.id), llega = c.llegaEn && c.llegaEn > p.instante ? plazo(c.llegaEn - p.instante) : '';
  if (c.encargo && (c.estado === 'esperando' || enCamino(c))) return { dice: situacionEnRuta(p, c), sello: c.estado === 'esperando' ? lacre(c.encargo.fase === 'carga' ? 'Carga' : c.encargo.fase === 'descarga' ? 'Descarga' : 'Espera', 'a') : c.estado === 'retornando' ? lacre('Vuelve') : lacre('Camino', 'v') };
  switch (c.estado) {
    case 'preparando': return { dice: `Se prepara para ir a ${c.destinoAsentamientoId ? nombreDePlaza(p, c.destinoAsentamientoId) : 'otra ciudad'}`, sello: lacre(`Sale en ${plazo((c.preparaHasta ?? p.instante) - p.instante)}`, 'a') };
    case 'en_taller': return { dice: 'En el taller del carretero', sello: lacre('Taller', 'a') };
    case 'en_transito': return { dice: `Va a ${c.destinoAsentamientoId ? nombreDePlaza(p, c.destinoAsentamientoId) : 'otra ciudad'}`, sello: lacre(llega || 'Camino', 'v') };
    case 'retornando': return { dice: 'Vuelve a casa', sello: lacre(llega || 'Vuelve') };
    case 'adjunta': {
      const e = p.ejercitos.find((x) => x.caravanasAdjuntasIds?.includes(c.id)), quien = e?.liderId ?? e?.participantes[0]?.heroeId;
      return { dice: quien ? `Va con ${e!.participantes.length > 1 ? `el ejército de ${nombre(p, quien)}` : nombre(p, quien)}` : 'Va con un ejército', sello: lacre('Ejército') };
    }
  }
  if (enLaPlaza(c, a)) return esDeOtra(c, a) ? { dice: `Aparcada aquí. Es de ${nombreDePlaza(p, c.origenAsentamientoId)}`, sello: lacre('Aparcada') } : { dice: `Espera en ${aqui}`, sello: lacre('En casa', 'v') };
  const pueblo = (p.pueblos ?? []).find((x) => mismoSitio(x.posicion, c.posicionActual)), otra = [a, ...plazasPorCercania(p, a)].find((x) => mismoSitio(x.posicion, c.posicionActual));
  return { dice: pueblo ? `En ${(EDIFICIO_NOMBRE[pueblo.tipo] ?? 'un pueblo').toLowerCase()}` : otra ? `En ${nombreDePlaza(p, otra.id)}` : 'Fuera de la ciudad', sello: lacre(c.estado === 'aparcada' ? 'Aparcada' : 'Fuera') };
}

/** Las señas: reservada, con ruta, asaltada y a salvo de los bandidos. */
export function senas({ proyeccion: p }: ContextoPlaza, c: Caravana, conRuta = true): string {
  const asalto = saqueoDeCaravana(p, c.id), salva = (c.protegidaHasta ?? 0) - p.instante;
  const sena = (id: string, alto: number, titulo: string, texto: string, mas = '', clase = ''): string => `<i class="${clase}"${letrero(titulo, [texto])} tabindex="0">${dibujoA(id, alto)}${mas && `<u>${mas}</u>`}</i>`;
  return `<span class="me-senas">${c.reservadaManual ? sena('candado', 22, 'Reservada', 'La plaza no la usa para sus trueques.') : ''}${conRuta && c.encargo ? sena('viaje', 22, c.encargo.modo === 'ruta' ? 'Tiene ruta' : 'Hace un envío', 'Se ve en Rutas.') : ''}${
    asalto ? sena('bandidos2', 24, 'La están asaltando', textoAsaltada(asalto, p.instante), textoAsaltada(asalto, p.instante), 'mal') : ''}${salva > 0 ? sena('defensa', 22, 'A salvo de bandidos', `Durante ${plazo(salva)} no la atacan.`, plazo(salva)) : ''}</span>`;
}

const llenado = (c: Caravana, d: DatosDeFlota | null): string => { const cabe = c.capacidad ?? capacidadDe(c, d), lleva = cargaDe(c); return `<span class="me-cg">${dibujoA('alijo', 20)}${barra(cabe ? lleva / cabe : 0)}<u>${miles(lleva)}${cabe === null ? '' : ` de ${miles(cabe)}`}</u></span>`; };

// ---------------------------------------------------------------- la flota

/** Las bolas de un cupo: llenas, sueltas (azules) y vacías. */
const cuentas = (n: number, de: number | undefined, sueltas = 0): string => (de === undefined ? `<b>${n}</b>` : Math.max(n, de) > 24 ? `${barra(n / de, 'oro')}<b>${n} de ${de}</b>` : `<span class="me-cta" aria-hidden="true">${Array.from({ length: Math.max(n, de) }, (_, i) => `<i class="${i < n - sueltas ? 'll' : i < n ? 'su' : ''}"></i>`).join('')}</span><b>${n} de ${de}</b>`);

function fichaPerdida(x: CaravanaPerdida, p: ProyeccionJugador): string {
  return `<div class="me-cara perdida"><span class="me-esc">${dibujoA('calavera', 42)}<span class="me-roto">${Array.from({ length: Math.min(6, x.carros) }, () => carreta('basico', undefined, [], 0.42)).join('')}</span></span><span class="me-dat"><b>${escapar(nombreDeCaravana({ id: x.caravanaId, nombre: x.nombre || undefined }))}</b><small>${escapar((TEXTO_CAUSA_PERDIDA[x.causa ?? ''] ?? 'se perdió').replace(/^./, (l) => l.toUpperCase()))}, hace ${plazo(p.instante - x.perdidaEn)}</small><small>${cuantos(x.carros, 'carro')}</small><span class="me-chips">${fichas(x.contenido)}</span></span><button type="button" class="vp-liso me-x" data-perdida-quitar="${escapar(clavePerdida(x))}" aria-label="Quitar esta ficha">✕</button></div>`;
}

function htmlFlota(c: ContextoPlaza): Pintado {
  const { proyeccion: p, asentamiento: a } = c, d = datosDeFlota(a, c.refrescar), cabe = cupoEn(p, a), espera = esperaParaCrear(p, a), perdidas = perdidasVisibles(a, p);
  const rango = (x: Caravana): number => (esDeOtra(x, a) ? 1 : enLaPlaza(x, a) ? 0 : 2), todas = [...flotaDe(p, a), ...aparcadasEn(p, a)].sort((x, y) => rango(x) - rango(y));
  const lleno = cabe.maxCaravanas !== undefined && cabe.caravanas >= cabe.maxCaravanas, motivo = !cabe.mercado ? 'Falta el Mercado' : lleno ? 'No caben más' : espera ? `En ${plazo(espera)}` : '';
  const deQuien = `Tu Mercado de nivel ${cabe.mercado}${cabe.albergue ? ` y tu Albergue de nivel ${cabe.albergue}` : ''}`;
  const carta = (x: Caravana): string => { const s = situacion(x, c); return `<button type="button" class="me-cara${esDeOtra(x, a) ? ' otra' : ''}" data-caravana="${escapar(x.id)}"><span class="me-esc${enLaPlaza(x, a) ? ' dentro' : ''}">${escena(p, x, 0.46)}</span><span class="me-dat"><b>${escapar(nombreDeCaravana(x))}</b><small>${s.dice}</small>${senas(c, x)}${llenado(x, d)}</span>${s.sello}</button>`; };
  return {
    encima: `<div class="me-cab">${dibujoA('mercado', 62)}<span class="me-cups"><span${letrero('Caravanas', [cabe.mercado ? `${deQuien} ${cabe.albergue ? 'dan' : 'da'} sitio para ${cabe.maxCaravanas ?? 0}.` : 'Hace falta un Mercado que funcione.'])} tabindex="0">Caravanas ${cuentas(cabe.caravanas, cabe.maxCaravanas)}</span><span${letrero('Carros', cabe.sueltos ? ['En azul, los sueltos.'] : [])} tabindex="0">Carros ${cuentas(cabe.carros, cabe.maxCarros, cabe.sueltos)}</span>${d?.escoltaPts === undefined ? '' : `<span${letrero('Escolta', ['El Liderazgo que cabe en la escolta de cada caravana. No gasta el tuyo.'])} tabindex="0">Escolta ${liderazgo(d.escoltaPts)}</span>`}</span>
      ${c.resideAqui ? `<button type="button" class="me-crear" data-crear${motivo ? ' disabled' : ''}><i>+</i>Crear${motivo && `<small>${motivo}</small>`}</button>` : ''}</div>`,
    html: `${c.resideAqui ? '' : fila(dibujoA('caravana', 40), 'La flota la llevan los que viven aquí', fuenteDeEscolta(p, a, false) ? 'Tú puedes dejarles escolta de tu columna mientras están en casa.' : '', '', 'vp-aviso')}
      ${todas.length ? `<div class="me-flota">${todas.map(carta).join('')}</div>` : nada('caravana', 'Ninguna caravana', c.resideAqui ? 'Crea la primera: es gratis. Luego ponle un carro y un animal.' : 'La plaza aún no tiene.')}
      ${perdidas.length ? `${cinta('Perdidas')}<div class="me-flota">${perdidas.map((x) => fichaPerdida(x, p)).join('')}</div>` : ''}
      ${cabe.sueltos ? `${cinta('Carros sueltos en la plaza')}<div class="me-suel">${a.carrosLibres!.map((r) => `<span${letrero(nombreDelCarro(r), ['Engánchalo a una caravana en el taller.'])} tabindex="0">${carreta(r.tipoCarro, r.animal, [], 0.5, 'var(--faccion)')}</span>`).join('')}</div>` : ''}`,
  };
}

// ---------------------------------------------------------------- una caravana

type Carro = { tipoCarro: string; animal?: string };
const nombreDelCarro = (r: Carro): string => `${CARRO[r.tipoCarro] ?? r.tipoCarro}${r.animal ? ` con ${(ANIMAL[r.animal] ?? r.animal).toLowerCase()}` : ', sin animal'}`;
/** Lo que se le puede hacer. */
function permisos(x: Caravana, c: ContextoPlaza): { taller: boolean; casa: boolean; descarga: boolean; aparcada: boolean; escolta: ReturnType<typeof fuenteDeEscolta> } {
  const { proyeccion: p, asentamiento: a, resideAqui: vive } = c, otra = esDeOtra(x, a), aqui = enLaPlaza(x, a), casa = !otra && aqui && (x.estado ?? 'disponible') === 'disponible', enSuCasa = !otra && aqui && (x.estado === 'en_taller' || esperaEnCasa(x));
  return { taller: vive && !otra && x.estado === 'en_taller', casa: vive && casa, descarga: vive && (casa || esperaEnCasa(x) && !otra) && estaDentro(p, a), aparcada: otra && resideEn(p, x.origenAsentamientoId) !== false, escolta: enSuCasa ? fuenteDeEscolta(p, a, vive) : null };
}

function htmlEscolta(x: Caravana, c: ContextoPlaza, d: DatosDeFlota | null, fuente: ReturnType<typeof fuenteDeEscolta>): string {
  const { proyeccion: p, asentamiento: a } = c, cabe = x.escoltaLiderazgo?.cupo ?? d?.escoltaPts ?? 0, mercenarios = x.escoltaMercenarios ?? [];
  const mias = p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'escolta' && s.contenedor.caravanaId === x.id), uso = x.escoltaLiderazgo?.usado ?? mias.reduce((t, s) => t + s.costeLiderazgo, 0);
  const otras = (x.escoltaIds ?? []).map((id, i) => ({ id, de: x.escolta?.[i]?.tropaId ? x.escolta[i]! : null })).filter((y) => !mias.some((s) => s.id === y.id) && y.de?.heroeId !== p.heroeId);
  const carta = (tropaId: string | null, hombres: string, deQuien: string, quitar = ''): string => `<span class="me-sol ${tropaId ? rarezaDeTropa(tropaId) : ''}">${tropaId ? figura(`t-${tropaId}`, 64) : dibujoA('defensa', 48)}<b>${tropaId ? escapar(nombreDeTropa(tropaId)) : 'Escuadra'}</b><small>${hombres}${deQuien}</small>${quitar}</span>`;
  const sinNada = !mias.length && !otras.length && !mercenarios.length;
  return `${cinta('Escolta')}${cabe || uso ? cupoDeTropa(uso, cabe) : ''}<div class="me-guardia">
    ${mias.map((s) => carta(s.tropaId, cuantos(s.cantidad, 'hombre'), ', tuya', fuente ? `<button type="button" class="vp-liso me-x" data-retirar="${escapar(s.id)}" aria-label="Retirar ${escapar(nombreDeTropa(s.tropaId))}">✕</button>` : '')).join('')}
    ${otras.map(({ de }) => (de ? carta(de.tropaId, cuantos(de.cantidad, 'hombre'), `, de ${nombre(p, de.heroeId)}`) : carta(null, 'De otro héroe', ''))).join('')}
    ${mercenarios.map((m) => `<span class="me-sol merc">${persona(p, m.heroeId, 70, 'm')}<b>${nombre(p, m.heroeId)}</b><small>${m.escuadras.filter((s) => s.tropaId).map((s) => `${escapar(nombreDeTropa(s.tropaId))} ${s.cantidad}`).join(', ') || 'Mercenario'}</small>${fuente && puedeSacarDeCaravana(p, a, m.heroeId) ? `<button type="button" class="vp-liso me-x" data-despide="${escapar(m.heroeId)}" aria-label="Sacar a ${nombre(p, m.heroeId)}">✕</button>` : ''}</span>`).join('')}
    ${fuente ? `<button type="button" class="me-sol mas" data-escoltar aria-pressed="${elegido?.t === 'escolta'}"><i>+</i>${fuente.de === 'base' ? 'De tu base' : 'De tu columna'}</button>` : sinNada ? '<p class="vp-nadie">Va sola</p>' : ''}</div>`;
}

function htmlUna(x: Caravana, c: ContextoPlaza): Pintado {
  const { proyeccion: p, asentamiento: a } = c, d = datosDeFlota(a, c.refrescar), puede = permisos(x, c), s = situacion(x, c), otra = esDeOtra(x, a), aqui = enLaPlaza(x, a), carga = llevaDe(x), v = velocidadDe(x, d), cabe = x.capacidad ?? capacidadDe(x, d);
  const sueltos = a.carrosLibres ?? [], pulsado = (t: string, i: number): string => ` aria-pressed="${elegido?.t === t && (elegido as { i?: number }).i === i}"`, tocable = puede.descarga || puede.aparcada, ruta = x.encargo && !otra;
  const hueco = (r: Carro, atributo: string, t: string, i: number): string => `<button type="button" class="me-hue" ${atributo}="${i}"${pulsado(t, i)}${letrero(nombreDelCarro(r))}>${carreta(r.tipoCarro, r.animal, [], 0.52, 'var(--faccion)')}${r.animal ? '' : '<small>Sin animal</small>'}</button>`;
  return {
    encima: volver('La flota', 'data-la-flota'),
    html: `<div class="me-gr ${puede.taller ? 'taller' : aqui ? 'dentro' : ''}">${puede.taller ? `<div class="me-huecos">${(x.carros ?? []).map((r, i) => hueco(r, 'data-carro', 'carro', i)).join('')}${carrosLlenos(cupoEn(p, a)) ? '' : `<button type="button" class="me-hue mas" data-otro-carro aria-pressed="${elegido?.t === 'nuevo'}"><i>+</i>Otro carro</button>`}</div>` : escena(p, x, 0.78)}</div>
      <div class="me-nom"><span>${nombrando && c.resideAqui ? campoDeNombre(x.nombre ?? '') : `<h3>${escapar(nombreDeCaravana(x))}${c.resideAqui && !otra && aqui ? `<button type="button" class="me-lap" data-renombrar aria-label="Cambiar el nombre">${dibujoA('misiones', 22)}</button>` : ''}</h3>`}<small>${s.dice}</small>${senas(c, puede.casa ? { ...x, reservadaManual: false } : x)}</span>${s.sello}</div>
      ${datos(`<div class="dato"${letrero('Lo que carga', ['Un carro sin animal no carga nada.'])}>${barra(cabe ? cargaDe(x) / cabe : 0)}<b>${miles(cargaDe(x))}${cabe === null ? '' : ` de ${miles(cabe)}`}</b><span>carga</span></div>`, `<div class="dato"${letrero('La velocidad', ['La marca el animal más lento.'])}><b>${v ? decimal(Math.round(v * 10) / 10) : 'Nada'}</b><span>velocidad</span></div>`, otra ? '' : `<div class="dato"><b>${plazo(preparacionDe(x))}</b><span>en prepararse</span></div>`)}
      ${otra ? `<p class="vp-pista">${puede.aparcada ? `Es de ${nombreDePlaza(p, x.origenAsentamientoId)}: puedes cargarla, descargarla y mandarla a casa.` : `La manejan los que viven en ${nombreDePlaza(p, x.origenAsentamientoId)}.`}</p>` : ''}
      ${puede.casa ? fila(dibujoA('candado', 34), 'Reservada', x.reservadaManual ? 'La plaza no la usa para sus trueques.' : 'La plaza puede mandarla sola con un trueque.', palanca(Boolean(x.reservadaManual), 'Reservada', 'data-reserva')) : ''}
      ${puede.taller ? `${cinta('Carros sueltos')}${sueltos.length ? `<div class="me-suel">${sueltos.map((r, i) => hueco(r, 'data-suelto', 'suelto', i)).join('')}</div>` : '<p class="vp-nadie">Ninguno</p>'}` : ''}
      ${carga.length ? `${cinta('Lleva')}<div class="me-chips">${carga.map(([r, n]) => (tocable ? `<button type="button" class="me-chip" data-bajar="${r}" aria-pressed="${elegido?.t === 'carga' && elegido.r === r && !elegido.sube}"${letrero(nombreDeBien(r), ['Toca para descargarlo.'])}>${dibujoA(`r-${r}`, 30)}<b>${miles(n)}</b></button>` : ficha(r, n))).join('')}${tocable && carga.length > 1 ? '<button type="button" class="vp-liso" data-bajar-todo>Descargar todo</button>' : ''}</div>` : ''}
      ${puede.aparcada ? `${cinta('Lo que hay en el almacén')}${estante(a, (r) => vasija(r, `data-subir="${r}"`, miles(Math.floor(cuantoHay(a, r))), llenoDe(a, r), ['Toca para cargarlo.'], { elegida: elegido?.t === 'carga' && elegido.r === r && elegido.sube, apagada: cabe !== null && cargaDe(x) >= cabe }))}` : ''}
      ${otra ? '' : htmlEscolta(x, c, d, puede.escolta)}
      ${ruta ? `${cinta(x.encargo!.modo === 'ruta' ? 'Su ruta' : 'Su envío')}${htmlParadas(p, x)}<div class="vp-linea2"><button type="button" class="vp-liso" data-ver-ruta>Verla en Rutas</button></div>` : ''}`,
    ficha: elegido ? htmlElegido(x, c, d) : undefined,
    pie: botones(x, c, d),
  };
}

const llenoDe = (a: Asentamiento, r: string): number => cuantoHay(a, r) / (a.almacen?.[r]?.capacidad || 1);
const estante = (a: Asentamiento, pinta: (r: string) => string): string => { const hay = BIENES.filter((r) => r !== 'oro' && cuantoHay(a, r) >= 1); return hay.length ? `<div class="vp-estante">${hay.map(pinta).join('')}</div>` : '<p class="vp-nadie">Está vacío</p>'; };

function botones(x: Caravana, c: ContextoPlaza, d: DatosDeFlota | null): string {
  const { proyeccion: p, asentamiento: a } = c, puede = permisos(x, c), acciones: string[] = [];
  let falta = '';
  if (puede.taller && elegido?.t === 'nuevo' && d) {
    const costo = costeNuevo(elegido, d);
    falta = motivoDePago(a, costo) ?? '';
    acciones.push(precio(a, costo), acto('Fabricar', 'data-fabricar', { id: 'martillo', clase: 'fuerte', apagado: Boolean(falta) }));
  } else if (puede.taller) {
    if (accionesDeCarros(x, true, true, cupoEn(p, a).mercado > 0).descartar) acciones.push(acto('Deshacerla', 'data-deshacer', { clase: 'peligroso' }));
    if (!tiran(x).length) falta = 'Ponle un carro con su animal';
    acciones.push(acto(recienCreada(x.id) ? 'Terminarla' : 'Sacarla del taller', 'data-terminar', { id: 'martillo', clase: 'fuerte', apagado: Boolean(falta) }));
  } else if (c.resideAqui && !esDeOtra(x, a) && x.estado === 'preparando') acciones.push(acto('No salir', 'data-no-salir', { clase: 'peligroso' }));
  else if (puede.casa) {
    const ruta = motivoSinEncargo(p, a, c.resideAqui) === null;
    acciones.push(acto('Al taller', 'data-al-taller', { id: 'martillo' }));
    if (tiran(x).length && destinosDe(c).length) acciones.push(acto('Enviarla', 'data-enviar', { id: 'caravana', clase: ruta ? '' : 'fuerte' }));
    if (tiran(x).length && ruta) acciones.push(acto('Darle ruta', 'data-dar-ruta', { id: 'viaje', clase: 'fuerte' }));
  } else if (puede.aparcada) acciones.push(acto('Mandarla a su casa', 'data-a-su-casa', { id: 'caravana', clase: 'fuerte' }));
  else if (!esDeOtra(x, a) && mandaLaFlota(p, a) && (x.estado === 'adjunta' || (x.estado === 'aparcada' && !enLaPlaza(x, a)))) acciones.push(acto('Llamarla a casa', 'data-llamar', { id: 'caravana', clase: 'fuerte' }));
  return acciones.length && d ? `<div class="losa-pie">${falta && `<p class="me-pega">${falta}</p>`}${acciones.join('')}</div>` : '';
}

// ---------------------------------------------------------------- la ficha de lo elegido: un carro, uno nuevo, la escolta o la carga

function htmlElegido(x: Caravana, c: ContextoPlaza, d: DatosDeFlota | null): string | undefined {
  const { proyeccion: p, asentamiento: a } = c, e = elegido!, puede = permisos(x, c);
  if (!d) return undefined;
  const fuerza = (r: Carro): string => { const f = fuerzaDelCarro(r, d); return r.animal ? `Carga ${miles(Math.floor(f.carga))} y va a ${decimal(Math.round(f.velocidad * 10) / 10)}.` : 'Sin animal no carga ni se mueve.'; };
  const cabeza = (r: Carro): string => `<div class="bp-fc"><span>${carreta(r.tipoCarro, r.animal, [], 0.8, 'var(--faccion)')}</span><span><b>${nombreDelCarro(r)}</b><small>${fuerza(r)}</small></span></div>`;
  const bestias = (atributo: string, tipoCarro: string, animalElegido?: string): string => `<div class="me-bes">${Object.entries(d.cat.animales).map(([id, an]) => { const f = fuerzaDelCarro({ tipoCarro, animal: id }, d), caro = Boolean(motivoDePago(a, an.costo)); return `<button type="button" class="me-be${caro ? ' caro' : ''}" ${atributo}="${id}"${animalElegido === undefined ? (caro ? ' disabled' : '') : ` aria-pressed="${animalElegido === id}"`}>${dibujoA(id, 54)}<b>${ANIMAL[id] ?? id}</b><small>Carga ${miles(Math.floor(f.carga))}</small><small>Va a ${decimal(Math.round(f.velocidad * 10) / 10)}</small>${precio(a, an.costo, 17)}</button>`; }).join('')}</div>`;
  if (e.t === 'nuevo' && puede.taller) {
    const tipos = tiposDeCarro(a, d);
    return `${cabeza({ tipoCarro: e.tipo, animal: e.animal })}<div class="me-tipos">${tipos.map((id) => `<button type="button" class="me-be" data-tipo="${id}" aria-pressed="${e.tipo === id}">${carreta(id, undefined, [], 0.6, 'var(--faccion)')}<b>${CARRO[id] ?? id}</b><small>Carga ${miles(d.cat.carros[id]!.capacidadBase)}</small>${precio(a, d.cat.carros[id]!.costo, 17)}</button>`).join('')}</div>${bestias('data-bestia', e.tipo, e.animal)}`;
  }
  if (e.t === 'suelto' && puede.taller) {
    const r = a.carrosLibres?.[e.i];
    return r && `${cabeza(r)}<div class="bp-lin">${acto('Destruirlo', 'data-destruir', { clase: 'peligroso' })}${acto('Engancharlo', 'data-enganchar', { clase: 'fuerte' })}</div>`;
  }
  if (e.t === 'carro' && puede.taller) {
    const r = x.carros?.[e.i], otras = flotaDe(p, a).filter((y) => y.id !== x.id && y.estado === 'en_taller' && enLaPlaza(y, a));
    return r && `${cabeza(r)}${r.animal ? '' : bestias('data-animal', r.tipoCarro)}<div class="bp-lin">${accionesDeCarros(x, true, true, cupoEn(p, a).mercado > 0).quitar ? acto('Dejarlo suelto', 'data-soltar') : ''}${otras.map((y) => acto(`Pasarlo a ${nombreDeCaravana(y)}`, `data-pasar="${escapar(y.id)}"`)).join('')}</div>`;
  }
  if (e.t === 'escolta' && puede.escolta) {
    const uso = x.escoltaLiderazgo?.usado ?? 0, libre = (x.escoltaLiderazgo?.cupo ?? d.escoltaPts ?? 0) - uso, { lista, de } = puede.escolta, mercenarios = mercenariosParaCaravana(p, a).filter((m) => !x.escoltaMercenarios?.some((y) => y.heroeId === m.mercenarioId));
    return `<div class="bp-fc"><span><b>${de === 'base' ? 'De tu base' : 'De tu columna'}</b><small>Caben ${libre} de Liderazgo. No gasta el tuyo.</small></span></div><div class="vp-cola">${lista.map((s) => cartaDeEscuadra(s, 'data-ceder', cuantos(s.cantidad, 'hombre'), s.costeLiderazgo > libre)).join('')}
      ${mercenarios.map((m) => `<button type="button" class="vp-cand" data-meter="${escapar(m.mercenarioId)}">${persona(p, m.mercenarioId, 58, 'm')}<b>${nombre(p, m.mercenarioId)}</b><small>Mercenario</small></button>`).join('')}</div>${lista.length || mercenarios.length ? '' : '<p class="vp-nadie">No te queda tropa aquí</p>'}`;
  }
  if (e.t === 'carga' && (puede.descarga || puede.aparcada)) {
    const regla = reglas(x, c).carga, lleva = Math.floor(x.contenido?.[e.r] ?? 0), sitio = sitioEnAlmacen(a, e.r);
    const dice = e.sube ? `Hay ${miles(Math.floor(cuantoHay(a, e.r)))}. Ya lleva ${miles(lleva)}.` : `Lleva ${miles(lleva)}.${Number.isFinite(sitio) ? ` En el almacén caben ${miles(sitio)}.` : ''}`;
    return `<div class="bp-fc"><span>${dibujoA(`r-${e.r}`, 60)}</span><span><b>${escapar(nombreDeBien(e.r))}</b><small>${dice}</small></span></div>${regla ? `<div class="me-elige">${htmlRegla('carga', dibujoA(`r-${e.r}`, 28), 'Cuánto', regla)}</div><div class="bp-lin">${acto(e.sube ? 'Cargar' : 'Descargar', 'data-mover', { id: 'e-almacen', clase: 'fuerte' })}</div>` : `<p class="me-pega">${e.sube ? 'No cabe más' : 'No cabe en el almacén'}</p>`}`;
  }
  return undefined;
}

const tiposDeCarro = (a: Asentamiento, d: DatosDeFlota): string[] => Object.entries(d.cat.carros).filter(([, x]) => x.fabrica === 'mercado' || a.edificios.some((y) => y.tipo === x.fabrica && y.estado === 'activo')).map(([id]) => id);
function costeNuevo(e: { tipo: string; animal: string }, d: DatosDeFlota): Record<string, number> {
  const costo: Record<string, number> = { ...d.cat.carros[e.tipo]?.costo };
  for (const [r, n] of Object.entries(d.cat.animales[e.animal]?.costo ?? {})) costo[r] = (costo[r] ?? 0) + n;
  return costo;
}

function reglas(x: Caravana, c: ContextoPlaza): Record<string, Regla | undefined> {
  const a = c.asentamiento, e = elegido, cabe = Math.floor(x.capacidad ?? capacidadDe(x, datosDeFlota(a)) ?? Infinity), hay = (r: string): number => Math.floor(cuantoHay(a, r));
  if (envio?.r) {
    const r = envio.r, max = Math.min(hay(r), cabe - cargaDe(x) - total(envio.carga) + envio.carga[r]!);
    return { envio: { vale: envio.carga[r]!, min: 1, max: Math.max(1, max), poner: (n) => { envio!.carga[r] = n; } } };
  }
  if (e?.t !== 'carga') return {};
  const max = e.sube ? Math.min(hay(e.r), cabe - cargaDe(x)) : Math.min(Math.floor(x.contenido?.[e.r] ?? 0), sitioEnAlmacen(a, e.r));
  if (max < 1) return {};
  e.n = Math.min(e.n, max);
  return { carga: { vale: e.n, min: 1, max, poner: (n) => { e.n = n; } } };
}

// ---------------------------------------------------------------- mandarla a otra ciudad, una vez

const destinosDe = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): string[] => destinosDeCaravanaSimple(p, plazasPorCercania(p, a).map(({ id }) => ({ id, faccionId: datosCiudad(p, id).faccionId }))).map((x) => x.id);

/** El mapa de detrás: sus ciudades son adónde se puede mandar. */
function mapaDelEnvio(x: Caravana, c: ContextoPlaza): Mapa {
  const { proyeccion: p, asentamiento: a } = c, vale = new Set(destinosDe(c)), z = envio!.destino, pega = (id: string): string => (id === a.id ? 'De aquí sale la caravana.' : vale.has(id) ? '' : 'Solo a ciudades de tu Facción. A las demás se va con una ruta.');
  return {
    vista: `envio:${x.id}`, trazando: true, elegida: z, desde: a.id, pista: z ? '' : 'Toca adónde va', velocidad: velocidadDe(x, datosDeFlota(a)),
    rutas: [{ caravana: x, plazas: z ? [a.id, z] : [a.id], elegida: true }],
    pega, tocar: (id) => { const por = pega(id) || (minutosEntre(p, a.id, id, 1) === null ? 'No hay camino por tierra.' : ''); if (por) mostrarAviso(por, true); else { envio!.destino = id; c.refrescar(); } },
  };
}

function htmlEnvio(x: Caravana, c: ContextoPlaza): Pintado {
  const { proyeccion: p, asentamiento: a } = c, cabe = Math.floor(capacidadDe(x, datosDeFlota(a)) ?? 0), z = envio!.destino, r = envio!.r, regla = reglas(x, c).envio, lleno = cargaDe(x) + total(envio!.carga) >= cabe;
  const min = z ? minutosEntre(p, a.id, z, velocidadDe(x, datosDeFlota(a))) : null;
  return {
    encima: volver(nombreDeCaravana(x), 'data-no-enviar'),
    mapa: mapaDelEnvio(x, c),
    html: `${z ? `<div class="me-adonde">${ciudad(p, z, 50)}<span><b>A ${nombreDePlaza(p, z)}</b><small>Toca otra en el mapa para cambiarla</small></span>${min === null ? '' : reloj(plazo(min * 60_000))}</div>` : `<p class="me-falta">${dibujoA('viaje', 34)}Toca en el mapa adónde va</p>`}
      ${vivo('envio', `<div class="me-carga"><span class="me-chips">${llevaDe(x).map(([q, n]) => ficha(q, n)).join('')}${Object.entries(envio!.carga).map(([q, n]) => `<button type="button" class="me-chip" data-envio-ver="${q}" aria-pressed="${r === q}"${letrero(nombreDeBien(q))}>${dibujoA(`r-${q}`, 30)}<b>${miles(n)}</b></button>`).join('')}${llevaDe(x).length || total(envio!.carga) ? '' : '<small>Va vacía</small>'}</span>${tren(p, { ...x, contenido: { ...x.contenido, ...envio!.carga } }, 0.62, { sinEscolta: true })}${cupo(cargaDe(x) + total(envio!.carga), cabe)}</div>`)}
      ${r && regla ? `<div class="me-elige"><b>${escapar(nombreDeBien(r))}</b>${htmlRegla('envio', dibujoA(`r-${r}`, 28), 'Cuánto', regla)}<button type="button" class="vp-liso" data-envio-quitar>Quitarlo</button></div>` : ''}
      ${cinta('Lo que hay en el almacén')}${estante(a, (q) => vasija(q, `data-envio-poner="${q}"`, miles(Math.floor(cuantoHay(a, q))), llenoDe(a, q), ['Toca para cargarlo.'], { elegida: q in envio!.carga, apagada: !(q in envio!.carga) && lleno }))}`,
    pie: `<div class="losa-pie">${acto(`Preparar y salir en ${plazo(preparacionDe(x))}`, 'data-salir', { id: 'caravana', clase: 'fuerte', apagado: !z })}</div>`,
  };
}

// ---------------------------------------------------------------- la ventana

const laQueMira = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): Caravana | undefined => [...flotaDe(p, a), ...aparcadasEn(p, a)].find((x) => x.id === mirando.caravana);

export function htmlCaravanas(c: ContextoPlaza): Pintado {
  const nueva = creandoDesde?.plaza === c.asentamiento.id && flotaDe(c.proyeccion, c.asentamiento).find((x) => x.estado === 'en_taller' && !creandoDesde!.antes.has(x.id));
  if (nueva) { apuntarCreada(nueva.id); mirando.caravana = nueva.id; creandoDesde = null; elegido = { t: 'nuevo', tipo: 'basico', animal: 'buey' }; }
  const x = laQueMira(c);
  if (!x) limpiar();
  if (envio && x && !permisos(x, c).casa) envio = null;
  return !x ? htmlFlota(c) : envio ? htmlEnvio(x, c) : htmlUna(x, c);
}

export function cablearCaravanas(c: ContextoPlaza): void {
  const { cuerpo, refrescar, proyeccion: p, asentamiento: a } = c, x = laQueMira(c);
  const al = (atributo: string, hacer: (valor: string) => void): void => alTocar(cuerpo, atributo, (v) => { hacer(v); refrescar(); });
  const elegir = (e: Elegido): void => { const antes = elegido as Record<string, unknown> | null; elegido = antes && Object.entries(e).every(([k, v]) => k === 'n' || antes[k] === v) ? null : e; };
  al('data-caravana', (id) => { limpiar(); mirando.caravana = id; });
  al('data-la-flota', () => { limpiar(); mirando.caravana = null; });
  al('data-perdida-quitar', (clave) => ocultarPerdida(clave, a));
  alTocar(cuerpo, 'data-crear', async (_v, b) => { creandoDesde = { plaza: a.id, antes: new Set(flotaDe(p, a).filter((y) => y.estado === 'en_taller').map((y) => y.id)) }; if (!await mandar(c, b, 'crearCaravana', { asentamientoId: a.id })) creandoDesde = null; });
  if (!x) return;
  const caravanaId = x.id, heroeId = p.heroeId, enEsta = { heroeId, asentamientoId: a.id, caravanaId };
  /** Manda la orden al tocar; si sale bien, cierra la ficha. */
  const manda = (atributo: string, tipo: string, params: (valor: string) => object, bien?: () => void): void => alTocar(cuerpo, atributo, async (v, b) => { if (await mandar(c, b, tipo, { caravanaId, ...params(v) })) { bien?.(); refrescar(); } });
  const cierra = (): void => { elegido = null; };
  al('data-ficha-x', cierra);
  al('data-carro', (i) => elegir({ t: 'carro', i: Number(i) }));
  al('data-suelto', (i) => elegir({ t: 'suelto', i: Number(i) }));
  al('data-otro-carro', () => { elegido = elegido?.t === 'nuevo' ? null : { t: 'nuevo', tipo: 'basico', animal: 'buey' }; });
  al('data-escoltar', () => elegir({ t: 'escolta' }));
  al('data-bajar', (r) => elegir({ t: 'carga', r, n: Infinity, sube: false }));
  al('data-subir', (r) => elegir({ t: 'carga', r, n: Infinity, sube: true }));
  al('data-renombrar', () => { nombrando = true; });
  if (nombrando) cablearNombre(cuerpo, async (b, nuevo) => { if (await mandar(c, b, 'renombrarCaravana', { caravanaId, nombre: nuevo })) { nombrando = false; refrescar(); } }, () => { nombrando = false; refrescar(); });

  // el taller
  manda('data-al-taller', 'llevarCaravanaAlTaller', () => ({}));
  manda('data-terminar', 'terminarCaravana', () => ({}), () => { olvidarCreada(caravanaId); cierra(); });
  alTocar(cuerpo, 'data-deshacer', async (_v, b) => { if (await confirmar('Se pierden sus carros y sus animales.', { titulo: `¿Deshacer ${nombreDeCaravana(x)}?`, aceptar: 'Deshacerla', peligro: true }) && await mandar(c, b, 'disolverCaravana', { caravanaId })) { olvidarCreada(caravanaId); limpiar(); mirando.caravana = null; refrescar(); } });
  al('data-tipo', (tipo) => { if (elegido?.t === 'nuevo') elegido.tipo = tipo; });
  al('data-bestia', (animal) => { if (elegido?.t === 'nuevo') elegido.animal = animal; });
  if (elegido?.t === 'nuevo') {
    const { tipo, animal } = elegido;
    alTocar(cuerpo, 'data-fabricar', async (_v, b) => {
      if (!await mandar(c, b, 'agregarCarroCaravana', { caravanaId, tipoCarro: tipo })) return;
      // el carro nuevo va al final de la fila
      const sinAnimal = await c.ejecutar('comprarAnimalCaravana', { caravanaId, carroIndice: x.carros?.length ?? 0, tipoAnimal: animal });
      if (sinAnimal) mostrarAviso(`El carro está, pero sin animal: ${sinAnimal}`, true);
      cierra();
      refrescar();
    });
  }
  if (elegido?.t === 'carro' || elegido?.t === 'suelto') {
    const carroIndice = elegido.i;
    manda('data-animal', 'comprarAnimalCaravana', (tipoAnimal) => ({ carroIndice, tipoAnimal }));
    manda('data-soltar', 'quitarCarroCaravana', () => ({ carroIndice }), cierra);
    manda('data-enganchar', 'asignarCarroLibre', () => ({ carroIndice }), cierra);
    alTocar(cuerpo, 'data-pasar', async (hacia, b) => { if (await mandar(c, b, 'moverCarroCaravana', { desdeCaravanaId: caravanaId, haciaCaravanaId: hacia, carroIndice })) { cierra(); refrescar(); } });
    alTocar(cuerpo, 'data-destruir', async (_v, b) => { if (await confirmar('Se pierde, y su animal también.', { titulo: '¿Destruir el carro?', aceptar: 'Destruirlo', peligro: true }) && await mandar(c, b, 'destruirCarroLibre', { asentamientoId: a.id, carroIndice })) { cierra(); refrescar(); } });
  }

  // la escolta y la carga
  manda('data-ceder', 'asignarEscolta', (id) => ({ heroeId, escuadronIds: [id] }));
  manda('data-retirar', 'quitarEscolta', (id) => ({ heroeId, escuadronIds: [id] }));
  manda('data-meter', 'anadirMercenarioACaravana', (mercenarioId) => ({ heroeId, mercenarioId }));
  manda('data-despide', 'quitarMercenarioDeCaravana', (mercenarioId) => ({ heroeId, mercenarioId }));
  alTocar(cuerpo, 'data-mover', async (_v, b) => { if (elegido?.t === 'carga' && await mandar(c, b, 'moverCargaCaravanaAparcada', { ...enEsta, recurso: elegido.r, cantidad: elegido.n, sentido: elegido.sube ? 'cargar' : 'descargar' })) { cierra(); refrescar(); } });
  alTocar(cuerpo, 'data-bajar-todo', async (_v, b) => {
    b.toggleAttribute('disabled', true);
    const fallos: string[] = [];
    for (const [recurso, n] of llevaDe(x)) {
      const cantidad = Math.min(Math.floor(n), sitioEnAlmacen(a, recurso)), m = cantidad < 1 ? `No cabe más ${nombreDeRecurso(recurso)}` : await c.ejecutar('moverCargaCaravanaAparcada', { ...enEsta, recurso, cantidad, sentido: 'descargar' });
      if (m) fallos.push(m);
    }
    if (fallos.length) mostrarAviso(fallos[0]!, true);
    cierra();
    refrescar();
  });
  cuerpo.querySelector('[data-reserva]')?.addEventListener('click', (ev) => void mandar(c, ev.currentTarget as HTMLElement, 'reservarCaravana', { caravanaId, reservada: !x.reservadaManual }));

  // salir y volver
  al('data-enviar', () => { limpiar(); envio = { destino: null, carga: {}, r: null }; });
  al('data-no-enviar', () => { envio = null; });
  al('data-envio-poner', (r) => { const e = envio!, sitio = Math.floor(capacidadDe(x, datosDeFlota(a)) ?? 0) - cargaDe(x) - total(e.carga); e.carga[r] ??= Math.max(1, Math.min(100, Math.floor(cuantoHay(a, r)), sitio)); e.r = r; });
  al('data-envio-ver', (r) => { envio!.r = r; });
  al('data-envio-quitar', () => { const e = envio!; delete e.carga[e.r!]; e.r = Object.keys(e.carga)[0] ?? null; });
  alTocar(cuerpo, 'data-salir', async (_v, b) => { const { destino, carga } = envio!; if (await mandar(c, b, 'prepararCaravana', { caravanaId, heroeId, destinoAsentamientoId: destino, carga })) { envio = null; mostrarAviso(`Sale hacia ${datosCiudad(p, destino!).nombre} en ${plazo(preparacionDe(x))}.`); refrescar(); } });
  manda('data-no-salir', 'cancelarCaravana', () => ({}));
  alTocar(cuerpo, 'data-llamar', async (_v, b) => { if (await mandar(c, b, 'llamarCaravanaACasa', enEsta)) mostrarAviso(x.estado === 'adjunta' ? 'Quien manda ese ejército tiene 30 s para quedársela. Si no contesta, vuelve sola.' : 'Vuelve ya a casa.'); });
  manda('data-a-su-casa', 'enviarCaravanaAlOrigen', () => enEsta, () => { mirando.caravana = null; });
  alTocar(cuerpo, 'data-ver-ruta', () => { mirando.ruta = caravanaId; c.ir('mercado', 'rutas'); });
  alTocar(cuerpo, 'data-dar-ruta', () => { trazarRuta(caravanaId, a.id); c.ir('mercado', 'rutas'); });
  cablearReglas(cuerpo, () => reglas(x, c), () => { const y = envio ? htmlEnvio(x, c) : htmlUna(x, c); return y.html + (y.ficha ?? ''); }, refrescar);
}
