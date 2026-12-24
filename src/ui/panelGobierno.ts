// Gobierno: las cinco sillas de la plaza, las políticas que sella cada cargo y los vecinos por lo que ayudan. Se ofrece solo lo que el motor acepta: el Rey da la silla del
// Gobernador y el Gobernador, las demás, a ciudadanos que residen aquí y no son mercenarios; cada cargo sella las políticas de su lista (el Gobernador, cualquiera).
import { bloqueDeDatos, catalogoDePoliticas, type PoliticaDelCatalogo, type ReglasDePoliticas } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { Asentamiento } from '../tiposDominio';
import { confirmar } from './dialogo';
import type { ContextoPlaza } from './ganchos';
import { puedeTenerCargo } from './faccionLogica';
import { cuentaAtras, duracion } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import { reglas as reglasDelOrden } from './ordenPublico';
import { cinta, cuantos, escapar, letrero } from './piezas';
import { alTocar, efecto, fila, mandar, nombre, persona } from './ventanaPlaza';

type Cargo = 'maestroObras' | 'tesorero' | 'gobernador' | 'maestroCaravanas' | 'general';

export const CARGOS: Record<Cargo, { nombre: string; que: string }> = {
  maestroObras: { nombre: 'Maestro de Obras', que: 'Ordena construir y mejorar, y sella sus políticas.' },
  tesorero: { nombre: 'Tesorero', que: 'Lleva el almacén, los impuestos y el comercio, y sella sus políticas.' },
  gobernador: { nombre: 'Gobernador', que: 'Manda en la plaza: obras, políticas, muralla, puerta y pueblos. También reparte las otras cuatro sillas.' },
  maestroCaravanas: { nombre: 'Maestro de Caravanas', que: 'Prepara las caravanas y sus rutas.' },
  general: { nombre: 'General', que: 'Sella las políticas del ejército.' },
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

export function htmlCargos(c: ContextoPlaza): { html: string } {
  const { proyeccion: p, asentamiento: a } = c, elegida = sillaElegida(c), sentado = titular(a, elegida), rey = p.facciones.find((f) => f.id === a.faccionId)?.reyId;
  const sillas = SILLAS.map((cargo) => {
    const id = titular(a, cargo), gob = cargo === 'gobernador';
    return `<button type="button" class="vp-silla${id ? '' : ' vac'}${gob ? ' gob' : ''}" data-silla="${cargo}" aria-pressed="${cargo === elegida}"><span class="vp-tro2">${gob ? dibujoA('tronoGrande', 138) : dibujoA('trono', 112)}${id ? `<span class="vp-quien">${persona(p, id, gob ? 92 : 78)}</span>` : ''}</span><i>${emblema(cargo, 26)}</i><b>${id ? nombre(p, id) : 'Vacía'}</b><small>${CARGOS[cargo].nombre}</small></button>`;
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
  return { html: `<div class="vp-consejo">${sillas}</div>${fila(emblema(elegida, 44), CARGOS[elegida].nombre, CARGOS[elegida].que, '', 'quees')}${quien}` };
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

// ---------------------------------------------------------------- Políticas

/** La Vía Rápida (obras al 1 % del tiempo) es de pruebas: solo sale con `npm run dev`. */
const OCULTAS = import.meta.env.DEV ? [] : ['via_rapida'];

/** Cada efecto del catálogo: su nombre y si a la plaza le viene bien que suba. La comisión del comercio exterior gusta alta o baja: abarata el trato o deja oro. */
const EFECTOS: Record<string, [string, boolean?]> = {
  factorTiempoConstruccion: ['Tiempo de obra', false], factorTiempoMuralla: ['Tiempo de muralla', false], factorComisionExterna: ['Comisión exterior'], factorCostoReclutamiento: ['Reclutar cuesta', false],
  factorProduccionTrigo: ['Trigo', true], factorCapacidadCaravana: ['Carga', true], factorVelocidadCaravana: ['Velocidad', true], factorRecaudacion: ['Oro', true], factorCrecimientoPoblacion: ['La gente crece', true], factorProduccionTalleres: ['Talleres', true],
};
const TRAZADOS: Record<string, string> = { compacta: 'Casas juntas', caminera: 'Calles anchas', gremial: 'Barrios por oficio', nucleos: 'Varias plazas' };
const conSigno = (n: number): string => `${n < 0 ? '−' : '+'}${Math.abs(n)}`;

function efectosDe(def: PoliticaDelCatalogo): [boolean, string][] {
  const lista = Object.entries(def).flatMap(([campo, v]): [boolean, string][] => {
    if (campo === 'perfilTrazado') return [[true, TRAZADOS[v!] ?? String(v)]];
    if (typeof v !== 'number') return [];
    if (campo === 'cupoCaravanaExtra') return [[true, `${cuantos(v, 'caravana')} más`]];
    if (campo === 'cupoGuarnicionExtra') return [[true, `+${v} de guarnición por héroe`]];
    const [texto, subir] = EFECTOS[campo] ?? [];
    return texto ? [[subir === undefined || v > 1 === subir, `${texto} ${conSigno(Math.round((v - 1) * 100))} %`]] : [];
  });
  const orden = reglasDelOrden()?.politicas?.[def.id];
  return orden ? [...lista, [orden > 0, `Orden ${conSigno(orden)}`]] : lista;
}

type CargoQueSella = Exclude<Cargo, 'maestroCaravanas'>;
const SELLAN: CargoQueSella[] = ['gobernador', 'maestroObras', 'general', 'tesorero'];

function huecosDe({ proyeccion: p, asentamiento: a }: ContextoPlaza, reglas: ReglasDePoliticas, cargo: CargoQueSella): number {
  const x = reglas.slotsPorCargo[cargo];
  if (!x) return 0;
  if (cargo !== 'gobernador') return x.base;
  const sala = a.edificios.some((e) => e.tipo === 'salaConsejo' && e.estado === 'activo');
  return Math.min(x.maximo, x.base + Math.floor((p.facciones.find((f) => f.id === a.faccionId)?.nivel ?? 1) / reglas.nivelFaccionPorSlotExtraGobernador)) + (sala ? reglas.slotSalaConsejo : 0);
}

export function htmlPoliticas(c: ContextoPlaza): { html: string } {
  const { proyeccion: p, asentamiento: a } = c, datos = catalogoDePoliticas(c.refrescar);
  if (!datos) return { html: '' };
  const { catalogo, reglas } = datos, activas = a.politicasActivas ?? [], usados = (cargo: CargoQueSella): number => activas.filter((x) => x.cargo === cargo).length;
  const tablilla = (x: (typeof activas)[number]): string => {
    const def = catalogo.find((d) => d.id === x.politicaId), queda = cuentaAtras(x.expiraEn), titulo = def?.nombre ?? x.politicaId;
    return `<span class="vp-tablilla" tabindex="0"${letrero(titulo, [...(def ? efectosDe(def).map(([, t]) => t) : []), `Quedan ${queda}.`])}>${dibujoA(`p-${x.politicaId}`, 40)}<b>${escapar(titulo)}</b><u style="--q:${Math.round(Math.max(0, Math.min(1, (x.expiraEn - p.instante) / Math.max(1, x.expiraEn - x.activadaEn))) * 100)}%"></u><small>${queda}</small></span>`;
  };
  const sellos = SELLAN.map((cargo) => {
    const id = titular(a, cargo), suyas = activas.filter((x) => x.cargo === cargo), n = Math.max(huecosDe(c, reglas, cargo), suyas.length);
    return `<div class="vp-sello" style="flex:${n} ${n} ${n * 116}px"><h4>${emblema(cargo, 24)}<span>${CARGOS[cargo].nombre}<small>${id ? nombre(p, id) : 'Silla vacía'}</small></span></h4><div>${suyas.map(tablilla).join('')}${'<span class="vp-tablilla vac">Hueco libre</span>'.repeat(n - suyas.length)}</div></div>`;
  }).join('');
  const mios = SELLAN.filter((cargo) => titular(a, cargo) === p.heroeId), dura = duracion(reglas.duracionMinutosPorDefecto);
  let ofrece = fila(dibujoA('gobierno', 40), 'Las sella el consejo', `Cada cargo tiene sus huecos. Cada política dura ${dura}.`);
  if (mios.length && !(c.resideAqui && p.heroe.ubicacion.tipo === 'asentamiento' && p.heroe.ubicacion.asentamientoId === a.id)) ofrece = fila(dibujoA('gobierno', 40), 'Se sellan aquí', 'Tienes que estar en la plaza y tenerla de base.');
  else if (mios.length) {
    const libres = (cargo: CargoQueSella): number => Math.max(0, huecosDe(c, reglas, cargo) - usados(cargo)), quedan = mios.reduce((s, x) => s + libres(x), 0);
    const cartas = catalogo.filter((d) => !OCULTAS.includes(d.id) && !activas.some((x) => x.politicaId === d.id) && mios.some((x) => x === 'gobernador' || x === d.cargo)).map((d) => {
      // con dos cargos, en el hueco del suyo antes que en uno del Gobernador
      const cargo = mios.find((x) => x === d.cargo && libres(x)) ?? (mios.includes('gobernador') && libres('gobernador') ? 'gobernador' : undefined);
      return `<button type="button" class="vp-edif edic" ${cargo ? `data-sellar="${cargo}:${escapar(d.id)}"` : 'disabled'}><i class="vp-de">${emblema(d.cargo as Cargo, 20)}</i>${dibujoA(`p-${d.id}`, 46)}<b>${escapar(d.nombre)}</b><span class="vp-efs">${efectosDe(d).map(([bueno, t]) => efecto(bueno, t)).join('')}</span></button>`;
    }).join('');
    ofrece = `${cinta(quedan ? `Puedes sellar ${quedan === 1 ? 'una' : quedan} más` : 'No te quedan huecos')}<div class="vp-solar tres">${cartas}</div>`;
  }
  return { html: `<div class="vp-archivo">${sellos}</div>${ofrece}` };
}

export function cablearPoliticas(c: ContextoPlaza): void {
  alTocar(c.cuerpo, 'data-sellar', async (v, b) => {
    const [cargo, politicaId] = v.split(':'), datos = catalogoDePoliticas(), def = datos?.catalogo.find((d) => d.id === politicaId);
    if (!datos || !(await confirmar(`Dura ${duracion(datos.reglas.duracionMinutosPorDefecto)} y es gratis. Una vez sellada no se puede quitar.`, { titulo: `¿Sellar ${def?.nombre ?? politicaId}?`, aceptar: 'Sellar' }))) return;
    await mandar(c, b, 'activarPolitica', { asentamientoId: c.asentamiento.id, cargo, politicaId });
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
