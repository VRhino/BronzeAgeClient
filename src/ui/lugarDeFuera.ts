// Un pueblo, una aldea o una avanzada por dentro: su blasón, su barra, sus estandartes y sus ventanas. Es la misma pantalla que la plaza y el campamento; su CSS, en `estilos/sitios.css`.
import { capacidadDeViveres, type ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento, AvanzadaDeMapa, PuebloDeMapa } from '../tiposDominio';
import type { SitioAlmacen } from './almacenPuerta';
import { almacenDeAvanzada, avanzadaActual, dibujoDeAvanzada, llenaViveres, madreDe, nombreDeEtapa, operativa } from './avanzadas';
import { medidor } from './campamento';
import { barra } from './casillaObjeto';
import { miColumna } from './ejercitos';
import { atacada, cablearFicha, carro, etapas, incidente, niveles, obra, rinde, subida, tierra } from './fichaTerritorio';
import type { ContextoFuera, VentanaPlaza } from './ganchos';
import { elLugar, puestoDeFuera } from './guarnicionDeFuera';
import { esDeTuFaccion, esPueblo, ocupada, type Estructura } from './incidentes';
import { cuentaAtras, miles } from './juegoVisual';
import { cablearTrasvase, htmlTrasvase } from './panelAlmacen';
import { cablearPuesto, htmlPuesto } from './panelGuarnicion';
import { cinta, cuantos, escapar, hueco, letrero, tropitas } from './piezas';
import { dibujoDePueblo, esAldea, gestionaLaMadre, nivelDePueblo, nombreSinNivel, obraSobre, puebloActual, rebanoDe, rebanoEnVaso, sitioDelPueblo, tipoSinNivel } from './pueblos';
import { quienes, salidaDe, todos } from './salidaLogica';
import { romano } from './ventanaHeroeAjeno';
import { alTocar, fila, mandar, nombre, persona, type Pintado } from './ventanaPlaza';

export const lugarActual = (p: ProyeccionJugador): Estructura | undefined => puebloActual(p) ?? avanzadaActual(p);
/** La plaza de la que es; sin conocerla, una de mentira con lo justo. */
export const plazaDe = (p: ProyeccionJugador, x: Estructura): Asentamiento => madreDe(p, x).a ?? ({ id: x.madreId, posicion: x.posicion, edificios: [], cargos: {} } as unknown as Asentamiento);
const dibujoDe = (x: Estructura): string => (!esPueblo(x) ? (x.enRuinas ? 'ruinas' : dibujoDeAvanzada(x.etapa)) : esAldea(x) ? dibujoDePueblo(x) : 'o-pueblo');
/** «Aldea», «Pueblo», «Fuerte». */
const queEs = (x: Estructura): string => (!esPueblo(x) ? nombreDeEtapa(x.etapa) : esAldea(x) ? 'Aldea' : 'Pueblo');
export const tituloDeLugar = (x: Estructura): string => (esPueblo(x) ? nombreSinNivel(x) : nombreDeEtapa(x.etapa));

/** El almacén que se toca con el carro de tu columna, si lo hay. */
const almacenDe = (p: ProyeccionJugador, x: Estructura): SitioAlmacen | undefined => (!esPueblo(x) ? almacenDeAvanzada(p, x) : x.propio && miColumna(p) ? sitioDelPueblo(p, x) : undefined);

/** Las ventanas que hay ahora: su id, su nombre y su dibujo. De visita solo se mira. */
export function ventanasDeFuera(p: ProyeccionJugador, x: Estructura): [VentanaPlaza, string, string][] {
  const tuya = esDeTuFaccion(x), lista: [VentanaPlaza, string, string, boolean][] = [
    ['base', queEs(x), dibujoDe(x), true], ['defensa', 'Guarnición', 'defensa', tuya && (esPueblo(x) ? !ocupada(x) : operativa(x))], ['carro', 'El carro', 'caravana', tuya && esPueblo(x)], ['almacen', 'Almacén', 'e-almacen', almacenDe(p, x) !== undefined],
  ];
  return lista.filter(([, , , hay]) => hay).map(([id, titulo, dib]) => [id, titulo, dib]);
}
/** La ventana de lo que se hace en cada pieza; en las demás, la del lugar. */
const VENTANA_DE_PIEZA: Record<string, VentanaPlaza> = { almacen: 'almacen', granero: 'almacen', barracon: 'defensa', plazaDeArmas: 'defensa' };
export function ventanaDePieza(p: ProyeccionJugador, x: Estructura, tipo: string): VentanaPlaza {
  const v = VENTANA_DE_PIEZA[tipo];
  return v && ventanasDeFuera(p, x).some(([id]) => id === v) ? v : 'base';
}

// ── Arriba: el blasón, la barra y el aviso de ataque ──

export function htmlBlasonDeFuera(p: ProyeccionJugador, x: Estructura): string {
  const tuya = esDeTuFaccion(x), nivel = esPueblo(x) ? romano(nivelDePueblo(x)) : '', de = `de ${escapar(madreDe(p, x).nombre)}`;
  return `<span class="pz-escudo">${dibujo(dibujoDe(x))}</span>${nivel ? `<button type="button" class="pz-nivel" data-abrir="base"${letrero(`Nivel ${nivel}`, ['Toca para ver qué da cada nivel.'])}>${nivel}</button>` : ''}
    <h1>${escapar(tituloDeLugar(x))}</h1><small>${esPueblo(x) && tituloDeLugar(x) !== tipoSinNivel(x) ? `${escapar(tipoSinNivel(x))} ${de}` : !esPueblo(x) && x.enRuinas ? `En ruinas, ${de}` : `D${de.slice(1)}`}</small><b class="st-estas${tuya ? ' si' : ''}">${tuya ? 'De tu Facción' : 'Estás de visita'}</b>`;
}

/** Lo que guarda y, en una aldea ganadera, el rebaño; en un fuerte o una ciudadela, tus víveres, que se llenan de su trigo al tocarlos. Nada si no guarda nada. */
export function htmlBarraDeFuera(p: ProyeccionJugador, x: Estructura): string {
  const abre = `data-abrir="${almacenDe(p, x) ? 'almacen' : 'base'}"`, hay = Object.entries(x.almacen ?? {}).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]);
  const bien = ([r, n]: [string, number], tope: number): string => `<span class="pz-bien"${letrero(RECURSO_NOMBRE[r] ?? r, [`Hay ${miles(Math.floor(n))} y caben ${miles(tope)}.`])}>${hueco(`r-${r}`, n / (tope || 1))}${miles(Math.floor(n))}</span>`;
  const bienes = (tope: (r: string) => number): string => (hay.length ? `<button type="button" class="pz-almacen" ${abre} aria-label="Abrir el almacén">${hay.slice(0, 5).map((b) => bien(b, tope(b[0]))).join('')}</button>` : '');
  if (esPueblo(x)) {
    if (!x.propio || !x.capacidad) return '';
    const total = Math.floor(hay.reduce((t, [, n]) => t + n, 0)), rebano = rebanoDe(x);
    return `${hay.length > 1 ? bienes(() => x.capacidad) : ''}<div class="pz-medidores">${medidor(abre, hay.length === 1 ? `r-${hay[0]![0]}` : 'e-almacen', total, x.capacidad, 'Lo guardado', total >= x.capacidad ? 'Lleno: no entra más hasta que el carro se lo lleve.' : 'El carro lo lleva a la plaza.')}${
      rebano?.tope ? medidor('data-abrir="base"', 'vaca', Math.floor(rebano.cabezas), rebano.tope, 'El rebaño', 'Toca para verlo.') : ''}</div>`;
  }
  if (!Object.values(x.capacidad ?? {}).some((n) => n > 0)) return '';
  const llena = llenaViveres(p, x), { hay: come, caben } = viveres(p);
  return `${bienes((r) => x.capacidad?.[r] ?? 0) || `<button type="button" class="pz-almacen" ${abre}><span class="pz-bien">${hueco('e-almacen', 0)}Vacío</span></button>`}
    <div class="pz-medidores">${medidor(llena ? 'data-llenar' : abre, 'r-trigo', come, caben, 'Tus víveres', llena ? 'Toca para llenarlos con su trigo.' : come >= caben ? 'Llenos.' : 'De aquí come tu columna por el camino.')}</div>`;
}
const viveres = (p: ProyeccionJugador): { hay: number; caben: number } => ({ hay: Math.floor(p.heroe.viveres ?? 0), caben: capacidadDeViveres() * Math.max(1, miColumna(p)?.participantes.length ?? 1) });

export const htmlAtaque = (x: Estructura): string => (x.batallaId ? `<span>${dibujo('batalla')}<strong>Están atacando ${elLugar(x)}</strong>Si sigues dentro, defiendes.</span>` : '');

// ── La ventana del lugar ──

/** Tu columna, que está dentro contigo. */
function contigo(p: ProyeccionJugador, x: Estructura): string {
  const van = miColumna(p) ? todos(quienes(salidaDe(p, esPueblo(x) ? { tipo: 'pueblo', pueblo: x } : { tipo: 'avanzada', avanzada: x }))) : [];
  return !van.length ? '' : `${cinta('Dentro, contigo')}${van.map((f) => fila(persona(p, f.id, 50, f.aSueldo ? 'm' : ''), '', `<b>${f.yo ? 'Tú' : nombre(p, f.id)}</b>${f.hombres === null ? '' : f.hombres ? cuantos(f.hombres, 'hombre') : 'Sin tropa'}`, tropitas(f.tropas, 48), 'vp-aj2')).join('')}
    <p class="vp-pista">Aquí nadie os ve desde el mundo. Tu tropa sigue comiendo de sus víveres, y al salir volvéis a la puerta con todo.</p>`;
}

function dePueblo(c: ContextoFuera, x: PuebloDeMapa): string {
  if (!x.propio) return fila(dibujoA(dibujoDe(x), 48), 'Estás de visita', `L${esAldea(x) ? 'a' : 'o'} manda la gente de ${escapar(madreDe(c.proyeccion, x).nombre)}.`);
  const o = obraSobre(c.proyeccion, x.id), sube = o || ocupada(x) ? { html: '' } : subida(c, x), manda = gestionaLaMadre(c.proyeccion, x.madreId);
  return `${ocupada(x) ? '' : rinde(c, x) + (rebanoEnVaso(x) || tierra(c, x))}
    ${o ? cinta(`Sube a nivel ${romano(nivelDePueblo(x) + 1)}`) + obra(c, o) : sube.html && `${cinta('Para subir de nivel')}${sube.html}${!sube.nivel ? '' : manda ? `<div class="vp-linea2"><button type="button" class="vp-liso" data-subir>Subir a nivel ${romano(sube.nivel)}</button></div>`
      : `<p class="vp-pista">Lo deciden el Gobernador y el Maestro de Obras de ${escapar(madreDe(c.proyeccion, x).nombre)}.</p>`}`}`;
}
function deAvanzada(c: ContextoFuera, x: AvanzadaDeMapa): string {
  const o = obraSobre(c.proyeccion, x.id), hasta = x.invulnerableHasta ?? 0;
  return `${x.enRuinas ? fila(dibujoA('ruinas', 44), 'No funciona nada', hasta > c.proyeccion.instante ? `Nadie puede atacarla en ${cuentaAtras(hasta)}.` : 'Ni vigila ni guarda.') : ''}
    ${x.propia ? '' : fila(dibujoA(dibujoDe(x), 48), 'Estás de visita', `La manda la gente de ${escapar(madreDe(c.proyeccion, x).nombre)}.`)}
    ${o ? cinta(o.tipo === 'reparacion' ? 'La reparación' : `Lo que falta para ser ${nombreDeEtapa(x.etapa + 1).toLowerCase()}`) + obra({ ...c, cargo: null }, o) : ''}`;
}
export function htmlLugar(c: ContextoFuera): Pintado {
  const { proyeccion: p, lugar: x } = c, males = atacada(c, x, 'Si sigues dentro, defiendes.') + incidente(c, x);
  return { html: `${esPueblo(x) ? niveles(x) : etapas(x.enRuinas ? 0 : x.etapa)}${males}${esPueblo(x) ? dePueblo(c, x) : deAvanzada(c, x)}${contigo(p, x)}` };
}
export const cablearLugar = (c: ContextoFuera): void => cablearFicha(c, c.lugar.id);

// ── Su guarnición, su carro y su almacén ──

export const htmlGuardia = (c: ContextoFuera): Pintado => ({ html: htmlPuesto(c.proyeccion, puestoDeFuera(c, c.lugar)) });
export function cablearGuardia(c: ContextoFuera): void {
  cablearPuesto(c, puestoDeFuera(c, c.lugar));
  cablearFicha(c, c.lugar.id);
}

export const htmlSuCarro = (c: ContextoFuera): Pintado => ({ html: carro(c, c.lugar as PuebloDeMapa) });

export function htmlSuAlmacen({ proyeccion: p, lugar: x }: ContextoFuera): Pintado {
  const { hay, caben } = viveres(p), cabe = esPueblo(x) ? 0 : Math.max(0, ...Object.values(x.capacidad ?? {}));
  return { html: `${htmlTrasvase(p, [almacenDe(p, x)!]).html}${cabe ? `<p class="vp-pista">Caben ${miles(cabe)} de cada cosa. Con su trigo se llenan los víveres de quien pasa.</p>
    ${cinta('Tus víveres')}<div class="st-viv">${dibujoA('r-trigo', 58)}<span><b>${miles(hay)} de ${miles(caben)}</b>${barra(hay / (caben || 1), hay < caben / 5 ? 'r' : '')}<small>De aquí come tu columna por el camino.</small></span>${!esPueblo(x) && llenaViveres(p, x) ? '<button type="button" class="vp-liso" data-llenar>Llenar</button>' : ''}</div>` : ''}` };
}
/** Llena los víveres de tu columna con el trigo de la avanzada. */
export const cablearLlenar = (cuerpo: HTMLElement, c: Pick<ContextoFuera, 'ejecutar'>, p: ProyeccionJugador, x: Estructura): void => alTocar(cuerpo, 'data-llenar', (_v, b) => void mandar(c, b, 'repostar', { heroeId: p.heroeId, lugarId: x.id }));
export function cablearSuAlmacen(c: ContextoFuera): void {
  cablearTrasvase(c, c.proyeccion, [almacenDe(c.proyeccion, c.lugar)!], c.refrescar);
  cablearLlenar(c.cuerpo, c, c.proyeccion, c.lugar);
}
