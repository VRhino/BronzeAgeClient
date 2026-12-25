// La carta del edificio elegido en la plaza: lo que hace, su obra, su mejora y lo que se le puede mandar. En los talleres de varias recetas, cambiar de receta (`elegirReceta`).
import { bloqueDeDatos, catalogoDeTecnologia, nivelesDeEdificio, type NivelDeEdificio, type RecetaDeEdificio } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE } from '../paletas';
import type { Edificio } from '../tiposDominio';
import { nombreDeTecnologia } from './aedas';
import { costeDeRehacer, dibujoRoto, filaDeRehacer, minutosDeRehacer, nivelQuePide } from './arrasada';
import type { ContextoPlaza } from './ganchos';
import { cuentaAtras, duracion, miles } from './juegoVisual';
import { poblacionDePlaza } from './panelCentro';
import { avanceDeObra, confirmarCancelarObra, seOfreceMejorar } from './panelObras';
import { acto, adobes, cabecera, dato, datos, escapar, lacre, letrero } from './piezas';
import { esDeUnaReceta, recetaActiva, recetasDistintas, recetasElegibles } from './recetasUnicas';
import { funcionDe, loQueDaAhora, loQueAnade } from './tipsPlaza';
import { adoptadasDe, alTocar, candado, cifra, cuantoHay, FLECHA, faltan, mandar, motivoDePago, nombreDeRecurso, precio, reloj, requisito } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

const nombreDe = (tipo: string): string => EDIFICIO_NOMBRE[tipo] ?? tipo;
/** El taller cuya lista de recetas está abierta. */
let cambiando = '';

const factorBuey = (tipo: string): number => bloqueDeDatos<Record<string, { factorBuey?: number }>>('EDIFICIO_CATALOGO')?.[tipo]?.factorBuey ?? 1;
const insumos = (r: RecetaDeEdificio, veces: number, alto = 26): string => Object.entries(r.consumePorUnidad).map(([x, n]) => `<span${letrero(nombreDeRecurso(x))}>${dibujoA(`r-${x}`, alto)}<b>${cifra(n * veces)}</b></span>`).join('');

/** Lo que da de verdad por minuto un edificio de ese tipo: la proyección lo trae por tipo y se reparte entre los que trabajan lo mismo. */
function ritmoDe({ proyeccion: p, asentamiento: a }: ContextoPlaza, e: Edificio, produce?: string): number | undefined {
  const x = (p.produccionDeAsentamiento ?? []).find((it) => it.tipo === e.tipo && (!produce || it.recurso === produce));
  const iguales = a.edificios.filter((o) => o.tipo === e.tipo && o.estado === 'activo' && !o.recetaParada && recetaActiva(o) === recetaActiva(e)).length;
  return x && x.cantidadPorMinuto / Math.max(1, iguales);
}

const lineas = (lista: string[]): string => (lista.length ? `<ul class="vp-da">${lista.map((x) => `<li>${x}</li>`).join('')}</ul>` : '');

/** Un taller: lo que gasta y lo que hace por minuto, o por qué está parado. */
function htmlObrador(c: ContextoPlaza, e: Edificio, r: RecetaDeEdificio): string {
  const { asentamiento: a } = c, pleno = r.produccionBase * (e.buey ? factorBuey(e.tipo) : 1);
  const falta = Object.entries(r.consumePorUnidad).filter(([x, n]) => cuantoHay(a, x) < n).map(([x]) => nombreDeRecurso(x));
  const parado = e.recetaParada ? `Con la plaza en este nivel no caben tantas recetas distintas en ${e.tipo === 'bodega' ? 'las bodegas' : 'las prensas'}. Elige otra.`
    : a.recetasPausadas?.includes(r.produce) ? 'Los talleres que hacen esto están parados por orden del consejo.'
      : falta.length ? `No queda ${falta.join(' ni ')}.` : e.pausadoPorAlmacenLleno ? 'El almacén está lleno.' : '';
  const ritmo = parado ? pleno : ritmoDe(c, e, r.produce) ?? pleno, brazos = ['molino', 'horno'].includes(e.tipo) ? 'campesinos' : 'artesanos';
  return `<div class="vp-obrador${parado ? ' parado' : ''}">${insumos(r, ritmo)}${FLECHA}<span${letrero(nombreDeRecurso(r.produce))}>${dibujoA(`r-${r.produce}`, 36)}<b>${cifra(ritmo)}</b></span><small>por minuto</small></div>
    ${parado ? `<p class="vp-motivo">Parado. ${escapar(parado)}</p>` : ritmo < pleno * 0.99 ? `<p class="vp-motivo">Faltan ${brazos}: con todos haría ${cifra(pleno)}.</p>` : ''}`;
}

/** Las recetas de un taller, para elegir otra: las que no se pueden, con lo que piden. */
function htmlRecetas(c: ContextoPlaza, e: Edificio, recetas: RecetaDeEdificio[]): string {
  const { asentamiento: a } = c, adoptadas = adoptadasDe(c.proyeccion), activa = recetaActiva(e), elegibles = new Set(recetasElegibles(a, e));
  return `<div>${recetas.map((r) => {
    const pide = r.requiereEdificio;
    const no = r.requiereTecnologia && adoptadas && !adoptadas.includes(r.requiereTecnologia) ? `Pide ${nombreDeTecnologia(catalogoDeTecnologia(), r.requiereTecnologia)}`
      : pide && !a.edificios.some((x) => x.tipo === pide.tipo && x.estado === 'activo' && (x.nivelInterno ?? 1) >= pide.nivel) ? `Pide ${nombreDe(pide.tipo)} de nivel ${romano(pide.nivel)}`
        : r.produce !== activa && !elegibles.has(r.produce) ? 'En este nivel de plaza, todos hacen lo mismo' : '';
    return `<button type="button" class="vp-rec" data-receta-nueva="${escapar(r.produce)}" aria-pressed="${r.produce === activa}"${no || r.produce === activa ? ' disabled' : ''}>${dibujoA(`r-${r.produce}`, 34)}<span><b>${escapar(nombreDeRecurso(r.produce))}</b>${no ? `<em>${escapar(no)}</em>` : `<span class="vp-de">${insumos(r, r.produccionBase, 19)}</span>`}</span>${no ? candado(24) : `<strong>${cifra(r.produccionBase)}</strong>`}</button>`;
  }).join('')}</div>`;
}

/** El buey del molino: con él rinde más con el mismo trigo por saco. */
function htmlBuey({ asentamiento: a, cargo }: ContextoPlaza, e: Edificio): string {
  const factor = factorBuey(e.tipo), coste = bloqueDeDatos<Record<string, { costo?: Record<string, number> }>>('ANIMAL_CATALOGO')?.buey?.costo;
  if (factor === 1 || (!e.buey && (!cargo || !coste))) return '';
  const texto = `Muele ${factor === 2 ? 'el doble' : `${cifra(factor)} veces más`} con el mismo trigo por saco.`;
  return e.buey ? `<div class="vp-fila ancha">${dibujoA('buey', 36)}<span><b>El buey tira de la muela</b>${texto}</span>${lacre('Puesto', 'v')}</div>`
    : `<button type="button" class="vp-fila ancha" data-poner-buey${faltan(a, coste!).length ? ' disabled' : ''}${letrero('Un buey', ['Se queda en el molino y se pierde con él.'])}>${dibujoA('buey', 36)}<span><b>Poner un buey</b>${texto}</span>${precio(a, coste!)}</button>`;
}

/** Lo que hace el edificio. */
function htmlQueHace(c: ContextoPlaza, e: Edificio, recetas: RecetaDeEdificio[]): string {
  const { asentamiento: a } = c, deEstos = a.edificios.filter((x) => x.tipo === e.tipo && x.estado === 'activo').length;
  const activa = recetas.find((r) => r.produce === recetaActiva(e)) ?? (esDeUnaReceta(e.tipo) ? undefined : recetas[0]);
  if (activa) return htmlObrador(c, e, activa) + htmlBuey(c, e);
  const capacidad = (r: string): number => a.almacen?.[r]?.capacidad ?? 0;
  switch (e.tipo) {
    case 'granero': {
      const hay = cuantoHay(a, 'trigo'), cabe = capacidad('trigo'), parte = cabe ? hay / cabe : 0;
      return `<div class="vp-silo"><span style="--l:${Math.round(Math.min(1, parte) * 100)}%">${dibujoA('r-trigo', 42)}</span><p><b>${miles(hay)}</b> de ${miles(cabe)} de trigo${parte >= 1 ? '<br><em>Lleno: lo que sobra se pierde</em>' : parte > 0.95 ? '<br><em>Casi lleno: lo que sobre se pierde</em>' : parte < 0.05 ? '<br><em>Casi vacío</em>' : ''}</p></div>`;
    }
    case 'vivienda': {
      const enCasas = poblacionDePlaza(a)?.clases.filter((x) => x.vivienda) ?? [], suma = (de: (x: (typeof enCasas)[number]) => number): string => miles(enCasas.reduce((t, x) => t + de(x), 0));
      return datos(dato(miles(deEstos), deEstos === 1 ? 'casa' : 'casas'), dato(suma((x) => x.tiene), 'vecinos'), dato(suma((x) => x.sitio ?? 0), 'caben'));
    }
    case 'almacen': return datos(dato(miles(deEstos), deEstos === 1 ? 'almacén' : 'almacenes'), dato(miles(capacidad('madera')), 'de cada cosa'));
    case 'mercado': {
      const x = nivelesDeEdificio('mercado')?.[String(e.nivelInterno ?? 1)] ?? {} as Partial<NivelDeEdificio>;
      return datos(dato(x.cupoCaravanas ?? 0, 'caravanas'), dato(x.cupoCarros ?? 0, 'carros'), dato(miles(x.espacioComercio ?? 0), 'de espacio'));
    }
    case 'palacio': {
      const nobles = poblacionDePlaza(a)?.clases.find((x) => !x.vivienda);
      return datos(dato(miles(nobles?.tiene ?? 0), 'nobles'), dato(miles(nobles?.sitio ?? 0), 'caben'));
    }
    case 'lenera':
    case 'granja': {
      const r = e.tipo === 'granja' ? 'trigo' : 'madera', x = (c.proyeccion.produccionDeAsentamiento ?? []).find((it) => it.tipo === e.tipo);
      return datos(e.tipo === 'lenera' ? dato(miles(deEstos), deEstos === 1 ? 'leñera' : 'leñeras') : '', dato(cifra(x?.cantidadPorMinuto ?? 0), `de ${nombreDeRecurso(r)} por minuto`));
    }
    default: {
      const da = loQueDaAhora(e.tipo, e.nivelInterno ?? 1), sinMercado = e.tipo === 'albergueCaravanas' && !a.edificios.some((x) => x.tipo === 'mercado' && x.estado === 'activo');
      return `<p>${escapar(funcionDe(e.tipo))}</p>${lineas(da)}${sinMercado ? '<p class="vp-motivo">Sin un Mercado en marcha no suma nada.</p>' : ''}`;
    }
  }
}

/** Lo que pide el nivel siguiente y si ya se cumple; sin saber las tecnologías adoptadas, se dan por cumplidas. */
function requisitosDe({ proyeccion: p, asentamiento: a }: ContextoPlaza, x: NivelDeEdificio): [boolean, string][] {
  const adoptadas = adoptadasDe(p), nivel = x.requiereEdificioNivel ?? 1;
  return [
    ...(x.requisitoNivelAsentamiento ? [[(a.nivelActual ?? a.nivel) >= x.requisitoNivelAsentamiento, `Plaza de nivel ${romano(x.requisitoNivelAsentamiento)}`] as [boolean, string]] : []),
    ...(x.requiereEdificio ? [[a.edificios.some((o) => o.tipo === x.requiereEdificio && o.estado === 'activo' && (o.nivelInterno ?? 1) >= nivel), `${nombreDe(x.requiereEdificio)}${nivel > 1 ? ` de nivel ${romano(nivel)}` : ''}`] as [boolean, string]] : []),
    ...(x.requiereTecnologia ? [[!adoptadas || adoptadas.includes(x.requiereTecnologia), nombreDeTecnologia(catalogoDeTecnologia(), x.requiereTecnologia)] as [boolean, string]] : []),
  ];
}

/** La carta de uno arrasado: su turno, lo que cuesta rehacerlo y el paso a la fila. */
function htmlCartaRota({ asentamiento: a, cargo }: ContextoPlaza, e: Edificio): string {
  const turno = filaDeRehacer(a).indexOf(e) + 1, nivel = e.nivelInterno ?? 1, enObra = e.estado === 'en_construccion';
  return `${cabecera(nombreDe(e.tipo), 'data-carta-cerrar')}
    <div class="escena">${dibujoRoto(e.tipo, 116)}${Object.keys(nivelesDeEdificio(e.tipo) ?? {}).length > 1 ? `<span class="vp-medalla">${romano(nivel)}</span>` : ''}</div>
    <div class="losa-cuerpo vp-fi vp-edi"><p><b>Arrasado.</b> ${enObra ? 'Ya lo están levantando.' : turno ? `Se levanta solo: es el ${turno}.º de la fila.` : `No se rehace hasta que la ciudad vuelva al nivel ${romano(nivelQuePide(e))}.`}</p>
      <div class="vp-mejo"><b>Rehacerlo</b>${enObra ? `${adobes(avanceDeObra(a, e) ?? 0)}<small>Faltan ${cuentaAtras(e.completaEn)}</small>` : `${precio(turno ? a : null, costeDeRehacer(e))}${reloj(duracion(minutosDeRehacer(a, e)))}`}</div></div>
    ${cargo ? `<div class="losa-pie">${acto('Ver la fila', 'data-carta-fila', { id: 'martillo' })}</div>` : ''}`;
}

/** `entrar`: si el edificio tiene ventana y se puede abrir. */
export function htmlCarta(c: ContextoPlaza, e: Edificio, entrar: boolean): string {
  if (e.arrasado) return htmlCartaRota(c, e);
  const { asentamiento: a, cargo } = c, nivel = e.nivelInterno ?? 1, niveles = nivelesDeEdificio(e.tipo) ?? {};
  const recetas = niveles[String(nivel)]?.recetas ?? [], elige = Boolean(cargo) && e.estado === 'activo' && esDeUnaReceta(e.tipo) && recetas.length > 1, lista = elige && cambiando === e.id;
  const fin = e.mejora?.completaEn ?? (e.estado === 'en_construccion' ? e.completaEn : undefined), enCola = e.estado === 'en_cola' || e.mejoraEnCola !== undefined;
  const siguiente = e.tipo !== 'centroUrbano' && seOfreceMejorar(a, e) ? niveles[String(nivel + 1)] : undefined, pide = siguiente ? requisitosDe(c, siguiente) : [], coste = siguiente?.costoMejora ?? {};
  const obra = fin !== undefined ? `<div class="vp-mejo"><b>${e.mejora ? `Sube a nivel ${romano(e.mejora.nivelObjetivo)}` : e.danado ? 'Se está reparando' : 'Se está levantando'}</b>${adobes(avanceDeObra(a, e) ?? 0)}<small>Faltan ${cuentaAtras(fin)}</small></div>`
    : enCola ? `<div class="vp-mejo"><b>${e.mejoraEnCola !== undefined ? `Subirá a nivel ${romano(e.mejoraEnCola)}` : e.danado ? 'Se reparará' : 'Se levantará'}</b><p>Espera su turno en la cola de obras.</p></div>` : '';
  const mejora = siguiente && !lista ? `<div class="vp-mejo"><b>Nivel ${romano(nivel + 1)}</b>${lineas(loQueAnade(e.tipo, nivel + 1))}${precio(a, coste)}${siguiente.obraMinutos ? reloj(duracion(siguiente.obraMinutos)) : ''}${pide.map(([si, texto]) => requisito(si, texto)).join('')}</div>` : '';
  const caben = recetasDistintas(e.tipo, a.nivelActual ?? a.nivel);
  const orden = !cargo ? '' : fin !== undefined ? acto(e.mejora ? 'Dejar la mejora' : 'Dejar la obra', 'data-carta-dejar', { clase: 'peligroso' }) : enCola ? acto('Quitar de la cola', 'data-carta-quitar')
    : siguiente ? acto('Mejorar', `data-carta-mejorar${letrero('Mejorar', [motivoDePago(a, coste)].filter(Boolean))}`, { id: 'construir', apagado: pide.some(([si]) => !si) || faltan(a, coste).length > 0 }) : '';
  const pie = lista ? acto('Dejarlo así', 'data-cambiar-receta') : (entrar ? acto('Entrar', 'data-carta-entrar', { clase: 'fuerte' }) : '') + orden + (e.tipo === 'centroUrbano' && !a.tomada ? acto('Subir de nivel', 'data-carta-subir', { id: 'corona' }) : '');
  return `${cabecera(nombreDe(e.tipo), 'data-carta-cerrar')}
    <div class="escena">${dibujoA(`e-${e.tipo}`, 116)}${Object.keys(niveles).length > 1 || nivel > 1 ? `<span class="vp-medalla">${romano(nivel)}</span>` : ''}</div>
    <div class="losa-cuerpo vp-fi vp-edi">${e.danado && fin === undefined ? '<p class="vp-motivo">Está dañado: no trabaja hasta que se repare.</p>' : ''}
      ${lista ? htmlRecetas(c, e, recetas) + (Number.isFinite(caben) ? `<p class="vp-pista">${caben === 1 ? 'Cabe 1 receta distinta' : `Caben ${caben} recetas distintas`} en la plaza a la vez.</p>` : '') : e.estado === 'activo' ? htmlQueHace(c, e, recetas) : `<p>${escapar(funcionDe(e.tipo))}</p>`}
      ${elige && !lista ? `<button type="button" class="vp-liso" data-cambiar-receta>${e.tipo.toLowerCase().includes('fundicion') ? 'Fundir' : 'Hacer'} otra cosa</button>` : ''}${obra}${mejora}</div>
    ${pie ? `<div class="losa-pie">${pie}</div>` : ''}`;
}

export function cablearCarta(c: ContextoPlaza, e: Edificio, cerrar: () => void, entrar: (() => void) | null): void {
  const { cuerpo, asentamiento: a } = c, base = { asentamientoId: a.id, cargo: c.cargo, edificioId: e.id };
  alTocar(cuerpo, 'data-carta-cerrar', cerrar);
  alTocar(cuerpo, 'data-carta-entrar', () => entrar?.());
  alTocar(cuerpo, 'data-carta-subir', () => c.ir('ciudad', 'subir'));
  alTocar(cuerpo, 'data-carta-fila', () => c.ir('construccion', 'rehacer'));
  alTocar(cuerpo, 'data-cambiar-receta', () => { cambiando = cambiando === e.id ? '' : e.id; c.refrescar(); });
  // `insumo` lleva el recurso que PRODUCE la receta elegida
  alTocar(cuerpo, 'data-receta-nueva', (r, b) => void mandar(c, b, 'elegirReceta', { ...base, insumo: r }).then((ok) => { if (ok) { cambiando = ''; c.refrescar(); } }));
  alTocar(cuerpo, 'data-poner-buey', (_v, b) => void mandar(c, b, 'asignarBuey', base));
  alTocar(cuerpo, 'data-carta-mejorar', (_v, b) => void mandar(c, b, 'mejorarEdificioAhora', base));
  alTocar(cuerpo, 'data-carta-quitar', (_v, b) => void mandar(c, b, 'quitarDeCola', base));
  alTocar(cuerpo, 'data-carta-dejar', (_v, b) => void confirmarCancelarObra(e).then((ok) => { if (ok) void mandar(c, b, 'cancelarConstruccion', base); }));
}
