// Tras entrar con la cuenta: cada partida, un nicho de piedra con tu héroe dentro (o su sombra, si aún no tienes). Se elige una y el botón de abajo entra; si aún
// no eres miembro, entrar es unirte. Su CSS, `estilos/entrada.css`.
import { listarPartidas, type PartidaListada } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { colorHex, svgSigilo } from '../sigilo/sigilo';
import { acto, escapar, heroe } from './piezas';

export interface DepsPartidas {
  usuario: string;
  /** La partida en la que se estaba, para dejarla preseleccionada. */
  previa: string;
  entrar: (partida: PartidaListada) => Promise<void>;
  cerrarSesion: () => void;
  mensajeError: (err: unknown) => string;
}

export function htmlNicho({ gameId, nombre, membresia, heroe: h }: PartidaListada, elegida: boolean): string {
  const f = h?.faccion;
  return `<button type="button" class="ent-nicho" data-partida="${escapar(gameId)}" aria-pressed="${elegida}"${f?.sigilo ? ` style="--faccion:${colorHex(f.sigilo.colorPrimarioId)}"` : ''}>
    <span class="ent-lapida"><b>${escapar(nombre ?? gameId)}</b></span>
    <span class="ent-hueco${h ? '' : ' ent-sombra'}">${f?.sigilo ? svgSigilo(f.sigilo, 56) : ''}${heroe(h?.clase ?? 'espada_escudo_mediano', 168, h ? 'y' : '')}${h ? `<i class="ent-nivel" aria-label="Nivel ${h.nivel}">${h.nivel}</i>` : ''}</span>
    <span class="ent-peana"><b>${h ? escapar(h.nombre) : membresia ? 'Aún sin héroe' : 'Aún no has entrado'}</b><small>${h ? escapar(f?.nombre ?? 'Sin Facción') : 'Aquí nacerá tu héroe'}</small></span></button>`;
}

export async function montarPartidas(app: HTMLElement, d: DepsPartidas): Promise<void> {
  let lista: PartidaListada[] | null = null;
  let elegida = '';
  let error = '';
  let entrando = false;

  const vacia = (): string => (lista
    ? `${dibujo('rollo')}<h2>${error ? 'No se pueden ver las partidas' : 'No hay partidas abiertas'}</h2><p>${error ? escapar(error) : 'Cuando abra una, aparecerá aquí.'}</p>${acto('Volver a mirar', 'data-mirar')}`
    : `${dibujo('ciudad3')}<h2>Buscando partidas</h2><i class="ent-gira"></i>`);

  const pintar = (): void => {
    const sel = lista?.find((p) => p.gameId === elegida);
    app.innerHTML = `<div class="ent ent-partidas"><header class="ent-cab"><h1>Partidas</h1><p>Has entrado como <b>${escapar(d.usuario)}</b></p>${acto('Cerrar sesión', 'id="btn-partidas-logout"')}</header>
      ${lista?.length ? `<div class="ent-nichos${lista.length > 4 ? ' ent-tantas' : ''}">${lista.map((p) => htmlNicho(p, p === sel)).join('')}</div>
      <footer class="ent-abajo">${error ? `<p class="ent-nota ent-roja" role="alert">${escapar(error)}</p>` : ''}
        <button type="button" id="btn-entrar-partida" class="acto fuerte ent-gran"${sel && !entrando ? '' : ' disabled'}>${entrando ? '<i class="ent-gira"></i>Entrando' : !sel ? 'Elige una partida' : sel.heroe ? `Entrar con ${escapar(sel.heroe.nombre)}` : sel.membresia ? 'Crear mi héroe' : 'Unirme y crear mi héroe'}</button></footer>`
    : `<div class="ent-vacio">${vacia()}</div>`}</div>`;
    app.querySelectorAll<HTMLButtonElement>('[data-partida]').forEach((b) => b.addEventListener('click', () => { if (entrando) return; elegida = b.dataset.partida!; error = ''; pintar(); }));
    app.querySelector('#btn-partidas-logout')?.addEventListener('click', d.cerrarSesion);
    app.querySelector('[data-mirar]')?.addEventListener('click', () => void buscar());
    app.querySelector('#btn-entrar-partida')?.addEventListener('click', async () => {
      if (!sel) return;
      entrando = true; error = ''; pintar();
      try { await d.entrar(sel); } catch (err) { entrando = false; error = d.mensajeError(err); pintar(); }
    });
  };

  const buscar = async (): Promise<void> => {
    lista = null; error = '';
    pintar();
    try {
      lista = await listarPartidas();
      elegida = lista.find((p) => p.gameId === d.previa)?.gameId ?? (lista.length === 1 ? lista[0]!.gameId : '');
    } catch (err) {
      lista = [];
      error = d.mensajeError(err);
    }
    if (app.querySelector('.ent-partidas')) pintar(); // si no, se cambió de pantalla mientras cargaba
  };
  await buscar();
}
