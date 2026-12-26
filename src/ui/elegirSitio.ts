// Elegir en el mapa grande dónde va una aldea o una atalaya. Aquí se mira lo mismo que mira el motor, salvo el camino hasta la ciudad.
import { fronteraPrevista, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { pintarFertilidad } from '../mapa/cultivos';
import { arribaDe, caminoDe, dentroDelCamino, enElMundo, letrero, maqueta, mirada, penumbra, raya, rayaComun, rayado, veto } from '../mapa/sitio';
import { colorDelSitio, type Tramo } from '../mundo/capasDelMapa';
import { capaDeCultivo, firme, pegadoAlRio, sitioDeAldea, type Aro, type Cultivo, type MotivoDeSitio, type SitiosDeAldea } from '../mundo/fertilidad';
import { bordeComun, dentroDe, loQueCambia, zonasConocidas, type Contornos } from '../mundo/fronteras';
import { radioDelMapa } from '../mundo/tamanos';
import { faccionColor } from '../paletas';
import type { Asentamiento, Point } from '../tiposDominio';
import { claveDeEtapa, construidoPorOtros, dibujoDeAvanzada, madreDe, nombreConArticulo, reglasDeObra, reglasDeVision, reglasDeZona } from './avanzadas';
import { estadoCliente } from './estadoCliente';
import { nombreDeFaccion } from './faccionLogica';
import type { ContextoPlaza } from './ganchos';
import { duracion } from './juegoVisual';
import { acto, banda, escapar, lacre } from './piezas';
import { cifra, costeDeAldeaNueva, cultivo, distancia, esAldea, n0, nombreSinNivel, ocupadosParaAldea, orillaDe, piezasDeAldea, reglasDeAldea, reglasDePueblos, siguienteAldea, sitiosDeLaPlaza, zonaDeAldeaNueva } from './pueblos';
import { fila, precio, reloj } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

type Ctx = CanvasRenderingContext2D;
export interface Eleccion {
  dibujo: string;
  pregunta: string;
  pista: string;
  /** Lo que se encuadra al abrir el mapa. */
  ver: Contornos;
  /** El sitio tocado y, si el servidor lo rechazó, por qué. */
  punto?: Point;
  rechazo?: string;
  suelo(ctx: Ctx, escala: number): void;
  encima(ctx: Ctx, escala: number): void;
  carta(punto: Point): string;
  /** El sitio que pone «Sugerir sitio»; `undefined`, si no hay ninguno. */
  sugerido?(): Point | undefined;
  /** Las capas del mapa mientras se elige; sin ellas, las de construir. */
  capas?: ReadonlySet<string>;
  /** Al elegirlo o dejarlo, con el mapa ya cerrado. */
  alCerrar?(): void;
  /** Se ha pulsado en la carta algo que no es marcar ni elegir otro punto. */
  tocar?(que: string): void;
  /** El error del motor, o `null` si salió bien. */
  mandar(punto: Point): Promise<string | null>;
}
/** El mapa grande (lo pone `main.ts`). */
export const selectorDePunto: { abrir: (e: Eleccion) => void; repintar: () => void } = { abrir: () => {}, repintar: () => {} };

/** Lo que pasa, por qué y el color de quien estorba. */
type Pega = { titulo: string; texto: string; color?: string };
const ORO = '#ffd23f', LINDE = '#d9c7a0', FUERA = '#120c06a8', CERCA = 3, LEJOS_DE_LO_RECHAZADO = 4;
const deja = (radio: number, d: number): string => `Deja ${cifra(radio)} de distancia. Aquí hay ${n0(d)}.`;
const miColor = (p: ProyeccionJugador): string => faccionColor(p.faccionId ?? '', p.facciones);
const alDia = (c: ContextoPlaza): { p: ProyeccionJugador; a: Asentamiento } => {
  const p = estadoCliente.proyeccionUltima ?? c.proyeccion;
  return { p, a: p.asentamientos.find((x) => x.id === c.asentamiento.id) ?? c.asentamiento };
};
const estorbo = (pega: Pega): string => fila(dibujoA('territorio', 38, pega.color ?? ''), pega.titulo, escapar(pega.texto), '', 'mal');
/** El botón «Sugerir sitio», en la tira de arriba y en la carta de un sitio donde no cabe. */
export const SUGERIR = acto('Sugerir sitio', 'data-eleccion="sugerir"', { id: 'objetivo', clase: 'fuerte' });
const carta = (titulo: string, dibujo: string, cabe: boolean, cuerpo: string, pagar: string, sugerir = ''): string => `<header><h2>${escapar(titulo)}</h2></header>${banda}<div class="losa-cuerpo"><div class="escena">${dibujoA(dibujo, 88)}${lacre(cabe ? 'Aquí sí' : 'Aquí no', cabe ? 'v' : 'r')}</div>${cuerpo}</div>
  ${cabe ? `<div class="vp-pagar">${pagar}</div>` : ''}<div class="losa-pie">${cabe ? acto('Marcar aquí', 'data-eleccion="marcar"', { id: dibujo, clase: 'fuerte' }) : sugerir}${acto('Otro punto', 'data-eleccion="otro"')}</div>`;

// ---------------------------------------------------------------- la aldea: en la tierra que la ciudad ganó con el nivel que le toca

/** Por qué no cabe la aldea. */
function pegaDeAldea(p: ProyeccionJugador, a: Asentamiento, m: MotivoDeSitio, f: number): Pega {
  const ciudad = a.nombre ?? 'La ciudad', { numero, nivel } = siguienteAldea(p, a), en = (x: { posicion: Point }): boolean => 'centro' in m && distancia(x.posicion, m.centro) < 0.01;
  switch (m.tipo) {
    case 'fuera': return { titulo: 'Fuera de vuestra tierra', texto: `${ciudad} no llega hasta aquí.` };
    case 'agua': return { titulo: 'Ahí no hay tierra firme', texto: 'Ni en el agua ni en las cumbres.' };
    case 'franja': return m.nivel > nivel ? { titulo: `Tierra del nivel ${romano(m.nivel)}`, texto: `Espera a la ${(reglasDePueblos()?.cupoPorNivel?.[m.nivel - 1] ?? numero) + 1}.ª aldea.` }
      : { titulo: m.nivel ? `Tierra del nivel ${romano(m.nivel)}` : 'Tierra ganada por un pueblo o una avanzada', texto: `La ${numero}.ª va ${nivel > 1 ? 'en la franja dorada' : 'dentro de la línea dorada'}.` };
    case 'pobre': return { titulo: 'Tierra pobre', texto: `Hacen falta ${Math.round(m.minima * 100)} de 100, y aquí hay ${Math.round(f * 100)}.` };
    case 'rio': return { titulo: 'Pegada al río', texto: 'Una aldea no puede pisar la orilla.' };
    case 'plaza': return { titulo: `Pegada a ${[...p.asentamientos, ...(p.asentamientosAvistados ?? [])].find(en)?.nombre ?? 'una ciudad'}`, texto: deja(m.radio, m.d) };
    case 'ruinas': return { titulo: 'Pegada a unas ruinas', texto: deja(m.radio, m.d) };
    case 'pueblo': { const x = (p.pueblos ?? []).find(en); return { titulo: x ? `Pegada a ${nombreSinNivel(x)}` : 'Pegada a la obra de un pueblo', texto: deja(m.radio, m.d) }; }
  }
}

/** Entre qué fertilidades van los colores: lo peor y lo mejor de donde cabe, sin exagerar una tierra casi igual. Al ganado le da lo mismo: toda del mejor color. */
const tramoDe = (s: SitiosDeAldea, id: Cultivo): Tramo => (id === 'ganado' ? { peor: -1, mejor: 0 } : { peor: Math.min(s.peor, s.mejor - 0.12), mejor: s.mejor });

/** La carta de la aldea en el punto tocado: cómo es la tierra, lo que daría, lo que vigila y lo que cuesta; si no cabe, por qué. */
export function htmlCartaDeAldea(p: ProyeccionJugador, a: Asentamiento, cultivoId: Cultivo, punto: Point, rechazo?: string): string {
  const cult = cultivo(cultivoId), pr = reglasDePueblos(), mapa = estadoCliente.mapaCache?.mapa, { fertilidadMinima } = reglasDeAldea();
  const sitio = mapa ? sitioDeAldea(mapa, zonaDeAldeaNueva(p, a), ocupadosParaAldea(p), fertilidadMinima, capaDeCultivo(cult.id), punto) : null, motivo = sitio?.motivo;
  const pega = rechazo ? { titulo: 'No se puede', texto: rechazo } : motivo && pegaDeAldea(p, a, motivo, sitio.f);
  const sitios = sitiosDeLaPlaza(p, a, cult.id), mejor = sitios?.mejor ?? 0, tramo = mejor ? tramoDe(sitios!, cultivoId) : { peor: fertilidadMinima, mejor: 1 }, n1 = pr?.aldea?.niveles?.['1'], porGranja = pr?.aldea?.cultivos?.[cult.id]?.produccion, cien = (f: number): number => Math.round(f * 100);
  const enBarra = (x: number): string => `${(Math.max(0, Math.min(1, (x - tramo.peor) / (tramo.mejor - tramo.peor))) * 100).toFixed(1)}%`;
  const rampa = Array.from({ length: 8 }, (_, i) => `rgb(${colorDelSitio(tramo.peor + ((tramo.mejor - tramo.peor) * i) / 7, -1, tramo).slice(0, 3).join(',')})`).join(',');
  const tierra = sitio && (!pega || motivo?.tipo === 'pobre') ? `<div class="vp-suelo"><b>Tierra de ${cien(sitio.f)} de 100</b><span style="background:linear-gradient(90deg,${rampa})">${mejor ? `<i style="left:${enBarra(mejor)}"></i>` : ''}<u style="left:${enBarra(sitio.f)}"></u></span>${mejor ? `<small>${sitio.f >= mejor - 0.005 ? 'La mejor de las que valen.' : `La mejor de las que valen tiene ${cien(mejor)}.`}</small>` : ''}</div>` : '';
  const da = !n1 ? '' : !cult.granjas ? fila(dibujoA('vaca', 40), 'Piel, carne y leche', 'El rebaño crece solo.')
    : sitio && porGranja ? fila(dibujoA(`r-${cult.produce}`, 40), `Daría ${cifra(Math.round(n1.granjas * porGranja * sitio.f * 10) / 10)} por minuto`, `${piezasDeAldea(cult, n1)}, con toda la gente.`) : '';
  return carta(cult.aldea, cult.id === 'ganado' ? 'o-aldeaGanado' : 'o-aldea', !pega,
    `${pega ? estorbo(pega) : `<p class="vp-pista">La ${siguienteAldea(p, a).numero}.ª de ${escapar(a.nombre ?? 'la ciudad')}, a ${n0(distancia(punto, a.posicion))} u de la ciudad.</p>`}${tierra}${pega ? '' : `${da}${fila(dibujoA('ojo', 34), `Vigila ${reglasDeVision().pueblo} a su alrededor`, 'Y sujeta la frontera si algún rival se acerca.')}`}`,
    `${precio(a, costeDeAldeaNueva() ?? {})}${n1 ? reloj(duracion(n1.obraMinutos)) : ''}<small>Con su carro</small>`, SUGERIR);
}

/** El sitio más ancho de lo que cumple `vale`, alrededor de `centro`: allí se lee su letrero. */
function dondeRotular(centro: Point, vale: (q: Point) => boolean): Point | null {
  let mejor: { q: Point; largo: number } | null = null;
  for (let k = 0; k < 24; k++) {
    const a = (k * Math.PI) / 12, en = (d: number): Point => ({ x: centro.x + d * Math.cos(a), y: centro.y + d * Math.sin(a) });
    for (let d = 16, desde = 16; d <= 120; d += 1) {
      if (vale(en(d))) continue;
      if (d - desde > (mejor?.largo ?? 5)) mejor = { q: en((d + desde) / 2), largo: d - desde };
      desde = d + 1;
    }
  }
  return mejor?.q ?? null;
}

/** El mejor sitio para la aldea: el de tierra más fértil (al ganado le da lo mismo) y, a igualdad, el más cercano a la ciudad; lejos de lo que el motor ya rechazó. */
export function sitioSugerido(validos: SitiosDeAldea['validos'], id: Cultivo, ciudad: Point, rechazados: readonly Point[] = []): Point | undefined {
  const vale = (q: Point & { f: number }): number => (id === 'ganado' ? 0 : q.f) - distancia(q, ciudad) / 1e5;
  return validos.filter((q) => rechazados.every((r) => distancia(q, r) > LEJOS_DE_LO_RECHAZADO)).reduce<(Point & { f: number }) | undefined>((x, y) => (x && vale(x) >= vale(y) ? x : y), undefined);
}

/** Abre el mapa para elegir dónde va la aldea. */
export function elegirSitioDeAldea(c: ContextoPlaza, id: Cultivo): void {
  const { a } = alDia(c), { numero, nivel } = siguienteAldea(alDia(c).p, a), zona = a.zonaReal ?? [], bases = a.basePorNivel ?? [], suya = bases[nivel - 1] ?? zona, anterior = bases[nivel - 2] ?? [];
  const cult = cultivo(id), dibujo = id === 'ganado' ? 'o-aldeaGanado' : 'o-aldea', en = dentroDe(zona), cada = bases.map(dentroDe), nombre = a.nombre ?? 'la ciudad';
  const letreros = bases.flatMap((_, i) => { const q = i === nivel - 1 ? null : dondeRotular(a.posicion, (x) => en(x) && cada[i]!(x) && !cada[i - 1]?.(x)); return q ? [{ q, texto: `Nivel ${romano(i + 1)}` }] : []; });
  let sitios: SitiosDeAldea | null = null, tramo: Tramo | undefined, caminos: { suya: Path2D; zona: Path2D; bases: Path2D[] } | null = null;
  const losSitios = (): SitiosDeAldea | null => (sitios ??= sitiosDeLaPlaza(alDia(c).p, a, id)), rechazados: Point[] = [];
  const eleccion: Eleccion = {
    dibujo,
    pregunta: `¿Dónde va la ${numero}.ª aldea de ${nombre}?`,
    pista: nivel > 1 ? `En la franja dorada: es la tierra que ganó ${nombre} con el nivel ${romano(nivel)}.` : `Dentro de la línea dorada, en la tierra más verde.`,
    ver: [bordeComun(suya, zona)],
    suelo(ctx, escala) {
      const mapa = estadoCliente.mapaCache?.mapa, { p } = alDia(c);
      caminos ??= { suya: caminoDe(suya, anterior), zona: caminoDe(zona), bases: bases.map((b) => caminoDe(b)) };
      const k = caminos, s = losSitios();
      if (s?.mejor) tramo ??= tramoDe(s, id);
      enElMundo(ctx, escala, () => {
        penumbra(ctx, k.suya, FUERA);
        if (mapa) dentroDelCamino(ctx, k.suya, () => dentroDelCamino(ctx, k.zona, () => pintarFertilidad(ctx, mapa, p.exploracion, reglasDeAldea().fertilidadMinima, 1, capaDeCultivo(cult.id), tramo)));
        dentroDelCamino(ctx, k.suya, () => penumbra(ctx, k.zona, FUERA));
        for (const b of k.bases) raya(ctx, b, escala, LINDE, 1.6, [6, 6]);
        rayaComun(ctx, k.suya, k.zona, escala, ORO, 4.6);
        for (const o of s?.aros ?? []) veto(ctx, o.centro, o.radio, escala);
        if (eleccion.punto) mirada(ctx, eleccion.punto, reglasDeVision().pueblo, escala);
      });
    },
    encima(ctx, escala) {
      const { p } = alDia(c), mapa = estadoCliente.mapaCache?.mapa, q = eleccion.punto, mejor = q ? undefined : eleccion.sugerido!();
      if (escala > CERCA) for (const l of letreros) letrero(ctx, l.texto, l.q, escala, '#1b1209cc', '#cdbb94');
      if (q) maqueta(ctx, dibujo, miColor(p), q, escala, !eleccion.rechazo && Boolean(mapa && !sitioDeAldea(mapa, zonaDeAldeaNueva(p, a), ocupadosParaAldea(p), reglasDeAldea().fertilidadMinima, capaDeCultivo(cult.id), q)?.motivo), selectorDePunto.repintar);
      else if (mejor) letrero(ctx, `Aquí va la ${numero}.ª aldea`, mejor, escala, '#6b4a08f2');
    },
    sugerido: () => sitioSugerido(losSitios()?.validos ?? [], id, a.posicion, rechazados),
    carta: (q) => { const d = alDia(c); return htmlCartaDeAldea(d.p, d.a, id, q, eleccion.rechazo); },
    mandar: async (punto) => {
      const rechazo = await c.ejecutar('marcarAldea', { asentamientoId: a.id, heroeId: c.proyeccion.heroeId, punto, cultivo: id });
      if (rechazo) rechazados.push(punto);
      return rechazo;
    },
  };
  selectorDePunto.abrir(eleccion);
}

// ---------------------------------------------------------------- la atalaya: empuja la frontera y vigila

/** Un círculo donde no se levanta la atalaya, y qué lo impide. */
interface Estorbo extends Omit<Aro, 'tipo'> { titulo: string; color?: string }
/** Lo de otras Facciones, la ciudad y lo que ya hay en pie, en el orden en que lo mira el motor. */
export function estorbosDeAtalaya(p: ProyeccionJugador, a: Asentamiento): Estorbo[] {
  const zona = reglasDeZona(), ancho = radioDelMapa('avanzada', 3), color = (f: string | undefined): string | undefined => (f ? faccionColor(f, p.facciones) : undefined);
  const ajeno = (x: { posicion: Point }, f: string | undefined, titulo = f ? `Muy cerca de lo de ${nombreDeFaccion(p, f)}` : 'Muy cerca de otra Facción'): Estorbo => ({ centro: x.posicion, radio: zona.separacionAjena, titulo, color: color(f) });
  const pisa = (x: { posicion: Point }, radio: number, titulo = 'Pegada a otra construcción'): Estorbo => ({ centro: x.posicion, radio: ancho + radio, titulo });
  const pueblos = p.pueblos ?? [], avanzadas = p.avanzadas ?? [], obras = (p.obrasDeMapa ?? []).filter((o) => o.tipo === 'pueblo' || o.tipo === 'aldea' || o.tipo === 'avanzada');
  return [
    ...[...(p.asentamientosAvistados ?? []), ...(p.asentamientosConocidos ?? [])].filter((x) => x.faccionId !== a.faccionId).map((x) => ajeno(x, x.faccionId, `Muy cerca de ${x.nombre ?? 'otra ciudad'}`)),
    ...construidoPorOtros(p).map((x) => ajeno(x, x.faccionId, x.ruinas ? 'Muy cerca de unas ruinas' : undefined)),
    { centro: a.posicion, radio: reglasDeObra()?.distanciaALaMadre ?? 15, titulo: `Pegada a ${a.nombre ?? 'la ciudad'}` },
    ...pueblos.map((x) => pisa(x, esAldea(x) ? radioDelMapa('aldea', 3) : radioDelMapa('pueblo'))),
    ...obras.map((o) => pisa(o, o.tipo === 'aldea' ? radioDelMapa('aldea', 3) : o.tipo === 'pueblo' ? radioDelMapa('pueblo') : ancho)),
    ...avanzadas.map((x) => pisa(x, ancho)),
    ...(p.campamentosMercenarios ?? []).map((x) => pisa(x, radioDelMapa('campamentoMercenarios'), 'Pegada a un campamento')),
    ...(p.campamentosBandidos ?? []).map((x) => pisa(x, radioDelMapa('campamentoBandidos'), 'Pegada a un campamento')),
  ];
}
const hastaDonde = (a: Asentamiento): Contornos => a.basePorNivel?.at(-1) ?? a.zonaReal ?? [];

/** Por qué no cabe la atalaya en un punto; `null` si cabe, salvo el camino. */
export function pegaDeAtalaya(p: ProyeccionJugador, a: Asentamiento, punto: Point): Pega | null {
  const mapa = estadoCliente.mapaCache?.mapa, ciudad = a.nombre ?? 'La ciudad';
  if (mapa && !firme(mapa, punto)) return { titulo: 'Ahí no hay tierra firme', texto: 'Ni en el agua ni en las cumbres.' };
  if (mapa && pegadoAlRio(mapa, punto, orillaDe(radioDelMapa('avanzada', 3)))) return { titulo: 'Pegada al río', texto: 'Una avanzada no puede pisar la orilla.' };
  const base = dentroDe(hastaDonde(a))(punto);
  if (!dentroDe(a.zonaReal ?? [])(punto)) return base ? { titulo: 'Esta tierra no es vuestra', texto: 'La avanzada empuja la frontera, pero nace dentro de ella.' } : { titulo: `${ciudad} no llega hasta aquí`, texto: 'Ponla dentro de la línea dorada.' };
  if (!base) return { titulo: 'Tierra ganada por un pueblo o una avanzada', texto: 'Ponla dentro de la línea dorada.' };
  const e = estorbosDeAtalaya(p, a).find((x) => distancia(x.centro, punto) < x.radio);
  return e ? { titulo: e.titulo, texto: deja(Math.ceil(e.radio), distancia(e.centro, punto)), color: e.color } : null;
}

/** De quien pierde tierra, lo suyo que ve el punto: con eso recibe el aviso. */
function quienLaVe(p: ProyeccionJugador, faccionId: string, punto: Point): string | null {
  const v = reglasDeVision(), ve = (x: { posicion: Point }, radio: number): boolean => distancia(x.posicion, punto) <= radio, suya = (x: { madreId: string }): boolean => madreDe(p, x).faccionId === faccionId;
  const av = (p.avanzadas ?? []).find((x) => suya(x) && !x.enRuinas && ve(x, v.avanzada[claveDeEtapa(x.etapa)] ?? 0));
  if (av) return nombreConArticulo(av.etapa).replace(/^(el|la) /, 'su ');
  const pueblo = (p.pueblos ?? []).find((x) => suya(x) && ve(x, v.pueblo));
  if (pueblo) return esAldea(pueblo) ? 'su aldea' : 'su pueblo';
  return [...(p.asentamientosAvistados ?? []), ...(p.asentamientosConocidos ?? [])].some((x) => x.faccionId === faccionId && ve(x, v.ciudad)) ? 'su ciudad' : null;
}

const ETAPAS = ['Ahora', 'De fuerte', 'De ciudadela'];
/** La carta de la atalaya en el punto tocado: la tierra que ganaría en cada etapa (`prevista`, cómo quedaría la frontera), a quién se la quita y lo que cuesta. */
export function htmlCartaDeAtalaya(p: ProyeccionJugador, a: Asentamiento, punto: Point, etapa: number, prevista: Contornos | null, rechazo?: string): string {
  const pega = rechazo ? { titulo: 'No se puede', texto: rechazo } : pegaDeAtalaya(p, a, punto), obra = reglasDeObra()?.obras?.atalaya;
  const r = !pega && prevista ? loQueCambia(a.zonaReal ?? [], prevista, zonasConocidas(p).filter((z) => z.faccionId !== a.faccionId)) : null;
  const dos = (dibujo: string, cifras: string, texto: string): string => `<div>${dibujoA(dibujo, 38)}<span><b>${cifras}</b>${texto}</span></div>`;
  const rivales = [...(r?.quita ?? [])].filter(([, n]) => n > 0), avisado = rivales.map(([f]) => ({ f, con: quienLaVe(p, f, punto) })).filter((x) => x.con);
  const color = (f: string): string => faccionColor(f, p.facciones);
  return carta('Atalaya', dibujoDeAvanzada(pega ? 1 : etapa), !pega, pega ? estorbo(pega) : `<div class="el-etapas" role="group" aria-label="Cómo quedaría en cada etapa">${ETAPAS.map((t, i) => `<button type="button" data-eleccion="etapa:${i + 1}" aria-pressed="${etapa === i + 1}">${dibujoA(dibujoDeAvanzada(i + 1), 40 + i * 6)}<small>${t}</small></button>`).join('')}</div>
    <div class="el-dos">${dos('territorio', r ? (r.gana ? `+${r.gana}` : 'Nada') : '…', 'de tierra')}${dos('ojo', String(reglasDeVision().avanzada[claveDeEtapa(etapa)] ?? ''), 'vigila a su alrededor')}</div>
    ${rivales.map(([f, n]) => fila(dibujoA('territorio', 38, color(f)), `${n} se la quita a ${nombreDeFaccion(p, f)}`, 'No hace falta guerra ni cuesta reputación.', '', 'bien')).join('')}
    ${avisado.map(({ f, con }) => fila(dibujoA('ojo', 34), `${nombreDeFaccion(p, f)} la verá`, `Está a la vista de ${con}: recibirá un aviso.`)).join('')}`,
    `${precio(a, obra?.costo ?? {})}${obra?.minutos ? reloj(duracion(obra.minutos)) : ''}`);
}

/** Abre el mapa para elegir dónde va la atalaya. */
export function elegirSitioDeAtalaya(c: ContextoPlaza): void {
  const { a } = alDia(c), base = hastaDonde(a), borde = [bordeComun(base, a.zonaReal ?? [])], arriba = arribaDe(borde);
  let etapa = 1;
  const prevista = (): Contornos | null => (eleccion.punto && !eleccion.rechazo && !pegaDeAtalaya(alDia(c).p, a, eleccion.punto) ? fronteraPrevista(a.id, eleccion.punto, etapa, selectorDePunto.repintar) : null);
  const eleccion: Eleccion = {
    dibujo: 'o-avanzada',
    pregunta: `¿Dónde va la atalaya de ${a.nombre ?? 'la ciudad'}?`,
    pista: 'Dentro de la línea dorada. Junto a la frontera gana más tierra.',
    ver: borde,
    suelo(ctx, escala) {
      const { p, a: ahora } = alDia(c), ajenas = zonasConocidas(p).filter((z) => z.faccionId !== a.faccionId), linea = caminoDe(base), zona = caminoDe(ahora.zonaReal ?? []), nueva = prevista(), q = eleccion.punto;
      enElMundo(ctx, escala, () => {
        penumbra(ctx, linea, '#120c0688');
        for (const z of ajenas) { const suya = caminoDe(z.contornos); ctx.fillStyle = '#c9402c2e'; ctx.fill(suya, 'evenodd'); raya(ctx, suya, escala, '#e0604a', 2.4); }
        if (nueva && q) rayado(ctx, caminoDe(ahora.zonaReal ?? [], nueva), ajenas.map((z) => caminoDe(z.contornos)), escala, q);
        raya(ctx, linea, escala, LINDE, 1.6, [6, 6]);
        rayaComun(ctx, linea, zona, escala, ORO, 4.2, [10, 7]);
        for (const e of estorbosDeAtalaya(p, a)) veto(ctx, e.centro, e.radio, escala);
        if (q) mirada(ctx, q, reglasDeVision().avanzada[claveDeEtapa(etapa)] ?? 0, escala);
      });
    },
    encima(ctx, escala) {
      const { p, a: ahora } = alDia(c), nueva = prevista(), q = eleccion.punto;
      if (!q) { if (arriba) letrero(ctx, `Hasta aquí llega ${a.nombre ?? 'la ciudad'}`, arriba, escala, '#6b4a08f2'); return; }
      const cabe = !eleccion.rechazo && !pegaDeAtalaya(p, a, q);
      maqueta(ctx, dibujoDeAvanzada(cabe ? etapa : 1), miColor(p), q, escala, cabe, selectorDePunto.repintar);
      const r = nueva && loQueCambia(ahora.zonaReal ?? [], nueva, []);
      if (r?.centro && r.gana > 60) letrero(ctx, `+${r.gana}`, r.centro, escala, '#1d3f74f2', '#fff');
    },
    carta: (q) => { const d = alDia(c); return htmlCartaDeAtalaya(d.p, d.a, q, etapa, prevista(), eleccion.rechazo); },
    tocar: (que) => { etapa = Number(que.split(':')[1]); },
    mandar: (posicion) => c.ejecutar('colocarAvanzada', { asentamientoId: a.id, heroeId: c.proyeccion.heroeId, posicion }),
  };
  selectorDePunto.abrir(eleccion);
}
