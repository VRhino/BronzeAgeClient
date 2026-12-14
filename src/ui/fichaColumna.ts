// La carta de una columna o un ejército ajeno al tocarlo en el mundo (Víctor 2026-12-14, la placa de bronce y greca de las caravanas): arriba el
// escudo de su Facción, el nombre y la relación; cada héroe en su placa (blasón, nombre, clase, los iconos de su tropa y el ojo que abre su ventana,
// `ui/ventanaHeroeAjeno.ts`); lo que llevan sus caravanas, la distancia y si lo has visto de cerca. El nivel y si está herido, solo con informe.
// Las acciones son las de siempre (`ui/interaccionAjena.ts`) sin «Inspeccionar»: se mira de cerca desde la ventana de cada héroe.
import type { ProyeccionJugador } from '../apiCliente';
import { radioDeEncuentro } from '../apiCliente';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { svgSigilo } from '../sigilo/sigilo';
import type { EjercitoAvistado } from '../tiposDominio';
import { textoEnTiempoReal } from './estadoCliente';
import { fila, htmlAcciones, htmlCarta, htmlDistancia, type Boton } from './fichaCaravana';
import type { FichaMapaExtra } from './ganchos';
import { cablear, deColumna, estados, nombreDeFaccion, relacionCon } from './interaccionAjena';
import { nombreDeClase } from './clasesHeroe';
import { nombreDeHeroe } from './nombres';
import { tropaConColor } from './tropaConColor';
import { SVG_OJO, romano, ventanaDeHeroeAjeno, vistoDeCerca } from './ventanaHeroeAjeno';

type Escapar = (valor: string) => string;

/** La placa de un héroe: blasón, nombre, clase, los iconos de su tropa (con informe, también «Nivel N» y si está herido) y el ojo. */
function htmlHeroe(p: ProyeccionJugador, id: string, visto: boolean, faccion: string | undefined, e: Escapar): string {
  const h = p.heroesVisibles.find((x) => x.heroeId === id);
  const nombre = h?.displayName ?? nombreDeHeroe(p, id);
  const sigilo = faccion ? (p.facciones.find((x) => x.id === faccion) ?? p.directorioFacciones?.find((x) => x.id === faccion))?.sigilo : undefined;
  const herido = visto && h?.heridoHasta !== undefined && h.heridoHasta > p.instante ? Math.ceil((h.heridoHasta - p.instante) / 60_000) : 0;
  const tropas = !h ? '<span class="cl-sin">Sin ficha a la vista</span>'
    : (h.escuadrasQueLleva.length ? h.escuadrasQueLleva.map((s) => `<span class="cl-tropa">${tropaConColor(s.tropaId, { lado: 24 })}</span>`).join('') : '<span class="cl-sin">Sin tropa</span>')
      + (visto ? `<span class="cl-nivel">Nivel ${romano(h.nivel)}</span>${herido ? `<span class="cl-herido">herido ${herido} min</span>` : ''}` : '');
  const ojo = h ? `<button class="cl-ojo" type="button" data-puerta-ventana="heroe:${e(id)}" title="Ver a ${e(nombre)}" aria-label="Ver a ${e(nombre)}">${SVG_OJO}</button>` : '<span></span>';
  return `<div class="cl-heroe"><span class="cl-escudo">${svgSigilo(sigilo, 46)}</span>
    <span class="cl-txt"><b>${e(nombre)}</b>${h ? `<small class="cl-clase">${e(nombreDeClase(h.classDefinitionId))}</small>` : ''}<span class="cl-tropas">${tropas}</span></span>${ojo}</div>`;
}

function htmlColumna(p: ProyeccionJugador, x: EjercitoAvistado, e: Escapar): string {
  const o = deColumna(p, x);
  const rel = relacionCon(p, x.faccionId);
  const ejercito = x.tipo === 'ejercito';
  const todas = estados(p, o);
  const de = (accion: string): Boton | undefined => todas.find((a) => a.accion === accion);
  const persigue = todas.find((a) => a.accion === 'perseguir' || a.accion === 'soltar')!;
  const noSeAtaca = rel === 'aliada' || rel === 'vasallaje';
  // sin Seguir (solo lo da quien decide a dónde va su columna), la aliada se queda sin acciones
  const seguir = de('seguir');
  const acciones = noSeAtaca ? (seguir ? htmlAcciones([], seguir, e) : '') : htmlAcciones(seguir ? [persigue, seguir] : [persigue], de('atacar')!, e);
  const informe = vistoDeCerca(p, x.id);
  const recursos = [...new Set((o.caravanas ?? []).flat())];
  const caravana = (o.caravanas ?? []).length
    ? fila('Caravana', recursos.length ? `<span class="vn-fichas">${recursos.map((r) => `<span class="vn-ficha">${RECURSO_ICONO[r] ?? '📦'} ${e(RECURSO_NOMBRE[r] ?? r)}</span>`).join('')}</span>` : '<span>Nada a la vista</span>')
    : '';
  const deCerca = fila('De cerca', informe ? `<span>visto hace ${textoEnTiempoReal(p.instante - informe.vistoEn)}</span>` : '<span class="cl-sin">sin mirar: toca el ojo</span>');
  const genero = ejercito ? ['Ejército', 'enemigo', 'aliado', 'ajeno'] : ['Columna', 'enemiga', 'aliada', 'ajena'];
  return htmlCarta(p, {
    faccionId: x.faccionId,
    kicker: `${genero[0]} ${rel === 'guerra' ? genero[1] : noSeAtaca ? genero[2] : genero[3]}`,
    titulo: x.faccionId ? nombreDeFaccion(p, x.faccionId) : 'Sin Facción',
    sub: x.enMarcha ? 'En marcha' : 'Parado',
    relacion: rel,
    filas: `<div class="cl-heroes">${x.heroeIds.map((id) => htmlHeroe(p, id, informe !== undefined, x.faccionId, e)).join('')}</div>${caravana}${htmlDistancia(p, x.posicionActual)}${deCerca}`,
    nota: (x.teSigue ? `<span class="cl-aviso">⚠ Va tras tu columna: huye o plántale cara cuando esté a ${radioDeEncuentro()} u.</span>` : '')
      + (rel === 'aliada' ? 'Es de un aliado: no se la ataca.' : rel === 'vasallaje' ? 'Es de tu señora o de tu vasalla: no se la ataca.' : ''),
    acciones,
  }, e);
}

export const FICHA_COLUMNA_AJENA: FichaMapaExtra = {
  tipo: 'ejercitoAjeno',
  buscar: (p, id) => (p.ejercitosAvistados ?? []).find((x) => x.id === id),
  html: (p, x: EjercitoAvistado, c) => htmlColumna(p, x, c.escapar),
  cablear: (cont, p, x: EjercitoAvistado, c) => cablear(cont, deColumna(p, x), p.heroeId, c),
  // el ojo de cada héroe que se ve abre su ventana
  ventanas: (p, x: EjercitoAvistado, c) => Object.fromEntries(x.heroeIds.filter((id) => p.heroesVisibles.some((h) => h.heroeId === id))
    .map((id) => [`heroe:${id}`, () => ventanaDeHeroeAjeno(p, x, id, c)])),
};
