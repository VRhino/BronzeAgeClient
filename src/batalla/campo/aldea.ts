// La aldea de una batalla de pueblo hecha con su planta del juego (Víctor, 2026-12-14: «hay que usar de base el mapa que ya tienen los pueblos»,
// caso a caso, empezando por la aldea de trigo de nivel 1): la planta de `urbanismo::planta_de_pueblo` del motor, la misma que se ve al entrar
// en la aldea (`src/ciudad3d/pueblo.ts`), a la escala de la batalla. Lo que no se pisa sale de sus piezas: casas y almacén, macizos; la cerca de
// cada granja corta el paso, salvo la de la granja del centro (la de la bandera neutral), que solo tiene las esquinas y deja en cada frente una
// abertura del ancho de una calle; el corral, macizo. Las calles, libres. Fuera, delante de la placa de cada bando, su campamento con la
// empalizada de la vista de la aldea (`murallas.ts`, nivel 1), cerrada salvo su puerta, que da a la aldea. El campo, llano bajo la aldea
// (`aplanar`), para pintar su suelo y sus calles como en la vista de la aldea.
// Coordenadas: la planta en unidades locales (ul), x a la derecha e y hacia abajo; en la batalla, `x` a lo largo del eje de las placas (hacia el
// atacante) e `y` de través, a `METROS_POR_UL` m por ul.
import { TipoEstructuraOcupable, type PuebloEnBatalla } from '../../contrato/gen/bronzeage/v1/battle_pb';
import { CIUDAD3D, COLOR } from '../../ciudad3d/config';
import type { CeldaDeMuro, RecintoEnVista } from '../../ciudad3d/estado';
import { Piezas, type Pieza } from '../../ciudad3d/piezas';
import { montarEdificio } from '../../ciudad3d/modelos';
import { puebloEnVista } from '../../ciudad3d/pueblo';
import type { EscenaPueblo } from '../../tiposDominio';
import aldeaTrigo1 from '../../ciudad3d/plantasDePueblo/aldea-1.json';
import aldeaTrigo2 from '../../ciudad3d/plantasDePueblo/aldea-2.json';
import aldeaTrigo3 from '../../ciudad3d/plantasDePueblo/aldea-3.json';
import type { Caja, Campamento, Tramo, Trazado } from './pueblo';
import { alturaDelCampo, type Campo, type P, type Spawns } from './generador';

type Lado = 'atacante' | 'defensor';

interface PlantaJson {
  id: string;
  tipoExtractor: string;
  planta: { id: string; tipo: string; posicion: { x: number; y: number }; ancho: number; alto: number }[];
  trazado: { unidadesPorCelda: number; radioUl: number; calles: EscenaPueblo['calles']; caminos: EscenaPueblo['caminos'] };
}

/** El ancho de una calle de la planta (una celda, 3 ul): el frente de una escuadra de milicia de lanceros en línea (`CIUDAD3D.metrosPorUl`), la
 * misma escala que la vista del pueblo; todo el trazado crece con ella, también en alto (Víctor, 2026-12-15). 13,65 m, 4,55 m por ul. */
export const ANCHO_DE_CALLE = 3 * CIUDAD3D.metrosPorUl;

/** Lo que trae el trazado de la planta, para dibujarla con los modelos de la vista de la aldea: la planta (en ul), sus campamentos (recintos de
 * empalizada, en ul) y cómo se pone en el campo (centro, giro y metros por ul). */
export interface PlantaEnBatalla {
  escena: EscenaPueblo;
  recintos: RecintoEnVista[];
  /** La pieza de la granja del centro: la de la bandera neutral, con su cerca abierta. */
  centroId: string;
  centro: P;
  giro: number;
  metrosPorUl: number;
}

/** La planta de plantilla de un pueblo del ticket, o null si aún no hay (cada caso se hace aparte). */
// shortcut: plantas de plantilla copiadas del motor (las del banco ciudad3d): todas las aldeas de trigo de un nivel salen iguales en batalla; la de cada pueblo (con su semilla) pide que el motor la mande en el ticket
function plantaDe(p: PuebloEnBatalla): PlantaJson | null {
  const aldea = p.tipo === TipoEstructuraOcupable.ESTRUCTURA_ALDEA, cultivo = p.cultivo || p.recurso || 'trigo';
  return aldea && cultivo === 'trigo' ? ([aldeaTrigo1, aldeaTrigo2, aldeaTrigo3][p.nivel - 1] ?? null) : null;
}

/** Cuánto queda entre el borde de la aldea (su radio) y la placa de cada bando (Víctor, 2026-12-15: «los arranques más lejos del pueblo»). */
export const HOLGURA = 75;

/** A qué distancia del centro van las placas en una aldea con su planta (m): su radio más la holgura; null si aún no tiene planta. */
export function distanciaDeArranque(p: PuebloEnBatalla): number | null {
  const j = plantaDe(p);
  return j && Math.round(j.trazado.radioUl * (ANCHO_DE_CALLE / j.trazado.unidadesPorCelda) + HOLGURA);
}

/** Hasta dónde es llano el campo bajo la aldea (m más allá del radio de su planta) y dónde vuelve del todo al relieve: el suelo de la vista
 * de la aldea se pinta plano y se difumina hasta `desde`. La vuelta es larga (pasa las placas): corta, la cuesta se ve como un anillo oscuro. */
export const LLANO = { desde: 35, hasta: 150 };

/** Aplana el campo bajo la aldea del ticket (a la altura de su centro) y lo devuelve a su relieve, suave, hasta `LLANO.hasta`. */
export function aplanar(c: Campo, p: PuebloEnBatalla): void {
  const j = plantaDe(p);
  if (!j || !c.spawns) return;
  aplanarEn(c, { x: (c.spawns.atacante.x + c.spawns.defensor.x) / 2, y: (c.spawns.atacante.y + c.spawns.defensor.y) / 2 }, j.trazado.radioUl * (ANCHO_DE_CALLE / j.trazado.unidadesPorCelda));
}

/** Aplana el campo en `r` m (más `LLANO.desde`) alrededor de `centro` (m del campo), a la altura de su centro, y lo devuelve a su relieve,
 * suave, hasta `LLANO.hasta`: bajo la aldea de una batalla y bajo el asentamiento de su vista 3D (`ciudad3d/vista.ts`). */
export function aplanarEn(c: Campo, centro: P, r: number): void {
  const a = r + LLANO.desde, b = r + LLANO.hasta, cx = centro.x, cy = centro.y, n = c.nAlturas;
  const en = (x: number, y: number) => c.alturas[Math.round((y + c.lado / 2) / c.pasoAlturas) * n + Math.round((x + c.lado / 2) / c.pasoAlturas)]!;
  const h0 = en(cx, cy);
  for (let jj = 0, k = 0; jj < n; jj++) for (let i = 0; i < n; i++, k++) {
    const d = Math.hypot(-c.lado / 2 + i * c.pasoAlturas - cx, -c.lado / 2 + jj * c.pasoAlturas - cy);
    const t = Math.min(1, Math.max(0, (d - a) / (b - a)));
    c.alturas[k] = h0 + (c.alturas[k]! - h0) * t * t * (3 - 2 * t);
  }
}

/** La pendiente más fuerte del talud de `aplanarHuellas` (m/m): unos 31°. */
const TALUD_MAXIMO = 0.6;

/** Aplana el campo solo donde hay algo construido: bajo las `huellas` (cajas en m del campo) y hasta `margen` m de ellas (con las esquinas
 * redondeadas), a una cota, la media del relieve de debajo (en ladera reparte desmonte y terraplén), y lo devuelve a su relieve, suave, en un
 * talud de `talud` m o, si el desnivel es grande, de lo que haga falta para no pasar de `TALUD_MAXIMO`; el agua no se toca. Entre dos huellas
 * lejanas vuelve el relieve. Para la vista 3D de un asentamiento (`ciudad3d/vista.ts`); devuelve la cota.
 *
 * Con `relieve`, la ciudad sobre el relieve (prueba de Víctor, 2026-12-19): bajo lo construido, el relieve suavizado (la media en `suave` m,
 * sin los baches del detalle) y, si sube o baja más de `pendiente` m/m desde `centro`, recortado a esa pendiente; cada huella, en una
 * terracita a la altura de ese relieve en su centro, que baja a él en otros `margen` m. Devuelve la altura del relieve suavizado en `centro`. */
export function aplanarHuellas(c: Campo, huellas: readonly { x0: number; y0: number; x1: number; y1: number }[], margen: number, talud: number, relieve?: { centro: P; suave: number; pendiente: number }, hechos?: Float32Array): number {
  const n = c.nAlturas, p = c.pasoAlturas, L = c.lado / 2, d = new Float32Array(n * n).fill(Infinity), seco = (k: number) => Number.isNaN(c.lamina[k]!);
  const i = (x: number) => Math.min(n - 1, Math.max(0, x));
  // el relieve de debajo: sin `relieve`, una cota para todo (la media bajo las huellas); con él, el suavizado y recortado (`base`)
  let base: (k: number) => number, cota: number;
  // la media de las alturas en un cuadrado de lado 2r+1 muestras, con una tabla de sumas
  const medias = (r: number) => {
    const I = new Float64Array((n + 1) * (n + 1));
    for (let j = 0; j < n; j++) for (let q = 0; q < n; q++) I[(j + 1) * (n + 1) + q + 1] = c.alturas[j * n + q]! + I[j * (n + 1) + q + 1]! + I[(j + 1) * (n + 1) + q]! - I[j * (n + 1) + q]!;
    return (j: number, q: number) => {
      const j0 = i(j - r), j1 = i(j + r) + 1, q0 = i(q - r), q1 = i(q + r) + 1;
      return (I[j1 * (n + 1) + q1]! - I[j0 * (n + 1) + q1]! - I[j1 * (n + 1) + q0]! + I[j0 * (n + 1) + q0]!) / ((j1 - j0) * (q1 - q0));
    };
  };
  if (relieve) {
    const media = medias(Math.max(1, Math.round(relieve.suave / p)));
    const jc = i(Math.round((relieve.centro.y + L) / p)), qc = i(Math.round((relieve.centro.x + L) / p)), c0 = media(jc, qc);
    const S = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let q = 0; q < n; q++) {
      const tope = relieve.pendiente * p * Math.hypot(j - jc, q - qc);
      S[j * n + q] = c0 + Math.min(tope, Math.max(-tope, media(j, q) - c0));
    }
    base = (k) => S[k]!;
    cota = c0;
  } else {
    let suma = 0, cuantos = 0;
    for (const h of huellas) {
      for (let j = i(Math.ceil((h.y0 + L) / p)); j <= i(Math.floor((h.y1 + L) / p)); j++) {
        for (let q = i(Math.ceil((h.x0 + L) / p)); q <= i(Math.floor((h.x1 + L) / p)); q++) {
          const k = j * n + q;
          if (seco(k)) { suma += c.alturas[k]!; cuantos++; }
        }
      }
    }
    if (!cuantos) return alturaDelCampo(c, (huellas[0]!.x0 + huellas[0]!.x1) / 2, (huellas[0]!.y0 + huellas[0]!.y1) / 2); // todo en el agua: no se aplana
    cota = suma / cuantos;
    base = () => cota;
  }
  // bajo cada huella, su cota (`terraza`): la de todo o la del relieve en su centro
  const terraza = new Float32Array(n * n);
  for (const h of huellas) {
    // con `relieve`, a escalones de un cuarto de margen: las casas vecinas de cota parecida comparten terraza
    const b = base(i(Math.round(((h.y0 + h.y1) / 2 + L) / p)) * n + i(Math.round(((h.x0 + h.x1) / 2 + L) / p))), Q = margen / 4;
    const t = relieve ? cota + Math.round((b - cota) / Q) * Q : b;
    for (let j = i(Math.ceil((h.y0 + L) / p)); j <= i(Math.floor((h.y1 + L) / p)); j++) {
      for (let q = i(Math.ceil((h.x0 + L) / p)); q <= i(Math.floor((h.x1 + L) / p)); q++) {
        const k = j * n + q;
        if (d[k] === 0) continue;
        d[k] = 0;
        terraza[k] = t;
      }
    }
  }
  // la distancia (m) a lo construido y la terraza de lo más cercano: dos pasadas de chaflán 5×5 (con los saltos de caballo, para que los
  // taludes largos no salgan en estrella), de ida con los vecinos de atrás y de vuelta con los de delante
  const atras = ([[-1, 0], [0, -1], [-1, -1], [1, -1], [-2, -1], [-1, -2], [1, -2], [2, -1]] as const).map(([dq, dj]) => [dq, dj, p * Math.hypot(dq, dj)] as const);
  for (const sentido of [1, -1]) {
    for (let jj = 0; jj < n; jj++) for (let qq = 0; qq < n; qq++) {
      const j = sentido > 0 ? jj : n - 1 - jj, q = sentido > 0 ? qq : n - 1 - qq, k = j * n + q;
      for (const [dq, dj, paso] of atras) {
        const vq = q + dq * sentido, vj = j + dj * sentido, v = vj * n + vq;
        if (vq >= 0 && vq < n && vj >= 0 && vj < n && d[v]! + paso < d[k]!) { d[k] = d[v]! + paso; terraza[k] = terraza[v]!; }
      }
    }
  }
  // el largo del talud, uno para todo el grupo: el de `talud` o, si el desnivel en él es grande, el que no pasa de `TALUD_MAXIMO` de
  // pendiente media (la rampa, smoothstep, llega a 1,5 veces la media); sin llegar a los rellanos de antes (`hechos`, su distancia en m), que
  // no se tocan. Antes salía celda a celda del desnivel de cada una, que en ladera crece con la distancia: por encima de 0,4 m/m la rampa no
  // llegaba nunca al relieve y aplanaba el campo entero hacia la cota del grupo, también bajo el núcleo (Víctor, 2026-12-19, la granja de Lámpsaco)
  let desnivel = 0, hueco = Infinity;
  for (let k = 0; k < n * n; k++) {
    if (seco(k) && d[k]! > margen && d[k]! <= margen + talud) desnivel = Math.max(desnivel, Math.abs(c.alturas[k]! - base(k)));
    if (hechos && hechos[k]! <= margen) hueco = Math.min(hueco, d[k]! - 2 * margen);
  }
  const suave = (t: number) => t * t * (3 - 2 * t), largo = Math.max(margen, Math.min(Math.max(talud, (1.5 * desnivel) / TALUD_MAXIMO), hueco));
  for (let k = 0; k < n * n; k++) {
    if (!seco(k) || d[k]! === Infinity) continue;
    const b = base(k), fuera = Math.max(0, d[k]! - margen), t = fuera / largo;
    if (t >= 1) continue;
    const suelo = b + (c.alturas[k]! - b) * suave(t);
    // de la terraza al relieve de alrededor: sin `relieve`, en el borde del margen (son la misma cota); con él, en otro margen
    const e = relieve ? suave(Math.min(1, fuera / margen)) : fuera > 0 ? 1 : 0;
    c.alturas[k] = terraza[k]! + (suelo - terraza[k]!) * e;
  }
  // con `relieve`, entre terraza y terraza (calles, huecos) se suaviza en un margen, dos pasadas: sin escalones entre una casa y la de al lado
  if (relieve) {
    for (let pasada = 0; pasada < 2; pasada++) {
      const media = medias(Math.max(1, Math.round(margen / 2 / p))), nuevas = Float32Array.from(c.alturas);
      for (let k = 0; k < n * n; k++) if (seco(k) && d[k]! > 0 && d[k]! <= 2 * margen) nuevas[k] = media(Math.floor(k / n), k % n);
      c.alturas.set(nuevas);
    }
  }
  if (hechos) for (let k = 0; k < n * n; k++) hechos[k] = Math.min(hechos[k]!, d[k]!);
  return cota;
}

/** Lo de un árbol (`modelos.ts`, `arbol`): su tronco y su copa. El tronco es el cilindro sin tumbar. */
export const esDeArbol = (p: Pieza) => p.forma === 'copa' || (p.forma === 'cono' && p.color === COLOR.cipres) || (p.forma === 'cilindro' && p.color === COLOR.tronco && !p.inclina);

/** El trazado de la batalla con la planta del juego, o null si el pueblo aún no tiene la suya. */
export function trazadoDeAldea(pueblo: PuebloEnBatalla, spawns: Spawns): Trazado | null {
  const j = plantaDe(pueblo);
  if (!j) return null;
  const T = j.trazado.unidadesPorCelda, k = ANCHO_DE_CALLE / T;
  const centro = { x: (spawns.atacante.x + spawns.defensor.x) / 2, y: (spawns.atacante.y + spawns.defensor.y) / 2 };
  const u = spawns.eje, giro = Math.atan2(u.y, u.x);
  /** De la planta (ul) al campo (m). */
  const en = (x: number, y: number): P => ({ x: centro.x + (x * u.x - y * u.y) * k, y: centro.y + (x * u.y + y * u.x) * k });
  const tramo = (a: [number, number], b: [number, number]): Tramo => ({ a: en(...a), b: en(...b) });

  const casas: Caja[] = [], cerca: Tramo[] = [], centroId = j.planta[0]!.id;
  for (const p of j.planta) {
    const x = p.posicion.x / 1000, y = p.posicion.y / 1000;
    if (p.tipo === 'granja') {
      // la cerca de la maqueta (`modelos.ts`, `granja`): el campo menos 0,3 ul; en la del centro, solo las esquinas
      const a = x - (p.ancho - 0.3) / 2, b = x + (p.ancho - 0.3) / 2, c = y - (p.alto - 0.3) / 2, d = y + (p.alto - 0.3) / 2, h = T / 2;
      if (p.id === centroId) {
        for (const [sx, sy] of [[a, c], [b, c], [a, d], [b, d]] as const) cerca.push(tramo([sx, sy], [sx === a ? x - h : x + h, sy]), tramo([sx, sy], [sx, sy === c ? y - h : y + h]));
      } else cerca.push(tramo([a, c], [b, c]), tramo([b, c], [b, d]), tramo([b, d], [a, d]), tramo([a, d], [a, c]));
    } else if (p.tipo === 'corral') {
      // el cercado redondo de la maqueta (`corral`), cerrado en 24 tramos (no se aparta de su círculo más de 0,2 m): su portillo de 0,4 ul
      // (1,8 m) es más estrecho que los 3 m que abre la rejilla de 1 m, así que no se entra. Antes era su caja, y sus esquinas, fuera del
      // círculo, paraban a los hombres en la hierba de al lado
      const r = (Math.min(p.ancho, p.alto) - 0.3) / 2, punta = (i: number): [number, number] => [x + r * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12)];
      for (let i = 0; i < 24; i++) cerca.push(tramo(punta(i), punta(i + 1)));
    }
  }

  const escena: EscenaPueblo = {
    puebloId: j.id, tipo: j.tipoExtractor, nivelMadre: pueblo.nivel, unidadesPorCelda: T, radio: j.trazado.radioUl,
    edificios: j.planta.map((p) => ({ edificioId: p.id, tipo: p.tipo, posicion: { x: p.posicion.x / 1000, y: p.posicion.y / 1000 }, ancho: p.ancho, alto: p.alto })),
    calles: j.trazado.calles, caminos: j.trazado.caminos, cultivo: 'trigo',
  };
  // casas, almacén y la choza de la granja del centro: lo que se levanta de su maqueta (`modelos.ts`), no su solar entero (Víctor, 2026-12-21: el suelo de alrededor chocaba). Las
  // piezas de suelo de 0,6 ul de alto o más y de 1 ul² de planta o más (ni leña, ni almiar, ni vallas, ni tejados): las cajas, como cajas; las
  // redondas (la choza), un polígono de 16 tramos
  for (const e of puebloEnVista(escena, { instante: 0 })!.edificios) {
    if (e.tipo !== 'vivienda' && e.tipo !== 'almacen' && e.id !== centroId) continue;
    // la del centro, abierta, como la pinta la batalla (`vistaCampo.ts`)
    if (e.id === centroId) e.abierta = T;
    const m = new Piezas();
    montarEdificio(m, e);
    for (const q of m.lista) {
      if (q.y > 0.05 || q.alto < 0.6 || q.ancho * q.fondo < 1) continue;
      if (q.forma === 'cilindro') {
        const r = q.ancho / 2, punta = (i: number): [number, number] => [q.x + r * Math.cos((i * Math.PI) / 8), q.z + r * Math.sin((i * Math.PI) / 8)];
        for (let i = 0; i < 16; i++) cerca.push(tramo(punta(i), punta(i + 1)));
      } else casas.push({ ...en(q.x, q.z), ancho: q.ancho * k, fondo: q.fondo * k, giro: giro + q.giro });
    }
  }
  // los campamentos: un recinto de 5 × 5 celdas de empalizada delante de cada placa, por fuera, con la puerta (una celda) hacia la aldea
  const recintos: RecintoEnVista[] = [];
  const campamento = (l: Lado): Campamento => {
    const placa = spawns[l], s = (placa.x - centro.x) * u.x + (placa.y - centro.y) * u.y >= 0 ? 1 : -1;
    const d = Math.hypot(placa.x - centro.x, placa.y - centro.y) / k, cx = s * (d + 1 + 2.5 * T);
    const celdas: CeldaDeMuro[] = [];
    for (let i = -2; i <= 2; i++) for (let jj = -2; jj <= 2; jj++) {
      if (Math.max(Math.abs(i), Math.abs(jj)) !== 2) continue;
      celdas.push({ x: cx + i * T, y: jj * T, clase: i === -2 * s && jj === 0 ? 'puerta' : 'muro', enPie: true, nivel: 1 });
    }
    recintos.push({ id: `campamento-${l}`, nivel: 1, celdas, cerrado: true, lado: T });
    // lo que no se pisa: de celda a celda vecina del anillo; junto a la puerta, hasta su borde
    const tramos: Tramo[] = [], puerta = celdas.find((c) => c.clase === 'puerta')!;
    for (const a of celdas) for (const b of celdas) {
      if (a === b || a.clase === 'puerta' || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== T || (b.clase !== 'puerta' && (a.x > b.x || a.y > b.y))) continue;
      tramos.push(b === puerta ? tramo([a.x, a.y], [(a.x + b.x) / 2, (a.y + b.y) / 2]) : tramo([a.x, a.y], [b.x, b.y]));
    }
    return { centro: en(cx, 0), eje: { x: s * u.x, y: s * u.y }, lado: 5 * T * k, tramos };
  };
  const campamentos = { atacante: campamento('atacante'), defensor: campamento('defensor') };
  return {
    aldea: true, nivel: pueblo.nivel, recurso: pueblo.recurso, cultivo: 'trigo', centro, casas, cerca, campos: [], extraccion: null, campamentos,
    banderas: { atacante: { ...spawns.atacante }, defensor: { ...spawns.defensor }, centro },
    suministros: { atacante: campamentos.atacante.centro, defensor: campamentos.defensor.centro },
    planta: { escena, recintos, centroId, centro, giro, metrosPorUl: k },
  };
}
