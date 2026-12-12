// LO QUE DECIDES de un mercenario (Mercenarios_Por_Contrato §3.7, §8.3 y §8.6): quien lo manda elige la pieza de 1 entre 3 al completar un contrato,
// reparte los puntos de atributo que gana a su servicio y gasta sus premios de tropa. Un bloque suelto, sin saber de dónde se llama: el Séquito
// y la ventana de mercenarios de la plaza lo pintan en su contenedor. Se enseña SOLO lo que puedes hacer; quien valida es el motor.
import type { ProyeccionJugador } from '../apiCliente';
import type { ContratoMercenario, EleccionPieza } from '../tiposDominio';
import { loQueDecides } from './mercenarioDecideReglas';
import { nombreDeTropa } from './ejercitos';
import { htmlEleccion } from './eleccion';
import { tropaConColor } from './tropaConColor';
import { textoEnTiempoReal } from './estadoCliente';
import { nombreDeHeroe } from './nombres';
import { HUECOS, htmlFichaDePieza } from './objetosHeroe';
import type { Ejecutar } from './panelCarro';

const e = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const ATRIBUTOS: readonly [string, string][] = [['fuerza', 'Fuerza'], ['destreza', 'Destreza'], ['armadura', 'Armadura'], ['vitalidad', 'Vitalidad']];

/** Los puntos que se van poniendo (nada se manda hasta «Repartir»); viven entre repintados. */
const reparto = new Map<string, Record<string, number>>();

function htmlPieza(p: ProyeccionJugador, x: EleccionPieza): string {
  const cartas = x.candidatas.map((k) => htmlFichaDePieza(k.pieza, e, HUECOS.find(([h]) => h === k.hueco)?.[1] ?? k.hueco,
    `<div class="obj-acciones"><button class="btn-primary" type="button" data-dec-pieza="${e(k.hueco)}">Elegir</button></div>`)).join('');
  return `<div class="dec-bloque"><strong class="heroe-sub">Una pieza para ${e(nombreDeHeroe(p, x.mercenarioId))}</strong>
    <small class="seq-nota">Elige una: las otras se descartan. Si no eliges, se pone sola en ${e(textoEnTiempoReal(Math.max(0, x.venceEn - p.instante)))}.</small>
    <div class="dec-piezas">${cartas}</div></div>`;
}

function htmlPuntos(mercenarioId: string, quedan: number): string {
  const puesto = reparto.get(mercenarioId) ?? {};
  const libres = quedan - Object.values(puesto).reduce((s, n) => s + n, 0);
  const filas = ATRIBUTOS.map(([id, nombre]) => `<div class="dec-atributo"><span>${nombre}</span><b>+${puesto[id] ?? 0}</b><span class="atr-botones"><button type="button" class="atr-menos" data-dec-menos="${id}" aria-label="Quitar un punto de ${nombre}"${(puesto[id] ?? 0) > 0 ? '' : ' disabled'}>−</button><button type="button" class="atr-mas" data-dec-mas="${id}" aria-label="Poner un punto en ${nombre}"${libres > 0 ? '' : ' disabled'}>+</button></span></div>`).join('');
  const puestos = quedan - libres;
  return `<div class="dec-bloque"><strong class="heroe-sub">Puntos de atributo por repartir: ${libres}</strong>${filas}
    <div class="merc-ordenar-fila"><button class="btn-primary" type="button" data-dec-repartir${puestos > 0 ? '' : ' disabled'}>Repartir</button></div></div>`;
}

function htmlPremios(premios: number, tropas: string[]): string {
  return `<div class="dec-bloque"><strong class="heroe-sub">🎖 ${premios} escuadra${premios === 1 ? '' : 's'} de premio de tropa</strong>
    <div class="merc-ordenar-fila">${htmlEleccion('data-dec-tropa', tropas.map((t) => ({ valor: t, etiqueta: nombreDeTropa(t), icono: tropaConColor(t, { lado: 30 }) })), undefined, e, 'cartas', 'Tropa del premio')}<button class="btn-primary" type="button" data-dec-premio>Elegir tropa</button></div></div>`;
}

/**
 * Pinta en `contenedor` lo que decides de `mercenarioId`; con `c` (su contrato, si lo tiene a la vista) también puntos y premios. Si no hay nada que decidir lo deja vacío.
 * `repintar` se llama tras cada orden aceptada.
 */
export function pintarLoQueDecides(contenedor: HTMLElement, p: ProyeccionJugador, mercenarioId: string, c: ContratoMercenario | undefined, ejecutar: Ejecutar, repintar: () => void): void {
  const d = loQueDecides(p, mercenarioId, c);
  contenedor.innerHTML = [
    d.pieza ? htmlPieza(p, d.pieza) : '',
    d.puntos > 0 ? htmlPuntos(mercenarioId, d.puntos) : '',
    d.premios > 0 ? htmlPremios(d.premios, d.tropas) : '',
  ].join('') + '<p class="faction-error" role="alert" data-dec-error></p>';
  const error = contenedor.querySelector<HTMLElement>('[data-dec-error]')!;
  const enviar = async (b: HTMLButtonElement, tipo: string, params: object): Promise<void> => {
    b.disabled = true;
    const m = await ejecutar(tipo, params);
    error.textContent = m ?? '';
    if (m) { b.disabled = false; return; }
    reparto.delete(mercenarioId);
    repintar();
  };
  contenedor.querySelectorAll<HTMLButtonElement>('[data-dec-pieza]').forEach((b) => b.addEventListener('click', () => void enviar(b, 'elegirPiezaDeMercenario', { mercenarioId, hueco: b.dataset.decPieza })));
  const poner = (id: string, delta: number): void => { const r = { ...reparto.get(mercenarioId) }; r[id] = (r[id] ?? 0) + delta; reparto.set(mercenarioId, r); repintar(); };
  contenedor.querySelectorAll<HTMLButtonElement>('[data-dec-mas]').forEach((b) => b.addEventListener('click', () => poner(b.dataset.decMas!, 1)));
  contenedor.querySelectorAll<HTMLButtonElement>('[data-dec-menos]').forEach((b) => b.addEventListener('click', () => poner(b.dataset.decMenos!, -1)));
  contenedor.querySelector<HTMLButtonElement>('[data-dec-repartir]')?.addEventListener('click', (ev) =>
    void enviar(ev.currentTarget as HTMLButtonElement, 'repartirPuntosDeMercenario', { mercenarioId, atributos: Object.fromEntries(Object.entries(reparto.get(mercenarioId) ?? {}).filter(([, n]) => n > 0)) }));
  contenedor.querySelector<HTMLButtonElement>('[data-dec-premio]')?.addEventListener('click', (ev) =>
    void enviar(ev.currentTarget as HTMLButtonElement, 'elegirPremioDeTropa', { mercenarioId, tropaId: contenedor.querySelector<HTMLSelectElement>('[data-dec-tropa]')!.value }));
}
