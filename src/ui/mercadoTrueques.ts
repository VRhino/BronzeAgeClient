// Los trueques del Mercado: lo que cada plaza da y recibe, contestar, retirar y proponer uno. Reglas en Comercio_Caravanas §4 del motor. Su CSS, en `estilos/comercio.css`.
import { bloqueDeDatos } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { AcuerdoTrueque, LineaTrueque } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { confirmar } from './dialogo';
import { datosCiudad } from './etiquetaCiudad';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { barra, BIENES, ciudad, colorDePlaza, decimal, nombreDeBien, nombreDePlaza, plazasPorCercania, plazo, precioBase, tratoCon, vasija, volver } from './mercadoComun';
import { acto, cinta, escapar, lacre, letrero } from './piezas';
import { cablearReglas, htmlRegla, vivo, type Regla } from './regla';
import { alTocar, cuantoHay, mandar, nada, reloj, type Pintado } from './ventanaPlaza';

const POR_LADO = 3, CIUDADES_CERCA = 12;
type Lado = 'da' | 'pide';

let abierto: string | null = null;
let borrador: { con: string | null; lado: Lado; elegido: string | null; da: Record<string, number>; pide: Record<string, number>; todas: boolean } | null = null;

const suma = (l: LineaTrueque[], campo: 'cantidadTotal' | 'cantidadEntregada'): number => l.reduce((t, x) => t + Math.min(x[campo], x.cantidadTotal), 0);
const entregado = (l: LineaTrueque[]): number => suma(l, 'cantidadEntregada') / (suma(l, 'cantidadTotal') || 1);
const mios = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): AcuerdoTrueque[] => p.acuerdos.filter((x) => x.asentamientoAId === a.id || x.asentamientoBId === a.id);
const recibido = (x: AcuerdoTrueque, c: ContextoPlaza): boolean => x.asentamientoBId === c.asentamiento.id;
const teToca = (x: AcuerdoTrueque, c: ContextoPlaza): boolean => x.estado === 'propuesto' && recibido(x, c);
export const truequePorContestar = (c: ContextoPlaza): boolean => c.resideAqui && mios(c).some((x) => teToca(x, c));
/** Lo que da esta plaza y lo que da la otra. */
const lados = (x: AcuerdoTrueque, c: ContextoPlaza): { otra: string; da: LineaTrueque[]; recibe: LineaTrueque[] } =>
  recibido(x, c) ? { otra: x.asentamientoAId, da: x.lineasB, recibe: x.lineasA } : { otra: x.asentamientoBId, da: x.lineasA, recibe: x.lineasB };

const sello = (x: AcuerdoTrueque, c: ContextoPlaza): string => {
  if (x.estado === 'propuesto') return teToca(x, c) ? lacre('Te toca', 'a') : lacre('Espera');
  const [texto, tono] = { activo: ['En curso', 'v'], cumplido: ['Cumplido', 'v'], expirado: ['Vencido', 'r'], rechazado: ['Dijo no', 'r'], retirado: ['Retirado', ''] }[x.estado] as [string, '' | 'v' | 'r'];
  return lacre(texto, tono);
};
const medallon = (l: LineaTrueque, alto: number): string => {
  const parte = Math.min(1, l.cantidadEntregada / l.cantidadTotal);
  return `<span class="me-med${parte >= 1 ? ' ya' : ''}" style="--l:${Math.round(parte * 100)}%"${letrero(nombreDeBien(l.recurso), l.cantidadEntregada ? [`Van ${miles(l.cantidadEntregada)} de ${miles(l.cantidadTotal)}.`] : [])} tabindex="0"><i>${dibujoA(`r-${l.recurso}`, alto)}</i><b>${miles(l.cantidadTotal)}</b></span>`;
};
const CRUCE = '<svg class="me-cruce" viewBox="0 0 44 40" aria-hidden="true"><path d="M2 9H28V2L42 13L28 24V17H2Z" fill="#a8602c" stroke="#3d1a0c" stroke-width="2"/><path d="M42 27H16V20L2 31L16 39V35H42Z" fill="#5d8a35" stroke="#3d1a0c" stroke-width="2"/></svg>';
const lado = (c: ContextoPlaza, plaza: string, l: LineaTrueque[], grande = false): string =>
  `<span class="me-lado"><small>${ciudad(c.proyeccion, plaza, grande ? 46 : 30)}<em>${nombreDePlaza(c.proyeccion, plaza)}</em></small><span class="me-meds">${l.map((x) => medallon(x, grande ? 38 : 27)).join('')}</span></span>`;

function htmlFila(x: AcuerdoTrueque, c: ContextoPlaza, cerrado: boolean): string {
  const { otra, da, recibe } = lados(x, c), queda = plazo(x.expiraEn - c.proyeccion.instante);
  const cuando = x.estado === 'activo' ? `Le quedan ${queda}` : x.estado === 'propuesto' ? `${teToca(x, c) ? 'Tienes' : 'Tienen'} ${queda} para contestar` : `Se propuso hace ${plazo(c.proyeccion.instante - x.creadoEn)}`;
  return `<button type="button" class="me-pac${teToca(x, c) ? ' toca' : ''}${cerrado ? ' viejo' : ''}" data-pacto="${escapar(x.id)}" aria-pressed="${abierto === x.id}">${lado(c, c.asentamiento.id, da)}<span class="me-medio">${CRUCE}${sello(x, c)}</span>${lado(c, otra, recibe)}<em class="me-pl">${cuando}</em></button>`;
}

/** Lo que gana y pierde la reputación de cada Facción: solo entre Facciones distintas. */
function htmlFama(x: AcuerdoTrueque, c: ContextoPlaza, otra: string, recibe: LineaTrueque[], da: LineaTrueque[]): string {
  const r = bloqueDeDatos<{ bonusTruequeCumplido?: number; penalizacionTruequeIncumplido?: number }>('REPUTACION'), p = c.proyeccion;
  if (!r || datosCiudad(p, otra).faccionId === p.faccionId || !(x.estado === 'activo' || x.estado === 'cumplido' || x.estado === 'expirado' || teToca(x, c))) return '';
  const gana = `<b class="vp-sube">+${r.bonusTruequeCumplido ?? 0}</b>`, falta = r.penalizacionTruequeIncumplido ?? 0;
  const pierde = (plaza: string, l: LineaTrueque[]): string => { const n = Math.round(-falta * (1 - entregado(l))); return n ? `<span>${ciudad(p, plaza, 32)}<b class="vp-baja">−${n}</b>para ${nombreDePlaza(p, plaza)}</span>` : ''; };
  // un trueque sin aceptar también vence, y ese no quita nada: solo se cuenta cuando se llegó a entregar algo
  const lineas = x.estado === 'expirado' ? (entregado(da) || entregado(recibe) ? pierde(c.asentamiento.id, da) + pierde(otra, recibe) : '')
    : `<span>${dibujoA('corona', 28)}${gana}${x.estado === 'cumplido' ? 'para las dos' : 'si se cumple'}</span>${x.estado === 'cumplido' ? '' : `<span>${dibujoA('calavera', 28)}<b class="vp-baja">−${-falta}</b>si no llega nada</span>`}`;
  return lineas && `<div class="me-fama"${letrero('La reputación de tu Facción', ['Quien no cumple pierde según lo que le faltó por entregar.'])} tabindex="0">${lineas}</div>`;
}

function htmlPacto(x: AcuerdoTrueque, c: ContextoPlaza): string {
  const p = c.proyeccion, { otra, da, recibe } = lados(x, c), nombre = nombreDePlaza(p, otra), queda = reloj(plazo(x.expiraEn - p.instante)), propuesto = x.estado === 'propuesto';
  const dice = { propuesto: `${queda} para contestar. Después empieza el plazo para cumplirlo.`, activo: `${queda} para acabarlo. Lo llevan solas las caravanas libres.`, cumplido: 'Los dos cumplieron.', expirado: 'Se acabó el plazo.', rechazado: `${teToca({ ...x, estado: 'propuesto' }, c) ? 'Tu plaza' : nombre} no quiso.`, retirado: 'Se retiró antes de que contestaran.' }[x.estado];
  const botones = teToca(x, c) && c.resideAqui ? acto('Rechazar', `data-rechazar="${escapar(x.id)}"`, { clase: 'peligroso' }) + acto('Aceptar', `data-aceptar="${escapar(x.id)}"`, { id: 'contrato', clase: 'fuerte' })
    : propuesto && x.propuestoPor === p.heroeId ? acto('Retirar la propuesta', `data-retirar="${escapar(x.id)}"`, { clase: 'peligroso' }) : '';
  return `<div class="me-perg me-pacto"><h3>${propuesto ? (recibido(x, c) ? `Lo propone ${nombre}` : `Propuesto a ${nombre}`) : `Trueque con ${nombre}`}</h3><div class="me-dosl">${lado(c, c.asentamiento.id, da, true)}${CRUCE}${lado(c, otra, recibe, true)}</div>
    ${propuesto || x.estado === 'rechazado' || x.estado === 'retirado' ? '' : `<div class="me-dosb">${([['Entregado', da], ['Recibido', recibe]] as const).map(([t, l]) => `<span>${t}${barra(entregado(l), entregado(l) >= 1 ? '' : 'oro')}</span>`).join('')}</div>`}
    <p>${dice}</p>${htmlFama(x, c, otra, recibe, da)}<span class="me-sello">${sello(x, c)}</span></div>
    ${botones ? `<div class="bp-lin">${botones}</div>` : propuesto && !recibido(x, c) ? '<p class="vp-pista">Solo la retira quien la propuso.</p>' : ''}`;
}

function reglas(c: ContextoPlaza): Record<string, Regla | undefined> {
  const b = borrador, r = b?.elegido;
  if (!b || !r || !(r in b[b.lado])) return {};
  return { trueque: { vale: b[b.lado][r]!, min: 1, max: b.lado === 'da' ? Math.max(1, Math.floor(cuantoHay(c.asentamiento, r))) : 2000, hasta: 1_000_000, poner: (n) => { b[b.lado][r] = n; } } };
}
const pega = (): string => { const b = borrador!; return !b.con ? 'Elige con quién' : !Object.keys(b.da).length ? 'Falta lo que das' : !Object.keys(b.pide).length ? 'Falta lo que pides' : ''; };

function htmlProponer(c: ContextoPlaza): Pintado {
  const b = borrador!, p = c.proyeccion, a = c.asentamiento, cerca = plazasPorCercania(p, a), da = b.lado === 'da', puesto = b[b.lado], regla = reglas(c).trueque, falta = pega();
  const vistas = b.todas ? cerca : cerca.filter((x, i) => i < CIUDADES_CERCA || x.id === b.con), hay = (r: string): number => Math.floor(cuantoHay(a, r));
  const bandeja = (l: Lado, titulo: string): string => `<button type="button" class="me-band${l === 'da' ? '' : ' pide'}" data-lado="${l}" aria-pressed="${b.lado === l}"><b>${titulo}</b>${vivo(`band-${l}`, `<span class="me-meds">${Object.entries(b[l]).map(([recurso, n]) => medallon({ recurso, cantidadTotal: n, cantidadEntregada: 0 }, 27)).join('') || '<em>Vacío</em>'}</span>`)}</button>`;
  return {
    encima: volver('Los trueques', 'data-dejar'),
    html: `${cinta('Con quién')}<div class="me-cius${b.todas ? ' todas' : ''}">${vistas.map(({ id }) => `<button type="button" class="me-ciu" data-con="${escapar(id)}" aria-pressed="${b.con === id}">${ciudad(p, id, 50)}<b>${nombreDePlaza(p, id)}</b><small style="--fa:${colorDePlaza(p, id)}">${tratoCon(p, id)}</small></button>`).join('')}</div>
      ${cerca.length > CIUDADES_CERCA ? `<div class="vp-linea2"><button type="button" class="vp-liso" data-todas>${b.todas ? 'Ver solo las cercanas' : `Ver las ${miles(cerca.length)} que conoces`}</button></div>` : ''}
      ${b.con ? `<div class="me-bands">${bandeja('da', 'Das')}${CRUCE}${bandeja('pide', 'Pides')}</div>
        ${regla ? `<div class="me-elige"><b>${escapar(nombreDeBien(b.elegido!))}</b>${htmlRegla('trueque', dibujoA(`r-${b.elegido}`, 28), 'Cuánto', regla)}<button type="button" class="vp-liso" data-quitar>Quitarlo</button></div>` : ''}
        ${cinta(da ? 'Lo que hay en el almacén' : `Lo que pides a ${datosCiudad(p, b.con).nombre}`)}<div class="vp-estante">${BIENES.filter((r) => !da || hay(r) >= 1).map((r) => { const base = precioBase(r); return vasija(r, `data-poner="${r}"`, da ? miles(hay(r)) : '', da ? hay(r) / (a.almacen?.[r]?.capacidad || 1) : 0, base ? [`Lo normal son ${decimal(base)} de oro cada una.`] : [], { elegida: r in puesto, apagada: !(r in puesto) && Object.keys(puesto).length >= POR_LADO }); }).join('')}</div><p class="vp-pista">Hasta tres cosas por lado.</p>` : ''}`,
    pie: `<div class="losa-pie">${falta ? `<p class="me-pega">${falta}</p>` : ''}${acto('Sellar y enviar', 'data-proponer', { id: 'contrato', clase: 'fuerte', apagado: Boolean(falta) })}</div>`,
  };
}

export function htmlTrueques(c: ContextoPlaza): Pintado {
  if (borrador && c.resideAqui) return htmlProponer(c);
  const todos = mios(c), vivos = todos.filter((x) => x.estado === 'propuesto' || x.estado === 'activo').sort((x, y) => Number(teToca(y, c)) - Number(teToca(x, c))), cerrados = todos.filter((x) => !vivos.includes(x));
  const porContestar = c.resideAqui ? vivos.filter((x) => teToca(x, c)).length : 0, x = todos.find((y) => y.id === abierto);
  return {
    html: `${c.resideAqui && plazasPorCercania(c.proyeccion, c.asentamiento).length ? `<div class="vp-linea2"><button type="button" class="vp-liso me-ancho" data-nuevo>${dibujoA('contrato', 34)}<b>Proponer un trueque</b></button></div>` : ''}
      ${vivos.length ? `${cinta(porContestar ? `En pie, ${porContestar === 1 ? 'uno espera' : `${porContestar} esperan`} tu respuesta` : 'En pie')}<div class="me-pacs">${vivos.map((y) => htmlFila(y, c, false)).join('')}</div>` : nada('contrato', 'Ningún trueque en pie', c.resideAqui ? 'Cambia lo que te sobra por lo que te falta.' : 'Aquí se verán los de la plaza.')}
      ${cerrados.length ? `${cinta('Cerrados')}<div class="me-pacs">${cerrados.map((y) => htmlFila(y, c, true)).join('')}</div>` : ''}`,
    ficha: x && htmlPacto(x, c),
  };
}

export function cablearTrueques(c: ContextoPlaza): void {
  const { cuerpo, refrescar } = c;
  const pinta = (hacer: (valor: string) => void) => (valor: string): void => { hacer(valor); refrescar(); };
  const cierra = async (b: HTMLElement, tipo: string, acuerdoId: string): Promise<boolean> => { const bien = await mandar(c, b, tipo, { acuerdoId }); if (bien) { abierto = null; refrescar(); } return bien; };
  alTocar(cuerpo, 'data-pacto', pinta((id) => { abierto = abierto === id ? null : id; }));
  alTocar(cuerpo, 'data-ficha-x', pinta(() => { abierto = null; }));
  alTocar(cuerpo, 'data-aceptar', async (id, b) => { if (await cierra(b, 'aceptarTrueque', id)) mostrarAviso('Trueque cerrado: lo llevan solas las caravanas libres.'); });
  alTocar(cuerpo, 'data-rechazar', async (id, b) => { if (await confirmar('No tiene castigo.', { titulo: '¿Decir que no?', aceptar: 'Rechazar', peligro: true })) await cierra(b, 'rechazarTrueque', id); });
  alTocar(cuerpo, 'data-retirar', async (id, b) => { if (await confirmar('No tiene castigo.', { titulo: '¿Retirar la propuesta?', aceptar: 'Retirarla', peligro: true })) await cierra(b, 'retirarTrueque', id); });
  alTocar(cuerpo, 'data-nuevo', pinta(() => { abierto = null; borrador = { con: null, lado: 'da', elegido: null, da: {}, pide: {}, todas: false }; }));
  alTocar(cuerpo, 'data-dejar', pinta(() => { borrador = null; }));
  alTocar(cuerpo, 'data-todas', pinta(() => { borrador!.todas = !borrador!.todas; }));
  alTocar(cuerpo, 'data-con', pinta((id) => { borrador!.con = id; }));
  alTocar(cuerpo, 'data-lado', pinta((l) => { borrador!.lado = l as Lado; borrador!.elegido = Object.keys(borrador![l as Lado])[0] ?? null; }));
  alTocar(cuerpo, 'data-poner', pinta((r) => { const b = borrador!, l = b[b.lado]; l[r] ??= b.lado === 'da' ? Math.min(100, Math.floor(cuantoHay(c.asentamiento, r))) : 100; b.elegido = r; }));
  alTocar(cuerpo, 'data-quitar', pinta(() => { const b = borrador!; delete b[b.lado][b.elegido!]; b.elegido = Object.keys(b[b.lado])[0] ?? null; }));
  cablearReglas(cuerpo, () => reglas(c), () => htmlTrueques(c).html, refrescar);
  alTocar(cuerpo, 'data-proponer', async (_v, boton) => {
    const b = borrador!, lineas = (l: Lado) => Object.entries(b[l]).map(([recurso, cantidad]) => ({ recurso, cantidad }));
    if (!await mandar(c, boton, 'proponerTrueque', { asentamientoAId: c.asentamiento.id, lineasA: lineas('da'), asentamientoBId: b.con, lineasB: lineas('pide') })) return;
    mostrarAviso(`Propuesta enviada a ${datosCiudad(c.proyeccion, b.con!).nombre}.`);
    borrador = null;
    refrescar();
  });
}
