// La batalla en el cliente (docs/Analisis_Batallas_Bandidos.md, fases 0 y 1): el campo de la mesa (`vistaCampo.ts`) con los bloques como
// soldados de la miniatura del mapa, conectada al servidor de batallas (`servidor-batalla/servidor.ts`) con el protocolo de `servidor-batalla/protocolo.ts`.
// Clic en un bloque tuyo lo elige (Mayús suma); clic derecho en el suelo los mueve allí, y en un bloque enemigo lo atacan; «Alto» (o la H) los para
// y «Retirada» (o la R) los saca del campo por el borde de tu bando.
// F1-F5 (o los botones), la formación de los elegidos. Arriba a la derecha, el minimapa (un clic lleva la cámara allí); en el campo, los
// puntos de suministro, una casita con el tejado del color de su dueño. Antes de empezar, el clic derecho despliega dentro del rectángulo de tu placa, y «Listo».
// En una caravana (§3.10.1): los carros con su círculo, su barra de conquista y su cuenta de asegurar, el círculo de llegada de cada bando y el rectángulo donde salen sus carros;
// clic en un carro de tu bando lo elige y el clic derecho lo lleva allí; «Rendirse» vota la rendición de tu bando.
import * as THREE from 'three';
import type { BattleTicket } from '../contrato/gen/bronzeage/v1/battle_pb';
import { EXPULSADO, VERSION, type BloqueVisto, type CampoDeBatalla, type CarroVisto, type DelServidor, type Rect, type Fin, type Paso, type SuministroVisto } from '../../servidor-batalla/protocolo';
import { campoDelTicket } from './campo/ticket';
import { alturaDelCampo, type Campo } from './campo/generador';
import { Vista3D } from './vistaCampo';
import { soldado, Tropel } from '../mundo3d/figuras';
import { avisosDe, avisosDeCarros, avisosDeSuministros, entre, nombreDelSuministro, textoDelFin, type Toma } from './estado';
import { Minimapa } from './minimapa';
import { Tropa, type Soldado } from './soldados';

/** El paso del servidor (s): se pinta uno por detrás, entre los dos últimos. */
const PASO_S = 0.25;
const COLOR = { atacante: 0xc8402f, defensor: 0x3a63c4 } as const;
const BLANCO = new THREE.Color(0xffffff);
/** Lo que se pinta en el suelo (aros y bordes): lo tapan los árboles y lo que haya delante, y se adelanta un poco para no parpadear con el relieve. */
const SOBRE_EL_SUELO = { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 } as const;
/** La miniatura del mapa mide 0,136 de alto: a 1,8 m en el campo. */
const ESCALA_SOLDADO = 1.8 / 0.136;
const ESTADO = { firme: 'firme', vacilante: 'vacila', desbandada: 'huye', fuera: 'fuera', muerto: 'caído' } as const;
/** Las formaciones que se pueden elegir, con su tecla; reposo, columna y cuadro forman como la línea y no salen. */
const FORMACION = [['linea', 'Línea'], ['dispersa', 'Dispersa'], ['muro_escudos', 'Muro de escudos'], ['testudo', 'Testudo'], ['cuna', 'Cuña']] as const;
const FASE = { esperando: 'Esperando a los demás', preparacion: 'Preparación', en_curso: 'En combate', acabada: 'Acabada' } as const;

export interface Opciones {
  /** `ws://host:puerto` del servidor de batallas. */
  url: string;
  battleId: string;
  token: string;
  ticket: BattleTicket;
  /** Al cerrar la vista: con «Volver al mapa» al acabar (`true`) o con «Al mapa» a mitad, que no para la batalla (`false`). */
  alSalir: (acabada: boolean) => void;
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
  caja.innerHTML = `<div class="batalla-campo" style="position:absolute;inset:0"></div>
    <div class="batalla-hud" style="position:absolute;top:8px;left:8px;padding:8px 12px;background:#0009;color:#fff;font:14px sans-serif;border-radius:6px;max-width:320px">
      <div class="batalla-fase">Conectando…</div><div class="batalla-tuyos" style="margin-top:6px"></div><div class="batalla-suministros" style="margin-top:6px"></div>
      <div class="batalla-carros" style="margin-top:6px"></div>
      <button class="batalla-alto" type="button" style="margin-top:6px">Alto (H)</button>
      <button class="batalla-retirada" type="button" style="margin-top:6px">Retirada (R)</button>
      <button class="batalla-al-mapa" type="button" style="margin-top:6px">Al mapa</button>
      <button class="batalla-listo" type="button" style="margin-top:6px;display:none">Listo</button>
      <button class="batalla-rendirse" type="button" style="margin-top:6px;display:none">Rendirse</button>
      <div class="batalla-formaciones" style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px"></div>
      <div class="batalla-aviso" style="margin-top:6px;color:#fc6"></div></div>
    <div class="batalla-avisos" style="position:absolute;top:8px;left:50%;transform:translateX(-50%);display:grid;gap:4px;font:15px sans-serif;color:#fff;text-align:center;pointer-events:none"></div>
    <div class="batalla-fin" style="position:absolute;inset:0;display:none;place-items:center;background:#0008;color:#fff;font:18px sans-serif"></div>`;
  const $ = <T extends HTMLElement>(s: string) => caja.querySelector(s) as T;
  const vista = new Vista3D($('.batalla-campo'));
  vista.soldadosDeReferencia = false;
  const campo: Campo = campoDelTicket(op.ticket);
  vista.pintar(campo);
  vista.activa(true);

  let info: CampoDeBatalla | null = null, paso: Paso | null = null, ordenes = 0;
  /** Los dos últimos pasos, para pintar entre ellos (un paso por detrás, para tener siempre los dos extremos). */
  let antes: Toma | null = null, ahora: Toma | null = null;
  const elegidos = new Set<string>();
  /** Por bloque, su huella en el suelo (para elegirlo y verlo en el bosque) y un soldado por hombre que tuvo. */
  const mallas = new Map<string, THREE.Mesh>();
  const soldados = new Map<string, THREE.Group[]>();
  /** Por bloque, dónde va cada soldado (`soldados.ts`), y la figura de cada uno. */
  const tropas = new Map<string, Tropa>();
  const figuraDe = new WeakMap<Soldado, THREE.Group>();
  /** Por bloque, su barra de moral, encima: un sprite con su lienzo, que se redibuja si cambia. */
  const barras = new Map<string, { sprite: THREE.Sprite; lienzo: HTMLCanvasElement; dibujada: string }>();
  const tropel = new Tropel();
  vista.escena.add(tropel.grupo);
  // si se corta, 5 reintentos cada 3 s (cada uno, hasta 3 s para que llegue el campo); si fallan todos, sales de la batalla (`sinConexion`)
  let ws: WebSocket, fallos = 0, cerrada = false, espera = 0;
  const mandar = (m: object) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ v: VERSION, ...m }));
  const conectar = () => {
    if (cerrada) return;
    ws = new WebSocket(`${op.url}/batalla/${op.battleId}`);
    ws.onopen = () => mandar({ entrar: { token: op.token } });
    if (fallos) espera = window.setTimeout(() => ws.close(), ENTRE_REINTENTOS_MS);
    ws.onclose = () => {
      clearTimeout(espera);
      if (cerrada || $('.batalla-fin').style.display !== 'none') return;
      if (++fallos > REINTENTOS) return sinConexion();
      $('.batalla-aviso').textContent = `Se perdió la conexión con la batalla. Reintento ${fallos} de ${REINTENTOS}…`;
      setTimeout(conectar, ENTRE_REINTENTOS_MS);
    };
    ws.onmessage = alMensaje;
  };
  const alMensaje = (e: MessageEvent) => {
    const m = JSON.parse(String(e.data)) as DelServidor;
    // ya saliste por agotar los reintentos (o vuelves desde el mapa después): fuera
    if ('error' in m && m.error === EXPULSADO) return sinConexion();
    // al volver a entrar, otro error (la batalla ya no está) cuenta como un reintento fallido
    if ('error' in m && fallos) return ws.close();
    if ('campo' in m && fallos) [fallos, $('.batalla-aviso').textContent] = [0, ''];
    if ('campo' in m) clearTimeout(espera);
    if ('campo' in m) {
      // el campo llega otra vez si recibes bloques a mitad (un mercenario tuyo que se une): la cámara se queda donde está
      if (!info) mirarA(m.campo);
      if (!info) ponerLlegadas(m.campo);
      info = m.campo;
      paso = m.campo;
      const p = m.campo.spawns[m.campo.lado];
      marcoDespliegue.geometry.dispose();
      marcoDespliegue.geometry = marcoSobreElCampo(campo, m.campo.despliegue, 1.5);
      minimapa.orientar(p, m.campo.spawns[m.campo.lado === 'atacante' ? 'defensor' : 'atacante']);
    }
    else if ('paso' in m) paso = m.paso;
    else if ('fin' in m) acabar(m.fin);
    else if ('respuesta' in m && 'rechazo' in m.respuesta) $('.batalla-aviso').textContent = RECHAZO[m.respuesta.rechazo];
    else if ('error' in m) $('.batalla-aviso').textContent = m.error;
    if (!paso || !('campo' in m || 'paso' in m)) return;
    [antes, ahora] = [ahora, { t: performance.now(), bloques: paso.bloques }];
    if (antes && info) for (const a of avisosDe(antes.bloques, ahora.bloques, info.lado)) avisar(a);
    if (info) for (const a of avisosDeSuministros(suministros, paso.suministros, info.lado)) avisar(a);
    if (info) for (const a of avisosDeCarros(carros, paso.carros, info.lado)) avisar(a);
    suministros = paso.suministros;
    carros = paso.carros;
    pintarSuministros();
    pintarCarros();
    hud(paso.bloques);
  };
  conectar();
  // cada cuadro, los bloques entre los dos últimos pasos
  let ultimo = performance.now();
  let cuadro = requestAnimationFrame(function pintar() {
    const t = performance.now(), dt = Math.min(0.1, (t - ultimo) / 1000);
    ultimo = t;
    if (ahora) {
      const bloques = entre(antes, ahora, t - 1000 * PASO_S);
      pintarBloques(bloques, dt);
      minimapa.pintar(bloques, suministros, elegidos, { x: vista.mandos.target.x, y: vista.mandos.target.z });
    }
    cuadro = requestAnimationFrame(pintar);
  });

  function avisar(texto: string): void {
    const d = document.createElement('div');
    d.style.cssText = 'background:#000a;padding:4px 10px;border-radius:4px';
    d.textContent = texto;
    $('.batalla-avisos').append(d);
    setTimeout(() => d.remove(), 6000);
  }

  const ordenar = (accion: object) => {
    if (!elegidos.size) return;
    carroElegido = null;
    $('.batalla-aviso').textContent = '';
    mandar({ orden: { id: ++ordenes, bloques: [...elegidos], accion } });
  };
  $('.batalla-alto').onclick = () => ordenar({ alto: true });
  $('.batalla-retirada').onclick = () => ordenar({ retirada: true });
  $('.batalla-al-mapa').onclick = () => { cerrar(); op.alSalir(false); };
  $('.batalla-listo').onclick = () => {
    mandar({ orden: { id: ++ordenes, bloques: [], accion: { listo: true } } });
    $('.batalla-aviso').textContent = '';
    $<HTMLButtonElement>('.batalla-listo').disabled = true;
    $('.batalla-listo').textContent = 'Esperando a los demás…';
  };
  $('.batalla-rendirse').onclick = () => {
    rindo = !rindo;
    mandar({ orden: { id: ++ordenes, bloques: [], accion: { rendirse: rindo } } });
    if (paso) hud(paso.bloques);
  };
  /** En una caravana, el círculo de llegada de cada bando y el rectángulo en el que salen sus carros, del color de su bando. */
  function ponerLlegadas(c: CampoDeBatalla): void {
    for (const lado of ['atacante', 'defensor'] as const) {
      const color = () => new THREE.MeshBasicMaterial({ color: COLOR[lado], ...SOBRE_EL_SUELO, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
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
  let carros: CarroVisto[] = [], carroElegido: string | null = null, rindo = false;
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
      f.lona.color.setHex(COLOR[c.dueno]).lerp(BLANCO, 0.25);
      // el aro sigue el relieve: se rehace solo si el carro se movió; y el carro mira hacia donde va (su eje largo es el z)
      if (Math.hypot(c.x - f.donde.x, c.y - f.donde.y) > 0.5) {
        if (!Number.isNaN(f.donde.x)) f.grupo.rotation.y = Math.atan2(c.x - f.donde.x, c.y - f.donde.y);
        f.aro.geometry.dispose();
        f.aro.geometry = aroSobreElCampo(campo, c.x, c.y, (info?.radioCarro ?? 15) - 0.6, info?.radioCarro ?? 15);
        f.donde = { x: c.x, y: c.y };
      }
      (f.aro.material as THREE.MeshBasicMaterial).color.setHex(c.disputado || carroElegido === c.id ? 0xffd23f : COLOR[c.dueno]);
      f.barra.sprite.position.set(c.x, h + 4, c.y);
      const clave = `${c.tomando} ${c.progreso} ${c.asegurando}`;
      if (clave === f.barra.dibujada) continue;
      const g = f.barra.lienzo.getContext('2d')!;
      g.clearRect(0, 0, 64, 8);
      if (c.tomando || c.asegurando) {
        g.fillStyle = '#000b';
        g.fillRect(0, 0, 64, 8);
        g.fillStyle = c.tomando ? `#${COLOR[c.tomando].toString(16).padStart(6, '0')}` : '#eee';
        g.fillRect(1, 1, Math.round(62 * (c.tomando ? c.progreso / 100 : c.asegurando / 60)), 6);
      }
      (f.barra.sprite.material.map as THREE.CanvasTexture).needsUpdate = true;
      f.barra.dibujada = clave;
    }
  }
  /** Un carro: caja, toldo (su material, para teñirlo del dueño) y cuatro ruedas, con el buey que tira de él delante, hacia +z. */
  function nuevoCarro(): { grupo: THREE.Group; lona: THREE.MeshLambertMaterial } {
    const madera = new THREE.MeshLambertMaterial({ color: 0x8a6440 }), lona = new THREE.MeshLambertMaterial({ color: 0xe0d2b0 });
    const piel = new THREE.MeshLambertMaterial({ color: 0x5a3f2a });
    const buey = (): THREE.Group => {
      const b = new THREE.Group(), cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.85, 2), piel), cabeza = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.7), piel);
      cuerpo.position.set(0, 1.25, 0);
      cabeza.position.set(0, 1.4, 1.25);
      b.add(cuerpo, cabeza);
      for (const [px, pz] of [[-0.3, -0.75], [0.3, -0.75], [-0.3, 0.75], [0.3, 0.75]] as const) {
        const pata = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.85, 0.2), piel);
        pata.position.set(px, 0.42, pz);
        b.add(pata);
      }
      for (const lado of [-1, 1]) {
        const cuerno = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.08), lona);
        cuerno.position.set(lado * 0.38, 1.72, 1.35);
        b.add(cuerno);
      }
      b.position.z = 3.6;
      return b;
    };
    {
      const carro = new THREE.Group(), caja = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 3.2), madera), toldo = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 3, 10, 1, false, 0, Math.PI), lona);
      caja.position.y = 1.1;
      toldo.rotation.x = Math.PI / 2;
      toldo.rotation.z = -Math.PI / 2;
      toldo.position.y = 1.5;
      for (const [rx, rz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const rueda = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.15, 12), madera);
        rueda.rotation.z = Math.PI / 2;
        rueda.position.set(rx * 0.98, 0.55, rz * 1.1);
        carro.add(rueda);
      }
      // la lanza, de la caja al yugo del buey
      const lanza = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.2), madera);
      lanza.position.set(0, 0.95, 2.6);
      carro.add(caja, toldo, lanza, buey());
      return { grupo: carro, lona };
    }
  }

  /** El rectángulo de despliegue de tu placa, mientras no empieza. */
  const marcoDespliegue = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffd23f, ...SOBRE_EL_SUELO, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  marcoDespliegue.renderOrder = 11;
  marcoDespliegue.visible = false;
  vista.escena.add(marcoDespliegue);
  /** El minimapa: un clic mueve la cámara, sin girarla, para que mire a ese punto. */
  const minimapa = new Minimapa(campo, (p) => {
    const t = vista.mandos.target, dx = p.x - t.x, dz = p.y - t.z, dy = alturaDelCampo(campo, p.x, p.y) - t.y;
    t.set(p.x, t.y + dy, p.y);
    vista.camara.position.x += dx;
    vista.camara.position.y += dy;
    vista.camara.position.z += dz;
  });
  caja.append(minimapa.lienzo);
  /** Los suministros del último paso y, por cada uno, su casita en el campo (el aro de su zona, las paredes y el tejado). Casitas y no
   * banderas: las banderas serán los puntos de captura. */
  let suministros: SuministroVisto[] = [];
  const casitas = new Map<string, { aro: THREE.Mesh; tejado: THREE.Mesh }>();
  const tecla = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() === 'h') ordenar({ alto: true });
    if (e.key.toLowerCase() === 'r') ordenar({ retirada: true });
    const f = FORMACION[Number(e.key.slice(1)) - 1];
    if (/^F[1-5]$/.test(e.key) && f) { e.preventDefault(); if (puedenFormar().includes(f[0])) ordenar({ formacion: f[0] }); }
  };
  /** Las formaciones que pueden tomar todos los elegidos. */
  const puedenFormar = () => FORMACION.map(([f]) => f as string).filter((f) => elegidos.size > 0 && [...elegidos].every((id) => info?.formaciones[id]?.includes(f)));
  $('.batalla-formaciones').onclick = (e) => { const f = (e.target as HTMLElement).dataset.f; if (f) ordenar({ formacion: f }); };
  window.addEventListener('keydown', tecla);

  // clic (sin arrastrar): el izquierdo elige, el derecho manda; el doble clic derecho, a la carrera
  const lienzo = vista.renderer.domElement;
  let abajo: { x: number; y: number } | null = null, ultimoDerecho = { t: 0, x: 0, y: 0 };
  lienzo.addEventListener('pointerdown', (e) => (abajo = { x: e.clientX, y: e.clientY }));
  lienzo.addEventListener('contextmenu', (e) => e.preventDefault());
  lienzo.addEventListener('pointerup', (e) => {
    if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 4 || !info) return;
    const bloque = bloqueEn(e.clientX, e.clientY);
    if (e.button === 0) {
      if (!e.shiftKey) elegidos.clear();
      if (bloque && info.tuyos.includes(bloque.id)) elegidos.add(bloque.id);
      // un carro de tu bando se elige solo (sin bloques): el clic derecho lo mueve
      const carro = bloque ? undefined : carroEn(e.clientX, e.clientY);
      carroElegido = carro && carro.dueno === info.lado ? carro.id : null;
      if (carroElegido) elegidos.clear();
      pintarCarros();
      if (paso) hud(paso.bloques);
    } else if (e.button === 2 && carroElegido) {
      const q = vista.sueloEn(e.clientX, e.clientY);
      if (q) mandar({ orden: { id: ++ordenes, bloques: [], accion: { carro: { id: carroElegido, mover: { x: q.x, y: q.z } } } } });
    } else if (e.button === 2) {
      const correr = e.timeStamp - ultimoDerecho.t < 400 && Math.hypot(e.clientX - ultimoDerecho.x, e.clientY - ultimoDerecho.y) < 20;
      ultimoDerecho = { t: correr ? 0 : e.timeStamp, x: e.clientX, y: e.clientY };
      if (bloque && bloque.lado !== info.lado) ordenar({ atacar: { bloque: bloque.id }, correr });
      else {
        const q = vista.sueloEn(e.clientX, e.clientY);
        if (q) ordenar({ mover: { x: q.x, y: q.z }, correr });
      }
    }
  });

  function bloqueEn(x: number, y: number): BloqueVisto | undefined {
    const r = lienzo.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), vista.camara);
    const toque = ray.intersectObjects([...mallas.values()].filter((m) => m.visible))[0];
    return paso?.bloques.find((b) => mallas.get(b.id) === toque?.object);
  }

  function carroEn(x: number, y: number): CarroVisto | undefined {
    const r = lienzo.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), vista.camara);
    const toque = ray.intersectObjects([...figurasCarro.values()].filter((f) => f.grupo.visible).map((f) => f.grupo), true)[0];
    // el buey es un grupo dentro del carro: se sube hasta dar con el carro
    const dentro = (g: THREE.Object3D): boolean => { for (let o: THREE.Object3D | null = toque?.object ?? null; o; o = o.parent) if (o === g) return true; return false; };
    return carros.find((c) => { const g = figurasCarro.get(c.id)?.grupo; return !!g && dentro(g); });
  }

  function mirarA(c: CampoDeBatalla): void {
    const p = c.lado === 'atacante' ? c.spawns.atacante : c.spawns.defensor;
    const h = alturaDelCampo(campo, p.x, p.y);
    vista.mandos.target.set(p.x, h, p.y);
    vista.camara.position.set(p.x - c.spawns.eje.x * 90 * (c.lado === 'atacante' ? -1 : 1), h + 70, p.y - c.spawns.eje.y * 90 * (c.lado === 'atacante' ? -1 : 1));
  }

  // shortcut: los soldados andan con un vaivén, sin piernas ni golpes; con las animaciones de las figuras, si se hacen
  /** Cada bloque, con un soldado de la miniatura del mapa por cada hombre que le queda (cada uno camina a su sitio de la formación,
   * `soldados.ts`), su huella y su barra de moral. Cada cuadro, `dt` segundos después del anterior. */
  function pintarBloques(bloques: BloqueVisto[], dt: number): void {
    const figuras: THREE.Group[] = [];
    for (const b of bloques) {
      let m = mallas.get(b.id);
      const vivo = b.estado !== 'muerto' && b.estado !== 'fuera';
      if (!m) {
        // la huella, por encima de los árboles: en un bosque, si no, no se vería dónde está el bloque
        m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), new THREE.MeshBasicMaterial({ color: COLOR[b.lado], depthTest: false, transparent: true, opacity: 0.35 }));
        m.renderOrder = 10;
        mallas.set(b.id, m);
        vista.escena.add(m);
        soldados.set(b.id, Array.from({ length: b.soldados }, (_, i) => soldado(COLOR[b.lado], i === Math.floor(Math.min(b.soldados, b.columnas) / 2))));
      }
      m.visible = vivo;
      barra(b, vivo);
      m.scale.set(b.fondo + 0.6, 1, b.frente + 0.4);
      m.position.set(b.x, alturaDelCampo(campo, b.x, b.y) + 0.1, b.y);
      m.rotation.y = -b.rumbo;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.setHex(elegidos.has(b.id) ? 0xffd23f : COLOR[b.lado]);
      mat.color.multiplyScalar(b.estado === 'desbandada' ? 0.5 : 1);
      if (!vivo) continue;
      // cada soldado, en su sitio o andando hacia él; adelante es (cos, sin) de su rumbo y la miniatura mira a su +z
      let tropa = tropas.get(b.id);
      if (!tropa) tropas.set(b.id, (tropa = new Tropa()));
      tropa.actualizar(b, dt);
      const libres = soldados.get(b.id)!;
      tropa.soldados.forEach((s, i) => {
        let g = figuraDe.get(s);
        if (!g) figuraDe.set(s, (g = libres[i]!));
        g.position.set(s.x, alturaDelCampo(campo, s.x, s.y) + s.alto, s.y);
        g.rotation.set(0, Math.PI / 2 - s.rumbo, s.balanceo);
        g.scale.setScalar(ESCALA_SOLDADO);
        figuras.push(g);
      });
    }
    tropel.pintar([{ figuras }]);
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
      const color = s.dueno ? COLOR[s.dueno] : 0xeeeeee;
      (b.tejado.material as THREE.MeshLambertMaterial).color.setHex(color);
      (b.aro.material as THREE.MeshBasicMaterial).color.setHex(s.disputado ? 0xffd23f : color);
    }
  }

  /** La barra de moral encima del bloque: verde firme, amarilla si vacila, roja si huye. */
  function barra(b: BloqueVisto, vivo: boolean): void {
    let r = barras.get(b.id);
    if (!r) {
      const lienzo = Object.assign(document.createElement('canvas'), { width: 64, height: 8 });
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(lienzo), depthTest: false }));
      sprite.renderOrder = 12;
      sprite.scale.set(5, 0.6, 1);
      vista.escena.add(sprite);
      barras.set(b.id, (r = { sprite, lienzo, dibujada: '' }));
    }
    r.sprite.visible = vivo;
    r.sprite.position.set(b.x, alturaDelCampo(campo, b.x, b.y) + 4, b.y);
    const clave = `${Math.round(b.moral)} ${b.estado}`;
    if (!vivo || clave === r.dibujada) return;
    const g = r.lienzo.getContext('2d')!;
    g.fillStyle = '#000b';
    g.fillRect(0, 0, 64, 8);
    g.fillStyle = b.estado === 'desbandada' ? '#d33' : b.estado === 'vacilante' ? '#ec3' : '#4c4';
    g.fillRect(1, 1, Math.round((62 * b.moral) / 100), 6);
    (r.sprite.material.map as THREE.CanvasTexture).needsUpdate = true;
    r.dibujada = clave;
  }

  /** El reloj, tus bloques con su moral, los botones de formación y el despliegue: en cada paso. */
  function hud(bloques: BloqueVisto[]): void {
    for (const id of elegidos) if (!bloques.some((b) => b.id === id && b.estado !== 'muerto' && b.estado !== 'fuera')) elegidos.delete(id);
    const quedan = paso?.plazo ? ` · ${Math.max(0, Math.ceil((paso.plazo - Date.now()) / 1000))} s` : '';
    const sinEmpezar = paso?.fase === 'esperando' || paso?.fase === 'preparacion';
    $('.batalla-fase').textContent = paso ? `${FASE[paso.fase]}${quedan}${sinEmpezar ? ': coloca tus bloques con clic derecho dentro del círculo' : ''}` : '';
    marcoDespliegue.visible = sinEmpezar && !!info;
    $('.batalla-listo').style.display = sinEmpezar ? '' : 'none';
    $('.batalla-tuyos').innerHTML = bloques.filter((b) => info?.tuyos.includes(b.id)).map((b) =>
      `<div style="${elegidos.has(b.id) ? 'color:#ffd23f' : ''}">${b.heroe ? '★ ' : ''}${b.nombre}: ${b.sinFuerza ? 'sin soldados, solo puede retirarse' : `${b.soldados} · ${nombreDe(b.formacion)}`} · ${ESTADO[b.estado]}
        <div style="height:4px;background:#0006;margin:2px 0 4px"><div style="height:4px;width:${Math.round(b.moral)}%;background:${b.estado === 'desbandada' ? '#d33' : b.estado === 'vacilante' ? '#ec3' : '#4c4'}"></div></div></div>`).join('');
    // los botones solo se rehacen si cambian: rehacerlos cada paso se comería los clics
    const botones = puedenFormar().map((f) => `<button type="button" data-f="${f}">${nombreDe(f)} (F${FORMACION.findIndex(([x]) => x === f) + 1})</button>`).join('');
    if ($('.batalla-formaciones').innerHTML !== botones) $('.batalla-formaciones').innerHTML = botones;
    // los suministros que alguien está tomando o que están disputados
    $('.batalla-suministros').innerHTML = info ? suministros.filter((s) => s.tomando || s.disputado).map((s) => {
      const nombre = nombreDelSuministro(s, info!.lado);
      return `<div>${s.disputado ? `Se lucha por ${nombre}` : `${s.tomando === info!.lado ? 'Tomas' : 'El enemigo toma'} ${nombre}: ${s.progreso} %`}</div>`;
    }).join('') : '';
    // en una caravana: los carros de cada bando, los que se disputan, se toman o se aseguran, y la rendición de tu bando
    const r = paso?.rendicion?.[info?.lado ?? 'atacante'];
    $('.batalla-rendirse').style.display = r && paso?.fase === 'en_curso' ? '' : 'none';
    $('.batalla-rendirse').textContent = rindo ? 'Retirar mi voto de rendición' : 'Rendirse';
    if (!info || !carros.length) return;
    const lado = info.lado, de = (l: boolean) => carros.filter((c) => (c.asegurado ?? c.dueno) === lado === l);
    const cuenta = (cs: CarroVisto[]) => `${cs.length} (${cs.filter((c) => c.asegurado).length} asegurados)`;
    const estado = (c: CarroVisto) => (c.asegurado ? '' : c.disputado ? 'Se lucha por un carro' : c.tomando ? `${c.tomando === lado ? 'Tomas un carro' : 'El enemigo toma un carro tuyo'}: ${c.progreso} %` : c.asegurando ? `${c.dueno === lado ? 'Aseguras un carro' : 'El enemigo asegura un carro'}: ${c.asegurando} de 60 s` : '');
    $('.batalla-carros').innerHTML = `<div>Carros: tuyos ${cuenta(de(true))} · del enemigo ${cuenta(de(false))}</div>` +
      carros.map(estado).filter(Boolean).map((t) => `<div>${t}</div>`).join('') +
      (carroElegido ? '<div style="color:#ffd23f">Carro elegido: clic derecho para llevarlo</div>' : '<div style="opacity:.7">Clic en un carro tuyo para moverlo; llévalo a tu círculo y aguanta 60 s</div>') +
      (r ? `<div>Rendición de tu bando: ${r.votos} de ${r.conectados} (hace falta más de la mitad)</div>` : '');
  }

  function acabar(f: Fin): void {
    const { titulo, detalle } = textoDelFin(f, info?.lado ?? 'atacante', f.escuadras.reduce((s, e) => s + e.muertos, 0));
    const fin = $('.batalla-fin');
    fin.style.display = 'grid'; // no `hidden`: el display del estilo lo pisaba y la capa tapaba la batalla desde el principio
    fin.innerHTML = `<div style="text-align:center;max-width:460px"><div style="font-size:28px">${titulo}</div>
      <div>${detalle}</div>
      <button type="button" class="batalla-volver" style="margin-top:12px">Volver al mapa</button></div>`;
    $('.batalla-volver').onclick = () => { cerrar(); op.alSalir(true); };
  }

  /** Se agotaron los reintentos: si la batalla seguía, sales derrotado, herido y con tus tropas; si se perdió para todos, queda anulada. */
  function sinConexion(): void {
    cerrada = true;
    ws.onclose = null;
    ws.close();
    const fin = $('.batalla-fin');
    fin.style.display = 'grid';
    fin.innerHTML = `<div style="text-align:center;max-width:460px"><div style="font-size:28px">Fuera de la batalla</div>
      <div>Se perdió la conexión. Si la batalla seguía, has salido de ella derrotado: vuelves al mapa herido, con tus tropas. Si se perdió para todos, queda anulada y nadie pierde nada.</div>
      <button type="button" class="batalla-volver" style="margin-top:12px">Volver al mapa</button></div>`;
    $('.batalla-volver').onclick = () => { cerrar(); op.alSalir(true); };
  }

  function cerrar(): void {
    cerrada = true;
    clearTimeout(espera);
    ws.onclose = null;
    ws.close();
    window.removeEventListener('keydown', tecla);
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

const nombreDe = (f: string) => FORMACION.find(([x]) => x === f)?.[1] ?? 'Línea';

const RECHAZO = {
  no_es_tuyo: 'Ese bloque no es tuyo.',
  huyendo: 'Huyen: no obedecen.',
  fuera_del_campo: 'Ese punto está fuera del campo.',
  acabada: 'La batalla ya acabó.',
  no_existe: 'Ese bloque ya no está.',
  formacion_no_permitida: 'Ese bloque no sabe formar así.',
  fuera_del_despliegue: 'Ahí no: despliega dentro del rectángulo de tu placa.',
  no_se_pisa: 'Ahí no se puede ir: es agua honda o un acantilado.',
  solo_retirada: 'Tu héroe va sin soldados: solo puede retirarse.',
  carro_ajeno: 'Ese carro no es de tu bando: rodéalo con tus soldados para tomarlo.',
  carro_asegurado: 'Ese carro ya está asegurado.',
  sin_carros: 'En esta batalla no hay rendición.',
} as const;
