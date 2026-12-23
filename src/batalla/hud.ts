// Las piezas de la pantalla de batalla (maquetas cerradas con Víctor el 2026-12-14: preparación y combate), en HTML puro para probarlas:
// abajo la fila de cartas de tus escuadras sobre el riel de la plaza (órdenes, formaciones y «Listo» o «Rendirse»); a la izquierda el detalle
// de la elegida; arriba el reloj en una barra, los carros de la caravana y las tomas en marcha; bajo el minimapa la calavera con tus abatidos.
// Su CSS, `estilos/batalla.css`.
import { CATEGORIA, MODOS, NOMBRE_CATEGORIA, type BanderaVisto, type BloqueVisto, type CarroVisto, type Fase, type Hace, type Lado, type Modo, type Paso } from '../../servidor-batalla/protocolo';
import { tropasReclutables } from '../apiCliente';
import { combateDe, ESCUDOS, escudoDe, lanzamientosDe, tiraYCarga, tiroDe } from './tirosDeTropa';
import { fuerzas, nombreDeLaBandera, type Perdida } from './estado';
import { viva } from './seleccion';
import { htmlFichaCombate, textoDeTier } from '../ui/fichaCombate';
import { iconoDeFormacion, progresoDeEscuadra } from '../ui/progresionEscuadra';
import { tropaConColor } from '../ui/tropaConColor';
import { ACCIONES, nombreDeTecla, POR_DEFECTO, type Tabla } from './teclas';

const escapar = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Las formaciones que se pueden elegir, con su tecla (F1-F8); columna no sale. La compacta, solo la caballería; el cuadro, solo la falange. */
export const FORMACION = [['reposo', 'En reposo'], ['linea', 'Línea'], ['dispersa', 'Dispersa'], ['muro_escudos', 'Muro de escudos'], ['cuna', 'Cuña'], ['compacta', 'Compacta'], ['cuadro', 'Cuadro']] as const;
const nombreDeFormacion = (f: string) => FORMACION.find(([x]) => x === f)?.[1] ?? 'Línea';

/** Lo que hace (encima de la carta) y cómo está su moral (si no está firme), con su icono. */
const HACE: Record<Hace, [string, string]> = { quieto: ['', ''], marcha: ['➜', 'En marcha'], carrera: ['»', 'A la carrera'], combate: ['⚔', 'Combatiendo'], carga: ['⇶', 'Cargando'], retirada: ['↩', 'Retirándose'] };
const ESTADO: Record<BloqueVisto['estado'], [string, string, string]> = {
  firme: ['', 'Firme', ''], vacilante: ['!', 'Vacila', 'vac'], desbandada: ['⚑', 'Huye: no obedece', 'huye'], muerto: ['✝', 'Caída', 'caida'], fuera: ['⎋', 'Fuera del campo', 'caida'],
};

/** De una escuadra tuya, lo que trae el ticket y no el paso: su nivel y su experiencia acumulada. */
export interface DelTicket { nivel: number; experiencia: number }

/** De una escuadra de tiro, las piedras (o flechas) que le quedan a cada hombre, enteras, de las que llevaba. */
export interface Piedras { quedan: number; de: number }

const SIN_PIEDRAS = '<i class="bc-est sinpiedras" title="Sin munición: ya no puede disparar">∅</i>';

const sinEmpezar = (f: Fase) => f === 'esperando' || f === 'preparacion';

/** La carta de una escuadra tuya: encima ★ si va tu héroe, su formación, lo que hace y su moral si no está firme; los soldados con su
 * barra (con marcas al 75, 50 y 25 %, y en otro tono lo recién perdido, que se vacía), el cuadro de rareza con el icono, la moral y el
 * nivel. La elegida sube con borde de oro; la que huye, roja; la caída, gris; la atacada parpadea en rojo. `perdida`: lo recién perdido
 * y `hace` los segundos que lleva, para seguir el vaciado donde va aunque la carta se rehaga. */
export function htmlCarta(b: BloqueVisto, elegida: boolean, t: DelTicket | undefined, piedras: Piedras | null = null, atacada = false, perdida: (Perdida & { hace: number }) | null = null, mando: Mando | null = null, marca: Marca | null = null): string {
  const [ei, et, ec] = ESTADO[b.estado], [hi, ht] = HACE[b.hace], viva = b.estado !== 'muerto' && b.estado !== 'fuera';
  const encima = [b.heroe ? '<i class="bc-heroe" title="Va tu héroe">★</i>' : '', viva ? `<i title="${nombreDeFormacion(b.formacion)}">${iconoDeFormacion(b.formacion)}</i>` : '', hi && viva ? `<i class="bc-hace" title="${ht}">${hi}</i>` : '', ei ? `<i class="bc-est ${ec}" title="${et}">${ei}</i>` : '', piedras?.quedan === 0 && viva ? SIN_PIEDRAS : '', b.afianzada && viva ? (b.formacion === 'cuadro' ? '<i class="bc-est" title="Erizo: el cuadro afianzado pega aún más y frena toda carga de frente">✷</i>' : '<i class="bc-est" title="Afianzada: pega más y a tres a la vez, y frena la carga">⛨</i>') : ''].join('');
  const moral = b.estado === 'desbandada' ? ' roja' : b.estado === 'vacilante' ? ' ambar' : '';
  // la que cediste no se elige: un clic la recupera
  const cedida = mando && 'a' in mando, quien = mando ? escapar('a' in mando ? mando.a : mando.de) : '';
  const titulo = cedida ? `${escapar(b.nombre)}: la manda ${quien}; clic para recuperarla` : `${escapar(b.nombre)}: ${et}${b.sinFuerza ? ', sin soldados: solo puede retirarse' : ''}${mando ? `; te la cede ${quien}` : ''}`;
  return `<button class="bc-carta${elegida ? ' elegida' : ''}${ec ? ` ${ec}` : ''}${atacada && viva ? ' atacada' : ''}${cedida ? ' cedida' : ''}${marca?.corte ? ' corte' : ''}" type="button" ${cedida ? 'data-recuperar' : 'data-bloque'}="${escapar(b.id)}" title="${titulo}">
    ${htmlMarca(marca)}<span class="bc-encima">${encima}</span>
    <span class="bc-cifra"><b>${b.soldados}</b><span class="bc-barra">${perdida ? `<i class="perdido" style="--de:${perdida.de}%;--a:${perdida.a}%;animation-delay:-${perdida.hace}s"></i>` : ''}<i style="width:${b.iniciales ? (100 * b.soldados) / b.iniciales : 0}%"></i></span></span>
    ${tropaConColor(b.tropaId, { lado: 58 })}
    <span class="bc-moral${moral}" title="Moral ${b.moral}"><i style="width:${b.moral}%"></i></span>
    ${piedras ? `<span class="bc-municion" title="Munición: ${piedras.quedan} de ${piedras.de} por hombre"><i style="width:${(100 * piedras.quedan) / piedras.de}%"></i></span>` : ''}
    ${mando ? `<span class="bc-mando">${cedida ? '→ ' : 'de '}${quien}</span>` : t ? `<span class="bc-nivel" title="Nivel ${t.nivel}">${t.nivel}</span>` : ''}
  </button>`;
}

/** Los grupos a que pertenece una carta y si empieza un tramo nuevo de la fila (un hueco antes). */
export type Marca = { grupos: number[]; corte: boolean };
const htmlMarca = (m: Marca | null) => (m?.grupos.length ? `<i class="bc-num" title="Grupo ${m.grupos.join(' y ')}">${m.grupos.join('·')}</i>` : '');

/** La carta de un carro tuyo (caravana): la misma placa que las de tropa, con el carro por escudo; sale ⚔ si se lucha por él, ! si el enemigo lo
 * toma (con su barra), ⏳ mientras lo aseguras y ✓ si ya está asegurado (esa no se elige: ya no se mueve). Si lo tiene elegido otro de tu bando
 * (`otro`, su nombre), tampoco se elige, y lo dice abajo. */
export function htmlCartaCarro(c: CarroVisto, elegido: boolean, marca: Marca | null = null, otro: string | null = null): string {
  const [icono, texto, clase] = c.asegurado ? ['✓', 'Asegurado: es tuyo al acabar', ' asegurado'] : c.disputado ? ['⚔', 'Se lucha por él', ''] : c.tomando ? ['!', 'El enemigo lo está tomando', ' tomando'] : c.asegurando ? ['⏳', `Lo estás asegurando: ${c.asegurando} de 60 s`, ''] : ['', 'Tuyo', ''];
  const pct = c.tomando ? c.progreso : c.asegurando ? Math.round((100 * c.asegurando) / 60) : 0;
  const quien = otro ? escapar(otro) : '';
  return `<button class="bc-carta bc-carro${elegido ? ' elegida' : ''}${clase}${marca?.corte ? ' corte' : ''}${otro ? ' cedida' : ''}" type="button" ${c.asegurado || otro ? 'disabled' : `data-carro="${escapar(c.id)}"`} title="Carro: ${texto}${otro ? `; lo tiene ${quien}` : ''}">
    ${htmlMarca(marca)}<span class="bc-encima">${icono ? `<i class="bc-est" title="${texto}">${icono}</i>` : ''}</span>
    <svg viewBox="0 0 30 24" width="58" height="46" aria-hidden="true"><path d="M3 9h20v7H3z" fill="#7a5530" stroke="#2a1a0c"/><circle cx="8" cy="18" r="3.5" fill="#3a2a18" stroke="#c99a52"/><circle cx="19" cy="18" r="3.5" fill="#3a2a18" stroke="#c99a52"/><path d="M23 12h5" stroke="#7a5530" stroke-width="2"/><path d="M13 9V1" stroke="#c99a52" stroke-width="1.4"/><path d="M13 1h9l-2 2.5 2 2.5h-9z" fill="#4a7be0"/></svg>
    <span class="bc-moral${c.tomando ? ' roja' : ''}" title="${texto}"><i style="width:${pct}%"></i></span>
    <span class="bc-mando">${otro ? quien : 'Carro'}</span>
  </button>`;
}

/** Quién más tiene que ver con una carta: el aliado `a` quien la cediste, o el aliado `de` quien te la cedió (por sus nombres). */
export type Mando = { a: string } | { de: string };

/** Ceder el mando de las elegidas (todas tuyas, ninguna cedida) a un aliado de tu bando que está en la batalla: el botón y, abierto, un botón por
 * aliado. Con `devolver` (las elegidas son todas prestadas), en su sitio, devolverlas a sus dueños. */
export function htmlCeder(aliados: { id: string; nombre: string }[], abierto: boolean, devolver = false): string {
  if (devolver) return '<div class="bc-grupo bc-ceder"><button class="asent-riel-boton" type="button" data-orden="devolver" title="Devolver las elegidas a su dueño"><span>↩🤝</span><kbd>Devolver</kbd></button></div>';
  if (!aliados.length) return '';
  const lista = abierto ? aliados.map((a) => `<button type="button" class="bc-aliado" data-ceder="${escapar(a.id)}">${escapar(a.nombre)}</button>`).join('') : '';
  return `<div class="bc-grupo bc-ceder">${lista}<button class="asent-riel-boton${abierto ? ' activo' : ''}" type="button" data-orden="ceder" title="Ceder el mando de las elegidas a un aliado: siguen siendo tuyas y las recuperas con un clic en su carta"><span>🤝</span><kbd>Ceder</kbd></button></div>`;
}

/** Los modos de comportamiento (su tecla, en `teclas.ts`), con su icono y lo que hacen (Víctor, 2026-12-14). Disparar a voluntad está encendido de serie. */
const MODO: Record<Modo, { nombre: string; icono: string; ayuda: string }> = {
  guardia: { nombre: 'Guardia', icono: '🛡', ayuda: 'mantiene el sitio: si les mandas atacar, no persiguen a más de 30 m de donde estaban, y vuelven' },
  escaramuza: { nombre: 'Escaramuza', icono: '↯', ayuda: 'se apartan cuando el cuerpo a cuerpo enemigo se les acerca' },
  voluntad: { nombre: 'Disparar a voluntad', icono: '◎', ayuda: 'apagado, solo tiran al objetivo que les mandas' },
  choque: { nombre: 'Al choque', icono: '⚔', ayuda: 'no tiran: si les mandas atacar, cargan y van al cuerpo a cuerpo' },
  volver: { nombre: 'Cargar y volver', icono: '⟲', ayuda: 'tras cada carga se retiran 35 m, dan la vuelta y vuelven a cargar al mismo enemigo' },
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

/** El riel de abajo: en combate Alto, A la carrera y Retirada; los modos de las elegidas; las formaciones (solo las que pueden tomar todas
 * las elegidas); y a la derecha, antes de empezar, «Listo» y, en una caravana en combate, «Rendirse» con los votos. */
export function htmlRiel(fase: Fase, pueden: string[], actual: string | null, carrera: boolean, listo: boolean, rendicion: { votos: number; conectados: number } | null, rindo: boolean, modos: { modo: Modo; activo: boolean }[] = [], teclas: Tabla = POR_DEFECTO(), retirable = true, jabalinas: boolean | 'reposo' = false, recargar = false, empujar: { espera: number; total: number } | null = null): string {
  const k = (id: string) => nombreDeTecla(teclas[id]!);
  const ordenes = fase === 'en_curso'
    ? `<div class="bc-grupo">
      <button class="asent-riel-boton bc-orden" type="button" data-orden="alto" title="Alto (${k('alto')})"><span>✋</span><kbd>${k('alto')}</kbd></button>
      <button class="asent-riel-boton bc-orden${carrera ? ' activo' : ''}" type="button" data-orden="carrera" title="A la carrera: la próxima orden va corriendo (${k('carrera')}, o doble clic derecho)"><span>»</span><kbd>${k('carrera')}</kbd></button>
      ${jabalinas ? `<button class="asent-riel-boton bc-orden" type="button" data-orden="jabalinas" title="${jabalinas === 'reposo' ? 'En reposo no lanzan: forma en línea o dispersa' : `Lanzar jabalinas (${k('jabalinas')}): todos a la vez al enemigo a tiro; no vuelven a poder hasta que caen las que van por el aire, y sin jabalinas pelean cuerpo a cuerpo`}"${jabalinas === 'reposo' ? ' disabled' : ''}><span>➶</span><kbd>${k('jabalinas')}</kbd></button>` : ''}
      ${empujar ? `<button class="asent-riel-boton bc-orden${empujar.espera > 0 ? ' en-espera' : ''}" type="button" data-orden="empujar"${empujar.espera > 0 ? ` style="--espera:${Math.round((100 * empujar.espera) / empujar.total / 5) * 5}%"` : ''} title="¡Empujad! (${k('empujar')}): en muro, la primera fila echa atrás a la infantería que tiene pegada de frente, que queda un momento sin pegar ni cubrirse; el muro da un paso y golpea. Luego hay que esperar a recobrar el aliento"><span>${empujar.espera > 0 ? Math.ceil(empujar.espera) : '⇶'}</span><kbd>${k('empujar')}</kbd></button>` : ''}
      ${recargar ? `<button class="asent-riel-boton bc-orden" type="button" data-orden="recargar" title="Retirarse y recargar (${k('recargar')}): salen del choque, se alejan 35 m y vuelven a cargar al mismo enemigo"><span>⤺</span><kbd>${k('recargar')}</kbd></button>` : ''}
      <button class="asent-riel-boton bc-orden" type="button" data-orden="retirada" title="${retirable ? `Retirada (${k('retirada')})` : 'Solo su dueño puede retirarlas'}"${retirable ? '' : ' disabled'}><span>↩</span><kbd>${k('retirada')}</kbd></button></div>`
    : '';
  const comportamiento = modos.length && fase !== 'acabada'
    ? `<div class="bc-grupo">${modos.map(({ modo, activo }) => `<button class="asent-riel-boton bc-modo${activo ? ' activo' : ''}" type="button" data-modo="${modo}" title="${MODO[modo].nombre} (${k(modo)}): ${MODO[modo].ayuda}"><span>${MODO[modo].icono}</span><kbd>${k(modo)}</kbd></button>`).join('')}</div>`
    : '';
  // solo las que pueden tomar las elegidas (Víctor, 2026-12-20), cada una con su tecla de siempre
  const formas = `<div class="bc-grupo">${FORMACION.map(([f, n], i) => (pueden.includes(f) ? `<button type="button" class="asent-riel-boton${f === actual ? ' activo' : ''}" data-f="${f}" title="${n} (${k(`formacion${i + 1}`)})">${iconoDeFormacion(f)}<kbd>${k(`formacion${i + 1}`)}</kbd></button>` : '')).join('')}</div>`;
  const derecha = sinEmpezar(fase)
    ? `<button class="vn-pie-placa bc-listo" type="button" data-orden="listo"${listo ? ' disabled' : ''}><i></i><span>${listo ? 'Esperando a los demás…' : 'Listo'}</span><i></i></button>`
    : fase === 'en_curso' && rendicion
      ? `<button class="bc-rendirse${rindo ? ' votado' : ''}" type="button" data-orden="rendirse" title="Hace falta más de la mitad de tu bando"><span class="lacre">⚑</span><span><b>${rindo ? 'Retirar mi voto' : 'Rendirse'}</b><small>${rendicion.votos} de ${rendicion.conectados} votos</small></span></button>`
      : '';
  return `${ordenes}${comportamiento}${formas}${derecha}`;
}

/** El detalle de la escuadra elegida: nombre y tier, lo que hace, soldados, moral, abatidos, formación, nivel y experiencia, y la ficha de
 * combate del catálogo (la del árbol de reclutamiento), con el tiro de las batallas del navegador (`combateDe`: el de los carros). */
export function htmlDetalle(b: BloqueVisto, t: DelTicket | undefined, enCombate: boolean, piedras: Piedras | null = null): string {
  const tropa = tropasReclutables()?.find((x) => x.id === b.tropaId), [ei, et, ec] = ESTADO[b.estado], [hi, ht] = HACE[b.hace];
  const progreso = t ? progresoDeEscuadra({ nivel: t.nivel, experiencia: t.experiencia }) : null;
  const partes = [ei ? `<i class="bc-est ${ec}">${ei}</i> ${et}` : '', hi ? `<i class="bc-hace">${hi}</i> ${ht}` : '', b.afianzada ? (b.formacion === 'cuadro' ? '<i class="bc-est">✷</i> Erizo' : '<i class="bc-est">⛨</i> Afianzados') : ''].filter(Boolean);
  const ahora = enCombate && partes.length ? `<div class="bd-ahora">${partes.join(' · ')}</div>` : '';
  const moral = b.estado === 'desbandada' ? ' roja' : b.estado === 'vacilante' ? ' ambar' : '';
  return `<div class="bd-cab">${tropaConColor(b.tropaId, { lado: 46 })}<div><h3>${tropaConColor(b.tropaId, { nombre: b.nombre })}</h3>${tropa?.tier || CATEGORIA[b.tropaId] ? `<small>${[tropa?.tier ? textoDeTier(tropa.tier) : '', CATEGORIA[b.tropaId] ? NOMBRE_CATEGORIA[CATEGORIA[b.tropaId]!] : ''].filter(Boolean).join(' · ')}</small>` : ''}</div></div>
    ${ahora}
    <div class="bd-filas">
      <div><span>Soldados</span><b>${b.soldados} de ${b.iniciales}</b><span class="bd-barra"><i style="width:${b.iniciales ? (100 * b.soldados) / b.iniciales : 0}%"></i></span></div>
      <div><span>Moral</span><b>${b.moral} · ${ESTADO[b.estado][1].split(':')[0]!.toLowerCase()}</b><span class="bd-barra moral${moral}"><i style="width:${b.moral}%"></i></span></div>
      ${piedras ? `<div><span>Munición</span><b>${piedras.quedan} de ${piedras.de}</b><span class="bd-barra municion"><i style="width:${(100 * piedras.quedan) / piedras.de}%"></i></span></div>` : ''}
      ${enCombate ? `<div class="bd-abat"><span>Abatidos</span><b>${calavera(16)} ${b.abatidos}</b></div>` : ''}
      <div><span>Formación</span><b>${nombreDeFormacion(b.formacion)}</b></div>
      ${escudoDe(b.tropaId) ? `<div title="Lo que para de las flechas, piedras y jabalinas que le llegan de frente; las flechas, que caen por alto, la mitad"><span>Escudo</span><b>${ESCUDOS[escudoDe(b.tropaId)!].nombre} · ${Math.round(ESCUDOS[escudoDe(b.tropaId)!].para * 100)} %${b.escudoRoto ? ` (−${Math.round(b.escudoRoto * 100)} %)` : ''}</b></div>` : ''}
      ${b.formacion === 'muro_escudos' || b.empujeEspera ? `<div title="¡Empujad!: cuándo puede volver a empujar"><span>Empuje</span><b>${b.empujeEspera ? `⟳ ${Math.ceil(b.empujeEspera)} s` : 'listo'}</b></div>` : ''}
      ${t ? `<div><span>Nivel ${t.nivel}</span><b>${progreso ? `${progreso.lleva}/${progreso.pide}` : 'el tope'}</b>${progreso ? `<span class="bd-barra xp"><i style="width:${progreso.pct}%"></i></span>` : ''}</div>` : ''}
    </div>
    ${tropa ? htmlFichaCombate({ ...tropa, combate: tropa.combate && combateDe(tropa.id, tropa.combate) }, escapar, tiroDe(tropa.id).recarga) : ''}`;
}

/** La calavera de los abatidos. */
export const calavera = (lado: number): string => `<svg viewBox="0 0 24 24" width="${lado}" height="${lado}" aria-hidden="true"><path d="M12 2.5c-5 0-8.5 3.4-8.5 8 0 2.6 1.2 4.5 3 5.6V19c0 .8.7 1.5 1.5 1.5h1v-2h1.5v2h3v-2H15v2h1c.8 0 1.5-.7 1.5-1.5v-2.9c1.8-1.1 3-3 3-5.6 0-4.6-3.5-8-8.5-8Z" fill="#e8dcc0" stroke="#3a2a18" stroke-width="1.2"/><circle cx="8.6" cy="11.2" r="2.3" fill="#1d140c"/><circle cx="15.4" cy="11.2" r="2.3" fill="#1d140c"/><path d="M12 13.6l-1.3 2.4h2.6Z" fill="#1d140c"/></svg>`;

/** Un carro en la cima: su bandera, del color de quien lo controla; sello ✓ si está asegurado; «robado» o «perdido» si cambió de manos. */
function htmlCarroCima(c: CarroVisto, lado: Lado, elegido: boolean): string {
  const cambio = c.de !== c.dueno, ganado = c.dueno === lado;
  return `<span class="bt-carro ${c.dueno === lado ? 'a' : 'd'}${elegido ? ' elegido' : ''}${cambio ? ' cambiado' : ''}" title="${c.de === lado ? 'Tu carro' : 'Carro del enemigo'}${cambio ? (ganado ? ': se lo has robado' : ': te lo han robado') : ''}${c.escapado ? ', escapado' : c.asegurado ? ', asegurado' : ''}">`
    + `<svg viewBox="0 0 30 24" width="30" height="24" aria-hidden="true"><path d="M3 9h20v7H3z" fill="#7a5530" stroke="#2a1a0c"/><circle cx="8" cy="18" r="3.5" fill="#3a2a18" stroke="#c99a52"/><circle cx="19" cy="18" r="3.5" fill="#3a2a18" stroke="#c99a52"/><path d="M23 12h5" stroke="#7a5530" stroke-width="2"/><path d="M13 9V1" stroke="#c99a52" stroke-width="1.4"/><path d="M13 1h9l-2 2.5 2 2.5h-9z" class="bandera"/></svg>`
    + `${c.asegurado ? '<b class="sello">✓</b>' : ''}${cambio ? `<em class="robo ${ganado ? 'gana' : 'pierde'}">${ganado ? 'robado' : 'perdido'}</em>` : ''}</span>`;
}

/** Una hoguera en la cima, una llama (gris, apagada); una bandera, del color de quien la tiene (blanca, de nadie); con su letra (★ la base, ◆ la del centro de un pueblo) y un candado si
 * la base aún no se puede tomar. */
function htmlBanderaCima(b: BanderaVisto, lado: Lado): string {
  if (b.hoguera) return `<span class="bt-carro bt-bandera ${b.dueno === b.de ? 'd' : 'apagada'}" title="${b.dueno === b.de ? 'Una hoguera encendida' : 'Una hoguera apagada'}"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 2c5 6 7 9 7 13a7 7 0 0 1-14 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3 0-6 1-9z" fill="${b.dueno === b.de ? '#ff8a1e' : '#6b6b6b'}" stroke="#2a1a0c" stroke-width="1.2"/></svg></span>`;
  return `<span class="bt-carro bt-bandera ${b.dueno === lado ? 'a' : b.dueno ? 'd' : 'n'}${b.bloqueada ? ' bloqueada' : ''}" title="${nombreDeLaBandera(b, lado)}${b.bloqueada ? ': aún no se puede tomar' : ''}">`
    + `<svg viewBox="0 0 30 24" width="30" height="24" aria-hidden="true"><path d="M7 23V1" stroke="#c99a52" stroke-width="1.6"/><path d="M7 2h20l-4 5.5 4 5.5H7z" class="bandera"/><text x="15" y="10.5" font-size="8" font-weight="700" fill="#fff" text-anchor="middle">${b.base ? '★' : b.centro ? '◆' : b.id.slice(-1)}</text></svg>`
    + `${b.bloqueada ? '<b class="sello">🔒</b>' : ''}</span>`;
}

/** La barra de fuerzas, bajo el reloj: los hombres en pie de tu bando (a la izquierda, azul) y del enemigo (a la derecha, rojo), cada uno sobre los
 * que entraron. Antes de empezar no se ve al enemigo, y no se enseña. */
function htmlFuerzas(paso: Paso, lado: Lado): string {
  if (paso.fase !== 'en_curso' && paso.fase !== 'acabada') return '';
  const { tuyos, suyos } = fuerzas(paso.bloques, lado), pct = (f: { quedan: number; de: number }) => (f.de ? Math.round((100 * f.quedan) / f.de) : 0);
  return `<div class="bt-fuerzas" title="Fuerzas: hombres en pie de cada bando, sobre los que entraron"><b class="a">${tuyos.quedan}</b><span class="bt-fuerza a"><i style="width:${pct(tuyos)}%"></i></span><span class="bt-fuerza d"><i style="width:${pct(suyos)}%"></i></span><b class="d">${suyos.quedan}</b></div>`;
}

/** La cima: el reloj en una sola barra (con lo que queda de la fase) y bajo ella las fuerzas; en una caravana, los carros en dos grupos (los tuyos y los suyos,
 * con cuántos tiene cada bando) y, donde hay banderas, las banderas igual; y una barra por cada toma o aseguramiento en marcha. Antes de
 * empezar, debajo, qué hacer. */
export function htmlCima(paso: Paso, lado: Lado, quedan: number, fraccion: number, carrosElegidos: ReadonlySet<string> | null): string {
  const reloj = `${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, '0')}`;
  const titulo = { esperando: 'Esperando a los demás', preparacion: 'Preparación', en_curso: 'Para el final', acabada: 'Acabada' }[paso.fase];
  const barra = `<div class="bt-reloj" title="${titulo}"><span class="ord-greca-tit">${titulo}</span><span class="bt-reloj-barra"><i style="width:${Math.round(fraccion * 100)}%"></i></span><b>${paso.plazo ? reloj : ''}</b></div>${htmlFuerzas(paso, lado)}`;
  const ayuda = sinEmpezar(paso.fase) ? '<p class="bt-ayuda">Elige una escuadra (abajo o en el campo) y colócala con clic derecho dentro del rectángulo</p>' : '';
  const cs = paso.carros, bs = paso.banderas;
  if (!cs.length && !bs.length) return barra + ayuda;
  /** Dos grupos de piezas (las tuyas y las suyas) con cuántas tiene cada bando. */
  const grupos = (tus: string, suyas: string, tuyos: string[], suyos: string[], tienes: number, total: number, entre = 'tienes · tienen') => `<div class="bt-carros"><span class="bt-grupo"><small>${tus}</small><span>${tuyos.join('')}</span></span>
    <span class="bt-cuenta"><b class="a">${tienes}</b><small>${entre}</small><b class="d">${total - tienes}</b></span>
    <span class="bt-grupo"><small>${suyas}</small><span>${suyos.join('')}</span></span></div>`;
  const carros = cs.length ? grupos('Tus carros', 'Los suyos', cs.filter((c) => c.de === lado).map((c) => htmlCarroCima(c, lado, !!carrosElegidos?.has(c.id))), cs.filter((c) => c.de !== lado).map((c) => htmlCarroCima(c, lado, false)), cs.filter((c) => (c.asegurado ?? c.dueno) === lado).length, cs.length) : '';
  // la del centro de un pueblo, con las de quien la tiene (de nadie, con las suyas)
  const tuya = (b: BanderaVisto) => (b.centro ? b.dueno === lado : b.de === lado);
  // las hogueras: apagadas y encendidas
  const apagada = (b: BanderaVisto) => b.dueno !== b.de, hogueras = bs.some((b) => b.hoguera);
  const banderas = !bs.length ? '' : hogueras
    ? grupos('Apagadas', 'Encendidas', bs.filter(apagada).map((b) => htmlBanderaCima(b, lado)), bs.filter((b) => !apagada(b)).map((b) => htmlBanderaCima(b, lado)), bs.filter(apagada).length, bs.length, '·')
    : grupos('Tus banderas', 'Las suyas', bs.filter(tuya).map((b) => htmlBanderaCima(b, lado)), bs.filter((b) => !tuya(b)).map((b) => htmlBanderaCima(b, lado)), bs.filter((b) => b.dueno === lado).length, bs.length);
  const tomasBanderas = bs.filter((b) => b.disputado || b.tomando).map((b) => {
    const [texto, clase, cifra] = b.disputado ? [`Se lucha por ${nombreDeLaBandera(b, lado)}`, 'lucha', '⚔'] : [b.tomando === lado ? `${b.hoguera ? 'Apagas' : 'Tomas'} ${nombreDeLaBandera(b, lado)}` : `El enemigo toma ${nombreDeLaBandera(b, lado)}`, b.tomando === lado ? 'mia' : 'suya', `${b.progreso} %`];
    return `<div class="bt-toma ${clase}"><span>${texto}</span><span class="bt-toma-barra"><i style="width:${b.progreso}%"></i></span><b>${cifra}</b></div>`;
  }).join('');
  const tomas = tomasBanderas + cs.filter((c) => !c.asegurado && (c.disputado || c.tomando || c.asegurando)).map((c) => {
    const [texto, clase, pct, cifra] = c.disputado ? ['Se lucha por un carro', 'lucha', c.progreso, '⚔']
      : c.tomando ? [c.tomando === lado ? 'Tomas un carro' : 'El enemigo toma uno de tus carros', c.tomando === lado ? 'mia' : 'suya', c.progreso, `${c.progreso} %`]
        : [c.dueno === lado ? 'Aseguras un carro' : 'El enemigo asegura un carro', c.dueno === lado ? 'mia' : 'suya', (100 * c.asegurando) / 60, `${c.asegurando} de 60 s`];
    return `<div class="bt-toma ${clase}"><span>${texto}</span><span class="bt-toma-barra"><i style="width:${Math.round(pct)}%"></i></span><b>${cifra}</b></div>`;
  }).join('');
  // acabada la batalla, ya no se toma nada: sin barras de toma (Víctor, 2026-12-14)
  return barra + ayuda + carros + banderas + (tomas && paso.fase !== 'acabada' ? `<div class="bt-tomas">${tomas}</div>` : '');
}

/** Las pestañas de encima de las cartas: una por grupo guardado (Mayús+número lo guarda, el número lo elige; encendida si es justo la elegida)
 * y, si hay escuadras ociosas, el botón con cuántas son (`.` salta a la siguiente). */
export function htmlPestanas(grupos: { n: number; cuantas: number; elegido: boolean }[], ociosas: number, teclas: Tabla = POR_DEFECTO()): string {
  const k = (id: string) => nombreDeTecla(teclas[id]!);
  return grupos.map((g) => `<button type="button" class="bc-pestana${g.elegido ? ' elegida' : ''}" data-grupo="${g.n}" title="Grupo ${g.n}: ${g.cuantas} ${g.cuantas === 1 ? 'escuadra' : 'escuadras'} (${k(`grupo${g.n}`)}; Mayús+${k(`grupo${g.n}`)} lo guarda)">${g.n}<small>${g.cuantas}</small></button>`).join('')
    + (ociosas ? `<button type="button" class="bc-pestana bc-ociosas" title="Escuadras ociosas: quietas y sin combatir (${k('ociosa')} salta a la siguiente; Mayús+${k('ociosa')} las elige todas)">⏸<small>${ociosas}</small></button>` : '');
}

/** Lo que se hace con el ratón, en el panel de teclas solo para leerlo (no se cambia). */
const RATON = `<section class="bk-raton"><h4>Ratón</h4>${[
  ['Mover o atacar', 'Clic derecho'], ['Desplegar en línea', 'Derecho y arrastrar'], ['Encadenar', 'Mayús+clic derecho'],
  ['Llevar el grupo tal cual', 'Alt+arrastrar'], ['Llevarlo girando', 'Alt+Ctrl+arrastrar'],
].map(([que, como]) => `<div class="bk-fila"><span>${que}</span><kbd class="bk-tecla">${como}</kbd></div>`).join('')}</section>`;

/** El panel de teclas: las acciones por secciones, cada una con su tecla en una placa (pulsarla es cambiarla: la siguiente tecla que pulses
 * será la suya), el motivo si esa tecla no vale, la leyenda de Mayús y «Restablecer». Los gizmos (F11), solo con `conGizmos` (la mesa). Al final,
 * la calidad de la imagen (`CALIDADES` de `vistaCampo.ts`), con `calidad` marcada. */
export function htmlTeclas(tabla: Tabla, capturando: string | null, error: string, conGizmos = false, calidad = 'alta'): string {
  const acciones = conGizmos ? ACCIONES : ACCIONES.filter((a) => a.id !== 'gizmos');
  const secciones = [...new Set(acciones.map((a) => a.seccion))].map((s) => `<section><h4>${s}</h4>${acciones.filter((a) => a.seccion === s).map((a) => `<div class="bk-fila"><span>${a.nombre}</span><button type="button" class="bk-tecla${capturando === a.id ? ' esperando' : ''}" data-tecla="${a.id}"${a.fija ? ' disabled title="Esta no se cambia"' : ''}>${capturando === a.id ? 'Pulsa…' : `${a.ctrl ? 'Ctrl+' : ''}${nombreDeTecla(tabla[a.id]!)}`}</button></div>`).join('')}</section>`).join('');
  return `<div class="bk-cab"><h3>Teclas</h3><button type="button" class="bk-cerrar" data-cerrar title="Cerrar (Esc)">×</button></div>
    <div class="bk-lista">${secciones}${RATON}<section class="bk-calidad"><h4>Imagen</h4><div class="bk-fila"><span>Calidad</span>${[['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']].map(([c, nombre]) => `<button type="button" class="bk-tecla${c === calidad ? ' esperando' : ''}" data-calidad="${c}" title="${c === 'alta' ? 'La más nítida' : c === 'media' ? 'Menos píxeles: más ligera' : 'La más ligera, sin suavizar los bordes (del todo, en la próxima batalla)'}">${nombre}</button>`).join('')}</div></section></div>
    <p class="bk-nota">Pulsa una tecla para cambiarla y luego la nueva. Con Mayús, el grupo se guarda, las ociosas se eligen todas y la cámara va más deprisa.</p>
    ${error ? `<p class="bk-error">${error}</p>` : ''}
    <button type="button" class="bk-restablecer" data-restablecer>Restablecer</button>`;
}
