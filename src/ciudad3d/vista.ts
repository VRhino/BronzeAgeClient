// La vista 3D de la plaza (sustituye a la vista de trazado en 2D, que queda de minimapa; Víctor, 2026-11-02). La escena: el cielo y la luz del
// mundo 3D, el suelo pintado, los edificios hechos en código dentro de sus huellas, las murallas y los guardacantones; la cámara
// que orbita, se desplaza y se acerca; el clic que elige un edificio y su resalte; los rótulos de las obras con su cuenta atrás.
// Coordenadas de escena: x = x local del trazado, z = y local, y = altura; todo en ul (1 ul = 3 m).
import * as THREE from 'three';
import { registrarRenderer } from '../rendimiento';
import './ciudad3d.css';
import { Cielo, colorHorizonte } from '../mundo3d/cielo';
import { Calzada, montarGuardacantones } from './calzada';
import { CamaraDeCiudad } from './camara';
import { CIUDAD3D, COLOR } from './config';
import { instalarEntrada, type EntradaDeCiudad } from './entrada';
import { edificioEn, type CiudadEnVista, type ClaseCelda, type EdificioEnVista } from './estado';
import { montarEdificio } from './modelos';
import { idDeCeldaDeMuro, montarMurallas, type Blason } from './murallas';
import { svgSigilo } from '../sigilo/sigilo';
import type { Sigilo } from '../tiposDominio';
import { MallasDePiezas, mezclar, Piezas, type Pieza } from './piezas';
import { Suelo, tierraDe } from './suelo';
import { alturaDelCampo, PARAMETROS, type Campo, type Mundo, type P } from '../batalla/campo/generador';
import type { FuenteDelMundo } from '../batalla/campo/mundo';
import { colorEn, fundirSuelo, rehacerFilasDelSuelo, terrenoDelCampo } from '../batalla/vistaCampo';
import { enSerie, type PedidoDeCampo, type RespuestaDeCampo } from './aplanado';

type Punto = { x: number; y: number };

/** Una celda de muralla elegida o señalada: su recinto, su clase y cómo está. */
export interface MurallaElegida {
  recintoId: string;
  clase: ClaseCelda;
  nivel: number;
  enPie: boolean;
}

/** Lo que hay bajo el ratón: un edificio o la muralla. */
type Elegido = { edificio: string } | { muralla: MurallaElegida };

export interface OpcionesCiudad3D {
  /** El color del terreno donde está la plaza (sRGB); sin él, un llano verde. */
  sueloBase?: number;
  /** Se eligió un edificio con un clic (o nada: `null`). */
  alElegir: (id: string | null) => void;
  /** El ratón pasa por encima de un edificio (o de nada), para el rótulo flotante. */
  alPasar?: (id: string | null, evento: PointerEvent | null) => void;
  /** Se eligió la muralla (una celda de muro, puerta o torre) con un clic. Sin esto, la muralla no se elige ni se señala. */
  alElegirMuralla?: (m: MurallaElegida) => void;
  /** El ratón pasa por encima de la muralla (o deja de pasar: `null`), para el rótulo flotante. */
  alPasarMuralla?: (m: MurallaElegida | null, evento: PointerEvent | null) => void;
  /** Lo que se ve cambió: las cuatro esquinas sobre el suelo, en ul (el minimapa lo dibuja). */
  alMover?: (huella: Punto[]) => void;
  /** El texto del rótulo de un edificio en obra (su cuenta atrás); `null`, sin rótulo. */
  rotulo?: (e: EdificioEnVista) => string | null;
  /** Con el terreno de alrededor, la ciudad sobre el relieve (cada huella en su terracita) en vez de en el llano ceñido; sin decirlo,
   * `SOBRE_EL_RELIEVE`. */
  sobreElRelieve?: boolean;
  /** Pruebas de Víctor (2026-12-20), solo en el banco, para la granja en ladera. `&talud=B`: el talud de los rellanos, con el color y la luz
   * del relieve de antes. `&talud=A12`: los grupos sueltos de las afueras, en un rellano inclinado con la ladera (hasta 12°) y sus edificios
   * apoyados en él, enteros. */
  talud?: 'B' | { grados: number };
}

/** La ciudad sobre el relieve: la prueba de Víctor (2026-12-19), apagada en la partida hasta que se decida; el banco la enciende con `&relieve`. */
const SOBRE_EL_RELIEVE = false;

/** El sol, desde lo que mira la cámara. */
const SOL = new THREE.Vector3(-70, 120, 50);

export class VistaCiudad3D {
  readonly lienzo = document.createElement('canvas');
  readonly camara = new CamaraDeCiudad();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly escena = new THREE.Scene();
  private readonly sol = new THREE.DirectionalLight(0xfff0d8, 2.3);
  private readonly bruma: THREE.Fog;
  private readonly cielo = new Cielo(SOL);
  private readonly suelo: Suelo;
  private readonly calzada: Calzada;
  private readonly lejano: THREE.Mesh;
  private readonly material = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  private readonly matResalte = new THREE.MeshBasicMaterial({ color: COLOR.seleccion });
  private readonly matResalteTenue = new THREE.MeshBasicMaterial({ color: COLOR.seleccion, transparent: true, opacity: 0.5 });
  private readonly resalte = new THREE.Group();
  private readonly capaRotulos = document.createElement('div');
  private readonly rotulos = new Map<string, HTMLElement>();
  private readonly entrada: EntradaDeCiudad;
  private readonly observador: ResizeObserver;
  private readonly rayo = new THREE.Raycaster();
  private edificios: MallasDePiezas | null = null;
  private murallas: MallasDePiezas | null = null;
  private guardacantones: MallasDePiezas | null = null;
  private claves = { edificios: '', murallas: '', guardacantones: '', seleccion: '', huella: '' };
  /** Los blasones de la Facción dueña en los pendones de las puertas: un plano por pendón, un material (con la textura del sigilo) por sigilo. */
  private readonly blasones = new THREE.Group();
  private readonly planoBlason = new THREE.PlaneGeometry(1, 1);
  private readonly materialesBlason = new Map<string, THREE.MeshLambertMaterial>();
  private ciudad: CiudadEnVista | null = null;
  private seleccion: { id: string; tipo: string } | null = null;
  private base: number;
  /** Dónde está en el mundo (u): su posición en el mapa y el tamaño del mundo; sin él, el suelo no acaba. */
  private mundo: { posicion: Punto; ancho: number; alto: number } | null = null;
  /** El mundo de las batallas (`fijarTerreno`) y, con él, el terreno de alrededor: el campo, su malla (en ul), dónde acaba (ul) y su fondo. */
  private mundoDeBatalla: MundoConFuente | null = null;
  private terreno: { clave: string; campo: Campo; grupo: THREE.Group; suelo: THREE.Mesh; arboles: THREE.Group; colores: Float32Array; cota: number; borde: { x0: number; x1: number; y0: number; y1: number }; fondo: number; altura: (x: number, z: number) => number } | null = null;
  /** El terreno de alrededor que se está rehaciendo o espera (su clave), y quien lo hace fuera del hilo principal: el campo natural del sitio
   * (el último que mandó), con el mundo que ya tiene. Al salir se va con él: volver lo genera otra vez, sin parar la interfaz. */
  private terrenoPedido = '';
  private trabajador: Worker | null = null;
  private natural: { campo: Campo; sitio: P } | null = null;
  private mundoMandado: MundoConFuente | null = null;
  private destruida = false;
  private readonly aplanar = enSerie((e: PedidoDeTerreno) => this.rehacerTerreno(e));
  /** Donde acaba lo que se ve (x0, x1, y0, y1 en ul), para la niebla del terreno de alrededor (`nieblaHaciaElBorde`). */
  private readonly bordeNiebla = new THREE.Vector4();
  /** La textura del suelo ya difuminada hacia el terreno (se rehace cuando cambia el suelo). */
  private sueloDifuminado: THREE.Texture | null = null;
  /** Lo que se ve más allá del borde del mundo (`fijarMundo`). */
  private readonly orilla = new THREE.Group();
  private pasando: PointerEvent | null = null;
  private pasandoClase: 'edificio' | 'muralla' | null = null;
  private fotograma = 0;
  private antes = performance.now();
  private pausada = false;
  private primera = true;
  private readonly tiempos: Record<string, number> = {};

  constructor(private readonly contenedor: HTMLElement, private readonly o: OpcionesCiudad3D) {
    this.base = o.sueloBase ?? 0x93b26b;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.lienzo, antialias: true });
    registrarRenderer('plaza', this.renderer); // para el panel de rendimiento (F10)
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.localClippingEnabled = true; // el suelo se corta en el borde del mundo (`fijarMundo`)
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.lienzo.className = 'ciudad3d-lienzo';
    this.lienzo.tabIndex = 0;
    this.lienzo.setAttribute('aria-label', 'Tu plaza en 3D. Arrastra para moverte, con el botón derecho o Mayúsculas para girar, la rueda acerca y aleja; un clic elige un edificio.');
    contenedor.appendChild(this.lienzo);
    this.capaRotulos.className = 'ciudad3d-rotulos';
    contenedor.appendChild(this.capaRotulos);

    const horizonte = colorHorizonte();
    this.escena.background = horizonte;
    this.bruma = new THREE.Fog(horizonte, 200, 900);
    this.escena.fog = this.bruma;
    this.escena.add(this.cielo.malla);
    this.escena.add(new THREE.HemisphereLight(0xdfe9f0, 0x6b5a40, 1.35));
    this.sol.castShadow = true;
    this.sol.shadow.mapSize.set(2048, 2048);
    this.sol.shadow.bias = -0.0005;
    this.sol.shadow.normalBias = 0.04;
    this.escena.add(this.sol, this.sol.target);

    this.suelo = new Suelo(this.renderer.capabilities.getMaxAnisotropy());
    this.calzada = new Calzada(this.renderer.capabilities.getMaxAnisotropy());
    // más allá del suelo pintado, un llano del mismo color hasta la bruma
    this.lejano = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshLambertMaterial({ color: new THREE.Color().setHex(this.base, THREE.SRGBColorSpace) }));
    this.lejano.rotation.x = -Math.PI / 2;
    this.lejano.position.y = -0.03;
    this.lejano.receiveShadow = true;
    this.escena.add(this.lejano, this.suelo.malla, this.calzada.malla, this.resalte, this.blasones, this.orilla);

    this.camara.alturaEn = (x, z) => this.alturaEn(x, z);
    this.entrada = instalarEntrada(this.lienzo, this.camara, { alClicar: (e) => this.clic(e), alPasar: (e) => { this.pasando = e; if (!e) this.avisarPaso(null, null); } });
    this.observador = new ResizeObserver(() => this.ajustar());
    this.observador.observe(contenedor);
    this.ajustar();
    this.fotograma = requestAnimationFrame((t) => this.bucle(t));
  }

  /** Lo que se dibuja ahora. */
  ciudadActual(): CiudadEnVista | null {
    return this.ciudad;
  }

  /** La ciudad que se dibuja. Solo se rehace lo que cambió (los edificios, la muralla, los guardacantones, el suelo). */
  fijar(c: CiudadEnVista | null): void {
    this.ciudad = c;
    if (!c) return;
    const t0 = performance.now();
    if (this.primera) { this.camara.ajustar(c.radio, c.extension, true, c.nucleo); this.primera = false; }
    else this.camara.ajustar(c.radio, c.extension, false);
    const paso = (a: number | null): number => (a === null ? -1 : Math.floor(a / CIUDAD3D.pasoObra));
    const ce = c.edificios.map((e) => `${e.id}:${e.tipo}:${e.estado}:${e.x},${e.y},${e.ancho},${e.alto}:${e.estilo}:${e.epoca ?? 1}:${e.danado}:${e.mejora}:${paso(e.estado === 'en_construccion' ? e.avance : null)}:${e.buey ? 'b' : ''}${e.cultivo ?? ''}:${e.receta ?? ''}`).join('|');
    if (ce !== this.claves.edificios) {
      this.claves.edificios = ce;
      const p = new Piezas();
      for (const e of c.edificios) montarEdificio(p, e);
      this.edificios = this.cambiar(this.edificios, p);
    }
    const cm = `${c.sigilo ? JSON.stringify(c.sigilo) : '-'}#` + c.recintos.map((r) => `${r.id}:${r.cerrado}:${r.mejorandoA}:${r.epoca ?? 1}:${r.celdas.map((k) => `${k.x},${k.y},${k.clase[0]}${k.enPie ? k.nivel : 0}`).join(';')}`).join('|');
    if (cm !== this.claves.murallas) {
      this.claves.murallas = cm;
      const p = new Piezas();
      const blasones = montarMurallas(p, c.recintos, c.sigilo);
      this.murallas = this.cambiar(this.murallas, p);
      this.ponerBlasones(blasones, c.sigilo);
    }
    const cg = `${c.id}:${c.nivel}:${cm.length}:${ce.length}:${c.red.length}:${this.terreno ? 't' : ''}`;
    if (cg !== this.claves.guardacantones) {
      this.claves.guardacantones = cg;
      const p = new Piezas();
      montarGuardacantones(p, c);
      this.guardacantones = this.cambiar(this.guardacantones, p);
    }
    this.suelo.actualizar(c, this.base);
    this.calzada.actualizar(c);
    this.ponerTerreno();
    if (this.terreno) { this.alzar(this.suelo.malla); this.alzar(this.calzada.malla); }
    this.difuminarSuelo();
    this.cortarEnElBorde();
    this.claves.seleccion = '';
    this.medir('fijar', t0);
  }

  /** Pone los blasones de los pendones (planos con la textura del sigilo, por la cara de fuera); sin sigilo, ninguno. */
  private ponerBlasones(blasones: readonly Blason[], sigilo: Sigilo | undefined): void {
    this.blasones.clear();
    if (!sigilo || !blasones.length) return;
    const material = this.materialDeBlason(sigilo);
    for (const b of blasones) {
      const m = new THREE.Mesh(this.planoBlason, material);
      m.position.set(b.x, b.y, b.z);
      m.scale.set(b.ancho, b.alto, 1);
      m.rotation.y = Math.atan2(b.nx, b.nz);
      this.blasones.add(m);
    }
  }

  /**
   * El material del blasón de un sigilo (uno por sigilo, para todos sus pendones): la textura del SVG del sigilo, transparente fuera del
   * escudo, solo por delante y adelantado para no parpadear contra el paño. Hasta que carga la imagen no se ve; al llegar, aparece sin rehacer nada.
   */
  private materialDeBlason(sigilo: Sigilo): THREE.MeshLambertMaterial {
    const clave = JSON.stringify(sigilo);
    let m = this.materialesBlason.get(clave);
    if (m) return m;
    const textura = new THREE.Texture();
    textura.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshLambertMaterial({ map: textura, transparent: true, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    material.visible = false;
    const img = new Image();
    img.onload = () => {
      textura.image = img;
      textura.needsUpdate = true;
      material.visible = true;
    };
    // un SVG suelto pide su espacio de nombres (como en `sigilo/lienzo.ts`)
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgSigilo(sigilo, 160).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
    this.materialesBlason.set(clave, (m = material));
    return m;
  }

  /** El color del terreno de la plaza (cuando llega el mapa). */
  fijarSuelo(base: number): void {
    if (this.terreno || base === this.base) return; // con el terreno de alrededor, el color de su sitio (`ponerTerreno`)
    this.base = base;
    (this.lejano.material as THREE.MeshLambertMaterial).color.setHex(base, THREE.SRGBColorSpace);
    if (this.ciudad) this.suelo.actualizar(this.ciudad, base);
  }

  /** Dónde está en el mundo, para que el suelo acabe en su borde: la posición en el mapa (u) y el tamaño del mundo (u). */
  fijarMundo(posicion: Punto, ancho: number, alto: number): void {
    this.mundo = { posicion, ancho, alto };
    this.cortarEnElBorde();
  }

  /** El mundo de las batallas (`batalla/campo/mundo.ts`): con él, alrededor, el terreno de verdad en vez del llano (Víctor, 2026-12-19). */
  fijarTerreno(m: MundoConFuente): void {
    if (m === this.mundoDeBatalla) return;
    this.mundoDeBatalla = m;
    this.fijar(this.ciudad);
  }

  /**
   * El terreno de alrededor: el campo de una batalla de 600 en la posición del asentamiento (el recorte de su ticket, 600 m jugables y el
   * anillo de 700: solo su suelo, su agua, sus árboles y la bajada a los vados), a la escala de las batallas de pueblo (`CIUDAD3D.metrosPorUl`
   * m por ul), y sin árboles encima ni al lado de lo construido. Si lo construido no cabe holgado en el de 600, el de 1000 (Víctor, 2026-12-19).
   * Llano solo donde hay algo (`rellanos`, `aplanarHuellas`): el núcleo en un rellano y cada grupo suelto de las afueras (una granja) en el
   * suyo, a la altura del terreno (`alturaEn`); entre ellos, el relieve. Se corta con la bruma donde acaba
   * (`cortarEnElBorde`). Se rehace al cambiar lo construido, sin parar lo demás (`rehacerTerreno`): crece con la plaza.
   */
  private ponerTerreno(): void {
    const m = this.mundo, c = this.ciudad, w = this.mundoDeBatalla;
    if (!m || !c || !w) return;
    // un rellano por grupo; sobre el relieve, el núcleo (el primero), en una terracita por huella (sin las calles, que siguen el relieve
    // suavizado), y los grupos sueltos de las afueras (una granja), enteros en su rellano como en el llano ceñido
    // la clave, de lo construido sin agrupar: agruparlo (`rellanos`, n²) solo si cambió; main.ts llama a `fijar` en cada refresco
    const relieve = this.o.sobreElRelieve ?? SOBRE_EL_RELIEVE, huellas = huellasDe(c);
    const clave = `${m.posicion.x},${m.posicion.y},${huellas.map((q) => `${q.x},${q.y},${q.ancho},${q.alto}`).join(';')}`;
    if (clave === this.terreno?.clave || clave === this.terrenoPedido) return;
    const grupos = rellanos(huellas, 2 * (MARGEN + TALUD) * c.celda);
    if (relieve) grupos[0] = grupos[0]!.filter((q) => !c.calles.includes(q as never));
    this.terrenoPedido = clave;
    this.aplanar({ clave, w, posicion: m.posicion, grupos, relieve });
  }

  /** Rehace el terreno de alrededor (`ponerTerreno`), después del fotograma en que se pidió: el campo natural, si cambia el sitio (en el hilo
   * principal); el aplanado de lo construido, fuera (`aplanado.worker.ts`); y, con el mismo campo, solo las filas de su malla que cambian, sin
   * rehacer la malla, sus materiales ni sus árboles. Lo construido se ve ya, a la altura del terreno de antes, y se asienta al acabar. */
  private async rehacerTerreno(e: PedidoDeTerreno): Promise<void> {
    await new Promise((listo) => setTimeout(listo, 0));
    const c = this.ciudad;
    if (this.destruida || !c || e.clave === this.terreno?.clave) return;
    const k = CIUDAD3D.metrosPorUl, cajas = e.grupos.map((g) => g.map((q) => ({ x0: q.x * k, y0: q.y * k, x1: (q.x + q.ancho) * k, y1: (q.y + q.alto) * k })));
    let R = 0;
    for (const q of cajas.flat()) R = Math.max(R, Math.hypot(Math.max(-q.x0, q.x1), Math.max(-q.y0, q.y1)));
    const margen = MARGEN * c.celda * k, r = await this.terrenoFuera({
      mundo: e.w === this.mundoMandado ? undefined : e.w.fuente, punto: e.posicion, radio: R, grupos: cajas, margen,
      talud: TALUD * c.celda * k, relieve: e.relieve, inclinado: typeof this.o.talud === 'object' ? Math.tan((this.o.talud.grados * Math.PI) / 180) : undefined,
    });
    this.mundoMandado = e.w;
    if (this.destruida) return;
    if (r.campo) this.natural = { campo: r.campo, sitio: r.sitio };
    const { campo, sitio } = this.natural!;
    let t0 = performance.now();
    // sin árboles a menos de dos celdas de lo construido y de los caminos
    const huellas = [...c.edificios, ...c.calles, ...c.caminos, ...c.recintos.flatMap((q) => q.celdas.map((x) => ({ x: x.x - c.celda / 2, y: x.y - c.celda / 2, ancho: c.celda, alto: c.celda })))];
    const H = 2 * c.celda, encima = (x: number, z: number) => {
      const u = (x - sitio.x) / k, v = (z - sitio.y) / k;
      return huellas.some((q) => u > q.x - H && u < q.x + q.ancho + H && v > q.y - H && v < q.y + q.alto + H);
    };
    const natural = this.o.talud === 'B' ? (r.natural ?? undefined) : undefined, enCampo = cajas.flat().map((q) => ({ x0: sitio.x + q.x0, y0: sitio.y + q.y0, x1: sitio.x + q.x1, y1: sitio.y + q.y1 }));
    const tierra = () => mezclar(this.base, tierraDe(c.nivel).color, tierraDe(c.nivel).alfa), n = campo.nAlturas, t = this.terreno;
    if (t?.campo === campo) {
      // el mismo campo: solo las filas que cambian, y unas cuantas más (el color va por la pendiente de alrededor y la tierra se emborrona)
      let j0 = n, j1 = -1;
      for (let q = 0; q < n * n; q++) if (campo.alturas[q] !== r.alturas[q]) { j0 = Math.min(j0, Math.floor(q / n)); j1 = Math.floor(q / n); }
      campo.alturas.set(r.alturas);
      if (j1 >= 0) {
        // a trozos de FILAS filas, un trozo por fotograma: ninguno para la interfaz más de unos 30 ms (1 ms por fila en Lámpsaco)
        const mas = Math.ceil((2 * margen) / campo.pasoAlturas) + 3, a = Math.max(0, j0 - mas), b = Math.min(n - 1, j1 + mas);
        const tinte = e.relieve ? tierraBajo(campo, t.colores, tierra(), enCampo, margen) : null;
        asentarArboles(t.arboles, campo, encima, a, b);
        this.medir('terreno', t0);
        if (!(await this.aTrozos(a, b, (f, h) => { rehacerFilasDelSuelo(t.suelo, campo, 1, f, h, natural); tinte?.(f, h); }))) return;
        t0 = performance.now();
      }
    } else {
      // otro campo: la malla entera, pintada a trozos (como arriba) antes de ponerla; hasta entonces sigue la de antes, o el llano
      campo.alturas.set(r.alturas);
      const { grupo, suelo, arboles, colores } = terrenoDelCampo(campo, 1, new THREE.MeshLambertMaterial({ vertexColors: true }), encima, natural, false);
      this.medir('terreno', t0);
      if (!(await this.aTrozos(0, n - 1, (f, h) => rehacerFilasDelSuelo(suelo, campo, 1, f, h, natural)))) return liberar(grupo);
      this.base = colorEn(campo, colores, sitio); // el suelo pintado, del color del terreno en su centro, como la aldea en la batalla
      if (e.relieve && !(await this.aTrozos(0, n - 1, tierraBajo(campo, colores, tierra(), enCampo, margen)))) return liberar(grupo);
      t0 = performance.now();
      if (t) { this.escena.remove(t.grupo); liberar(t.grupo); }
      grupo.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) o.receiveShadow = true; });
      grupo.scale.setScalar(1 / k);
      grupo.traverse((o) => { if (o instanceof THREE.Mesh) nieblaHaciaElBorde(o.material as THREE.Material, this.bordeNiebla); });
      this.escena.add(grupo);
      const medio = campo.lado / 2, este = { clave: '', campo, grupo, suelo, arboles, colores, cota: 0, borde: { x0: (-medio - sitio.x) / k, x1: (medio - sitio.x) / k, y0: (-medio - sitio.y) / k, y1: (medio - sitio.y) / k }, fondo: 0,
        altura: (x: number, z: number) => (alturaDelCampo(campo, sitio.x + x * k, sitio.y + z * k) - este.cota) / k };
      this.terreno = este;
      this.lejano.visible = false;
      this.sueloDifuminado = null;
    }
    // el campo va en metros desde su centro; el asentamiento, en ul desde el suyo (a la cota de su núcleo), un pelo por encima del campo
    const este = this.terreno!, cota = Number.isNaN(r.cota) ? alturaDelCampo(campo, sitio.x, sitio.y) : r.cota;
    let fondo = Infinity;
    for (const h of campo.alturas) fondo = Math.min(fondo, h);
    Object.assign(este, { clave: e.clave, cota, fondo: (fondo - cota) / k - 1 });
    este.grupo.position.set(-sitio.x / k, -cota / k - 0.05, -sitio.y / k);
    this.claves.edificios = this.claves.murallas = this.claves.guardacantones = ''; // se rehacen a la altura del terreno
    this.medir('terreno', t0);
    this.fijar(this.ciudad);
  }

  /** `hacer(f, h)` en las filas a..b del terreno, a trozos de FILAS filas, uno por fotograma; false si la vista se cerró entre medias. */
  private async aTrozos(a: number, b: number, hacer: (f: number, h: number) => void): Promise<boolean> {
    for (let f = a; f <= b; f += FILAS) {
      await new Promise((listo) => requestAnimationFrame(listo));
      if (this.destruida) return false;
      const t0 = performance.now();
      hacer(f, Math.min(b, f + FILAS - 1));
      this.medir('terreno-trozo', t0);
    }
    return true;
  }

  /** El campo natural y el aplanado de `aplanado.ts`, en su worker: uno a la vez (`enSerie`). */
  private terrenoFuera(e: PedidoDeCampo): Promise<RespuestaDeCampo> {
    const w = (this.trabajador ??= new Worker(new URL('./aplanado.worker.ts', import.meta.url), { type: 'module' }));
    return new Promise((listo, mal) => {
      w.onmessage = (m: MessageEvent<RespuestaDeCampo>) => listo(m.data);
      w.onerror = mal;
      w.postMessage(e);
    });
  }

  /** Con el terreno de alrededor, del suelo pintado solo queda lo de los rellanos (lo construido y una celda más), fundido con el terreno en
   * su borde, como el de la aldea en la batalla. */
  private difuminarSuelo(): void {
    const c = this.ciudad, mat = this.suelo.malla.material as THREE.MeshLambertMaterial;
    if (!this.terreno || !c || !mat.map || mat.map === this.sueloDifuminado) return;
    const medio = this.suelo.medio, M = MARGEN * c.celda;
    fundirSuelo(mat, (g, L) => {
      const s = L / (2 * medio), mascara = document.createElement('canvas');
      mascara.width = mascara.height = L;
      const gm = mascara.getContext('2d')!;
      gm.filter = `blur(${(M * s) / 2}px)`;
      gm.fillStyle = '#000';
      for (const q of huellasDe(c)) gm.fillRect((q.x - M / 2 + medio) * s, (q.y - M / 2 + medio) * s, (q.ancho + M) * s, (q.alto + M) * s);
      g.drawImage(mascara, 0, 0);
    });
    this.sueloDifuminado = mat.map;
  }

  /** La altura del terreno de alrededor en (x, z) ul, desde la del centro (0 sin terreno). */
  private alturaEn(x: number, z: number): number {
    return this.terreno?.altura(x, z) ?? 0;
  }

  /** Lleva al terreno de alrededor una malla del suelo (la pintada, las calzadas), vértice a vértice: los caminos de fuera siguen sus cuestas. */
  private alzar(m: THREE.Mesh): void {
    const g = m.geometry, clave = `${this.terreno?.clave}:${m.scale.x}`;
    if (g.userData.alzada === clave) return;
    const p = g.getAttribute('position') as THREE.BufferAttribute, llano = (g.userData.llano ??= Float32Array.from(p.array as Float32Array)) as Float32Array;
    m.updateMatrix();
    const M = m.matrix, I = M.clone().invert(), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromArray(llano, i * 3).applyMatrix4(M);
      v.y += this.alturaEn(v.x, v.z);
      v.applyMatrix4(I);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    p.needsUpdate = true;
    g.computeBoundingSphere();
    g.userData.alzada = clave;
  }

  /** Las piezas a la altura del terreno de alrededor: las de un edificio, todas a la de su centro (en su llano); las demás, a la de su sitio. */
  private alzadas(lista: readonly Pieza[]): readonly Pieza[] {
    if (!this.terreno || !this.ciudad) return lista;
    const c = this.ciudad, centros = new Map(c.edificios.map((e) => [e.id, this.alturaEn(e.x + e.ancho / 2, e.y + e.alto / 2)]));
    for (const r of c.recintos) r.celdas.forEach((q, k) => centros.set(idDeCeldaDeMuro(r.id, k), this.alturaEn(q.x, q.y)));
    // con `talud` A, un edificio en un rellano inclinado, apoyado en él entero (sin zócalo)
    const laderas = new Map<string, { x: number; y: number; z: number; gx: number; gz: number }>();
    if (typeof this.o.talud === 'object') for (const e of c.edificios) {
      const x = e.x + e.ancho / 2, z = e.y + e.alto / 2, gx = (this.alturaEn(x + 1, z) - this.alturaEn(x - 1, z)) / 2, gz = (this.alturaEn(x, z + 1) - this.alturaEn(x, z - 1)) / 2;
      if (Math.hypot(gx, gz) > 0.005) laderas.set(e.id, { x, y: centros.get(e.id)!, z, gx, gz });
    }
    return lista.map((p) => {
      const h = (p.de ? centros.get(p.de) : undefined) ?? this.alturaEn(p.x, p.z), l = p.de ? laderas.get(p.de) : undefined;
      if (l) return { ...p, y: p.y + h, ladera: l };
      // el zócalo: las cajas de un edificio o de la muralla que arrancan del suelo bajan ZOCALO más, por si al lado el suelo está más bajo
      return p.de && p.forma === 'caja' && p.y === 0 ? { ...p, y: h - ZOCALO, alto: p.alto + ZOCALO } : { ...p, y: p.y + h };
    });
  }

  /** Corta el suelo (el pintado, el llano lejano y las calzadas) y las piezas (edificios, muralla, árboles) donde acaba el mundo; más allá, el color
   * del horizonte, y la bruma que se espesa hacia el borde (Víctor, 2026-12-19). La cámara no mira más allá del borde. */
  private claveBorde = '';
  private cortarEnElBorde(): void {
    const m = this.mundo, c = this.ciudad;
    if (!m || !c || !(c.radio > 0)) return;
    const t = this.terreno, clave = `${m.posicion.x},${m.posicion.y},${m.ancho},${m.alto},${t?.clave}`;
    if (clave === this.claveBorde) return; // main.ts llama a fijarMundo y a fijar en cada repintado
    this.claveBorde = clave;
    // shortcut: los blasones (materialesBlason) y el resalte no se recortan en el borde; a mejorar si una plaza puede quedar pegada al borde.
    // u del mapa por ul de la plaza: la escala de las batallas de pueblo, la del terreno de alrededor. Donde acaba el terreno, también.
    const k = CIUDAD3D.metrosPorUl / PARAMETROS.escala_campo;
    let x0 = -m.posicion.x / k, x1 = (m.ancho - m.posicion.x) / k, y0 = -m.posicion.y / k, y1 = (m.alto - m.posicion.y) / k;
    if (t) [x0, x1, y0, y1] = [Math.max(x0, t.borde.x0), Math.min(x1, t.borde.x1), Math.max(y0, t.borde.y0), Math.min(y1, t.borde.y1)];
    const planos = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -x0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), x1), new THREE.Plane(new THREE.Vector3(0, 0, 1), -y0), new THREE.Plane(new THREE.Vector3(0, 0, -1), y1)];
    const delTerreno: THREE.Material[] = [];
    t?.grupo.traverse((o) => { if (o instanceof THREE.Mesh) delTerreno.push(o.material as THREE.Material); });
    for (const mat of [this.lejano.material as THREE.Material, this.suelo.malla.material as THREE.Material, this.calzada.malla.material as THREE.Material, this.material, ...delTerreno]) {
      if (!mat.clippingPlanes) mat.needsUpdate = true; // el sombreador cambia al llevar planos
      mat.clippingPlanes = planos;
    }
    this.camara.acotar({ x0, x1, y0, y1 });
    this.bordeNiebla.set(x0, x1, y0, y1);
    for (const o of [...this.orilla.children] as THREE.Mesh[]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    this.orilla.clear();
    const h = colorHorizonte();
    const vacio = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), new THREE.MeshBasicMaterial({ color: h, fog: false }));
    vacio.rotation.x = -Math.PI / 2;
    vacio.position.y = t ? t.fondo : -0.06; // bajo lo más hondo del terreno
    this.orilla.add(vacio);
    if (t) return; // con el terreno de alrededor, la niebla va en sus materiales (`nieblaHaciaElBorde`): las cortinas lo rayarían en bandas
    // la bruma: cortinas que suben del suelo y se desvanecen, una cada 4 ul en los últimos 96 ul de cada lado que caiga a la vista (hasta 6000 ul)
    const bruma = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { uColor: { value: h } },
      vertexShader: 'varying float vY; void main() { vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uColor; varying float vY; void main() { gl_FragColor = vec4(uColor, 0.08 * pow(1.0 - vY, 1.5)); \n#include <colorspace_fragment>\n }',
    });
    const L = 6000, alto = 50;
    for (let d = 0; d <= BRUMA; d += 4) {
      const lados = [
        { a: x0 + d, b: [Math.max(y0, -L), Math.min(y1, L)], eje: 'x' },
        { a: x1 - d, b: [Math.max(y0, -L), Math.min(y1, L)], eje: 'x' },
        { a: y0 + d, b: [Math.max(x0, -L), Math.min(x1, L)], eje: 'z' },
        { a: y1 - d, b: [Math.max(x0, -L), Math.min(x1, L)], eje: 'z' },
      ] as const;
      for (const s of lados) {
        const largo = s.b[1] - s.b[0], medio = (s.b[0] + s.b[1]) / 2;
        if (Math.abs(s.a) > L || !(largo > 0)) continue;
        const p = new THREE.Mesh(new THREE.PlaneGeometry(largo, alto), bruma);
        p.position.set(s.eje === 'x' ? s.a : medio, alto / 2, s.eje === 'x' ? medio : s.a);
        if (s.eje === 'x') p.rotation.y = Math.PI / 2;
        this.orilla.add(p);
      }
    }
  }

  /** El edificio elegido (resaltado fuerte) y los demás de su tipo (resaltado tenue). */
  seleccionar(s: { id: string; tipo: string } | null): void {
    this.seleccion = s;
  }

  /** Mira a un punto de la plaza (ul), p. ej. desde el minimapa. */
  centrar(p: Punto): void {
    this.camara.centrar(p);
  }

  /** Mira a un edificio y se acerca a él. */
  enfocar(id: string): void {
    const e = this.ciudad?.edificios.find((x) => x.id === id);
    if (!e) return;
    this.camara.centrar({ x: e.x + e.ancho / 2, y: e.y + e.alto / 2 });
    if (this.camara.distancia > 40) this.camara.acercar(40 / this.camara.distancia);
  }

  pausar(si: boolean): void {
    this.pausada = si;
  }

  /** Cuántas piezas hay puestas (para el banco). */
  cuentas(): { edificios: number; murallas: number; guardacantones: number } {
    return { edificios: this.edificios?.cuantas ?? 0, murallas: this.murallas?.cuantas ?? 0, guardacantones: this.guardacantones?.cuantas ?? 0 };
  }

  /** Lo que tarda cada parte (ms, media móvil). */
  rendimiento(): Record<string, number> {
    return Object.fromEntries(Object.entries(this.tiempos).map(([k, v]) => [k, Math.round(v * 100) / 100]));
  }

  private medir(parte: string, desde: number): number {
    const ahora = performance.now();
    this.tiempos[parte] = (this.tiempos[parte] ?? ahora - desde) * 0.9 + (ahora - desde) * 0.1;
    return ahora;
  }

  private cambiar(antes: MallasDePiezas | null, p: Piezas): MallasDePiezas {
    if (antes) { this.escena.remove(antes.grupo); antes.destruir(); }
    const m = new MallasDePiezas(this.alzadas(p.lista), this.material);
    this.escena.add(m.grupo);
    return m;
  }

  private ajustar(): void {
    const w = this.contenedor.clientWidth, h = this.contenedor.clientHeight;
    if (w && h) this.renderer.setSize(w, h, false);
  }

  /** El rayo de la cámara por un punto de la pantalla. */
  private apuntar(e: { clientX: number; clientY: number }): void {
    const r = this.lienzo.getBoundingClientRect();
    this.rayo.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camara.camara);
  }

  /** El edificio bajo un punto de la pantalla: el de la pieza que toca el rayo o, si no toca ninguna, el de la huella donde el rayo da en el suelo. */
  edificioBajo(e: { clientX: number; clientY: number }): string | null {
    const x = this.elegidoBajo(e);
    return x && 'edificio' in x ? x.edificio : null;
  }

  /**
   * Lo que hay bajo un punto de la pantalla: la pieza más cercana que toca el rayo (de un edificio o, si se puede elegir, de la muralla) o, si no
   * toca ninguna, lo que hay donde el rayo da en el suelo (la huella de un edificio o una celda de la muralla).
   */
  private elegidoBajo(e: { clientX: number; clientY: number }): Elegido | null {
    const c = this.ciudad;
    if (!c) return null;
    this.apuntar(e);
    const conMuralla = Boolean(this.o.alElegirMuralla), murallas = conMuralla ? this.murallas : null;
    const mallas = [...(this.edificios?.grupo.children ?? []), ...(murallas?.grupo.children ?? [])];
    for (const h of this.rayo.intersectObjects(mallas, false)) {
      const id = this.edificios?.idDe(h.object, h.instanceId);
      if (id) return { edificio: id };
      const m = this.murallaDeId(murallas?.idDe(h.object, h.instanceId));
      if (m) return { muralla: m };
    }
    const p = new THREE.Vector3();
    // donde el rayo da en el suelo: en el plano a la altura del terreno donde dio la vez anterior (tres veces bastan con estas cuestas)
    const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    for (let i = 0; i < 3; i++) {
      if (!this.rayo.ray.intersectPlane(plano, p)) return null;
      plano.constant = -this.alturaEn(p.x, p.z);
    }
    const ed = edificioEn(c, { x: p.x, y: p.z });
    if (ed) return { edificio: ed.id };
    if (!conMuralla) return null;
    const T = c.celda / 2;
    for (const r of c.recintos) {
      const k = r.celdas.findIndex((q) => Math.abs(q.x - p.x) <= T && Math.abs(q.y - p.z) <= T);
      if (k >= 0) return { muralla: this.murallaDeId(idDeCeldaDeMuro(r.id, k))! };
    }
    return null;
  }

  /** La celda de muralla de un id de sus piezas (`idDeCeldaDeMuro`). */
  private murallaDeId(id: string | undefined): MurallaElegida | null {
    if (!id || !this.ciudad) return null;
    const i = id.lastIndexOf('#'), r = this.ciudad.recintos.find((x) => x.id === id.slice(0, i)), q = r?.celdas[Number(id.slice(i + 1))];
    return r && q ? { recintoId: r.id, clase: q.clase, nivel: q.nivel, enPie: q.enPie } : null;
  }

  private clic(e: PointerEvent): void {
    const x = this.elegidoBajo(e);
    if (x && 'muralla' in x) { this.o.alElegir(null); this.o.alElegirMuralla?.(x.muralla); return; }
    this.o.alElegir(x?.edificio ?? null);
  }

  private avisarPaso(x: Elegido | null, e: PointerEvent | null): void {
    const clase = !x ? null : 'edificio' in x ? 'edificio' : 'muralla';
    if (clase === null && this.pasandoClase === null) return;
    // primero se apaga lo que se dejó (el rótulo es el mismo), luego se avisa de lo de ahora (en cada fotograma, que el rótulo sigue al ratón)
    if (this.pasandoClase === 'edificio' && clase !== 'edificio') this.o.alPasar?.(null, null);
    if (this.pasandoClase === 'muralla' && clase !== 'muralla') this.o.alPasarMuralla?.(null, null);
    this.pasandoClase = clase;
    if (x && 'edificio' in x) this.o.alPasar?.(x.edificio, e);
    else if (x) this.o.alPasarMuralla?.(x.muralla, e);
    this.lienzo.style.cursor = x ? 'pointer' : '';
  }

  /** El marco del resalte alrededor de una huella. */
  private marco(e: EdificioEnVista, mat: THREE.Material, grueso: number): void {
    const m = 0.15, x0 = e.x - m, x1 = e.x + e.ancho + m, z0 = e.y - m, z1 = e.y + e.alto + m, y = 0.07 + this.alturaEn(e.x + e.ancho / 2, e.y + e.alto / 2);
    const caja = (cx: number, cz: number, w: number, d: number): void => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mat);
      b.position.set(cx, y, cz);
      this.resalte.add(b);
    };
    caja((x0 + x1) / 2, z0, x1 - x0 + grueso, grueso);
    caja((x0 + x1) / 2, z1, x1 - x0 + grueso, grueso);
    caja(x0, (z0 + z1) / 2, grueso, z1 - z0);
    caja(x1, (z0 + z1) / 2, grueso, z1 - z0);
  }

  private ponerResalte(): void {
    const s = this.seleccion, c = this.ciudad;
    const clave = s && c ? `${s.id}:${s.tipo}:${this.claves.edificios.length}` : '';
    if (clave === this.claves.seleccion) return;
    this.claves.seleccion = clave;
    for (const b of [...this.resalte.children]) { (b as THREE.Mesh).geometry.dispose(); this.resalte.remove(b); }
    if (!s || !c) return;
    for (const e of c.edificios) {
      if (e.tipo !== s.tipo) continue;
      if (e.id === s.id) this.marco(e, this.matResalte, 0.22);
      else this.marco(e, this.matResalteTenue, 0.1);
    }
  }

  /** Las cuentas atrás de las obras, encima de cada una. */
  private ponerRotulos(w: number, h: number): void {
    const c = this.ciudad, usados = new Set<string>(), v = new THREE.Vector3();
    if (c && this.o.rotulo && this.camara.distancia < 160) {
      for (const e of c.edificios) {
        if (e.estado !== 'en_construccion' && !e.mejora) continue;
        const texto = this.o.rotulo(e);
        if (!texto) continue;
        v.set(e.x + e.ancho / 2, 2.6 + this.alturaEn(e.x + e.ancho / 2, e.y + e.alto / 2), e.y + e.alto / 2).project(this.camara.camara);
        if (v.z > 1 || v.x < -1.05 || v.x > 1.05 || v.y < -1.05 || v.y > 1.05) continue;
        usados.add(e.id);
        let el = this.rotulos.get(e.id);
        if (!el) {
          el = document.createElement('span');
          el.className = 'ciudad3d-rotulo';
          this.capaRotulos.appendChild(el);
          this.rotulos.set(e.id, el);
        }
        if (el.textContent !== texto) el.textContent = texto;
        el.style.left = `${(((v.x + 1) / 2) * w).toFixed(1)}px`;
        el.style.top = `${(((1 - v.y) / 2) * h).toFixed(1)}px`;
      }
    }
    for (const [id, el] of this.rotulos) if (!usados.has(id)) { el.remove(); this.rotulos.delete(id); }
  }

  private bucle(ahora: number): void {
    this.fotograma = requestAnimationFrame((t) => this.bucle(t));
    const dt = Math.min(0.1, (ahora - this.antes) / 1000);
    this.antes = ahora;
    if (this.pausada) return;
    let t = performance.now();
    const inicio = t;
    const w = this.lienzo.clientWidth || 1, h = this.lienzo.clientHeight || 1;
    this.entrada.teclas(dt);
    this.camara.colocar(w / h, dt);
    const d = this.camara.distancia, f = this.camara.foco;
    this.bruma.near = d * 2.5 + 80;
    this.bruma.far = d * 9 + 400;
    // la sombra sigue a lo que se mira y cubre lo que se ve
    const r = Math.min(260, Math.max(25, d * 1.4));
    this.sol.position.set(f.x + SOL.x, SOL.y, f.y + SOL.z);
    this.sol.target.position.set(f.x, 0, f.y);
    const sc = this.sol.shadow.camera;
    if (sc.right !== r) { sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 500; sc.updateProjectionMatrix(); }
    t = this.medir('camara', t);
    if (this.pasando) {
      const e = this.pasando;
      this.pasando = null;
      this.avisarPaso(this.elegidoBajo(e), e);
    }
    this.ponerResalte();
    this.ponerRotulos(w, h);
    if (this.o.alMover && this.ciudad) {
      const hu = this.camara.huella(this.ciudad.extension * 2 + 60);
      const clave = hu.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(';');
      if (clave !== this.claves.huella) { this.claves.huella = clave; this.o.alMover(hu); }
    }
    t = this.medir('marcas', t);
    this.cielo.actualizar(this.camara.camara, ahora);
    this.renderer.render(this.escena, this.camara.camara);
    this.medir('render', t);
    this.medir('total', inicio);
  }

  destruir(): void {
    this.destruida = true;
    this.trabajador?.terminate();
    cancelAnimationFrame(this.fotograma);
    this.observador.disconnect();
    this.entrada.destruir();
    for (const m of [this.edificios, this.murallas, this.guardacantones]) m?.destruir();
    this.blasones.clear();
    this.planoBlason.dispose();
    for (const m of this.materialesBlason.values()) { m.map?.dispose(); m.dispose(); }
    for (const b of this.resalte.children) (b as THREE.Mesh).geometry.dispose();
    this.suelo.destruir();
    this.calzada.destruir();
    this.lejano.geometry.dispose();
    (this.lejano.material as THREE.Material).dispose();
    if (this.terreno) liberar(this.terreno.grupo);
    for (const o of this.orilla.children as THREE.Mesh[]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    this.material.dispose();
    this.matResalte.dispose();
    this.matResalteTenue.dispose();
    this.cielo.destruir();
    this.renderer.dispose();
    this.capaRotulos.remove();
    this.lienzo.remove();
  }
}

/** Lo que se aplana bajo lo construido, en celdas: una de margen alrededor de cada huella y cuatro de talud de vuelta al relieve. */
const MARGEN = 1, TALUD = 4;

/** Sobre el relieve, junto a lo construido (las terrazas del núcleo, el talud de una granja) las cuestas van del color de la tierra pisada
 * (`base`, la de las calles), no de roca: tanto más cuanto más cerca de las `cajas` (m del campo; se apaga suave en dos `margen` m, sin forma
 * de caja) y cuanto más empinado (desde la pendiente a la que el terreno empieza a pasar a roca); lo llano y las laderas de fuera se quedan
 * con su color. Lo da por filas de las alturas (`desde`..`hasta`; sin decirlas, todas), para pintarlas a trozos. */
function tierraBajo(campo: Campo, colores: Float32Array, base: number, cajas: readonly { x0: number; y0: number; x1: number; y1: number }[], margen: number): (desde?: number, hasta?: number) => void {
  const n = campo.nAlturas, p = campo.pasoAlturas, L = campo.lado / 2, b = new THREE.Color(base), A = campo.alturas;
  const i = (x: number) => Math.min(n - 1, Math.max(0, x)), r = Math.max(1, Math.round(margen / p));
  // lo cerca: 1 bajo las cajas y una media celda más, emborronado dos veces en un margen (tablas de sumas)
  let cerca = new Float32Array(n * n);
  for (const q of cajas) {
    for (let j = i(Math.ceil((q.y0 - margen / 2 + L) / p)); j <= i(Math.floor((q.y1 + margen / 2 + L) / p)); j++) {
      for (let h = i(Math.ceil((q.x0 - margen / 2 + L) / p)); h <= i(Math.floor((q.x1 + margen / 2 + L) / p)); h++) cerca[j * n + h] = 1;
    }
  }
  for (let pasada = 0; pasada < 2; pasada++) {
    const I = new Float64Array((n + 1) * (n + 1)), nueva = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let h = 0; h < n; h++) I[(j + 1) * (n + 1) + h + 1] = cerca[j * n + h]! + I[j * (n + 1) + h + 1]! + I[(j + 1) * (n + 1) + h]! - I[j * (n + 1) + h]!;
    for (let j = 0; j < n; j++) for (let h = 0; h < n; h++) {
      const j0 = i(j - r), j1 = i(j + r) + 1, h0 = i(h - r), h1 = i(h + r) + 1;
      nueva[j * n + h] = (I[j1 * (n + 1) + h1]! - I[j0 * (n + 1) + h1]! - I[j1 * (n + 1) + h0]! + I[j0 * (n + 1) + h0]!) / ((j1 - j0) * (h1 - h0));
    }
    cerca = nueva;
  }
  return (desde = 0, hasta = n - 1) => {
    for (let k = desde * n; k < (hasta + 1) * n; k++) {
      if (cerca[k]! < 0.01 || !Number.isNaN(campo.lamina[k]!)) continue;
      const j = Math.floor(k / n), h = k % n, pendiente = Math.hypot(A[j * n + i(h + 1)]! - A[j * n + i(h - 1)]!, A[i(j + 1) * n + h]! - A[i(j - 1) * n + h]!) / (2 * p);
      const t = Math.min(1, Math.max(0, (pendiente - 0.3) / 0.3)), w = t * t * (3 - 2 * t) * Math.min(1, 2 * cerca[k]!);
      for (const [e, v] of [b.r, b.g, b.b].entries()) colores[k * 3 + e] = colores[k * 3 + e]! + (v - colores[k * 3 + e]!) * w;
    }
  };
}

/** Sobre el relieve, las cajas que arrancan del suelo bajan ZOCALO ul más (`alzadas`). Al construir, el terreno se rehace a trozos de FILAS
 * filas de sus alturas (`rehacerTerreno`). */
const ZOCALO = 2, FILAS = 32;

type Caja = { x: number; y: number; ancho: number; alto: number };

/** Lo construido, en ul: edificios, calles y celdas de muralla, sin los caminos que salen al campo. */
function huellasDe(c: CiudadEnVista): Caja[] {
  const T = c.celda;
  return [
    ...c.edificios, ...c.calles,
    ...c.recintos.flatMap((q) => q.celdas.map((e) => ({ x: e.x - T / 2, y: e.y - T / 2, ancho: T, alto: T }))),
  ];
}

/** Las huellas en grupos que comparten rellano: juntas si las separan menos de `junto` ul. El más grande (el núcleo), el primero. */
function rellanos(cajas: readonly Caja[], junto: number): Caja[][] {
  const padre = cajas.map((_, i) => i), raiz = (i: number): number => (padre[i] === i ? i : (padre[i] = raiz(padre[i]!)));
  for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) {
    const a = cajas[i]!, b = cajas[j]!;
    if (Math.max(a.x - b.x - b.ancho, b.x - a.x - a.ancho, a.y - b.y - b.alto, b.y - a.y - a.alto) < junto) padre[raiz(i)] = raiz(j);
  }
  const grupos = new Map<number, Caja[]>();
  cajas.forEach((q, i) => { const r = raiz(i); grupos.set(r, [...(grupos.get(r) ?? []), q]); });
  return [...grupos.values()].sort((a, b) => b.length - a.length);
}

/** La niebla de un material del terreno de alrededor: además de la de la distancia a la cámara, la que se espesa en los últimos `BRUMA` ul
 * hacia donde acaba lo que se ve (`borde`: x0, x1, y0, y1), y lo tapa en el borde: desde arriba, las cortinas de bruma no lo tapan. */
const BRUMA = 96;
function nieblaHaciaElBorde(m: THREE.Material, borde: THREE.Vector4): void {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBorde = { value: borde };
    s.vertexShader = 'uniform vec4 uBorde;\nuniform float fogNear;\nuniform float fogFar;\n' + s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      #ifdef USE_FOG
        vec4 bordePos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          bordePos = instanceMatrix * bordePos;
        #endif
        bordePos = modelMatrix * bordePos;
        float aBorde = min(min(bordePos.x - uBorde.x, uBorde.y - bordePos.x), min(bordePos.z - uBorde.z, uBorde.w - bordePos.z));
        vFogDepth = max(vFogDepth, mix(fogFar, fogNear, clamp(aBorde / ${BRUMA.toFixed(1)}, 0.0, 1.0)));
      #endif`);
  };
  m.customProgramCacheKey = () => 'niebla-hacia-el-borde';
}

/** Suelta las geometrías y los materiales de un grupo. */
function liberar(g: THREE.Object3D): void {
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
}

/** Lo que pide `ponerTerreno`: su clave, el mundo y dónde, los grupos de huellas (ul) y si va sobre el relieve. */
/** El mundo de las batallas y de lo que sale (`mundoDesde`), para rehacerlo en el worker. */
type MundoConFuente = Mundo & { readonly fuente: FuenteDelMundo };
type PedidoDeTerreno = { clave: string; w: MundoConFuente; posicion: Punto; grupos: Caja[][]; relieve: boolean };

/** Los árboles de las filas `desde`..`hasta` de las alturas tras cambiar lo construido: a la altura nueva y, los que caen `encima`, fuera. */
// shortcut: los que se quitan no vuelven si lo construido se va (al derribar); vuelven al volver a entrar
function asentarArboles(arboles: THREE.Group, c: Campo, encima: (x: number, z: number) => boolean, desde: number, hasta: number): void {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3();
  const z0 = -c.lado / 2 + desde * c.pasoAlturas, z1 = -c.lado / 2 + hasta * c.pasoAlturas;
  for (const im of arboles.children as THREE.InstancedMesh[]) {
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, m);
      m.decompose(p, q, e);
      if (p.z < z0 || p.z > z1 || e.x === 0) continue;
      if (encima(p.x, p.z)) e.setScalar(0);
      else p.y = alturaDelCampo(c, p.x, p.z) - 0.3; // como en `terrenoDelCampo`
      im.setMatrixAt(i, m.compose(p, q, e));
      im.instanceMatrix.needsUpdate = true;
    }
  }
}
