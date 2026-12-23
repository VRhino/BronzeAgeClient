// Salir al mundo › Quién viene: tu Séquito, quién puede unirse, los ejércitos que se preparan aquí y, en el tuyo, quién va y quién lo pide.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA } from '../dibujos/dibujos';
import type { ContratoMercenario } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { esPeticionNueva, tropaDe } from './ejercitos';
import { textoEnTiempoReal } from './estadoCliente';
import { mercenariosParaEjercito, puedeQuitarle } from './mercenarios';
import { acto, cinta, cuantos, escapar, lacre, tropa } from './piezas';
import { abiertas, admiteEjercito, dejarEntrar, elegidas, enLaPuerta, quienEntra, quienes, sale, seleccion, sequitoAqui, tePasas, type Fila, type QuienEntra, type Salida } from './salidaLogica';
import { escuadrasQueLleva } from './sequitoLleva';
import { alTocar, mandar, nombre, palanca, persona } from './ventanaPlaza';
import type { ContextoSalida } from './ventanaSalida';

const uno = (p: ProyeccionJugador, id: string, sub: string, tropas: string[] | null, fin = '', merc = false): string =>
  `<div class="st-int${merc ? ' st-sub' : ''}">${persona(p, id, merc ? 62 : 72, merc ? 'm' : '')}<span class="st-que"><b>${nombre(p, id)}</b>${sub ? `<small>${sub}</small>` : ''}<span class="st-tris">${tropas === null ? '' : tropas.map((t) => tropa(t, 36)).join('') || '<small>Sin tropa</small>'}</span></span>${fin}</div>`;

/** La plaza que se quedaría guardando un mercenario tuyo: en la que estáis, si es de tu Facción, o, desde un campamento, la tuya. */
function plazaQueGuarda({ p, l }: Salida): string | undefined {
  const casa = p.heroe.residenciaId?.startsWith('as-') ? p.heroe.residenciaId : undefined;
  return !p.faccionId ? undefined : l.tipo === 'campamento' ? casa : l.tipo === 'residencia' || (l.tipo === 'plazaAjena' && l.asentamiento.faccionId === p.faccionId) ? l.asentamiento.id : undefined;
}

function htmlSequito(s: Salida): string {
  const { p, l, c } = s;
  return sequitoAqui(s).map((m) => {
    const va = sale(s, m), id = escapar(m.mercenarioId), puede = va ? c !== undefined || plazaQueGuarda(s) !== undefined : c === undefined || m.disponibleParaEjercito === true;
    return uno(p, m.mercenarioId, va ? 'Viene contigo' : m.orden?.tipo !== 'guardar' ? 'Se queda aquí' : l.tipo === 'campamento' ? 'Se queda en tu ciudad' : 'Se queda guardando la ciudad', escuadrasQueLleva(m).map((x) => x.tropaId), puede ? palanca(va, `Que venga ${nombre(p, m.mercenarioId)}`, `data-sequito="${id}"`) : '', true);
  }).join('');
}

/** Los que van, el Líder el primero, y debajo de ti tu Séquito. `fuera`: los que se pintan aparte. */
function htmlVan(s: Salida, fuera: string[] = []): string {
  const { p } = s, van = quienes(s), lider = van[0]!;
  const papel = (x: Fila): string => (x.yo ? (x === lider ? 'Tú, el Líder' : 'Tú') : x === lider ? 'El Líder' : '');
  return van.filter((x) => !fuera.includes(x.id)).map((x) => uno(p, x.id, papel(x), x.hombres === null && !x.tropas.length ? null : x.tropas, '', x.aSueldo) + (x.yo ? htmlSequito(s) : '')).join('');
}

function htmlEjercito(s: Salida): string {
  const { p } = s, c = s.c!, { van, libres } = mercenariosParaEjercito(p, c), piden = c.soyLider ? c.peticiones.filter((x) => x.expiraEn > p.instante) : [];
  const suelto = (m: ContratoMercenario, va: boolean): string => uno(p, m.mercenarioId, va ? 'Viene con el ejército' : 'Sin órdenes', escuadrasDe(p, m), !va || puedeQuitarle(p, m) ? palanca(va, `Que venga ${nombre(p, m.mercenarioId)}`, `data-a-sueldo="${escapar(m.mercenarioId)}"`) : '', true);
  return `${piden.length ? cinta('Piden unirse') + piden.map((x) => uno(p, x.heroeId, `Espera ${textoEnTiempoReal(x.expiraEn - p.instante)}`, x.tropaIds.filter(Boolean), `<span class="st-dosb">${acto('Aceptar', `data-pide="${escapar(x.heroeId)}" data-si`, { clase: 'fuerte' })}${acto('No', `data-pide="${escapar(x.heroeId)}"`)}</span>`)).join('') : ''}
    ${cinta(c.soyLider ? 'Tu ejército' : `El ejército de ${nombre(p, c.liderId)}`)}${htmlVan(s, van.map((x) => x.mercenarioId))}
    ${van.length + libres.length ? cinta('A sueldo de la ciudad') + van.filter((m) => !piden.some((x) => x.heroeId === m.mercenarioId)).map((m) => suelto(m, true)).join('') + libres.map((m) => suelto(m, false)).join('') : ''}`;
}
const escuadrasDe = (p: ProyeccionJugador, m: ContratoMercenario): string[] => (p.heroesVisibles.find((h) => h.heroeId === m.mercenarioId)?.escuadrasQueLleva ?? escuadrasQueLleva(m)).map((x) => x.tropaId);

const OPCIONES: [QuienEntra, string, string, string][] = [['nadie', 'Nadie', 'Sales ya', 'puerta'], ['aceptar', 'Quien quiera', 'Entran solos', 'ejercito'], ['preguntar', 'Con permiso', 'Tú decides uno a uno', 'columna']];

export function htmlSalidaGente(s: Salida): string {
  const { p, l } = s;
  if (s.c) return htmlEjercito(s);
  const sequito = htmlSequito(s), van = quienes(s).length > 1 ? cinta('Tu columna') + htmlVan(s) : sequito && cinta('Tu Séquito') + sequito;
  const preparan = abiertas(s).map((x) => {
    const pedido = x.peticiones.some((y) => y.heroeId === p.heroeId && y.expiraEn > p.instante), pide = x.politicaDeUnion === 'preguntar', lider = x.integrantes[0];
    return uno(p, x.liderId, pide ? 'Decide a quién deja' : 'Entra quien quiera', lider ? lider.tropaIds.filter(Boolean) : null, pedido ? lacre('Pedido', 'a') : acto(pide ? 'Pedir unirme' : 'Unirme', `data-unirme="${escapar(x.id)}"`, { clase: pide ? '' : 'fuerte', apagado: tePasas(s) }));
  }).join('');
  const puerta = enLaPuerta(s).map((x) => uno(p, x.liderId ?? '', `Espera a la puerta con ${cuantos(x.participantes.length, 'héroe')}`, x.liderId ? tropaDe(p, x, x.liderId)?.map((t) => t.tropaId) ?? null : null, acto('Unirme', `data-a-la-puerta="${escapar(x.id)}"`, { clase: 'fuerte', apagado: tePasas(s) || !elegidas(s).length }))).join('');
  return `${puerta && cinta('Ya en marcha') + puerta}${van}
    ${admiteEjercito(p, l) ? `${cinta('¿Puede unirse alguien más?')}<div class="st-tras">${OPCIONES.map(([q, n, t, d]) => `<button type="button" data-entra="${q}" aria-pressed="${quienEntra() === q}">${dibujoA(d, 44)}<b>${n}</b><small>${t}</small></button>`).join('')}</div>${preparan ? cinta('Otros se preparan aquí') + preparan : ''}`
      : p.faccionId ? '' : `<p class="st-nota">${dibujo('territorio')}Sin Facción, nadie más puede unirse a ti.</p>`}`;
}

export function cablearSalidaGente(s: ContextoSalida): void {
  const { p, c, cuerpo, ejecutar, repintar } = s, { heroeId } = p;
  alTocar(cuerpo, 'data-entra', (q) => { dejarEntrar(q as QuienEntra); repintar(); });
  alTocar(cuerpo, 'data-unirme', (convocatoriaId, b) => void mandar(s, b, 'unirseAConvocatoria', { heroeId, convocatoriaId, ...seleccion(s) }));
  alTocar(cuerpo, 'data-a-la-puerta', async (ejercitoId, b) => { if (await mandar(s, b, 'unirseAEjercito', { ejercitoId, asentamientoId: p.heroe.residenciaId, heroeId, ...seleccion(s) })) s.cerrar(); });
  alTocar(cuerpo, 'data-pide', (solicitanteId, b) => void mandar(s, b, 'responderPeticionDeConvocatoria', { heroeId, convocatoriaId: c?.id, solicitanteId, aceptar: b.hasAttribute('data-si') }));
  alTocar(cuerpo, 'data-a-sueldo', (id, b) => void (b.getAttribute('aria-checked') === 'true' ? mandar(s, b, 'terminarOrdenMercenario', { mercenarioIds: [id] }) : mandar(s, b, 'ordenarMercenario', { mercenarioIds: [id], tipo: 'unirse', objetivo: { convocatoriaId: c?.id } })));
  alTocar(cuerpo, 'data-sequito', async (id, b) => {
    const m = sequitoAqui(s).find((x) => x.mercenarioId === id), plaza = plazaQueGuarda(s);
    if (!m) return;
    if (!sale(s, m)) { void (c ? mandar(s, b, 'anadirAlEjercito', { mercenarioId: id }) : mandar(s, b, 'ordenarMercenario', { mercenarioIds: [id], tipo: 'unirse', objetivo: { heroeId } })); return; }
    // del ejército se quita a quien se añadió a él; quien ya venía contigo se queda guardando la plaza
    b.toggleAttribute('disabled', true);
    const no = c ? await ejecutar('quitarDelEjercito', { mercenarioId: id }) : '';
    b.toggleAttribute('disabled', false);
    if (no === null) return;
    if (plaza) void mandar(s, b, 'ordenarMercenario', { mercenarioIds: [id], tipo: 'guardar', objetivo: { asentamientoId: plaza } });
    else if (no) mostrarAviso(no, true);
  });
}

/** Las peticiones vivas a tu ejército de las que aún no se te avisó. */
export function peticionesPorAvisar(p: ProyeccionJugador): { heroeId: string; expiraEn: number }[] {
  const c = (p.convocatorias ?? []).find((x) => x.id === p.miConvocatoriaId);
  return c?.soyLider ? c.peticiones.filter((x) => x.expiraEn > p.instante && esPeticionNueva(x.heroeId, x.expiraEn)) : [];
}
