// La taberna sobre el mapa: soltar un halcón sobre un sitio (una Mirada) o mandar al espía a una ciudad (un Informe), y las Miradas que hay. Las reglas, en `tabernaLogica.ts`; el mapa, en `mapaDeRutas.ts`; su CSS, en `estilos/sitios.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { faccionColor } from '../paletas';
import type { Point } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { barra } from './casillaObjeto';
import { datosCiudad } from './etiquetaCiudad';
import { ROMANO } from './faccionComun';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import type { CosaEnMapa, Mapa } from './mapaDeRutas';
import { ciudad, lugarDe, nombreDePlaza, plazasPorCercania, plazo } from './mercadoComun';
import { cinta, escapar } from './piezas';
import { abierta, distanciaALoTuyo, motivoSinInforme, motivoSinMirada, precioInforme, precioMirada, tabernaDe, type Taberna } from './tabernaLogica';
import { abrirInforme } from './tabernaSabeis';
import { alTocar, candado, mandar, type Pintado } from './ventanaPlaza';

/** Lo que se está encargando, dónde, y la Mirada que se ha ido a ver. */
let uso: 'mirada' | 'informe' = 'mirada', punto: (Point & { plaza?: string }) | null = null, mirando: string | null = null;
export function encargar(que: typeof uso, plaza?: Point & { plaza: string }): void { uso = que; punto = plaza ?? null; mirando = null; }

/** Un botón con su precio en oro o, si no se puede, por qué. */
export const comprar = (atributos: string, n: number, motivo: string, texto: string): string =>
  motivo ? `<span class="st-pega">${escapar(motivo)}</span>` : `<button type="button" class="acto fuerte" ${atributos}><span>${escapar(texto)}</span><span class="st-oro">${miles(n)}${dibujoA('r-oro', 20)}</span></button>`;
export const facYNivel = (p: ProyeccionJugador, id: string): string => {
  const { faccionId, nivel } = datosCiudad(p, id), f = p.facciones.find((x) => x.id === faccionId) ?? p.directorioFacciones?.find((x) => x.id === faccionId);
  return `${f ? `${escapar(f.nombre)}, nivel` : 'Nivel'} ${ROMANO[nivel ?? 1] ?? nivel}`;
};

const nuestra = (p: ProyeccionJugador, plazaId: string): boolean => datosCiudad(p, plazaId).faccionId === p.faccionId;
/** Cómo se llama un sitio del mapa: su ciudad, o la más cercana. */
function sitio(p: ProyeccionJugador, q: Point): string {
  const cerca = plazasPorCercania(p, { id: '', posicion: q })[0];
  return cerca ? `${cerca.lejos < 1 ? '' : 'Junto a '}${datosCiudad(p, cerca.id).nombre}` : `En ${Math.round(q.x)}, ${Math.round(q.y)}`;
}

function mapa(c: ContextoPlaza, t: Taberna): Mapa {
  const { proyeccion: p, refrescar } = c, radio = p.tarifasIntel.mirada.radio, vista = p.miradasIntel.find((m) => m.id === mirando), abiertas = p.miradasIntel.filter((m) => abierta(p, m)), color = (id?: string): string => faccionColor(id ?? '', p.facciones);
  const cosas: CosaEnMapa[] = [
    ...(p.campamentosBandidos ?? []).map((b) => ({ id: b.id, donde: b.posicion, dibujo: `bandidos${Math.max(1, Math.min(3, b.nivel))}` })),
    ...(p.caravanasAvistadas ?? []).map((x) => ({ id: x.id, donde: x.posicionActual, dibujo: x.escoltada ? 'caravanaEscolta' : 'caravana', color: color(x.faccionId) })),
    ...p.ejercitosAvistados.map((x) => ({ id: x.id, donde: x.posicionActual, dibujo: x.tipo === 'ejercito' ? 'ejercito' : 'columna', color: color(x.faccionId) })),
    ...(t.origen.tipo === 'campamento' ? [{ id: t.origen.id, donde: t.posicion, dibujo: 'mercenarios', nombre: 'Estás aquí', clase: 'aqui' }] : []),
    ...abiertas.map((m) => ({ id: m.id, donde: m.centro, dibujo: 'halcon', clase: 'st-vuela', encima: true })),
  ];
  return {
    vista: `${t.origen.id}:${mirando ?? ''}:${punto?.plaza && !mirando ? 'ciudad' : ''}`, trazando: false, elegida: punto?.plaza ?? null, desde: '', velocidad: 0, rutas: [],
    pista: !t.compra || punto ? '' : uso === 'mirada' ? 'Toca el sitio que quieres ver' : 'Toca la ciudad que quieres conocer por dentro',
    pega: (id) => (t.compra && uso === 'informe' && nuestra(p, id) ? 'Es vuestra: ya sabéis lo que hay dentro.' : ''),
    cosas, circulos: [...p.miradasIntel.map((m) => ({ donde: m.centro, radio: m.radio, clase: abierta(p, m) ? 'st-abierta' : 'st-duerme' })), ...(punto && t.compra && uso === 'mirada' ? [{ donde: punto, radio, clase: 'st-nueva' }] : [])],
    foco: vista ? [{ x: vista.centro.x - radio, y: vista.centro.y - radio }, { x: vista.centro.x + radio, y: vista.centro.y + radio }] : punto?.plaza ? [{ x: punto.x - 2 * radio, y: punto.y - 2 * radio }, { x: punto.x + 2 * radio, y: punto.y + 2 * radio }]
      : [t.posicion, ...plazasPorCercania(p, { id: t.origen.id, posicion: t.posicion }).slice(0, 5).map((x) => x.posicion), ...abiertas.map((m) => m.centro)],
    tocar: (id) => {
      if (!t.compra || (uso === 'informe' && nuestra(p, id))) return;
      punto = { ...lugarDe(p, id)!, plaza: id };
      refrescar();
    },
    suelo: (q) => { if (!t.compra || uso === 'informe') return; punto = { x: Math.round(q.x), y: Math.round(q.y) }; refrescar(); },
  };
}

function htmlEncargo(p: ProyeccionJugador, t: Taberna): string {
  if (!punto) return `<p class="st-pide">${uso === 'mirada' ? 'Toca el sitio del mapa que quieres ver.' : 'Toca la ciudad que quieres conocer por dentro.'}</p>`;
  if (uso === 'informe') return `<div class="st-enc">${ciudad(p, punto.plaza!, 60)}<span><b>${nombreDePlaza(p, punto.plaza!)}</b><small>${facYNivel(p, punto.plaza!)}</small><small>Sabrán que alguien pregunta, pero no quién.</small></span>${comprar('data-espia', precioInforme(p, punto.plaza!), motivoSinInforme(p, t, punto.plaza!), 'Enviar al espía')}</div>`;
  const lejos = distanciaALoTuyo(p, t, punto);
  return `<div class="st-enc">${dibujoA('halcon', 64)}<span><b>${escapar(sitio(p, punto))}</b><small>A ${Math.round(lejos)} de lo tuyo. Cuanto más lejos, más caro.</small><small>Lo que vea lo ven también vuestros aliados.</small></span>${comprar('data-suelta', precioMirada(p, lejos), motivoSinMirada(p, t, punto), 'Soltar el halcón')}</div>`;
}

export function htmlTabernaMapa(c: ContextoPlaza): Pintado {
  const p = c.proyeccion, t = tabernaDe(p, c.asentamiento), dura = plazo(p.tarifasIntel.mirada.duracionMinutos * 60_000);
  const que = (id: typeof uso, dib: string, titulo: string, texto: string): string => `<button type="button" data-uso="${id}" aria-pressed="${uso === id}">${dibujoA(dib, 40)}<span><b>${titulo}</b><small>${texto}</small></span></button>`;
  const miradas = [...p.miradasIntel].sort((x, y) => Number(abierta(p, y)) - Number(abierta(p, x)) || y.compradaEn - x.compradaEn).map((m) => {
    const ve = abierta(p, m), [desde, hasta] = ve ? [m.compradaEn, m.expiraEn] : [m.expiraEn, m.libreEn], queda = hasta - p.instante;
    return `<button type="button" class="${ve ? '' : 'st-duerme'}" data-mirada="${escapar(m.id)}" aria-pressed="${m.id === mirando}">${dibujoA('halcon', 34)}<span><b>${escapar(sitio(p, m.centro))}</b><small>${ve ? 'Le quedan' : 'Descansa'} ${plazo(queda)}</small>${barra(queda / Math.max(1, hasta - desde), ve ? 'o' : 'r')}</span></button>`;
  }).join('');
  return {
    mapa: mapa(c, t),
    encima: t.compra ? `<div class="st-con" role="group" aria-label="Qué encargas">${que('mirada', 'halcon', 'Una Mirada', `Ver un sitio ${dura}`)}${que('informe', 'misiones', 'Un informe', 'Lo que hay en una ciudad')}</div>` : '',
    html: `${t.compra ? htmlEncargo(p, t) : `<p class="st-nota">${candado(30)}Aquí compran el Rey, el Embajador y el Gobernador.</p>`}${miradas ? `${cinta('Vuestras Miradas')}<div class="st-ojos">${miradas}</div>` : ''}`,
  };
}

export function cablearTabernaMapa(c: ContextoPlaza): void {
  const { cuerpo, proyeccion: p, refrescar } = c, t = tabernaDe(p, c.asentamiento);
  alTocar(cuerpo, 'data-uso', (id) => { encargar(id as typeof uso, punto?.plaza && !(id === 'informe' && nuestra(p, punto.plaza)) ? { ...punto, plaza: punto.plaza } : undefined); refrescar(); });
  alTocar(cuerpo, 'data-mirada', (id) => { mirando = mirando === id ? null : id; punto = null; refrescar(); });
  alTocar(cuerpo, 'data-suelta', async (_x, b) => {
    const { x, y } = punto!, donde = sitio(p, { x, y });
    if (!await mandar(c, b, 'comprarMirada', { origen: t.origen, centro: { x, y } })) return;
    punto = null;
    mostrarAviso(`El halcón vuela. ${donde}: lo veréis ${plazo(p.tarifasIntel.mirada.duracionMinutos * 60_000)}.`);
    refrescar();
  });
  alTocar(cuerpo, 'data-espia', async (_x, b) => {
    const plaza = punto!.plaza!;
    if (!await mandar(c, b, 'comprarInformePlaza', { origen: t.origen, asentamientoId: plaza })) return;
    punto = null;
    abrirInforme(plaza);
    c.ir('taberna', 'sabeis');
  });
}
