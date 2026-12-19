// Panel «LO QUE LLEVAS» del riel del mapa: la tropa y el carro de tu columna, ahora mismo (el carro, solo su tira; se pasa en la ventana «Almacén», Víctor 2026-12-19). Las escuadras salen en el orden en que entran en
// combate (`ejercito.escuadronIds`; la batalla de Unity usa el mismo orden en `heroe.escuadrones`) y se reordenan con las flechas: el comando
// `ordenarEscuadras` (backend 2026-10-07) pone las tuyas en el orden pedido. En un ejército con más héroes solo se ordenan las tuyas.
import type { ProyeccionJugador } from '../apiCliente';
import type { Escuadron } from '../tiposDominio';
import { ayuda } from './ayuda';
import { cablearCaravanasAdjuntas, htmlCaravanasAdjuntas } from './caravanasAdjuntas';
import { chipLiderazgo } from './liderazgo';
import type { Ejecutar } from './panelCarro';
import { capacidadDeCarga } from '../apiCliente';
import { htmlTiraDeCarga } from './cargaDeSalida';
import { htmlFlechasDeOrden, tropaConColor } from './tropaConColor';

type Escapar = (valor: string) => string;

function miColumna(p: ProyeccionJugador) {
  return p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
}

/** Tus escuadras de la columna, en su orden de combate. */
function escuadrasEnOrden(p: ProyeccionJugador): Escuadron[] {
  const columna = miColumna(p);
  if (!columna) return [];
  const porId = new Map(p.heroe.escuadrones.map((s) => [s.id, s]));
  return columna.escuadronIds.flatMap((id) => porId.get(id) ?? []);
}

/** `almacen`: hay un almacén a mano (tu columna está a la puerta de una plaza de tu Facción o de tu residencia): sale el botón que abre su ventana «Almacén». */
export function htmlColumna(p: ProyeccionJugador, e: Escapar, almacen = false): string {
  const columna = miColumna(p);
  if (!columna) return '<span class="faction-kicker">Lo que llevas</span><p class="mapa-lista-vacia">No estás en el mapa con una columna.</p>';
  const mias = escuadrasEnOrden(p);
  const deOtros = columna.escuadronIds.length - mias.length;
  const total = mias.reduce((s, x) => s + x.cantidad, 0);
  return `
    <span class="faction-kicker">Lo que llevas</span>
    <div class="asent-ficha-grid">
      <div><span>Hombres</span><strong>${total}</strong></div>
      <div><span>Columna</span><strong>${columna.tipo === 'ejercito' ? `ejército · ${columna.participantes.length}` : 'personal'}</strong></div>
    </div>
    <strong class="heroe-sub">Tropa, en orden de combate${ayuda('columna:tropa', 'La primera entra primero en combate. Se reordenan con las flechas. En un ejército con más héroes solo se ordenan las tuyas; el orden de las demás lo pone cada uno.')}</strong>
    ${mias.length === 0
      ? '<p class="mapa-lista-vacia">Tu columna no lleva tropa tuya.</p>'
      : `<ol class="columna-orden">${mias
          // la placa de la Base en pequeño (Víctor, 2026-12-14): cuadro de rareza, nombre, Hombres y Moral, y las flechas del orden
          .map((s, i) => `<li><span class="columna-cuadro">${tropaConColor(s.tropaId, { lado: 40 })}</span>
            <div class="columna-cuerpo"><div class="base-esc-cab">${tropaConColor(s.tropaId, { nombre: s.nombre })} ${chipLiderazgo(s)}</div>
            <div class="base-esc-datos"><span class="base-dato"><small>Hombres</small><b>${s.cantidad}</b></span><span class="base-dato"><small>Moral</small><b>${Math.round(s.moral)}</b></span></div></div>
            ${htmlFlechasDeOrden('data-mover', i, mias.length, s.nombre, e)}</li>`)
          .join('')}</ol>`}
    ${deOtros > 0 ? `<p class="asent-lado-nota">Además van ${deOtros} escuadras de los otros héroes del ejército.</p>` : ''}
    <p class="faction-error" data-campo="error-orden" role="alert"></p>
    ${htmlTiraDeCarga(columna.suministro ?? {}, capacidadDeCarga(columna, p.caravanas), 'Carro de tu columna', e)}
    ${p.ejercitos.filter((c) => c !== columna && c.liderId === p.heroeId && Object.values(c.suministro ?? {}).some((n) => n >= 1)).map((c) => htmlTiraDeCarga(c.suministro ?? {}, capacidadDeCarga(c, p.caravanas), 'Resto del carro, aparcado en la puerta', e)).join('')}
    ${almacen ? '<button class="btn-secondary" type="button" data-columna-almacen>📦 Almacén</button>' : ''}
    ${htmlCaravanasAdjuntas(p, e)}`;
}

export function cablearColumna(raiz: HTMLElement, p: ProyeccionJugador, ejecutar: Ejecutar, abrirAlmacen?: () => void): void {
  const error = raiz.querySelector<HTMLElement>('[data-campo="error-orden"]');
  raiz.querySelectorAll<HTMLButtonElement>('[data-mover]').forEach((boton) =>
    boton.addEventListener('click', async () => {
      const ids = escuadrasEnOrden(p).map((s) => s.id);
      const i = Number(boton.dataset.mover);
      const j = i + Number(boton.dataset.dir);
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
      const flechas = Array.from(raiz.querySelectorAll<HTMLButtonElement>('[data-mover]'));
      const antes = flechas.map((b) => b.disabled);
      flechas.forEach((b) => { b.disabled = true; });
      const mensaje = await ejecutar('ordenarEscuadras', { escuadronIds: ids });
      // Si va bien, el refresco repinta el panel con el orden nuevo; si no, se devuelven las flechas como estaban.
      if (mensaje) flechas.forEach((b, k) => { b.disabled = antes[k]!; });
      if (error) error.textContent = mensaje ?? '';
    })
  );
  raiz.querySelector('[data-columna-almacen]')?.addEventListener('click', () => abrirAlmacen?.());
  cablearCaravanasAdjuntas(raiz, p, ejecutar);
}
