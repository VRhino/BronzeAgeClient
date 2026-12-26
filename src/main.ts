import type { Batalla } from './contrato/gen/bronzeage/v1/battle_pb';
import { vueltaABase } from './ui/volverABase';
import {
  ApiError,
  alSesionReemplazada,
  alServidorReiniciando,
  servidorDisponible,
  alBatallaAsignada,
  amigosEnElMundo,
  datosSociales,
  retomarSesion,
  cargarSesionLocal,
  cerrarSesion,
  salirDelMundo,
  consultarProyeccion,
  ejecutarComando,
  guardarSesionLocal,
  listarPartidas,
  recordarPartida,
  alTickDeMundo,
  tiempoRealVivo,
  radioDeInspeccion,
  abrirPresencia,
  alEventoTiempoReal,
  cerrarPresencia,
  fijarCanalesTiempoReal,
  loginConClave,
  capacidadDeViveres,
  nivelesBandidos,
  registrarCuenta,
  radioDeVision,
  radioDeEncuentro,
  radioDeProteccionMercenarios,
  techosDeZona,
  instanteDeMundo,
  proyeccionAlInstante,
  obtenerMapa,
  edificiosMilitaresDeCampamento,
  tropasReclutables,
  unidadesDeTropa,
  catalogoDeTecnologia,
  grafoDeNavegacion,
  obtenerRelieve,
  radiosDeVisionDelServidor,
  unirseAPartida,
  mirarMapa,
  entrarComoAdmin,
  datosParaAdmin,
  type ProyeccionJugador,
  type RespuestaComando,
} from './apiCliente';
import { montarNacer } from './ui/nacer';
import { nombreDeCampamento } from './mundo/analisisCampamento';
import { bandidosEnElMapa } from './mundo/bandidos';
import { enLaPuerta, salidaDe, type LugarDeSalida } from './ui/salidaLogica';
import { pintarVentanaSalida, reiniciarVentanaSalida } from './ui/ventanaSalida';
import { minutosHerido } from './ui/panelHeroe';
import type { ContextoBase } from './ui/baseComun';
import { elegirEscuadra } from './ui/baseTropas';
import { ambitoBase, cablearBasePersonal, elegirPestanaBase, htmlBasePersonal } from './ui/basePersonal';
import { estandarte, htmlBarraJugador, type PanelJugador } from './ui/barraJugador';
import { cargarDibujos, ciudadDeNivel, dibujo, dibujoA } from './dibujos/dibujos';
import { edificioBajoCursor, pintarAsentamiento } from './render';
import { arribaDe, caminoDe, enElMundo, letrero as letreroEnElMapa, rayado, sueloDeFundar as pintarSueloDeFundar } from './mapa/sitio';
import { capasDelMapa, distanciaDeCarga } from './mundo/capasDelMapa';
import { cablearVista, cultivoVisible, htmlVista, nombreDeDistancia, pasarDeDistancia } from './ui/capasMapa';
import { capasPuestas, cultivoPuesto } from './mapa/capas';
import { rutasDe, type Ruta } from './mapa/rutas';
import { abrirPaneles, ancha, bajoElPunto, cablearDeCargo, cablearLetrero, cablearMapaGrande, cerrarPanelDelMapa, dibujarMapa, htmlDeCargo, htmlMapaGrande, margenesDelMapa, pintarPaneles, sitioDe, tocarElSuelo, type MandosDelMapa } from './ui/mapaGrande';
import { tenirEstandarte } from './dibujos/estandarte';
import { APAGADO, EDIFICIO_NOMBRE, RECURSO_NOMBRE, faccionColor } from './paletas';
import type { Alijo, Asentamiento, AsentamientoAvistado, CampamentoBandido, CampamentoMercenarios, CampamentoParaElegir, Edificio, Faccion, ParamsCrearHeroe, Point } from './tiposDominio';
import { svgFormas, svgSigilo } from './sigilo/sigilo';
import { campamentoActual, htmlBarraCampamento, htmlBlasonCampamento, plazaDeCampamento, ventanasDeCampamento, vivesEn } from './ui/campamento';
import { nombreDePiezaCampamento, svgPlanoCampamento } from './ui/planoCampamento';
import { nombreDePiezaPueblo, svgPlanoPueblo } from './ui/planoPueblo';
import type { MapaGenerado } from './terreno';
import { estadoCliente, medirRitmoDeMundo, textoEnTiempoReal } from './ui/estadoCliente';
import { parcelasAlFundar, sitiosDeAldeaAlFundar, tierraAlFundar } from './ui/pestanaAsentamientos';
import { ambitoFaccion, cablearFaccion, elegirEnFaccion, htmlFaccion } from './ui/faccion';
import { ponLado } from './ui/faccionNueva';
import type { ContextoFaccion } from './ui/faccionComun';
import { avisarDeTuBatalla, cablearPrisa, pintarPrisa } from './ui/prisa';
import { formacionesVisibles } from './ui/panelBatalla';
import { cablearOrden, dibujoDeBandidos, escudoDe, htmlFicha, lejania, nombreDeBandidos, rasgo, rasgos, selloDe } from './ui/fichaMundo';
import { cablearPanelEjercito, columnaALaPuerta, ejercitosDeLaFaccion, htmlPanelEjercito } from './ui/ejercitos';
import { invalidar, olvidarEdicion, pintar, vaciar } from './ui/repintado';
import { cablearGuarnicion, htmlGuarnicion } from './ui/panelGuarnicion';
import { htmlDecisionesAjenas, htmlInformeDePlaza, nombreDeFaccion } from './ui/interaccionAjena';
import { cintaDeDecision, decisionPorTomar } from './ui/panelDecisiones';
import { cablearObras, minutosDeObra } from './ui/panelObras';
import { cintaDeArrasada } from './ui/panelRehacer';
import { nivelPerdido } from './ui/arrasada';
import { esDeBarro, pintarLosa, pintarLosaDeCampamento, pintarLosaDeFuera } from './ui/losasPlaza';
import { alTocar, mandar } from './ui/ventanaPlaza';
import { quitarMapa } from './ui/mapaDeRutas';
import { ordenesAbiertas } from './ui/mercadoMostrador';
import { montarPanelRendimiento } from './ui/panelRendimiento';
import { cablearVistaCiudad, edificioSeleccionado, elegirEdificio, htmlTooltipEdificio, repintarFicha } from './ui/vistaCiudad';
import { campamentoEnVista } from './ciudad3d/campamento';
import { puebloEnVista } from './ciudad3d/pueblo';
import { aldeaDeVisita } from './batalla/campo/aldea';
import { escenaDelCampamento } from './batalla/campo/bandidos';
import { avanzadaEnVista, svgPlanoAvanzada } from './ciudad3d/avanzada';
import { dejarDeSeguir } from './ui/seguir';
import { avanzadaActual, faccionAmiga, nombreConArticulo } from './ui/avanzadas';
import { htmlAtaque, htmlBarraDeFuera, htmlBlasonDeFuera, lugarActual, plazaDe, ventanaDePieza, ventanasDeFuera } from './ui/lugarDeFuera';
import { plegar } from './ui/fichaTerritorio';
import { tieneCargo, tieneCargoEnPlaza } from './ui/cargosPlaza';
import type { CiudadEnVista } from './ciudad3d/estado';
import { plazaEnVista } from './ciudad3d/manzanas';
import { encuadreDeSvg, Minimapa } from './ciudad3d/minimapa';
import { VistaCiudad3D, type MurallaElegida } from './ciudad3d/vista';
import { colorDelSueloEn } from './mundo/pintarArtefacto';
import { barraAvance, cuentaAtras, miles } from './ui/juegoVisual';
import { banda, cabecera, cuantos, dato, datos, lacre, lenguetas, letrero, letreroPintado, recursos } from './ui/piezas';
import { FICHAS_MAPA_EXTRA, SELECTORES_MAPA_EXTRA, type ContextoCampamento, type ContextoFicha, type ContextoPlaza, type FichaMapaExtra, type VentanaPlaza } from './ui/ganchos';
import { abrirEleccionClic, cerrarEleccionClic, eleccionClicAbierta, sinRepetir, type ObjetoDelClic } from './ui/eleccionClic';
import { montarAcceso } from './ui/pantallaAcceso';
import { montarPartidas } from './ui/pantallaPartidas';
import { instalarZoomPan, type ControlMapa } from './ui/pantallaMapa';
import { agarre, fijarEscalaDeAgarre } from './ui/agarre';
import { algoSeMueve, estadoDesdeProyeccion, type EstadoVista, type FundacionEnVista, type RadiosDeVision } from './mundo3d/estado';
import { fuenteDesdeMapa, fuenteDesdeRelieve } from './mundo3d/fuente';
import { mundoDesde } from './batalla/campo/mundo';
import type { Relieve } from './mundo/relieve';
import { VistaMundo3D } from './mundo3d/vista';
import { navegacionDesdeGrafo, type Navegacion } from './mundo3d/rejilla';
import { guardarVistaMapa, leerVistaMapa } from './ui/vistaMapaGuardada';
import { reiniciarCronica } from './ui/cronica';
import { actualizarCapaSocial, cambiarLugarDelChat, cerrarChat, quitarCapaSocial, susurrarA } from './ui/capaSocial';
import { ambitoCompania, cablearCompania, elegirEnCompania, htmlCompania, pendientesDeCompania } from './ui/compania';
import { alCambiarAvisos, alLlegarInforme, avisarDeEventos, avisarDeMedalla, avisosNoLeidos, hayPeligroSinLeer, mostrar as mostrarAviso, reiniciarAvisos } from './ui/avisos';
import { ambitoAvisos, cablearAvisos, elegirEnAvisos, htmlAvisos, type ContextoAvisos } from './ui/ventanaAvisos';
import { cablearColumna, htmlColumna } from './ui/panelColumna';
import { sitioDePlaza, sitioPersonal } from './ui/almacenPuerta';
import { cablearCarro, htmlCarro, ventanaDeTrasvase } from './ui/panelAlmacen';
import { compraIntelEn, tabernaActiva } from './ui/tabernaLogica';
import { htmlCupoBandidos } from './ui/cupoBandidos';
import { abrirVentanaPuerta, cablearBotonesDeVentana, cerrarVentanaPuerta, ofrecerVentanas, pintarVentanaPuerta, ventanaPuertaAbierta, type AccionPuerta, type VentanaPuerta } from './ui/accionesPuerta';
import { caravanasALaPuerta } from './ui/caravanasAdjuntas';
import { catalogoDeObjetos, clasesDeHeroe } from './ui/clasesHeroe';
import { explicarError } from './ui/erroresServidor';
import { nombreDeHeroe } from './ui/nombres';
import { pintarEfectos } from './ui/efectosHeroe';
import { rasgoDeProteccion } from './ui/proteccionPlaza';
import { cultivosDesbloqueados, hayTerritorioQueVer, nombreSinNivel, obraSobre, puebloActual, reglasDeAldea, repintarConDatos, tierraEnPeligro } from './ui/pueblos';
import { selectorDePunto, SUGERIR, type Eleccion } from './ui/elegirSitio';
import type { Cultivo } from './mundo/fertilidad';
import { ascensoPosible } from './ui/panelCentro';
import { hayAedasEnPlaza } from './ui/ventanaAedas';
import { cablearBlasonHud, htmlBlasonHud, htmlBarraPlaza, htmlEfectosIconos, recortarEfectos, htmlObrasHud, htmlOcupacion, faltaVivienda, poblacionDelBlason, vigilarPieArriba, type BlasonHud } from './ui/hudPlaza';
import { romano } from './ui/ventanaHeroeAjeno';
import { esPueblo, motivoSinRetomar, rasgoDeRebeldes, type Estructura } from './ui/incidentes';
import { cablearBase, htmlBase } from './ui/cartaBase';
import { contratosASueldo, mercenariosQuePidenAtencion, pendientesDeValorar } from './ui/mercenarios';
import { actualizarSeguimiento, misionesPorReclamar } from './ui/misiones';
import { pintarRollo } from './ui/misionesEnPantalla';
import { ambitoMisiones, cablearVentanaMisiones, elegirMision, htmlMisiones, irAlTablon, type ContextoMisiones } from './ui/ventanaMisiones';
import { ambitoDeTablon, cablearPapeles, cablearTablon, pedirAyuda, type ContextoTablon } from './ui/tablon';
import { tablonDeCerco, tablonDePlaza } from './ui/tablonLogica';
import { cablearEncargos, htmlDeEncargos, type Ayuda } from './ui/tablonMapa';
import type { AccionDeGuia } from './ui/capitulos';
import { abrirCartas } from './ui/eligeCasa';
import { calleAlFundar, dondeSeFunda, sitioDeFundacion } from './ui/sitioDeFundacion';
import { cablearFundar, calleElegida, capasDeFundar, fundasTu, htmlFundar, type SueloDeFundar } from './ui/ventanaFundar';
import { PARTES_DE_CERCADA, cablearCerco, htmlAlmacenDeCerco, htmlArmas, htmlAsalto, htmlCerco, htmlCercada, htmlGente, htmlPlantar, htmlTablonDeCerco, levantar, partesDelCampamento } from './ui/cerco';
import { pintarFinal, reiniciarFinal } from './ui/cercoFinal';
import { alPieDe, htmlAbandono, htmlBarraCerco, htmlBlasonCerco, htmlCercosDeCiudad, htmlCintaDeCerco, htmlHambreEnElCerco, htmlRepisaCerco, laCercais } from './ui/cercoMundo';
import { arrasadaAun, asaltoDe, cercable, cercoActual, cercosDe, ciudadDe, reglasCerco, type ReglasCerco } from './ui/cercoReglas';
import { htmlBarraMundo, htmlBlasonMundo, htmlRepisaMundo, htmlSinViveres, viveresDe, type PanelMundo } from './ui/hudMundo';
import { pintarMinimapa } from './mapa/minimapa';
import { pintarMapa } from './mapa/pintar';
import { comoSeLlama, queHaces } from './ui/queHaces';
import { aLaPuerta as estaALaPuerta, distanciaAlBorde } from './ui/puerta';
import { confirmar } from './ui/dialogo';
import { alrededor, type Zona } from './mundo/zonaMirada';
import { htmlEntrar } from './batalla/entrar';
import { abrirCarga, cargaAbierta, cargarCatalogoDeCarga, cerrarCarga, type VistaDeCarga } from './ui/pantallaCarga';

const app = document.querySelector<HTMLDivElement>('#app')!;
/** Los campamentos donde se puede nacer, de la última respuesta `sinHeroe` (pantalla Héroe). */
let campamentosParaElegir: CampamentoParaElegir[] = [];

function escaparHtml(valor: string): string {
  return valor.replace(/[&<>'"]/g, (caracter) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[caracter] ?? caracter);
}

function mensajeError(error: unknown): string {
  if (error instanceof ApiError) return explicarError(error.message);
  // Un fallo del propio cliente (no un rechazo del servidor): a la consola entero y, en pantalla, con su texto, para poder decir qué pasó.
  console.error(error);
  const detalle = error instanceof Error ? error.message : String(error ?? '');
  return detalle ? `No se pudo completar la operación (${detalle}).` : 'No se pudo completar la operación.';
}

/** Un rechazo de dominio como error: el motivo concreto que da el backend (`detalleError`, p. ej. «La columna no lleva soldados con los
 * que atacar.») y, si no lo da, su código, que `mensajeError` traduce. */
function errorDeRechazo(resultado: RespuestaComando['resultado'], porDefecto: string): ApiError {
  return new ApiError(409, resultado.detalleError ?? resultado.codigoError ?? porDefecto);
}

/** Ejecuta un comando y refresca; devuelve el mensaje de error si lo rechaza, o `null` si fue bien. La usan las
 * tres acciones de muralla (Consideraciones/Murallas_Definicion.md) y `crearHeroe`. */
async function ejecutarYRefrescar(tipo: string, params: object): Promise<string | null> {
  try {
    const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, tipo, params);
    if (!respuesta.resultado.ok) throw errorDeRechazo(respuesta.resultado, 'El servidor rechazó la operación.');
    await refrescarDatosJuego();
    return null;
  } catch (err) {
    return mensajeError(err);
  }
}

/** Como `ejecutarYRefrescar`, devolviendo además los `datos` del comando (p. ej. lo que sirvió de verdad una compra). */
async function ejecutarConDatosYRefrescar(tipo: string, params: object): Promise<{ error: string | null; datos?: unknown }> {
  try {
    const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, tipo, params);
    if (!respuesta.resultado.ok) throw errorDeRechazo(respuesta.resultado, 'El servidor rechazó la operación.');
    await refrescarDatosJuego();
    return { error: null, datos: respuesta.resultado.datos };
  } catch (err) {
    return { error: mensajeError(err) };
  }
}

/** Punto de entrada de la creación de héroe, para la pantalla provisional y para la definitiva. Con el héroe
 * creado la proyección deja de venir `sinHeroe` y el router sigue solo (Facción si aún no tiene, luego Mapa: el
 * héroe aparece en el mundo con su columna). */
function crearHeroe(params: ParamsCrearHeroe): Promise<string | null> {
  return ejecutarYRefrescar('crearHeroe', params);
}

/** Lo que la pantalla manda además del nombre, el campamento y la clase (una de `CLASES_HEROE`, motor c82d6ed): el aspecto, que aún no se elige. */
const HEROE_PROVISIONAL: Omit<ParamsCrearHeroe, 'displayName' | 'campamentoId' | 'classDefinitionId'> = {
  genero: 'masculino',
  avatar: { cabezaId: '', peloId: '', barbaId: '', cejasId: '' },
};

/** Pantalla HÉROE: se llega con `sinHeroe` (membresía sin héroe; el backend no admite otro comando que `crearHeroe`). Se elige el campamento de
 * mercenarios donde nace (Doc 1.3) sobre el mapa del mundo, con lo que tiene alrededor (`ui/nacer.ts`), y se le pone nombre. */
function montarHeroe(): void {
  app.innerHTML = '<div></div>';
  limpiarPantalla = montarNacer(app.firstElementChild as HTMLElement, {
    partida: estadoCliente.nombrePartidaActiva,
    campamentos: campamentosParaElegir,
    mapa: obtenerMapa(estadoCliente.gameIdActivo, ''),
    edificiosMilitares: () => edificiosMilitaresDeCampamento(),
    tropas: () => tropasReclutables(),
    deArranque: (t) => Boolean(catalogoDeTecnologia()?.TECNOLOGIAS[t]?.deArranque),
    clases: () => clasesDeHeroe(),
    objetos: () => catalogoDeObjetos()?.objetos ?? null,
    crear: (nombre, campamentoId, clase) => crearHeroe({ ...HEROE_PROVISIONAL, displayName: nombre, campamentoId, classDefinitionId: clase }),
    otraPartida: () => void volverALasPartidas(),
    alCargarDatos: (f) => { edificiosMilitaresDeCampamento(f); tropasReclutables(f); catalogoDeTecnologia(f); clasesDeHeroe(f); catalogoDeObjetos(f); },
  });
}

// --- EL CAMPAMENTO, EL PUEBLO Y LA AVANZADA POR DENTRO ---------------------------------------------------------------------------

/** Lo que cambia entre un campamento de mercenarios (Doc 1.9b), un pueblo o aldea y una avanzada por dentro. La pantalla es la misma: la de la plaza, con otro blasón, otra barra y otras ventanas
 * (`ui/campamento.ts`, `ui/lugarDeFuera.ts`). */
interface Interior {
  posicion: Point;
  blason: string;
  /** Vacía, no sale. */
  barra: string;
  ataque: string;
  ventanas: [VentanaPlaza, string, string][];
  /** Su planta en SVG y lo que se ve en 3D. Vacía mientras no llega. */
  plano: string;
  ciudad: () => CiudadEnVista | null;
  nombreDePieza: (tipo: string, cultivo?: string) => string;
  /** La ventana de lo que se hace en esa pieza. */
  ventanaDePieza: (tipo: string) => VentanaPlaza | undefined;
  /** Llena los víveres con el trigo de aquí. */
  llenar: () => [string, object];
  pintarLosa: (losa: HTMLElement, v: VentanaPlaza) => void;
}

/** La ventana abierta, o ninguna: al entrar se ve el sitio entero. */
let ventanaInterior: VentanaPlaza | null = null;

function interiorActual(p: ProyeccionJugador): Interior | null {
  const c = campamentoActual(p), x = lugarActual(p);
  return c ? interiorDeCampamento(p, c) : x ? interiorDeFuera(p, x) : null;
}

/** La ventana de lo que se hace en cada pieza del campamento. */
const VENTANA_DE_PIEZA: Record<string, VentanaPlaza> = {
  taberna: 'taberna', mercado: 'mercado', puestoMercado: 'mercado', barracon: 'reclutamiento', plazaDeArmas: 'reclutamiento', caballerizas: 'reclutamiento', galeriaDeTiro: 'reclutamiento',
};
function interiorDeCampamento(p: ProyeccionJugador, c: CampamentoMercenarios): Interior {
  // La planta de ESTE campamento: el héroe puede tener el ámbito de más de uno (donde reside y donde está).
  const escena = p.escenasCampamento.find((e) => e.campamentoId === c.id), ventanas = ventanasDeCampamento(p, c);
  return {
    posicion: c.posicion, blason: htmlBlasonCampamento(p, c), barra: htmlBarraCampamento(p, c), ataque: '', ventanas, plano: escena ? svgPlanoCampamento(escena) : '',
    ciudad: () => escena ? campamentoEnVista(escena, { instante: p.instante }) : null, nombreDePieza: nombreDePiezaCampamento,
    ventanaDePieza: (tipo) => ventanas.find(([v]) => v === VENTANA_DE_PIEZA[tipo])?.[0], llenar: () => ['repostarEnCampamento', { campamentoId: c.id }],
    pintarLosa: (cuerpo, v) => pintarLosaDeCampamento(contextoCampamento(p, c, cuerpo), v, subDeVentana[v]),
  };
}
/** Lo que recibe una ventana del campamento `c` para pintarse en `cuerpo`. */
const contextoCampamento = (p: ProyeccionJugador, c: CampamentoMercenarios, cuerpo: HTMLElement): ContextoCampamento => ({
  ...comunDeInterior(p, cuerpo), ejecutarConDatos: ejecutarConDatosYRefrescar, campamento: c, asentamiento: plazaDeCampamento(c), cargo: null, resideAqui: vivesEn(p, c), hacer: hacerPasoDeGuia,
});
function interiorDeFuera(p: ProyeccionJugador, x: Estructura): Interior {
  const comun = { posicion: x.posicion, blason: htmlBlasonDeFuera(p, x), barra: htmlBarraDeFuera(p, x), ataque: htmlAtaque(x), ventanas: ventanasDeFuera(p, x), ventanaDePieza: (tipo: string) => ventanaDePieza(p, x, tipo), llenar: (): [string, object] => ['repostar', { heroeId: p.heroeId, lugarId: x.id }] };
  const plaza = plazaDe(p, x), manda = !esPueblo(x) && tieneCargoEnPlaza(p, plaza, 'gobernador');
  const pintarLosa = (cuerpo: HTMLElement, v: VentanaPlaza): void => pintarLosaDeFuera({ ...comunDeInterior(p, cuerpo), lugar: x, asentamiento: plaza, cargo: manda ? 'gobernador' : null, resideAqui: !esPueblo(x) && p.heroe.residenciaId === x.madreId }, v);
  if (!esPueblo(x)) {
    const ciudad = avanzadaEnVista(x, { instante: p.instante, epoca: x.estiloEpocaMadre, sigilo: plaza ? faccionDuena(p, plaza)?.sigilo : undefined });
    return { ...comun, pintarLosa, plano: ciudad ? svgPlanoAvanzada(ciudad, nombreDePiezaAvanzada) : '', ciudad: () => ciudad, nombreDePieza: nombreDePiezaAvanzada };
  }
  const delMotor = p.escenasPueblo.find((e) => e.puebloId === x.id), opciones = { instante: p.instante, epoca: delMotor?.estiloEpocaMadre };
  // las aldeas de cultivo y las ganaderas de nivel 1 a 3, con la planta de la batalla (la del motor no se usa)
  const visita = delMotor && x.nivelAldea ? aldeaDeVisita(delMotor, x.nivelAldea, opciones) : null, escena = visita?.escena ?? delMotor;
  return { ...comun, pintarLosa, plano: escena ? svgPlanoPueblo(escena) : '', ciudad: () => visita?.ciudad ?? (escena ? puebloEnVista(escena, opciones) : null), nombreDePieza: nombreDePiezaPueblo };
}
const NOMBRE_PIEZA_AVANZADA: Record<string, string> = { torreVigia: 'Torre de vigía', torreHomenaje: 'Torre del homenaje' };
const nombreDePiezaAvanzada = (tipo: string): string => NOMBRE_PIEZA_AVANZADA[tipo] ?? EDIFICIO_NOMBRE[tipo] ?? tipo;

/** Lo que recibe toda ventana de un interior para pintarse en `cuerpo`. */
const comunDeInterior = (p: ProyeccionJugador, cuerpo: HTMLElement): Omit<ContextoPlaza, 'asentamiento' | 'cargo' | 'resideAqui'> => ({
  proyeccion: p, cuerpo, ejecutar: ejecutarYRefrescar, refrescar: pintarInterior, escapar: escaparHtml, ir: abrirVentanaInterior, verEdificio: () => {},
  verEnMapa: (punto) => { abrirVentanaInterior(null); alternarVistaMapa(true, punto); }, salir: abrirVentanaSalida, verTropa,
});

function montarInterior(): void {
  const p = estadoCliente.proyeccionUltima;
  if (!p || !interiorActual(p)) { montar('cargando'); return; }
  ventanaInterior = null;
  // lo de la plaza no se queda abierto por debajo (su Esc y su riel miran estas variables)
  ventanaPlaza = null;
  app.innerHTML = `<div class="asent-screen ciudad-screen interior-screen plaza-3d hud-barro" style="--faccion:${colorMio(p)}">
    ${htmlBarraJugador(p)}
    <div class="asent-cuerpo">
      <div class="asent-centro">
        <div class="asent-mapa asent-mapa-3d">
          <div class="ciudad3d-escena"></div>
        </div>
      </div>
      <aside class="asent-izq">
        <div class="pz-blason"></div>
      </aside>
      <div class="asent-ocupacion" role="status" hidden></div>
      <div class="pz-barra"></div>
      <nav class="pz-riel" aria-label="Ventanas de aquí"></nav>
      <div class="asent-lienzo asent-minimapa interior-lienzo" title="Minimapa: un clic lleva la vista ahí"><div class="interior-plano"></div></div>
      <button id="btn-salir-mundo" class="pz-salir" type="button">${dibujo('puerta')}<span>Salir al mundo</span></button>
      <section class="losa mu-ventana pz-losa vp" role="dialog" aria-label="Ventana" hidden></section>
      ${HTML_SALIDA}
    </div>
    <div class="asent-tooltip" hidden></div>
    <aside class="jugador-panel" hidden></aside>
    ${htmlMedallon()}
  </div>`;
  vigilarPieArriba(app.querySelector<HTMLElement>('.plaza-3d'));
  const contenedor = app.querySelector<HTMLElement>('.asent-screen')!;
  cablearMedallon(contenedor);
  cablearBarraJugador(contenedor);
  contenedor.querySelector('#btn-salir-mundo')?.addEventListener('click', abrirVentanaSalida);
  // Sin tiempo real de datos, lo de dentro (mercado, almacén, avisos) se pone al día con el mismo sondeo suave que el asentamiento.
  let sondeando = false;
  const sondeo = setInterval(() => {
    if (sondeando || !document.querySelector('.interior-screen') || !hayQueSondear()) return;
    sondeando = true;
    void refrescarDatosJuego().catch(() => {}).finally(() => { sondeando = false; });
  }, 3000);
  montarInterior3D(contenedor);
  limpiarPantalla = () => { clearInterval(sondeo); desmontarInterior3D(); };
}

/** Abre una de sus ventanas (por una de sus partes), o ninguna, y repinta. */
function abrirVentanaInterior(v: VentanaPlaza | null, sub?: string): void {
  if (v && sub) subDeVentana[v] = sub;
  if (v && ventanaSalidaAbierta) cerrarVentanaSalida();
  if (v !== ventanaInterior) plegar();
  ventanaInterior = v;
  pintarInterior();
}

void cargarDibujos();
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || ventanaSalidaAbierta || document.querySelector('.dialogo-velo, .eleccion-clic')) return;
  if (ventanaInterior && document.querySelector('.interior-screen')) abrirVentanaInterior(null);
});

/** La vista 3D de donde estás, con la planta en SVG de minimapa; y la planta que se dibuja ahora. */
let interior3d: { vista: VistaCiudad3D; minimapa: Minimapa; plano: string; suelo: boolean } | null = null;

/** Monta la vista 3D en el centro. Sin WebGL, la planta en SVG se queda en grande. */
function montarInterior3D(contenedor: HTMLElement): void {
  desmontarInterior3D();
  const escena = contenedor.querySelector<HTMLElement>('.ciudad3d-escena')!, plano = contenedor.querySelector<HTMLElement>('.interior-plano')!, tooltip = contenedor.querySelector<HTMLElement>('.asent-tooltip')!;
  const interior = (): Interior | null => { const p = estadoCliente.proyeccionUltima; return p ? interiorActual(p) : null; };
  const minimapa = new Minimapa(plano);
  try {
    const vista: VistaCiudad3D = new VistaCiudad3D(escena, {
      alElegir: (id) => {
        const pieza = id ? vista.ciudadActual()?.edificios.find((e) => e.id === id) : undefined;
        vista.seleccionar(pieza ? { id: pieza.id, tipo: pieza.tipo } : null);
        // elegir una pieza abre la ventana de lo que se hace en ella
        const ventana = pieza && interior()?.ventanaDePieza(pieza.tipo);
        if (ventana && ventana !== ventanaInterior) abrirVentanaInterior(ventana);
      },
      alPasar: (id, evento) => {
        const pieza = id ? vista.ciudadActual()?.edificios.find((e) => e.id === id) : undefined;
        if (!pieza || !evento) { tooltip.hidden = true; return; }
        tooltip.innerHTML = letreroPintado(interior()?.nombreDePieza(pieza.tipo, pieza.cultivo) ?? '');
        tooltip.hidden = false;
        tooltip.style.left = `${Math.min(window.innerWidth - tooltip.offsetWidth - 8, evento.clientX + 14)}px`;
        tooltip.style.top = `${Math.min(window.innerHeight - tooltip.offsetHeight - 8, evento.clientY + 14)}px`;
      },
      alMover: (huella) => minimapa.fijarHuella(huella),
    });
    plano.parentElement?.addEventListener('click', (evento) => vista.centrar(minimapa.puntoLocal(evento)));
    interior3d = { vista, minimapa, plano: '', suelo: false };
    listoDeLaVista = vista.asentada;
  } catch (error) {
    console.warn('Sin WebGL para la vista en 3D; queda la planta en 2D.', error);
    minimapa.destruir();
    escena.remove();
    // la planta deja de ser minimapa y vuelve en grande al centro
    const centro = contenedor.querySelector('.asent-mapa');
    centro?.classList.remove('asent-mapa-3d');
    contenedor.classList.add('sin-3d');
    const lienzo = plano.parentElement;
    lienzo?.classList.remove('asent-minimapa');
    if (centro && lienzo) centro.append(lienzo);
  }
}

function desmontarInterior3D(): void {
  interior3d?.vista.destruir();
  interior3d?.minimapa.destruir();
  interior3d = null;
}

/** Pone en la vista 3D la planta (solo si cambió) y el color del terreno donde está. */
function pintarInterior3D(p: ProyeccionJugador, i: Interior): void {
  const c3 = interior3d;
  if (!c3) return;
  if (c3.plano !== i.plano) {
    c3.plano = i.plano;
    c3.vista.fijar(i.ciudad());
    const encuadre = encuadreDeSvg(document.querySelector<SVGSVGElement>('.interior-plano svg'));
    if (encuadre) c3.minimapa.fijarEncuadre(encuadre);
  }
  if (!c3.suelo) {
    c3.suelo = true;
    void sincronizarMapa(p.mapaId).then((mapa) => {
      const suelo = colorDelSueloEn(mapa, i.posicion);
      if (interior3d === c3) c3.vista.fijarMundo(i.posicion, mapa.config.ancho, mapa.config.alto);
      void mundoDeBatalla(mapa).then((w) => { if (interior3d === c3) c3.vista.fijarTerreno(w); });
      if (suelo && interior3d === c3) c3.vista.fijarSuelo((suelo[0] << 16) | (suelo[1] << 8) | suelo[2]);
    }).catch(() => c3.vista.fijarTerreno(null));
  }
}

/** Vuelca la proyección en la pantalla (en cada refresco). No toca el DOM de lo que no cambió, para no llevarse lo que se escribe. */
function pintarInterior(): void {
  const p = estadoCliente.proyeccionUltima, i = p && interiorActual(p), pantalla = app.querySelector<HTMLElement>('.interior-screen'), lienzo = pantalla?.querySelector<HTMLElement>('.interior-plano');
  if (!p || !i || !pantalla || !lienzo) return;
  // Si en un refresco aún no está su planta, se deja la que hay en vez de vaciar el lienzo.
  if (i.plano && lienzo.dataset.pintado !== i.plano) { lienzo.innerHTML = i.plano; lienzo.dataset.pintado = i.plano; }
  if (i.plano) pintarInterior3D(p, i);

  const parte = (clase: string): HTMLElement => pantalla.querySelector<HTMLElement>(clase)!;
  const blason = parte('.pz-blason'), barra = parte('.pz-barra'), riel = parte('.pz-riel'), ataque = parte('.asent-ocupacion'), losa = parte('.pz-losa');
  const alternar = (v: string): void => abrirVentanaInterior(ventanaInterior === v ? null : v as VentanaPlaza);
  pintar(blason, i.blason, () => alTocar(blason, 'data-abrir', alternar), 'blason-interior');
  ataque.hidden = !i.ataque;
  pintar(ataque, i.ataque, undefined, 'ataque-interior');
  barra.hidden = !i.barra;
  pintar(barra, i.barra, () => {
    alTocar(barra, 'data-abrir', alternar);
    alTocar(barra, 'data-bolsa', () => { elegirPestanaBase('bienes'); alternarBase(true); });
    alTocar(barra, 'data-llenar', (_v, b) => void mandar({ ejecutar: ejecutarYRefrescar }, b, ...i.llenar()));
  }, 'barra-interior');
  if (!i.ventanas.some(([v]) => v === ventanaInterior)) ventanaInterior = null;
  pintar(riel, i.ventanas.map(([v, nombre, dib]) => `<button type="button" data-ventana-plaza="${v}" aria-pressed="${v === ventanaInterior}">${dibujo(dib)}<span>${nombre}</span></button>`).join(''), () => alTocar(riel, 'data-ventana-plaza', alternar), 'riel-interior');
  losa.hidden = !ventanaInterior;
  if (ventanaInterior) i.pintarLosa(losa, ventanaInterior);
  else { vaciar(losa); quitarMapa(); }
}

/** La columna en la que MARCHA el jugador (Doc 5.12.2) — su posición en el mundo. `undefined` mientras esté
 * en una plaza o desconectado. */
/** La plaza de tu Facción o tu residencia a cuya puerta está tu columna, para abrir su «Almacén» desde «Lo que llevas»; `null` si no hay ninguna. */
function almacenALaPuerta(p: ProyeccionJugador): { tipo: 'asentamiento' | 'mercenarios'; id: string } | null {
  const col = miColumna(p);
  if (!col) return null;
  const plaza = p.asentamientos.find((a) => (a.faccionId === p.faccionId || a.id === p.heroe.residenciaId) && estaALaPuerta(p, col.posicionActual, a.posicion));
  if (plaza) return { tipo: 'asentamiento', id: plaza.id };
  const camp = p.campamentosMercenarios.find((c) => (c.id === p.heroe.residenciaId || c.residentesIds.includes(p.heroeId)) && estaALaPuerta(p, col.posicionActual, c.posicion));
  return camp ? { tipo: 'mercenarios', id: camp.id } : null;
}

function miColumna(proyeccion: ProyeccionJugador) {
  return proyeccion.ejercitos.find((ejercito) => ejercito.participantes.some((p) => p.heroeId === proyeccion.heroeId));
}

// --- MOVIMIENTO Y SELECCIÓN EN EL MAPA (T4) -------------------------------------------------------

interface AsentamientoEnMapa {
  id: string;
  nombre?: string;
  faccionId: string;
  nivel: number;
  posicion: { x: number; y: number };
  /** Instante en que se vio por última vez, o `null` si se está viendo ahora. */
  recordado: number | null;
  /** Lo único que se sabe de dentro desde fuera (Víctor, 2026-11-07; motor 0e283fb): si tiene muralla y un Mercado activo. Solo en las avistadas. */
  tieneMuralla?: boolean;
  mercadoActivo?: boolean;
  /** Tiene la Armería activa (motor 457c278): ahí se compra, se vende y se forja. */
  armeriaActiva?: boolean;
  /** Su protección (Víctor, 2026-11-10): el fin si llega y su fundación (`ui/proteccionPlaza.ts`). Solo en las avistadas. */
  protegidaHasta?: number;
  fundadoEn?: number;
  /** Tomada por los rebeldes o con levantamiento convocado (fase 4): se ve en toda plaza avistada. */
  tomada?: AsentamientoAvistado['tomada'];
  levantamiento?: AsentamientoAvistado['levantamiento'];
  arrasadaHasta?: number;
  reconquista?: AsentamientoAvistado['reconquista'];
  abandonada?: AsentamientoAvistado['abandonada'];
  decisiones?: string[];
}

/** Los asentamientos que hay en la proyección con posición en el mapa: los avistados (en vivo) y los
 * recordados (última foto). Los propios llegan por una de esas dos listas cuando no se está dentro. */
function asentamientosDelMapa(proyeccion: ProyeccionJugador): AsentamientoEnMapa[] {
  return [
    ...proyeccion.asentamientosAvistados.map((a) => ({ id: a.id, nombre: a.nombre, faccionId: a.faccionId, nivel: a.nivel, posicion: a.posicion, recordado: null, tieneMuralla: a.tieneMuralla, mercadoActivo: a.mercadoActivo, armeriaActiva: a.armeriaActiva, protegidaHasta: a.protegidaHasta, fundadoEn: a.fundadoEn, tomada: a.tomada, levantamiento: a.levantamiento, arrasadaHasta: a.arrasadaHasta, reconquista: a.reconquista, abandonada: a.abandonada, decisiones: a.decisiones })),
    ...proyeccion.asentamientosConocidos.map((a) => ({ id: a.asentamientoId, nombre: a.nombre, faccionId: a.faccionId, nivel: a.nivel, posicion: a.posicion, recordado: a.conocidoEn })),
  ];
}

/** A qué distancia se ataca: `LOGISTICA.radioEncuentro` de los datos de juego del motor (1 u desde 2026-10-31), para avisar
 * antes de mandar la orden. El que decide es el motor. */
const radioDeAtaque = (): number => radioDeEncuentro();

/** Lo seleccionado en el mapa —un asentamiento o un campamento de bandidos— (abre el panel de Selección). Fuera del
 * `estadoCliente` porque solo vive mientras la pantalla Mapa está montada. */
let seleccionMapa: { tipo: string; id: string } | null = null; // 'asentamiento' | 'campamento' | 'mercenarios' | 'alijo' | 'batalla' | 'formacion' | 'ejercito' o el `tipo` de una `FICHAS_MAPA_EXTRA`
let avisoMapaTimer: ReturnType<typeof setTimeout> | undefined;

function avisoMapa(texto: string): void {
  const el = document.querySelector<HTMLElement>('.mapa-aviso');
  // Fuera del mapa (campamento, plaza) no hay `.mapa-aviso`: el mensaje se perdía en silencio y el botón parecía no hacer nada.
  if (!el) { mostrarAviso(texto, true); return; }
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(avisoMapaTimer);
  avisoMapaTimer = setTimeout(() => { el.hidden = true; }, 4500);
}

type Objetivo = { tipo: 'punto'; punto: { x: number; y: number } } | { tipo: 'asentamiento'; id: string };

/** Lo que hay bajo un clic: qué se selecciona y adónde se marcha. */
type ObjetoBajoElClic = ObjetoDelClic<Objetivo>;

/** En qué orden salen en la lista las cosas bajo un mismo clic, por tipo (lo de los selectores de `ui/ganchos.ts` que no esté aquí, tras la
 * formación); dentro de un tipo, de la más cercana a la más lejana. */
const ORDEN_DEL_CLIC = ['batalla', 'ejercito', 'formacion', 'ejercitoAjeno', 'caravanaAjena', 'caravana', 'puebloMapa', 'avanzadaMapa', 'obraMapa', 'cerco', 'alijo', 'mercenarios', 'campamento', 'asentamiento'];
const rangoDelClic = (tipo: string): number => { const i = ORDEN_DEL_CLIC.indexOf(tipo); return i < 0 ? ORDEN_DEL_CLIC.indexOf('formacion') + 0.5 : i; };

/** Todo lo que hay bajo un clic en `punto` (unidades de mundo), cada cosa con su radio de agarre, en el orden de `ORDEN_DEL_CLIC`. Vacío: suelo.
 * Lo usan el modo mundo y el modo mapa (en este, solo los elementos: un clic en el suelo no mueve a nadie). */
function objetosBajoElClic(proy: ProyeccionJugador, punto: { x: number; y: number }): ObjetoBajoElClic[] {
  const cerca = <T extends { posicion: { x: number; y: number } }>(lista: readonly T[], radio: number): T[] =>
    lista.map((c) => ({ c, d: Math.hypot(c.posicion.x - punto.x, c.posicion.y - punto.y) })).filter((x) => x.d < radio).sort((a, b) => a.d - b.d).map((x) => x.c);
  const out: ObjetoBajoElClic[] = [];
  for (const b of cerca((proy.batallas ?? []).map((b) => ({ ...b, posicion: b.punto })), agarre(20))) out.push({ seleccion: { tipo: 'batalla', id: b.battleId }, ir: { tipo: 'punto', punto: b.punto } });
  for (const x of cerca(ejercitosDeLaFaccion(proy).filter((x) => !x.formacion && !x.dentroDe).map((x) => ({ ...x, posicion: x.posicionActual })), agarre(20))) out.push({ seleccion: { tipo: 'ejercito', id: x.id }, ir: { tipo: 'punto', punto: x.posicionActual } });
  for (const f of cerca(formacionesVisibles(proy).filter((e) => !('dentroDe' in e && e.dentroDe)).map((e) => ({ ...e, posicion: e.posicionActual })), agarre(20))) out.push({ seleccion: { tipo: 'formacion', id: f.id }, ir: { tipo: 'punto', punto: f.posicionActual } });
  for (const selector of SELECTORES_MAPA_EXTRA) for (const bajo of selector(proy, punto)) out.push({ seleccion: { tipo: bajo.tipo, id: bajo.id }, ...(bajo.ir ? { ir: bajo.ir } : {}) });
  for (const a of cerca(proy.alijos ?? [], agarre(15))) out.push({ seleccion: { tipo: 'alijo', id: a.id }, ir: { tipo: 'punto', punto: a.posicion } });
  for (const m of cerca(proy.campamentosMercenarios ?? [], agarre(30))) out.push({ seleccion: { tipo: 'mercenarios', id: m.id }, ir: { tipo: 'punto', punto: m.posicion } });
  for (const c of cerca(bandidosEnElMapa(proy), agarre(25))) out.push({ seleccion: { tipo: 'campamento', id: c.id }, ir: { tipo: 'punto', punto: c.posicion } });
  // un pelo más que el glifo del asentamiento (`ui/agarre.ts`)
  for (const a of cerca(asentamientosDelMapa(proy), agarre(45))) out.push({ seleccion: { tipo: 'asentamiento', id: a.id }, ir: { tipo: 'asentamiento', id: a.id } });
  return ordenarDelClic(out);
}

/** Sin repetidos y en el orden de `ORDEN_DEL_CLIC` (estable: dentro de un tipo se queda el orden en que llegaron). */
const ordenarDelClic = (lista: readonly ObjetoBajoElClic[]): ObjetoBajoElClic[] => sinRepetir(lista).sort((a, b) => rangoDelClic(a.seleccion.tipo) - rangoDelClic(b.seleccion.tipo));

/** Lo que hace un clic del mapa con lo que tiene debajo: nada, `enElSuelo`; una cosa, `elegir`; dos o más, la lista para elegir una (Víctor,
 * 2026-11-02), arriba al centro donde salen los avisos. */
function resolverClic(proy: ProyeccionJugador, objetos: readonly ObjetoBajoElClic[], elegir: (o: ObjetoBajoElClic) => void, enElSuelo: () => void): void {
  if (objetos.length === 0) enElSuelo();
  else if (objetos.length === 1) elegir(objetos[0]!);
  else abrirEleccionClic(proy, objetos, elegir, posicionDelHeroe(proy));
}

/** Por qué tu columna no va a donde le mandes; vacío si va. Un ejército lo dirige su Líder con sus clics (backend 2026-10-08); una formación sin 3 héroes no se mueve. */
function impideMarchar(p: ProyeccionJugador, mia = miColumna(p)): string {
  return mia?.formacion ? 'Una formación espera a ser un ejército (hacen falta 3 héroes): no se mueve.' : mia?.tipo === 'ejercito' && mia.liderId !== p.heroeId ? 'Solo el Líder decide a dónde va el ejército.' : '';
}

/** `destino`: cómo se llama aquello a lo que vas, si no es un punto del suelo. */
async function marcharAObjetivo(objetivo: Objetivo, destino: string | null = null): Promise<void> {
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!proyeccion) return;
  // dentro del campamento de un cerco se mira, no se marcha
  if (cercoActual(proyeccion)) return;
  dejarDeSeguir(); // una orden del jugador corta el seguimiento
  const impide = impideMarchar(proyeccion); // si el clic abrió una ficha, no se avisa
  if (impide) { if (seleccionMapa === null) avisoMapa(impide); return; }
  try {
    const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, 'marcharA', { heroeId: proyeccion.heroeId, objetivo });
    if (!respuesta.resultado.ok) throw errorDeRechazo(respuesta.resultado, 'El servidor rechazó la marcha.');
    destinoMarcha = destino;
    await refrescarDatosJuego();
  } catch (err) {
    avisoMapa(mensajeError(err));
  }
}

/** Repinta el panel de Selección según `seleccionMapa`. Se llama al montar el Mapa y en cada refresco (para
 * que "Entrar" refleje si la columna ya llegó a la puerta — el backend es quien de verdad lo valida). */
/** El último rechazo de una acción de la ficha abierta: la ficha se repinta con cada sondeo y se llevaba el mensaje, así que se guarda aquí y se vuelve a poner. */
let errorSeleccion: { clave: string; texto: string } | null = null;
const claveSeleccion = (): string => (seleccionMapa ? `${seleccionMapa.tipo}:${seleccionMapa.id}` : '');

function fijarErrorSeleccion(cont: HTMLElement, texto: string | null): void {
  errorSeleccion = texto ? { clave: claveSeleccion(), texto } : null;
  const error = cont.querySelector<HTMLElement>('#mapa-seleccion-error');
  if (error) error.textContent = texto ?? '';
}

function renderSeleccionMapa(): void {
  // cada ficha dice qué ventanas abren sus botones de la puerta; las que no dicen nada, ninguna
  ofrecerVentanas(claveSeleccion(), {});
  renderSeleccionMapaCuerpo();
  pintarVentanaPuerta(document.querySelector<HTMLElement>('.mapa-screen > .puerta-losa'), () => renderSeleccionMapa());
  const cont = cartaDeSeleccion();
  if (errorSeleccion && errorSeleccion.clave !== claveSeleccion()) errorSeleccion = null;
  const error = cont?.querySelector<HTMLElement>('#mapa-seleccion-error');
  if (error && errorSeleccion) error.textContent = errorSeleccion.texto;
  renderPanelesDelMapa();
}
/** La carta de lo elegido: con el mapa abierto, la de su tablilla. */
const cartaDeSeleccion = (): HTMLElement | null => document.querySelector<HTMLElement>('.mapa-interior .mu-carta') ?? document.querySelector<HTMLElement>('.mu-carta');

function renderSeleccionMapaCuerpo(): void {
  const cont = cartaDeSeleccion(), p = estadoCliente.proyeccionUltima, seleccion = seleccionMapa, enElMapa = Boolean(cont?.closest('.mapa-interior'));
  if (!cont) return;
  const ficha = seleccion && [...FICHAS_MAPA_EXTRA, FICHA_PLAZA, FICHA_BANDIDOS, FICHA_MERCENARIOS, FICHA_ALIJO].find((f) => f.tipo === seleccion.tipo);
  // una caravana con ruta se mira en el mapa también mientras está dentro de una plaza
  const objeto = p && ficha ? ficha.buscar(p, seleccion.id) ?? (enElMapa && ficha.tipo === 'caravana' ? p.caravanas.find((c) => c.id === seleccion.id && c.encargo) : undefined) : undefined;
  if (!p || !ficha || !objeto) {
    seleccionMapa = anclaDeFicha = null;
    cont.hidden = true;
    vaciar(cont);
    return;
  }
  const ctx: ContextoFicha = {
    ejecutar: ejecutarYRefrescar, ejecutarConDatos: ejecutarConDatosYRefrescar, repintar: renderSeleccionMapa, aviso: avisoMapa, fallo: (texto) => fijarErrorSeleccion(cont, texto),
    cerrar: cerrarFicha, escapar: escaparHtml,
    alcance: (punto, conSoldados = false) => alcanceDeAtaque(p, punto, conSoldados),
    verBatalla: (batallaId) => { seleccionMapa = { tipo: 'batalla', id: batallaId }; renderSeleccionMapa(); },
  };
  if (ficha.ventanas) ofrecerVentanas(claveSeleccion(), ficha.ventanas(p, objeto as never, ctx));
  cont.hidden = false;
  const nuevo = pintar(cont, `${ficha.html(p, objeto as never, ctx)}${enElMapa ? `${htmlDeCargo(p, seleccion, rutasDelMapa(p))}${htmlDeEncargos(p, seleccion)}` : ''}`, undefined, claveSeleccion());
  const { posicionActual, posicion, punto } = objeto as { posicionActual?: Point; posicion?: Point; punto?: Point };
  const donde = (posicionActual ?? posicion ?? punto)!;
  if (!enElMapa) colocarFicha(cont, donde);
  if (!nuevo) return;
  if (enElMapa) { cablearDeCargo(cont, p, seleccion, ctx); cablearEncargos(cont, p, seleccion, ctx.ejecutar, pedirEnElTablon); }
  cont.querySelector('[data-puerta="marchar"]')?.addEventListener('click', () => void marcharAObjetivo(seleccion.tipo === 'asentamiento' ? { tipo: 'asentamiento', id: seleccion.id } : { tipo: 'punto', punto: donde }, comoSeLlama(p, seleccion)));
  cablearBotonesDeVentana(cont, claveSeleccion(), renderSeleccionMapa);
  ficha.cablear?.(cont, p, objeto as never, ctx);
}

/** Dónde estaba en pantalla lo que tocaste al abrir su carta: ahí se queda la carta aunque tu columna eche a andar. */
let anclaDeFicha: { clave: string; x: number; y: number } | null = null;

/** Pone la carta a la derecha de lo que tocas; si no cabe o tapa a tu héroe, que está en el centro, a la izquierda. */
function colocarFicha(cont: HTMLElement, donde: Point): void {
  if (anclaDeFicha?.clave !== claveSeleccion()) anclaDeFicha = vista3dActiva ? { clave: claveSeleccion(), ...vista3dActiva.aPantalla(donde) } : null;
  if (!anclaDeFicha) return;
  const { x, y } = anclaDeFicha, ancho = cont.offsetWidth, alto = cont.offsetHeight, W = cont.parentElement!.clientWidth, H = cont.parentElement!.clientHeight;
  const chat = document.querySelector('.chat-raiz.abierto')?.getBoundingClientRect(), sobreElChat = chat && alto + 20 < chat.top;
  const ventana = document.querySelector('.mu-ventana:not([hidden])')?.getBoundingClientRect(), izquierda = ventana ? ventana.right + 14 : chat && !sobreElChat ? chat.right + 14 : 12, derecha = W - ancho - 92, tapa = (l: number): boolean => l < W / 2 + 60 && l + ancho > W / 2 - 60;
  const lados = [x + 95, x - ancho - 60].filter((l) => l >= izquierda && l <= derecha), left = lados.find((l) => !tapa(l)) ?? lados[0] ?? derecha;
  const suelo = sobreElChat && left < chat.right ? chat.top - 10 : H - 150;
  cont.style.setProperty('--x', `${Math.round(Math.max(izquierda, left))}px`);
  cont.style.setProperty('--y', `${Math.round(Math.max(Math.min(112, suelo - alto, H - alto - 54), Math.min(suelo - alto, y - alto / 2), 10))}px`);
}

function cerrarFicha(): void {
  seleccionMapa = null;
  renderSeleccionMapa();
}

/** ¿Vas en un ejército (o con otros en la columna) y, si es así, lo llevas tú? */
function comoVoy(p: ProyeccionJugador): { conEjercito: boolean; soyLider: boolean } {
  const mi = miColumna(p);
  return { conEjercito: mi !== undefined && (mi.tipo === 'ejercito' || mi.participantes.length > 1), soyLider: mi?.liderId === p.heroeId };
}

/** La carta de una plaza: tuya, ajena o recordada. */
const FICHA_PLAZA: FichaMapaExtra = {
  tipo: 'asentamiento',
  buscar: (p, id) => asentamientosDelMapa(p).find((a) => a.id === id),
  html: (p, a: AsentamientoEnMapa) => {
    const propia = a.faccionId === p.faccionId, viva = a.recordado === null, { conEjercito, soyLider } = comoVoy(p);
    return htmlFicha(p, {
      titulo: a.nombre ?? 'Plaza', escena: dibujo(ciudadDeNivel(a.nivel, arrasadaAun(p, a) !== undefined), a.abandonada && APAGADO), faccionId: a.faccionId, sello: selloDe(p, a.faccionId),
      dice: [`Nivel ${a.nivel}, de ${escaparHtml(nombreDeFaccion(p, a.faccionId))}.`, lejania(p, a.posicion), !viva && `Como la viste hace ${textoEnTiempoReal(p.instante - a.recordado!)}.`],
      cuerpo: `${viva ? rasgos(
        a.tieneMuralla !== undefined && rasgo('e-muralla', a.tieneMuralla ? 'Con muralla' : 'Sin muralla', [], a.tieneMuralla), a.mercadoActivo !== undefined && rasgo('mercado', a.mercadoActivo ? 'Con mercado' : 'Sin mercado', [], a.mercadoActivo),
        a.armeriaActiva === true && rasgo('armeria', 'Con Armería', ['Tienda y forja.']), rasgoDeProteccion(a, p.instante, renderSeleccionMapa), rasgoDeRebeldes(a)) : ''}${htmlAbandono(p, a)}${htmlCercosDeCiudad(p, a)}${propia ? '' : `${htmlInformeDePlaza(p, a.id)}${htmlDecisionesAjenas(p, a)}`}`,
      lugar: a.posicion, acciones: puertaDePlaza(p, a).acciones,
      motivo: !conEjercito ? '' : !propia && !faccionAmiga(p, a.faccionId) ? 'Un ejército solo entra en una plaza de su Facción o de una aliada.' : soyLider ? '' : 'Solo el Líder hace entrar al ejército.',
    });
  },
  ventanas: (p, a: AsentamientoEnMapa) => puertaDePlaza(p, a).ventanas,
  cablear: (cont, p, a: AsentamientoEnMapa, c) => {
    const batalla = (p.batallas ?? []).find((b) => b.contexto.asentamientoId === a.id);
    cont.querySelector('[data-puerta="batalla"]')?.addEventListener('click', () => { if (batalla) c.verBatalla(batalla.battleId); });
    cont.querySelector('[data-puerta="caravanas"]')?.addEventListener('click', () => abrirPanelRiel('columna', 2));
    cont.querySelector('[data-puerta="cercar"]')?.addEventListener('click', () => { plazaACercar = a.id; abrirPanelRiel('cercar'); });
    // Un ejército entra entero y se desarma (`guarnecer`); una columna personal, por la puerta de siempre. Si entra, el router lleva a la plaza.
    cablearOrden(cont, '[data-puerta="entrar"]', c, comoVoy(p).conEjercito ? 'guarnecer' : 'entrarEnAsentamiento', { asentamientoId: a.id, heroeId: p.heroeId }, c.cerrar);
    cablearOrden(cont, '[data-puerta="retomar"]', c, 'recuperarEstructura', { heroeId: p.heroeId, asentamientoId: a.id });
    cablearOrden(cont, '[data-puerta="viveres"]', c, 'repostar', { heroeId: p.heroeId, lugarId: a.id }, () => c.aviso('Víveres llenos con el trigo de la plaza.'));
    cablearOrden(cont, '[data-puerta="inspeccionar"]', c, 'inspeccionar', { heroeId: p.heroeId, objetivo: { tipo: 'asentamiento', id: a.id } }, () => c.aviso('Miras de cerca: su Facción recibe un aviso.'));
  },
};

/** Desde fuera de la plaza no hay ventanas suyas a las que ir. */
const SIN_VENTANAS = { ir: () => {}, verEdificio: () => {}, verEnMapa: () => {}, salir: () => {}, verTropa: () => {} };

/** Lo que se hace a la puerta de una plaza (0.193.0, Víctor 2026-11-10: un botón por acción, y una ventana con su panel de siempre para lo que lo
 * pide). Sin cambios en el motor: lo que no se puede hacer desde fuera no sale (pasar del carro al almacén de la plaza, por ejemplo, es solo
 * dentro). Directas: Marchar aquí, Entrar, Llenar víveres (tu Facción: de una aliada no se sabe desde fuera si abre su almacén; el Líder, con sitio en
 * los víveres), Inspeccionar (ajena), La batalla (si hay un asedio). Ventanas: Mercado (sus órdenes), Caravanas (cargar de una plaza de tu
 * Facción, con caravanas enganchadas), Taberna (la de tu Facción, si compras intel) y Carga (tu almacén personal, si resides). */
function puertaDePlaza(p: ProyeccionJugador, a: AsentamientoEnMapa): { acciones: AccionPuerta[]; ventanas: Record<string, () => VentanaPuerta> } {
  const mia = miColumna(p), col = mia?.dentroDe ? undefined : mia, propio = a.faccionId === p.faccionId, { conEjercito, soyLider } = comoVoy(p);
  const acciones: AccionPuerta[] = [];
  const ventanas: Record<string, () => VentanaPuerta> = {};
  const aLaPuerta = col !== undefined && estaALaPuerta(p, col.posicionActual, a.posicion);
  const lider = col !== undefined && (col.participantes.length === 1 || col.liderId === p.heroeId);
  // Entrar sale solo cuando se puede (Víctor 2026-11-10): con la columna a la puerta, sin formación, en una plaza que te abre (tuya, aliada o tu residencia);
  // un ejército, en una de tu Facción o aliada y por su Líder (el motor comprueba que la puerta abra a todos sus héroes).
  const abre = propio || p.heroe.residenciaId === a.id || faccionAmiga(p, a.faccionId);
  const puedeEntrar = aLaPuerta && !col?.formacion && (conEjercito ? abre && soyLider : abre);
  if (puedeEntrar) acciones.push({ id: 'entrar', etiqueta: conEjercito ? 'Entrar con el ejército' : 'Entrar', icono: 'puerta', principal: true,
    ...(conEjercito ? { titulo: 'Tu ejército entra entero y se desarma: los que residen aquí entran como siempre; los demás, de visita. En una plaza aliada, la puerta ha de abrirse a todos sus héroes. Las caravanas adjuntas entran con él.' } : {}) });
  // de una aliada o vasalla no se sabe desde fuera si abre su almacén: solo la de tu Facción
  const abreAlmacen = propio;
  const hueco = col ? capacidadDeViveres() * Math.max(1, col.participantes.length) - Math.floor(p.heroe.viveres ?? 0) : 0;
  if (aLaPuerta && lider && abreAlmacen && hueco >= 1) acciones.push({ id: 'viveres', etiqueta: 'Llenar víveres', icono: 'r-trigo', titulo: 'Llena los víveres de tu columna con el trigo de la plaza (sin bajar de su reserva).' });
  if (!propio && a.recordado === null) {
    const lejos = col ? Math.hypot(col.posicionActual.x - a.posicion.x, col.posicionActual.y - a.posicion.y) > radioDeInspeccion() : undefined;
    acciones.push({ id: 'inspeccionar', etiqueta: 'Inspeccionar', icono: 'ojo', titulo: 'Ves su guarnición y quién hay dentro. Su Facción recibe un aviso.', motivo: lejos === undefined ? 'Sal al mundo con tu columna.' : lejos ? 'Acércate más.' : undefined });
  }
  // «Cercar»: solo quien manda, con lo que falte dicho en su ventana
  if (col && a.recordado === null && cercable(p, a.faccionId) && !laCercais(p, a.id)) acciones.push({ id: 'cercar', etiqueta: 'Cercar', icono: 'cerco', principal: true, titulo: 'La única forma de tomar una ciudad: mira qué hace falta y qué cuesta.' });
  // «Retomar» (fase 4): la plaza tomada de tu Facción, con tu ejército a la puerta; apagado, con el motivo
  if (a.tomada && propio) acciones.push({ id: 'retomar', etiqueta: 'Retomar', icono: 'batalla', principal: true, motivo: motivoSinRetomar(p, a) || undefined, titulo: 'Lanza la retoma: 30 segundos de convocatoria para que se unan los héroes de tu Facción y sus aliadas.' });
  if ((p.batallas ?? []).some((b) => b.contexto.asentamientoId === a.id)) acciones.push({ id: 'batalla', etiqueta: 'La batalla', icono: 'batalla', titulo: 'Abre el asedio: desde él te unes a un lado.' });
  // ventanas
  // la plaza de tu Facción, con su interior (FACCION): Mercado interno y Guarnición con la columna a la puerta (motor 906fb24)
  const interior = propio && aLaPuerta ? p.plazasPropias?.find((q) => q.id === a.id) : undefined;
  const contexto = (q: Asentamiento, cuerpo: HTMLElement): ContextoPlaza => ({
    proyeccion: p, asentamiento: q, cuerpo, ejecutar: ejecutarYRefrescar, cargo: cargoConstructor(q, p.heroeId), resideAqui: resideEnLaPlaza(p, q), escapar: escaparHtml, ...SIN_VENTANAS,
    refrescar: () => { olvidarEdicion(cuerpo); invalidar(cuerpo); renderSeleccionMapa(); },
  });
  // el Mercado de tu plaza, si resides y está acabado, con la columna a la puerta (motor 906fb24); el de otra, sus órdenes abiertas
  const mercadoPropio = interior && resideEnLaPlaza(p, interior) && interior.edificios.some((q) => q.tipo === 'mercado' && q.estado === 'activo') ? interior : undefined;
  if (mercadoPropio || ordenesAbiertas(p, a.id).length) {
    acciones.push({ id: 'mercado', etiqueta: 'Mercado', icono: 'mercado', ventana: true, titulo: mercadoPropio ? 'El Mercado de tu plaza: órdenes, caravanas y rutas.' : 'Lo que venden y lo que piden.' });
    const visto = mercadoPropio ?? { id: a.id, nombre: a.nombre, faccionId: a.faccionId, nivel: a.nivel, posicion: a.posicion, edificios: [] as Edificio[] } as Asentamiento;
    ventanas.mercado = losaDePuerta('mercado', (losa, ir, sub) => pintarLosa({ ...contexto(visto, losa), refrescar: renderSeleccionMapa, ir }, 'mercado', sub));
  }
  // el Líder pasa cosas entre el almacén de vuestra plaza y su carro; quien vive en ella, también con el suyo
  const sitios = interior ? [...(lider && interior.almacen ? [sitioDePlaza(p, interior)] : []), ...(p.heroe.residenciaId === a.id ? [sitioPersonal(p)] : [])] : [];
  if (interior && sitios.length) {
    acciones.push({ id: 'almacen', etiqueta: 'Almacén', icono: 'e-almacen', ventana: true, titulo: 'Pasa bienes entre un almacén y el carro de tu columna sin entrar.' });
    ventanas.almacen = () => ({ titulo: 'Almacén', icono: 'e-almacen', html: htmlCarro(contexto(interior, document.createElement('div')), sitios).html, cablear: (cuerpo) => cablearCarro(contexto(interior, cuerpo), sitios) });
  }
  if (interior) {
    acciones.push({ id: 'guarnicion', etiqueta: 'Guarnición', icono: 'defensa', ventana: true, titulo: 'Deja o recoge tropa de tu columna sin entrar.' });
    ventanas.guarnicion = () => ({
      titulo: 'Guarnición', icono: 'defensa',
      html: htmlGuarnicion(contexto(interior, document.createElement('div'))).html, cablear: (cuerpo) => cablearGuarnicion(contexto(interior, cuerpo)),
    });
  }
  if (caravanasALaPuerta(p, a.id)) {
    acciones.push({ id: 'caravanas', etiqueta: 'Caravanas', icono: 'caravana' });
  }
  if (interior && tabernaActiva(interior) && compraIntelEn(p, interior, true)) {
    acciones.push({ id: 'taberna', etiqueta: 'Taberna', icono: 'taberna', ventana: true });
    ventanas.taberna = losaDePuerta('taberna', (losa, ir, sub) => pintarLosa({ ...contexto(interior, losa), refrescar: renderSeleccionMapa, ir }, 'taberna', sub));
  }
  return { acciones, ventanas };
}

/** La parte elegida de cada ventana abierta a la puerta de un sitio. */
const subDePuerta: Partial<Record<VentanaPlaza, string>> = {};
/** Una ventana de barro abierta a la puerta de un sitio. */
const losaDePuerta = (v: VentanaPlaza, pintarla: (losa: HTMLElement, ir: ContextoPlaza['ir'], sub: string | undefined) => void) => (): VentanaPuerta => ({
  losa: (losa) => pintarla(losa, (otra, sub) => { if (otra === v) subDePuerta[v] = sub; else if (otra === null) cerrarVentanaPuerta(); renderSeleccionMapa(); }, subDePuerta[v]),
});

/** A qué distancia está tu columna de `punto` y, si no puedes atacarlo, por qué (vacío = puedes). Es solo un aviso:
 * el que decide es el backend. */
/** `conSoldados`: solo un asedio pide soldados en la columna (Combate §6 del motor: «un héroe solo no abre un asedio»); contra bandidos el héroe
 * suma su poder (15) y puede atacar sin tropa. */
function alcanceDeAtaque(proyeccion: ProyeccionJugador, punto: { x: number; y: number }, conSoldados = false): { distancia: number | null; impide: string } {
  const mia = miColumna(proyeccion), columna = mia?.dentroDe ? undefined : mia;
  const distancia = columna ? Math.round(Math.hypot(columna.posicionActual.x - punto.x, columna.posicionActual.y - punto.y)) : null;
  // Desde el 23-11 se ataca desde el BORDE del objetivo (`radioEncuentro` de su contorno), no desde su centro.
  const alBorde = columna ? Math.ceil(distanciaAlBorde(proyeccion, columna.posicionActual, punto) - 1e-9) : null;
  const herido = minutosHerido(proyeccion);
  // Yendo solo, sin soldados vivos en la columna no hay con qué atacar (en un ejército pueden ponerlos los demás).
  const sinSoldados = conSoldados && columna !== undefined && columna.participantes.length === 1
    && !proyeccion.heroe.escuadrones.some((s) => s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === columna.id && s.cantidad > 0);
  const cerca = (a: { x: number; y: number }) => proyeccion.campamentosMercenarios.find((c) => Math.hypot(c.posicion.x - a.x, c.posicion.y - a.y) <= radioDeProteccionMercenarios());
  const protegido = columna ? cerca(columna.posicionActual) ?? cerca(punto) : undefined;
  const impide =
    herido !== null ? `Estás herido (${herido} min): no puedes atacar.`
      : distancia === null ? 'Sal al mundo con tu columna para atacar.'
        : alBorde! > radioDeAtaque() ? 'Acércate más.'
          : sinSoldados ? 'Tu columna no lleva soldados vivos: sal del campamento con tropa para atacar.'
            : protegido ? `Estás a menos de ${radioDeProteccionMercenarios()} del campamento de mercenarios ${protegido.id}: a su lado nadie inicia un combate.`
              : '';
  return { distancia, impide };
}

/** Un campamento de bandidos: se ataca con la columna, llegando hasta él. */
const FICHA_BANDIDOS: FichaMapaExtra = {
  tipo: 'campamento',
  buscar: (p, id) => p.campamentosBandidos.find((c) => c.id === id),
  html: (p, x: CampamentoBandido, c) => {
    const { impide } = c.alcance(x.posicion), nivel = nivelesBandidos(() => renderSeleccionMapa())?.[String(x.nivel)], botin: [string, number][] = [['madera', nivel?.maderaPorHeroe ?? 0], ['piedra', nivel?.botinPorHeroe ?? 0], ['trigo', nivel?.trigoPorHeroe ?? 0]], monedas = nivel?.monedasPorHeroe ?? 0;
    const anillo = Boolean(x.campamentoMercenariosId), soloMonedas = anillo && !(p.heroe.residenciaId?.startsWith('camp-') && !asentamientosDelMapa(p).some((a) => a.faccionId === p.faccionId));
    const acosa = x.asentamientoId ? asentamientosDelMapa(p).find((a) => a.id === x.asentamientoId)?.nombre ?? 'una plaza' : anillo ? `los mercenarios de ${nombreDeCampamento(estadoCliente.mapaCache?.mapa, p.campamentosMercenarios, x.campamentoMercenariosId!)}` : '';
    const guarida = escenaDelCampamento(x.id, x.nivel);
    return htmlFicha(p, {
      titulo: nombreDeBandidos(x.nivel), escena: dibujo(`guarida${dibujoDeBandidos(x.nivel)}`),
      dice: [guarida && `${guarida.nombre}.`, acosa && `Acosan a ${escaparHtml(acosa)}.`, lejania(p, x.posicion)],
      cuerpo: `${datos(nivel ? dato(guarida?.grupos.reduce((n, g) => n + (unidadesDeTropa(g.tropa) ?? 0), 0) ?? nivel.unidades, 'bandidos') : '', dato(x.poder, 'poder'))}
        ${monedas ? `<div class="mu-botin" tabindex="0"${letrero('Botín para cada héroe', ['Va al carro de tu columna: lo que no quepa se pierde. Sin plaza en tu Facción, llena el fondo de la Caravana de Fundación.', 'Si aguantan, quedas herido y pierdes la mitad del carro.'])}><b>Botín para cada héroe</b>${recursos(soloMonedas ? [] : botin)}<span class="recursos"><span>${dibujo('moneda')}<b>${miles(monedas)}</b></span></span></div>` : ''}
        ${htmlCupoBandidos(p.heroe.bandidosDestruidos ?? [], p.instante, soloMonedas)}`,
      lugar: x.posicion, acciones: [{ id: 'atacar', etiqueta: 'Atacar', icono: 'batalla', principal: true, motivo: impide || undefined }],
    });
  },
  cablear: (cont, p, x: CampamentoBandido, c) => {
    cablearOrden(cont, '[data-puerta="atacar"]', c, 'atacar', { heroeId: p.heroeId, objetivo: { tipo: 'campamento', id: x.id } }, () => {
      // con las batallas jugadas, atacar solo abre la batalla: lo que pase lo cuentan su aviso y su informe (antes salía «destruido» porque
      // el campamento deja de verse mientras se lucha)
      if (estadoCliente.proyeccionUltima?.batallas.some((b) => b.ladoPropio && ['convocando', 'asignada', 'en_curso'].includes(b.estado))) return;
      const sigue = estadoCliente.proyeccionUltima?.campamentosBandidos.some((q) => q.id === x.id);
      c.aviso(sigue ? 'El campamento aguanta: quedas herido y pierdes la mitad del carro.' : 'Campamento destruido: su botín va a tu carro.');
    });
  },
};

/** Un campamento de mercenarios (Doc 1.9b): enclave neutral, cualquiera entra con su columna a la puerta. */
const FICHA_MERCENARIOS: FichaMapaExtra = {
  tipo: 'mercenarios',
  buscar: (p, id) => p.campamentosMercenarios.find((c) => c.id === id),
  html: (p, x: CampamentoMercenarios) => {
    const { conEjercito, soyLider } = comoVoy(p);
    return htmlFicha(p, {
      titulo: 'Mercenarios', escena: dibujo('mercenarios'), sello: x.residentesIds.includes(p.heroeId) ? lacre('Vives aquí', 'v') : '',
      dice: [`<b>${escaparHtml(nombreDeCampamento(estadoCliente.mapaCache?.mapa, p.campamentosMercenarios, x.id))}</b>`, lejania(p, x.posicion), 'Dentro hay taberna, mercado y tropas que contratar. A su lado nadie empieza un combate.',
        x.residentesIds.length > 0 && `Viven aquí ${cuantos(x.residentesIds.length, 'héroe')}.`],
      lugar: x.posicion, acciones: puertaDeCampamento(p, x).acciones, motivo: conEjercito && !soyLider ? 'Solo el Líder hace entrar al ejército.' : '',
    });
  },
  ventanas: (p, x: CampamentoMercenarios) => puertaDeCampamento(p, x).ventanas,
  cablear: (cont, p, x: CampamentoMercenarios, c) => {
    cablearOrden(cont, '[data-puerta="entrar"]', c, 'entrarEnCampamento', { campamentoId: x.id, heroeId: p.heroeId }, c.cerrar);
    cablearOrden(cont, '[data-puerta="viveres"]', c, 'repostarEnCampamento', { campamentoId: x.id }, () => c.aviso('Víveres llenos en el campamento.'));
  },
};

/** Un alijo de exploración (Doc 1.9b): se abre estando en el sitio, y lo que trae va al carro de la columna. */
const FICHA_ALIJO: FichaMapaExtra = {
  tipo: 'alijo',
  buscar: (p, id) => p.alijos.find((a) => a.id === id),
  html: (p, x: Alijo) => htmlFicha(p, {
    titulo: 'Alijo', escena: dibujo('alijo'),
    dice: [x.monedas > 0 ? `<span class="recursos"><span>${dibujo('moneda')}<b>${miles(x.monedas)}</b></span></span>` : recursos([[x.recurso, x.cantidad]]), !columnaALaPuerta(p, x.posicion) && lejania(p, x.posicion), x.monedas > 0 ? 'Va a tu bolsa.' : 'Va a tu carro: lo que no quepa se pierde.'],
    lugar: x.posicion, acciones: columnaALaPuerta(p, x.posicion) ? [{ id: 'abrir', etiqueta: 'Abrir', icono: 'alijo', principal: true }] : [],
  }),
  cablear: (cont, _p, x: Alijo, c) => {
    cablearOrden(cont, '[data-puerta="abrir"]', c, 'abrirAlijo', { alijoId: x.id }, () => { c.cerrar(); c.aviso(`Alijo abierto: ${x.monedas > 0 ? `${x.monedas} monedas a tu bolsa` : `${x.cantidad} de ${(RECURSO_NOMBRE[x.recurso] ?? x.recurso).toLowerCase()} al carro`}.`); });
  },
};

/** Lo que se hace a la puerta de un campamento de mercenarios (0.193.0). Sin cambios en el motor: su mercado, su tablón, el fondo de refundación y
 * reclutar solo llegan estando dentro, así que no salen aquí. Directas: Marchar aquí, Entrar, Llenar víveres (gratis, con sitio en los víveres).
 * Ventanas: Taberna (Mirada e informe, pagando con el carro) y Carga (tu almacén
 * personal, si resides aquí). */
function puertaDeCampamento(p: ProyeccionJugador, c: CampamentoMercenarios): { acciones: AccionPuerta[]; ventanas: Record<string, () => VentanaPuerta> } {
  const acciones: AccionPuerta[] = [], ventanas: Record<string, () => VentanaPuerta> = {};
  const col = miColumna(p), { conEjercito, soyLider } = comoVoy(p);
  if (!col || !columnaALaPuerta(p, c.posicion)) return { acciones, ventanas };
  // Entrar, solo con la columna a la puerta (Víctor 2026-11-10: que no salga hasta que se pueda)
  if (!conEjercito || soyLider) acciones.push({ id: 'entrar', etiqueta: conEjercito ? 'Entrar con el ejército' : 'Entrar', icono: 'puerta', principal: true,
    ...(conEjercito ? { titulo: 'Tu ejército entra entero y se desarma: los que residen aquí entran con su tropa y su carro; los demás, de visita, con su columna aparcada. Si lleva caravanas adjuntas, tienen que ser de este lugar.' } : {}) });
  const hueco = capacidadDeViveres() * Math.max(1, col.participantes.length) - Math.floor(p.heroe.viveres ?? 0);
  if (hueco >= 1) acciones.push({ id: 'viveres', etiqueta: 'Llenar víveres', icono: 'r-trigo', titulo: 'Gratis en el campamento.' });
  const abre = (v: VentanaPlaza) => losaDePuerta(v, (losa, ir, sub) => pintarLosaDeCampamento({ ...contextoCampamento(p, c, losa), ...SIN_VENTANAS, refrescar: renderSeleccionMapa, ir }, v, sub));
  if (p.faccionId) {
    acciones.push({ id: 'taberna', etiqueta: 'Taberna', icono: 'taberna', ventana: true });
    ventanas.taberna = abre('taberna');
  }
  // Con la columna parada a la puerta, el motor (906fb24) da el ámbito CAMPAMENTO: su Mercado y su tablón de Mercenarios.
  if ((p.campamentosAbiertos ?? []).includes(c.id)) {
    if ((c.tablon?.length ?? 0) > 0) {
      acciones.push({ id: 'mercenarios', etiqueta: 'Mercenarios', icono: 'mercenarios', ventana: true, titulo: 'Los que se ofrecen en el campamento.' });
      ventanas.mercenarios = abre('mercenarios');
    }
    acciones.push({ id: 'mercado', etiqueta: 'Mercado', icono: 'mercado', ventana: true });
    ventanas.mercado = abre('mercado');
  }
  if (p.heroe.residenciaId === c.id || c.residentesIds.includes(p.heroeId)) {
    acciones.push({ id: 'almacen', etiqueta: 'Almacén', icono: 'e-almacen', ventana: true, titulo: 'Pasa bienes entre tu almacén y el carro.' });
    ventanas.almacen = () => ventanaDeTrasvase(p, [sitioPersonal(p)], ejecutarYRefrescar, renderSeleccionMapa);
  }
  return { acciones, ventanas };
}

// --- RIEL DE ICONOS Y MENÚ DE ESQUINA DEL MAPA (T5) ---------------------------------------------

let panelMapaAbierto: PanelMundo | null = null;
/** La lengüeta de la ventana abierta (`data-lengua`). */
let lenguaMundo = 0;
/** Cómo se llama lo último que se tocó para ir hacia ello (el blasón del mundo). */
let destinoMarcha: string | null = null;
/** ¿Está montado el modo mundo (la pantalla Mapa)? Desde dentro de una plaza el modo mapa es solo para mirar. */
let enModoMundo = false;

/** Los radios de visión del servidor (`VISION`), para el encuadre de la cámara 3D: el héroe solo y la columna con soldados. */
let radiosDeVision: RadiosDeVision = { solo: 15, ejercito: 30 };

/** El agua del relieve fino, si el servidor lo da. */
let aguaDelRelieve: ((x: number, y: number) => boolean) | undefined;

/** El suelo donde se fundaría (requisitos, la tierra que tendría, el trigo y las leñeras), para la ventana «Fundar», el mapa grande y la vista 3D. Se recalcula solo cuando cambian el punto, la proyección o esa tierra. */
let sueloVisto: { clave: string; valor: SueloDeFundar | null; vez: number } = { clave: '', valor: null, vez: 0 };
function sueloDeFundar(): SueloDeFundar | null {
  const centro = estadoCliente.modoFundacionActivo ? estadoCliente.posicionFundacion : null, p = estadoCliente.proyeccionUltima, mapa = estadoCliente.mapaCache?.mapa;
  if (!centro || !p || !mapa) return null;
  const clave = `${centro.x.toFixed(1)},${centro.y.toFixed(1)}:${p.version ?? 0}:${calleElegida.eje}`, columna = miColumna(p);
  const tierra = tierraAlFundar(centro, alSaberLaTierra);
  if (clave !== sueloVisto.clave || tierra !== sueloVisto.valor?.tierra) sueloVisto = { clave, vez: sueloVisto.vez + 1, valor: { centro, tierra, calle: columna && fundasTu(p, columna) ? calleAlFundar(mapa, centro, calleElegida.eje, aguaDelRelieve) : null, sitio: sitioDeFundacion(p, mapa, centro), sitios: sitiosDeAldeaAlFundar(centro, tierra), parcelas: parcelasAlFundar(tierra) } };
  return sueloVisto.valor;
}

const alSaberLaTierra = (): void => { renderPanelRiel(); if (vistaMapaAbierta) repintarMapa(); };

/** Hasta dónde se pintan las manchas de dónde se puede fundar: algo más que la zona con que nace la plaza. */
const ALCANCE_DE_MANCHAS = 34;
/** Las manchas, cada 4 u que anda la columna: mirar miles de puntos del suelo cuesta. */
let manchasVistas: { clave: string; puntos: { x: number; y: number }[] } = { clave: '', puntos: [] };
function manchasDeFundar(centro: { x: number; y: number }): { x: number; y: number }[] {
  const p = estadoCliente.proyeccionUltima!, mapa = estadoCliente.mapaCache!.mapa, x = Math.round(centro.x / 4) * 4, y = Math.round(centro.y / 4) * 4;
  const clave = `${x},${y}:${p.asentamientosAvistados.length}:${p.asentamientosConocidos.length}:${p.campamentosMercenarios.length}`;
  if (clave !== manchasVistas.clave) manchasVistas = { clave, puntos: dondeSeFunda(p, mapa, { x, y }, ALCANCE_DE_MANCHAS) };
  return manchasVistas.puntos;
}

let fundacion3d: { clave: string; valor: FundacionEnVista | null } = { clave: '', valor: null };
function fundacionEnVista(): FundacionEnVista | null {
  const suelo = sueloDeFundar(), ver = capasDeFundar;
  const clave = suelo ? `${sueloVisto.vez}:${Object.values(ver).join()}` : '';
  if (clave !== fundacion3d.clave) {
    fundacion3d = { clave, valor: suelo && {
      centro: suelo.centro, tierra: suelo.tierra, calle: suelo.calle, valido: suelo.sitio.motivo === null, prohibidos: suelo.sitio.prohibidos,
      sitios: ver.trigo ? suelo.sitios : null, parcelas: ver.bosque ? suelo.parcelas : [], nodos: ver.nodos, posibles: ver.vale ? manchasDeFundar(suelo.centro) : [],
    } };
  }
  return fundacion3d.valor;
}

/** La Caravana de Fundación por la que ya se abrió solo el panel ⌂ (una vez por caravana: si lo cierras, no vuelve a abrirse). */
let panelFundarAbiertoPor: string | null = null;

/** El último estado que se dio a la vista 3D: de qué proyección salió y con qué selección, vista previa y reglas. */
let estado3d: { p: ProyeccionJugador; clave: string; estado: EstadoVista } | null = null;
/** El estado que pinta la vista 3D en cada fotograma. Mientras algo marcha, propio o ajeno (`algoSeMueve`: las columnas y caravanas avanzan
 * por su plan sin que el servidor mande nada), la proyección del instante, en cada fotograma: recolocar lo que anda es barato
 * (`moverAlInstante`), y con un límite de 15 ms, en una pantalla de 120 o 144 Hz se movía un fotograma sí y otro no. Si no, la última que
 * llegó; si no cambió nada, el mismo estado de antes. */
function estadoDeLaVista3D(): EstadoVista | null {
  const base = estadoCliente.proyeccionUltima;
  if (!base) return null;
  const marcha = algoSeMueve(base);
  const fundacion = fundacionEnVista();
  const reglas = { vision: radiosDeVision, techos: techosDeZona(), radioProteccion: radioDeProteccionMercenarios() };
  const clave = `${claveSeleccion()}|${fundacion3d.clave}|${reglas.vision.solo},${reglas.vision.ejercito},${reglas.techos},${reglas.radioProteccion}`;
  const vale = estado3d && estado3d.clave === clave && !marcha && estado3d.p === base;
  if (vale) return estado3d!.estado;
  const p = (marcha ? proyeccionAlInstante(base) : null) ?? base;
  estado3d = { p: marcha ? p : base, clave, estado: estadoDesdeProyeccion(p, reglas, posicionDelHeroe(p), { seleccion: seleccionMapa, fundacion }) };
  return estado3d.estado;
}

/** Monta la vista 3D del modo mundo en `lienzo` cuando están el mapa y el relieve (sin relieve, con el raster de 4 u del artefacto). `null` si
 * no se puede (sin WebGL, o el mapa sin altura): lo dice en el lienzo. */
async function montarVista3D(lienzo: HTMLElement, alClicar: (punto: { x: number; y: number }) => void): Promise<VistaMundo3D | null> {
  const p0 = estadoCliente.proyeccionUltima;
  if (!p0) return null;
  const avisar = (texto: string) => { lienzo.innerHTML = `<p class="mapa-cargando">${escaparHtml(texto)}</p>`; };
  try {
    const [mapa, relieve, radios] = await Promise.all([sincronizarMapa(p0.mapaId), obtenerRelieve().catch((e: unknown) => { console.warn('Sin el relieve: el mundo se pinta con el raster de 4 u del artefacto.', e); return null; }), radiosDeVisionDelServidor()]);
    radiosDeVision = radios;
    const fuente = relieve ? fuenteDesdeRelieve(relieve) : fuenteDesdeMapa(mapa);
    aguaDelRelieve = relieve ? (x, y) => relieve.aguaEn(x, y) : undefined;
    if (!fuente) { avisar('Este mundo no trae relieve: no se puede pintar en 3D.'); return null; }
    if (!lienzo.isConnected) return null;
    lienzo.querySelector('.mapa-cargando')?.remove();
    const vista = new VistaMundo3D(lienzo, {
      fuente,
      mapa,
      estado: estadoDeLaVista3D,
      alClicar: (punto) => alClicar(punto),
      alCambiarEscala: fijarEscalaDeAgarre,
      sinNiebla: import.meta.env.DEV && new URLSearchParams(location.search).has('sinNiebla'),
    });
    if (import.meta.env.DEV) Object.assign(window, { __vista3d: vista }); // para mirarla desde la consola o un navegador de pruebas
    return vista;
  } catch (e) {
    console.error(e);
    avisar('No se pudo pintar el mundo en 3D: tu navegador necesita WebGL.');
    return null;
  }
}

async function fundarAqui(): Promise<string | null> {
  try {
    const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, 'fundar', { calleMayor: calleElegida.eje });
    if (!respuesta.resultado.ok) {
      // El motor dice el porqué en el código (agua, campamento o plaza demasiado cerca…); el detalle solo trae las coordenadas.
      const codigo = respuesta.resultado.codigoError ?? '';
      const explicado = explicarError(codigo);
      return explicado !== codigo ? explicado : respuesta.resultado.detalleError ?? (codigo || 'No se pudo fundar aquí.');
    }
    await refrescarDatosJuego(); // fundar te deja DENTRO: el router lleva a la pantalla Asentamiento
    // Con fundadores que residen en una plaza, la fundación espera a que decidan si se mudan (motor 0.99): la ventana enseña la espera.
    const p = estadoCliente.proyeccionUltima;
    if (!p || !miColumna(p)?.fundacionPendienteHasta) panelMapaAbierto = null;
    renderPanelRiel();
    return null;
  } catch (err) {
    return mensajeError(err);
  }
}

/** Abre una ventana del mundo por su lengüeta, o la cierra si ya estaba abierta por ella (sin `lengua`, por cualquiera). */
function abrirPanelRiel(panel: PanelMundo, lengua?: number): void {
  panelMapaAbierto = panelMapaAbierto === panel && (lengua ?? lenguaMundo) === lenguaMundo ? null : panel;
  lenguaMundo = lengua ?? 0;
  // en un hueco pequeño la ventana y la ficha se taparían
  if (panelMapaAbierto && seleccionMapa) { seleccionMapa = null; renderSeleccionMapa(); }
  renderPanelRiel(); // la vista 3D lee la vista previa de fundar en cada fotograma
}

// --- TU MEDALLÓN (en todas las pantallas del juego): abre Tu base por el héroe ----------------------

const htmlMedallon = (): string => {
  const p = estadoCliente.proyeccionUltima;
  return `<button class="mapa-avatar" type="button" aria-label="Tu héroe">${dibujo('casco', faccionColor(p?.faccionId ?? '', p?.facciones ?? []))}<i>${p?.heroe.nivel ?? ''}</i></button><div class="mapa-efectos"></div>`;
};
const abrirHeroe = (): void => { elegirPestanaBase('heroe'); alternarBase(true); };
const abrirEfectos = (): void => { abrirHeroe(); document.querySelector('.bp-afe')?.scrollIntoView({ block: 'center' }); };
const cablearMedallon = (contenedor: HTMLElement): void => {
  contenedor.querySelector('.mapa-avatar')?.addEventListener('click', abrirHeroe);
  contenedor.querySelector('.mapa-efectos')?.addEventListener('click', abrirEfectos);
};

/** La rejilla de movimiento del servidor sobre el 3D (Tu base › Ajustes); se recuerda en este navegador. */
let rejillaVisible = (() => { try { return localStorage.getItem('bronzeage.rejilla') === '1'; } catch { return false; } })();
let navegacion3d: Navegacion | null = null;
/** La vista 3D montada ahora, si la hay (para la rejilla). */
let vista3dActiva: VistaMundo3D | null = null;

/** Entra o sale de la pantalla completa del navegador (Tu base › Ajustes). */
async function alternarPantallaCompleta(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { /* el navegador la puede negar (sin gesto, iframe): no pasa nada */ }
}

// la palanca sigue al estado real (también al salir con Esc)
document.addEventListener('fullscreenchange', () => { if (panelJugador === 'base') renderPanelJugador(); });

function alternarRejilla(): void {
  rejillaVisible = !rejillaVisible;
  try { localStorage.setItem('bronzeage.rejilla', rejillaVisible ? '1' : ''); } catch { /* sin almacenamiento: vale para esta sesión */ }
  aplicarRejilla();
}

function aplicarRejilla(): void {
  if (!vista3dActiva) return;
  if (rejillaVisible && !navegacion3d) {
    const grafo = grafoDeNavegacion();
    navegacion3d = grafo ? navegacionDesdeGrafo(grafo) : null;
  }
  vista3dActiva.fijarRejilla(navegacion3d, rejillaVisible);
}

// --- BARRA SUPERIOR DEL JUGADOR (héroe, escuadras, Facción) Y VISTA DE MAPA DESDE DENTRO ---------------

/** El menú del jugador abierto (la barra es la misma en el mapa, el campamento y el asentamiento). Se cierra al cambiar de pantalla. */
let panelJugador: PanelJugador | null = null;
/** La pestaña abierta de la ventana Compañía (grupo, amigos, bloqueados). */
/** ¿Está abierto el mapa «desde dentro» (botón Mapa de la barra) sobre el campamento o el asentamiento? */
let vistaMapaAbierta = false;
let controlVistaMapa: ControlMapa | null = null;
/** Lo que se elige tocando el mapa grande (el sitio de una aldea o de una atalaya). Se olvida al cerrarlo. */
let eleccionEnMapa: Eleccion | null = null;
selectorDePunto.abrir = (e) => { eleccionEnMapa = e; alternarVistaMapa(true, e.ver[0]?.[0]); };
selectorDePunto.repintar = () => { pintarCartaDeEleccion(); repintarMapa(); };

/** Pinta el botón activo de la barra y el panel abierto (`.jugador-panel`). Se llama al montar y en cada refresco; si nada cambió no toca el
 * DOM, o el sondeo de 3 s se llevaría lo que se está escribiendo. */
function renderPanelJugador(forzar = false): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  const barra = document.querySelector<HTMLElement>('.jugador-barra');
  const panel = document.querySelector<HTMLElement>('.jugador-panel');
  if (!barra || !panel || !proyeccion) return;
  actualizarCapaSocial(proyeccion, { ejecutar: ejecutarYRefrescar, verCompanero: (id) => { elegirEnCompania(id); panelJugador = 'compania'; renderPanelJugador(true); } });
  barra.querySelectorAll<HTMLButtonElement>('[data-panel-jugador]').forEach((boton) => {
    boton.classList.toggle('activo', boton.dataset.panelJugador === panelJugador);
  });
  barra.querySelector('[data-ver-mapa]')?.classList.toggle('activo', vistaMapaAbierta);
  pintarAlertas(barra, proyeccion);
  document.querySelectorAll('.mapa-avatar i').forEach((nivel) => { nivel.textContent = String(proyeccion.heroe.nivel); });
  if (panelJugador === null) { panel.hidden = true; vaciar(panel); return; }
  panel.hidden = false;
  if (forzar) invalidar(panel);
  if (panelJugador === 'compania') {
    const social = datosSociales();
    if (!social) return;
    const datos = { proyeccion, social, conectados: amigosEnElMundo() }, cerrar = (): void => { panelJugador = null; renderPanelJugador(true); };
    panel.style.setProperty('--faccion', faccionColor(proyeccion.faccionId ?? '', proyeccion.facciones));
    pintar(panel, htmlCompania(datos), () => cablearCompania({ ...datos, cuerpo: panel, ejecutar: ejecutarYRefrescar, repintar: () => renderPanelJugador(true), cerrar, susurrar: (id, nombre) => { cerrar(); susurrarA(id, nombre); } }), ambitoCompania());
    return;
  }
  if (panelJugador === 'avisos') {
    const cerrar = (): void => { panelJugador = null; renderPanelJugador(true); };
    const contexto: ContextoAvisos = {
      proyeccion, cuerpo: panel, repintar: () => renderPanelJugador(), cerrar, verEnMapa: (punto) => { cerrar(); alternarVistaMapa(true, punto); }, verMision: abrirMision,
      verPropuestas: () => { elegirEnFaccion('diplomacia'); panelJugador = 'faccion'; renderPanelJugador(true); }, verMedallas: abrirEfectos,
    };
    panel.style.setProperty('--faccion', faccionColor(proyeccion.faccionId ?? '', proyeccion.facciones));
    pintar(panel, htmlAvisos(proyeccion), () => cablearAvisos(contexto), ambitoAvisos());
    return;
  }
  if (panelJugador === 'base') {
    const cerrar = (): void => alternarBase(false), repintar = (): void => renderPanelJugador();
    const contexto: ContextoBase = {
      proyeccion, cuerpo: panel, ejecutar: ejecutarYRefrescar, repintar, cerrar, irA: irDesdeLaBase, abrirInforme: abrirAvisos,
      abrirFaccion: (x) => { elegirEnFaccion(x); panelJugador = 'faccion'; renderPanelJugador(true); },
      abrirCronica: () => abrirAvisos('mundo'),
      verEnMapa: (punto) => { cerrar(); alternarVistaMapa(true, punto); },
      ajustes: [
        { nombre: 'Pantalla completa', encendido: Boolean(document.fullscreenElement), hacer: () => void alternarPantallaCompleta() },
        { nombre: 'Rejilla de movimiento', encendido: rejillaVisible, hacer: () => { alternarRejilla(); repintar(); } },
        { nombre: `Hasta dónde se ve el mundo: ${nombreDeDistancia().toLowerCase()}`, hacer: () => { pasarDeDistancia(); aplicarCapas(); repintar(); } },
        { nombre: 'Volver a cargar', hacer: () => void refrescarDatosJuego() },
        { nombre: 'Cambiar de partida', hacer: () => void volverALasPartidas() },
      ],
      cerrarSesion: () => void cerrarSesionYVolverALogin(),
    };
    panel.style.setProperty('--faccion', faccionColor(proyeccion.faccionId ?? '', proyeccion.facciones));
    pintar(panel, htmlBasePersonal(contexto), () => cablearBasePersonal(contexto), ambitoBase());
    return;
  }
  if (panelJugador === 'faccion') {
    const cerrar = (): void => { panelJugador = null; renderPanelJugador(true); }, repintar = (): void => renderPanelJugador();
    const contexto: ContextoFaccion = { proyeccion, cuerpo: panel, ejecutar: ejecutarYRefrescar, repintar, cerrar, verEnMapa: (punto) => { cerrar(); alternarVistaMapa(true, punto); }, ...elTablonYElMapa('faccion') };
    panel.style.setProperty('--faccion', faccionColor(proyeccion.faccionId ?? '', proyeccion.facciones));
    pintar(panel, htmlFaccion(proyeccion, repintar), () => cablearFaccion(contexto), ambitoFaccion(proyeccion));
    return;
  }
  if (panelJugador === 'misiones') {
    const contexto: ContextoMisiones = {
      proyeccion, cuerpo: panel, ejecutar: ejecutarYRefrescar, repintar: () => renderPanelJugador(), cerrar: () => { panelJugador = null; renderPanelJugador(true); },
      abrirTablonDeFaccion: () => { elegirEnFaccion('tablon'); panelJugador = 'faccion'; renderPanelJugador(true); }, hacer: hacerPasoDeGuia, ...elTablonYElMapa('misiones'),
    };
    panel.style.setProperty('--faccion', faccionColor(proyeccion.faccionId ?? '', proyeccion.facciones));
    pintar(panel, htmlMisiones(proyeccion), () => cablearVentanaMisiones(contexto), ambitoMisiones());
    return;
  }
}

/** Del tablón al mapa: ver lo que pide un encargo, o elegirlo allí y volver a la ventana. */
const elTablonYElMapa = (ventana: 'misiones' | 'faccion'): Pick<ContextoTablon, 'verCosa' | 'buscarEnMapa'> => {
  const pon = (cual: PanelJugador | null): void => { panelJugador = cual; renderPanelJugador(true); };
  return {
    verCosa: (sel, donde) => { pon(null); seleccionMapa = sel; alternarVistaMapa(true, donde); },
    buscarEnMapa: (e) => { pon(null); e.alCerrar = () => pon(ventana); selectorDePunto.abrir(e); },
  };
};
/** Del mapa al tablón, con el encargo empezado. */
function pedirEnElTablon({ d, tipo, id }: Ayuda): void {
  const p = estadoCliente.proyeccionUltima;
  if (!p) return;
  mandosDelMapa.cerrar();
  if (d.tipo === 'faccion') elegirEnFaccion('tablon'); else irAlTablon();
  pedirAyuda(p, d, tipo, id);
  panelJugador = d.tipo === 'faccion' ? 'faccion' : 'misiones';
  renderPanelJugador(true);
}

/** Los indicadores de peligro de la barra: quién te persigue ahora (`teSigue` de los ejércitos avistados) y los avisos sin leer (rojo si alguno es un ataque). */
function pintarAlertas(barra: HTMLElement, p: ProyeccionJugador): void {
  pintarEfectos();
  // se entra en una Facción, o se sale, sin cambiar de pantalla: su escudo y su color
  if (barra.dataset.casa !== (p.faccionId ?? '')) {
    barra.dataset.casa = p.faccionId ?? '';
    barra.querySelector('[data-panel-jugador="faccion"] > svg')!.outerHTML = estandarte('faccion', p);
    barra.closest<HTMLElement>('.hud-barro')!.style.setProperty('--faccion', colorMio(p));
  }
  const misiones = barra.querySelector<HTMLElement>('.misiones-badge');
  if (misiones) {
    const n = misionesPorReclamar(p);
    misiones.hidden = n === 0;
    misiones.textContent = String(n);
  }
  const pendientes = barra.querySelector<HTMLElement>('.compania-badge');
  const social = datosSociales();
  if (pendientes) {
    const n = social ? pendientesDeCompania(social) : 0;
    pendientes.hidden = n === 0;
    pendientes.textContent = String(n);
  }
  const badge = barra.querySelector<HTMLElement>('.jugador-badge:not(.misiones-badge):not(.compania-badge)');
  if (badge) {
    const n = avisosNoLeidos();
    badge.hidden = n === 0;
    badge.textContent = String(n);
    badge.classList.toggle('peligro', hayPeligroSinLeer());
  }
}

/** Abre Avisos por un informe, por la Crónica o por lo tuyo. */
function abrirAvisos(que?: Parameters<typeof elegirEnAvisos>[0]): void {
  elegirEnAvisos(que);
  panelJugador = 'avisos';
  renderPanelJugador(true);
}

/** Desde el rollo: abre Misiones en esa misión. */
function abrirMision(clave: string): void {
  const p = estadoCliente.proyeccionUltima;
  if (!p) return;
  elegirMision(p, clave);
  panelJugador = 'misiones';
  renderPanelJugador(true);
}

function cablearBarraJugador(contenedor: HTMLElement): void {
  contenedor.querySelectorAll<HTMLButtonElement>('[data-panel-jugador]').forEach((boton) => {
    boton.addEventListener('click', () => {
      const id = boton.dataset.panelJugador as PanelJugador;
      panelJugador = panelJugador === id ? null : id;
      renderPanelJugador(true);
    });
  });
  contenedor.querySelector('[data-ver-mapa]')?.addEventListener('click', () => alternarVistaMapa());
}

/** Lleva de Tu base a esa ventana del sitio donde estás, o `null` si aquí no la hay. Donde no caben las dos, la base se cierra. */
function irDesdeLaBase(v: VentanaPlaza, parte?: string): (() => void) | null {
  const p = estadoCliente.proyeccionUltima, a = p?.asentamientos[0], c = p && campamentoActual(p);
  const abrir = p && a && pantallaMontada === 'asentamiento' && ventanaDisponible(v, p, a) && ventanaUsable(v, a) ? () => irAVentana(v, parte)
    : p && c && ventanasDeCampamento(p, c).some(([id]) => id === v) ? () => abrirVentanaInterior(v, parte) : null;
  return abrir && (() => { if (window.innerWidth < 1100) alternarBase(false); abrir(); });
}

/** Abre Tu base por esa escuadra. */
function verTropa(id: string): void {
  elegirPestanaBase('tropas');
  elegirEscuadra(id);
  alternarBase(true);
}

/** Abre o cierra Tu base (tecla B, el estandarte «Base» y, por el héroe, tu medallón). */
function alternarBase(abrir = panelJugador !== 'base'): void {
  if (!document.querySelector('.jugador-barra')) return;
  panelJugador = abrir ? 'base' : null;
  renderPanelJugador(true);
}
// B abre o cierra la Base, M el mapa y Esc los cierra; nunca mientras se escribe ni con un diálogo encima.
document.addEventListener('keydown', (ev) => {
  const t = ev.target as HTMLElement | null;
  if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
  if (ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('.dialogo-velo')) return;
  if ((ev.key === 'b' || ev.key === 'B') && !ev.repeat) { ev.preventDefault(); alternarBase(); }
  else if ((ev.key === 'm' || ev.key === 'M') && !ev.repeat) { ev.preventDefault(); alternarVistaMapa(); }
  else if (ev.key === 'Escape' && panelJugador === 'base' && !document.querySelector('.ta-ficha:not([hidden])')) { ev.stopImmediatePropagation(); alternarBase(false); }
  // con una ventana de la puerta abierta, Esc la cierra
  else if (ev.key === 'Escape' && ventanaPuertaAbierta() && !vistaMapaAbierta && panelJugador === null) { ev.stopImmediatePropagation(); cerrarVentanaPuerta(); renderSeleccionMapa(); }
  // con el modo mapa abierto (y nada encima), Esc lo cierra como la ✕ de su esquina
  else if (ev.key === 'Escape' && vistaMapaAbierta && panelJugador === null && !document.querySelector('.eleccion-clic')) { ev.stopImmediatePropagation(); if (eleccionEnMapa || !cerrarPanelDelMapa(seleccionMapa, mandosDelMapa)) alternarVistaMapa(false); }
}, true);

/** Dónde está el héroe en el mundo, para centrar el mapa: su columna, o el campamento o la plaza donde está. */
function posicionDelHeroe(p: ProyeccionJugador): { x: number; y: number } | null {
  return miColumna(p)?.posicionActual ?? cercoActual(p)?.posicion ?? campamentoActual(p)?.posicion ?? p.asentamientos[0]?.posicion ?? null;
}

/** Lo que se mira del mapa ahora (2026-12-07, recorte de tráfico): con el modo mapa abierto, lo que enseña su cámara; en el mundo 3D, lo que
 * se carga alrededor del héroe (más allá no se construye nada); dentro de una plaza, un campamento, un pueblo o una avanzada, nada: el mapa
 * está cerrado y el servidor solo manda lo que hay a 100 u del héroe. */
function zonaQueSeMira(p: ProyeccionJugador): Zona | null {
  const camara = vistaMapaAbierta ? controlVistaMapa?.zonaVisible() : null;
  if (camara) return camara;
  const heroe = pantallaMontada === 'mapa' ? posicionDelHeroe(p) : null;
  return heroe && alrededor(heroe, distanciaDeCarga());
}

/** Pide al servidor lo que se mira (`mirarMapa`). Al volver de la pausa, la promesa de que ya llegó lo que cambió entretanto. */
function seguirLoQueSeMira(): Promise<void> | null {
  const p = estadoCliente.proyeccionUltima;
  return mirarMapa(p ? zonaQueSeMira(p) : null);
}

/** El modo mapa se abrió desde dentro (con el mapa en pausa) y su pantalla de carga espera a lo que cambió mientras estaba cerrado. */
let cargaDelMapa = false;

/** Abre o cierra el mapa grande (botón Mapa de la barra, en cualquier pantalla). Un clic sobre algo lo elige y saca su carta, con lo que se puede
 * mandar desde ahí; en el suelo, lo suelta. Se abre centrado en el héroe, o en `centro` («Ver en el mapa»). */
function alternarVistaMapa(abrir: boolean = !vistaMapaAbierta, centro?: { x: number; y: number }): void {
  const pantalla = document.querySelector<HTMLElement>('.asent-screen') ?? document.querySelector<HTMLElement>('.mapa-screen:not(.mapa-interior)');
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!pantalla || !proyeccion) return;
  vistaMapaAbierta = abrir;
  controlVistaMapa?.destruir();
  controlVistaMapa = null;
  pantalla.querySelector('.mapa-interior')?.remove();
  // Desde dentro el mapa estaba en pausa: la pantalla de carga tapa lo visto la última vez hasta que llega lo de ahora (sin saltos).
  cargaDelMapa = abrir && pantallaMontada !== 'mapa';
  if (cargaDelMapa) cargar('mundo', 'Abriendo el mapa');
  if (abrir) {
    cerrarChat();
    pantalla.insertAdjacentHTML('beforeend', `<div class="mapa-screen mapa-interior">
      <div class="mapa-lienzo"><canvas id="mapa-interior"></canvas></div>
      ${eleccionEnMapa ? `<div class="mapa-eleccion" role="status">${dibujoA(eleccionEnMapa.dibujo, 48)}<span><b>${escaparHtml(eleccionEnMapa.pregunta)}</b>${escaparHtml(eleccionEnMapa.pista)}</span>${eleccionEnMapa.sugerido ? SUGERIR : ''}<button type="button" class="losa-x" data-mg-cerrar aria-label="Dejarlo">✕</button></div><aside class="eleccion-carta losa vp" hidden></aside>` : htmlMapaGrande(enModoMundo ? 'Volver al mundo' : 'Volver dentro')}
    </div>`);
    const interior = pantalla.querySelector<HTMLElement>('.mapa-interior')!;
    abrirPaneles();
    cablearMapaGrande(interior, mandosDelMapa);
    // lo que abre algo del mundo de debajo cierra el mapa y sigue allí, con su carta
    interior.addEventListener('click', (ev) => { if ((ev.target as Element).closest('[data-puerta-ventana], [data-puerta="cercar"], [data-puerta="caravanas"]')) { alternarVistaMapa(false); renderSeleccionMapa(); } }, true);
    interior.querySelector('.eleccion-carta')?.addEventListener('click', tocarCartaDeEleccion);
    interior.addEventListener('click', (ev) => { if ((ev.target as Element).closest('[data-eleccion="sugerir"]')) sugerirSitio(interior); });
    const alClicar = (evento: PointerEvent): void => {
      const eleccion = eleccionEnMapa;
      if (!controlVistaMapa) return;
      if (!eleccion) {
        const p = estadoCliente.proyeccionUltima;
        if (!p) return;
        // con la lista de qué hay bajo el clic abierta, otro clic en el mapa solo la cierra
        if (eleccionClicAbierta()) { cerrarEleccionClic(); return; }
        resolverClic(p, bajoElPunto(controlVistaMapa.aMundo(evento)).map((seleccion) => ({ seleccion })), (bajo) => mandosDelMapa.elegir(bajo.seleccion), () => tocarElSuelo(seleccionMapa, mandosDelMapa));
        return;
      }
      eleccion.punto = controlVistaMapa.aMundo(evento);
      eleccion.rechazo = undefined;
      selectorDePunto.repintar();
      // donde la carta tapa el mapa, el sitio se lleva a lo que queda libre
      if (!ancha()) controlVistaMapa.encuadrar([eleccion.punto], margenesDelMapa(interior), 0);
    };
    const lienzo = interior.querySelector<HTMLElement>('.mapa-lienzo')!, control = instalarZoomPan(interior, lienzo, { alCambiar: repintarMapa, alClicar });
    controlVistaMapa = control;
    void radioDeVision().then((r) => control.fijarRadioVision(r));
    if (!eleccionEnMapa) cablearLetrero(interior, lienzo, () => estadoCliente.proyeccionUltima, control.aMundo);
    renderSeleccionMapa();
    void pintarVistaMapa(centro ?? true);
  } else {
    // De vuelta al modo mundo: la vista 3D vuelve a pintar sola, y a poner la escala de agarre de sus clics.
    const eleccion = eleccionEnMapa;
    eleccionEnMapa = null;
    cerrarEleccionClic();
    seguirLoQueSeMira();
    eleccion?.alCerrar?.();
  }
  renderPanelJugador();
}

const repintarMapa = (): void => void pintarVistaMapa();
/** Las rutas de la Facción, para quien tiene cargo. */
const rutasDelMapa = (p: ProyeccionJugador): Ruta[] => (tieneCargo(p) ? rutasDe(p, () => { renderSeleccionMapa(); repintarMapa(); }) : []);

/** Los paneles del mapa grande, con lo de ahora. */
function renderPanelesDelMapa(): void {
  const interior = document.querySelector<HTMLElement>('.mapa-interior:has(.mg-tablilla)'), p = estadoCliente.proyeccionUltima, carta = interior?.querySelector<HTMLElement>('.mu-carta');
  if (interior && carta && p) pintarPaneles(interior, p, carta.hidden ? null : carta.querySelector('h2')!.textContent, cultivosDeLasCapas(), rutasDelMapa(p));
}

const mandosDelMapa: MandosDelMapa = {
  elegir: (sel, llevar = false) => {
    seleccionMapa = sel;
    renderSeleccionMapa();
    const p = proyeccionAlInstante() ?? estadoCliente.proyeccionUltima, interior = document.querySelector<HTMLElement>('.mapa-interior'), sitio = llevar && sel && p ? sitioDe(p, sel, rutasDelMapa(p)) : [];
    if (sitio.length && interior) controlVistaMapa?.encuadrar(sitio, margenesDelMapa(interior), ESCALA_DEL_MAPA);
    repintarMapa();
  },
  alCambiar: () => { renderPanelesDelMapa(); repintarMapa(); },
  zoom: (direccion) => controlVistaMapa?.zoomHacia(direccion),
  cerrar: () => { seleccionMapa = null; alternarVistaMapa(false); renderSeleccionMapa(); },
  ver: (punto) => { const interior = document.querySelector<HTMLElement>('.mapa-interior'); if (interior) controlVistaMapa?.encuadrar([punto], margenesDelMapa(interior), ESCALA_DEL_MAPA); },
};

/** La carta del sitio tocado. */
function pintarCartaDeEleccion(): void {
  const carta = document.querySelector<HTMLElement>('.eleccion-carta'), e = eleccionEnMapa;
  if (!carta || !e) return;
  carta.hidden = !e.punto;
  if (e.punto) pintar(carta, e.carta(e.punto));
  const nada = !e.sugerido?.();
  document.querySelectorAll<HTMLButtonElement>('[data-eleccion="sugerir"]').forEach((b) => { b.hidden = nada; });
}
/** Pone la elección en el sitio que sugiere y lo centra en lo que la carta deja libre. */
function sugerirSitio(interior: HTMLElement): void {
  const e = eleccionEnMapa, q = e?.sugerido?.();
  if (!e || !q) return;
  e.punto = { x: q.x, y: q.y };
  e.rechazo = undefined;
  selectorDePunto.repintar();
  controlVistaMapa?.encuadrar([e.punto], margenesDelMapa(interior), 0);
}
/** Marcar el sitio, elegir otro o lo que la carta tenga de suyo. Si el motor lo rechaza, la carta dice por qué. */
function tocarCartaDeEleccion(ev: Event): void {
  const b = (ev.target as Element).closest<HTMLButtonElement>('[data-eleccion]'), e = eleccionEnMapa, que = b?.dataset.eleccion;
  if (!b || !e?.punto || !que) return;
  if (que === 'marcar') {
    const { punto } = e;
    b.disabled = true;
    void e.mandar(punto).then((rechazo) => {
      if (eleccionEnMapa !== e) return;
      if (!rechazo) { alternarVistaMapa(false); return; }
      if (e.punto !== punto) return;
      e.rechazo = rechazo;
      selectorDePunto.repintar();
    });
    return;
  }
  if (que === 'otro') e.punto = undefined; else e.tocar?.(que);
  selectorDePunto.repintar();
}

/** Los cultivos con capa de fertilidad en la lista: los que tu Facción ya desbloqueó (0.192.0, Víctor 2026-11-10). */
const cultivosDeLasCapas = (): Cultivo[] => cultivosDesbloqueados(estadoCliente.proyeccionUltima);

/** Lo puesto en «Vista»: los nombres de los nodos, la fertilidad y la distancia de carga del mundo en 3D. */
function aplicarCapas(): void {
  const c = capasDelMapa(), cultivo = cultivoVisible(cultivosDeLasCapas());
  vista3dActiva?.fijarNombresDeNodos(c.nombresDeNodos);
  vista3dActiva?.fijarFertilidad(c.fertilidad, reglasDeAldea().fertilidadMinima, cultivo);
  vista3dActiva?.fijarDistanciaDeCarga(distanciaDeCarga());
  if (panelMapaAbierto === 'vista') renderPanelRiel();
}

/** Da al lienzo del mapa la proporción del mundo (el del motor no es cuadrado); cambiar el alto borra el lienzo, así que solo si hace falta. */
function ajustarLienzo(canvas: HTMLCanvasElement, ancho: number, alto: number): void {
  const h = Math.round((canvas.width * alto) / ancho);
  if (canvas.height !== h) canvas.height = h;
}

/** Eligiendo un sitio, solo lo que ayuda a elegirlo. */
const CAPAS_AL_ELEGIR: ReadonlySet<string> = new Set(['territorios', 'pueblos', 'avanzadas', 'bandidos', 'otros']);

/** A cuántos píxeles por unidad se abre el mapa y se acerca a lo que se busca en él. */
const ESCALA_DEL_MAPA = 3;

/** Un pintado del modo mapa pedido para el próximo fotograma: arrastrar o hacer zoom pide muchos por fotograma y basta con uno. */
let pintadoMapaPedido = false;

/** Pinta el terreno y lo que se ve en el modo mapa; `centrar` (solo al abrirlo) lo lleva al héroe, o al punto dado. Sin `centrar`, a lo
 * sumo uno por fotograma. */
function pintarVistaMapa(centrar: boolean | { x: number; y: number } = false): Promise<void> {
  if (centrar !== false) return pintarVistaMapaYa(centrar);
  if (!pintadoMapaPedido) {
    pintadoMapaPedido = true;
    requestAnimationFrame(() => { pintadoMapaPedido = false; void pintarVistaMapaYa(false); });
  }
  return Promise.resolve();
}

async function pintarVistaMapaYa(centrar: boolean | { x: number; y: number }): Promise<void> {
  const p = proyeccionAlInstante() ?? estadoCliente.proyeccionUltima;
  const canvas = document.querySelector<HTMLCanvasElement>('#mapa-interior');
  const ctx = canvas?.getContext('2d');
  if (!p || !canvas || !ctx) return;
  const mapa = await sincronizarMapa(p.mapaId);
  if (document.querySelector('#mapa-interior') !== canvas) return; // se cerró mientras llegaba el mapa
  const donde = typeof centrar === 'object' ? centrar : centrar ? posicionDelHeroe(p) : null;
  const interior = canvas.closest<HTMLElement>('.mapa-interior')!;
  // eligiendo un sitio, toda la tierra donde cabe
  if (donde) controlVistaMapa?.encuadrar([donde, ...(eleccionEnMapa?.ver ?? []).flat()], margenesDelMapa(interior), ESCALA_DEL_MAPA);
  controlVistaMapa?.fijarMundo(mapa.config.ancho, mapa.config.alto);
  if (!controlVistaMapa) return;
  const alDia = seguirLoQueSeMira();
  if (cargaDelMapa && controlVistaMapa.zonaVisible()) {
    cargaDelMapa = false;
    void (alDia ?? Promise.resolve()).then(cerrarCarga);
  }
  const escala = controlVistaMapa.transformar(ctx), cultivo = cultivoPuesto(cultivosDeLasCapas());
  const eleccion = eleccionEnMapa, fundar = eleccion ? null : sueloDeFundar(), puestas = capasPuestas(tieneCargo(p)), { fertilidadMinima: minima } = reglasDeAldea();
  const rival = seleccionMapa?.tipo === 'obraMapa' ? p.obrasDeMapa?.find((o) => o.id === seleccionMapa!.id) : seleccionMapa?.tipo === 'avanzadaMapa' ? obraSobre(p, seleccionMapa.id) : undefined, peligra = tierraEnPeligro(p, rival, repintarMapa);
  const falta = dibujarMapa(ctx, mapa, p, escala, { capas: eleccion ? eleccion.capas ?? CAPAS_AL_ELEGIR : fundar ? new Set([...puestas, 'nodos']) : puestas, cultivo: eleccion ? undefined : cultivo, minima, rutas: rutasDelMapa(p), elegida: seleccionMapa, alLlegar: repintarMapa, enElSuelo: () => { eleccion?.suelo(ctx, escala); if (fundar) pintarSueloDeFundar(ctx, mapa, p.exploracion, minima, fundar, escala); if (peligra) enElMundo(ctx, escala, () => rayado(ctx, caminoDe(peligra.antes, peligra.despues), [], escala, rival!.posicion, '#d9402cb0')); } });
  if (falta) repintarMapa();
  eleccion?.encima(ctx, escala);
  if (fundar) letreroEnElMapa(ctx, fundar.sitio.motivo ? 'Aquí no' : 'Aquí sí', arribaDe(fundar.tierra) ?? fundar.centro, escala, fundar.sitio.motivo ? '#a8321ff2' : '#2f6f2af2', '#fff');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** El blasón de tu columna, la barra, la cinta de «sin víveres», la repisa y el minimapa del mundo. */
function renderHudMundo(p: ProyeccionJugador): void {
  const pantalla = document.querySelector<HTMLElement>('.mundo-screen');
  if (!pantalla) return;
  const pieza = (selector: string): HTMLElement => pantalla.querySelector<HTMLElement>(selector)!;
  const columna = miColumna(p), porHeroe = capacidadDeViveres(() => renderHudMundo(p)), cerco = cercoActual(p), reglas = cerco && reglasCerco(() => renderHudMundo(p));
  pintar(pieza('.pz-blason'), cerco ? htmlBlasonCerco(p, cerco) : htmlBlasonMundo(p, columna, queHaces(p, columna, destinoMarcha)));
  const barra = pieza('.pz-barra'), cinta = pieza('.asent-ocupacion'), sinViveres = cerco ? htmlHambreEnElCerco(p, cerco) : columna ? htmlSinViveres(p, columna, porHeroe) : '';
  const htmlBarra = cerco ? (reglas ? htmlBarraCerco(p, cerco, reglas) : '') : columna ? htmlBarraMundo(p, columna, porHeroe) : '';
  barra.hidden = !htmlBarra;
  if (htmlBarra) pintar(barra, htmlBarra);
  cinta.hidden = !sinViveres;
  pintar(cinta, sinViveres);
  pintar(pieza('.pz-riel'), cerco ? htmlRepisaCerco(p, cerco, panelMapaAbierto) : htmlRepisaMundo(p, columna, panelMapaAbierto, Boolean(alPieDe(p))));
  pieza('.pz-salir').hidden = !cerco;
  pieza('.mapa-lienzo').classList.toggle('no-marcha', Boolean(cerco || impideMarchar(p, columna)));
  const mapa = estadoCliente.mapaCache?.mapa, donde = posicionDelHeroe(p);
  if (mapa && donde) pintarMinimapa(pantalla.querySelector<HTMLCanvasElement>('.asent-minimapa canvas')!, mapa, p, donde);
}

/** El campamento de cerco del último pintado, y si tenía asalto: al entrar en uno se abre su ventana, al empezar el asalto la suya, y al salir se cierra. */
let cercoPintado = '';
/** La ciudad de la ventana «Cercar». */
let plazaACercar: string | undefined;

const contextoTablonDeCerco = (cuerpo: HTMLElement, proyeccion: ProyeccionJugador): ContextoTablon => ({
  proyeccion, cuerpo, ejecutar: ejecutarYRefrescar, repintar: renderPanelRiel, verCosa: (sel, donde) => { seleccionMapa = sel; alternarVistaMapa(true, donde); }, buscarEnMapa: (e) => selectorDePunto.abrir(e),
});

/** Las ventanas de un cerco: plantarlo y, dentro del campamento, las suyas. */
function pintarPanelDeCerco(panel: HTMLElement, p: ProyeccionJugador): void {
  const r = reglasCerco(renderPanelRiel), c = cercoActual(p), a = p.asentamientosAvistados.find((x) => x.id === plazaACercar);
  const html = !r ? '' : panelMapaAbierto === 'cercar' ? (a ? htmlPlantar(p, a, r) : '') : !c ? '' : panelMapaAbierto === 'gente' ? htmlGente(p, c) : panelMapaAbierto === 'almacen' ? htmlAlmacenDeCerco(p, c, r) : panelMapaAbierto === 'armas' ? htmlArmas(p, c, r) : panelMapaAbierto === 'asalto' ? htmlAsalto(p, c, r) : panelMapaAbierto === 'tablon' ? htmlTablonDeCerco(p, c) : htmlCerco(p, c, r);
  const tablon = c && panelMapaAbierto === 'tablon' ? tablonDeCerco(c) : undefined;
  pintar(panel, html, () => { cablearCerco(panel, p, ejecutarYRefrescar); if (tablon) { const x = contextoTablonDeCerco(panel, p); cablearPapeles(x); cablearTablon(x, tablon); } }, `${panelMapaAbierto ?? ''}${tablon ? ambitoDeTablon() : ''}`);
}

/** Pinta los paneles del mundo y la ventana abierta. Se llama al montar el Mapa y en cada refresco. */
function renderPanelRiel(): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  const panel = document.querySelector<HTMLElement>('aside.mu-ventana');
  if (!panel || !proyeccion) return;
  const columna = miColumna(proyeccion);
  // Llevando la Caravana de Fundación, el mapa enseña siempre dónde se puede fundar, siguiendo a la columna, y la ventana se abre sola la
  // primera vez (Víctor, 2026-11-22: «fundar sin adivinar»).
  const llevada = columna?.caravanaFundacionId;
  if (llevada && panelFundarAbiertoPor !== llevada) { panelFundarAbiertoPor = llevada; panelMapaAbierto = 'fundar'; lenguaMundo = 0; }
  const cerco = cercoActual(proyeccion);
  const enAsalto = cerco && asaltoDe(proyeccion, cerco), pintado = cerco ? `${cerco.id}:${Boolean(enAsalto)}` : '';
  if (pintado !== cercoPintado) panelMapaAbierto = !cerco ? null : enAsalto ? 'asalto' : 'cerco';
  cercoPintado = pintado;
  if (panelMapaAbierto === 'cercar') plazaACercar ??= alPieDe(proyeccion);
  else plazaACercar = undefined;
  const suyas: PanelMundo[] = cerco ? partesDelCampamento(proyeccion, cerco).map(([id]) => id) : ['columna', 'ejercito', 'fundar', 'vista', ...(proyeccion.asentamientosAvistados.some((a) => a.id === plazaACercar) ? ['cercar' as const] : [])];
  if (panelMapaAbierto && (!suyas.includes(panelMapaAbierto) || (!columna && panelMapaAbierto !== 'vista'))) panelMapaAbierto = null;
  estadoCliente.modoFundacionActivo = Boolean(columna) && (panelMapaAbierto === 'fundar' || Boolean(llevada));
  estadoCliente.posicionFundacion = estadoCliente.modoFundacionActivo && columna ? columna.posicionActual : null;
  renderHudMundo(proyeccion);

  const pantalla = panel.closest<HTMLElement>('.mundo-screen')!;
  pantalla.classList.toggle('con-ventana', panelMapaAbierto !== null);
  pantalla.classList.toggle('fundando', estadoCliente.modoFundacionActivo);
  panel.classList.toggle('mu-fundar', panelMapaAbierto === 'fundar');
  panel.hidden = panelMapaAbierto === null;
  if (panelMapaAbierto === null) vaciar(panel);
  else if (panelMapaAbierto === 'vista') pintar(panel, htmlVista(reglasDeAldea().fertilidadMinima, cultivosDeLasCapas()), () => cablearVista(panel, cultivosDeLasCapas(), aplicarCapas), 'vista');
  else if (cerco || panelMapaAbierto === 'cercar') pintarPanelDeCerco(panel, proyeccion);
  else if (!columna) return;
  else if (panelMapaAbierto === 'columna') {
    const almacen = almacenALaPuerta(proyeccion);
    pintar(panel, htmlColumna(proyeccion, lenguaMundo, almacen !== null), () => cablearColumna(panel, proyeccion, ejecutarYRefrescar, () => {
      if (!almacen) return;
      panelMapaAbierto = null;
      renderPanelRiel();
      seleccionMapa = almacen; // su ficha ofrece la ventana «Almacén» (`puertaDePlaza`, `puertaDeCampamento`)
      abrirVentanaPuerta(claveSeleccion(), 'almacen');
      renderSeleccionMapa();
    }), `columna${lenguaMundo}`);
  } else if (panelMapaAbierto === 'ejercito') pintar(panel, htmlPanelEjercito(proyeccion), () => cablearPanelEjercito(panel, proyeccion, ejecutarYRefrescar, avisoMapa), 'ejercito');
  else {
    const suelo = sueloDeFundar(), mapa = estadoCliente.mapaCache?.mapa;
    pintar(panel, htmlFundar(proyeccion, columna, lenguaMundo, suelo, mapa), () => cablearFundar(panel, proyeccion, columna, ejecutarYRefrescar, fundarAqui, renderPanelRiel), `fundar${lenguaMundo}`);
  }
}

/** Las órdenes sueltas del HUD del mundo (`data-mundo`). */
async function ordenDelMundo(orden: string): Promise<void> {
  const p = estadoCliente.proyeccionUltima, columna = p ? miColumna(p) : undefined;
  if (orden === 'heroe') { alternarBase(); return; }
  if (orden === 'mapa') { alternarVistaMapa(); return; }
  const cerco = p && cercoActual(p), reglas = reglasCerco();
  let mensaje: string | null = null;
  if (cerco) {
    if (orden === 'salir') mensaje = await ejecutarYRefrescar('salirDeCerco', { cercoId: cerco.id, heroeId: p.heroeId });
    else if (orden === 'levantar' && reglas) mensaje = await levantar(p, cerco, reglas, ejecutarYRefrescar);
  } else if (!p || !columna) return;
  else if (orden === 'llenar') mensaje = await ejecutarYRefrescar('pasarAViveres', { cantidad: viveresDe(p, columna, capacidadDeViveres()).pasan });
  else if (orden === 'forzada') mensaje = await ejecutarYRefrescar('marchaForzada', { ejercitoId: columna.id, activa: columna.marchaForzada !== true });
  else if (orden === 'base') {
    const vuelta = vueltaABase(p, columna);
    if (vuelta?.estado !== 'lista' || !(await confirmar('No podrás volver a usarlo en 24 h.', { titulo: `¿Volver ahora a ${vuelta.destino}?`, aceptar: 'Volver' }))) return;
    mensaje = await ejecutarYRefrescar('volverABase', { heroeId: p.heroeId });
  }
  if (mensaje) avisoMapa(mensaje);
}

/** Un clic en el HUD o en una ventana del mundo: se repintan con cada sondeo, así que se escucha en la pantalla. */
function clicEnElMundo(ev: Event): void {
  const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-panel], [data-mundo], [data-panel-cerrar], [data-lengua], [data-cerrar-ficha]');
  if (!b || b.getAttribute('aria-disabled') === 'true') return;
  if (b.dataset.panel) abrirPanelRiel(b.dataset.panel as PanelMundo, b.dataset.lengua === undefined ? undefined : Number(b.dataset.lengua));
  else if (b.dataset.mundo) void ordenDelMundo(b.dataset.mundo);
  else if (b.dataset.lengua !== undefined) { lenguaMundo = Number(b.dataset.lengua); renderPanelRiel(); }
  else if (b.dataset.cerrarFicha !== undefined) cerrarFicha();
  else { panelMapaAbierto = null; renderPanelRiel(); }
}

// Pantalla MAPA (`montarMapa`): el mundo alrededor del héroe a pantalla completa, en 3D (`montarVista3D`, docs/Mundo_3D.md), con movimiento
// por clic y la ficha de lo que tocas; el botón Mapa abre encima el modo mapa, en 2D.

function montarMapa(): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!proyeccion) { montar('cargando'); return; }
  estadoCliente.modoVista = 'mundo';
  // Vista guardada de ESTA partida (vistaMapaGuardada.ts). La selección se restaura tal cual y
  // `renderSeleccionMapa` la descarta sola si ya no existe en la proyección; restaurar no manda nada al servidor.
  const gameId = estadoCliente.gameIdActivo;
  const vista = leerVistaMapa(gameId);
  seleccionMapa = (vista?.seleccion as typeof seleccionMapa) ?? null;
  panelMapaAbierto = vista?.panel ?? null;
  lenguaMundo = 0;
  destinoMarcha = null;
  app.innerHTML = `<div class="mapa-screen mundo-screen hud-barro" style="--faccion:${colorMio(proyeccion)}">
    <div class="mapa-lienzo"><p class="mapa-cargando">Cargando el mundo…</p></div>
    ${htmlBarraJugador(proyeccion)}
    <div class="mu-izq"><div class="pz-blason"></div></div>
    <div class="pz-barra" hidden></div>
    <div class="asent-ocupacion" role="status" hidden></div>
    <aside class="losa mu-ventana" hidden></aside>
    <aside class="jugador-panel" hidden></aside>
    <aside class="losa mu-carta" hidden></aside>
    <section class="losa mu-ventana vp puerta-losa" role="dialog" aria-label="Puerta" hidden></section>
    <p class="mapa-aviso" role="status" hidden></p>
    <nav class="pz-riel" aria-label="Ventanas del mundo"></nav>
    <button type="button" class="pz-salir" data-mundo="salir" hidden>${dibujo('puerta')}<span>Salir</span></button>
    <button type="button" class="asent-minimapa" data-mundo="mapa" title="Abrir el mapa" aria-label="Abrir el mapa"><canvas width="344" height="344"></canvas></button>
    <div class="mapa-zoom-movil" role="group" aria-label="Zoom del mapa"><button type="button" data-zoom-mundo="in" aria-label="Acercar" title="Acercar">+</button><button type="button" data-zoom-mundo="out" aria-label="Alejar" title="Alejar">−</button></div>
    ${htmlMedallon()}
  </div>`;
  const contenedor = document.querySelector<HTMLElement>('.mundo-screen')!;
  contenedor.addEventListener('click', clicEnElMundo);
  // Zoom con botones (solo se ven en el móvil, donde no hay rueda): un paso hacia el de cerca o el alejado; el botón del tope se apaga.
  contenedor.querySelectorAll<HTMLButtonElement>('[data-zoom-mundo]').forEach((b) => b.addEventListener('click', () => {
    const zoom = vista3dActiva?.pasoDeZoom(b.dataset.zoomMundo === 'in' ? -1 : 1);
    if (!zoom) return;
    contenedor.querySelector<HTMLButtonElement>('[data-zoom-mundo="in"]')!.disabled = zoom === 'cerca';
    contenedor.querySelector<HTMLButtonElement>('[data-zoom-mundo="out"]')!.disabled = zoom === 'alejado';
  }));
  const lienzo = document.querySelector<HTMLElement>('.mapa-lienzo')!;
  // Un clic en el terreno (la vista 3D da el punto del mapa bajo el ratón y los centros de lo que tiene debajo): lo que hay se selecciona y la
  // columna marcha hacia ello; si son varias cosas, primero se elige una en la lista; en el suelo, se marcha allí. Con la lista abierta, un
  // clic en el mapa solo la cierra.
  const alClicar = (punto: { x: number; y: number }, _evento?: PointerEvent, centros?: { x: number; y: number }[]): void => {
    // lo que anda, donde está ahora (como lo pinta la vista): la última proyección lo tiene donde lo dejó el servidor, a veces minutos atrás
    const proy = proyeccionAlInstante() ?? estadoCliente.proyeccionUltima;
    if (!proy) return;
    if (eleccionClicAbierta()) { cerrarEleccionClic(); return; }
    const objetos = ordenarDelClic((centros?.length ? centros : [punto]).flatMap((c) => objetosBajoElClic(proy, c)));
    resolverClic(proy, objetos, (bajo) => {
      seleccionMapa = bajo.seleccion;
      renderSeleccionMapa();
      if (bajo.ir) void marcharAObjetivo(bajo.ir, comoSeLlama(proy, bajo.seleccion));
    }, () => {
      seleccionMapa = null;
      renderSeleccionMapa();
      void marcharAObjetivo({ tipo: 'punto', punto });
    });
  };
  // MODO MUNDO, en 3D (docs/Mundo_3D.md): la cámara sigue al héroe y en pantalla cabe lo que dice su visión (15 o 22 u el héroe solo, 30 o 45
  // con soldados; de cerca, 0,6 veces lo normal); lo que no se ve lo tapa la niebla. Mirar más lejos es el modo mapa, en 2D (botón Mapa). La vista guardada solo aporta panel
  // y selección. Se monta cuando están el mapa y el relieve.
  let vista3d: VistaMundo3D | null = null, desmontado = false;
  enModoMundo = true;
  listoDeLaVista = montarVista3D(lienzo, alClicar).then((v) => { if (desmontado) v?.destruir(); else { vista3d = vista3dActiva = v; aplicarRejilla(); aplicarCapas(); renderPanelRiel(); } });
  // El mundo solo avanza por tick y este cliente aún no tiene tiempo real (`WS .../tiempo-real`): sin esto el
  // mapa sería una foto y la columna nunca parecería moverse. Sondeo suave mientras la pantalla Mapa esté
  // montada; se corta al cambiar de pantalla (`limpiarPantalla`).
  let sondeando = false;
  const sondeo = setInterval(() => {
    if (sondeando || !document.querySelector('.mapa-screen') || !hayQueSondear()) return;
    sondeando = true;
    void refrescarDatosJuego().catch(() => {}).finally(() => { sondeando = false; });
  }, 3000);
  // Las columnas avanzan por su plan y el servidor no manda nada mientras marchan: sin esto se verían a saltos (en cada sondeo). La vista 3D
  // pinta en su bucle con la proyección del instante. Con el modo mapa abierto encima, el mundo no se pinta y el mapa, solo si algo marcha o
  // hay algo ajeno a la vista, a ~4 fps.
  let fotograma = 0;
  let ultimoFotograma = 0;
  const animar = (t: number): void => {
    fotograma = requestAnimationFrame(animar);
    // la vista 3D pinta sola, en su bucle; mientras el modo mapa la tapa, descansa
    vista3d?.pausar(vistaMapaAbierta);
    if (!vistaMapaAbierta || estadoCliente.modoVista !== 'mundo') return;
    const p = estadoCliente.proyeccionUltima;
    if (!p) return;
    if (!algoSeMueve(p)) return;
    // El modo mapa ya se repinta al mover la cámara y con cada sondeo: aquí solo mientras algo marcha, y a ~4 fps (a esa escala no se nota más).
    if (t - ultimoFotograma < 250) return;
    ultimoFotograma = t;
    void pintarVistaMapa();
  };
  fotograma = requestAnimationFrame(animar);
  const guardarVista = (): void => {
    const donde = estadoCliente.proyeccionUltima ? posicionDelHeroe(estadoCliente.proyeccionUltima) : null;
    guardarVistaMapa(gameId, { escala: 1, cx: donde?.x ?? 0, cy: donde?.y ?? 0, panel: (['columna', 'ejercito', 'vista'] as const).find((x) => x === panelMapaAbierto) ?? null, seleccion: seleccionMapa });
  };
  addEventListener('pagehide', guardarVista); // recarga o cierre de pestaña
  limpiarPantalla = () => {
    cerrarEleccionClic();
    guardarVista(); // salir del mapa (plaza, campamento, otra partida, cerrar sesión)
    removeEventListener('pagehide', guardarVista);
    cancelAnimationFrame(fotograma);
    clearInterval(sondeo);
    desmontado = true;
    vista3d?.destruir();
    if (vista3dActiva === vista3d) vista3dActiva = null;
    vista3d = null;
    enModoMundo = false;
    estadoCliente.modoFundacionActivo = false;
    estadoCliente.posicionFundacion = null;
  };

  cablearMedallon(contenedor);
  cablearBarraJugador(contenedor);

  renderPanelRiel();
  vigilarPieArriba(contenedor);
  if (seleccionMapa) renderSeleccionMapa();
}

// --- VENTANA «SALIR AL MUNDO» (ui/ventanaSalida.ts): la misma en la plaza, el campamento y el pueblo ---------------------------

/** El color de tu Facción, o el azul de quien no tiene. */
const colorMio = (p: ProyeccionJugador): string => faccionColor(p.faccionId ?? '', p.facciones);

const HTML_SALIDA = '<section class="losa mu-ventana pz-losa vp st-salir" role="dialog" aria-label="Salir al mundo" hidden></section>';
let ventanaSalidaAbierta = false;

/** De dónde se sale, según la pantalla montada. */
function lugarDeSalida(p: ProyeccionJugador): LugarDeSalida | null {
  if (pantallaMontada === 'campamento') { const c = campamentoActual(p); return c ? { tipo: 'campamento', campamento: c } : null; }
  if (pantallaMontada === 'pueblo') { const x = puebloActual(p); return x ? { tipo: 'pueblo', pueblo: x } : null; }
  if (pantallaMontada === 'avanzada') { const x = avanzadaActual(p); return x ? { tipo: 'avanzada', avanzada: x } : null; }
  const a = pantallaMontada === 'asentamiento' ? p.asentamientos[0] : undefined;
  if (!a) return null;
  return resideEnLaPlaza(p, a) ? { tipo: 'residencia', asentamiento: a } : { tipo: 'plazaAjena', asentamiento: a };
}

document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ventanaSalidaAbierta && !document.querySelector('.dialogo-velo')) cerrarVentanaSalida(); });

function abrirVentanaSalida(): void { abrirSalidaPor(''); }
function abrirSalidaPor(parte: string): void {
  if (ventanaInterior) abrirVentanaInterior(null);
  if (ventanaPlaza) abrirVentanaPlaza(null);
  reiniciarVentanaSalida(parte);
  ventanaSalidaAbierta = true;
  renderVentanaSalida();
}

function cerrarVentanaSalida(): void {
  ventanaSalidaAbierta = false;
  renderVentanaSalida();
}

function renderVentanaSalida(): void {
  const losa = document.querySelector<HTMLElement>('.st-salir'), p = estadoCliente.proyeccionUltima, lugar = p && ventanaSalidaAbierta ? lugarDeSalida(p) : null;
  if (!losa) return;
  losa.hidden = !lugar;
  if (p && lugar) pintarVentanaSalida(losa, p, lugar, ejecutarYRefrescar, cerrarVentanaSalida, renderVentanaSalida);
  else vaciar(losa);
}

// --- PANTALLA ASENTAMIENTO (T6) -----------------------------------------------------------------

/** Las ventanas de la plaza (Víctor, 2026-11-02, «rehacer la interfaz de asentamiento»): cada una con su icono en el riel de la izquierda, salvo la
 * subida de nivel (el medallón del blasón) e Información (el menú del avatar). Solo hay una abierta, a media pantalla, junto al riel. */
let ventanaPlaza: VentanaPlaza | null = null;
/** La subpestaña elegida en cada ventana que tiene varias. */
const subDeVentana: Partial<Record<VentanaPlaza, string>> = {};
/** ¿Se está cambiando el nombre en el blasón? Sobrevive a los repintados del sondeo. */
let editandoNombrePlaza = false;

/** ¿Resides en la plaza donde estás? (fundadores y quienes compraron casa: así lo cuenta la proyección). */
function resideEnLaPlaza(p: ProyeccionJugador, a: Asentamiento): boolean {
  return (a.casasCompradas ?? []).includes(p.heroeId);
}

// --- LAS VENTANAS DE LA PLAZA: Construcción · Gobierno · Defensa · Territorio · Reclutamiento · Taberna · Mercado ------------
// Solo con lo que ya trae la proyección. Las acciones sin dato previo (mejorar, añadir) se mandan y se
// muestra el error del backend si lo rechaza. Ver docs/Panel_Asentamiento.md.

/** El cargo de construcción que el héroe tiene en esta plaza, o `null`. */
function cargoConstructor(asentamiento: Asentamiento, heroeId: string): 'gobernador' | 'maestroObras' | null {
  if (asentamiento.cargos?.gobernadorId === heroeId) return 'gobernador';
  if (asentamiento.cargos?.maestroObrasId === heroeId) return 'maestroObras';
  return null;
}

/** Un rechazo en la gestión de la plaza: sale flotando arriba al centro, como los avisos de combate (`.aviso-global`), para que no se pierda al pie
 * de un panel largo (petición de Víctor, 2026-11-02). `null` o vacío: nada. */
function errorDePlaza(mensaje: string | null | undefined): void {
  if (mensaje) mostrarAviso(mensaje, true);
}

/** El dibujo de la plaza (el plano 2D del minimapa y la vista 3D), después de que se vean los paneles: rehacer las mallas de los edificios
 * cuando cambian lleva su rato, y antes se hacía en el mismo paso que los paneles, que no se veían hasta acabarlo. Varios refrescos seguidos
 * se juntan en un solo dibujo, con la proyección más nueva. `hecho` da lo que tardó (ms). */
let dibujoPlaza: { proyeccion: ProyeccionJugador; hecho: Promise<number> } | null = null;
function programarDibujoPlaza(proyeccion: ProyeccionJugador): void {
  if (dibujoPlaza) { dibujoPlaza.proyeccion = proyeccion; return; }
  const d = { proyeccion, hecho: Promise.resolve(0) };
  d.hecho = new Promise<number>((listo) => {
    // el fotograma en el que se pintan los paneles, y justo después, el dibujo
    requestAnimationFrame(() => setTimeout(() => {
      if (dibujoPlaza === d) dibujoPlaza = null;
      if (pantallaMontada !== 'asentamiento') { listo(0); return; }
      const t = performance.now();
      void dibujarPantallaSegunModo(d.proyeccion).catch(() => {}).then(() => listo(performance.now() - t));
    }, 0));
  });
  dibujoPlaza = d;
}

/** Las ventanas del riel. De visita en una plaza ajena solo quedan Territorio y Mercado (decisión de Víctor del 2026-10-29: lo que se ve o se usa
 * desde fuera; el motor solo deja reclutar y comprar intel en las plazas de tu Facción). Solo sale lo que se puede abrir (Víctor, 2026-11-03: «si no
 * lo puedo hacer, para qué lo muestro»): Taberna y Mercado, con el edificio activo; Construcción, con cargo de Gobernador o Maestro de Obras, y no
 * abre ventana sino el cajón que ocupa el sitio del riel (`htmlCajonConstruir`). */
const RIEL: { id: VentanaPlaza; titulo: string; corto?: string; dibujo: string; requiere?: { tipo: string; nombre: string }; deVisita?: true }[] = [
  // solo sale con la ciudad cercada; a quien está de visita, cuando hay un asalto al que unirse
  { id: 'cerco', titulo: 'El cerco', dibujo: 'cerco', deVisita: true },
  { id: 'construccion', titulo: 'Construcción', corto: 'Construir', dibujo: 'construir' },
  { id: 'gobierno', titulo: 'Gobierno', dibujo: 'gobierno' },
  { id: 'defensa', titulo: 'Defensa', dibujo: 'defensa' },
  { id: 'territorio', titulo: 'Territorio', dibujo: 'territorio', deVisita: true },
  { id: 'reclutamiento', titulo: 'Reclutamiento', corto: 'Reclutar', dibujo: 'reclutar' },
  { id: 'taberna', titulo: 'Taberna', dibujo: 'taberna', requiere: { tipo: 'taberna', nombre: 'una Taberna' } },
  { id: 'mercado', titulo: 'Mercado', dibujo: 'mercado', requiere: { tipo: 'mercado', nombre: 'un Mercado' }, deVisita: true },
  // la Armería (0.207.0, motor 457c278): tienda, forja y, al Tesorero o al Gobernador, abrir la forja; también de visita
  { id: 'armeria', titulo: 'Armería', dibujo: 'armeria', requiere: { tipo: 'armeria', nombre: 'una Armería' }, deVisita: true },
  // unirse a un ejército de tu Facción que pasa cerca (antes, el botón «Ejércitos» de arriba): solo sale cuando hay a cuál (`enLaPuerta`) y abre «Salir al mundo» por «Quién viene»
  { id: 'ejercito', titulo: 'Unirse a un ejército', corto: 'Unirse', dibujo: 'ejercito' },
  // los Aedas de la plaza (Víctor, 2026-11-07; antes en Facción → Tecnología): solo sale con un Aeda dentro, itinerante parado o residente
  { id: 'aedas', titulo: 'Aedas', dibujo: 'aedas' },
  // los mercenarios a sueldo de la plaza (Facción › Mercenarios pasó aquí, 2026-12-03): solo sale si la plaza tiene alguno
  { id: 'mercenarios', titulo: 'Mercenarios', dibujo: 'mercenarios' },
];

/** La ventana que abre «Entrar» en la carta de cada edificio en pie, y por qué parte. */
const VENTANA_DE_EDIFICIO: Record<string, [VentanaPlaza, string?]> = {
  barracon: ['reclutamiento'], galeriaDeTiro: ['reclutamiento'], caballerizas: ['reclutamiento'], taberna: ['taberna'], mercado: ['mercado'], albergueCaravanas: ['mercado', 'caravanas'],
  armeria: ['armeria'], centroUrbano: ['gobierno'], salaConsejo: ['gobierno', 'decisiones'],
};
function ventanaDeEdificio(e: Edificio): (() => void) | null {
  const p = estadoCliente.proyeccionUltima, a = p?.asentamientos[0], x = e.estado === 'activo' ? VENTANA_DE_EDIFICIO[e.tipo] : undefined;
  return p && a && x && ventanaDisponible(x[0], p, a) && ventanaUsable(x[0], a) ? () => irAVentana(...x) : null;
}

/** Lo que reciben las piezas de la plaza para pintarse en `cuerpo`. */
function contextoPlaza(p: ProyeccionJugador, a: Asentamiento, cuerpo: HTMLElement): ContextoPlaza {
  return { proyeccion: p, asentamiento: a, cuerpo, ejecutar: ejecutarYRefrescar, refrescar: () => { renderPieDePlaza(); renderPanelEdificios(); }, cargo: a.tomada ? null : cargoConstructor(a, p.heroeId), resideAqui: resideEnLaPlaza(p, a), escapar: escaparHtml, ir: irAVentana,
    verEdificio: (id) => { elegirEdificio(id); ciudad3d?.vista.enfocar(id); }, verEnMapa: (punto) => { abrirVentanaPlaza(null); alternarVistaMapa(true, punto); }, salir: abrirVentanaSalida,
    verTropa };
}

/** Con la plaza tomada solo siguen estas; el resto sale en el riel apagado con su candado. */
const VENTANAS_DE_TOMADA = new Set<VentanaPlaza>(['cerco', 'defensa', 'territorio', 'ciudad', 'base', 'comida', 'mantenimiento', 'orden', 'almacen']);
const ventanaUsable = (v: VentanaPlaza, a: Asentamiento): boolean => !a.tomada || VENTANAS_DE_TOMADA.has(v);

/** ¿Se puede abrir ahora esa ventana en esta plaza? */
function ventanaDisponible(v: VentanaPlaza, p: ProyeccionJugador, a: Asentamiento): boolean {
  const ajena = esPlazaAjena(p, a);
  if (v === 'cerco') return cercosDe(p, a.id).some((c) => !ajena || asaltoDe(p, c));
  if (v === 'ciudad') return !ajena;
  if (v === 'base') return Boolean(p.faccionId) && a.faccionId === p.faccionId;
  // las de la barra de arriba, si llega lo suyo
  if (v === 'almacen') return !ajena && Boolean(a.almacen);
  if (v === 'comida') return !ajena && Boolean(a.comida);
  if (v === 'mantenimiento') return !ajena && typeof a.medidorMantenimiento === 'number';
  if (v === 'orden') return !ajena && Boolean(a.ordenPublico);
  // construir es cosa del Gobernador o del Maestro de Obras (el motor: `AlternarAutoConstruccion` y la cola, `Cargo(GOBERNADOR_O_MAESTRO)`)
  if (v === 'construccion') return !ajena && Boolean(cargoConstructor(a, p.heroeId));
  if (v === 'ejercito') return resideEnLaPlaza(p, a) && enLaPuerta(salidaDe(p, { tipo: 'residencia', asentamiento: a })).length > 0;
  if (v === 'aedas') return hayAedasEnPlaza(p, a);
  // con mercenarios en la plaza o, ya sin ellos, mientras quede un contrato acabado por valorar (se valora en esta ventana)
  // (o con Taberna activa: ahí se contrata el tablón de la región)
  if (v === 'mercenarios') return !ajena && (contratosASueldo(a).length > 0 || pendientesDeValorar(p, false) > 0 || tabernaActiva(a));
  // la Armería activa: lo dice la plaza (`armeriaActiva`, también la ajena) o, si no llega, sus edificios
  if (v === 'armeria') return Boolean(a.armeriaActiva) || a.edificios.some((e) => e.tipo === 'armeria' && e.estado === 'activo');
  // de visita en una plaza ajena, Territorio solo sale si hay algo que ver (su zona con nodos, pueblos o avanzadas a la vista)
  if (v === 'territorio' && ajena) return hayTerritorioQueVer(p, a);
  const def = RIEL.find((x) => x.id === v);
  if (!def || (ajena && !def.deVisita)) return false;
  return !def.requiere || a.edificios.some((e) => e.tipo === def.requiere!.tipo && e.estado === 'activo');
}

/** Abre una ventana de la plaza (o ninguna, con `null`) y repinta. */
function abrirVentanaPlaza(v: VentanaPlaza | null): void {
  const plaza = estadoCliente.proyeccionUltima?.asentamientos[0];
  if (v && plaza && !ventanaUsable(v, plaza)) return;
  if (v === 'ejercito') { abrirSalidaPor('gente'); return; }
  if (v && ventanaSalidaAbierta) cerrarVentanaSalida();
  ventanaPlaza = v;
  renderPanelEdificios();
}
const alternarVentanaPlaza = (v: VentanaPlaza): void => abrirVentanaPlaza(ventanaPlaza === v ? null : v);
/** Abre esa ventana por una de sus partes. */
function irAVentana(v: VentanaPlaza | null, sub?: string): void {
  if (v && sub) subDeVentana[v] = sub;
  abrirVentanaPlaza(v);
}

/**
 * Pinta lo de la plaza que sale de la proyección: el blasón (con lo que cuelga de él), la franja de ocupación, las obras en marcha, el riel, la
 * ficha del edificio elegido y la ventana abierta. Se llama al montar y en cada refresco o sondeo; guarda el nombre de cuando pintaba la columna
 * derecha por los sitios que ya lo llaman. Cada pieza solo se repinta si cambió.
 */
function renderPanelEdificios(): void {
  const p = estadoCliente.proyeccionUltima, a = p?.asentamientos[0];
  const riel = document.querySelector<HTMLElement>('[data-riel]');
  if (!p || !a || !riel) return;
  const ajena = esPlazaAjena(p, a);
  pintarBlasones(p, a);
  const ocupacion = document.querySelector<HTMLElement>('.asent-ocupacion');
  if (ocupacion) {
    const c = contextoPlaza(p, a, ocupacion), html = `${ventanaPlaza === 'cerco' ? '' : htmlCintaDeCerco(p, a.id)}${htmlOcupacion(a)}${ventanaPlaza || ajena ? '' : cintaDeArrasada(c) + cintaDeDecision(c)}`;
    ocupacion.hidden = !html;
    pintar(ocupacion, html, () => {
      ocupacion.querySelector('[data-ver-orden]')?.addEventListener('click', () => irAVentana('orden', 'pasando'));
      ocupacion.querySelector('[data-ver-cerco]')?.addEventListener('click', () => abrirVentanaPlaza('cerco'));
      alTocar(ocupacion, 'data-cinta-ir', (donde) => irAVentana(...(donde.split(':') as [VentanaPlaza, string])));
    }, 'ocupacion');
  }
  const cargo = cargoConstructor(a, p.heroeId);
  const obras = document.querySelector<HTMLElement>('.pz-obras');
  if (obras) {
    // las obras en marcha con su barra y la cola (quien tiene cargo la ordena desde aquí) y, debajo, las de sus pueblos y aldeas en el mapa
    const html = ajena ? '' : htmlObrasHud(a, escaparHtml, Boolean(cargo), p.obrasDeMapa ?? []);
    obras.hidden = !html;
    pintar(obras, html, () => cablearObras(contextoPlaza(p, a, obras)), 'obras');
  }
  repintarFicha();
  if (ventanaPlaza && (!ventanaDisponible(ventanaPlaza, p, a) || !ventanaUsable(ventanaPlaza, a))) ventanaPlaza = null;
  const enMarcha = a.edificios.filter((e) => e.mejora || e.estado === 'en_construccion').length;
  const botones = RIEL.filter((v) => ventanaDisponible(v.id, p, a)).map((v) => {
    // sin sitio para más gente, Construcción lleva el «!» (Víctor, 2026-11-07): hace falta una Vivienda
    const insignia = v.id === 'construccion' && faltaVivienda(a) ? '<b class="asent-aviso-atencion" title="No cabe más gente: hace falta una Vivienda">!</b>'
      : v.id === 'construccion' && enMarcha ? `<b class="pz-cuenta">${enMarcha}</b>`
      : v.id === 'cerco' || (v.id === 'gobierno' && decisionPorTomar({ proyeccion: p, asentamiento: a })) ? '<b class="pz-cuenta">!</b>'
      : v.id === 'mercenarios' && mercenariosQuePidenAtencion(p, a) ? `<b class="pz-cuenta" title="Contratos a punto de vencer o por valorar">${mercenariosQuePidenAtencion(p, a)}</b>` : '';
    const apagada = !ventanaUsable(v.id, a);
    return `<button type="button" data-ventana-plaza="${v.id}" title="${apagada ? 'Tomada: no se puede usar' : v.titulo}" aria-label="${v.titulo}" aria-pressed="${v.id === ventanaPlaza}"${apagada ? ' aria-disabled="true"' : ''}>${dibujo(v.dibujo, v.id === 'cerco' ? faccionColor(cercosDe(p, a.id)[0]!.atacanteId, p.facciones) : '')}<span>${v.corto ?? v.titulo}</span>${apagada ? dibujo('candado') : insignia}</button>`;
  }).join('');
  pintar(riel, botones, () => riel.querySelectorAll<HTMLButtonElement>('[data-ventana-plaza]').forEach((b) => b.addEventListener('click', () => alternarVentanaPlaza(b.dataset.ventanaPlaza as VentanaPlaza))), 'riel');
  pintarLosaDePlaza(p, a);
}

/** Las ventanas de barro (`ui/losasPlaza.ts`) y la de la ciudad cercada, que comparten la losa de la izquierda, y la carta de tu base, junto al blasón. */
function pintarLosaDePlaza(p: ProyeccionJugador, a: Asentamiento): void {
  const losa = document.querySelector<HTMLElement>('.pz-losa')!, v = ventanaPlaza, r = v === 'cerco' ? reglasCerco(renderPanelEdificios) : undefined;
  losa.hidden = !esDeBarro(v) && !r;
  losa.classList.toggle('vp', esDeBarro(v));
  if (esDeBarro(v)) pintarLosa(contextoPlaza(p, a, losa), v, subDeVentana[v]);
  else if (r) pintarCercada(losa, p, a, r);
  else vaciar(losa);
  if (!esDeBarro(v)) quitarMapa();
  const base = document.querySelector<HTMLElement>('.pz-base')!, c = contextoPlaza(p, a, base);
  base.hidden = v !== 'base';
  if (v === 'base') pintar(base, htmlBase(c), () => cablearBase(c, () => { editandoNombrePlaza = true; renderPanelEdificios(); }), 'base');
  else vaciar(base);
}

/** La ventana de la ciudad cercada; con el asalto encima, el asalto. */
function pintarCercada(losa: HTMLElement, p: ProyeccionJugador, a: Asentamiento, r: ReglasCerco): void {
  losa.style.setProperty('--faccion', faccionColor(cercosDe(p, a.id)[0]!.atacanteId, p.facciones));
  const asaltado = cercosDe(p, a.id).find((c) => asaltoDe(p, c)), parte = Math.max(0, PARTES_DE_CERCADA.findIndex(([id]) => id === subDeVentana.cerco)), sub = asaltado ? 'asalto' : PARTES_DE_CERCADA[parte]![0];
  const html = asaltado ? htmlAsalto(p, asaltado, r, 'data-cercada-cerrar')
    : `${cabecera(`${ciudadDe(p, a.id).nombre}, cercada`, 'data-cercada-cerrar', 'cerco')}${banda}${lenguetas(PARTES_DE_CERCADA.map(([, nombre]) => nombre), parte, 'data-cercada')}<div class="losa-cuerpo">${htmlCercada(p, a.id, sub)}</div>${banda}`;
  pintar(losa, html, () => {
    losa.querySelector('[data-cercada-cerrar]')?.addEventListener('click', () => abrirVentanaPlaza(null));
    losa.querySelectorAll<HTMLButtonElement>('[data-cercada]').forEach((b) => b.addEventListener('click', () => { subDeVentana.cerco = PARTES_DE_CERCADA[Number(b.dataset.cercada)]![0]; renderPanelEdificios(); }));
    cablearCerco(losa, p, ejecutarYRefrescar, a.id);
  }, `cerco:${sub}`);
}

/** Una plaza de otra Facción (o de una Facción, si no tienes): de visita solo se ve lo de fuera. */
function esPlazaAjena(p: ProyeccionJugador, a: Asentamiento): boolean {
  return Boolean(a.faccionId) && a.faccionId !== p.faccionId;
}

/** La barra de arriba de la plaza: Almacén, mantenimiento, comida y Orden, cada uno solo si llega lo suyo (`ui/hudPlaza.ts`). */
function renderPieDePlaza(): void {
  const barra = document.querySelector<HTMLElement>('.pz-barra'), a = estadoCliente.proyeccionUltima?.asentamientos[0];
  if (!barra || !a) return;
  const html = htmlBarraPlaza(a, escaparHtml);
  barra.hidden = !html;
  barra.classList.toggle('tomada', Boolean(a.tomada));
  pintar(barra, html, () => {
    // otro clic en la misma pieza cierra su ventana
    barra.querySelectorAll<HTMLElement>('[data-abrir]').forEach((b) => {
      const alternar = (): void => alternarVentanaPlaza(b.dataset.abrir as VentanaPlaza);
      b.addEventListener('click', alternar);
      b.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternar(); } });
    });
  }, 'pie');
}

/** La puerta de salir, abajo a la izquierda: «Salir al mundo» si resides en la plaza, «Salir» si estás de visita. */
function renderPanelAsent(): void {
  const p = estadoCliente.proyeccionUltima, plaza = p?.asentamientos[0];
  const salir = document.querySelector('.pz-salir span');
  if (salir && p && plaza) salir.textContent = resideEnLaPlaza(p, plaza) ? 'Salir al mundo' : 'Salir';
}

/**
 * Pantalla ASENTAMIENTO: la plaza en 3D a pantalla completa y, encima, las piezas de la maqueta aprobada por Víctor (`estilos/plaza.css`): arriba a la izquierda el
 * blasón (`ui/hudPlaza.ts`), la subida en curso y las obras; arriba al centro la barra y, debajo, las cintas de peligro; a la derecha el medallón del héroe con su menú,
 * los estandartes del jugador, el rastreador de misiones y la ficha del edificio elegido; abajo, la puerta de salir, la repisa de ventanas y el minimapa.
 */
function montarAsentamiento(): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  const asentamiento = proyeccion?.asentamientos[0];
  if (!proyeccion || !asentamiento) { montar('cargando'); return; }
  estadoCliente.modoVista = 'asentamiento';
  ventanaPlaza = null;
  editandoNombrePlaza = false;
  app.innerHTML = `<div class="asent-screen ciudad-screen plaza-3d hud-barro" style="--faccion:${colorMio(proyeccion)}">
    ${htmlBarraJugador(proyeccion)}
    <div class="asent-cuerpo">
      <div class="asent-centro">
        <div class="asent-mapa asent-mapa-3d">
          <div class="ciudad3d-escena"></div>
        </div>
      </div>
      <aside class="asent-izq">
        <div class="pz-blason"></div>
        <div class="pz-obra pz-ascenso" role="status" hidden></div>
        <div class="pz-obras" hidden></div>
      </aside>
      <div class="asent-ocupacion" role="status" hidden></div>
      <div class="pz-barra" hidden></div>
      <nav class="pz-riel" data-riel aria-label="Ventanas de la plaza"></nav>
      <div class="asent-lienzo asent-minimapa" title="Minimapa: un clic lleva la vista ahí"><canvas id="mapa" width="900" height="900"></canvas></div>
      <button id="btn-salir-mundo" class="pz-salir" type="button">${dibujo('puerta')}<span>Salir al mundo</span></button>
      <section class="losa mu-ventana pz-losa" role="dialog" aria-label="Ventana de la plaza" hidden></section>
      <section class="losa vp vp-carta pz-base" role="dialog" aria-label="Tu base" hidden></section>
      ${HTML_SALIDA}
    </div>
    <div class="asent-tooltip" hidden></div>
    <aside class="jugador-panel" hidden></aside>
    ${htmlMedallon()}
  </div>`;
  vigilarPieArriba(app.querySelector<HTMLElement>('.plaza-3d'));
  const contenedor = document.querySelector<HTMLElement>('.asent-screen')!;
  contenedor.querySelector('#btn-salir-mundo')?.addEventListener('click', abrirVentanaSalida);
  cablearMedallon(contenedor);
  cablearBarraJugador(contenedor);
  cablearTooltipEdificios(contenedor);
  montarCiudad3D(contenedor);
  cablearVistaCiudad(contenedor, {
    contexto: (cuerpo) => { const p = estadoCliente.proyeccionUltima, a = p?.asentamientos[0]; return p && a ? contextoPlaza(p, a, cuerpo) : null; },
    ventanaDe: ventanaDeEdificio,
    redibujar: () => { if (estadoCliente.proyeccionUltima) void dibujarPantallaSegunModo(estadoCliente.proyeccionUltima); },
  });
  // La ciudad tiene vida (almacén, producción, población) aunque el jugador no toque nada: mismo sondeo
  // suave que el mapa, hasta que exista el canal de tiempo real.
  let sondeando = false;
  const sondeo = setInterval(() => {
    if (sondeando || !document.querySelector('.asent-screen') || !hayQueSondear()) return;
    sondeando = true;
    void refrescarDatosJuego().catch(() => {}).finally(() => { sondeando = false; });
  }, 3000);
  // la barra de la subida de nivel avanza entre mensajes del servidor
  const relojAscenso = setInterval(pintarAscensoHud, 1000);
  limpiarPantalla = () => { clearInterval(sondeo); clearInterval(relojAscenso); desmontarCiudad3D(); };
  renderPanelEdificios();
  renderPieDePlaza();
  renderPanelAsent();
  void dibujarPantallaSegunModo(proyeccion);
}

// Esc cierra la ventana abierta de la plaza.
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || !document.querySelector('.plaza-3d') || ventanaSalidaAbierta || document.querySelector('.dialogo-velo, .eleccion-clic')) return;
  if (ventanaPlaza) abrirVentanaPlaza(null);
});

/** La Facción dueña de la plaza (la tuya o una ajena que conoces), para su escudo. */
function faccionDuena(p: ProyeccionJugador, a: Asentamiento): { nombre: string; sigilo?: Faccion['sigilo']; granRey: boolean } | null {
  if (!a.faccionId) return null;
  const propia = p.facciones.find((x) => x.id === a.faccionId);
  const delDirectorio = p.directorioFacciones?.find((x) => x.id === a.faccionId);
  const f = propia ?? delDirectorio;
  return f ? { nombre: f.nombre, sigilo: f.sigilo, granRey: propia?.liga?.granReyId === a.faccionId } : { nombre: a.faccionId, granRey: false };
}

/**
 * El blasón de la plaza, arriba a la izquierda de la vista 3D (`ui/hudPlaza.ts`): el escudo de la Facción dueña con el medallón del nivel (abre la
 * subida; brilla si ya se puede pedir), el nombre con su lápiz si resides aquí, la Facción (con su población y lo que le pasa, si llega; y su Rey, si es ajena),
 * la casa de la residencia y la corona de la capital (abren la carta de tu base). Debajo, la subida en curso. Solo se repinta lo que cambió.
 */
function pintarBlasones(p: ProyeccionJugador, a: Asentamiento): void {
  const hud = document.querySelector<HTMLElement>('.pz-blason');
  const f = faccionDuena(p, a);
  const propia = Boolean(p.faccionId) && a.faccionId === p.faccionId;
  const reside = resideEnLaPlaza(p, a);
  const real = p.facciones.find((x) => x.id === a.faccionId);
  const capital = a.capitalDeFaccionId !== undefined && a.capitalDeFaccionId === a.faccionId;
  const corona: BlasonHud['capital'] = propia && capital ? 'si' : propia && real?.reyId === p.heroeId ? 'puede' : null;
  if (!(reside && a.cargos?.gobernadorId === p.heroeId)) editandoNombrePlaza = false;
  if (hud) {
    const b: BlasonHud = {
      nombre: a.nombre ?? a.id,
      faccion: f?.nombre ?? 'Sin Facción',
      rey: !propia && real?.reyId ? nombreDeHeroe(p, real.reyId) : undefined,
      escudo: svgSigilo(f?.sigilo, 78, { granRey: f?.granRey }),
      nivel: a.nivel,
      nivelActual: a.nivelActual,
      renombrar: reside && a.cargos?.gobernadorId === p.heroeId,
      editando: editandoNombrePlaza,
      residencia: propia ? (reside ? 'dentro' : 'fuera') : null,
      capital: corona,
      abierto: ventanaPlaza === 'base',
      // titila con su «!» solo para quien puede pedir la subida, el Gobernador; los demás de la Facción ven el medallón quieto
      ascenso: propia ? (a.cargos?.gobernadorId === p.heroeId && ascensoPosible(p, a, renderPanelEdificios) ? 'listo' : nivelPerdido(a) ? 'baja' : 'abrir') : null,
      poblacion: poblacionDelBlason(a, renderPanelEdificios),
      efectos: htmlEfectosIconos(a, escaparHtml),
    };
    const repintado = pintar(hud, htmlBlasonHud(b, escaparHtml), () => cablearBlasonHud(hud, {
      editar: () => {
        editandoNombrePlaza = true;
        pintarBlasones(p, a);
        const campo = hud.querySelector<HTMLInputElement>('[data-campo="nombre-plaza"]');
        campo?.focus();
        campo?.select();
      },
      cancelar: () => { editandoNombrePlaza = false; olvidarEdicion(hud); renderPanelEdificios(); },
      guardar: (nombre) => void (async () => {
        const mensaje = await ejecutarYRefrescar('renombrarAsentamiento', { asentamientoId: a.id, nombre });
        if (mensaje) { errorDePlaza(mensaje); return; }
        editandoNombrePlaza = false;
        olvidarEdicion(hud);
        renderPanelEdificios();
      })(),
      base: () => alternarVentanaPlaza('base'),
      ascenso: () => { if (ventanaPlaza !== 'ciudad') subDeVentana.ciudad = 'subir'; alternarVentanaPlaza('ciudad'); },
      rinde: () => irAVentana('ciudad', 'subir'),
      poblacion: () => irAVentana('ciudad', 'gente'),
    }), 'blason');
    // shortcut: solo se recorta al repintar el blasón; si la ventana cambia de ancho sin repintarlo, el «+N» espera al siguiente cambio de la plaza
    if (repintado) recortarEfectos(hud);
  }
  pintarAscensoHud();
}

/** La subida de nivel en curso de la plaza (`ascenso`), bajo el blasón y encima del minimapa (Víctor, 2026-11-02): a qué nivel sube, cuánto
 * lleva, lo que falta y la barra, que avanza cada segundo. Sin obra de ascenso no se ve. */
function pintarAscensoHud(): void {
  const hud = document.querySelector<HTMLElement>('.pz-ascenso');
  if (!hud) return;
  const p = estadoCliente.proyeccionUltima, x = p?.asentamientos[0]?.ascenso;
  hud.hidden = !x;
  if (!p || !x) { delete hud.dataset.nivel; return; }
  if (hud.dataset.nivel !== String(x.nivelObjetivo)) {
    hud.dataset.nivel = String(x.nivelObjetivo);
    hud.innerHTML = `${dibujo('e-centroUrbano')}<span><b>Subiendo a nivel ${romano(x.nivelObjetivo)}</b>${barraAvance(0)}</span><b class="pz-falta"></b>`;
  }
  const t = instanteDeMundo() ?? p.instante, total = x.completaEn - x.iniciadoEn;
  const hecho = total > 0 ? Math.max(0, Math.min(1, (t - x.iniciadoEn) / total)) : 1;
  const falta = hud.querySelector<HTMLElement>('.pz-falta')!, texto = x.completaEn > t ? textoEnTiempoReal(x.completaEn - t) : 'terminando';
  if (falta.textContent !== texto) falta.textContent = texto;
  hud.querySelector<HTMLElement>('.obra-barra i')!.style.width = `${(hecho * 100).toFixed(1)}%`;
  hud.title = `${Math.floor(hecho * 100)} %`;
}

/** El rótulo flotante de la muralla en la vista 3D: qué es, de qué nivel, y si aún no está levantada. */
function htmlTooltipMuralla(m: MurallaElegida): string {
  const nombre = m.clase === 'puerta' ? 'Puerta' : m.clase === 'torre' ? 'Torre de la muralla' : 'Muralla';
  return letreroPintado(nombre, [m.enPie ? `Nivel ${romano(m.nivel)}` : 'Sin levantar todavía']);
}

/** La vista 3D de la plaza montada ahora (`src/ciudad3d/`), con el 2D de siempre de minimapa en su esquina. */
let ciudad3d: { vista: VistaCiudad3D; minimapa: Minimapa } | null = null;

/** Monta la vista 3D sobre el centro de la plaza. Sin WebGL, se queda el 2D de siempre a pantalla entera. */
function montarCiudad3D(contenedor: HTMLElement): void {
  desmontarCiudad3D();
  const escena = contenedor.querySelector<HTMLElement>('.ciudad3d-escena');
  const lienzo = contenedor.querySelector<HTMLCanvasElement>('#mapa');
  const tooltip = contenedor.querySelector<HTMLElement>('.asent-tooltip');
  if (!escena || !lienzo) return;
  const minimapa = new Minimapa(lienzo);
  try {
    const vista = new VistaCiudad3D(escena, {
      alElegir: elegirEdificio,
      alPasar: (id, evento) => {
        const p = estadoCliente.proyeccionUltima;
        const edificio = id ? p?.asentamientos[0]?.edificios.find((e) => e.id === id) : undefined;
        if (!tooltip) return;
        if (!p || !edificio || !evento) { tooltip.hidden = true; return; }
        tooltip.innerHTML = htmlTooltipEdificio(p, edificio);
        tooltip.hidden = false;
        tooltip.style.left = `${Math.min(window.innerWidth - tooltip.offsetWidth - 8, evento.clientX + 14)}px`;
        tooltip.style.top = `${Math.min(window.innerHeight - tooltip.offsetHeight - 8, evento.clientY + 14)}px`;
      },
      // la muralla, la puerta o una torre abren la ventana Defensa, en su subpestaña
      alElegirMuralla: (m) => {
        const p = estadoCliente.proyeccionUltima, a = p?.asentamientos[0];
        if (!p || !a || !ventanaDisponible('defensa', p, a)) return;
        subDeVentana.defensa = m.clase === 'puerta' ? 'puerta' : 'muralla';
        abrirVentanaPlaza('defensa');
      },
      alPasarMuralla: (m, evento) => {
        if (!tooltip) return;
        if (!m || !evento) { tooltip.hidden = true; return; }
        tooltip.innerHTML = htmlTooltipMuralla(m);
        tooltip.hidden = false;
        tooltip.style.left = `${Math.min(window.innerWidth - tooltip.offsetWidth - 8, evento.clientX + 14)}px`;
        tooltip.style.top = `${Math.min(window.innerHeight - tooltip.offsetHeight - 8, evento.clientY + 14)}px`;
      },
      alMover: (huella) => minimapa.fijarHuella(huella),
      rotulo: (e) => (typeof e.completaEn === 'number' ? `${e.mejora ? 'Mejora' : e.danado ? 'Reparación' : 'Obra'} · ${cuentaAtras(e.completaEn)}` : null),
    });
    lienzo.addEventListener('click', (evento) => vista.centrar(minimapa.puntoLocal(evento)));
    ciudad3d = { vista, minimapa };
    listoDeLaVista = vista.asentada;
  } catch (error) {
    console.warn('Sin WebGL para la plaza en 3D; queda la vista 2D.', error);
    minimapa.destruir();
    escena.remove();
    const centro = contenedor.querySelector('.asent-mapa');
    centro?.classList.remove('asent-mapa-3d');
    const caja = lienzo.parentElement;
    caja?.classList.remove('asent-minimapa');
    // el minimapa vive abajo a la derecha: sin 3D, el 2D vuelve al centro de la pantalla
    if (caja && centro) centro.appendChild(caja);
    contenedor.classList.add('sin-3d');
  }
}

function desmontarCiudad3D(): void {
  ciudad3d?.vista.destruir();
  ciudad3d?.minimapa.destruir();
  ciudad3d = null;
}

/** Tooltip al pasar el cursor sobre un edificio interno del mapa del asentamiento: nombre, nivel, estado.
 * La economía por edificio no viaja en la proyección (ver docs/Features_Pendientes.md §3.1). */
function cablearTooltipEdificios(contenedor: HTMLElement): void {
  const canvas = contenedor.querySelector<HTMLCanvasElement>('#mapa');
  const tooltip = contenedor.querySelector<HTMLElement>('.asent-tooltip');
  if (!canvas || !tooltip) return;

  canvas.addEventListener('mousemove', (evento) => {
    const proyeccion = estadoCliente.proyeccionUltima;
    const asentamiento = proyeccion?.asentamientos[0];
    if (!proyeccion || !asentamiento) { tooltip.hidden = true; return; }
    const edificio = edificioBajoCursor(canvas, evento, asentamiento, proyeccion.trazadoPorAsentamiento?.[asentamiento.id]);
    if (!edificio) { tooltip.hidden = true; return; }

    tooltip.innerHTML = htmlTooltipEdificio(proyeccion, edificio);
    tooltip.hidden = false;
    tooltip.style.left = `${Math.min(window.innerWidth - tooltip.offsetWidth - 8, evento.clientX + 14)}px`;
    tooltip.style.top = `${Math.min(window.innerHeight - tooltip.offsetHeight - 8, evento.clientY + 14)}px`;
  });
  canvas.addEventListener('mouseleave', () => { tooltip.hidden = true; });
}

function renderVistaLogin(errorMensaje?: string): void {
  // al cerrar sesión, el móvil sale de la pantalla completa
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  montarAcceso(app, {
    registrar: (nick, clave, codigo) => registrarCuenta(nick, clave, codigo),
    entrar: async (nick, clave) => {
      const login = await loginConClave(nick, clave);
      // Se entra con la cuenta; la partida se elige después, en la pantalla de partidas.
      guardarSesionLocal(login.sesionId, login.nick, '');
      estadoCliente.usuarioActivo = login.nick;
      estadoCliente.gameIdActivo = '';
      estadoCliente.proyeccionUltima = null;
      estadoCliente.sinHeroe = false;
      pantallaMontada = null;
      enrutar();
    },
    mensajeError,
    escapar: escaparHtml,
  }, { nick: estadoCliente.usuarioActivo, error: errorMensaje });
}

/** Pantalla de partidas: elegir a cuál entrar (unirse si aún no eres miembro) y cargarla como antes. */
function montarPantallaPartidas(): void {
  void montarPartidas(app, {
    usuario: estadoCliente.usuarioActivo,
    previa: cargarSesionLocal()?.gameId ?? '',
    cerrarSesion: () => cerrarSesionYVolverALogin(),
    mensajeError,
    entrar: async (partida) => {
      if (!partida.membresia) {
        try { await unirseAPartida(partida.gameId); } catch (err) { if (!(err instanceof ApiError) || err.status !== 409) throw err; }
      }
      recordarPartida(partida.gameId);
      estadoCliente.gameIdActivo = partida.gameId;
      estadoCliente.nombrePartidaActiva = partida.nombre ?? '';
      estadoCliente.proyeccionUltima = null;
      estadoCliente.sinHeroe = false;
      await refrescarDatosJuego();
    },
  });
}

/** Deja la partida actual (sin cerrar sesión de la cuenta) y vuelve a la lista de partidas: el héroe sale del mundo en el acto. */
async function volverALasPartidas(): Promise<void> {
  await salirDelMundo();
  cerrarPresencia();
  reiniciarAvisos();
  reiniciarCronica();
  reiniciarFinal();
  recordarPartida('');
  estadoCliente.gameIdActivo = '';
  estadoCliente.proyeccionUltima = null;
  estadoCliente.sinHeroe = false;
  pantallaMontada = null;
  enrutar();
}

/** El mundo como lo lee el recorte de una batalla (`batalla/campo/mundo.ts`), para el terreno de alrededor de las vistas 3D de los
 * asentamientos; null sin relieve (y entonces, el llano de siempre). Se hace una vez por mapa y relieve. */
let mundoHecho: { mapa: MapaGenerado; relieve: Relieve; mundo: ReturnType<typeof mundoDesde> } | null = null;
async function mundoDeBatalla(mapa: MapaGenerado): Promise<ReturnType<typeof mundoDesde> | null> {
  const relieve = await obtenerRelieve().catch(() => null);
  if (!relieve) return null;
  if (mundoHecho?.mapa !== mapa || mundoHecho.relieve !== relieve) mundoHecho = { mapa, relieve, mundo: mundoDesde(mapa, relieve) };
  return mundoHecho.mundo;
}

async function sincronizarMapa(mapaId: string): Promise<MapaGenerado> {
  if (estadoCliente.mapaCache?.id === mapaId) return estadoCliente.mapaCache.mapa;
  const bajado = await obtenerMapa(estadoCliente.gameIdActivo, mapaId);
  estadoCliente.mapaCache = { id: mapaId, mapa: bajado };
  return bajado;
}

async function dibujarPantallaSegunModo(proyeccion: ProyeccionJugador): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#mapa');
  const titulo = document.querySelector<HTMLHeadingElement>('#titulo-mapa');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let escalaMundo = 1;
  if (estadoCliente.modoVista === 'mundo') {
    if (titulo) titulo.textContent = 'Mapa del Mundo (Evaluación T2a)';
    // Solo en `#/legacy`: el mundo entero en el lienzo (el modo mundo del juego es 3D, `src/mundo3d/`).
    const mapa = await sincronizarMapa(proyeccion.mapaId);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    escalaMundo = canvas.width / mapa.config.ancho;
    pintarMapa(ctx, mapa, proyeccion, escalaMundo, { capas: capasPuestas(tieneCargo(proyeccion)), minima: 1, rutas: [], elegida: null, alLlegar: repintarMapa });
  } else {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (titulo) titulo.textContent = 'Vista de Asentamiento (Geometría Urbana T2a)';
    const asentamiento = proyeccion.asentamientos[0];
    ajustarLienzo(canvas, 1, 1);
    // El mapa da el color del suelo donde está la plaza; si aún no se ha bajado, se pinta llano.
    const mapa = asentamiento ? await sincronizarMapa(proyeccion.mapaId).catch(() => null) : null;
    const c3 = asentamiento && canvas.isConnected ? ciudad3d : null;
    if (asentamiento) pintarAsentamiento(ctx, asentamiento, proyeccion.trazadoPorAsentamiento?.[asentamiento.id], edificioSeleccionado(), mapa, !!c3);
    if (asentamiento && c3) {
      // la vista 3D: el mismo trazado, el suelo del mapa, la selección; y el minimapa, a la escala del 2D recién pintado
      const trazado = proyeccion.trazadoPorAsentamiento?.[asentamiento.id];
      const suelo = mapa ? colorDelSueloEn(mapa, asentamiento.posicion) : null;
      if (suelo) c3.vista.fijarSuelo((suelo[0] << 16) | (suelo[1] << 8) | suelo[2]);
      if (mapa) c3.vista.fijarMundo(asentamiento.posicion, mapa.config.ancho, mapa.config.alto);
      void (mapa ? mundoDeBatalla(mapa) : Promise.resolve(null)).then((w) => { if (ciudad3d === c3) c3.vista.fijarTerreno(w); });
      c3.vista.fijar(plazaEnVista(asentamiento, trazado, { instante: proyeccion.instante, minutosDeObra: (e) => minutosDeObra(asentamiento, e), epoca: asentamiento.estiloEpoca, sigilo: faccionDuena(proyeccion, asentamiento)?.sigilo }));
      c3.vista.seleccionar(edificioSeleccionado());
      c3.minimapa.fijarTrazado(trazado);
    }
    if (!asentamiento) { ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillText('No perteneces a ningún asentamiento aún.', 20, 40); }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Cuándo se pidió la proyección por última vez: con el socket vivo el tick avisa solo y el sondeo es solo de reserva. */
let ultimoRefresco = 0;
const RESERVA_SIN_TICK_MS = 30_000;
/** ¿Toca sondear? Sin socket, siempre; con socket, solo si llevamos mucho sin noticias (por si se perdió un tick). */
function hayQueSondear(): boolean {
  return !tiempoRealVivo() || Date.now() - ultimoRefresco > RESERVA_SIN_TICK_MS;
}

/** El campamento de residencia donde ya se pidió repostar en esta visita: se pide una vez al entrar y se olvida al salir. */
let repostadoEn: string | null = null;

/** Al entrar en tu campamento de residencia, los víveres se llenan solos (`repostarEnCampamento`, gratis para cualquiera en el campamento):
 * así la próxima salida sale al máximo, sin depender de la ración de salida, que tiene plazo. */
function repostarAlEntrar(p: ProyeccionJugador): void {
  const u = p.heroe.ubicacion;
  if (u.tipo !== 'mercenarios') { repostadoEn = null; return; }
  const campamento = p.campamentosMercenarios.find((c) => c.id === u.campamentoId);
  if (!campamento?.residentesIds.includes(p.heroeId) || repostadoEn === campamento.id) return;
  repostadoEn = campamento.id;
  if ((p.heroe.viveres ?? 0) >= capacidadDeViveres() - 0.5) return;
  void ejecutarComando(estadoCliente.gameIdActivo, 'repostarEnCampamento', { campamentoId: campamento.id }).then((r) => {
    if (r.resultado.ok) mostrarAviso('Víveres al máximo: se repostan solos al entrar en tu campamento.');
  }).catch(() => undefined);
}

async function refrescarDatosJuego(): Promise<void> {
  ultimoRefresco = Date.now();
  const respuesta = await consultarProyeccion(estadoCliente.gameIdActivo);
  // con varias órdenes seguidas, varias consultas en vuelo: una que llega tarde con lo de antes no deshace lo nuevo
  if (respuesta.version < (estadoCliente.proyeccionUltima?.version ?? 0)) return;
  medirRitmoDeMundo(respuesta.instante);
  estadoCliente.sinHeroe = respuesta.sinHeroe === true;
  estadoCliente.proyeccionUltima = respuesta.sinHeroe ? null : respuesta;
  if (respuesta.sinHeroe) campamentosParaElegir = respuesta.campamentos ?? [];
  if (!respuesta.sinHeroe) {
    tenirEstandarte(colorMio(respuesta));
    abrirPresencia(estadoCliente.gameIdActivo);
    actualizarSeguimiento(respuesta, (texto) => mostrarAviso(texto));
    avisarDeMedalla(respuesta);
    pintarPrisa();
    repostarAlEntrar(respuesta);
    fijarCanalesTiempoReal(canalesDe(respuesta));
    // el final de un cerco va encima de la pantalla que haya, y sale de sus eventos
    void avisarDeEventos(estadoCliente.gameIdActivo, respuesta.version).then(() => { if (!enBatalla && estadoCliente.proyeccionUltima) pintarFinal(estadoCliente.proyeccionUltima, ejecutarYRefrescar); });
  }
  enrutar();
}

// --- ROUTER DE PANTALLAS --------------------------------------------------------------------------
// La pantalla que se ve es un reflejo directo del estado de la proyección (Doc de diseño
// `twinkly-greeting-peacock.md`): no hay "última pantalla" guardada, así que recargar devuelve al jugador a
// donde estaba. `#/legacy` es la válvula de escape a la interfaz anterior, intacta, y solo se llega
// escribiéndola en la URL.
type Pantalla = 'login' | 'partidas' | 'cargando' | 'heroe' | 'campamento' | 'mapa' | 'asentamiento' | 'pueblo' | 'avanzada';

let pantallaMontada: Pantalla | null = null;
/** Limpieza de la pantalla saliente (listeners globales, etc.). La fija quien monta una pantalla que los
 * necesite (hoy solo el Mapa: `window` resize del zoom/pan). */
let limpiarPantalla: (() => void) | null = null;

function pantallaActual(): Pantalla {
  if (!estadoCliente.usuarioActivo) return 'login';
  if (!estadoCliente.gameIdActivo) return 'partidas';
  if (estadoCliente.sinHeroe) return 'heroe';
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!proyeccion) return 'cargando';
  // Sin Facción ya no hay pantalla aparte: se nace en un campamento y desde él (o desde el riel del Mapa) se crea o se pide.
  // Dentro de un campamento cuyo ámbito aún no ha llegado (al recargar, `CAMPAMENTO` viene justo detrás de `HEROE`): se espera. Montar el
  // campamento sin él dejaba «Cargando partida…» para siempre, con la pantalla ya marcada como montada.
  if (proyeccion.heroe.ubicacion.tipo === 'mercenarios') return campamentoActual(proyeccion) ? 'campamento' : 'cargando';
  // Dentro de un pueblo o una aldea: su pantalla, si ya llegó su ficha (la de un pueblo ajeno puede no llegar: se ve el mapa).
  if (proyeccion.heroe.ubicacion.tipo === 'pueblo' && puebloActual(proyeccion)) return 'pueblo';
  // Dentro de una avanzada: la suya, cuando llega su ficha (la de una ajena puede no llegar con lo de dentro: se ve el mapa).
  if (proyeccion.heroe.ubicacion.tipo === 'avanzada' && avanzadaActual(proyeccion)) return 'avanzada';
  if (proyeccion.asentamientos.length > 0) return 'asentamiento';
  return 'mapa';
}

function desmontarPantalla(): void {
  // Que un fallo al desmontar la pantalla anterior no impida montar la nueva (al entrar, eso devolvía al login).
  try { limpiarPantalla?.(); } catch (e) { console.error(e); }
  limpiarPantalla = null;
  panelJugador = null;
  vistaMapaAbierta = false;
  cargaDelMapa = false;
  eleccionEnMapa = null;
  controlVistaMapa?.destruir();
  controlVistaMapa = null;
}

function montar(pantalla: Pantalla): void {
  desmontarPantalla();
  switch (pantalla) {
    case 'login': renderVistaLogin(); break;
    case 'partidas': montarPantallaPartidas(); break;
    case 'cargando': app.innerHTML = `<div class="ent ent-partidas"><div class="ent-vacio">${dibujo('ciudad3')}<h2>Cargando la partida</h2><i class="ent-gira"></i></div></div>`; break;
    case 'heroe': montarHeroe(); break;
    case 'mapa': montarMapa(); break;
    case 'asentamiento': montarAsentamiento(); break;
    case 'campamento': case 'pueblo': case 'avanzada': montarInterior(); break;
  }
}

/** Lo que hace el botón de un paso de la guía de quien llega (`ui/capitulos.ts`), con lo de la pantalla montada. */
function hacerPasoDeGuia(a: AccionDeGuia): void {
  const p = estadoCliente.proyeccionUltima;
  if (!p) return;
  const pon = (cual: PanelJugador | null): void => { panelJugador = cual; renderPanelJugador(true); };
  if (a.tipo === 'cartas') { abrirCartas({ proyeccion: p, ejecutar: ejecutarYRefrescar, hacer: hacerPasoDeGuia }); return; }
  if (a.tipo === 'faccion') { ponLado(a.lado); pon('faccion'); return; }
  if (a.tipo === 'tablon') {
    if (tablonDePlaza(p)) { irAlTablon(); pon('misiones'); } else { elegirEnFaccion('tablon'); pon('faccion'); }
    return;
  }
  pon(null);
  switch (a.tipo) {
    case 'salir': abrirVentanaSalida(); return;
    case 'fundar': if (panelMapaAbierto !== 'fundar') abrirPanelRiel('fundar'); return;
    case 'ventana': irDesdeLaBase(a.ventana, a.parte)?.(); return;
    case 'mapa': alternarVistaMapa(true, a.posicion); return;
    case 'marchar': void marcharAObjetivo({ tipo: 'punto', punto: a.posicion }); return;
    case 'bandidos': case 'obra':
      // su ficha, con «Atacar» o «Entregar», y la columna marcha hacia allí
      seleccionMapa = { tipo: a.tipo === 'obra' ? 'obraMapa' : 'campamento', id: a.id };
      renderSeleccionMapa();
      void marcharAObjetivo({ tipo: 'punto', punto: a.posicion });
      return;
    case 'entrar':
      void ejecutarYRefrescar('campamentoId' in a.en ? 'entrarEnCampamento' : comoVoy(p).conEjercito ? 'guarnecer' : 'entrarEnAsentamiento', { ...a.en, heroeId: p.heroeId }).then((m) => { if (m) avisoMapa(m); });
  }
}

/** Rellena los trozos dinámicos de la pantalla ya montada (el DOM se monta una vez, guard de
 * `pantallaMontada`; aquí se le vuelca la proyección en cada refresco): Mapa vuelve a pintar el canvas,
 * legacy repinta panel + canvas + JSON como hacía antes. */
function refrescarPantalla(pantalla: Pantalla): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!proyeccion) return;
  // la columna anda: si lo que se carga a su alrededor se sale de lo pedido, se pide otro trozo
  seguirLoQueSeMira();
  if (pantalla === 'mapa' || pantalla === 'campamento' || pantalla === 'asentamiento' || pantalla === 'pueblo' || pantalla === 'avanzada') {
    renderPanelJugador();
    pintarRollo({ ejecutar: ejecutarYRefrescar, hacer: hacerPasoDeGuia, abrir: abrirMision });
    if (vistaMapaAbierta) { void pintarVistaMapa(); if (pantalla !== 'mapa') renderSeleccionMapa(); }
  }
  if (pantalla === 'mapa') { renderSeleccionMapa(); renderPanelRiel(); return; }
  if (pantalla === 'campamento' || pantalla === 'pueblo' || pantalla === 'avanzada' || pantalla === 'asentamiento') renderVentanaSalida();
  if (pantalla === 'campamento' || pantalla === 'pueblo' || pantalla === 'avanzada') { pintarInterior(); return; }
  if (pantalla === 'asentamiento') { renderPanelEdificios(); renderPieDePlaza(); renderPanelAsent(); programarDibujoPlaza(proyeccion); return; }
}

// --- PANTALLAS DE CARGA ---------------------------------------------------------------------------
// Entre el mundo y las vistas de dentro (plaza, campamento, pueblo) y al entrar en la partida (Víctor, 2026-11-02; `ui/pantallaCarga.ts`).
const EN_PARTIDA = new Set<Pantalla>(['mapa', 'asentamiento', 'campamento', 'pueblo', 'avanzada']);
const VISTA_DE_PANTALLA: Partial<Record<Pantalla, VistaDeCarga>> = { mapa: 'mundo', asentamiento: 'asentamiento', campamento: 'campamento', pueblo: 'pueblo', avanzada: 'avanzada' };
/** La promesa de la vista que se acaba de montar, si pinta algo que tarda (el mundo en 3D baja el relieve y arma el terreno; las de dentro, el suyo de alrededor). */
let listoDeLaVista: Promise<unknown> | null = null;

/** Hay pantalla de carga al pasar de una vista de la partida a otra y al entrar en ella: desde la lista de partidas, la espera de «cargando» o recién nacido. */
const hayQueCargar = (desde: Pantalla | null, hacia: Pantalla): boolean => (EN_PARTIDA.has(hacia) || hacia === 'cargando') && desde !== 'login';

function cargar(vista: VistaDeCarga | null, titulo: string, escena = ''): void {
  const p = estadoCliente.sinHeroe ? null : estadoCliente.proyeccionUltima;
  abrirCarga(vista, titulo, { clase: p?.heroe.classDefinitionId ?? '', color: p ? colorMio(p) : '' }, escena);
}

function tituloDeCarga(hacia: Pantalla): string {
  const p = estadoCliente.proyeccionUltima;
  switch (hacia) {
    case 'mapa': return pantallaMontada && EN_PARTIDA.has(pantallaMontada) ? 'Saliendo al mundo' : 'Entrando en el mundo';
    case 'asentamiento': return `Entrando en ${p?.asentamientos[0]?.nombre ?? 'la plaza'}`;
    case 'campamento': return 'Entrando en el campamento';
    case 'pueblo': { const x = p && puebloActual(p); return x ? `Entrando en ${nombreSinNivel(x)}` : 'Entrando en el pueblo'; }
    case 'avanzada': { const x = p && avanzadaActual(p); return `Entrando en ${nombreConArticulo(x?.etapa ?? 1)}`; }
    default: return 'Cargando la partida';
  }
}

/** La vista recién montada ya se ve: lo que tarde su promesa (si la tiene) y dos fotogramas más, para que haya pintado al menos uno. */
async function vistaLista(): Promise<void> {
  const pendiente = listoDeLaVista;
  listoDeLaVista = null;
  if (pendiente) await pendiente.catch(() => {});
  await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
}

function enrutar(): void {
  // en batalla el mundo está desmontado y no se vuelve a montar hasta salir de ella
  if (enBatalla) return;
  const destino = pantallaActual();
  if (destino !== pantallaMontada) {
    ventanaSalidaAbierta = false;
    const conCarga = hayQueCargar(pantallaMontada, destino);
    if (conCarga) cargar(VISTA_DE_PANTALLA[destino] ?? null, tituloDeCarga(destino));
    else if (cargaAbierta()) cerrarCarga();
    listoDeLaVista = null;
    montar(destino);
    pantallaMontada = destino;
    // Saliendo al mundo, la pantalla de carga espera además a lo que cambió en el mapa mientras estaba cerrado.
    const mapaAlDia = seguirLoQueSeMira();
    // «cargando» es solo la espera de la proyección: la pantalla sigue hasta que se monte la vista de verdad.
    if (conCarga && destino !== 'cargando') void vistaLista().then(() => mapaAlDia).then(cerrarCarga);
  }
  refrescarPantalla(destino);
}

async function cerrarSesionYVolverALogin(mensaje?: string): Promise<void> {
  // Se desmonta la pantalla de juego ahora (su 3D, sus temporizadores): si se dejaba para el siguiente `montar`, lo hacía al entrar con otra
  // cuenta, con el DOM ya cambiado.
  try { limpiarPantalla?.(); } catch (e) { console.error(e); }
  limpiarPantalla = null;
  await salirDelMundo();
  // el «Cerrar sesión» del jugador anula además su token en el servidor; una sesión que caducó, no
  cerrarSesion(mensaje === undefined);
  reiniciarAvisos();
  reiniciarCronica();
  reiniciarFinal();
  quitarCapaSocial();
  estadoCliente.usuarioActivo = '';
  estadoCliente.proyeccionUltima = null;
  estadoCliente.sinHeroe = false;
  pantallaMontada = 'login';
  renderVistaLogin(mensaje);
}

/** Los canales de tiempo real que interesan con esta proyección: lo global, lo que te nombra a ti y lo de cada plaza de tu Facción que conoces. */
function canalesDe(p: ProyeccionJugador): string[] {
  const plazas = new Set([
    ...p.asentamientos.filter((a) => a.faccionId === p.faccionId).map((a) => a.id),
    ...p.asentamientosAvistados.filter((a) => a.faccionId === p.faccionId).map((a) => a.id),
    ...p.asentamientosConocidos.filter((a) => a.faccionId === p.faccionId).map((a) => a.asentamientoId),
  ]);
  return ['mapa/general', `heroe/${p.heroeId}`, ...[...plazas].map((id) => `asentamiento/${id}`)];
}

/** Un evento por el WebSocket solo avisa: se pide la proyección (y con ella el cursor de eventos) al momento, en vez de esperar al sondeo. Los
 * eventos llegan en ráfagas (un tick narra varios), así que se agrupan en un solo refresco. */
let refrescoPorEvento: ReturnType<typeof setTimeout> | undefined;
function alEventoDelServidor(): void {
  if (enBatalla) return; // en batalla no se pide nada del mundo; al salir se pide todo
  // Un refresco a los 250 ms del primer cambio, y los que lleguen mientras tanto entran en él. Antes cada cambio volvía a esperar 250 ms: con
  // muchos héroes en marcha los cambios llegan seguidos y el refresco se iba retrasando sin llegar nunca.
  if (refrescoPorEvento !== undefined) return;
  refrescoPorEvento = setTimeout(() => {
    refrescoPorEvento = undefined;
    if (estadoCliente.usuarioActivo) void refrescarDatosJuego().catch(() => {});
  }, 250);
}

/** Un aviso grabado en piedra que tapa el juego. Su CSS, `estilos/entrada.css`. */
const ponerEstela = (id: string, dib: string, titulo: string, texto: string, mas: string): void =>
  document.body.insertAdjacentHTML('beforeend', `<div id="${id}" class="ent ent-aviso"><div class="ent-estela">${dibujo(dib)}<h1>${titulo}</h1><p>${texto}</p>${mas}</div></div>`);

/** La partida se abrió en otra pestaña con la misma cuenta: el servidor admite una sola sesión por cuenta y cerró esta. Se queda quieta (si se
 * reconectara sola, echaría a la otra, y así sin parar) hasta que el jugador elija seguir aquí, lo que a su vez cierra la otra. */
function mostrarSesionReemplazada(): void {
  if (document.querySelector('#sesion-reemplazada')) return;
  ponerEstela('sesion-reemplazada', 'dos', 'Estás jugando en otra pestaña', 'Solo puede haber una abierta por cuenta, y la última que abres es la que vale.', '<button type="button" id="btn-seguir-aqui" class="acto fuerte ent-gran">Jugar en esta</button>');
  document.querySelector('#btn-seguir-aqui')?.addEventListener('click', () => {
    document.querySelector('#sesion-reemplazada')?.remove();
    retomarSesion();
    void refrescarDatosJuego().catch(() => {});
  });
}

/** El servidor se ha parado (un despliegue o un reinicio): la sesión no se reconecta. Se pregunta cada 10-20 s si ha vuelto y entonces se recarga
 * la página tras 0-30 s, que trae el cliente nuevo si lo hay; el azar reparte la vuelta de todos para no tumbar el servidor recién arrancado. */
function mostrarServidorReiniciando(): void {
  if (document.querySelector('#servidor-reiniciando')) return;
  ponerEstela('servidor-reiniciando', 'o-obra', 'El servidor está en mantenimiento', 'Tu partida está a salvo. Esta página volverá sola en cuanto acabe.', '<span class="ent-tres"><i></i><i></i><i></i></span>');
  const espera = () => 10_000 + Math.random() * 10_000;
  const probar = async (): Promise<void> => {
    if (await servidorDisponible()) setTimeout(() => location.reload(), Math.random() * 30_000);
    else setTimeout(() => void probar(), espera());
  };
  setTimeout(() => void probar(), espera());
}

/** Al asignarse una batalla del héroe, los dos bandos ven 10 s el aviso y entran a la fuerza al acabar (o antes, con el botón). */
// shortcut: la cuenta empieza cuando este cliente recibe la asignación, no a la vez en los dos; con un instante del motor en la asignación, contar desde él
const ENTRAR_EN_S = 10;
function alAsignarBatalla(b: Batalla): void {
  const ataco = !!b.iniciadaPor && b.iniciadaPor === estadoCliente.proyeccionUltima?.heroeId;
  avisarDeTuBatalla(ataco ? 'Vas a la batalla' : '¡Te atacan!', ENTRAR_EN_S, () => abrirLaBatalla(b));
}

/** En batalla: el mundo está desmontado (Víctor, 2026-12-16) y no se vuelve a montar hasta salir de ella. */
let enBatalla = false;

/** La batalla del héroe, en una pantalla aparte que no se cierra hasta que acaba: al entrar se desmonta el mundo (su 3D, su bucle de dibujo y su
 * sondeo) para dejarle a la batalla la memoria y la tarjeta gráfica, con pantalla de carga hasta que llega el campo; al salir se vuelve a montar
 * con la suya. Lo que quede del mundo en la página no se ve (style.css). El servidor de batallas es `VITE_BATALLAS` o, sin ella, el mismo host en
 * el 8790. */
// shortcut: un solo servidor de batallas para todas, no la instancia de la asignación; con Render (fase 4), la de `asignacionPropia.instancia`
function abrirLaBatalla(b: Batalla): void {
  if (enBatalla || !b.ticket) return;
  enBatalla = true;
  const nombreFaccion = (id: string | null) => (id && estadoCliente.proyeccionUltima?.facciones.find((f) => f.id === id)?.nombre) || '';
  cargar(null, 'Entrando en la batalla', htmlEntrar(b.ticket, estadoCliente.proyeccionUltima?.heroeId ?? '', nombreFaccion));
  desmontarPantalla();
  app.innerHTML = '';
  pantallaMontada = null;
  document.body.insertAdjacentHTML('beforeend', '<div id="batalla" style="position:fixed;inset:0;z-index:900;background:#000"></div>');
  const caja = document.querySelector('#batalla') as HTMLElement;
  cambiarLugarDelChat();
  void import('./batalla/vista').then(({ abrirBatalla }) => abrirBatalla(caja, {
    url: import.meta.env.VITE_BATALLAS ?? `ws://${location.hostname}:8790`, battleId: b.id, token: b.asignacionPropia!.token, ticket: b.ticket!,
    nombreFaccion,
    escudo: (id) => { const p = estadoCliente.proyeccionUltima; return p ? escudoDe(p, id, 32) : ''; },
    alListo: cerrarCarga,
    alSalir: () => {
      caja.remove();
      enBatalla = false;
      cambiarLugarDelChat();
      enrutar(); // el mundo se vuelve a montar ya, con su pantalla de carga, con lo último que se sabía
      void refrescarDatosJuego().catch(() => {});
    },
  }));
}

function arrancar(): void {
  document.body.insertAdjacentHTML('afterbegin', svgFormas());
  montarPanelRendimiento(); // F10: panel de rendimiento (solo mide abierto)
  // F4: órdenes de administración con otra cuenta; solo de pruebas, fuera del paquete de producción (Víctor, 2026-12-13)
  if (import.meta.env.DEV) void import('./ui/panelAdmin').then(({ montarPanelAdmin }) => montarPanelAdmin({ entrar: entrarComoAdmin, datos: datosParaAdmin }));
  window.addEventListener('hashchange', enrutar);
  const repintarTodo = (): void => { const p = estadoCliente.proyeccionUltima; if (p) void dibujarPantallaSegunModo(p); };
  repintarConDatos(repintarTodo);
  alEventoTiempoReal(alEventoDelServidor);
  alTickDeMundo(alEventoDelServidor); // el tick del reloj de mundo avisa de que hay que pedir la proyección (backend 4e037c4)
  alLlegarInforme(abrirAvisos);
  cablearPrisa({
    ejecutar: ejecutarYRefrescar, abrirAvisos: () => abrirAvisos(), alCambiar: () => renderPanelJugador(),
    verEjercito: (id) => {
      const e = estadoCliente.proyeccionUltima?.ejercitosAvistados.find((x) => x.id === id);
      if (!e) return;
      if (panelJugador !== null) { panelJugador = null; renderPanelJugador(true); }
      if (!document.querySelector('.mu-carta')) return alternarVistaMapa(true, e.posicionActual);
      seleccionMapa = { tipo: 'ejercitoAjeno', id };
      renderSeleccionMapa();
    },
  });
  alSesionReemplazada(mostrarSesionReemplazada);
  alServidorReiniciando(mostrarServidorReiniciando);
  alBatallaAsignada(alAsignarBatalla);
  alCambiarAvisos(() => renderPanelJugador());
  // Cerrar la pestaña o la ventana cierra el socket de presencia (lo haría el navegador, pero así es explícito y también vale al recargar).
  window.addEventListener('pagehide', () => cerrarPresencia());
  void cargarCatalogoDeCarga(); // los consejos de las pantallas de carga y sus imágenes, ya precargados para la primera
  const sesion = cargarSesionLocal();
  if (sesion) {
    estadoCliente.usuarioActivo = sesion.usuario;
    estadoCliente.gameIdActivo = sesion.gameId;
  }
  enrutar();
  if (sesion?.gameId) {
    // Al recargar el nombre no está en la sesión: se pide a la lista y se pone en la cabecera cuando llega.
    void listarPartidas().then((lista) => {
      estadoCliente.nombrePartidaActiva = lista.find((x) => x.gameId === sesion.gameId)?.nombre ?? '';
      const el = document.querySelector('.game-id strong');
      if (el) el.textContent = estadoCliente.nombrePartidaActiva || sesion.gameId;
    }).catch(() => undefined);
    void refrescarDatosJuego().catch(() => cerrarSesionYVolverALogin('La sesión previa expiró o el servidor fue reiniciado.'));
  }
}

arrancar();
