// Construir: lo que se puede poner en la cola, por grupos, lo que ya está en pie y las obras en marcha. Solo sale lo que el cliente sabe que se puede pedir (el motor valida y su rechazo sale
// flotando); lo que aún no se puede pagar sí sale, con lo que falta. El avance de una obra es una estimación: el motor manda cuándo acaba y la duración sale del catálogo.
import { bloqueDeDatos, type ReglasPrestigio } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE } from '../paletas';
import type { Asentamiento, Edificio, ObraDeMapa } from '../tiposDominio';
import { arrasados, dibujoRoto, minutosDeMejora, minutosDeRehacer, quEspera } from './arrasada';
import { factorDeObra } from './decisiones';
import { confirmar } from './dialogo';
import { estadoCliente, textoEnTiempoReal } from './estadoCliente';
import type { ContextoPlaza } from './ganchos';
import { ahora, cuentaAtras, duracion, miles } from './juegoVisual';
import { adobes, cinta, escapar, lacre, letrero } from './piezas';
import { faltaVivienda } from './hudPlaza';
import { avanceDeObraDeFuera, entregaDeObra, obraDeFuera } from './pueblos';
import { admitePuente } from './rejilla';
import { recetaActiva, maximoPorPlaza, topeDeEdificiosLleno } from './recetasUnicas';
import { atributoTip } from './tipFicha';
import { fijarPlazaDelTip } from './tipsPlaza';
import { alTocar, faltan, mandar, motivoDePago, nombreDeRecurso, palanca, precio, reloj } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

type Cargo = 'gobernador' | 'maestroObras' | null;

const nombreDe = (tipo: string): string => EDIFICIO_NOMBRE[tipo] ?? tipo;

interface DefEdificio {
  costo?: Record<string, number>;
  requisitoNivelAsentamientoConstruccion?: number;
  requiereTecnologia?: string;
  nivelFaccionMinimo?: number;
  tiempoConstruccionMinutos?: number;
  niveles?: Record<string, { requiereEdificio?: string; requiereEdificioNivel?: number }>;
}

/** Por qué no se puede añadir ahora un edificio a la cola, como el motor (`anadir_manual`), o `''` si se puede. Lo que el cliente no sabe (sitio,
 * topes de almacenes y viviendas, cola llena, recursos) lo dice el motor al pedirlo. */
function motivoParaConstruir(a: Asentamiento, tipo: string, def: DefEdificio, cargo: 'gobernador' | 'maestroObras' | null): string {
  const p = estadoCliente.proyeccionUltima;
  if (!cargo) return 'Solo el Gobernador o el Maestro de Obras.';
  const hay = (a.edificios ?? []).some((e) => e.tipo === tipo);
  const unicos = bloqueDeDatos<string[]>('EDIFICIOS_UNICOS') ?? [];
  if (unicos.includes(tipo) && hay) return 'Solo puede haber uno.';
  const nivel = a.nivelActual ?? a.nivel;
  const pide = def.requisitoNivelAsentamientoConstruccion ?? 0;
  if (nivel < pide) return `Pide la plaza en nivel ${pide}.`;
  if (def.requiereTecnologia && !(p?.tecnologiasAdoptadas ?? []).includes(def.requiereTecnologia)) return `Pide la tecnología ${def.requiereTecnologia.replace(/_/g, ' ')}.`;
  // el edificio que pide su nivel 1, activo y con su nivel (el Albergue de caravanas, un Mercado: motor b5e27ace, `obra.falta_edificio`)
  const n1 = def.niveles?.['1'], pideNivel = n1?.requiereEdificioNivel ?? 1;
  if (n1?.requiereEdificio && !(a.edificios ?? []).some((e) => e.tipo === n1.requiereEdificio && e.estado === 'activo' && (e.nivelInterno ?? 1) >= pideNivel)) {
    return `Pide un ${nombreDe(n1.requiereEdificio)} activo${pideNivel > 1 ? ` de nivel ${pideNivel}` : ''}.`;
  }
  // Tanda 69 (Diplomacia_Facciones §3.5b): la Maravilla pide el prestigio de la Facción, y la estatua solo va en la capital, tantas como umbrales
  // de `PRESTIGIO.estatuas` alcance (contando las hechas y las que están en obra). Sin las reglas todavía, la estatua no sale.
  if (tipo === 'maravilla' || tipo === 'estatua') {
    const reglas = bloqueDeDatos<ReglasPrestigio>('PRESTIGIO');
    const faccion = p?.facciones.find((f) => f.id === p.faccionId);
    const prestigio = faccion?.prestigio ?? 0;
    if (tipo === 'maravilla' && reglas?.maravilla !== undefined && prestigio < reglas.maravilla) return `Pide ${reglas.maravilla} de prestigio de la Facción.`;
    if (tipo === 'estatua') {
      if ((faccion?.capitalId ?? p?.tecnologia?.capitalId) !== a.id) return 'Solo en la capital.';
      const umbrales = reglas?.estatuas ?? [];
      const caben = umbrales.filter((u) => prestigio >= u).length;
      if ((a.edificios ?? []).filter((e) => e.tipo === 'estatua').length >= caben) {
        const siguiente = umbrales[caben];
        return siguiente !== undefined ? `La siguiente estatua pide ${siguiente} de prestigio.` : 'Ya tiene todas las estatuas que da el prestigio.';
      }
    }
  }
  const t = p?.trazadoPorAsentamiento?.[a.id];
  if (tipo === 'puente' && !(t && admitePuente(t, bloqueDeDatos<{ largoMaximoDePuente?: number }>('TRAZADO')?.largoMaximoDePuente ?? 0))) return 'La calle mayor no llega a un río que se pueda cruzar.';
  // Bodegas y prensas: tres de cada por plaza, contando la cola y las obras (motor b55e90f, `TALLERES_DE_UNA_RECETA.maximoPorPlaza`).
  if (topeDeEdificiosLleno(a, tipo)) return `Ya tiene las ${maximoPorPlaza(tipo)} que caben en una plaza.`;
  if (tipo === 'granFundicion') {
    const nivelFaccion = p?.facciones.find((f) => f.id === p.faccionId)?.nivel ?? 1;
    if (def.nivelFaccionMinimo && nivelFaccion < def.nivelFaccionMinimo) return `Pide la Facción en nivel ${def.nivelFaccionMinimo}.`;
    if (p?.tecnologia?.capitalId && p.tecnologia.capitalId !== a.id) return 'Solo en la capital.';
  }
  return '';
}


const catalogo = (): Record<string, DefEdificio> | null => bloqueDeDatos<Record<string, DefEdificio>>('EDIFICIO_CATALOGO');

/** Cuántos minutos dura la obra (o la mejora) de ese edificio, según el catálogo; `null` sin catálogo. */
export function minutosDeObra(a: Asentamiento, e: Edificio): number | null {
  const def = catalogo()?.[e.tipo];
  if (!def) return null;
  const f = factorDeObra(a);
  if (e.mejora) return Math.max(1, Math.round(minutosDeMejora(e.tipo, e.mejora.nivelObjetivo) * f));
  if (e.arrasado) return minutosDeRehacer(a, e);
  const reconstruir = e.danado ? bloqueDeDatos<{ fraccionCosteReconstruccion?: number }>('OCUPACION')?.fraccionCosteReconstruccion ?? 1 : 1;
  return Math.max(1, Math.round((def.tiempoConstruccionMinutos ?? 0) * f * reconstruir));
}

/** El avance (0 a 1) de la obra o la mejora en marcha de un edificio; `null` si no hay o no se sabe. */
export function avanceDeObra(a: Asentamiento, e: Edificio): number | null {
  const fin = e.mejora?.completaEn ?? (e.estado === 'en_construccion' ? e.completaEn : undefined);
  const minutos = minutosDeObra(a, e);
  if (typeof fin !== 'number' || !minutos) return null;
  return Math.max(0, Math.min(1, 1 - (fin - ahora()) / (minutos * 60_000)));
}

/** Todo lo que espera obra en la plaza, en el orden en que arranca: edificios nuevos (o dañados) y mejoras pagadas, de más a menos prioridad; a igual
 * prioridad, el de la lista (el motor ordena igual: `arrancar_obras`). */
export const enCola = (a: Asentamiento): Edificio[] =>
  (a.edificios ?? []).filter((e) => e.estado === 'en_cola' || e.mejoraEnCola !== undefined).sort((x, y) => (y.prioridad ?? 0) - (x.prioridad ?? 0));
/** La cola que gasta huecos: lo arrasado se rehace aparte (`panelRehacer.ts`). */
export const colaDeObras = (a: Asentamiento): Edificio[] => enCola(a).filter((e) => !e.arrasado);

/** Si la ficha ofrece «Mejorar»: el edificio activo, sin mejora en curso ni en cola, y sitio en la cola (`NECESIDADES.maximoEnCola`). La falta de
 * cuadrilla ya no cuenta: la mejora espera su turno en la cola. */
export function seOfreceMejorar(a: Asentamiento, e: Edificio): boolean {
  const tope = bloqueDeDatos<{ maximoEnCola?: number }>('NECESIDADES')?.maximoEnCola ?? Infinity;
  return e.estado === 'activo' && !e.mejora && e.mejoraEnCola === undefined && colaDeObras(a).length < tope;
}

/** Los grupos de «Construir». El catálogo del motor no los agrupa: es solo cómo se enseñan. Un edificio que no esté en ninguno cae en el primero. */
const GRUPOS: { nombre: string; dibujo: string; tipos: string[] }[] = [
  { nombre: 'Ciudad', dibujo: 'e-vivienda', tipos: ['vivienda', 'centroUrbano', 'almacen', 'lenera', 'mercado', 'albergueCaravanas', 'puente', 'pozo', 'parque', 'plaza', 'puestoMercado'] },
  { nombre: 'Comida', dibujo: 'e-horno', tipos: ['granja', 'granero', 'molino', 'horno', 'quesera', 'bodega', 'prensa'] },
  { nombre: 'Talleres', dibujo: 'e-fundicion', tipos: ['fundicion', 'granFundicion', 'curtiduria', 'armeria', 'carpinteria', 'patioDeGremios'] },
  { nombre: 'Ejército', dibujo: 'e-barracon', tipos: ['barracon', 'galeriaDeTiro', 'caballerizas', 'plazaDeArmas'] },
  { nombre: 'Gobierno', dibujo: 'e-palacio', tipos: ['taberna', 'tesoro', 'salaConsejo', 'palacio', 'estatua', 'maravilla'] },
];
const grupoDe = (tipo: string): number => Math.max(0, GRUPOS.findIndex((g) => g.tipos.includes(tipo)));
const porOrden = (x: string, y: string): number => { const g = GRUPOS[grupoDe(x)]!.tipos; return g.indexOf(x) - g.indexOf(y); };

/** El grupo elegido de «Construir» y el turno de la cola que se está moviendo (su edificio). Viven entre repintados. */
let grupo = 0;
let moviendo = '';

/** Lo que se puede pedir ahora (lo que el cliente sabe que no, no sale). Las minas, la cantera, el corral y otra Granja no se piden aquí. */
export function construibles(a: Asentamiento, cargo: Cargo): { tipo: string; coste: Record<string, number>; minutos: number }[] {
  const cat = catalogo() ?? {};
  return Object.entries(cat)
    .filter(([t, d]) => Object.keys(d.costo ?? {}).length > 0 && !t.startsWith('mina') && t !== 'cantera' && t !== 'corral' && !(t === 'granja' && a.edificios.some((x) => x.tipo === t)) && !motivoParaConstruir(a, t, d, cargo))
    .map(([tipo, d]) => ({ tipo, coste: d.costo!, minutos: Math.round((d.tiempoConstruccionMinutos ?? 0) * factorDeObra(a)) }))
    .sort((x, y) => porOrden(x.tipo, y.tipo));
}

/** Los edificios en pie o arrasados, juntos por tipo; los talleres de una receta, además por la receta que trabajan («tipo|receta»). */
function construidosPorTipo(a: Asentamiento): Map<string, Edificio[]> {
  const porTipo = new Map<string, Edificio[]>();
  for (const e of a.edificios) {
    if (e.estado !== 'activo' && !e.arrasado) continue;
    const receta = e.arrasado ? undefined : recetaActiva(e);
    const k = receta || e.arrasado ? `${e.tipo}|${receta ?? 'roto'}` : e.tipo;
    porTipo.set(k, [...(porTipo.get(k) ?? []), e]);
  }
  return porTipo;
}

/** Los de un tipo en la balda: cuántos, su nivel (el más alto) y la flecha si alguno se está mejorando. Tocar abre la carta de uno; otra vez, la del siguiente. */
function casillaConstruido([k, lista]: [string, Edificio[]]): string {
  const [t, de] = k.split('|') as [string, string | undefined], roto = de === 'roto', receta = roto ? undefined : de;
  const niveles = lista.map((e) => e.nivelInterno ?? 1), max = Math.max(...niveles), min = Math.min(...niveles);
  const mejorando = lista.filter((e) => e.mejora).length, danados = lista.filter((e) => e.danado).length;
  const conNivel = Object.keys(catalogo()?.[t]?.niveles ?? {}).length > 1;
  const detalle = [
    conNivel ? `Nivel ${min === max ? romano(max) : `${romano(min)} a ${romano(max)}`}` : '', receta ? `Hace ${nombreDeRecurso(receta)}` : '',
    mejorando ? cuantosVan(mejorando, 'mejorándose') : '', roto ? 'Arrasado: hay que rehacerlo.' : danados ? cuantosVan(danados, 'dañados') : '',
  ].filter(Boolean);
  return `<button type="button" class="vp-enpie${danados ? ' mal' : ''}" data-construido="${escapar(lista.map((e) => e.id).join(' '))}"${letrero(nombreDe(t), detalle)}>${roto ? dibujoRoto(t, 56) : dibujoA(`e-${t}`, 56)}${lista.length > 1 ? `<b>${lista.length}</b>` : ''}${conNivel ? `<i>${romano(max)}</i>` : ''}${receta ? `<em>${dibujoA(`r-${receta}`, 22)}</em>` : ''}${mejorando ? '<u></u>' : ''}</button>`;
}
const cuantosVan = (n: number, que: string): string => (n === 1 ? `Uno ${que.replace(/s$/, '')}` : `${n} ${que}`);

/** Las obras en marcha; tocar una pregunta si se deja. */
const obra = (a: Asentamiento, e: Edificio): string =>
  `<button type="button" class="vp-tajo" data-obra-cancelar="${escapar(e.id)}"${letrero('Dejar la obra', ['No se devuelve lo pagado.'])}>${dibujoA(`e-${e.tipo}`, 40)}<span><b>${escapar(nombreDe(e.tipo))}${e.mejora ? `, a nivel ${romano(e.mejora.nivelObjetivo)}` : e.danado ? ', reparación' : ''}</b>${adobes(avanceDeObra(a, e) ?? 0)}<small>${cuentaAtras(e.mejora?.completaEn ?? e.completaEn)}</small></span></button>`;

/** El pie: las obras en marcha, la cola con sus turnos y las obras solas. */
function htmlCuadrillas(a: Asentamiento): string {
  const enMarcha = a.edificios.filter((e) => e.mejora || e.estado === 'en_construccion').sort((x, y) => (x.mejora?.completaEn ?? x.completaEn ?? 0) - (y.mejora?.completaEn ?? y.completaEn ?? 0));
  const cola = colaDeObras(a), i = cola.findIndex((e) => e.id === moviendo);
  const turnos = Array.from({ length: Math.max(cola.length, bloqueDeDatos<{ maximoEnCola?: number }>('NECESIDADES')?.maximoEnCola ?? 0) }, (_, n) => {
    const e = cola[n];
    if (!e) return `<span class="vp-turno vac"><i>${n + 1}</i></span>`;
    return `<button type="button" class="vp-turno" data-turno="${escapar(e.id)}" aria-pressed="${n === i}"${letrero(nombreDe(e.tipo), [e.mejoraEnCola !== undefined ? `Sube a nivel ${romano(e.mejoraEnCola)}.` : e.danado ? 'Se repara.' : '', quEspera(a, e)].filter(Boolean))}>${dibujoA(`e-${e.tipo}`, 34)}<i>${n + 1}</i>${e.mejoraEnCola !== undefined ? '<u></u>' : ''}</button>`;
  }).join('');
  const mover = (texto: string, atributos: string, apagado = false, clase = ''): string => `<button type="button" class="${clase}" ${atributos}${apagado ? ' disabled' : ''}>${texto}</button>`;
  return `<div class="vp-cuadrillas">${enMarcha.length ? `<div class="vp-tajos">${enMarcha.map((e) => obra(a, e)).join('')}</div>` : ''}<div class="vp-turnos">${turnos}${i >= 0
    ? `<span class="vp-mueve">${mover('Antes', `data-cola-mover="arriba" data-edificio="${escapar(moviendo)}"`, i === 0)}${mover('Después', `data-cola-mover="abajo" data-edificio="${escapar(moviendo)}"`, i === cola.length - 1)}${mover('Quitar', `data-cola-quitar="${escapar(moviendo)}"`, false, 'mal')}</span>`
    : `<span class="vp-solas"><b>Obras solas</b>${palanca(!a.autoConstruccionPausada, 'Obras solas', 'data-obras-solas', ['Encendido, los vecinos levantan lo que haga falta. Apagado, solo lo que tú mandes.'])}</span>`}</div></div>`;
}

/** Las obras de fuera de la muralla; tocar una lleva a su ficha en Territorio. */
function htmlObrasDeFuera(a: Asentamiento, obras: readonly ObraDeMapa[]): string {
  const lista = obras.filter((o) => o.madreId === a.id && o.propia);
  return lista.length ? `${cinta('Fuera de la muralla')}${lista.map((o) => {
    const { pedido, hecho } = entregaDeObra(o), { id, nombre } = obraDeFuera(o);
    return `<button type="button" class="vp-fila" data-obra-de-fuera="${escapar(o.id)}">${dibujoA(id, 40)}<span><b>${escapar(nombre)}</b>${adobes(avanceDeObraDeFuera(o) ?? 1)}</span>${lacre(o.terminaEn !== undefined ? textoEnTiempoReal(o.terminaEn - ahora()) : `Faltan ${miles(pedido - hecho)}`, o.terminaEn !== undefined ? 'v' : 'a')}</button>`;
  }).join('')}` : '';
}

const loQueUrge = (a: Asentamiento): string | undefined => (faltaVivienda(a) ? 'vivienda' : undefined);

/** Las lengüetas de Construir: lo arrasado, si lo hay, y los grupos, con cuántos se pueden pagar ya o «!» si hace falta. */
export function lenguaDeConstruir({ asentamiento: a, cargo }: ContextoPlaza, rehacer = false): string {
  const urge = loQueUrge(a), rotos = arrasados(a).length, lista = construibles(a, cargo), listos = (i: number): number => lista.filter((x) => grupoDe(x.tipo) === i && !faltan(a, x.coste).length).length;
  return `<nav class="losa-lengua vp-dibujadas">${rotos ? `<button type="button" data-grupo-construir="rehacer" aria-pressed="${rehacer}">${dibujoA('martillo', 30)}<span>Rehacer</span><i>${rotos}</i></button>` : ''}${GRUPOS.map((g, i) => `<button type="button" data-grupo-construir="${i}" aria-pressed="${!rehacer && grupo === i}">${dibujoA(g.dibujo, 30)}<span>${g.nombre}</span>${urge && grupoDe(urge) === i ? '<i class="ya">!</i>' : listos(i) ? `<i>${listos(i)}</i>` : ''}</button>`).join('')}</nav>`;
}

/** Construir: lo que se puede levantar, lo que ya está en pie y las obras. */
export function htmlConstruir(c: ContextoPlaza): { lengua: string; html: string; pie: string } {
  const { asentamiento: a, cargo } = c, urge = loQueUrge(a);
  fijarPlazaDelTip(a);
  const cartas = construibles(a, cargo).filter((x) => grupoDe(x.tipo) === grupo).map(({ tipo, coste, minutos }) => {
    const no = motivoDePago(a, coste);
    return `<button type="button" class="vp-edif${no ? ' pobre' : ''}" data-construir="${escapar(tipo)}"${atributoTip('edificio', tipo, escapar)}>${tipo === urge ? '<i class="vp-urge">Hace falta</i>' : ''}${dibujoA(`e-${tipo}`, 74)}<b>${escapar(nombreDe(tipo))}</b>${precio(a, coste)}${no ? `<span class="vp-motivo">${escapar(no)}</span>` : reloj(duracion(minutos))}</button>`;
  }).join('');
  const enPie = [...construidosPorTipo(a)].filter(([k]) => grupoDe(k.split('|')[0]!) === grupo).sort(([x], [y]) => porOrden(x.split('|')[0]!, y.split('|')[0]!));
  return {
    lengua: lenguaDeConstruir(c), pie: htmlCuadrillas(a),
    html: `${cartas ? `<div class="vp-solar">${cartas}</div>` : '<p class="vp-nadie">Aquí no hay nada más que levantar por ahora.</p>'}
      ${enPie.length ? `${cinta(enPie.some(([k]) => k.endsWith('|roto')) ? 'Lo que hay' : 'Ya en pie')}<div class="vp-balda">${enPie.map(casillaConstruido).join('')}</div>` : ''}${htmlObrasDeFuera(a, c.proyeccion.obrasDeMapa ?? [])}`,
  };
}

/** Con varios del mismo tipo, cada toque en su casilla elige el siguiente. */
const siguienteConstruido = new Map<string, number>();
function construidoAlClicar(ids: string): string {
  const lista = ids.split(' ');
  const k = siguienteConstruido.get(ids) ?? 0;
  siguienteConstruido.set(ids, (k + 1) % lista.length);
  return lista[k % lista.length]!;
}

/** La confirmación de cancelar una obra o una mejora en curso: no se devuelve nada (también la usa «Obras» del panel izquierdo). */
export function confirmarCancelarObra(edificio: Edificio): Promise<boolean> {
  const nombre = nombreDe(edificio.tipo);
  return edificio.mejora
    ? confirmar(`${nombre} se queda en su nivel y no se devuelve nada de lo pagado. La siguiente obra de la cola empieza ya.`, { titulo: '¿Cancelar la mejora?', aceptar: 'Cancelar la mejora', cancelar: 'Seguir', peligro: true })
    : confirmar(`${nombre} desaparece con su sitio y no se devuelve nada de lo pagado. La siguiente obra de la cola empieza ya.`, { titulo: '¿Cancelar la obra?', aceptar: 'Cancelar la obra', cancelar: 'Seguir', peligro: true });
}

/** Cablea las órdenes de las obras: cancelar, mover y quitar de la cola (también bajo el blasón). */
export function cablearObras(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a } = c, base = { asentamientoId: a.id, cargo: c.cargo };
  alTocar(cuerpo, 'data-obra-cancelar', (id, b) => {
    const edificio = a.edificios.find((x) => x.id === id);
    if (edificio) void confirmarCancelarObra(edificio).then((ok) => { if (ok) void mandar(c, b, 'cancelarConstruccion', { ...base, edificioId: id }); });
  });
  alTocar(cuerpo, 'data-cola-mover', (direccion, b) => void mandar(c, b, 'moverEnCola', { ...base, edificioId: b.dataset.edificio, direccion }));
  alTocar(cuerpo, 'data-cola-quitar', (id, b) => void mandar(c, b, 'quitarDeCola', { ...base, edificioId: id }));
}

/** Las lengüetas, desde cualquiera de las dos partes de Construir. */
export const cablearLengua = (c: ContextoPlaza): void => alTocar(c.cuerpo, 'data-grupo-construir', (v) => { if (v !== 'rehacer') grupo = Number(v); c.ir('construccion', v === 'rehacer' ? v : 'construir'); });

export function cablearConstruir(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a } = c;
  cablearObras(c);
  cablearLengua(c);
  alTocar(cuerpo, 'data-construir', (tipo, b) => void mandar(c, b, 'anadirEdificioManualmente', { asentamientoId: a.id, cargo: c.cargo, tipo }));
  alTocar(cuerpo, 'data-construido', (ids) => c.verEdificio(construidoAlClicar(ids)));
  alTocar(cuerpo, 'data-turno', (id) => { moviendo = moviendo === id ? '' : id; c.refrescar(); });
  alTocar(cuerpo, 'data-obras-solas', (_v, b) => void mandar(c, b, 'alternarAutoConstruccion', { asentamientoId: a.id, pausada: !a.autoConstruccionPausada }));
}
