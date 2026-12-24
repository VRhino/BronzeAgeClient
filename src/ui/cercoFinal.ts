// El final de un cerco, a pantalla completa (maqueta aprobada por Víctor; estilos en `estilos/cerco.css`): las cartas para decidir qué hacer con la ciudad tomada y, cuando el cerco
// se acaba, cómo quedáis. Lo ven los que estaban metidos en él; los demás, por los avisos.
import { instanteDeMundo, type ProyeccionJugador } from '../apiCliente';
import { ciudadDeNivel, dibujo } from '../dibujos/dibujos';
import { RECURSO_NOMBRE, faccionColor } from '../paletas';
import type { CercoDeMapa, EventoDominio } from '../tiposDominio';
import type { Ejecutar } from './cerco';
import { MOTIVO } from './cercoAvisos';
import { arrasadaAun, cercoActual, ciudadDe, cuando, diaDe, nivelTrasArrasar, reglasCerco, type Ciudad, type ReglasCerco } from './cercoReglas';
import { confirmar } from './dialogo';
import { losQueMasAyudaron } from './cercoTablon';
import { ritmoDelMundo } from './estadoCliente';
import { ROMANO } from './faccionComun';
import { nombreDeFaccion } from './interaccionAjena';
import { miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import { acto, banda, cuantos, escapar, lacre, letrero, nota, recursos } from './piezas';
import { minutosDeProteccion } from './proteccionPlaza';
import { pintar } from './repintado';
import { reloj, segundosParaEntrar } from './saqueo';

type Finales = NonNullable<NonNullable<CercoDeMapa['campamento']>['finales']>;

/** Un cerco y su ciudad, con la gente y el oro que tenía si es la tuya. */
interface Visto { cerco: CercoDeMapa; ciudad: Ciudad; almas?: number; oro?: number }
/** Los cercos como se vieron por última vez, y en cuáles estás metido: al acabarse uno ya no llega, y su final se cuenta con esto. */
const vistos = new Map<string, Visto>(), metido = new Set<string>();
/** Las decisiones que has apartado con la ✕. */
const cerradas = new Set<string>();
let acabado: { visto: Visto; motivo: number; en: number } | null = null;
/** El tributo que se está eligiendo: qué recurso y qué parte del máximo, de 0 a 1. */
let paga = '', parte = 1;

const eliges = (p: ProyeccionJugador, c: CercoDeMapa): boolean => c.atacanteId === p.faccionId && (c.liderId === p.heroeId || p.facciones.find((f) => f.id === p.faccionId)?.reyId === p.heroeId);
const estasMetido = (p: ProyeccionJugador, c: CercoDeMapa): boolean =>
  (c.defensoraId === p.faccionId ? p.asentamientos[0]?.id === c.asentamientoId || p.heroe.residenciaId === c.asentamientoId : cercoActual(p)?.id === c.id || eliges(p, c));

export function reabrirFinal(cercoId: string, p: ProyeccionJugador, ejecutar: Ejecutar): void { cerradas.delete(cercoId); pintarFinal(p, ejecutar); }

/** Un cerco se acaba (`cerco.acabado`): su tablero sale al repintar, si estabas en él. */
export function anotarFinal(e: EventoDominio): void {
  const q = (e.payload ?? {}) as Record<string, unknown>, visto = vistos.get(String(q['cercoId'])), motivo = Number(q['motivo'] ?? 0);
  if (visto && metido.has(visto.cerco.id) && motivo >= MOTIVO.hambre) acabado = { visto, motivo, en: instanteDeMundo() ?? 0 };
}

const cabeza = (d: string, titulo: string, texto: string, malo: boolean, sello = '', faccion = ''): string => `<div class="cerco-cab${malo ? ' r' : ''}">${dibujo(d, faccion)}<span><h2>${escapar(titulo)}</h2><p>${escapar(texto)}</p></span>${sello}<button type="button" class="losa-x" data-final="cerrar" aria-label="Cerrar">✕</button></div>${banda}`;
const linea = (d: string, texto: string, faccion?: string): string => `<li>${dibujo(d, faccion)}<span>${texto}</span></li>`;
const dias = (minutos: number): string => cuantos(Math.round(minutos / 1440), 'día');
export const htmlGana = (cosas: [dibujo: string, texto: string][]): string => `<div class="cerco-gana">${cosas.map(([d, t]) => `<div>${dibujo(d)}<small>${t}</small></div>`).join('')}</div>`;
/** Con lo que cuenta quien reconquista una ciudad suya. */
export const htmlVentaja = (): string => htmlGana([['comision', 'Cercarla cuesta la mitad'], ['avisos', 'Vais los primeros en el turno'], ['laurel', 'No os piden prestigio']]);
/** La ciudad como era y como queda al arrasarla. */
const htmlBajada = (de: number, a: number, faccion: string): string => `<span class="cerco-baja">${dibujo(ciudadDeNivel(de), faccion)}<svg viewBox="0 0 34 24" aria-hidden="true"><path d="M3 8h15V2l13 10-13 10v-6H3z"/></svg>${dibujo(ciudadDeNivel(a, true), faccion)}</span>`;
const htmlCayo = (de: number, a: number, faccion: string): string => `<div class="cerco-cayo">${a ? `${htmlBajada(de, a, faccion)}<b>Del nivel ${ROMANO[de]} al ${ROMANO[a]}</b>` : dibujo('ruinas')}</div>`;
const enLista = (x: Record<string, number>): [string, number][] => Object.entries(x).map(([r, n]): [string, number] => [r, Math.floor(n)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);

/** Lo que daría de tributo al día, a lo más, cada recurso que produce. */
const tributos = (f: Finales): [string, number][] => enLista(Object.fromEntries(Object.entries(f.tributoMaximo).map(([x, n]) => [x, n * 1440 * ritmoDelMundo()])));

function textoDeTributo(f: Finales, r: ReglasCerco): string {
  const maximo = tributos(f).find(([x]) => x === paga)?.[1] ?? 0, tanto = Math.round(parte * r.tributoMaximo * 100);
  return tanto && maximo ? `${tanto} %: ${miles(Math.round(maximo * parte))} al día` : 'Sin tributo';
}

function htmlElegir(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): string {
  const ciudad = ciudadDe(p, c.asentamientoId), rival = escapar(nombreDeFaccion(p, c.defensoraId)), f = c.campamento?.finales, tuya = eliges(p, c), sello = lacre('', 'r');
  const queda = nivelTrasArrasar(r, ciudad.nivel), suyo = faccionColor(c.defensoraId, p.facciones), noCapital = f?.sinVasallaje === 'cerco.no_es_la_capital', yaVasalla = f?.sinVasallaje !== undefined && !noCapital, lista = f ? tributos(f) : [];
  if (!lista.some(([x]) => x === paga)) paga = lista[0]?.[0] ?? '';
  const boton = (fin: number, texto: string, d: string, apagado = false): string => (tuya ? acto(texto, `data-final="${fin}"`, { id: d, clase: 'fuerte', apagado }) : '');
  const oro = f?.oro ? linea('r-oro', `<b>${miles(Math.floor(f.oro))}</b> de oro para las ciudades donde vivís`) : '';
  return `<section class="cerco-tablero tres" role="dialog" aria-label="Qué hacer con ${escapar(ciudad.nombre)}">${cabeza('laurel', `Habéis tomado ${ciudad.nombre}`, tuya ? 'Decide qué hacer con ella.' : 'Vuestro Rey está decidiendo.', false, sello)}<div class="cerco-cartas${noCapital ? ' dos' : ''}">
    <article>${dibujo(ciudadDeNivel(ciudad.nivel))}<h3>Quedársela</h3><ul>${linea('territorio', 'Pasa a ser vuestra')}${oro}${linea('alijo', 'El almacén del campamento va a la ciudad')}</ul>${boton(1, 'Quedársela', 'corona')}</article>
    <article>${queda ? htmlBajada(ciudad.nivel, queda, suyo) : dibujo('ruinas')}<h3>Arrasarla</h3><ul>${queda ? linea('brecha', `Baja al nivel ${ROMANO[queda]}, sin muralla y con edificios rotos`) + linea(ciudadDeNivel(queda, true), `Sigue siendo de ${rival}. Nadie la asalta en ${dias(r.descansoArrasadaMinutos)}`, suyo)
      : linea('ruinas', 'Desaparece: solo quedan ruinas') + linea('hogar', noCapital ? `Su gente se va a otra ciudad de ${rival}` : 'Su gente tendrá que irse a otro sitio')}${oro}${linea('caravana', 'El almacén del campamento vuelve a los carros')}</ul>${boton(2, 'Arrasarla', 'ruinas')}</article>
    ${noCapital ? '' : `<article class="${yaVasalla ? 'no' : ''}">${dibujo('unidas')}<h3>Hacer vasalla a ${rival}</h3>${yaVasalla ? `<ul>${linea('candado', 'Ya es vasalla de otra Facción')}</ul>` : `<ul>${linea('corona', 'Habéis tomado su capital')}${linea('relacion', 'Acaba la guerra')}${linea('candado', `No puede rebelarse en ${dias(r.sinRebelionMinutos)}`)}</ul>
      ${tuya && f && lista.length ? `<div class="cerco-tributo"><span>Tributo de lo que produce</span><div>${lista.map(([x]) => `<button type="button" data-paga="${x}" aria-pressed="${paga === x}" aria-label="${escapar(RECURSO_NOMBRE[x] ?? x)}"${letrero(RECURSO_NOMBRE[x] ?? x)}>${dibujo(`r-${x}`)}</button>`).join('')}</div><input type="range" name="tributo" min="0" max="${Math.round(r.tributoMaximo * 100)}" aria-label="Tributo, por ciento"><b data-tributo></b></div>` : ''}`}${boton(3, 'Hacerla vasalla', 'unidas', yaVasalla)}</article>`}
    </div>${noCapital ? nota(dibujo('corona'), `Hacer vasalla a ${nombreDeFaccion(p, c.defensoraId)} pide su capital`, 'Con otra ciudad no se puede.') : ''}<p class="cerco-si">${tuya ? 'Si no se elige a tiempo, os la quedáis.' : `Lo elige vuestro Rey o ${escapar(nombreDeHeroe(p, c.liderId))}.`}</p><p class="losa-fallo" data-campo="error-final" role="alert"></p></section>`;
}

function htmlCae(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): string {
  const ciudad = ciudadDe(p, c.asentamientoId), rival = nombreDeFaccion(p, c.atacanteId), capital = p.facciones.find((f) => f.id === p.faccionId)?.capitalId === c.asentamientoId, queda = nivelTrasArrasar(r, ciudad.nivel);
  return `<section class="cerco-tablero" role="dialog" aria-label="${escapar(ciudad.nombre)} ha caído">${cabeza('ruinas', `${ciudad.nombre} ha caído`, `${rival} está decidiendo.`, true, lacre('', 'r'))}<div class="cerco-que">
    ${nota(dibujo(ciudadDeNivel(ciudad.nivel), 'var(--otra)'), 'Puede quedársela', `Tendríais ${dias(r.plazoReconquistaMinutos)} para reconquistarla con ventaja.`)}${nota(dibujo(queda ? ciudadDeNivel(queda, true) : 'ruinas'), 'Puede arrasarla', queda ? `Seguiría siendo vuestra, pero en el nivel ${ROMANO[queda]}, sin muralla y con edificios rotos.` : 'Desaparecería: solo quedarían ruinas.')}
    ${capital ? nota(dibujo('unidas'), 'Puede haceros sus vasallos', `Es vuestra capital. Acabaría la guerra, con un tributo de hasta el ${Math.round(r.tributoMaximo * 100)} %.`) : ''}${nota(dibujo('candado'), 'Mientras decide, nada sale de la ciudad', 'Ni lo que hay en ella ni quien está dentro.')}</div></section>`;
}

/** La gente y el oro de una ciudad tuya. */
function cuentasDe(p: ProyeccionJugador, id: string): Pick<Visto, 'almas' | 'oro'> {
  const a = p.asentamientos.find((x) => x.id === id), g = a?.poblacion;
  return { almas: g && Math.floor(g.pesants + g.artesanos + g.nobleza), oro: a?.almacen?.['oro']?.cantidad };
}

/** Cómo os la dejan. */
function htmlArrasada(p: ProyeccionJugador, { cerco: c, ciudad: antes, almas = 0, oro = 0 }: Visto, queda: number, r: ReglasCerco): string {
  const ahora = cuentasDe(p, c.asentamientoId), hasta = arrasadaAun(p, ciudadDe(p, c.asentamientoId)), idas = almas - (ahora.almas ?? almas), llevado = Math.floor(oro - (ahora.oro ?? oro));
  return `${htmlCayo(antes.nivel, queda, faccionColor(c.defensoraId, p.facciones))}
    ${nota(dibujo('martillo'), 'Se repara a mitad de precio y de tiempo', 'Casas, granjas, leñeras y almacenes siguen en pie. Lo demás y la muralla, no.')}${idas > 0 ? nota(dibujo('compania'), `Se han ido ${miles(idas)} almas`, `No caben en el nivel ${ROMANO[queda]}.`) : ''}
    ${llevado > 0 ? nota(dibujo('r-oro'), `Se llevan ${miles(llevado)} de oro`, 'El resto del almacén sigue ahí.') : ''}${nota(dibujo('candado'), `Nadie puede asaltarla en ${dias(r.descansoArrasadaMinutos)}`, hasta === undefined ? '' : `Hasta ${diaDe(hasta)}.`)}`;
}

/** Cómo queda cada bando: dibujo, título, línea, si es malo y las notas. */
function htmlAcabado(p: ProyeccionJugador, visto: Visto, motivo: number, en: number, r: ReglasCerco): string {
  const c = visto.cerco, ciudad = ciudadDe(p, c.asentamientoId), nombre = visto.ciudad.nombre, queda = nivelTrasArrasar(r, visto.ciudad.nivel), atacas = c.atacanteId === p.faccionId, rival = nombreDeFaccion(p, atacas ? c.defensoraId : c.atacanteId), f = c.campamento?.finales, oro: [string, number][] = f?.oro ? [['oro', Math.floor(f.oro)]] : [];
  const mitad = enLista(Object.fromEntries(Object.entries(c.campamento?.almacen ?? {}).map(([x, n]) => [x, n * r.fraccionBotinDelDefensor])));
  const veto = `${dias(r.vetoMinutos)}`, descansa = ciudad.descanso && ciudad.descanso.hasta > p.instante, vuelve = nota(dibujo('hogar'), 'La tropa de guardia vuelve a su base', 'Quien estaba dentro sale a la puerta, con lo suyo.');
  const castigo = `${nota(dibujo('alijo'), `La mitad del almacén es de ${rival}`, `La otra mitad se ha perdido.${mitad.length ? `<br>${recursos(mitad)}` : ''}`)}${nota(dibujo('candado'), `${veto[0]!.toUpperCase()}${veto.slice(1)} sin volver a cercarla`, 'Otra ciudad sí.')}`;
  const porCerrar = ciudad.brechas.length ? nota(dibujo('brecha'), `${cuantos(ciudad.brechas.length, 'brecha')} por cerrar`, 'Ciérralas antes de que venga otro.') : '';
  const premio = `${nota(dibujo('alijo'), 'La mitad de su almacén es vuestra', 'Lo que quepa en la ciudad.')}${nota(dibujo('candado'), `${rival} no puede volver en ${veto}`, 'Contra esta ciudad.')}${descansa ? nota(dibujo('defensa'), `La ciudad descansa ${dias(r.descansoMinutos)}`, `Hasta entonces solo la asalta quien pese más que ${escapar(rival)}.`) : ''}${porCerrar}`;
  const FINES: Record<number, [string, string, string, boolean, string]> = atacas ? {
    [MOTIVO.hambre]: ['carpa', 'El cerco se ha levantado', 'Un día entero sin comida.', true, `${vuelve}${nota(dibujo('alijo'), 'Lo que costó plantarlo no vuelve', 'Tampoco lo que quedaba en el almacén.')}${nota(dibujo('relacion'), 'Sin castigo', 'Podéis volver a cercarla cuando queráis.')}`],
    [MOTIVO.perdido]: ['ruinas', `${nombre} resiste`, 'El cerco se ha levantado.', true, `${castigo}${descansa ? nota(dibujo('defensa'), `${nombre} descansa ${dias(r.descansoMinutos)}`, 'Hasta entonces solo la asalta quien pese más que vosotros.') : ''}${vuelve}`],
    [MOTIVO.noPresentado]: ['ruinas', 'No fue nadie al asalto', 'El cerco se ha levantado.', true, `${nota(dibujo('relacion'), `Vuestra reputación baja ${-r.noPresentarseReputacion}`, 'Es el precio de no presentarse.', '', 'grave')}${castigo}${vuelve}`],
    [MOTIVO.quedarsela]: [ciudadDeNivel(ciudad.nivel), `${nombre} es vuestra`, 'Su gente tardará en obedecer: cuidad el Orden los primeros días.', false, `${oro.length ? nota(dibujo('r-oro'), 'Oro para las ciudades donde vivís', recursos(oro)) : ''}${nota(dibujo('alijo'), 'El almacén del campamento', 'Ha pasado a la ciudad, lo que cabía.')}`],
    [MOTIVO.arrasarla]: ['laurel', queda ? `${nombre}, arrasada` : `${nombre} ya no existe`, queda ? `Sigue siendo de ${rival}. Nadie puede asaltarla en ${dias(r.descansoArrasadaMinutos)}.` : 'Solo quedan ruinas.', false,
      `${htmlCayo(visto.ciudad.nivel, queda, faccionColor(c.defensoraId, p.facciones))}${oro.length ? nota(dibujo('r-oro'), 'Oro para las ciudades donde vivís', recursos(oro)) : ''}${nota(dibujo('caravana'), 'El almacén del campamento', 'Ha vuelto a los carros, lo que cabía.')}`],
    [MOTIVO.vasalla]: ['unidas', `${rival} es vuestra vasalla`, 'Ha acabado la guerra.', false, nota(dibujo('candado'), `No puede rebelarse en ${dias(r.sinRebelionMinutos)}`, 'El tributo, si lo hay, lo veis en Facción.')],
  } : {
    [MOTIVO.hambre]: ['laurel', `${rival} se ha ido`, 'Su campamento se quedó sin comida.', false, porCerrar || nota(dibujo('defensa'), 'La muralla está entera', '')],
    [MOTIVO.perdido]: ['laurel', `${nombre} aguanta`, `El cerco de ${rival} se ha levantado.`, false, premio],
    [MOTIVO.noPresentado]: ['laurel', `${nombre} aguanta`, `${rival} no se presentó al asalto.`, false, premio],
    [MOTIVO.quedarsela]: [ciudadDeNivel(visto.ciudad.nivel), `${nombre} es de ${rival}`, 'Podéis reconquistarla, y con ventaja.', true, `${htmlVentaja()}${nota(dibujo('misiones'), `Desde ${cuando(en + minutosDeProteccion() * 60_000)}`, `Hasta entonces está protegida. Tenéis hasta ${diaDe(en + r.plazoReconquistaMinutos * 60_000)} para plantar el cerco.`)}
      ${nota(dibujo('ruinas'), 'Si alguien la arrasa antes, hay que esperar', `${dias(r.descansoArrasadaMinutos)} sin que la asalte nadie. Tampoco vosotros.`)}${nota(dibujo('hogar'), 'Quien estaba dentro sale a la puerta', 'Con lo suyo. Quien vivía allí necesita otra residencia.')}`],
    [MOTIVO.arrasarla]: queda ? ['ruinas', `Han arrasado ${nombre}`, `${rival} se ha ido y la ciudad sigue siendo vuestra.`, true, htmlArrasada(p, visto, queda, r)]
      : ['ruinas', `${nombre} ya no existe`, `${rival} la ha arrasado: solo quedan ruinas.`, true, nota(dibujo('hogar'), 'Quien vivía allí tiene otra casa', 'Otra ciudad vuestra o, si no os queda ninguna, el campamento más cercano.')],
    [MOTIVO.vasalla]: ['unidas', `Sois vasallos de ${rival}`, 'Ha acabado la guerra. La ciudad sigue siendo vuestra.', true, nota(dibujo('candado'), `No podéis rebelaros en ${dias(r.sinRebelionMinutos)}`, 'El tributo, si lo hay, lo veis en Facción.')],
  };
  const [d, titulo, texto, malo, notas] = FINES[motivo]!, perdida = !atacas && motivo === MOTIVO.quedarsela;
  return `<section class="cerco-tablero" role="dialog" aria-label="${escapar(titulo)}">${cabeza(d, titulo, texto, malo, perdida ? lacre(dias(r.plazoReconquistaMinutos), 'a') : '', perdida ? 'var(--otra)' : '')}<div class="cerco-que">${notas}</div>${losQueMasAyudaron(p, atacas ? c.clasificacion : c.clasificacionDefensora)}<div class="losa-pie">${acto('Entendido', 'data-final="cerrar"', { clase: 'fuerte' })}</div></section>`;
}

function cablear(raiz: HTMLElement, p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco, ejecutar: Ejecutar): void {
  const repintar = (): void => pintarFinal(p, ejecutar), f = c.campamento?.finales;
  raiz.querySelectorAll<HTMLButtonElement>('[data-paga]').forEach((b) => b.addEventListener('click', () => { paga = b.dataset.paga!; repintar(); }));
  raiz.querySelector<HTMLInputElement>('[name="tributo"]')?.addEventListener('input', (ev) => { parte = Number((ev.target as HTMLInputElement).value) / 100 / r.tributoMaximo; poner(raiz, c, r); });
  raiz.querySelectorAll<HTMLButtonElement>('[data-final]').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.final === 'cerrar') { if (acabado) acabado = null; else cerradas.add(c.id); repintar(); return; }
    const fin = Number(b.dataset.final), tributo = fin === 3 && paga && parte > 0 ? { tributoRecurso: paga, tributoPorMinuto: (f?.tributoMaximo[paga] ?? 0) * parte } : {}, rival = nombreDeFaccion(p, c.defensoraId), { nombre: ciudad, nivel } = ciudadDe(p, c.asentamientoId), ruinas = fin === 2 && nivelTrasArrasar(r, nivel) === 0;
    const [titulo, aceptar] = ({ 1: [`¿Quedaros con ${ciudad}?`, 'Quedársela'], 2: [`¿Arrasar ${ciudad}?`, 'Arrasarla'], 3: [`¿Hacer vasalla a ${rival}?`, 'Hacerla vasalla'] } as Record<number, [string, string]>)[fin]!;
    if (!await confirmar(ruinas ? 'La ciudad desaparece para siempre.' : 'No se puede cambiar después.', { titulo, aceptar, peligro: ruinas })) return;
    b.disabled = true;
    const mensaje = await ejecutar('elegirFinDeCerco', { heroeId: p.heroeId, cercoId: c.id, fin, ...tributo });
    b.disabled = false;
    const error = raiz.querySelector<HTMLElement>('[data-campo="error-final"]');
    if (error) error.textContent = mensaje ?? '';
  }));
}

/** Lo que cambia solo, el reloj y el tributo: fuera de lo que se repinta, para no quitarle la barra de la mano a quien la arrastra. */
function poner(sala: HTMLElement, c: CercoDeMapa, r: ReglasCerco): void {
  const sello = sala.querySelector('.cerco-cab .lacrado b'), barra = sala.querySelector<HTMLInputElement>('[name="tributo"]'), f = c.campamento?.finales;
  if (sello) sello.textContent = reloj(segundosParaEntrar(c.eleccionHasta!, instanteDeMundo() ?? 0));
  if (!barra || !f) return;
  barra.value = String(Math.round(parte * r.tributoMaximo * 100));
  sala.querySelector('[data-tributo]')!.textContent = textoDeTributo(f, r);
}

let tic: ReturnType<typeof setTimeout> | undefined;
/** Al cerrar la sesión. */
export function reiniciarFinal(): void {
  clearTimeout(tic);
  document.querySelector('body > .cerco-sala')?.remove();
  vistos.clear(); metido.clear(); cerradas.clear();
  acabado = null;
}

/** Pone, repinta o quita el tablero. Con cada refresco, en cualquier pantalla. */
export function pintarFinal(p: ProyeccionJugador, ejecutar: Ejecutar): void {
  for (const c of p.cercos ?? []) { vistos.set(c.id, { cerco: c, ciudad: ciudadDe(p, c.asentamientoId), ...cuentasDe(p, c.asentamientoId) }); metido[estasMetido(p, c) ? 'add' : 'delete'](c.id); }
  const r = reglasCerco(() => pintarFinal(p, ejecutar)), decide = (p.cercos ?? []).find((c) => c.eleccionHasta && c.eleccionHasta > p.instante && metido.has(c.id) && !cerradas.has(c.id));
  const c = acabado?.visto.cerco ?? decide, html = !r || !c ? '' : acabado ? htmlAcabado(p, acabado.visto, acabado.motivo, acabado.en, r) : c.atacanteId === p.faccionId ? htmlElegir(p, c, r) : htmlCae(p, c, r);
  let sala = document.querySelector<HTMLElement>('body > .cerco-sala');
  clearTimeout(tic);
  if (!html) { sala?.remove(); return; }
  if (!sala) { sala = document.createElement('div'); sala.className = 'cerco-sala losa'; document.body.append(sala); }
  if (p.faccionId) sala.style.setProperty('--faccion', faccionColor(p.faccionId, p.facciones));
  sala.style.setProperty('--otra', faccionColor(c!.atacanteId === p.faccionId ? c!.defensoraId : c!.atacanteId, p.facciones));
  pintar(sala, html, () => cablear(sala, p, c!, r!, ejecutar), c!.id);
  if (acabado) return;
  poner(sala, c!, r!);
  tic = setTimeout(() => pintarFinal(p, ejecutar), 1000);
}
