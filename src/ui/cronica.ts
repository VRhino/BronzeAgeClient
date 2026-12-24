// La CRÓNICA del mundo (Tecnologia_Aedas §8): lo que cantan los Aedas para todos. Es la misma para todos los jugadores: caídas y fundaciones de
// plazas, guerras y vasallajes, títulos, los logros del mundo y las Eras, los descubrimientos que cantan los Aedas y las épicas que se cumplen.
// El motor la guarda entera y se pide por páginas (`paginaDeCronica`, hacia atrás); lo nuevo llega en vivo (`alEntrarEnCronica`). El contrato no
// trae texto: la frase la compone el cliente aquí, con una de dos variantes según la entrada (siempre la misma para la misma entrada). Va grabada en piedra en su pestaña de la ventana de Avisos
// (`ventanaAvisos.ts`); su CSS, en `estilos/avisos.css`.
import { alEntrarEnCronica, catalogoDeTecnologia, paginaDeCronica, type EntradaCronica, type ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA, dibujoEn } from '../dibujos/dibujos';
import medidas from '../dibujos/medidas.json';
import { textoContador } from './arbolTecnologias';
import { MOTIVO } from './cercoAvisos';
import { diaDe, fechaReal } from './estadoCliente';
import { escudo } from './faccionComun';
import { colorDeFaccion, TITULO } from './faccionLogica';
import { nombreDeHeroe } from './nombres';
import { escapar } from './piezas';
import { alTocar } from './ventanaPlaza';

let entradas: EntradaCronica[] = [];
let masAntiguas = false;
let estado: 'sin_pedir' | 'cargando' | 'lista' | 'error' = 'sin_pedir';
const claves = new Set<string>();
let alCambiar: (() => void) | null = null;

const claveDe = (x: EntradaCronica): string => `${x.version}|${x.tipo}|${JSON.stringify(x.datos)}`;

function sumar(lista: readonly EntradaCronica[]): void {
  for (const x of lista) {
    const k = claveDe(x);
    if (claves.has(k)) continue;
    claves.add(k);
    entradas.push(x);
  }
  // lo más nuevo arriba; dentro de una versión, en el orden en que llegaron
  entradas.sort((a, b) => b.version - a.version);
}

// Lo que llega en vivo entra si la crónica ya se pidió (si no, ya vendrá en la primera página).
alEntrarEnCronica((x) => {
  if (estado !== 'lista') return;
  sumar([x]);
  alCambiar?.();
});

/** Olvida lo cargado (al cambiar de partida o cerrar sesión). */
export function reiniciarCronica(): void {
  entradas = [];
  claves.clear();
  masAntiguas = false;
  estado = 'sin_pedir';
}

async function pedir(hasta?: number, avisar = true): Promise<void> {
  estado = 'cargando';
  if (avisar) alCambiar?.();
  try {
    const p = await paginaDeCronica(hasta);
    sumar(p.entradas);
    masAntiguas = p.masAntiguas;
    estado = 'lista';
  } catch {
    estado = 'error';
  }
  alCambiar?.();
}

// --- Las frases -----------------------------------------------------------------------------------------------------------------------------

/** El hash de las variantes (Tecnologia_Aedas §8): `h = (h·31 + código) mod 2³²`. */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Los nombres de lo que se conoce, pasados por `marca`; lo demás, «lejano». */
function nombres(p: ProyeccionJugador, marca: (s: string) => string): { faccion: (id: string) => string; plaza: (id: string | undefined) => string } {
  const o = (n: string | undefined, si: string): string => (n ? marca(n) : si);
  return {
    faccion: (id) => o(p.facciones.find((f) => f.id === id)?.nombre ?? p.directorioFacciones?.find((f) => f.id === id)?.nombre, id === p.faccionId ? 'tu Facción' : 'una Facción lejana'),
    plaza: (id) => o(p.asentamientos.find((a) => a.id === id)?.nombre ?? p.asentamientosAvistados?.find((a) => a.id === id)?.nombre ?? p.asentamientosConocidos?.find((a) => a.asentamientoId === id)?.nombre, 'una plaza lejana'),
  };
}

/** Cómo acaba un cerco, por su `motivo`. */
const FIN_DE_CERCO: Record<number, (atacante: string, defensor: string, plaza: string) => string> = {
  [MOTIVO.hambre]: (a, _b, plaza) => `El hambre levanta el cerco de ${a} sobre ${plaza}.`,
  [MOTIVO.perdido]: (a, _b, plaza) => `${plaza} aguanta el asalto de ${a}.`,
  [MOTIVO.noPresentado]: (a, _b, plaza) => `Nadie de ${a} se presenta al asalto de ${plaza}.`,
  [MOTIVO.quedarsela]: (a, _b, plaza) => `${a} se queda con ${plaza}.`,
  [MOTIVO.vasalla]: (a, b) => `${b} se rinde y es vasalla de ${a}.`,
  [MOTIVO.arrasarla]: (a, _b, plaza) => `${a} arrasa ${plaza} y se marcha.`,
};

/** Por qué cae una plaza en ruinas, si no es por no poder mantenerla. */
const RUINA: Record<string, (plaza: string, quien: string) => string> = {
  arrasada: (plaza, quien) => `${quien} arrasa ${plaza} hasta los cimientos: solo quedan ruinas.`,
  abandonada: (plaza) => `${plaza} se queda sola: nadie volvió a cuidarla y cae en ruinas.`,
  tomada: (plaza) => `${plaza} cae en ruinas: nadie echó a los rebeldes.`,
};

/** La frase de una entrada, su dibujo y, si empieza una Era, su nombre. Los nombres, y lo que viene del catálogo, pasan por `marca`. */
export function fraseDeCronica(x: EntradaCronica, p: ProyeccionJugador, marca = (s: string): string => s): { dibujo: string; texto: string; era?: string } {
  const f = frase(x, p, marca);
  return { ...f, texto: f.texto.replace(/^(una|otra|tu|sus|dos) /, (m) => m[0]!.toUpperCase() + m.slice(1)) };
}
function frase(x: EntradaCronica, p: ProyeccionJugador, marca: (s: string) => string): { dibujo: string; texto: string; era?: string } {
  const n = nombres(p, marca), d = x.datos as { faccionIds?: string[]; asentamientoId?: string; nivel?: number; titulo?: string; contador?: string; umbral?: number; era?: string; orden?: number; porPlazo?: number; tecnologia?: string; motivo?: number | string; primeros?: string[]; nombre?: string; faccionId?: string; porId?: string };
  const [a, b, c] = (d.faccionIds ?? []).map((f) => n.faccion(f));
  const plaza = n.plaza(d.asentamientoId);
  const una = (...opciones: string[]): string => opciones[hash(claveDe(x)) % opciones.length]!;
  const cat = catalogoDeTecnologia(() => {});
  const tec = d.tecnologia ? marca(cat?.TECNOLOGIAS[d.tecnologia]?.nombre ?? d.tecnologia.replace(/[._]/g, ' ')) : 'un saber nuevo';
  const titulo = marca(TITULO[d.titulo ?? ''] ?? (p.titulos ?? []).find((t) => t.tituloId === d.titulo)?.nombre ?? (d.titulo ?? 'un título').replace(/[._]/g, ' '));
  const dibujoDeTitulo = `ti-${d.titulo}-oro` in medidas ? `ti-${d.titulo}-oro` : 'corona';
  const quien = a ?? 'Una Facción', suya = b ?? 'otra';
  switch (x.tipo) {
    case 'cerco.plantado': return { dibujo: 'cerco', texto: una(`${quien} cerca ${plaza}, de ${suya}.`, `Las tiendas de ${quien} se alzan ante los muros de ${plaza}.`) };
    case 'cerco.turno_cerrado': return { dibujo: 'cerco', texto: `${quien} se gana el turno: asaltará ${plaza}.` };
    case 'cerco.asalto_convocado': return { dibujo: 'batalla', texto: una(`${quien} asalta ${plaza}.`, `Suenan los cuernos ante ${plaza}: ${quien} va al asalto.`) };
    case 'cerco.asalto_aplazado': return { dibujo: 'cerco', texto: `El asalto de ${quien} a ${plaza} pasa a otro día.` };
    case 'cerco.brecha_abierta': return { dibujo: 'brecha', texto: `Se abre una brecha en la muralla de ${plaza}.` };
    case 'cerco.eleccion': return { dibujo: 'tomada', texto: `${plaza} cae ante ${quien}, que decide su suerte.` };
    case 'cerco.acabado': {
      const primeros = (d.primeros ?? []).map((id) => marca(nombreDeHeroe(p, id)));
      return { dibujo: 'cerco', texto: `${FIN_DE_CERCO[Number(d.motivo ?? 0)]?.(quien, suya, plaza) ?? `${quien} levanta el cerco de ${plaza}.`}${primeros.length ? ` ${primeros.length > 1 ? 'Quienes más ayudaron' : 'Quien más ayudó'}: ${new Intl.ListFormat('es').format(primeros)}.` : ''}` };
    }
    case 'asentamiento.conquistada':
      return { dibujo: 'tomada', texto: una(`${a ?? 'Una Facción'} arranca ${plaza} de manos de ${b ?? 'sus dueños'}.`, `${plaza} cae: sus puertas se abren a ${a ?? 'los vencedores'} y ${b ?? 'sus dueños'} la pierde.`) };
    case 'asentamiento.ruinas': {
      const cual = d.nombre ? marca(d.nombre) : plaza, caida = d.faccionId ? `${cual}, de ${n.faccion(d.faccionId)},` : cual;
      return { dibujo: 'ruinas', texto: RUINA[String(d.motivo)]?.(caida, d.porId ? n.faccion(d.porId) : quien) ?? una(`${caida} queda en ruinas; los Aedas lloran sus muros caídos.`, `Del fuego de ${cual} solo quedan piedras: nadie la habita ya.`) };
    }
    case 'fundacion.asentamiento_fundado':
      return { dibujo: 'ciudad1', texto: una(`${a ?? 'Una Facción'} funda ${plaza}.`, `Se alzan las primeras casas de ${plaza}, de ${a ?? 'una Facción'}.`) };
    case 'diplomacia.guerra_declarada':
      return { dibujo: 'tr-guerra', texto: una(`${a ?? 'Una Facción'} declara la guerra a ${b ?? 'otra'}.`, `Suenan los cuernos: ${a ?? 'una Facción'} va a la guerra contra ${b ?? 'otra'}.`) };
    case 'diplomacia.rebelion_vasallo':
      return { dibujo: 'cadena', texto: `Se rompe el vasallaje entre ${a ?? 'dos Facciones'} y ${b ?? 'su señora'}: el vasallo se rebela.` };
    case 'diplomacia.vasallo_liberado':
      return { dibujo: 'cadena', texto: `Termina el vasallaje entre ${a ?? 'dos Facciones'} y ${b ?? 'su vasallo'}: el vasallo queda libre.` };
    case 'diplomacia.vasallo_conquistado':
      return { dibujo: 'tr-vasallaje', texto: `El vasallaje entre ${a ?? 'dos Facciones'} y ${b ?? 'su vasallo'} se impone por las armas.` };
    case 'diplomacia.anexion':
      return { dibujo: 'tr-anexion', texto: una(`${a ?? 'Una Facción'} se anexiona a ${b ?? 'otra'}.`, `${b ?? 'Una Facción'} deja de existir: ${a ?? 'otra'} la absorbe.`) };
    case 'diplomacia.fusion':
      return { dibujo: 'tr-fusion', texto: `${a ?? 'Dos Facciones'} y ${b ?? 'otra'} se funden en una sola: ${c ?? 'una Facción nueva'}.` };
    case 'titulo.nace':
      return { dibujo: dibujoDeTitulo, texto: `Nace el título «${titulo}»: lo gana ${a ?? 'una Facción'}.` };
    case 'titulo.cambia_manos':
      return { dibujo: dibujoDeTitulo, texto: `El título «${titulo}» pasa ${b ? `de ${b} ` : ''}a ${a ?? 'otra Facción'}.` };
    case 'tecnologia.logro':
      return { dibujo: 'laurel', texto: `Entre todas las Facciones se llega a ${(d.umbral ?? 0).toLocaleString('es')} ${textoContador(d.contador ?? '')}: algo nuevo puede descubrirse.` };
    case 'era.comienza': {
      const era = marca((d.era ? cat?.ERAS[d.era]?.nombre : undefined) ?? (d.era ?? '').replace(/[._]/g, ' '));
      return { dibujo: 'era', texto: `Comienza la Era ${['', 'I', 'II', 'III', 'IV', 'V'][d.orden ?? 0] ?? d.orden ?? ''}${d.porPlazo ? '. Se cumplió su plazo' : ''}`, era };
    }
    case 'aedas.canta_descubrimiento':
      return { dibujo: 'aedaCanta', texto: una(`Los Aedas cantan por los caminos que ${a ?? 'una Facción'} ha descubierto ${tec}.`, `De plaza en plaza se canta el hallazgo de ${a ?? 'una Facción'}: ${tec}.`) };
    case 'aedas.epica_cumplida':
      return { dibujo: 'lira', texto: una(`Un Aeda de ${a ?? 'una Facción'} termina su épica: un saber nuevo entra en sus plazas.`, `Se canta entera la épica de un Aeda de ${a ?? 'una Facción'}.`) };
    case 'asentamiento.nivel_subio':
      return { dibujo: `ciudad${Math.max(1, Math.min(5, d.nivel ?? 1))}`, texto: `${plaza}${a ? `, de ${a},` : ''} es la primera plaza del mundo en llegar al nivel ${d.nivel ?? '?'}.` };
  }
  return { dibujo: 'avisos', texto: x.tipo.replace(/[._]/g, ' ') };
}

// --- La pestaña -----------------------------------------------------------------------------------------------------------------------------

const sola = (id: string, titulo: string, texto: string, boton = ''): string => `<div class="cr-piedra cr-sola">${dibujoA(id, 96)}<h3>${titulo}</h3><p>${texto}</p>${boton}</div>`;
export function htmlCronica(p: ProyeccionJugador): string {
  if (estado === 'sin_pedir') void pedir(undefined, false); // pintando: no se repinta aquí, ya lo hará al llegar
  if (entradas.length === 0) {
    return estado === 'error' ? sola('ruinas', 'No se puede leer ahora', 'No llega la crónica del mundo.', '<button type="button" class="vp-liso" data-cronica-mas>Volver a probar</button>')
      : estado === 'lista' ? sola('era', 'El mundo acaba de empezar', 'Lo que hagan los reinos quedará grabado aquí.') : sola('era', 'Un momento', 'Está llegando la crónica.');
  }
  let dia = '';
  const filas = entradas.map((x) => {
    const f = fraseDeCronica(x, p, (s) => `<b>${escapar(s)}</b>`), ids = (x.datos as { faccionIds?: string[] }).faccionIds ?? [], hoy = diaDe(fechaReal(x.en, p.instante)), otro = hoy !== dia;
    dia = hoy;
    const [a, b] = ids.map((id) => colorDeFaccion(p, id));
    return `${otro ? `<h3>${hoy}</h3>` : ''}${f.era !== undefined ? `<div class="cr-era">${dibujo('era')}<span><small>${f.texto}</small>${f.era}</span></div>`
      : `<div class="cr-hito${p.faccionId && ids.includes(p.faccionId) ? ' cr-tuyo' : ''}"><span class="av-med">${dibujoEn(f.dibujo, 44, a ? `${a}${b ? `;--otra:${b}` : ''}` : '')}${ids[0] ? `<i>${escudo(p, ids[0], 24)}</i>` : ''}</span><p>${f.texto}</p></div>`}`;
  }).join('');
  return `<div class="cr-piedra">${filas}${masAntiguas ? `<div class="bp-lin"><button type="button" class="vp-liso" data-cronica-mas${estado === 'cargando' ? ' disabled' : ''}>${estado === 'error' ? 'Volver a probar' : 'Más antiguas'}</button></div>` : ''}</div>`;
}

/** Cablea la pestaña; `repintar` se llama cuando llega algo (una página o una entrada en vivo). */
export function cablearCronica(cuerpo: HTMLElement, repintar: () => void): void {
  alCambiar = repintar;
  alTocar(cuerpo, 'data-cronica-mas', () => { const vieja = entradas[entradas.length - 1]; void pedir(vieja && vieja.version - 1); });
}
