// La ventana «Almacén»: lo guardado, los talleres, la reserva del Tesorero y lo que va y viene del carro. Su CSS, en `estilos/ventanas.css`.
import { bloqueDeDatos, catalogoDeTecnologia, nivelesDeEdificio, type ProyeccionJugador } from '../apiCliente';
import { dibujoA, figura } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento, Edificio } from '../tiposDominio';
import type { VentanaPuerta } from './accionesPuerta';
import { nombreDeTecnologia } from './aedas';
import { carroDe, sitiosDentroDePlaza, type SitioAlmacen } from './almacenPuerta';
import { mostrar as mostrarAviso } from './avisos';
import { cablearCaravanasAdjuntas, htmlCaravanasAdjuntas } from './caravanasAdjuntas';
import { bienesDeConsumo } from './consumoPausado';
import { miColumna } from './ejercitos';
import type { ContextoPlaza } from './ganchos';
import { alternarRecursoDeLaBarra, barraAutomaticaActiva, estadoVisible, fijarEstadoVisible, guardarBarra, MAX_BARRA_ALMACEN, recursosDeLaBarra } from './hudPlaza';
import { enumerar } from './informeCombate';
import { ahora, cuentaAtras, duracion, miles } from './juegoVisual';
import { acto, cinta, escapar, lacre, letrero } from './piezas';
import { recetaActiva } from './recetasUnicas';
import { atributoTip } from './tipFicha';
import type { Ejecutar } from './panelCarro';
import { fijarPlazaDelTip, flujosDe, produccionBaseDe } from './tipsPlaza';
import { adoptadasDe, alTocar, candado, cifra, contador, cuantoHay, cupo, FLECHA, fila, mandar, nada, nombre, nombreDeRecurso, palanca } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

const ORDEN = Object.keys(RECURSO_NOMBRE);
const nombreDeEdificio = (tipo: string): string => EDIFICIO_NOMBRE[tipo] ?? tipo;
export const vasija = (r: string, parte: number): string => `<span class="vp-vasija" style="--l:${Math.round(Math.min(1, parte) * 100)}%">${dibujoA(`r-${r}`, 32)}</span>`;
export const lleno = (a: Asentamiento, r: string): number => { const x = a.almacen?.[r]; return x?.capacidad ? Math.min(1, x.cantidad / x.capacidad) : 0; };

// ---------------------------------------------------------------- lo guardado

let mirado = '', conTodos = false;

const BALDAS = ['Para construir y pagar', 'Para comer', 'Para los talleres', 'Para la tropa'];
const baldaDe = (r: string): number => (['madera', 'piedra', 'oro'].includes(r) ? 0 : bienesDeConsumo().includes(r) ? 1 : /^(arma|carroGuerra)/.test(r) ? 3 : 2);

const HACE_CRECER: Record<string, string> = { pesants: 'a los campesinos', artesanos: 'a los artesanos', nobleza: 'a los nobles' };
const SIRVE: Record<string, string> = { madera: 'Para casi todo lo que se construye.', piedra: 'Para murallas y edificios grandes.', oro: 'Paga edificios, tropas y fiestas.' };

function paraQue(r: string): string {
  if (SIRVE[r]) return SIRVE[r]!;
  if (baldaDe(r) === 3) return 'La gastan las tropas al reclutarse.';
  const bien = bloqueDeDatos<{ bienes?: Record<string, { categoria: string; clases: string[] }> }>('BIENES_DE_CONSUMO')?.bienes?.[r];
  if (bien) return `${bien.categoria === 'basico' ? 'Se come.' : 'Acompaña la comida y llena más.'}${bien.clases.length ? ` Hace crecer ${bien.clases.length > 2 ? 'a todos' : enumerar(bien.clases.map((x) => HACE_CRECER[x] ?? x))}.` : ' También llena los víveres de tu columna.'}`;
  const hace = Object.keys(EDIFICIO_NOMBRE).flatMap((t) => Object.values(nivelesDeEdificio(t) ?? {})).flatMap((n) => n.recetas ?? []).filter((x) => r in x.consumePorUnidad).map((x) => nombreDeRecurso(x.produce));
  return hace.length ? `Con esto se hace ${enumerar([...new Set(hace)])}.` : '';
}

type Flujo = [imagen: string, nombre: string, porMinuto: number];

/** De dónde entra y por dónde sale: el motor desglosa los edificios, la comida y el mantenimiento; lo demás va junto. */
function flujos({ proyeccion: p, asentamiento: a }: ContextoPlaza, r: string): [entra: Flujo[], sale: Flujo[]] {
  const { produce, consume } = flujosDe(a.almacen![r]!);
  const entra = (p.produccionDeAsentamiento ?? []).filter((x) => x.recurso === r).map((x): Flujo => [`e-${x.tipo}`, nombreDeEdificio(x.tipo), x.cantidadPorMinuto]);
  const resto = produce - entra.reduce((t, x) => t + x[2], 0);
  entra.push(r === 'oro' ? ['moneda', 'Impuestos', resto] : ['o-pueblo', 'Pueblos y aldeas', resto]);
  let queda = consume;
  const sale = ([['casita', 'La gente', a.comidaPoblacion?.[r]], ['defensa', 'La guarnición', a.comidaGuarnicion?.[r]], ['pilar', 'Mantenimiento', a.mantenimiento?.[r]]] as const).map(([d, quien, n]): Flujo => {
    const x = Math.min(queda, n ?? 0);
    queda -= x;
    return [d, quien, x];
  });
  sale.push(r === 'oro' ? ['c-general', 'Sueldos', queda] : ['e-fundicion', 'Talleres', queda]);
  return [entra, sale].map((l) => l.filter((x) => x[2] >= 0.05)) as [Flujo[], Flujo[]];
}

function htmlFicha(c: ContextoPlaza, r: string): string {
  const { asentamiento: a } = c, x = a.almacen![r] ?? { cantidad: 0, capacidad: 0 }, parte = lleno(a, r), { neto } = flujosDe(x), [entra, sale] = a.almacen![r] ? flujos(c, r) : [[], []];
  const lista = (titulo: string, l: Flujo[], clase: string, signo: string): string => `<div class="vp-flujo"><h4>${titulo} por min</h4>${l.map(([d, quien, n]) => `<span>${dibujoA(d, 28)}<em><b class="${clase}">${signo}${cifra(n)}</b>${escapar(quien)}</em></span>`).join('') || '<span class="vp-nada">Nada</span>'}</div>`;
  const aviso = parte >= 1 ? 'Lleno: lo que sobra se pierde.' : parte > 0.95 ? 'Casi lleno: lo que sobre se pierde.' : neto > -0.05 ? '' : x.cantidad >= 1 ? `Se acaba en ${duracion(x.cantidad / -neto)}.` : 'No queda nada.';
  const salvo = r === 'oro' && a.oroProtegido ? `<p>${miles(Math.min(x.cantidad, a.oroProtegido))} a salvo en el Tesoro: no se pueden saquear.${(a.tesoroSinSaqueoHastaMs ?? 0) > ahora() ? ` Nadie lo vuelve a saquear en ${cuentaAtras(a.tesoroSinSaqueoHastaMs)}.` : ''}</p>` : '';
  const barra = recursosDeLaBarra(a), puesto = barra.includes(r), sinSitio = !puesto && barra.length >= MAX_BARRA_ALMACEN;
  return `<div class="vp-guardado"><div class="vp-tinaja" style="--l:${Math.round(parte * 100)}%"${atributoTip('recurso', r, escapar)} tabindex="0">${dibujoA(`r-${r}`, 50)}</div>
    <div class="vp-dice"><h3>${escapar(RECURSO_NOMBRE[r] ?? r)}</h3><p><b>${miles(x.cantidad)}</b> de ${miles(x.capacidad)}</p>${aviso ? `<p><em class="vp-mal">${aviso}</em></p>` : ''}${salvo}<p>${escapar(paraQue(r))}</p></div>
    ${lista('Entra', entra, 'vp-sube', '+')}${lista('Sale', sale, 'vp-baja', '−')}
    <div class="vp-fijo"><span><b>${puesto ? 'Se ve en la barra de arriba' : sinSitio ? `En la barra de arriba caben ${MAX_BARRA_ALMACEN}` : 'No se ve en la barra de arriba'}</b></span><button type="button" class="vp-liso" data-en-la-barra="${escapar(r)}"${sinSitio ? ' disabled' : ''}>${puesto ? 'Quitarla' : 'Ponerla arriba'}</button>${barraAutomaticaActiva(a) ? '' : '<button type="button" class="vp-liso" data-barra-sola>Que la elija el juego</button>'}</div></div>`;
}

export function htmlGuardado(c: ContextoPlaza): { html: string; encima: string } {
  const { asentamiento: a } = c, almacen = a.almacen!, hay = (r: string): boolean => { const x = almacen[r]; return Boolean(x && (x.cantidad >= 1 || x.produccion || x.consumido || x.porMinuto)); };
  fijarPlazaDelTip(a);
  const todos = ORDEN.filter((r) => r in almacen), vistos = todos.filter((r) => conTodos || hay(r) || recursosDeLaBarra(a).includes(r));
  if (!todos.includes(mirado)) mirado = vistos[0] ?? 'madera';
  const celda = (r: string): string => {
    const x = almacen[r]!, { neto } = flujosDe(x), va = Math.abs(neto) < 0.05 ? '=' : neto > 0 ? `<span class="vp-sube">▲ ${cifra(neto)}</span>` : `<span class="vp-baja">▼ ${cifra(-neto)}</span>`;
    return `<button type="button" class="vp-bien${lleno(a, r) > 0.95 ? ' vp-lleno' : ''}${x.cantidad >= 1 ? '' : ' vp-cero'}" data-mirar="${r}" aria-pressed="${r === mirado}"${atributoTip('recurso', r, escapar)} aria-label="${escapar(`${RECURSO_NOMBRE[r]}: ${miles(x.cantidad)} de ${miles(x.capacidad)}`)}">${vasija(r, lleno(a, r))}<b>${miles(x.cantidad)}</b><small>${va}</small></button>`;
  };
  const caben = almacen.madera?.capacidad ?? 0, aparte = todos.filter((r) => almacen[r]!.capacidad !== caben && hay(r)).map((r) => `${miles(almacen[r]!.capacidad)} de ${nombreDeRecurso(r)}`);
  return {
    encima: htmlFicha(c, mirado),
    html: `${BALDAS.map((nombreDeBalda, i) => { const l = vistos.filter((r) => baldaDe(r) === i); return l.length ? `${cinta(nombreDeBalda)}<div class="vp-estante">${l.map(celda).join('')}</div>` : ''; }).join('')}
      <p class="vp-pista">Caben ${miles(caben)} de cada cosa${aparte.length ? `; ${enumerar(aparte)}` : ''}.</p>
      ${conTodos || vistos.length < todos.length ? `<div class="vp-linea2"><button type="button" class="vp-liso" data-ver-todos>${conTodos ? 'Ver solo lo que hay' : 'Ver también lo que no hay'}</button></div>` : ''}
      ${fila(dibujoA('pilar', 40), 'Mantenimiento y comida', 'En la barra de arriba de todas las plazas.', palanca(estadoVisible(), 'Mantenimiento y comida en la barra de arriba', 'data-estado-arriba'))}`,
  };
}

export function cablearGuardado(c: ContextoPlaza): void {
  const { asentamiento: a, cuerpo, refrescar } = c;
  alTocar(cuerpo, 'data-mirar', (r) => { mirado = r; refrescar(); });
  alTocar(cuerpo, 'data-ver-todos', () => { conTodos = !conTodos; refrescar(); });
  alTocar(cuerpo, 'data-en-la-barra', (r) => { alternarRecursoDeLaBarra(a, r); refrescar(); });
  alTocar(cuerpo, 'data-barra-sola', () => { guardarBarra(a.id, null); refrescar(); });
  alTocar(cuerpo, 'data-estado-arriba', () => { fijarEstadoVisible(!estadoVisible()); refrescar(); });
}

// ---------------------------------------------------------------- los talleres

/** Lo que hacen a la vez los edificios de un tipo: con receta (`insumos`) o sacándolo de la tierra. */
interface Faena { tipo: string; edificios: Edificio[]; produce: string; pleno: number; insumos: Record<string, number>; tecnologia?: string; pide?: { tipo: string; nivel: number } }

function faenasDe(a: Asentamiento): Faena[] {
  const lista = new Map<string, Faena>();
  const sumar = (e: Edificio, produce: string, pleno: number, mas: Omit<Faena, 'tipo' | 'edificios' | 'produce' | 'pleno'>): void => {
    const f = lista.get(`${e.tipo}:${produce}`) ?? { tipo: e.tipo, edificios: [], produce, pleno: 0, ...mas };
    f.edificios.push(e);
    f.pleno += pleno;
    lista.set(`${e.tipo}:${produce}`, f);
  };
  for (const e of a.edificios) {
    if (e.estado !== 'activo') continue;
    const ficha = bloqueDeDatos<Record<string, { factorBuey?: number; niveles?: Record<string, Record<string, unknown>> }>>('EDIFICIO_CATALOGO')?.[e.tipo], nivel = String(e.nivelInterno ?? 1);
    const saca = ficha && (produccionBaseDe(ficha.niveles?.[nivel] ?? {}) ?? produccionBaseDe(ficha));
    if (saca) sumar(e, saca.recurso, saca.base, { insumos: {} });
    const activa = recetaActiva(e);
    for (const r of nivelesDeEdificio(e.tipo)?.[nivel]?.recetas ?? []) if (!activa || r.produce === activa) sumar(e, r.produce, r.produccionBase * (e.buey ? ficha?.factorBuey ?? 1 : 1), { insumos: r.consumePorUnidad, tecnologia: r.requiereTecnologia, pide: r.requiereEdificio });
  }
  return [...lista.values()].sort((x, y) => Number(Boolean(Object.keys(x.insumos).length)) - Number(Boolean(Object.keys(y.insumos).length)) || nombreDeEdificio(x.tipo).localeCompare(nombreDeEdificio(y.tipo), 'es'));
}

/** Lo que aún pide la receta para poder hacerse aquí. */
function pideDe({ proyeccion: p, asentamiento: a }: ContextoPlaza, f: Faena): string {
  const adoptadas = adoptadasDe(p);
  return f.tecnologia && adoptadas && !adoptadas.includes(f.tecnologia) ? `Pide ${nombreDeTecnologia(catalogoDeTecnologia(), f.tecnologia)}`
    : f.pide && !a.edificios.some((e) => e.tipo === f.pide!.tipo && e.estado === 'activo' && (e.nivelInterno ?? 1) >= f.pide!.nivel) ? `Pide ${nombreDeEdificio(f.pide.tipo)} de nivel ${romano(f.pide.nivel)}` : '';
}

/** Por qué no trabaja o trabaja a medias; `quieto`: no hace nada. */
function pegaDe(c: ContextoPlaza, f: Faena, ritmo: number): { quieto: boolean; texto: string } {
  const a = c.asentamiento, n = f.edificios.length, cuantos = (si: (e: Edificio) => boolean | undefined): number => f.edificios.filter(si).length;
  const faltan = Object.entries(f.insumos).filter(([r, x]) => cuantoHay(a, r) < x).map(([r]) => nombreDeRecurso(r)), rotos = cuantos((e) => e.danado);
  const parado = a.recetasPausadas?.includes(f.produce) ? 'Parado por orden del consejo'
    : pideDe(c, f) || (cuantos((e) => e.recetaParada) === n ? 'Parado: con la plaza en este nivel no caben tantas recetas distintas'
      : cuantos((e) => e.pausadoPorAlmacenLleno) === n ? 'Parado: el almacén está lleno'
        : rotos === n ? n > 1 ? 'Parados: están dañados' : 'Parado: está dañado'
          : faltan.length ? `Parado: no queda ${faltan.join(' ni ')}` : '');
  if (parado) return { quieto: true, texto: parado };
  return { quieto: false, texto: rotos ? `${rotos} de ${n} con daños` : ritmo < f.pleno * 0.99 ? `Con todos los brazos haría ${cifra(f.pleno)}` : '' };
}

export function htmlTalleres(c: ContextoPlaza): { html: string } {
  const { proyeccion: p, asentamiento: a, cargo } = c, m = a.manoDeObra, faenas = faenasDe(a), cerradas = faenas.filter((f) => pideDe(c, f));
  const mano = (clase: string, titulo: string, hay: number, piden: number, ratio: number, mas = ''): string => (piden > 0
    ? `<div class="vp-mano">${figura(clase, 58)}<span><b>${titulo}</b>Hay ${miles(hay)} y hacen falta ${miles(piden)}${mas}.</span>${lacre(ratio >= 1 ? 'Sobran' : `${Math.floor(ratio * 100)} %`, ratio >= 1 ? 'v' : 'a')}</div>` : '');
  const linea = (f: Faena): string => {
    const de = Object.entries(f.insumos), brazos = de.length && !['molino', 'horno'].includes(f.tipo) ? m?.ratioArtesanos : m?.ratioPesants, real = (p.produccionDeAsentamiento ?? []).find((x) => x.tipo === f.tipo && x.recurso === f.produce)?.cantidadPorMinuto;
    const pleno = de.length ? f.pleno : a.extraccionConTodos?.[f.produce] ?? f.pleno, ritmo = real ?? pleno * Math.min(1, brazos ?? 1), { quieto, texto } = pegaDe(c, { ...f, pleno }, ritmo), n = f.edificios.length, hace = quieto ? pleno : ritmo;
    const cuanto = (r: string, x: number, alto: number): string => `<span${letrero(RECURSO_NOMBRE[r] ?? r)}>${dibujoA(`r-${r}`, alto)}</span><b>${cifra(x)}</b>`, titulo = faenas.filter((x) => x.tipo === f.tipo).length > 1 ? `${nombreDeEdificio(f.tipo)}: ${nombreDeRecurso(f.produce)}` : nombreDeEdificio(f.tipo);
    return `<div class="vp-taller${quieto ? ' vp-quieto' : ''}"><button type="button" class="vp-maquina" data-maquina="${escapar(f.edificios[0]!.id)}"${letrero(nombreDeEdificio(f.tipo), ['Toca para abrir su carta.'])}>${dibujoA(`e-${f.tipo}`, 50)}${n > 1 ? `<i>${n}</i>` : ''}</button>
      <span class="vp-hace"><b>${escapar(titulo)}</b><span>${de.map(([r, x]) => cuanto(r, x * hace, 24)).join('')}${de.length ? FLECHA : ''}${cuanto(f.produce, hace, 28)}<small>por minuto</small></span>${texto ? `<em${quieto && a.recetasPausadas?.includes(f.produce) ? '' : ' class="vp-mal"'}>${escapar(texto)}</em>` : ''}</span>
      ${cargo && de.length && (a.recetasPausadas?.includes(f.produce) || !pideDe(c, f)) ? palanca(!a.recetasPausadas?.includes(f.produce), `${titulo} en marcha`, `data-receta="${escapar(f.produce)}"`) : ''}</div>`;
  };
  // una receta parada cuyo taller ya no está se deja a la vista para poder reanudarla
  const sueltas = (a.recetasPausadas ?? []).filter((r) => !faenas.some((f) => f.produce === r)).map((r) => fila(dibujoA(`r-${r}`, 38), RECURSO_NOMBRE[r] ?? r, 'Parado, y ya no hay taller que lo haga.', cargo ? palanca(false, `${RECURSO_NOMBRE[r] ?? r} en marcha`, `data-receta="${escapar(r)}"`) : '')).join('');
  return {
    html: `${m && (m.requeridosPesants || m.requeridosArtesanos) ? `<div class="vp-manos">${mano('g-pesants', 'Campesinos', a.poblacion?.pesants ?? 0, m.requeridosPesants, m.ratioPesants, m.requeridosPueblos ? `, ${miles(m.requeridosPueblos)} en los pueblos` : '')}${mano('g-artesanos', 'Artesanos', a.poblacion?.artesanos ?? 0, m.requeridosArtesanos, m.ratioArtesanos)}</div>` : ''}
      ${faenas.filter((f) => !cerradas.includes(f)).map(linea).join('') + sueltas + (cerradas.length ? cinta('Aún no se puede') + cerradas.map(linea).join('') : '') || nada('e-fundicion', 'Ningún taller', 'Aquí saldrá lo que fabrica cada edificio.')}
      ${faenas.length ? `<p class="vp-pista">${cargo ? 'Apaga un taller para que no gaste. Lo que fabrica se cambia en su carta.' : 'Los paran y los encienden el Gobernador y el Maestro de Obras.'}</p>` : ''}`,
  };
}

export function cablearTalleres(c: ContextoPlaza): void {
  alTocar(c.cuerpo, 'data-maquina', c.verEdificio);
  alTocar(c.cuerpo, 'data-receta', (recurso, b) => void mandar(c, b, 'alternarReceta', { asentamientoId: c.asentamiento.id, recurso, pausada: b.getAttribute('aria-checked') === 'true' }));
}

// ---------------------------------------------------------------- la reserva

const PASO = 50, TOPE_RESERVA = 999;
/** Lo que el Tesorero lleva cambiado sin guardar, por plaza. */
const borradores = new Map<string, Record<string, number>>();
let anadiendo = false;

const calibra = ({ proyeccion: p, asentamiento: a, resideAqui }: ContextoPlaza): boolean => !a.tomada && a.cargos?.tesoreroId === p.heroeId && resideAqui;
const guardada = (a: Asentamiento, r: string): number => Math.round(a.reservaManual?.[r] ?? 0);
const cambiosDe = (a: Asentamiento): [string, number][] => Object.entries(borradores.get(a.id) ?? {}).filter(([r, n]) => n !== guardada(a, r));

export function htmlReserva(c: ContextoPlaza): { html: string; pie?: string } {
  const { proyeccion: p, asentamiento: a, cargo } = c, mia = calibra(c), borrador = mia ? borradores.get(a.id) ?? {} : {}, tesorero = a.cargos?.tesoreroId;
  const con = ORDEN.filter((r) => r in borrador || guardada(a, r) > 0), resto = ORDEN.filter((r) => r !== 'oro' && r in (a.almacen ?? {}) && !con.includes(r) && (cuantoHay(a, r) >= 1 || a.almacen![r]!.produccion));
  const raya = (r: string): string => {
    const n = borrador[r] ?? guardada(a, r), hay = cuantoHay(a, r), alto = Math.max(n * 1.6, hay, 1);
    return `<div class="vp-raya"><span class="vp-tinaja vp-chica" style="--l:${Math.round((hay / alto) * 100)}%;--r:${Math.min(94, Math.round((n / alto) * 100))}%">${dibujoA(`r-${r}`, 36)}<u></u></span><span class="vp-dice"><b>${escapar(RECURSO_NOMBRE[r] ?? r)}</b>Hay ${miles(hay)}${hay < n ? '<em class="vp-mal">Por debajo de la raya</em>' : ''}</span>${mia ? contador(n, r, nombreDeRecurso(r), TOPE_RESERVA) : `<strong>${n}</strong>`}</div>`;
  };
  const quien = mia || a.tomada ? '' : fila(dibujoA('c-tesorero', 38), tesorero ? '' : 'La silla del Tesorero está vacía', !tesorero ? 'Sin él nadie puede mover la raya.' : tesorero === p.heroeId ? 'Eres el Tesorero, pero no vives aquí: no puedes moverla.' : `La raya la pone ${nombre(p, tesorero)}, el Tesorero.`);
  return {
    html: `<div class="vp-idea">${dibujoA('c-tesorero', 62)}<p><b>Lo que no se toca</b>Las obras que la plaza empieza sola no gastan por debajo de esta raya. ${cargo ? 'Tú sí puedes.' : 'Los cargos sí pueden.'}</p></div>
      ${con.map(raya).join('') || nada('e-almacen', 'Sin reserva', mia ? 'Elige qué quieres guardar.' : 'De momento no se guarda nada.')}
      ${!mia ? quien : anadiendo ? `${cinta('Guardar otra cosa')}<div class="vp-estante">${resto.map((r) => `<button type="button" class="vp-bien" data-guardar-otra="${r}"${letrero(RECURSO_NOMBRE[r]!)}>${vasija(r, lleno(a, r))}<small>${escapar(RECURSO_NOMBRE[r]!)}</small></button>`).join('')}</div>` : resto.length ? '<div class="vp-linea2"><button type="button" class="vp-liso" data-otra>Guardar otra cosa</button></div>' : ''}`,
    pie: mia && cambiosDe(a).length ? `<div class="losa-pie">${acto('Guardar', 'data-reserva-guardar', { id: 'c-tesorero', clase: 'fuerte' })}${acto('Dejarla como estaba', 'data-reserva-dejar')}</div>` : undefined,
  };
}

export function cablearReserva(c: ContextoPlaza): void {
  const { asentamiento: a, cuerpo, refrescar } = c;
  const mover = (r: string, n: number): void => { borradores.set(a.id, { ...borradores.get(a.id), [r]: Math.max(0, Math.min(TOPE_RESERVA, n)) }); refrescar(); }, va = (r: string): number => borradores.get(a.id)?.[r] ?? guardada(a, r);
  // de 50 en 50, sin perder el tope: 999 baja a 950
  alTocar(cuerpo, 'data-menos', (r) => mover(r, (Math.ceil(va(r) / PASO) - 1) * PASO));
  alTocar(cuerpo, 'data-mas', (r) => mover(r, (Math.floor(va(r) / PASO) + 1) * PASO));
  alTocar(cuerpo, 'data-otra', () => { anadiendo = true; refrescar(); });
  alTocar(cuerpo, 'data-guardar-otra', (r) => { anadiendo = false; mover(r, PASO); });
  alTocar(cuerpo, 'data-reserva-dejar', () => { borradores.delete(a.id); anadiendo = false; refrescar(); });
  alTocar(cuerpo, 'data-reserva-guardar', async (_v, b) => {
    // una orden por recurso: se para en el primer rechazo y lo que falta sigue en el borrador
    for (const [recurso, valor] of cambiosDe(a)) {
      if (!(await mandar(c, b, 'calibrarReservaManual', { asentamientoId: a.id, recurso, valor }))) return;
      const { [recurso]: _, ...resto } = borradores.get(a.id) ?? {};
      borradores.set(a.id, resto);
    }
    refrescar();
  });
}

// ---------------------------------------------------------------- tu carro

const PUNADOS: [number, string][] = [[10, 'De 10 en 10'], [50, 'De 50 en 50'], [Infinity, 'Todo']];
let punado = 50, sitioElegido = '';

const sitioDe = (sitios: SitioAlmacen[]): SitioAlmacen => sitios.find((s) => s.clave === sitioElegido) ?? sitios[0]!;
const conAlgo = (x: Record<string, number>): [string, number][] => ORDEN.filter((r) => (x[r] ?? 0) >= 1).map((r) => [r, Math.floor(x[r]!)]);
const libreEn = (carro: { bienes: Record<string, number>; capacidad: number }): number => Math.max(0, Math.floor(carro.capacidad) - Object.values(carro.bienes).reduce((t, n) => t + Math.floor(n), 0));

/** Cuán llena sale una vasija de un sitio; en el tuyo todo comparte el hueco y salen iguales. */
const parte = (s: SitioAlmacen, r: string): number => { const hay = s.almacen[r] ?? 0, cabe = hay + s.hueco(r, s.almacen); return s.clave === 'personal' || !Number.isFinite(cabe) ? 0.4 : Math.min(1, hay / (cabe || 1)); };

/** El carro y el sitio de donde se carga (en la plaza, en Tu base, a la puerta y al salir): tocar una cosa la pasa al otro lado. */
export function htmlTrasvase(p: ProyeccionJugador, sitios: SitioAlmacen[]): { html: string; pie?: string } {
  const s = sitioDe(sitios), carro = carroDe(p), lleva = conAlgo(carro.bienes), libre = libreEn(carro), uso = Math.floor(carro.capacidad) - libre;
  const personal = s.clave === 'personal', alli = conAlgo(s.almacen), que = punado === Infinity ? 'todo lo que quepa' : `${punado}`;
  return {
    html: `<div class="vp-carro"><span class="vp-carga">${lleva.map(([r, n]) => { const no = s.motivoDejar(r); return `<button type="button" data-bajar="${r}"${no ? ' disabled' : ''}${letrero(RECURSO_NOMBRE[r]!, [no ?? `Toca para bajar ${que}.`])}>${dibujoA(`r-${r}`, 38)}<b>${miles(n)}</b></button>`; }).join('') || '<small>El carro va vacío</small>'}</span>${dibujoA('caravana', 118)}${cupo(uso, Math.floor(carro.capacidad))}</div>
      ${sitios.length > 1 ? `<div class="vp-lados" role="group" aria-label="De dónde se carga">${sitios.map((x) => `<button type="button" data-sitio="${escapar(x.clave)}" aria-pressed="${x === s}">${dibujoA(x.clave === 'personal' ? 'alijo' : 'e-almacen', 40)}<b>${escapar(x.nombre)}</b></button>`).join('')}</div>` : cinta(s.nombre)}
      ${s.motivoSacar ? fila(candado(38), 'No se puede sacar', escapar(s.motivoSacar)) : alli.length ? `<div class="vp-estante">${alli.map(([r, n]) => `<button type="button" class="vp-bien" data-subir="${r}"${libre && s.sacar ? '' : ' disabled'}${letrero(RECURSO_NOMBRE[r]!, [!s.sacar ? 'De aquí no se saca.' : libre ? `Toca para subir ${que} al carro.` : 'El carro va lleno.'])}>${vasija(r, parte(s, r))}<b>${miles(n)}</b></button>`).join('')}</div>` : nada('alijo', 'Vacío', s.sacar ? 'Aquí no hay nada que cargar.' : 'Aquí aún no se ha dejado nada.')}
      <div class="vp-linea2" role="group" aria-label="Cuánto mueve cada toque">${PUNADOS.map(([n, texto]) => `<button type="button" class="vp-liso" data-punado="${n}" aria-pressed="${n === punado}">${texto}</button>`).join('')}</div>
      <p class="vp-pista">${s.sacar ? `Toca algo para subirlo al carro. Tócalo en el carro para bajarlo ${personal ? 'a tu almacén' : 'al almacén'}.` : 'De aquí no se saca. Toca algo en el carro para dejarlo.'}${s.notaDejar && lleva.some(([r]) => s.motivoDejar(r)) ? ` ${escapar(s.notaDejar)}` : ''}</p>`,
    pie: sitios.some((x) => x.clave === 'personal') && !miColumna(p) && lleva.length ? `<div class="losa-pie">${acto('Todo a mi almacén', 'data-todo-a-lo-mio', { id: 'alijo' })}</div>` : undefined,
  };
}

export function cablearTrasvase({ cuerpo, ejecutar }: { cuerpo: HTMLElement; ejecutar: Ejecutar }, p: ProyeccionJugador, sitios: SitioAlmacen[], repintar: () => void): void {
  const s = sitioDe(sitios), carro = carroDe(p);
  const pasar = (b: HTMLElement, [tipo, params]: [string, object], n: number): void => { if (n >= 1) void mandar({ ejecutar }, b, tipo, params); else mostrarAviso('No cabe más.', true); };
  alTocar(cuerpo, 'data-sitio', (clave) => { sitioElegido = clave; repintar(); });
  alTocar(cuerpo, 'data-punado', (n) => { punado = Number(n); repintar(); });
  alTocar(cuerpo, 'data-subir', (r, b) => { const n = Math.min(punado, Math.floor(s.almacen[r] ?? 0), libreEn(carro)); if (s.sacar) pasar(b, s.sacar(r, n), n); });
  alTocar(cuerpo, 'data-bajar', (r, b) => { const n = Math.min(punado, Math.floor(carro.bienes[r] ?? 0), Math.floor(s.hueco(r, s.almacen))); pasar(b, s.dejar(r, n), n); });
  alTocar(cuerpo, 'data-todo-a-lo-mio', (_v, b) => void mandar({ ejecutar }, b, 'vaciarCarro', { heroeId: p.heroeId }));
}

/** La ventana «Almacén» a la puerta de un sitio. */
export const ventanaDeTrasvase = (p: ProyeccionJugador, sitios: SitioAlmacen[], ejecutar: Ejecutar, repintar: () => void): VentanaPuerta =>
  ({ titulo: 'Almacén', icono: 'e-almacen', html: htmlTrasvase(p, sitios).html, cablear: (cuerpo) => cablearTrasvase({ cuerpo, ejecutar }, p, sitios, repintar) });

export function htmlCarro(c: ContextoPlaza, sitios = sitiosDentroDePlaza(c.proyeccion, c.asentamiento)): { html: string; pie?: string } {
  const { proyeccion: p, asentamiento: a } = c, { html, pie } = htmlTrasvase(p, sitios);
  const gobernador = !a.tomada && a.cargos?.gobernadorId === p.heroeId, cerrado = Boolean(a.almacenCerradoACiudadanos), caravanas = miColumna(p)?.caravanasAdjuntasIds?.length ? htmlCaravanasAdjuntas(p) : '';
  return {
    html: `${html}
      ${caravanas ? cinta('Caravanas contigo') + caravanas : ''}
      ${gobernador ? fila(cerrado ? candado(40) : dibujoA('e-almacen', 40), cerrado ? 'Cerrado a los vecinos' : 'Abierto a los vecinos', cerrado ? 'Solo tú y el Tesorero sacáis cosas.' : 'Cualquiera de tu Facción puede sacar cosas.', palanca(!cerrado, 'Almacén abierto a los vecinos', 'data-abierto')) : ''}`,
    pie,
  };
}

export function cablearCarro(c: ContextoPlaza, sitios = sitiosDentroDePlaza(c.proyeccion, c.asentamiento)): void {
  const { proyeccion: p, asentamiento: a, cuerpo } = c;
  cablearTrasvase(c, p, sitios, c.refrescar);
  alTocar(cuerpo, 'data-abierto', (_v, b) => void mandar(c, b, 'cerrarAlmacenACiudadanos', { asentamientoId: a.id, cerrado: b.getAttribute('aria-checked') === 'true' }));
  cablearCaravanasAdjuntas(cuerpo, p, c.ejecutar);
}
