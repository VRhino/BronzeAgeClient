// «Dónde naces»: la ficha de un campamento, dos frente a frente y las cartas de todos, en HTML. El mapa, en `nacerMapa.ts`; su CSS, `estilos/nacer.css`.
import type { TropaReclutable } from '../apiCliente';
import { dibujo, dibujoA, dibujoDeNodo } from '../dibujos/dibujos';
import { RADIO_FOCO, RADIO_FRONTERA, type AnalisisCampamento, type ClaseDeSuelo, type Valoracion } from '../mundo/analisisCampamento';
import { RECURSO_NOMBRE } from '../paletas';
import type { CampamentoParaElegir } from '../tiposDominio';
import { dibujoDeBandidos } from './fichaMundo';
import type { Marca } from './nacerMapa';
import { acto, banda, cuantos, escapar, letrero, tropa } from './piezas';

export interface Campamento {
  c: CampamentoParaElegir;
  nombre: string;
  color: string;
  abierto: boolean;
  recomendado: boolean;
  /** `undefined` hasta que lleguen los datos de juego. */
  edificio: string | undefined;
  /** Las tropas de su edificio: las que ofrece desde el primer día y las que llegan con su tecnología. */
  ya: TropaReclutable[];
  luego: TropaReclutable[];
  /** Lo que sale del mapa del mundo; `null` hasta que llegue. */
  analisis: AnalisisCampamento | null;
  valoracion: Valoracion | null;
  vecino: { i: number; nombre: string; distancia: number } | null;
}

const EDIFICIO: Record<string, [string, string]> = { barracon: ['Barracón', 'infantería'], galeriaDeTiro: ['Galería de tiro', 'arqueros y honderos'], caballerizas: ['Caballerizas', 'jinetes y carros'] };
const SUELO: [ClaseDeSuelo, string, string][] = [['agua', 'Agua', '#2f5f95'], ['costa', 'Costa', '#d9c98a'], ['llano', 'Llano', '#8fbf63'], ['colina', 'Colina', '#5f8446'], ['montana', 'Montaña', '#8a7d6a']];
const NODOS = ['cobre', 'estano', 'hierro', 'oro', 'piedra'];

const u = (d: number): string => `${Math.round(d)} u`;
const pct = (x: number): string => `${Math.round(x * 100)} %`;
const muchos = (n: number): string => (n > 20 ? '20+' : String(n));
const gente = (x: Campamento): number => x.c.residentes + x.c.eligieronComoInicial;

const carpa = (x: Campamento, alto: number): string => `<span class="ent-carpa">${dibujoA('mercenarios', alto)}<u style="--c:${x.color}"></u>${x.abierto ? '' : dibujoA('candado', 24)}</span>`;
const cuantas = (v: Valoracion | null): number => (v ? Math.max(1, Math.round(v.nota * 5)) : 0);
const estrellas = (v: Valoracion | null): string => {
  const n = cuantas(v);
  return `<span class="ent-est" role="img" aria-label="${n} de 5">${[1, 2, 3, 4, 5].map((i) => `<i${i <= n ? ' class="ll"' : ''}></i>`).join('')}</span>`;
};
const suelo = (a: AnalisisCampamento): string => `<span class="ent-sue">${SUELO.filter(([k]) => a.suelo[k] > 0.005).map(([k, n, c]) => `<i style="flex:${a.suelo[k]};background:${c}"${letrero(`${n}, ${pct(a.suelo[k])}`)}></i>`).join('')}</span>`;
/** De cero a cinco dibujos llenos. */
const llenos = (v: number): number => Math.ceil(v * 5 - 0.25);
const medida = (id: string, nombre: string, v: number, alto = 24): string => `<span class="ent-cinco"${letrero(`${nombre}, ${pct(v)}`)}>${[0, 1, 2, 3, 4].map((i) => `<u${i < llenos(v) ? '' : ' class="ent-no"'}>${dibujoA(id, alto)}</u>`).join('')}</span>`;
const cerca = (a: AnalisisCampamento, r: string): number => a.nodos.filter((n) => n.tipo === r && n.distancia <= RADIO_FOCO).length;

/** Cuántas tropas se ven dibujadas; las demás, en el letrero de «+N». */
const A_LA_VISTA = 6;
function htmlTropa({ edificio, ya, luego }: Campamento): string {
  const [nombre, lema] = EDIFICIO[edificio ?? ''] ?? ['', ''], ven = luego.slice(0, Math.max(0, A_LA_VISTA - ya.length)), resto = luego.slice(ven.length);
  return `<h3>Su tropa: ${lema}</h3><div class="ent-tropa"><span${letrero(nombre)}>${dibujoA(`e-${edificio}`, 56)}</span>${ya.map((t) => tropa(t.id, 58, ['Desde el primer día.'])).join('')}
      ${ven.length ? `<span class="ent-luego">${ven.map((t) => tropa(t.id, 50, ['Cuando se descubra su tecnología.'])).join('')}</span>` : ''}${resto.length ? `<b${letrero('Y además', resto.map((t) => t.nombre))}>+${resto.length}</b>` : ''}</div>
    <p class="ent-peq">${ya.length ? 'Las de color, desde el primer día. Las demás, al descubrir su tecnología.' : 'Llegan al descubrir su tecnología. Hasta entonces, la tropa con la que naces.'}</p>`;
}

function htmlTierra(x: Campamento, a: AnalisisCampamento): string {
  const fila = (id: string, texto: string): string => `<li>${dibujo(id)}<span>${texto}</span></li>`, peor = Math.max(0, ...a.bandidos.map((b) => b.nivel));
  return `<h3>La tierra</h3>${suelo(a)}<p class="ent-leyenda">${SUELO.filter(([k]) => a.suelo[k] >= 0.01).map(([k, n, c]) => `<span><i style="background:${c}"></i>${n} ${pct(a.suelo[k])}</span>`).join('')}</p>
    <div class="ent-dos"><span>${medida('r-trigo', 'Fertilidad', a.fertilidad)}<small>Fertilidad</small></span><span>${medida('arbol', 'Bosque', a.bosque)}<small>Bosque</small></span></div>
    <h3>Yacimientos <small>en tu zona, y + en la frontera</small></h3><div class="ent-nodos">${NODOS.map((r) => {
      const suyos = a.nodos.filter((n) => n.tipo === r), z = cerca(a, r), f = suyos.length - z;
      return `<span${suyos.length ? '' : ' class="ent-no"'}${letrero(RECURSO_NOMBRE[r] ?? r, [suyos.length ? `El más cercano, a ${u(suyos[0]!.distancia)}.` : `Ninguno a menos de ${RADIO_FRONTERA} u.`])}>${dibujo(dibujoDeNodo(r))}<small>${RECURSO_NOMBRE[r] ?? r}</small><b>${muchos(z)}${f ? `<em>+${muchos(f)}</em>` : ''}</b></span>`;
    }).join('')}</div>
    <h3>Alrededor</h3><ul class="ent-alrededor">${fila('ejercito', gente(x) ? `<b>${x.c.residentes}</b> viven aquí y <b>${x.c.eligieronComoInicial}</b> nacieron` : 'Nadie lo ha elegido: la tierra es toda tuya')}
      ${fila('rio', a.rio ? `Río${a.rio.navegable ? ' navegable' : ''} a <b>${u(a.rio.distancia)}</b>` : 'Sin río cerca')}${fila('costa', a.agua === null ? 'Sin costa ni lago cerca' : `Costa o lago a <b>${u(a.agua)}</b>`)}
      ${fila('bandidos1', a.bandidos.length ? `<b>${cuantos(a.bandidos.length, 'guarida')}</b> de bandidos, hasta nivel ${peor}, a <b>${u(a.bandidos[0]!.distancia)}</b>` : 'Sin bandidos cerca')}
      ${x.vecino ? fila('mercenarios', `<button type="button" class="ent-enlace" data-camp="${x.vecino.i}">${escapar(x.vecino.nombre)}</button> a <b>${u(x.vecino.distancia)}</b>`) : ''}</ul>`;
}

/** La ficha de un campamento. `varios`: hay más de uno abierto; `hayMapa`: el del mundo ya ha llegado. */
export function htmlFichaCamp(x: Campamento, { varios, hayMapa, naciendo }: { varios: boolean; hayMapa: boolean; naciendo: boolean }): string {
  return `<header>${carpa(x, 50)}<span><h2>${escapar(x.nombre)}</h2>${x.valoracion ? estrellas(x.valoracion) : ''}${varios && x.recomendado ? '<em class="ent-rec">Recomendado</em>' : ''}</span></header>${banda}
    <div class="losa-cuerpo">${x.valoracion?.razones.length ? `<p class="ent-razones">${x.valoracion.razones.join(' · ')}</p>` : ''}${x.edificio ? htmlTropa(x) : ''}
      ${x.analisis ? htmlTierra(x, x.analisis) : `<p class="ent-peq">${hayMapa ? 'Este campamento no está en el mapa del mundo.' : 'Mirando lo que hay alrededor.'}</p>`}</div>
    <div class="losa-pie">${varios ? acto('Comparar', 'data-comparar') : ''}${acto(!x.abierto ? 'Cerrado en esta prueba' : naciendo ? 'Naciendo' : 'Nacer aquí', 'data-nacer', { clase: 'fuerte', apagado: !x.abierto || naciendo })}</div>`;
}

/** Dos campamentos frente a frente: cada fila, con el que gana en ella. */
export function htmlFrente(par: [Campamento, number][]): string {
  const [A, B] = par.map(([x]) => x) as [Campamento, Campamento];
  const fila = (titulo: string, h: (x: Campamento, a: AnalisisCampamento) => string, cifra?: (x: Campamento, a: AnalisisCampamento) => number): string => {
    if (!A.analisis || !B.analisis) return '';
    const [a, b] = cifra ? [cifra(A, A.analisis), cifra(B, B.analisis)] : [0, 0];
    return `<div class="ent-fila2"><span${a > b ? ' class="ent-gana"' : ''}>${h(A, A.analisis)}</span><em>${titulo}</em><span${b > a ? ' class="ent-gana"' : ''}>${h(B, B.analisis)}</span></div>`;
  };
  const a = (d: number | null | undefined): string => (d == null ? '<small>Lejos</small>' : `<b>${u(d)}</b>`), lejos = (d: number | null | undefined): number => -(d ?? Infinity);
  const guaridas = (x: AnalisisCampamento): number => x.bandidos.filter((b) => b.distancia <= RADIO_FOCO).length;
  return `<header><h2>Frente a frente</h2><button type="button" class="losa-x" data-solo aria-label="Cerrar">✕</button></header>${banda}
    <div class="losa-cuerpo"><div class="ent-par">${par.map(([x]) => `<div>${carpa(x, 58)}<b>${escapar(x.nombre)}</b></div>`).join('')}</div>
      ${fila('Valoración', (x) => estrellas(x.valoracion), (x) => cuantas(x.valoracion))}
      ${fila('Tropa', (x) => (x.edificio ? `${dibujoA(`e-${x.edificio}`, 38)}<small>${EDIFICIO[x.edificio]?.[0] ?? ''}</small>` : ''))}
      ${fila('Primer día', (x) => x.ya.map((t) => tropa(t.id, 40)).join('') || '<small>Ninguna</small>', (x) => x.ya.length)}
      ${fila('Gente', (x) => (gente(x) ? `<b>${gente(x)}</b>` : '<small>Vacío</small>'), (x) => -gente(x))}
      ${fila('Terreno', (_x, m) => suelo(m))}
      ${fila('Fertilidad', (_x, m) => medida('r-trigo', 'Fertilidad', m.fertilidad, 20), (_x, m) => llenos(m.fertilidad))}
      ${fila('Bosque', (_x, m) => medida('arbol', 'Bosque', m.bosque, 20), (_x, m) => llenos(m.bosque))}
      ${fila('Yacimientos', (_x, m) => `<span class="ent-min">${NODOS.filter((r) => cerca(m, r)).map((r) => `<u>${dibujoA(dibujoDeNodo(r), 22)}${muchos(cerca(m, r))}</u>`).join('')}</span>`)}
      ${fila('Río', (_x, m) => a(m.rio?.distancia), (_x, m) => lejos(m.rio?.distancia))}
      ${fila('Costa o lago', (_x, m) => a(m.agua), (_x, m) => lejos(m.agua))}
      ${fila('Bandidos', (_x, m) => (guaridas(m) ? `<b>${guaridas(m)}</b>` : '<small>Ninguno</small>'), (_x, m) => -guaridas(m))}
      ${fila('Vecino', (x) => a(x.vecino?.distancia), (x) => x.vecino?.distancia ?? 0)}</div>
    <div class="losa-pie">${par.map(([, i]) => acto('Me quedo con este', `data-camp="${i}"`, { clase: 'fuerte' })).join('')}</div>`;
}

/** Las cartas de los campamentos abiertos, el mejor delante, y «Elegir por mí». */
export function htmlTira(todos: Campamento[], mirados: number[]): string {
  const orden = todos.map((x, i) => [x, i] as const).filter(([x]) => x.abierto).sort(([a], [b]) => (b.valoracion?.nota ?? 0) - (a.valoracion?.nota ?? 0));
  return `<button type="button" class="ent-carta ent-azar" data-azar>${dibujoA('viaje', 40)}<b>Elegir por mí</b></button>${orden.map(([x, i]) => `<button type="button" class="ent-carta" data-camp="${i}" aria-pressed="${mirados.includes(i)}"><u style="background:${x.color}"></u>
      ${x.edificio ? dibujoA(`e-${x.edificio}`, 38) : ''}<b>${escapar(x.nombre)}</b>${estrellas(x.valoracion)}<small>${gente(x) ? cuantos(gente(x), 'héroe') : 'Vacío'}</small></button>`).join('')}`;
}

/** La marca de un campamento en el mapa. */
export const htmlMarca = (x: Campamento, elegido: boolean, comparado: boolean): string =>
  `<button type="button" class="ent-marca${x.abierto ? '' : ' ent-cerrado'}${comparado ? ' ent-comparado' : ''}" aria-pressed="${elegido}">${carpa(x, elegido ? 56 : 42)}<span class="ent-rotulo">${escapar(x.nombre)}</span></button>`;

/** Lo que se ve de cerca alrededor de un campamento: sus yacimientos y las guaridas de bandidos. */
export function cercaDe({ analisis: a }: Campamento): Marca[] {
  if (!a) return [];
  // la piedra está por todas partes: una por cada hueco de 45 u
  const vistos = new Set<string>(), nodos = a.nodos.filter(({ tipo, posicion: p }) => {
    const k = `${Math.round(p.x / 45)},${Math.round(p.y / 45)}`;
    return tipo !== 'piedra' || (!vistos.has(k) && vistos.add(k));
  });
  return [...nodos.map((n) => ({ punto: n.posicion, html: `<span class="ent-nodo">${dibujoA(dibujoDeNodo(n.tipo), 24)}</span>` })),
    ...a.bandidos.map((b) => ({ punto: b.posicion, html: `<span class="ent-nodo">${dibujoA(`bandidos${dibujoDeBandidos(b.nivel)}`, 34)}</span>` }))];
}
