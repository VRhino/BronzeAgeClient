// Diplomacia, en la ventana de Facción: el corro de tratos (cada clase, siempre en su sitio), las propuestas como contratos en pergamino y los demás reinos. Un trato lo proponen el Rey o el
// Embajador; solo el Rey firma lo que os proponen. La lógica, en `faccionLogica.ts`.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { mostrar as avisar } from './avisos';
import { abre, cartaDeFaccion, chapa, chapaDeLazo, conSigno, dibujoDeLazo, dibujoDeTrato, escudo, ir, LAZO, lista, ROMANO, vista, type ContextoFaccion, type PestanaDeFaccion } from './faccionComun';
import { bandoDe, ciudadanosDe, claseDe, colorDeFaccion, contactos, deClase, esDeBots, frentes, laFaccion, lasDemas, miFaccion, nombreDeFaccion, noSeFirma, ofrecenPaz, plazasConocidas, plazo, proponibles, propuestas, reglasReputacion, senoraDe, soyRey, trataYo, tratoCon, tratos, type Clase, type Propuesta, type TipoPropuesta, type Trato } from './faccionLogica';
import { confirmar } from './dialogo';
import { miles } from './juegoVisual';
import { cinta, cuantos, escapar, lacre } from './piezas';
import { alTocar, contador, mandar, nombre, nombreDeRecurso, palanca, type Pintado } from './ventanaPlaza';

// ---------------------------------------------------------------- lo que se dice de cada trato

export const PROPUESTA: Record<TipoPropuesta | 'guerra' | 'paz', { nombre: string; propone: (quien: string) => string; texto: string }> = {
  comercio: { nombre: 'Acuerdo comercial', propone: (n) => `${n} propone comerciar`, texto: 'Vuestras caravanas hacen rutas en sus ciudades y las suyas en las vuestras.' },
  alianza: { nombre: 'Alianza', propone: (n) => `${n} propone una alianza`, texto: 'Os defendéis juntos y vuestras caravanas comercian.' },
  vasallaje: { nombre: 'Vasallaje', propone: (n) => `${n} quiere que seáis su vasalla`, texto: 'La vasalla paga un tributo cada minuto y su señora la defiende.' },
  anexion: { nombre: 'Anexión', propone: (n) => `${n} propone absorberos`, texto: 'Su Facción desaparece y todo lo suyo pasa a la vuestra.' },
  fusion: { nombre: 'Fusión', propone: (n) => `${n} propone que seáis un solo reino`, texto: 'Los dos reinos se hacen uno, con el escudo de quien lo propone, el nivel más alto y lo que sabéis los dos.' },
  guerra: { nombre: 'Guerra', propone: (n) => `Guerra con ${n}`, texto: '' },
  paz: { nombre: 'Paz', propone: (n) => `${n} ofrece la paz`, texto: '' },
};
export const CLASE: Record<Clase, { nombre: string; color: string; cabeza: string; texto: (p: ProyeccionJugador) => string }> = {
  alianza: { nombre: 'alianzas', color: LAZO.alianza.color, cabeza: 'Aliados con', texto: (p) => { const n = miFaccion(p)?.topeAlianzas; return n === undefined ? '' : `Os caben ${n}. El prestigio da más.`; } },
  guerra: { nombre: 'guerras', color: LAZO.guerra.color, cabeza: 'En guerra con', texto: () => 'La paz se firma con cada uno.' },
  vasallaje: { nombre: 'vasallas', color: LAZO.vasalla.color, cabeza: 'Os sirven', texto: () => 'Os pagan cada minuto, y si las atacan la guerra es también vuestra.' },
  comercio: { nombre: 'acuerdos', color: LAZO.comercio.color, cabeza: 'Comerciáis con', texto: () => 'Las aliadas y las vasallas comercian con vosotros aunque no lo firméis.' },
};
const CLASES = Object.keys(CLASE) as Clase[];
const TRIBUTOS = ['trigo', 'madera', 'piedra', 'cobre', 'estano', 'oro'];

/** Las guerras en baldas: cada señora con sus vasallas y, en la última, las que van solas. */
function porCasas(p: ProyeccionJugador, l: Trato[]): Trato[][] {
  const fr = frentes(p, l), solas = fr.filter((g) => g.length === 1).flat();
  return [...fr.filter((g) => g.length > 1), ...(solas.length ? [solas] : [])];
}
/** Cuántas rutas de tu Facción paran en ciudades de la otra. */
function rutasCon(p: ProyeccionJugador, otraId: string): number {
  const suyas = new Set(plazasConocidas(p).filter((x) => x.faccionId === otraId).map((x) => x.id));
  return p.caravanas.filter((c) => c.encargo?.modo === 'ruta' && [c.encargo.destinoAsentamientoId, ...(c.encargo.masParadas ?? []).map((x) => x.asentamientoId)].some((id) => suyas.has(id))).length;
}
/** Lo que os paga, o le pagáis, cada minuto. */
const tributo = (t: Trato): string => { const x = t.relacion?.tributo; return x ? `${t.lazo === 'senora' ? '−' : '+'}${x.cantidadPorMinuto}${dibujoA(`r-${x.recurso}`, 18)}` : ''; };
const enCiernes = (p: ProyeccionJugador): Propuesta[] => propuestas(p).filter((x) => x.recibida);
/** Lo que espera al Rey: propuestas por firmar y paces ofrecidas. */
export const diplomaciaPide = (p: ProyeccionJugador): number => (soyRey(p) ? enCiernes(p).length + ofrecenPaz(p).length : 0);

// ---------------------------------------------------------------- el corro

const LINEA: Record<Clase, [string, number, string?][]> = {
  alianza: [['#4a2a14', 11], ['#e9b850', 7], ['#8a5a1a', 7, '2.5 7']],
  comercio: [['#f7e7bf', 10], ['#477a2a', 5, '1 11']],
  guerra: [['#4a1208', 10], ['#d2402c', 5.5, '14 7']],
  vasallaje: [['#2c3138', 10, '7 13'], ['#aebac6', 5.5, '7 13']],
};

/** Varios tratos de una clase, colgados juntos de una borda como los escudos en una galera. */
function borda(p: ProyeccionJugador, clase: Clase, l: Trato[]): string {
  const fr = clase === 'guerra' ? frentes(p, l) : [], n = l.length > 10 ? l.slice(0, 9) : l, m = n.length > 3 ? Math.ceil(n.length / 2) : 3;
  const filas = fr.length === 2 && fr.every((g) => g.length < 6) ? fr : [n.slice(0, m), n.slice(m)].filter((x) => x.length), paces = clase === 'guerra' ? ofrecenPaz(p).length : 0;
  const algunos = (de: Trato[]): string => { const x = de.map((t) => nombreDeFaccion(p, t.otraId)); return escapar(lista(x.length > 3 ? [...x.slice(0, 2), 'otros'] : x)); };
  const pie = clase === 'guerra' ? `Contra ${algunos(fr.map((g) => g[0]!))}`
    : clase === 'vasallaje' ? `${l.slice(0, 4).map((t) => `<span>${tributo(t)}</span>`).join('')}<span>/min</span>`
      : clase === 'comercio' ? cuantos(l.reduce((s, t) => s + rutasCon(p, t.otraId), 0), 'ruta').replace(/^0 /, 'Sin ')
        : algunos(l);
  return `<span class="fa-borda">${filas.map((g, j) => `<span>${g.map((t) => escudo(p, t.otraId, n.length < 4 ? 52 : 42)).join('')}${l.length > 10 && j === filas.length - 1 ? `<i>+${l.length - 9}</i>` : ''}</span>`).join('')}${paces ? `<u>${paces}</u>` : ''}</span><em style="--c:${CLASE[clase].color}">${l.length} ${CLASE[clase].nombre}</em><small>${pie}</small>`;
}

/** Vuestro escudo en medio y, alrededor, con quién estáis: alianzas arriba a la izquierda, guerras arriba a la derecha, vasallaje abajo a la derecha y comercio abajo a la izquierda. */
function corro(p: ProyeccionJugador): string {
  const T = CLASES.map((clase) => ({ clase, l: deClase(p, clase) })).filter((x) => x.l.length), n = T.length, varios = T.some((x) => x.l.length > 1);
  const alto = n < 3 ? 250 : varios ? 456 : 372, cy = n < 3 ? 118 : alto / 2 - 8, cx = n === 1 ? 190 : 300, k = varios ? 0.42 : 0.48;
  const nudos = T.map(({ clase, l }, i) => {
    const izquierda = clase === 'alianza' || clase === 'comercio', arriba = clase === 'alianza' || clase === 'guerra';
    const x = n === 1 ? 410 : n === 2 ? (i ? 508 : 92) : varios ? (izquierda ? 108 : 492) : izquierda ? 92 : 508, y = n < 3 ? cy : varios ? (arriba ? 64 : 342) : arriba ? 88 : 268;
    const t = l[0]!, uno = l.length < 2, sel = uno ? `f/${t.otraId}` : `k/${clase}`;
    return {
      linea: LINEA[clase].map(([color, ancho, trazos]) => `<path d="M${cx} ${cy}L${x} ${y}" stroke="${color}" stroke-width="${ancho}"${trazos ? ` stroke-dasharray="${trazos}"` : ''}${clase === 'guerra' ? ' stroke-linecap="butt"' : ''}/>`).join(''),
      html: `<span class="fa-nudo" style="left:${(cx + (x - cx) * k) / 6}%;top:${((cy + (y - cy) * k) / alto) * 100}%">${dibujoDeLazo(p, t.lazo, t.otraId, 38)}</span>
        <button type="button" class="${uno ? '' : 'fa-varios'}" style="--x:${x / 6}%;top:${(y / alto) * 100}%" ${abre(sel)}>${uno ? `${escudo(p, t.otraId, 70)}<b>${escapar(nombreDeFaccion(p, t.otraId))}</b><em style="--c:${LAZO[t.lazo].color}">${LAZO[t.lazo].nombre}</em>${t.relacion?.tributo ? `<small>${tributo(t)}/min</small>` : ''}` : borda(p, clase, l)}</button>`,
    };
  });
  return `<div class="fa-corro" style="--al:${alto};--cy:${(cy / alto) * 100}%;--cx:${cx / 6}%"><svg viewBox="0 0 600 ${alto}" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke-linecap="round">${nudos.map((x) => x.linea).join('')}</svg>
    <span class="fa-centro">${escudo(p, p.faccionId!, 104)}</span>${nudos.map((x) => x.html).join('')}${n ? '' : '<p>Todavía no tratáis con nadie</p>'}</div>`;
}

// ---------------------------------------------------------------- los contratos

const pareja = (p: ProyeccionJugador, izquierda: string, tipo: string, otraId: string, derecha: string, alto: number, ella = false): string =>
  `<div class="fa-pare">${escudo(p, izquierda, 58)}${dibujoDeTrato(p, tipo, otraId, alto, ella)}${escudo(p, derecha, 58)}</div>`;

/** Una propuesta en curso, con lo que puedes hacer con ella. */
function contrato(p: ProyeccionJugador, x: Propuesta): string {
  const yo = p.faccionId!, otra = escapar(nombreDeFaccion(p, x.otraId)), D = PROPUESTA[x.tipo], impide = x.recibida ? noSeFirma(p, x) : '';
  const cuota = x.tributo ? `${x.tributo.cantidadPorMinuto} de ${nombreDeRecurso(x.tributo.recurso)} por minuto` : '';
  const texto = x.tipo === 'fusion' ? `Los dos reinos se harían uno, «${escapar(x.nombre ?? '')}», con ${x.reyId === p.heroeId ? 'tu persona' : nombre(p, x.reyId ?? '')} en el trono.`
    : x.tipo === 'anexion' && x.recibida ? 'Tu Facción desaparecería y todo lo vuestro pasaría a la suya.'
      : x.tipo === 'vasallaje' ? (x.recibida ? `Le pagaríais ${cuota}, y ella os defendería.` : `Os pagaría ${cuota}, y vosotros la defenderíais.`) : D.texto;
  return `<div class="me-perg fa-prop">${pareja(p, x.recibida ? x.otraId : yo, x.tipo, x.otraId, x.recibida ? yo : x.otraId, 66, x.recibida)}<h3>${x.recibida ? D.propone(otra) : `${D.nombre} con ${otra}`}</h3>
    <p>${texto} ${x.recibida ? '' : 'Falta su respuesta. '}${plazo(x.expiraEn, p.instante).replace(/^c/, 'C')}.</p>
    <div class="fa-firma">${!x.recibida ? ((x.tipo === 'fusion' ? soyRey(p) : trataYo(p)) ? `<button type="button" class="vp-liso mal" data-fa-retira="${escapar(x.id)}">Retirarla</button>` : '')
    : soyRey(p) ? `${impide ? '' : `<button type="button" class="fa-lac" data-fa-firma="${escapar(x.id)}">${lacre('Firmar', 'r')}</button>`}<button type="button" class="vp-liso mal" data-fa-rechaza="${escapar(x.id)}">Rechazar</button>` : '<small>Solo el Rey puede firmarla.</small>'}</div>${impide ? `<small class="fa-mot">${escapar(impide)}</small>` : ''}</div>`;
}
const paz = (p: ProyeccionJugador, { otraId }: Trato): string => {
  const n = escapar(nombreDeFaccion(p, otraId));
  return `<div class="me-perg fa-prop">${pareja(p, otraId, 'paz', otraId, p.faccionId!, 70)}<h3>${n} ofrece la paz</h3><p>Ya la ha firmado. Si la firmáis también, vuestra guerra acaba.</p><div class="fa-firma">${trataYo(p) ? `<button type="button" class="fa-lac" data-fa-paz="${escapar(otraId)}">${lacre('Firmar', 'r')}</button>` : '<small>La firma el Rey o el Embajador.</small>'}</div></div>`;
};
/** Hasta dos, enteras; más, en rollos que se abren al tocarlos. */
const montones = (p: ProyeccionJugador, titulo: string, l: Propuesta[]): string => !l.length ? '' : cinta(titulo) + (l.length < 3 ? l.map((x) => contrato(p, x)).join('')
  : `<div class="fa-rollos">${l.map((x) => `<button type="button" ${abre(`c/${x.id}`)}>${escudo(p, x.otraId, 40)}${dibujoDeTrato(p, x.tipo, x.otraId, 34, x.recibida)}<span><b>${escapar(nombreDeFaccion(p, x.otraId))}</b>${PROPUESTA[x.tipo].nombre}, ${plazo(x.expiraEn, p.instante)}.</span></button>`).join('')}</div>`);

// ---------------------------------------------------------------- las fichas

const vuelta = (texto: string, sel: string): string => `<div class="fa-vuelve"><button type="button" ${ir('diplomacia', sel)}>‹ ${texto}</button></div>`;

/** Todos los de una clase: en las guerras, por frentes. */
function fichaDeClase(p: ProyeccionJugador, clase: Clase): string {
  const l = deClase(p, clase), D = CLASE[clase];
  const cercadas = new Map((p.cercos ?? []).filter((c) => c.defensoraId === p.faccionId).map((c) => [c.atacanteId, c.asentamientoId]));
  const debajo = (t: Trato): string => {
    if (clase === 'comercio') { const n = rutasCon(p, t.otraId); return n ? cuantos(n, 'ruta') : '<em class="r">Sin rutas</em>'; }
    if (clase === 'vasallaje') return `<span>${tributo(t)}/min</span>`;
    const suya = cercadas.get(t.otraId), firmo = t.relacion?.pazPropuestaPor;
    return firmo === t.otraId ? '<em>Ofrece la paz</em>' : firmo ? 'Falta su firma' : suya && clase === 'guerra' ? `<em class="r">Cerca ${escapar(plazasConocidas(p).find((x) => x.id === suya)?.nombre ?? 'una ciudad')}</em>` : `Nivel ${laFaccion(p, t.otraId)?.nivel ?? '?'}`;
  };
  const balda = (g: Trato[]): string => `<div class="fa-balda">${g.map((t) => cartaDeFaccion(p, t.otraId, debajo(t), abre(`f/${t.otraId}`))).join('')}</div>`;
  return `<div class="bp-fc">${dibujoDeLazo(p, l[0]!.lazo, l[0]!.otraId, 78)}<span><b>${D.cabeza} ${cuantos(l.length, 'reino')}</b><small>${D.texto(p)}</small></span></div>
    ${clase === 'guerra' ? porCasas(p, l).map((g) => `<div class="fa-frente">${senoraDe(p, g[1]?.otraId ?? '') === g[0]!.otraId ? `<h4 class="bp-h4">${escapar(nombreDeFaccion(p, g[0]!.otraId))} y ${g.length > 2 ? 'sus vasallas' : 'su vasalla'}</h4>` : ''}${balda(g)}</div>`).join('') : balda(l)}`;
}

/** Lo que tenéis firmado con ella y lo que se puede hacer con ello. */
function firmado(p: ProyeccionJugador, id: string, t: Trato): string {
  const b = (texto: string, atributo: string, clase = ' mal'): string => `<button type="button" class="vp-liso${clase}" ${atributo}="${escapar(id)}">${texto}</button>`, firmo = t.relacion?.pazPropuestaPor;
  const acuerdo = miFaccion(p)?.acuerdosComerciales?.some((x) => x.faccionId === id) ? b('Romper el acuerdo', 'data-fa-rompe-acuerdo') : '';
  const l = t.lazo === 'alianza' ? b('Romper la alianza', 'data-fa-rompe') : t.lazo === 'vasalla' ? b('Darle la libertad', 'data-fa-rompe', '') : t.lazo === 'senora' ? b('Rebelarse', 'data-fa-rompe')
    : t.lazo === 'guerra' ? (firmo && firmo !== id ? '<span class="bp-si">Has ofrecido la paz. Falta su firma.</span>' : b(firmo ? 'Firmar la paz' : 'Ofrecer la paz', 'data-fa-paz', ' fa-si')) : '';
  return `<h4 class="bp-h4">${t.lazo === 'guerra' ? 'La guerra' : 'Lo que tenéis firmado'}</h4><div class="bp-act">${l}${acuerdo}</div>`;
}

/** Lo que se sabe de una Facción y lo que podéis hacer con ella. */
function fichaDeFaccion(p: ProyeccionJugador, id: string): string {
  const f = laFaccion(p, id);
  if (!f) return '<p class="fa-nadie">Ese reino ya no está.</p>';
  const t = tratoCon(p, id), trato = trataYo(p), n = escapar(f.nombre), entera = p.facciones.some((x) => x.id === id), suyas = plazasConocidas(p).filter((x) => x.faccionId === id), capital = suyas.find((x) => x.id === f.capitalId);
  const chapas = `${chapaDeLazo(p, id)}${t && t.lazo !== 'comercio' && miFaccion(p)?.acuerdosComerciales?.some((x) => x.faccionId === id) ? chapa(LAZO.comercio.nombre, LAZO.comercio.color) : ''}${esDeBots(p, id) ? chapa('De bots', '#6b5638') : ''}`;
  const clase = t && claseDe(t.lazo), hermanas = clase ? deClase(p, clase).length : 0, q = proponibles(p, id), liga = f.liga;
  const derrota = f.derrotadaPor === undefined ? '' : f.derrotadaPor ? `La derrotó ${escapar(nombreDeFaccion(p, f.derrotadaPor))}.` : 'Ha desaparecido.';
  const sabido = entera
    ? `<div class="bp-cif"><span>Nivel<b>${f.nivel}</b></span><span>${dibujoA('compania', 24)}<b>${ciudadanosDe(p, id)}</b>ciudadanos</span>${f.prestigio === undefined ? '' : `<span>${dibujoA('laurel', 24)}<b>${miles(f.prestigio)}</b>prestigio</span>`}<span>Reputación<b class="${(f.reputacion ?? 0) < 0 ? 'bp-rojo' : 'bp-verde'}">${conSigno(f.reputacion ?? 0)}</b></span></div>
      ${suyas.length ? `<div class="fa-suyas">${suyas.map((x) => `<button type="button" data-fa-mapa="${x.posicion.x},${x.posicion.y}">${dibujoDeCiudad(p, id, x.nivel, 44)}<b>${escapar(x.nombre || x.id)}</b><small>Nivel ${ROMANO[x.nivel] ?? x.nivel}</small></button>`).join('')}</div>` : ''}
      <p class="fa-pie">${liga ? `Está en una Liga por ${liga.tieneVasallaje ? 'vasallaje' : 'alianza'} con ${escapar(lista(liga.miembrosIds.filter((x) => x !== id).map((x) => (x === p.faccionId ? 'vosotros' : nombreDeFaccion(p, x)))))}${liga.granReyId === id ? ', y su Rey es Gran Rey' : liga.granReyId ? `, bajo el Gran Rey de ${escapar(nombreDeFaccion(p, liga.granReyId))}` : ''}. ` : ''}${f.admiteOtrasEnAtaques ? 'Deja que cualquiera se una a sus ataques.' : ''}</p>` : '';
  return `${hermanas > 1 ? vuelta(`${clase === 'comercio' ? 'Los' : 'Las'} ${hermanas} ${CLASE[clase!].nombre}`, `k/${clase}`) : ''}<div class="bp-fc">${escudo(p, id, 92)}<span><b>${n}</b>${chapas}
      <small>${entera ? `Rey: ${f.reyId ? nombre(p, f.reyId) : 'sin designar'}. ${f.embajadorId ? `Embajador: ${nombre(p, f.embajadorId)}.` : 'Sin Embajador.'}${capital ? ` Capital: ${escapar(capital.nombre)}.` : ''}` : `Aún no habéis tenido contacto. Solo se sabe que es de nivel ${f.nivel} y tiene ${cuantos(ciudadanosDe(p, id), 'ciudadano')}.`}</small>${derrota ? `<small>${derrota}</small>` : ''}</span></div>
    ${sabido}${t && trato ? firmado(p, id, t) : ''}
    ${q.length ? `<h4 class="bp-h4">Qué le propones</h4><div class="fa-tipos">${q.map(([tipo, impide]) => `<button type="button" class="${tipo === 'guerra' ? 'r' : ''}" ${tipo === 'guerra' ? `data-fa-guerra="${escapar(id)}"` : ir('diplomacia', `n/${tipo}/${id}`)}${impide ? ' disabled' : ''}>${dibujoDeTrato(p, tipo, id, 54)}<b>${PROPUESTA[tipo].nombre}</b>${impide ? `<small>${impide}</small>` : ''}</button>`).join('')}</div>`
    : trato || f.derrotadaPor !== undefined ? '' : '<p class="fa-pie">Los tratos los llevan el Rey y el Embajador.</p>'}`;
}
/** La miniatura de una ciudad con el color de su Facción. */
export const dibujoDeCiudad = (p: ProyeccionJugador, faccionId: string, nivel: number, alto: number): string => dibujoA(`ciudad${Math.min(5, Math.max(1, nivel))}`, alto, faccionId === p.faccionId ? '' : colorDeFaccion(p, faccionId));

/** La propuesta que se está redactando. */
let borrador = { recurso: 'trigo', cantidad: 10, nombre: '', reyMio: true };
const TOPE_TRIBUTO = 200;

function fichaNueva(p: ProyeccionJugador, tipo: TipoPropuesta, id: string): string {
  const D = PROPUESTA[tipo], n = escapar(nombreDeFaccion(p, id)), yo = p.faccionId!, b = borrador, suRey = laFaccion(p, id)?.reyId, falta = tipo === 'fusion' && !b.nombre.trim();
  const dias = bloqueDeDatos<{ caducidadDias: number }>(tipo === 'anexion' ? 'ANEXION' : tipo === 'fusion' ? 'FUSION' : 'RELACION_PROPUESTA')?.caducidadDias;
  return `${vuelta(n, `f/${id}`)}<div class="me-perg fa-prop">${pareja(p, yo, tipo, id, id, 74)}<h3>${D.nombre} con ${n}</h3><p>${tipo === 'vasallaje' ? 'Os paga un tributo cada minuto y la defendéis: una guerra contra ella es una guerra contra vosotros.' : D.texto}</p>
    ${tipo === 'vasallaje' ? `<div class="fa-trib">${TRIBUTOS.map((r) => `<button type="button" data-fa-tributo="${r}" aria-pressed="${b.recurso === r}" aria-label="${nombreDeRecurso(r)}">${dibujoA(`r-${r}`, 32)}</button>`).join('')}</div><div class="bp-lin">${contador(b.cantidad, 'tributo', 'tributo', TOPE_TRIBUTO)}<small>de ${nombreDeRecurso(b.recurso)} por minuto</small></div>` : ''}
    ${tipo === 'fusion' ? `<div class="bp-edi"><label for="fa-nombre">Cómo se llamará</label><input id="fa-nombre" type="text" maxlength="32" value="${escapar(b.nombre)}" placeholder="Hasta 32 letras" data-fa-nombre autocomplete="off"></div>
      <div class="fa-dosrey">${([[true, yo, 'Tú'], [false, id, suRey ? nombre(p, suRey) : '']] as const).map(([mio, de, quien]) => `<button type="button" data-fa-rey="${mio ? 'yo' : ''}" aria-pressed="${b.reyMio === mio}">${escudo(p, de, 40)}<span><small>Rey</small><b>${quien}</b></span></button>`).join('')}</div>` : ''}
    <div class="fa-firma"><button type="button" class="fa-lac" data-fa-sella="${tipo}/${escapar(id)}"${falta ? ' disabled' : ''}>${lacre('Sellar y enviar', 'r')}</button><button type="button" class="vp-liso" ${ir('diplomacia', `f/${id}`)}>Dejarlo</button></div><small>${falta ? 'Ponle nombre para poder enviarla.' : dias ? `Tiene ${cuantos(dias, 'día')} para contestar.` : ''}</small></div>`;
}

// ---------------------------------------------------------------- la pestaña

let busca = '', sinBots = false;

function pintar(p: ProyeccionJugador): Pintado {
  const todas = propuestas(p), paces = ofrecenPaz(p), q = busca.trim().toLowerCase(), vistas = contactos(p), con = new Set(tratos(p).map((t) => t.otraId));
  const otras = lasDemas(p).filter((f) => (q || !con.has(f.id)) && (!sinBots || !esDeBots(p, f.id)) && f.nombre.toLowerCase().includes(q)), cerca = otras.filter((f) => vistas.has(f.id)), lejos = otras.filter((f) => !vistas.has(f.id));
  const cartas = (l: typeof otras): string => l.map((f) => cartaDeFaccion(p, f.id, con.has(f.id) ? LAZO[tratoCon(p, f.id)!.lazo].nombre : f.derrotadaPor !== undefined ? 'Derrotada' : `Nivel ${f.nivel}`, abre(`f/${f.id}`))).join('');
  const html = `${corro(p)}${trataYo(p) ? '' : '<p class="fa-pie">Los tratos los llevan el Rey y el Embajador.</p>'}
    ${paces.length > 2 ? `<div class="fa-rollos"><button type="button" ${ir('diplomacia', 'k/guerra')}>${dibujoDeTrato(p, 'paz', paces[0]!.otraId, 40)}<span><b>${paces.length} reinos ofrecen la paz</b>${escapar(lista(paces.map((t) => nombreDeFaccion(p, t.otraId))))}.</span></button></div>` : paces.map((t) => paz(p, t)).join('')}
    ${montones(p, 'Os proponen', todas.filter((x) => x.recibida))}${montones(p, 'Habéis propuesto', todas.filter((x) => !x.recibida))}
    ${cinta('Los demás reinos')}<div class="fa-busca"><input type="search" value="${escapar(busca)}" placeholder="Buscar un reino" aria-label="Buscar un reino" data-fa-busca autocomplete="off"><span class="fa-pal">Sin bots${palanca(sinBots, 'Sin bots', 'data-fa-bots')}</span></div>
    ${cerca.length ? `<h4 class="bp-h4">Los conocéis</h4><div class="fa-balda">${cartas(cerca)}</div>` : ''}${lejos.length ? `<h4 class="bp-h4">Sin contacto: solo os suenan</h4><div class="fa-balda fa-lejos">${cartas(lejos)}</div>` : ''}${otras.length ? '' : `<p class="fa-nadie">${q ? 'Ningún reino se llama así.' : 'No hay ninguno más.'}</p>`}`;
  const [que, ...resto] = vista.sel.split('/'), id = resto.join('/');
  if (que === 'k' && deClase(p, id as Clase).length) return { html, ficha: fichaDeClase(p, id as Clase) };
  if (que === 'f') return { html, ficha: fichaDeFaccion(p, id) };
  if (que === 'n') return { html, ficha: fichaNueva(p, resto[0] as TipoPropuesta, resto.slice(1).join('/')) };
  const x = que === 'c' && todas.find((y) => y.id === id);
  return x ? { html, ficha: contrato(p, x) } : { html };
}

function cablear(c: ContextoFaccion): void {
  const { proyeccion: p, cuerpo, repintar } = c, yo = p.faccionId, de = (id: string): string => nombreDeFaccion(p, id), una = (id: string): Propuesta | undefined => propuestas(p).find((x) => x.id === id);
  const cierra = (sel = ''): void => { vista.sel = sel; repintar(); };
  // la que se firma, rechaza o retira es de una de las tres listas del motor
  const orden = (x: Propuesta, verbo: 'responder' | 'retirar'): string => `${verbo}${x.tipo === 'anexion' ? 'Anexion' : x.tipo === 'fusion' ? 'Fusion' : 'Relacion'}`;
  alTocar(cuerpo, 'data-fa-firma', async (id, b) => {
    const x = una(id);
    if (!x) return;
    const quien = de(x.otraId), seguro = x.tipo === 'vasallaje' ? `Pasáis a ser su vasalla: le pagaréis el tributo cada minuto y solo lo podréis dejar rebelándoos, que es la guerra contra ella y sus demás vasallas. Una guerra contra vosotros será también contra ella.`
      : x.tipo === 'anexion' ? `Tu Facción desaparece y todo lo vuestro pasa a ${quien}. No tiene vuelta atrás.` : x.tipo === 'fusion' ? `Las dos Facciones desaparecen y nace «${x.nombre}». No tiene vuelta atrás.` : '';
    if (seguro && !(await confirmar(seguro, { titulo: `¿Firmar con ${quien}?`, aceptar: 'Firmar', peligro: true }))) return;
    if (await mandar(c, b, orden(x, 'responder'), { propuestaId: x.id, aceptar: true })) { avisar(`Firmado: ${PROPUESTA[x.tipo].nombre.toLowerCase()} con ${quien}.`); cierra(); }
  });
  alTocar(cuerpo, 'data-fa-rechaza', async (id, b) => { const x = una(id); if (x && await mandar(c, b, orden(x, 'responder'), { propuestaId: id, aceptar: false })) cierra(); });
  alTocar(cuerpo, 'data-fa-retira', async (id, b) => { const x = una(id); if (x && await mandar(c, b, orden(x, 'retirar'), { propuestaId: id })) cierra(); });
  alTocar(cuerpo, 'data-fa-paz', (id, b) => { const r = tratoCon(p, id)?.relacion; if (r) void mandar(c, b, 'proponerPaz', { relacionId: r.id, faccionId: yo }); });
  alTocar(cuerpo, 'data-fa-rompe-acuerdo', async (id, b) => {
    if (await confirmar('Es inmediato. Las rutas que lleven a sus ciudades se anulan al llegar, salvo que os una una alianza o un vasallaje.', { titulo: `¿Romper el acuerdo con ${de(id)}?`, aceptar: 'Romperlo', peligro: true })) void mandar(c, b, 'romperAcuerdoComercial', { faccionAId: yo, faccionBId: id });
  });
  alTocar(cuerpo, 'data-fa-rompe', async (id, b) => {
    const t = tratoCon(p, id), quien = de(id), R = reglasReputacion();
    if (!t?.relacion) return;
    if (t.lazo === 'senora') {
      if (await confirmar(`Empieza una guerra contra ${quien} y sus demás vasallas, y se anulan vuestros trueques con ellas. ${R ? `${quien} pierde ${-R.penalizacionRebelionParaSenora} de reputación. ` : ''}No tiene vuelta atrás.`, { titulo: `¿Rebelarse contra ${quien}?`, aceptar: 'Rebelarse', peligro: true })) void mandar(c, b, 'rebelionVasallo', { relacionId: t.relacion.id });
      return;
    }
    const x = t.relacion.tributo, libera = t.lazo === 'vasalla';
    const texto = libera ? `${x ? `Dejáis de cobrar ${x.cantidadPorMinuto} de ${nombreDeRecurso(x.recurso)} por minuto. ` : ''}${R ? `Ganáis ${R.bonusLiberarVasalloVoluntario} de reputación.` : ''}`
      : `Es inmediato${R ? ` y perdéis ${-R.penalizacionRomperAlianza} de reputación. Si le declaráis la guerra antes de ${cuantos(R.ventanaGuerraTrasRomperAlianzaDias, 'día')}, perdéis otros ${-R.penalizacionGuerraTrasRomperAlianza}` : ''}.`;
    if (await confirmar(texto, { titulo: libera ? `¿Dar la libertad a ${quien}?` : `¿Romper la alianza con ${quien}?`, aceptar: libera ? 'Liberarla' : 'Romperla', peligro: !libera })) void mandar(c, b, 'romperRelacion', { relacionId: t.relacion.id, iniciadorFaccionId: yo });
  });
  alTocar(cuerpo, 'data-fa-guerra', async (id, b) => {
    const bando = bandoDe(p, id), rotos = bando.filter((x) => tratoCon(p, x)).length;
    const texto = `${bando.length > 1 ? `Entráis en guerra con ${lista(bando.map(de))}, porque el vasallaje los arrastra a todos` : 'Empieza al momento'}${rotos ? `, y se ${rotos > 1 ? 'rompen vuestros acuerdos' : 'rompe vuestro acuerdo'}` : ''}. Con cada uno acaba solo si los dos firmáis la paz.`;
    if (await confirmar(texto, { titulo: `¿Declarar la guerra a ${de(id)}?`, aceptar: 'Declararla', peligro: true })) void mandar(c, b, 'declararGuerra', { faccionAId: yo, faccionBId: id });
  });
  // la propuesta que se redacta
  const cambia = (x: Partial<typeof borrador>): void => { borrador = { ...borrador, ...x }; repintar(); };
  alTocar(cuerpo, 'data-fa-tributo', (recurso) => cambia({ recurso }));
  const mueve = (paso: 1 | -1): void => cambia({ cantidad: Math.max(1, Math.min(TOPE_TRIBUTO, borrador.cantidad + paso * (borrador.cantidad + paso > 20 ? 5 : 1))) });
  alTocar(cuerpo, 'data-menos', () => mueve(-1));
  alTocar(cuerpo, 'data-mas', () => mueve(1));
  alTocar(cuerpo, 'data-fa-rey', (x) => cambia({ reyMio: x === 'yo' }));
  cuerpo.querySelector<HTMLInputElement>('[data-fa-nombre]')?.addEventListener('input', (ev) => cambia({ nombre: (ev.target as HTMLInputElement).value }));
  alTocar(cuerpo, 'data-fa-sella', async (x, b) => {
    const [tipo, ...resto] = x.split('/') as [TipoPropuesta, ...string[]], id = resto.join('/'), dos = { faccionAId: yo, faccionBId: id }, { recurso, cantidad, nombre: nuevoNombre, reyMio } = borrador;
    const bien = await (tipo === 'comercio' ? mandar(c, b, 'proponerAcuerdoComercial', dos)
      : tipo === 'anexion' ? mandar(c, b, 'proponerAnexion', dos)
        : tipo === 'fusion' ? mandar(c, b, 'proponerFusion', { ...dos, nuevoNombre: nuevoNombre.trim(), nuevoReyId: reyMio ? p.heroeId : laFaccion(p, id)?.reyId })
          : mandar(c, b, 'proponerRelacion', { tipo, ...dos, ...(tipo === 'vasallaje' ? { tributoRecurso: recurso, tributoCantidad: cantidad } : {}) }));
    if (!bien) return;
    borrador = { recurso: 'trigo', cantidad: 10, nombre: '', reyMio: true };
    avisar(`Enviada. Falta que la firme el Rey de ${de(id)}.`);
    cierra();
  });
  cuerpo.querySelector<HTMLInputElement>('[data-fa-busca]')?.addEventListener('input', (ev) => { busca = (ev.target as HTMLInputElement).value; repintar(); });
  alTocar(cuerpo, 'data-fa-bots', () => { sinBots = !sinBots; repintar(); });
}

export const PESTANA_DIPLOMACIA: PestanaDeFaccion = { pintar, cablear, soltar: () => { busca = ''; } };
