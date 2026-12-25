// La ventana de un héroe ajeno (el ojo de su fila en la carta de la columna). De lejos se ve lo que pinta el mapa: su clase, su equipo y qué tropa lleva. Su nivel, si está herido, su ficha de
// mercenario y cuántos hombres lleva cada escuadra y de qué nivel solo los trae un informe tuyo vigente de su columna (`inspeccionar`, a `radioInspeccion`, y el otro se entera; contrato 0.70.0).
// Abrirla no manda nada; «Mirar de cerca» manda la inspección.
import type { ProyeccionJugador } from '../apiCliente';
import { unidadesDeTropa } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { svgSigilo } from '../sigilo/sigilo';
import { faccionColor } from '../paletas';
import type { EjercitoAvistado, HeroeInspeccionado, SlotEquipo } from '../tiposDominio';
import type { VentanaPuerta } from './accionesPuerta';
import { mostrar as mostrarAviso } from './avisos';
import { barra, cabezaDeCosa, cifrasDeCosa, cosa } from './casillaObjeto';
import { nombreDeClase } from './clasesHeroe';
import { nombreDeTropa } from './ejercitos';
import { textoEnTiempoReal } from './estadoCliente';
import type { ContextoFicha } from './ganchos';
import { deCerca, estados, informeDe, nombreDeFaccion, deColumna } from './interaccionAjena';
import { medallasDe, rangoDe } from './mercenarios';
import { HUECOS } from './objetosHeroe';
import { acto, cinta, cuantos, escapar, tropa } from './piezas';
import { alTocar, fila, persona } from './ventanaPlaza';

/** Un nivel en números romanos (I, II … X, XIV…). */
export function romano(n: number): string {
  const tabla: [number, string][] = [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let resto = Math.max(0, Math.floor(n));
  return tabla.reduce((s, [v, r]) => { while (resto >= v) { s += r; resto -= v; } return s; }, '');
}

/** El informe vigente de tu héroe sobre esa columna: sin él no se saben nivel, heridas, ficha de mercenario ni cantidades. */
export const vistoDeCerca = (p: ProyeccionJugador, columnaId: string) => informeDe(p, 'ejercito', columnaId);

/** Minutos de herida que le quedan (0 si no está herido o no se sabe). */
export const minutosHerido = (p: ProyeccionJugador, x: HeroeInspeccionado | undefined): number =>
  x?.heridoHasta !== undefined && x.heridoHasta > p.instante ? Math.ceil((x.heridoHasta - p.instante) / 60_000) : 0;

/** La pieza que se mira en la ficha, por héroe: la que se tocó o, si no, la primera que lleva puesta. */
const elegidas = new Map<string, SlotEquipo>();

const CONTRATO: Record<string, string> = { sequito: 'En el Séquito de otro héroe', permanente: 'Mercenario permanente', temporal: 'Mercenario por un tiempo' };

function html(p: ProyeccionJugador, columna: EjercitoAvistado, heroeId: string): string {
  const h = p.heroesVisibles.find((x) => x.heroeId === heroeId)!, visto = deCerca(p, columna.id, heroeId), herido = minutosHerido(p, visto), f = visto?.fichaMercenario;
  const faccion = columna.faccionId ? p.facciones.find((x) => x.id === columna.faccionId) ?? p.directorioFacciones?.find((x) => x.id === columna.faccionId) : undefined;
  const elegida = elegidas.get(heroeId) ?? HUECOS.find(([k]) => h.equipamiento?.[k])?.[0], pieza = elegida && h.equipamiento?.[elegida];
  const equipo = HUECOS.map(([hueco, nombre]) => {
    const x = h.equipamiento?.[hueco];
    return x ? cosa({ itemDefinitionId: x }, { atributos: `data-ha-pieza="${hueco}" aria-pressed="${hueco === elegida}"`, alto: 46, clase: `bp-${hueco}`, detalle: nombre }) : `<span class="bp-cosa bp-vac bp-${hueco}">${nombre}</span>`;
  }).join('');
  // con informe, las escuadras de cuando se miró (con cantidad y nivel); sin él, solo qué tropa lleva
  const escuadras = visto ? visto.escuadras : h.escuadrasQueLleva, lleva = (s: { tropaId: string; cantidad: number; nivel: number }): string => {
    const tope = Math.max(s.cantidad, unidadesDeTropa(s.tropaId) ?? s.cantidad);
    return fila(tropa(s.tropaId, 46), nombreDeTropa(s.tropaId), visto ? `${s.cantidad} de ${cuantos(tope, 'hombre')}, nivel ${s.nivel}${barra(s.cantidad / (tope || 1))}` : '');
  };
  return `<div${faccion ? ` style="--faccion:${faccionColor(faccion.id, p.facciones)}"` : ''}>${fila(faccion ? svgSigilo(faccion.sigilo, 46) : dibujoA('columna', 46), columna.faccionId ? `De ${nombreDeFaccion(p, columna.faccionId)}` : 'Sin Facción',
    `${escapar(nombreDeClase(h.classDefinitionId))}${visto ? `, nivel ${visto.nivel}` : ''}${herido ? `. <strong>Herido, ${herido} min</strong>` : ''}`)}
    ${visto && (visto.contratado || f) ? fila(dibujoA('moneda', 34), visto.contratado ? CONTRATO[visto.contratado] ?? 'Mercenario' : 'Mercenario sin contrato', f ? `${escapar(rangoDe(f.rangoId))}, ${f.renombre} de renombre` : '', '', 'vp-raso') + (f ? medallasDe(f) : '') : ''}
    ${cinta('Su tropa')}${escuadras.map(lleva).join('') || '<p class="vp-pista">No lleva tropa en su columna.</p>'}
    ${cinta('Su equipo')}
    <div class="bp-mun st-ajeno"><div class="bp-luz">${persona(p, heroeId, 150)}</div>${equipo}</div>
    ${pieza ? cabezaDeCosa({ itemDefinitionId: pieza }) + cifrasDeCosa({ itemDefinitionId: pieza }) : ''}</div>`;
}

function pie(p: ProyeccionJugador, columna: EjercitoAvistado, nombre: string): string {
  const informe = vistoDeCerca(p, columna.id), { motivo } = estados(p, deColumna(p, columna)).find((a) => a.accion === 'inspeccionar')!;
  return `<p class="vp-pista">${informe ? `Visto de cerca hace ${textoEnTiempoReal(p.instante - informe.vistoEn)}: vale ${textoEnTiempoReal(informe.expiraEn - p.instante)} más.` : 'Mirando de cerca sabrás su nivel, si está herido, cuántos hombres lleva y si es mercenario.'} ${escapar(motivo ?? `${nombre} recibirá un aviso.`)}</p>
    <div class="losa-pie">${acto(informe ? 'Volver a mirar' : 'Mirar de cerca', 'data-ha-mirar', { id: 'ojo', clase: informe ? '' : 'fuerte', apagado: Boolean(motivo) })}</div>`;
}

/** La ventana del héroe `heroeId` de la columna ajena `columna`. */
export function ventanaDeHeroeAjeno(p: ProyeccionJugador, columna: EjercitoAvistado, heroeId: string, c: ContextoFicha): VentanaPuerta {
  const nombre = p.heroesVisibles.find((x) => x.heroeId === heroeId)?.displayName ?? 'Héroe';
  return {
    titulo: nombre, icono: 'ojo', html: html(p, columna, heroeId), pie: pie(p, columna, nombre),
    cablear: (cuerpo) => {
      alTocar(cuerpo, 'data-ha-pieza', (hueco) => { elegidas.set(heroeId, hueco as SlotEquipo); c.repintar(); });
      alTocar(cuerpo, 'data-ha-mirar', async (_v, boton) => {
        (boton as HTMLButtonElement).disabled = true;
        const { error } = await c.ejecutarConDatos('inspeccionar', { heroeId: p.heroeId, objetivo: { tipo: 'ejercito', id: columna.id } });
        (boton as HTMLButtonElement).disabled = false;
        if (error) { mostrarAviso(error, true); return; }
        c.aviso(`Miras de cerca: ${nombre} recibe un aviso.`);
        c.repintar();
      });
    },
  };
}
