// La batalla en el cliente (docs/Analisis_Batallas_Bandidos.md): el campo de la mesa (`vistaCampo.ts`) con los bloques como soldados de la miniatura del
// mapa, conectada al servidor de batallas (`servidor-batalla/servidor.ts`) con el protocolo de `servidor-batalla/protocolo.ts`. Lo de encima del campo, en
// `hud.ts`, `tab.ts`, `panelTeclas.ts`, `entrar.ts` y `final.ts`.
// Clic en un bloque tuyo lo elige (Mayús suma, Ctrl suma o quita); clic derecho en el suelo los mueve allí, y en un bloque enemigo lo atacan (doble,
// corriendo; con Alt, las de tiro van al cuerpo a cuerpo; con Mayús, detrás de lo que llevan). Antes de empezar, el clic derecho despliega dentro del
// rectángulo de tu placa, y al dar «Listo» se recuerda el despliegue. Con el dedo, `tacto.ts`.
// Alt y arrastrar con el izquierdo lleva a los elegidos tal cual, cada uno mirando como miraba; con Alt+Ctrl, el grupo va adonde sueltas y gira
// hacia donde arrastras (`enBloque`, trazo.ts). Doble clic en una carta centra la vista en ella. Las teclas, en `teclas.ts`.
// En una caravana (§3.10.1), los carros con su círculo, su barra de conquista y su cuenta de asegurar, el círculo de llegada de cada bando y el rectángulo
// donde salen sus carros; un carro de tu bando se elige y se manda como una escuadra.
import * as THREE from 'three';
import type { BattleTicket } from '../contrato/gen/bronzeage/v1/battle_pb';
import { medir } from '../rendimiento';
import { CATEGORIA, EXPULSADO, MODOS, VERSION, type BanderaVisto, type BloqueVisto, type CampoDeBatalla, type CarroVisto, type DelServidor, type EscalaVisto, type HeroeVisto, type TorreVisto, type Lado, type Modo, type Rect, type Fin, type Paso, type PuertaVisto, type SuministroVisto } from '../../servidor-batalla/protocolo';
import { campoDelTicket } from './campo/ticket';
import { alturaDelCampo, type Campo } from './campo/generador';
import { trazadoDelTicket } from './campo/pueblo';
import { arribaDelFuerte, obraDeFuerte } from './campo/fuerte';
import { alturaDePuente, arribaDePlaza, plazaSobreRelieve } from './campo/plaza';
import { CIUDAD3D, COLOR } from '../ciudad3d/config';
import { hojasDePiedra } from '../ciudad3d/murallas';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ESCALA, pisaEn, sitioDeEscala } from '../../servidor-batalla/escalas';
import { enCarril, reservados, subidaDeTorre, TORRE, type SitioDeTorre } from '../../servidor-batalla/torres';
import { montarTorre, type TorreMontada } from './torreDeAsedio';
import { montarAriete, type ArieteMontado } from './ariete';
import { cogerPieza } from './apuntarAsedio';
import { sueloDe } from '../../servidor-batalla/solidos';
import { ESCENA_BANDIDOS_1, escenaDeBandidos } from './campo/bandidos';
import { claveDeConsejos, consejoDe, CONSEJOS, type Consejos } from './consejos';
import { CALIDADES, type Calidad, Vista3D } from './vistaCampo';
import { soldado, Tropel } from '../mundo3d/figuras';
import { anotarPerdidas, atacadas, avisosDe, avisosDeBanderas, avisosDeCarros, avisosDeSuministros, elegir, entre, PERDIDA_MS, type Perdida, type Toma } from './estado';
import { Minimapa } from './minimapa';
import { antesDeLaHuella, antesDeX, bandaConFlecha, centroDe, LADOS_DEL_CODO, delMismoTipo, enRecuadro, enMarchaDe, esDoble, juntarGrupo, gruposAlSoltar, marcasDeGrupos, mismaSeleccion, moverCarta, ociosas, ordenDeCartas, purgarGrupos, siguiente, todas, tramosDeRuta, viva, type Grupos } from './seleccion';
import { accionDe, asignar, cargarTeclas, POR_DEFECTO } from './teclas';
import { claveDeDespliegue, guardarDespliegue, proponerDespliegue } from './despliegue';
import { hombresEn, Tropa, type Soldado } from './soldados';
import { cabecea, cabeceoDe, escalaDeTropa, figuraDeTropa, ponerPostura, vaLiso } from './figurasTropa';
import { DIBUJO } from './figurasDibujo';
import { formaDe, formacionVista, formacionesDe } from './formasDeTropa';
import { abanico, deTiro, distanciaEntre, enAbanico } from './tiro';
import { Piedras } from './piedras';
import { lanzamientosDe, tiroDe } from './tirosDeTropa';
import { enBloque, piezaDeVisto, sitiosDeMover } from './trazo';
import { ALTO as ALTO_ESTANDARTE, ANCHO as ANCHO_ESTANDARTE, claveDe, dibujarEstandarte, type Relacion } from './estandarte';
import { losDosBandos, sinHeroe, TITULO } from './entrar';
import { botonJabalinas, conCaballeria, conJabalinas, empujeDe, enMuro, FORMACION, htmlCarta, htmlCartaCarro, htmlCeder, htmlCima, htmlDetalle, htmlEstera, htmlMandos, htmlMetas, htmlPestanas, htmlRiel, htmlVarias, modosDe, sinEmpezar, vaADisparar, type Bandos, type DelTicket } from './hud';
import { htmlTeclas } from './panelTeclas';
import { htmlFinal, htmlFuera } from './final';
import { bajoElDedo, botonDelToque, TEMBLOR } from './tacto';
import { htmlTab } from './tab';
import { Gizmos } from './gizmos';
import { nombreDeClase } from '../ui/clasesHeroe';
import { carroConBuey, hogueraDeSenales } from './decorados';
import { dibujo, dibujoA } from '../dibujos/dibujos';
import { escapar, letrero } from '../ui/piezas';
import '../estilos/batalla.css';
import '../estilos/batallaTab.css';

/** El paso del servidor (s): se pinta uno por detrás, entre los dos últimos. */
/** Lo que dura el empujón de los escudos del muro (s, ¡Empujad!): luego golpea todo el muro a la vez. */
const EMPUJON = 0.4;
const PASO_S = 0.25;
/** Suministros, carros y llegadas, del bando: el tuyo azul y el del enemigo rojo, ataques o defiendas (Víctor, 2026-12-14; el amarillo es
 * solo para tus tropas). */
const AZUL = 0x3a63c4, ROJO = 0xc8402f;
const BLANCO = new THREE.Color(0xffffff);
/** Las tropas y sus estandartes, por quién las lleva (Víctor, 2026-12-14): las tuyas amarillas, las de tus mercenarios verdes, las de tus
 * aliados azules y las del enemigo rojas. Lo elegido, en blanco (en el estandarte y el minimapa). */
const COLOR_RELACION: Record<Relacion, number> = { tuyo: 0xd8b020, mercenario: 0x4f9a3a, aliado: 0x3a63c4, enemigo: 0xc8402f };
/** Lo que se pinta en el suelo (aros y bordes): lo tapan los árboles y lo que haya delante, y se adelanta un poco para no parpadear con el relieve.
 * De una pasada: three.js pinta lo transparente de dos caras en dos, cara de atrás y de delante, y rehace su programa en cada una, en cada
 * fotograma; pegado al suelo no hace falta. */
const SOBRE_EL_SUELO = { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, forceSinglePass: true } as const;
/** La miniatura del mapa mide 0,136 de alto: a 1,8 m en el campo. */
const ESCALA_SOLDADO = 1.8 / 0.136;
/** Lo que va el estandarte por encima de los pies de su escuadra (m). */
const ALTO_DEL_ESTANDARTE = 6.5;
/** Desde cuántos m van de lejos las figuras de dibujo. */
const LEJOS: Record<Calidad, number> = { alta: 120, media: 100, baja: 70 };
function difuminado(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#9a9a9a');
  g.addColorStop(0.5, '#707070');
  g.addColorStop(1, '#000');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
/** El dibujo de cada aviso, por lo que dice. */
const DIBUJO_DE_AVISO: [RegExp, string][] = [[/hoguera/, 'hoguera'], [/carro/, 'b-carro'], [/suministro/, 'b-suministro'], [/base|bandera/, 'b-bandera'], [/huye/, 'b-rendir'], [/caído|salido/, 'calavera'], [/vacila/, 'peligro'], [/se rehace/, 'moral3'], [/cede|recupera|a tu mando/, 'b-ceder']];
/** Los avisos: como mucho 3 a la vez, 2 s cada uno (Víctor, 2026-12-14). */
const AVISOS_A_LA_VEZ = 3, AVISO_MS = 2000;
/** Dónde se guardan las teclas cambiadas. */
const CLAVE_TECLAS = 'bronzeage.teclas';
const CLAVE_CALIDAD = 'bronzeage.calidad';
/** `localStorage` sin romper la batalla si el navegador no lo deja (modo privado, lleno). */
const leer = (clave: string): string | null => { try { return localStorage.getItem(clave); } catch { return null; } };
const escribir = (clave: string, valor: string): void => { try { localStorage.setItem(clave, valor); } catch { /* sin guardar */ } };
/** Cuánto sigue parpadeando una carta tras el último ataque que recibe (ms). */
const ATAQUE_MS = 1500;

export interface Opciones {
  /** `ws://host:puerto` del servidor de batallas. */
  url: string;
  battleId: string;
  token: string;
  ticket: BattleTicket;
  /** Al cerrar la vista con «Volver al mapa», cuando la batalla acabó o te quedaste fuera. */
  alSalir: () => void;
  /** El nombre de una Facción y su escudo (HTML); sin ellos, ninguno. */
  nombreFaccion?: (id: string | null) => string;
  escudo?: (id: string) => string;
  /** Los gizmos (F11): solo en la mesa de pruebas, nunca en la partida (Víctor, 2026-12-16). */
  gizmos?: boolean;
  /** Cuando llega el campo y se ha pintado: ya se puede quitar la pantalla de carga. */
  alListo?: () => void;
}

/** Abre la batalla a pantalla completa dentro de `caja`. Devuelve con qué cerrarla. */
/** Si se corta la conexión con la batalla: tantos reintentos, con esta espera entre ellos. */
const REINTENTOS = 5;
const ENTRE_REINTENTOS_MS = 3000;

/** Un aro de `interior` a `exterior` metros alrededor de (cx, cy) pegado al relieve: cada vértice a la altura del campo bajo él, medio metro
 * por encima, y un segmento cada 2 m de borde, para que siga las cuestas en vez de flotar o hundirse. */
function aroSobreElCampo(campo: Campo, cx: number, cy: number, interior: number, exterior: number): THREE.BufferGeometry {
  const segmentos = Math.max(48, Math.ceil((2 * Math.PI * exterior) / 2)), pos: number[] = [], indices: number[] = [];
  for (let i = 0; i <= segmentos; i++) {
    const a = (i / segmentos) * 2 * Math.PI, [c, s] = [Math.cos(a), Math.sin(a)];
    for (const r of [interior, exterior]) {
      const x = cx + c * r, y = cy + s * r;
      pos.push(x, alturaDelCampo(campo, x, y) + 0.5, y);
    }
    if (i < segmentos) indices.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  return g;
}

/** El abanico de tiro (`tiro.ts`, abanico) pegado al relieve: su relleno, en abanico desde su centro, y su borde, de `grosor` m hacia
 * dentro. */
function abanicoSobreElCampo(campo: Campo, borde: { x: number; y: number }[], grosor: number): { relleno: THREE.BufferGeometry; raya: THREE.BufferGeometry } {
  const cx = borde.reduce((n, p) => n + p.x, 0) / borde.length, cy = borde.reduce((n, p) => n + p.y, 0) / borde.length;
  const alto = (x: number, y: number) => alturaDelCampo(campo, x, y) + 0.5;
  const relleno: number[] = [cx, alto(cx, cy), cy], raya: number[] = [], iRelleno: number[] = [], iRaya: number[] = [], n = borde.length;
  borde.forEach((p, i) => {
    relleno.push(p.x, alto(p.x, p.y), p.y);
    iRelleno.push(0, 1 + i, 1 + ((i + 1) % n));
    const d = Math.hypot(cx - p.x, cy - p.y) || 1, x = p.x + ((cx - p.x) / d) * grosor, y = p.y + ((cy - p.y) / d) * grosor;
    raya.push(p.x, alto(p.x, p.y), p.y, x, alto(x, y), y);
    const k = (i + 1) % n;
    iRaya.push(2 * i, 2 * i + 1, 2 * k, 2 * i + 1, 2 * k + 1, 2 * k);
  });
  const geo = (pos: number[], idx: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  };
  return { relleno: geo(relleno, iRelleno), raya: geo(raya, iRaya) };
}

/** El borde de un rectángulo, de `grosor` m hacia dentro, pegado al relieve (cada lado en tramos de unos 2 m). */
function marcoSobreElCampo(campo: Campo, r: Rect, grosor: number): THREE.BufferGeometry {
  const lat = { x: -r.eje.y, y: r.eje.x }, pos: number[] = [], indices: number[] = [];
  const esquinas = [[1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]] as const;
  const punto = (f: number, l: number) => {
    const x = r.x + r.eje.x * f + lat.x * l, y = r.y + r.eje.y * f + lat.y * l;
    pos.push(x, alturaDelCampo(campo, x, y) + 0.5, y);
  };
  for (let e = 0, i = 0; e < 4; e++) {
    const [a, b] = [esquinas[e]!, esquinas[e + 1]!], n = Math.max(1, Math.ceil(Math.hypot(((b[0] - a[0]) * r.fondo) / 2, ((b[1] - a[1]) * r.ancho) / 2) / 2));
    for (let k = 0; k <= n; k++, i++) {
      const f = a[0] + ((b[0] - a[0]) * k) / n, l = a[1] + ((b[1] - a[1]) * k) / n;
      punto((f * r.fondo) / 2, (l * r.ancho) / 2);
      punto(f * (r.fondo / 2 - grosor), l * (r.ancho / 2 - grosor));
      if (k < n) indices.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  return g;
}

export function abrirBatalla(caja: HTMLElement, op: Opciones): () => void {
  caja.innerHTML = `<div class="batalla-campo"></div><div class="bt-velo"></div>
    <div class="bt-mandos"></div><div class="bt-cima"></div><div class="bt-metas"></div>
    <div class="bt-bajo-mini"><div class="batalla-aviso" role="status" hidden></div><div class="batalla-avisos"></div>
      <div class="bt-muertes" tabindex="0"${letrero('Enemigos abatidos', ['Por tus tropas y las de tus mercenarios.'])} hidden>${dibujo('calavera')}<b></b></div></div>
    <aside class="bt-detalle" hidden></aside>
    <div class="bt-abajo"><div class="bc-pestanas"></div><div class="bc-cartas"></div><div class="bc-riel"></div></div>
    <div class="bt-atiro" hidden></div><div class="bc-recuadro" hidden></div>
    <div class="bt-encima bt-tab" hidden></div>
    <div class="bt-encima" hidden><aside class="bt-teclas losa"></aside></div>
    <div class="bt-encima batalla-fin" hidden></div>`;
  const $ = <T extends HTMLElement>(s: string) => caja.querySelector(s) as T;
  let calidad: Calidad = (Object.keys(CALIDADES) as Calidad[]).find((c) => c === leer(CLAVE_CALIDAD)) ?? 'alta';
  const vista = new Vista3D($('.batalla-campo'), calidad);
  vista.soldadosDeReferencia = false;
  /** Si se manda con el dedo: el panel enseña los gestos y no las teclas. */
  const conDedo = matchMedia('(pointer: coarse)').matches;
  /** Las teclas de la batalla (`teclas.ts`): la cámara de `vistaCampo.ts` lee esta misma tabla, así que se cambia en su sitio. */
  const teclas = cargarTeclas(leer(CLAVE_TECLAS));
  vista.teclas = teclas;
  const campo: Campo = campoDelTicket(op.ticket), trazado = campo.spawns ? trazadoDelTicket(op.ticket, campo.spawns) : null;
  vista.pintar(campo, trazado);
  // el fuerte (docs/Batallas_Por_Individuos.md, «El muro»): la altura de lo alto de su muro en (x, y), o null; sus puertas, cerradas, abiertas o rotas
  // y el de la plaza de un asedio (`campo/plaza.ts`), sobre el llano
  const plaza = trazado?.plaza?.nivel ? plazaSobreRelieve(trazado.plaza, (x, y) => alturaDelCampo(campo, x, y)) : null, fuerte = trazado?.fuerte ?? plaza;
  const obra = trazado?.fuerte && trazado.fuerte.etapa !== 1 && campo.spawns ? obraDeFuerte(campo.spawns, trazado.fuerte.etapa) : plaza, bocas = obra?.puertas ?? [];
  const baseFuerte = trazado?.fuerte ? alturaDelCampo(campo, trazado.fuerte.centro.x, trazado.fuerte.centro.y) - trazado.fuerte.relieve.altura(0, 0) * trazado.fuerte.metrosPorUl : plaza ? alturaDelCampo(campo, plaza.centro.x, plaza.centro.y) : 0;
  const alturaArriba = (x: number, y: number) => { if (plaza) return arribaDePlaza(plaza, x, y, (a, b) => alturaDelCampo(campo, a, b)); const a = trazado?.fuerte ? arribaDelFuerte(trazado.fuerte, x, y) : null; return a === null ? null : baseFuerte + a; };
  vista.activa(true);

  let info: CampoDeBatalla | null = null, paso: Paso | null = null, ordenes = 0;
  /** Los héroes de la batalla (llegan con el campo y cuando cambian); si el Tab está abierto; si ya dijiste «listo»; si la próxima orden
   * va a la carrera (las escuadras que había elegidas al pedirlo); y desde cuándo corre la fase (para la barra del reloj). */
  let heroes: HeroeVisto[] = [], tabAbierto = false, listo = false, carrera: string[] | null = null, cediendo = false, fase = { fase: '', desde: 0 };
  /** De cada escuadra tuya, su nivel y su experiencia del ticket. */
  const delTicket = new Map<string, DelTicket>();
  /** De cada héroe del ticket, a quién sirve (los mercenarios) y si es un bot. */
  const delHeroe = new Map<string, { comandanteId?: string; esBot: boolean }>();
  for (const bando of [op.ticket.atacante, op.ticket.defensor]) for (const p of bando?.participantes ?? []) {
    delHeroe.set(p.heroeId, { comandanteId: p.comandanteId, esBot: p.esBot });
    for (const e of p.escuadras) delTicket.set(e.squadId, { nivel: e.nivel, experiencia: Number(e.experiencia) });
  }
  const colorDelBando = (l: Lado): number => (l === info?.lado ? AZUL : ROJO);
  /** Tu héroe. */
  const yo = (): string | null => info?.heroe ?? null;
  /** Quién lleva el bloque `b`, para su color: tú, un mercenario tuyo (también uno que se unió a mitad y mandas), un aliado o el enemigo. */
  const relacionDe = (b: BloqueVisto): Relacion => {
    if (!info || b.lado !== info.lado) return 'enemigo';
    const y = yo();
    if (info.tuyos.includes(b.id)) return !b.de || b.de === y ? 'tuyo' : 'mercenario';
    return b.de && y && delHeroe.get(b.de)?.comandanteId === y ? 'mercenario' : 'aliado';
  };
  /** El dueño de una tropa que mandas o has cedido, para su estera: tú, un mercenario tuyo o quien te la presta. */
  const duenoDe = (b: BloqueVisto): { relacion: Relacion; nombre: string } => (b.cedida?.a === yo() ? { relacion: 'aliado', nombre: `De ${nombreDe(b.cedida!.de)}` } : b.de && b.de !== yo() ? { relacion: 'mercenario', nombre: nombreDe(b.de) } : { relacion: 'tuyo', nombre: 'Tú' });
  /** Las tropas, juntas por dueño: lo tuyo, lo de cada mercenario y lo prestado. */
  const porDueno = (bs: BloqueVisto[]) => {
    const grupos = new Map<string, { relacion: Relacion; nombre: string; bloques: BloqueVisto[] }>();
    for (const b of bs) {
      const d = duenoDe(b), clave = d.relacion + d.nombre;
      if (!grupos.has(clave)) grupos.set(clave, { ...d, bloques: [] });
      grupos.get(clave)!.bloques.push(b);
    }
    const orden: Relacion[] = ['tuyo', 'mercenario', 'aliado'];
    return [...grupos.values()].sort((a, b) => orden.indexOf(a.relacion) - orden.indexOf(b.relacion));
  };
  /** Los escudos de los dos bandos y el nombre del otro. */
  const losBandos = (): Bandos => {
    const { mios, faccionId, enemigo } = losDosBandos(op.ticket, info?.lado ?? 'atacante', op.nombreFaccion), escudo = (id: string | undefined, sin: string) => (id && op.escudo?.(id)) || dibujoA(sin, 36);
    return { mio: escudo(mios.find((p) => p.heroeId === yo())?.faccionId, 'territorio'), suyo: escudo(faccionId, info?.tipo === 'campamentoBandidos' ? 'bandidos1' : 'territorio'), enemigo };
  };
  /** Los dos últimos pasos, para pintar entre ellos (un paso por detrás, para tener siempre los dos extremos). */
  let antes: Toma | null = null, ahora: Toma | null = null;
  const elegidos = new Set<string>();
  /** El orden de las cartas de la barra (ids de escuadras y carros): el que dejó el jugador al arrastrarlas o al guardar grupos. */
  let ordenCartas: string[] = [];
  /** Los carros tuyos elegidos (caravana; los de un campamento de bandidos no se mandan): se eligen junto a las escuadras, y el clic derecho al suelo los lleva. */
  const carrosElegidos = new Set<string>();
  const carrosTuyos = () => (info && !escena ? carros.filter((c) => c.dueno === info!.lado && !c.asegurado && (!c.tiene || c.tiene === info!.heroe)) : []);
  /** Los carros elegidos que sabe el servidor: al cambiar se le dicen, para que nadie más de tu bando los mande mientras los tengas. */
  let carrosDichos = '';
  /** Hasta cuándo (ms) parpadea la carta de cada escuadra atacada, y lo recién perdido por cada una (la barra de hombres). */
  const ataques = new Map<string, number>(), perdidas = new Map<string, Perdida>();
  /** Los grupos 1-9 (Mayús+número guarda, número elige), la última pulsación de número y el último clic en una carta (dos seguidas centran
   * la cámara), el último clic de Ctrl (su doble elige todas del mismo tipo) y si se mantiene Espacio o se dejó fijo en su sello (enseña la ruta de cada escuadra). */
  const grupos: Grupos = new Map();
  let ultimoNumero = { n: 0, t: 0 }, ultimaCarta = { n: '' as number | string, t: 0 }, ultimoCtrl = { id: '', t: 0 }, espacio = false, rutasFijas = false;
  /** Las escuadras que sigue la cámara (F), y el panel de teclas: si está abierto, qué acción espera tecla y por qué no valió la última. */
  let siguiendo: string[] = [], panelAbierto = false, cambiando: string | null = null, errorTeclas = '';
  /** Las bandas de Espacio: la ruta de cada escuadra (la manda el servidor), una banda verde en el suelo que acaba en flecha (`bandaConFlecha`). */
  const MAX_LINEAS = 256, VERDE_RUTA = 0x8fd63a;
  const lineasDestino = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_LINEAS * (6 + 3 * LADOS_DEL_CODO) * 3), 3)), new THREE.MeshBasicMaterial({
    color: VERDE_RUTA, depthTest: false, depthWrite: false, transparent: true, opacity: 0.75, side: THREE.DoubleSide, forceSinglePass: true,
    // cada píxel, una vez: donde se pisan los tramos, el codo o dos bandas, no sale más oscuro
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
  lineasDestino.frustumCulled = false;
  lineasDestino.renderOrder = 12;
  lineasDestino.visible = false;
  vista.escena.add(lineasDestino);
  // las dos, transparentes: three pinta lo opaco antes que lo transparente, y el suelo y la calzada de una aldea (transparentes) las tapaban;
  // en la pasada de lo transparente, su `renderOrder` las deja encima
  /** Las huellas de destino del trazo con el botón derecho: por escuadra, su rectángulo en el suelo y una raya hacia donde mira. */
  const huellas = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_LINEAS * 30), 3)), new THREE.LineBasicMaterial({ color: 0x7fe0a0, depthTest: false, transparent: true }));
  huellas.frustumCulled = false;
  huellas.renderOrder = 12;
  huellas.visible = false;
  vista.escena.add(huellas);
  /** Por bloque, su huella en el suelo (para elegirlo y verlo en el bosque) y un soldado por hombre que tuvo. */
  const mallas = new Map<string, THREE.Mesh>();
  const soldados = new Map<string, THREE.Group[]>();
  /** Por bloque, dónde va cada soldado (`soldados.ts`), y la figura de cada uno. */
  const tropas = new Map<string, Tropa>();
  const figuraDe = new WeakMap<Soldado, THREE.Group>();
  /** Hasta cuándo (s, `performance.now`) vuela la jabalina de cada hombre de las de jabalinas como habilidad: mientras, no la lleva en la mano. */
  const vuelaHasta = new WeakMap<Soldado, number>();
  /** Por bloque, su estandarte encima: un sprite con su lienzo, que se redibuja si cambia. */
  const barras = new Map<string, { sprite: THREE.Sprite; lienzo: HTMLCanvasElement; dibujada: string }>();
  const tropel = new Tropel();
  vista.escena.add(tropel.grupo);
  /** El tiro a distancia (`tiro.ts`; a quién dispara cada bloque y sus piedras los manda el servidor): los proyectiles que vuelan (`lanzarDisparos`)
   * y el abanico de tiro de cada bloque de tiro elegido. */
  const piedras = new Piedras();
  vista.escena.add(piedras.grupo);
  /** Bajo cada soldado de los bloques elegidos, un círculo blanco pequeño (Víctor, 2026-12-14). */
  const MAX_CIRCULOS = 1024;
  const circulos = new THREE.InstancedMesh(new THREE.RingGeometry(0.28, 0.4, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...SOBRE_EL_SUELO, color: 0xffffff, transparent: true, opacity: 0.85 }), MAX_CIRCULOS);
  circulos.frustumCulled = false;
  circulos.count = 0;
  vista.escena.add(circulos);
  const MAX_SOMBRAS = 4096;
  const sombras = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...SOBRE_EL_SUELO, color: 0x000000, transparent: true, alphaMap: difuminado() }), MAX_SOMBRAS);
  sombras.frustumCulled = false;
  sombras.count = 0;
  vista.escena.add(sombras);
  const matrizSombra = new THREE.Matrix4(), escalaSombra = new THREE.Vector3(), giroSombra = new THREE.Quaternion(), enSombra = new THREE.Vector3(), ARRIBA = new THREE.Vector3(0, 1, 0);
  const deLejos = new Map<string, boolean>();
  /** Los mismos círculos, uno por hombre, donde quedarían las escuadras: en verde las del trazo con el botón derecho, en amarillo los destinos
   * de Espacio (Víctor, 2026-12-15). Encima de todo, como sus líneas: también de las calles y los huertos de una aldea. */
  const MAX_HUELLAS = 4096;
  const anillos = (color: number) => {
    const m = new THREE.InstancedMesh(circulos.geometry, new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, transparent: true, opacity: 0.9 }), MAX_HUELLAS);
    m.frustumCulled = false;
    m.count = 0;
    m.renderOrder = 12;
    vista.escena.add(m);
    return m;
  };
  const anillosDelTrazo = anillos(0x7fe0a0), anillosDeDestino = anillos(VERDE_RUTA), matrizAnillo = new THREE.Matrix4();
  const ponerAnillos = (m: THREE.InstancedMesh, ps: { x: number; y: number }[]) => {
    if (!m.count && !ps.length) return;
    m.count = Math.min(ps.length, MAX_HUELLAS);
    for (let i = 0; i < m.count; i++) m.setMatrixAt(i, matrizAnillo.makeTranslation(ps[i]!.x, alturaDelCampo(campo, ps[i]!.x, ps[i]!.y) + 0.05, ps[i]!.y));
    // se rehace cada cuadro: sube a la tarjeta solo lo usado, no los 4096
    m.instanceMatrix.clearUpdateRanges();
    m.instanceMatrix.addUpdateRange(0, m.count * 16);
    m.instanceMatrix.needsUpdate = true;
  };
  const abanicos = new Map<string, { relleno: THREE.Mesh; raya: THREE.Mesh; clave: string }>();
  // si se corta, 5 reintentos cada 3 s (cada uno, hasta 3 s para que llegue el campo); si fallan todos, sales de la batalla (`sinConexion`)
  let ws: WebSocket, fallos = 0, cerrada = false, espera = 0;
  const mandar = (m: object) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ v: VERSION, ...m }));
  const conectar = () => {
    if (cerrada) return;
    ws = new WebSocket(`${op.url}/batalla/${op.battleId}`);
    // los mensajes largos llegan comprimidos (deflate-raw) y en binario; se abren en orden, uno detrás de otro
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      mandar({ entrar: { token: op.token } });
      // los gizmos son de la conexión: al volver, se piden otra vez
      if (gizmos?.grupo.visible) mandar({ gizmos: true });
    };
    if (fallos) espera = window.setTimeout(() => ws.close(), ENTRE_REINTENTOS_MS);
    ws.onclose = () => {
      clearTimeout(espera);
      if (cerrada || !$('.batalla-fin').hidden) return;
      if (++fallos > REINTENTOS) return sinConexion();
      aviso(`Se ha cortado la conexión. Reintento ${fallos} de ${REINTENTOS}.`);
      caja.classList.add('bt-corte');
      setTimeout(conectar, ENTRE_REINTENTOS_MS);
    };
    ws.onmessage = (e: MessageEvent) => {
      cola = cola.then(() => (typeof e.data === 'string' ? e.data : new Response(new Blob([e.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text())).then((t) => medir('mensaje (con JSON.parse)', () => alMensaje(JSON.parse(t) as DelServidor))).catch((err) => console.error('batalla: mensaje que no se abre', err));
    };
  };
  let cola = Promise.resolve();
  const alMensaje = (m: DelServidor) => {
    // ya saliste por agotar los reintentos (o vuelves después, tras recargar): fuera
    if ('error' in m && m.error === EXPULSADO) return sinConexion();
    // al volver a entrar, otro error (la batalla ya no está) cuenta como un reintento fallido
    if ('error' in m && fallos) return ws.close();
    if ('campo' in m && fallos) {
      fallos = 0;
      aviso('');
      caja.classList.remove('bt-corte');
    }
    if ('campo' in m) clearTimeout(espera);
    if ('campo' in m) {
      // al volver a entrar el servidor ya los soltó: se le dicen otra vez
      carrosDichos = '';
      // el campo llega otra vez si recibes bloques a mitad (un mercenario tuyo que se une): la cámara se queda donde está, salvo que aún no
      // tuvieras ninguno (entraste antes de que llegaran los tuyos)
      const primera = !info;
      if (!info?.tuyos.length && (primera || m.campo.tuyos.length)) mirarA(m.campo);
      if (info && paso) avisarDelMando(info.tuyos, paso.bloques, m.campo);
      if (primera) ponerLlegadas(m.campo);
      info = m.campo;
      paso = m.campo;
      if (primera) proponerElDespliegue(m.campo);
      if (primera && op.alListo) requestAnimationFrame(() => requestAnimationFrame(op.alListo!));
      const p = m.campo.spawns[m.campo.lado];
      marcoDespliegue.geometry.dispose();
      marcoDespliegue.geometry = marcoSobreElCampo(campo, m.campo.despliegue, 1.5);
      minimapa.orientar(p, m.campo.spawns[m.campo.lado === 'atacante' ? 'defensor' : 'atacante']);
      minimapa.miLado = m.campo.lado;
      minimapa.llegadas = m.campo.llegadas;
    }
    else if ('paso' in m) {
      paso = m.paso;
      lanzarDisparos(m.paso.bloques);
      if (m.paso.puertas) pintarPuertas(m.paso.puertas);
      if (m.paso.estacas) vista.empalizada(m.paso.estacas);
      if (m.paso.escalas) pintarEscalas(m.paso.escalas);
      if (m.paso.torres) pintarTorres(m.paso.torres);
      pintarAsedio();
      if (gizmos?.grupo.visible) gizmos.pintarEscuadras(m.paso.bloques);
    }
    else if ('fin' in m) acabar(m.fin);
    else if ('respuesta' in m && 'rechazo' in m.respuesta) aviso(RECHAZO[m.respuesta.rechazo]);
    else if ('error' in m) aviso(m.error);
    if (('campo' in m || 'paso' in m) && paso?.heroes) heroes = paso.heroes;
    if (!paso || !('campo' in m || 'paso' in m)) return;
    [antes, ahora] = [ahora, { t: performance.now(), bloques: paso.bloques }];
    if (antes && info) for (const a of avisosDe(antes.bloques, ahora.bloques, info.lado, escena ? (escena.trampa ? '¡Emboscada!' : 'Les llegan refuerzos.') : undefined)) avisar(a);
    if (antes && info) {
      for (const id of atacadas(antes.bloques, ahora.bloques, info.lado)) ataques.set(id, ahora.t + ATAQUE_MS);
      anotarPerdidas(perdidas, antes.bloques, ahora.bloques, ahora.t);
    }
    if (info) for (const a of avisosDeSuministros(suministros, paso.suministros, info.lado)) avisar(a);
    if (info) for (const a of avisosDeCarros(carros, paso.carros, info.lado)) avisar(a);
    if (info) for (const a of avisosDeBanderas(banderas, paso.banderas, info.lado)) avisar(a);
    suministros = paso.suministros;
    banderas = paso.banderas;
    carros = paso.carros;
    pintarSuministros();
    pintarBanderas();
    pintarCarros();
    medir('hud', () => hud(paso!.bloques));
  };
  conectar();
  // cada cuadro, los bloques entre los dos últimos pasos
  let ultimo = performance.now();
  let cuadro = requestAnimationFrame(function pintar() {
    medir('cuadro (bloques, minimapa…)', () => pintarCuadro());
    cuadro = requestAnimationFrame(pintar);
  });
  function pintarCuadro(): void {
    const t = performance.now(), dt = Math.min(0.1, (t - ultimo) / 1000);
    ultimo = t;
    if (ahora) {
      const bloques = medir('entre', () => entre(antes, ahora!, t - 1000 * PASO_S));
      medir('pintarBloques', () => pintarBloques(bloques, dt));
      pintarAlcance(bloques);
      pintarDestinos(bloques);
      // la cámara sigue a las escuadras de V, salvo que la muevas con el teclado o ya no quede ninguna en pie
      if (siguiendo.length) {
        const c = vista.moviendoConTeclado() ? null : centroDe(bloques, siguiendo);
        if (c) llevarA(c);
        else siguiendo = [];
      }
      const mira = { x: vista.mandos.target.x, y: vista.mandos.target.z }, visto = campoVisto();
      if (gizmos?.grupo.visible) gizmos.celdasCerca(mira);
      medir('minimapa', () => minimapa.pintar(bloques, suministros, banderas, carros, elegidos, visto, relacionDe));
      if (tabAbierto) grande?.pintar(bloques, suministros, banderas, carros, elegidos, visto, relacionDe);
    }
  }

  /** Las cuatro esquinas de la pantalla sobre el suelo, a la altura de lo que mira la cámara; las que dan al cielo, al fondo del campo. */
  function campoVisto(): { x: number; y: number }[] {
    const de = vista.camara.position, suelo = vista.mandos.target.y;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
      const d = new THREE.Vector3(x, y, 0.5).unproject(vista.camara).sub(de).normalize();
      const lejos = campo.jugable * 1.5, t = d.y < 0 ? Math.min(lejos, (suelo - de.y) / d.y) : lejos;
      return { x: de.x + d.x * t, y: de.z + d.z * t };
    });
  }

  /** Un aviso que pasa, en cinta junto al minimapa: verde si es bueno para ti, rojo si es malo; como mucho 3, 2 s cada uno. */
  function avisar(texto: string): void {
    const d = document.createElement('div'), lista = $('.batalla-avisos');
    d.className = `bt-cinta${/^(¡El enemigo huye|Has |.* se rehace)/.test(texto) ? ' buena' : /huye!|ha caído|te ha quitado|^El enemigo|^Se ha escapado/.test(texto) ? ' mala' : ''}`;
    d.innerHTML = `${dibujo(DIBUJO_DE_AVISO.find(([que]) => que.test(texto))?.[1] ?? 'avisos')}<span>${escapar(texto)}</span>`;
    lista.append(d);
    while (lista.children.length > AVISOS_A_LA_VEZ) lista.firstElementChild!.remove();
    setTimeout(() => d.remove(), AVISO_MS);
  }
  /** «A la carrera» pedido para lo que está elegido ahora: si la selección cambió, ya no vale. */
  const corre = () => !!carrera && mismaSeleccion(carrera, elegidos);
  /** Las elegidas que van de camino (mover o atacar, sin estar trabadas): a ellas la C les cambia el paso. */
  const enMarcha = () => enMarchaDe(paso?.bloques ?? [], elegidos, recien.hasta > performance.now() ? recien.ids : new Set());
  /** La C y el botón »: las elegidas que van de camino pasan a la carrera (o al paso, si ya corrían todas); si ninguna va, la próxima orden va corriendo. */
  function alternarCarrera(): void {
    const van = enMarcha();
    if (!van.length) carrera = corre() || !elegidos.size ? null : [...elegidos];
    else ordenar({ aLaCarrera: !van.every((b) => b.hace === 'carrera') });
  }
  /** Las que acabas de devolver: no te avisa de que su dueño las recupera. */
  const devolviendo = new Set<string>();
  const nombreDe = (h: string) => heroes.find((x) => x.id === h)?.nombre ?? 'un aliado';
  /** Al cambiar lo que mandas por una cesión (el campo llega otra vez): lo que te ceden, lo que te recuperan y lo que vuelve a ti; las elegidas que ya no mandas, fuera. */
  function avisarDelMando(antes: string[], bloques: BloqueVisto[], campo: CampoDeBatalla): void {
    const ahora = new Set(campo.tuyos), era = new Map(bloques.map((b) => [b.id, b]));
    for (const id of campo.tuyos) {
      if (antes.includes(id)) continue;
      const b = campo.bloques.find((x) => x.id === id);
      if (b?.cedida?.a === campo.heroe) avisar(`${nombreDe(b.cedida.de)} te cede ${b.nombre}`);
      else if (b && era.get(id)?.cedida?.de === campo.heroe) avisar(`Vuelve a tu mando: ${b.nombre}`);
    }
    for (const id of antes) {
      const b = era.get(id);
      if (!ahora.has(id) && b?.cedida?.a === campo.heroe && !devolviendo.delete(id)) avisar(`${nombreDe(b.cedida.de)} recupera ${b.nombre}`);
      if (!ahora.has(id)) elegidos.delete(id);
    }
  }
  /** El aviso que se queda (un rechazo, la conexión perdida) hasta la próxima orden; vacío, se quita. */
  function aviso(texto: string): void {
    const a = $('.batalla-aviso');
    a.innerHTML = `${dibujo('peligro')}<span>${escapar(texto)}</span>`;
    a.hidden = !texto;
  }

  type Trazo = { mover: { x: number; y: number }; rumbo?: number; frente?: number };
  const piezasElegidas = () => (paso ? paso.bloques.filter((b) => elegidos.has(b.id)).map((b) => piezaDeVisto(b, !!deTiro(b.tropaId))) : []);
  /** Dónde queda cada escuadra elegida con una orden de mover (el mismo reparto que hace el servidor). */
  const sitiosDe = (a: Trazo) => (info ? sitiosDeMover(piezasElegidas(), a, info.jugable / 2 - 1) : null);
  const ordenar = (accion: object) => {
    if (!elegidos.size) return;
    aviso('');
    if ('mover' in accion || 'atacar' in accion) recien = { ids: new Set(elegidos), hasta: performance.now() + RECIEN_MS };
    if ('atacar' in accion && consejos) consejos.ataco = true;
    mandar({ orden: { id: ++ordenes, bloques: [...elegidos], accion } });
  };
  /** Los consejos del campamento de bandidos de nivel 1 (`consejos.ts`), con los que ya hiciste en otras batallas. */
  let consejos: Consejos | null = null;
  /** La escena del campamento de bandidos, si la tiene: su objetivo, en la preparación, y el aviso de los que salen de donde no se veían. */
  const escena = escenaDeBandidos(op.ticket);
  /** Elige `ids` (sumándolas a las que ya hay, o en su lugar) y rehace el HUD. */
  const poner = (ids: string[], sumar = false) => {
    if (!sumar) [elegidos, carrosElegidos].forEach((x) => x.clear());
    for (const id of ids) (carros.some((c) => c.id === id) ? carrosElegidos : elegidos).add(id);
    if (paso) hud(paso.bloques);
  };
  /** Clic en los botones de encima de las cartas. */
  $('.bc-pestanas').onclick = (e) => {
    const boton = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (boton?.dataset.grupo) poner([...(grupos.get(Number(boton.dataset.grupo)) ?? [])]);
    else if (boton?.dataset.agrupar) agrupar(Number(boton.dataset.agrupar));
    else if (boton?.dataset.ejercito !== undefined) elegirTodas();
    else if (boton) saltarAOciosa();
  };
  /** Guarda las elegidas en el grupo `n` y junta sus cartas. */
  function agrupar(n: number): void {
    grupos.set(n, new Set(elegidos));
    ordenCartas = juntarGrupo(ordenCartas, elegidos);
    if (paso) hud(paso.bloques);
  }
  const elegirTodas = () => paso && info && poner([...todas(paso.bloques, info.tuyos), ...carrosTuyos().map((c) => c.id)]);
  /** La siguiente escuadra ociosa: la elige y centra la cámara en ella. */
  function saltarAOciosa(): void {
    if (!paso || !info || paso.fase !== 'en_curso') return;
    const id = siguiente(ociosas(paso.bloques, info.tuyos), [...elegidos][0]), b = paso.bloques.find((x) => x.id === id);
    if (!b) return;
    poner([b.id]);
    centrar(b);
  }
  /** Las que acaban de recibir una orden de mover o atacar, y hasta cuándo se pinta su ruta como con Espacio (tras el clic, hasta que llega el paso
   * con la ruta nueva y un segundo más). */
  let recien = { ids: new Set<string>(), hasta: 0 };
  const RECIEN_MS = 1800, FUNDIDO_MS = 700;
  /** Con Espacio mantenido, la ruta de cada escuadra: de donde está a su primer punto, y de ahí a los siguientes, en flecha al final; y, si
   * acaba en un sitio (no en un enemigo), sus hombres allí. */
  function pintarDestinos(bloques: BloqueVisto[]): void {
    // con Espacio, todas; un momento tras una orden de mover o atacar, las que la recibieron (Víctor, 2026-12-16)
    const queda = recien.hasta - performance.now(), todasSeVen = espacio || rutasFijas, vistos = todasSeVen ? bloques : queda > 0 ? bloques.filter((b) => recien.ids.has(b.id)) : [];
    // la de tras una orden se desvanece al final, no se quita de golpe (Víctor, 2026-12-16)
    const fundido = todasSeVen ? 1 : Math.min(1, queda / FUNDIDO_MS);
    (lineasDestino.material as THREE.MeshBasicMaterial).opacity = 0.75 * fundido;
    (anillosDeDestino.material as THREE.MeshBasicMaterial).opacity = 0.9 * fundido;
    const lineas = tramosDeRuta(vistos).slice(0, MAX_LINEAS);
    lineasDestino.visible = lineas.length > 0;
    /** Hacia dónde mirará al llegar la que va a un sitio: la de la orden o, sin ella, hacia donde andaba. */
    const rumboFinal = (b: BloqueVisto) => {
      const fin = b.ruta.at(-1)!, antes = b.ruta.at(-2) ?? b;
      return b.sitioFinal!.rumbo ?? (fin.x === antes.x && fin.y === antes.y ? b.rumbo : Math.atan2(fin.y - antes.y, fin.x - antes.x));
    };
    // shortcut: con los hombres de frente de ahora, que son los de la orden en curso; los de una orden en cola (Mayús), si los cambia, no se ven
    ponerAnillos(anillosDeDestino, !lineasDestino.visible ? [] : vistos.filter((b) => b.sitioFinal && b.ruta.length && viva(b)).flatMap((b) => hombresEn(b, { ...b.ruta.at(-1)!, rumbo: rumboFinal(b) })));
    if (!lineasDestino.visible) return;
    const pos = lineasDestino.geometry.getAttribute('position') as THREE.BufferAttribute;
    const porId = new Map(bloques.map((b) => [b.id, b]));
    let i = 0;
    for (const { id, desde, hasta: h, fin } of lineas) {
      // el último tramo acaba antes de la huella de destino: la formación que quedará allí o el enemigo al que va (el que está en ese punto)
      const b = porId.get(id)!, enemigo = fin && !b.sitioFinal ? bloques.find((e) => e.lado !== b.lado && viva(e) && Math.hypot(e.x - h.x, e.y - h.y) < 3) : undefined;
      const huella = !fin ? null : b.sitioFinal ? { rumbo: rumboFinal(b), frente: b.frente, fondo: b.fondo } : enemigo ?? null;
      const hasta = huella ? antesDeLaHuella(desde, h, huella) : h;
      if (!hasta) continue;
      const xy = bandaConFlecha(desde, hasta, fin);
      for (let k = 0; k < xy.length; k += 2) pos.setXYZ(i++, xy[k]!, alturaDelCampo(campo, xy[k]!, xy[k + 1]!) + 0.3, xy[k + 1]!);
    }
    pos.needsUpdate = true;
    lineasDestino.geometry.setDrawRange(0, i);
  }
  /** Los modos que pueden usar las escuadras elegidas, y el contrario del que tienen ahora todas las que lo usan. */
  const alternarModo = (modo: Modo) => {
    const m = modosDe(paso?.bloques.filter((b) => elegidos.has(b.id)) ?? []).find((x) => x.modo === modo);
    if (m) ordenar({ modo: { cual: modo, activo: !m.activo } });
  };
  /** Pinta (o esconde, con `null`) las huellas de destino de las elegidas para un trazo. */
  function pintarHuellas(a: Required<Trazo> | null): void {
    const sitios = a && elegidos.size ? sitiosDe(a) : null;
    huellas.visible = !!sitios;
    ponerAnillos(anillosDelTrazo, sitios ? (paso?.bloques ?? []).filter((b) => sitios.has(b.id)).flatMap((b) => hombresEn(b, { ...sitios.get(b.id)!, rumbo: a!.rumbo }, sitios.get(b.id)!.columnas)) : []);
    if (!sitios) return;
    const pos = huellas.geometry.getAttribute('position') as THREE.BufferAttribute;
    let i = 0;
    const v = (x: number, y: number) => pos.setXYZ(i++, x, alturaDelCampo(campo, x, y) + 1, y);
    const f = { x: Math.cos(a!.rumbo), y: Math.sin(a!.rumbo) };
    // de cada escuadra, sus hombres son los círculos (arriba); aquí, la raya de su centro hacia donde mirará, que pasa de su primera fila
    for (const p of piezasElegidas().slice(0, MAX_LINEAS)) {
      const s = sitios.get(p.id)!, fo = (Math.ceil(p.soldados / s.columnas!) * p.filas) / 2;
      v(s.x, s.y); v(s.x + f.x * (fo + 3), s.y + f.y * (fo + 3));
    }
    pos.needsUpdate = true;
    huellas.geometry.setDrawRange(0, i);
  }
  /** El trazo de arrastrar el botón derecho de `a` a `b` (puntos del suelo): su centro, su longitud y, hacia la izquierda de quien lo traza, adonde miran. */
  const trazoDe = (a: { x: number; y: number }, b: { x: number; y: number }): Required<Trazo> => ({ mover: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, rumbo: Math.atan2(a.x - b.x, b.y - a.y), frente: Math.hypot(b.x - a.x, b.y - a.y) });
  /** Una orden de mover o atacar: a la carrera si se pidió (doble clic derecho) o si está encendido «A la carrera», que se apaga; con `encadenar`
   * (Mayús+clic derecho), detrás de la que lleva. */
  const ordenarAndando = (accion: object, correr: boolean, encadenar: boolean) => {
    ordenar({ ...accion, correr: correr || corre(), encadenar });
    carrera = null;
  };
  /** Arrastrar una carta con el izquierdo (más de 6 px) la cambia de sitio en la fila; el clic que acaba el arrastre no elige. */
  const cartasEl = $('.bc-cartas');
  /** El arrastre de una carta: dónde empezó, cuánto se ha corrido (sujeta a las de su dueño: `min`/`max`) y ante qué carta caería. */
  let arrastre: { id: string; x: number; y: number; dx: number; min: number; max: number; antes: string | null; mueve: boolean } | null = null, sinClic = false;
  /** Las cartas del mismo dueño que la arrastrada: no sale de ellas. */
  const cartasDeTropa = () => Array.from(cartasEl.querySelectorAll<HTMLElement>('.bc-estera')).map((e) => Array.from(e.querySelectorAll<HTMLElement>('.bc-carta:not(.bc-carro)'))).find((cs) => cs.some((c) => idDeCarta(c) === arrastre?.id)) ?? [];
  const idDeCarta = (el: EventTarget | null) => { const d = (el as HTMLElement | null)?.closest<HTMLElement>('.bc-carta'); return d?.dataset.bloque ?? d?.dataset.recuperar ?? d?.dataset.carro ?? null; };
  function marcarArrastre(): void {
    if (!arrastre?.mueve) return;
    const { id: suya, dx, antes } = arrastre, tropas = cartasDeTropa();
    tropas.forEach((el, i) => {
      const id = idDeCarta(el), mia = id === suya;
      el.classList.toggle('arrastrada', mia);
      el.style.translate = mia ? `${dx}px 0` : '';
      el.classList.toggle('antes', id === antes);
      el.classList.toggle('despues', antes === null && i === tropas.length - 1);
    });
  }
  const moverArrastre = (e: PointerEvent) => {
    if (!arrastre || (!arrastre.mueve && Math.hypot(e.clientX - arrastre.x, e.clientY - arrastre.y) < 6)) return;
    arrastre.mueve = true;
    arrastre.dx = Math.min(arrastre.max, Math.max(arrastre.min, e.clientX - arrastre.x));
    const otras = cartasDeTropa().flatMap((el) => { const id = idDeCarta(el), r = el.getBoundingClientRect(); return id && id !== arrastre!.id ? [{ id, centro: r.left + r.width / 2 }] : []; });
    arrastre.antes = antesDeX(otras, arrastre.x + arrastre.dx);
    marcarArrastre();
  };
  const soltarArrastre = () => {
    window.removeEventListener('pointermove', moverArrastre);
    const a = arrastre;
    arrastre = null;
    if (!a?.mueve) return;
    ordenCartas = moverCarta(ordenCartas, a.id, a.antes);
    const nuevos = gruposAlSoltar(ordenCartas, grupos, a.id);
    grupos.clear();
    for (const [n, g] of nuevos) grupos.set(n, g);
    sinClic = true;
    setTimeout(() => (sinClic = false), 0);
    delete cartasEl.dataset.html; // las marcas del arrastre se van al rehacerlas
    if (paso) hud(paso.bloques);
  };
  cartasEl.addEventListener('pointerdown', (e) => {
    // los carros no se arrastran: van fijos a la derecha
    const carta = (e.target as HTMLElement).closest<HTMLElement>('.bc-carta:not(.bc-carro)'), id = idDeCarta(carta);
    // con el dedo, arrastrar corre la fila
    if (e.button !== 0 || e.pointerType === 'touch' || !carta || !id) return;
    const r = carta.getBoundingClientRect(), barra = carta.parentElement!.getBoundingClientRect();
    arrastre = { id, x: e.clientX, y: e.clientY, dx: 0, min: barra.left - r.left, max: barra.right - r.right, antes: null, mueve: false };
    window.addEventListener('pointermove', moverArrastre);
    window.addEventListener('pointerup', soltarArrastre, { once: true });
  });
  cartasEl.addEventListener('click', (e) => { if (sinClic) [e.stopImmediatePropagation(), sinClic = false]; }, true);
  /** Clic en una carta: la elige (Mayús suma, Ctrl suma o quita); en el nombre de su dueño, todas las suyas; en el riel, las órdenes y las formaciones. */
  $('.bc-cartas').onclick = (e) => {
    const dueno = (e.target as HTMLElement).closest('[data-todas]');
    if (dueno) return poner(Array.from(dueno.parentElement!.querySelectorAll<HTMLElement>('[data-bloque]'), (c) => c.dataset.bloque!), e.shiftKey || e.ctrlKey || e.metaKey);
    const cedida = (e.target as HTMLElement).closest<HTMLElement>('[data-recuperar]')?.dataset.recuperar;
    if (cedida) return mandar({ orden: { id: ++ordenes, bloques: [cedida], accion: { recuperar: true } } });
    const carro = (e.target as HTMLElement).closest<HTMLElement>('[data-carro]')?.dataset.carro;
    if (carro) {
      elegir(carrosElegidos, carro, e);
      elegir(elegidos, null, e);
      pintarCarros();
      if (paso) hud(paso.bloques);
      return;
    }
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-bloque]')?.dataset.bloque;
    if (!id) return;
    elegir(elegidos, id, e);
    elegir(carrosElegidos, null, e);
    pintarCarros();
    // doble clic en una carta: la vista se centra en esa escuadra
    const b = esDoble(ultimaCarta, id, e.timeStamp) ? paso?.bloques.find((x) => x.id === id) : undefined;
    ultimaCarta = { n: b ? '' : id, t: e.timeStamp };
    if (b) centrar(b);
    if (paso) hud(paso.bloques);
  };
  $('.bc-riel').onclick = (e) => {
    const boton = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!boton || boton.disabled) return;
    const que = boton.dataset.orden;
    if (boton.dataset.f) ordenar({ formacion: boton.dataset.f });
    else if (que === 'alto') ordenar({ alto: true });
    else if (que === 'retirada') ordenar({ retirada: true });
    else if (boton.dataset.modo) alternarModo(boton.dataset.modo as Modo);
    else if (que === 'carrera') alternarCarrera();
    else if (que === 'jabalinas') ordenar({ jabalinas: true });
    else if (que === 'recargar') ordenar({ recargar: true });
    else if (que === 'empujar') ordenar({ empujar: true });
    else if (que === 'ceder') cediendo = !cediendo;
    else if (que === 'devolver') {
      for (const id of elegidos) devolviendo.add(id);
      ordenar({ recuperar: true });
    }
    else if (boton.dataset.ceder) {
      cediendo = false;
      ordenar({ ceder: { a: boton.dataset.ceder } });
    }
    if (paso) hud(paso.bloques);
  };
  $('.bt-metas').onclick = (e) => {
    if (!(e.target as HTMLElement).closest('[data-listo]')) return;
    listo = true;
    aviso('');
    recordarDespliegue();
    mandar({ orden: { id: ++ordenes, bloques: [], accion: { listo: true } } });
    if (paso) hud(paso.bloques);
  };
  /** Los sellos de arriba a la izquierda. Pedir la rendición, tras confirmarlo; retirar el voto, a la primera. */
  $('.bt-mandos').onclick = (e) => {
    const que = (e.target as HTMLElement).closest<HTMLElement>('[data-mando]')?.dataset.mando;
    if (que === 'bandos') return abrirTab(true);
    if (que === 'teclas') return abrirPanel(true);
    if (que === 'rutas') rutasFijas = !rutasFijas;
    else if (que === 'pedir' || (que === 'rendirse' && rindo)) {
      [rindo, pidiendo] = [!rindo, false];
      mandar({ orden: { id: ++ordenes, bloques: [], accion: { rendirse: rindo } } });
    } else if (que) pidiendo = que === 'rendirse' && !pidiendo;
    if (paso) hud(paso.bloques);
  };
  /** En una caravana, el círculo de llegada de cada bando y el rectángulo en el que salen sus carros, del color de su bando. */
  function ponerLlegadas(c: CampoDeBatalla): void {
    for (const lado of ['atacante', 'defensor'] as const) {
      const color = () => new THREE.MeshBasicMaterial({ color: lado === c.lado ? AZUL : ROJO, ...SOBRE_EL_SUELO, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
      const l = c.llegadas?.[lado], a = c.arranques?.[lado];
      for (const g of [l && aroSobreElCampo(campo, l.x, l.y, l.radio - 1.2, l.radio), a && marcoSobreElCampo(campo, a, 1)]) {
        if (!g) continue;
        const borde = new THREE.Mesh(g, color());
        borde.renderOrder = 9;
        vista.escena.add(borde);
      }
    }
  }
  /** Los carros del último paso y, por cada uno, su figura, su círculo de influencia (del color de quien lo controla; amarillo si se disputa
   * o si lo tienes elegido) y su barra (la conquista, del color de quien lo toma, o la cuenta de asegurar, en blanco). */
  /** Las hojas de las puertas del fuerte (el fuerte de la batalla va sin las suyas): la cerrada, de pie en su boca; la abierta, cada hoja girada
   * 90° sobre su gozne; la rota, tumbada a ras del suelo en el paso, más oscura. En la plaza de piedra, las de la visita (`hojasDePiedra`): llenan
   * el hueco, de su madera y con sus bandas, en la cara de fuera del muro (donde las cierra el servidor, `alzarMuro`). */
  const piedra = plaza && plaza.nivel >= 2 ? hojasDePiedra(Math.max(1, Math.min(5, Math.floor(plaza.visita?.epoca?.era ?? 1))), plaza.nivel) : null;
  const hojas = new Map<string, THREE.Group>();
  function pintarPuertas(ps: PuertaVisto[]): void {
    for (const p of ps) {
      const boca = bocas[Number(p.id.split('-')[1])];
      if (!boca) continue;
      let h = hojas.get(p.id);
      if (!h) {
        // dos hojas de tablones (con sus juntas) y dos travesaños cada una, de 5 m de alto desde su pie (en la plaza de piedra, las de la visita),
        // cada una colgada de su gozne
        const ancho = Math.hypot(boca.b.x - boca.a.x, boca.b.y - boca.a.y) + (piedra ? 0 : 0.6), l = ancho / 2 - 0.05, k = CIUDAD3D.metrosPorUl;
        const alto = piedra ? (piedra.paso - 0.05) * k : 5, tabla = new THREE.MeshLambertMaterial({ color: piedra?.color ?? COLOR.madera });
        const oscura = new THREE.MeshLambertMaterial({ color: piedra?.banda ?? COLOR.maderaOscura });
        h = new THREE.Group();
        for (const lado of [-1, 1]) {
          const gozne = new THREE.Group();
          gozne.position.x = (lado * ancho) / 2;
          gozne.userData.lado = lado;
          const caja = (m: THREE.Material, x: number, y: number, a: number, b: number, c: number) => {
            const t = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m);
            t.position.set(-lado * (l / 2 + 0.05) + x, y, 0);
            gozne.add(t);
          };
          caja(tabla, 0, 0.05 * (piedra ? k : 0) + alto / 2, l, alto, 0.3);
          if (piedra) for (let b = 0; b < piedra.bandas; b++) caja(oscura, 0, (0.05 + (piedra.alto * (b + 0.5)) / piedra.bandas) * k, l + 0.05, 0.08 * k, 0.45);
          else {
            for (let i = 1; i < 4; i++) caja(oscura, -l / 2 + (i * l) / 4, 2.5, 0.06, 5, 0.34);
            for (const y of [1.25, 3.5]) caja(oscura, 0, y, l * 0.96, 0.35, 0.45);
          }
          h.add(gozne);
        }
        h.rotation.order = 'YXZ';
        h.rotation.y = -Math.atan2(boca.b.y - boca.a.y, boca.b.x - boca.a.x);
        h.userData.tabla = tabla;
        h.userData.color = piedra?.color ?? COLOR.madera;
        vista.escena.add(h);
        hojas.set(p.id, h);
      }
      const abierta = p.abierta && !p.rota;
      for (const g of h.children) g.rotation.y = abierta ? (g.userData.lado * Math.PI) / 2 : 0;
      h.position.set(p.x, alturaDelCampo(campo, p.x, p.y) + (p.rota ? 0.25 : 0), p.y);
      h.rotation.x = p.rota ? -Math.PI / 2 : 0;
      (h.userData.tabla as THREE.MeshLambertMaterial).color.setHex(p.rota ? COLOR.maderaOscura : h.userData.color);
    }
  }
  /** Los juegos de escalas (docs/Batallas_Por_Individuos.md, «Las escalas»): cuatro escalas juntas, tiradas en el suelo, a cuestas sobre su escuadra
   * (`llevadas`: las pinta `pintarBloques`, sobre sus hombres), alzándose, apoyadas en el muro o rotas; y la que se va a apoyar (`fantasma`), verde
   * donde vale y roja donde no. */
  const LARGO_ESCALA = 16, figuraEscala = mergeGeometries([-2.25, -0.75, 0.75, 2.25].flatMap((cx) => [
    ...[-0.4, 0.4].map((l) => new THREE.BoxGeometry(0.12, 0.12, LARGO_ESCALA).translate(cx + l, 0, LARGO_ESCALA / 2)),
    ...Array.from({ length: 34 }, (_, i) => new THREE.BoxGeometry(0.8, 0.07, 0.07).translate(cx, 0, 0.4 + i * 0.46)),
  ]))!;
  const figurasEscala = new Map<string, THREE.Mesh>(), llevadas = new Map<string, THREE.Mesh>();
  const nuevaEscala = (m: THREE.Material) => { const g = new THREE.Mesh(figuraEscala, m); vista.escena.add(g); return g; };
  /** Pone la escala `g` con su pie en `pie`, a `alto` m, hacia `rumbo` y alzada `alzada` rad, de `largo` m. */
  const posar = (g: THREE.Object3D, pie: { x: number; y: number }, alto: number, rumbo: number, alzada: number, largo = LARGO_ESCALA) => {
    g.position.set(pie.x, alto, pie.y);
    g.rotation.set(-alzada, Math.PI / 2 - rumbo, 0, 'YXZ');
    g.scale.set(1, 1, largo / LARGO_ESCALA);
  };
  /** La escala apoyada en el sitio `c`: su pie (en el suelo, `ESCALA.fuera` m fuera de la cara del muro), su alto, lo que sube y su largo. */
  const apoyo = (c: NonNullable<EscalaVisto['sitio']>) => {
    const ux = Math.cos(c.giro), uy = Math.sin(c.giro), pie = { x: c.x - (ux * c.ancho) / 2, y: c.y - (uy * c.ancho) / 2 }, alto = alturaDelCampo(campo, pie.x, pie.y);
    const arriba = alturaArriba(c.x + ux * (c.ancho / 2 - ESCALA.dentro / 2), c.y + uy * (c.ancho / 2 - ESCALA.dentro / 2)) ?? alto + 14, sube = arriba + 0.8 - alto;
    return { pie, alto, sube, alzada: Math.atan2(sube, ESCALA.fuera), largo: Math.hypot(sube, ESCALA.fuera) + 0.6 };
  };
  /** La altura de quien trepa por una escala apoyada en (x, y): de su pie a lo alto del muro; null si no está en ninguna (o ya pisa el muro). */
  const alturaEnEscala = (x: number, y: number): number | null => {
    for (const e of paso?.escalas ?? []) {
      const c = e.estado === 'puesta' ? e.sitio : undefined;
      if (!c) continue;
      const u = (x - c.x) * Math.cos(c.giro) + (y - c.y) * Math.sin(c.giro), v = -(x - c.x) * Math.sin(c.giro) + (y - c.y) * Math.cos(c.giro);
      if (Math.abs(v) > c.fondo / 2 || u < -c.ancho / 2 || u > c.ancho / 2 - ESCALA.dentro) continue;
      const a = apoyo(c);
      return a.alto + (a.sube * (u + c.ancho / 2)) / ESCALA.fuera;
    }
    // por dentro de una torre arrimada, de su espalda a lo alto del muro
    for (const t of paso?.torres ?? []) {
      const c = t.estado === 'arrimada' && t.sitio !== undefined && obra ? subidaDeTorre(obra.asedio[t.sitio]!) : undefined;
      if (!c) continue;
      const u = (x - c.x) * Math.cos(c.giro) + (y - c.y) * Math.sin(c.giro), v = -(x - c.x) * Math.sin(c.giro) + (y - c.y) * Math.cos(c.giro);
      if (Math.abs(v) > c.fondo / 2 || Math.abs(u) > c.ancho / 2 - TORRE.entra) continue;
      const pie = alturaDelCampo(campo, t.x, t.y), arriba = alturaArriba(c.x + Math.cos(c.giro) * (c.ancho / 2), c.y + Math.sin(c.giro) * (c.ancho / 2)) ?? pie + 12;
      return pie + ((arriba - pie) * (u + c.ancho / 2)) / (c.ancho - TORRE.entra);
    }
    return null;
  };
  function pintarEscalas(es: EscalaVisto[]): void {
    llevadas.clear();
    for (const e of es) {
      let g = figurasEscala.get(e.id);
      if (!g) figurasEscala.set(e.id, (g = nuevaEscala(new THREE.MeshLambertMaterial({ color: COLOR.madera }))));
      (g.material as THREE.MeshLambertMaterial).color.setHex(e.estado === 'rota' ? COLOR.maderaOscura : COLOR.madera);
      if ((e.estado === 'apoyando' || e.estado === 'puesta') && e.sitio) {
        const a = apoyo(e.sitio);
        posar(g, a.pie, a.alto, e.sitio.giro, e.estado === 'puesta' ? a.alzada : a.alzada * (e.apoyo ?? 0), a.largo);
      } else if (e.estado === 'llevada' && e.lleva) llevadas.set(e.lleva, g);
      else {
        // tirada: la rota, partida (algo ladeada)
        posar(g, { x: e.x - (Math.cos(e.rumbo) * LARGO_ESCALA) / 2, y: e.y - (Math.sin(e.rumbo) * LARGO_ESCALA) / 2 }, alturaDelCampo(campo, e.x, e.y) + 0.1, e.rumbo, 0);
        g.rotation.z = e.estado === 'rota' ? 0.25 : 0;
      }
    }
  }
  /** Las torres de asedio (docs/Batallas_Por_Individuos.md, «Las torres de asedio»): de madera, con su puente arriba, alzado, hasta que se
   * arriman y lo bajan sobre el muro; la rota, oscura, caída de lado. Y los sitios marcados donde se arriman, en el suelo, para los dos bandos. */
  const figurasTorre = new Map<string, TorreMontada>();
  const carriles = (obra?.asedio ?? []).map((s) => {
    const largo = TORRE.carril, c = { x: s.x + s.nx * (s.cara + largo / 2), y: s.y + s.ny * (s.cara + largo / 2) };
    const g = new THREE.Mesh(new THREE.PlaneGeometry(TORRE.lado + 2, largo).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8a40a0, transparent: true, opacity: 0.22, depthWrite: false }));
    g.position.set(c.x, alturaDelCampo(campo, c.x, c.y) + 0.08, c.y);
    g.rotation.y = Math.PI / 2 - Math.atan2(s.ny, s.nx);
    vista.escena.add(g);
    return g.material;
  });
  /** Lo que ha de subir una torre arrimada en el sitio `s`: el paso del muro (y su pretil) sobre el suelo donde se arrima. */
  const altoDeTorre = (s: SitioDeTorre): number => {
    const c = { x: s.x + s.nx * (s.cara + TORRE.lado / 2), y: s.y + s.ny * (s.cara + TORRE.lado / 2) }, pie = alturaDelCampo(campo, c.x, c.y);
    return (alturaArriba(s.x - s.nx * (s.cara - 1), s.y - s.ny * (s.cara - 1)) ?? pie + 10) - pie + 1.1;
  };
  /** El ariete (docs/Batallas_Por_Individuos.md, «El ariete»): su tronco se balancea mientras golpea una puerta; roto, un montón de maderos. */
  const figurasAriete = new Map<string, ArieteMontado>();
  function pintarAriete(t: TorreVisto): void {
    let f = figurasAriete.get(t.id);
    if (!f) {
      figurasAriete.set(t.id, (f = montarAriete()));
      vista.escena.add(f.grupo);
    }
    f.grupo.position.set(t.x, alturaDelCampo(campo, t.x, t.y), t.y);
    f.grupo.rotation.y = -t.rumbo;
    [f.entera.visible, f.rota.visible] = [t.estado !== 'rota', t.estado === 'rota'];
    // shortcut: se balancea al ritmo de los pasos que llegan (unos 10 por s); moverlo en cada cuadro si se ve a saltos
    f.tronco.rotation.z = t.golpea ? Math.sin((performance.now() / 1000) * Math.PI * 2 * 0.7) * 0.35 : 0;
  }
  function pintarTorres(ts: TorreVisto[]): void {
    ts.forEach((t) => {
      if (t.ariete) return pintarAriete(t);
      let f = figurasTorre.get(t.id);
      if (!f) {
        // su alto, el del paso del muro (y su pretil) sobre el suelo donde se arrima, en el más alto de sus sitios (en cuesta, `plazaSobreRelieve`)
        figurasTorre.set(t.id, (f = montarTorre(Math.max(...obra!.asedio.map(altoDeTorre)))));
        vista.escena.add(f.grupo);
      }
      const rota = t.estado === 'rota';
      f.grupo.position.set(t.x, alturaDelCampo(campo, t.x, t.y), t.y);
      f.grupo.rotation.y = -t.rumbo;
      [f.entera.visible, f.rota.visible] = [!rota, rota];
      // el puente: alzado mientras va, arriba; bajado sobre el muro al arrimarla, a la altura de su borde
      f.puente.rotation.z = t.estado === 'arrimada' ? 0 : Math.PI / 2;
      f.puente.position.y = (t.estado === 'arrimada' && t.sitio !== undefined ? altoDeTorre(obra!.asedio[t.sitio]!) : f.alto) + 0.2;
      f.atar();
    });
  }
  /** La torre parada (con `todas`, en cualquier estado) bajo (x, y) de la pantalla, o null; y el sitio marcado en cuyo carril cae, o -1. */
  const torreEn = (x: number, y: number, todas = false) => {
    const q = paso?.torres?.length ? sueloXY(x, y) : null;
    return (q && paso!.torres!.find((t) => (todas || t.estado === 'parada') && Math.hypot(q.x - t.x, q.y - t.y) <= TORRE.lado * 0.75)) || null;
  };
  const carrilEn = (x: number, y: number) => {
    const q = obra?.asedio.length ? sueloXY(x, y) : null;
    return q ? obra!.asedio.findIndex((s) => enCarril(s, q)) : -1;
  };
  /** Las escuadras tuyas elegidas que empujan una torre (o, con `ariete`, el ariete). */
  const conTorre = (ariete = false) => (paso?.torres ?? []).flatMap((t) => (t.lleva && t.estado === 'empujada' && !!t.ariete === ariete && elegidos.has(t.lleva) ? [t.lleva] : []));
  /** La puerta cerrada del otro bando junto a cuya hoja cae el clic en (x, y) de la pantalla, o null. */
  const puertaAjenaEn = (x: number, y: number) => {
    const q = paso?.puertas?.length && info ? sueloXY(x, y) : null;
    return (q && paso!.puertas!.find((p) => p.dueno !== info!.lado && !p.abierta && Math.hypot(p.x - q.x, p.y - q.y) < 6)) || null;
  };
  /** Las escuadras tuyas elegidas que llevan escala. */
  const conEscala = () => (paso?.escalas ?? []).flatMap((e) => (e.lleva && elegidos.has(e.lleva) && e.estado !== 'puesta' ? [e.lleva] : []));
  /** El juego de escalas tirado (con `todas`, también roto, a cuestas o puesto: este, por su caja) bajo (x, y) de la pantalla, o null. */
  const juegoEn = (x: number, y: number, todas = false) => {
    const q = paso?.escalas?.length ? sueloXY(x, y) : null;
    return (q && paso!.escalas!.find((e) => {
      if (todas && e.estado === 'puesta' && e.sitio) {
        const s = e.sitio, u = (q.x - s.x) * Math.cos(s.giro) + (q.y - s.y) * Math.sin(s.giro), v = -(q.x - s.x) * Math.sin(s.giro) + (q.y - s.y) * Math.cos(s.giro);
        return Math.abs(u) <= s.ancho / 2 && Math.abs(v) <= s.fondo / 2;
      }
      const u = (q.x - e.x) * Math.cos(e.rumbo) + (q.y - e.y) * Math.sin(e.rumbo), v = -(q.x - e.x) * Math.sin(e.rumbo) + (q.y - e.y) * Math.cos(e.rumbo);
      return (e.estado === 'suelo' || (todas && e.estado !== 'apoyando' && e.estado !== 'puesta')) && Math.abs(u) <= LARGO_ESCALA / 2 && Math.abs(v) <= 4;
    })) || null;
  };
  /** Dónde iría la escala si se pincha `p` en el muro, como lo mira el servidor (con su mismo suelo, que se calcula la primera vez). */
  let pisaFuera: ((p: { x: number; y: number }) => boolean) | null = null;
  const sitioEn = (p: { x: number; y: number }) => {
    if (!obra || !trazado) return null;
    pisaFuera ??= pisaEn(sueloDe(op.ticket, campo).noSePisa);
    return sitioDeEscala(obra, trazado.banderas.defensor, pisaFuera, p, [...(paso?.escalas ?? []).flatMap((e) => (e.sitio && !(e.lleva && elegidos.has(e.lleva)) ? [e.sitio] : [])), ...reservados(paso?.torres, obra.asedio)]);
  };
  const fantasma = nuevaEscala(new THREE.MeshBasicMaterial({ color: 0x40c040, transparent: true, opacity: 0.45, depthWrite: false }));
  fantasma.visible = false;
  /** La escala que se va a apoyar donde está el ratón (x, y), con escuadras con escala elegidas: verde si vale, roja si no. */
  function enseñarFantasma(m: { x: number; y: number } | null): void {
    const s = m && conEscala().length ? sitioEn(m) : null;
    fantasma.visible = !!s;
    if (!s) return;
    const a = apoyo(s.c);
    posar(fantasma, a.pie, a.alto, s.c.giro, a.alzada, a.largo);
    (fantasma.material as THREE.MeshBasicMaterial).color.setHex(s.vale ? 0x40c040 : 0xd03030);
  }
  /** La puerta tuya del fuerte (no rota) junto a cuya hoja cae el clic en (x, y) de la pantalla, o null. */
  const puertaEn = (x: number, y: number) => {
    const q = paso?.puertas?.length && info ? sueloXY(x, y) : null;
    return (q && paso!.puertas!.find((p) => p.dueno === info!.lado && !p.rota && Math.hypot(p.x - q.x, p.y - q.y) < 4)) || null;
  };
  /** Lo que haría el clic derecho con el asedio bajo (x, y) (`m`, lo alto del muro ahí), en su mismo orden: la pieza que coge, la puerta que
   * rompe el ariete, el carril adonde va la torre o el muro donde se apoya la escala; con su rótulo y si vale. Solo el atacante, con elegidas. */
  type Apuntado = { texto: string; vale: boolean; pieza?: TorreVisto | EscalaVisto; puerta?: PuertaVisto; carril?: number };
  function asedioBajo(x: number, y: number, m: { x: number; y: number } | null): Apuntado | null {
    if (info?.lado !== 'atacante' || !paso || !elegidos.size) return null;
    const pieza = m ? null : juegoEn(x, y, true) ?? torreEn(x, y, true);
    const conEscalas = pieza ? conEscala() : [], empujan = pieza ? [...conTorre(), ...conTorre(true)] : [];
    const r = pieza && cogerPieza({ tipo: 'caidas' in pieza ? 'escalas' : pieza.ariete ? 'ariete' : 'torre', estado: pieza.estado, lleva: pieza.lleva }, paso.bloques.filter((b) => elegidos.has(b.id)).map((b) => ({ id: b.id, aPie: !(b.tropaId in CATEGORIA), arriba: alturaArriba(b.x, b.y) !== null, carga: conEscalas.includes(b.id) ? 'escalas' : empujan.includes(b.id) ? 'torre' : undefined })));
    if (r) return { ...r, pieza: pieza! };
    const puerta = conTorre(true).length ? puertaAjenaEn(x, y) : null;
    if (puerta) return { texto: 'Clic derecho: romper la puerta', vale: true, puerta };
    const carril = conTorre().length ? carrilEn(x, y) : -1;
    if (carril >= 0) return carrilLibre(carril) ? { texto: 'Clic derecho: arrimar la torre', vale: true, carril } : { texto: 'Ese sitio ya lo tiene otra torre', vale: false, carril };
    if (m && conEscala().length) return sitioEn(m)?.vale ? { texto: 'Clic derecho: apoyar la escala', vale: true } : { texto: RECHAZO.no_se_escala, vale: false };
    if (m && subenDeAbajo() && viasDeSubida().length) return { texto: 'Clic derecho: subir al muro', vale: true };
    return null;
  }
  /** Si alguna elegida de a pie está abajo; y por dónde se sube: el pie de cada escala puesta y la espalda de cada torre arrimada. */
  const subenDeAbajo = () => !!paso?.bloques.some((b) => elegidos.has(b.id) && !(b.tropaId in CATEGORIA) && alturaArriba(b.x, b.y) === null);
  const viasDeSubida = () => [
    ...(paso?.escalas ?? []).flatMap((e) => (e.estado === 'puesta' && e.sitio ? [apoyo(e.sitio).pie] : [])),
    ...(paso?.torres ?? []).flatMap((t) => {
      const c = t.estado === 'arrimada' && t.sitio !== undefined && obra ? subidaDeTorre(obra.asedio[t.sitio]!) : null;
      return c ? [{ x: c.x - Math.cos(c.giro) * (c.ancho / 2 + 2), y: c.y - Math.sin(c.giro) * (c.ancho / 2 + 2) }] : [];
    }),
  ];
  const carrilLibre = (i: number) => !paso?.torres?.some((t) => t.sitio === i && t.estado !== 'rota' && !(t.lleva && elegidos.has(t.lleva)));
  // los aros del asedio, sobre el relieve (rehechos solo si se movieron): el de la pieza que coge el clic, el de cada una que llevan o empujan
  // (del bando que la lleva; amarillo si la llevan tus elegidas) y el de cada puerta que puede romper tu ariete; y los carriles, verdes con tu
  // torre elegida
  const aros = new Map<string, { malla: THREE.Mesh; donde: string }>();
  const aro = (clave: string, x: number, y: number, radio: number, color: number, opacidad: number) => {
    let a = aros.get(clave);
    if (!a) {
      a = { malla: new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ ...SOBRE_EL_SUELO, transparent: true, side: THREE.DoubleSide })), donde: '' };
      a.malla.renderOrder = 9;
      vista.escena.add(a.malla);
      aros.set(clave, a);
    }
    const donde = `${Math.round(x * 2)} ${Math.round(y * 2)} ${radio}`;
    if (donde !== a.donde) {
      a.malla.geometry.dispose();
      a.malla.geometry = aroSobreElCampo(campo, x, y, radio - 0.8, radio);
      a.donde = donde;
    }
    const m = a.malla.material as THREE.MeshBasicMaterial;
    m.color.setHex(color);
    m.opacity = opacidad;
    a.malla.visible = true;
  };
  let apuntado: Apuntado | null = null;
  function pintarAsedio(): void {
    for (const a of aros.values()) a.malla.visible = false;
    const radio = (p: TorreVisto | EscalaVisto) => ('caidas' in p ? LARGO_ESCALA / 2 : TORRE.lado * 0.75);
    if (apuntado?.pieza && apuntado.vale) aro('cursor', apuntado.pieza.x, apuntado.pieza.y, radio(apuntado.pieza) + 1, 0xfff4b0, 0.9);
    for (const p of [...(paso?.torres ?? []).filter((t) => t.estado === 'empujada'), ...(paso?.escalas ?? []).filter((e) => e.estado === 'llevada')]) {
      const b = p.lleva ? paso!.bloques.find((x) => x.id === p.lleva) : undefined;
      if (!b) continue;
      const en = 'caidas' in p ? b : p;
      aro(p.id, en.x, en.y, radio(p), elegidos.has(b.id) ? 0xffd23f : colorDelBando(b.lado), 0.6);
    }
    // el de la puerta, delante de su hoja, del lado de tu base
    if (conTorre(true).length) for (const q of paso!.puertas ?? []) {
      const boca = bocas[Number(q.id.split('-')[1])], base = info!.spawns[info!.lado];
      if (q.dueno === info!.lado || q.abierta || !boca) continue;
      const l = Math.hypot(boca.b.x - boca.a.x, boca.b.y - boca.a.y) || 1, s = Math.sign((base.x - q.x) * (boca.a.y - boca.b.y) + (base.y - q.y) * (boca.b.x - boca.a.x)) || 1;
      aro(`puerta ${q.id}`, q.x + (s * 3 * (boca.a.y - boca.b.y)) / l, q.y + (s * 3 * (boca.b.x - boca.a.x)) / l, 3.5, 0x40c040, apuntado?.puerta?.id === q.id ? 0.9 : 0.5);
    }
    if (info?.lado === 'atacante' && subenDeAbajo()) viasDeSubida().forEach((p, i) => aro(`subida ${i}`, p.x, p.y, 4, 0x40c040, 0.6));
    const torre = conTorre().length > 0;
    carriles.forEach((m, i) => {
      const encima = apuntado?.carril === i, libre = carrilLibre(i);
      m.color.setHex(encima && !libre ? 0xd03030 : torre && libre ? 0x40c040 : 0x8a40a0);
      m.opacity = encima ? 0.5 : torre && libre ? 0.32 : 0.22;
      m.visible = !!paso?.torres?.some((t) => !t.ariete);
    });
  }
  let carros: CarroVisto[] = [], rindo = false, pidiendo = false;
  const figurasCarro = new Map<string, { grupo: THREE.Group; lona: THREE.MeshLambertMaterial; aro: THREE.Mesh; donde: { x: number; y: number }; barra: { sprite: THREE.Sprite; lienzo: HTMLCanvasElement; dibujada: string } }>();
  function pintarCarros(): void {
    for (const c of carros) {
      let f = figurasCarro.get(c.id);
      if (!f) {
        const { grupo, lona } = nuevoCarro(), aro = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ ...SOBRE_EL_SUELO, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
        aro.renderOrder = 9;
        const lienzo = Object.assign(document.createElement('canvas'), { width: 64, height: 8 });
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(lienzo), depthTest: false }));
        sprite.renderOrder = 12;
        sprite.scale.set(5, 0.6, 1);
        vista.escena.add(grupo, aro, sprite);
        figurasCarro.set(c.id, (f = { grupo, lona, aro, donde: { x: NaN, y: NaN }, barra: { sprite, lienzo, dibujada: '' } }));
      }
      const h = alturaDelCampo(campo, c.x, c.y), visible = !c.asegurado;
      [f.grupo.visible, f.aro.visible, f.barra.sprite.visible] = [visible, visible, visible];
      if (!visible) continue;
      f.grupo.position.set(c.x, h, c.y);
      // el toldo, del color de quien lo controla ahora
      f.lona.color.setHex(colorDelBando(c.dueno)).lerp(BLANCO, 0.25);
      // el aro sigue el relieve: se rehace solo si el carro se movió; y el carro mira hacia donde va (su eje largo es el z)
      // (la primera vez `donde` es NaN y la distancia también: `!(… <= 0,5)` la cuenta como movida)
      if (!(Math.hypot(c.x - f.donde.x, c.y - f.donde.y) <= 0.5)) {
        // la primera vez, mirando al centro del campo
        f.grupo.rotation.y = Number.isNaN(f.donde.x) ? Math.atan2(-c.x, -c.y) : Math.atan2(c.x - f.donde.x, c.y - f.donde.y);
        f.aro.geometry.dispose();
        f.aro.geometry = aroSobreElCampo(campo, c.x, c.y, (info?.radioCarro ?? 15) - 0.6, info?.radioCarro ?? 15);
        f.donde = { x: c.x, y: c.y };
      }
      (f.aro.material as THREE.MeshBasicMaterial).color.setHex(c.disputado || carrosElegidos.has(c.id) ? 0xffd23f : colorDelBando(c.dueno));
      f.barra.sprite.position.set(c.x, h + 4, c.y);
      const clave = `${c.tomando} ${c.progreso} ${c.asegurando}`;
      if (clave === f.barra.dibujada) continue;
      const g = f.barra.lienzo.getContext('2d')!;
      g.clearRect(0, 0, 64, 8);
      if (c.tomando || c.asegurando) {
        g.fillStyle = '#000b';
        g.fillRect(0, 0, 64, 8);
        g.fillStyle = c.tomando ? `#${colorDelBando(c.tomando).toString(16).padStart(6, '0')}` : '#eee';
        g.fillRect(1, 1, Math.round(62 * (c.tomando ? c.progreso / 100 : c.asegurando / 60)), 6);
      }
      (f.barra.sprite.material.map as THREE.CanvasTexture).needsUpdate = true;
      f.barra.dibujada = clave;
    }
  }
  /** Un carro de bueyes con el buey delante (+z), del tamaño del de las caravanas del mundo a la escala de los soldados por 1,5, para que se
   * vea y se pueda pinchar; su lona, con material propio para teñirla del dueño. */
  function nuevoCarro(): { grupo: THREE.Group; lona: THREE.MeshLambertMaterial } {
    const lona = new THREE.MeshLambertMaterial({ flatShading: true });
    return { grupo: carroConBuey(lona), lona };
  }

  /** El rectángulo de despliegue de tu placa, mientras no empieza. */
  const marcoDespliegue = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffd23f, ...SOBRE_EL_SUELO, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  marcoDespliegue.renderOrder = 11;
  marcoDespliegue.visible = false;
  vista.escena.add(marcoDespliegue);
  /** El minimapa: un clic mueve la cámara, sin girarla, para que mire a ese punto. */
  /** El mapa grande del Tab: se hace al abrirlo la primera vez. */
  let grande: Minimapa | null = null;
  const llevarA = (p: { x: number; y: number }) => {
    const t = vista.mandos.target, dx = p.x - t.x, dz = p.y - t.z, dy = alturaDelCampo(campo, p.x, p.y) - t.y;
    t.set(p.x, t.y + dy, p.y);
    vista.camara.position.x += dx;
    vista.camara.position.y += dy;
    vista.camara.position.z += dz;
  };
  /** Llevar la cámara a un sitio por orden del jugador: deja de seguir a la escuadra. */
  const centrar = (p: { x: number; y: number }) => {
    siguiendo = [];
    llevarA(p);
  };
  const minimapa = new Minimapa(campo, centrar);
  minimapa.lienzo.className = 'bt-minimapa';
  caja.append(minimapa.lienzo);
  /** Los suministros del último paso y, por cada uno, su casita en el campo (el aro de su zona, las paredes y el tejado). Casitas y no
   * banderas: las banderas son los puntos de captura, con su asta. */
  let suministros: SuministroVisto[] = [], banderas: BanderaVisto[] = [];
  const mastiles = new Map<string, { aro: THREE.Mesh; pano?: THREE.Mesh; llama?: THREE.Object3D; humo?: THREE.Object3D[] }>();
  const casitas = new Map<string, { aro: THREE.Mesh; tejado: THREE.Mesh }>();
  /** Los gizmos (F11, `gizmos.ts`): se crean la primera vez que se encienden. */
  let gizmos: Gizmos | null = null;
  const alternarGizmos = () => {
    if (!gizmos) vista.escena.add((gizmos = new Gizmos(campo, op.ticket)).grupo);
    else gizmos.grupo.visible = !gizmos.grupo.visible;
    mandar({ gizmos: gizmos.grupo.visible });
    if (gizmos.grupo.visible && paso) gizmos.pintarEscuadras(paso.bloques);
    avisar(gizmos.grupo.visible ? 'Gizmos encendidos' : 'Gizmos apagados');
  };
  // las teclas son de la batalla: el mapa de debajo no las recibe (Víctor, 2026-12-14); F10, el panel de rendimiento, sí
  const tecla = (e: KeyboardEvent) => {
    // el chat (ui/chat.ts): escribiendo en él, todas las teclas son suyas; Intro, fuera del panel de teclas, lo abre
    if ((e.target as Element | null)?.closest?.('.chat-raiz') || ((e.code === 'Enter' || e.code === 'NumpadEnter') && !panelAbierto)) return;
    if (e.key !== 'F10') e.stopImmediatePropagation();
    if (e.key === 'Alt') e.preventDefault(); // Alt+clic derecho manda al cuerpo a cuerpo: que al soltarla no salte el menú del navegador
    // con el panel de teclas abierto: la tecla que espera una acción es suya; Esc o la tecla del panel lo cierran; las demás no mandan nada
    if (panelAbierto) {
      e.preventDefault();
      if (e.repeat) return;
      if (cambiando && e.code !== 'Escape') {
        const r = asignar(teclas, cambiando, e.code);
        if ('error' in r) errorTeclas = r.error;
        else {
          Object.assign(teclas, r.tabla);
          escribir(CLAVE_TECLAS, JSON.stringify(teclas));
          [cambiando, errorTeclas] = [null, ''];
        }
      } else if (cambiando) [cambiando, errorTeclas] = [null, ''];
      else if (e.code === 'Escape' || e.code === teclas.teclas) abrirPanel(false);
      pintarPanel();
      if (paso) hud(paso.bloques);
      return;
    }
    const a = accionDe(teclas, e);
    if (!a) return;
    e.preventDefault(); // Tab, Intro o Espacio con el foco en un botón lo pulsarían; F11, pantalla completa
    // Alto, Retirada y A la carrera, solo en combate
    const enCombate = paso?.fase === 'en_curso';
    if (a === 'mapa' && !e.repeat) abrirTab(!tabAbierto);
    if (a === 'teclas' && !e.repeat) abrirPanel(true);
    if (a === 'gizmos' && op.gizmos && !e.repeat) alternarGizmos();
    if (a === 'quitar') poner([]);
    if (a === 'todas') elegirTodas();
    if (a === 'lineas') espacio = true;
    if (a === 'ociosa' && !e.repeat) {
      if (e.shiftKey && paso && info && enCombate) poner(ociosas(paso.bloques, info.tuyos));
      else if (!e.shiftKey) saltarAOciosa();
    }
    if (a === 'seguir' && !e.repeat) {
      const seguia = siguiendo.length > 0;
      siguiendo = seguia ? [] : [...elegidos];
      if (seguia || siguiendo.length) avisar(seguia ? 'La cámara se suelta' : 'La cámara sigue a lo elegido');
    }
    if (a.startsWith('grupo') && !e.repeat && paso) {
      const n = Number(a.slice(5));
      if (e.shiftKey) {
        if (elegidos.size) agrupar(n);
        else [grupos.delete(n), hud(paso.bloques)];
      } else if (grupos.has(n)) {
        poner([...grupos.get(n)!]);
        const c = esDoble(ultimoNumero, n, e.timeStamp) ? centroDe(paso.bloques, grupos.get(n)!) : null;
        if (c) centrar(c);
        ultimoNumero = { n, t: e.timeStamp };
      }
    }
    if (enCombate && a === 'alto') ordenar({ alto: true });
    if (enCombate && a === 'retirada') ordenar({ retirada: true });
    if (enCombate && a === 'jabalinas' && !e.repeat && conJabalinas(paso?.bloques.filter((b) => elegidos.has(b.id)) ?? [])) ordenar({ jabalinas: true });
    if (enCombate && a === 'empujar' && !e.repeat && enMuro(paso?.bloques.filter((b) => elegidos.has(b.id)) ?? [])) ordenar({ empujar: true });
    if (enCombate && a === 'recargar' && !e.repeat && conCaballeria(paso?.bloques.filter((b) => elegidos.has(b.id)) ?? [])) ordenar({ recargar: true });
    if (enCombate && a === 'carrera') {
      alternarCarrera();
      if (paso) hud(paso.bloques);
    }
    if ((MODOS as readonly string[]).includes(a) && !e.repeat && paso && paso.fase !== 'acabada') alternarModo(a as Modo);
    const f = a.startsWith('formacion') ? FORMACION[Number(a.slice(9)) - 1] : undefined;
    if (f && puedenFormar().includes(f[0])) ordenar({ formacion: f[0] });
  };
  /** Las formaciones que pueden tomar todos los elegidos. */
  const puedenFormar = () => FORMACION.map(([f]) => f as string).filter((f) => elegidos.size > 0 && [...elegidos].every((id) => {
    const b = paso?.bloques.find((x) => x.id === id);
    return formacionesDe(b?.tropaId ?? '', info?.formaciones[id] ?? []).includes(f);
  }));
  window.addEventListener('keydown', tecla, true);
  const sueltaEspacio = (e: KeyboardEvent) => {
    if (e.key === 'Alt') e.preventDefault();
    if (e.code !== teclas.lineas) return;
    e.preventDefault(); // en una carta con el foco, soltar Espacio la pulsaría
    espacio = false;
  };
  const sinFoco = () => (espacio = false);
  window.addEventListener('keyup', sueltaEspacio, true);
  window.addEventListener('blur', sinFoco);

  // clic (sin arrastrar): el izquierdo elige, el derecho manda; el doble clic derecho, a la carrera
  const lienzo = vista.renderer.domElement;
  let abajo: { x: number; y: number } | null = null, ultimoDerecho = { t: 0, x: 0, y: 0 }, inicioDelTrazo: { x: number; y: number } | null = null, trazoArriba = false;
  /** Alt y el botón izquierdo, con escuadras elegidas: el grupo entero se lleva arrastrando (`girar`: con Ctrl, girándolo). */
  let llevar: { desde: { x: number; y: number }; girar: boolean } | null = null;
  /** Dónde quedan las elegidas que se llevan con Alt, con el ratón en (x, y) de la pantalla. */
  const sitiosLlevados = (x: number, y: number) => {
    const hasta = llevar && info && paso ? sueloXY(x, y) : null;
    return hasta ? enBloque(paso!.bloques.filter((b) => elegidos.has(b.id) && viva(b)), llevar!.desde, hasta, llevar!.girar, info!.jugable / 2 - 1) : null;
  };
  /** El arrastre derecho (más de 12 px, para que un clic con temblor siga siendo un clic) traza una línea; el izquierdo, un recuadro (más de 4). */
  const umbral = (boton: number) => (boton === 2 ? 12 : 4);
  const sueloXY = (x: number, y: number) => { const q = vista.sueloEn(x, y); return q ? { x: q.x, y: q.z } : null; };
  /** El punto de lo alto del muro del fuerte bajo (x, y) de la pantalla, o null: el rayo, a pasos de 0,5 m hasta el suelo. */
  const muroXY = (x: number, y: number) => {
    const q = fuerte ? vista.sueloEn(x, y) : null;
    if (!q) return null;
    const r = lienzo.getBoundingClientRect(), rayo = new THREE.Raycaster();
    rayo.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), vista.camara);
    const o = rayo.ray.origin, d = rayo.ray.direction, total = o.distanceTo(q);
    for (let t = 0; t < total; t += 0.5) {
      const px = o.x + d.x * t, pz = o.z + d.z * t, h = alturaArriba(px, pz);
      if (h !== null && o.y + d.y * t <= h + 0.1) return { x: px, y: pz };
    }
    return null;
  };
  lienzo.addEventListener('pointerdown', (e) => {
    abajo = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; // un segundo dedo gira y acerca la cámara: ya no es un toque
    if (e.button === 1) siguiendo = []; // girar la cámara con el ratón la suelta
    const enMuro = e.button === 2 ? muroXY(e.clientX, e.clientY) : null;
    [inicioDelTrazo, trazoArriba] = [e.button === 2 ? (enMuro ?? sueloXY(e.clientX, e.clientY)) : null, !!enMuro];
    const desde = e.button === 0 && e.altKey && elegidos.size ? sueloXY(e.clientX, e.clientY) : null;
    llevar = desde && { desde, girar: e.ctrlKey || e.metaKey };
  });
  lienzo.addEventListener('contextmenu', (e) => e.preventDefault());
  const recuadro = $('.bc-recuadro');
  lienzo.addEventListener('pointerup', (e) => {
    recuadro.hidden = true;
    pintarHuellas(null);
    const ini = inicioDelTrazo;
    inicioDelTrazo = null;
    if (!abajo || !info) return;
    const dedo = e.pointerType === 'touch', en = <T,>(hay: (x: number, y: number) => T | undefined) => (dedo ? bajoElDedo(e.clientX, e.clientY, hay) : hay(e.clientX, e.clientY));
    const bloque = en(bloqueEn), suyo = !!bloque && info.tuyos.includes(bloque.id), carro = bloque ? undefined : en(carroEn), miCarro = !!carro && carrosTuyos().some((c) => c.id === carro.id);
    const boton = dedo ? botonDelToque(suyo || miCarro, elegidos.size + carrosElegidos.size > 0) : e.button;
    // el arrastre de un dedo mueve la cámara (`vistaCampo.ts`)
    if (dedo && Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > TEMBLOR) return;
    if (llevar && boton === 0) {
      // cada escuadra, su orden: a su sitio y con su rumbo (con uno solo por orden, el servidor la lleva derecha allí)
      // shortcut: con Mayús se encadena desde donde están ahora, no desde el final de su ruta; contarlo desde allí si se echa en falta
      const sitios = Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > umbral(0) ? sitiosLlevados(e.clientX, e.clientY) : null;
      llevar = null;
      if (sitios) {
        aviso('');
        for (const [id, s] of sitios) mandar({ orden: { id: ++ordenes, bloques: [id], accion: { mover: { x: s.x, y: s.y }, rumbo: s.rumbo, correr: corre(), encadenar: e.shiftKey } } });
        recien = { ids: new Set(sitios.keys()), hasta: performance.now() + RECIEN_MS };
        carrera = null;
      }
      return;
    }
    if (!dedo && Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > umbral(boton)) {
      if (e.button === 2 && ini) {
        // el trazo que empieza en lo alto del muro forma allí (el servidor lo encaja en el paso)
        const fin = (trazoArriba && muroXY(e.clientX, e.clientY)) || sueloXY(e.clientX, e.clientY);
        if (fin) ordenarAndando({ ...trazoDe(ini, fin), ...(trazoArriba && { piso: 2 }) }, false, e.shiftKey);
      }
      // el arrastre izquierdo es un recuadro: las tuyas que toca, por su huella en pantalla (con Mayús o Ctrl, suma)
      if (e.button === 0 && paso) {
        const r = lienzo.getBoundingClientRect(), caja3 = new THREE.Box3(), esquina = new THREE.Vector3();
        const objetos = [...paso.bloques.filter((b) => info!.tuyos.includes(b.id) && viva(b)).map((b) => [b.id, mallas.get(b.id)!] as const), ...carrosTuyos().map((c) => [c.id, figurasCarro.get(c.id)?.grupo] as const)];
        const huellas = objetos.flatMap(([id, objeto]) => {
          if (!objeto) return [];
          caja3.setFromObject(objeto);
          const xs: number[] = [], ys: number[] = [];
          for (let k = 0; k < 8; k++) {
            esquina.set(k & 1 ? caja3.max.x : caja3.min.x, k & 2 ? caja3.max.y : caja3.min.y, k & 4 ? caja3.max.z : caja3.min.z).project(vista.camara);
            if (esquina.z >= 1) return []; // detrás de la cámara
            xs.push(r.left + ((esquina.x + 1) / 2) * r.width);
            ys.push(r.top + ((1 - esquina.y) / 2) * r.height);
          }
          return [{ id, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }];
        });
        poner(enRecuadro(huellas, abajo, { x: e.clientX, y: e.clientY }), e.shiftKey || e.ctrlKey || e.metaKey);
      }
      return;
    }
    // un clic en una puerta tuya del fuerte la abre o la cierra
    const puerta = boton === 0 && !bloque ? puertaEn(e.clientX, e.clientY) : null;
    if (puerta) mandar({ orden: { id: ++ordenes, bloques: [], accion: { puerta: { id: puerta.id, abrir: !puerta.abierta } } } });
    else if (boton === 0) {
      elegir(elegidos, suyo ? bloque!.id : null, e);
      // Ctrl+doble clic en una escuadra: todas las tuyas de su tipo
      if ((e.ctrlKey || e.metaKey) && bloque && paso && info.tuyos.includes(bloque.id)) {
        if (ultimoCtrl.id === bloque.id && e.timeStamp - ultimoCtrl.t < 400) for (const id of delMismoTipo(paso.bloques, info.tuyos, bloque.id)) elegidos.add(id);
        ultimoCtrl = { id: bloque.id, t: e.timeStamp };
      }
      // un carro tuyo se elige con las escuadras: el clic derecho lo lleva al suelo
      elegir(carrosElegidos, miCarro ? carro!.id : null, e);
      pintarCarros();
      if (paso) hud(paso.bloques);
    } else if (boton === 2) {
      const correr = e.timeStamp - ultimoDerecho.t < 400 && Math.hypot(e.clientX - ultimoDerecho.x, e.clientY - ultimoDerecho.y) < 20;
      ultimoDerecho = { t: correr ? 0 : e.timeStamp, x: e.clientX, y: e.clientY };
      // con Alt, las de tiro van al cuerpo a cuerpo en vez de tirar
      if (bloque && bloque.lado !== info.lado) ordenarAndando({ atacar: { bloque: bloque.id }, ...(e.altKey && { cuerpo: true }) }, correr, e.shiftKey);
      else {
        const m = muroXY(e.clientX, e.clientY), q = vista.sueloEn(e.clientX, e.clientY), juego = juegoEn(e.clientX, e.clientY), cargadas = conEscala();
        const torre = torreEn(e.clientX, e.clientY), empujan = conTorre(), carril = empujan.length ? carrilEn(e.clientX, e.clientY) : -1;
        // las escalas: clic derecho en un juego tirado, a cogerlo; en el muro, las que llevan una, a apoyarla (si ahí no vale, ni se manda);
        // las torres: en una parada, a empujarla; en el carril de un sitio marcado, las que empujan una, a arrimarla
        // (con el doble clic, a la carrera hasta ella; en la torre que ya empujan las elegidas, nada); y el ariete, en la puerta, a golpearla
        const conAriete = conTorre(true), embiste = conAriete.length ? puertaAjenaEn(e.clientX, e.clientY) : null;
        if (juego && !m) ordenar({ coger: { escala: juego.id }, correr });
        else if (torre && !m) {
          if (!(torre.lleva && elegidos.has(torre.lleva))) ordenar({ coger: { torre: torre.id }, correr });
        }
        else if (embiste) mandar({ orden: { id: ++ordenes, bloques: conAriete, accion: { arrimar: { puerta: embiste.id } } } });
        else if (carril >= 0) mandar({ orden: { id: ++ordenes, bloques: empujan, accion: { arrimar: { sitio: carril } } } });
        else if (m && cargadas.length) {
          if (sitioEn(m)?.vale) mandar({ orden: { id: ++ordenes, bloques: cargadas, accion: { escalar: m } } });
          else aviso(RECHAZO.no_se_escala);
        } else if (m) ordenarAndando({ mover: m, piso: 2 }, correr, e.shiftKey);
        else if (q) {
          ordenarAndando({ mover: { x: q.x, y: q.z } }, correr, e.shiftKey);
          for (const id of carrosElegidos) mandar({ orden: { id: ++ordenes, bloques: [], accion: { carro: { id, mover: { x: q.x, y: q.z } } } } });
        }
      }
    }
  });

  // al pasar el ratón por un enemigo con bloques de tiro elegidos: si está a tiro del más cercano de ellos, y a cuántos metros
  const aTiro = $('.bt-atiro');
  lienzo.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') {
      // el dedo mueve la cámara; aquí, solo que siga el relieve y suelte a la escuadra
      if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > TEMBLOR) centrar({ x: vista.mandos.target.x, y: vista.mandos.target.z });
      return;
    }
    const m = info?.lado === 'atacante' && elegidos.size ? muroXY(e.clientX, e.clientY) : null;
    enseñarFantasma(m);
    apuntado = asedioBajo(e.clientX, e.clientY, m);
    pintarAsedio();
    if (llevar && !(e.buttons & 1)) (llevar = null), pintarHuellas(null); // soltado fuera del campo
    else if (llevar) {
      const sitios = sitiosLlevados(e.clientX, e.clientY);
      ponerAnillos(anillosDelTrazo, sitios ? paso!.bloques.filter((b) => sitios.has(b.id)).flatMap((b) => hombresEn(b, sitios.get(b.id)!)) : []);
    } else if (e.buttons & 1 && abajo && Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 4) {
      Object.assign(recuadro.style, { left: `${Math.min(abajo.x, e.clientX)}px`, top: `${Math.min(abajo.y, e.clientY)}px`, width: `${Math.abs(e.clientX - abajo.x)}px`, height: `${Math.abs(e.clientY - abajo.y)}px` });
      recuadro.hidden = false;
    }
    if (e.buttons & 2 && abajo && inicioDelTrazo && Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > umbral(2)) {
      const fin = sueloXY(e.clientX, e.clientY);
      pintarHuellas(fin ? trazoDe(inicioDelTrazo, fin) : null);
    } else if (!llevar) pintarHuellas(null);
    const enemigo = info && paso ? bloqueEn(e.clientX, e.clientY) : undefined;
    // el cursor, según lo que toca: sobre un enemigo (su huella o su bandera), el arco si alguna elegida le va a disparar y si no la espada; la
    // mano sobre una tuya; en el suelo, el estandarte si hay a quién mandar; las cuatro
    // puntas al girar la cámara
    const tira = () => vaADisparar(paso!.bloques.filter((b) => elegidos.has(b.id)), e.altKey);
    const cual = e.buttons & 4 ? 'agarrar' : enemigo ? (enemigo.lado !== info!.lado ? (tira() ? 'disparar' : 'atacar') : info!.tuyos.includes(enemigo.id) ? 'pulsar' : 'normal') : apuntado?.vale ? 'pulsar' : elegidos.size ? 'marchar' : 'normal';
    lienzo.style.cursor = `var(--cursor-${cual})`;
    const tiradores = enemigo && enemigo.lado !== info!.lado ? paso!.bloques.filter((b) => elegidos.has(b.id) && deTiro(b.tropaId)) : [];
    const rotulo = enemigo ? null : apuntado;
    aTiro.hidden = !tiradores.length && !rotulo;
    aTiro.style.left = `${e.clientX + 16}px`;
    aTiro.style.top = `${e.clientY + 12}px`;
    if (rotulo) {
      aTiro.className = `bt-atiro ${rotulo.vale ? 'si' : 'no'}`;
      aTiro.textContent = rotulo.texto;
    }
    if (!tiradores.length) return;
    const [b, d] = tiradores.map((b) => [b, distanciaEntre(b, enemigo!)] as const).sort((x, y) => x[1] - y[1])[0]!;
    const delante = enAbanico(b, enemigo!), llega = delante && d <= deTiro(b.tropaId)!.alcance;
    aTiro.className = `bt-atiro ${llega ? 'si' : 'no'}`;
    aTiro.textContent = llega ? `A tiro · ${Math.round(d)} m` : delante ? `Fuera de alcance · ${Math.round(d)} m` : `Fuera de su abanico · ${Math.round(d)} m`;
  });
  lienzo.addEventListener('pointerleave', () => {
    aTiro.hidden = true;
    apuntado = null;
    pintarAsedio();
  });

  function bloqueEn(x: number, y: number): BloqueVisto | undefined {
    const r = lienzo.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), vista.camara);
    // su huella o su estandarte (Víctor, 2026-12-14: clic en el estandarte elige la tropa)
    const toque = ray.intersectObjects([...mallas.values(), ...[...barras.values()].map((e) => e.sprite)].filter((m) => m.visible))[0];
    return paso?.bloques.find((b) => mallas.get(b.id) === toque?.object || barras.get(b.id)?.sprite === toque?.object);
  }

  function carroEn(x: number, y: number): CarroVisto | undefined {
    const r = lienzo.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), vista.camara);
    const toque = ray.intersectObjects([...figurasCarro.values()].filter((f) => f.grupo.visible).map((f) => f.grupo), true)[0];
    // se sube desde la pieza tocada hasta dar con el carro
    const dentro = (g: THREE.Object3D): boolean => { for (let o: THREE.Object3D | null = toque?.object ?? null; o; o = o.parent) if (o === g) return true; return false; };
    return carros.find((c) => { const g = figurasCarro.get(c.id)?.grupo; return !!g && dentro(g); });
  }

  /** La cámara a tus tropas (quien se une con la batalla empezada entra por el borde, no en su placa), o a tu placa si aún no tienes. */
  function mirarA(c: CampoDeBatalla): void {
    const p = centroDe(c.bloques, c.tuyos) ?? (c.lado === 'atacante' ? c.spawns.atacante : c.spawns.defensor);
    const h = alturaDelCampo(campo, p.x, p.y);
    vista.mandos.target.set(p.x, h, p.y);
    vista.camara.position.set(p.x - c.spawns.eje.x * 90 * (c.lado === 'atacante' ? -1 : 1), h + 70, p.y - c.spawns.eje.y * 90 * (c.lado === 'atacante' ? -1 : 1));
  }

  /** Cada bloque, con un soldado de la miniatura del mapa por cada hombre que le queda (cada uno camina a su sitio de la formación,
   * `soldados.ts`), su huella y su barra de moral. Cada cuadro, `dt` segundos después del anterior. */
  function pintarBloques(bloques: BloqueVisto[], dt: number): void {
    const figuras: THREE.Group[] = [];
    let nCirculos = 0, nSombras = 0;
    const matriz = new THREE.Matrix4();
    medir('huecos en las copas', () => vista.huecos(bloques.filter((b) => b.estado !== 'muerto' && b.estado !== 'fuera').map((b) => ({ x: b.x, y: b.y, radio: Math.hypot(b.frente, b.fondo) / 2 }))));
    for (const b of bloques) {
      let m = mallas.get(b.id);
      const vivo = b.estado !== 'muerto' && b.estado !== 'fuera';
      if (!m) {
        // la huella del bloque, sin pintar (Víctor, 2026-12-14: sin cuadro bajo las tropas): solo para tocarlo con el ratón; lo elegido lo dice
        // el estandarte
        m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), new THREE.MeshBasicMaterial({ visible: false }));
        mallas.set(b.id, m);
        vista.escena.add(m);
        const color = COLOR_RELACION[relacionDe(b)];
        soldados.set(b.id, Array.from({ length: b.soldados }, (_, i) => figuraDeTropa(b.tropaId, color) ?? soldado(color, i === Math.floor(Math.min(b.soldados, b.columnas) / 2))));
      }
      m.visible = vivo;
      barra(b, vivo);
      m.scale.set(b.fondo + 0.6, 1, b.frente + 0.4);
      m.position.set(b.x, alturaDelCampo(campo, b.x, b.y) + 0.1, b.y);
      m.rotation.y = -b.rumbo;
      if (!vivo) continue;
      // cada soldado, en su sitio o andando hacia él; adelante es (cos, sin) de su rumbo y la miniatura mira a su +z
      let tropa = tropas.get(b.id);
      if (!tropa) tropas.set(b.id, (tropa = new Tropa()));
      tropa.actualizar(b, dt);
      // su escala a cuestas, sobre sus cabezas, a lo largo
      const llevada = llevadas.get(b.id), n = tropa.soldados.length;
      if (llevada && n) {
        const cx = tropa.soldados.reduce((t, s) => t + s.x, 0) / n, cy = tropa.soldados.reduce((t, s) => t + s.y, 0) / n;
        posar(llevada, { x: cx - (Math.cos(b.rumbo) * LARGO_ESCALA) / 2, y: cy - (Math.sin(b.rumbo) * LARGO_ESCALA) / 2 }, alturaDelCampo(campo, cx, cy) + 2.1, b.rumbo, 0);
        llevada.rotation.z = 0;
      }
      const libres = soldados.get(b.id)!, forma = formaDe(b.tropaId, b.formacion, b.tier), t = performance.now() / 1000;
      // el tiro: a quién dispara (lo dice el servidor)
      const tiro = deTiro(b.tropaId), blanco = tiro && b.blanco ? (bloques.find((e) => e.id === b.blanco) ?? null) : null;
      const dibujo = DIBUJO[b.tropaId], d = vista.camara.position.distanceTo(enSombra.set(b.x, alturaDelCampo(campo, b.x, b.y), b.y));
      const lejos = !!dibujo && (d > LEJOS[calidad] * 1.1 || (d > LEJOS[calidad] * 0.9 && !!deLejos.get(b.id)));
      deLejos.set(b.id, lejos);
      const arriba = b.arriba ? new Set(b.arriba) : null;
      let alturas = 0;
      tropa.soldados.forEach((s, i) => {
        let g = figuraDe.get(s);
        if (!g) figuraDe.set(s, (g = libres[i]!));
        const suelo = (arriba?.has(s.sitio) ? (alturaEnEscala(s.x, s.y) ?? alturaArriba(s.x, s.y)) : null) ?? (plaza?.puentes.length ? alturaDePuente(plaza, s.x, s.y, campo) : null) ?? alturaDelCampo(campo, s.x, s.y);
        alturas += suelo;
        if (elegidos.has(b.id) && nCirculos < MAX_CIRCULOS) circulos.setMatrixAt(nCirculos++, matriz.makeTranslation(s.x, suelo + 0.05, s.y));
        if (dibujo && nSombras < MAX_SOMBRAS) sombras.setMatrixAt(nSombras++, matrizSombra.compose(enSombra.set(s.x, suelo + 0.04, s.y), giroSombra.setFromAxisAngle(ARRIBA, Math.PI / 2 - s.rumbo), dibujo === 'montada' ? escalaSombra.set(0.7, 1, 1.2) : dibujo === 'carro' ? escalaSombra.set(0.85, 1, 1.6) : escalaSombra.set(0.65, 1, 0.65)));
        // la fila de delante de la línea de la milicia, de rodillas si no anda; luchando, el golpe del arma (cada uno a su ritmo)
        const rodilla = !!forma?.rodillas && tropa.filaDe(s) === 0 && s.velocidad < 0.3 && (tropa.quieto || b.hace === 'combate');
        // el hondero que dispara voltea la honda y el de jabalina la blande sobre el hombro (cada uno a su ritmo); sus proyectiles las suelta el servidor (`lanzarDisparos`)
        // solo pegan los que tienen a un enemigo al alcance (el servidor dice cuáles, docs/Batallas_Por_Individuos.md §6.2)
        // tras el empujón del muro (¡Empujad!), todo el muro golpea a la vez
        const aUna = b.empujon !== undefined && b.formacion === 'muro_escudos' && b.empujon > EMPUJON;
        const golpe = aUna ? (Math.sin((b.empujon! - EMPUJON) * 9 - Math.PI / 2) + 1) / 2 : b.golpean?.includes(s.sitio) && !tiro ? (Math.sin(t * 6 + s.fase * 3) + 1) / 2 : 0, volteo = blanco ? t * 12 + s.fase * 4 : null;
        // la falange formada (quieta o luchando): cada falangita, su fila, para tender o alzar la sarisa
        const erizo = b.tropaId === 'falangitas' && (tropa.quieto || b.hace === 'combate') ? tropa.filaDe(s) : null;
        // y el muro de escudos formado: cada uno, su fila, para el escudo y la lanza
        const muro = b.formacion === 'muro_escudos' && (tropa.quieto || b.hace === 'combate') ? tropa.filaDe(s) : null;
        const jabalinas = lanzamientosDe(b.tropaId) === null ? null : { quedan: b.tiros ?? 0, enMano: (b.tiros ?? 0) > 0 && !((vuelaHasta.get(s) ?? 0) > t) };
        // el que está igual que en el fotograma anterior (quieto, sin golpear ni voltear) no se vuelve a colocar ni a poner en postura
        // el carro va liso: sin el vaivén de andar de los soldados
        // y el montado cabecea adelante y atrás, al paso de su caballo, en vez de mecerse de lado
        const montado = cabecea(b.tropaId), [alto, balanceo] = vaLiso(b.tropaId) || montado ? [0, 0] : [s.alto, s.balanceo], cabeceo = montado ? cabeceoDe(s.fase, s.velocidad) : 0;
        const ahora = [s.x, s.y, suelo + alto, s.rumbo, balanceo, cabeceo, +rodilla, golpe, volteo ?? -1, s.velocidad, jabalinas?.quedan ?? -1, +!!jabalinas?.enMano, erizo ?? -1, +(b.formacion === 'cuadro'), muro ?? -1, b.empujon ?? -1, +lejos], antes = g.userData.puesto as number[] | undefined;
        if (!antes || ahora.some((v, k) => v !== antes[k])) {
          g.userData.puesto = ahora;
          g.position.set(s.x, suelo + alto, s.y);
          g.rotation.set(cabeceo, Math.PI / 2 - s.rumbo, balanceo, 'YXZ');
          g.scale.setScalar(ESCALA_SOLDADO * escalaDeTropa(b.tropaId));
          ponerPostura(g, b.tropaId, rodilla, golpe, volteo, s, jabalinas, erizo, b.formacion === 'cuadro', muro, muro === 0 && b.empujon !== undefined && b.empujon < EMPUJON ? 1 - b.empujon / EMPUJON : 0, lejos);
        }
        figuras.push(g);
      });
      // el estandarte y la huella, a la altura de sus hombres, también en lo alto del muro
      if (n) [barras.get(b.id)!.sprite.position.y, m.position.y] = [alturas / n + ALTO_DEL_ESTANDARTE, alturas / n + 0.1];
    }
    tropel.pintar([{ figuras }]);
    circulos.count = nCirculos;
    circulos.instanceMatrix.needsUpdate = true;
    sombras.count = nSombras;
    sombras.instanceMatrix.clearUpdateRanges();
    sombras.instanceMatrix.addUpdateRange(0, nSombras * 16);
    sombras.instanceMatrix.needsUpdate = true;
    piedras.actualizar(dt);
  }

  /** Los proyectiles que salieron en el último paso (docs/Batallas_Por_Individuos.md §7.2): cada uno de la mano de su tirador (el soldado de
   * su sitio) adonde dice el servidor y en lo que tarda; el que da, a la altura del pecho; el que no, al suelo con su polvo. */
  // `Piedras.lanzar` los copia: dos para todos los disparos
  const deLaMano = new THREE.Vector3(), alBlanco = new THREE.Vector3();
  function lanzarDisparos(bloques: BloqueVisto[]): void {
    for (const b of bloques) {
      if (!b.disparos) continue;
      const suyos = tropas.get(b.id)?.soldados ?? [], tiro = tiroDe(b.tropaId);
      for (const d of b.disparos) {
        const s = suyos.find((x) => x.sitio === d.i);
        if (!s) continue;
        if (lanzamientosDe(b.tropaId) !== null) vuelaHasta.set(s, performance.now() / 1000 + d.vuela);
        piedras.lanzar(deLaMano.set(s.x, alturaDelCampo(campo, s.x, s.y) + 2, s.y), alBlanco.set(d.x, alturaDelCampo(campo, d.x, d.y) + (d.acierta ? 1.2 : 0), d.y), d.vuela, tiro, !d.acierta);
      }
    }
  }

  /** El abanico de tiro de cada bloque de tiro elegido (Víctor, 2026-12-14: como en otros juegos de estrategia, relleno tenue y borde
   * amarillo); se rehace solo si el bloque se movió o giró. */
  function pintarAlcance(bloques: BloqueVisto[]): void {
    const quedan = new Set<string>();
    for (const b of bloques) {
      const tiro = elegidos.has(b.id) && b.estado !== 'muerto' && b.estado !== 'fuera' ? deTiro(b.tropaId) : null;
      if (!tiro) continue;
      quedan.add(b.id);
      let a = abanicos.get(b.id);
      if (!a) {
        const material = (opacidad: number) => new THREE.MeshBasicMaterial({ ...SOBRE_EL_SUELO, color: 0xf2d040, transparent: true, opacity: opacidad, side: THREE.DoubleSide });
        a = { relleno: new THREE.Mesh(new THREE.BufferGeometry(), material(0.12)), raya: new THREE.Mesh(new THREE.BufferGeometry(), material(0.9)), clave: '' };
        a.relleno.renderOrder = 9;
        a.raya.renderOrder = 9;
        vista.escena.add(a.relleno, a.raya);
        abanicos.set(b.id, a);
      }
      const clave = `${b.x.toFixed(1)}|${b.y.toFixed(1)}|${b.rumbo.toFixed(2)}|${b.frente.toFixed(1)}|${b.fondo.toFixed(1)}`;
      if (clave !== a.clave) {
        const g = abanicoSobreElCampo(campo, abanico(b, tiro.alcance), 0.5);
        a.relleno.geometry.dispose();
        a.raya.geometry.dispose();
        [a.relleno.geometry, a.raya.geometry, a.clave] = [g.relleno, g.raya, clave];
      }
    }
    for (const [id, a] of abanicos) {
      if (quedan.has(id)) continue;
      for (const m of [a.relleno, a.raya]) {
        vista.escena.remove(m);
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
      abanicos.delete(id);
    }
  }


  /** Las casitas de los suministros, con el tejado del color de su dueño (blanco si es de nadie). */
  function pintarSuministros(): void {
    for (const s of suministros) {
      let b = casitas.get(s.id);
      if (!b) {
        const h = alturaDelCampo(campo, s.x, s.y), grupo = new THREE.Group();
        const aro = new THREE.Mesh(aroSobreElCampo(campo, s.x, s.y, s.radio - 0.8, s.radio), new THREE.MeshBasicMaterial({ ...SOBRE_EL_SUELO, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
        aro.renderOrder = 9;
        vista.escena.add(aro);
        const paredes = new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 3.2), new THREE.MeshLambertMaterial({ color: 0xc9b48a }));
        paredes.position.y = 1.3;
        const puerta = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.05), new THREE.MeshLambertMaterial({ color: 0x5a3c22 }));
        puerta.position.set(0, 0.8, 1.62);
        // un tejado a cuatro aguas: un cono de cuatro lados, girado para que sus aristas caigan en las esquinas
        const tejado = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.8, 4), new THREE.MeshLambertMaterial());
        tejado.rotation.y = Math.PI / 4;
        tejado.scale.set(1.15, 1, 0.9);
        tejado.position.y = 3.5;
        grupo.add(paredes, puerta, tejado);
        grupo.position.set(s.x, h, s.y);
        vista.escena.add(grupo);
        casitas.set(s.id, (b = { aro, tejado }));
      }
      const color = s.dueno ? colorDelBando(s.dueno) : 0xeeeeee;
      (b.tejado.material as THREE.MeshLambertMaterial).color.setHex(color);
      (b.aro.material as THREE.MeshBasicMaterial).color.setHex(s.disputado ? 0xffd23f : color);
    }
  }

  /** Las banderas: un asta con su paño del color de quien la tiene (gris si está bloqueada), más alta y grande si es una base, y el aro de su
   * zona (amarillo si se disputa). */
  function pintarBanderas(): void {
    for (const f of banderas) {
      let m = mastiles.get(f.id);
      if (!m) {
        const h = alturaDelCampo(campo, f.x, f.y), grande = f.base ? 1.4 : 1, grupo = new THREE.Group();
        const aro = new THREE.Mesh(aroSobreElCampo(campo, f.x, f.y, f.radio - 0.8, f.radio), new THREE.MeshBasicMaterial({ ...SOBRE_EL_SUELO, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
        aro.renderOrder = 9;
        vista.escena.add(aro);
        grupo.position.set(f.x, h, f.y);
        vista.escena.add(grupo);
        if (f.hoguera) mastiles.set(f.id, (m = { aro, ...hogueraDeSenales(grupo) }));
        else {
          const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8 * grande, 6), new THREE.MeshLambertMaterial({ color: 0x5a3c22 }));
          asta.position.y = 4 * grande;
          const pano = new THREE.Mesh(new THREE.PlaneGeometry(3.6 * grande, 2.2 * grande), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
          pano.position.set(1.9 * grande, 7 * grande, 0);
          grupo.add(asta, pano);
          mastiles.set(f.id, (m = { aro, pano }));
        }
      }
      // la hoguera apagada: sin llama, la leña negra y un hilo de humo
      if (m.llama) {
        const viva = f.dueno === f.de;
        m.llama.visible = viva;
        m.humo!.forEach((s) => (s.visible = !viva));
        (m.aro.material as THREE.MeshBasicMaterial).color.setHex(f.disputado ? 0xffd23f : viva ? 0xff8a1e : 0x808080);
        continue;
      }
      // la del centro de un pueblo, mientras no es de nadie, blanca
      const color = f.bloqueada ? 0x808080 : f.dueno ? colorDelBando(f.dueno) : 0xe8e0c8;
      (m.pano!.material as THREE.MeshLambertMaterial).color.setHex(color);
      (m.aro.material as THREE.MeshBasicMaterial).color.setHex(f.disputado ? 0xffd23f : color);
    }
  }

  /** El estandarte encima del bloque (`estandarte.ts`): se redibuja solo si cambia lo que enseña. */
  function barra(b: BloqueVisto, vivo: boolean): void {
    let r = barras.get(b.id);
    if (!r) {
      const lienzo = Object.assign(document.createElement('canvas'), { width: ANCHO_ESTANDARTE, height: ALTO_ESTANDARTE });
      // en sRGB: sin esto el lienzo sale más claro de lo que se pinta y el paño pierde contraste con el icono
      const textura = Object.assign(new THREE.CanvasTexture(lienzo), { colorSpace: THREE.SRGBColorSpace });
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura, depthTest: false }));
      sprite.renderOrder = 12;
      sprite.scale.set(4, 6, 1);
      vista.escena.add(sprite);
      barras.set(b.id, (r = { sprite, lienzo, dibujada: '' }));
    }
    r.sprite.visible = vivo;
    r.sprite.position.set(b.x, alturaDelCampo(campo, b.x, b.y) + ALTO_DEL_ESTANDARTE, b.y);
    // la bandera de lo que mandas, amarilla aunque no sea tuyo (mercenarios, prestadas); el modelo sigue con el color de quien es (Víctor, 2026-12-16)
    const de = { tropaId: b.tropaId, relacion: info?.tuyos.includes(b.id) ? 'tuyo' as const : relacionDe(b), tuyo: !!info?.tuyos.includes(b.id), elegido: elegidos.has(b.id), moral: b.moral, estado: b.estado }, clave = claveDe(de);
    if (!vivo || clave === r.dibujada) return;
    dibujarEstandarte(r.lienzo, de);
    (r.sprite.material.map as THREE.CanvasTexture).needsUpdate = true;
    r.dibujada = clave;
  }

  /** Lo de encima del campo, en cada paso: arriba los dos bandos y lo que se disputa; junto al minimapa los abatidos; abajo las cartas de tus tropas y las
   * órdenes; a la izquierda la tablilla de la elegida; y los dos bandos, si están abiertos. */
  function hud(bloques: BloqueVisto[]): void {
    for (const id of elegidos) if (!bloques.some((b) => b.id === id && b.estado !== 'muerto' && b.estado !== 'fuera')) elegidos.delete(id);
    purgarGrupos(grupos, bloques);
    if (!paso || !info) return;
    if (!corre()) carrera = null;
    for (const id of carrosElegidos) if (!carrosTuyos().some((c) => c.id === id)) carrosElegidos.delete(id);
    const dichos = [...carrosElegidos].sort().join();
    if (dichos !== carrosDichos && ws.readyState === WebSocket.OPEN) [mandar({ orden: { id: ++ordenes, bloques: [], accion: { carros: [...carrosElegidos] } } }), carrosDichos = dichos];
    if (paso.fase !== fase.fase) fase = { fase: paso.fase, desde: Date.now() };
    const quedan = paso.plazo ? Math.max(0, Math.ceil((paso.plazo - Date.now()) / 1000)) : 0, total = paso.plazo ? paso.plazo - fase.desde : 0;
    const pre = sinEmpezar(paso.fase), enCombate = paso.fase === 'en_curso';
    marcoDespliegue.visible = pre;
    if (!consejos && escena === ESCENA_BANDIDOS_1) consejos = { hechos: new Set(JSON.parse(leer(claveDeConsejos(info.heroe)) ?? '[]') as number[]), saltados: new Set(), ataco: false };
    const hechos = consejos?.hechos.size, consejo = consejos ? consejoDe(consejos, paso, info.lado, info.tuyos) : null;
    if (consejos && consejos.hechos.size !== hechos) escribir(claveDeConsejos(info.heroe), JSON.stringify([...consejos.hechos]));
    const { atacante, defensor } = info.spawns, hacia = info.lado === 'atacante' ? { x: defensor.x - atacante.x, y: defensor.y - atacante.y } : { x: atacante.x - defensor.x, y: atacante.y - defensor.y };
    const bandos = losBandos();
    rehacer($('.bt-cima'), htmlCima(escena ? { ...paso, carros: [] } : paso, info.lado, quedan, total > 0 ? Math.min(1, (paso.plazo! - Date.now()) / total) : 0, bandos));
    rehacer($('.bt-metas'), htmlMetas(paso, info.lado, hacia, carrosElegidos, listo, consejo !== null ? CONSEJOS[consejo]! : pre ? [escena?.objetivo, !listo && `Elige una tropa y ${conDedo ? 'toca donde la quieras' : 'colócala con clic derecho'}.`].filter(Boolean).join(' ') : ''));
    rehacer($('.bt-mandos'), htmlMandos(teclas, rutasFijas, enCombate ? paso.rendicion?.[info.lado] ?? null : null, rindo, pidiendo));
    const tuyos = info.tuyos.flatMap((id) => bloques.filter((b) => b.id === id)).map((b) => ({ ...b, formacion: formacionVista(b.tropaId, b.formacion) }));
    // las cartas y el riel solo se rehacen si cambian: rehacerlos cada paso se comería los clics
    const piedrasDe = (b: BloqueVisto) => { const tiro = deTiro(b.tropaId); return tiro && b.tiros !== null ? { quedan: b.tiros, de: tiro.municion } : null; };
    const ahoraMs = performance.now(), perdidaDe = (id: string) => { const p = perdidas.get(id); return p && ahoraMs - p.t < PERDIDA_MS ? { ...p, hace: Math.round(ahoraMs - p.t) / 1000 } : null; };
    // tras las tuyas, las que cediste (un clic las recupera); en las que te cedieron, de quién son
    const cedidas = bloques.filter((b) => b.cedida?.de === info!.heroe && viva(b)).map((b) => ({ ...b, formacion: formacionVista(b.tropaId, b.formacion) }));
    // las cartas en el orden del jugador (juntas por grupos, o como las arrastró) dentro de las de su dueño; los carros de tu bando, aparte
    const suyosCarros = (escena ? [] : paso.carros).filter((c) => c.dueno === info!.lado), porId = new Map([...tuyos, ...cedidas].map((b) => [b.id, b]));
    const esteras = porDueno(ordenDeCartas(ordenCartas, [...porId.keys()]).map((id) => porId.get(id)!));
    ordenCartas = esteras.flatMap((e) => e.bloques.map((b) => b.id));
    const marcas = marcasDeGrupos([...ordenCartas, ...suyosCarros.map((c) => c.id)], grupos);
    const cartas = [...esteras.map((e) => htmlEstera(e.relacion, e.nombre, e.bloques.map((b) => htmlCarta(b, elegidos.has(b.id), delTicket.get(b.id), piedrasDe(b), (ataques.get(b.id) ?? 0) > ahoraMs, perdidaDe(b.id), b.cedida?.de === info!.heroe ? nombreDe(b.cedida.a) : null, marcas.get(b.id))))),
      ...(suyosCarros.length ? [htmlEstera('aliado', 'Carros', suyosCarros.map((c) => htmlCartaCarro(c, carrosElegidos.has(c.id), marcas.get(c.id), c.tiene && c.tiene !== info!.heroe ? nombreDe(c.tiene) : null)), true)] : [])];
    rehacer(cartasEl, cartas.join(''));
    // las que no caben a su ancho, en dos filas
    const n = ordenCartas.length + suyosCarros.length;
    cartasEl.classList.toggle('dos', n * 61 + cartas.length * 12 > cartasEl.parentElement!.clientWidth);
    marcarArrastre();
    const primero = tuyos.find((b) => elegidos.has(b.id));
    const libres = enCombate ? ociosas(bloques, info.tuyos).length : 0, losGrupos = [...grupos].sort((a, b) => a[0] - b[0]).map(([n, g]) => ({ n, cuantas: g.size, elegido: mismaSeleccion(g, elegidos) }));
    const nuevo = elegidos.size && !losGrupos.some((g) => g.elegido) ? Array.from({ length: 9 }, (_, i) => i + 1).find((n) => !grupos.has(n)) ?? null : null;
    rehacer($('.bc-pestanas'), htmlPestanas(losGrupos, libres, teclas, nuevo));
    const enMano = tuyos.filter((b) => elegidos.has(b.id)), vivas = enMano.length > 0 && paso.fase !== 'acabada', propias = vivas && enMano.every((b) => !b.cedida);
    const van = enMarcha(), corriendo = corre() || (van.length > 0 && van.every((b) => b.hace === 'carrera'));
    const aliados = propias ? heroes.filter((h) => h.lado === info!.lado && h.id !== info!.heroe && h.estado === 'conectado') : [];
    if (!aliados.length) cediendo = false;
    const riel = !enMano.length ? '<p>Elige una tropa</p>' : htmlRiel({
      fase: paso.fase, pueden: puedenFormar(), actual: primero?.formacion ?? null, carrera: corriendo, modos: modosDe(enMano), teclas, retirable: enMano.some((b) => !b.cedida),
      jabalinas: botonJabalinas(enMano), recargar: conCaballeria(enMano), empujar: empujeDe(enMano),
    }) + htmlCeder(aliados, cediendo, vivas && enMano.every((b) => b.cedida?.a === info!.heroe));
    rehacer($('.bc-riel'), riel);
    const detalle = $('.bt-detalle');
    detalle.hidden = !primero;
    const cuales = enMano.map((b) => b.id).join();
    if (detalle.dataset.de !== cuales) { detalle.dataset.de = cuales; detalle.classList.remove('abierta'); }
    if (primero) rehacer(detalle, enMano.length > 1 ? htmlVarias(enMano.map((b) => ({ b, relacion: duenoDe(b).relacion }))) : htmlDetalle(primero, delTicket.get(primero.id), enCombate, piedrasDe(primero), duenoDe(primero).relacion === 'tuyo' ? 'Tuyos' : duenoDe(primero).nombre.replace(/^(De )?/, 'De ')));
    const muertes = $('.bt-muertes');
    muertes.hidden = !enCombate;
    muertes.querySelector('b')!.textContent = String(tuyos.reduce((n, b) => n + b.abatidos, 0));
    if (tabAbierto) pintarTab(bloques, quedan);
  }

  /** Pone `html` en `el` solo si cambió desde la última vez (el `innerHTML` leído no sale igual que el escrito: se compara con lo escrito) y no se
   * está pulsando nada suyo, que se perdería el clic. Las listas (`data-rueda`) siguen por donde iban. */
  function rehacer(el: HTMLElement, html: string): void {
    if (el.dataset.html === html || el.querySelector('button:active')) return;
    const ruedas = Array.from(el.querySelectorAll('[data-rueda]'), (x) => x.scrollTop);
    el.innerHTML = html;
    el.dataset.html = html;
    el.querySelectorAll('[data-rueda]').forEach((x, i) => (x.scrollTop = ruedas[i] ?? 0));
  }
  $('.bt-detalle').onclick = (e) => {
    const boton = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (boton?.dataset.suelta !== undefined) poner([]);
    else if (boton?.dataset.pliega !== undefined) $('.bt-detalle').classList.toggle('abierta');
    else if (boton?.dataset.ficha !== undefined) $('.bt-detalle').classList.toggle('con-ficha');
  };

  /** Abre o cierra los dos bandos, con el mapa grande en medio. */
  function abrirTab(abrir: boolean): void {
    tabAbierto = abrir;
    $('.bt-tab').hidden = !abrir;
    if (abrir && paso) hud(paso.bloques);
  }
  /** Abre o cierra el panel de cómo se manda. */
  function abrirPanel(abrir: boolean): void {
    panelAbierto = abrir;
    [cambiando, errorTeclas] = [null, ''];
    pintarPanel();
  }
  function pintarPanel(): void {
    $('.bt-teclas').parentElement!.hidden = !panelAbierto;
    if (panelAbierto) rehacer($('.bt-teclas'), htmlTeclas(teclas, cambiando, errorTeclas, op.gizmos, calidad, conDedo));
  }
  $('.bt-tab').onclick = (e) => { if ((e.target as HTMLElement).closest('[data-cerrar]')) abrirTab(false); };
  $('.bt-teclas').onclick = (e) => {
    const boton = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (boton?.dataset.cerrar !== undefined) return abrirPanel(false);
    if (boton?.dataset.restablecer !== undefined) {
      Object.assign(teclas, POR_DEFECTO());
      escribir(CLAVE_TECLAS, JSON.stringify(teclas));
      [cambiando, errorTeclas] = [null, ''];
    } else if (boton?.dataset.tecla) [cambiando, errorTeclas] = [boton.dataset.tecla, ''];
    else if (boton?.dataset.calidad) {
      calidad = boton.dataset.calidad as Calidad;
      escribir(CLAVE_CALIDAD, calidad);
      vista.calidad(calidad);
    }
    pintarPanel();
    if (paso) hud(paso.bloques);
  };

  /** Al dar «Listo»: guarda dónde y cómo pusiste tus escuadras, para proponerlo en la próxima batalla de este tipo. */
  function recordarDespliegue(): void {
    const h = yo();
    if (h && paso && info) escribir(claveDeDespliegue(h, info.tipo), JSON.stringify(guardarDespliegue(paso.bloques.filter((b) => info!.tuyos.includes(b.id)), info.despliegue)));
  }
  /** Al entrar antes de empezar: si hay un despliegue guardado de este tipo que sirve (mismas escuadras y tropas, dentro de tu rectángulo), se pone. */
  function proponerElDespliegue(c: CampoDeBatalla): void {
    const h = yo();
    if (!h || (c.fase !== 'esperando' && c.fase !== 'preparacion')) return;
    let guardado: unknown = null;
    try { guardado = JSON.parse(leer(claveDeDespliegue(h, c.tipo)) ?? 'null'); } catch { /* guardado roto: se ignora */ }
    const puestos = proponerDespliegue(guardado, c.bloques.filter((b) => c.tuyos.includes(b.id)), c.despliegue);
    if (!puestos) return;
    // shortcut: si el servidor rechaza un punto (agua honda), esa escuadra se queda donde estaba, sin avisar; comprobando `pisable` aquí si pasa a menudo
    for (const { id, x, y, formacion } of puestos) {
      mandar({ orden: { id: ++ordenes, bloques: [id], accion: { mover: { x, y } } } });
      if (formacion !== c.bloques.find((b) => b.id === id)!.formacion && c.formaciones[id]?.includes(formacion)) mandar({ orden: { id: ++ordenes, bloques: [id], accion: { formacion } } });
    }
    avisar('Despliegue de la última vez');
  }
  function pintarTab(bloques: BloqueVisto[], quedan: number): void {
    if (!paso || !info) return;
    if (!grande) {
      grande = new Minimapa(campo, (p) => [centrar(p), abrirTab(false)], 240);
      grande.orientar(info.spawns[info.lado], info.spawns[info.lado === 'atacante' ? 'defensor' : 'atacante']);
      grande.miLado = info.lado;
    }
    rehacer($('.bt-tab'), htmlTab({
      fase: paso.fase, lado: info.lado, yo: info.heroe,
      titulo: TITULO[info.tipo] ?? 'Batalla', reloj: `${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, '0')}`, heroes, bloques, carros, suministros, rendicion: paso.rendicion,
      sinHeroe: (lado) => sinHeroe(info!.tipo, lado) ?? 'Sin héroe', bandos: losBandos(), nombreFaccion: op.nombreFaccion ?? (() => ''), nombreClase: (id) => nombreDeClase(id),
      relacionDe: (h) => (h.lado !== info!.lado ? 'enemigo' : h.id === yo() ? 'tuyo' : delHeroe.get(h.id)?.comandanteId === yo() ? 'mercenario' : 'aliado'),
    }));
    $('.bn-mapa')?.append(grande.lienzo);
  }

  function acabar(f: Fin): void {
    // tuyas, también las que cediste; las que te prestaron, de su dueño
    const mias = (paso?.bloques ?? []).filter((b) => !b.sinFuerza && b.lado === info?.lado && b.cedida?.a !== yo() && (info?.tuyos.includes(b.id) || b.cedida?.de === yo()));
    const fin = $('.batalla-fin');
    fin.innerHTML = htmlFinal({ fin: f, lado: info?.lado ?? 'atacante', bloques: paso?.bloques ?? [], bandos: losBandos(), tuyas: porDueno(mias), rescate: !!escena?.casa }, VOLVER_EN_S);
    fin.hidden = false;
    // cuenta atrás, como la de entrar: al acabar, al mapa solo (Víctor, 2026-12-16)
    let quedan = VOLVER_EN_S;
    const boton = $('.batalla-volver'), salir = () => { clearInterval(reloj); cerrar(); op.alSalir(); };
    const reloj = window.setInterval(() => {
      if (!boton.isConnected) return clearInterval(reloj);
      if (--quedan <= 0) return salir();
      boton.querySelector('i')!.style.setProperty('--v', `${(100 * quedan) / VOLVER_EN_S}%`);
      boton.querySelector('b')!.textContent = String(quedan);
    }, 1000);
    boton.onclick = salir;
  }

  /** Se agotaron los reintentos: si la batalla seguía, sales derrotado, herido y con tus tropas; si se perdió para todos, queda anulada. */
  function sinConexion(): void {
    cerrada = true;
    ws.onclose = null;
    ws.close();
    $('.batalla-fin').innerHTML = htmlFuera();
    $('.batalla-fin').hidden = false;
    $('.batalla-volver').onclick = () => { cerrar(); op.alSalir(); };
  }

  function cerrar(): void {
    cerrada = true;
    clearTimeout(espera);
    ws.onclose = null;
    ws.close();
    window.removeEventListener('keydown', tecla, true);
    window.removeEventListener('keyup', sueltaEspacio, true);
    window.removeEventListener('blur', sinFoco);
    cancelAnimationFrame(cuadro);
    for (const { sprite } of [...barras.values(), ...[...figurasCarro.values()].map((f) => f.barra)]) {
      sprite.material.map?.dispose();
      sprite.material.dispose();
    }
    vista.activa(false);
    tropel.destruir();
    vista.renderer.dispose();
    caja.innerHTML = '';
  }
  return cerrar;
}

/** Lo que espera la pantalla del final antes de volver al mapa sola. */
const VOLVER_EN_S = 10;

const RECHAZO = {
  no_es_tuyo: 'Ese bloque no es tuyo.',
  no_es_aliado: 'Solo se cede a un aliado de tu bando que esté en la batalla.',
  solo_el_dueno: 'Solo su dueño puede retirar esa escuadra.',
  huyendo: 'Huyen: no obedecen.',
  fuera_del_campo: 'Ese punto está fuera del campo.',
  acabada: 'La batalla ya acabó.',
  no_existe: 'Ese bloque ya no está.',
  formacion_no_permitida: 'Ese bloque no sabe formar así.',
  fuera_del_despliegue: 'Ahí no: despliega dentro del rectángulo de tu placa.',
  no_se_pisa: 'Ahí no se puede ir: es agua honda, un acantilado, una casa o una cerca.',
  solo_retirada: 'Tu héroe va sin soldados: solo puede retirarse.',
  carro_ajeno: 'Ese carro no es de tu bando: rodéalo con tus soldados para tomarlo.',
  carro_asegurado: 'Ese carro ya está asegurado.',
  sin_carros: 'En esta batalla no hay rendición.',
  cola_llena: 'La ruta ya tiene demasiados puntos.',
  modo_no_permitido: 'Esa escuadra no puede usar ese modo.',
  orden_invalida: 'Esa orden no vale.',
  carro_ocupado: 'Ese carro lo tiene otro de tu bando: espera a que lo suelte.',
  sin_jabalinas: 'No les quedan jabalinas: a por más al suministro, o al cuerpo a cuerpo.',
  sin_blanco: 'No tienen a nadie delante: a tiro para sus jabalinas (y sin ninguna en el aire), o pegado a su muro para empujarlo.',
  no_es_caballeria: 'Solo la caballería y los carros pueden retirarse a recargar.',
  en_espera: 'Aún no pueden volver a empujar: están recobrando el aliento.',
  en_reposo: 'En reposo no hay habilidades: forma primero.',
  puerta_rota: 'Esa puerta está rota: ya no se cierra.',
  no_a_pie: 'Las escalas solo las llevan los de a pie.',
  sin_escala: 'Esa escuadra no lleva escala.',
  escala_ocupada: 'Esa escala ya la lleva otra escuadra, o esta ya lleva una.',
  no_se_escala: 'Ahí no se apoya una escala: busca un trozo de muro sin torre ni puerta, con suelo firme delante.',
  con_escala: 'Con la escala a cuestas no se corre ni se forma muro de escudos.',
  sin_torre: 'No hay torre que empujar: solo el atacante, y la que está parada.',
  torre_ocupada: 'Esa torre ya la empuja otra escuadra, o esta ya lleva una escala o una torre.',
  no_se_arrima: 'La torre solo se arrima en los sitios marcados, y en uno libre.',
} as const;
