// Facción › Ciudades: cuántas caben, cada una con su Gobernador, su orden y su gente, y dentro de su ficha lo que tiene y hace ahora. El Rey nombra Gobernador desde aquí y elige la hora a
// la que os pueden asaltar.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento } from '../tiposDominio';
import { cablearCerco, htmlHora } from './cerco';
import { cercosDe, reglasCerco } from './cercoReglas';
import { confirmar } from './dialogo';
import { abre, lista, ROMANO, vista, type PestanaDeFaccion } from './faccionComun';
import { dibujoDeCiudad } from './faccionDiplomacia';
import { miFaccion, nombreDeFaccion, puedeTenerCargo, soyRey } from './faccionLogica';
import { htmlEfectosIconos } from './hudPlaza';
import { cuentaAtras, miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import { htmlTiraPequena } from './ordenPublico';
import { cargosDe, CARGOS, emblema } from './panelGobierno';
import { cuantos, escapar, letrero, nota, tropa } from './piezas';
import { htmlCuenco } from './raciones';
import { flujosDe } from './tipsPlaza';
import { alTocar, cifra, liderazgo, mandar, nombre, nombreDeRecurso, persona } from './ventanaPlaza';
import { recursosDelAlmacen } from './vistaCiudad';

/** Vuestras ciudades por dentro: la capital, delante; luego, las de más nivel. */
export function misCiudades(p: ProyeccionJugador): Asentamiento[] {
  const capital = miFaccion(p)?.capitalId;
  return [...(p.plazasPropias ?? [])].sort((a, b) => Number(b.id === capital) - Number(a.id === capital) || b.nivel - a.nivel || (a.nombre ?? '').localeCompare(b.nombre ?? ''));
}
const vecinosDe = (a: Asentamiento): number => Object.values(a.poblacion ?? {}).reduce((t, n) => t + Math.floor(n), 0);
const gobernador = (a: Asentamiento): string | null => a.cargos?.gobernadorId ?? null;

/** Lo que le urge a una ciudad (la cercan, se levanta o la tienen los rebeldes); vacío si nada. */
export function apuroDe(p: ProyeccionJugador, a: Asentamiento): string {
  if (a.tomada) return 'La tienen los rebeldes';
  const cercos = cercosDe(p, a.id);
  if (cercos.length) return `Cercada por ${lista(cercos.map((c) => nombreDeFaccion(p, c.atacanteId)))}`;
  if (!a.levantamiento) return '';
  const falta = cuentaAtras(a.levantamiento.batallaEn);
  return `Se levanta${falta ? ` en ${falta}` : ''}`;
}
export const ciudadesPiden = (p: ProyeccionJugador): number => misCiudades(p).filter((a) => apuroDe(p, a)).length;

export const SIN_CIUDADES = nota(dibujoA('ciudad1', 46), 'Aún no tenéis ninguna', 'La caravana para fundar la primera se llena entre todos en un campamento de mercenarios.');
const medalla = (n: number): string => `<span class="vp-medalla">${ROMANO[n] ?? n}</span>`;
/** La miniatura de una ciudad vuestra, con su nivel. */
const ciudadConNivel = (p: ProyeccionJugador, a: Asentamiento, alto: number): string => `<span class="fa-cdib">${dibujoDeCiudad(p, a.faccionId, a.nivel, alto)}${medalla(a.nivel)}</span>`;

function cartaDeCiudad(p: ProyeccionJugador, a: Asentamiento, i: number): string {
  const g = gobernador(a), apuro = apuroDe(p, a);
  return `<button type="button" class="fa-ciu${apuro ? ' r' : ''}" ${abre(`v/${a.id}`)}>${ciudadConNivel(p, a, 74)}<span class="fa-cdat"><b>${escapar(a.nombre ?? a.id)}${a.id === miFaccion(p)?.capitalId ? dibujoA('corona', 20) : ''}</b>
    <small>${g ? `${emblema('gobernador', 18)}${g === p.heroeId ? 'La gobiernas tú' : nombre(p, g)}` : '<strong>Sin Gobernador</strong>'}</small>${apuro ? `<em>${escapar(apuro)}</em>` : `<small>${cuantos(vecinosDe(a), 'vecino')}</small>`}</span>${a.tomada ? '' : htmlTiraPequena(a, `fc${i}`)}</button>`;
}

function htmlCupos(p: ProyeccionJugador): string {
  const f = miFaccion(p)!, cap = f.capFundacion;
  const casas = cap ? `<div class="fa-cupos"><span class="fa-casas"${letrero('Cuántas ciudades caben', ['Sube con el nivel de la Facción.', ...(cap.caravanas ? [`${cap.caravanas > 1 ? `${cap.caravanas} caravanas van` : 'Una caravana va'} a fundar otra.`] : [])])} tabindex="0">${
    Array.from({ length: Math.max(cap.cap, cap.plazas + cap.caravanas) }, (_, i) => (i < cap.plazas ? dibujoA('ciudad1', 32) : i < cap.plazas + cap.caravanas ? dibujoA('caravana', 28) : '<i></i>')).join('')}</span><b>${cap.plazas} de ${cuantos(cap.cap, 'ciudad').replace(/ciudads$/, 'ciudades')}</b></div>` : '';
  const niveles = (f.cuposDeNivel ?? []).map(({ nivel: n, cupo, ocupadas }) => `<span class="${cupo ? '' : 'fa-no'}"${letrero(`Ciudades de nivel ${ROMANO[n] ?? n}`, [cupo ? `Tenéis ${ocupadas} de las ${cupo} que caben con el nivel ${f.nivel} de la Facción.` : 'Ninguna todavía: hace falta más nivel de Facción.'])} tabindex="0"><b>${ROMANO[n] ?? n}</b><span>${
    Array.from({ length: Math.max(cupo, ocupadas, 1) }, (_, i) => `<i class="${i < ocupadas ? 'si' : ''}${cupo ? '' : ' fa-gris'}"></i>`).join('')}</span></span>`).join('');
  return `${casas}${niveles && `<div class="fa-niv">${niveles}</div>`}`;
}

function pintar(p: ProyeccionJugador): string {
  const l = misCiudades(p), r = reglasCerco(), hora = miFaccion(p)?.horaDeAsalto?.hora ?? r?.horaMinima;
  return `${htmlCupos(p)}${l.length ? '' : SIN_CIUDADES}
    <div class="fa-cius">${l.map((a, i) => cartaDeCiudad(p, a, i)).join('')}</div>
    ${hora === undefined || !l.length ? '' : `<div class="fa-abre">${dibujoA('ariete', 34)}<span><b>Os pueden asaltar a las ${hora}:00</b>La misma hora para todas vuestras ciudades.</span><button type="button" class="vp-liso" ${abre('hora')}>${soyRey(p) ? 'Cambiarla' : 'Ver la hora'}</button></div>`}`;
}

// ---------------------------------------------------------------- la ficha de una ciudad

function htmlAlmacen(a: Asentamiento): string {
  const pausados = new Set(a.consumoPausado ?? []), l = recursosDelAlmacen(a);
  if (!l.length) return '<p class="fa-nadie">Está vacío.</p>';
  return `<div class="fa-alm">${l.map(([r, x]) => {
    const { neto, lleno } = flujosDe(x), n = Math.round(neto * 10) / 10;
    return `<span${letrero(RECURSO_NOMBRE[r] ?? r, [x.capacidad > 0 ? `Caben ${miles(x.capacidad)}.` : '', n ? `${n > 0 ? 'Entran' : 'Se gastan'} ${cifra(Math.abs(n))} por minuto.` : 'Ni sube ni baja.', pausados.has(r) ? 'Consumo pausado: la gente no lo come.' : ''].filter(Boolean))} tabindex="0">${dibujoA(`r-${r}`, 30)}<b>${miles(x.cantidad)}</b><small class="${
      lleno ? 'bp-rojo' : n < 0 ? 'bp-rojo' : n ? 'bp-verde' : ''}">${lleno ? 'lleno' : n ? `${n > 0 ? '+' : '−'}${cifra(Math.abs(n))}/min` : 'igual'}</small></span>`;
  }).join('')}</div>`;
}

function htmlObras(a: Asentamiento): string {
  const obra = (id: string, que: string, falta: string): string => `<span>${dibujoA(id, 34)}<b>${escapar(que)}</b>${escapar(falta)}</span>`, mal = (id: string, que: string): string => `<span class="r">${dibujoA(id, 32)}<b>${escapar(que)}</b></span>`;
  const falta = (en: number | undefined): string => (en === undefined ? 'En cola' : `Faltan ${cuentaAtras(en)}`);
  const parados = a.edificios.filter((x) => x.estado === 'activo' && x.pausadoPorAlmacenLleno).length, danados = a.edificios.filter((x) => x.danado).length;
  const l = [
    ...(a.ascenso ? [obra(`ciudad${Math.min(5, a.ascenso.nivelObjetivo)}`, `Sube a nivel ${ROMANO[a.ascenso.nivelObjetivo] ?? a.ascenso.nivelObjetivo}`, falta(a.ascenso.completaEn))] : []),
    ...a.edificios.filter((x) => x.estado === 'en_construccion' || x.mejora).map((x) => obra(`e-${x.tipo}`, `${EDIFICIO_NOMBRE[x.tipo] ?? x.tipo}${x.mejora ? ` a nivel ${x.mejora.nivelObjetivo}` : ''}`, falta(x.mejora?.completaEn ?? x.completaEn))),
    ...(danados ? [mal('brecha', cuantos(danados, danados === 1 ? 'edificio dañado' : 'edificios dañado'))] : []),
    ...(parados ? [mal('cofre', `${cuantos(parados, 'edificio')} sin trabajar: no cabe más`)] : []),
    ...(a.autoConstruccionPausada ? [mal('construir', 'No levanta nada sola: está apagado')] : []),
  ];
  return l.length ? `<div class="fa-obras">${l.join('')}</div>` : '';
}

/** La guarnición por dueño y tropa. */
function htmlGuarnicion(p: ProyeccionJugador, a: Asentamiento): string {
  const m = new Map<string, { heroeId: string; tropaId: string; n: number }>();
  for (const { heroeId, tropaId, cantidad } of a.guarnicion ?? []) {
    const k = `${heroeId}/${tropaId}`, x = m.get(k);
    if (x) x.n += cantidad; else m.set(k, { heroeId, tropaId, n: cantidad });
  }
  if (!m.size) return '<p class="fa-nadie">Nadie. Está abierta a cualquiera.</p>';
  return `<div class="fa-guar">${[...m.values()].map((x) => `<span>${tropa(x.tropaId, 58, [`${miles(x.n)} hombres`])}<b>${miles(x.n)}</b><small>${x.heroeId === p.heroeId ? 'Tuya' : nombre(p, x.heroeId)}</small></span>`).join('')}</div>`;
}

function fichaDeCiudad(p: ProyeccionJugador, a: Asentamiento): string {
  const f = miFaccion(p)!, g = gobernador(a), apuro = apuroDe(p, a), pob = a.poblacion, tot = vecinosDe(a), rinde = a.nivelActual ?? a.nivel, viven = (f.miembros ?? []).filter((x) => x.residenciaId === a.id).length;
  const clases: [string, number][] = pob ? [['campesinos', pob.pesants], ['artesanos', pob.artesanos], ['nobles', pob.nobleza]] : [], efectos = htmlEfectosIconos(a, escapar), pausados = a.consumoPausado ?? [];
  return `<div class="bp-fc">${dibujoDeCiudad(p, a.faccionId, a.nivel, 74)}<span><b>${escapar(a.nombre ?? a.id)}</b><em class="bp-ti" style="--ti:#8a5a34">Nivel ${ROMANO[a.nivel] ?? a.nivel}</em>${a.id === f.capitalId ? '<em class="bp-ti" style="--ti:#a8772a">Capital</em>' : ''}${rinde < a.nivel ? `<em class="bp-ti" style="--ti:#a3281a">Rinde como ${ROMANO[rinde] ?? rinde}</em>` : ''}
      <small>${g ? (g === p.heroeId ? 'La gobiernas tú.' : `La gobierna ${nombre(p, g)}.`) : 'No tiene Gobernador.'} ${viven ? `${viven === 1 ? 'Vive' : 'Viven'} ${cuantos(viven, 'ciudadano')} de la Facción.` : 'No vive ningún ciudadano de la Facción.'}</small></span></div>
    ${apuro ? `<p class="bp-avi r">${dibujoA(a.tomada || a.levantamiento ? 'levanta' : 'batalla', 34)}<span>${escapar(apuro)}.</span></p>` : ''}
    <div class="fa-dos"><span class="fa-ord">${a.tomada ? '' : htmlTiraPequena(a, 'ff')}</span>${a.comida ? htmlCuenco(a.comida, 'ficha') : ''}</div>${efectos ? `<div class="fa-efs">${efectos}</div>` : ''}
    ${tot ? `<h4 class="bp-h4">${cuantos(tot, 'vecino')}</h4><div class="fa-pob"><span>${clases.map(([, n], j) => (n >= 1 ? `<i class="p${j}" style="flex:${Math.max(n, tot * 0.02).toFixed(1)}"></i>` : '')).join('')}</span><small>${clases.map(([t, n], j) => `<em class="p${j}">${miles(n)} ${t}</em>`).join('')}</small></div>` : ''}
    <h4 class="bp-h4">En el almacén</h4>${htmlAlmacen(a)}${pausados.length ? `<p class="fa-pie">La gente no come ${escapar(lista(pausados.map(nombreDeRecurso)))}: ${pausados.length > 1 ? 'están guardados' : 'está guardado'}.</p>` : ''}
    ${htmlObras(a)}
    <h4 class="bp-h4">Quién la guarda${a.cupoGuarnicion === undefined ? '' : ` <small class="fa-cabe">Cada uno puede dejar ${liderazgo(a.cupoGuarnicion)}</small>`}</h4>${htmlGuarnicion(p, a)}
    <div class="bp-act"><button type="button" class="vp-liso" data-fa-mapa="${a.posicion.x},${a.posicion.y}">Ver en el mapa</button>${soyRey(p) && !a.tomada ? `<button type="button" class="vp-liso" ${abre(`g/${a.id}`)}>${g ? 'Cambiar Gobernador' : 'Nombrar Gobernador'}</button>` : ''}</div>`;
}

/** Quién puede gobernarla: los ciudadanos que viven en ella y no son mercenarios ni Reclutas, los que más han hecho delante. */
function fichaDeNombrar(p: ProyeccionJugador, a: Asentamiento): string {
  const g = gobernador(a), l = (miFaccion(p)?.miembros ?? []).filter((m) => m.residenciaId === a.id && puedeTenerCargo(m) && m.heroeId !== g).sort((x, y) => (a.participacion?.[y.heroeId] ?? 0) - (a.participacion?.[x.heroeId] ?? 0) || y.participacion - x.participacion);
  return `<div class="bp-fc">${emblema('gobernador', 60)}<span><b>¿Quién gobierna ${escapar(a.nombre ?? a.id)}?</b><small>${CARGOS.gobernador.que}</small></span></div>
    ${l.length ? `<div class="fa-elige">${l.map((m) => `<button type="button" data-fa-gob="${escapar(a.id)}/${escapar(m.heroeId)}">${persona(p, m.heroeId, 60)}<b>${m.heroeId === p.heroeId ? 'Tú' : nombre(p, m.heroeId)}</b><small>${cargosDe(a, m.heroeId).map((c) => CARGOS[c].nombre).join(', ') || cuantos(m.participacion, 'punto')}</small></button>`).join('')}</div>`
    : `<p class="fa-nadie">Nadie${g ? ' más' : ''} puede. Solo la gobierna un ciudadano que tenga allí su base y ya no sea Recluta.</p>`}`;
}

function ficha(p: ProyeccionJugador): string | undefined {
  const [que, id] = vista.sel.split('/'), a = misCiudades(p).find((x) => x.id === id), r = reglasCerco();
  if (que === 'hora') return r ? `${htmlHora(p, r)}<p class="losa-fallo" data-campo="error-cerco" role="alert"></p>` : undefined;
  return a && (que === 'v' ? fichaDeCiudad(p, a) : que === 'g' && soyRey(p) ? fichaDeNombrar(p, a) : undefined);
}

export const PESTANA_CIUDADES: PestanaDeFaccion = {
  pintar: (p) => ({ html: pintar(p), ficha: ficha(p) }),
  cablear: (c) => {
    cablearCerco(c.cuerpo, c.proyeccion, c.ejecutar);
    alTocar(c.cuerpo, 'data-fa-gob', async (x, b) => {
      const p = c.proyeccion, [asentamientoId, heroeId] = x.split('/') as [string, string], a = misCiudades(p).find((y) => y.id === asentamientoId), g = a && gobernador(a);
      if (g && !await confirmar(`${nombreDeHeroe(p, g)} deja de gobernarla y la gobierna ${nombreDeHeroe(p, heroeId)}.`, { titulo: `¿Cambiar el Gobernador de ${a.nombre ?? a.id}?`, aceptar: 'Cambiar' })) return;
      if (await mandar(c, b, 'asignarCargoLocal', { asentamientoId, cargo: 'gobernador', heroeId })) { vista.sel = `v/${asentamientoId}`; c.repintar(); }
    });
  },
};
