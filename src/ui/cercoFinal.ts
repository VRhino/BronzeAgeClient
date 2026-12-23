// El final de un cerco, a pantalla completa (maqueta aprobada por Víctor; estilos en `estilos/cerco.css`): las cartas para decidir qué hacer con la ciudad tomada y, cuando el cerco
// se acaba, cómo quedáis. Lo ven los que estaban metidos en él; los demás, por los avisos.
import { instanteDeMundo, type ProyeccionJugador } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { RECURSO_NOMBRE, faccionColor } from '../paletas';
import type { CercoDeMapa, EventoDominio } from '../tiposDominio';
import type { Ejecutar } from './cerco';
import { MOTIVO } from './cercoAvisos';
import { cercoActual, ciudadDe, reglasCerco, type ReglasCerco } from './cercoReglas';
import { confirmar } from './dialogo';
import { ritmoDelMundo } from './estadoCliente';
import { nombreDeFaccion } from './interaccionAjena';
import { miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import { acto, banda, cuantos, escapar, lacre, letrero, nota, recursos } from './piezas';
import { pintar } from './repintado';
import { reloj, segundosParaEntrar } from './saqueo';

type Finales = NonNullable<NonNullable<CercoDeMapa['campamento']>['finales']>;

/** Los cercos como se vieron por última vez, y en cuáles estás metido: al acabarse uno ya no llega, y su final se cuenta con esto. */
const vistos = new Map<string, CercoDeMapa>(), metido = new Set<string>();
/** Las decisiones que has apartado con la ✕. */
const cerradas = new Set<string>();
let acabado: { cerco: CercoDeMapa; motivo: number } | null = null;
/** El tributo que se está eligiendo: qué recurso y qué parte del máximo, de 0 a 1. */
let paga = '', parte = 1;

const eliges = (p: ProyeccionJugador, c: CercoDeMapa): boolean => c.atacanteId === p.faccionId && (c.liderId === p.heroeId || p.facciones.find((f) => f.id === p.faccionId)?.reyId === p.heroeId);
const estasMetido = (p: ProyeccionJugador, c: CercoDeMapa): boolean =>
  (c.defensoraId === p.faccionId ? p.asentamientos[0]?.id === c.asentamientoId || p.heroe.residenciaId === c.asentamientoId : cercoActual(p)?.id === c.id || eliges(p, c));

export function reabrirFinal(cercoId: string, p: ProyeccionJugador, ejecutar: Ejecutar): void { cerradas.delete(cercoId); pintarFinal(p, ejecutar); }

/** Un cerco se acaba (`cerco.acabado`): su tablero sale al repintar, si estabas en él. */
export function anotarFinal(e: EventoDominio): void {
  const q = (e.payload ?? {}) as Record<string, unknown>, cerco = vistos.get(String(q['cercoId'])), motivo = Number(q['motivo'] ?? 0);
  if (cerco && metido.has(cerco.id) && motivo >= MOTIVO.hambre) acabado = { cerco, motivo };
}

const cabeza = (d: string, titulo: string, texto: string, malo: boolean, sello = ''): string => `<div class="cerco-cab${malo ? ' r' : ''}">${dibujo(d)}<span><h2>${escapar(titulo)}</h2><p>${escapar(texto)}</p></span>${sello}<button type="button" class="losa-x" data-final="cerrar" aria-label="Cerrar">✕</button></div>${banda}`;
const linea = (d: string, texto: string, faccion?: string): string => `<li>${dibujo(d, faccion)}<span>${texto}</span></li>`;
const dias = (minutos: number): string => cuantos(Math.round(minutos / 1440), 'día');
const enLista = (x: Record<string, number>): [string, number][] => Object.entries(x).map(([r, n]): [string, number] => [r, Math.floor(n)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);

/** Lo que daría de tributo al día, a lo más, cada recurso que produce. */
const tributos = (f: Finales): [string, number][] => enLista(Object.fromEntries(Object.entries(f.tributoMaximo).map(([x, n]) => [x, n * 1440 * ritmoDelMundo()])));

function textoDeTributo(f: Finales, r: ReglasCerco): string {
  const maximo = tributos(f).find(([x]) => x === paga)?.[1] ?? 0, tanto = Math.round(parte * r.tributoMaximo * 100);
  return tanto && maximo ? `${tanto} %: ${miles(Math.round(maximo * parte))} al día` : 'Sin tributo';
}

function htmlElegir(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): string {
  const ciudad = ciudadDe(p, c.asentamientoId), rival = escapar(nombreDeFaccion(p, c.defensoraId)), f = c.campamento?.finales, tuya = eliges(p, c), sello = lacre('', 'r');
  const nivel = `ciudad${Math.max(1, Math.min(5, ciudad.nivel))}`, noCapital = f?.sinVasallaje === 'cerco.no_es_la_capital', yaVasalla = f?.sinVasallaje !== undefined && !noCapital, lista = f ? tributos(f) : [];
  if (!lista.some(([x]) => x === paga)) paga = lista[0]?.[0] ?? '';
  const boton = (fin: number, texto: string, d: string, apagado = false): string => (tuya ? acto(texto, `data-final="${fin}"`, { id: d, clase: 'fuerte', apagado }) : '');
  const oro = f?.oro ? linea('r-oro', `<b>${miles(Math.floor(f.oro))}</b> de oro para las ciudades donde vivís`) : '', saqueo = enLista(f?.saqueo ?? {});
  return `<section class="cerco-tablero tres" role="dialog" aria-label="Qué hacer con ${escapar(ciudad.nombre)}">${cabeza('laurel', `Habéis tomado ${ciudad.nombre}`, tuya ? 'Decide qué hacer con ella.' : 'Vuestro Rey está decidiendo.', false, sello)}<div class="cerco-cartas${noCapital ? ' dos' : ''}">
    <article>${dibujo(nivel)}<h3>Quedársela</h3><ul>${linea('territorio', 'Pasa a ser vuestra')}${oro}${linea('alijo', 'El almacén del campamento va a la ciudad')}</ul>${boton(1, 'Quedársela', 'corona')}</article>
    <article>${dibujo('cofre')}<h3>Saquearla</h3><ul>${oro}${saqueo.length ? linea('caravana', `Y lo que cabe en los carros: ${recursos(saqueo)}`) : linea('caravana', 'No cabe nada más en los carros')}${linea(nivel, `Sigue siendo de ${rival}, y descansa ${dias(r.descansoMinutos)}`, faccionColor(c.defensoraId, p.facciones))}</ul>${boton(2, 'Saquearla', 'cofre')}</article>
    ${noCapital ? '' : `<article class="${yaVasalla ? 'no' : ''}">${dibujo('unidas')}<h3>Hacer vasalla a ${rival}</h3>${yaVasalla ? `<ul>${linea('candado', 'Ya es vasalla de otra Facción')}</ul>` : `<ul>${linea('corona', 'Habéis tomado su capital')}${linea('relacion', 'Acaba la guerra')}${linea('candado', `No puede rebelarse en ${dias(r.sinRebelionMinutos)}`)}</ul>
      ${tuya && f && lista.length ? `<div class="cerco-tributo"><span>Tributo de lo que produce</span><div>${lista.map(([x]) => `<button type="button" data-paga="${x}" aria-pressed="${paga === x}" aria-label="${escapar(RECURSO_NOMBRE[x] ?? x)}"${letrero(RECURSO_NOMBRE[x] ?? x)}>${dibujo(`r-${x}`)}</button>`).join('')}</div><input type="range" name="tributo" min="0" max="${Math.round(r.tributoMaximo * 100)}" aria-label="Tributo, por ciento"><b data-tributo></b></div>` : ''}`}${boton(3, 'Hacerla vasalla', 'unidas', yaVasalla)}</article>`}
    </div>${noCapital ? nota(dibujo('corona'), `Hacer vasalla a ${nombreDeFaccion(p, c.defensoraId)} pide su capital`, 'Con otra ciudad no se puede.') : ''}<p class="cerco-si">${tuya ? 'Si no se elige a tiempo, os la quedáis.' : `Lo elige vuestro Rey o ${escapar(nombreDeHeroe(p, c.liderId))}.`}</p><p class="losa-fallo" data-campo="error-final" role="alert"></p></section>`;
}

function htmlCae(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): string {
  const ciudad = ciudadDe(p, c.asentamientoId), rival = nombreDeFaccion(p, c.atacanteId), capital = p.facciones.find((f) => f.id === p.faccionId)?.capitalId === c.asentamientoId;
  return `<section class="cerco-tablero" role="dialog" aria-label="${escapar(ciudad.nombre)} ha caído">${cabeza('ruinas', `${ciudad.nombre} ha caído`, `${rival} está decidiendo.`, true, lacre('', 'r'))}<div class="cerco-que">
    ${nota(dibujo(`ciudad${Math.max(1, Math.min(5, ciudad.nivel))}`), 'Puede quedársela', `Pasaría a ser de ${escapar(rival)}.`)}${nota(dibujo('cofre'), 'Puede saquearla', `Seguiría siendo vuestra, con el almacén a medias y ${dias(r.descansoMinutos)} de descanso.`)}
    ${capital ? nota(dibujo('unidas'), 'Puede haceros sus vasallos', `Es vuestra capital. Acabaría la guerra, con un tributo de hasta el ${Math.round(r.tributoMaximo * 100)} %.`) : ''}${nota(dibujo('candado'), 'Mientras decide, nada sale de la ciudad', 'Ni lo que hay en ella ni quien está dentro.')}</div></section>`;
}

/** Cómo queda cada bando: dibujo, título, línea, si es malo y las notas. */
function htmlAcabado(p: ProyeccionJugador, c: CercoDeMapa, motivo: number, r: ReglasCerco): string {
  const ciudad = ciudadDe(p, c.asentamientoId), nombre = ciudad.nombre, atacas = c.atacanteId === p.faccionId, rival = nombreDeFaccion(p, atacas ? c.defensoraId : c.atacanteId), f = c.campamento?.finales, oro: [string, number][] = f?.oro ? [['oro', Math.floor(f.oro)]] : [];
  const mitad = enLista(Object.fromEntries(Object.entries(c.campamento?.almacen ?? {}).map(([x, n]) => [x, n * r.fraccionBotinDelDefensor])));
  const veto = `${dias(r.vetoMinutos)}`, descansa = ciudad.descanso && ciudad.descanso.hasta > p.instante, vuelve = nota(dibujo('hogar'), 'La tropa de guardia vuelve a su base', 'Quien estaba dentro sale a la puerta, con lo suyo.');
  const castigo = `${nota(dibujo('alijo'), `La mitad del almacén es de ${rival}`, `La otra mitad se ha perdido.${mitad.length ? `<br>${recursos(mitad)}` : ''}`)}${nota(dibujo('candado'), `${veto[0]!.toUpperCase()}${veto.slice(1)} sin volver a cercarla`, 'Otra ciudad sí.')}`;
  const porCerrar = ciudad.brechas.length ? nota(dibujo('brecha'), `${cuantos(ciudad.brechas.length, 'brecha')} por cerrar`, 'Ciérralas antes de que venga otro.') : '';
  const premio = `${nota(dibujo('alijo'), 'La mitad de su almacén es vuestra', 'Lo que quepa en la ciudad.')}${nota(dibujo('candado'), `${rival} no puede volver en ${veto}`, 'Contra esta ciudad.')}${descansa ? nota(dibujo('defensa'), `La ciudad descansa ${dias(r.descansoMinutos)}`, `Hasta entonces solo la asalta quien pese más que ${escapar(rival)}.`) : ''}${porCerrar}`;
  const FINES: Record<number, [string, string, string, boolean, string]> = atacas ? {
    [MOTIVO.hambre]: ['carpa', 'El cerco se ha levantado', 'Un día entero sin comida.', true, `${vuelve}${nota(dibujo('alijo'), 'Lo que costó plantarlo no vuelve', 'Tampoco lo que quedaba en el almacén.')}${nota(dibujo('relacion'), 'Sin castigo', 'Podéis volver a cercarla cuando queráis.')}`],
    [MOTIVO.perdido]: ['ruinas', `${nombre} resiste`, 'El cerco se ha levantado.', true, `${castigo}${descansa ? nota(dibujo('defensa'), `${nombre} descansa ${dias(r.descansoMinutos)}`, 'Hasta entonces solo la asalta quien pese más que vosotros.') : ''}${vuelve}`],
    [MOTIVO.noPresentado]: ['ruinas', 'No fue nadie al asalto', 'El cerco se ha levantado.', true, `${nota(dibujo('relacion'), `Vuestra reputación baja ${-r.noPresentarseReputacion}`, 'Es el precio de no presentarse.', '', 'grave')}${castigo}${vuelve}`],
    [MOTIVO.quedarsela]: [`ciudad${Math.max(1, Math.min(5, ciudad.nivel))}`, `${nombre} es vuestra`, 'Su gente tardará en obedecer: cuidad el Orden los primeros días.', false, `${oro.length ? nota(dibujo('r-oro'), 'Oro para las ciudades donde vivís', recursos(oro)) : ''}${nota(dibujo('alijo'), 'El almacén del campamento', 'Ha pasado a la ciudad, lo que cabía.')}`],
    [MOTIVO.saquearla]: ['cofre', `${nombre}, saqueada`, `Sigue siendo de ${rival}.`, false, `${nota(dibujo('caravana'), 'Vuestro botín', recursos([...oro, ...enLista(f?.saqueo ?? {})]) || 'No había nada que llevarse.')}${nota(dibujo('defensa'), `La ciudad descansa ${dias(r.descansoMinutos)}`, 'Hasta entonces solo la asalta quien pese más que vosotros.')}`],
    [MOTIVO.vasalla]: ['unidas', `${rival} es vuestra vasalla`, 'Ha acabado la guerra.', false, nota(dibujo('candado'), `No puede rebelarse en ${dias(r.sinRebelionMinutos)}`, 'El tributo, si lo hay, lo veis en Facción.')],
  } : {
    [MOTIVO.hambre]: ['laurel', `${rival} se ha ido`, 'Su campamento se quedó sin comida.', false, porCerrar || nota(dibujo('defensa'), 'La muralla está entera', '')],
    [MOTIVO.perdido]: ['laurel', `${nombre} aguanta`, `El cerco de ${rival} se ha levantado.`, false, premio],
    [MOTIVO.noPresentado]: ['laurel', `${nombre} aguanta`, `${rival} no se presentó al asalto.`, false, premio],
    [MOTIVO.quedarsela]: ['ruinas', `${nombre} ya no es vuestra`, `${rival} se la queda.`, true, nota(dibujo('hogar'), 'Quien estaba dentro sale a la puerta', 'Con lo suyo. Quien vivía allí necesita otra residencia.')],
    [MOTIVO.saquearla]: ['ruinas', `${rival} ha saqueado ${nombre}`, 'Sigue siendo vuestra.', true, `${nota(dibujo('alijo'), 'El almacén se ha quedado a medias', 'También se han llevado oro.')}${nota(dibujo('defensa'), `La ciudad descansa ${dias(r.descansoMinutos)}`, `Hasta entonces solo la asalta quien pese más que ${escapar(rival)}.`)}`],
    [MOTIVO.vasalla]: ['unidas', `Sois vasallos de ${rival}`, 'Ha acabado la guerra. La ciudad sigue siendo vuestra.', true, nota(dibujo('candado'), `No podéis rebelaros en ${dias(r.sinRebelionMinutos)}`, 'El tributo, si lo hay, lo veis en Facción.')],
  };
  const [d, titulo, texto, malo, notas] = FINES[motivo]!;
  return `<section class="cerco-tablero" role="dialog" aria-label="${escapar(titulo)}">${cabeza(d, titulo, texto, malo)}<div class="cerco-que">${notas}</div><div class="losa-pie">${acto('Entendido', 'data-final="cerrar"', { clase: 'fuerte' })}</div></section>`;
}

function cablear(raiz: HTMLElement, p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco, ejecutar: Ejecutar): void {
  const repintar = (): void => pintarFinal(p, ejecutar), f = c.campamento?.finales;
  raiz.querySelectorAll<HTMLButtonElement>('[data-paga]').forEach((b) => b.addEventListener('click', () => { paga = b.dataset.paga!; repintar(); }));
  raiz.querySelector<HTMLInputElement>('[name="tributo"]')?.addEventListener('input', (ev) => { parte = Number((ev.target as HTMLInputElement).value) / 100 / r.tributoMaximo; poner(raiz, c, r); });
  raiz.querySelectorAll<HTMLButtonElement>('[data-final]').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.final === 'cerrar') { if (acabado) acabado = null; else cerradas.add(c.id); repintar(); return; }
    const fin = Number(b.dataset.final), tributo = fin === 3 && paga && parte > 0 ? { tributoRecurso: paga, tributoPorMinuto: (f?.tributoMaximo[paga] ?? 0) * parte } : {}, rival = nombreDeFaccion(p, c.defensoraId), ciudad = ciudadDe(p, c.asentamientoId).nombre;
    const [titulo, aceptar] = ({ 1: [`¿Quedaros con ${ciudad}?`, 'Quedársela'], 2: [`¿Saquear ${ciudad}?`, 'Saquearla'], 3: [`¿Hacer vasalla a ${rival}?`, 'Hacerla vasalla'] } as Record<number, [string, string]>)[fin]!;
    if (!await confirmar('No se puede cambiar después.', { titulo, aceptar })) return;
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
  for (const c of p.cercos ?? []) { vistos.set(c.id, c); metido[estasMetido(p, c) ? 'add' : 'delete'](c.id); }
  const r = reglasCerco(() => pintarFinal(p, ejecutar)), decide = (p.cercos ?? []).find((c) => c.eleccionHasta && c.eleccionHasta > p.instante && metido.has(c.id) && !cerradas.has(c.id));
  const c = acabado?.cerco ?? decide, html = !r || !c ? '' : acabado ? htmlAcabado(p, c, acabado.motivo, r) : c.atacanteId === p.faccionId ? htmlElegir(p, c, r) : htmlCae(p, c, r);
  let sala = document.querySelector<HTMLElement>('body > .cerco-sala');
  clearTimeout(tic);
  if (!html) { sala?.remove(); return; }
  if (!sala) { sala = document.createElement('div'); sala.className = 'cerco-sala losa'; document.body.append(sala); }
  if (p.faccionId) sala.style.setProperty('--faccion', faccionColor(p.faccionId, p.facciones));
  sala.style.setProperty('--otra', faccionColor(c!.atacanteId === p.faccionId ? c!.defensoraId : c!.atacanteId, p.facciones));
  pintar(sala, html, () => cablear(sala, p, c!, r!, ejecutar), c!.id);
  poner(sala, c!, r!);
  if (!acabado) tic = setTimeout(() => pintarFinal(p, ejecutar), 1000);
}
