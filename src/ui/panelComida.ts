// La ventana «La comida»: la mesa (qué se come, cuánto dura y cómo está la gente) y las raciones. Su CSS, en `estilos/ventanas.css`.
import { bloqueDeDatos } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import { bienesDeConsumo, pausaConsumo } from './consumoPausado';
import type { ContextoPlaza } from './ganchos';
import { duracion, miles } from './juegoVisual';
import { textoEnTiempoReal } from './estadoCliente';
import { acto, cinta, escapar, lacre, letrero } from './piezas';
import { COLOR_ESTADO, coberturaDeMortalidad, coma, htmlCuenco, NOMBRE_POLITICA, NOMBRE_TRAMO, ordenPoliticas, reglasEstado, reglasPoliticas, svgCuenco } from './raciones';
import { alTocar, candado, cifra, cuantoHay, DURA_POCO_MIN, efecto, fila, mandar } from './ventanaPlaza';

const CORTO: Record<string, string> = { bien: 'Bien', leve: 'Leve', moderada: 'Falta', grave: 'Hambre', hambruna: 'Hambruna' };
const COLOR_DE_SALUD = ['bien', 'leve', 'moderada', 'grave', 'hambruna'].map((x) => COLOR_ESTADO[x]!);
const porCien = (f: number): string => `−${Math.round((1 - f) * 100)} %`;

/** Una regla de tramos de color, de peor a mejor, con la aguja en `parte` (0 a 1); vivo, el tramo donde se está. */
const regla = (tramos: [ancho: number, nombre: string, color: string, aqui: boolean][], parte: number): string =>
  `<div class="vp-regla" aria-hidden="true"><div>${tramos.map(([ancho, nombre, color, aqui]) => `<i${aqui ? ' class="es"' : ''} style="flex:${ancho};background:${color}">${nombre}</i>`).join('')}</div><u style="left:calc(14px + (100% - 28px) * ${Math.max(0, Math.min(0.98, parte)).toFixed(3)})"></u></div>`;

function htmlSalud({ asentamiento: a }: ContextoPlaza): string {
  const x = a.comida!, bandas = reglasEstado().bandasNutricion ?? [], aqui = bandas.findIndex((b) => b.nutricionDesde === x.tramoDesde), va = reglasEstado().estados?.find((e) => e.id === x.estado)?.nutricionPorMinuto ?? 0;
  if (typeof a.nutricionPoblacion !== 'number' || aqui < 0) return '';
  const recorta = [x.talleres < 1 ? `Los talleres dan ${porCien(x.talleres)}.` : '', x.recaudacion < 1 ? `Los impuestos, ${porCien(x.recaudacion)}${x.politica === 'austeridad' ? ', con lo que quita la Austeridad' : ''}.` : ''].filter(Boolean).join(' ') || 'Trabaja y paga entero.';
  return `${cinta('Salud de la gente')}${regla(bandas.map((b, i): [number, string, string, boolean] => [(bandas[i - 1]?.nutricionDesde ?? 100) - b.nutricionDesde, NOMBRE_TRAMO[i] ?? '', COLOR_DE_SALUD[i]!, i === aqui]).reverse(), a.nutricionPoblacion / 100)}
    <p class="vp-pista"><b>${NOMBRE_TRAMO[aqui] ?? ''}: ${Math.round(a.nutricionPoblacion)} de 100.</b> ${recorta}${va < 0 ? ' Baja un poco cada minuto.' : va > 0 && a.nutricionPoblacion < 100 ? ' Va subiendo.' : ''}${x.enRecuperacion ? ` Nadie crece hasta que llegue a ${Math.round(x.umbralRecuperacion)}.` : ''}</p>`;
}

export function htmlMesa(c: ContextoPlaza): { html: string } {
  const { proyeccion: p, asentamiento: a } = c, x = a.comida, estados = reglasEstado().estados ?? [], tope = reglasEstado().coberturaInstantaneaMaxima ?? 1.1;
  if (!x) return { html: '' };
  const manda = pausaConsumo(p, a), de100 = Math.round(x.coberturaMedia * 100), ultimo = Math.round(x.coberturaInstantanea * 100), basicos = bloqueDeDatos<{ bienes?: Record<string, { categoria: string }> }>('BIENES_DE_CONSUMO')?.bienes ?? {};
  const plato = (r: string): string => {
    const hay = cuantoHay(a, r), come = (a.comidaPoblacion?.[r] ?? 0) + (a.comidaGuarnicion?.[r] ?? 0), guardado = a.consumoPausado?.includes(r), nombre = RECURSO_NOMBRE[r] ?? r;
    // shortcut: «dura» es lo que hay entre lo que se come ahora, sin lo que entra; mejorar cuando el motor mande la autonomía de cada alimento
    const dura = come > 0 ? `Dura ${duracion(hay / come)}` : 'No se come', pie = guardado ? (hay < 1 ? 'Guardado, no hay' : 'Guardado') : hay < 1 ? 'No hay' : come > 0 && hay / come < DURA_POCO_MIN ? `<em class="vp-mal">${dura}</em>` : dura;
    const detalle = [guardado ? `Nadie lo come: se guarda. ${hay < 1 ? 'Ahora no hay.' : `Hay ${miles(hay)}.`}` : hay < 1 ? 'No hay en el almacén.' : `Hay ${miles(hay)}.${come > 0 ? ` Se comen ${cifra(come)} por minuto.` : ''}`, ...(manda ? [guardado ? 'Toca para volver a servirlo.' : 'Toca para guardarlo.'] : [])];
    return `<button type="button" class="vp-sitio${hay < 1 ? ' vp-nohay' : ''}${guardado ? ' vp-guarda' : ''}" data-plato="${escapar(r)}" aria-pressed="${!guardado}"${manda ? '' : ' disabled'}${letrero(nombre, detalle)}><span class="vp-plato">${dibujoA(`r-${r}`, 40)}${guardado ? `<i>${candado(20)}</i>` : ''}</span><b>${escapar(nombre)}</b><small>${pie}</small></button>`;
  };
  const mesa = (basico: boolean): string => `<div class="vp-tabla">${bienesDeConsumo().filter((r) => (basicos[r]?.categoria === 'basico') === basico).map(plato).join('')}</div>`;
  const soldados = (a.guarnicion ?? []).reduce((t, s) => t + s.cantidad, 0), comen = Object.values(a.comidaGuarnicion ?? {}).reduce((t, n) => t + n, 0);
  return {
    html: `<div class="vp-mesa"><span class="vp-cuenco">${htmlCuenco(x, 'mesa')}</span><span class="vp-come"><b>${de100 > 100 ? 'Comen de sobra' : `${de100} de cada 100`}</b>${de100 > 100 ? `Un ${de100 - 100} % más de lo que necesitan.` : 'comen lo que necesitan.'}${Math.abs(ultimo - de100) > 4 ? ` En el último minuto, ${ultimo}.` : ''} La mesa cunde ×${cifra(a.saciedad ?? 1)}.${x.mortalidad ? ` <em class="vp-mal">Muere gente de hambre hasta que coman ${Math.round(coberturaDeMortalidad() * 100)} de cada 100.</em>` : ''}</span></div>
      ${regla(estados.map((e, i): [number, string, string, boolean] => [((estados[i - 1]?.coberturaDesde ?? tope) - e.coberturaDesde) * 100, CORTO[e.id] ?? e.id, COLOR_ESTADO[e.id]!, e.id === x.estado]).reverse(), x.coberturaMedia / tope)}
      ${cinta('El grueso de la comida')}${mesa(true)}${cinta('Acompaña y llena más')}${mesa(false)}
      <p class="vp-pista">${manda ? 'Toca un plato para guardarlo: dejan de comerlo y lo que hay se queda para vender. ' : ''}Cuanto más variada es la mesa, menos comida hace falta.</p>
      ${htmlSalud(c)}
      ${soldados ? fila(dibujoA('defensa', 46), 'La guarnición come después', `${miles(soldados)} soldados${comen > 0 ? `, ${cifra(comen)} por minuto. Solo del grueso de la comida.` : '. No le llega nada: si sigue así, desertan.'}`, comen > 0 ? lacre('Come', 'v') : lacre('Con hambre', 'r')) : ''}`,
  };
}

export function cablearMesa(c: ContextoPlaza): void {
  alTocar(c.cuerpo, 'data-plato', (recurso, b) => void mandar(c, b, 'pausarConsumo', { asentamientoId: c.asentamiento.id, recurso, pausado: b.getAttribute('aria-pressed') === 'true' }));
}

/** La ración que se va a poner, sin confirmar. */
let pidiendo = '';

/** Lo que trae una ración si la comida llega. */
function efectosDe(id: string): string {
  const bonanza = reglasPoliticas().bonanza, politica = reglasPoliticas().politicas?.[id], estado = politica && reglasEstado().estados?.find((e) => politica.racion >= e.coberturaDesde - (reglasEstado().toleranciaCobertura ?? 0));
  if (!politica || !estado) return '';
  const { factorCrecimiento: crece, nutricionPorMinuto: salud } = estado;
  return [politica.racion < 1 ? efecto(true, `Se gasta un ${Math.round((1 - politica.racion) * 100)} % menos`) : '', id === 'bonanza' && bonanza ? efecto(true, `La gente crece ×${coma(bonanza.factorCrecimiento)} si sobra comida`) : efecto(crece >= 1, crece >= 1 ? 'La gente crece' : crece > 0 ? `La gente crece ×${cifra(crece)}` : 'La gente no crece'),
    salud > 0 ? efecto(true, 'La salud sube') : salud < 0 ? efecto(false, 'La salud baja') : '', politica.factorRecaudacion < 1 ? efecto(false, `Impuestos ${porCien(politica.factorRecaudacion)}`) : ''].join('');
}

export function htmlRaciones(c: ContextoPlaza): { html: string; pie?: string } {
  const { proyeccion: p, asentamiento: a } = c, x = a.comida;
  if (!x) return { html: '' };
  const manda = pausaConsumo(p, a), falta = Math.max(0, (x.libreDesde ?? 0) - p.instante), elige = manda && !falta, espera = textoEnTiempoReal((reglasPoliticas().enfriamientoMinutos ?? 0) * 60_000);
  if (!elige || pidiendo === x.politica) pidiendo = '';
  const racion = (id: string): number => reglasPoliticas().politicas?.[id]?.racion ?? 1, estadoCon = (n: number): string => reglasEstado().estados?.find((e) => n >= e.coberturaDesde - 0.001)?.id ?? 'bien';
  const carta = (id: string): string => `<button type="button" class="vp-edif" data-racion="${id}" aria-pressed="${id === (pidiendo || x.politica)}"${elige && id !== x.politica ? '' : ' disabled'}><span class="vp-ollas">${svgCuenco(racion(id), estadoCon(racion(id)), id)}</span><b>${NOMBRE_POLITICA[id] ?? id}</b><strong>${Math.round(racion(id) * 100)} de cada 100</strong><span class="vp-efs">${efectosDe(id)}</span>${id === x.politica ? '<i class="vp-hoy">Ahora</i>' : ''}</button>`;
  return {
    html: `${x.coberturaMedia < racion(x.politica) - 0.05 ? fila(dibujoA('hambre', 44), `Ahora solo hay para ${Math.round(x.coberturaMedia * 100)} de cada 100`, 'Subir la ración no trae más comida.', '', 'vp-aviso') : ''}
      <div class="vp-racs">${(manda ? ordenPoliticas() : [x.politica]).map(carta).join('')}</div>
      <p class="vp-pista">${!manda ? 'Las eligen el Gobernador y el Tesorero, si viven aquí y están dentro.' : falta ? `Es lo que se sirve a cada uno. Se puede volver a cambiar en ${textoEnTiempoReal(falta)}.` : `Es lo que se sirve a cada uno. Después de cambiarla hay que esperar ${espera} para volver a hacerlo.`}</p>`,
    pie: pidiendo ? `<div class="losa-pie">${acto(`Poner ${NOMBRE_POLITICA[pidiendo] ?? pidiendo}`, 'data-racion-si', { id: 'hambre', clase: 'fuerte' })}${acto('Volver', 'data-racion-no')}</div><p class="losa-motivo">No se podrá cambiar en ${espera}.</p>` : undefined,
  };
}

export function cablearRaciones(c: ContextoPlaza): void {
  alTocar(c.cuerpo, 'data-racion', (id) => { pidiendo = id; c.refrescar(); });
  alTocar(c.cuerpo, 'data-racion-no', () => { pidiendo = ''; c.refrescar(); });
  alTocar(c.cuerpo, 'data-racion-si', async (_v, b) => { if (await mandar(c, b, 'elegirPoliticaAlimentaria', { asentamientoId: c.asentamiento.id, politica: pidiendo })) { pidiendo = ''; c.refrescar(); } });
}
