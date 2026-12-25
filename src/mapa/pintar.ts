// El mapa grande: el suelo dibujado, las tierras, las rutas y, de pie y de atrás adelante, todo lo demás.
import type { ProyeccionJugador } from '../apiCliente';
import type { Cultivo } from '../mundo/fertilidad';
import { dibujoDeNodo } from '../dibujos/dibujos';
import { exploradoDe } from '../mundo/capasDelMapa';
import { hayArtefacto, vistaDelLienzo } from '../mundo/pintarArtefacto';
import { RECURSO_COLOR, RECURSO_NOMBRE } from '../paletas';
import type { MapaGenerado } from '../terreno';
import { colorEnElMapa, cosasDelMapa, plazasDelMapa, type Cosa, type Seleccion } from './cosas';
import { pintarFertilidad, pintarParcelas } from './cultivos';
import { marca } from './marcas';
import { COLOR_SIN_VER, pintarNiebla } from './niebla';
import { cuentaDe, MIDE, robadoPorSitio } from '../ui/cuentaDeRutas';
import { miles } from '../ui/juegoVisual';
import { estaParada, type Ruta } from './rutas';
import { pintarSuelo } from './suelo';
import { pintarTierras } from './tierras';

type Punto = { x: number; y: number };
type Ctx = CanvasRenderingContext2D;

/** Algo pintado que se puede tocar: sus pies y su caja, en píxeles de la pantalla. */
export interface Tocable { sel: Seleccion; x: number; y: number; x0: number; y0: number; x1: number; y1: number }
export interface OpcionesDelMapa {
  capas: ReadonlySet<string>;
  cultivo?: Cultivo;
  /** La fertilidad desde la que cabe una aldea. */
  minima: number;
  rutas: readonly Ruta[];
  elegida: Seleccion | null;
  /** Las miniaturas que faltaban han llegado: hay que volver a pintar. */
  alLlegar: () => void;
  /** Lo que se pinta en el suelo, debajo de las miniaturas. */
  enElSuelo?: () => void;
}

const TINTA = '#1a1008', ORO = '#f6c94f', TUYO = '#ffd23f';
/** Píxeles por unidad: por debajo, lo menudo es un punto; por encima, cada cosa dice su nombre. */
const LEJOS = 1.75, CERCA = 3.3, NODOS_CERCA = 2.6;

const via = (ctx: Ctx, l: readonly Punto[], e: number): void => { ctx.beginPath(); l.forEach((q, i) => (i ? ctx.lineTo(q.x * e, q.y * e) : ctx.moveTo(q.x * e, q.y * e))); };

/** El suelo, los caminos y la niebla; `bajoLaNiebla` pinta lo que ella ha de tapar. Dice si aún falta suelo por dibujar. */
export function pintarFondo(ctx: Ctx, mapa: MapaGenerado, p: ProyeccionJugador, escala: number, bajoLaNiebla?: () => void): boolean {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = COLOR_SIN_VER;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
  const falta = hayArtefacto(mapa) && pintarSuelo(ctx, mapa, escala);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  const grueso = Math.min(1.5, Math.max(0.6, escala / 3));
  for (const [color, borde] of [['#3a261499', 2], ['#d8b87e', 0]] as const) {
    ctx.strokeStyle = color;
    for (const c of p.caminos ?? []) if (c.puntos.length > 1) { ctx.lineWidth = (c.escalon === 0 ? 1.3 : 2.4) * grueso + borde; via(ctx, c.puntos, escala); ctx.stroke(); }
  }
  bajoLaNiebla?.();
  pintarNiebla(ctx, p.exploracion, escala);
  ctx.restore();
  return falta;
}

/** Pinta el mapa con la cámara ya puesta en `ctx` y devuelve lo que se puede tocar, de atrás adelante, y si hay que seguir pintando suelo. */
export function pintarMapa(ctx: Ctx, mapa: MapaGenerado, p: ProyeccionJugador, escala: number, o: OpcionesDelMapa): { tocables: Tocable[]; falta: boolean; aPantalla: (q: Punto) => [number, number] } {
  const { capas, elegida } = o, vista = vistaDelLienzo(ctx, escala), color = colorEnElMapa(p, capas.has('relaciones')), tierras = capas.has('territorios');
  const falta = pintarFondo(ctx, mapa, p, escala, () => { if (tierras) pintarTierras(ctx, p, escala, color, (f) => f !== p.faccionId); });
  if (o.cultivo) pintarFertilidad(ctx, mapa, p.exploracion, o.minima, escala, o.cultivo);
  if (capas.has('parcelas')) pintarParcelas(ctx, mapa, p, vista, escala);
  if (tierras) pintarTierras(ctx, p, escala, color, (f) => f === p.faccionId);
  o.enElSuelo?.();

  const { dpr } = vista, m = ctx.getTransform(), W = ctx.canvas.width / dpr, H = ctx.canvas.height / dpr, ox = m.e / dpr, oy = m.f / dpr, e = Math.min(1.3, Math.max(0.7, escala / 2.7));
  ctx.save();
  miradas(ctx, p, escala);
  rutas(ctx, o, escala, e, p.instante);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const px = (q: Punto): [number, number] => [q.x * escala + ox, q.y * escala + oy], fuera = (x: number, y: number): boolean => x < -90 || y < -40 || x > W + 90 || y > H + 120;
  const tocables: Tocable[] = [], ocupado: [number, number, number, number][] = [], rotulos: [string, number, number, Rotulo][] = [];

  /** Una miniatura con los pies en (x, y). */
  const pon = (dibujo: string, tinta: string, x: number, y: number, parte: number, c: Partial<Cosa> = {}): number => {
    const q = marca(dibujo, tinta, parte, dpr, o.alLlegar);
    if (!q) return 0;
    if (c.sel && !c.encima && !c.prendido && elegida?.id === c.sel.id) {
      ctx.beginPath(); ctx.ellipse(x, y, q.w * 0.56, q.w * 0.27, 0, 0, 7);
      ctx.fillStyle = '#ffe08a66'; ctx.fill(); ctx.strokeStyle = '#fff0b8'; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.save();
    ctx.globalAlpha = c.tenue ? 0.72 : 1;
    ctx.translate(x, y);
    if (c.gira) ctx.scale(-1, 1);
    ctx.drawImage(q.lienzo, q.x, q.y, q.w, q.h);
    ctx.restore();
    if (c.sel) tocables.push({ sel: c.sel, x, y, x0: x + q.x + q.w * 0.08, x1: x + q.x + q.w * 0.92, y0: y + q.y + q.h * 0.06, y1: y + q.y + q.h });
    return q.h + q.y;
  };

  interface Rotulo { letra?: string; fondo?: string; grande?: boolean; fijo?: boolean; lado?: string; raya?: string; px?: number }
  /** Una placa con su letra; las que no son fijas se callan si no caben. */
  const placa = (texto: string, x: number, y: number, r: Rotulo): void => {
    const alto = r.px ?? 11;
    ctx.font = `600 ${alto}px ${r.grande ? 'Cinzel, serif' : 'Inter, sans-serif'}`;
    const w = ctx.measureText(texto).width / 2 + (r.grande ? 10 : r.lado ? 9 : 6), h = alto * 0.5 + 5, caja: [number, number, number, number] = [x - w, y - h, x + w, y + h];
    if (!r.fijo && ocupado.some((b) => b[0] < caja[2] && b[2] > caja[0] && b[1] < caja[3] && b[3] > caja[1])) return;
    ocupado.push(caja);
    ctx.beginPath(); ctx.roundRect(caja[0], caja[1], 2 * w, 2 * h, 3);
    ctx.fillStyle = r.fondo ?? '#1b1209ee'; ctx.fill(); ctx.strokeStyle = r.grande ? '#c99a55' : '#8d6a3c'; ctx.lineWidth = 1.2; ctx.stroke();
    if (r.lado) { ctx.fillStyle = r.lado; ctx.fillRect(caja[0] + 1, caja[1] + 1, 4, 2 * h - 2); ctx.fillRect(caja[2] - 5, caja[1] + 1, 4, 2 * h - 2); }
    if (r.raya) { ctx.beginPath(); ctx.roundRect(caja[0], caja[3] + 2, 2 * w, 6, 2); ctx.fillStyle = '#1b1209'; ctx.fill(); ctx.fillStyle = r.raya; ctx.fillRect(caja[0] + 1.5, caja[3] + 3.5, 2 * w - 3, 3); }
    ctx.fillStyle = r.letra ?? '#f1dcae'; ctx.fillText(texto, x, y + (r.grande ? 1 : 0.5));
  };
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cosas = cosasDelMapa(p, capas), plazas = plazasDelMapa(p, capas), pie: [number, () => void][] = [];
  for (const c of cosas) if (c.va) flecha(ctx, px(c.donde), px(c.va), c.tono === 'tu' ? TUYO : c.color, e);
  if (capas.has('nodos')) {
    const visto = exploradoDe(p.exploracion);
    for (const n of mapa.nodos) {
      const [x, y] = px(n.posicion);
      if (x < 0 || y < 0 || x > W || y > H || !visto(n.posicion.x, n.posicion.y)) continue;
      if (escala > NODOS_CERCA) pie.push([y, () => { pon(dibujoDeNodo(n.tipo), '#000', x, y, e * 0.62); if (escala > CERCA) rotulos.push([RECURSO_NOMBRE[n.tipo] ?? n.tipo, x, y + 14 * e, {}]); }]);
      else disco(ctx, x, y, 3, n.tipo === 'piedra' ? '#ddd5c3' : RECURSO_COLOR[n.tipo] ?? '#ddd5c3');
    }
  }
  for (const c of cosas) {
    let [x, y] = px(c.donde);
    if (c.junto) {
      const [a, b] = px(c.junto), lejos = Math.hypot(x - a, y - b) || 1, aparta = Math.max(1, (54 * e) / lejos);
      [x, y] = [a + (x - a) * aparta, b + (y - b) * aparta];
    }
    if (c.encima) y -= 80 * e;
    if (c.prendido) { x += 25 * e; y -= 26 * e; }
    if (fuera(x, y)) continue;
    if (c.menuda && escala < LEJOS && c.tono !== 'mal') { disco(ctx, x, y, 4, c.color); continue; }
    pie.push([c.encima || c.prendido ? Infinity : c.tono === 'tu' ? 1e6 : y, () => {
      const bajo = pon(c.dibujo, c.color, x, y, e * c.parte, c), texto = escala > CERCA ? c.texto : c.deLejos;
      if (texto && c.prendido) rotulos.push([texto, x + 10 * e, y + 2 * e, { fijo: true }]);
      else if (texto) rotulos.push([texto, x, c.encima ? y - 46 * e : y + bajo + 7, c.tono === 'tu' ? { fondo: ORO, letra: '#2a1608', px: 12, fijo: true } : c.tono === 'mal' ? { fondo: c.encima ? '#8f2413' : '#7c1f14f2', letra: '#ffe6d8', fijo: c.encima } : c.tono === 'suyo' ? { lado: c.color } : {}]);
    }]);
  }
  const una = o.rutas.find((r) => r.caravana.id === elegida?.id);
  for (const r of una ? [una] : capas.has('robos') ? o.rutas : []) for (const { punto, n } of robadoPorSitio(cuentaDe(r.caravana, p.instante).robos)) {
    const [x, y] = px(punto);
    if (!fuera(x, y)) pie.push([y, () => { pon('calavera', '#000', x, y, e * 1.15, { sel: { tipo: 'caravana', id: r.caravana.id }, encima: true }); rotulos.push([`−${miles(n)}`, x, y + 21 * e, { fondo: '#7c1f14f2', letra: '#ffe6d8', fijo: r === una }]); }]);
  }
  const nombres: (() => void)[] = [];
  for (const c of [...plazas].sort((a, b) => b.nivel - a.nivel)) {
    const [x, y] = px(c.donde);
    if (fuera(x, y)) continue;
    pie.push([y, () => {
      const bajo = pon(c.dibujo, c.color, x, y, e, c), ancho = (35 + c.nivel * 5) * e;
      nombres.push(() => {
        placa(c.nombre, x, y + bajo + 9, { grande: true, px: escala < LEJOS ? 11 : 11 + c.nivel * 0.8, fijo: true, lado: c.color, raya: c.orden, letra: '#fff0cc' });
        c.avisos.forEach((d, i) => pon(d, c.color, x + ancho + i * 24 * e, y - (12 - i * 6) * e, Math.max(0.6, e * 0.8)));
        if (c.aqui) { const b = pon('tu', color(p.faccionId), x - ancho - 6 * e, y + 4 * e, e * 0.9); rotulos.push(['Tú', x - ancho - 6 * e, y + b + 11 * e, { fondo: ORO, letra: '#2a1608', px: 12, fijo: true }]); }
      });
    }]);
  }
  pie.sort((a, b) => a[0] - b[0]).forEach(([, pinta]) => pinta());
  nombres.forEach((pinta) => pinta());
  rotulos.sort((a, b) => Number(Boolean(b[3].fijo)) - Number(Boolean(a[3].fijo))).forEach((r) => placa(...r));
  ctx.restore();
  return { tocables, falta, aPantalla: px };
}

/** Lo que hay en (x, y), lo de encima primero: lo que se toca de lleno o, si no, lo más cercano; y con ello, lo que pisa el mismo sitio. */
export function tocadas(tocables: readonly Tocable[], x: number, y: number): Seleccion[] {
  const lejos = (t: Tocable, a = x, b = y): number => Math.hypot(t.x - a, t.y - b);
  const una = tocables.filter((t) => x > t.x0 && x < t.x1 && y > t.y0 && y < t.y1).at(-1) ?? tocables.filter((t) => lejos(t) < 20).sort((a, b) => lejos(a) - lejos(b))[0];
  return una ? [una, ...tocables.filter((t) => t !== una && lejos(t, una.x, una.y) < 12).reverse()].map((t) => t.sel) : [];
}

function disco(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
  ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.6; ctx.stroke();
}

/** La marcha: una punta gruesa que nace fina en los pies de quien anda. */
function flecha(ctx: Ctx, [x0, y0]: [number, number], [x1, y1]: [number, number], color: string, e: number): void {
  const largo = Math.hypot(x1 - x0, y1 - y0), w = 6 * e, punta = 17 * e;
  if (largo < punta) return;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
  ctx.beginPath();
  for (const [x, y] of [[0, 0], [largo - punta, -w], [largo - punta, -w * 2.1], [largo, 0], [largo - punta, w * 2.1], [largo - punta, w]] as const) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = color; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = TINTA; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();
}

function rutas(ctx: Ctx, { rutas: todas, capas, elegida }: OpcionesDelMapa, escala: number, e: number, ahora: number): void {
  const una = elegida?.tipo === 'caravana' && todas.some((r) => r.caravana.id === elegida.id) ? elegida.id : null;
  const mueve = new Map(capas.has('grosor') ? todas.map((r) => [r.caravana.id, MIDE.entregado(cuentaDe(r.caravana, ahora))]) : []), tope = Math.max(1, ...mueve.values());
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const r of todas.filter((x) => capas.has('circuitos') || x.caravana.id === una).sort((a, b) => Number(a.caravana.id === una) - Number(b.caravana.id === una))) {
    const suya = r.caravana.id === una, ancho = (capas.has('grosor') ? 1.7 + 3.4 * ((mueve.get(r.caravana.id) ?? 0) / tope) : 3.4) * Math.max(0.8, e) * (suya ? 1.5 : 1), parada = estaParada(r.caravana);
    const traza = (l: Punto[], color: string, w: number, rayas: number[] = []): void => { via(ctx, l, escala); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(rayas); ctx.stroke(); };
    ctx.globalAlpha = una && !suya ? 0.2 : 1;
    for (const l of r.tramos) { traza(l, '#140d07', ancho + 3.4); traza(l, parada ? '#a39a88' : ORO, ancho, parada ? [2, 8] : []); }
    if (capas.has('riesgo')) for (const l of r.peligro) traza(l, '#ff4a2c', ancho + 1.4, [ancho * 1.4, ancho * 1.9]);
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
}

/** Lo que enseñan las Miradas de la taberna: su círculo, claro mientras dura y apagado cuando ya pasó. */
function miradas(ctx: Ctx, p: ProyeccionJugador, escala: number): void {
  for (const m of p.miradasIntel ?? []) {
    const abierta = m.expiraEn > p.instante;
    ctx.beginPath(); ctx.arc(m.centro.x * escala, m.centro.y * escala, m.radio * escala, 0, 7);
    ctx.strokeStyle = TINTA; ctx.lineWidth = 5; ctx.setLineDash(abierta ? [] : [8, 8]); ctx.stroke();
    ctx.strokeStyle = abierta ? '#ffe9b0' : '#a39a88'; ctx.lineWidth = 2.4; ctx.stroke();
  }
  ctx.setLineDash([]);
}
