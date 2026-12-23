// La ventana de un héroe ajeno (el ojo de su fila en la carta de la columna; Víctor 2026-12-14, maqueta A «placa de bronce» en dos columnas).
// De lejos se ve lo que pinta el mapa: su clase, su equipo y qué tropa lleva. Su nivel, si está herido, su ficha de mercenario y cuántos hombres
// lleva cada escuadra y de qué nivel solo los trae un informe tuyo vigente de su columna (`inspeccionar`, a `radioInspeccion`, y el otro se entera;
// contrato 0.70.0: el héroe público de otra Facción ya no los lleva).
// Abrirla no manda nada; «Mirar de cerca» manda la inspección.
import type { ProyeccionJugador } from '../apiCliente';
import { unidadesDeTropa } from '../apiCliente';
import { svgSigilo } from '../sigilo/sigilo';
import type { EjercitoAvistado, HeroeInspeccionado, SlotEquipo } from '../tiposDominio';
import type { VentanaPuerta } from './accionesPuerta';
import { nombreDeClase } from './clasesHeroe';
import { nombreDeTropa } from './ejercitos';
import { textoEnTiempoReal } from './estadoCliente';
import type { ContextoFicha } from './ganchos';
import { deCerca, estados, informeDe, nombreDeFaccion, deColumna } from './interaccionAjena';
import { medallonNivel } from './juegoVisual';
import { htmlMercenarioPublico } from './mercenarios';
import { HUECOS, ICONO_HUECO, htmlFichaDePieza, iconoDeObjeto, nombreDeObjeto, rarezaDeObjeto } from './objetosHeroe';
import { tropaConColor } from './tropaConColor';

/** El pie de una placa que es el botón entero (carreta o icono entre dos filos de bronce). */
function htmlPieDePlaca(atributos: string, icono: string, texto: string, apagado = false): string {
  return `<button class="vn-pie-placa" type="button" ${atributos}${apagado ? ' disabled' : ''}><i></i>${icono}<span>${texto}</span><i></i></button>`;
}

type Escapar = (valor: string) => string;

const OJO = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';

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

/** Un rombo por hombre: llenos los que lleva, vacíos hasta su escuadra completa; filas de 15 en grupos de 5. */
function htmlHombres(tropaId: string, cantidad: number): string {
  const tope = Math.max(cantidad, unidadesDeTropa(tropaId) ?? cantidad);
  const texto = `${cantidad} de ${tope} hombres`;
  return `<small class="ha-hombres obra-marcas" title="${texto}" aria-label="${texto}">${Array.from({ length: tope }, (_, k) => `<i${k < cantidad ? ' class="llena"' : ''}></i>`).join('')}</small>`;
}

function html(p: ProyeccionJugador, columna: EjercitoAvistado, heroeId: string, e: Escapar): string {
  const h = p.heroesVisibles.find((x) => x.heroeId === heroeId)!;
  const informe = vistoDeCerca(p, columna.id);
  const visto = deCerca(p, columna.id, heroeId);
  const faccion = columna.faccionId;
  const f = faccion ? p.facciones.find((x) => x.id === faccion) ?? p.directorioFacciones?.find((x) => x.id === faccion) : undefined;
  const nombreFaccion = faccion ? nombreDeFaccion(p, faccion) : '';
  const herido = minutosHerido(p, visto);
  const sub = `${e(nombreDeClase(h.classDefinitionId))}${nombreFaccion ? ` · ${e(nombreFaccion)}` : ''}${herido ? ` · <span class="ha-herido">herido ${herido} min</span>` : ''}`;
  const medallon = visto ? medallonNivel(visto.nivel) : medallonNivel('?', 'apagado', 'Nivel: mirando de cerca');

  const puestos = HUECOS.filter(([k]) => h.equipamiento?.[k]);
  const elegida = elegidas.get(heroeId) ?? puestos[0]?.[0];
  const huecos = `<div class="obj-huecos">${HUECOS.map(([hueco, nombre]) => {
    const x = h.equipamiento?.[hueco];
    return x ? `<button type="button" class="obj-hueco ${rarezaDeObjeto(x)}${hueco === elegida ? ' elegida' : ''}" data-ha-pieza="${hueco}"><i aria-hidden="true">${iconoDeObjeto(x)}</i><span>${nombre}</span><strong>${e(nombreDeObjeto(x))}</strong></button>`
      : `<div class="obj-hueco vacio"><i aria-hidden="true">${ICONO_HUECO[hueco]}</i><span>${nombre}</span><strong>Vacío</strong></div>`;
  }).join('')}</div>`;
  const pieza = elegida ? h.equipamiento?.[elegida] : undefined;

  // con informe, las escuadras de cuando se miró (con cantidad y nivel); sin él, solo qué tropa lleva
  const escuadras = visto ? visto.escuadras : h.escuadrasQueLleva;
  const tropas = escuadras.length
    ? `<div class="ha-tropas">${escuadras.map((s) => `<div class="ha-tropa">${tropaConColor(s.tropaId, { lado: 44 })}<span><b>${e(nombreDeTropa(s.tropaId))}</b>${visto ? htmlHombres(s.tropaId, s.cantidad) : '<small class="ha-oculto">Cuántos y de qué nivel: mirando de cerca</small>'}</span><span class="ha-romano${visto ? '' : ' oculto'}"><small>Nivel</small>${visto ? romano(s.nivel) : '?'}</span></div>`).join('')}</div>`
    : '<p class="ha-vacio">No lleva tropa en su columna.</p>';

  const mirar = estados(p, deColumna(p, columna)).find((a) => a.accion === 'inspeccionar')!;
  const pie = informe
    ? `<span class="ha-visto">${OJO}Visto de cerca hace ${textoEnTiempoReal(p.instante - informe.vistoEn)} · vale ${textoEnTiempoReal(informe.expiraEn - p.instante)} más</span>`
      + htmlPieDePlaca('data-ha-mirar', `<span>${OJO}</span>`, `Volver a mirar<small class="ha-pie-sub">${e(h.displayName)} recibirá otro aviso</small>`, Boolean(mirar.motivo))
    : `<p class="ha-explica">De lejos se ve su equipo y qué tropa lleva. Mirando de cerca sabrás su nivel, si está herido, cuántos hombres lleva cada escuadra y de qué nivel, y si es mercenario.</p>`
      + htmlPieDePlaca('data-ha-mirar', `<span>${OJO}</span>`, `Mirar de cerca<small class="ha-pie-sub">${e(h.displayName)} recibirá un aviso</small>`, Boolean(mirar.motivo));

  return `<div class="ha">
    <div class="ha-cab"><span class="cv-escudo">${svgSigilo(f?.sigilo, 64)}</span><span><span class="vn-kick">${nombreFaccion ? `Héroe de ${e(nombreFaccion)}` : 'Héroe sin Facción'}</span><h2>${e(h.displayName)}</h2><span class="ha-sub">${sub}</span></span>${medallon}</div>
    ${visto ? htmlMercenarioPublico(visto.contratado, visto.fichaMercenario, e) : ''}<div class="cv-greca"></div>
    <div class="ha-cuerpo"><section><h4 class="ha-tit">Equipo</h4>${huecos}</section>
      <section><h4 class="ha-tit">Tropa que lleva</h4>${tropas}${pieza ? `<h4 class="ha-tit ha-tit-pieza">La pieza elegida</h4>${htmlFichaDePieza({ itemDefinitionId: pieza }, e)}` : ''}</section></div>
    <div class="ha-informe">${pie}${mirar.motivo ? `<p class="ha-motivo">Mirar de cerca: ${e(mirar.motivo)}</p>` : ''}<p class="ha-motivo" data-ha-error role="alert"></p></div>
  </div>`;
}

/** La ventana del héroe `heroeId` de la columna ajena `columna` (`ancho: 'heroe'`, centrada y sin barra de título: la placa lleva el suyo). */
export function ventanaDeHeroeAjeno(p: ProyeccionJugador, columna: EjercitoAvistado, heroeId: string, c: ContextoFicha): VentanaPuerta {
  const nombre = p.heroesVisibles.find((x) => x.heroeId === heroeId)?.displayName ?? 'Héroe';
  return {
    titulo: nombre, icono: '👁', ancho: 'heroe',
    html: html(p, columna, heroeId, c.escapar),
    cablear: (cuerpo) => {
      cuerpo.querySelectorAll<HTMLButtonElement>('[data-ha-pieza]').forEach((b) => b.addEventListener('click', () => {
        elegidas.set(heroeId, b.dataset.haPieza as SlotEquipo);
        c.repintar();
      }));
      const mirar = cuerpo.querySelector<HTMLButtonElement>('[data-ha-mirar]');
      mirar?.addEventListener('click', async () => {
        mirar.disabled = true;
        const { error } = await c.ejecutarConDatos('inspeccionar', { heroeId: p.heroeId, objetivo: { tipo: 'ejercito', id: columna.id } });
        if (error) {
          mirar.disabled = false;
          const el = cuerpo.querySelector<HTMLElement>('[data-ha-error]');
          if (el) el.textContent = error;
          return;
        }
        c.aviso(`Miras de cerca: ${nombre} recibe un aviso.`);
        c.repintar();
      });
    },
  };
}
