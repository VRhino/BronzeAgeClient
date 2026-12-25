// El minimapa redondo del mundo: el suelo y las tierras del mapa grande, lo que hay a tu alrededor y, en el aro, hacia dónde quedan tus plazas.
import type { ProyeccionJugador } from '../apiCliente';
import { medidaDe } from '../dibujos/dibujos';
import type { MapaGenerado } from '../terreno';
import { colorEnElMapa, cosasDelMapa, plazasDelMapa, type Cosa, type PlazaEnMapa } from './cosas';
import { marca } from './marcas';
import { pintarFondo } from './pintar';
import { pintarTierras } from './tierras';

type Punto = { x: number; y: number };
/** Unidades del mundo del centro al borde. */
const RADIO = 100;
/** Ancho en pantalla para el que valen los tamaños; en uno más pequeño, las marcas crecen. */
const ANCHO = 172;
const TINTA = '#1a1008', ROJO = '#ff5a3c', TUYO = '#ffd23f', HUESO = '#fff3d4', ARENA = '#f1dcae', AMIGO = '#6fb0ff';

const SOL = Array.from({ length: 16 }, (_, i): [number, number] => { const a = (i * Math.PI) / 8, r = i % 2 ? 6.5 : 11; return [r * Math.sin(a), -r * Math.cos(a)]; });
const PICO: [number, number][] = [[0, -11], [11, 8], [-11, 8]];
const PUNTA: [number, number][] = [[17, 0], [-11, 12], [-5, 0], [-11, -12]];
/** Cada capa que sale, con qué forma (un número es un círculo de ese radio) y de qué color. */
const MARCAS: readonly [string, (c: Cosa) => [readonly [number, number][] | number, string]][] = [
  ['otros', (c) => (c.dibujo === 'mercenarios' ? [PICO, HUESO] : [6.5, ARENA])],
  ['ejercitos', () => [8.5, AMIGO]],
  ['bandidos', () => [PICO, ROJO]],
  ['enemigos', (c) => (c.dibujo.endsWith('En') ? [SOL, ROJO] : [6.5, ARENA])],
  ['batallas', () => [SOL, ROJO]],
];

/** Las plazas que salen: las que caben, en su sitio; de las tuyas que no, hacia dónde quedan, la más cercana de cada lado. */
export function plazasDelMinimapa(plazas: readonly PlazaEnMapa[], mia: string | undefined, centro: Punto, cabe: number): { plaza: PlazaEnMapa; angulo: number; dentro: boolean }[] {
  const a = plazas.map((plaza) => { const dx = plaza.donde.x - centro.x, dy = plaza.donde.y - centro.y, lejos = Math.hypot(dx, dy); return { plaza, lejos, angulo: Math.atan2(dy, dx), dentro: lejos < cabe }; });
  const aro: typeof a = [];
  for (const x of a.filter((q) => !q.dentro && mia !== undefined && q.plaza.faccionId === mia).sort((p, q) => p.lejos - q.lejos)) if (aro.every((q) => Math.cos(q.angulo - x.angulo) < 0.93)) aro.push(x);
  return [...a.filter((x) => x.dentro), ...aro];
}

let ultimo: Parameters<typeof pintarMinimapa> | null = null;
const otraVez = (): void => { if (ultimo?.[0].isConnected) pintarMinimapa(...ultimo); };

export function pintarMinimapa(lienzo: HTMLCanvasElement, mapa: MapaGenerado, p: ProyeccionJugador, centro: Punto): void {
  const ctx = lienzo.getContext('2d');
  if (!ctx) return;
  ultimo = [lienzo, mapa, p, centro];
  const R = lienzo.width / 2, k = R / RADIO, e = Math.min(1.7, Math.max(1, ANCHO / (lienzo.clientWidth || ANCHO))), color = colorEnElMapa(p, false);
  ctx.setTransform(1, 0, 0, 1, R - centro.x * k, R - centro.y * k);
  if (pintarFondo(ctx, mapa, p, k)) requestAnimationFrame(otraVez);
  pintarTierras(ctx, p, k, color, () => true);

  const figura = (forma: readonly [number, number][] | number, tinta: string, x: number, y: number, giro = 0): void => {
    ctx.setTransform(e * Math.cos(giro), e * Math.sin(giro), -e * Math.sin(giro), e * Math.cos(giro), x, y);
    ctx.beginPath();
    if (typeof forma === 'number') ctx.arc(0, 0, forma, 0, 7); else { forma.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = TINTA; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = tinta; ctx.fill();
  };
  const en = (q: Punto): [number, number] => [R + (q.x - centro.x) * k, R + (q.y - centro.y) * k];
  const va = cosasDelMapa(p, new Set()).find((c) => c.tono === 'tu')?.va, [vx, vy] = va ? en(va) : [R, 0];
  if (va) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.setLineDash([9, 7]);
    for (const [tinta, ancho] of [[TINTA, 8], [TUYO, 4.4]] as const) { ctx.beginPath(); ctx.moveTo(R, R); ctx.lineTo(vx, vy); ctx.strokeStyle = tinta; ctx.lineWidth = ancho * e; ctx.stroke(); }
    ctx.setLineDash([]);
  }
  const plazas = plazasDelMinimapa(plazasDelMapa(p, new Set()), p.faccionId ?? undefined, centro, (R - 26 * e) / k);
  const miniatura = (q: PlazaEnMapa, x: number, y: number, alto: number): void => {
    const m = marca(q.dibujo, q.color, (alto * e) / medidaDe(q.dibujo)[1], 1, otraVez);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (m) ctx.drawImage(m.lienzo, x - m.w / 2, y - m.h / 2, m.w, m.h);
  };
  for (const { plaza } of plazas.filter((x) => x.dentro)) miniatura(plaza, ...en(plaza.donde), 46);
  for (const [capa, como] of MARCAS) for (const c of cosasDelMapa(p, new Set([capa]))) {
    const [x, y] = en(c.donde);
    if (c.sel && Math.hypot(x - R, y - R) < R - 14) figura(...como(c), x, y);
  }
  figura(PUNTA, TUYO, R, R, Math.atan2(vy - R, vx - R));
  for (const { plaza, angulo } of plazas.filter((x) => !x.dentro)) {
    const r = R - 33 * e, x = R + r * Math.cos(angulo), y = R + r * Math.sin(angulo);
    figura([[19, -9], [28, 0], [19, 9]], TUYO, x, y, angulo);
    figura(20, '#f0dcae', x, y);
    miniatura(plaza, x, y, 32);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
