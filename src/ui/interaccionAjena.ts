// Interactuar en el mapa con lo AJENO que se ve (Doc 5.12.3, «la geometría ofrece, el jugador decide»): columnas (ejércitos y columnas personales) y
// caravanas avistadas, con la ficha pública de los héroes que van. Aquí no se decide ninguna regla: el backend valida y su rechazo se enseña tal cual.
// Esta ficha solo APAGA con su motivo lo que el canon no permite, para que el jugador no pulse a ciegas:
//   Inspeccionar   desde 40; el observado se entera. Vale entre cualquier clase de columna.
//   Atacar         a `radioEncuentro` (1 u desde 2026-10-31); un ejército y una columna personal nunca combaten entre sí; ni a los tuyos ni a un aliado; sin herida.
//                  De una caravana se llama «Interceptar» y es el mismo comando `atacar`; si va adjunta a un ejército se ataca al ejército.
//   Perseguir      un ejército solo persigue a otro ejército; una columna personal, a otra o a una caravana suelta.
//   Dejar de perseguir   si ya vas tras esa presa.
// Lo que da `inspeccionar` (composición de la columna, carga de la caravana o defensa de la plaza) se lee SIEMPRE de `informesDeInspeccion` de la
// proyección (10 min de mundo): así sobrevive a recargar y a cerrar la ficha.
import { HUECOS, iconoDeObjeto, nombreDeObjeto, rarezaDeObjeto, textoDeTipoDeObjeto } from './objetosHeroe';
import { textoTiempoHasta } from '../mundo/tiempoDeMarcha';
import type { ProyeccionJugador } from '../apiCliente';
import { ejecutarComando, proyeccionAlInstante, radioDeEncuentro, radioDePuerta, radioDeInspeccion, radioDeProteccionMercenarios, tropasReclutables } from '../apiCliente';
import { agarre } from './agarre';
import { RECURSO_NOMBRE } from '../paletas';
import type { CaravanaAvistada, EjercitoAvistado, InformeDeInspeccion } from '../tiposDominio';
import { ayuda } from './ayuda';
import { estadoCliente, textoEnTiempoReal } from './estadoCliente';
import { dejarDeSeguir, motivoParaSeguir, puedeSeguir, quienSigo, seguirA } from './seguir';
import { confirmar } from './dialogo';
import { miColumna } from './ejercitos';
import type { FichaMapaExtra, ObjetoBajoElClic } from './ganchos';
import { nombreDeHeroe } from './nombres';
import { minutosHerido } from './panelHeroe';
import { iconoEnFila, iconoMini } from './iconosTropa';
import { tropaConColor } from './tropaConColor';
import { htmlMercenarioPublico } from './mercenarios';
import { nombreDeClase } from './clasesHeroe';

type Escapar = (valor: string) => string;
type Punto = { x: number; y: number };

const distancia = (a: Punto, b: Punto): number => Math.hypot(a.x - b.x, a.y - b.y);
const clase = (tipo?: 'personal' | 'ejercito'): 'personal' | 'ejercito' => tipo ?? 'personal';
/** Una línea propia dentro de una fila de lista (los `span` de `.mapa-lista-item` van en línea). */
const linea = (texto: string): string => `<span style="display:block">${texto}</span>`;
const nombreTropa = (id: string): string => tropasReclutables()?.find((t) => t.id === id)?.nombre ?? id.replace(/_/g, ' ');

// --- Selector de clic ------------------------------------------------------------------------------------------------------------------------

/** Las columnas y caravanas ajenas bajo el clic, de la más cercana a la más lejana. No mandan marchar (sin `ir`): un clic para mirar no debe
 * mover tu columna. Las formaciones siguen por su propia ficha. Qué va antes que ellas (batallas, tus ejércitos) lo ordena `main.ts`. */
export function ajenosBajoElClic(p: ProyeccionJugador, punto: Punto): ObjetoBajoElClic[] {
  return [
    ...(p.ejercitosAvistados ?? []).filter((x) => !x.enFormacion).map((x) => ({ tipo: 'ejercitoAjeno', id: x.id, d: distancia(x.posicionActual, punto), radio: agarre(20) })),
    ...(p.caravanasAvistadas ?? []).map((c) => ({ tipo: 'caravanaAjena', id: c.id, d: distancia(c.posicionActual, punto), radio: agarre(15) })),
  ].filter((c) => c.d < c.radio).sort((a, b) => a.d - b.d).map((c) => ({ tipo: c.tipo, id: c.id }));
}

// --- Qué se puede hacer ----------------------------------------------------------------------------------------------------------------------

type Accion = 'inspeccionar' | 'perseguir' | 'atacar' | 'soltar' | 'seguir';
/** `peligro`: atacar declara la guerra a esa Facción (el nombre); se confirma antes. */
export interface Estado { accion: Accion; etiqueta: string; motivo: string; peligro?: string }

export interface Objetivo {
  tipo: 'ejercito' | 'caravana';
  id: string;
  /** Cómo se la nombra al seguirla (sin él, su primer héroe). */
  nombre?: string;
  posicion: Punto;
  faccionId?: string;
  /** Solo columnas. */
  clase?: 'personal' | 'ejercito';
  heroeIds?: string[];
  /** Solo columnas: lo que lleva cada caravana enganchada (qué, nunca cuánto). */
  caravanas?: string[][];
  /** Solo caravanas: va pegada a un ejército avistado, o sea adjunta (entonces se ataca/persigue al ejército). */
  adjunta?: boolean;
  teSigue?: boolean;
}

/** Qué es esa Facción para la tuya, por su relación activa directa (la que mira el motor al atacar). Sin Facción una de las dos, no hay guerra que declarar. */
export type Relacion = 'tuya' | 'aliada' | 'guerra' | 'vasallaje' | 'neutral' | 'sinFaccion';
export function relacionCon(p: ProyeccionJugador, faccionId?: string): Relacion {
  if (!faccionId || !p.faccionId) return 'sinFaccion';
  if (faccionId === p.faccionId) return 'tuya';
  const r = (p.relaciones ?? []).find((x) => x.estado === 'activa' && ['alianza', 'guerra', 'vasallaje'].includes(x.tipo)
    && ((x.faccionAId === faccionId && x.faccionBId === p.faccionId) || (x.faccionBId === faccionId && x.faccionAId === p.faccionId)));
  return r?.tipo === 'alianza' ? 'aliada' : r?.tipo === 'guerra' ? 'guerra' : r?.tipo === 'vasallaje' ? 'vasallaje' : 'neutral';
}
const aliada = (p: ProyeccionJugador, faccionId?: string): boolean => relacionCon(p, faccionId) === 'aliada';
export const nombreDeFaccion = (p: ProyeccionJugador, faccionId: string): string =>
  p.facciones.find((f) => f.id === faccionId)?.nombre ?? p.directorioFacciones?.find((f) => f.id === faccionId)?.nombre ?? faccionId;

/** Un héroe ajeno herido no se persigue ni se ataca; una columna con todos sus héroes (a la vista) heridos es intocable (Doc 5.16.4). */
const heridoAhora = (p: ProyeccionJugador, id: string): boolean => {
  const h = p.heroesVisibles.find((x) => x.heroeId === id);
  return h?.heridoHasta !== undefined && h.heridoHasta > p.instante;
};

export function estados(p: ProyeccionJugador, o: Objetivo): Estado[] {
  const mi = miColumna(p);
  const d = mi ? distancia(mi.posicionActual, o.posicion) : null;
  const encuentro = radioDeEncuentro();
  const herido = minutosHerido(p);
  const esCaravana = o.tipo === 'caravana';

  const inspeccionar = !mi ? 'Sal al mundo con tu columna para mirar de cerca.'
    : d! > radioDeInspeccion() ? `Acércate: estás a ${Math.round(d!)} y se inspecciona a ${radioDeInspeccion()}. El observado recibe un aviso.` : '';

  // Lo común a perseguir y atacar.
  const hostil = !mi ? 'Sal al mundo con tu columna.'
    : herido !== null ? `Estás herido (${herido} min): no atacas ni persigues.`
      : o.faccionId === p.faccionId && p.faccionId ? 'No se ataca a los tuyos.'
        : aliada(p, o.faccionId) ? 'No se ataca a un aliado.'
          : relacionCon(p, o.faccionId) === 'vasallaje' ? 'No se ataca a la propia señora ni a la propia vasalla.'
          : !esCaravana && clase(mi.tipo) !== clase(o.clase) ? 'Un ejército y una columna personal no combaten entre sí: solo se pueden inspeccionar.'
            : !esCaravana && (o.heroeIds ?? []).length > 0 && (o.heroeIds ?? []).every((id) => heridoAhora(p, id)) ? 'Solo lleva héroes heridos: no se la puede tocar.'
              : '';

  const persigue = hostil
    || (mi!.formacion ? 'Tu formación espera a ser ejército: no se mueve.'
      : esCaravana && clase(mi!.tipo) === 'ejercito' ? 'Un ejército solo persigue a otro ejército.'
        : esCaravana && o.adjunta ? 'Va adjunta a un ejército: se persigue al ejército.' : '');

  // Sin soldados también se ataca: cada héroe sano suma su poder (Combate §3 del motor); solo un asedio o un saqueo los piden.
  const protegido = mi && (p.campamentosMercenarios ?? []).find((c) => distancia(c.posicion, mi.posicionActual) <= radioDeProteccionMercenarios() || distancia(c.posicion, o.posicion) <= radioDeProteccionMercenarios());
  const ataca = hostil
    || (esCaravana && o.adjunta ? 'Va adjunta a un ejército: solo otro ejército la ataca, y lo hace atacando al ejército.'
      : d! > encuentro ? `Acércate: estás a ${Math.round(d!)} y se ataca a ${encuentro}.`
        : protegido ? `A menos de ${radioDeProteccionMercenarios()} del campamento de mercenarios ${protegido.id} nadie inicia un combate.` : '');

  const siguiendo = mi?.persiguiendo?.tipo === o.tipo && mi.persiguiendo.id === o.id;
  return [
    { accion: 'inspeccionar', etiqueta: 'Inspeccionar', motivo: inspeccionar },
    siguiendo ? { accion: 'soltar', etiqueta: 'Dejar de perseguir', motivo: '' } : { accion: 'perseguir', etiqueta: 'Perseguir', motivo: persigue },
    // sin guerra con su Facción, atacar la declara (el motor pide `declaraGuerra`, con el arrastre por vasallaje)
    { accion: 'atacar', etiqueta: esCaravana ? 'Interceptar' : o.teSigue ? 'Plantar cara' : 'Atacar', motivo: ataca, ...(relacionCon(p, o.faccionId) === 'neutral' ? { peligro: nombreDeFaccion(p, o.faccionId!) } : {}) },
    // seguir (solo cliente): solo quien decide a dónde va su columna; en una columna, si no, no sale; en una caravana sale apagado con su motivo
    ...(esCaravana ? [{ accion: 'seguir' as const, etiqueta: quienSigo() === o.id ? 'Dejar de seguir' : 'Seguir', motivo: motivoParaSeguir(p) }]
      : mi && puedeSeguir(p) ? [{ accion: 'seguir' as const, etiqueta: quienSigo() === o.id ? 'Dejar de seguir' : 'Seguir', motivo: '' }] : []),
  ];
}

// --- Fichas ----------------------------------------------------------------------------------------------------------------------------------

function htmlHeroe(p: ProyeccionJugador, id: string, e: Escapar): string {
  const h = p.heroesVisibles.find((x) => x.heroeId === id);
  if (!h) return `<div class="mapa-lista-item"><div><strong>${e(nombreDeHeroe(p, id))}</strong>${linea('sin ficha a la vista')}</div></div>`;
  const herido = heridoAhora(p, id) ? ` · herido ${Math.ceil((h.heridoHasta! - p.instante) / 60_000)} min` : '';
  const tropa = h.escuadrasQueLleva.length > 0 ? h.escuadrasQueLleva.map((s) => `${iconoMini(s.tropaId)}${tropaConColor(s.tropaId, { nombre: nombreTropa(s.tropaId) })} ×${s.cantidad} (nv ${s.nivel})`).join(', ') : 'sin tropa';
  // su equipo puesto (motor 457c278: la clase y los siete huecos, sin mochila ni atributos), en el orden de los huecos y con el nombre de su ficha
  const puesto = HUECOS.map(([k]) => h.equipamiento?.[k]).filter((x): x is string => Boolean(x));
  return `<div class="mapa-lista-item"><div><strong>${e(h.displayName)}</strong>${linea(`${e(nombreDeClase(h.classDefinitionId))} · nivel ${h.nivel}${herido}`)}${linea(tropa)}${htmlMercenarioPublico(h.contratado, h.fichaMercenario, e)}${puesto.length > 0 ? linea(`Equipo: ${puesto.map((x) => `<span class="obj-puesto ${rarezaDeObjeto(x)}" title="${e(textoDeTipoDeObjeto(x))}">${iconoDeObjeto(x)} ${e(nombreDeObjeto(x))}</span>`).join(', ')}`) : ''}</div></div>`;
}

/** El informe vigente de lo que ese héroe tuyo inspeccionó (lo anota el servidor y viaja en la proyección). */
function informeDe(p: ProyeccionJugador, tipo: InformeDeInspeccion['objetivo']['tipo'], id: string): InformeDeInspeccion | undefined {
  return (p.informesDeInspeccion ?? []).find((i) => i.heroeId === p.heroeId && i.objetivo.tipo === tipo && i.objetivo.id === id && i.expiraEn > p.instante);
}

const filasDeTropa = (p: ProyeccionJugador, lista: { tropaId: string; cantidad: number; heroeId: string }[], vacio: string, e: Escapar): string =>
  lista.length > 0
    ? `<div class="mapa-lista">${lista.map((s) => `<div class="mapa-lista-item con-tropa">${iconoEnFila(s.tropaId)}<div><strong>${tropaConColor(s.tropaId, { nombre: nombreTropa(s.tropaId) })} ×${s.cantidad}</strong>${linea(`de ${e(nombreDeHeroe(p, s.heroeId))}`)}</div></div>`).join('')}</div>`
    : `<p class="mapa-lista-vacia">${vacio}</p>`;

/** Lo que dio `inspeccionar` de una columna, caravana o plaza ajena, con «visto hace X»; vacío si no hay informe vigente. También lo usa la ficha de plaza del mapa. */
export function htmlInformeDeInspeccion(p: ProyeccionJugador, tipo: InformeDeInspeccion['objetivo']['tipo'], id: string, e: Escapar): string {
  const informe = informeDe(p, tipo, id);
  if (!informe) return '';
  const hace = `visto hace ${textoEnTiempoReal(Math.max(0, p.instante - informe.vistoEn))}`;
  const c = informe.contenido;
  if ('escuadrones' in c) return `<strong class="heroe-sub">Composición (${hace})</strong>${filasDeTropa(p, c.escuadrones, 'Sin tropa: solo héroes.', e)}`;
  if ('guarnicion' in c) {
    const dentro = c.heroesIds.length > 0 ? `<p class="mapa-lista-vacia">Héroes dentro: ${c.heroesIds.map((h) => e(nombreDeHeroe(p, h))).join(', ')}.</p>` : '';
    return `<strong class="heroe-sub">Defensa (${hace})</strong>${filasDeTropa(p, c.guarnicion, 'Sin guarnición.', e)}${dentro}`;
  }
  const lleva = c.recursos.map((r) => e(RECURSO_NOMBRE[r] ?? r)).join(', ');
  return `<strong class="heroe-sub">Carga (${hace})</strong><p class="mapa-lista-vacia">${c.escoltada ? 'Con escolta' : 'Sin escolta'} · lleva ${lleva || 'nada'} (nunca se ve cuánto).</p>`;
}

function htmlFicha(p: ProyeccionJugador, o: Objetivo, kicker: string, e: Escapar): string {
  const mi = miColumna(p);
  const d = mi ? Math.round(distancia(mi.posicionActual, o.posicion)) : null;
  const faccion = o.faccionId ? p.facciones.find((f) => f.id === o.faccionId)?.nombre ?? o.faccionId : 'Sin Facción';
  const acciones = estados(p, o);
  const botones = acciones.map((a) => `<button class="btn-primary" type="button" data-ajeno="${a.accion}"${a.peligro ? ` data-peligro="${e(a.peligro)}"` : ''}${a.motivo ? ` disabled title="${e(a.motivo)}"` : ''}>${a.etiqueta}</button>`).join('');
  // Los motivos de una línea se quedan a la vista; todos (también los largos) están en la ayuda y en el `title` de su botón.
  const apagadas = acciones.filter((a) => a.motivo);
  const agrupados = (lista: Estado[]): [string, string][] => [...new Set(lista.map((a) => a.motivo))].map((m) => [lista.filter((a) => a.motivo === m).map((a) => a.etiqueta).join(' y '), m]);
  const motivos = agrupados(apagadas.filter((a) => a.motivo.length <= 70)).map(([etiquetas, m]) => `<p class="mapa-lista-vacia">${etiquetas}: ${e(m)}</p>`).join('')
    + (apagadas.length > 0 ? `<p class="mapa-lista-vacia">Por qué no se puede${ayuda('ajeno:motivos',agrupados(apagadas).map(([etiquetas, m]) => `<strong>${etiquetas}</strong>: ${e(m)}`).join('<br>'), 'Por qué no se puede')}</p>` : '');
  const heroes = (o.heroeIds ?? []).length > 0 ? `<strong class="heroe-sub">Héroes que van</strong><div class="mapa-lista">${o.heroeIds!.map((id) => htmlHeroe(p, id, e)).join('')}</div>` : '';
  // solo columnas: la caravana ajena tiene su carta (`ui/fichaCaravana.ts`)
  const datos = `<div><span>Héroes</span><strong>${(o.heroeIds ?? []).length}</strong></div>${htmlCaravanasDeColumna(o.caravanas ?? [], e)}`;
  const persecucion = o.teSigue
    ? `<p class="faction-error">⚠ Va tras tu columna.${ayuda('ajeno:persecucion', `Puedes huir —marcha a otro sitio: si eres más rápido no te alcanza, y entrar en una plaza o campamento la suelta— o plantarle cara con «Plantar cara» cuando esté a ${radioDeEncuentro()}.`)}</p>`
    : '';
  return `
    <button class="mapa-seleccion-cerrar" type="button" aria-label="Cerrar selección">×</button>
    <span class="faction-kicker">${kicker}</span>
    <h3>${e(faccion)}</h3>
    <div class="mapa-seleccion-datos">${datos}<div><span>Distancia a tu columna</span><strong>${d ?? '—'}</strong></div>${((t) => t ? `<div><span>Tiempo hasta allí</span><strong>${e(t)}</strong></div>` : '')(textoTiempoHasta(p, o.posicion))}</div>
    ${persecucion}
    ${heroes}
    ${htmlInformeDeInspeccion(p, o.tipo, o.id, e)}
    <div class="mapa-seleccion-acciones">${botones}</div>
    ${motivos}
    <p id="mapa-seleccion-error" class="faction-error" role="alert"></p>`;
}

/** Las caravanas que arrastra una columna ajena: cuántas y qué llevan, sin cantidades. */
function htmlCaravanasDeColumna(caravanas: string[][], e: Escapar): string {
  if (caravanas.length === 0) return '';
  const lleva = [...new Set(caravanas.flat())].map((r) => e(RECURSO_NOMBRE[r] ?? r)).join(', ');
  return `<div><span>Caravanas</span><strong>${caravanas.length}${lleva ? ` · ${lleva}` : ''}</strong></div>`;
}

const deColumna = (p: ProyeccionJugador, x: EjercitoAvistado): Objetivo => ({
  tipo: 'ejercito', id: x.id, posicion: x.posicionActual, faccionId: x.faccionId, clase: x.tipo, heroeIds: x.heroeIds, teSigue: x.teSigue === true,
  caravanas: x.caravanasAdjuntasIds.map((id) => (p.caravanasAvistadas ?? []).find((c) => c.id === id)?.recursos ?? []),
});
// Adjunta = viaja pegada a un ejército avistado (misma posición): `escoltada` también es true con escolta cedida, que sí se puede perseguir e interceptar.
export const deCaravana = (p: ProyeccionJugador, c: CaravanaAvistada): Objetivo => ({ tipo: 'caravana', id: c.id, posicion: c.posicionActual, faccionId: c.faccionId,
  adjunta: (p.ejercitosAvistados ?? []).some((x) => x.caravanasAdjuntasIds.includes(c.id)) || (c.escoltada && (p.ejercitosAvistados ?? []).some((x) => distancia(x.posicionActual, c.posicionActual) < 0.5)) });

/** Las acciones de la ficha (`data-ajeno`): las de la columna ajena y las de la carta de la caravana. */
export function cablear(cont: HTMLElement, o: Objetivo, heroeId: string, ctx: Parameters<NonNullable<FichaMapaExtra['cablear']>>[3]): void {
  cont.querySelectorAll<HTMLButtonElement>('[data-ajeno]').forEach((boton) => boton.addEventListener('click', async () => {
    const accion = boton.dataset.ajeno as Accion;
    if (accion === 'seguir') {
      if (quienSigo() === o.id) dejarDeSeguir();
      else {
        const nombre = o.nombre ?? (o.heroeIds?.[0] ? nombreDeHeroe(estadoCliente.proyeccionUltima!, o.heroeIds[0]) : 'la columna');
        // a donde está AHORA (lo que pinta el mapa): entre sondeos lo que marcha sigue su plan y la última proyección se queda atrás
        seguirA(o.id, nombre, () => proyeccionAlInstante() ?? estadoCliente.proyeccionUltima, async (punto) => {
          const r = await ejecutarComando(estadoCliente.gameIdActivo, 'marcharA', { heroeId, objetivo: { tipo: 'punto', punto } });
          return r.resultado.ok;
        }, ctx.aviso, radioDePuerta);
      }
      ctx.repintar();
      return;
    }
    // sin guerra, atacar la declara: se confirma antes (Víctor 2026-12-14, como en Diplomacia)
    const peligro = accion === 'atacar' ? boton.dataset.peligro : undefined;
    if (peligro && !await confirmar(`${o.tipo === 'caravana' ? 'Interceptar su caravana' : 'Atacar su columna'} es declararles la guerra, y con ellos a su señor y a sus vasallos. Solo termina con la paz de las dos Facciones.`,
      { titulo: `¿Declarar la guerra a ${peligro}?`, aceptar: o.tipo === 'caravana' ? 'Declarar la guerra e interceptar' : 'Declarar la guerra y atacar', peligro: true })) return;
    // otra orden de movimiento del jugador corta el seguimiento
    if (accion === 'perseguir' || accion === 'atacar') dejarDeSeguir();
    const objetivo = { tipo: o.tipo, id: o.id };
    boton.disabled = true;
    const { error, datos } = await ctx.ejecutarConDatos(accion === 'soltar' ? 'dejarDePerseguir' : accion, accion === 'soltar' ? { heroeId } : { heroeId, objetivo, ...(peligro ? { declaraGuerra: true } : {}) });
    if (error) {
      boton.disabled = false;
      const el = cont.querySelector<HTMLElement>('#mapa-seleccion-error');
      if (el) el.textContent = error;
      ctx.aviso(error);
      return;
    }
    if (accion === 'inspeccionar') ctx.aviso('Miras de cerca: el observado recibe un aviso.');
    else if (accion === 'perseguir') ctx.aviso(`Sales tras ella: a ${radioDeEncuentro()} podrás atacar.`);
    else if (accion === 'soltar') ctx.aviso('Sueltas a tu presa.');
    else ctx.aviso((datos as { battleId?: string } | undefined)?.battleId ? 'Se abre una batalla: te unes desde Avisos.' : 'Combate resuelto: el informe llega en Avisos.');
  }));
}

export const FICHA_COLUMNA_AJENA: FichaMapaExtra = {
  tipo: 'ejercitoAjeno',
  buscar: (p, id) => (p.ejercitosAvistados ?? []).find((x) => x.id === id),
  html: (p, x: EjercitoAvistado, c) => htmlFicha(p, deColumna(p, x), clase(x.tipo) === 'ejercito' ? 'Ejército ajeno' : 'Columna personal ajena', c.escapar),
  cablear: (cont, p, x: EjercitoAvistado, c) => cablear(cont, deColumna(p, x), p.heroeId, c),
};
