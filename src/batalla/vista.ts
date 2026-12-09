// La batalla en el cliente (fase 0 de docs/Analisis_Batallas_Bandidos.md): el campo de la mesa (`vistaCampo.ts`) con los bloques como
// rectángulos, conectada al servidor de batallas (`servidor-batalla/servidor.ts`) con el protocolo de `servidor-batalla/protocolo.ts`.
// Clic en un bloque tuyo lo elige (Mayús suma); clic derecho en el suelo los mueve allí, y en un bloque enemigo lo atacan; «Alto» (o la H) los para.
import * as THREE from 'three';
import type { BattleTicket } from '../contrato/gen/bronzeage/v1/battle_pb';
import { VERSION, type BloqueVisto, type CampoDeBatalla, type DelServidor, type Fin, type Paso } from '../../servidor-batalla/protocolo';
import { campoDelTicket } from './campo/ticket';
import { alturaDelCampo, type Campo } from './campo/generador';
import { Vista3D } from './vistaCampo';

const COLOR = { atacante: 0xc8402f, defensor: 0x3a63c4 } as const;
const ESTADO = { firme: 'firme', vacilante: 'vacila', desbandada: 'huye', fuera: 'fuera', muerto: 'caído' } as const;
const FASE = { esperando: 'Esperando a los demás', preparacion: 'Preparación', en_curso: 'En combate', acabada: 'Acabada' } as const;

export interface Opciones {
  /** `ws://host:puerto` del servidor de batallas. */
  url: string;
  battleId: string;
  token: string;
  ticket: BattleTicket;
  /** Al cerrar la batalla (con «Volver al mapa»). */
  alSalir: () => void;
}

/** Abre la batalla a pantalla completa dentro de `caja`. Devuelve con qué cerrarla. */
export function abrirBatalla(caja: HTMLElement, op: Opciones): () => void {
  caja.innerHTML = `<div class="batalla-campo" style="position:absolute;inset:0"></div>
    <div class="batalla-hud" style="position:absolute;top:8px;left:8px;padding:8px 12px;background:#0009;color:#fff;font:14px sans-serif;border-radius:6px;max-width:320px">
      <div class="batalla-fase">Conectando…</div><div class="batalla-tuyos" style="margin-top:6px"></div>
      <button class="batalla-alto" type="button" style="margin-top:6px">Alto (H)</button>
      <div class="batalla-aviso" style="margin-top:6px;color:#fc6"></div></div>
    <div class="batalla-fin" hidden style="position:absolute;inset:0;display:grid;place-items:center;background:#0008;color:#fff;font:18px sans-serif"></div>`;
  const $ = <T extends HTMLElement>(s: string) => caja.querySelector(s) as T;
  const vista = new Vista3D($('.batalla-campo'));
  vista.soldadosDeReferencia = false;
  const campo: Campo = campoDelTicket(op.ticket);
  vista.pintar(campo);
  vista.activa(true);

  let info: CampoDeBatalla | null = null, paso: Paso | null = null, ordenes = 0;
  const elegidos = new Set<string>();
  const mallas = new Map<string, THREE.Mesh>();
  const ws = new WebSocket(`${op.url}/batalla/${op.battleId}`);
  const mandar = (m: object) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ v: VERSION, ...m }));
  ws.onopen = () => mandar({ entrar: { token: op.token } });
  ws.onclose = () => { if (!$('.batalla-fin').hidden) return; $('.batalla-aviso').textContent = 'Se perdió la conexión con la batalla.'; };
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data)) as DelServidor;
    if ('campo' in m) { info = m.campo; paso = m.campo; mirarA(m.campo); }
    else if ('paso' in m) paso = m.paso;
    else if ('fin' in m) acabar(m.fin);
    else if ('respuesta' in m && 'rechazo' in m.respuesta) $('.batalla-aviso').textContent = RECHAZO[m.respuesta.rechazo];
    else if ('error' in m) $('.batalla-aviso').textContent = m.error;
    if (paso) pintarBloques(paso.bloques);
  };

  const ordenar = (accion: object) => {
    if (!elegidos.size) return;
    $('.batalla-aviso').textContent = '';
    mandar({ orden: { id: ++ordenes, bloques: [...elegidos], accion } });
  };
  $('.batalla-alto').onclick = () => ordenar({ alto: true });
  const tecla = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'h') ordenar({ alto: true }); };
  window.addEventListener('keydown', tecla);

  // clic (sin arrastrar): el izquierdo elige, el derecho manda
  const lienzo = vista.renderer.domElement;
  let abajo: { x: number; y: number } | null = null;
  lienzo.addEventListener('pointerdown', (e) => (abajo = { x: e.clientX, y: e.clientY }));
  lienzo.addEventListener('contextmenu', (e) => e.preventDefault());
  lienzo.addEventListener('pointerup', (e) => {
    if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 4 || !info) return;
    const bloque = bloqueEn(e.clientX, e.clientY);
    if (e.button === 0) {
      if (!e.shiftKey) elegidos.clear();
      if (bloque && info.tuyos.includes(bloque.id)) elegidos.add(bloque.id);
      if (paso) pintarBloques(paso.bloques);
    } else if (e.button === 2) {
      if (bloque && bloque.lado !== info.lado) ordenar({ atacar: { bloque: bloque.id } });
      else {
        const q = vista.sueloEn(e.clientX, e.clientY);
        if (q) ordenar({ mover: { x: q.x, y: q.z } });
      }
    }
  });

  function bloqueEn(x: number, y: number): BloqueVisto | undefined {
    const r = lienzo.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), vista.camara);
    const toque = ray.intersectObjects([...mallas.values()])[0];
    return paso?.bloques.find((b) => mallas.get(b.id) === toque?.object);
  }

  function mirarA(c: CampoDeBatalla): void {
    const p = c.lado === 'atacante' ? c.spawns.atacante : c.spawns.defensor;
    const h = alturaDelCampo(campo, p.x, p.y);
    vista.mandos.target.set(p.x, h, p.y);
    vista.camara.position.set(p.x - c.spawns.eje.x * 90 * (c.lado === 'atacante' ? -1 : 1), h + 70, p.y - c.spawns.eje.y * 90 * (c.lado === 'atacante' ? -1 : 1));
  }

  // shortcut: un rectángulo plano por bloque, sin soldados ni interpolación entre pasos (saltan cada 250 ms); con la fase 1, soldados y estado.ts
  function pintarBloques(bloques: BloqueVisto[]): void {
    for (const b of bloques) {
      let m = mallas.get(b.id);
      const vivo = b.estado !== 'muerto' && b.estado !== 'fuera';
      if (!m) {
        // por encima de los árboles: en un bosque, si no, no se verían
        m = new THREE.Mesh(new THREE.BoxGeometry(1, 1.8, 1), new THREE.MeshLambertMaterial({ color: COLOR[b.lado], depthTest: false }));
        m.renderOrder = 10;
        mallas.set(b.id, m);
        vista.escena.add(m);
      }
      m.visible = vivo;
      m.scale.set(b.fondo, 1, b.frente);
      m.position.set(b.x, alturaDelCampo(campo, b.x, b.y) + 0.9, b.y);
      m.rotation.y = -b.rumbo;
      const mat = m.material as THREE.MeshLambertMaterial;
      mat.color.setHex(elegidos.has(b.id) ? 0xffd23f : COLOR[b.lado]);
      mat.color.multiplyScalar(b.estado === 'desbandada' ? 0.5 : 1);
    }
    for (const id of elegidos) if (!bloques.some((b) => b.id === id && b.estado !== 'muerto' && b.estado !== 'fuera')) elegidos.delete(id);
    const quedan = paso?.plazo ? ` · ${Math.max(0, Math.ceil((paso.plazo - Date.now()) / 1000))} s` : '';
    $('.batalla-fase').textContent = paso ? `${FASE[paso.fase]}${quedan}` : '';
    $('.batalla-tuyos').innerHTML = bloques.filter((b) => info?.tuyos.includes(b.id)).map((b) =>
      `<div style="${elegidos.has(b.id) ? 'color:#ffd23f' : ''}">${b.nombre}: ${b.soldados} · moral ${Math.round(b.moral)} · ${ESTADO[b.estado]}</div>`).join('');
  }

  function acabar(f: Fin): void {
    const gano = f.ganador === info?.lado;
    const caidos = f.escuadras.reduce((s, e) => s + e.muertos, 0);
    const fin = $('.batalla-fin');
    fin.hidden = false;
    fin.innerHTML = `<div style="text-align:center"><div style="font-size:28px">${gano ? 'Victoria' : 'Derrota'}</div>
      <div>${f.razon === 'aniquilacion' ? 'Un bando quedó deshecho.' : 'Se acabó el tiempo: el defensor aguanta.'} Caídos: ${caidos}.</div>
      <button type="button" class="batalla-volver" style="margin-top:12px">Volver al mapa</button></div>`;
    $('.batalla-volver').onclick = () => { cerrar(); op.alSalir(); };
  }

  function cerrar(): void {
    ws.onclose = null;
    ws.close();
    window.removeEventListener('keydown', tecla);
    vista.activa(false);
    vista.renderer.dispose();
    caja.innerHTML = '';
  }
  return cerrar;
}

const RECHAZO = {
  no_es_tuyo: 'Ese bloque no es tuyo.',
  huyendo: 'Huyen: no obedecen.',
  fuera_del_campo: 'Ese punto está fuera del campo.',
  acabada: 'La batalla ya acabó.',
  no_existe: 'Ese bloque ya no está.',
} as const;
