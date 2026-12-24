// Gobierno: las cinco sillas de la plaza y los vecinos por lo que ayudan. Se ofrece solo lo que el motor acepta: el Rey da la silla del Gobernador y el Gobernador, las demás, a
// ciudadanos que residen aquí y no son mercenarios. La parte de las decisiones está en `panelDecisiones.ts`.
import { bloqueDeDatos } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { Asentamiento } from '../tiposDominio';
import { confirmar } from './dialogo';
import { textoEnTiempoReal } from './estadoCliente';
import type { ContextoPlaza } from './ganchos';
import { puedeTenerCargo } from './faccionLogica';
import { nombreDeHeroe } from './nombres';
import { cinta, cuantos, escapar, letrero } from './piezas';
import { alTocar, fila, mandar, nombre, persona } from './ventanaPlaza';

type Cargo = 'maestroObras' | 'tesorero' | 'gobernador' | 'maestroCaravanas' | 'general';

export const CARGOS: Record<Cargo, { nombre: string; que: string }> = {
  maestroObras: { nombre: 'Maestro de Obras', que: 'Ordena construir y mejorar.' },
  tesorero: { nombre: 'Tesorero', que: 'Lleva el almacén, los impuestos y el comercio.' },
  gobernador: { nombre: 'Gobernador', que: 'Manda en la plaza: obras, muralla, puerta y pueblos. Elige la decisión de cada nivel y reparte las otras cuatro sillas.' },
  maestroCaravanas: { nombre: 'Maestro de Caravanas', que: 'Prepara las caravanas y sus rutas.' },
  general: { nombre: 'General', que: 'Abre o cierra el reclutamiento a los de fuera, y puede cercar ciudades.' },
};
const SILLAS = Object.keys(CARGOS) as Cargo[];
const titular = (a: Asentamiento, cargo: Cargo): string | null => a.cargos?.[`${cargo}Id`] ?? null;
export const cargosDe = (a: Asentamiento, heroeId: string): Cargo[] => SILLAS.filter((c) => titular(a, c) === heroeId);
export const emblema = (cargo: Cargo, alto: number): string => dibujoA(`c-${cargo}`, alto);

const miembrosDe = ({ proyeccion: p, asentamiento: a }: ContextoPlaza) => p.facciones.find((f) => f.id === a.faccionId)?.miembros ?? [];
const puntosDe = (a: Asentamiento, heroeId: string): number => a.participacion?.[heroeId] ?? 0;
const porPuntos = ({ proyeccion: p, asentamiento: a }: ContextoPlaza, ids: Iterable<string>): string[] =>
  [...ids].sort((x, y) => puntosDe(a, y) - puntosDe(a, x) || nombreDeHeroe(p, x).localeCompare(nombreDeHeroe(p, y)));

// ---------------------------------------------------------------- Cargos

/** La silla tocada, de qué plaza. */
let tocada: { plaza: string; cargo: Cargo } | null = null;

function sillasQueDoy({ proyeccion: p, asentamiento: a }: ContextoPlaza): Cargo[] {
  const soyRey = p.facciones.find((f) => f.id === p.faccionId)?.reyId === p.heroeId, soyGobernador = titular(a, 'gobernador') === p.heroeId;
  return SILLAS.filter((c) => (c === 'gobernador' ? soyRey : soyGobernador));
}

function sillaElegida(c: ContextoPlaza): Cargo {
  if (tocada?.plaza === c.asentamiento.id) return tocada.cargo;
  const mias = sillasQueDoy(c);
  return mias.find((x) => !titular(c.asentamiento, x)) ?? mias[0] ?? 'gobernador';
}

/** Lo que le queda a quien se sienta en `cargo` para volver antes de perderlo; solo cuando ya ha gastado la mitad del plazo. */
function relevoCercano({ proyeccion: p, asentamiento: a }: ContextoPlaza, cargo: Cargo): number | null {
  const falta = (a.relevos?.[cargo] ?? Infinity) - p.instante;
  return falta < ((bloqueDeDatos<{ relevoCargosHoras?: number }>('CIUDADANIA')?.relevoCargosHoras ?? 120) / 2) * 3_600_000 ? Math.max(0, falta) : null;
}

export function htmlCargos(c: ContextoPlaza): { html: string } {
  const { proyeccion: p, asentamiento: a } = c, elegida = sillaElegida(c), sentado = titular(a, elegida), rey = p.facciones.find((f) => f.id === a.faccionId)?.reyId;
  const sillas = SILLAS.map((cargo) => {
    const id = titular(a, cargo), gob = cargo === 'gobernador', fuera = relevoCercano(c, cargo) !== null;
    return `<button type="button" class="vp-silla${id ? '' : ' vac'}${gob ? ' gob' : ''}" data-silla="${cargo}" aria-pressed="${cargo === elegida}"><span class="vp-tro2">${gob ? dibujoA('tronoGrande', 138) : dibujoA('trono', 112)}${id ? `<span class="vp-quien">${persona(p, id, gob ? 92 : 78)}</span>` : ''}${fuera ? '<u>!</u>' : ''}</span><i>${emblema(cargo, 26)}</i><b>${id ? nombre(p, id) : 'Vacía'}</b><small>${CARGOS[cargo].nombre}</small></button>`;
  }).join('');
  let quien = '';
  if (sillasQueDoy(c).includes(elegida)) {
    const ciudadanos = new Set(p.facciones.find((f) => f.id === p.faccionId)?.ciudadanosIds ?? []);
    const candidatos = porPuntos(c, miembrosDe(c).filter((m) => m.residenciaId === a.id && puedeTenerCargo(m) && ciudadanos.has(m.heroeId) && m.heroeId !== sentado).map((m) => m.heroeId));
    quien = `${cinta(sentado ? 'Sentar a otro' : '¿Quién se sienta?')}${candidatos.length
      ? `<div class="vp-cola">${candidatos.map((id) => `<button type="button" class="vp-cand" data-sentar="${escapar(id)}">${persona(p, id, 64)}<b>${nombre(p, id)}</b><small>${cargosDe(a, id).map((x) => CARGOS[x].nombre).join(' y ') || cuantos(puntosDe(a, id), 'punto')}</small></button>`).join('')}</div>`
      : '<p class="vp-nadie">Nadie más puede. Solo se sientan los ciudadanos con su base en esta plaza que ya no son Reclutas.</p>'}`;
  } else if (elegida === 'gobernador') quien = fila(dibujoA('corona', 34), '', `Esta silla la da el Rey${rey ? ` ${nombre(p, rey)}` : ''}.`);
  else {
    const gobernador = titular(a, 'gobernador');
    quien = fila(emblema('gobernador', 34), '', gobernador ? `Esta silla la da el Gobernador, ${nombre(p, gobernador)}.` : 'Esta silla la da el Gobernador, y no hay.');
  }
  const falta = relevoCercano(c, elegida), aviso = falta === null ? '' : `<em>${escapar(nombreDeHeroe(p, sentado!))} lleva días fuera. Si no vuelve en ${textoEnTiempoReal(falta)}, la silla pasa a otro.</em>`;
  return { html: `<div class="vp-consejo">${sillas}</div>${fila(emblema(elegida, 44), CARGOS[elegida].nombre, CARGOS[elegida].que + aviso, '', 'quees')}${quien}` };
}

export function cablearCargos(c: ContextoPlaza): void {
  const { cuerpo, proyeccion: p, asentamiento: a } = c;
  alTocar(cuerpo, 'data-silla', (cargo) => { tocada = { plaza: a.id, cargo: cargo as Cargo }; c.refrescar(); });
  alTocar(cuerpo, 'data-sentar', async (heroeId, b) => {
    const cargo = sillaElegida(c), sale = titular(a, cargo);
    if (sale && !(await confirmar(`${nombreDeHeroe(p, sale)} deja la silla de ${CARGOS[cargo].nombre} y se sienta ${nombreDeHeroe(p, heroeId)}.`, { titulo: '¿Cambiar de titular?', aceptar: 'Cambiar' }))) return;
    await mandar(c, b, 'asignarCargoLocal', { asentamientoId: a.id, cargo, heroeId });
  });
}

// ---------------------------------------------------------------- Vecinos

const MARCA: Record<string, string> = { temporal: 'Contrato temporal.', permanente: 'Contrato permanente.', sequito: 'Del Séquito de un ciudadano.' };

export function htmlVecinos(c: ContextoPlaza): { html: string } {
  const { proyeccion: p, asentamiento: a } = c, faccion = p.facciones.find((f) => f.id === a.faccionId), miembros = miembrosDe(c);
  const vecinos = porPuntos(c, new Set([...(a.casasCompradas ?? []), ...miembros.filter((m) => m.residenciaId === a.id).map((m) => m.heroeId)]));
  const ayudan = porPuntos(c, Object.keys(a.participacion ?? {}).filter((id) => !vecinos.includes(id) && puntosDe(a, id) > 0));
  const marca = (dibujado: string, titulo: string, detalle: string): string => `<span tabindex="0"${letrero(titulo, [detalle])}>${dibujado}</span>`;
  const marcas = (id: string): string => {
    const contrato = miembros.find((m) => m.heroeId === id)?.marca;
    return `<span class="vp-ma">${id === faccion?.reyId ? marca(dibujoA('corona', 20), 'Rey', 'Manda en la Facción.') : ''}${id === faccion?.embajadorId ? marca(dibujoA('relacion', 22), 'Embajador', 'Lleva los tratos de la Facción.') : ''}${cargosDe(a, id).map((x) => marca(emblema(x, 24), CARGOS[x].nombre, 'Su cargo en la plaza.')).join('')}${(a.heroesFundadoresIds ?? []).includes(id) ? marca(dibujoA('e-centroUrbano', 22), 'Fundador', 'Estaba el día en que se fundó la plaza.') : ''}${contrato ? marca(dibujoA('moneda', 18), 'Mercenario', `${MARCA[contrato] ?? ''} No puede tener cargo.`) : ''}</span>`;
  };
  const podio = [1, 0, 2].flatMap((i) => (vecinos[i] ? [`<div class="vp-pel vp-p${i + 1}">${persona(p, vecinos[i], 88)}<span class="vp-blo"><i>${i + 1}</i><b>${nombre(p, vecinos[i])}</b><strong>${puntosDe(a, vecinos[i])}</strong>${marcas(vecinos[i])}</span></div>`] : []));
  return { html: `${vecinos.length ? `<div class="vp-podio">${podio.join('')}</div>` : '<p class="vp-nadie">Nadie vive aquí.</p>'}
    ${vecinos.slice(3).map((id, i) => `<div class="vp-fila vp-vec"><i class="vp-pue">${i + 4}</i><span class="vp-cara">${persona(p, id, 48)}</span><span><b>${nombre(p, id)}${id === p.heroeId ? ', tú' : ''}</b></span>${marcas(id)}<strong>${puntosDe(a, id)}</strong></div>`).join('')}
    ${ayudan.length ? `${cinta('Ayudan sin vivir aquí')}<div class="vp-cola">${ayudan.map((id) => `<span class="vp-cand">${persona(p, id, 58)}<b>${nombre(p, id)}</b><small>${cuantos(puntosDe(a, id), 'punto')}</small></span>`).join('')}</div>` : ''}
    ${cinta(`Se ganan ${bloqueDeDatos<{ defensa: number }>('PARTICIPACION')?.defensa ?? 5} puntos`)}<div class="vp-gana">${[['defensa', 'Defender la plaza'], ['o-aldea', 'Defender un pueblo'], ['caravana', 'Defender una caravana'], ['batalla', 'Ganar una batalla']].map(([id, t]) => `<span>${dibujoA(id!, 42)}${t}</span>`).join('')}</div>` };
}
