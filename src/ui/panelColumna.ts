// «LO QUE LLEVAS» en el mundo: la tropa de tu columna, su carro y sus caravanas, en tres lengüetas. Las escuadras salen en el orden en que entran en combate
// (`ejercito.escuadronIds`; la batalla usa el mismo) y se reordenan con las flechas (`ordenarEscuadras`): en un ejército con más héroes, solo las tuyas.
import { capacidadDeCarga, unidadesDeTropa, type ProyeccionJugador } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import type { Escuadron } from '../tiposDominio';
import { ayuda } from './ayuda';
import { cablearCaravanasAdjuntas, htmlCaravanasAdjuntas } from './caravanasAdjuntas';
import { miColumna } from './ejercitos';
import { miles } from './juegoVisual';
import type { Ejecutar } from './panelCarro';
import { acto, adobes, banda, cabecera, cinta, cuantos, escapar, lacre, lenguetas, letrero, nota, tier, tropa } from './piezas';

/** Tus escuadras de la columna, en su orden de combate. */
function escuadrasEnOrden(p: ProyeccionJugador): Escuadron[] {
  const columna = miColumna(p);
  if (!columna) return [];
  const porId = new Map(p.heroe.escuadrones.map((s) => [s.id, s]));
  return columna.escuadronIds.flatMap((id) => porId.get(id) ?? []);
}

const flecha = (i: number, dir: 1 | -1, total: number, nombre: string): string =>
  `<button type="button" data-mover="${i}" data-dir="${dir}" aria-label="${dir < 0 ? 'Subir' : 'Bajar'} ${escapar(nombre)}"${(dir < 0 ? i === 0 : i === total - 1) ? ' disabled' : ''}>${dir < 0 ? '▲' : '▼'}</button>`;

function htmlEscuadra(s: Escuadron, i: number, total: number): string {
  const caben = Math.max(s.cantidad, unidadesDeTropa(s.tropaId) ?? s.cantidad);
  return `<div class="mu-fila"><span class="mu-cuadro">${tropa(s.tropaId, 62)}</span>
    <span class="nota-tx"><b>${escapar(s.nombre)}</b>${tier(s.tropaId)}
      <span class="mu-hombres" role="img" aria-label="${s.cantidad} de ${caben} hombres">${Array.from({ length: caben }, (_, j) => `<i${j < s.cantidad ? ' class="ll"' : ''}></i>`).join('')}</span>
      <small>${s.cantidad} de ${caben} hombres. Moral ${Math.round(s.moral)}. ${s.costeLiderazgo} de Liderazgo.</small></span>
    ${lacre(`Nivel ${s.nivel}`)}<span class="mu-sube">${flecha(i, -1, total, s.nombre)}${flecha(i, 1, total, s.nombre)}</span></div>`;
}

function htmlTropa(p: ProyeccionJugador): string {
  const columna = miColumna(p)!, mias = escuadrasEnOrden(p), deOtros = columna.escuadronIds.length - mias.length;
  return `<h3 class="cinta">En orden de combate${ayuda('columna:tropa', 'La primera entra primero en combate. Se reordenan con las flechas. En un ejército con más héroes solo se ordenan las tuyas: el orden de las demás lo pone cada uno.')}</h3>
    ${mias.length ? mias.map((s, i) => htmlEscuadra(s, i, mias.length)).join('') : nota(dibujo('columna'), 'Vas sin tropa', 'Se elige al salir de una plaza.', '', 'apagada')}
    ${deOtros > 0 ? `<p class="mu-pista">Además van ${cuantos(deOtros, 'escuadra')} de los otros héroes.</p>` : ''}
    <p class="losa-fallo" data-campo="error-orden" role="alert"></p>`;
}

function htmlBodega(carga: Record<string, number>, cabe: number): string {
  const lista = Object.entries(carga).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]), lleva = lista.reduce((t, [, n]) => t + n, 0);
  return `<div class="mu-carga"><b>${miles(lleva)} de ${miles(cabe)}</b>${adobes(cabe ? lleva / cabe : 0)}</div>
    <div class="mu-bodega">${lista.map(([r, n]) => `<div tabindex="0"${letrero(RECURSO_NOMBRE[r] ?? r)}>${dibujo(`r-${r}`)}<b>${miles(n)}</b>${escapar(RECURSO_NOMBRE[r] ?? r)}</div>`).join('')}${lleva < cabe ? '<div class="vacio">Hueco libre</div>' : ''}</div>`;
}

function htmlCarro(p: ProyeccionJugador, almacen: boolean): string {
  const columna = miColumna(p)!;
  const aparcados = p.ejercitos.filter((c) => c !== columna && c.liderId === p.heroeId && Object.values(c.suministro ?? {}).some((n) => n >= 1));
  return `${htmlBodega(columna.suministro ?? {}, capacidadDeCarga(columna, p.caravanas))}
    ${aparcados.map((c) => `${cinta('Aparcado en la puerta')}${htmlBodega(c.suministro ?? {}, capacidadDeCarga(c, p.caravanas))}`).join('')}
    ${almacen ? `<div class="mu-actos">${acto('Abrir el almacén', 'data-columna-almacen', { id: 'e-almacen', clase: 'fuerte' })}</div>` : nota(dibujo('hogar'), 'Cargar y descargar', 'Dentro de tu base o a la puerta de una plaza de tu Facción.', '', 'apagada')}`;
}

/** `almacen`: hay un almacén a mano (tu columna está a la puerta de una plaza de tu Facción o de tu residencia). */
export function htmlColumna(p: ProyeccionJugador, lengua: number, almacen: boolean): string {
  return `${cabecera('Lo que llevas', 'data-panel-cerrar', 'caravana')}${banda}${lenguetas(['Tropa', 'Carro', 'Caravanas'], lengua, 'data-lengua')}
    <div class="losa-cuerpo">${lengua === 2 ? htmlCaravanasAdjuntas(p) : lengua === 1 ? htmlCarro(p, almacen) : htmlTropa(p)}</div>${banda}`;
}

export function cablearColumna(raiz: HTMLElement, p: ProyeccionJugador, ejecutar: Ejecutar, abrirAlmacen: () => void): void {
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
  raiz.querySelector('[data-columna-almacen]')?.addEventListener('click', abrirAlmacen);
  cablearCaravanasAdjuntas(raiz, p, ejecutar);
}
