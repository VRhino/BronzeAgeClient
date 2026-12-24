// El mapa que hay detrás de una ventana: las rutas del Mercado, mientras se miran o se trazan, y lo que se encarga en una taberna. Enseña el suelo, los caminos, las ciudades y las caravanas en marcha. Se arrastra, se acerca y se tocan las ciudades. Su CSS (clases `ru-`), en `estilos/comercio.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA, medidaDe } from '../dibujos/dibujos';
import { relacionCon } from '../mundo/relacion';
import { caminoSabido } from '../mundo/tiempoDeMarcha';
import { colorEnElMapa } from '../mapa/cosas';
import { pintarFondo } from '../mapa/pintar';
import { pintarTierras } from '../mapa/tierras';
import type { Caravana } from '../tiposDominio';
import { estadoCliente } from './estadoCliente';
import { datosCiudad } from './etiquetaCiudad';
import { enCamino, mismoSitio, nombreDeCaravana } from './flotaLogica';
import { miles } from './juegoVisual';
import { colorDePlaza, nombreDePlaza, plazasPorCercania, plazo, tratoCon } from './mercadoComun';
import { escapar, letrero } from './piezas';
import { pintar } from './repintado';
import type { Lado } from './rutasLogica';
import { reloj } from './ventanaPlaza';

type Punto = { x: number; y: number };
/** Una ruta en el mapa: por dónde pasa, desde su origen, y, de la elegida, lo que carga en cada tramo y lo que hace en cada parada. */
export interface RutaEnMapa { caravana: Caravana; plazas: string[]; elegida: boolean; tramos?: { carga: number; mal: boolean }[]; lineas?: { lado: Lado; r: string; n: number | null }[][] }
export interface Mapa {
  /** Lo que se mira: al cambiar, el mapa vuelve a encuadrarlo. */
  vista: string;
  /** ¿Se están eligiendo ciudades? Entonces cada una dice si se puede ir. */
  trazando: boolean;
  elegida: string | null;
  /** La última parada: de ahí salen los caminos posibles. Vacío, ninguno. */
  desde: string;
  pista: string;
  velocidad: number;
  rutas: RutaEnMapa[];
  /** Por qué no se puede elegir esa ciudad; vacío si se puede. */
  pega: (plaza: string) => string;
  tocar: (plaza: string) => void;
  mirar?: (caravanaId: string) => void;
  /** Lo que hay además de ciudades y rutas. */
  cosas?: CosaEnMapa[];
  circulos?: { donde: Punto; radio: number; clase: string }[];
  /** Lo que se encuadra al abrirlo; sin él, la ruta elegida o tus ciudades. */
  foco?: Punto[];
  /** Al tocar el suelo, fuera de toda ciudad. */
  suelo?: (donde: Punto) => void;
}
export interface CosaEnMapa { id: string; donde: Punto; dibujo: string; color?: string; nombre?: string; clase?: string; encima?: boolean }

const ESPADAS = '<svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="#fff3dc" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3L12.500 12.500M15 3L5.500 12.500M10 14.500L14.500 10M3.500 10L8 14.500M12.800 12.800L15 15M5.200 12.800L3 15"/></svg>';
/** Hasta cuántas unidades de un camino sale un campamento de bandidos. */
const BANDIDOS_CERCA = 45;
const MAX_ESCALA = 6;

const estrechoDePie = (): boolean => innerWidth < 761 && innerHeight > 520;
export const pequeno = (): boolean => estrechoDePie() || innerHeight < 521;

interface Marca { el: HTMLElement; donde: Punto; id: string; plaza?: string; ancho: number; alto: number; peso: number; aparte: number }
interface Tramo { linea: Punto[]; elegida: boolean; mal: boolean; posible: boolean; letrero?: HTMLElement }

/** Un camino para dibujarlo: sin los puntos que apenas se apartan de los de al lado y con los codos de la rejilla redondeados. */
export function aligerar(l: Punto[]): Punto[] {
  let q = l.filter((_, i) => !i || i === l.length - 1 || i % 3 === 0);
  for (let n = 0; n < 6; n++) q = q.map((x, i) => (i && i < q.length - 1 ? { x: (q[i - 1]!.x + 2 * x.x + q[i + 1]!.x) / 4, y: (q[i - 1]!.y + 2 * x.y + q[i + 1]!.y) / 4 } : x));
  return q;
}
/** La línea, corrida `d` a su derecha: la ida y la vuelta no se pisan. */
const correr = (l: Punto[], d: number): Punto[] => l.map((q, i) => { const a = l[Math.max(0, i - 2)]!, b = l[Math.min(l.length - 1, i + 2)]!, w = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: q.x - ((b.y - a.y) / w) * d, y: q.y + ((b.x - a.x) / w) * d }; });
/** El punto a la parte `u` (de 0 a 1) de una línea. */
function puntoEn(l: Punto[], u: number): Punto {
  const largo = l.slice(1).map((q, i) => Math.hypot(q.x - l[i]!.x, q.y - l[i]!.y));
  let d = largo.reduce((t, n) => t + n, 0) * u;
  for (const [i, n] of largo.entries()) {
    if (d <= n) { const s = d / (n || 1), a = l[i]!, b = l[i + 1]!; return { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s }; }
    d -= n;
  }
  return l.at(-1)!;
}
const trazo = (l: Punto[], color: string, ancho: number, mas = ''): string => `<path d="M${l.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')}" fill="none" stroke="${color}" stroke-width="${ancho}"${mas}/>`;

let mesa: { ventana: HTMLElement; capa: HTMLElement; pinta: (p: ProyeccionJugador, m: Mapa) => void } | null = null;

const CLAVE_TIERRAS = 'bronzeage.rutas.tierras';
/** Si el suelo va aclarado y con las tierras de cada Facción. Se recuerda en este navegador. */
let conTierras = (() => { try { return localStorage.getItem(CLAVE_TIERRAS) !== 'no'; } catch { return true; } })();
export function quitarMapa(): void {
  mesa?.capa.remove();
  mesa = null;
}
/** Pone el mapa detrás de `ventana`. Se llama en cada repintado de la ventana. */
export function ponerMapa(ventana: HTMLElement, p: ProyeccionJugador, mapa: Mapa): void {
  if (mesa && (mesa.ventana !== ventana || !mesa.capa.isConnected)) quitarMapa();
  mesa ??= montar(ventana);
  mesa.pinta(p, mapa);
}

function montar(ventana: HTMLElement): NonNullable<typeof mesa> {
  const capa = document.createElement('div');
  capa.className = 'ru-mapa';
  capa.innerHTML = `<canvas></canvas><svg aria-hidden="true"></svg><div class="ru-cosas"></div><p class="ru-pista" hidden></p><div class="ru-zoom"><button type="button" data-tierras aria-label="Tierras de cada Facción"${letrero('Tierras de cada Facción')}>${dibujo('territorio')}</button><button type="button" class="ru-zz" data-acerca="1.35" aria-label="Acercar">+</button><button type="button" class="ru-zz" data-acerca="0.74" aria-label="Alejar">−</button><button type="button" data-todo aria-label="Verlo todo"><i></i></button></div>`;
  ventana.before(capa);
  const de = <T extends Element>(q: string): T => capa.querySelector<T>(q)!, suelo = de<HTMLCanvasElement>('canvas'), svg = de<SVGElement>('svg'), cosas = de<HTMLElement>('.ru-cosas'), pista = de<HTMLElement>('.ru-pista'), zoom = de<HTMLElement>('.ru-zoom');
  let p: ProyeccionJugador, m: Mapa, vista = '', marcas: Marca[] = [], tramos: Tramo[] = [], cam = { x: 0, y: 0, k: 1 }, vuelo = 0, espera = 0, buscando = 0;
  /** El trozo de mundo que tiene pintado el lienzo del suelo. */
  let pintado: { x: number; y: number; k: number; niebla: string } | null = null;
  let porBuscar: [Punto, Punto][] = [];
  const mundo = (): { ancho: number; alto: number } => estadoCliente.mapaCache?.mapa.config ?? { ancho: 2000, alto: 2000 };

  // ---------------------------------------------------------------- la cámara

  /** La parte del mapa que no tapa la ventana, en píxeles de la capa. */
  let L = { x0: 0, x1: 1, y0: 0, y1: 1 };
  function medir(): void {
    const r = capa.getBoundingClientRect(), z = r.width / capa.offsetWidth || 1, en = (q: string): DOMRect | undefined => ventana.querySelector(q)?.getBoundingClientRect(), w = ventana.getBoundingClientRect();
    if (estrechoDePie()) {
      const arriba = Math.max(en('.losa-lengua')?.bottom ?? 0, en('header')?.bottom ?? 0) + 4, abajo = ((en('.me-cab, .me-vuelve, .st-con') ?? en('.bp-medio'))?.top ?? w.bottom) - 4;
      L = { x0: 0, x1: capa.offsetWidth, y0: (arriba - r.top) / z, y1: Math.max(arriba + 40, abajo - r.top) / z };
    } else L = { x0: (w.right - r.left) / z + 8, x1: capa.offsetWidth, y0: 0, y1: capa.offsetHeight };
  }
  const medio = (): [number, number] => [(L.x0 + L.x1) / 2, (L.y0 + L.y1) / 2];
  const aPx = (q: Punto): Punto => { const [x, y] = medio(); return { x: (q.x - cam.x) * cam.k + x, y: (q.y - cam.y) * cam.k + y }; };
  function acotar(): void {
    const { ancho, alto } = mundo(), w = L.x1 - L.x0, h = L.y1 - L.y0;
    cam.k = Math.min(MAX_ESCALA, Math.max(w / ancho, h / alto, cam.k));
    const a = w / 2 / cam.k, b = h / 2 / cam.k;
    cam.x = Math.max(a, Math.min(ancho - a, cam.x));
    cam.y = Math.max(b, Math.min(alto - b, cam.y));
  }
  function encajar(l: Punto[], tope: number): typeof cam {
    const xs = l.map((q) => q.x), ys = l.map((q) => q.y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], [lado, arriba, abajo] = pequeno() ? [48, 48, 42] : [84, 90, 60];
    const k = Math.min(tope, (L.x1 - L.x0 - 2 * lado) / (x1 - x0 || 1), (L.y1 - L.y0 - arriba - abajo) / (y1 - y0 || 1));
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + (abajo - arriba) / 2 / k, k };
  }
  function volar(a: typeof cam): void {
    cancelAnimationFrame(vuelo);
    if (!vista || matchMedia('(prefers-reduced-motion: reduce)').matches) { cam = { ...a }; colocar(); return; }
    const antes = { ...cam }, t0 = performance.now();
    const paso = (ahora: number): void => {
      const u = Math.min(1, (ahora - t0) / 380), s = 1 - (1 - u) ** 3;
      cam = { x: antes.x + (a.x - antes.x) * s, y: antes.y + (a.y - antes.y) * s, k: antes.k + (a.k - antes.k) * s };
      if (!capa.isConnected) return;
      colocar();
      if (u < 1) vuelo = requestAnimationFrame(paso);
    };
    vuelo = requestAnimationFrame(paso);
  }
  function acercar(f: number, x = medio()[0], y = medio()[1]): void {
    const [cx, cy] = medio(), a = x - cx, b = y - cy, antes = cam.k;
    cam.k *= f;
    acotar();
    cam.x += a / antes - a / cam.k;
    cam.y += b / antes - b / cam.k;
    colocar();
  }

  // ---------------------------------------------------------------- qué se ve

  const plazas = new Map<string, Punto>();
  const laElegida = (): RutaEnMapa | undefined => m.rutas.find((r) => r.elegida);
  /** El camino entre dos ciudades, si ya se sabe; si no, se apunta para buscarlo enseguida. */
  function camino(de_: string, a: string): ReturnType<typeof caminoSabido> | undefined {
    const x = plazas.get(de_), y = plazas.get(a);
    if (!x || !y) return undefined;
    const c = caminoSabido(x, y, p.caminos, false);
    if (c === undefined) porBuscar.push([x, y]);
    return c;
  }
  const tarda = (c: { coste: number }): string => (m.velocidad ? reloj(plazo((c.coste / m.velocidad) * 60_000)) : '');
  /** Las ciudades a las que se puede ir desde la última parada, las más cercanas primero. */
  let posibles: string[] = [];

  function monta(): void {
    const actual = laElegida(), ciudades = [...plazas], desde = plazas.get(m.desde);
    porBuscar = [];
    const lejos = ([, q]: [string, Punto]): number => (desde ? Math.hypot(q.x - desde.x, q.y - desde.y) : 0);
    posibles = m.trazando ? ciudades.filter(([id]) => id !== m.desde && !m.pega(id)).sort((x, y) => lejos(x) - lejos(y)).map(([id]) => id) : [];
    const cerca = new Set(m.desde ? posibles.slice(0, 12) : []), html: string[] = [], puestas: Omit<Marca, 'el'>[] = [], lineas: Tramo[] = [], conLetrero: Tramo[] = [], tiempos: string[] = [];
    // los caminos: la ida y la vuelta separadas, con su carga y su tiempo
    for (const r of [...m.rutas].sort((x, y) => Number(x.elegida) - Number(y.elegida))) {
      if (r.plazas.length < 2) continue;
      r.plazas.forEach((z, i) => {
        const a = r.plazas[(i + 1) % r.plazas.length]!, c = camino(z, a), t = r.tramos?.[i];
        if (!c) return;
        const tramo: Tramo = { linea: aligerar(c.puntos), elegida: r.elegida, mal: Boolean(t?.mal), posible: false };
        lineas.push(tramo);
        if (!r.elegida || (!t && i)) return;
        conLetrero.push(tramo);
        tiempos.push(`<span class="ru-e${t?.mal ? ' mal' : ''}">${t ? `<b>${t.carga ? miles(t.carga) : 'Vacía'}</b>` : ''}${tarda(c)}</span>`);
      });
    }
    for (const z of cerca) { const c = camino(m.desde, z); if (c) lineas.push({ linea: aligerar(c.puntos), elegida: false, mal: false, posible: true }); }
    const pon = (x: Omit<Marca, 'el' | 'ancho' | 'alto' | 'aparte'> & { aparte?: number }, dib: string, parte: number, trozo: string): void => { const [w, h] = medidaDe(dib); puestas.push({ aparte: 0, ...x, ancho: w * parte, alto: h * parte }); html.push(trozo); };
    for (const b of p.campamentosBandidos ?? []) {
      if (!lineas.some((t) => t.linea.some((q) => Math.hypot(q.x - b.posicion.x, q.y - b.posicion.y) < BANDIDOS_CERCA))) continue;
      const dib = `bandidos${Math.max(1, Math.min(3, b.nivel))}`;
      pon({ id: b.id, donde: b.posicion, peso: 0 }, dib, 0.72, `<span class="ru-k ru-ban"${letrero('Bandidos', ['Mejor pasar con escolta.'])}>${dibujoA(dib, 40)}</span>`);
    }
    for (const x of m.cosas ?? []) pon({ id: x.id, donde: x.donde, peso: x.encima ? 5 : 0 }, x.dibujo, 0.8, `<span class="ru-k ru-v ${x.clase ?? ''}">${dibujoA(x.dibujo, 40, x.color)}${x.nombre ? `<span class="ru-rot"><b>${escapar(x.nombre)}</b></span>` : ''}</span>`);
    for (const [id, donde] of ciudades) {
      const dib = `ciudad${Math.max(1, Math.min(5, datosCiudad(p, id).nivel ?? 1))}`, veces = actual?.plazas.flatMap((z, i) => (z === id ? [i + 1] : [])) ?? [], va = veces.length > 0, guerra = relacionCon(p, datosCiudad(p, id).faccionId) === 'guerra';
      const sabido = cerca.has(id) ? camino(m.desde, id) : undefined, pega = va ? '' : m.pega(id) || (m.trazando && sabido === null ? 'No hay camino por tierra.' : ''), puede = m.trazando && !va && !pega, aqui = m.elegida === id;
      const lleva = veces.flatMap((i) => actual?.lineas?.[i - 1] ?? []).slice(0, 5);
      const dice = m.trazando ? (va ? 'Toca para elegir qué deja y qué recoge.' : pega || 'Toca para llevarla aquí.') : pega || `${tratoCon(p, id)}. Toca para verla.`;
      pon({ id, plaza: id, donde, peso: aqui ? 4 : va ? 3 : puede ? 2 : tratoCon(p, id) === 'De tu Facción' ? 1 : 0 }, dib, 1, `<button type="button" class="ru-k ru-c${va ? ' va' : ''}${pega ? ' no' : ''}${puede ? ' si' : ''}${aqui ? ' aqui' : ''}" data-plaza="${escapar(id)}" style="--fa:${colorDePlaza(p, id)}"${letrero(datosCiudad(p, id).nombre, [dice])}>${dibujoA(dib, 40, colorDePlaza(p, id))}<span class="ru-rot"><b>${nombreDePlaza(p, id)}</b>${puede && sabido ? tarda(sabido) : ''}</span>${
        va ? `<span class="ru-n">${veces.join('·')}</span>` : m.trazando ? `<span class="ru-mas">${pega ? (guerra ? ESPADAS : dibujoA('candado', 17)) : '+'}</span>` : guerra ? `<span class="ru-mas gue">${ESPADAS}</span>` : ''}${
        lleva.length ? `<span class="ru-cg">${lleva.map((l) => `<span class="ru-${l.lado}"><i class="ru-f"></i>${dibujoA(`r-${l.r}`, 17)}<u>${l.n === null ? '' : miles(l.n)}</u></span>`).join('')}</span>` : ''}<i class="ru-pun"></i></button>`);
    }
    if (!m.trazando) {
      const juntas = new Map<string, number>();
      for (const r of m.rutas) {
        const c = r.caravana, parada = enCamino(c) ? undefined : ciudades.find(([, q]) => mismoSitio(q, c.posicionActual))?.[0], n = parada ? (juntas.get(parada) ?? 0) + 1 : 0, dib = c.escoltaIds?.length || c.escoltaMercenarios?.length ? 'caravanaEscolta' : 'caravana';
        if (parada) juntas.set(parada, n);
        const destino = r.plazas.map((z) => plazas.get(z)).find((q, i) => q && enCamino(c) && i === (c.encargo?.paradaActual === 'origen' || c.estado === 'retornando' ? 0 : (c.encargo?.tramo ?? 0) + 1));
        pon({ id: c.id, donde: c.posicionActual, peso: 5, aparte: n }, dib, 0.86, `<button type="button" class="ru-k ru-v${r.elegida ? ' aqui' : ''}${destino && destino.x < c.posicionActual.x ? ' gira' : ''}" data-va="${escapar(c.id)}" style="--fa:${colorDePlaza(p, c.origenAsentamientoId)}" aria-label="${escapar(nombreDeCaravana(c))}">${dibujoA(dib, 40, colorDePlaza(p, c.origenAsentamientoId))}${parada ? '' : `<span class="ru-rot"><b>${escapar(nombreDeCaravana(c))}</b></span>`}</button>`);
      }
    }
    pintar(cosas, html.join('') + tiempos.join(''), () => {
      cosas.querySelectorAll<HTMLElement>('[data-plaza]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.plaza!; if (b.classList.contains('lejos')) volar({ ...cam, ...plazas.get(id)! }); else m.tocar(id); }));
      cosas.querySelectorAll<HTMLElement>('[data-va]').forEach((b) => b.addEventListener('click', () => m.mirar?.(b.dataset.va!)));
    });
    const els = cosas.querySelectorAll<HTMLElement>('.ru-k'), letreros = cosas.querySelectorAll<HTMLElement>('.ru-e');
    marcas = puestas.map((x, i) => ({ ...x, el: els[i]! }));
    conLetrero.forEach((t, i) => { t.letrero = letreros[i]; });
    tramos = lineas;
    pista.hidden = !m.pista;
    pista.textContent = m.pista;
    clearTimeout(buscando);
    if (porBuscar.length) buscando = window.setTimeout(buscarCaminos, 0);
  }
  /** Busca los caminos que faltan a ratos cortos, para no parar la pantalla, y los pinta. */
  function buscarCaminos(): void {
    if (!capa.isConnected) return;
    for (const t0 = performance.now(); porBuscar.length && performance.now() - t0 < 14;) caminoSabido(...porBuscar.shift()!, p.caminos);
    if (porBuscar.length) { buscando = window.setTimeout(buscarCaminos, 0); return; }
    monta();
    colocar();
  }

  // ---------------------------------------------------------------- dónde cae cada cosa

  function pintarSuelo(): void {
    const mapa = estadoCliente.mapaCache?.mapa, ctx = suelo.getContext('2d');
    if (!mapa || !ctx || !capa.isConnected) return;
    const w = capa.offsetWidth, h = capa.offsetHeight, niebla = `${p.exploracion?.celdas ?? ''}${p.exploracion?.visibles ?? ''}`, [cx, cy] = medio(), x = cam.x - cx / cam.k - (0.25 * w) / cam.k, y = cam.y - cy / cam.k - (0.25 * h) / cam.k;
    if (pintado && pintado.x === x && pintado.y === y && pintado.k === cam.k && pintado.niebla === niebla) return;
    suelo.width = Math.round(w * 1.5);
    suelo.height = Math.round(h * 1.5);
    ctx.setTransform(1, 0, 0, 1, -x * cam.k, -y * cam.k);
    const falta = pintarFondo(ctx, mapa, p, cam.k, () => {
      if (!conTierras) return;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#efe2bd62';
      ctx.fillRect(0, 0, suelo.width, suelo.height);
      ctx.restore();
      pintarTierras(ctx, p, cam.k, colorEnElMapa(p, false), () => true);
    });
    pintado = { x, y, k: cam.k, niebla };
    situarSuelo();
    if (falta) requestAnimationFrame(() => { pintado = null; pintarSuelo(); });
  }
  function situarSuelo(): void {
    if (!pintado) return;
    const q = aPx(pintado), f = cam.k / pintado.k;
    suelo.style.cssText = `left:${q.x}px;top:${q.y}px;width:${suelo.width * f}px;height:${suelo.height * f}px`;
  }

  function colocar(): void {
    medir();
    acotar();
    const chico = pequeno(), an = chico ? 0.74 : 1, escala = Math.max(0.5, Math.min(1.05, cam.k / 1.9)) * (chico ? 0.86 : 1);
    capa.classList.toggle('corto', chico && L.y1 - L.y0 < 240);
    pista.style.left = `${medio()[0]}px`;
    pista.style.top = `${L.y0 + (chico ? 8 : 16)}px`;
    zoom.style.left = `${L.x0 + 10}px`;
    zoom.style.top = `${L.y1 - 10 - zoom.offsetHeight}px`;
    if (pintado) situarSuelo(); else pintarSuelo();
    clearTimeout(espera);
    espera = window.setTimeout(pintarSuelo, 160);

    const enPantalla = tramos.map((t) => ({ t, l: t.posible ? t.linea.map(aPx) : correr(t.linea.map(aPx), 4.2 * an) }));
    svg.innerHTML = (m.circulos ?? []).map((c) => { const q = aPx(c.donde); return `<circle class="${c.clase}" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="${(c.radio * cam.k).toFixed(1)}"/>`; }).join('') + enPantalla.map(({ t, l }) => {
      if (t.posible && !conTierras) return trazo(l, '#fff3cc', 2.6 * an, ' stroke-dasharray="1 8" stroke-linecap="round" opacity=".75"');
      if (t.posible) return trazo(l, '#1a1008', 6.4 * an, ' stroke-dasharray="1 10" stroke-linecap="round"') + trazo(l, '#ffe08a', 3.6 * an, ' stroke-dasharray="1 10" stroke-linecap="round"');
      const ancho = (t.elegida ? 5 : 3.4) * an;
      let flechas = '', d = 0;
      if (t.elegida) for (let i = 1; i < l.length; i++) {
        const a = l[i - 1]!, b = l[i]!;
        if ((d += Math.hypot(b.x - a.x, b.y - a.y)) <= 34) continue;
        d = 0;
        flechas += `<path d="M-3.500 -3.500L2 0L-3.500 3.500" transform="translate(${b.x.toFixed(1)},${b.y.toFixed(1)}) rotate(${((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI).toFixed(0)}) scale(${an})" fill="none" stroke="#3d1a0c" stroke-width="2"/>`;
      }
      return `<g opacity="${t.elegida ? 1 : 0.62}">${trazo(l, '#1a1008', ancho + 3.4)}${trazo(l, t.mal ? '#e0402f' : t.elegida ? '#f6c94f' : '#d9b98a', ancho)}${flechas}</g>`;
    }).join('');

    const ojos: Punto[] = [], avisables = new Set(posibles.slice(0, 8));
    for (const x of marcas) {
      const q = aPx(x.donde), u = escala, fuera = Boolean(x.plaza) && avisables.has(x.plaza!) && (q.x < L.x0 + 4 || q.x > L.x1 - 4 || q.y < L.y0 + 8 || q.y > L.y1), s = x.el.style;
      x.el.classList.toggle('lejos', fuera);
      if (fuera) {
        const [cx, cy] = medio();
        Object.assign(s, { left: `${Math.max(L.x0 + 46, Math.min(L.x1 - 46, q.x))}px`, top: `${Math.max(L.y0 + 18, Math.min(L.y1 - 18, q.y))}px`, width: '0', height: '0', zIndex: '80' });
        s.setProperty('--gi', `${Math.atan2(q.y - cy, q.x - cx)}rad`);
        continue;
      }
      const dx = x.aparte ? (30 + 20 * x.aparte) * u : 0, dy = x.aparte ? 18 * u : 0, w = x.ancho * u, h = x.alto * u;
      Object.assign(s, { left: `${q.x + dx - w / 2}px`, top: `${q.y + dy - h * 0.72}px`, width: `${w}px`, height: `${h}px`, zIndex: String(x.plaza ? 10 + x.peso : x.peso ? (x.el.classList.contains('aqui') ? 72 : 60) : 5) });
      if (x.plaza) ojos.push(q, { x: q.x, y: q.y + 42 * an }); else if (x.peso) ojos.push({ x: q.x + dx, y: q.y + dy + 14 });
    }
    rotulos();
    // cada letrero de camino, donde menos tape
    enPantalla.forEach(({ t, l }) => {
      if (!t.letrero) return;
      const [mejor] = [0.42, 0.3, 0.55, 0.2, 0.68].map((u) => puntoEn(l, u)).map((q) => ({ q, hueco: Math.min(64, ...ojos.map((o) => Math.hypot((o.x - q.x) * 0.7, o.y - 14 - q.y))) })).sort((x, y) => y.hueco - x.hueco);
      ojos.push({ x: mejor!.q.x, y: mejor!.q.y + 14 });
      t.letrero.style.left = `${mejor!.q.x}px`;
      t.letrero.style.top = `${mejor!.q.y}px`;
    });
  }
  /** Los nombres que se pisarían se callan, empezando por los que menos importan. */
  function rotulos(): void {
    const puestos: { x: number; y: number; w: number }[] = [];
    for (const x of marcas.filter((y) => y.plaza).sort((a, b) => b.peso - a.peso)) {
      const q = aPx(x.donde), w = datosCiudad(p, x.plaza!).nombre.length * 8 + (x.peso === 2 ? 80 : 26), y = q.y + x.alto * 0.3;
      const libre = x.peso >= 3 || !puestos.some((o) => Math.abs(o.x - q.x) < (o.w + w) / 2 && Math.abs(o.y - y) < 24);
      x.el.classList.toggle('callada', !libre);
      if (libre) puestos.push({ x: q.x, y, w });
    }
  }

  // ---------------------------------------------------------------- mirar

  /** Lo que hay que tener a la vista: la ruta elegida y, al trazarla, las ciudades a las que se puede ir. */
  function foco(): Punto[] {
    if (m.foco) return m.foco;
    const r = laElegida(), ids = new Set<string>(r?.plazas ?? []), l: Punto[] = [];
    if (m.elegida) ids.add(m.elegida);
    if (m.trazando) posibles.slice(0, estrechoDePie() ? 6 : 10).forEach((z) => ids.add(z));
    else if (r) l.push(...tramos.filter((t) => t.elegida).flatMap((t) => t.linea));
    if (ids.size < 2) for (const [id] of plazas) if (tratoCon(p, id) === 'De tu Facción') ids.add(id);
    for (const id of ids) { const q = plazas.get(id); if (q) l.push(q); }
    return l;
  }
  const todo = (): void => { medir(); volar(encajar(foco(), 2.6)); };

  function pinta(proyeccion: ProyeccionJugador, mapa: Mapa): void {
    const antes = L;
    p = proyeccion;
    m = mapa;
    plazas.clear();
    for (const x of plazasPorCercania(p, { id: '', posicion: { x: 0, y: 0 } })) plazas.set(x.id, x.posicion);
    monta();
    if (m.vista !== vista) { todo(); vista = m.vista; return; }
    medir();
    if (estrechoDePie() && Math.abs(antes.y1 - L.y1) > 24) { volar(encajar(foco(), 2.6)); return; }
    colocar();
    const z = m.elegida ? plazas.get(m.elegida) : undefined, q = z && aPx(z);
    if (q && (q.x < L.x0 + 30 || q.x > L.x1 - 30 || q.y < L.y0 + 40 || q.y > L.y1 - 26)) volar({ ...cam, ...z });
  }

  // ---------------------------------------------------------------- la mano

  const dedos = new Map<number, Punto>();
  let movido = false;
  const local = (e: MouseEvent): Punto => { const r = capa.getBoundingClientRect(), z = r.width / capa.offsetWidth || 1; return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }; };
  capa.addEventListener('pointerdown', (e) => { cancelAnimationFrame(vuelo); dedos.set(e.pointerId, local(e)); if (dedos.size === 1) movido = false; });
  capa.addEventListener('pointermove', (e) => {
    const a = dedos.get(e.pointerId), b = local(e);
    if (!a || (!movido && Math.hypot(b.x - a.x, b.y - a.y) < 6)) return;
    if (!movido) { movido = true; capa.setPointerCapture(e.pointerId); }
    const otro = [...dedos].find(([id]) => id !== e.pointerId)?.[1];
    if (otro) acercar(Math.hypot(b.x - otro.x, b.y - otro.y) / (Math.hypot(a.x - otro.x, a.y - otro.y) || 1), (b.x + otro.x) / 2, (b.y + otro.y) / 2);
    else { cam.x -= (b.x - a.x) / cam.k; cam.y -= (b.y - a.y) / cam.k; colocar(); }
    dedos.set(e.pointerId, b);
  });
  const suelta = (e: PointerEvent): void => { dedos.delete(e.pointerId); };
  capa.addEventListener('pointerup', suelta);
  capa.addEventListener('pointercancel', suelta);
  capa.addEventListener('wheel', (e) => { e.preventDefault(); const q = local(e); acercar(e.deltaY < 0 ? 1.14 : 0.877, q.x, q.y); }, { passive: false });
  capa.addEventListener('click', (e) => { if (movido) { e.stopPropagation(); movido = false; } }, true); // arrastrar no es tocar
  capa.addEventListener('click', (e) => {
    if ((e.target as Element).closest('button')) return;
    const q = local(e), [x, y] = medio();
    m.suelo?.({ x: (q.x - x) / cam.k + cam.x, y: (q.y - y) / cam.k + cam.y });
  });
  zoom.querySelectorAll<HTMLElement>('[data-acerca]').forEach((b) => b.addEventListener('click', () => acercar(Number(b.dataset.acerca))));
  zoom.querySelector('[data-todo]')!.addEventListener('click', todo);
  const tierras = de<HTMLElement>('[data-tierras]'), marcarTierras = (): void => { tierras.setAttribute('aria-pressed', String(conTierras)); capa.classList.toggle('claro', conTierras); };
  marcarTierras();
  tierras.addEventListener('click', () => {
    conTierras = !conTierras;
    try { localStorage.setItem(CLAVE_TIERRAS, conTierras ? 'si' : 'no'); } catch { /* sin almacenamiento: vale para esta sesión */ }
    marcarTierras();
    pintado = null;
    colocar();
  });
  new ResizeObserver(() => { if (vista && capa.isConnected) colocar(); }).observe(capa);
  return { ventana, capa, pinta };
}
