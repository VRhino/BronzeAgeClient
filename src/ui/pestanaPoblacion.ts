// Pestaña «Población» de la ventana de la plaza (maqueta pob1, cerrada con Víctor el 2026-12-13): la gente de la plaza con su sello (▲ Crece, ⚠ No crece, ▼ Baja),
// el desglose por clase en un solo panel, «Qué la está moviendo» (plegada de serie) y lo que falta para el nivel siguiente. Los datos salen de
// `movimientoDePoblacion` (`ui/crecimientoPoblacion.ts`) y de `poblacionDePlaza` (`ui/panelCentro.ts`); sin DOM, para poder probarla.
import { bloqueDeDatos } from '../apiCliente';
import { movimientoDePoblacion, textoRitmo, type FactorPob } from './crecimientoPoblacion';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { poblacionDePlaza } from './panelCentro';
import { barraBronce, htmlPieDePlaca } from './ventanaNivel';

/** ¿Está abierta «Qué la está moviendo»? Vive entre repintados del sondeo; se cierra de serie. */
let movimientoAbierto = false;

const PSI = '<svg class="vn-psi" viewBox="0 0 20 24" aria-hidden="true"><defs><linearGradient id="vnpsi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5dc9a"/><stop offset=".5" stop-color="#c9973a"/><stop offset="1" stop-color="#7a5418"/></linearGradient></defs><path d="M3.2 2.6q.6 5.6 5.4 6.8M16.8 2.6q-.6 5.6-5.4 6.8" stroke="#2a1608" stroke-width="3.4" stroke-linecap="round" fill="none"/><path d="M3.2 2.6q.6 5.6 5.4 6.8M16.8 2.6q-.6 5.6-5.4 6.8" stroke="url(#vnpsi)" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M8.6 2.2h2.8v1.4H8.6z" fill="url(#vnpsi)" stroke="#2a1608" stroke-width=".7"/><circle cx="10" cy="5.2" r="1.9" fill="url(#vnpsi)" stroke="#2a1608" stroke-width=".7"/><path d="M8.2 7.8h3.6l1 13.2H7.2z" fill="url(#vnpsi)" stroke="#2a1608" stroke-width=".7"/><ellipse cx="10" cy="21.6" rx="3.8" ry="1.3" fill="url(#vnpsi)" stroke="#2a1608" stroke-width=".7"/><path d="M8.4 11h3.2M8.2 13.4h3.6" stroke="#2a1608" stroke-width=".55"/></svg>';
const AVISO = '<svg viewBox="0 0 16 14" width="26" height="23" aria-hidden="true"><path d="M8 1 L15 13 H1 Z" fill="#dcae3c" stroke="#3a2808" stroke-width="1.2" stroke-linejoin="round"/><path d="M8 5v4" stroke="#2a1a08" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="11" r="1" fill="#2a1a08"/></svg>';

type Datos = Pick<ContextoPlaza, 'asentamiento' | 'cargo' | 'escapar' | 'refrescar'>;

export function htmlPoblacion(c: Datos): string {
  const { asentamiento: a, escapar: esc } = c;
  const pob = poblacionDePlaza(a, c.refrescar);
  const mov = movimientoDePoblacion(a, c.refrescar);
  if (!pob || !mov) return '<p class="asent-lado-nota">Cargando la población…</p>';

  // --- cabecera: el total, la sarta de cuentas (hasta lo que cabe, con margen) y el sello
  const total = Math.floor(pob.total);
  const caben = pob.clases.every((x) => x.sitio !== null) ? pob.clases.reduce((t, x) => t + (x.sitio ?? 0), 0) : null;
  const tope = caben ?? pob.techo ?? 0;
  const paso = Math.max(50, Math.ceil(tope * 1.15 / 20 / 50) * 50);
  const sarta = tope > 0 ? `<div class="vn-sarta" aria-hidden="true">${Array.from({ length: 20 }, (_, i) => {
    const v = (i + 1) * paso;
    return `<i${v <= total + paso / 2 ? ' class="ll"' : caben !== null && v > caben ? ' class="ce"' : ''}></i>`;
  }).join('')}</div>` : '';
  const cotas = [caben !== null ? `caben ${miles(caben)} en las casas` : '', pob.techo !== undefined ? `techo del nivel ${a.nivel}: ${miles(pob.techo)}` : ''].filter(Boolean).join(' · ');
  const sello = {
    sube: ['sube', '▲', 'Crece', `${textoRitmo(mov.total)} almas por minuto`],
    quieta: ['quieta', AVISO, 'No crece', mov.motivo],
    baja: ['baja', '▼', 'Baja', `${textoRitmo(mov.total)} almas por minuto`],
  }[mov.tendencia];
  const cabecera = `<div class="vn-placa vn-pob-cab">${PSI}<div><div class="vn-kick">La gente de la plaza</div><div class="vn-num">${miles(total)}<small>almas</small></div>${sarta}${cotas ? `<div class="vn-cota">${esc(cotas)}</div>` : ''}</div>
    <div class="vn-pob-sello"><span class="vn-disco ${sello[0]}">${sello[1]}</span><b>${sello[2]}</b><small>${esc(sello[3]!)}</small></div></div>`;

  // --- por clase
  const clases = pob.clases.map((x, i) => {
    const r = mov.porClase[i] ?? 0;
    const hay = Math.floor(x.tiene);
    const barra = x.sitio !== null ? barraBronce(x.sitio > 0 ? hay / x.sitio : hay > 0 ? 1 : 0, hay < x.sitio) : '';
    const estado = r > 0 ? 'crece' : r < 0 ? 'baja' : x.sitio !== null && hay >= x.sitio ? 'sin sitio' : 'no crece';
    return `<div class="vn-cl"><span class="vn-cl-ic" aria-hidden="true">${x.icono}</span><b>${esc(x.nombre)}<small>${miles(hay)}${x.sitio !== null ? ` de ${miles(x.sitio)}` : ''}${x.meta ? ` · el nivel ${pob.nivelMeta} pide ${miles(x.meta)}` : ''}</small></b>${barra}<span class="vn-cl-ri ${r > 0 ? 'mas' : r < 0 ? 'menos' : ''}">${textoRitmo(r)} /min<small>${estado}</small></span></div>`;
  }).join('');

  // --- qué la está moviendo
  const n = (cuantos: number, uno: string, varios: string): string => `${cuantos} ${cuantos === 1 ? uno : varios}`;
  const peor = mov.clave >= 0 ? mov.frena[mov.clave]!.titulo : null;
  const resumen = `<span class="vn-rs up">▲ ${n(mov.ayuda.length, 'ayuda', 'ayudan')}</span><span class="vn-rs dn">▼ ${n(mov.frena.length, 'frena', 'frenan')}</span>${peor ? `<span class="vn-rs peor">el que más frena: <b>${esc(peor)}</b></span>` : ''}<span class="vn-rs pd">✦ ${n(mov.podria.length, 'podría ayudar', 'podrían ayudar')}</span>`;
  const fila = (x: FactorPob, clave = false): string => `<div class="vn-f${clave ? ' clave' : ''}"><b>${esc(x.titulo)}</b><span class="vn-x">${esc(x.valor)}</span><small>${esc(x.nota)}</small></div>`;
  const columna = (clase: string, titulo: string, lista: FactorPob[], clave = -1): string =>
    `<div class="vn-placa vn-col ${clase}"><h4>${titulo}</h4>${lista.map((x, i) => fila(x, i === clave)).join('') || '<small class="vn-nada">Nada.</small>'}</div>`;
  const moviendo = `<details class="vn-mov" data-movimiento${movimientoAbierto ? ' open' : ''}><summary class="vn-placa"><span class="vn-tt">Qué la está moviendo</span><span class="vn-res">${resumen}</span><span class="vn-vr"><span class="ver">Ver</span><span class="plegar">Plegar</span> <i>▾</i></span></summary>
    <div class="vn-fac">${columna('ayuda', '▲ Ayuda', mov.ayuda)}${columna('frena', '▼ Frena', mov.frena, mov.clave)}${columna('podria', '✦ Podría ayudar', mov.podria)}</div></details>`;

  // --- lo que falta para el nivel siguiente
  const hayNivel = a.nivel < (bloqueDeDatos<{ nivelMaximo?: number }>('NIVEL_ASENTAMIENTO', c.refrescar)?.nivelMaximo ?? 5);
  const faltan = pob.clases.filter((x) => x.meta && x.tiene < x.meta).map((x) => `${miles(Math.ceil(x.meta! - x.tiene))} ${x.nombre}`);
  const meta = `<div class="vn-placa vn-meta"><div><b>${hayNivel ? `Para el nivel ${pob.nivelMeta}` : 'Nivel más alto de hoy'}</b><small>${hayNivel ? (faltan.length ? `Faltan ${esc(faltan.join(' y '))}.` : 'Ya tiene la gente que pide.') : 'La plaza no puede subir más por ahora.'}</small></div>
    ${hayNivel ? '<button class="vn-enlace" type="button" data-ir-subir>Subir de nivel ›</button>' : ''}
    ${c.cargo ? htmlPieDePlaca('data-construir-vivienda', '🏠', 'Construir una Vivienda') : ''}</div>`;

  return `${cabecera}<h3 class="vn-h3">Por clase</h3><div class="vn-placa vn-clases">${clases}</div>${moviendo}${meta}
    <p class="vn-nota">Las cifras son aproximadas: se calculan con lo que la plaza deja ver y el servidor puede diferir un poco.</p>`;
}

/** Cablea la pestaña: el plegado se recuerda, «Subir de nivel ›» cambia de pestaña y el pie construye una Vivienda (lo que hace el «+» de la barra). */
export function cablearPoblacion(cuerpo: HTMLElement, acciones: { irASubir: () => void; construirVivienda: () => void }): void {
  cuerpo.querySelector<HTMLDetailsElement>('[data-movimiento]')?.addEventListener('toggle', (ev) => { movimientoAbierto = (ev.target as HTMLDetailsElement).open; });
  cuerpo.querySelector('[data-ir-subir]')?.addEventListener('click', acciones.irASubir);
  cuerpo.querySelector('[data-construir-vivienda]')?.addEventListener('click', acciones.construirVivienda);
}
