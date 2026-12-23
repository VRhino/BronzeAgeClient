// Tu base › Séquito (Mercenarios_Por_Contrato §3.4-§3.7, §6.7, §8.4 y §8.5): hasta cuatro mercenarios a tus órdenes, contratados para ti o cedidos por tu Facción. El Mando abre las
// plazas; de cada uno, su contrato, sus órdenes, su equipo y sus tropas. Quien decide es el motor.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { dibujoA, figura } from '../dibujos/dibujos';
import type { ContratoMercenario, ItemInstancia, SlotEquipo } from '../tiposDominio';
import type { ContextoBase, PestanaDeBase } from './baseComun';
import { barra, cosa, monedas } from './casillaObjeto';
import { clasesDeHeroe, fichaDeObjeto, nombreDeClase } from './clasesHeroe';
import { confirmar } from './dialogo';
import { nombreDeTropa } from './ejercitos';
import { textoEnTiempoReal } from './estadoCliente';
import { miles } from './juegoVisual';
import { cablearLoQueDecides, htmlLoQueDecides } from './mercenarioDecide';
import { loQueDecides, tieneQueDecidir } from './mercenarioDecideReglas';
import { cablearValorar, medallasDe, objetivoDe, objetivosPropios, ORDEN, pendientesDeValorar, porCercania, porValorar, RANGO_MERCENARIO, renombreDelSiguienteRango, textoDeObjetivo } from './mercenarios';
import { armadurasQueSobran, HUECOS, nombreDeObjeto } from './objetosHeroe';
import { acto, cinta, escapar, heroe, letrero, tropitas } from './piezas';
import { juntos, moverEnLista, nivelesDePlaza, plazasLibres, puedeJuramentar, xpParaNivel, type ReglasMando } from './sequitoReglas';
import { rarezaDeTropa } from './tropaConColor';
import { alTocar, liderazgo, mandar, nombre, persona } from './ventanaPlaza';

type Parte = 'contrato' | 'ordenes' | 'equipo' | 'tropas';
const PLAZOS = [1, 3, 7];
const DIA_MS = 86_400_000;
/** Los sitios que se enseñan para guardar, sin pedir más. */
const SITIOS = 8;

let elegido: string | null = null;
let parte: Parte = 'contrato';
/** Eligiendo qué guarda: aún no se ha mandado. */
let guardando = false;
let todosLosSitios = false;
/** El hueco del mercenario que se está mirando. */
let hueco: SlotEquipo | null = null;

const cedido = (c: ContratoMercenario): boolean => c.trabajo !== 'servicio_personal';
const acabando = (c: ContratoMercenario): boolean => Boolean(c.finAplazado || c.devolucionAplazada);
const contigo = (p: ProyeccionJugador, c: ContratoMercenario): boolean => c.orden?.tipo === 'unirse' && c.orden.objetivo?.campo === 'heroeId' && c.orden.objetivo.id === p.heroeId;
const claseDe = (p: ProyeccionJugador, c: ContratoMercenario): string => fichaDeObjeto(c.equipamiento?.arma?.itemDefinitionId ?? '')?.clase ?? p.heroesVisibles.find((h) => h.heroeId === c.mercenarioId)?.classDefinitionId ?? 'lanza_escudo_redondo';
const quedaDe = (p: ProyeccionJugador, hasta: number): string => textoEnTiempoReal(Math.max(0, hasta - p.instante));

/** Las elecciones de pieza de mercenarios que ya no están en tu Séquito: sobreviven al contrato. */
const piezasDeOtros = (p: ProyeccionJugador) => (p.heroe.eleccionesPieza ?? []).filter((x) => x.venceEn > p.instante && !p.heroe.sequito?.some((c) => c.mercenarioId === x.mercenarioId));

/** Lo que pide atención en la pestaña: cesiones por contestar, contratos que vencen en menos de un día, lo que decides y los acabados por valorar. */
export function sequitoPideAtencion(p: ProyeccionJugador): number {
  const vence = (p.heroe.sequito ?? []).filter((c) => c.venceEn !== undefined && c.venceEn - p.instante < DIA_MS).length;
  const aDecidir = (p.heroe.sequito ?? []).filter((c) => tieneQueDecidir(p, c.mercenarioId, c)).length + piezasDeOtros(p).length;
  return vence + aDecidir + (p.heroe.cesiones ?? []).filter((x) => !x.aceptada).length + pendientesDeValorar(p, true);
}

const elMirado = (p: ProyeccionJugador): ContratoMercenario | undefined => p.heroe.sequito?.find((c) => c.mercenarioId === elegido) ?? p.heroe.sequito?.[0];

function plazas({ proyeccion: p, irA }: ContextoBase): string {
  const h = p.heroe, m = h.mando ?? { xp: 0, nivel: 1, plazas: 1 }, r = bloqueDeDatos<ReglasMando>('MANDO_SEQUITO'), niveles = r ? nivelesDePlaza(r) : [1], mirado = elMirado(p), sequito = h.sequito ?? [], libres = plazasLibres(h), contratar = irA('mercenarios');
  const desde = r ? xpParaNivel(m.nivel, r) : 0, hasta = r ? xpParaNivel(m.nivel + 1, r) : 0, tope = m.nivel >= 50;
  return `<div class="bp-mando"><span class="vp-medalla">${m.nivel}</span><span><b>Mando</b>${barra(tope || hasta <= desde ? 1 : (m.xp - desde) / (hasta - desde), 'o')}<small>${tope ? 'Ya es el más alto.' : `${miles(m.xp - desde)} de ${miles(hasta - desde)}. Sube peleando con tu Séquito.`}</small></span></div>
    <div class="bp-tiendas">${sequito.map((c) => {
      const publico = p.heroesVisibles.find((x) => x.heroeId === c.mercenarioId);
      return `<button type="button" class="bp-tie" data-merc="${escapar(c.mercenarioId)}" aria-pressed="${c === mirado}">${heroe(claseDe(p, c), 92, 'm')}<b>${nombre(p, c.mercenarioId)}</b><small>${cedido(c) ? 'Cedido' : 'Tuyo'}${publico?.nivel ? `, nivel ${publico.nivel}` : ''}</small>${tieneQueDecidir(p, c.mercenarioId, c) ? '<i>!</i>' : ''}</button>`;
    }).join('')}${niveles.slice(sequito.length).map((nivel, i) => (i < m.plazas - sequito.length
      ? i < libres ? `<${contratar ? 'button type="button" data-ir="mercenarios"' : 'span'} class="bp-tie bp-lib">${dibujoA('mercenarios', 48)}<b>Plaza libre</b><small>${contratar ? 'Contratar' : 'En una taberna o un campamento'}</small></${contratar ? 'button' : 'span'}>` : `<span class="bp-tie bp-lib">${dibujoA('mercenarios', 48)}<b>Guardada</b><small>Llega el que aceptaste</small></span>`
      : `<span class="bp-tie bp-cer">${dibujoA('candado', 34)}<b>Cerrada</b><small>Mando ${nivel}</small></span>`)).join('')}</div>`;
}

const cesiones = (p: ProyeccionJugador): string => (p.heroe.cesiones ?? []).map((x) => {
  const id = escapar(x.mercenarioId), lleva = p.heroesVisibles.find((h) => h.heroeId === x.mercenarioId)?.escuadrasQueLleva ?? [];
  return `<div class="bp-nota">${persona(p, x.mercenarioId, 70, 'm')}<span><b>Tu Facción te cede a ${nombre(p, x.mercenarioId)}</b>${x.aceptada ? 'Llega en cuanto acabe su batalla.' : `Lo propone ${nombre(p, x.propuestaPorId)}.${x.venceEn === undefined ? '' : ` Contesta antes de ${quedaDe(p, x.venceEn)}.`}`}${tropitas(lleva.map((s) => s.tropaId), 38)}</span>${
    x.aceptada ? '' : `<span class="bp-col">${plazasLibres(p.heroe) ? acto('Aceptar', `data-cesion-si="${id}"`, { clase: 'fuerte' }) : '<small class="bp-rojo">Sin plaza libre</small>'}${acto('Rechazar', `data-cesion-no="${id}"`)}</span>`}</div>`;
}).join('');

// ── lo de cada uno ──

function contrato(p: ProyeccionJugador, c: ContratoMercenario): string {
  const id = c.mercenarioId, l = p.heroe.lealtades?.find((x) => x.mercenarioId === id), valor = l?.valor ?? 0, ficha = p.heroesVisibles.find((h) => h.heroeId === id)?.fichaMercenario, sube = ficha && renombreDelSiguienteRango(ficha), tarifa = (d: number) => c.tarifas?.find((t) => t.plazoDias === d)?.monedas;
  const tramos = bloqueDeDatos<{ tramos: { desde: number; descuentoPct: number }[] }>('LEALTAD_SEQUITO')?.tramos.filter((t) => t.descuentoPct) ?? [], queda = c.venceEn === undefined ? null : c.venceEn - p.instante, juramento = c.tarifas?.find((t) => !PLAZOS.includes(t.plazoDias))?.monedas;
  const estado = acabando(c) ? ['peligro', 'Se marcha', c.devolucionAplazada ? 'Vuelve a tu Facción al acabar su batalla.' : 'Su contrato acabó: se va al terminar su batalla.', 'r']
    : cedido(c) ? ['territorio', 'Cedido por tu Facción', 'Se queda hasta que lo devuelvas. No te cuesta nada.', ''] : c.juramentado ? ['batalla', 'Juramentado', 'Su contrato no vence nunca.', '']
    : c.retenidoHasta !== undefined ? ['peligro', 'Su contrato venció', `Se queda ${quedaDe(p, c.retenidoHasta)} más. Renuévalo para que siga.`, 'r'] : queda === null ? null : ['misiones', `Le ${/^1 /.test(quedaDe(p, c.venceEn!)) ? 'queda' : 'quedan'} ${quedaDe(p, c.venceEn!)}`, queda < DIA_MS && !c.renovacionAutomaticaDias ? 'Si no renuevas, se marcha.' : c.renovacionAutomaticaDias ? 'Después se renueva solo.' : 'De contrato.', queda < DIA_MS && !c.renovacionAutomaticaDias ? 'r' : ''];
  const renueva = !cedido(c) && !c.juramentado && !acabando(c);
  return `<div class="bp-lea"${letrero('Lealtad', ['Sube cada día a tu lado, con cada victoria y al renovar. Con más lealtad cobra menos.'])}><span>${dibujoA('vitalidad', 26)}<b>Lealtad ${valor}</b></span><span class="bp-esc">${barra(valor / 100, 'r')}${tramos.map((t) => `<i class="${valor >= t.desde ? 'si' : ''}" style="left:${t.desde}%">−${t.descuentoPct} %</i>`).join('')}</span></div>
    ${ficha ? `<div class="bp-lea"><span>${dibujoA('ob-medalla_heroe_pequena', 28)}<b>Renombre ${miles(ficha.renombre)}</b></span><span class="bp-esc">${barra(sube ? ficha.renombre / sube : 1, 'o')}<small>${escapar(RANGO_MERCENARIO[ficha.rangoId] ?? ficha.rangoId)}. ${sube ? `Le faltan ${miles(sube - ficha.renombre)} para subir de rango.` : 'Es el rango más alto.'}</small></span></div>${medallasDe(ficha)}` : ''}
    ${estado ? `<div class="bp-nota ${estado[3]}">${dibujoA(estado[0]!, 44)}<span><b>${estado[1]}</b>${estado[2]}</span></div>` : ''}
    ${renueva ? `<div class="bp-ren">${PLAZOS.map((d) => {
        const n = tarifa(d), falta = n !== undefined && n > p.heroe.monedas;
        return `<button type="button" data-renueva="${d}"${falta || p.heroe.monedas <= 0 ? ' disabled' : ''}${letrero(`Renovar ${d} ${d === 1 ? 'día' : 'días'}`, [falta ? 'No te llegan las monedas' : 'Se añade a lo que le queda'])}><b>+${d}</b><span>${d === 1 ? 'día' : 'días'}</span>${n === undefined ? '' : monedas(n, falta)}</button>`;
      }).join('')}</div>
      <div class="bp-auto"><b>Renovar solo</b>${[0, ...PLAZOS].map((d) => `<button type="button" data-auto="${d}" aria-pressed="${(c.renovacionAutomaticaDias ?? 0) === d}">${d ? `${d} d` : 'No'}</button>`).join('')}</div>
      <div class="bp-jur">${dibujoA('batalla', 34)}<span><b>Juramento</b>${puedeJuramentar(p, c) ? 'Se queda contigo para siempre.' : `Con lealtad 100 se queda para siempre. Le faltan ${100 - valor}.`}</span>${puedeJuramentar(p, c) ? `${juramento === undefined ? '' : monedas(juramento, juramento > p.heroe.monedas)}${acto('Juramentar', 'data-jura', { apagado: juramento !== undefined && juramento > p.heroe.monedas })}` : ''}</div>` : ''}
    ${acabando(c) ? '' : `<div class="bp-lin"><button type="button" class="vp-liso mal" data-despide>${cedido(c) ? 'Devolverlo a la Facción' : 'Despedirlo'}</button></div>`}`;
}

const DIBUJO_DE_SITIO: Record<string, string> = { asentamientoId: 'ciudad2', puebloId: 'o-aldea', avanzadaId: 'o-avanzada', caravanaId: 'caravana' };
function ordenes(p: ProyeccionJugador, c: ContratoMercenario): string {
  if (acabando(c)) return '<p class="vp-pista">Ya no recibe órdenes: se marcha al acabar su batalla.</p>';
  const o = c.orden, conmigo = contigo(p, c), guarda = guardando || o?.tipo === 'guardar', ids = (p.heroe.sequito ?? []).map((x) => x.mercenarioId), i = ids.indexOf(c.mercenarioId), propios = objetivosPropios(p);
  const sitios = porCercania(p, [...propios.plazas, ...propios.pueblos, ...propios.avanzadas, ...propios.caravanas]), elSuyo = o?.tipo === 'guardar' && o.objetivo ? `${o.objetivo.campo}:${o.objetivo.id}` : '';
  const carta = (id: string, dib: string, titulo: string, texto: string, puesta: boolean): string => `<button type="button" data-orden="${id}" aria-pressed="${puesta}">${dibujoA(dib, 52)}<b>${titulo}</b><small>${texto}</small></button>`;
  return `${!o ? '<p class="vp-pista bp-rojo">Sin órdenes: solo se defiende.</p>' : conmigo ? (o.unido ? '<p class="vp-pista">Ya va en tu columna.</p>' : '') : `<p class="vp-pista">Ahora: ${escapar((ORDEN[o.tipo]?.nombre ?? o.tipo).toLowerCase())} ${escapar(textoDeObjetivo(p, o.objetivo))}.${o.venceEn === undefined ? '' : ` Le queda ${quedaDe(p, o.venceEn)}.`}</p>`}
    <div class="bp-ords">${carta('contigo', 'columna', 'Contigo', 'Sale en tu columna y pelea a tu lado', conmigo && !guardando)}${p.faccionId ? carta('guardar', 'defensa', 'Que guarde', 'Se queda a defender un sitio', guarda) : ''}</div>
    ${guarda && p.faccionId ? `<h4 class="bp-h4">Qué guarda</h4>${sitios.length ? `<div class="bp-sit">${sitios.slice(0, todosLosSitios ? undefined : SITIOS).map((s) => { const [campo, id] = s.valor.split(':') as [string, string]; return `<button type="button" data-guarda="${escapar(s.valor)}" aria-pressed="${s.valor === elSuyo}">${dibujoA(DIBUJO_DE_SITIO[campo] ?? 'mapa', 44)}<span>${escapar(textoDeObjetivo(p, { campo, id }))}</span>${s.detalle ? `<small>${escapar(s.detalle)}</small>` : ''}</button>`; }).join('')}</div>${sitios.length > SITIOS && !todosLosSitios ? `<div class="bp-lin"><button type="button" class="vp-liso" data-mas-sitios>Ver los ${sitios.length}</button></div>` : ''}` : '<p class="vp-pista">Tu Facción no tiene nada que guardar.</p>'}` : ''}
    ${ids.length > 1 ? `<h4 class="bp-h4">Cuándo entra en batalla</h4><div class="bp-act">${acto('Antes', 'data-turno="-1"', { apagado: !i })}<b class="bp-turno">${i + 1}.º</b>${acto('Después', 'data-turno="1"', { apagado: i === ids.length - 1 })}</div>` : ''}`;
}

/** ¿Le sirve la pieza a ese mercenario? La montura, siempre; la armadura, si es del peso de su clase; el arma, si admite todo lo que lleva puesto. */
function leSirve(p: ProyeccionJugador, c: ContratoMercenario, x: ItemInstancia): boolean {
  const f = fichaDeObjeto(x.itemDefinitionId);
  return f?.tipo === 'montura' || (f?.tipo === 'arma' && !armadurasQueSobran(c.equipamiento ?? {}, f.clase).length) || (f?.tipo === 'armadura' && Boolean(clasesDeHeroe()?.find((k) => k.id === claseDe(p, c))?.armaduras.some((a) => a === f.tipoArmadura)));
}

function equipo(p: ProyeccionJugador, c: ContratoMercenario): string {
  const prestado = new Set((c.equipoFijado ?? []).map((x) => x.hueco)), cerca = juntos(p, c), tuyas = p.heroe.inventario.filter((x) => leSirve(p, c, x)), mirada = hueco && c.equipamiento?.[hueco];
  return `${htmlLoQueDecides(p, c.mercenarioId, c, ['pieza', 'puntos'])}<p class="vp-pista">${escapar(nombreDeClase(claseDe(p, c)))}. ${prestado.size ? 'Con candado, lo que le has prestado tú.' : 'Todo lo que lleva es suyo.'}</p>
    <div class="bp-fila7">${HUECOS.map(([h, nombreHueco]) => {
      const x = c.equipamiento?.[h];
      return x ? `<span>${cosa(x, { atributos: `data-su-hueco="${h}" aria-pressed="${hueco === h}"`, detalle: prestado.has(h) ? 'Se la has prestado tú' : 'Es suya' })}${prestado.has(h) ? `<em>${dibujoA('candado', 16)}</em>` : ''}</span>` : `<span class="bp-cosa bp-vac">${nombreHueco}</span>`;
    }).join('')}</div>
    ${acabando(c) ? '' : cerca ? `${mirada ? `<div class="bp-lin"><span>${escapar(nombreDeObjeto(mirada.itemDefinitionId))}</span>${prestado.has(hueco!) ? '<button type="button" class="vp-liso" data-suelta>Que te la devuelva</button>' : ''}</div>` : ''}
      <h4 class="bp-h4">Préstale algo de tu mochila</h4>${tuyas.length ? `<div class="bp-rej">${tuyas.map((x) => cosa(x, { atributos: `data-presta="${x.casillaInventario}"`, detalle: 'Toca para prestársela' })).join('')}</div>` : '<p class="vp-pista">No llevas nada que le sirva.</p>'}
      <p class="vp-pista">Lo prestado vuelve a ti cuando se lo pidas o acabe el contrato.</p>` : '<p class="vp-pista bp-rojo">Para cambiar su equipo tenéis que estar en el mismo sitio.</p>'}`;
}

function tropas(p: ProyeccionJugador, c: ContratoMercenario): string {
  const suyas = c.escuadras ?? [], cerca = juntos(p, c) && !acabando(c), lleva = suyas.filter((x) => x.enLoadoutActivo).reduce((t, x) => t + x.liderazgo, 0), cabe = c.liderazgo ?? 0, todo = c.precioReponerTodo;
  return `${htmlLoQueDecides(p, c.mercenarioId, c, ['premio'])}<div class="bp-cupo">${liderazgo(`${lleva} de ${cabe}`)}${barra(cabe ? lleva / cabe : 0, lleva > cabe ? 'r' : '')}</div>
    ${suyas.length ? `<div class="bp-tros">${suyas.map((x) => {
      const va = x.enLoadoutActivo, puede = va || lleva + x.liderazgo <= cabe, faltan = x.unidades - x.cantidad, falta = x.precioReponer !== undefined && x.precioReponer > p.heroe.monedas;
      return `<div class="bp-tro bp-paga con-ti ${rarezaDeTropa(x.tropaId)}${va ? '' : ' bp-apa'}"><span class="bp-fig${x.cantidad ? '' : ' bp-nadie'}">${figura(`t-${x.tropaId}`, 62)}</span><span class="bp-dt"><b>${escapar(nombreDeTropa(x.tropaId))}</b><span class="bp-hom">${barra(x.cantidad / x.unidades, x.cantidad < x.unidades / 2 ? 'r' : '')}<em>${x.cantidad}<small>/${x.unidades}</small></em></span>
        <span class="bp-dat"><u class="bp-n"${letrero(`Nivel ${x.nivel}`)}>${x.nivel}</u>${liderazgo(x.liderazgo)}<button type="button" class="vp-liso" data-lleva="${escapar(x.id)}" aria-pressed="${va}"${cerca && puede ? '' : ' disabled'}>${va ? 'La lleva' : puede ? 'Que la lleve' : 'No cabe'}</button></span>${x.precioReponer === undefined ? faltan > 0 ? `<span class="bp-rojo">Faltan ${faltan}</span>` : '' : `<button type="button" class="vp-liso" data-cura="${escapar(x.id)}"${falta ? ' disabled' : ''}>Reponer ${faltan} ${monedas(x.precioReponer, falta)}</button>`}</span></div>`;
    }).join('')}</div>` : '<p class="vp-pista">No tiene tropas.</p>'}
    ${todo !== undefined && suyas.filter((x) => x.precioReponer !== undefined).length > 1 ? `<div class="bp-act">${monedas(todo, todo > p.heroe.monedas)}${acto('Reponer todas', 'data-cura-todas', { clase: 'fuerte', apagado: todo > p.heroe.monedas })}</div>` : ''}
    ${c.loadoutFijadoId && cerca ? '<div class="bp-lin"><button type="button" class="vp-liso" data-que-elija>Que elija él cuáles lleva</button></div>' : ''}
    ${!acabando(c) && !(juntos(p, c)) ? '<p class="vp-pista bp-rojo">Para elegir las que lleva tenéis que estar en el mismo sitio, y para reponerlas, en tu residencia.</p>' : cerca && todo === undefined && suyas.some((x) => x.cantidad < x.unidades) ? '<p class="vp-pista">Se reponen con los dos en tu residencia.</p>' : ''}`;
}

const PARTES: [Parte, string, string, (p: ProyeccionJugador, c: ContratoMercenario) => string][] = [['contrato', 'Contrato', 'misiones', contrato], ['ordenes', 'Órdenes', 'avisos', ordenes], ['equipo', 'Su equipo', 'armeria', equipo], ['tropas', 'Sus tropas', 'columna', tropas]];
function suTienda(p: ProyeccionJugador, c: ContratoMercenario): string {
  const d = loQueDecides(p, c.mercenarioId, c), avisa: Partial<Record<Parte, boolean>> = { equipo: Boolean(d.pieza) || d.puntos > 0, tropas: d.premios > 0 };
  return `<section class="bp-mer"><div class="bp-sub">${PARTES.map(([id, nombreParte, dib]) => `<button type="button" data-parte-merc="${id}" aria-pressed="${parte === id}">${dibujoA(dib, 24)}<span>${nombreParte}</span>${avisa[id] ? '<i>!</i>' : ''}</button>`).join('')}</div><div class="bp-den">${PARTES.find(([id]) => id === parte)![3](p, c)}</div></section>`;
}

export const PESTANA_SEQUITO: PestanaDeBase = {
  pintar: (c) => {
    const { proyeccion: p, irA } = c, mirado = elMirado(p), consigna = p.heroe.consigna ?? [], vale = p.heroe.inventario.find((x) => fichaDeObjeto(x.itemDefinitionId)?.tipo === 'vale'), acabados = porValorar(p, true);
    return { html: `${plazas(c)}${cesiones(p)}${mirado ? suTienda(p, mirado) : `<div class="bp-nadie2">${dibujoA('mercenarios', 90)}<h3>Aún no te sigue nadie</h3><p>Contrata a un mercenario: pelea a tu lado con sus propias tropas.${vale ? ' Tienes un vale que paga un contrato.' : ''}</p>${irA('mercenarios') ? acto('Ver mercenarios', 'data-ir="mercenarios"', { clase: 'fuerte' }) : ''}</div>`}
      ${piezasDeOtros(p).map((x) => htmlLoQueDecides(p, x.mercenarioId, undefined, ['pieza'])).join('')}
      ${consigna.length ? `${cinta('Te guardan')}${consigna.map((x, i) => `<div class="bp-nota">${cosa(x)}<span><b>${escapar(nombreDeObjeto(x.itemDefinitionId))}</b>La prestaste y no cupo al volver.</span>${acto('Recoger', `data-recoge="${i}"`)}</div>`).join('')}` : ''}
      ${acabados.length ? `${cinta('Acabó su contrato')}${acabados.map(([id, t]) => `<div class="bp-nota">${persona(p, id, 62, 'm')}<span><b>¿Cumplió ${nombre(p, id)}?</b>Lo que digas cambia su renombre.</span><span class="bp-col">${acto('Cumplió', `data-merc-valorar="${escapar(id)}" data-momento="${t.momento}" data-buena="si"`, { clase: 'fuerte' })}${acto('Mal', `data-merc-valorar="${escapar(id)}" data-momento="${t.momento}" data-buena="no"`)}</span></div>`).join('')}` : ''}` };
  },
  cablear: (c) => {
    const { cuerpo, proyeccion: p, repintar, ejecutar } = c, m = elMirado(p), mercenarioId = m?.mercenarioId;
    const manda = (b: HTMLElement, tipo: string, params: object = {}): Promise<boolean> => mandar(c, b, tipo, { mercenarioId, ...params });
    alTocar(cuerpo, 'data-merc', (id) => { elegido = id; hueco = null; guardando = false; repintar(); });
    alTocar(cuerpo, 'data-parte-merc', (x) => { parte = x as Parte; hueco = null; guardando = false; repintar(); });
    alTocar(cuerpo, 'data-cesion-si', (id, b) => void mandar(c, b, 'responderCesion', { mercenarioId: id, acepta: true }));
    alTocar(cuerpo, 'data-cesion-no', (id, b) => void mandar(c, b, 'responderCesion', { mercenarioId: id, acepta: false }));
    alTocar(cuerpo, 'data-recoge', (casilla, b) => void mandar(c, b, 'recogerDeLaConsigna', { casilla: Number(casilla) }));
    cablearValorar(cuerpo, ejecutar, repintar);
    cablearLoQueDecides(cuerpo, ejecutar, repintar);
    if (!m) return;
    alTocar(cuerpo, 'data-renueva', (d, b) => void manda(b, 'prorrogarContrato', { plazoDias: Number(d), pagarCon: 'monedas' }));
    alTocar(cuerpo, 'data-auto', (d, b) => void manda(b, 'configurarRenovacion', { plazoDias: Number(d) || undefined }));
    alTocar(cuerpo, 'data-jura', async (_v, b) => { if (await confirmar('Pagas una vez la tarifa del juramento y su contrato no vence nunca: solo acaba si lo despides.', { titulo: '¿Juramentarlo?', aceptar: 'Juramentar' })) await manda(b, 'juramentarMercenario'); });
    alTocar(cuerpo, 'data-despide', async (_v, b) => {
      const suyo = cedido(m), quien = p.nombresDeCompaneros[m.mercenarioId] ?? 'tu mercenario';
      if (await confirmar(suyo ? 'Vuelve a tu Facción y deja libre su plaza en tu Séquito. Lo que le prestaste vuelve a ti.' : 'Lo pagado no se devuelve, pierde lealtad contigo y tardarás en poder contratarlo otra vez. Lo que le prestaste vuelve a ti.', suyo ? { titulo: `¿Devolver a ${quien}?`, aceptar: 'Devolverlo' } : { titulo: `¿Despedir a ${quien}?`, aceptar: 'Despedirlo', peligro: true })) await manda(b, suyo ? 'acabarCesion' : 'despedirMercenario');
    });
    alTocar(cuerpo, 'data-orden', (x, b) => {
      guardando = x === 'guardar';
      if (guardando) repintar();
      else void mandar(c, b, 'ordenarMercenario', { mercenarioIds: [mercenarioId], tipo: 'unirse', objetivo: { heroeId: p.heroeId } }).then(repintar);
    });
    alTocar(cuerpo, 'data-mas-sitios', () => { todosLosSitios = true; repintar(); });
    alTocar(cuerpo, 'data-guarda', (sitio, b) => void mandar(c, b, 'ordenarMercenario', { mercenarioIds: [mercenarioId], tipo: 'guardar', objetivo: objetivoDe(sitio) }).then((bien) => { if (bien) { guardando = false; repintar(); } }));
    alTocar(cuerpo, 'data-turno', (paso, b) => { const ids = (p.heroe.sequito ?? []).map((x) => x.mercenarioId); void mandar(c, b, 'priorizarSequito', { mercenarioIds: moverEnLista(ids, m.mercenarioId, ids.indexOf(m.mercenarioId) + Number(paso)) }); });
    alTocar(cuerpo, 'data-su-hueco', (h) => { hueco = hueco === h ? null : h as SlotEquipo; repintar(); });
    alTocar(cuerpo, 'data-suelta', (_v, b) => void manda(b, 'soltarEquipoDeMercenario', { hueco }).then((bien) => { if (bien) { hueco = null; repintar(); } }));
    alTocar(cuerpo, 'data-presta', (casilla, b) => void manda(b, 'equiparAMercenario', { casilla: Number(casilla) }));
    alTocar(cuerpo, 'data-lleva', (id, b) => {
      const lleva = (m.escuadras ?? []).filter((x) => (x.id === id) !== x.enLoadoutActivo).map((x) => x.id);
      void (lleva.length ? manda(b, 'fijarLoadoutDeMercenario', { squadIds: lleva }) : manda(b, 'soltarLoadoutDeMercenario'));
    });
    alTocar(cuerpo, 'data-que-elija', (_v, b) => void manda(b, 'soltarLoadoutDeMercenario'));
    alTocar(cuerpo, 'data-cura', (escuadraId, b) => void manda(b, 'reponerMercenario', { escuadraId }));
    alTocar(cuerpo, 'data-cura-todas', (_v, b) => void manda(b, 'reponerMercenario'));
  },
  soltar: () => { guardando = false; todosLosSitios = false; hueco = null; },
};
