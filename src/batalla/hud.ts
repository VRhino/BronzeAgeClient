// Las piezas de la pantalla de batalla (maqueta aprobada por Víctor el 2026-12-23), en HTML puro para probarlas: arriba los dos bandos con el
// reloj y lo que se disputa; abajo los grupos, las cartas de tus tropas y la barra de órdenes; a la izquierda la tablilla de la elegida.
// Su CSS, `estilos/batalla.css`.
import { CATEGORIA, MODOS, NOMBRE_CATEGORIA, type BanderaVisto, type BloqueVisto, type CarroVisto, type Fase, type Hace, type Lado, type Modo, type Paso, type SuministroVisto } from '../../servidor-batalla/protocolo';
import { tropasReclutables } from '../apiCliente';
import { dibujo, dibujoA, figura } from '../dibujos/dibujos';
import { combateDe, ESCUDOS, escudoDe, lanzamientosDe, tiraYCarga, tiroDe } from './tirosDeTropa';
import { fuerzas, nombreDeLaBandera, nombreDelSuministro, type Perdida } from './estado';
import type { Relacion } from './estandarte';
import { viva } from './seleccion';
import { cifrasDeCombate } from '../ui/fichaTropa';
import { escapar, letrero } from '../ui/piezas';
import { dibujoDeFormacion, progresoDeEscuadra } from '../ui/progresionEscuadra';
import { rarezaDeTropa } from '../ui/tropaConColor';
import { nombreDeTecla, POR_DEFECTO, type Tabla } from './teclas';

/** Las formaciones que se pueden elegir, con su tecla (F1-F8); columna no sale. La compacta, solo la caballería; el cuadro, solo la falange. */
export const FORMACION = [['reposo', 'En reposo'], ['linea', 'Línea'], ['dispersa', 'Dispersa'], ['muro_escudos', 'Muro de escudos'], ['cuna', 'Cuña'], ['compacta', 'Compacta'], ['cuadro', 'Cuadro']] as const;
const nombreDeFormacion = (f: string) => FORMACION.find(([x]) => x === f)?.[1] ?? 'Línea';

/** Lo que hace (su dibujo y cómo se dice) y cómo está su moral (su dibujo, cómo se dice y su color). */
const HACE: Record<Hace, [string, string]> = { quieto: ['', 'Esperan'], marcha: ['b-carrera', 'En marcha'], carrera: ['b-carrera', 'A la carrera'], combate: ['batalla', 'En combate'], carga: ['b-choque', 'Cargan'], retirada: ['avisos', 'Se retiran'] };
const ESTADO: Record<BloqueVisto['estado'], [string, string, '' | 'ambar' | 'roja']> = {
  firme: ['', 'Firmes', ''], vacilante: ['peligro', 'Vacilan', 'ambar'], desbandada: ['b-rendir', 'Huyen: no obedecen', 'roja'], muerto: ['calavera', 'Han caído', 'roja'], fuera: ['calavera', 'Salieron del campo', 'roja'],
};

/** De una escuadra tuya, lo que trae el ticket y no el paso: su nivel y su experiencia acumulada. */
export interface DelTicket { nivel: number; experiencia: number }

/** De una escuadra de tiro, las piedras (o flechas) que le quedan a cada hombre, enteras, de las que llevaba. */
export interface Piedras { quedan: number; de: number }

export const sinEmpezar = (f: Fase) => f === 'esperando' || f === 'preparacion';
const pct = (n: number, de: number) => (de ? Math.round((100 * n) / de) : 0);

/** La carta de una tropa: su moral, su muñeco sobre el color de quien la lleva, lo que hace o le pasa, su munición y sus hombres, con lo recién
 * perdido en otro tono, que se vacía. `perdida`: lo recién perdido y `hace` los segundos que lleva, para seguir el vaciado aunque la carta se
 * rehaga. `cedidaA`: el aliado que la manda; no se elige, un clic la recupera. */
export function htmlCarta(b: BloqueVisto, elegida: boolean, t: DelTicket | undefined, piedras: Piedras | null = null, atacada = false, perdida: (Perdida & { hace: number }) | null = null, cedidaA: string | null = null, marca: Marca | null = null): string {
  const [ei, et, color] = ESTADO[b.estado], [hi, ht] = HACE[b.hace], enPie = viva(b), que = ei || (b.afianzada ? 'b-guardia' : hi);
  const detalle = cedidaA ? [`La manda ${cedidaA}. Toca para recuperarla.`] : [
    enPie ? `${ht}. ${et}.` : `${et}.`, enPie && b.afianzada ? afianzada(b)[1] : '', b.sinFuerza ? 'Sin soldados: solo puede retirarse.' : '',
    enPie ? `Forman: ${nombreDeFormacion(b.formacion).toLowerCase()}.` : '', piedras && enPie ? (piedras.quedan ? `Les quedan ${piedras.quedan} tiros de ${piedras.de}.` : 'Sin munición: ya no pueden disparar.') : '', t ? `Nivel ${t.nivel}.` : '',
  ].filter(Boolean);
  const pie = cedidaA ? `<span class="bc-mando">${dibujo('b-ceder')}${escapar(cedidaA)}</span>` : piedras && enPie ? `<span class="bc-municion${piedras.quedan ? '' : ' sin'}">${dibujo('b-flecha')}${piedras.quedan}</span>` : '';
  return `<button class="bc-carta con-ti ${rarezaDeTropa(b.tropaId)}${elegida ? ' elegida' : ''}${enPie ? (b.estado === 'desbandada' ? ' huye' : '') : ' caida'}${atacada && enPie ? ' atacada' : ''}${cedidaA ? ' cedida' : ''}${marca?.corte ? ' corte' : ''}" type="button" ${cedidaA ? 'data-recuperar' : 'data-bloque'}="${escapar(b.id)}" aria-pressed="${elegida}" aria-label="${escapar(b.nombre)}, ${b.soldados} de ${b.iniciales}"${letrero(b.nombre, detalle)}>
    <span class="bc-moral ${color}"><i style="width:${b.moral}%"></i></span><span class="bc-muneco">${figura(`t-${b.tropaId}`, 58)}</span>
    ${htmlMarca(marca)}${b.heroe ? `<span class="bc-heroe">${dibujo('casco', '#4f8fe8')}</span>` : ''}${que ? `<span class="bc-que">${dibujo(que)}</span>` : ''}${pie}
    <span class="bc-cifra">${perdida ? `<i class="perdido" style="--de:${perdida.de}%;--a:${perdida.a}%;animation-delay:-${perdida.hace}s"></i>` : ''}<i style="width:${b.iniciales ? (100 * b.soldados) / b.iniciales : 0}%"></i><b>${b.soldados}</b><small>/${b.iniciales}</small></span></button>`;
}
/** Cómo se dice que está afianzada: en corto, y lo que da. */
const afianzada = (b: BloqueVisto): [string, string] => (b.formacion === 'cuadro' ? ['Erizo', 'Erizo: el cuadro pega aún más y frena toda carga de frente.'] : ['Afianzados', 'Afianzados: pegan más, a tres a la vez, y frenan la carga.']);

/** Los grupos a que pertenece una carta y si empieza un tramo nuevo de la fila (un hueco antes). */
export type Marca = { grupos: number[]; corte: boolean };
const htmlMarca = (m: Marca | null) => (m?.grupos.length ? `<em class="bc-num">${m.grupos.join(' ')}</em>` : '');

/** La carta de un carro tuyo: si se lucha por él, si el enemigo lo toma y cuánto llevas asegurándolo. El asegurado ya no se mueve y el que tiene
 * elegido otro de tu bando (`otro`, su nombre), tampoco: ninguno se elige. */
export function htmlCartaCarro(c: CarroVisto, elegido: boolean, marca: Marca | null = null, otro: string | null = null): string {
  const [que, dice, pie] = c.asegurado ? ['', 'A salvo: es tuyo al acabar.', 'A salvo'] : c.disputado ? ['batalla', 'Se lucha por él.', 'En lucha'] : c.tomando ? ['peligro', 'El enemigo lo está tomando.', 'Lo toman'] : c.asegurando ? ['b-ociosa', `Aguanta ${60 - c.asegurando} segundos más y queda a salvo.`, `${c.asegurando} de 60 s`] : ['', 'Elígelo y dile adónde va.', 'En camino'];
  const lleva = c.asegurado ? 100 : c.tomando ? 100 - c.progreso : c.asegurando ? pct(c.asegurando, 60) : 100;
  return `<button class="bc-carta bc-carro${elegido ? ' elegida' : ''}${c.asegurado ? ' asegurado' : c.tomando ? ' tomando' : ''}${marca?.corte ? ' corte' : ''}${otro ? ' cedida' : ''}" type="button" ${c.asegurado || otro ? 'disabled' : `data-carro="${escapar(c.id)}"`} aria-pressed="${elegido}"${letrero('Carro', [dice, otro ? `Lo lleva ${otro}.` : ''].filter(Boolean))}>
    <span class="bc-moral ${c.tomando ? 'roja' : ''}"><i style="width:${lleva}%"></i></span><span class="bc-muneco">${dibujoA('b-carro', 40, '#4f8fe8')}</span>
    ${htmlMarca(marca)}${que ? `<span class="bc-que">${dibujo(que)}</span>` : ''}${otro ? `<span class="bc-mando">${escapar(otro)}</span>` : ''}<span class="bc-cifra"><small>${pie}</small></span></button>`;
}

/** Las cartas de un mismo dueño, con su nombre encima: tocarlo las elige todas. */
export const htmlEstera = (relacion: Relacion, nombre: string, cartas: string[], carros = false): string => `<div class="bc-estera bt-${relacion}">${carros ? `<span class="bc-dueno">${escapar(nombre)}</span>` : `<button type="button" class="bc-dueno" data-todas${letrero(nombre === 'Tú' ? 'Tus tropas' : nombre, ['Toca para elegirlas todas.'])}>${escapar(nombre)}</button>`}<div>${cartas.join('')}</div></div>`;

/** Un sello de bronce: un botón redondo con su dibujo y su tecla. */
const sello = (dentro: string, nombre: string, ayuda: string, atributos: string, { tecla = '', activo, apagado = false, clase = '' }: { tecla?: string; activo?: boolean; apagado?: boolean; clase?: string } = {}): string =>
  `<button type="button" class="bt-sello${activo ? ' activo' : ''}${clase && ` ${clase}`}" ${atributos}${activo === undefined ? '' : ` aria-pressed="${activo}"`}${apagado ? ' disabled' : ''} aria-label="${escapar(nombre)}"${letrero(nombre, ayuda ? [ayuda] : [])}>${dentro}${tecla ? `<kbd>${escapar(tecla)}</kbd>` : ''}</button>`;

/** Ceder el mando de las elegidas (todas tuyas, ninguna cedida) a un aliado de tu bando que está en la batalla: el botón y, abierto, un botón por
 * aliado. Con `devolver` (las elegidas son todas prestadas), en su sitio, devolverlas a sus dueños. */
export function htmlCeder(aliados: { id: string; nombre: string; clase: string }[], abierto: boolean, devolver = false): string {
  if (devolver) return `<div>${sello(dibujo('b-devolver'), 'Devolver', 'Vuelven con su dueño.', 'data-orden="devolver"')}</div>`;
  if (!aliados.length) return '';
  const lista = abierto ? `<div class="bt-aquien"><small>¿A quién?</small>${aliados.map((a) => `<button type="button" data-ceder="${escapar(a.id)}">${figura(`h-${a.clase}`, 44)}<span>${escapar(a.nombre)}</span></button>`).join('')}</div>` : '';
  return `<div>${sello(dibujo('b-ceder'), 'Ceder', 'Las manda un aliado hasta que las recuperes tocando su carta.', 'data-orden="ceder"', { activo: abierto })}</div>${lista}`;
}

/** Los modos de comportamiento (su tecla, en `teclas.ts`), con lo que hacen (Víctor, 2026-12-14). Disparar a voluntad está encendido de serie. */
const MODO: Record<Modo, [string, string]> = {
  guardia: ['Guardia', 'No se alejan más de 30 m persiguiendo a nadie, y vuelven a su sitio.'],
  escaramuza: ['Escaramuza', 'Se apartan si se les echan encima.'],
  voluntad: ['Disparar a voluntad', 'Apagado, solo tiran a quien les mandas.'],
  choque: ['Al choque', 'No tiran: si les mandas atacar, cargan y pelean de cerca.'],
  volver: ['Cargar y volver', 'Tras cada carga se retiran 35 m y cargan otra vez.'],
};
/** De caballería (o carros): las que cargan y pueden retirarse a recargar. */
const deCaballeria = (b: BloqueVisto) => b.tropaId in CATEGORIA;

/** Si alguna de `elegidas` dispararía al enemigo que se le manda atacar (Víctor, 2026-12-20: entonces el cursor es un arco): de tiro, con
 * munición, sin «Al choque» y sin Alt (que manda al cuerpo a cuerpo); las de jabalinas, no (las lanzan con su habilidad). */
export const vaADisparar = (elegidas: BloqueVisto[], alt: boolean): boolean =>
  !alt && elegidas.some((b) => (b.tiros ?? 0) > 0 && !b.alChoque && lanzamientosDe(b.tropaId) === null);

/** Los modos que pueden usar las escuadras elegidas (solo los de tiro, Escaramuza y Disparar a voluntad; las montadas que tiran y cargan, Al
 * choque; la caballería, Cargar y volver), y si están encendidos en todas las que los usan. */
export function modosDe(elegidas: BloqueVisto[]): { modo: Modo; activo: boolean }[] {
  const aptas = elegidas.filter((b) => viva(b) && !b.sinFuerza);
  const encendido = (b: BloqueVisto, modo: Modo) => (modo === 'guardia' ? !!b.guardia : modo === 'escaramuza' ? !!b.escaramuza : modo === 'choque' ? !!b.alChoque : modo === 'volver' ? !!b.cargaYVuelta : !b.sinVoluntad);
  return MODOS.flatMap((modo) => {
    const usan = aptas.filter((b) => modo === 'guardia' || (modo === 'volver' ? deCaballeria(b) : b.tiros !== null && (modo !== 'choque' || tiraYCarga(b.tropaId))));
    return usan.length ? [{ modo, activo: usan.every((b) => encendido(b, modo)) }] : [];
  });
}

/** Si alguna de las elegidas puede lanzar jabalinas (la habilidad): de las de jabalinas (`lanzamientosDe`), viva y con lanzamientos. */
export const conJabalinas = (elegidas: BloqueVisto[]): boolean =>
  elegidas.some((b) => viva(b) && !b.sinFuerza && b.estado !== 'desbandada' && lanzamientosDe(b.tropaId) !== null && (b.tiros ?? 0) > 0);
/** El botón de las jabalinas: `'reposo'` (apagado) si todas las que podrían lanzar están en reposo (sin habilidades, Víctor, 2026-12-21). */
export const botonJabalinas = (elegidas: BloqueVisto[]): boolean | 'reposo' =>
  conJabalinas(elegidas) && (elegidas.some((b) => lanzamientosDe(b.tropaId) !== null && (b.tiros ?? 0) > 0 && b.formacion !== 'reposo') || 'reposo');

/** Las elegidas en muro de escudos que pueden empujar (¡Empujad!): en pie y sin desbandar. */
const enMuroDe = (elegidas: BloqueVisto[]) => elegidas.filter((b) => viva(b) && !b.sinFuerza && b.estado !== 'desbandada' && b.formacion === 'muro_escudos');
export const enMuro = (elegidas: BloqueVisto[]): boolean => enMuroDe(elegidas).length > 0;
/** El botón de ¡Empujad! de las elegidas: `null`, sin él; si no, lo que le falta a la que antes puede volver a empujar (s) y su espera entera. */
export function empujeDe(elegidas: BloqueVisto[]): { espera: number; total: number } | null {
  const en = enMuroDe(elegidas);
  if (!en.length) return null;
  const b = en.reduce((m, x) => ((x.empujeEspera ?? 0) < (m.empujeEspera ?? 0) ? x : m));
  return { espera: b.empujeEspera ?? 0, total: b.empujeTotal ?? 1 };
}

/** Si alguna de las elegidas puede retirarse a recargar: de caballería, en pie y sin desbandar. */
export const conCaballeria = (elegidas: BloqueVisto[]): boolean => elegidas.some((b) => viva(b) && !b.sinFuerza && b.estado !== 'desbandada' && deCaballeria(b));

/** Lo que ofrece la barra de órdenes para las tropas elegidas. */
export interface DelRiel {
  fase: Fase;
  /** Las formaciones que pueden tomar todas, y la de la primera. */
  pueden?: string[];
  actual?: string | null;
  carrera?: boolean;
  modos?: { modo: Modo; activo: boolean }[];
  teclas?: Tabla;
  /** Falso si solo llevas prestadas: las retira su dueño. */
  retirable?: boolean;
  jabalinas?: boolean | 'reposo';
  recargar?: boolean;
  empujar?: { espera: number; total: number } | null;
}
/** La barra de abajo: en combate, las órdenes; los modos de las elegidas; y las formaciones que pueden tomar todas. */
export function htmlRiel({ fase, pueden = [], actual = null, carrera = false, modos = [], teclas = POR_DEFECTO(), retirable = true, jabalinas = false, recargar = false, empujar = null }: DelRiel): string {
  if (fase === 'acabada') return '';
  const orden = (id: string, dib: string, nombre: string, ayuda: string, mas = {}) => sello(dibujo(dib), nombre, ayuda, `data-orden="${id}"`, { tecla: nombreDeTecla(teclas[id]!), ...mas });
  const ordenes = sinEmpezar(fase) ? '' : [
    orden('alto', 'b-alto', 'Alto', 'Se paran donde están.'),
    orden('carrera', 'b-carrera', 'A la carrera', 'La próxima orden va corriendo; las que van de camino, desde ya.', { activo: carrera }),
    jabalinas ? orden('jabalinas', 'b-jabalinas', 'Lanzar jabalinas', jabalinas === 'reposo' ? 'En reposo no lanzan: forma en línea o dispersa.' : 'Una descarga a quien tienen a tiro. No repiten hasta que caen las que van por el aire.', { apagado: jabalinas === 'reposo' }) : '',
    empujar ? sello(`${dibujo('b-empujar')}${empujar.espera > 0 ? `<u style="--v:${Math.round(pct(empujar.espera, empujar.total) / 5) * 5}%">${Math.ceil(empujar.espera)}</u>` : ''}`, '¡Empujad!', empujar.espera > 0 ? 'Están recobrando el aliento.' : 'La primera fila del muro echa atrás a quien tiene pegado de frente, y golpea.', 'data-orden="empujar"', { tecla: nombreDeTecla(teclas.empujar!) }) : '',
    recargar ? orden('recargar', 'b-recargar', 'Retirarse y recargar', 'Salen del choque, se alejan 35 m y vuelven a cargar al mismo enemigo.') : '',
    orden('retirada', 'avisos', 'Retirada', retirable ? 'Dejan el campo con los que quedan.' : 'Solo su dueño puede retirarlas.', { apagado: !retirable }),
  ].join('');
  const comportamiento = modos.map(({ modo, activo }) => sello(dibujo(`b-${modo}`), ...MODO[modo], `data-modo="${modo}"`, { tecla: nombreDeTecla(teclas[modo]!), activo })).join('');
  // solo las que pueden tomar las elegidas (Víctor, 2026-12-20), cada una con su tecla de siempre
  const formas = FORMACION.map(([f, n], i) => (pueden.includes(f) ? sello(dibujoDeFormacion(f, 24), n, '', `data-f="${f}"`, { tecla: nombreDeTecla(teclas[`formacion${i + 1}`]!), activo: f === actual }) : '')).join('');
  return `${ordenes && `<div>${ordenes}</div>`}${comportamiento && `<div>${comportamiento}</div>`}${formas && `<div class="bt-formas">${formas}</div>`}`;
}

/** Los sellos de arriba a la izquierda: los dos bandos, las teclas, las rutas y, en una caravana, pedir la rendición. */
export function htmlMandos(teclas: Tabla, rutas: boolean, rendicion: { votos: number; conectados: number } | null, rindo: boolean, pidiendo: boolean): string {
  const tecla = (id: string) => `Tecla ${nombreDeTecla(teclas[id]!)}.`;
  return sello(dibujo('b-ejercitos'), 'Los dos bandos', tecla('mapa'), 'data-mando="bandos"') + sello(dibujo('b-teclas'), 'Cómo se manda', `Las teclas y la calidad de la imagen. ${tecla('teclas')}`, 'data-mando="teclas"')
    + sello(dibujo('ruta'), 'Adónde van', `Mientras mantienes ${nombreDeTecla(teclas.lineas!)}, o tocando aquí.`, 'data-mando="rutas"', { activo: rutas })
    + (rendicion ? sello(`${dibujo('b-rendir')}<em>${rendicion.votos}/${rendicion.conectados}</em>`, rindo ? 'Retirar mi voto' : 'Rendirse', 'Hace falta que lo pida más de la mitad de tu bando.', 'data-mando="rendirse"', { activo: rindo }) : '')
    + (pidiendo ? `<div class="bt-pedir losa"><b>¿Pedir la rendición?</b><p>Si la pide más de la mitad de tu bando, perdéis la batalla y los carros que no estén a salvo.</p><div><button type="button" class="acto" data-mando="seguir">Seguir luchando</button><button type="button" class="acto peligroso" data-mando="pedir">Pedirla</button></div></div>` : '');
}

/** La tablilla de la elegida: quiénes son, lo que hacen, sus hombres, su moral, su munición y su escudo, los que han abatido, cómo forman, su nivel y,
 * al pedirla, la ficha de combate del catálogo con el tiro de las batallas del navegador (`combateDe`: el de los carros). */
export function htmlDetalle(b: BloqueVisto, t: DelTicket | undefined, enCombate: boolean, piedras: Piedras | null = null, de = 'Tuyos'): string {
  const ficha = tropasReclutables()?.find((x) => x.id === b.tropaId)?.combate, combate = ficha && combateDe(b.tropaId, ficha), tiro = piedras ? tiroDe(b.tropaId).recarga : undefined, [, et, color] = ESTADO[b.estado], progreso = t ? progresoDeEscuadra(t) : null, escudo = escudoDe(b.tropaId);
  const raya = (dib: string, nombre: string, n: number, total: number, cifra: string, clase = '', detalle: string[] = []) => `<span class="bd-raya ${clase}" tabindex="0"${letrero(nombre, detalle)}>${dibujo(dib)}<u style="--v:${pct(n, total)}%"></u><b>${cifra}</b></span>`;
  const dato = (dentro: string, nombre: string, detalle = '') => `<span tabindex="0"${letrero(nombre, detalle ? [detalle] : [])}>${dentro}</span>`;
  const frena = escudo ? Math.round(ESCUDOS[escudo].para * (1 - (b.escudoRoto ?? 0)) * 100) : 0;
  return `<header class="con-ti ${rarezaDeTropa(b.tropaId)}">${figura(`t-${b.tropaId}`, 58)}<span><b>${escapar(b.nombre)}</b><small>${escapar(de)}.${enCombate && viva(b) ? ` ${HACE[b.hace][1]}.` : ''}${CATEGORIA[b.tropaId] ? ` ${NOMBRE_CATEGORIA[CATEGORIA[b.tropaId]!]}.` : ''}</small><i class="bd-como ${color}">${et.split(':')[0]}</i>${b.afianzada && viva(b) ? `<i class="bd-como" tabindex="0"${letrero(...conLista(afianzada(b)))}>${afianzada(b)[0]}</i>` : ''}</span>${ASAS}</header>
    <div class="bd-cuerpo"><div class="bd-rayas">
      ${raya('compania', 'Hombres en pie', b.soldados, b.iniciales, `${b.soldados}<small>/${b.iniciales}</small>`, b.soldados < b.iniciales / 2 ? 'roja' : '')}
      ${raya(b.estado === 'desbandada' ? 'moral0' : b.estado === 'vacilante' ? 'moral1' : 'moral3', 'Moral', b.moral, 100, `${b.moral}`, color, ['Si baja mucho, vacilan; si se hunde, huyen y no obedecen.'])}
      ${piedras ? raya('b-flecha', 'Munición', piedras.quedan, piedras.de, `${piedras.quedan}<small>/${piedras.de}</small>`, piedras.quedan ? '' : 'roja', ['Lo que le queda por tirar a cada hombre. Se recarga en un suministro vuestro.']) : ''}
      ${escudo ? raya('b-guardia', 'Escudo', frena, 100, `${frena}<small> %</small>`, '', [`${ESCUDOS[escudo].nombre}: para el ${frena} % de lo que llega de frente; de las flechas, que caen por alto, la mitad.`]) : ''}
    </div><div class="bd-datos">
      ${enCombate ? dato(`${dibujo('calavera')}<b>${b.abatidos}</b>`, 'Enemigos abatidos') : ''}${dato(dibujoDeFormacion(b.formacion, 20), nombreDeFormacion(b.formacion), 'Así forman ahora.')}
      ${b.formacion === 'muro_escudos' || b.empujeEspera ? dato(`${dibujo('b-empujar')}<b>${b.empujeEspera ? `${Math.ceil(b.empujeEspera)} s` : 'Listo'}</b>`, '¡Empujad!', b.empujeEspera ? 'Lo que tardan en recobrar el aliento.' : 'Listos para empujar.') : ''}
      ${t ? dato(`<i class="bd-nivel" style="--v:${progreso?.pct ?? 100}%"><b>${t.nivel}</b></i>`, `Nivel ${t.nivel}`, progreso ? `Experiencia: ${progreso.lleva} de ${progreso.pide}.` : 'Ya está en el tope.') : ''}
    </div>${combate ? `<div class="bd-ficha">${cifrasDeCombate(combate, `<span>Vida <b>${combate.vida}</b></span>${tiro ? `<span>Un tiro cada <b>${String(tiro).replace('.', ',')} s</b></span>` : ''}`)}</div><button type="button" class="bd-mas" data-ficha>Ficha de combate</button>` : ''}</div>`;
}
const conLista = ([a, b]: [string, string]): [string, string[]] => [a, [b]];
/** Los botones de la cabecera de la tablilla: verla entera (solo en pantallas chicas, donde sale plegada) y soltar lo elegido. */
const ASAS = '<button type="button" class="bd-asa" data-pliega aria-label="Ver más o menos"></button><button type="button" class="losa-x" data-suelta aria-label="Soltar">✕</button>';

/** La tablilla con varias elegidas: cuántas son, cuántos hombres suman y cuáles son, con el color de quien las lleva. */
export const htmlVarias = (bs: { b: BloqueVisto; relacion: Relacion }[]): string => `<header><span><b>${bs.length} tropas</b><small>${bs.reduce((n, { b }) => n + b.soldados, 0)} de ${bs.reduce((n, { b }) => n + b.iniciales, 0)} hombres</small></span>${ASAS}</header>
  <div class="bd-varias">${bs.map(({ b, relacion }) => `<span class="bt-${relacion}" tabindex="0"${letrero(b.nombre)}>${figura(`t-${b.tropaId}`, 40)}<b>${b.soldados}</b></span>`).join('')}</div>`;

/** Diez escudos: los que quedan en pie de los que entraron. */
export const escudos = (n: number, de: number): string => `<span class="bt-escudos">${Array.from({ length: 10 }, (_, i) => `<i${n > 0 && i < Math.ceil((10 * n) / de) ? ' class="ll"' : ''}></i>`).join('')}</span>`;

/** Los escudos de los dos bandos (HTML) y cómo se llama el otro. */
export interface Bandos { mio: string; suyo: string; enemigo: string }

/** La cima: los dos bandos, tuyo a la izquierda, con los hombres en pie de los que entraron, y el reloj en medio con lo que queda de la fase
 * (`fraccion`). Antes de empezar no se ve al enemigo. */
export function htmlCima(paso: Paso, lado: Lado, quedan: number, fraccion: number, bandos: Bandos): string {
  const pre = sinEmpezar(paso.fase), { tuyos, suyos } = fuerzas(paso.bloques, lado), n = paso.bloques.filter((b) => b.lado === lado && !b.sinFuerza).length;
  const bando = (mio: boolean, nombre: string, cifra: string, f: { quedan: number; de: number }) => `<div class="bt-bando ${mio ? 'mio' : 'suyo'}${!mio && pre ? ' tapado' : ''}" tabindex="0"${letrero(nombre, [pre ? (mio ? 'Coloca a tu gente antes de que empiece.' : 'No se le ve hasta empezar.') : `Quedan ${f.quedan} hombres de ${f.de}.`])}>${mio ? bandos.mio : bandos.suyo}<span><small>${escapar(nombre)}</small><b>${cifra}</b>${pre ? '' : escudos(f.quedan, f.de)}</span></div>`;
  const [titulo, dice] = { esperando: ['Esperando', 'Faltan héroes por llegar.'], preparacion: ['Preparación', 'Empieza al acabar el tiempo o cuando todos estéis listos.'], en_curso: ['Para el final', paso.carros.length ? 'Si se acaba, cada carro es del último que lo tuvo.' : 'Si se acaba, gana quien defiende.'], acabada: ['Acabada', ''] }[paso.fase] as [string, string];
  return `${bando(true, pre ? (lado === 'atacante' ? 'Atacáis' : 'Defendéis') : 'Vosotros', pre ? `${n} ${n === 1 ? 'tropa' : 'tropas'}` : `${tuyos.quedan}<em>/${tuyos.de}</em>`, tuyos)}
    <div class="bt-reloj${paso.plazo && quedan <= 30 ? ' poco' : ''}" style="--v:${Math.round(fraccion * 100)}%" tabindex="0"${letrero(titulo, dice ? [dice] : [])}><b>${paso.plazo ? `${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, '0')}` : dibujo('b-ociosa')}</b><small>${titulo}</small></div>
    ${bando(false, bandos.enemigo, pre ? 'Oculto' : `${suyos.quedan}<em>/${suyos.de}</em>`, suyos)}`;
}

type Mano = 'mio' | 'suyo' | 'nadie';
/** Lo que se disputa, como medallón: del color de quien lo tiene, con lo tomado en el aro (del color de quien lo toma). */
interface Medallon { dibujo: string; letra?: string; de: Mano; nombre: string; dice: string; tomado?: number; toma?: Mano; lucha?: boolean; candado?: boolean; salvo?: boolean; elegido?: boolean; apagado?: boolean }
const htmlMedallon = (m: Medallon): string => `<span class="bt-meta ${m.de}${m.lucha ? ' lucha' : ''}${m.elegido ? ' elegido' : ''}${m.apagado ? ' apagado' : ''}" style="--v:${m.tomado ?? 0}%" ${m.toma ? `data-toma="${m.toma}" ` : ''}tabindex="0"${letrero(m.nombre, [m.dice])}>${dibujo(m.dibujo)}${m.letra ? `<s>${m.letra}</s>` : ''}${m.candado ? `<i>${dibujo('candado')}</i>` : ''}${m.salvo ? '<i class="salvo">✓</i>' : ''}${m.lucha ? `<i>${dibujo('batalla')}</i>` : ''}</span>`;
const htmlToma = (texto: string, clase: Mano | 'lucha', parte: number, cifra: string): string => `<span class="bt-toma ${clase}" style="--v:${Math.round(parte)}%">${escapar(texto)}${cifra ? ` <b>${cifra}</b>` : ''}</span>`;
const mayuscula = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** Bajo la cima, lo que se disputa, de tu lado al del enemigo: los carros de una caravana (los tuyos y, aparte, los suyos) o las banderas y los
 * suministros, y una cinta por cada toma en marcha. `hacia`: hacia dónde queda el enemigo. Antes de empezar, el botón «Listo». */
export function htmlMetas(paso: Paso, lado: Lado, hacia: { x: number; y: number }, carrosElegidos: ReadonlySet<string>, listo: boolean, ayuda: string): string {
  const consejo = ayuda && `<p class="bt-ayuda">${escapar(ayuda)}</p>`;
  if (sinEmpezar(paso.fase)) return `<button type="button" class="bt-listo" data-listo aria-pressed="${listo}"${listo ? ' disabled' : ''}>${dibujo('avisos')}<span>${listo ? 'Esperando a los demás' : 'Listo'}</span></button>${consejo}`;
  const mano = (l: Lado | null): Mano => (l === lado ? 'mio' : l ? 'suyo' : 'nadie');
  const estado = (p: { dueno: Lado | null; tomando: Lado | null; progreso: number; disputado: boolean }) => p.disputado ? 'Se lucha aquí.' : p.tomando ? `${p.tomando === lado ? 'Lo estáis tomando' : 'Lo toma el enemigo'}: ${Math.round(p.progreso)} %.` : { mio: 'Es vuestro.', suyo: 'Es del enemigo.', nadie: 'No es de nadie.' }[mano(p.dueno)];
  const carro = (c: CarroVisto): string => {
    const robado = c.de !== c.dueno ? (c.dueno === lado ? ' Se lo habéis robado.' : ' Os lo han robado.') : '';
    return htmlMedallon({ dibujo: 'b-carro', de: mano(c.dueno), nombre: c.de === lado ? 'Un carro vuestro' : 'Un carro suyo', dice: (c.escapado ? 'Se ha escapado.' : c.asegurado ? 'A salvo.' : c.asegurando && !c.tomando && !c.disputado ? `Aguanta ${60 - c.asegurando} segundos más y queda a salvo.` : estado(c)) + robado, tomado: c.asegurado ? 0 : c.tomando || c.disputado ? c.progreso : pct(c.asegurando, 60), toma: mano(c.tomando ?? c.dueno), lucha: c.disputado && !c.asegurado, salvo: !!c.asegurado && !c.escapado, elegido: carrosElegidos.has(c.id) });
  };
  const punto = (p: BanderaVisto | SuministroVisto, resto: Pick<Medallon, 'dibujo' | 'nombre'> & Partial<Medallon>): string => htmlMedallon({ de: mano(p.dueno), dice: estado(p), tomado: p.tomando ? p.progreso : 0, toma: p.tomando ? mano(p.tomando) : undefined, lucha: p.disputado, ...resto });
  const hoguera = (b: BanderaVisto): string => {
    const apagado = b.dueno !== b.de;
    return punto(b, { dibujo: 'hoguera', nombre: 'Una hoguera', apagado, ...(apagado ? { dice: 'Apagada.' } : b.disputado ? {} : { dice: b.tomando ? `La estáis apagando: ${Math.round(b.progreso)} %.` : 'Encendida: llama a más bandidos.' }) });
  };
  const puntos = [
    ...paso.banderas.map((b) => ({ p: b, html: b.hoguera ? hoguera(b) : punto(b, { dibujo: b.base ? 'b-base' : b.centro ? 'b-centro' : 'b-bandera', letra: b.base || b.centro ? undefined : b.id.slice(-1), nombre: mayuscula(nombreDeLaBandera(b, lado)), candado: b.bloqueada, ...(b.bloqueada && { dice: 'Aún no se puede tomar.' }) }) })),
    ...paso.suministros.map((s) => ({ p: s, html: punto(s, { dibujo: 'b-suministro', nombre: mayuscula(nombreDelSuministro(s, lado)) }) })),
  ].sort((a, b) => (a.p.x - b.p.x) * hacia.x + (a.p.y - b.p.y) * hacia.y).map((x) => x.html);
  const cs = paso.carros, cuerda = cs.length ? [...cs.filter((c) => c.de === lado).map(carro), '<u></u>', ...cs.filter((c) => c.de !== lado).map(carro)] : puntos;
  const toma = (p: { disputado: boolean; tomando: Lado | null; progreso: number; hoguera?: boolean }, nombre: string) => p.disputado ? htmlToma(`Se lucha por ${nombre}`, 'lucha', p.progreso, '') : p.tomando ? htmlToma(`${p.tomando !== lado ? 'El enemigo toma' : p.hoguera ? 'Apagáis' : 'Tomáis'} ${nombre}`, mano(p.tomando), p.progreso, `${Math.round(p.progreso)} %`) : '';
  // acabada la batalla, ya no se toma nada (Víctor, 2026-12-14)
  const tomas = paso.fase === 'acabada' ? '' : [
    ...cs.filter((c) => !c.asegurado).map((c) => toma(c, c.dueno === lado ? 'un carro vuestro' : 'un carro suyo') || (c.asegurando ? htmlToma(c.dueno === lado ? 'Ponéis a salvo un carro' : 'El enemigo pone a salvo un carro', mano(c.dueno), pct(c.asegurando, 60), `${c.asegurando} de 60 s`) : '')),
    ...paso.banderas.map((b) => toma(b, nombreDeLaBandera(b, lado))), ...(cs.length ? [] : paso.suministros.map((s) => toma(s, nombreDelSuministro(s, lado)))),
  ].join('');
  return `${cuerda.length ? `<div class="bt-cuerda${cuerda.length > 9 ? ' muchas' : ''}">${cuerda.join('')}</div>` : ''}${tomas && `<div class="bt-tomas">${tomas}</div>`}${consejo}`;
}

/** Los botones de encima de las cartas: todo el ejército, uno por grupo guardado (Mayús+número lo guarda, el número lo elige; encendido si es justo
 * la elegida), hacer un grupo con las elegidas (`nuevo`: su número) y, si hay tropas ociosas, cuántas son (`.` salta a la siguiente). */
export function htmlPestanas(grupos: { n: number; cuantas: number; elegido: boolean }[], ociosas: number, teclas: Tabla = POR_DEFECTO(), nuevo: number | null = null): string {
  const k = (id: string) => nombreDeTecla(teclas[id]!), boton = (dentro: string, atributos: string, nombre: string, ayuda: string, clase = '') => `<button type="button" ${atributos}${clase && ` class="${clase}"`} aria-label="${nombre}"${letrero(nombre, [ayuda])}>${dentro}</button>`;
  return boton(dibujo('columna'), 'data-ejercito', 'Todo el ejército', `Ctrl y ${k('todas')}.`)
    + grupos.map((g) => boton(`<b>${g.n}</b><small>${g.cuantas}</small>`, `data-grupo="${g.n}"`, `Grupo ${g.n}`, `${g.cuantas} ${g.cuantas === 1 ? 'tropa' : 'tropas'}. Tecla ${k(`grupo${g.n}`)}; con Mayús guarda en él las elegidas.`, g.elegido ? 'elegida' : '')).join('')
    + (nuevo ? boton('<b>+</b>', `data-agrupar="${nuevo}"`, 'Hacer un grupo', `Con las elegidas: el ${nuevo}.`) : '')
    + (ociosas ? boton(`${dibujo('b-ociosa')}<small>${ociosas}</small>`, 'data-ociosas', 'Sin hacer nada', `${ociosas === 1 ? 'Una tropa espera' : `${ociosas} tropas esperan`} órdenes. ${k('ociosa')} salta a la siguiente; con Mayús las elige todas.`, 'bc-ociosas') : '');
}
