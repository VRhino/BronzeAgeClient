// El pueblo en el campo de una batalla de pueblo (saqueo, intento de ocupación y contra rebeldes; Víctor, 2026-12-14): sus casas, la cerca con
// cuatro entradas, los campos de la aldea o la extracción del extractor, y a las afueras, delante de la placa de cada bando, su campamento con
// empalizada. Banderas: una delante de cada campamento y otra en el centro del pueblo. Lo mismo en el servidor (lo que no se pisa: casas, cerca y empalizadas)
// y en el navegador (lo que se pinta): sale del ticket y de los spawns, y el azar, del `pueblo_id`.
import { TipoEstructuraOcupable, type BattleTicket, type PuebloEnBatalla } from '../../contrato/gen/bronzeage/v1/battle_pb';
import { azar } from '../../mundo3d/ruido';
import type { P, Spawns } from './generador';
import { trazadoDeAldea, type PlantaEnBatalla } from './aldea';
import type { EpocaDePlaza, RelieveDeAldea } from '../../ciudad3d/estado';
import { estiloEpoca, sigilo } from '../../motor/proyeccion';
import type { Sigilo } from '../../tiposDominio';
import { etapaDePlano, trazadoDeFuerte, type Etapa } from './fuerte';
import { enPoligono, escenaDeBandidos, trazadoDeBandidos, type CampamentoDeBandidos } from './bandidos';
import { plazaEnCampo, trazadoDePlaza, type Plaza } from './plaza';

type Lado = 'atacante' | 'defensor';

/** Una caja del suelo: su centro, su `ancho` a lo largo de `giro` (rad) y su `fondo` de través. */
export interface Caja {
  x: number;
  y: number;
  ancho: number;
  fondo: number;
  giro: number;
}
/** Un tramo recto de cerca o de empalizada. */
export interface Tramo {
  a: P;
  b: P;
}
export interface Campamento {
  centro: P;
  /** Hacia fuera del pueblo (unitario): la entrada está en el lado contrario. */
  eje: P;
  lado: number;
  tramos: Tramo[];
}
export interface Trazado {
  aldea: boolean;
  nivel: number;
  recurso: string;
  cultivo: string | null;
  centro: P;
  /** No se pisan. */
  casas: Caja[];
  /** La cerca del pueblo: no se cruza, se entra por sus entradas (Víctor, 2026-12-14). */
  cerca: Tramo[];
  /** Los campos de la aldea: se pisan. */
  campos: Caja[];
  /** Las calles y los caminos de la plaza: se pisan siempre, aunque caigan en cuesta (`abrirCalles`). */
  calles?: Caja[];
  /** La extracción del extractor (mina o cantera, según el recurso): no se pisa. */
  extraccion: Caja | null;
  /** Los campamentos de cada bando, con su empalizada: como la cerca, se entra por su puerta. */
  campamentos: Record<Lado, Campamento>;
  banderas: Record<Lado | 'centro', P> & { /** Las A y B de la ciudadela. */ otras?: P[] };
  suministros: Record<Lado, P>;
  /** Los suministros de los complejos de los lados de la aldea o de los espacios grandes de una plaza: de nadie al empezar, a disputar. */
  afueras?: P[];
  /** Con la planta del juego (`aldea.ts`): lo que dibuja el navegador con los modelos de la vista de la aldea. */
  planta?: PlantaEnBatalla;
  /** En una avanzada (`fuerte.ts`): dónde va su plano (el origen, en `centro`, girado `giro`), su relieve, en ul, la época de su plaza madre y
   * el sigilo de su dueño. */
  fuerte?: { etapa: Etapa; centro: P; giro: number; metrosPorUl: number; relieve: RelieveDeAldea; epoca?: EpocaDePlaza; sigilo?: Sigilo };
  /** En un campamento de bandidos con escena (`bandidos.ts`): su plano en el campo. */
  bandidos?: CampamentoDeBandidos;
  /** En el asalto a una plaza (`plaza.ts`): la plaza en el campo. */
  plaza?: Plaza & { centro: P; giro: number };
}

/** Las medidas del trazado (m), por ajustar jugando. */
export const PUEBLO = {
  // la cerca, un cuadrado de medio lado `cerca + cercaPorNivel × nivel`, con una entrada de `entrada` m en medio de cada lado
  cerca: 28, cercaPorNivel: 4, entrada: 12,
  // las calles (en cruz, de entrada a entrada) y la plaza del centro quedan libres
  calle: 6, plaza: 12,
  // las casas, en una rejilla de `paso` m desde `calle + 6` m del eje; `casas + casasPorNivel × nivel` de ellas
  paso: 12, casas: 6, casasPorNivel: 3,
  // el campamento: un cuadrado de `campamento` m de lado, su frente a `detras` m detrás de la placa y con una entrada de `entradaCampamento` m
  campamento: 36, detras: 4, entradaCampamento: 14,
};

const sumar = (a: P, b: P, k = 1): P => ({ x: a.x + b.x * k, y: a.y + b.y * k });

/** El trazado del pueblo de un ticket; null si la batalla no es de un pueblo (o el ticket no dice cómo es). */
export function trazadoDelTicket(t: BattleTicket, spawns: Spawns): Trazado | null {
  const c = t.contextoEstrategico?.tipo;
  const etapa = etapaDePlano(t);
  if (etapa) return trazadoDeFuerte(spawns, etapa, c?.case === 'avanzada' ? estiloEpoca(c.value.estiloEpocaMadre) : undefined, t.defensor?.sigilo && sigilo(t.defensor.sigilo));
  const escena = escenaDeBandidos(t);
  if (escena) return trazadoDeBandidos(spawns, escena);
  const plaza = plazaEnCampo(t, spawns);
  if (plaza) return trazadoDePlaza(plaza);
  if ((c?.case !== 'saqueoPueblo' && c?.case !== 'intentoOcupacion' && c?.case !== 'contraRebeldes') || !c.value.pueblo) return null;
  // shortcut: solo las aldeas de trigo de nivel 1 a 3 tienen ya su planta del juego (Víctor, 2026-12-14: caso a caso); las demás, el trazado de antes
  return trazadoDeAldea(c.value.pueblo, spawns, c.value.puebloId ?? '') ?? trazadoDelPueblo(c.value.puebloId ?? '', c.value.pueblo, spawns);
}

/** Una semilla de un texto (FNV-1a). */
function semillaDe(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

export function trazadoDelPueblo(puebloId: string, pueblo: PuebloEnBatalla, spawns: Spawns): Trazado {
  const sem = semillaDe(puebloId), az = (i: number, j: number) => azar(sem, i, j);
  const nivel = Math.min(5, Math.max(1, pueblo.nivel)), aldea = pueblo.tipo === TipoEstructuraOcupable.ESTRUCTURA_ALDEA;
  // el marco del pueblo: centro entre las dos placas, `u` hacia el atacante y `v` de través
  const centro = { x: (spawns.atacante.x + spawns.defensor.x) / 2, y: (spawns.atacante.y + spawns.defensor.y) / 2 };
  const u = spawns.eje, v = { x: -u.y, y: u.x }, giro = Math.atan2(u.y, u.x);
  const en = (a: number, b: number): P => sumar(sumar(centro, u, a), v, b);
  const R = PUEBLO.cerca + PUEBLO.cercaPorNivel * nivel, e = PUEBLO.entrada / 2;

  // la cerca: cada lado, en dos tramos que dejan la entrada en medio
  const cerca: Tramo[] = [];
  for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    cerca.push({ a: en(sa * R, sb * R), b: en(sa * R, sb * e) }, { a: en(sa * R, sb * R), b: en(sa * e, sb * R) });
  }

  // las casas: en la rejilla de cada cuarto, fuera de las calles y de la plaza, saltando huecos al azar hasta las que tocan
  const sitios: [number, number][] = [];
  for (let a = PUEBLO.calle + 6; a <= R - 7; a += PUEBLO.paso) for (let b = PUEBLO.calle + 6; b <= R - 7; b += PUEBLO.paso) for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) sitios.push([sa * a, sb * b]);
  const quedan = Math.min(1, (PUEBLO.casas + PUEBLO.casasPorNivel * nivel) / sitios.length);
  const casas: Caja[] = sitios.flatMap(([a, b], k) => {
    if (az(k, 1) > quedan) return [];
    // de 5 a 8 m por de 4 a 6, movida hasta 1 m y girada hasta 0,2 rad: sin salirse de su sitio (ni a la calle ni a la cerca)
    const p = en(a + (az(k, 2) - 0.5) * 2, b + (az(k, 3) - 0.5) * 2);
    return [{ ...p, ancho: 5 + 3 * az(k, 4), fondo: 4 + 2 * az(k, 5), giro: giro + (az(k, 6) - 0.5) * 0.4 }];
  });

  // fuera de la cerca, a los lados (de través): los campos de la aldea, o la extracción del extractor
  const lado = az(0, 7) < 0.5 ? 1 : -1;
  const campos: Caja[] = aldea ? [-1, 1].flatMap((sb) => [-1, 1].map((sa) => ({ ...en(sa * 17, sb * (R + 16)), ancho: 30, fondo: 20, giro }))) : [];
  const extraccion = aldea ? null : { ...en(0, lado * (R + 14)), ancho: 16, fondo: 12, giro: giro + (az(0, 8) - 0.5) * 0.4 };

  // los campamentos: detrás de la placa de cada bando, su entrada hacia el pueblo; la bandera, en la placa, delante de la entrada
  const campamento = (l: Lado): Campamento => {
    const placa = spawns[l], d = Math.hypot(placa.x - centro.x, placa.y - centro.y) || 1, o = { x: (placa.x - centro.x) / d, y: (placa.y - centro.y) / d }, w = { x: -o.y, y: o.x };
    const m = PUEBLO.campamento / 2, ec = PUEBLO.entradaCampamento / 2, frente = PUEBLO.detras, fondo = frente + PUEBLO.campamento;
    const p = (a: number, b: number) => sumar(sumar(placa, o, a), w, b);
    return {
      centro: p(frente + m, 0), eje: o, lado: PUEBLO.campamento,
      tramos: [
        { a: p(frente, -m), b: p(frente, -ec) }, { a: p(frente, ec), b: p(frente, m) },
        { a: p(frente, m), b: p(fondo, m) }, { a: p(fondo, m), b: p(fondo, -m) }, { a: p(fondo, -m), b: p(frente, -m) },
      ],
    };
  };
  const campamentos = { atacante: campamento('atacante'), defensor: campamento('defensor') };
  return {
    aldea, nivel, recurso: pueblo.recurso, cultivo: pueblo.cultivo ?? null, centro, casas, cerca, campos, extraccion, campamentos,
    banderas: { atacante: { ...spawns.atacante }, defensor: { ...spawns.defensor }, centro },
    suministros: { atacante: campamentos.atacante.centro, defensor: campamentos.defensor.centro },
  };
}

/** Lo que hay en cada celda de la rejilla de lo que no se pisa. */
export const SUELO = { libre: 0, noSePisa: 1 } as const;
/** La rejilla del servidor (`noSePisa`): (n × n) celdas de `celda` m desde la esquina (−lado/2, −lado/2). */
export interface Rejilla {
  lado: number;
  celda: number;
  n: number;
  celdas: Uint8Array;
}

/** La misma rejilla con celdas de `celda` m (cada celda nueva toma la de zonas que cubre su centro): para que el A* vea los huecos del pueblo. */
export function refinar(r: Rejilla, celda: number): Rejilla {
  const n = Math.ceil(r.lado / celda), celdas = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = Math.min(r.n - 1, Math.floor(((i + 0.5) * celda) / r.celda)), b = Math.min(r.n - 1, Math.floor(((j + 0.5) * celda) / r.celda));
    celdas[j * n + i] = r.celdas[b * r.n + a]!;
  }
  return { lado: r.lado, celda, n, celdas };
}

/** Abre en `r` (la deja pisable) cada celda que toca una calle o un camino de `t` (su centro a menos de `holgura` m de la caja): en la cuesta de
 * una plaza, el acantilado que cae en sus calles no las corta. Antes de `estampar`, que vuelve a cerrar las casas. */
export function abrirCalles(t: Trazado | null, r: Rejilla, holgura = 0): void {
  for (const c of t?.calles ?? []) {
    const cg = Math.cos(c.giro), sg = Math.sin(c.giro), radio = Math.hypot(c.ancho, c.fondo) / 2 + r.celda;
    for (let y = c.y - radio; y <= c.y + radio; y += r.celda) for (let x = c.x - radio; x <= c.x + radio; x += r.celda) {
      const i = Math.floor((x + r.lado / 2) / r.celda), j = Math.floor((y + r.lado / 2) / r.celda);
      if (i < 0 || j < 0 || i >= r.n || j >= r.n) continue;
      const cx = i * r.celda + r.celda / 2 - r.lado / 2 - c.x, cy = j * r.celda + r.celda / 2 - r.lado / 2 - c.y;
      if (Math.abs(cx * cg + cy * sg) <= c.ancho / 2 + holgura && Math.abs(-cx * sg + cy * cg) <= c.fondo / 2 + holgura) r.celdas[j * r.n + i] = SUELO.libre;
    }
  }
}

/** Marca el pueblo en la rejilla: casas y extracción, que no se pisan (la celda cuyo centro cae en la caja, con medio metro de margen, y la
 * de su centro), y la cerca y las empalizadas, que tampoco (las celdas que cruzan). */
export function estampar(t: Trazado, r: Rejilla): void {
  const celda = (p: P) => {
    const i = Math.floor((p.x + r.lado / 2) / r.celda), j = Math.floor((p.y + r.lado / 2) / r.celda);
    return i < 0 || j < 0 || i >= r.n || j >= r.n ? -1 : j * r.n + i;
  };
  for (const c of [...t.casas, ...(t.extraccion ? [t.extraccion] : [])]) {
    const cg = Math.cos(c.giro), sg = Math.sin(c.giro), radio = Math.hypot(c.ancho, c.fondo) / 2 + r.celda;
    for (let y = c.y - radio; y <= c.y + radio; y += r.celda) {
      for (let x = c.x - radio; x <= c.x + radio; x += r.celda) {
        const k = celda({ x, y });
        if (k < 0) continue;
        // el centro de la celda, en el marco de la caja
        const cx = (k % r.n) * r.celda + r.celda / 2 - r.lado / 2 - c.x, cy = Math.floor(k / r.n) * r.celda + r.celda / 2 - r.lado / 2 - c.y;
        if (Math.abs(cx * cg + cy * sg) <= c.ancho / 2 + 0.5 && Math.abs(-cx * sg + cy * cg) <= c.fondo / 2 + 0.5) r.celdas[k] = SUELO.noSePisa;
      }
    }
    // y la de su centro: lo más pequeño que una celda (un árbol, un almiar) también se esquiva
    const k0 = celda(c);
    if (k0 >= 0) r.celdas[k0] = SUELO.noSePisa;
  }
  // en la de mina, lo alto de la roca tampoco: dentro de sus muros, nadie llega, y nadie se despliega ahí (la zona de despliegue la toca); en
  // el fuerte, su cortado
  const pl = t.planta ?? t.fuerte, re = pl?.relieve;
  if (pl && re) {
    const cos = Math.cos(pl.giro), sin = Math.sin(pl.giro), k = pl.metrosPorUl, [u0, v0, u1, v1] = re.caja, R = Math.hypot(Math.max(-u0, u1), Math.max(-v0, v1)) * k;
    for (let y = pl.centro.y - R; y <= pl.centro.y + R; y += r.celda) for (let x = pl.centro.x - R; x <= pl.centro.x + R; x += r.celda) {
      const dx = (x - pl.centro.x) / k, dy = (y - pl.centro.y) / k, kk = celda({ x, y });
      if (kk >= 0 && re.clase(dx * cos + dy * sin, -dx * sin + dy * cos) === 3) r.celdas[kk] = SUELO.noSePisa;
    }
  }
  // las rocas del campamento de bandidos, enteras
  for (const roca of t.bandidos?.rocas ?? []) {
    const x0 = Math.min(...roca.map((p) => p.x)), x1 = Math.max(...roca.map((p) => p.x)), y0 = Math.min(...roca.map((p) => p.y)), y1 = Math.max(...roca.map((p) => p.y));
    for (let y = y0; y <= y1; y += r.celda) for (let x = x0; x <= x1; x += r.celda) {
      const k = celda({ x, y });
      if (k >= 0 && enPoligono(roca, { x: (k % r.n + 0.5) * r.celda - r.lado / 2, y: (Math.floor(k / r.n) + 0.5) * r.celda - r.lado / 2 })) r.celdas[k] = SUELO.noSePisa;
    }
  }
  for (const s of [...t.cerca, ...t.campamentos.atacante.tramos, ...t.campamentos.defensor.tramos]) {
    const largo = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
    for (let d = 0; d <= largo; d += 0.5) {
      const k = celda({ x: s.a.x + ((s.b.x - s.a.x) * d) / largo, y: s.a.y + ((s.b.y - s.a.y) * d) / largo });
      if (k >= 0) r.celdas[k] = SUELO.noSePisa;
    }
  }
}
