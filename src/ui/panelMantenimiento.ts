// La ventana «Mantenimiento»: cómo está la plaza, lo que se paga cada minuto y de dónde sale la cuenta. Su CSS, en `estilos/ventanas.css`.
import { bloqueDeDatos } from '../apiCliente';
import { columna } from '../dibujos/columna';
import { dibujoA } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE } from '../paletas';
import type { ContextoPlaza } from './ganchos';
import { enumerar } from './informeCombate';
import { ahora, cuentaAtras, duracion, miles, tonoDe } from './juegoVisual';
import { cinta, cuantos, escapar, lacre } from './piezas';
import { flujosDe } from './tipsPlaza';
import { DURA_POCO_MIN, cifra, fila, nombreDeRecurso } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

const ESTADO = { bien: 'Al día', medio: 'Con retrasos', mal: 'En ruina' };
interface Reglas { graciaMinutos?: number; minutosSanosParaRecuperarNivel?: number; oroFijoPorNivel?: Record<string, number[]> }

export function htmlMantenimiento({ asentamiento: a }: ContextoPlaza): { html: string } {
  const pide = Object.entries(a.mantenimiento ?? {}).filter(([, n]) => n > 0), medidor = a.medidorMantenimiento ?? 100, r = bloqueDeDatos<Reglas>('MANTENIMIENTO') ?? {}, t = ahora();
  const finGracia = a.fundadoEn !== undefined && r.graciaMinutos !== undefined ? a.fundadoEn + r.graciaMinutos * 60_000 : 0, ocupada = (a.ocupacionHasta ?? 0) > t, noPaga = ocupada || finGracia > t;
  const cae = a.nivelActual !== undefined && a.nivelActual < a.nivel, racha = a.rachaMantenimientoSano ?? 0, meta = r.minutosSanosParaRecuperarNivel;
  const como = cae ? `<p>La plaza se cae y <b>rinde como nivel ${romano(a.nivelActual!)}</b>.</p>${meta ? `<p>Vuelve a rendir como nivel ${romano(a.nivelActual! + 1)} cuando pague ${meta} minutos seguidos.</p><span class="vp-vara vp-roja" style="--l:${Math.min(100, Math.round((racha / meta) * 100))}%"></span><small>Lleva ${racha} de ${meta}</small>` : ''}`
    : `<p>La plaza está en pie y rinde entera.</p>${a.nivel > 1 ? `<p>Si deja de pagarse, la columna pierde tambores. Vacía, la plaza rinde como nivel ${romano(a.nivel - 1)}.</p>` : '<p>Si deja de pagarse, la columna pierde tambores.</p>'}`;
  const paga = ([x, n]: [string, number]): string => {
    const hay = a.almacen?.[x], cantidad = hay?.cantidad ?? 0, neto = hay ? flujosDe(hay).neto : 0, dura = neto < 0 ? cantidad / -neto : Infinity, falta = cantidad < n && !noPaga;
    const texto = falta ? `Hay ${miles(cantidad)}. Se paga lo que hay y la columna baja.` : `Hay ${miles(cantidad)}. ${neto >= 0 ? 'Entra tanto o más de lo que sale.' : `Al ritmo de ahora se acaba en ${duracion(dura)}.`}`;
    return `<div class="vp-paga">${dibujoA(`r-${x}`, 46)}<span><b>${cifra(n)} de ${escapar(nombreDeRecurso(x))}</b>${texto}</span>${noPaga ? lacre('No se cobra') : falta ? lacre('No llega', 'r') : dura < DURA_POCO_MIN ? lacre('Justo', 'a') : lacre('Llega', 'v')}</div>`;
  };
  const enPie = a.edificios.filter((e) => e.estado === 'activo'), casas = enPie.filter((e) => e.tipo === 'vivienda').length, tramos = (a.recintos ?? []).reduce((n, x) => n + Math.min(x.celdas.length, x.avance + 1), 0);
  const deOro = enPie.map((e) => [e.tipo, r.oroFijoPorNivel?.[e.tipo]?.[(e.nivelInterno ?? 1) - 1] ?? 0] as const).filter(([, n]) => n > 0);
  const cuenta: [string, string][] = [['e-vivienda', cuantos(casas, 'casa')], ['e-fundicion', cuantos(enPie.length - casas, 'edificio')], ...(tramos ? [['muro2', `${cuantos(tramos, 'tramo')} de muralla`] as [string, string]] : []),
    ...(deOro.length ? [['e-palacio', `${enumerar(deOro.map(([tipo]) => EDIFICIO_NOMBRE[tipo] ?? tipo))}: ${cifra(deOro.reduce((s, [, n]) => s + n, 0))} de oro`] as [string, string]] : [])];
  return {
    html: `<div class="vp-pilar"><div class="vp-col">${columna(Math.round(medidor / 10))}</div><div class="vp-estado"><b>${ESTADO[tonoDe(medidor)]}</b><span>${Math.round(medidor)} de 100</span>${como}</div></div>
      ${ocupada ? fila(dibujoA('batalla', 44), 'Bajo ocupación militar', `No paga mantenimiento. Vuelve a pagar en ${cuentaAtras(a.ocupacionHasta)}.`, '', 'vp-aviso') : finGracia > t ? fila(dibujoA('brote', 44), 'Recién fundada', `Aún no paga mantenimiento. Empieza en ${cuentaAtras(finGracia)}.`, '', 'vp-aviso') : ''}
      ${pide.length ? `${cinta('Se paga cada minuto')}${pide.map(paga).join('')}` : ''}
      ${cinta('De dónde sale la cuenta')}<div class="vp-gana vp-cuentas">${cuenta.map(([d, texto]) => `<span>${dibujoA(d, 46)}${escapar(texto)}</span>`).join('')}</div>
      <p class="vp-pista">Cuanto más lejos está una plaza de la capital, más cuesta.${a.capitalDeFaccionId ? ` ${escapar(a.nombre ?? 'Esta plaza')} es la capital y no paga distancia.` : ''}</p>`,
  };
}
