// La taberna › El local: quién vende qué. El halconero y el espía llevan al mapa; el mercader (la región) y el minero (el estaño) lo cuentan aquí mismo. Su CSS, en `estilos/sitios.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA } from '../dibujos/dibujos';
import type { InformeRegion } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { plazo } from './mercadoComun';
import { cuantos, escapar, letrero } from './piezas';
import { abiertasDe, faltaOro, informesDeRegion, regionDe, tabernaDe, vetasPorContar, type Taberna } from './tabernaLogica';
import { comprar, encargar } from './tabernaMapa';
import { abrirRegion } from './tabernaSabeis';
import { alTocar, candado, mandar, type Pintado } from './ventanaPlaza';

let hablando: 'mercader' | 'minero' | null = null;

function htmlCaja(p: ProyeccionJugador, t: Taberna): string {
  const n = abiertasDe(p, t), tope = Math.max(0, ...p.tarifasIntel.cupoMiradas.porNivelDeTaberna), mas = t.origen.tipo === 'asentamiento' && t.cupo < tope ? ` Con una Taberna de más nivel, hasta ${tope}.` : '';
  return `<div class="st-caja"><span${letrero(t.paga, ['De aquí sale lo que compres.'])} tabindex="0">${dibujoA('r-oro', 30)}<b>${miles(t.oro)}</b></span><span${letrero('Miradas', [`Esta taberna aguanta ${cuantos(t.cupo, 'Mirada')} a la vez.${mas}`])} tabindex="0">${Array.from({ length: t.cupo }, (_, i) => `<i class="st-ojo${i < n ? ' si' : ''}"></i>`).join('')}<small>${n} de ${cuantos(t.cupo, 'Mirada')}</small></span></div>`;
}

function htmlMercader(p: ProyeccionJugador, t: Taberna): string {
  const region = regionDe(t.posicion)!, { oro, caducidadMinutos } = p.tarifasIntel.region;
  const uno = (tipo: InformeRegion['tipo'], dib: string, titulo: string, texto: string): string => {
    const libreEn = informesDeRegion(p).find((x) => x.region === region.id && x.tipo === tipo)?.libreEn ?? 0;
    return `<div>${dibujoA(dib, 64)}<b>${titulo}</b><small>${texto}</small>${comprar(`data-region="${tipo}"`, oro, libreEn > p.instante ? `Ya lo sabéis. Otra vez en ${plazo(libreEn - p.instante)}` : faltaOro(t, oro), 'Preguntar')}</div>`;
  };
  return `<div class="bp-fc">${dibujoA('tb-mercader', 92)}<span><b>«¿Qué quieres saber de ${escapar(region.nombre)}?»</b><small>Nadie se entera de que preguntas. No cuenta nada de ciudades enemigas.</small></span></div><div class="st-dos">${
    uno('plazas', 'ciudad4', 'Las ciudades', 'De quién son, su nivel y dónde están.')}${uno('ordenes', 'mercado', 'Lo que compran y venden', `Las órdenes de sus Mercados. Se ven ${plazo(caducidadMinutos * 60_000)}.`)}</div>`;
}
function htmlMinero(p: ProyeccionJugador, t: Taberna): string {
  const sabido = vetasPorContar(p, t.posicion) === 0, oro = p.tarifasIntel.rumores?.vetasEstano.oro ?? 0;
  return `<div class="bp-fc">${dibujoA('tb-minero', 92)}<span><b>${sabido ? '«Todo el estaño que conozco ya lo sabéis»' : '«Sé dónde hay estaño, y no lo habéis visto»'}</b><small>${sabido ? 'Ya tenéis en el mapa todas las vetas de la región.' : 'Os marca en el mapa todas las vetas de la región, con el terreno de alrededor. Nadie se entera.'}</small></span></div>${sabido ? '' : `<div class="st-uno">${dibujoA('n-estano', 60)}${comprar('data-rumor', oro, faltaOro(t, oro), 'Escucharlo')}</div>`}`;
}

export function htmlTabernaLocal(c: ContextoPlaza): Pintado {
  const p = c.proyeccion, t = tabernaDe(p, c.asentamiento), { mirada, informe, region, rumores } = p.tarifasIntel, camp = t.origen.tipo === 'campamento';
  const gente: [string, string, string, string, boolean][] = [
    ['halconero', 'El halconero', 'Su halcón mira por ti', `desde ${mirada.oroBase}`, true], ['espia', 'El espía', 'Entra en una ciudad y la cuenta', `${informe.oroPorNivel} por nivel`, true],
    ['mercader', 'El mercader', 'Conoce toda la región', String(region.oro), !camp && regionDe(t.posicion) !== null], ['minero', 'El minero', 'Sabe de estaño escondido', String(rumores?.vetasEstano.oro ?? 0), vetasPorContar(p, t.posicion) !== null],
  ];
  const marca = t.compra ? 'button' : 'span', mesas = gente.filter(([, , , , esta]) => esta).map(([id, titulo, texto, oro]) => `<${marca} class="st-mesa"${t.compra ? ` type="button" data-habla="${id}" aria-pressed="${id === hablando}"` : ''}>${dibujoA(`tb-${id}`, 118)}<span class="st-tabla"><b>${titulo}</b><small>${texto}</small><span class="st-oro">${oro}${dibujoA('r-oro', 19)}</span></span></${marca}>`).join('');
  return {
    encima: htmlCaja(p, t), ficha: !t.compra ? '' : hablando === 'mercader' && !camp ? htmlMercader(p, t) : hablando === 'minero' ? htmlMinero(p, t) : '',
    html: `<div class="st-local">${dibujo('sala-taberna')}<div>${mesas}</div></div>${t.compra ? '' : `<p class="st-nota">${candado(30)}Aquí compran el Rey, el Embajador y el Gobernador. Lo que saben lo ves en «Lo que sabéis».</p>`}`,
  };
}

export function cablearTabernaLocal(c: ContextoPlaza): void {
  const { cuerpo, proyeccion: p, asentamiento: a, refrescar } = c, t = tabernaDe(p, a);
  alTocar(cuerpo, 'data-habla', (id) => {
    if (id === 'halconero' || id === 'espia') { encargar(id === 'espia' ? 'informe' : 'mirada'); hablando = null; c.ir('taberna', 'mapa'); return; }
    hablando = hablando === id ? null : id as typeof hablando;
    refrescar();
  });
  alTocar(cuerpo, 'data-ficha-x', () => { hablando = null; refrescar(); });
  alTocar(cuerpo, 'data-region', async (tipo, b) => {
    if (!await mandar(c, b, 'comprarInformeRegion', { asentamientoId: a.id, tipo })) return;
    hablando = null;
    abrirRegion(regionDe(t.posicion)!.id, tipo as InformeRegion['tipo']);
    c.ir('taberna', 'sabeis');
  });
  alTocar(cuerpo, 'data-rumor', async (_x, b) => {
    if (!await mandar(c, b, 'comprarRumor', { origen: t.origen, tipo: 'vetas_estano' })) return;
    hablando = null;
    mostrarAviso('Las vetas de estaño de la región ya están en vuestro mapa.');
    refrescar();
  });
}
