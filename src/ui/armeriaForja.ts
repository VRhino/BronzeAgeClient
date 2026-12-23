// La forja de la plaza y a quién se abre: el taller con la pieza que sale, lo que gasta, las recetas por tier y la pieza recién forjada. Las reglas, en `armeria.ts`; su CSS, en
// `estilos/reclutar.css`. Una forja dura unos segundos en el yunque y solo entonces sale la orden: su estado vive aquí para que un repintado a medias no lo pierda.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA } from '../dibujos/dibujos';
import type { AperturaForja, GrupoForja, ItemInstancia } from '../tiposDominio';
import { aperturaPara, enMochila, eraDelTier, grupoEnPlaza, GRUPOS_DE_FUERA, impuestoDeForja, materialesAMano, ordenDeEraDelMundo, recetasDeForja, type RecetaEnForja } from './armeria';
import { resideEnPlaza } from './cargosPlaza';
import { cablearSolo, cargando, enOrden, huecoDe, laUsas, mochila, palancaSolo, saldo, seFiltra, type ContextoArmeria } from './armeriaTienda';
import { cablearPonerla, ponerla } from './baseEquipo';
import { cifrasDeCosa, cosa, dibujoDeObjeto } from './casillaObjeto';
import { catalogoDeObjetos, fichaDeObjeto } from './clasesHeroe';
import { claveDeRareza, ROMANO, textoDeTier } from './fichaCombate';
import { ranura, ranuraDeRecurso } from './fichaTropa';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { nombreDeObjeto, rarezaDeObjeto } from './objetosHeroe';
import { acto, cinta, escapar, letrero } from './piezas';
import { alTocar, mandar, nada, palanca, type Pintado } from './ventanaPlaza';

const DURACION_MS = 3000;
let elegida: string | null = null;
/** La pieza que está en el yunque y desde cuándo. */
let enCurso: { objeto: string; desde: number } | null = null;
/** La orden ya salió: la nueva es la forjada de ese objeto que no estaba en `antes`. */
let esperando: { objeto: string; antes: Set<string> } | null = null;
/** La recién forjada, a la vista hasta «Continuar». */
let premio: ItemInstancia | null = null;
let forjadasVistas = new Set<string>();
/** La calidad que le salió a cada una, por su `itemInstanceId`. */
const calidades = new Map<string, number>();
/** La ventana de ahora, para acabar la forja aunque se haya repintado entretanto. */
let viva: ContextoArmeria | null = null;

/** El hecho `heroe.objeto_forjado` dice la calidad de la pieza (`obj-N`). */
export function anotarCalidadDeForja(pieza: string, calidad: number): void {
  const id = pieza.startsWith('obj-') ? pieza : `obj-${pieza}`;
  calidades.set(id, calidad);
  if (premio?.itemInstanceId === id) viva?.refrescar();
}

const etiquetaDeTier = (id: string): string => `<em class="bp-ti con-ti ${rarezaDeObjeto(id)}">${escapar(textoDeTier(fichaDeObjeto(id)?.tier ?? 1))}</em>`;
const frenteA = (p: ProyeccionJugador, id: string): ItemInstancia | null => { const f = fichaDeObjeto(id)!; return (laUsas(p, f) ? p.heroe.equipamiento[huecoDe(f)] : null) ?? null; };

/** Lo que sale mal, en pocas palabras. */
function queFalta({ faltan }: RecetaEnForja): string {
  const hueco = faltan.find((x) => x.includes('casilla'));
  return hueco ? `Te falta ${hueco}` : faltan.length > 1 ? `Te faltan ${faltan.length} cosas` : faltan[0] ? `Te ${/^(un|una|1) /.test(faltan[0]) ? 'falta' : 'faltan'} ${faltan[0]}` : '';
}

function taller(r: RecetaEnForja): string {
  const { id, nombre } = r.f, [min, max] = r.f.forja!.calidad, encendida = Boolean(enCurso) || !r.faltan.length;
  return `<div class="ra-taller${enCurso ? ' ra-anda' : ''}"><div class="ra-horno">${dibujoA(encendida ? 'forjaViva' : 'forjaFria', 150)}</div>
      <div class="ra-yun"><span class="ra-pieza con-ti ${rarezaDeObjeto(id)}">${dibujoDeObjeto(id, 74)}</span>${dibujoA('yunque', 74)}<span class="ra-maza">${dibujoA('maza', 62)}</span></div>
      <div class="ra-dice"><b>${escapar(nombre)}</b>${etiquetaDeTier(id)}<div class="ra-cal"${letrero('Calidad', [`Sale al azar entre ${min} y ${max}`, 'Cuanto más alta, mejores son todas sus cifras. La de la tienda es de 100'])} tabindex="0"><span></span><small><b>${min}</b>calidad al azar<b>${max}</b></small></div></div></div>`;
}

function gasta(p: ProyeccionJugador, r: RecetaEnForja, mano: Record<string, number>, recargoPct: number): string {
  const { plano, crisoles, materiales } = r.f.forja!, inv = p.heroe.inventario;
  return `<div class="ra-rans">${Object.entries(materiales).map(([m, n]) => ranuraDeRecurso(m, n, Math.floor(mano[m] ?? 0))).join('')}${ranura(dibujoDeObjeto(`plano_${plano}`, 38), 1, enMochila(inv, `plano_${plano}`), `Plano ${ROMANO[plano]}`)}${
    crisoles ? ranura(dibujoDeObjeto('crisol', 36), crisoles, enMochila(inv, 'crisol'), crisoles === 1 ? 'Crisol' : 'Crisoles') : ''}${ranura(dibujoA('moneda', 32), r.impuesto, p.heroe.monedas ?? 0, 'Monedas', ['Van al fondo de la plaza', ...(recargoPct ? [`Con un recargo del ${recargoPct} % por ser de fuera`] : [])])}</div>`;
}

/** Los estantes, uno por tier; los que aún no abre la Era del mundo, con su candado. */
function estantes(p: ProyeccionJugador, recetas: RecetaEnForja[]): string {
  const era = ordenDeEraDelMundo(p), inv = p.heroe.inventario;
  return [2, 3, 4, 5].map((t) => {
    const suyas = recetas.filter((r) => r.tier === t), cerrado = eraDelTier(t) > era;
    if (!cerrado && !suyas.length) return '';
    return `<div class="ra-tier con-ti r-${claveDeRareza(t)}"><span${letrero(textoDeTier(t), [`Planos que llevas: ${enMochila(inv, `plano_${t}`)}`])}><b>${ROMANO[t]}</b></span>${cerrado ? `<p>${dibujo('candado')}Se abre en la Era ${ROMANO[eraDelTier(t)]}</p>` : `<div>${suyas.map((r) =>
      cosa({ itemDefinitionId: r.f.id }, { atributos: `data-elige="${escapar(r.f.id)}" aria-pressed="${r.f.id === elegida}"`, clase: r.faltan.length ? 'ra-frio' : 'ra-luz', velo: !laUsas(p, r.f), detalle: r.faltan.length ? `Te falta: ${r.faltan.join(', ')}.` : 'Puedes forjarla.' })).join('')}</div>`}</div>`;
  }).join('');
}

function recienForjada(p: ProyeccionJugador, x: ItemInstancia): Pintado {
  const id = x.itemDefinitionId, f = fichaDeObjeto(id)!, [min, max] = f.forja!.calidad, calidad = calidades.get(x.itemInstanceId ?? '');
  return {
    html: `<div class="ra-premio"><div class="ra-rayos con-ti ${rarezaDeObjeto(id)}">${dibujoDeObjeto(id, 128)}</div><h3>${escapar(nombreDeObjeto(id))}</h3>${etiquetaDeTier(id)}
      ${calidad === undefined ? '' : `<div class="ra-cal ra-ya"><span><i style="left:${(100 * (calidad - min)) / (max - min)}%"></i></span><small><b>${min}</b><strong>Calidad ${calidad}</strong><b>${max}</b></small></div>`}${cifrasDeCosa(x, frenteA(p, id))}<p class="vp-pista">Ya está en tu mochila.</p></div>`,
    pie: `<div class="losa-pie">${ponerla(p, x, f).boton}${acto('Continuar', 'data-sigue')}</div>`,
  };
}

export function htmlForja({ proyeccion: p, asentamiento: a }: ContextoArmeria): Pintado {
  if (!catalogoDeObjetos()) return { html: cargando() };
  const forjadas = p.heroe.inventario.filter((x) => x.itemInstanceId), nueva = esperando && forjadas.find((x) => x.itemDefinitionId === esperando!.objeto && !esperando!.antes.has(x.itemInstanceId!));
  if (nueva) { premio = nueva; esperando = enCurso = null; }
  // puede haberse puesto, vendido o guardado desde Tu base
  else if (premio) premio = forjadas.find((x) => x.itemInstanceId === premio!.itemInstanceId) ?? null;
  forjadasVistas = new Set(forjadas.map((x) => x.itemInstanceId!));
  if (premio) return recienForjada(p, premio);
  const reside = resideEnPlaza(p, a), { recursos, donde } = materialesAMano(p, reside), { recargoPct } = aperturaPara(a, grupoEnPlaza(p, a));
  const todas = recetasDeForja(p, a, reside), recetas = todas.filter((r) => !seFiltra(p, r.f)).sort((x, y) => enOrden(x.f, y.f)), listas = recetas.filter((r) => !r.faltan.length);
  if (!recetas.some((r) => r.f.id === elegida)) elegida = (listas[0] ?? recetas[0])?.f.id ?? null;
  const r = recetas.find((x) => x.f.id === elegida), falta = r && queFalta(r);
  return {
    html: `${saldo(p, mochila(p))}${r ? `${taller(r)}${gasta(p, r, recursos, recargoPct)}
      <div class="bp-act ra-forja">${enCurso ? `<span class="ra-prog" style="animation-delay:-${Math.min(DURACION_MS, Date.now() - enCurso.desde)}ms"></span><b>Forjando…</b>` : `${falta ? `<span class="ra-mot">${escapar(falta)}</span>` : ''}${acto('Forjar', 'data-forja', { clase: 'fuerte', apagado: Boolean(falta) })}`}</div>
      ${cifrasDeCosa({ itemDefinitionId: r.f.id }, frenteA(p, r.f.id))}
      <p class="vp-pista">Los materiales salen ${escapar(donde)}.${recargoPct ? ` Por ser de fuera pagas un recargo del ${recargoPct} %.` : ''}</p>` : nada('forjaFria', 'No hay nada que forjar', todas.length ? 'Quita «Solo lo que uso» para ver lo de otras clases.' : 'Las recetas llegan con los metales que abre la Facción de esta plaza.')}
      ${todas.length ? `${cinta(`Puedes forjar ${listas.length} de ${recetas.length}`)}${palancaSolo()}` : ''}${estantes(p, recetas)}`,
  };
}

/** Acaba lo que estaba en el yunque: manda la orden y enseña la pieza. */
async function acabar(objeto: string): Promise<void> {
  esperando = { objeto, antes: new Set(forjadasVistas) };
  if (!(await mandar(viva!, document.createElement('button'), 'forjarObjeto', { objeto }))) esperando = null;
  enCurso = null;
  viva!.refrescar();
}

export function cablearForja(c: ContextoArmeria): void {
  viva = c;
  const { cuerpo } = c;
  alTocar(cuerpo, 'data-elige', (id) => {
    if (enCurso) return;
    elegida = id;
    c.refrescar();
    cuerpo.querySelector('.losa-cuerpo')?.scrollTo({ top: 0, behavior: 'smooth' });
  });
  alTocar(cuerpo, 'data-forja', () => {
    if (enCurso || esperando) return;
    enCurso = { objeto: elegida!, desde: Date.now() };
    c.refrescar();
    setTimeout(() => void acabar(enCurso!.objeto), DURACION_MS);
  });
  alTocar(cuerpo, 'data-sigue', () => { premio = null; c.refrescar(); });
  if (premio) cablearPonerla(c, () => premio!, () => { premio = null; c.refrescar(); });
  cablearSolo(c);
}

// ── Abrir la forja a otros ──

/** Cómo se quiere abrir a cada grupo, por plaza y grupo, hasta que se guarda. */
const borrador = new Map<string, AperturaForja>();
const FIGURA: Record<GrupoForja, [string, string]> = { aliados: ['h-espada_escudo_mediano', '#e0b23f'], neutrales: ['h-arco_lanza', '#8f897b'], enemigos: ['h-hacha_dos_manos', '#d9493a'] };
type Abrir = Pick<ContextoPlaza, 'asentamiento'>;
const actualDe = ({ asentamiento: a }: Abrir, g: GrupoForja): AperturaForja => aperturaPara(a, g);
const quieroDe = (c: Abrir, g: GrupoForja): AperturaForja => borrador.get(`${c.asentamiento.id}|${g}`) ?? actualDe(c, g);
const cambiados = (c: Abrir): GrupoForja[] => GRUPOS_DE_FUERA.map(([g]) => g).filter((g) => { const x = actualDe(c, g), y = quieroDe(c, g); return x.abierta !== y.abierta || (y.abierta && x.recargoPct !== y.recargoPct); });

export function htmlAbrirForja(c: ContextoArmeria): Pintado {
  const { asentamiento: a } = c;
  if (!catalogoDeObjetos()) return { html: cargando() };
  return {
    html: `<div class="bp-avi">${dibujoA('moneda', 40)}<p><b>El fondo guarda ${miles(a.forja?.fondo ?? 0)} monedas.</b> Lo llenan los que forjan aquí. Con él, el Rey, el Embajador o el Gobernador pagan contratos de mercenarios.</p></div>
      <div class="ra-gres">${GRUPOS_DE_FUERA.map(([g, nombre]) => {
        const { abierta, recargoPct } = quieroDe(c, g), [id, color] = FIGURA[g];
        return `<div class="ra-gre${abierta ? ' ra-si' : ''}"><span style="--faccion:${color}">${dibujoA(id, 92)}</span>${dibujoA(abierta ? 'forjaViva' : 'forjaFria', 84)}<div><b>${nombre}</b><span class="ra-pal">${palanca(abierta, `La forja, abierta a: ${nombre.toLowerCase()}`, `data-grupo="${g}"`)}${abierta ? 'Pueden forjar' : 'No forjan'}</span>${abierta ? `
          <span class="ra-recs" role="group" aria-label="Recargo">${(catalogoDeObjetos()?.forja?.recargosPct ?? []).map((x) => `<button type="button" data-recargo="${g}:${x}" aria-pressed="${x === recargoPct}">${x ? `+${x} %` : 'Sin recargo'}</button>`).join('')}</span><small>Una pieza de tier II les cuesta ${miles(impuestoDeForja(2, recargoPct) ?? 0)} monedas</small>${
          (a.puertaCerradaA ?? []).includes(g) ? `<small class="ra-ojo">${dibujo('candado')}Tu puerta les está cerrada: no entran.</small>` : ''}` : ''}</div></div>`;
      }).join('')}</div><p class="vp-pista">Los de tu Facción forjan siempre y sin recargo.</p>`,
    pie: cambiados(c).length ? `<div class="losa-pie">${acto('Deshacer', 'data-deshace')}${acto('Guardar', 'data-guarda', { clase: 'fuerte' })}</div>` : '',
  };
}

export function cablearAbrirForja(c: ContextoArmeria): void {
  const { cuerpo, asentamiento: a } = c, pon = (g: GrupoForja, x: Partial<AperturaForja>): void => { borrador.set(`${a.id}|${g}`, { ...quieroDe(c, g), ...x }); c.refrescar(); };
  const olvidar = (): void => { for (const [g] of GRUPOS_DE_FUERA) borrador.delete(`${a.id}|${g}`); c.refrescar(); };
  alTocar(cuerpo, 'data-grupo', (g) => pon(g as GrupoForja, { abierta: !quieroDe(c, g as GrupoForja).abierta }));
  alTocar(cuerpo, 'data-recargo', (v) => { const [g, x] = v.split(':') as [GrupoForja, string]; pon(g, { recargoPct: Number(x) }); });
  alTocar(cuerpo, 'data-deshace', olvidar);
  alTocar(cuerpo, 'data-guarda', async (_v, b) => {
    for (const grupo of cambiados(c)) if (!(await mandar(c, b, 'configurarForja', { asentamientoId: a.id, grupo, ...quieroDe(c, grupo) }))) return;
    olvidar();
  });
}
