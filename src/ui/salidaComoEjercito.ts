// «Salir como ejército»: la elección compartida por la pestaña Salir de un campamento y el panel «Salir al mundo» de tu plaza. Sale como COLUMNA PERSONAL
// (por tu cuenta, rumbo libre) o como EJÉRCITO: se convoca (`convocarEjercito`) y los de tu Facción que estén en el mismo lugar se unen
// (`unirseAConvocatoria`) antes de que el Líder pulse «Salir con el ejército» (ver `ui/convocatoria.ts`). Un ejército NO sale con destino: el Líder lo dirige
// con clics en el mapa, tantas veces como quiera (backend 2026-10-08). La tropa y la carga las pone el formulario de salida que lo rodea (`leerSeleccion`).
// Lo elegido vive aquí, fuera del HTML, para sobrevivir a los repintados del sondeo; los cambios se aplican al DOM sin repintar.
import type { ProyeccionJugador } from '../apiCliente';
import type { ContratoMercenario } from '../tiposDominio';
import { ayuda } from './ayuda';
import { tropaConColor } from './tropaConColor';
import { nombreDeHeroe } from './nombres';
import { juntos } from './sequitoReglas';
import { htmlConvocatoriasAbiertas } from './convocatoria';
import { POLITICA } from './ejercitos';
import { pintar } from './repintado';
import type { Ejecutar } from './panelCarro';

type Escapar = (valor: string) => string;
type Politica = 'aceptar' | 'preguntar';

const eleccion: { ejercito: boolean; politica: Politica } = { ejercito: false, politica: 'aceptar' };

export interface Seleccion { escuadronIds: string[]; carga: Record<string, number> }

const esContigo = (p: ProyeccionJugador, c: ContratoMercenario): boolean => c.orden?.tipo === 'unirse' && c.orden.objetivo?.campo === 'heroeId' && c.orden.objetivo.id === p.heroeId;
/** Los de tu Séquito con la orden «Contigo» que están contigo aquí dentro: al salir, el motor los suma a tu columna y la hace ejército (`sequito/contigo.rs`). */
export const contigoAlSalir = (p: ProyeccionJugador): ContratoMercenario[] => (p.heroe.sequito ?? []).filter((c) => esContigo(p, c) && juntos(p, c));
/** Los de tu Séquito contigo aquí dentro que no van «Contigo»: se pueden añadir (los que quitaste, o los que nunca llevaste). */
export const paraAnadirAlSalir = (p: ProyeccionJugador): ContratoMercenario[] => (p.heroe.sequito ?? []).filter((c) => !esContigo(p, c) && juntos(p, c));

/** «Tu Séquito aquí»: una carta por mercenario que no va «Contigo», con «Añadir» (la orden «Contigo» de Tu Séquito). */
function htmlParaAnadir(p: ProyeccionJugador, lista: ContratoMercenario[], e: Escapar): string {
  if (lista.length === 0) return '';
  return `<strong class="heroe-sub">Tu Séquito aquí${ayuda('salida:anadir', 'Los de tu Séquito que están contigo en este lugar y no van «Contigo». Añádelos y salen contigo, en ejército.')}</strong>
    <ul class="conv-integrantes">${lista.map((c) => {
      const escuadras = c.escuadras ?? [];
      return `<li class="conv-integrante"><div class="conv-integrante-cab"><strong>${e(nombreDeHeroe(p, c.mercenarioId))}</strong><span>${escuadras.reduce((t, x) => t + x.cantidad, 0)} hombres</span><button class="btn-secondary" type="button" data-salida-seq-anadir="${e(c.mercenarioId)}">Añadir</button></div></li>`;
    }).join('')}</ul>`;
}

/** «Sales en ejército con»: una carta por mercenario «Contigo», con «Quitar» si se le puede dejar guardando la plaza en la que estáis (tuya o de tu Facción) o,
 * desde un campamento de mercenarios, la plaza donde resides (Víctor, 2026-12-13); sin Facción no hay plaza que guardar. */
function htmlConContigo(p: ProyeccionJugador, van: ContratoMercenario[], e: Escapar): string {
  const u = p.heroe.ubicacion;
  const residencia = p.heroe.residenciaId?.startsWith('as-') ? p.heroe.residenciaId : null;
  const plaza = !p.faccionId ? null : u?.tipo === 'asentamiento' ? u.asentamientoId : u?.tipo === 'mercenarios' ? residencia : null;
  // shortcut: enseña todas sus escuadras; el motor saca las que caben en su Liderazgo o las de su loadout fijado (`conducta::que_lleva`). Mejorar si la proyección publica cuáles saldrían.
  return `<label class="form-check"><input type="radio" name="salida-modo" value="personal" checked /> Sales en ejército con:${ayuda('salida:contigo', 'Los de tu Séquito con la orden «Contigo» salen contigo y tu columna sale como ejército. Quítalos y se quedan guardando la plaza; sin ninguno, vuelves a salir en columna personal.')}</label>
    <ul class="conv-integrantes">${van.map((c) => {
      const escuadras = c.escuadras ?? [];
      return `<li class="conv-integrante"><div class="conv-integrante-cab"><strong>${e(nombreDeHeroe(p, c.mercenarioId))}</strong><span>${escuadras.reduce((t, x) => t + x.cantidad, 0)} hombres</span>${plaza ? `<button class="btn-secondary" type="button" data-salida-seq-quitar="${e(c.mercenarioId)}" data-plaza="${e(plaza)}">Quitar</button>` : ''}</div>
        <div class="conv-integrante-tropas">${escuadras.map((x) => `<span class="conv-integrante-tropa" title="${e(`${x.cantidad} hombres · nivel ${x.nivel}`)}">${tropaConColor(x.tropaId, { lado: 26, prestada: x.prestada })}</span>`).join('') || '<small>Sin tropa</small>'}</div></li>`;
    }).join('')}</ul>`;
}

/** El HTML solo cambia con tus «Contigo» (la lista de convocatorias se rellena aparte con `actualizarConvocatorias`): así el sondeo no repinta la pestaña ni borra lo que has marcado. */
export function htmlSalidaComoEjercito(p: ProyeccionJugador, e: Escapar): string {
  const van = contigoAlSalir(p);
  return `<div class="salida-ejercito">
    <strong class="heroe-sub">Cómo sales${ayuda('salida:modo', '<strong>Columna personal</strong>: por tu cuenta, con el rumbo libre.<br><strong>Ejército</strong>: salís juntos varios héroes de tu Facción; lo dirige su Líder con clics en el mapa.<br>Para unirte a uno que se prepara, pulsa «Unirme»: sales con la tropa y la carga que marques aquí abajo. Para convocar el tuyo, elige quién puede unirse y pulsa «Convocar ejército». Un ejército espera dentro, sin límite de tiempo, hasta que su Líder pulse «Salir con el ejército» o cancele. Necesita al menos una escuadra. Un ejército lo componen ciudadanos de una sola Facción.')}</strong>
    ${van.length > 0 ? htmlConContigo(p, van, e) : '<label class="form-check"><input type="radio" name="salida-modo" value="personal" checked /> Columna personal</label>'}
    ${htmlParaAnadir(p, paraAnadirAlSalir(p), e)}
    <label class="form-check"><input type="radio" name="salida-modo" value="ejercito" /> Ejército</label>
    <div data-salida-ejercito hidden>
      ${p.faccionId ? '' : '<p class="asent-lado-nota"><strong>No tienes Facción: nadie podrá unirse a tu ejército.</strong></p>'}
      <strong class="heroe-sub">Ejércitos que se están preparando aquí</strong>
      <div data-lista-convocatorias></div>
      <span class="heroe-sub">Quién puede unirse (se fija al convocar)</span>
      ${(['aceptar', 'preguntar'] as Politica[]).map((k) => `<label class="form-check"><input type="radio" name="salida-politica" value="${k}"${k === 'aceptar' ? ' checked' : ''} /> ${e(POLITICA[k])}</label>`).join('')}
    </div></div>`;
}

/**
 * `boton` es el de «Salir» del formulario: en modo ejército se intercepta y convoca (`convocarEjercito`) en vez de salir. `leerSeleccion` lee la tropa y la carga marcadas.
 * Las convocatorias abiertas cambian con el sondeo: `actualizarConvocatorias` repinta solo esa lista.
 */
export function cablearSalidaComoEjercito(
  raiz: ParentNode,
  p: ProyeccionJugador,
  boton: HTMLButtonElement | null,
  textoPersonal: string,
  leerSeleccion: () => Seleccion,
  ejecutar: Ejecutar,
  avisar: (mensaje: string) => void,
  bloqueo: () => string | null = () => null
): void {
  const bloque = raiz.querySelector<HTMLElement>('[data-salida-ejercito]');
  // El HTML es siempre el mismo (si no, el sondeo repintaría la pestaña entera y borraría lo marcado): el estado elegido se aplica al DOM aquí.
  const poner = (): void => { if (boton) boton.textContent = eleccion.ejercito ? 'Convocar ejército' : textoPersonal; };
  raiz.querySelectorAll<HTMLInputElement>('input[name="salida-modo"]').forEach((i) => { i.checked = (i.value === 'ejercito') === eleccion.ejercito; });
  raiz.querySelectorAll<HTMLInputElement>('input[name="salida-politica"]').forEach((i) => { i.checked = i.value === eleccion.politica; });
  if (bloque) bloque.hidden = !eleccion.ejercito;
  poner();
  raiz.querySelectorAll<HTMLInputElement>('input[name="salida-modo"]').forEach((i) => i.addEventListener('change', () => {
    eleccion.ejercito = i.value === 'ejercito';
    if (bloque) bloque.hidden = !eleccion.ejercito;
    poner();
  }));
  raiz.querySelectorAll<HTMLInputElement>('input[name="salida-politica"]').forEach((i) => i.addEventListener('change', () => { eleccion.politica = i.value as Politica; }));
  const enviar = async (b: HTMLButtonElement, tipo: string, params: object): Promise<void> => {
    b.disabled = true;
    const mensaje = await ejecutar(tipo, params);
    if (mensaje) { b.disabled = false; avisar(mensaje); }
  };
  // Quitar a un «Contigo» de la salida: se queda guardando la plaza (`ordenarMercenario`, la orden «Guardar» de Tu Séquito). `quitarDelEjercito` no vale aquí:
  // el motor solo lo admite para el que se añadió a una convocatoria (`anadido`).
  raiz.querySelectorAll<HTMLButtonElement>('[data-salida-seq-quitar]').forEach((b) => b.addEventListener('click', () =>
    void enviar(b, 'ordenarMercenario', { mercenarioIds: [b.dataset.salidaSeqQuitar], tipo: 'guardar', objetivo: { asentamientoId: b.dataset.plaza } })));
  // Volver a añadir a uno de tu Séquito: la orden «Contigo» de Tu Séquito (`sequito.ts`).
  raiz.querySelectorAll<HTMLButtonElement>('[data-salida-seq-anadir]').forEach((b) => b.addEventListener('click', () =>
    void enviar(b, 'ordenarMercenario', { mercenarioIds: [b.dataset.salidaSeqAnadir], tipo: 'unirse', objetivo: { heroeId: p.heroeId } })));
  // En modo ejército el botón principal convoca, y el formulario de salida no llega a salir.
  boton?.addEventListener('click', (ev) => {
    if (!eleccion.ejercito) return;
    ev.stopImmediatePropagation();
    const motivo = bloqueo();
    if (motivo) { avisar(motivo); return; }
    void enviar(boton, 'convocarEjercito', { heroeId: p.heroeId, politicaDeUnion: eleccion.politica, ...leerSeleccion() });
  }, true);
}

/** Repinta solo la lista de convocatorias abiertas (las altera el sondeo) sin tocar lo marcado en el formulario. */
export function actualizarConvocatorias(raiz: ParentNode, p: ProyeccionJugador, leerSeleccion: () => Seleccion, ejecutar: Ejecutar, avisar: (mensaje: string) => void, escapar: Escapar, bloqueo: () => string | null = () => null): void {
  const lista = raiz.querySelector<HTMLElement>('[data-lista-convocatorias]');
  if (!lista) return;
  const html = htmlConvocatoriasAbiertas(p, escapar);
  pintar(lista, html, () => lista.querySelectorAll<HTMLButtonElement>('[data-unirse-conv]').forEach((b) => b.addEventListener('click', async () => {
    const motivo = bloqueo();
    if (motivo) { avisar(motivo); return; }
    b.disabled = true;
    const mensaje = await ejecutar('unirseAConvocatoria', { heroeId: p.heroeId, convocatoriaId: b.dataset.unirseConv, ...leerSeleccion() });
    if (mensaje) { b.disabled = false; avisar(mensaje); }
  })));
}
