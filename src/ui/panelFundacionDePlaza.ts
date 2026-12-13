// Pestaña «Fundación» de la ventana de la plaza (Doc 1.8; antes subpestaña de Territorio, maqueta fund5 opción 5 cerrada con Víctor el 2026-12-13): lanzar la Caravana de Fundación desde la plaza (`lanzarCaravanaFundacion`) y desarmarla (`desarmarCaravanaFundacion`).
// La lanza un residente presente, que pasa a ser su titular; nace parada en la plaza y sin destino: se engancha a la columna y se funda con `fundar` donde se esté (riel «Fundar» del mapa).
// Gates a la vez (los valida el servidor, y su rechazo sale flotando; aquí se enseñan con su motivo): coste completo en el almacén, nivel 2, cooldown de creación y cupo del Cap de Fundación.
import { bloqueDeDatos, capDeFundacion, cooldownDeCaravanaMinutos, costoCompletoDeCaravanaDeFundacion } from '../apiCliente';
import { aLaPuerta } from './puerta';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { textoEnTiempoReal } from './estadoCliente';
import { ayuda } from './ayuda';
import type { ContextoPlaza } from './ganchos';
import { nombreDeHeroe } from './nombres';
import { confirmar } from './dialogo';
import { mostrar as mostrarAviso } from './avisos';
import { barraAvance, ICONO_CARRETA } from './juegoVisual';
import { htmlPieDePlaca, htmlSello } from './ventanaNivel';

const ESTADO: Record<string, string> = {
  disponible: 'esperando dentro',
  adjunta: 'enganchada a una columna',
  aparcada: 'aparcada en una plaza',
  en_transito: 'en camino',
  retornando: 'de vuelta a su origen',
};

const ESTADO_ICONO: Record<string, string> = { disponible: '⚓', adjunta: '🔗', aparcada: '🅿️', en_transito: '➜', retornando: '↩' };

/** Los requisitos para lanzar una Caravana de Fundación ahora: [cumplido, icono, texto, por qué no]. Los usan la pestaña y su «!». */
function requisitosDeFundacion(c: Pick<ContextoPlaza, 'proyeccion' | 'asentamiento' | 'resideAqui' | 'escapar' | 'refrescar'>): [boolean, string, string, string][] {
  const { proyeccion: p, asentamiento: a, resideAqui: reside, escapar: e } = c;
  const presente = p.heroe.ubicacion.tipo === 'asentamiento' && p.heroe.ubicacion.asentamientoId === a.id;
  const faccion = p.facciones.find((f) => f.id === a.faccionId);
  const costo = costoCompletoDeCaravanaDeFundacion(c.refrescar);
  const cap = capDeFundacion(faccion?.nivel ?? 1, c.refrescar);
  const faltantes = costo ? Object.entries(costo).filter(([r, n]) => Math.floor(a.almacen?.[r]?.cantidad ?? 0) < n) : [];
  const nivel = a.nivelActual ?? a.nivel;
  const msCooldown = a.ultimaCaravanaCreadaEn === undefined ? 0 : Math.max(0, a.ultimaCaravanaCreadaEn + cooldownDeCaravanaMinutos(c.refrescar) * 60_000 - p.instante);
  // Las plazas de la Facción: la de dentro llega en `asentamientos` y las demás en `asentamientosAvistados` (antes solo contaba la de dentro).
  const propias = new Set([...p.asentamientos, ...(p.asentamientosAvistados ?? [])].filter((x) => x.faccionId === a.faccionId).map((x) => x.id)).size;
  const vivas = p.caravanas.filter((k) => k.tipo === 'construccion' && (k.faccionId ?? a.faccionId) === a.faccionId).length;
  return [
    [reside && presente, '🏠', 'Residente presente', !reside ? 'solo la lanza quien reside en esta plaza' : 'tienes que estar en la plaza'],
    [nivel >= 2, '🏛️', 'Plaza de nivel 2 o más', `la plaza es de nivel ${nivel}`],
    [msCooldown === 0, '⏱', 'Sin enfriamiento de caravanas', `faltan ~${textoEnTiempoReal(msCooldown)} (lo comparten las caravanas comerciales)`],
    [cap === null || propias + vivas < cap, '🏕️', `Cupo de Fundación${cap !== null ? ` ${propias + vivas}/${cap}` : ''}`, `${propias + vivas}/${cap} contando las caravanas ya lanzadas (nivel de Facción ${faccion?.nivel ?? 1})`],
    [costo !== null && faltantes.length === 0, '📦', 'Coste completo en el almacén', costo ? `faltan ${faltantes.map(([r, n]) => `${n - Math.floor(a.almacen?.[r]?.cantidad ?? 0)} de ${e(RECURSO_NOMBRE[r] ?? r)}`).join(', ')}` : 'aún no se conoce el coste'],
  ];
}

/** ¿Puedes lanzar ya una Caravana de Fundación desde esta plaza? Enciende el «!» de la pestaña Fundación (0.136.0) hasta que la lanzas. */
export function fundacionLista(c: Pick<ContextoPlaza, 'proyeccion' | 'asentamiento' | 'resideAqui' | 'escapar' | 'refrescar'>): boolean {
  return requisitosDeFundacion(c).every(([ok]) => ok);
}

/**
 * Fundación en dos placas: «Preparar» (los requisitos como pasos con su sello y el porqué, el coste con lo que hay en el almacén y el pie que lanza) y «En marcha»
 * (las caravanas de la plaza con su estado, su titular y lo que les queda antes de caducar).
 */
export function htmlFundacionDePlaza(c: ContextoPlaza): string {
  const { proyeccion: p, asentamiento: a, escapar: e } = c;
  const costo = costoCompletoDeCaravanaDeFundacion(c.refrescar);
  // lo que pide la caravana, con lo que hay en el almacén: en rojo lo que falta
  const fichas = costo ? Object.entries(costo).map(([r, n]) => {
    const hay = Math.floor(a.almacen?.[r]?.cantidad ?? 0);
    return `<span class="vn-ficha${hay < n ? ' falta' : ''}" title="${e(RECURSO_NOMBRE[r] ?? r)}">${RECURSO_ICONO[r] ?? '📦'} ${hay < n ? `${hay}<small>/${n}</small>` : n}</span>`;
  }).join('') : '';
  // Cada gate: ¿se cumple? y, si no, por qué.
  const gates = requisitosDeFundacion(c);
  const lanzable = gates.every(([ok]) => ok);
  const pendientes = gates.filter(([ok]) => !ok).length;
  const pasos = gates.map(([ok, icono, texto, porque], k) => `<li class="${ok ? 'ok' : 'falta'}"><span><span aria-hidden="true">${icono}</span> <b>${texto}</b>${k === gates.length - 1 && fichas ? ` <span class="vn-fichas">${fichas}</span>` : ''}${ok ? '' : `<small>${porque}</small>`}</span>${htmlSello(ok)}</li>`).join('');

  const caducidadMs = (bloqueDeDatos<{ caducidadCaravanaHoras?: number }>('FUNDACION', c.refrescar)?.caducidadCaravanaHoras ?? 0) * 3_600_000;
  const mias = p.caravanas.filter((k) => k.tipo === 'construccion' && k.origenAsentamientoId === a.id && k.origenCampamentoId === undefined);
  const lista = mias.length === 0 ? `<div class="vn-vacia"><span class="vn-carreta">${ICONO_CARRETA}</span>Esta plaza no tiene ninguna Caravana de Fundación en pie.</div>` : mias.map((k) => {
    const estado = k.estado ?? 'disponible';
    const suelta = estado === 'disponible' || estado === 'aparcada';
    const enLaPuerta = aLaPuerta(p, k.posicionActual, a.posicion);
    const titular = k.titularId === p.heroeId;
    const desarmar = titular && estado === 'disponible' && enLaPuerta;
    const nota = !titular ? `La lleva ${e(k.titularId ? nombreDeHeroe(p, k.titularId) : '—')}: solo su titular la desarma.`
      : estado !== 'disponible' ? 'Para desarmarla tiene que estar suelta (desengánchala primero).'
        : !enLaPuerta ? 'Para desarmarla tiene que estar en la puerta de su plaza.' : '';
    const caduca = suelta && k.caducaEn !== undefined
      ? `<div class="vn-caduca" title="Si nadie la lleva, caduca y el coste vuelve al almacén"><span>⌛ caduca en ${textoEnTiempoReal(k.caducaEn - p.instante)}</span>${caducidadMs > 0 ? barraAvance(Math.max(0, Math.min(1, (k.caducaEn - p.instante) / caducidadMs))) : ''}</div>` : '';
    return `<div class="vn-carav ${e(estado)}">
      <span class="vn-carreta">${ICONO_CARRETA}</span>
      <span class="vn-carav-texto"><strong>Caravana ${e(k.id)}</strong><small>👤 ${e(k.titularId ? nombreDeHeroe(p, k.titularId) : '—')}${titular ? ' (tú)' : ''}</small><span class="vn-estado ${e(estado)}">${ESTADO_ICONO[estado] ?? ''} ${ESTADO[estado] ?? e(estado)}</span></span>
      ${caduca}
      ${nota ? `<small class="vn-carav-nota">${nota}</small>` : ''}
      ${titular ? `<button class="vn-desarmar" type="button" data-desarmar="${e(k.id)}"${desarmar ? ' title="El coste vuelve al almacén de la plaza"' : ` disabled title="${e(nota)}"`}>✕ Desarmar</button>` : ''}
    </div>`;
  }).join('');

  return `<div class="vn-par">
    <section class="vn-placa vn-preparar">
      <h4 class="vn-h4">Preparar${ayuda('plaza:fundacion', 'Fundar un asentamiento nuevo exige una Caravana de Fundación. La plaza paga su coste entero del almacén; quien la lanza es su titular. Espera aquí dentro: cualquiera de tu Facción que salga como ejército puede llevársela (al partir, el Líder elige). Luego funda donde estés. Si nadie la lleva caduca y el coste vuelve al almacén; desarmarla a mano también lo devuelve.')}</h4>
      <ol class="vn-pasos">${pasos}</ol>
      <p class="vn-resumen${lanzable ? ' ok' : ''}">${lanzable ? 'Todo listo: sale del almacén de la plaza' : `Falta${pendientes === 1 ? '' : 'n'} ${pendientes} requisito${pendientes === 1 ? '' : 's'}`}</p>
      ${htmlPieDePlaca('data-lanzar-fundacion', `<span class="vn-carreta">${ICONO_CARRETA}</span>`, 'Lanzar caravana', !lanzable)}
    </section>
    <section class="vn-placa vn-enmarcha"><h4 class="vn-h4">En marcha · ${mias.length}</h4>${lista}</section>
  </div>`;
}

export function cablearFundacionDePlaza(c: ContextoPlaza): void {
  const lanzar = async (boton: HTMLButtonElement, tipo: string, params: object): Promise<void> => {
    boton.disabled = true;
    const mensaje = await c.ejecutar(tipo, params);
    boton.disabled = false;
    if (mensaje) mostrarAviso(mensaje, true);
  };
  c.cuerpo.querySelector<HTMLButtonElement>('[data-lanzar-fundacion]')?.addEventListener('click', (ev) =>
    void lanzar(ev.currentTarget as HTMLButtonElement, 'lanzarCaravanaFundacion', { origenAsentamientoId: c.asentamiento.id }));
  c.cuerpo.querySelectorAll<HTMLButtonElement>('[data-desarmar]').forEach((b) => b.addEventListener('click', () => {
    void confirmar('El coste vuelve al almacén de la plaza.', { titulo: '¿Desarmar la Caravana de Fundación?', aceptar: 'Desarmar' }).then((ok) => { if (ok) void lanzar(b, 'desarmarCaravanaFundacion', { caravanaId: b.dataset.desarmar! }); });
  }));
}
