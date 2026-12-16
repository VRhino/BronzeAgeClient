// Banco de maquetas (no va al repositorio): pinta la ventana de la plaza con estilos reales y datos inventados.
import '../../src/style.css';
import datosJson from './datos.json';
const fetchReal = window.fetch.bind(window);
window.fetch = (async (u: RequestInfo | URL, i?: RequestInit) => (String(u).endsWith('/v1/datos') ? new Response(JSON.stringify(datosJson)) : fetchReal(u, i))) as typeof fetch;
import '../../src/estilos/ventanaNivel.css';
import '../../src/estilos/hudBronce.css';
import { EDIFICIO_NOMBRE, RECURSO_ICONO, RECURSO_NOMBRE } from '../../src/paletas';
import { iconoEdificio } from '../../src/ui/iconosEdificio';
import { duracion, marcasNivel, medallonNivel, miles } from '../../src/ui/juegoVisual';
import { barraBronce, htmlCabeceraNivel, htmlSello, PESTANAS_NIVEL } from '../../src/ui/ventanaNivel';
import { svgSigilo } from '../../src/sigilo/sigilo';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const REQ: Record<string, any> = {
  '2': { poblacion: 400, edificios: ['lenera'], pueblosActivos: 2 },
  '3': { pesants: 1000, artesanos: 800, edificios: ['armeria', 'curtiduria', 'fundicion', 'barracon', 'galeriaDeTiro'] },
};
const COSTE: Record<string, any> = { '2': { costo: { madera: 600, piedra: 400, oro: 150 }, obraMinutos: 30 }, '3': { costo: { madera: 1200, piedra: 1000, oro: 400, lingoteBronce: 100 }, obraMinutos: 360 } };
const CESTA = [{ nivel: 2, bienes: ['carne'] }, { nivel: 3, bienes: ['pan', 'queso'] }, { nivel: 4, bienes: ['vino', 'cerveza'] }, { nivel: 5, bienes: ['aceite', 'aceiteSesamo'] }];

interface Plaza { nivel: number; pob: { pesants: number; artesanos: number; nobleza: number }; activos: string[]; pueblos: number; almacen: Record<string, number>; cesta: Record<string, number>; ordenCesta: number }
interface Req { ok: boolean | null; icono: string; texto: string; barra?: [number, number]; extra?: string; nota?: string }

function requisitos(a: Plaza, objetivo: number): Req[] {
  const r = REQ[String(objetivo)], coste = COSTE[String(objetivo)].costo as Record<string, number>;
  const total = a.pob.pesants + a.pob.artesanos + a.pob.nobleza;
  const pedidos: string[] = r.edificios ?? [];
  const hechos = pedidos.filter((t) => a.activos.includes(t));
  const hay = (k: string) => a.almacen[k] ?? 0;
  const fichas = Object.entries(coste).map(([k, n]) => `<span class="vn-ficha${hay(k) < n ? ' falta' : ''}">${RECURSO_ICONO[k] ?? '📦'} ${miles(Math.min(hay(k), n))}<small>/${miles(n)}</small></span>`).join('');
  // LO NUEVO 1: la población total (pesants + artesanos + nobleza) cuando el nivel la pide
  const poblacion: Req[] = r.poblacion ? [{ ok: total >= r.poblacion, icono: '👥', texto: 'Población', barra: [total, r.poblacion], nota: `${miles(a.pob.pesants)} pesants · ${miles(a.pob.artesanos)} artesanos · ${miles(a.pob.nobleza)} nobles` }] : [];
  // LO NUEVO 2: la cesta del nivel (lo que la gente tiene que comer entero), con lo que come hoy de cada bien
  const bienes = CESTA.filter((t) => t.nivel <= objetivo).flatMap((t) => t.bienes);
  const cob = (b: string) => a.cesta[b] ?? 0;
  const chips = bienes.map((b) => `<span class="vn-ficha${cob(b) < 1 ? ' falta' : ''}" title="${esc(RECURSO_NOMBRE[b] ?? b)}">${RECURSO_ICONO[b] ?? '📦'} ${esc(RECURSO_NOMBRE[b] ?? b)} <small>${Math.floor(cob(b) * 100)} %</small></span>`).join('');
  const sinComer = bienes.filter((b) => cob(b) < 1).map((b) => (RECURSO_NOMBRE[b] ?? b).toLowerCase());
  // LO NUEVO 3: si la cesta del nivel que ya tiene la plaza resta orden, el botón lleva a Estado › Orden
  const resta = a.ordenCesta < 0 ? `<button class="mq-ir-orden" type="button">☀ La cesta resta <b>${String(a.ordenCesta).replace('.', ',')}</b> de orden público · Ver el orden ➜</button>` : '';
  const cesta: Req = { ok: sinComer.length === 0, icono: '🧺', texto: 'La gente come su cesta', extra: `<span class="vn-fichas">${chips}</span>${resta}`, nota: sinComer.length ? `Aún no come entero: ${sinComer.join(' y ')}. Prodúcelo o cómpralo; se mira lo que comió el último minuto.` : 'La plaza come entera la cesta de este nivel.' };
  return [
    ...poblacion,
    ...(r.pesants ? [{ ok: a.pob.pesants >= r.pesants, icono: '🌾', texto: 'Pesants', barra: [a.pob.pesants, r.pesants] as [number, number] }] : []),
    ...(r.artesanos ? [{ ok: a.pob.artesanos >= r.artesanos, icono: '⚒️', texto: 'Artesanos', barra: [a.pob.artesanos, r.artesanos] as [number, number] }] : []),
    ...(pedidos.length ? [{ ok: hechos.length >= pedidos.length, icono: '🏛️', texto: `Edificios en marcha (${hechos.length}/${pedidos.length})`, extra: `<span class="mq-edifs">${pedidos.map((t) => `<span class="mq-edif${hechos.includes(t) ? ' hecho' : ' falta'}">${iconoEdificio(t, 26)}<small>${esc(EDIFICIO_NOMBRE[t] ?? t)}</small><i>${hechos.includes(t) ? '✓' : '✗'}</i></span>`).join('')}</span>` }] : []),
    ...(r.pueblosActivos ? [{ ok: a.pueblos >= r.pueblosActivos, icono: '🏘️', texto: `${r.pueblosActivos} pueblos activos, aldea o extractor (pestaña Territorio)`, barra: [a.pueblos, r.pueblosActivos] as [number, number] }] : []),
    cesta,
    { ok: Object.entries(coste).every(([k, n]) => hay(k) >= n), icono: '📦', texto: 'En el almacén', extra: `<span class="vn-fichas">${fichas}</span>` },
  ];
}
void marcasNivel;

function htmlReq(x: Req): string {
  const barra = x.barra ? `<span class="vn-req-medida">${barraBronce(x.barra[1] > 0 ? x.barra[0] / x.barra[1] : 1, x.ok === true)}<small${x.ok ? '' : ' class="falta"'}>${miles(x.barra[0])} / ${miles(x.barra[1])}</small></span>` : '';
  return `<li class="vn-placa vn-req">${htmlSello(x.ok)}<span class="vn-req-ic" aria-hidden="true">${x.icono}</span><span class="vn-req-cuerpo"><b>${esc(x.texto)}</b>${barra}${x.extra ?? ''}${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</span></li>`;
}

function ventana(a: Plaza): string {
  const objetivo = a.nivel + 1;
  const lista = requisitos(a, objetivo);
  const cumplidos = lista.filter((x) => x.ok !== false).length, faltan = lista.length - cumplidos;
  const escalon = `<div class="vn-escalon">${[1, 2, 3, 4, 5].map((n) => `${n > 1 ? `<i${n > a.nivel ? ' class="apag"' : ''}></i>` : ''}<span${n === objetivo ? ' class="sig"' : ''}>${medallonNivel(n, n <= a.nivel ? '' : 'apagado')}</span>`).join('')}</div>`;
  const pilotos = lista.map((x) => `<i class="${x.ok === null ? 'serv' : x.ok ? 'ok' : 'falta'}"></i>`).join('');
  const cuerpo = `${escalon}<div class="vn-placa vn-tarjeta">
      <span class="vn-niveles">${medallonNivel(a.nivel)}<span class="vn-flecha">➜</span>${medallonNivel(objetivo, 'apagado')}</span>
      <span class="vn-info"><strong>Subir a nivel ${objetivo}</strong><span class="vn-pilotos">${pilotos}<small>${cumplidos}/${lista.length}</small></span>
      <small>⏳ obra de ${duracion(COSTE[String(objetivo)].obraMinutos)} · la pide el Gobernador y se paga del almacén</small></span>
      <button class="vn-boton-oro" type="button" disabled>⬆ Subir a nivel ${objetivo}<small>falta${faltan === 1 ? '' : 'n'} ${faltan} requisito${faltan === 1 ? '' : 's'}</small></button></div>
    <h3 class="vn-h3">Requisitos del nivel ${objetivo}<span class="falta">${cumplidos} de ${lista.length}</span></h3>
    <ul class="vn-reqs">${lista.map(htmlReq).join('')}</ul>`;
  const subs = Object.entries(PESTANAS_NIVEL).map(([id, n]) => `<button class="asent-tab${id === 'subir' ? ' activo' : ''}" type="button">${n}</button>`).join('');
  return `<div class="asent-screen plaza-3d" style="position:relative;width:100vw;height:100vh">
    <section class="asent-ventana" data-ancho="grande" style="position:absolute">
      <header class="asent-ventana-cab"><div class="asent-ventana-titulo">${htmlCabeceraNivel({ escudo: svgSigilo(undefined, 40), nombre: 'Micenas', faccion: 'Casa de Atreo', nivel: a.nivel }, esc)}</div><button class="asent-ventana-cerrar" type="button">✕</button></header>
      <div class="asent-edif-cuerpo"><div class="asent-tabs asent-subtabs">${subs}</div><div class="asent-lado-cuerpo">${cuerpo}</div></div>
    </section></div>`;
}

const CASOS: Record<string, Plaza> = {
  n2: { nivel: 1, pob: { pesants: 318, artesanos: 54, nobleza: 0 }, activos: ['lenera'], pueblos: 2, almacen: { madera: 820, piedra: 460, oro: 210 }, cesta: { carne: 0.62 }, ordenCesta: 0 },
  n3: { nivel: 2, pob: { pesants: 1040, artesanos: 620, nobleza: 12 }, activos: ['armeria', 'curtiduria', 'fundicion', 'barracon'], pueblos: 4, almacen: { madera: 1500, piedra: 1200, oro: 900, lingoteBronce: 40 }, cesta: { carne: 0.8, pan: 1, queso: 0.35 }, ordenCesta: -2 },
};
const css = document.createElement('style');
css.textContent = `
.mq-edifs { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
.mq-edif { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; width: 92px; padding: 8px 4px 6px; border-radius: 2px; background: #140d07; box-shadow: inset 0 0 0 1px #6b4a29; }
.mq-edif small { font: 600 11.5px Inter, system-ui, sans-serif; text-align: center; line-height: 1.15; color: var(--text-secondary); }
.mq-edif.hecho { box-shadow: inset 0 0 0 1px #d8a85a, 0 0 6px #ffd24a44; }
.mq-edif.hecho small { color: var(--oro-claro); }
.mq-edif.falta { box-shadow: inset 0 0 0 1px #8a3020; }
.mq-edif.falta svg { opacity: .45; }
.mq-edif i { position: absolute; top: -6px; right: -6px; display: grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; font: 700 11px Inter, sans-serif; font-style: normal; color: #fff; background: #4f8f4a; box-shadow: 0 0 0 1px #1d140c; }
.mq-edif.falta i { background: #a8392a; }
.mq-ir-orden { align-self: flex-start; margin-top: 6px; padding: 6px 12px; border: 0; border-radius: 2px; background: linear-gradient(180deg, #3a2a18, #1d140c); box-shadow: inset 0 0 0 1px #a9793f; color: #fff2c0; font: 600 13px Inter, system-ui, sans-serif; cursor: pointer; }
.mq-ir-orden b { color: #f0a594; }
`;
document.head.append(css);
const caso = location.hash.slice(1);
if (caso.startsWith('camp')) void import('./campamento').then((m) => m.pintar(caso));
else if (caso.startsWith('empuje')) void import('./empuje').then((m) => m.pintar(caso));
else if (caso.startsWith('faccion')) void import('./faccionPlazas').then((m) => m.pintar(caso));
else if (caso.startsWith('orden-')) void import('./orden').then((m) => m.pintar(caso));
else if (caso.startsWith('tesoro')) void import('./tesoro').then((m) => m.pintar(caso));
else if (caso.startsWith('plaza-')) void import('./plazaTalleres').then((m) => m.pintar(caso));
else if (caso.startsWith('taller')) void import('./talleres').then((m) => m.pintar(caso));
else document.getElementById('app')!.innerHTML = ventana(CASOS[caso] ?? CASOS.n2!);
