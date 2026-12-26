// El pintado del campo de batalla de la mesa (`pruebas/campo3d/`, `npm run campo3d`): la clase `Vista3D`, sacada de `banco.ts` para que la
// usen la mesa y la vista de la batalla del cliente (`src/batalla/vista.ts`). Pinta el `Campo` de `campo/generador.ts` con three.js.
import { medir, registrarRenderer } from '../rendimiento';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { colorDeCopa, especieDe, geometrias } from '../mundo3d/especies';
import { azar } from '../mundo3d/ruido';
import { colorDeMata, GEO as GEO_MATAS, TIPOS_DE_MATA } from '../mundo3d/matas';
import { colorDelSuelo } from '../mundo3d/terreno';
import { franjaDeOrilla, mallaDelAgua } from './agua';
import { distanciaAlAgua, enElAgua, mojarOrilla, piedrasYJuncos, sinJunco } from './orillas';
import { accionDe, POR_DEFECTO, type Tabla } from './teclas';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COLORES } from '../mundo3d/maquetas';
import { alturaDelCampo, muestra, ZONA, zonaDelCampo, type Campo, type P } from './campo/generador';
import type { Caja, Trazado } from './campo/pueblo';
import { MallasDePiezas, Piezas, type Pieza } from '../ciudad3d/piezas';
import { Suelo } from '../ciudad3d/suelo';
import { Calzada, montarGuardacantones } from '../ciudad3d/calzada';
import { ciudadDeAldea, esDeArbol, LLANO } from './campo/aldea';
import { arbol, montarAdornos, montarEdificio, montarFuerte, montarManzanas } from '../ciudad3d/modelos';
import { ciudadDeFuerte } from '../ciudad3d/avanzada';
import { enRampa, idDeCeldaDeMuro, ladoDe, montarMurallas, vecinasDeMuro } from '../ciudad3d/murallas';
import { pintarBandidos } from './vistaBandidos';
import { caraDelMacizo, enElRelieve, sueloSinRoca } from '../ciudad3d/macizo';
import { coloresDeRelieve } from '../ciudad3d/relieve';
import { CIUDAD3D, COLOR } from '../ciudad3d/config';
import { hash3, type CiudadEnVista } from '../ciudad3d/estado';
import { arribaDePlaza, ciudadDePlaza, dePlano as deCampo, topeDeSubida } from './campo/plaza';
import { acabadoDe, cajasEn, subida } from '../ciudad3d/acabados';
import { materialDeBlason, planosDeBlason } from '../ciudad3d/blasones';
import { tableroDe } from './campo/puente';
import { mezclar } from '../ciudad3d/piezas';

const COLOR_ZONA: Record<number, number> = {
  [ZONA.llano]: 0x7d9450, [ZONA.colina]: 0x8e8a5a, [ZONA.bosqueClaro]: 0x5f7d3e, [ZONA.bosqueCerrado]: 0x3f5e2c, [ZONA.arena]: 0xd9c79a,
  [ZONA.somero]: 0xc9b98f, [ZONA.honda]: 0x6f6650, [ZONA.camino]: 0xb39a6a, [ZONA.acantilado]: 0x6b5f58,
};
const clampN = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

/** Q/E y Z/X (Víctor, 2026-12-14, como en Total War): `giro` 1 gira la vista a la derecha (E) y −1 a la izquierda (Q), 90° por segundo,
 * alrededor del punto al que mira; `sube` 1 sube la cámara (Z) y −1 la baja (X), más deprisa cuanto más lejos está, como WASD. Los topes
 * (distancia y ángulo) los pone después `OrbitControls.update`. `dt` ya viene ×3 con Mayús. */
export function girarYSubir(c: THREE.Vector3, t: THREE.Vector3, giro: number, sube: number, dt: number): void {
  if (giro) {
    const a = -giro * (Math.PI / 2) * dt, ox = c.x - t.x, oz = c.z - t.z;
    c.x = t.x + ox * Math.cos(a) + oz * Math.sin(a);
    c.z = t.z - ox * Math.sin(a) + oz * Math.cos(a);
  }
  if (sube) c.y += sube * Math.max(15, c.distanceTo(t) * 0.5) * dt;
}

// ─────────────────────────── la vista 3D ───────────────────────────

/** Coordenadas: x del campo → x, y del campo (sur) → z, altura → y. El norte es −z. */
export class Vista3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly escena = new THREE.Scene();
  readonly camara: THREE.PerspectiveCamera;
  readonly mandos: OrbitControls;
  /** Lo que se hace en cada cuadro, antes de pintarlo (la batalla mueve sus bloques). */
  alCuadro: (dt: number) => void = () => {};
  /** El texto de la regla, o null para esconderla (la mesa lo enseña). */
  alRegla: (texto: string | null) => void = () => {};
  /** Las escuadras de referencia en los puntos de spawn: la mesa las enseña; la batalla, que tiene las suyas, no. */
  soldadosDeReferencia = true;
  private conArboles = true;
  private conDecoracion = true;
  private grupo = new THREE.Group();
  private arboles: THREE.Group | null = null;
  private decoracion: THREE.Group | null = null;
  /** En el asalto a una plaza: la plaza, su muralla (que se rehace al caer la empalizada) y las celdas caídas con que se hizo. */
  private plaza: { f: NonNullable<Trazado['plaza']>; muro: THREE.Group; caidas: string; blason?: THREE.Material } | null = null;
  private suelo: THREE.Mesh | null = null;
  private campo: Campo | null = null;
  private regla = false;
  private readonly marcasRegla = new THREE.Group();
  private puntosRegla: THREE.Vector3[] = [];
  /** Las teclas de la cámara (`teclas.ts`; la batalla pone aquí las suyas, con los cambios del jugador). */
  teclas: Tabla = POR_DEFECTO();
  // las teclas físicas pulsadas (las de la cámara y Mayús) mientras la vista está en marcha
  private readonly pulsadas = new Set<string>();
  private enMarcha = false;
  private antes = 0;

  // shortcut: los oyentes de teclado de window y el ResizeObserver no se quitan nunca (cada batalla abierta deja los suyos, inertes); con un destruir() si se abren muchas sin recargar
  constructor(private readonly caja: HTMLElement, calidad: Calidad = 'alta') {
    const escribiendo = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement;
    window.addEventListener('keydown', (e) => {
      const a = accionDe(this.teclas, e);
      if (!this.enMarcha || escribiendo(e) || !(a?.startsWith('cam') || e.key === 'Shift')) return;
      this.pulsadas.add(e.code);
      if (a) e.preventDefault();
      // en captura: la batalla se queda las teclas en captura en `window` (`vista.ts`) y, después de ella, nadie más las oye
    }, true);
    window.addEventListener('keyup', (e) => this.pulsadas.delete(e.code));
    window.addEventListener('blur', () => this.pulsadas.clear());
    // el suavizado de bordes no se cambia sin otro renderizador: el de la calidad con que se abre la batalla
    this.renderer = new THREE.WebGLRenderer({ antialias: CALIDADES[calidad].suavizado, stencil: true }); // el stencil, para que la banda de la ruta (vista.ts) no se oscurezca donde se pisa
    registrarRenderer('batalla', this.renderer); // para el panel de rendimiento (F10)
    this.renderer.setPixelRatio(Math.min(CALIDADES[calidad].escala, devicePixelRatio));
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    caja.append(this.renderer.domElement);
    this.escena.background = new THREE.Color(COLOR_NIEBLA);
    this.escena.fog = new THREE.Fog(COLOR_NIEBLA, 1400, 3200);
    this.camara = new THREE.PerspectiveCamera(45, 1, 1, 6000);
    this.camara.position.set(0, 520, 760);
    this.mandos = new OrbitControls(this.camara, this.renderer.domElement);
    this.mandos.target.set(0, 0, 0);
    // el izquierdo es de la selección (recuadro), el central gira la cámara y el derecho solo da órdenes (Víctor, 2026-12-14); desplazar, con WASD
    this.mandos.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: null };
    // con el dedo: uno la desplaza por el suelo, dos la giran y la acercan
    this.mandos.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.mandos.screenSpacePanning = false;
    this.mandos.maxPolarAngle = Math.PI * 0.49;
    this.escena.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a3f2a, 1.3));
    const sol = new THREE.DirectionalLight(0xfff0d8, 1.9);
    sol.position.set(-400, 600, 300);
    this.escena.add(sol, this.grupo, this.marcasRegla);
    new ResizeObserver(() => this.ajustar()).observe(caja);
    this.ajustar();
    // la regla: un clic (sin arrastrar) sobre el terreno
    let abajo: { x: number; y: number } | null = null;
    this.renderer.domElement.addEventListener('pointerdown', (e) => (abajo = { x: e.clientX, y: e.clientY }));
    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (!this.regla || !abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 4) return;
      const toque = this.sueloEn(e.clientX, e.clientY);
      if (toque) this.marcarRegla(toque);
    });
  }

  /** El punto del suelo bajo (x, y) de la pantalla, o null. */
  sueloEn(x: number, y: number): THREE.Vector3 | null {
    if (!this.suelo || !this.campo) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.camara);
    return rayoAlSuelo(this.campo, ray.ray.origin, ray.ray.direction);
  }

  /** Pinta (en la fase de la batalla) o deja de pintar (oculta, en la del mundo). */
  activa(si: boolean): void {
    this.enMarcha = si;
    this.pulsadas.clear();
    this.antes = performance.now();
    this.renderer.setAnimationLoop(si ? () => {
      const ahora = performance.now(), dt = Math.min(0.1, (ahora - this.antes) / 1000);
      this.antes = ahora;
      this.andar(dt);
      girarYSubir(this.camara.position, this.mandos.target, this.pulsada('camGiraDer') - this.pulsada('camGiraIzq'), this.pulsada('camSube') - this.pulsada('camBaja'), dt * this.rapido());
      this.alCuadro(dt);
      this.limitar();
      this.mandos.update();
      medir('render', () => this.renderer.render(this.escena, this.camara));
    } : null);
    if (si) this.ajustar();
  }

  private pulsada = (accion: string) => (this.pulsadas.has(this.teclas[accion]!) ? 1 : 0);
  private rapido = () => (this.pulsadas.has('ShiftLeft') || this.pulsadas.has('ShiftRight') ? 3 : 1);

  /** Si se mueve la cámara con el teclado ahora mismo (seguir a una escuadra se suelta entonces). */
  moviendoConTeclado(): boolean {
    return Object.keys(this.teclas).some((id) => id.startsWith('cam') && this.pulsadas.has(this.teclas[id]!));
  }

  /** La cámara, dentro de la batalla (autor, 2026-11-23): el punto al que mira no sale del área jugable, se mueva con WASD o arrastrando; si
   * sale, la cámara entera vuelve lo que se pasó. (El alejamiento lo topa `maxDistance`, en `pintar`.) */
  private limitar(): void {
    if (!this.campo) return;
    const h = this.campo.jugable / 2, t = this.mandos.target, c = this.camara.position;
    const x = clampN(t.x, -h, h), z = clampN(t.z, -h, h);
    if (x === t.x && z === t.z) return;
    c.x += x - t.x;
    c.z += z - t.z;
    t.x = x;
    t.z = z;
  }

  /** WASD: la cámara y el punto al que mira se desplazan por el suelo, hacia donde mira la cámara (W adelante, D a la derecha); más deprisa
   * cuanto más lejos está la cámara, y ×3 con Mayús. El punto al que mira sigue la altura del terreno. */
  private andar(dt: number): void {
    const f = this.pulsada('camAdelante') - this.pulsada('camAtras'), l = this.pulsada('camDerecha') - this.pulsada('camIzquierda');
    if (!f && !l) return;
    const c = this.camara.position, t = this.mandos.target;
    let fx = t.x - c.x, fz = t.z - c.z;
    const lf = Math.hypot(fx, fz) || 1;
    fx /= lf;
    fz /= lf;
    // a la derecha de (fx, fz) en el suelo: (−fz, fx)
    let mx = fx * f - fz * l, mz = fz * f + fx * l;
    const lm = Math.hypot(mx, mz);
    mx /= lm;
    mz /= lm;
    const paso = Math.max(15, c.distanceTo(t) * 0.25) * this.rapido() * dt;
    const x = t.x + mx * paso, z = t.z + mz * paso, y = this.campo ? alturaDelCampo(this.campo, x, z) + 1 : t.y;
    const dy = y - t.y;
    t.set(x, y, z);
    c.set(c.x + mx * paso, c.y + dy, c.z + mz * paso);
  }

  /** Cambia la resolución a la de `c` (el suavizado, en la próxima batalla). */
  calidad(c: Calidad): void {
    this.renderer.setPixelRatio(Math.min(CALIDADES[c].escala, devicePixelRatio));
    this.ajustar();
  }

  private ajustar(): void {
    const w = this.caja.clientWidth, h = this.caja.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / Math.max(1, h);
    this.camara.updateProjectionMatrix();
  }

  /** Los bloques que no deben tapar las copas (x, y del campo y su radio en m): un árbol entre la cámara y uno de ellos se queda en el tronco.
   * Hasta `MAX_HUECOS`; la batalla los da en cada cuadro. */
  huecos(bloques: readonly { x: number; y: number; radio: number }[]): void {
    const n = Math.min(bloques.length, MAX_HUECOS);
    for (let i = 0; i < n; i++) {
      const b = bloques[i]!;
      HUECOS.uBloques.value[i]!.set(b.x, this.campo ? alturaDelCampo(this.campo, b.x, b.y) + 1 : 0, b.y, b.radio);
    }
    HUECOS.uNBloques.value = n;
  }

  verArboles(si: boolean): void {
    this.conArboles = si;
    if (this.arboles) this.arboles.visible = si;
  }

  verDecoracion(si: boolean): void {
    this.conDecoracion = si;
    if (this.decoracion) this.decoracion.visible = si;
  }

  usarRegla(si: boolean): void {
    this.regla = si;
    this.alRegla(si ? 'Regla: clic en dos puntos del terreno' : null);
    this.puntosRegla = [];
    this.marcasRegla.clear();
  }

  private marcarRegla(q: THREE.Vector3): void {
    if (this.puntosRegla.length >= 2) {
      this.puntosRegla = [];
      this.marcasRegla.clear();
    }
    this.puntosRegla.push(q.clone());
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 10), new THREE.MeshBasicMaterial({ color: 0xff40ff }));
    poste.position.copy(q).add(new THREE.Vector3(0, 5, 0));
    this.marcasRegla.add(poste);
    const [a, b] = this.puntosRegla;
    if (!a || !b || !this.campo) {
      this.alRegla('Regla: clic en el segundo punto');
      return;
    }
    const puntos: THREE.Vector3[] = [];
    let suelo = 0;
    for (let i = 0; i <= 100; i++) {
      const x = a.x + ((b.x - a.x) * i) / 100, z = a.z + ((b.z - a.z) * i) / 100, p = new THREE.Vector3(x, alturaDelCampo(this.campo, x, z) + 1, z);
      if (i) suelo += p.distanceTo(puntos[i - 1]!);
      puntos.push(p);
    }
    this.marcasRegla.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(puntos), new THREE.LineBasicMaterial({ color: 0xff40ff })));
    this.alRegla(`Regla: ${Math.round(Math.hypot(b.x - a.x, b.z - a.z))} m en planta · ${Math.round(suelo)} m por el suelo · desnivel ${(b.y - a.y).toFixed(1)} m`);
  }

  /** La muralla de la plaza del asalto con las celdas de empalizada `caidas` (de `Plaza.celdas`) ya tumbadas: se rehace cuando cambian. */
  empalizada(caidas: readonly number[]): void {
    const pl = this.plaza, clave = caidas.join(',');
    if (!pl || !this.campo || (clave === pl.caidas && pl.muro.children.length)) return;
    pl.caidas = clave;
    for (const o of pl.muro.children) o.traverse((x) => { if (x instanceof THREE.Mesh) { x.geometry.dispose(); (x.material as THREE.Material).dispose(); } });
    pl.muro.clear();
    const f = pl.f, ciudad = ciudadDePlaza(f, new Set(caidas)), p = new Piezas(), k = CIUDAD3D.metrosPorUl;
    const alturaEn = alturaEnPlaza(this.campo, f), rellanos = f.subidas.map((s) => { const r = topeDeSubida(s, f.tope), q = deCampo(f, r); return { ...r, ...q, giro: r.giro - f.giro }; });
    const blasones = montarMurallas(p, ciudad.recintos.map((r) => ({ ...r, lado: 3 })), ciudad.sigilo, false, rellanos, alturaEn);
    // lo tumbado: las estacas por el suelo, de través
    for (const i of caidas) {
      const q = deCampo(f, f.celdas[i]!);
      for (let j = 0; j < 6; j++) p.caja(mezclar(COLOR.madera, COLOR.maderaOscura, hash3(i, j, 7)), q.x / k + (hash3(i, j, 8) - 0.5) * 2.4, q.y / k + (hash3(i, j, 9) - 0.5) * 2.4, 1.7, 0.17, 0.17, hash3(i, j, 10) * 6);
    }
    const o = new MallasDePiezas(alzarPiezas(p.lista, ciudad, alturaEn), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })).grupo;
    if (ciudad.sigilo && blasones.length) o.add(...planosDeBlason(blasones, (pl.blason ??= materialDeBlason(ciudad.sigilo))));
    o.scale.setScalar(k);
    o.rotation.y = -f.giro;
    o.position.set(f.centro.x, alturaDelCampo(this.campo, f.centro.x, f.centro.y), f.centro.y);
    pl.muro.add(o);
  }

  /** `pueblo`: el trazado de una batalla de pueblo (`campo/pueblo.ts`), que se pinta sobre el terreno. */
  pintar(c: Campo, pueblo: Trazado | null = null): void {
    this.campo = c;
    // no alejarse más que lo que abarca el campo entero, ni meterse bajo el suelo
    this.mandos.maxDistance = c.lado * 1.2;
    this.mandos.minDistance = 3;
    this.limitar();
    this.grupo.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Line || o instanceof THREE.Sprite) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const mt of mats) { (mt as THREE.Material & { map?: THREE.Texture | null }).map?.dispose(); mt.dispose(); }
      }
    });
    this.escena.remove(this.grupo);
    this.grupo = new THREE.Group();
    this.escena.add(this.grupo);
    this.puntosRegla = [];
    this.marcasRegla.clear();
    const L = c.lado, J = c.jugable, aMundo = (x: number, z: number) => ({ x: c.recorte.centro.x + x / c.escala, y: c.recorte.centro.y + z / c.escala });
    // ni árboles ni matas en el pueblo ni dentro de sus campamentos (Víctor, 2026-12-21)
    const construido = pueblo && !pueblo.bandidos ? enElPueblo(pueblo) : () => false;
    const terreno = terrenoDelCampo(c, 0.8, undefined, construido, true, true), col = terreno.colores;
    this.suelo = terreno.suelo;
    this.arboles = terreno.arboles;
    this.arboles.visible = this.conArboles;
    this.grupo.add(terreno.grupo);
    // la orilla mojada, por píxel (no en la visita: ella moja el suelo por vértice)
    // (sobre el suelo de la ciudad, que va `0,03` ul por encima del terreno: `pintarPlaza`)
    const franja = franjaDeOrilla(c, pueblo?.plaza ? 0.03 * CIUDAD3D.metrosPorUl + 0.05 : 0.08);
    if (franja) this.grupo.add(franja);
    const relieve = pueblo?.planta ?? pueblo?.fuerte;
    if (relieve?.relieve) pintarRelieve(c, relieve, terreno.suelo);
    if (relieve?.relieve?.muros) this.grupo.add(pintarMacizo(c, relieve, terreno.suelo));
    if (pueblo?.bandidos) pintarRelieve(c, pueblo.bandidos, terreno.suelo);

    // la decoración del suelo: las geometrías y los colores de las matas del mapa de mundo, a su tamaño de verdad; las piedras, mayores en
    // las laderas (peñascos)
    this.decoracion = new THREE.Group();
    const nDeco = c.decoracion.length / 5;
    if (nDeco) {
      const material = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
      const porTipo: number[][] = TIPOS_DE_MATA.map(() => []);
      // (los juncos, tampoco en el mar ni en su playa; en el agua de la lámina, que va más fina que las zonas, solo piedras y juncos)
      for (let k = 0; k < nDeco; k++) {
        const x = c.decoracion[5 * k]!, z = c.decoracion[5 * k + 1]!, t = c.decoracion[5 * k + 2]!;
        if (construido(x, z) || (t === JUNCO ? sinJunco(c, x, z) : t !== PIEDRA && enElAgua(c, x, z))) continue;
        porTipo[t]!.push(k);
      }
      const mt = new THREE.Matrix4(), s = new THREE.Vector3(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), tono = new THREE.Color();
      porTipo.forEach((lista, t) => {
        if (!lista.length) return;
        const malla = new THREE.InstancedMesh(GEO_MATAS[t]!, material, lista.length);
        lista.forEach((k, n) => {
          const x = c.decoracion[5 * k]!, z = c.decoracion[5 * k + 1]!, r = c.decoracion[5 * k + 3]!, f = c.decoracion[5 * k + 4]!, w = aMundo(x, z), h = alturaDelCampo(c, x, z);
          const ladera = t === PIEDRA ? Math.hypot(alturaDelCampo(c, x + 2, z) - alturaDelCampo(c, x - 2, z), alturaDelCampo(c, x, z + 2) - alturaDelCampo(c, x, z - 2)) / 4 : 0;
          // los cantos del vado, mayores, para que asomen del agua
          const enElAgua = t === PIEDRA && zonaDelCampo(c, x, z) === ZONA.somero ? 1.8 : 1;
          const esc = TAMANO_DECORACION[t]! * (0.7 + 0.6 * r) * (1 + 3 * ladera) * enElAgua;
          qt.setFromEuler(eu.set(0, r * 6.28, 0));
          mt.compose(p.set(x, h - 0.05, z), qt, s.set(esc, esc, esc));
          malla.setMatrixAt(n, mt);
          malla.setColorAt(n, colorDeMata(t, w.x, w.y, r, f, tono));
        });
        this.decoracion!.add(malla);
      });
    }
    // las piedras y los juncos que acaban las orillas
    this.decoracion.add(piedrasYJuncos(c, new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), TAMANO_DECORACION, construido));
    this.decoracion.visible = this.conDecoracion;
    this.grupo.add(this.decoracion);

    // el norte, a 60 m por fuera del área jugable
    this.grupo.add(etiqueta('N', 0xffffff, 60, new THREE.Vector3(0, 60, -J / 2 - 60)));
    // el borde del área jugable
    const borde: THREE.Vector3[] = [];
    const esquinas = [[-J / 2, -J / 2], [J / 2, -J / 2], [J / 2, J / 2], [-J / 2, J / 2], [-J / 2, -J / 2]] as const;
    for (let e = 0; e < 4; e++) {
      const [x0, z0] = esquinas[e]!, [x1, z1] = esquinas[e + 1]!;
      for (let i = 0; i <= 60; i++) {
        const x = x0 + ((x1 - x0) * i) / 60, z = z0 + ((z1 - z0) * i) / 60;
        borde.push(new THREE.Vector3(x, Math.max(alturaDelCampo(c, x, z), superficieEn(c, x, z)) + 1, z));
      }
    }
    this.grupo.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(borde), new THREE.LineBasicMaterial({ color: 0xf0d060 })));

    // los vados
    for (const v of c.vados) {
      const r = c.anchoVado / 2 + 6;
      const anillo = new THREE.Mesh(new THREE.RingGeometry(r - 2.5, r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf0d060, side: THREE.DoubleSide }));
      anillo.position.set(v.x, Math.max(alturaDelCampo(c, v.x, v.y), superficieEn(c, v.x, v.y)) + 0.4, v.y);
      this.grupo.add(anillo);
    }

    // los spawns: las placas, los seis puntos y el eje
    const sp = c.spawns;
    if (sp && this.soldadosDeReferencia) {
      const R = sp.radio;
      [[sp.atacante, 0xe0533f], [sp.defensor, 0x4f7fe8]].forEach(([q, hex]) => {
        const p = q as P, h = alturaDelCampo(c, p.x, p.y);
        const placa = new THREE.Mesh(new THREE.RingGeometry(R - 1.5, R, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex as number, side: THREE.DoubleSide }));
        placa.position.set(p.x, h + 0.3, p.y);
        this.grupo.add(placa);
      });
      // en cada punto, una escuadra de referencia (20 soldados de `ALTO_SOLDADO`, 5 de frente y 4 de fondo, a 1,5 m) mirando al enemigo, y su
      // estandarte: para ver la escala de los árboles, las matas y el relieve
      const porPunto = 20, cuerpos = new THREE.InstancedMesh(GEO_CUERPO, new THREE.MeshLambertMaterial({ color: 0xffffff }), sp.puntos.length * porPunto);
      const cabezas = new THREE.InstancedMesh(GEO_CABEZA, new THREE.MeshLambertMaterial({ color: 0xd9b38c }), sp.puntos.length * porPunto);
      const mt = new THREE.Matrix4(), uno = new THREE.Vector3(1, 1, 1), qt = new THREE.Quaternion(), tono = new THREE.Color();
      let n = 0;
      sp.puntos.forEach((p, i) => {
        const h = alturaDelCampo(c, p.x, p.y), hex = i < 3 ? 0xe0533f : 0x4f7fe8;
        // de frente al enemigo: el atacante mira hacia −eje y el defensor hacia +eje
        const frente = i < 3 ? { x: -sp.eje.x, y: -sp.eje.y } : { x: sp.eje.x, y: sp.eje.y }, lado = { x: -frente.y, y: frente.x };
        qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(frente.x, frente.y));
        for (let fila = 0; fila < 4; fila++) {
          for (let col = 0; col < 5; col++, n++) {
            const x = p.x + lado.x * (col - 2) * 1.5 - frente.x * fila * 1.5, z = p.y + lado.y * (col - 2) * 1.5 - frente.y * fila * 1.5, y = alturaDelCampo(c, x, z);
            mt.compose(new THREE.Vector3(x, y, z), qt, uno);
            cuerpos.setMatrixAt(n, mt);
            cuerpos.setColorAt(n, tono.setHex(hex));
            cabezas.setMatrixAt(n, mt);
          }
        }
        const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4), new THREE.MeshLambertMaterial({ color: 0x6b5d40 }));
        asta.position.set(p.x + frente.x * 2, h + 2, p.y + frente.y * 2);
        const pano = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshLambertMaterial({ color: hex, side: THREE.DoubleSide }));
        pano.position.set(p.x + frente.x * 2 + lado.x * 0.6, h + 3.5, p.y + frente.y * 2 + lado.y * 0.6);
        pano.rotation.y = Math.atan2(lado.x, lado.y) + Math.PI / 2;
        this.grupo.add(asta, pano, etiqueta(String(i + 1), hex, 4, new THREE.Vector3(p.x, h + 6, p.y)));
      });
      this.grupo.add(cuerpos, cabezas);
      const eje: THREE.Vector3[] = [];
      for (let i = 0; i <= 100; i++) {
        const x = sp.defensor.x + ((sp.atacante.x - sp.defensor.x) * i) / 100, z = sp.defensor.y + ((sp.atacante.y - sp.defensor.y) * i) / 100;
        eje.push(new THREE.Vector3(x, Math.max(alturaDelCampo(c, x, z), superficieEn(c, x, z)) + 1.2, z));
      }
      this.grupo.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(eje), new THREE.LineBasicMaterial({ color: 0xffffff })));
    }

    this.plaza = null;
    if (pueblo?.plaza) {
      this.plaza = { f: pueblo.plaza, muro: new THREE.Group(), caidas: '' };
      this.grupo.add(pintarPlaza(c, pueblo.plaza, colorEn(c, col, pueblo.plaza.centro)), this.plaza.muro);
      this.empalizada([]);
    } else if (pueblo) this.grupo.add(pueblo.fuerte ? pintarFuerte(c, pueblo.fuerte) : pueblo.bandidos ? pintarBandidos(c, pueblo.bandidos, [...pueblo.campamentos.atacante.tramos, ...pueblo.campamentos.defensor.tramos], terreno.suelo) : pueblo.planta ? pintarAldea(c, pueblo.planta, colorEn(c, col, pueblo.planta.centro)) : pintarPueblo(c, pueblo));

    // La niebla, al final del anillo de fondo (autor, 2026-11-25): por la distancia al centro del campo (la del cuadrado, como su borde), no
    // a la cámara; empieza a `NIEBLA_DESDE` del anillo y lo tapa entero en su borde, así no se ve dónde se corta el mapa.
    const anillo = (L - J) / 2;
    this.escena.fog = new THREE.Fog(COLOR_NIEBLA, J / 2 + anillo * NIEBLA_DESDE, L / 2);
    this.grupo.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Line)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) nieblaDelCampo(m as THREE.Material);
    });
  }
}

/** La altura del campo `c` bajo el punto (x, z) del plano de la plaza `f` (ul), desde la de su centro (ul): para asentar en él lo que se dibuja
 * de la plaza (`alzarPiezas`, `alzarMalla`), como en la visita. */
function alturaEnPlaza(c: Campo, f: NonNullable<Trazado['plaza']>): (x: number, z: number) => number {
  const k = CIUDAD3D.metrosPorUl, h0 = alturaDelCampo(c, f.centro.x, f.centro.y), cg = Math.cos(f.giro), sg = Math.sin(f.giro);
  return (x, z) => (alturaDelCampo(c, f.centro.x + (x * cg - z * sg) * k, f.centro.y + (x * sg + z * cg) * k) - h0) / k;
}

/** La plaza del asalto `f` (`campo/plaza.ts`), con lo de su visita (`ciudad3d`, `ciudadDePlaza`): el suelo y las calles, los edificios (el
 * dañado, dañado) y, aparte, su muralla (`muralla`); en ul, a `metrosPorUl` m, girada y con el origen de su plano en `centro`, asentado en el
 * terreno como en la visita. `base`: el color del campo en el centro. */
function pintarPlaza(c: Campo, f: NonNullable<Trazado['plaza']>, base: number): THREE.Group {
  const ciudad = ciudadDePlaza(f), grupo = new THREE.Group(), k = CIUDAD3D.metrosPorUl, h0 = alturaDelCampo(c, f.centro.x, f.centro.y), altura = alturaEnPlaza(c, f);
  const poner = (o: THREE.Object3D) => {
    o.scale.setScalar(k);
    o.rotation.y = -f.giro;
    o.position.set(f.centro.x, h0, f.centro.y);
    grupo.add(o);
  };
  const plano = new Suelo(4), calzada = new Calzada(4), radio = ciudad.nucleo + 20;
  plano.actualizar(ciudad, base);
  difuminar(plano.malla.material as THREE.MeshLambertMaterial, plano.medio, radio, radio + 30);
  calzada.actualizar(ciudad);
  alzarMalla(plano.malla, 'plaza', altura);
  alzarMalla(calzada.malla, 'plaza', altura);
  const cg = Math.cos(f.giro), sg = Math.sin(f.giro);
  enLaOrilla(c, plano.malla, calzada.malla, (x, z) => ({ x: f.centro.x + (x * cg - z * sg) * k, y: f.centro.y + (x * sg + z * cg) * k }));
  const llano = new THREE.Group();
  llano.add(plano.malla, calzada.malla);
  llano.position.y = 0.03;
  poner(llano);
  const p = new Piezas();
  for (const e of ciudad.edificios) montarEdificio(p, e);
  montarManzanas(p, ciudad);
  // los escombros de cada brecha: piedras sueltas por sus celdas, de la fábrica del muro
  f.celdas.forEach((q, i) => {
    if (!q.brecha) return;
    const u = deCampo(f, q);
    for (let j = 0; j < 9; j++) {
      const a = hash3(i, j, 1) - 0.5, b = hash3(i, j, 2) - 0.5, t = 0.35 + 0.5 * hash3(i, j, 3);
      p.caja(mezclar(COLOR.piedra, COLOR.piedraOscura, hash3(i, j, 4)), u.x / k + a * 2.6, u.y / k + b * 2.6, t * 1.4, t, t * 0.7, hash3(i, j, 5) * 3);
    }
  });
  poner(new MallasDePiezas(alzarPiezas(p.lista, ciudad, altura), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })).grupo);
  // las subidas del muro, a la altura a la que se pisan (`arribaDePlaza`), con la fábrica de su muro
  const e = new Piezas(), acabado = acabadoDe(f.visita?.epoca?.era, f.nivel), suelo = (x: number, y: number) => alturaDelCampo(c, x, y);
  for (const s of f.subidas) {
    const q = deCampo(f, s), ux = Math.cos(s.giro), uy = Math.sin(s.giro);
    subida(cajasEn(e, q.x / k, q.y / k, s.giro - f.giro), acabado, s.ancho, s.fondo, f.tope, suelo(s.x, s.y) - h0 - ZOCALO * k, (a) => { const d = Math.min(a, s.ancho / 2 - 0.1); return arribaDePlaza(f, s.x + ux * d, s.y + uy * d, suelo)! - h0; });
  }
  poner(new MallasDePiezas(e.lista, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })).grupo);
  grupo.add(pintarPuentes(c, f.puentes));
  return grupo;
}

/** Los puentes de una ciudad en el campo `c`: el tablero de madera, con una rampa en cada punta y su pretil bajo a cada lado, sobre pilas de
 * piedra (cada `PILAS` m) que bajan al lecho. En la visita (`ciudad3d/vista.ts`) y en la plaza de un asalto. */
export function pintarPuentes(c: Campo, puentes: readonly Caja[]): THREE.Group {
  const grupo = new THREE.Group(), pp = new Piezas(), PILAS = 13;
  for (const b of puentes) {
    const alto = tableroDe(b, c), n = Math.ceil(b.ancho / 2), perfil = Array.from({ length: n + 1 }, (_, i) => { const s = b.ancho * (i / n - 0.5); return new THREE.Vector2(s, alto(s)); });
    const tabla = (color: number, ancho: number, lado: number, sube: number, baja: number) => {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape([...perfil.map((q) => new THREE.Vector2(q.x, q.y + sube)), ...perfil.map((q) => new THREE.Vector2(q.x, q.y - baja)).reverse()]), { depth: ancho, bevelEnabled: false });
      const o = new THREE.Mesh(g.translate(0, 0, lado - ancho / 2), new THREE.MeshLambertMaterial({ color, flatShading: true }));
      o.castShadow = o.receiveShadow = true;
      o.rotation.y = -b.giro;
      o.position.set(b.x, 0, b.y);
      grupo.add(o);
    };
    tabla(COLOR.madera, b.fondo, 0, 0, 0.8);
    for (const lado of [-1, 1]) tabla(COLOR.maderaOscura, 0.5, lado * (b.fondo / 2 - 0.4), 1, 0);
    const pilas = Math.max(1, Math.round(b.ancho / PILAS));
    for (let i = 1; i < pilas; i++) {
      const s = b.ancho * (i / pilas - 0.5), x = b.x + Math.cos(b.giro) * s, z = b.y + Math.sin(b.giro) * s, fondo = alturaDelCampo(c, x, z) - 1;
      pp.caja(COLOR.piedra, x, z, 3, b.fondo - 3, alto(s) - 0.8 - fondo, b.giro, fondo);
    }
  }
  if (pp.lista.length) grupo.add(new MallasDePiezas(pp.lista, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })).grupo);
  return grupo;
}

/** El suelo pintado de una ciudad y sus calles (en ul; `enCampo`, dónde caen en el campo `c`), junto al agua: no van donde cubre más de unos 0,3 m
 * (se ve el río o el mar y, en la calle que lo cruza, su puente); donde cubre menos, el agua pasa por encima del suelo y la orilla sale por
 * donde el suelo la corta. Junto a ella, el suelo se desvanece sobre el terreno, que lleva la orilla mojada. En la visita y en la plaza de un asalto. */
export function enLaOrilla(c: Campo, suelo: THREE.Mesh, calzada: THREE.Mesh, enCampo: (x: number, z: number) => P): void {
  const n = c.nAlturas, alAgua = distanciaAlAgua(c);
  const verticeEn = (x: number, z: number) => {
    const q = enCampo(x, z), i = Math.round((q.x + c.lado / 2) / c.pasoAlturas), j = Math.round((q.y + c.lado / 2) / c.pasoAlturas);
    return i >= 0 && j >= 0 && i < n && j < n ? j * n + i : -1;
  };
  const mojado = (x: number, z: number) => { const v = verticeEn(x, z); return v >= 0 && c.lamina[v]! - c.alturas[v]! > 0.3; };
  sinAgua(suelo, mojado);
  sinAgua(calzada, mojado);
  desvanecer(suelo as THREE.Mesh<THREE.BufferGeometry, THREE.Material>, (x, z) => { const v = verticeEn(x, z); return v >= 0 ? suaveEntre(6, 22, alAgua[v]!) : 1; });
}

/** Quita de la malla `m` (del suelo de una ciudad) los triángulos con un vértice `mojado` (x, z en ul de la ciudad). */
function sinAgua(m: THREE.Mesh, mojado: (x: number, z: number) => boolean): void {
  const g = m.geometry, p = g.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
  m.updateMatrix();
  const seco = Array.from({ length: p.count }, (_, i) => { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); return !mojado(v.x, v.z); });
  const indice = (g.userData.entero ??= Array.from(g.index!.array)) as number[], quedan: number[] = [];
  for (let t = 0; t + 2 < indice.length; t += 3) if (seco[indice[t]!] && seco[indice[t + 1]!] && seco[indice[t + 2]!]) quedan.push(indice[t]!, indice[t + 1]!, indice[t + 2]!);
  if (Math.min(quedan.length, g.index!.count) < indice.length) g.setIndex(quedan);
}

/** Deja cada vértice del suelo `m` de una ciudad con la opacidad `cuanto` (x, z en ul de la ciudad; 0..1). */
function desvanecer(m: THREE.Mesh<THREE.BufferGeometry, THREE.Material>, cuanto: (x: number, z: number) => number): void {
  const p = m.geometry.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3(), color = new Float32Array(p.count * 4).fill(1);
  m.updateMatrix();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(m.matrix);
    color[4 * i + 3] = cuanto(v.x, v.z);
  }
  m.geometry.setAttribute('color', new THREE.BufferAttribute(color, 4));
  m.material.vertexColors = true;
}

/** Lleva al terreno una malla del suelo de una ciudad (la pintada, las calzadas), vértice a vértice, con `alturaEn` (x, z en ul de la ciudad):
 * los caminos de fuera siguen sus cuestas. Una vez por `clave` (la del terreno); false si ya estaba. En la visita (`ciudad3d/vista.ts`) y en la
 * plaza de un asalto. */
export function alzarMalla(m: THREE.Mesh, clave: string, alturaEn: (x: number, z: number) => number): boolean {
  const g = m.geometry;
  if (g.userData.alzada === clave) return false;
  const p = g.getAttribute('position') as THREE.BufferAttribute, llano = (g.userData.llano ??= Float32Array.from(p.array as Float32Array)) as Float32Array;
  m.updateMatrix();
  const M = m.matrix, I = M.clone().invert(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromArray(llano, i * 3).applyMatrix4(M);
    v.y += alturaEn(v.x, v.z);
    v.applyMatrix4(I);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  p.needsUpdate = true;
  g.computeBoundingSphere();
  g.userData.alzada = clave;
  return true;
}

/** Sobre el relieve, las cajas que arrancan del suelo bajan ZOCALO ul más (`alzarPiezas`). */
const ZOCALO = 2;

/** Las piezas de la ciudad `c` a la altura del terreno (`alturaEn`, en ul de la ciudad): las de un edificio, todas a la de su centro (en su
 * llano); las de una celda de muralla, a la de la celda (su paso de piedra ya cuenta lo que sube a las vecinas, `muroDePiedra`) y, en la empalizada, hacia una
 * vecina más alta, en rampa (`enRampa`); las demás, a la de su sitio. En la visita y en la plaza de un asalto. */
export function alzarPiezas(lista: readonly Pieza[], c: CiudadEnVista, alturaEn: (x: number, z: number) => number): Pieza[] {
  const centros = new Map<string, (x: number, z: number) => number>(c.edificios.map((e) => { const h = alturaEn(e.x + e.ancho / 2, e.y + e.alto / 2); return [e.id, () => h]; }));
  for (const r of c.recintos) {
    const alturas = r.celdas.map((q) => alturaEn(q.x, q.y)), vecinas = vecinasDeMuro(r.celdas, ladoDe(r));
    r.celdas.forEach((q, k) => centros.set(idDeCeldaDeMuro(r.id, k), (x, z) => (q.nivel >= 2 ? alturas[k]! : enRampa(r.celdas, alturas, vecinas, k, { x, y: z }))));
  }
  return lista.map((p) => {
    const h = (p.de ? centros.get(p.de)?.(p.x, p.z) : undefined) ?? alturaEn(p.x, p.z);
    // el zócalo: las cajas de un edificio o de la muralla que arrancan del suelo bajan ZOCALO más, por si al lado el suelo está más bajo
    return p.de && p.forma === 'caja' && p.y <= 0 ? { ...p, y: p.y + h - ZOCALO, alto: p.alto + ZOCALO } : { ...p, y: p.y + h };
  });
}

/** ¿Cae (x, z) del campo en el pueblo `t` (el círculo de su planta o, sin ella, hasta su casa o cerca más lejana del centro, y 5 m más) o
 * dentro de uno de sus campamentos? */
export function enElPueblo(t: Trazado): (x: number, z: number) => boolean {
  // en la plaza: dentro de su muralla o a menos de 15 m de una casa o del muro o a 4 m de una calle o un camino (una rejilla de 5 m, hecha una vez: se pregunta por cada árbol y mata)
  const pl = t.plaza;
  if (pl) {
    const R = 5, marcadas = new Set<number>(), llave = (i: number, j: number) => i * 4096 + j;
    for (const [cajas, m] of [[pl.casas, 15], [pl.muros, 15], [pl.calles, 4]] as const) for (const c of cajas) {
      const cos = Math.abs(Math.cos(c.giro)), sin = Math.abs(Math.sin(c.giro)), rx = (cos * c.ancho + sin * c.fondo) / 2 + m, ry = (sin * c.ancho + cos * c.fondo) / 2 + m;
      for (let i = Math.floor((c.x - rx) / R); i <= Math.floor((c.x + rx) / R); i++) for (let j = Math.floor((c.y - ry) / R); j <= Math.floor((c.y + ry) / R); j++) marcadas.add(llave(i, j));
    }
    return (x, z) => marcadas.has(llave(Math.floor(x / R), Math.floor(z / R))) || pl.dentro({ x, y: z });
  }
  const lejos = (p: { x: number; y: number }) => Math.hypot(p.x - t.centro.x, p.y - t.centro.y);
  const r = t.planta ? t.planta.escena.radio * t.planta.metrosPorUl : Math.max(0, ...t.casas.map((c) => lejos(c) + Math.hypot(c.ancho, c.fondo) / 2), ...t.cerca.flatMap((s) => [lejos(s.a), lejos(s.b)])) + 5;
  const campamentos = [t.campamentos.atacante, t.campamentos.defensor];
  // en la de mina, tampoco en su roca ni en su explanada, ni a menos de una celda de ellas; en el fuerte y la ciudadela, ni en su roca ni en su río
  const p = t.planta ?? t.fuerte, re = p?.relieve, cos = Math.cos(p?.giro ?? 0), sin = Math.sin(p?.giro ?? 0);
  const enLaRoca = (x: number, z: number) => {
    if (!p || !re) return false;
    const dx = (x - p.centro.x) / p.metrosPorUl, dy = (z - p.centro.y) / p.metrosPorUl, u = dx * cos + dy * sin, v = -dx * sin + dy * cos;
    return enElRelieve(re, u, v);
  };
  return (x, z) => Math.hypot(x - t.centro.x, z - t.centro.y) < r || enLaRoca(x, z) || campamentos.some((cm) => {
    const dx = x - cm.centro.x, dy = z - cm.centro.y;
    return Math.abs(dx * cm.eje.x + dy * cm.eje.y) < cm.lado / 2 && Math.abs(dy * cm.eje.x - dx * cm.eje.y) < cm.lado / 2;
  });
}

/** La aldea con su planta del juego (`campo/aldea.ts`), con lo de la vista de la aldea (`ciudad3d`): el suelo (`Suelo`, difuminado por fuera
 * para que se funda con el campo), las calles y caminos (`Calzada`), los edificios (la granja del centro, con la cerca abierta), los
 * guardacantones y las empalizadas de los campamentos; la planta en ul, a `metrosPorUl` m, girada y en su centro. Bajo la aldea el campo es
 * llano (`aplanar`); los campamentos, fuera de lo llano, cada uno a la altura del suelo más bajo de su huella. Las copas de los árboles de los
 * edificios se apartan como las del campo (`huecos`). `base`: el color del campo en el centro, el del suelo de la aldea. */
function pintarAldea(c: Campo, a: NonNullable<Trazado['planta']>, base: number): THREE.Group {
  const ciudad = ciudadDeAldea(a, { instante: 0 }, true), grupo = new THREE.Group(), k = a.metrosPorUl;
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const cos = Math.cos(a.giro), sin = Math.sin(a.giro);
  const en = (x: number, y: number): P => ({ x: a.centro.x + (x * cos - y * sin) * k, y: a.centro.y + (x * sin + y * cos) * k });
  const suelo = (pts: [number, number][]) => Math.min(...pts.map(([x, y]) => { const q = en(x, y); return alturaDelCampo(c, q.x, q.y); }));
  const h0 = alturaDelCampo(c, a.centro.x, a.centro.y);
  const poner = (o: THREE.Object3D, y = h0) => {
    o.scale.setScalar(k);
    o.rotation.y = -a.giro;
    o.position.set(a.centro.x, y, a.centro.y);
    grupo.add(o);
  };
  // el suelo y las calles, planos un pelo por encima del campo; el suelo, transparente desde el borde de la aldea
  const plano = new Suelo(4), calzada = new Calzada(4), radio = a.escena.radio;
  plano.actualizar(ciudad, base);
  difuminar(plano.malla.material as THREE.MeshLambertMaterial, plano.medio, radio + 2, radio + LLANO.desde / k);
  calzada.actualizar(ciudad);
  // los caminos de fuera salen del llano de la aldea: la calzada, sobre el relieve
  const pos = calzada.malla.geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { const q = en(pos.getX(i), pos.getZ(i)); pos.setY(i, (alturaDelCampo(c, q.x, q.y) - h0) / k + 0.015); }
  pos.needsUpdate = true;
  const llano = new THREE.Group();
  llano.add(plano.malla, calzada.malla);
  llano.position.y = 0.03;
  poner(llano, h0);
  // los edificios y los guardacantones; las copas de los árboles, aparte
  const p = new Piezas();
  for (const e of ciudad.edificios) montarEdificio(p, e);
  montarGuardacantones(p, ciudad);
  // los bosquecillos, cada árbol a la altura del campo bajo él
  for (const [u, v, t] of a.arboles) {
    const q = en(u, v), dy = (alturaDelCampo(c, q.x, q.y) - h0) / k;
    arbol({ forma: (f, color, x, z, l, s, h, y = 0) => p.forma(f, color, x, z, l, s, h, 0, y + dy) }, u, v, t, 1);
  }
  montarAdornos(p, ciudad.adornos!, ciudad);
  const copa = (q: Pieza) => esDeArbol(q) && q.forma !== 'cilindro';
  poner(new MallasDePiezas(p.lista.filter((q) => !copa(q)), material).grupo);
  poner(new MallasDePiezas(p.lista.filter(copa), conHuecos(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 'true', 'copas-de-la-aldea')).grupo);
  for (const r of a.recintos) {
    // centrado en sí mismo: la empalizada sabe dónde es fuera por el centro (0, 0); en el de la aldea, la mitad salía hacia dentro
    const m = new Piezas(), cx = r.celdas.reduce((s, q) => s + q.x, 0) / r.celdas.length, cy = r.celdas.reduce((s, q) => s + q.y, 0) / r.celdas.length;
    montarMurallas(m, [{ ...r, celdas: r.celdas.map((q) => ({ ...q, x: q.x - cx, y: q.y - cy })) }], undefined, true);
    const o = new MallasDePiezas(m.lista, material).grupo, q = en(cx, cy);
    poner(o, suelo(r.celdas.map((q) => [q.x, q.y])));
    o.position.x = q.x;
    o.position.z = q.y;
  }
  return grupo;
}

/** La atalaya, el fuerte o la ciudadela de la avanzada (`campo/fuerte.ts`), el de su visita (`ciudadDeFuerte`) con la empalizada del campamento del atacante: en ul,
 * a `metrosPorUl` m, girado y con el origen de su plano en `centro`; su relieve ya va en el campo (`alzarFuerte`). */
function pintarFuerte(c: Campo, f: NonNullable<Trazado['fuerte']>): THREE.Group {
  const p = new Piezas();
  const blasones = montarFuerte(p, ciudadDeFuerte({ instante: 0, epoca: f.epoca, sigilo: f.sigilo }, 'fuerte', false, f.etapa), true, false);
  const o = new MallasDePiezas(p.lista, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })).grupo;
  if (f.sigilo) o.add(...planosDeBlason(blasones, materialDeBlason(f.sigilo)));
  o.scale.setScalar(f.metrosPorUl);
  o.rotation.y = -f.giro;
  o.position.set(f.centro.x, alturaDelCampo(c, f.centro.x, f.centro.y) - f.relieve.altura(0, 0) * f.metrosPorUl, f.centro.y);
  return o;
}

/** El relieve que el campo ya lleva (`aplanar`): sus vértices, del color de su clase (`coloresDeRelieve`, los de la visita) y, en lo empinado
 * (las paredes y su pie), de roca, menos en la aldea de mina; sin hierba en las laderas ni malla aparte que se separe del campo. */
function pintarRelieve(c: Campo, a: Pick<NonNullable<Trazado['planta']>, 'relieve' | 'metrosPorUl' | 'giro' | 'centro' | 'mina'>, suelo: THREE.Mesh): void {
  const r = a.relieve!, k = a.metrosPorUl, cos = Math.cos(a.giro), sin = Math.sin(a.giro), n = c.nAlturas, p = c.pasoAlturas, H = c.alturas;
  const colores = coloresDeRelieve(COLOR.mina[a.mina ?? '']?.escombrera ?? COLOR.roca).map((h) => new THREE.Color().setHex(h, THREE.SRGBColorSpace));
  const roca = colores[3]!, tinte = new THREE.Color(), otro = new THREE.Color(), attr = suelo.geometry.getAttribute('color') as THREE.BufferAttribute, col = attr.array as Float32Array, [u0, v0, u1, v1] = r.caja;
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const dx = (-c.lado / 2 + i * p - a.centro.x) / k, dy = (-c.lado / 2 + j * p - a.centro.y) / k, u = dx * cos + dy * sin, v = -dx * sin + dy * cos;
    if (u < u0 - 3 || u > u1 + 3 || v < v0 - 3 || v > v1 + 3) continue;
    const q = j * n + i, pendiente = Math.max(Math.abs(H[q + 1]! - H[q - 1]!), Math.abs(H[q + n]! - H[q - n]!)) / (2 * p), clase = r.clase(u, v);
    if (r.muros) { if (clase > 0 && (clase < 3 || sueloSinRoca(r, u, v) > 0)) colores[clase === 3 ? 1 : clase]!.toArray(col, q * 3); } // la roca la pone `pintarMacizo`
    else if (pendiente > 0.45) roca.toArray(col, q * 3);
    else if (r.tinte) { const [hex, peso] = r.tinte(u, v); if (peso > 0) tinte.fromArray(col, q * 3).lerp(otro.setHex(hex, THREE.SRGBColorSpace), peso).toArray(col, q * 3); }
    else if (clase > 0) colores[clase]!.toArray(col, q * 3);
  }
  attr.needsUpdate = true;
}

/** La roca de la aldea de mina (`ciudad3d/macizo.ts`), la de su visita, a la altura del campo que hay debajo. El suelo pintado se baja donde ella lo
 * tapa; el del campo, por el que se pisa y se tira, sigue igual. */
function pintarMacizo(c: Campo, a: Pick<NonNullable<Trazado['planta']>, 'relieve' | 'metrosPorUl' | 'giro' | 'centro'>, suelo: THREE.Mesh): THREE.Mesh {
  const r = a.relieve!, k = a.metrosPorUl, cos = Math.cos(a.giro), sin = Math.sin(a.giro), n = c.nAlturas, L = c.lado / 2, [u0, v0, u1, v1] = r.caja;
  const sitio = suelo.geometry.getAttribute('position') as THREE.BufferAttribute, alturas = Float32Array.from(c.alturas);
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) {
    const dx = (-L + i * c.pasoAlturas - a.centro.x) / k, dy = (-L + j * c.pasoAlturas - a.centro.y) / k, u = dx * cos + dy * sin, v = -dx * sin + dy * cos;
    if (u < u0 || u > u1 || v < v0 || v > v1) continue;
    alturas[q]! -= r.altura(u, v) * k;
    sitio.setY(q, alturas[q]! + sueloSinRoca(r, u, v) * k);
  }
  sitio.needsUpdate = true;
  suelo.geometry.computeVertexNormals();
  const g = caraDelMacizo({ ...r, muros: r.muros! }).scale(k, k, k).rotateY(-a.giro).translate(a.centro.x, 0, a.centro.y), p = g.getAttribute('position') as THREE.BufferAttribute, debajo = { ...c, alturas };
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + alturaDelCampo(debajo, p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

/** El color del campo (hex, sRGB) en el vértice de alturas más cercano a `q`; `col`, los colores de los vértices (lineales). */
export function colorEn(c: Campo, col: Float32Array, q: P): number {
  const n = c.nAlturas, i = clampN(Math.round((q.x + c.lado / 2) / c.pasoAlturas), 0, n - 1), j = clampN(Math.round((q.y + c.lado / 2) / c.pasoAlturas), 0, n - 1), k = (j * n + i) * 3;
  return new THREE.Color(col[k]!, col[k + 1]!, col[k + 2]!).getHex();
}

/** El suelo de la vista de la aldea, que pinta un cuadrado opaco de `medio` ul de medio lado: transparente desde `desde` ul del centro hasta
 * del todo en `hasta`, para que se funda con el campo. */
function difuminar(m: THREE.MeshLambertMaterial, medio: number, desde: number, hasta: number): void {
  fundirSuelo(m, (g, L) => {
    const s = L / (2 * medio), gr = g.createRadialGradient(L / 2, L / 2, desde * s, L / 2, L / 2, hasta * s);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, L, L);
  });
}

/** Deja de un suelo pintado (su textura, de lado `L` px) solo lo que tapa `mascara`, con su alfa, y lo pega al campo de debajo: en la batalla
 * de la aldea (`difuminar`) y alrededor de lo construido en la vista 3D de un asentamiento (`ciudad3d/vista.ts`). */
export function fundirSuelo(m: THREE.MeshLambertMaterial, mascara: (g: CanvasRenderingContext2D, L: number) => void): void {
  const lienzo = m.map!.image as HTMLCanvasElement, g = lienzo.getContext('2d')!;
  g.globalCompositeOperation = 'destination-in';
  mascara(g, lienzo.width);
  m.map!.needsUpdate = true;
  m.transparent = true;
  m.depthWrite = false;
  // pegado al campo llano: sin un buen empujón hacia la cámara, de lejos parpadea en franjas con el suelo de debajo
  m.polygonOffset = true;
  m.polygonOffsetFactor = -4;
  m.polygonOffsetUnits = -40;
  m.needsUpdate = true;
}

/** El pueblo de una batalla de pueblo, con las cajas de la maqueta del mapa (`mundo3d/maquetas.ts`) a tamaño de verdad: casas de 3 m con su
 * tejado, cerca de 1,2 m, empalizadas de 2,5 m, campos y extracción. Una malla por material, con las cajas fundidas en una geometría. */
function pintarPueblo(c: Campo, t: Trazado): THREE.Group {
  const cajas = new Map<string, THREE.BufferGeometry[]>();
  const h = (x: number, z: number) => alturaDelCampo(c, x, z);
  /** Una caja de `ancho` (a lo largo de `giro`) × `fondo` × `alto` m con su suelo en (x, z) del campo: su base, en el punto más bajo de su huella. */
  const caja = (mat: string, x: number, z: number, ancho: number, fondo: number, alto: number, giro: number, sube = 0, hueco = 0.4) => {
    const cg = Math.cos(giro), sg = Math.sin(giro);
    const base = Math.min(...[[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => h(x + (a! * ancho * cg - b! * fondo * sg) / 2, z + (a! * ancho * sg + b! * fondo * cg) / 2)));
    const g = new THREE.BoxGeometry(ancho, alto + hueco, fondo).rotateY(-giro).translate(x, base - hueco + sube + (alto + hueco) / 2, z);
    (cajas.get(mat) ?? cajas.set(mat, []).get(mat)!).push(g);
  };
  /** Un tramo de cerca o empalizada, en piezas de 2 m que siguen el terreno. */
  const tramo = (mat: string, a: P, b: P, grueso: number, alto: number) => {
    const largo = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(largo / 2)), giro = Math.atan2(b.y - a.y, b.x - a.x);
    for (let i = 0; i < n; i++) caja(mat, a.x + ((b.x - a.x) * (i + 0.5)) / n, a.y + ((b.y - a.y) * (i + 0.5)) / n, largo / n + 0.05, grueso, alto, giro);
  };
  for (const k of t.casas) {
    caja('adobe', k.x, k.y, k.ancho, k.fondo, 3, k.giro);
    caja('techo', k.x, k.y, k.ancho + 0.6, k.fondo + 0.6, 0.9, k.giro, 3, 0);
  }
  for (const s of t.cerca) tramo('madera', s.a, s.b, 0.3, 1.2);
  for (const cm of [t.campamentos.atacante, t.campamentos.defensor]) for (const s of cm.tramos) tramo('madera', s.a, s.b, 0.4, 2.5);
  // los campos, en losetas de 5 m que siguen el terreno; encima, según el cultivo (como en la maqueta), las hileras o los olivos
  const suelo: Record<string, string> = { vid: 'tierra', oliva: 'rastrojo', cebada: 'cebada', sesamo: 'tierra', ganado: 'pasto' };
  const hilera: Record<string, [string, number]> = { vid: ['vid', 1.2], cebada: ['cebadaVerde', 0.5], sesamo: ['sesamo', 1] };
  for (const k of t.campos) {
    const cg = Math.cos(k.giro), sg = Math.sin(k.giro), cu = t.cultivo ?? '';
    const en = (u: number, v: number): [number, number] => [k.x + u * cg - v * sg, k.y + u * sg + v * cg];
    for (let u = -k.ancho / 2 + 2.5; u < k.ancho / 2; u += 5) for (let v = -k.fondo / 2 + 2.5; v < k.fondo / 2; v += 5) {
      const [x, z] = en(u, v);
      caja(suelo[cu] ?? 'campo', x, z, 5.05, 5.05, 0.15, k.giro, 0, 0.1);
      if (cu === 'oliva') caja('olivo', ...en(u + 0.5 * ((Math.round(v / 5) % 2) * 2 - 1), v), 1.8, 1.8, 2.5, k.giro, 0.15, 0);
    }
    const [mat, alto] = hilera[cu] ?? ['', 0];
    // shortcut: hileras en tramos de 5 m cada 3 m, sin la flor del sésamo ni los corrales y reses de la ganadera; cuando se afine el pueblo
    if (mat) for (let v = -k.fondo / 2 + 1.5; v < k.fondo / 2; v += 3) for (let u = -k.ancho / 2 + 2.5; u < k.ancho / 2; u += 5) caja(mat, ...en(u, v), 4.6, 0.5, alto, k.giro, 0.15, 0);
  }
  // la extracción: el cuerpo de la mina, o la cantera, un bloque de piedra clara
  const x = t.extraccion;
  if (x) caja(t.recurso === 'piedra' ? 'muro' : 'mina', x.x, x.y, x.ancho, x.fondo, 3, x.giro);
  const grupo = new THREE.Group();
  for (const [mat, gs] of cajas) {
    const color = COLORES[mat as keyof typeof COLORES];
    grupo.add(new THREE.Mesh(mergeGeometries(gs)!, new THREE.MeshLambertMaterial({ color })));
    gs.forEach((g) => g.dispose());
  }
  return grupo;
}

/** El color de la niebla y del cielo de la batalla, y dónde empieza la niebla (parte del anillo de fondo, desde dentro). */
const COLOR_NIEBLA = 0x9fb6cc;
const NIEBLA_DESDE = 0.25;
/** La niebla de un material de la batalla por la distancia de cada punto al centro del campo en planta (máx. de |x| y |z|: el borde del
 * campo es un cuadrado), en vez de por la distancia a la cámara. */
function nieblaDelCampo(m: THREE.Material): void {
  if (m.userData.nieblaDelCampo) return;
  m.userData.nieblaDelCampo = true;
  const antes = m.onBeforeCompile.bind(m), clave = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    antes(s, r);
    s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', `#ifdef USE_FOG
      vec4 nieblaPos = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        nieblaPos = instanceMatrix * nieblaPos;
      #endif
      nieblaPos = modelMatrix * nieblaPos;
      vFogDepth = max( abs( nieblaPos.x ), abs( nieblaPos.z ) );
    #endif`);
  };
  m.customProgramCacheKey = () => `niebla-del-campo ${clave}`;
  m.needsUpdate = true;
}

/** Cuántos bloques a la vez abren hueco en las copas (un asedio llega a unos 40). */
const MAX_HUECOS = 64;
/** Los bloques de `Vista3D.huecos` (x, altura, y del campo y radio), compartidos por los árboles de la batalla. */
const HUECOS = { uBloques: { value: Array.from({ length: MAX_HUECOS }, () => new THREE.Vector4()) }, uNBloques: { value: 0 } };
/** Lo que se suma al radio del bloque: la copa más ancha (la de escala 1,25) mide unos 5 m de radio. */
const RADIO_COPA = 5;

/** El material de los árboles de la batalla: si la copa de un árbol (a media altura del árbol) está entre la cámara y un bloque (a menos de su
 * radio y el de la copa de la línea que los une), la copa no se pinta y queda el tronco (Víctor, 2026-12-14). La copa y el tronco se distinguen
 * por el `tinte` de la geometría (`mundo3d/especies.ts`). */
function materialDeArbolesConHuecos(): THREE.MeshLambertMaterial {
  return conHuecos(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), 'tinte > 0.5', 'arboles-con-huecos');
}

/** Lo de `materialDeArbolesConHuecos` en un material: `copa` dice qué vértices son de copa (los demás no se quitan nunca). */
function conHuecos(m: THREE.MeshLambertMaterial, copa: string, clave: string): THREE.MeshLambertMaterial {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, HUECOS);
    s.vertexShader = `attribute float tinte;\nuniform vec4 uBloques[${MAX_HUECOS}];\nuniform int uNBloques;\nvarying float vQuitar;\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vQuitar = 0.0;
      #ifdef USE_INSTANCING
      if (${copa}) {
        vec3 copa = (modelMatrix * instanceMatrix * vec4(0.0, 0.55, 0.0, 1.0)).xyz;
        for (int i = 0; i < ${MAX_HUECOS}; i++) {
          if (i >= uNBloques) break;
          vec3 d = uBloques[i].xyz - cameraPosition;
          float t = clamp(dot(copa - cameraPosition, d) / dot(d, d), 0.0, 1.0);
          if (distance(copa, cameraPosition + t * d) < uBloques[i].w + ${RADIO_COPA.toFixed(1)}) { vQuitar = 1.0; break; }
        }
      }
      #endif`);
    s.fragmentShader = 'varying float vQuitar;\n' + s.fragmentShader.replace('void main() {', 'void main() {\n  if (vQuitar > 0.5) discard;');
  };
  m.customProgramCacheKey = () => clave;
  return m;
}

/** Las geometrías de los árboles del mapa de mundo, una por especie (las de cerca). */
const GEO_ARBOLES = geometrias();
/** Lo que mide cada pieza de la decoración (m, con el azar de cada una entre ×0,7 y ×1,3), en el orden de `TIPOS_DE_MATA`: hierba, flor,
 * mata, junco, piedra. */
const TAMANO_DECORACION = [0.35, 0.3, 0.9, 1.3, 0.5];
/** Todo a escala del soldado (autor, 2026-11-23): un soldado mide `ALTO_SOLDADO` (los personajes de Synty, 1,8 m). La escala de las
 * geometrías de los árboles del mapa de mundo (una encina de escala 1 mide algo más de 1 de alto): con 8,5 m, de 7 a 12 m de alto y copas
 * de 6 a 10 m, unas cinco veces el soldado; la hierba le llega a la rodilla, la mata a la cintura y el junco al pecho. */
const ALTO_SOLDADO = 1.8;
const ESCALA_ARBOL = 8.5;
/** El soldado de referencia: cuerpo (con escudo y piernas, en un solo bloque redondeado) y cabeza, de pie sobre el suelo. */
const GEO_CUERPO = new THREE.CapsuleGeometry(0.24, ALTO_SOLDADO - 0.24 * 2 - 0.26, 2, 8).translate(0, (ALTO_SOLDADO - 0.26) / 2, 0);
const GEO_CABEZA = new THREE.SphereGeometry(0.13, 8, 6).translate(0, ALTO_SOLDADO - 0.13, 0);
const PIEDRA = TIPOS_DE_MATA.indexOf('piedra'), JUNCO = TIPOS_DE_MATA.indexOf('junco');

/** La altura del mundo (m) de una altura del campo: la que miran el color del suelo y las especies (costa, colina, montaña). */
const alturaDelMundo = (c: Campo, h: number) => c.alturaBase + h / c.zoomAltura;
/** La tierra oscura junto al agua, como la de los ríos del mapa de mundo (`src/mundo3d/paisaje.ts`), pero de 20 m: la de allí, 1,2 u, son 90. */
const ORILLA_TIERRA = 20;
const COLOR_ORILLA = new THREE.Color(0x6b5d40);
/** La bajada al vado: el color de la grava del vado del mapa de mundo (`paisaje.ts`), algo más oscura por pisada. */
const COLOR_BAJADA = new THREE.Color(0xb8a57c);
/** El lecho bajo el agua: grava clara donde hay poca y oscuro donde cubre. */
const COLOR_GRAVA = new THREE.Color(0xc9b98f);
/** Lo que corre un río (m/s). */
const CORRIENTE_CAMPO = 1.2;
const COLOR_LECHO = new THREE.Color(0x6f6650);
const suaveEntre = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** El valor de una rejilla por celda de zonas (`bosque`, `aAgua`) en (x, z) del campo. */
function celdaDeZonas(c: Campo, datos: Float32Array, x: number, z: number): number {
  const n = c.nZonas, i = clampN(Math.floor((x + c.lado / 2) / c.celdaZonas), 0, n - 1), j = clampN(Math.floor((z + c.lado / 2) / c.celdaZonas), 0, n - 1);
  return datos[j * n + i]!;
}

function superficieEn(c: Campo, x: number, z: number): number {
  const n = c.nZonas, i = clampN(Math.floor((x + c.lado / 2) / c.celdaZonas), 0, n - 1), j = clampN(Math.floor((z + c.lado / 2) / c.celdaZonas), 0, n - 1);
  const s = c.superficie[j * n + i]!;
  return Number.isNaN(s) ? -Infinity : s;
}

/** Un cartel de texto que siempre mira a la cámara, de `alto` metros. */
function etiqueta(texto: string, color: number, alto: number, en: THREE.Vector3): THREE.Sprite {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 64;
  const g = lienzo.getContext('2d')!;
  g.font = 'bold 48px system-ui';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 6;
  g.strokeStyle = '#000';
  g.strokeText(texto, 32, 34);
  g.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  g.fillText(texto, 32, 34);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(lienzo), depthTest: false }));
  sprite.scale.set(alto, alto, 1);
  sprite.position.copy(en);
  return sprite;
}

/** El suelo de `terrenoDelCampo` en las filas `desde`..`hasta` de las alturas: sus posiciones (`pos`) y sus colores (`col`). Al cambiar lo
 * construido en la vista de un asentamiento, solo las filas que cambian (`rehacerFilasDelSuelo`). */
function pintarSuelo(c: Campo, pos: Float32Array, col: Float32Array, oscuro: number, desde: number, hasta: number, mojar: boolean): void {
  const L = c.lado, J = c.jugable, fuera = (x: number, z: number) => Math.abs(x) > J / 2 || Math.abs(z) > J / 2;
  // el suelo, con el color del mapa de mundo (`colorDelSuelo`): por la altura de verdad, la pendiente, el bosque y la fertilidad del sitio;
  // bajo el agua, el color del lecho
  const n = c.nAlturas, color = new THREE.Color();
  const aMundo = (x: number, z: number) => ({ x: c.recorte.centro.x + x / c.escala, y: c.recorte.centro.y + z / c.escala });
  // la pendiente de cada vértice, en media de 5 × 5: la de un solo vértice va a saltos de celda y el paso a roca salía en dientes de sierra
  const h = (i: number, j: number) => c.alturas[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))]!;
  // (la tabla de sumas, solo de las filas a..b que hacen falta)
  const a = Math.max(0, desde - 2), b = Math.min(n - 1, hasta + 2), S = new Float64Array((b - a + 2) * (n + 1));
  for (let j = a; j <= b; j++) for (let i = 0; i < n; i++) {
    const g = Math.hypot(h(i + 1, j) - h(i - 1, j), h(i, j + 1) - h(i, j - 1)) / (2 * c.pasoAlturas), f = j - a;
    S[(f + 1) * (n + 1) + i + 1] = g + S[f * (n + 1) + i + 1]! + S[(f + 1) * (n + 1) + i]! - S[f * (n + 1) + i]!;
  }
  const pendienteEn = (i: number, j: number) => {
    const i0 = Math.max(0, i - 2), i1 = Math.min(n, i + 3), j0 = Math.max(0, j - 2) - a, j1 = Math.min(n, j + 3) - a;
    return (S[j1 * (n + 1) + i1]! - S[j0 * (n + 1) + i1]! - S[j1 * (n + 1) + i0]! + S[j0 * (n + 1) + i0]!) / ((i1 - i0) * (j1 - j0));
  };
  for (let j = desde; j <= hasta; j++) {
    for (let i = 0, k = j * n; i < n; i++, k++) {
      const x = -L / 2 + i * c.pasoAlturas, z = -L / 2 + j * c.pasoAlturas, zona = zonaDelCampo(c, x, z);
      pos.set([x, c.alturas[k]!, z], k * 3);
      // bajo el agua, el lecho por la profundidad de ese vértice: grava clara donde hay poca (el vado), oscuro donde cubre
      if (!Number.isNaN(c.lamina[k]!)) color.copy(COLOR_GRAVA).lerp(COLOR_LECHO, suaveEntre(0.6, 1.6, c.lamina[k]! - c.alturas[k]!));
      else if (zona === ZONA.somero || zona === ZONA.honda) color.setHex(COLOR_ZONA[zona]!);
      else {
        const pendiente = pendienteEn(i, j), w = aMundo(x, z);
        const bosque = Math.min(1, Math.max(0, celdaDeZonas(c, c.bosque, x, z)));
        color.setRGB(...colorDelSuelo(alturaDelMundo(c, c.alturas[k]!), pendiente, bosque, muestra(c.recorte.fertilidad, w.x, w.y), w.x, w.y));
        // la tierra oscura junto al agua, desvaída hacia fuera
        const t = distanciaAlAgua(c)[k]! / ORILLA_TIERRA;
        if (zona !== ZONA.arena && t < 1) color.lerp(COLOR_ORILLA, 0.8 * (1 - suaveEntre(0.1, 1, t)));
        // la bajada al vado: tierra pisada, como el camino de grava del vado del mapa de mundo, desvaída hacia los lados y ladera arriba
        if (c.pisado[k]! > 0) color.lerp(COLOR_BAJADA, 0.75 * c.pisado[k]!);
      }
      if (mojar && Number.isNaN(c.lamina[k]!)) mojarOrilla(c, k, x, z, color);
      if (fuera(x, z)) color.multiplyScalar(oscuro);
      col.set([color.r, color.g, color.b], k * 3);
    }
  }
}

/** Las normales del suelo en las filas `desde`..`hasta`, las de `computeVertexNormals` (la suma de las de sus triángulos, con el índice de
 * `terrenoDelCampo`). */
function normalesDelSuelo(c: Campo, pos: Float32Array, nor: Float32Array, desde: number, hasta: number): void {
  const n = c.nAlturas, v = new THREE.Vector3();
  nor.fill(0, desde * n * 3, (hasta + 1) * n * 3);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const sumar = (k: number) => {
    if (k < desde * n || k >= (hasta + 1) * n) return;
    nor[k * 3] = nor[k * 3]! + v.x; nor[k * 3 + 1] = nor[k * 3 + 1]! + v.y; nor[k * 3 + 2] = nor[k * 3 + 2]! + v.z;
  };
  // los triángulos de los cuadros de las filas desde-1..hasta, (a, d, b) y (b, d, e) como en el índice, con la normal de three (cb × ab)
  for (let j = Math.max(0, desde - 1); j <= Math.min(n - 2, hasta); j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, d = a + n, e = d + 1;
    for (const [x, y, z] of [[a, d, b], [b, d, e]] as const) {
      A.fromArray(pos, x * 3); B.fromArray(pos, y * 3); C.fromArray(pos, z * 3);
      v.subVectors(C, B).cross(A.sub(B));
      sumar(x); sumar(y); sumar(z);
    }
  }
  for (let k = desde * n; k < (hasta + 1) * n; k++) { v.fromArray(nor, k * 3).normalize(); nor.set([v.x, v.y, v.z], k * 3); }
}

/** Rehace las filas `desde`..`hasta` del suelo de `terrenoDelCampo` tras cambiar `c.alturas` (lo construido de un asentamiento): posiciones,
 * colores y normales, y solo eso sube a la tarjeta. */
export function rehacerFilasDelSuelo(suelo: THREE.Mesh, c: Campo, oscuro: number, desde: number, hasta: number): void {
  const g = suelo.geometry, n = c.nAlturas, [pos, col, nor] = (['position', 'color', 'normal'] as const).map((a) => g.getAttribute(a) as THREE.BufferAttribute);
  pintarSuelo(c, pos!.array as Float32Array, col!.array as Float32Array, oscuro, desde, hasta, true);
  normalesDelSuelo(c, pos!.array as Float32Array, nor!.array as Float32Array, Math.max(0, desde - 1), Math.min(n - 1, hasta + 1));
  for (const at of [pos!, col!, nor!]) {
    at.clearUpdateRanges();
    at.addUpdateRange(Math.max(0, desde - 1) * n * 3, (Math.min(n - 1, hasta + 1) - Math.max(0, desde - 1) + 1) * n * 3);
    at.needsUpdate = true;
  }
}

const extremos = new WeakMap<Campo, { min: number; max: number }>();
/** Donde el rayo (`o`, dirección `d` unitaria) toca el suelo del campo, por sus alturas: a pasos de medio paso de alturas entre la altura más alta
 * y la más baja, y luego afinando a mitades. Lo mismo que lanzarlo contra la malla del suelo, sin recorrer sus triángulos uno a uno (85 ms por
 * rayo, Víctor, 2026-12-20: cada clic derecho y cada movimiento del trazo paraban el juego). Null si mira arriba o no toca el campo. */
export function rayoAlSuelo(c: Campo, o: THREE.Vector3, d: THREE.Vector3): THREE.Vector3 | null {
  if (d.y >= 0) return null;
  let e = extremos.get(c);
  if (!e) {
    e = { min: Infinity, max: -Infinity };
    for (const h of c.alturas) [e.min, e.max] = [Math.min(e.min, h), Math.max(e.max, h)];
    extremos.set(c, e);
  }
  const medio = c.lado / 2, debajo = (t: number) => o.y + d.y * t - alturaDelCampo(c, o.x + d.x * t, o.z + d.z * t);
  const dentro = (t: number) => Math.abs(o.x + d.x * t) <= medio && Math.abs(o.z + d.z * t) <= medio;
  const fin = (o.y - e.min) / -d.y, salto = c.pasoAlturas / 2;
  let a = Math.max(0, (o.y - e.max) / -d.y), b = -1;
  for (let t = a; t <= fin + salto; a = t, t += salto) if (dentro(t) && debajo(t) <= 0) { b = t; break; }
  if (b < 0) return null;
  for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (debajo(m) > 0) a = m; else b = m; }
  return o.clone().addScaledVector(d, b);
}

/** La calidad de la imagen de la batalla, que elige el jugador en el panel de teclas: cuántos píxeles por píxel de pantalla como mucho (en una
 * pantalla de alta resolución, el doble son cuatro veces más píxeles que pintar) y si se suavizan los bordes. Para gráficas flojas. */
export const CALIDADES = { alta: { escala: 2, suavizado: true }, media: { escala: 1.25, suavizado: true }, baja: { escala: 1, suavizado: false } } as const;
export type Calidad = keyof typeof CALIDADES;

/** Los triángulos del suelo, una rejilla de `n` × `n` vértices: dos por celda donde `fino(i, j)` (la celda que empieza en el vértice i, j), y en
 * el resto, a trozos de `k` × `k` celdas (k par): un abanico desde el vértice del centro del trozo a sus cuatro esquinas, que por el lado que da
 * a un trozo fino pasa también por los vértices de ese lado, para no dejar rendijas. Con k 1, todo fino. Lo de 2 m entre puntos eran 2 a 3
 * millones de triángulos por fotograma, casi todo lo que dibujaba la batalla, y la mayoría fuera del área jugable (Víctor, 2026-12-20). */
export function indicesDelSuelo(n: number, k: number, fino: (i: number, j: number) => boolean): Uint32Array {
  const r: number[] = [], m = Math.floor((n - 1) / k), v = (i: number, j: number) => j * n + i;
  // un trozo es fino si lo es alguna de sus celdas; lo que no llena un trozo entero (el borde de arriba y la derecha), fino
  const trozoFino = (ti: number, tj: number) => {
    if (k === 1 || ti >= m || tj >= m) return true;
    for (let j = tj * k; j < tj * k + k; j++) for (let i = ti * k; i < ti * k + k; i++) if (fino(i, j)) return true;
    return false;
  };
  const finos = Array.from({ length: (m + 1) * (m + 1) }, (_, t) => trozoFino(t % (m + 1), Math.floor(t / (m + 1))));
  const esFino = (ti: number, tj: number) => ti >= 0 && tj >= 0 && ti <= m && tj <= m && finos[tj * (m + 1) + ti]!;
  // de cara arriba (la normal hacia +y), como las celdas: (i, j) → (i, j + 1) → (i + 1, j)
  const tri = (a: [number, number], b: [number, number], c: [number, number]) => {
    const arriba = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
    r.push(v(...a), ...(arriba ? [v(...b), v(...c)] : [v(...c), v(...b)]));
  };
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    if (!esFino(Math.min(m, Math.floor(i / k)), Math.min(m, Math.floor(j / k)))) continue;
    tri([i, j], [i, j + 1], [i + 1, j]);
    tri([i + 1, j], [i, j + 1], [i + 1, j + 1]);
  }
  for (let tj = 0; tj < m; tj++) for (let ti = 0; ti < m; ti++) {
    if (esFino(ti, tj)) continue;
    const i0 = ti * k, j0 = tj * k, c: [number, number] = [i0 + k / 2, j0 + k / 2];
    // los cuatro lados: de qué esquina a cuál, hacia qué vecino, y si ese vecino es fino, por cada vértice del lado
    for (const [a, b, vi, vj] of [[[i0, j0], [i0 + k, j0], ti, tj - 1], [[i0 + k, j0], [i0 + k, j0 + k], ti + 1, tj], [[i0 + k, j0 + k], [i0, j0 + k], ti, tj + 1], [[i0, j0 + k], [i0, j0], ti - 1, tj]] as [[number, number], [number, number], number, number][]) {
      const pasos = esFino(vi, vj) ? k : 1;
      for (let s = 0; s < pasos; s++) {
        const p = (t: number): [number, number] => [a[0] + ((b[0] - a[0]) * t) / pasos, a[1] + ((b[1] - a[1]) * t) / pasos];
        tri(c, p(s), p(s + 1));
      }
    }
  }
  return Uint32Array.from(r);
}

/** El suelo del campo (con el color del mapa de mundo), su agua y sus árboles: lo que pinta la batalla y, alrededor de un asentamiento, su
 * vista 3D (`ciudad3d/vista.ts`). `oscuro`: cuánto queda el color fuera del área jugable (1, igual); `material`: el de los árboles; `sinArbol`:
 * dónde no se pone ninguno (x, z del campo). Con `pintar` false, el suelo sale sin pintar, para pintarlo a trozos (`rehacerFilasDelSuelo`). Con
 * `bastoFuera`, el suelo fuera del área jugable va con menos triángulos (`indicesDelSuelo`). */
export function terrenoDelCampo(c: Campo, oscuro: number, material: THREE.Material = materialDeArbolesConHuecos(), sinArbol: (x: number, z: number) => boolean = () => false, pintar = true, bastoFuera = false): { grupo: THREE.Group; suelo: THREE.Mesh; arboles: THREE.Group; colores: Float32Array } {
  const L = c.lado, J = c.jugable, fuera = (x: number, z: number) => Math.abs(x) > J / 2 || Math.abs(z) > J / 2;
  const n = c.nAlturas, pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3);
  const aMundo = (x: number, z: number) => ({ x: c.recorte.centro.x + x / c.escala, y: c.recorte.centro.y + z / c.escala });
  // (la batalla moja la orilla aparte, por píxel: `franjaDeOrilla`)
  if (pintar) pintarSuelo(c, pos, col, oscuro, 0, n - 1, false);
  // fuera del área jugable (y de un margen), el suelo a trozos de 4 × 4 celdas: lo lejano no necesita tanto detalle
  const margen = J / 2 + 16, indices = indicesDelSuelo(n, bastoFuera ? 4 : 1, (i, j) => Math.abs(-L / 2 + i * c.pasoAlturas) <= margen && Math.abs(-L / 2 + j * c.pasoAlturas) <= margen);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  if (!pintar) geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  else geo.computeVertexNormals();
  const suelo = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })), grupo = new THREE.Group();
  grupo.add(suelo);

  // el agua: su lámina hasta donde la corta el suelo, con el agua de la batalla (`agua.ts`)
  const agua = mallaDelAgua(c, fuera, oscuro, CORRIENTE_CAMPO);
  if (agua) grupo.add(agua);

  // los árboles, como en el mapa de mundo: la especie de cada sitio (`especieDe`: por la altura y el agua cercana), sus geometrías y el
  // color de su copa, a su tamaño de verdad (la copa de 0,5 u son 6 m)
  const nArboles = c.arboles.length / 2;
  const arboles = new THREE.Group();
  if (nArboles) {
    const lista: { x: number; z: number; e: number; r: number; r2: number }[] = [];
    for (let t = 0; t < nArboles; t++) {
      const x = c.arboles[2 * t]!, z = c.arboles[2 * t + 1]!, w = aMundo(x, z), r = azar(Math.round(x * 8), Math.round(z * 8), 41);
      if (sinArbol(x, z)) continue;
      const e = especieDe(w.x, w.y, alturaDelMundo(c, alturaDelCampo(c, x, z)), celdaDeZonas(c, c.aAgua, x, z) / c.escala, azar(Math.round(x * 8), Math.round(z * 8), 67));
      lista.push({ x, z, e, r, r2: azar(Math.round(x * 8), Math.round(z * 8), 5) });
    }
    const mt = new THREE.Matrix4(), s = new THREE.Vector3(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), copa = new THREE.Color();
    GEO_ARBOLES.cerca.forEach((geo, e) => {
      const suyos = lista.filter((a) => a.e === e);
      if (!suyos.length) return;
      const malla = new THREE.InstancedMesh(geo, material, suyos.length);
      suyos.forEach((a, k) => {
        const esc = ESCALA_ARBOL * (0.75 + 0.5 * a.r), alto = 0.9 + 0.3 * a.r2;
        qt.setFromEuler(eu.set(0, a.r * 6.28, 0));
        mt.compose(p.set(a.x, alturaDelCampo(c, a.x, a.z) - 0.3, a.z), qt, s.set(esc, esc * alto, esc));
        malla.setMatrixAt(k, mt);
        malla.setColorAt(k, colorDeCopa(e, a.r, a.r2, copa));
      });
      arboles.add(malla);
    });
  }
  grupo.add(arboles);
  return { grupo, suelo, arboles, colores: col };
}
