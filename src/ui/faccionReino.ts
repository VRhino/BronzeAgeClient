// Facción › Reino: la sala del trono con quien manda, la experiencia y lo que trae el nivel siguiente, lo que os pide atención (cada cosa lleva a su sitio) y, debajo, el reino en resumen.
import { bloqueDeDatos, horasDeEnfriamientoDeIngresoEnFaccion, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { faccionColor } from '../paletas';
import type { Faccion } from '../tiposDominio';
import { barra } from './casillaObjeto';
import { cercosDe } from './cercoReglas';
import { confirmar } from './dialogo';
import { ejercitosDeLaFaccion } from './ejercitos';
import { apuroDe, misCiudades, SIN_CIUDADES } from './faccionCiudades';
import { conSigno, dibujoDeLazo, dibujoDeTrato, enCrudo, escudo, ir, LAZO, lista, ROMANO, type PestanaDeFaccion } from './faccionComun';
import { CLASE, dibujoDeCiudad, PROPUESTA } from './faccionDiplomacia';
import { porMeritos } from './faccionGente';
import { acojo, alianzasActivas, claseDe, deClase, miFaccion, nombreDeFaccion, ofrecenPaz, plazo, propuestas, reglasReputacion, soyRecluta, soyRey, trataYo, tratoCon, tratos, type Clase, TITULO } from './faccionLogica';
import { cuantosSaberes, htmlLoProximo, saberPorAprender } from './faccionSaber';
import { dibujoDePuerta } from './faccionPuerta';
import { porCobrar } from './faccionTablon';
import { textoDeRuina } from './incidentes';
import { nombreDeHeroe } from './nombres';
import { cinta, cuantos, escapar, letrero } from './piezas';
import { alTocar, FLECHA, mandar, nombre, persona } from './ventanaPlaza';

const cifra = (n: number): string => Math.floor(n).toLocaleString('es-ES');

// ---------------------------------------------------------------- la sala del trono

/** El fondo de la sala: la greca, el friso, las columnas y el estandarte con el color de la Facción. */
function salaDelTrono(color: string): string {
  const columna = (x: number): string => `<path d="M${x - 17} 44H${x + 17}L${x + 12} 206H${x - 12}Z" fill="#a8321d"/><path d="M${x + 4} 44H${x + 17}L${x + 12} 206H${x + 3}Z" fill="#7c2213"/><path d="M${x - 22} 24H${x + 22}V33H${x - 22}Z" fill="#1f1a18"/><path d="M${x - 21} 33H${x + 21}Q${x + 20} 46 ${x + 14} 47H${x - 14}Q${x - 20} 46 ${x - 21} 33Z" fill="#2f2826"/><path d="M${x - 16} 206H${x + 16}V214H${x - 16}Z" fill="#cbbfa8"/>`;
  const veces = (n: number, f: (i: number) => string): string => Array.from({ length: n }, (_, i) => f(i)).join('');
  return `<svg class="fa-muro" viewBox="0 0 600 262" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 0H600V214H0Z" fill="#d9a05a"/><path d="M0 0H600V24H0Z" fill="#5a2412"/>${veces(19, (i) => `<path transform="translate(${i * 34 - 8} 12)" d="M0 7C8 7 8-7 17-7C25-7 25 5 17 5C11 5 12-3 17-2.500" fill="none" stroke="#f3e2ba" stroke-width="2.600"/>`)}<path d="M0 154H600V214H0Z" fill="#8f3a20"/><path d="M0 150H600V156H0Z" fill="#f3e2ba"/>
    <g fill="#c98a45">${veces(12, (i) => `<path d="M${i * 52 + 14} 150c-7-26 7-40 2-66c9 20 10 44 6 66Zm12 0c2-22 12-30 14-48c2 22-4 36-6 48Z"/>`)}</g><path d="M0 214H600V262H0Z" fill="#c9a466"/>${veces(16, (i) => `<path d="M${300 + (i - 8) * 44} 214L${300 + (i - 8) * 66} 262" stroke="#9a7644" stroke-width="2"/>`)}<path d="M0 234H600" stroke="#9a7644" stroke-width="2"/><path d="M196 44H404L394 214H206Z" fill="${color}" opacity=".3"/>${[40, 182, 418, 560].map(columna).join('')}</svg>`;
}
function podio(p: ProyeccionJugador, cargo: 'Rey' | 'Embajador', id: string | null | undefined): string {
  const rey = cargo === 'Rey';
  return `<div class="fa-podio ${rey ? 'fa-rey' : 'fa-emb'}">${rey ? `<span class="fa-trono">${dibujoA('sitial', 186)}</span>` : ''}${id ? persona(p, id, rey ? 116 : 104) : `<span class="fa-nadie2">${dibujoA('casco', 46)}</span>`}<span class="fa-placa"><b>${id ? nombre(p, id) : 'Sin designar'}</b>${cargo}</span></div>`;
}

/** Lo que eres de Recluta, lo que podrás hacer y quién te asciende. */
function eresRecluta(p: ProyeccionJugador): string {
  const f = miFaccion(p)!, casa = misCiudades(p).find((a) => a.id === p.heroe.residenciaId), asciende = new Map<string, string>();
  for (const [id, cargo] of [[f.reyId, 'Rey'], [f.embajadorId, 'Embajador'], [casa?.cargos?.gobernadorId, `Gobierna ${casa?.nombre ?? ''}`]] as const) if (id && !asciende.has(id)) asciende.set(id, cargo);
  return `<div class="fa-soy"><span class="fa-asc">${enCrudo(persona(p, p.heroeId, 92))}${FLECHA}${persona(p, p.heroeId, 92)}</span><div><b>Eres Recluta</b><p>Vives y peleas como los demás. Cuando te asciendan llevarás sus colores y podrás:</p><span class="fa-pod">${
    [['cofre', 'Sacar del almacén'], ['caravana', 'Crear caravanas'], ['c-gobernador', 'Tener cargos'], ['ciudad1', 'Fundar'], ['batalla', 'Empezar guerras']].map(([d, t]) => `<span>${dibujoA(d!, 34)}${t}</span>`).join('')}</span></div>
    <div class="fa-asct"><small>Te asciende uno de ellos:</small>${[...asciende].map(([id, cargo]) => `<span>${persona(p, id, 46)}<span><b>${nombre(p, id)}</b>${escapar(cargo)}</span></span>`).join('')}</div></div>`;
}

/** Lo que trae el nivel siguiente de la Facción, en palabras. */
export function loDelNivel(nivel: number): string[] {
  const gente = bloqueDeDatos<number[]>('MAXIMO_MIEMBROS_POR_NIVEL'), ciudades = bloqueDeDatos<number[]>('CAP_FUNDACION_POR_NIVEL'), cupos = bloqueDeDatos<Record<string, number[]>>('CUPO_NIVEL_ASENTAMIENTO');
  const mas = (t: number[] | null | undefined): number => (t && t[nivel - 1] !== undefined ? t[nivel - 1]! - t[nivel - 2]! : 0), l: string[] = [];
  if (mas(gente) > 0) l.push(`${gente![nivel - 1]} ciudadanos`);
  if (mas(ciudades) > 0) l.push(mas(ciudades) === 1 ? 'una ciudad más' : `${mas(ciudades)} ciudades más`);
  for (const q of [2, 3, 4, 5]) if (mas(cupos?.[`maxNivel${q}`]) > 0) l.push(`otra de nivel ${ROMANO[q]}`);
  return l;
}
function experiencia(f: Faccion): string {
  const xp = bloqueDeDatos<{ xpParaNivel?: number[] }>('NIVEL_FACCION')?.xpParaNivel, hasta = xp?.[f.nivel - 1];
  if (f.experiencia === undefined || hasta === undefined) return '';
  const desde = f.nivel > 1 ? xp![f.nivel - 2]! : 0, trae = loDelNivel(f.nivel + 1);
  return `<div class="fa-xp">${barra((f.experiencia - desde) / (hasta - desde), 'o')}<span><b>Nivel ${f.nivel}</b>${cifra(f.experiencia)} de ${cifra(hasta)}</span>${trae.length ? `<small>En el ${f.nivel + 1}: ${lista(trae)}.</small>` : ''}</div>`;
}

// ---------------------------------------------------------------- lo que pide tu atención

const pide = (a: string, dibujo: string, titulo: string, texto: string, clase = ''): string => `<button type="button" class="fa-pide${clase}" ${a}>${dibujo}<span><b>${escapar(titulo)}</b>${escapar(texto)}</span><u></u></button>`;
function atencion(p: ProyeccionJugador): string[] {
  const l: string[] = [], rey = soyRey(p), f = miFaccion(p)!;
  for (const a of misCiudades(p)) {
    const n = a.nombre ?? a.id, que = apuroDe(p, a), cercos = cercosDe(p, a.id), g = a.cargos?.gobernadorId;
    if (!que) continue;
    l.push(a.tomada ? pide(ir('ciudades', `v/${a.id}`), dibujoA('levanta', 38), `Los rebeldes tienen ${n}`, `Hay que retomarla con tropa.${a.tomada.ruinaEn === undefined ? '' : ` ${textoDeRuina(a.tomada.ruinaEn)}.`}`, ' r')
      : cercos.length ? pide(ir('ciudades', `v/${a.id}`), dibujoA('batalla', 38), `${lista(cercos.map((c) => nombreDeFaccion(p, c.atacanteId)))} ${cercos.length > 1 ? 'cercan' : 'cerca'} ${n}`, g ? `La defiende ${nombreDeHeroe(p, g)}.` : 'No tiene Gobernador.', ' r')
        : pide(ir('ciudades', `v/${a.id}`), dibujoA('levanta', 38), `${n} ${que.replace(/^S/, 's')}`, 'Hará falta tropa allí para vencerlos.', ' r'));
  }
  const paces = rey ? ofrecenPaz(p) : [], recibidas = rey ? propuestas(p).filter((x) => x.recibida) : [];
  if (paces.length) l.push(pide(ir('diplomacia', paces.length > 1 ? 'k/guerra' : `f/${paces[0]!.otraId}`), dibujoDeTrato(p, 'paz', paces[0]!.otraId, 38), `${lista(paces.map((t) => nombreDeFaccion(p, t.otraId)))} ${paces.length > 1 ? 'ofrecen' : 'ofrece'} la paz`, 'La guerra acaba si la firmáis también.'));
  if (recibidas.length > 2) l.push(pide(ir('diplomacia'), dibujoA('contrato', 38), `${recibidas.length} reinos os proponen un trato`, `El primero ${plazo(recibidas[0]!.expiraEn, p.instante)}.`));
  else for (const x of recibidas) l.push(pide(ir('diplomacia', `c/${x.id}`), dibujoDeTrato(p, x.tipo, x.otraId, 38, true), PROPUESTA[x.tipo].propone(nombreDeFaccion(p, x.otraId)), `${plazo(x.expiraEn, p.instante).replace(/^c/, 'C')}.`));
  const piden = acojo(p) ? f.solicitudes?.length ?? 0 : 0, saber = rey ? saberPorAprender(p) : null, premios = porCobrar(p), abierto = ejercitosDeLaFaccion(p).find((c) => c.politicaDeUnion === 'aceptar');
  if (piden) l.push(pide(ir('gente'), dibujoDePuerta('con_permiso', 40), piden > 1 ? `${piden} jugadores piden entrar` : `${nombreDeHeroe(p, f.solicitudes![0]!.heroeId)} pide entrar`, 'Tú decides quién pasa.'));
  if (rey && !f.embajadorId && porMeritos(f, true).length > 1) l.push(pide(ir('gente', 'n/embajador'), dibujoA('c-embajador', 38), 'No tienes Embajador', 'Trata con los demás reinos en tu nombre.'));
  if (saber) l.push(pide(ir('saber', saber.id), `<span class="fa-mini">${saber.dibujo}</span>`, `Podéis aprender ${saber.nombre.replace(/^./, (c) => c.toLowerCase())}`, 'La paga el almacén de la capital.'));
  if (premios.length) l.push(pide(ir('tablon'), dibujoA('tribuna', 34), premios.length > 1 ? `Hay ${premios.length} premios por cobrar` : 'Hay un premio por cobrar', `${premios[0]}.`));
  if (abierto) l.push(pide(ir('gente'), dibujoA('ejercito', 36), `El ejército de ${abierto.liderId ? nombreDeHeroe(p, abierto.liderId) : 'los vuestros'} busca gente`, `Van ${cuantos(abierto.participantes.length, 'héroe')}.`));
  return l;
}

// ---------------------------------------------------------------- el reino en resumen

function ciudades(p: ProyeccionJugador): string {
  const l = misCiudades(p), capital = miFaccion(p)?.capitalId;
  return l.length ? `<div class="fa-villas">${l.map((a) => { const cercada = cercosDe(p, a.id).length > 0, mal = cercada || a.levantamiento || a.tomada;
    return `<button type="button" class="${mal ? 'r' : ''}" ${ir('ciudades', `v/${a.id}`)}><span>${dibujoDeCiudad(p, a.faccionId, a.nivel, 56)}${a.id === capital ? `<i class="fa-cor">${dibujoA('corona', 20)}</i>` : ''}${mal ? `<i>${dibujoA(cercada ? 'batalla' : 'levanta', 28)}</i>` : ''}</span><b>${escapar(a.nombre ?? a.id)}</b></button>`; }).join('')}</div>`
    : SIN_CIUDADES;
}
const DE_ENTRADA = 4;
function conQuien(p: ProyeccionJugador): string {
  const l = tratos(p);
  if (!l.length) return `<p class="fa-pie">Todavía no tratáis con nadie.${trataYo(p) ? ' Empieza por un acuerdo comercial.' : ''}</p>`;
  const celda = (sel: string, dibujo: string, texto: string, nombreLazo: string, color: string): string => `<button type="button" ${ir('diplomacia', sel)}>${dibujo}<b>${texto}</b><em style="--c:${color}">${nombreLazo}</em></button>`;
  if (l.length <= DE_ENTRADA) return `<div class="fa-villas fa-tratos">${l.map((t) => celda(`f/${t.otraId}`, escudo(p, t.otraId, 54), escapar(nombreDeFaccion(p, t.otraId)), LAZO[t.lazo].nombre, LAZO[t.lazo].color)).join('')}</div>`;
  return `<div class="fa-villas fa-tratos">${(['guerra', 'alianza', 'vasallaje', 'comercio'] as Clase[]).filter((c) => l.some((t) => claseDe(t.lazo) === c)).map((c) => {
    const suyas = deClase(p, c), t = suyas[0]!, D = CLASE[c];
    return celda(suyas.length > 1 ? `k/${c}` : `f/${t.otraId}`, dibujoDeLazo(p, t.lazo, t.otraId, 54), String(suyas.length), suyas.length > 1 ? D.nombre : LAZO[t.lazo].nombre, D.color);
  }).join('')}</div>`;
}

interface ReglasPrestigio { victoria?: number; conquista?: number; fundacion?: number; ascensoPorNivel?: number; comercio?: number; alianzas?: { unaMasCada?: number }; estatuas?: number[]; maravilla?: number }
/** La senda del prestigio: lo que ya podéis levantar y a cuánto está lo siguiente. */
function prestigio(p: ProyeccionJugador, f: Faccion): string {
  const r = bloqueDeDatos<ReglasPrestigio>('PRESTIGIO'), n = f.prestigio;
  if (!r || n === undefined) return '';
  const E = r.estatuas ?? [], hitos: [number, string, string][] = [...E.map((u, i): [number, string, string] => [u, 'e-estatua', i ? `la ${i + 1}.ª estatua` : 'la primera estatua']), ...(r.maravilla === undefined ? [] : [[r.maravilla, 'e-maravilla', 'una Maravilla'] as [number, string, string]])];
  const paso = 100 / Math.max(1, hitos.length), i = hitos.filter(([u]) => n >= u).length, desde = i ? hitos[i - 1]![0] : 0, sig = hitos[i], cada = r.alianzas?.unaMasCada;
  const sube = [['vencer a otra Facción', r.victoria], ['conquistar', r.conquista], ['fundar', r.fundacion], ['subir una ciudad, por cada nivel suyo', r.ascensoPorNivel], ['comerciar con otras Facciones', r.comercio]].filter(([, v]) => v).map(([t, v]) => `+${v} por ${t}.`);
  return `${cinta('Prestigio')}<div class="fa-senda"${letrero('Prestigio', [...sube, 'No se gasta ni se pierde.'])} tabindex="0"><span class="fa-lau">${dibujoA('laurel', 46)}<b>${cifra(n)}</b></span><span class="fa-hitos">${barra(((i + (sig ? (n - desde) / (sig[0] - desde) : 0)) * paso) / 100, 'o')}${
    hitos.map(([u, d], j) => `<span class="${n >= u ? 'si' : ''}" style="left:${(j + 1) * paso}%">${dibujoA(d, d === 'e-maravilla' ? 50 : 46)}<b>${cifra(u)}</b></span>`).join('')}</span></div>
    <p class="fa-pie">${sig ? `Con ${cifra(sig[0] - n)} más podréis levantar ${sig[2]}.` : 'Podéis levantarlo todo.'}${f.topeAlianzas === undefined ? '' : ` Caben ${cuantos(f.topeAlianzas, 'alianza')} y tenéis ${alianzasActivas(p, f.id)}.${cada ? ` A ${cifra((Math.floor(n / cada) + 1) * cada)}, otra más.` : ''}`}</p>`;
}
function reputacion(f: Faccion): string {
  const r = reglasReputacion(), n = Math.max(-100, Math.min(100, f.reputacion ?? 0));
  const dice = ['Lo que opinan de vosotros los demás reinos.', ...(r ? [`Romper una alianza cuesta ${-r.penalizacionRomperAlianza}.`, `Dar la libertad a una vasalla da ${r.bonusLiberarVasalloVoluntario}.`, `Por debajo de ${conSigno(r.umbralBajoParaEmbajador)} no podéis proponer alianzas.`] : [])];
  return `${cinta('Reputación')}<div class="fa-fama"${letrero('Reputación', dice)} tabindex="0"><span><i class="fa-tope"></i><i class="fa-aguja" style="left:${(n + 100) / 2}%"><b>${conSigno(n)}</b></i></span><small><em>Nadie se fía</em><em>Todos os quieren</em></small></div>`;
}
function liga(p: ProyeccionJugador, f: Faccion): string {
  const L = f.liga;
  if (!L || L.miembrosIds.length < 2) return '';
  const que = (id: string): string => { const t = id === f.id ? null : tratoCon(p, id); return id === f.id ? 'Vosotros' : t && t.lazo !== 'comercio' ? { alianza: 'aliada', vasalla: 'vasalla', senora: 'señora', guerra: 'en guerra' }[t.lazo] : L.tieneVasallaje ? 'también vasalla' : 'aliada de los vuestros'; };
  return `${cinta('Vuestra Liga')}<div class="fa-liga">${[f.id, ...L.miembrosIds.filter((x) => x !== f.id)].map((id) => `<span>${escudo(p, id, 46)}<b>${escapar(nombreDeFaccion(p, id))}</b><small>${que(id)}</small></span>`).join('')}</div>
    <p class="fa-pie">${L.tieneVasallaje ? 'Os une el vasallaje.' : 'Os une la alianza.'} ${L.granReyId === f.id ? 'Vuestro Rey es Gran Rey.' : L.granReyId ? `El Gran Rey es el de ${escapar(nombreDeFaccion(p, L.granReyId))}.` : ''}</p>`;
}

const titulos = (p: ProyeccionJugador): string => `${cinta('Títulos del mundo')}<div class="fa-tits">${Object.entries(TITULO).map(([id, t]) => {
  const de = p.titulos?.find((x) => x.tituloId === id)?.poseedorId, mio = de === p.faccionId;
  return `<span class="${mio ? 'si' : ''}">${dibujoA(`ti-${id}${mio ? '-oro' : ''}`, 62)}<b>${t}</b><small>${mio ? 'Vosotros' : de ? escapar(nombreDeFaccion(p, de)) : 'De nadie'}</small></span>`;
}).join('')}</div>`;

function pintar(p: ProyeccionJugador): string {
  const f = miFaccion(p)!, l = atencion(p), l2 = misCiudades(p), C = f.capacidad, cap = f.capFundacion, s = cuantosSaberes(p), t = tratos(p).length, gente = C?.miembros ?? f.ciudadanosIds?.length ?? 0;
  const boton = (a: string, dibujo: string, n: number, que: string): string => `<button type="button" ${a}>${dibujo}<b>${n}</b><span>${que}</span></button>`;
  return `<div class="fa-sala">${salaDelTrono(faccionColor(f.id, p.facciones))}<div class="fa-col">${escudo(p, f.id, 126)}<span class="vp-medalla">${f.nivel}</span></div>${podio(p, 'Rey', f.reyId)}${podio(p, 'Embajador', f.embajadorId)}</div>${soyRecluta(p) ? eresRecluta(p) : ''}
    ${experiencia(f)}
    <div class="fa-cuatro">${boton(ir('gente'), dibujoA('compania', 34), gente, C ? `de ${C.miembrosMaximo} ciudadanos` : 'ciudadanos')}${boton(ir('ciudades'), dibujoA('ciudad2', 34), cap?.plazas ?? l2.length, cap ? `de ${cap.cap} ${cap.cap === 1 ? 'ciudad' : 'ciudades'}` : 'ciudades')}${boton(ir('diplomacia'), dibujoA('relacion', 34), t, t === 1 ? 'reino con trato' : 'reinos con trato')}${boton(ir('saber'), dibujoA('lira', 34), s.n, `saberes, Era ${ROMANO[s.era] ?? s.era}`)}</div>
    ${l.length ? `${cinta('Pide tu atención')}<div class="fa-pides">${l.join('')}</div>` : ''}
    ${cinta('Vuestras ciudades')}${ciudades(p)}${cinta('Con quién estáis')}${conQuien(p)}${htmlLoProximo(p)}${prestigio(p, f)}${reputacion(f)}${liga(p, f)}${titulos(p)}
    <div class="bp-lin fa-fin"><button type="button" class="vp-liso mal" data-fa-dejar>Dejar la Facción</button></div>`;
}

/** Qué pierdes al irte, con tu cargo por delante. */
function alDejarla(p: ProyeccionJugador): string {
  const f = miFaccion(p)!, otros = (f.ciudadanosIds ?? []).filter((id) => id !== p.heroeId);
  const cargo = f.reyId === p.heroeId ? (otros.length ? ' y el trono pasa al siguiente ciudadano que no sea Recluta, por orden de llegada' : '. Eres el último: la Facción se queda sin nadie') : f.embajadorId === p.heroeId ? ' y la Facción se queda sin Embajador' : '';
  return `Pierdes tu casa y tus cargos${cargo}. Vas al campamento de mercenarios más cercano con lo que llevas encima, y en ${horasDeEnfriamientoDeIngresoEnFaccion()} h no podrás pedir entrar en otra. Crear la tuya sí.`;
}

export const PESTANA_REINO: PestanaDeFaccion = {
  pintar: (p) => ({ html: pintar(p) }),
  cablear: (c) => alTocar(c.cuerpo, 'data-fa-dejar', async (_, b) => {
    if (await confirmar(alDejarla(c.proyeccion), { titulo: `¿Dejar ${miFaccion(c.proyeccion)?.nombre ?? 'la Facción'}?`, aceptar: 'Dejarla', peligro: true })) await mandar(c, b, 'dejarFaccion', {});
  }),
};
