// Las marcas sobre el terreno que no son del mundo sino de lo que el jugador mira o decide: el anillo discontinuo de las formaciones, el círculo
// de cada Mirada de taberna (discontinuo y gris cuando caduca), el aro de lo seleccionado (late; también alrededor de las obras propias que esperan
// materiales) y la vista previa de fundar alrededor de la
// columna: la frontera con que nacería la plaza, su calle mayor, los círculos prohibidos y las parcelas de bosque (verdes las libres, rojas las ocupadas o de otra
// plaza); lo demás de fundar lo pinta el suelo (`capaFundar.ts`). Todo va encima de la niebla, como en el 2D, y se rehace cuando cambia.
import * as THREE from 'three';
import type { Contornos } from '../mundo/fronteras';
import type { ColumnaEnVista, FundacionEnVista, MiradaEnVista, SeleccionEnVista } from './estado';
import { cinta, circulo } from './lineas';
import type { SueloPintado } from './terreno';

const COLOR = { mirada: 0x7cc4ea, caducada: 0xb4b4b4, seleccion: 0xf4ead2, sombra: 0x1a1008, claro: 0xfff3cf, valido: 0x5fc04a, libre: 0x78dc6e, ocupada: 0xc85a46, prohibido: 0xd8543a, mal: 0xe0573c, calle: 0xffd76a };

const DISCONTINUO: [number, number] = [0.6, 0.45];

export interface Marcas {
  columnas: readonly ColumnaEnVista[];
  miradas: readonly MiradaEnVista[];
  seleccion: SeleccionEnVista | null;
  porEntregar?: readonly SeleccionEnVista[];
  fundacion: FundacionEnVista | null;
}

export class MarcasEnSuelo {
  readonly grupo = new THREE.Group();
  private readonly materiales = new Map<string, THREE.MeshBasicMaterial>();
  private readonly seleccion = new THREE.Group();
  private readonly matSeleccion: THREE.MeshBasicMaterial;
  private clave = '';
  private claveSeleccion = '';
  private tierra: Contornos | undefined;

  private readonly alturaU = (x: number, y: number): number => this.suelo.alturaU(x, y);

  constructor(private readonly suelo: SueloPintado) {
    this.matSeleccion = this.material(COLOR.seleccion, 1);
    this.matSeleccion.transparent = true;
    this.grupo.add(this.seleccion);
  }

  private material(color: number, opacidad: number): THREE.MeshBasicMaterial {
    const clave = `${color}|${opacidad}`;
    let m = this.materiales.get(clave);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: opacidad < 1, opacity: opacidad, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
      this.materiales.set(clave, m);
    }
    return m;
  }

  private aro(grupo: THREE.Group, centro: { x: number; y: number }, r: number, ancho: number, mat: THREE.Material, trazo?: [number, number], dy = 0.09): void {
    this.linea(grupo, circulo(centro, r, Math.max(32, Math.ceil(r * 8))), ancho, mat, trazo, dy, Math.min(0.5, r / 8));
  }
  private linea(grupo: THREE.Group, puntos: readonly { x: number; y: number }[], ancho: number, mat: THREE.Material, trazo?: [number, number], dy = 0.09, paso = 0.5): void {
    const geo = cinta(puntos, this.alturaU, ancho, { dy, paso, trazo });
    if (geo) grupo.add(new THREE.Mesh(geo, mat));
  }

  /** Rehace lo que cambió; `ahora` (ms) hace latir el aro de lo seleccionado. */
  actualizar(m: Marcas, ahora: number): void {
    const f = (v: number) => v.toFixed(1);
    const formaciones = m.columnas.filter((c) => c.formacion);
    const fun = m.fundacion;
    const clave = [
      ...formaciones.map((c) => `F${c.id}:${f(c.posicion.x)},${f(c.posicion.y)}:${c.color}`),
      ...m.miradas.map((x) => `M${x.id}:${x.abierta}:${x.radio}`),
      `S${this.suelo.version}`,
      fun ? `U${f(fun.centro.x)},${f(fun.centro.y)}:${fun.parcelas.map((q) => q.estado).join('')}:${fun.valido}:${fun.calle?.map((q) => `${f(q.x)},${f(q.y)}`)}:${fun.prohibidos.map((x) => `${f(x.centro.x)},${f(x.centro.y)},${x.radio}`).join(';')}` : '',
    ].join('|');
    if (clave !== this.clave || fun?.tierra !== this.tierra) {
      this.clave = clave;
      this.tierra = fun?.tierra;
      this.vaciar(this.grupo, [this.seleccion]);
      for (const c of formaciones) this.aro(this.grupo, c.posicion, 1, 0.06, this.material(new THREE.Color(c.color).getHex(), 1), DISCONTINUO);
      for (const x of m.miradas) this.aro(this.grupo, x.centro, x.radio, x.abierta ? 0.15 : 0.1, this.material(x.abierta ? COLOR.mirada : COLOR.caducada, x.abierta ? 1 : 0.55), x.abierta ? undefined : DISCONTINUO);
      if (fun) this.fundar(fun);
    }
    const aros = [...(m.seleccion ? [m.seleccion] : []), ...(m.porEntregar ?? [])];
    const claveSel = `${aros.map((s) => `${f(s.posicion.x)},${f(s.posicion.y)}:${s.radio}:${s.alcance ?? ''}`).join(';')}:${this.suelo.version}`;
    if (claveSel !== this.claveSeleccion) {
      this.claveSeleccion = claveSel;
      this.vaciar(this.seleccion);
      for (const s of aros) {
        this.aro(this.seleccion, s.posicion, s.radio, 0.07, this.matSeleccion);
        if (s.alcance) this.aro(this.seleccion, s.posicion, s.alcance, 0.12, this.material(COLOR.prohibido, 0.85), DISCONTINUO);
      }
    }
    this.matSeleccion.opacity = 0.55 + 0.45 * Math.sin(ahora / 260) ** 2;
  }

  private fundar(fun: FundacionEnVista): void {
    // la frontera: verde si aquí se puede fundar, roja si no; los círculos prohibidos cercanos, en rojo discontinuo
    for (const x of fun.prohibidos) {
      this.aro(this.grupo, x.centro, x.radio, 0.5, this.material(COLOR.sombra, 1), [1.2, 0.85]);
      this.aro(this.grupo, x.centro, x.radio, 0.28, this.material(COLOR.prohibido, 1), [1.2, 0.85], 0.12);
    }
    for (const c of fun.tierra) {
      const cerrado = [...c, c[0]!];
      this.linea(this.grupo, cerrado, 0.8, this.material(COLOR.sombra, 1));
      this.linea(this.grupo, cerrado, 0.5, this.material(fun.valido ? COLOR.valido : COLOR.mal, 1), undefined, 0.12);
      this.linea(this.grupo, cerrado, 0.18, this.material(COLOR.claro, 1), [0.5, 0.5], 0.15);
    }
    if (fun.calle) {
      this.linea(this.grupo, fun.calle, 0.95, this.material(COLOR.sombra, 1));
      this.linea(this.grupo, fun.calle, 0.65, this.material(COLOR.calle, 1), undefined, 0.12);
    }
    for (const q of fun.parcelas) this.aro(this.grupo, q.centro, 2, 0.12, this.material(q.estado === 'libre' ? COLOR.libre : COLOR.ocupada, 0.85));
  }

  private vaciar(g: THREE.Group, salvo: THREE.Object3D[] = []): void {
    for (const o of [...g.children]) {
      if (salvo.includes(o)) continue;
      g.remove(o);
      (o as THREE.Mesh).geometry.dispose();
    }
  }

  destruir(): void {
    this.vaciar(this.seleccion);
    // el grupo de la selección (sin geometría) se queda: vaciarlo lanzaba y cortaba el resto de `VistaMundo3D.destruir`
    this.vaciar(this.grupo, [this.seleccion]);
    for (const m of this.materiales.values()) m.dispose();
  }
}
