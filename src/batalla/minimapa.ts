// El minimapa de la batalla, redondo: el terreno del área jugable con su relieve y lo construido (pintado una vez), los suministros y las banderas con lo que llevan tomado,
// los carros de una caravana y sus círculos de llegada, los bloques y el campo que ve la cámara. Un clic lleva la cámara allí. Girado como la cámara del principio: tu placa abajo y el enemigo arriba.
import type { Relacion } from './estandarte';
import type { BanderaVisto, BloqueVisto, CampoDeBatalla, CarroVisto, Lado, SuministroVisto } from '../../servidor-batalla/protocolo';
import { alturaDelCampo, ZONA, zonaDelCampo, type Campo } from './campo/generador';
import type { Caja, Tramo, Trazado } from './campo/pueblo';

const COLOR_ZONA: Record<number, string> = {
  [ZONA.llano]: '#6b8a3a', [ZONA.colina]: '#8a9550', [ZONA.bosqueClaro]: '#4a7330', [ZONA.bosqueCerrado]: '#2e5222', [ZONA.arena]: '#cdb57a',
  [ZONA.somero]: '#6fa6c9', [ZONA.honda]: '#2c5d8a', [ZONA.camino]: '#9a7b4f', [ZONA.acantilado]: '#6b6b6b',
};
/** Lo construido, de abajo arriba; la muralla, clara para que se siga de un vistazo. */
const COLOR_OBRA = { calle: '#c3a878', campo: '#b3a24a', cerca: '#4e3a22', casa: '#9c4f31', puente: '#7d5a35', muralla: '#ece4d2', borde: '#2a2118', puerta: '#3a2412' };
/** Lo que se alza en el campo, en m: el trazado del sitio y su muralla (la obra del fuerte o de la plaza). */
export interface LugarDelMinimapa {
  trazado: Trazado;
  obra: { muros: Caja[]; torres: Caja[]; puertas: Tramo[] } | null;
}
/** Suministros y carros, del bando: el tuyo azul y el del enemigo rojo (vista.ts). */
const AZUL = '#4a7be0', ROJO = '#e0503a';
/** Los bloques, del color de quién los lleva, como en el campo (vista.ts `COLOR_RELACION`). */
const COLOR_RELACION: Record<Relacion, string> = { tuyo: '#d8b020', mercenario: '#4f9a3a', aliado: '#3a63c4', enemigo: '#c8402f' };

export class Minimapa {
  readonly lienzo = document.createElement('canvas');
  private readonly fondo = document.createElement('canvas');
  private readonly escala: number;
  /** El giro del minimapa (rad): el campo se gira esto alrededor de su centro. */
  private giro = 0;
  /** Tu bando, para el color de suministros y carros. */
  miLado: Lado = 'atacante';
  /** Los círculos de llegada de los carros, un aro del color de su bando. */
  llegadas: CampoDeBatalla['llegadas'] = null;
  private colorDelBando(l: Lado): string {
    return l === this.miLado ? AZUL : ROJO;
  }

  /** `alClicar` recibe el punto del campo (m) en el que se hizo clic; `lado`, su lado en la pantalla (px); el lienzo lleva el doble, para que se vea nítido. */
  constructor(private readonly campo: Campo, alClicar: (p: { x: number; y: number }) => void, private readonly lado = 196, private readonly lugar: LugarDelMinimapa | null = null) {
    const LADO_PX = lado;
    this.escala = LADO_PX / campo.jugable;
    [this.fondo.width, this.fondo.height, this.lienzo.width, this.lienzo.height] = [2 * LADO_PX, 2 * LADO_PX, 2 * LADO_PX, 2 * LADO_PX];
    this.pintarFondo();
    this.lienzo.onclick = (e) => {
      const r = this.lienzo.getBoundingClientRect();
      alClicar(this.alCampo(((e.clientX - r.left) * LADO_PX) / r.width, ((e.clientY - r.top) * LADO_PX) / r.height));
    };
  }

  /** Gira el minimapa para que de `desde` a `hacia` (m del campo) se vaya hacia arriba. */
  orientar(desde: { x: number; y: number }, hacia: { x: number; y: number }): void {
    this.giro = -Math.PI / 2 - Math.atan2(hacia.y - desde.y, hacia.x - desde.x);
    this.pintarFondo();
  }

  private pintarFondo(): void {
    const campo = this.campo, n = this.fondo.width, px = this.lado / n, g = this.fondo.getContext('2d')!, imagen = g.createImageData(n, n), f = this.lugar?.trazado.fuerte;
    const cos = Math.cos(f?.giro ?? 0) / (f?.metrosPorUl ?? 1), sin = Math.sin(f?.giro ?? 0) / (f?.metrosPorUl ?? 1), D = 4 * this.escala;
    const alto = (x: number, y: number) => { const p = this.alCampo(x, y); return alturaDelCampo(campo, p.x, p.y); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * px, y = (j + 0.5) * px, p = this.alCampo(x, y), hex = COLOR_ZONA[zonaDelCampo(campo, p.x, p.y)] ?? '#6b8a3a', k = 4 * (j * n + i);
      // el relieve, con la luz desde arriba a la izquierda del minimapa
      const luz = Math.max(0.55, Math.min(1.35, 1 + (alto(x, y) - alto(x - D, y - D)) * 0.22));
      // el suelo del fuerte (calles, roca, agua)
      const dx = p.x - (f?.centro.x ?? 0), dy = p.y - (f?.centro.y ?? 0), [tinte, peso] = f?.relieve.tinte?.(dx * cos + dy * sin, -dx * sin + dy * cos) ?? [0, 0];
      for (let c = 0; c < 3; c++) imagen.data[k + c] = (parseInt(hex.slice(1 + 2 * c, 3 + 2 * c), 16) * (1 - peso) + ((tinte >> (16 - 8 * c)) & 255) * peso) * luz;
      imagen.data[k + 3] = 255;
    }
    g.putImageData(imagen, 0, 0);
    if (this.lugar) this.pintarLugar(g, this.lugar);
  }

  /** Lo construido, en m del campo. */
  private pintarLugar(g: CanvasRenderingContext2D, { trazado: t, obra }: LugarDelMinimapa): void {
    const e = (this.escala * this.fondo.width) / this.lado, c = Math.cos(this.giro) * e, s = Math.sin(this.giro) * e, m = this.fondo.width / 2;
    const cajas = (color: string, xs: Caja[], mas = 0) => {
      g.fillStyle = color;
      for (const x of xs) {
        const cg = Math.cos(x.giro), sg = Math.sin(x.giro);
        g.setTransform(c * cg - s * sg, s * cg + c * sg, -c * sg - s * cg, c * cg - s * sg, m + c * x.x - s * x.y, m + s * x.x + c * x.y);
        g.fillRect(-x.ancho / 2 - mas, -x.fondo / 2 - mas, x.ancho + 2 * mas, x.fondo + 2 * mas);
      }
    };
    const tramos = (color: string, xs: Tramo[], ancho: number) => {
      g.setTransform(c, s, -s, c, m, m);
      g.beginPath();
      for (const { a, b } of xs) { g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
      g.lineWidth = ancho;
      g.strokeStyle = color;
      g.stroke();
    };
    const planta = t.planta, cp = Math.cos(planta?.giro ?? 0), sp = Math.sin(planta?.giro ?? 0), k = planta?.metrosPorUl ?? 1;
    // (u, v), el centro, en ul de la planta
    const deLaPlanta = (u: number, v: number, ancho: number, alto: number): Caja => ({ x: planta!.centro.x + (u * cp - v * sp) * k, y: planta!.centro.y + (u * sp + v * cp) * k, ancho: ancho * k, fondo: alto * k, giro: planta!.giro });
    const calles = [...(planta?.escena.calles ?? []), ...(planta?.escena.caminos ?? [])], granjas = planta?.escena.edificios.filter((x) => x.tipo === 'granja') ?? [];
    cajas(COLOR_OBRA.campo, [...t.campos, ...granjas.map((x) => deLaPlanta(x.posicion.x, x.posicion.y, x.ancho, x.alto))]);
    cajas(COLOR_OBRA.calle, [...calles.map((r) => deLaPlanta(r.x + r.ancho / 2, r.y + r.alto / 2, r.ancho, r.alto)), ...(t.calles ?? [])]);
    cajas(COLOR_OBRA.puente, t.plaza?.puentes ?? []);
    tramos(COLOR_OBRA.cerca, t.cerca, 1.5);
    // sin los troncos ni las piedras sueltas
    cajas(COLOR_OBRA.casa, t.casas.filter((x) => Math.min(x.ancho, x.fondo) > 3.2));
    const muralla = [...(obra?.muros ?? []), ...(t.plaza?.estacas.flatMap((x) => x.cajas) ?? [])], torres = obra?.torres ?? [];
    cajas(COLOR_OBRA.borde, [...muralla, ...torres], 2);
    cajas(COLOR_OBRA.muralla, [...muralla, ...torres]);
    tramos(COLOR_OBRA.cerca, [...t.campamentos.atacante.tramos, ...t.campamentos.defensor.tramos], 3);
    tramos(COLOR_OBRA.puerta, obra?.puertas ?? [], 14);
    g.resetTransform();
  }

  private alCampo(px: number, py: number) {
    const u = px / this.escala - this.campo.jugable / 2, v = py / this.escala - this.campo.jugable / 2, c = Math.cos(-this.giro), s = Math.sin(-this.giro);
    return { x: u * c - v * s, y: u * s + v * c };
  }

  private girado(x: number, y: number) {
    const c = Math.cos(this.giro), s = Math.sin(this.giro);
    return { px: (x * c - y * s + this.campo.jugable / 2) * this.escala, py: (x * s + y * c + this.campo.jugable / 2) * this.escala };
  }
  /** Dónde se pinta algo: el mapa es redondo, y lo que cae en una esquina del campo sale en el borde. */
  private alLienzo(x: number, y: number) {
    const { px, py } = this.girado(x, y), m = this.lado / 2, k = Math.min(1, (m - 9) / Math.hypot(px - m, py - m));
    return { px: m + (px - m) * k, py: m + (py - m) * k };
  }

  /** Cada cuadro: los suministros (un círculo del color de su dueño, gris si es de nadie, con un arco de lo tomado), las banderas (un aro del
   * color de su dueño con su bandera dentro, una estrella si es la base y gris y a rayas si está bloqueada, con el arco de lo tomado), los bloques (su
   * rectángulo, del color de quién lo lleva y blanco si está elegido, apagado si huye), los carros que siguen en el campo (un rombo del color de su dueño, borde amarillo si
   * se disputa) y lo que ve la cámara (`visto`, sus cuatro esquinas en el suelo). */
  pintar(bloques: BloqueVisto[], suministros: SuministroVisto[], banderas: BanderaVisto[], carros: CarroVisto[], elegidos: Set<string>, visto: { x: number; y: number }[], relacion: (b: BloqueVisto) => Relacion): void {
    const g = this.lienzo.getContext('2d')!;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.drawImage(this.fondo, 0, 0, this.lado, this.lado);
    for (const s of suministros) {
      const { px, py } = this.alLienzo(s.x, s.y), r = Math.max(4, s.radio * this.escala);
      g.beginPath();
      g.arc(px, py, r, 0, 2 * Math.PI);
      g.fillStyle = s.dueno ? `${this.colorDelBando(s.dueno)}66` : '#ffffff44';
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = s.disputado ? '#ffd23f' : '#fff';
      g.stroke();
      if (s.tomando && s.progreso > 0) {
        g.beginPath();
        g.arc(px, py, r + 2, -Math.PI / 2, -Math.PI / 2 + (2 * Math.PI * s.progreso) / 100);
        g.lineWidth = 3;
        g.strokeStyle = this.colorDelBando(s.tomando);
        g.stroke();
      }
    }
    for (const f of banderas) {
      const { px, py } = this.alLienzo(f.x, f.y), r = Math.max(4, f.radio * this.escala), color = f.bloqueada ? '#8a8a8a' : f.dueno ? this.colorDelBando(f.dueno) : '#e8e0c8';
      g.beginPath();
      g.arc(px, py, r, 0, 2 * Math.PI);
      g.setLineDash(f.bloqueada ? [3, 3] : []);
      g.lineWidth = 1.5;
      g.strokeStyle = f.disputado ? '#ffd23f' : color;
      g.stroke();
      g.setLineDash([]);
      if (f.tomando && f.progreso > 0) {
        g.beginPath();
        g.arc(px, py, r + 2, -Math.PI / 2, -Math.PI / 2 + (2 * Math.PI * f.progreso) / 100);
        g.lineWidth = 3;
        g.strokeStyle = this.colorDelBando(f.tomando);
        g.stroke();
      }
      // la hoguera, una llama naranja (gris, apagada); la bandera, el asta y el paño, más grande la base
      if (f.hoguera) {
        g.beginPath();
        g.moveTo(px, py - 7);
        g.quadraticCurveTo(px + 6, py + 1, px, py + 5);
        g.quadraticCurveTo(px - 6, py + 1, px, py - 7);
        g.lineWidth = 1.5;
        g.strokeStyle = '#000';
        g.stroke();
        g.fillStyle = f.dueno === f.de ? '#ff8a1e' : '#7a7a7a';
        g.fill();
        continue;
      }
      const ancho = f.base ? 8 : 6;
      g.beginPath();
      g.moveTo(px - 2, py + 5);
      g.lineTo(px - 2, py - 5);
      g.lineTo(px - 2 + ancho, py - 5 + ancho / 2);
      g.lineTo(px - 2, py - 5 + ancho);
      g.lineWidth = 1.5;
      g.strokeStyle = '#000';
      g.stroke();
      g.fillStyle = color;
      g.fill();
    }
    for (const b of bloques) {
      if (b.estado === 'muerto' || b.estado === 'fuera') continue;
      const { px, py } = this.alLienzo(b.x, b.y);
      g.save();
      g.translate(px, py);
      g.rotate(b.rumbo + this.giro);
      g.globalAlpha = b.estado === 'desbandada' ? 0.5 : 1;
      g.fillStyle = elegidos.has(b.id) ? '#ffffff' : COLOR_RELACION[relacion(b)];
      const fondo = Math.max(4, b.fondo * this.escala), frente = Math.max(7, b.frente * this.escala);
      g.fillRect(-fondo / 2, -frente / 2, fondo, frente);
      g.lineWidth = 1;
      g.strokeStyle = '#000';
      g.strokeRect(-fondo / 2, -frente / 2, fondo, frente);
      g.restore();
    }
    for (const [l, a] of Object.entries(this.llegadas ?? {}) as [Lado, { x: number; y: number; radio: number }][]) {
      const { px, py } = this.alLienzo(a.x, a.y);
      g.beginPath();
      g.arc(px, py, a.radio * this.escala, 0, 2 * Math.PI);
      g.lineWidth = 2;
      g.strokeStyle = this.colorDelBando(l);
      g.stroke();
    }
    for (const c of carros) {
      if (c.asegurado) continue;
      const { px, py } = this.alLienzo(c.x, c.y);
      g.beginPath();
      g.moveTo(px, py - 5);
      g.lineTo(px + 4, py);
      g.lineTo(px, py + 5);
      g.lineTo(px - 4, py);
      g.closePath();
      g.fillStyle = this.colorDelBando(c.dueno);
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = c.disputado ? '#ffd23f' : '#000';
      g.stroke();
    }
    g.beginPath();
    for (const p of visto) { const { px, py } = this.girado(p.x, p.y); g.lineTo(px, py); }
    g.closePath();
    g.fillStyle = '#ffffff1f';
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 1.5;
    g.stroke();
  }
}
