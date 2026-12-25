// La puerta de una Facción: cómo entran los nuevos, a quién busca y quién pide entrar. La fija el Rey; contestan él, el Embajador y los Gobernadores.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { PuertaDeFaccion } from '../tiposDominio';
import { enCrudo, verMas, type ContextoFaccion } from './faccionComun';
import { acojo, llena, miFaccion, soyRey } from './faccionLogica';
import { escapar, heroe } from './piezas';
import { olvidarEdicion } from './repintado';
import { alTocar, mandar, nombre } from './ventanaPlaza';

const PUERTA: Record<PuertaDeFaccion, [string, string]> = {
  abierta: ['Abierta', 'Entra quien quiera, de Recluta.'],
  con_permiso: ['Con permiso', 'Pasa quien vosotros digáis, de Recluta.'],
  cerrada: ['Cerrada', 'Nadie puede pedir entrar.'],
};
export function dibujoDePuerta(puerta: PuertaDeFaccion, alto: number): string {
  const delante = puerta === 'con_permiso' ? heroe('lanza_escudo_redondo', Math.round(alto * 0.72)) : puerta === 'cerrada' ? dibujoA('candado', Math.round(alto * 0.42)) : '';
  return `<span class="fa-pta">${dibujoA(puerta === 'abierta' ? 'puerta' : 'porton', alto)}${delante && `<i>${delante}</i>`}</span>`;
}

const DE_ENTRADA = 4;
let todos = false;
/** Lo que el Rey está escribiendo de a quién buscáis, o `null` si no lo está cambiando. */
let frase: string | null = null;
export const olvidarPuerta = (): void => { todos = false; frase = null; };

function htmlFrase(rey: boolean, busca: string): string {
  const max = bloqueDeDatos<{ textoJugadorMaximo?: number }>('CIUDADANIA')?.textoJugadorMaximo ?? 120;
  if (rey && frase !== null) return `<label class="fa-lema fa-escr"><b>¿Qué buscáis?</b><textarea maxlength="${max}" rows="3" placeholder="Lo lee quien busca Facción" data-fa-escribe>${escapar(frase)}</textarea><span><small>${frase.length} de ${max}</small><button type="button" class="vp-liso" data-fa-calla>Dejarlo</button><button type="button" class="vp-liso fa-si" data-fa-dice>Guardar</button></span></label>`;
  return busca || rey ? `<div class="fa-lema">${busca ? `<q>${escapar(busca)}</q>` : '<span>Nadie sabe aún a quién buscáis.</span>'}${rey ? `<button type="button" class="vp-liso" data-fa-frase>${busca ? 'Cambiar' : 'Escribirlo'}</button>` : ''}</div>` : '';
}

function pidenEntrar(p: ProyeccionJugador): string {
  const l = miFaccion(p)!.solicitudes ?? [], lleno = llena(p, p.faccionId!);
  if (!l.length || !acojo(p)) return '';
  return `<div class="fa-llama">${(todos ? l : l.slice(0, DE_ENTRADA)).map((s) => `<span>${enCrudo(heroe(s.clase, 58))}<span><b>${nombre(p, s.heroeId)}</b>Nivel ${s.nivel}</span><button type="button" class="vp-liso fa-si" data-fa-entra="${escapar(s.heroeId)}"${lleno ? ' disabled' : ''}>Que pase</button><button type="button" class="vp-liso mal" data-fa-fuera="${escapar(s.heroeId)}">No</button></span>`).join('')}</div>
    ${verMas(l.length, DE_ENTRADA, todos, 'data-fa-piden')}${lleno ? '<p class="fa-pie bp-rojo">No cabe nadie más hasta que suba el nivel.</p>' : ''}`;
}

export function htmlPuerta(p: ProyeccionJugador): string {
  const f = miFaccion(p)!, rey = soyRey(p), puerta = f.puerta ?? 'con_permiso', [titulo, texto] = PUERTA[puerta];
  const como = rey ? `<div class="fa-tresp">${(Object.keys(PUERTA) as PuertaDeFaccion[]).map((x) => `<button type="button" data-fa-puerta="${x}" aria-pressed="${x === puerta}">${dibujoDePuerta(x, 62)}<b>${PUERTA[x][0]}</b></button>`).join('')}</div><p class="fa-pie">${texto}</p>`
    : `<div class="fa-pta1">${dibujoDePuerta(puerta, 66)}<span><b>${titulo}</b>${puerta === 'con_permiso' && !acojo(p) ? 'Deciden el Rey, el Embajador y los Gobernadores.' : texto}</span></div>`;
  return `${como}${htmlFrase(rey, f.busca ?? '')}${pidenEntrar(p)}`;
}

export function cablearPuerta(c: ContextoFaccion): void {
  const { cuerpo, proyeccion: p, repintar } = c, faccionId = p.faccionId, escribe = (x: string | null): void => { olvidarEdicion(cuerpo); frase = x; repintar(); };
  alTocar(cuerpo, 'data-fa-puerta', (puerta, b) => { if (puerta !== miFaccion(p)?.puerta) void mandar(c, b, 'fijarPuertaDeFaccion', { faccionId, puerta }); });
  alTocar(cuerpo, 'data-fa-frase', () => { escribe(miFaccion(p)?.busca ?? ''); cuerpo.querySelector<HTMLTextAreaElement>('[data-fa-escribe]')?.focus(); });
  alTocar(cuerpo, 'data-fa-calla', () => escribe(null));
  cuerpo.querySelector<HTMLTextAreaElement>('[data-fa-escribe]')?.addEventListener('input', (ev) => { frase = (ev.target as HTMLTextAreaElement).value.replace(/\s/g, ' '); repintar(); });
  alTocar(cuerpo, 'data-fa-dice', async (_, b) => {
    const texto = (frase ?? '').trim();
    if (texto === (miFaccion(p)?.busca ?? '') || await mandar(c, b, 'fijarBuscaDeFaccion', { faccionId, texto })) escribe(null);
  });
  alTocar(cuerpo, 'data-fa-piden', () => { todos = !todos; repintar(); });
  alTocar(cuerpo, 'data-fa-entra', (heroeId, b) => void mandar(c, b, 'responderSolicitud', { faccionId, heroeId, aceptar: true }));
  alTocar(cuerpo, 'data-fa-fuera', (heroeId, b) => void mandar(c, b, 'responderSolicitud', { faccionId, heroeId, aceptar: false }));
}
