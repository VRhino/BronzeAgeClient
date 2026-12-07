// Cargos de Facción y abandono (backend Doc 2.2 y 2.5): el Rey traspasa el trono (`asignarRey`) y designa al Embajador (`asignarEmbajador`); cualquiera
// puede dejar la Facción (`dejarFaccion`). Vive en la pestaña Facción. Quien valida es el backend: su rechazo sale tal cual.
import { horasDeEnfriamientoDeIngresoEnFaccion, type ProyeccionJugador } from '../apiCliente';
import type { Faccion } from '../tiposDominio';
import { ayuda } from './ayuda';
import { htmlEleccion } from './eleccion';
import { nombreDeHeroe } from './nombres';
import { crearEnvio, type Ejecutar } from './panelAnexion';
import { confirmar } from './dialogo';


/** Los selectores del Rey (traspasar el trono, designar Embajador). Vacío si no eres el Rey. */
export function htmlCargos(proyeccion: ProyeccionJugador, faccion: Faccion, escaparHtml: (valor: string) => string): string {
  if (faccion.reyId !== proyeccion.heroeId) return '';
  const opciones = (ids: string[]) => ids.map((id) => ({ valor: id, etiqueta: nombreDeHeroe(proyeccion, id) }));
  // Un mercenario con marca no recibe trono ni cargos (motor 7aa44b9, `mercenario.marcado`).
  const marcados = new Set((faccion.miembros ?? []).filter((m) => m.marca).map((m) => m.heroeId));
  const ciudadanos = (faccion.ciudadanosIds ?? []).filter((id) => !marcados.has(id));
  const otros = ciudadanos.filter((id) => id !== proyeccion.heroeId);
  const embajadores = ciudadanos.filter((id) => id !== faccion.embajadorId);
  const info = ayuda('faccion:cargos', `${embajadores.length > 0 ? 'El Embajador propone, con el Rey, alianzas y vasallajes, declara guerra y ofrece la paz. ' : ''}${otros.length > 0 ? 'Al traspasar el trono dejas de ser Rey en el acto; solo el nuevo Rey podría devolvértelo.' : ''}`);
  return `<div class="faction-list"><span class="faction-kicker">Cargos${info}</span>
    ${embajadores.length > 0
      ? `<div class="faction-list-item">${htmlEleccion('id="sel-embajador"', opciones(embajadores), undefined, escaparHtml, 'fila', 'Embajador')}<button id="btn-embajador" class="btn-secondary" type="button">Designar Embajador</button></div>`
      : ''}
    ${otros.length > 0
      ? `<div class="faction-list-item">${htmlEleccion('id="sel-rey"', opciones(otros), undefined, escaparHtml, 'fila', 'Nuevo Rey')}<button id="btn-traspasar-trono" class="btn-secondary" type="button">Traspasar el trono</button></div>`
      : '<p class="legend-note">Eres el único ciudadano: nadie más puede recibir el trono ni la embajada.</p>'}
    <p id="error-cargos" class="faction-error" role="alert"></p></div>`;
}

/** El botón de abandonar, con lo que implica según tu cargo. */
export function htmlDejarFaccion(proyeccion: ProyeccionJugador, faccion: Faccion): string {
  const alguienMas = (faccion.ciudadanosIds ?? []).some((id) => id !== proyeccion.heroeId);
  const cargo = faccion.reyId === proyeccion.heroeId
    ? alguienMas ? ' Eres el Rey: el trono pasa al siguiente ciudadano por orden de ingreso.' : ' Eres el último ciudadano: la Facción se queda sin Rey.'
    : faccion.embajadorId === proyeccion.heroeId ? ' Eres el Embajador: la embajada queda libre.' : '';
  return `<div class="faction-list"><span class="faction-kicker">Abandonar${ayuda('faccion:abandonar', `Pierdes la ciudadanía, tu casa y tus cargos locales; pasas al campamento de mercenarios más cercano y conservas lo que llevas.${cargo} Durante ${horasDeEnfriamientoDeIngresoEnFaccion()} horas no podrás pedir el ingreso en ninguna Facción, tampoco volver a esta; crear una nueva sí.`)}</span>
    <div class="faction-list-item"><button id="btn-dejar-faccion" class="btn-secondary" type="button">Dejar la Facción</button></div>
    <p id="error-dejar-faccion" class="faction-error" role="alert"></p></div>`;
}

/** Cablea `htmlCargos` y `htmlDejarFaccion` tras cada render. */
export function cablearCargos(raiz: ParentNode, proyeccion: ProyeccionJugador, ejecutar: Ejecutar, avisar: (mensaje: string) => void): void {
  const enviar = crearEnvio(raiz, 'error-cargos', ejecutar, avisar);
  const faccionId = proyeccion.faccionId;
  const elegido = (id: string) => raiz.querySelector<HTMLInputElement>(id);
  raiz.querySelector<HTMLButtonElement>('#btn-embajador')?.addEventListener('click', (ev) => {
    const heroeId = elegido('#sel-embajador')?.value;
    if (heroeId && faccionId) void enviar(ev.currentTarget as HTMLButtonElement, 'asignarEmbajador', { faccionId, heroeId });
  });
  raiz.querySelector<HTMLButtonElement>('#btn-traspasar-trono')?.addEventListener('click', (ev) => {
    const sel = elegido('#sel-rey');
    if (!sel?.value || !faccionId) return;
    const boton = ev.currentTarget as HTMLButtonElement;
    const heroeId = sel.value;
    void confirmar(`El trono pasa a ${nombreDeHeroe(proyeccion, heroeId)}: dejarás de ser Rey en el acto.`, { titulo: '¿Traspasar el trono?', aceptar: 'Traspasar', peligro: true })
      .then((ok) => { if (ok) void enviar(boton, 'asignarRey', { faccionId, heroeId }); });
  });
  raiz.querySelector<HTMLButtonElement>('#btn-dejar-faccion')?.addEventListener('click', (ev) => {
    const boton = ev.currentTarget as HTMLButtonElement;
    void confirmar('Pierdes ciudadanía, casa y cargos, y tendrás que esperar para crear otra. Si eres Rey, el trono pasa al siguiente ciudadano.', { titulo: '¿Dejar la Facción?', aceptar: 'Dejar la Facción', peligro: true })
      .then((ok) => { if (ok) void crearEnvio(raiz, 'error-dejar-faccion', ejecutar, avisar)(boton, 'dejarFaccion', {}); });
  });
}
