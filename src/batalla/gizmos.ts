// Los gizmos de la batalla (F11), como los de Unity: lo que creen los hombres del sitio por el que andan, en el suelo y encima de todo. Los
// sólidos tal como los ve el servidor (`solidos.ts`, rehechos aquí con las mismas funciones y sin red), en rojo, y en rosa los mismos hinchados por
// el radio de un hombre: hasta dónde llega de verdad su centro. Las celdas del A* que no se pisan, tenues y solo cerca de la cámara. Y por
// escuadra, con lo que el servidor manda solo a quien los pide (`BloqueVisto.gizmos`): su ancla (cruz blanca), el camino que le queda (azul), el
// rastro de su ancla (violeta), el rectángulo del contacto (amarillo, y hasta dónde llega a tocar), una raya de cada hombre adonde va (verde a su
// sitio, naranja por el rastro o un rodeo) y encima su rezago y su freno.
import * as THREE from 'three';
import type { BattleTicket } from '../contrato/gen/bronzeage/v1/battle_pb';
import type { BloqueVisto } from '../../servidor-batalla/protocolo';
import { RADIO_A_PIE } from '../../servidor-batalla/hombres';
import { sueloDe, type Solidos } from '../../servidor-batalla/solidos';
import { SUELO, type Rejilla } from './campo/pueblo';
import { alturaDelCampo, type Campo } from './campo/generador';
import { posicionesDe } from './soldados';

interface P {
  x: number;
  y: number;
}

const SOLIDO = 0xff4040, HINCHADO = 0xffa8a8, ANCLA = 0xffffff, RUTA = 0x40d0ff, RASTRO = 0xd070ff, CONTACTO = 0xffe040, ALCANCE = 0xa08a20, A_SU_SITIO = 0x40ff60, POR_EL_RASTRO = 0xff9020, GOLPE = 0xff0000, TENSO = 0xffffff, ALTO = 0x60a0ff, DA = 0xff0000, NO_DA = 0x909090;
/** Las celdas del A*, solo a tantos m de lo que mira la cámara, y se rehacen cuando se aleja tanto. */
const CERCA = 60, REHACER = 10;

/** Un material encima de todo, como el trazo verde y los círculos de destino. */
const encima = <T extends THREE.Object3D>(o: T): T => {
  o.renderOrder = 13;
  o.frustumCulled = false;
  return o;
};
const materialDeRayas = () => new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, transparent: true });

/** Los puntos de un arco de radio `r` alrededor de `c`, de `desde` a `hasta` (radianes), en `n` tramos. */
const arco = (c: P, r: number, desde: number, hasta: number, n = 4): P[] => Array.from({ length: n + 1 }, (_, k) => {
  const a = desde + ((hasta - desde) * k) / n;
  return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
});

export class Gizmos {
  readonly grupo = new THREE.Group();
  private readonly suelo: { noSePisa: Rejilla; solidos: Solidos };
  private readonly celdas = encima(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: SOLIDO, depthTest: false, depthWrite: false, transparent: true, opacity: 0.18, side: THREE.DoubleSide, forceSinglePass: true })));
  private readonly escuadras = encima(new THREE.LineSegments(new THREE.BufferGeometry(), materialDeRayas()));
  private readonly etiquetas = new Map<string, { sprite: THREE.Sprite; texto: string }>();
  private mirado: P | null = null;

  constructor(private readonly campo: Campo, ticket: BattleTicket) {
    this.suelo = sueloDe(ticket, campo);
    this.grupo.add(encima(new THREE.LineSegments(this.rayas((v) => this.solidos(v)), materialDeRayas())), this.celdas, this.escuadras);
  }

  private alto(x: number, y: number): number {
    return alturaDelCampo(this.campo, x, y) + 0.2;
  }

  /** Una geometría de rayas sueltas (pares de puntos), cada una con su color. */
  private rayas(pintar: (raya: (a: P, b: P, color: number) => void) => void): THREE.BufferGeometry {
    const pos: number[] = [], col: number[] = [], c = new THREE.Color();
    pintar((a, b, color) => {
      c.setHex(color);
      pos.push(a.x, this.alto(a.x, a.y), a.y, b.x, this.alto(b.x, b.y), b.y);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    });
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }

  /** Las cajas, los tramos y el borde del agua y los acantilados, y lo mismo hinchado por el radio de un hombre a pie. */
  private solidos(raya: (a: P, b: P, color: number) => void): void {
    const r = RADIO_A_PIE, cerrado = (ps: P[], color: number) => ps.forEach((p, k) => raya(p, ps[(k + 1) % ps.length]!, color));
    for (const c of this.suelo.solidos.cajas) {
      const cg = Math.cos(c.giro), sg = Math.sin(c.giro), hx = c.ancho / 2, hy = c.fondo / 2, mundo = (p: P) => ({ x: c.x + p.x * cg - p.y * sg, y: c.y + p.x * sg + p.y * cg });
      cerrado([{ x: hx, y: hy }, { x: -hx, y: hy }, { x: -hx, y: -hy }, { x: hx, y: -hy }].map(mundo), SOLIDO);
      // hinchada: las esquinas, redondas
      cerrado([[hx, hy], [-hx, hy], [-hx, -hy], [hx, -hy]].flatMap(([x, y], k) => arco({ x: x!, y: y! }, r, (k * Math.PI) / 2, ((k + 1) * Math.PI) / 2)).map(mundo), HINCHADO);
    }
    for (const t of this.suelo.solidos.tramos) {
      raya(t.a, t.b, SOLIDO);
      const f = Math.atan2(t.b.y - t.a.y, t.b.x - t.a.x);
      cerrado([...arco(t.b, r, f + Math.PI / 2, f - Math.PI / 2), ...arco(t.a, r, f - Math.PI / 2, f - (3 * Math.PI) / 2)], HINCHADO);
    }
    // el agua honda y los acantilados: el borde entre una celda que no se pisa y una que sí, y el mismo, apartado un radio hacia fuera
    const z = this.suelo.solidos.rejilla;
    if (!z) return;
    const o = z.lado / 2, no = (i: number, j: number) => i >= 0 && j >= 0 && i < z.n && j < z.n && z.celdas[j * z.n + i] === SUELO.noSePisa;
    for (let j = 0; j < z.n; j++) for (let i = 0; i < z.n; i++) {
      if (!no(i, j)) continue;
      const x0 = i * z.celda - o, y0 = j * z.celda - o, x1 = x0 + z.celda, y1 = y0 + z.celda;
      if (!no(i - 1, j)) { raya({ x: x0, y: y0 }, { x: x0, y: y1 }, SOLIDO); raya({ x: x0 - r, y: y0 }, { x: x0 - r, y: y1 }, HINCHADO); }
      if (!no(i + 1, j)) { raya({ x: x1, y: y0 }, { x: x1, y: y1 }, SOLIDO); raya({ x: x1 + r, y: y0 }, { x: x1 + r, y: y1 }, HINCHADO); }
      if (!no(i, j - 1)) { raya({ x: x0, y: y0 }, { x: x1, y: y0 }, SOLIDO); raya({ x: x0, y: y0 - r }, { x: x1, y: y0 - r }, HINCHADO); }
      if (!no(i, j + 1)) { raya({ x: x0, y: y1 }, { x: x1, y: y1 }, SOLIDO); raya({ x: x0, y: y1 + r }, { x: x1, y: y1 + r }, HINCHADO); }
    }
  }

  /** Las celdas del A* que no se pisan a menos de `CERCA` m de `mira` (lo que mira la cámara); solo si se alejó `REHACER` m desde la última vez. */
  celdasCerca(mira: P): void {
    if (this.mirado && Math.hypot(mira.x - this.mirado.x, mira.y - this.mirado.y) < REHACER) return;
    this.mirado = { ...mira };
    const r = this.suelo.noSePisa, o = r.lado / 2, pos: number[] = [];
    const i0 = Math.max(0, Math.floor((mira.x - CERCA + o) / r.celda)), i1 = Math.min(r.n - 1, Math.floor((mira.x + CERCA + o) / r.celda));
    const j0 = Math.max(0, Math.floor((mira.y - CERCA + o) / r.celda)), j1 = Math.min(r.n - 1, Math.floor((mira.y + CERCA + o) / r.celda));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (r.celdas[j * r.n + i] !== SUELO.noSePisa) continue;
      // un poco menos que la celda, para que se vea la rejilla
      const x0 = i * r.celda - o + 0.05, y0 = j * r.celda - o + 0.05, x1 = x0 + r.celda - 0.1, y1 = y0 + r.celda - 0.1;
      for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]] as const) pos.push(x, this.alto(x, y), y);
    }
    this.celdas.geometry.dispose();
    this.celdas.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  }

  /** Lo de cada escuadra en pie, del último paso del servidor (sin pintar entre pasos: es lo que el servidor sabe en ese paso). */
  pintarEscuadras(bloques: BloqueVisto[]): void {
    const vivas = bloques.filter((b) => b.estado !== 'muerto' && b.estado !== 'fuera');
    this.escuadras.geometry.dispose();
    this.escuadras.geometry = this.rayas((raya) => {
      const linea = (ps: P[], color: number) => { for (let k = 1; k < ps.length; k++) raya(ps[k - 1]!, ps[k]!, color); };
      for (const b of vivas) {
        raya({ x: b.x - 1, y: b.y - 1 }, { x: b.x + 1, y: b.y + 1 }, ANCLA);
        raya({ x: b.x - 1, y: b.y + 1 }, { x: b.x + 1, y: b.y - 1 }, ANCLA);
        // el rectángulo del ancla (como `esquinas` en reglas.ts): su formación; el contacto ya es de cada hombre (sus golpes, abajo)
        const fx = Math.cos(b.rumbo), fy = Math.sin(b.rumbo), rect = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([d, l]) => ({ x: b.x + fx * d! * (b.fondo / 2) - fy * l! * (b.frente / 2), y: b.y + fy * d! * (b.fondo / 2) + fx * l! * (b.frente / 2) }));
        linea([...rect, rect[0]!], CONTACTO);
        const g = b.gizmos;
        if (!g) continue;
        linea([b, ...g.ruta], RUTA);
        linea(g.rastro, RASTRO);
        const hombres = posicionesDe(b);
        if (g.metas.length === b.soldados) hombres.forEach((h, i) => raya(h, g.metas[i]!, g.metas[i]!.rastro ? POR_EL_RASTRO : A_SU_SITIO));
        // a quién pega cada uno, y hasta dónde llega su arma (de borde a borde: con su cuerpo, `RADIO_A_PIE`)
        for (const { i, x, y } of g.golpes) {
          const h = hombres[i];
          if (!h) continue;
          raya(h, { x, y }, GOLPE);
          const r = g.alcance + RADIO_A_PIE;
          linea(Array.from({ length: 13 }, (_, k) => ({ x: h.x + r * Math.cos((k * Math.PI) / 6), y: h.y + r * Math.sin((k * Math.PI) / 6) })), ALCANCE);
        }
        // los proyectiles en el aire (§7.2): su trayectoria (blanca la tensa, azul la que va por alto) y una cruz donde caen (roja si dan a alguien)
        for (const v of g.vuelos) {
          raya({ x: v.x0, y: v.y0 }, v, v.alto ? ALTO : TENSO);
          raya({ x: v.x - 0.4, y: v.y - 0.4 }, { x: v.x + 0.4, y: v.y + 0.4 }, v.acierta ? DA : NO_DA);
          raya({ x: v.x - 0.4, y: v.y + 0.4 }, { x: v.x + 0.4, y: v.y - 0.4 }, v.acierta ? DA : NO_DA);
        }
      }
    });
    // encima de cada una, su rezago y su freno
    const vistas = new Set<string>();
    for (const b of vivas) {
      if (!b.gizmos) continue;
      vistas.add(b.id);
      const texto = `rezago ${b.gizmos.rezago.toFixed(1)} m · freno ${b.gizmos.freno.toFixed(2)}`;
      let e = this.etiquetas.get(b.id);
      if (!e) {
        e = { sprite: encima(new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, depthWrite: false, transparent: true }))), texto: '' };
        e.sprite.scale.set(10, 1.25, 1);
        this.etiquetas.set(b.id, e);
        this.grupo.add(e.sprite);
      }
      if (e.texto !== texto) {
        const lienzo = document.createElement('canvas'), ctx = lienzo.getContext('2d')!;
        [lienzo.width, lienzo.height] = [512, 64];
        ctx.fillStyle = '#000a';
        ctx.fillRect(0, 0, 512, 64);
        ctx.fillStyle = b.gizmos.freno < 1 ? '#ffb040' : '#ffffff';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(texto, 256, 34);
        e.sprite.material.map?.dispose();
        e.sprite.material.map = new THREE.CanvasTexture(lienzo);
        e.sprite.material.needsUpdate = true;
        e.texto = texto;
      }
      e.sprite.position.set(b.x, alturaDelCampo(this.campo, b.x, b.y) + 6, b.y);
    }
    for (const [id, e] of this.etiquetas) if (!vistas.has(id)) {
      this.grupo.remove(e.sprite);
      e.sprite.material.map?.dispose();
      e.sprite.material.dispose();
      this.etiquetas.delete(id);
    }
  }
}
