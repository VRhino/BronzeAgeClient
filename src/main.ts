import { textoTiempoHasta, velocidadEstimadaDeColumna } from './mundo/tiempoDeMarcha';
import type { Batalla } from './contrato/gen/bronzeage/v1/battle_pb';
import { htmlIndicadorVelocidad } from './ui/velocidadColumna';
import { textoDeEspera, vueltaABase } from './ui/volverABase';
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
  radioDePuerta,
  costoDeRefundacion,
  distanciasDeFundar,
  nivelesBandidos,
  registrarCuenta,
  radioDeVision,
  radioDeEncuentro,
  radioDeProteccionMercenarios,
  radioZonaInicial,
  instanteDeMundo,
  proyeccionAlInstante,
  obtenerMapa,
  edificiosMilitaresDeCampamento,
  tropasReclutables,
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
import { montarEleccionCampamento } from './ui/eleccionCampamento';
import { nombreDeCampamento, nombresDeCampamentosDelMapa } from './mundo/analisisCampamento';
import { bandidosEnElMapa } from './mundo/bandidos';
import { pintarVentanaSalida, reiniciarVentanaSalida, type LugarDeSalida } from './ui/ventanaSalida';
import { minutosHerido } from './ui/panelHeroe';
import { ambitoBase, baseOcupada, cablearBasePersonal, htmlBasePersonal } from './ui/basePersonal';
import { htmlBarraJugador, type PanelJugador } from './ui/barraJugador';
import { edificioBajoCursor, pintarAsentamiento, pintarMiradas, pintarPrevisualizacionFundacion, pintarTerreno, type CapasTematicas } from './render';
import { capasDelMapa, colorDeFertilidad, distanciaDeCarga, fijarCultivoDeLaCapa, type CapasDelMapa } from './mundo/capasDelMapa';
import { cablearCapas, cultivoVisible, htmlCapas } from './ui/capasMapa';
import { EDIFICIO_NOMBRE, RECURSO_NOMBRE } from './paletas';
import type { Alijo, Asentamiento, AsentamientoAvistado, AvanzadaDeMapa, CampamentoBandido, CampamentoMercenarios, CampamentoParaElegir, EscenaCampamento, Faccion, ParamsCrearHeroe, PuebloDeMapa, Sigilo } from './tiposDominio';
import { svgSigilo } from './sigilo/sigilo';
import { alCargarSigilos } from './sigilo/lienzo';
import { anchoDeParteCampamento, cablearCampamento, campamentoActual, htmlSeccionCampamento, seccionesDeCampamento, type SeccionCampamento } from './ui/pantallaCampamento';
import { nombreDePiezaCampamento, svgPlanoCampamento } from './ui/planoCampamento';
import { nombreDePiezaPueblo, svgPlanoPueblo } from './ui/planoPueblo';
import type { MapaGenerado } from './terreno';
import { estadoCliente, medirRitmoDeMundo, textoEnTiempoReal } from './ui/estadoCliente';
import { clasificadorDeParcelas, parcelasAlFundar, resumenRecursosFundacion, sitiosDeAldeaAlFundar } from './ui/pestanaAsentamientos';
import { cablearListaDiplomacia, cablearPlazasFaccion, elegirFaccion, elegirPiezaSigilo, olvidarSigiloEnCreacion, sigiloEnCreacion, fijarOcultarBots, htmlLateralFaccion, htmlListaFacciones, ocultarBotsAlPedirIngreso, PESTANAS_FACCION, renderPestanaFaccion, type PestanaFaccion } from './ui/pestanaFaccion';
import { cablearAnexion } from './ui/panelAnexion';
import { cablearFusion } from './ui/panelFusion';
import { cablearAdmision } from './ui/panelAdmision';
import { cablearAvisoSaqueo } from './ui/avisoSaqueo';
import { esSaqueo, impideUnirseASaqueo } from './ui/saqueo';
import { cablearFichaBatalla, cablearFichaFormacion, formacionesVisibles, htmlFichaBatalla, htmlFichaFormacion } from './ui/panelBatalla';
import { cablearPanelEjercito, ejercitosDeLaFaccion, htmlEjercitosFaccion, htmlFichaEjercito, htmlPanelEjercito, peticionesNuevas } from './ui/ejercitos';
import { invalidar, olvidarEdicion, pintar, vaciar } from './ui/repintado';
import { SUBPESTANA_GUARNICION } from './ui/panelGuarnicion';
import { ayuda } from './ui/ayuda';
import { htmlInformeDeInspeccion } from './ui/interaccionAjena';
import { cablearPanelObras, construidoAlClicar, cuantosConstruidos, elegirGrupoDe, htmlConstruidosVentana, htmlConstruir, minutosDeObra } from './ui/panelObras';
import { cablearTesoreria, htmlReservaRecursos } from './ui/panelTesoreria';
import { cablearPausarConsumo, pausaConsumo } from './ui/consumoPausado';
import { cablearRaciones, htmlComoCome, htmlDespensa, htmlMantenimiento, htmlRaciones } from './ui/raciones';
import { montarPanelRendimiento } from './ui/panelRendimiento';
import { armeriaDeCampamento, cablearArmeria, htmlArmeria, htmlArmeriaDeCampamento, pestanasDeArmeria } from './ui/armeria';
import { cablearDetalleEdificio, cablearProduccionYRecetas, cablearVistaCiudad, confirmarCancelarObra, edificioElegidoEn, edificioSeleccionado, elegirEdificio, htmlCabeceraEdificio, htmlDetalleEdificio, htmlExtraccion, htmlRecetas, htmlTooltipEdificio, repintarFicha } from './ui/vistaCiudad';
import { campamentoEnVista } from './ciudad3d/campamento';
import { puebloEnVista } from './ciudad3d/pueblo';
import { aldeaDeVisita } from './batalla/campo/aldea';
import { avanzadaEnVista, svgPlanoAvanzada } from './ciudad3d/avanzada';
import { dejarDeSeguir, puedeSeguir, quienSigo, seguirA } from './ui/seguir';
import { almacenDelPie, avanzadaActual, cablearAvanzada, faccionAmiga, htmlParteAvanzada, iconoDeAvanzada, madreDe, nombreDeEtapa, partesDeAvanzada, type ParteAvanzada } from './ui/avanzadas';
import { ciudadEnVista } from './ciudad3d/estado';
import { encuadreDeSvg, Minimapa } from './ciudad3d/minimapa';
import { VistaCiudad3D, type MurallaElegida } from './ciudad3d/vista';
import { colorDelSueloEn } from './mundo/pintarArtefacto';
import { barraAvance, cuentaAtras } from './ui/juegoVisual';
import { iconoEdificio } from './ui/iconosEdificio';
import { cablearPlegables } from './ui/plegable';
import { FICHAS_MAPA_EXTRA, SELECTORES_MAPA_EXTRA, SUBPESTANAS_CENTRO_EXTRA, SUBPESTANAS_MERCADO_EXTRA, type ContextoPlaza, type SubpestanaPlaza } from './ui/ganchos';
import { abrirEleccionClic, cerrarEleccionClic, eleccionClicAbierta, sinRepetir, type ObjetoDelClic } from './ui/eleccionClic';
import { montarAcceso } from './ui/pantallaAcceso';
import { montarPartidas } from './ui/pantallaPartidas';
import { cablearCaravanas, cablearOrdenes, cablearRutas, htmlCaravanas, htmlOrdenes, htmlRutas, nombreDeCaravana } from './ui/panelMercado';
import { cablearReclutamiento, htmlReclutamiento } from './ui/reclutamiento';
import { peticionesNuevasConv } from './ui/convocatoria';
import { cablearUnirseDesdePlaza, ejercitosParaUnirse, htmlUnirseDesdePlaza } from './ui/unirseDesdePlaza';
import { cablearCargos } from './ui/panelCargos';
import { cablearDiplomacia } from './ui/panelDiplomacia';
import { instalarZoomPan, type ControlMapa } from './ui/pantallaMapa';
import { radioDelMapa } from './mundo/tamanos';
import { agarre, fijarEscalaDeAgarre } from './ui/agarre';
import { algoSeMueve, estadoDesdeProyeccion, type EstadoVista, type FundacionEnVista, type RadiosDeVision } from './mundo3d/estado';
import { fuenteDesdeMapa, fuenteDesdeRelieve } from './mundo3d/fuente';
import { mundoDesde } from './batalla/campo/mundo';
import type { Relieve } from './mundo/relieve';
import { VistaMundo3D } from './mundo3d/vista';
import { navegacionDesdeGrafo, type Navegacion } from './mundo3d/rejilla';
import { guardarVistaMapa, leerVistaMapa } from './ui/vistaMapaGuardada';
import { cablearFundacionDePlaza, fundacionLista, htmlFundacionDePlaza } from './ui/panelFundacionDePlaza';
import { cablearPoblacion, htmlPoblacion } from './ui/pestanaPoblacion';
import { htmlCabeceraNivel, htmlExplicacionRinde, PESTANAS_NIVEL } from './ui/ventanaNivel';
import { cablearCronica, htmlCronica, reiniciarCronica, soltarCronica } from './ui/cronica';
import { actualizarCapaSocial, cambiarLugarDelChat, quitarCapaSocial, susurrarAAmigo } from './ui/capaSocial';
import { cablearCompania, htmlCompania, pendientesDeCompania, type PestanaCompania } from './ui/compania';
import { alCambiarAvisos, alLlegarInforme, avisarDeEventos, avisosNoLeidos, hayPeligroSinLeer, historialDeAvisos, mostrar as mostrarAviso, reiniciarAvisos } from './ui/avisos';
import { htmlInforme, textoDeBotin, type InformeDeCombate } from './ui/informeCombate';
import { cablearAvisos, htmlAvisos } from './ui/panelAvisos';
import { cablearTecnologia, htmlTecnologia } from './ui/panelTecnologia';
import { cablearColumna, htmlColumna } from './ui/panelColumna';
import { cablearAlmacenes, htmlAlmacenes, sitioDePlaza, sitioPersonal, sitiosDentroDePlaza } from './ui/almacenPuerta';
import { cablearPanelIntel, renderPanelIntel } from './ui/panelIntel';
import { cablearMercenariosDeRegion, htmlMercenariosDeRegion, tabernaActiva } from './ui/tabernaRegion';
import { cablearMercadoDePlaza, htmlMercadoDePlaza } from './ui/mercadoDePlaza';
import { svgPlanoBandidos } from './ui/planoBandidos';
import { htmlCupoBandidos } from './ui/cupoBandidos';
import { HTML_VENTANA_PUERTA, abrirVentanaPuerta, cablearBotonesDeVentana, cerrarVentanaPuerta, htmlAccionesPuerta, ofrecerVentanas, pintarVentanaPuerta, ventanaPuertaAbierta, type AccionPuerta, type VentanaPuerta } from './ui/accionesPuerta';
import { caravanasALaPuerta, cablearCaravanasAdjuntas, htmlCaravanasAdjuntas } from './ui/caravanasAdjuntas';
import { tabernasDisponibles } from './ui/panelIntel';
import { catalogoDeObjetos, clasesDeHeroe } from './ui/clasesHeroe';
import { explicarError } from './ui/erroresServidor';
import { motivosParaCrearFaccion } from './ui/validarFaccion';
import { nombreDeHeroe } from './ui/nombres';
import { htmlEstados } from './ui/estados';
import { htmlFilaProteccion, motivoProtegida } from './ui/proteccionPlaza';
import { cablearInteriorPueblo, cultivosDesbloqueados, fichasDeIncidentes, hayTerritorioQueVer, htmlCuerpoPueblo, htmlTrazadoPueblo, nombreDePueblo, pestanasDePueblo, puebloActual, reglasDeAldea, selectorDePunto, type PestanaPueblo } from './ui/pueblos';
import { pintarArosDeAldea, pintarSitiosDeAldea, type Cultivo, type SitiosDeAldea } from './mundo/fertilidad';
import { htmlMiembrosFaccion } from './ui/participacion';
import { ascensoPosible, cablearCargosPlaza, htmlAscensoPlaza, htmlAutoConstruccion, htmlCargosPlaza } from './ui/panelCentro';
import { cablearVentanaAedas, hayAedasEnPlaza, htmlVentanaAedas } from './ui/ventanaAedas';
import { cablearBlasonHud, cablearEleccionBarra, htmlBlasonHud, htmlEfectosIconos, recortarEfectos, htmlEleccionBarra, htmlObrasHud, htmlOcupacion, htmlPieDePlaza, ICONO_RIEL, faltaVivienda, poblacionDelBlason, vigilarPieArriba, type BlasonHud } from './ui/hudPlaza';
import { campamentosDeDescontento, elegirPestanaOrden, htmlPestanaOrden } from './ui/ordenPublico';
import { CANDADO, htmlFilaDeRebeldes, motivoSinRetomar } from './ui/incidentes';
import { htmlBlasonInterior, htmlPlacaDeRecursos, htmlRielInterior, htmlTituloDeParte, iconoDePueblo, ICONO_CAMPAMENTO } from './ui/hudInterior';
import { columnaQuePaga } from './ui/columnaQuePaga';
import { cablearResidencia, htmlCapital, htmlResidencia } from './ui/panelResidencia';
import { cablearTablon, htmlTablon } from './ui/tablon';
import { estaContigo } from './ui/sequitoReglas';
import { cablearMercenariosPlaza, htmlMercenariosPlaza, mercenariosQuePidenAtencion, pendientesDeValorar } from './ui/mercenarios';
import { actualizarSeguimiento, cablearMisiones, elegirPestanaMisiones, htmlListaMisiones, htmlPanelMisiones, misionesPorReclamar, pintarRastreador } from './ui/misiones';
import { pintarCamino, type AccionCamino } from './ui/caminoPrimeraPlaza';
import { sitioDeFundacion, type SitioDeFundacion } from './ui/sitioDeFundacion';
import { aLaPuerta as estaALaPuerta, distanciaAlBorde } from './ui/puerta';
import { confirmar } from './ui/dialogo';
import { preguntarPendientes } from './ui/preguntasPendientes';
import { instalarMenuJugadorMovil } from './ui/menuJugadorMovil';
import { alrededor, type Zona } from './mundo/zonaMirada';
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
function ejecutarYRefrescar(tipo: string, params: object): Promise<string | null> {
  return aplicarYRefrescar(ejecutarComando(estadoCliente.gameIdActivo, tipo, params));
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

/** Lo mismo con la petición ya lanzada, para los wrappers tipados de `apiCliente.ts` (panel del héroe). */
async function aplicarYRefrescar(peticion: Promise<RespuestaComando>): Promise<string | null> {
  try {
    const respuesta = await peticion;
    if (!respuesta.resultado.ok) throw errorDeRechazo(respuesta.resultado, 'El servidor rechazó la operación.');
    await refrescarDatosJuego();
    return null;
  } catch (err) {
    return mensajeError(err);
  }
}

/** Cablea el flujo crear/unirse a Facción sobre cualquier contenedor que lleve el HTML de
 * `renderPestanaFaccion` (`ui/pestanaFaccion.ts`): lo usan el panel legacy, el riel del Mapa y la pantalla Campamento.
 * `rerender` repinta ese contenedor tras un cambio de modo (inicio/crear/pedir ingreso); un éxito va por
 * `refrescarDatosJuego`. */
function cablearFaccion(root: ParentNode, proyeccion: ProyeccionJugador, rerender: () => void): void {
  root.querySelector('#btn-crear-faccion')?.addEventListener('click', () => { estadoCliente.modoPanelFaccion = 'crear'; rerender(); });
  root.querySelector('#btn-unirse-faccion')?.addEventListener('click', () => { estadoCliente.modoPanelFaccion = 'unirse'; rerender(); });
  root.querySelector('#btn-volver-faccion')?.addEventListener('click', () => { estadoCliente.modoPanelFaccion = 'inicio'; rerender(); });

  const form = root.querySelector<HTMLFormElement>('#form-crear-faccion');
  const sigiloElegido = (): Sigilo => sigiloEnCreacion();
  /** Enseña TODOS los motivos por los que el backend rechazaría el formulario (él solo dice el primero) y apaga «Crear» mientras haya alguno. */
  const validar = (mostrar = true): string[] => {
    const motivos = motivosParaCrearFaccion(proyeccion, root.querySelector<HTMLInputElement>('#input-nombre-faccion')?.value ?? '', sigiloElegido());
    const aviso = root.querySelector('#error-faccion');
    if (aviso && mostrar) aviso.innerHTML = motivos.length > 0 ? `<ul class="faction-motivos">${motivos.map((m) => `<li>${escaparHtml(m)}</li>`).join('')}</ul>` : '';
    const crear = root.querySelector<HTMLButtonElement>('#btn-submit-crear-faccion');
    if (crear) crear.disabled = motivos.length > 0;
    return motivos;
  };
  root.querySelectorAll<HTMLButtonElement>('button[data-pieza]').forEach((cuadro) => cuadro.addEventListener('click', () => {
    const pieza = cuadro.dataset.pieza as keyof Sigilo;
    elegirPiezaSigilo(pieza, cuadro.dataset.valor ?? '');
    root.querySelectorAll(`button[data-pieza="${pieza}"]`).forEach((b) => b.classList.toggle('sigilo-opcion--elegida', b === cuadro));
    const previa = root.querySelector('#sigilo-previa');
    if (previa) previa.innerHTML = svgSigilo(sigiloElegido(), 280);
    validar();
  }));
  const nombreGrande = root.querySelector('#faccion-crear-nombre');
  root.querySelector('#input-nombre-faccion')?.addEventListener('input', (e) => {
    if (nombreGrande) nombreGrande.textContent = (e.target as HTMLInputElement).value.trim() || 'Tu facción';
    validar();
  });
  // Al abrir solo se apaga «Crear» si hace falta; los motivos salen en cuanto se toca algo.
  if (form) validar(false);
  form?.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    if (validar().length > 0) return;
    const input = root.querySelector<HTMLInputElement>('#input-nombre-faccion');
    const boton = root.querySelector<HTMLButtonElement>('#btn-submit-crear-faccion');
    const error = root.querySelector<HTMLParagraphElement>('#error-faccion');
    if (!input || !boton) return;
    boton.disabled = true;
    boton.textContent = 'Creando...';
    try {
      const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, 'crearFaccion', { nombre: input.value.trim(), sigilo: sigiloElegido() });
      if (!respuesta.resultado.ok) throw errorDeRechazo(respuesta.resultado, 'El servidor rechazó la operación.');
      estadoCliente.modoPanelFaccion = 'inicio';
      olvidarSigiloEnCreacion();
      await refrescarDatosJuego();
    } catch (err) {
      boton.disabled = false;
      boton.textContent = 'Crear facción';
      if (error) error.textContent = mensajeError(err);
    }
  });

  const lista = root.querySelector<HTMLDivElement>('#lista-facciones');
  const busqueda = root.querySelector<HTMLInputElement>('#input-buscar-faccion');
  if (lista && busqueda) {
    const pintarLista = (): void => {
      const llena = (faccion: Faccion): boolean => { const x = proyeccion.directorioFacciones?.find((y) => y.id === faccion.id); return !!x?.ciudadanosMaximo && x.ciudadanos >= x.ciudadanosMaximo; };
      const deBots = (faccion: Faccion): boolean => !!(faccion.esBot || proyeccion.directorioFacciones?.find((x) => x.id === faccion.id)?.esBot);
      const pedir = (faccion: Faccion): string => (faccion.solicitudesIds ?? []).includes(proyeccion.heroeId)
        ? `<span class="faccion-pedido-acciones"><span class="faccion-pedido">Pedido: decide su Rey</span><button class="btn-secondary btn-cancelar-solicitud" type="button" data-cancelar-solicitud="${escaparHtml(faccion.id)}">Cancelar</button></span>`
        : deBots(faccion) ? '<span class="faccion-pedido" title="Un jugador no entra en una Facción de bots">🤖 De bots</span>'
        : llena(faccion) ? '<span class="faccion-pedido" title="Su nivel no admite más miembros">Facción llena</span>'
        : `<button class="btn-join-faction" type="button" data-faccion-id="${escaparHtml(faccion.id)}">Pedir ingreso</button>`;
      lista.innerHTML = htmlListaFacciones(proyeccion, escaparHtml, { termino: busqueda.value, accion: pedir, botsAlFinal: true, sinBots: ocultarBotsAlPedirIngreso });
      lista.querySelectorAll<HTMLButtonElement>('.btn-join-faction').forEach((boton) => boton.addEventListener('click', async () => {
        boton.disabled = true;
        boton.textContent = 'Pidiendo...';
        try {
          const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, 'solicitarIngreso', { faccionId: boton.dataset.faccionId });
          if (!respuesta.resultado.ok) throw errorDeRechazo(respuesta.resultado, 'El servidor rechazó la operación.');
          boton.textContent = 'Pedido: decide su Rey';
          await refrescarDatosJuego();
        } catch (err) {
          boton.disabled = false;
          boton.textContent = 'Pedir ingreso';
          const aviso = document.createElement('p');
          aviso.className = 'faction-error';
          aviso.textContent = mensajeError(err);
          boton.parentElement?.appendChild(aviso);
        }
      }));
      // El solicitante retira su solicitud (motor, 2026-11-19); las que tenga en otras siguen.
      lista.querySelectorAll<HTMLButtonElement>('[data-cancelar-solicitud]').forEach((boton) => boton.addEventListener('click', async () => {
        boton.disabled = true;
        boton.textContent = 'Cancelando...';
        try {
          const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, 'cancelarSolicitud', { faccionId: boton.dataset.cancelarSolicitud });
          if (!respuesta.resultado.ok) throw errorDeRechazo(respuesta.resultado, 'El servidor rechazó la operación.');
          await refrescarDatosJuego();
        } catch (err) {
          boton.disabled = false;
          boton.textContent = 'Cancelar';
          const aviso = document.createElement('p');
          aviso.className = 'faction-error';
          aviso.textContent = mensajeError(err);
          boton.parentElement?.appendChild(aviso);
        }
      }));
    };
    busqueda.addEventListener('input', pintarLista);
    root.querySelector<HTMLInputElement>('#check-sin-bots')?.addEventListener('change', (ev) => { fijarOcultarBots((ev.target as HTMLInputElement).checked); pintarLista(); });
    pintarLista();
  }

  // El Rey contesta las solicitudes de ingreso (`renderPestanaFaccion`, vista de detalle).
  root.querySelectorAll<HTMLButtonElement>('[data-solicitud]').forEach((boton) => boton.addEventListener('click', async () => {
    boton.disabled = true;
    const mensaje = await ejecutarYRefrescar('responderSolicitud', { faccionId: proyeccion.faccionId, heroeId: boton.dataset.solicitud, aceptar: boton.dataset.aceptar === 'si' });
    if (mensaje) { boton.disabled = false; avisoMapa(mensaje); }
  }));

  cablearAnexion(root, proyeccion, ejecutarYRefrescar, avisoMapa);
  cablearFusion(root, proyeccion, ejecutarYRefrescar, avisoMapa);
  cablearAdmision(root, proyeccion, ejecutarYRefrescar, avisoMapa);
  cablearCargos(root, proyeccion, ejecutarYRefrescar, avisoMapa);
  cablearDiplomacia(root, proyeccion, ejecutarYRefrescar, avisoMapa);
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
 * mercenarios donde nace (Doc 1.3) sobre el mapa del mundo, con lo que tiene alrededor (`ui/eleccionCampamento.ts`), y se le pone nombre. */
function montarHeroe(): void {
  app.innerHTML = `<div class="elegir-raiz"></div><div class="elegir-pie"><button id="btn-partidas" class="text-link" type="button">Cambiar de partida</button> <button id="btn-logout" class="text-link" type="button">Cerrar sesión</button></div>`;
  document.querySelector('#btn-partidas')?.addEventListener('click', () => volverALasPartidas());
  document.querySelector('#btn-logout')?.addEventListener('click', () => cerrarSesionYVolverALogin());
  limpiarPantalla = montarEleccionCampamento(app.querySelector<HTMLElement>('.elegir-raiz')!, {
    campamentos: campamentosParaElegir,
    mapa: obtenerMapa(estadoCliente.gameIdActivo, ''),
    edificiosMilitares: () => edificiosMilitaresDeCampamento(),
    tropas: () => tropasReclutables(),
    deArranque: (t) => Boolean(catalogoDeTecnologia()?.TECNOLOGIAS[t]?.deArranque),
    clases: () => clasesDeHeroe(),
    objetos: () => catalogoDeObjetos()?.objetos ?? null,
    crear: (nombre, campamentoId, clase) => crearHeroe({ ...HEROE_PROVISIONAL, displayName: nombre, campamentoId, classDefinitionId: clase }),
    escapar: escaparHtml,
    alCargarDatos: (f) => { edificiosMilitaresDeCampamento(f); tropasReclutables(f); catalogoDeTecnologia(f); clasesDeHeroe(f); catalogoDeObjetos(f); },
  });
}

/** La ventana abierta del campamento (una de sus partes, las pestañas de antes), o ninguna: al entrar se ve el campamento entero. */
let ventanaCamp: SeccionCampamento | null = null;
/** Las partes que se abren a pantalla completa (Víctor, 2026-11-03: «mercado, tropa, mercenarios y taberna como pantalla completa»). */

/**
 * Pantalla CAMPAMENTO: dentro de un campamento de mercenarios (Doc 1.9b), donde se nace. A pantalla completa como la plaza (Víctor, 2026-11-03),
 * con su mismo esqueleto (`.plaza-3d`): el campamento en 3D detrás de todo; arriba a la izquierda, el blasón del campamento; arriba a la derecha,
 * «Salir al mundo»; al borde derecho, el rastreador de misiones; abajo, tu almacén y tu carro y, debajo, el riel con una ventana por parte (Resumen,
 * Tropa, Mercado, Mercenarios, Fondo y Taberna; Tropa, Mercado, Mercenarios y Taberna a pantalla completa); y el minimapa en la esquina. Un clic en
 * una pieza (la taberna, el mercado, el barracón…) abre su parte.
 */
function montarCampamento(): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  const campamento = proyeccion && campamentoActual(proyeccion);
  if (!proyeccion || !campamento) { montar('cargando'); return; }
  menuEsquinaAbierto = false;
  ventanaCamp = null;
  // lo de la plaza no se queda abierto por debajo (su Esc y su riel miran estas variables)
  ventanaPlaza = null;
  popBlason = null;
  app.innerHTML = `<div class="asent-screen camp-screen plaza-3d">
    ${htmlBarraJugador(proyeccion, escaparHtml)}
    <div class="asent-cuerpo">
      <div class="asent-centro">
        <div class="asent-mapa asent-mapa-3d">
          <div class="ciudad3d-escena"></div>
        </div>
      </div>
      <aside class="asent-izq">
        <div class="asent-blason"></div>
      </aside>
      <aside class="asent-der"></aside>
      <div class="asent-pie" hidden></div>
      <nav class="asent-riel" aria-label="Partes del campamento"></nav>
      <div class="asent-lienzo asent-minimapa camp-lienzo" title="Minimapa: un clic lleva la vista ahí"><div class="camp-plano"></div></div>
      <header class="asent-barra">
        <div class="asent-barra-acciones"><button id="btn-salir-mundo" class="btn-primary" type="button">Salir al mundo</button></div>
      </header>
      <section class="asent-ventana" role="dialog" aria-label="Campamento" hidden>
        <header class="asent-ventana-cab"><div class="asent-ventana-titulo"></div><button class="asent-ventana-cerrar" type="button" data-ventana-cerrar title="Cerrar (Esc)" aria-label="Cerrar">✕</button></header>
        <div class="asent-edif-cuerpo camp-lado"></div>
      </section>
    </div>
    <div class="asent-tooltip" hidden></div>
    ${HTML_VELO_SALIDA}
    <aside class="jugador-panel" hidden></aside>
    ${menuEsquinaHtml()}
  </div>`;
  vigilarPieArriba(app.querySelector<HTMLElement>('.plaza-3d'));
  const contenedor = app.querySelector<HTMLElement>('.asent-screen')!;
  cablearMenuEsquina(contenedor);
  cablearBarraJugador(contenedor);
  contenedor.querySelector('#btn-salir-mundo')?.addEventListener('click', abrirVentanaSalida);
  contenedor.querySelector('[data-ventana-cerrar]')?.addEventListener('click', () => abrirParteCampamento(null));
  // Sin tiempo real de datos, el campamento (mercado, fondo, avisos) se pone al día con el mismo sondeo suave que el asentamiento.
  let sondeando = false;
  const sondeo = setInterval(() => {
    if (sondeando || !document.querySelector('.camp-screen') || !hayQueSondear()) return;
    sondeando = true;
    void refrescarDatosJuego().catch(() => {}).finally(() => { sondeando = false; });
  }, 3000);
  montarCampamento3D(contenedor);
  limpiarPantalla = () => { clearInterval(sondeo); desmontarCampamento3D(); };
}

/** Abre una parte del campamento en su ventana (o ninguna) y repinta. */
function abrirParteCampamento(parte: SeccionCampamento | null): void {
  ventanaCamp = parte;
  const p = estadoCliente.proyeccionUltima, c = p && campamentoActual(p);
  if (p && c) pintarCampamento(p, c);
}

/** La vista 3D del campamento donde estás (`ciudad3d/campamento.ts`), con la planta en SVG de minimapa; y la planta que se dibuja ahora. */
let campamento3d: { vista: VistaCiudad3D; minimapa: Minimapa; plano: string; suelo: boolean } | null = null;

/** La pestaña del campamento que lleva a lo que se hace en cada pieza. */
const SECCION_DE_PIEZA: Record<string, SeccionCampamento> = {
  taberna: 'taberna', mercado: 'mercado', puestoMercado: 'mercado', barracon: 'tropa', plazaDeArmas: 'tropa', caballerizas: 'tropa', galeriaDeTiro: 'tropa',
};

/** Monta la vista 3D en el centro del campamento. Sin WebGL, la planta en SVG se queda en grande, como antes. */
function montarCampamento3D(contenedor: HTMLElement): void {
  desmontarCampamento3D();
  const escena = contenedor.querySelector<HTMLElement>('.ciudad3d-escena');
  const plano = contenedor.querySelector<HTMLElement>('.camp-plano');
  const tooltip = contenedor.querySelector<HTMLElement>('.asent-tooltip');
  if (!escena || !plano) return;
  const minimapa = new Minimapa(plano);
  try {
    const vista: VistaCiudad3D = new VistaCiudad3D(escena, {
      alElegir: (id) => {
        const pieza = id ? vista.ciudadActual()?.edificios.find((e) => e.id === id) : undefined;
        vista.seleccionar(pieza ? { id: pieza.id, tipo: pieza.tipo } : null);
        // elegir una pieza abre la ventana de lo que se hace en ella
        const seccion = pieza && SECCION_DE_PIEZA[pieza.tipo];
        const p = estadoCliente.proyeccionUltima, c = p && campamentoActual(p);
        if (seccion && p && c && seccionesDeCampamento(p, c).some((x) => x.id === seccion) && seccion !== ventanaCamp) abrirParteCampamento(seccion);
      },
      alPasar: (id, evento) => {
        const pieza = id ? vista.ciudadActual()?.edificios.find((e) => e.id === id) : undefined;
        if (!tooltip) return;
        if (!pieza || !evento) { tooltip.hidden = true; return; }
        tooltip.innerHTML = `<strong>${escaparHtml(nombreDePiezaCampamento(pieza.tipo))}</strong>`;
        tooltip.hidden = false;
        tooltip.style.left = `${Math.min(window.innerWidth - tooltip.offsetWidth - 8, evento.clientX + 14)}px`;
        tooltip.style.top = `${Math.min(window.innerHeight - tooltip.offsetHeight - 8, evento.clientY + 14)}px`;
      },
      alMover: (huella) => minimapa.fijarHuella(huella),
    });
    plano.parentElement?.addEventListener('click', (evento) => vista.centrar(minimapa.puntoLocal(evento)));
    campamento3d = { vista, minimapa, plano: '', suelo: false };
  } catch (error) {
    console.warn('Sin WebGL para el campamento en 3D; queda la planta en 2D.', error);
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

function desmontarCampamento3D(): void {
  campamento3d?.vista.destruir();
  campamento3d?.minimapa.destruir();
  campamento3d = null;
}

/** Pone en la vista 3D la planta del campamento (solo si cambió) y el color del terreno donde está. */
function pintarCampamento3D(p: ProyeccionJugador, campamento: CampamentoMercenarios, escena: EscenaCampamento, plano: string): void {
  const c3 = campamento3d;
  if (!c3) return;
  if (c3.plano !== plano) {
    c3.plano = plano;
    c3.vista.fijar(campamentoEnVista(escena, { instante: p.instante }));
    const encuadre = encuadreDeSvg(document.querySelector<SVGSVGElement>('.camp-plano svg'));
    if (encuadre) c3.minimapa.fijarEncuadre(encuadre);
  }
  if (!c3.suelo) {
    c3.suelo = true;
    void sincronizarMapa(p.mapaId).then((mapa) => {
      const suelo = colorDelSueloEn(mapa, campamento.posicion);
      if (campamento3d === c3) c3.vista.fijarMundo(campamento.posicion, mapa.config.ancho, mapa.config.alto);
      void mundoDeBatalla(mapa).then((w) => { if (w && campamento3d === c3) c3.vista.fijarTerreno(w); });
      if (suelo && campamento3d === c3) c3.vista.fijarSuelo((suelo[0] << 16) | (suelo[1] << 8) | suelo[2]);
    }).catch(() => {});
  }
}

/** La ventana abierta del pueblo (una de sus partes), o ninguna. */
let ventanaPueblo: PestanaPueblo | null = null;

/**
 * Pantalla de DENTRO DE UN PUEBLO o una aldea (`entrarEnPueblo`), a pantalla completa como la plaza (Víctor, 2026-11-03) y con su esqueleto
 * (`.plaza-3d`): el pueblo en 3D detrás de todo (o, sin planta del motor o sin WebGL, el anillo de huecos de siempre en el centro); arriba a la
 * izquierda, el blasón con lo que es y de quién; abajo, su almacén y, debajo, el riel con una ventana por parte (Resumen, Guarnición, Acarreo y
 * Carga); en la esquina, el minimapa. «Salir al mundo» abre la ventana común.
 */
function montarPueblo(): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  const pueblo = proyeccion && puebloActual(proyeccion);
  if (!proyeccion || !pueblo) { montar('cargando'); return; }
  menuEsquinaAbierto = false;
  ventanaPueblo = null;
  ventanaPlaza = null;
  popBlason = null;
  app.innerHTML = `<div class="asent-screen pueblo-screen plaza-3d">
    ${htmlBarraJugador(proyeccion, escaparHtml)}
    <div class="asent-cuerpo">
      <div class="asent-centro">
        <div class="asent-mapa pueblo-mapa">
          <div class="ciudad3d-escena" hidden></div>
          <div class="asent-lienzo pueblo-lienzo"></div>
        </div>
      </div>
      <aside class="asent-izq">
        <div class="asent-blason"></div>
      </aside>
      <aside class="asent-der"></aside>
      <p class="pueblo-aviso-batalla" hidden>Lo están atacando: si sigues dentro, defiendes.</p>
      <div class="asent-pie pueblo-almacen" hidden></div>
      <nav class="asent-riel" aria-label="Partes del pueblo"></nav>
      <div class="asent-lienzo asent-minimapa pueblo-mini" title="Minimapa: un clic lleva la vista ahí" hidden><div class="pueblo-plano"></div></div>
      <header class="asent-barra">
        <div class="asent-barra-acciones"><button id="btn-salir-mundo" class="btn-primary" type="button">Salir al mundo</button></div>
      </header>
      <section class="asent-ventana" role="dialog" aria-label="Pueblo" hidden>
        <header class="asent-ventana-cab"><div class="asent-ventana-titulo"></div><button class="asent-ventana-cerrar" type="button" data-ventana-cerrar title="Cerrar (Esc)" aria-label="Cerrar">✕</button></header>
        <div class="asent-edif-cuerpo pueblo-lado"></div>
      </section>
    </div>
    <div class="asent-tooltip" hidden></div>
    ${HTML_VELO_SALIDA}
    <aside class="jugador-panel" hidden></aside>
    ${menuEsquinaHtml()}
  </div>`;
  vigilarPieArriba(app.querySelector<HTMLElement>('.plaza-3d'));
  const contenedor = app.querySelector<HTMLElement>('.asent-screen')!;
  cablearMenuEsquina(contenedor);
  cablearBarraJugador(contenedor);
  contenedor.querySelector('#btn-salir-mundo')?.addEventListener('click', abrirVentanaSalida);
  contenedor.querySelector('[data-ventana-cerrar]')?.addEventListener('click', () => abrirPartePueblo(null));
  let sondeando = false;
  const sondeo = setInterval(() => {
    if (sondeando || !document.querySelector('.pueblo-screen') || !hayQueSondear()) return;
    sondeando = true;
    void refrescarDatosJuego().catch(() => {}).finally(() => { sondeando = false; });
  }, 3000);
  limpiarPantalla = () => { clearInterval(sondeo); desmontarPueblo3D(); };
}

/** Abre una parte del pueblo en su ventana (o ninguna) y repinta. */
function abrirPartePueblo(parte: PestanaPueblo | null): void {
  ventanaPueblo = parte;
  const p = estadoCliente.proyeccionUltima;
  if (p) pintarPueblo(p);
}

// Esc cierra la ventana abierta del campamento o del pueblo (la de la plaza tiene su propio Esc).
instalarMenuJugadorMovil();
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || ventanaSalidaAbierta || document.querySelector('.dialogo-velo, .eleccion-clic')) return;
  if (ventanaCamp && document.querySelector('.camp-screen')) abrirParteCampamento(null);
  else if (ventanaPueblo && document.querySelector('.pueblo-screen')) abrirPartePueblo(null);
});

/** La vista 3D del pueblo donde estás (`ciudad3d/pueblo.ts`), con la planta en SVG de minimapa; la planta que se dibuja y si ya tiene su suelo. */
let pueblo3d: { vista: VistaCiudad3D; minimapa: Minimapa; plano: string; suelo: boolean } | null = null;
/** Ya se probó y no hay WebGL: el pueblo se queda con su anillo de huecos. */
let pueblo3dSinWebgl = false;

/** Monta la vista 3D en el centro del pueblo, si no lo está. Devuelve si hay vista 3D. */
function montarPueblo3D(mapa: HTMLElement): boolean {
  if (pueblo3d) return true;
  const escena = mapa.querySelector<HTMLElement>('.ciudad3d-escena');
  const plano = app.querySelector<HTMLElement>('.pueblo-plano');
  const tooltip = app.querySelector<HTMLElement>('.asent-tooltip');
  if (pueblo3dSinWebgl || !escena || !plano) return false;
  const minimapa = new Minimapa(plano);
  try {
    const vista: VistaCiudad3D = new VistaCiudad3D(escena, {
      alElegir: (id) => {
        const pieza = id ? vista.ciudadActual()?.edificios.find((e) => e.id === id) : undefined;
        vista.seleccionar(pieza ? { id: pieza.id, tipo: pieza.tipo } : null);
      },
      alPasar: (id, evento) => {
        const pieza = id ? vista.ciudadActual()?.edificios.find((e) => e.id === id) : undefined;
        if (!tooltip) return;
        if (!pieza || !evento) { tooltip.hidden = true; return; }
        tooltip.innerHTML = `<strong>${escaparHtml(nombreDePiezaPueblo(pieza.tipo, pieza.cultivo))}</strong>`;
        tooltip.hidden = false;
        tooltip.style.left = `${Math.min(window.innerWidth - tooltip.offsetWidth - 8, evento.clientX + 14)}px`;
        tooltip.style.top = `${Math.min(window.innerHeight - tooltip.offsetHeight - 8, evento.clientY + 14)}px`;
      },
      alMover: (huella) => minimapa.fijarHuella(huella),
    });
    plano.parentElement?.addEventListener('click', (evento) => vista.centrar(minimapa.puntoLocal(evento)));
    pueblo3d = { vista, minimapa, plano: '', suelo: false };
    return true;
  } catch (error) {
    console.warn('Sin WebGL para el pueblo en 3D; queda el trazado en 2D.', error);
    minimapa.destruir();
    pueblo3dSinWebgl = true;
    return false;
  }
}

function desmontarPueblo3D(): void {
  pueblo3d?.vista.destruir();
  pueblo3d?.minimapa.destruir();
  pueblo3d = null;
}

/** El centro del pueblo: la vista 3D con su planta de minimapa si el motor la manda (y hay WebGL), si no el anillo de huecos. */
function pintarCentroPueblo(p: ProyeccionJugador, pueblo: PuebloDeMapa): void {
  const mapa = app.querySelector<HTMLElement>('.pueblo-mapa');
  const lienzo = mapa?.querySelector<HTMLElement>('.pueblo-lienzo');
  const escenaEl = mapa?.querySelector<HTMLElement>('.ciudad3d-escena');
  const mini = app.querySelector<HTMLElement>('.pueblo-mini');
  const planoEl = mini?.querySelector<HTMLElement>('.pueblo-plano');
  const aviso = app.querySelector<HTMLElement>('.pueblo-aviso-batalla');
  if (!mapa || !lienzo || !escenaEl || !mini || !planoEl) return;
  const delMotor = p.escenasPueblo.find((e) => e.puebloId === pueblo.id), opciones = { instante: p.instante, epoca: delMotor?.estiloEpocaMadre };
  // las aldeas de cultivo y las ganaderas de nivel 1 a 3, con la planta de la batalla (la del motor no se usa)
  const visita = delMotor && pueblo.nivelAldea ? aldeaDeVisita(delMotor, pueblo.nivelAldea, opciones) : null, escena = visita?.escena ?? delMotor;
  const plano = escena ? svgPlanoPueblo(escena) : '';
  const en3d = Boolean(escena && plano) && montarPueblo3D(mapa);
  mapa.classList.toggle('asent-mapa-3d', en3d);
  app.querySelector('.pueblo-screen')?.classList.toggle('sin-3d', !en3d);
  escenaEl.hidden = !en3d;
  mini.hidden = !en3d;
  lienzo.hidden = en3d;
  if (aviso) aviso.hidden = !(en3d && pueblo.batallaId);
  if (!en3d || !escena || !pueblo3d) { pintar(lienzo, htmlTrazadoPueblo(p, pueblo, escaparHtml), undefined, 'pueblo-trazado'); return; }
  const c3 = pueblo3d;
  if (c3.plano !== plano) {
    c3.plano = plano;
    planoEl.innerHTML = plano;
    c3.vista.fijar(visita?.ciudad ?? puebloEnVista(escena, opciones));
    const encuadre = encuadreDeSvg(planoEl.querySelector('svg'));
    if (encuadre) c3.minimapa.fijarEncuadre(encuadre);
  }
  if (!c3.suelo) {
    c3.suelo = true;
    void sincronizarMapa(p.mapaId).then((m) => {
      const suelo = colorDelSueloEn(m, pueblo.posicion);
      if (pueblo3d === c3) c3.vista.fijarMundo(pueblo.posicion, m.config.ancho, m.config.alto);
      void mundoDeBatalla(m).then((w) => { if (w && pueblo3d === c3) c3.vista.fijarTerreno(w); });
      if (suelo && pueblo3d === c3) c3.vista.fijarSuelo((suelo[0] << 16) | (suelo[1] << 8) | suelo[2]);
    }).catch(() => {});
  }
}

function pintarPueblo(p: ProyeccionJugador): void {
  const pueblo = puebloActual(p);
  const almacen = app.querySelector<HTMLElement>('.pueblo-almacen');
  const lado = app.querySelector<HTMLElement>('.pueblo-lado');
  const ventana = app.querySelector<HTMLElement>('.pueblo-screen .asent-ventana');
  const titulo = ventana?.querySelector<HTMLElement>('.asent-ventana-titulo');
  const blason = app.querySelector<HTMLElement>('.pueblo-screen .asent-blason');
  const riel = app.querySelector<HTMLElement>('.pueblo-screen .asent-riel');
  if (!pueblo || !almacen || !lado || !ventana || !titulo || !blason || !riel) return;
  const repintar = (): void => { const q = estadoCliente.proyeccionUltima; if (q) pintarPueblo(q); };
  pintarCentroPueblo(p, pueblo);
  const madre = p.asentamientos.find((a) => a.id === pueblo.madreId)?.nombre ?? p.asentamientosAvistados.find((a) => a.id === pueblo.madreId)?.nombre
    ?? p.asentamientosConocidos.find((a) => a.asentamientoId === pueblo.madreId)?.nombre;
  pintar(blason, htmlBlasonInterior({
    icono: iconoDePueblo(pueblo.tipo, undefined, pueblo.cultivo), nombre: nombreDePueblo(pueblo),
    lineas: [...(madre ? [`De ${madre}`] : []), pueblo.propio ? 'De tu Facción' : 'De visita'],
  }, escaparHtml), undefined, 'blason-pueblo');
  const htmlAlmacen = htmlPlacaDeRecursos('almacen', 'Almacén', pueblo.almacen, escaparHtml, pueblo.capacidad || undefined);
  almacen.hidden = false;
  pintar(almacen, htmlAlmacen, undefined, 'pueblo-almacen');
  const partes = pestanasDePueblo(p, pueblo);
  if (ventanaPueblo && !partes.some(([id]) => id === ventanaPueblo)) ventanaPueblo = null;
  pintar(riel, htmlRielInterior(partes.map(([id, t]) => ({ id, titulo: t })), ventanaPueblo, escaparHtml),
    () => riel.querySelectorAll<HTMLButtonElement>('[data-parte]').forEach((b) => b.addEventListener('click', () => {
      const parte = b.dataset.parte as PestanaPueblo;
      abrirPartePueblo(ventanaPueblo === parte ? null : parte);
    })), 'riel-pueblo');
  const abierta = ventanaPueblo;
  if (!abierta) { ventana.hidden = true; vaciar(lado); return; }
  ventana.hidden = false;
  ventana.dataset.ancho = 'normal';
  pintar(titulo, htmlTituloDeParte(abierta, partes.find(([id]) => id === abierta)?.[1] ?? abierta, escaparHtml), undefined, 'titulo-pueblo');
  pintar(lado, htmlCuerpoPueblo(p, pueblo, abierta, escaparHtml), () => cablearInteriorPueblo(lado, p, pueblo, ejecutarYRefrescar, repintar), `pueblo-${abierta}`);
}

// --- PANTALLA DE DENTRO DE UNA AVANZADA (Víctor, 2026-11-07) ---------------------------------------------------------------------
// Como el pueblo: el esqueleto común (`.plaza-3d`), con la avanzada en 3D detrás (su recinto y lo de dentro salen de su etapa, `ciudad3d/avanzada.ts`;
// sin WebGL, su planta en 2D), el blasón, su almacén abajo (fuerte y ciudadela), el riel con sus partes (`ui/avanzadas.ts`) y el minimapa.

let ventanaAvanzada: ParteAvanzada | null = null;
let avanzada3d: { vista: VistaCiudad3D; minimapa: Minimapa; clave: string; suelo: boolean } | null = null;
let avanzada3dSinWebgl = false;

const NOMBRE_PIEZA_AVANZADA: Record<string, string> = { torreVigia: 'Torre de vigía', torreHomenaje: 'Torre del homenaje' };
const nombreDePiezaAvanzada = (tipo: string): string => NOMBRE_PIEZA_AVANZADA[tipo] ?? EDIFICIO_NOMBRE[tipo] ?? tipo;

function montarAvanzada(): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  const x = proyeccion && avanzadaActual(proyeccion);
  if (!proyeccion || !x) { montar('cargando'); return; }
  menuEsquinaAbierto = false;
  ventanaAvanzada = null;
  ventanaPlaza = null;
  popBlason = null;
  app.innerHTML = `<div class="asent-screen avanzada-screen plaza-3d">
    ${htmlBarraJugador(proyeccion, escaparHtml)}
    <div class="asent-cuerpo">
      <div class="asent-centro">
        <div class="asent-mapa avanzada-mapa">
          <div class="ciudad3d-escena" hidden></div>
          <div class="asent-lienzo avanzada-lienzo"></div>
        </div>
      </div>
      <aside class="asent-izq"><div class="asent-blason"></div></aside>
      <aside class="asent-der"></aside>
      <p class="pueblo-aviso-batalla" hidden>La están atacando: si sigues dentro, defiendes.</p>
      <div class="asent-pie avanzada-almacen" hidden></div>
      <nav class="asent-riel" aria-label="Partes de la avanzada"></nav>
      <div class="asent-lienzo asent-minimapa avanzada-mini" title="Minimapa: un clic lleva la vista ahí" hidden><div class="avanzada-plano"></div></div>
      <header class="asent-barra">
        <div class="asent-barra-acciones"><button id="btn-salir-mundo" class="btn-primary" type="button">Salir al mundo</button></div>
      </header>
      <section class="asent-ventana" role="dialog" aria-label="Avanzada" hidden>
        <header class="asent-ventana-cab"><div class="asent-ventana-titulo"></div><button class="asent-ventana-cerrar" type="button" data-ventana-cerrar title="Cerrar (Esc)" aria-label="Cerrar">✕</button></header>
        <div class="asent-edif-cuerpo avanzada-lado"></div>
      </section>
    </div>
    <div class="asent-tooltip" hidden></div>
    ${HTML_VELO_SALIDA}
    <aside class="jugador-panel" hidden></aside>
    ${menuEsquinaHtml()}
  </div>`;
  vigilarPieArriba(app.querySelector<HTMLElement>('.plaza-3d'));
  const contenedor = app.querySelector<HTMLElement>('.asent-screen')!;
  cablearMenuEsquina(contenedor);
  cablearBarraJugador(contenedor);
  contenedor.querySelector('#btn-salir-mundo')?.addEventListener('click', abrirVentanaSalida);
  contenedor.querySelector('[data-ventana-cerrar]')?.addEventListener('click', () => abrirParteAvanzada(null));
  let sondeando = false;
  const sondeo = setInterval(() => {
    if (sondeando || !document.querySelector('.avanzada-screen') || !hayQueSondear()) return;
    sondeando = true;
    void refrescarDatosJuego().catch(() => {}).finally(() => { sondeando = false; });
  }, 3000);
  limpiarPantalla = () => { clearInterval(sondeo); desmontarAvanzada3D(); };
}

function abrirParteAvanzada(parte: ParteAvanzada | null): void {
  ventanaAvanzada = parte;
  const p = estadoCliente.proyeccionUltima;
  if (p) pintarAvanzada(p);
}

document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || ventanaSalidaAbierta || document.querySelector('.dialogo-velo, .eleccion-clic')) return;
  if (ventanaAvanzada && document.querySelector('.avanzada-screen')) abrirParteAvanzada(null);
});

function montarAvanzada3D(mapa: HTMLElement): boolean {
  if (avanzada3d) return true;
  const escena = mapa.querySelector<HTMLElement>('.ciudad3d-escena');
  const plano = app.querySelector<HTMLElement>('.avanzada-plano');
  const tooltip = app.querySelector<HTMLElement>('.asent-tooltip');
  if (avanzada3dSinWebgl || !escena || !plano) return false;
  const minimapa = new Minimapa(plano);
  try {
    const vista: VistaCiudad3D = new VistaCiudad3D(escena, {
      alElegir: (id) => {
        const pieza = id ? vista.ciudadActual()?.edificios.find((e) => e.id === id) : undefined;
        vista.seleccionar(pieza ? { id: pieza.id, tipo: pieza.tipo } : null);
      },
      alPasar: (id, evento) => {
        const pieza = id ? vista.ciudadActual()?.edificios.find((e) => e.id === id) : undefined;
        if (!tooltip) return;
        if (!pieza || !evento) { tooltip.hidden = true; return; }
        tooltip.innerHTML = `<strong>${escaparHtml(nombreDePiezaAvanzada(pieza.tipo))}</strong>`;
        tooltip.hidden = false;
        tooltip.style.left = `${Math.min(window.innerWidth - tooltip.offsetWidth - 8, evento.clientX + 14)}px`;
        tooltip.style.top = `${Math.min(window.innerHeight - tooltip.offsetHeight - 8, evento.clientY + 14)}px`;
      },
      alMover: (huella) => minimapa.fijarHuella(huella),
    });
    plano.parentElement?.addEventListener('click', (evento) => vista.centrar(minimapa.puntoLocal(evento)));
    avanzada3d = { vista, minimapa, clave: '', suelo: false };
    return true;
  } catch (error) {
    console.warn('Sin WebGL para la avanzada en 3D; queda su planta en 2D.', error);
    minimapa.destruir();
    avanzada3dSinWebgl = true;
    return false;
  }
}

function desmontarAvanzada3D(): void {
  avanzada3d?.vista.destruir();
  avanzada3d?.minimapa.destruir();
  avanzada3d = null;
}

function pintarCentroAvanzada(p: ProyeccionJugador, x: AvanzadaDeMapa): void {
  const mapa = app.querySelector<HTMLElement>('.avanzada-mapa');
  const lienzo = mapa?.querySelector<HTMLElement>('.avanzada-lienzo');
  const escenaEl = mapa?.querySelector<HTMLElement>('.ciudad3d-escena');
  const mini = app.querySelector<HTMLElement>('.avanzada-mini');
  const planoEl = mini?.querySelector<HTMLElement>('.avanzada-plano');
  const aviso = app.querySelector<HTMLElement>('.avanzada-screen .pueblo-aviso-batalla');
  if (!mapa || !lienzo || !escenaEl || !mini || !planoEl) return;
  const ciudad = avanzadaEnVista(x, { instante: p.instante, epoca: x.estiloEpocaMadre });
  const plano = ciudad ? svgPlanoAvanzada(ciudad, nombreDePiezaAvanzada) : '';
  const en3d = Boolean(ciudad) && montarAvanzada3D(mapa);
  mapa.classList.toggle('asent-mapa-3d', en3d);
  app.querySelector('.avanzada-screen')?.classList.toggle('sin-3d', !en3d);
  escenaEl.hidden = !en3d;
  mini.hidden = !en3d;
  lienzo.hidden = en3d;
  if (aviso) aviso.hidden = !x.batallaId;
  if (!en3d || !ciudad || !avanzada3d) { pintar(lienzo, `<div class="avanzada-plano-2d">${plano}</div>`, undefined, `avanzada-plano:${x.etapa}:${x.enRuinas}`); return; }
  const c3 = avanzada3d;
  const clave = `${x.id}:${x.etapa}:${x.enRuinas}`;
  if (c3.clave !== clave) {
    c3.clave = clave;
    planoEl.innerHTML = plano;
    c3.vista.fijar(ciudad);
    const encuadre = encuadreDeSvg(planoEl.querySelector('svg'));
    if (encuadre) c3.minimapa.fijarEncuadre(encuadre);
  }
  if (!c3.suelo) {
    c3.suelo = true;
    void sincronizarMapa(p.mapaId).then((m) => {
      const suelo = colorDelSueloEn(m, x.posicion);
      if (avanzada3d === c3) c3.vista.fijarMundo(x.posicion, m.config.ancho, m.config.alto);
      void mundoDeBatalla(m).then((w) => { if (w && avanzada3d === c3) c3.vista.fijarTerreno(w); });
      if (suelo && avanzada3d === c3) c3.vista.fijarSuelo((suelo[0] << 16) | (suelo[1] << 8) | suelo[2]);
    }).catch(() => {});
  }
}

function pintarAvanzada(p: ProyeccionJugador): void {
  const x = avanzadaActual(p);
  const almacen = app.querySelector<HTMLElement>('.avanzada-almacen');
  const lado = app.querySelector<HTMLElement>('.avanzada-lado');
  const ventana = app.querySelector<HTMLElement>('.avanzada-screen .asent-ventana');
  const titulo = ventana?.querySelector<HTMLElement>('.asent-ventana-titulo');
  const blason = app.querySelector<HTMLElement>('.avanzada-screen .asent-blason');
  const riel = app.querySelector<HTMLElement>('.avanzada-screen .asent-riel');
  if (!x || !almacen || !lado || !ventana || !titulo || !blason || !riel) return;
  pintarCentroAvanzada(p, x);
  const madre = madreDe(p, x);
  pintar(blason, htmlBlasonInterior({
    icono: iconoDeAvanzada(x.etapa, 46), nombre: nombreDeEtapa(x.etapa),
    lineas: [`De ${madre.nombre}`, x.enRuinas ? 'En ruinas' : x.propia ? 'De tu Facción' : 'De visita'],
  }, escaparHtml), undefined, 'blason-avanzada');
  const pie = almacenDelPie(x);
  almacen.hidden = !pie;
  if (pie) pintar(almacen, htmlPlacaDeRecursos('almacen', 'Almacén', pie.recursos, escaparHtml, pie.capacidad), undefined, 'avanzada-almacen');
  const partes = partesDeAvanzada(x);
  if (ventanaAvanzada && !partes.some(([id]) => id === ventanaAvanzada)) ventanaAvanzada = null;
  pintar(riel, htmlRielInterior(partes.map(([id, t]) => ({ id, titulo: t })), ventanaAvanzada, escaparHtml),
    () => riel.querySelectorAll<HTMLButtonElement>('[data-parte]').forEach((b) => b.addEventListener('click', () => {
      const parte = b.dataset.parte as ParteAvanzada;
      abrirParteAvanzada(ventanaAvanzada === parte ? null : parte);
    })), 'riel-avanzada');
  const abierta = ventanaAvanzada;
  if (!abierta) { ventana.hidden = true; vaciar(lado); return; }
  ventana.hidden = false;
  ventana.dataset.ancho = 'normal';
  pintar(titulo, htmlTituloDeParte(abierta, partes.find(([id]) => id === abierta)?.[1] ?? abierta, escaparHtml), undefined, 'titulo-avanzada');
  pintar(lado, htmlParteAvanzada(p, x, abierta, escaparHtml), () => cablearAvanzada(lado, p, x, ejecutarYRefrescar), `avanzada-${abierta}`);
}

/** Vuelca la proyección en la pantalla Campamento (en cada refresco). No toca el DOM de lo que no cambió, para no llevarse lo que se escribe. */
function pintarCampamento(p: ProyeccionJugador, campamento: CampamentoMercenarios): void {
  const lienzo = app.querySelector<HTMLElement>('.camp-plano');
  const ventana = app.querySelector<HTMLElement>('.camp-screen .asent-ventana');
  const lado = app.querySelector<HTMLElement>('.camp-lado');
  const titulo = ventana?.querySelector<HTMLElement>('.asent-ventana-titulo');
  const blason = app.querySelector<HTMLElement>('.camp-screen .asent-blason');
  const riel = app.querySelector<HTMLElement>('.camp-screen .asent-riel');
  const pie = app.querySelector<HTMLElement>('.camp-screen .asent-pie');
  if (!lienzo || !ventana || !lado || !titulo || !blason || !riel || !pie) return;
  // La planta de ESTE campamento: el héroe puede tener el ámbito de más de uno (donde reside y donde está), y antes se tomaba el primero que
  // saliera, que según el orden de llegada era este o el otro: la planta aparecía y desaparecía. Si en un refresco aún no está, se deja la que
  // hay en vez de vaciar el lienzo.
  const escena = p.escenasCampamento.find((e) => e.campamentoId === campamento.id);
  const plano = escena ? svgPlanoCampamento(escena) : '';
  if (plano && lienzo.dataset.pintado !== plano) { lienzo.innerHTML = plano; lienzo.dataset.pintado = plano; }
  if (escena && plano) pintarCampamento3D(p, campamento, escena, plano);

  // el blasón: qué campamento es y qué es para ti
  const resides = campamento.residentesIds.includes(p.heroeId);
  const residentes = campamento.residentesIds.length;
  pintar(blason, htmlBlasonInterior({
    icono: ICONO_CAMPAMENTO, nombre: 'Campamento de mercenarios',
    lineas: [resides ? 'Tu residencia' : 'De paso', `${residentes} ${residentes === 1 ? 'residente' : 'residentes'}`],
  }, escaparHtml), undefined, 'blason-camp');

  // el pie: tu almacén personal (si resides aquí) y el carro que llevas (el de tu columna o el tuyo dentro de tu residencia)
  const columna = columnaQuePaga(p);
  const carro = columna ? (columna.suministro ?? {}) : resides ? (p.heroe.carro ?? {}) : null;
  const algo = (r: Record<string, number> | null | undefined): r is Record<string, number> => !!r && Object.values(r).some((n) => n >= 1);
  const htmlPie = [
    resides && algo(p.heroe.almacenPersonal) ? htmlPlacaDeRecursos('almacen', 'Tu almacén', p.heroe.almacenPersonal, escaparHtml, p.heroe.capacidadAlmacenPersonal) : '',
    algo(carro) ? htmlPlacaDeRecursos('carro', columna ? 'Carro de tu columna' : 'Tu carro', carro, escaparHtml) : '',
  ].join('');
  pie.hidden = !htmlPie;
  pintar(pie, htmlPie, undefined, 'pie-camp');

  // el riel y la ventana abierta
  costoDeRefundacion(() => { invalidar(lado); if (estadoCliente.proyeccionUltima) pintarCampamento(estadoCliente.proyeccionUltima, campamento); });
  const secciones = seccionesDeCampamento(p, campamento);
  if (ventanaCamp && !secciones.some((x) => x.id === ventanaCamp)) ventanaCamp = null;
  pintar(riel, htmlRielInterior(secciones.map((x) => ({ id: x.id, titulo: x.etiqueta })), ventanaCamp, escaparHtml),
    () => riel.querySelectorAll<HTMLButtonElement>('[data-parte]').forEach((b) => b.addEventListener('click', () => {
      const parte = b.dataset.parte as SeccionCampamento;
      abrirParteCampamento(ventanaCamp === parte ? null : parte);
    })), 'riel-camp');
  const abierta = ventanaCamp;
  if (!abierta) { ventana.hidden = true; vaciar(lado); return; }
  ventana.hidden = false;
  ventana.dataset.ancho = anchoDeParteCampamento(abierta);
  pintar(titulo, htmlTituloDeParte(abierta, secciones.find((x) => x.id === abierta)?.etiqueta ?? abierta, escaparHtml), undefined, 'titulo-camp');
  const html = `${htmlSeccionCampamento(abierta, p, campamento, escaparHtml)}<p id="camp-error" class="faction-error" role="alert"></p>`;
  // Solo se repinta si cambió el HTML, y lo que el jugador tenía marcado o escrito vuelve a su sitio (`ui/repintado.ts`); cada parte es un ámbito.
  pintar(lado, html, () => {
    cablearCampamento(lado, p, campamento, ejecutarYRefrescar, {
      ejecutarConDatos: ejecutarConDatosYRefrescar,
      repintar: () => { olvidarEdicion(lado); if (estadoCliente.proyeccionUltima) pintarCampamento(estadoCliente.proyeccionUltima, campamento); },
    });
  }, abierta);
  const taberna = lado.querySelector<HTMLElement>('#camp-taberna');
  if (taberna) pintarIntel(taberna, p, () => pintarCampamento(p, campamento));
  // la Armería del campamento (solo tienda): su ventana se repinta sola con `pintar`, que conserva lo elegido
  const armeria = lado.querySelector<HTMLElement>('#camp-armeria');
  if (armeria) {
    const repintarArmeria = (): void => { invalidar(armeria); const q = estadoCliente.proyeccionUltima; if (q) pintarCampamento(q, campamento); };
    pintar(armeria, htmlArmeriaDeCampamento(p, campamento.id, escaparHtml), () => cablearArmeria(armeria, armeriaDeCampamento(campamento.id), ejecutarYRefrescar, repintarArmeria), 'armeria-camp');
  }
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
}

/** Los asentamientos que hay en la proyección con posición en el mapa: los avistados (en vivo) y los
 * recordados (última foto). Los propios llegan por una de esas dos listas cuando no se está dentro. */
function asentamientosDelMapa(proyeccion: ProyeccionJugador): AsentamientoEnMapa[] {
  return [
    ...proyeccion.asentamientosAvistados.map((a) => ({ id: a.id, nombre: a.nombre, faccionId: a.faccionId, nivel: a.nivel, posicion: a.posicion, recordado: null, tieneMuralla: a.tieneMuralla, mercadoActivo: a.mercadoActivo, armeriaActiva: a.armeriaActiva, protegidaHasta: a.protegidaHasta, fundadoEn: a.fundadoEn, tomada: a.tomada, levantamiento: a.levantamiento })),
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
const ORDEN_DEL_CLIC = ['batalla', 'ejercito', 'formacion', 'ejercitoAjeno', 'caravanaAjena', 'caravana', 'puebloMapa', 'avanzadaMapa', 'obraMapa', 'alijo', 'mercenarios', 'campamento', 'asentamiento'];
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
  else abrirEleccionClic(proy, objetos, elegir, escaparHtml, posicionDelHeroe(proy));
}

async function marcharAObjetivo(objetivo: Objetivo): Promise<void> {
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!proyeccion) return;
  dejarDeSeguir(); // una orden del jugador corta el seguimiento
  // Un ejército lo dirige su Líder con sus clics (backend 2026-10-08); una formación sin 3 héroes no se mueve. Si el clic abrió una ficha, no se avisa.
  const mia = miColumna(proyeccion);
  const impide = mia?.formacion ? 'Una formación espera a ser un ejército (hacen falta 3 héroes): no se mueve.' : mia?.tipo === 'ejercito' && mia.liderId !== proyeccion.heroeId ? 'Solo el Líder decide a dónde va el ejército.' : '';
  if (impide) { if (seleccionMapa === null) avisoMapa(impide); return; }
  try {
    const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, 'marcharA', { heroeId: proyeccion.heroeId, objetivo });
    if (!respuesta.resultado.ok) throw errorDeRechazo(respuesta.resultado, 'El servidor rechazó la marcha.');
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
  pintarVentanaPuerta(document.querySelector<HTMLElement>('.mapa-screen > .puerta-ventana'), () => renderSeleccionMapa());
  const cont = document.querySelector<HTMLElement>('.mapa-seleccion');
  if (errorSeleccion && errorSeleccion.clave !== claveSeleccion()) errorSeleccion = null;
  const error = cont?.querySelector<HTMLElement>('#mapa-seleccion-error');
  if (error && errorSeleccion) error.textContent = errorSeleccion.texto;
}

function renderSeleccionMapaCuerpo(): void {
  const cont = document.querySelector<HTMLElement>('.mapa-seleccion');
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!cont) return;
  const batalla = seleccionMapa?.tipo === 'batalla' ? proyeccion?.batallas?.find((b) => b.battleId === seleccionMapa!.id) : undefined;
  if (proyeccion && batalla) {
    cont.hidden = false;
    if (!pintar(cont, htmlFichaBatalla(proyeccion, batalla, esSaqueo(batalla) ? impideUnirseASaqueo(batalla) : alcanceDeAtaque(proyeccion, batalla.punto).impide, escaparHtml), undefined, claveSeleccion())) return;
    cont.querySelector('.mapa-seleccion-cerrar')?.addEventListener('click', () => { seleccionMapa = null; renderSeleccionMapa(); });
    cablearFichaBatalla(cont, proyeccion, batalla, ejecutarYRefrescar, avisoMapa);
    return;
  }
  const formacion = seleccionMapa?.tipo === 'formacion' ? (proyeccion ? formacionesVisibles(proyeccion) : []).find((e) => e.id === seleccionMapa!.id) : undefined;
  if (proyeccion && formacion) {
    cont.hidden = false;
    if (!pintar(cont, htmlFichaFormacion(proyeccion, formacion, escaparHtml), undefined, claveSeleccion())) return;
    cont.querySelector('.mapa-seleccion-cerrar')?.addEventListener('click', () => { seleccionMapa = null; renderSeleccionMapa(); });
    cablearFichaFormacion(cont, proyeccion, formacion, ejecutarYRefrescar, avisoMapa);
    return;
  }
  const ejercito = seleccionMapa?.tipo === 'ejercito' ? proyeccion?.ejercitos.find((x) => x.id === seleccionMapa!.id) : undefined;
  if (proyeccion && ejercito) {
    cont.hidden = false;
    // «Seguir» (solo cliente) también a un ejército de tu Facción, como a uno ajeno
    const seguir = puedeSeguir(proyeccion) ? `<button class="btn-secondary" type="button" data-seguir-ejercito>${quienSigo() === ejercito.id ? 'Dejar de seguir' : 'Seguir'}</button>` : '';
    if (!pintar(cont, `${htmlFichaEjercito(proyeccion, ejercito, escaparHtml)}${seguir}`, undefined, claveSeleccion())) return;
    cont.querySelector('.mapa-seleccion-cerrar')?.addEventListener('click', () => { seleccionMapa = null; renderSeleccionMapa(); });
    cablearPanelEjercito(cont, proyeccion, ejecutarYRefrescar, avisoMapa);
    cont.querySelector('[data-seguir-ejercito]')?.addEventListener('click', () => {
      if (quienSigo() === ejercito.id) dejarDeSeguir();
      else seguirA(ejercito.id, ejercito.liderId ? nombreDeHeroe(proyeccion, ejercito.liderId) : 'el ejército', () => estadoCliente.proyeccionUltima, async (punto) => (await ejecutarComando(estadoCliente.gameIdActivo, 'marcharA', { heroeId: proyeccion.heroeId, objetivo: { tipo: 'punto', punto } })).resultado.ok, avisoMapa, radioDePuerta);
      renderSeleccionMapa();
    });
    return;
  }
  const campamento = seleccionMapa?.tipo === 'campamento' ? proyeccion?.campamentosBandidos.find((c) => c.id === seleccionMapa!.id) : undefined;
  if (proyeccion && campamento) {
    cont.hidden = false;
    renderSeleccionCampamento(cont, proyeccion, campamento);
    return;
  }
  const mercenarios = seleccionMapa?.tipo === 'mercenarios' ? proyeccion?.campamentosMercenarios.find((c) => c.id === seleccionMapa!.id) : undefined;
  if (proyeccion && mercenarios) {
    cont.hidden = false;
    renderSeleccionMercenarios(cont, proyeccion, mercenarios);
    return;
  }
  const alijo = seleccionMapa?.tipo === 'alijo' ? proyeccion?.alijos.find((a) => a.id === seleccionMapa!.id) : undefined;
  if (proyeccion && alijo) {
    cont.hidden = false;
    renderSeleccionAlijo(cont, alijo);
    return;
  }
  for (const ficha of FICHAS_MAPA_EXTRA) {
    if (!proyeccion || seleccionMapa?.tipo !== ficha.tipo) continue;
    const objeto = ficha.buscar(proyeccion, seleccionMapa.id);
    if (objeto === undefined || objeto === null) break; // ya no está: se cierra más abajo
    cont.hidden = false;
    const ctx = {
      ejecutar: ejecutarYRefrescar, ejecutarConDatos: ejecutarConDatosYRefrescar, repintar: renderSeleccionMapa, aviso: avisoMapa,
      cerrar: () => { seleccionMapa = null; renderSeleccionMapa(); }, escapar: escaparHtml,
      alcance: (punto: { x: number; y: number }, conSoldados = false) => alcanceDeAtaque(proyeccion, punto, conSoldados),
      verBatalla: (batallaId: string) => { seleccionMapa = { tipo: 'batalla', id: batallaId }; renderSeleccionMapa(); },
    };
    if (ficha.ventanas) ofrecerVentanas(claveSeleccion(), ficha.ventanas(proyeccion, objeto as never, ctx));
    // la ✕ va siempre la primera (los pueblos, las avanzadas y las obras no la ponen)
    const cuerpoFicha = ficha.html(proyeccion, objeto as never, ctx);
    const conCerrar = cuerpoFicha.includes('mapa-seleccion-cerrar') ? cuerpoFicha : `<button class="mapa-seleccion-cerrar" type="button" aria-label="Cerrar selección">×</button>${cuerpoFicha}`;
    if (!pintar(cont, conCerrar, undefined, claveSeleccion())) return;
    cont.querySelector('.mapa-seleccion-cerrar')?.addEventListener('click', ctx.cerrar);
    cablearBotonesDeVentana(cont, claveSeleccion(), renderSeleccionMapa);
    ficha.cablear?.(cont, proyeccion, objeto as never, ctx);
    return;
  }
  const asentamiento = seleccionMapa?.tipo === 'asentamiento' && proyeccion
    ? asentamientosDelMapa(proyeccion).find((a) => a.id === seleccionMapa!.id)
    : undefined;
  if (!asentamiento || !proyeccion) {
    seleccionMapa = null;
    cont.hidden = true;
    vaciar(cont);
    return;
  }
  const faccion = proyeccion.facciones.find((f) => f.id === asentamiento.faccionId);
  const propio = asentamiento.faccionId === proyeccion.faccionId;
  const ataque = propio ? null : alcanceDeAtaque(proyeccion, asentamiento.posicion, true);
  const miCol = miColumna(proyeccion);
  const entraEjercito = miCol !== undefined && (miCol.tipo === 'ejercito' || miCol.participantes.length > 1);
  const soyLider = miCol?.liderId === proyeccion.heroeId;
  // Solo un ejército abre un asedio (backend Doc 5.15.1b): una columna personal puede unirse a uno abierto desde su batalla en el mapa.
  if (ataque && !ataque.impide && miColumna(proyeccion)?.tipo === 'personal') ataque.impide = 'Solo un ejército abre un asedio: tu columna personal puede unirse a uno ya abierto.';
  // protegida (un día tras su fundación o su conquista): el motor rechaza el asedio (`combate.plaza_protegida`)
  const protegida = asentamiento.recordado === null ? motivoProtegida(asentamiento, proyeccion.instante, renderSeleccionMapa) : '';
  if (ataque && protegida) ataque.impide = protegida;
  cont.hidden = false;
  // Lo largo (cómo entra un ejército, qué es atacar) va tras ⓘ; el motivo de una línea de un botón apagado se queda a la vista.
  const motivoEntrada = !entraEjercito ? '' : !propio && !faccionAmiga(proyeccion, asentamiento.faccionId) ? 'Un ejército solo entra entero en una plaza de su Facción o de una aliada.' : soyLider ? '' : 'Solo el Líder hace entrar al ejército.';
  const motivoAtaque = ataque ? ataque.impide : '';
  const motivoInspeccion = ataque?.distancia == null ? 'Sal al mundo con tu columna para mirar de cerca.'
    : ataque.distancia > radioDeInspeccion() ? `Acércate: estás a ${ataque.distancia} y se inspecciona a ${radioDeInspeccion()}. Su Facción recibe un aviso.` : '';
  const puerta = puertaDePlaza(proyeccion, asentamiento, { propio, ataque, motivoInspeccion, entraEjercito, soyLider });
  ofrecerVentanas(claveSeleccion(), puerta.ventanas);
  const ayudaPlaza = [
    entraEjercito && soyLider && (propio || faccionAmiga(proyeccion, asentamiento.faccionId)) ? 'Tu ejército entra entero y se desarma: los que residen aquí entran como siempre; los demás, de visita. En una plaza aliada, la puerta ha de abrirse a todos sus héroes. Las caravanas adjuntas entran con él, sean de donde sean.' : '',
    ataque && !motivoAtaque ? 'Atacar es asediarla: si cae pasa a tu Facción; si aguanta, quedas herido.' : '',
    motivoAtaque.length > 70 ? motivoAtaque : '',
  ].filter(Boolean).map(escaparHtml).join('<br>');
  if (!pintar(cont, `
    <button class="mapa-seleccion-cerrar" type="button" aria-label="Cerrar selección">×</button>
    <span class="faction-kicker">${propio ? 'Tu asentamiento' : 'Asentamiento'}${asentamiento.recordado !== null ? ' · recordado' : ''}${ayudaPlaza ? ayuda('mapa:ficha-plaza', ayudaPlaza) : ''}</span>
    <h3>${escaparHtml(asentamiento.nombre ?? asentamiento.id)}</h3>
    <div class="mapa-seleccion-datos">
      <div><span>Facción</span><strong>${escaparHtml(faccion?.nombre ?? asentamiento.faccionId)}</strong></div>
      <div><span>Nivel</span><strong>${asentamiento.nivel}</strong></div>
      ${asentamiento.tieneMuralla !== undefined ? `<div><span>Muralla</span><strong>${asentamiento.tieneMuralla ? 'Sí' : 'No'}</strong></div>` : ''}
      ${asentamiento.mercadoActivo !== undefined ? `<div><span>Mercado</span><strong>${asentamiento.mercadoActivo ? 'Sí' : 'No'}</strong></div>` : ''}
      ${asentamiento.recordado === null && asentamiento.armeriaActiva ? '<div><span>Armería</span><strong>⚒️ Tienda y forja</strong></div>' : ''}
      ${asentamiento.recordado === null ? htmlFilaProteccion(asentamiento, proyeccion.instante, escaparHtml, renderSeleccionMapa) + htmlFilaDeRebeldes(asentamiento) : ''}
      ${asentamiento.recordado !== null ? `<div><span>Visto</span><strong>${escaparHtml(fechaDeMundo(asentamiento.recordado))}</strong></div>` : ''}
      ${ataque?.distancia != null ? `<div><span>Distancia</span><strong>${ataque.distancia}</strong></div>` : ''}
      ${((t) => t ? `<div class="dato-largo"><span>Tiempo hasta allí</span><strong>${escaparHtml(t)}</strong></div>` : '')(textoTiempoHasta(proyeccion, asentamiento.posicion))}
    </div>
    ${htmlAccionesPuerta(puerta.acciones, escaparHtml)}
    ${!propio ? htmlInformeDeInspeccion(proyeccion, 'asentamiento', asentamiento.id, escaparHtml) : ''}
    ${motivoEntrada ? `<p class="mapa-lista-vacia">${motivoEntrada}</p>` : ''}
    ${motivoAtaque && motivoAtaque.length <= 70 ? `<p class="mapa-lista-vacia">${escaparHtml(motivoAtaque)}</p>` : ''}
    <p id="mapa-seleccion-error" class="faction-error" role="alert"></p>`, undefined, claveSeleccion())) return;
  cablearBotonesDeVentana(cont, claveSeleccion(), renderSeleccionMapa);
  cont.querySelector('.mapa-seleccion-cerrar')?.addEventListener('click', () => { seleccionMapa = null; renderSeleccionMapa(); });
  cablearAccionSeleccion(cont, '[data-puerta="retomar"]', 'recuperarEstructura', { heroeId: proyeccion.heroeId, asentamientoId: asentamiento.id });
  cablearAccionSeleccion(cont, '[data-puerta="viveres"]', 'repostar', { heroeId: proyeccion.heroeId, lugarId: asentamiento.id }, () => avisoMapa('Víveres llenos con el trigo de la plaza.'));
  cont.querySelector('[data-puerta="batalla"]')?.addEventListener('click', () => { if (puerta.batallaId) { seleccionMapa = { tipo: 'batalla', id: puerta.batallaId }; renderSeleccionMapa(); } });
  cont.querySelector<HTMLButtonElement>('[data-puerta="inspeccionar"]')?.addEventListener('click', async (evento) => {
    const boton = evento.currentTarget as HTMLButtonElement;
    boton.disabled = true;
    const { error } = await ejecutarConDatosYRefrescar('inspeccionar', { heroeId: proyeccion.heroeId, objetivo: { tipo: 'asentamiento', id: asentamiento.id } });
    if (error) { boton.disabled = false; fijarErrorSeleccion(cont, error); } else avisoMapa('Miras de cerca: su Facción recibe un aviso.');
  });
  cont.querySelector('[data-puerta="marchar"]')?.addEventListener('click', () => void marcharAObjetivo({ tipo: 'asentamiento', id: asentamiento.id }));
  cont.querySelector<HTMLButtonElement>('[data-puerta="atacar"]')?.addEventListener('click', (evento) => void atacarPlaza(cont, evento.currentTarget as HTMLButtonElement, asentamiento.id));
  cont.querySelector('[data-puerta="entrar"]')?.addEventListener('click', async () => {
    try {
      // Un ejército entra entero y se desarma (`guarnecer`); una columna personal, por la puerta de siempre.
      const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, entraEjercito ? 'guarnecer' : 'entrarEnAsentamiento', { asentamientoId: asentamiento.id, heroeId: proyeccion.heroeId });
      if (!respuesta.resultado.ok) throw errorDeRechazo(respuesta.resultado, 'No se pudo entrar.');
      errorSeleccion = null;
      seleccionMapa = null;
      await refrescarDatosJuego(); // si entró, el router lleva a la pantalla Asentamiento
    } catch (err) {
      fijarErrorSeleccion(cont, mensajeError(err));
    }
  });
}

/** Lo que se hace a la puerta de una plaza (0.193.0, Víctor 2026-11-10: un botón por acción, y una ventana con su panel de siempre para lo que lo
 * pide). Sin cambios en el motor: lo que no se puede hacer desde fuera no sale (pasar del carro al almacén de la plaza, por ejemplo, es solo
 * dentro). Directas: Marchar aquí, Entrar, Llenar víveres (tu Facción: de una aliada no se sabe desde fuera si abre su almacén; el Líder, con sitio en
 * los víveres), Atacar e Inspeccionar (ajena), La batalla (si hay un asedio). Ventanas: Mercado (sus órdenes), Caravanas (cargar de una plaza de tu
 * Facción o entregar un trueque, con caravanas enganchadas), Taberna (la de tu Facción, si compras intel) y Carga (tu almacén personal, si resides). */
function puertaDePlaza(p: ProyeccionJugador, a: AsentamientoEnMapa, x: { propio: boolean; ataque: { distancia: number | null; impide: string } | null; motivoInspeccion: string; entraEjercito: boolean; soyLider: boolean }): { acciones: AccionPuerta[]; ventanas: Record<string, () => VentanaPuerta>; batallaId?: string } {
  const acciones: AccionPuerta[] = [{ id: 'marchar', etiqueta: 'Marchar aquí', icono: '➜' }];
  const ventanas: Record<string, () => VentanaPuerta> = {};
  const col = miColumna(p);
  const aLaPuerta = col !== undefined && estaALaPuerta(p, col.posicionActual, a.posicion);
  const lider = col !== undefined && (col.participantes.length === 1 || col.liderId === p.heroeId);
  // Entrar sale solo cuando se puede (Víctor 2026-11-10): con la columna a la puerta, sin formación, en una plaza que te abre (tuya, aliada o tu residencia);
  // un ejército, en una de tu Facción o aliada y por su Líder (el motor comprueba que la puerta abra a todos sus héroes).
  const abre = x.propio || p.heroe.residenciaId === a.id || faccionAmiga(p, a.faccionId);
  const puedeEntrar = aLaPuerta && !col?.formacion && (x.entraEjercito ? abre && x.soyLider : abre);
  if (puedeEntrar) acciones.push({ id: 'entrar', etiqueta: x.entraEjercito ? 'Entrar con el ejército' : 'Entrar', icono: '🚪', principal: true });
  // de una aliada o vasalla no se sabe desde fuera si abre su almacén: solo la de tu Facción
  const abreAlmacen = x.propio;
  const hueco = col ? capacidadDeViveres() * Math.max(1, col.participantes.length) - Math.floor(p.heroe.viveres ?? 0) : 0;
  if (aLaPuerta && lider && abreAlmacen && hueco >= 1) acciones.push({ id: 'viveres', etiqueta: 'Llenar víveres', icono: '🌾', titulo: 'Llena los víveres de tu columna con el trigo de la plaza (sin bajar de su reserva).' });
  if (x.ataque) acciones.push({ id: 'atacar', etiqueta: 'Atacar', icono: '⚔', principal: true, motivo: x.ataque.impide || undefined });
  if (x.ataque && a.recordado === null) acciones.push({ id: 'inspeccionar', etiqueta: 'Inspeccionar', icono: '👁', motivo: x.motivoInspeccion || undefined });
  // «Retomar» (fase 4): la plaza tomada de tu Facción, con tu ejército a la puerta; apagado, con el motivo
  if (a.tomada && x.propio) acciones.push({ id: 'retomar', etiqueta: 'Retomar', icono: '⚔', principal: true, motivo: motivoSinRetomar(p, a) || undefined, titulo: 'Lanza la retoma: 30 segundos de convocatoria para que se unan los héroes de tu Facción y sus aliadas.' });
  const batalla = (p.batallas ?? []).find((b) => b.contexto.asentamientoId === a.id);
  if (batalla) acciones.push({ id: 'batalla', etiqueta: 'La batalla', icono: '⚔', titulo: 'Abre el asedio: desde él te unes a un lado.' });
  // ventanas
  // la plaza de tu Facción, con su interior (FACCION): Mercado interno y Guarnición con la columna a la puerta (motor 906fb24)
  const interior = x.propio && aLaPuerta ? p.plazasPropias?.find((q) => q.id === a.id) : undefined;
  const contexto = (q: Asentamiento, cuerpo: HTMLElement): ContextoPlaza => ({
    proyeccion: p, asentamiento: q, cuerpo, ejecutar: ejecutarYRefrescar, cargo: cargoConstructor(q, p.heroeId), resideAqui: resideEnLaPlaza(p, q), escapar: escaparHtml,
    refrescar: () => { olvidarEdicion(cuerpo); invalidar(cuerpo); renderSeleccionMapa(); },
  });
  // sin el edificio del Mercado acabado no hay Mercado que abrir (como el riel de dentro)
  const mercadoInterno = interior && resideEnLaPlaza(p, interior) && interior.edificios.some((q) => q.tipo === 'mercado' && q.estado === 'activo') ? subsDeMercadoALaPuerta(p, interior) : [];
  const mercado = mercadoInterno.length ? '' : htmlMercadoDePlaza(p, a.id, escaparHtml);
  if (interior && mercadoInterno.length) {
    acciones.push({ id: 'mercado', etiqueta: 'Mercado', icono: iconoEdificio('mercado', 18), ventana: true, titulo: 'El Mercado de tu plaza: órdenes, caravanas y rutas.' });
    ventanas.mercado = () => {
      const subs = subsDeMercadoALaPuerta(p, interior);
      const sub = subs.some(([id]) => id === subMercadoPuerta) ? subMercadoPuerta : subs[0]![0];
      const c = contexto(interior, document.createElement('div'));
      const extra = SUBPESTANAS_MERCADO_EXTRA.find((q) => q.id === sub);
      const cuerpoHtml = extra ? extra.html(c) : sub === 'caravanas' ? htmlCaravanas(p, interior, escaparHtml, renderSeleccionMapa) : sub === 'rutas' ? htmlRutas(p, interior, escaparHtml, renderSeleccionMapa) : htmlOrdenes(p, interior, escaparHtml);
      return {
        titulo: 'Mercado', icono: iconoEdificio('mercado', 28), ancho: 'ancha',
        html: `${subs.length > 1 ? subpestanas(subs, sub) : ''}${cuerpoHtml}`,
        cablear: (cuerpo) => {
          const k = contexto(interior, cuerpo);
          cuerpo.querySelectorAll<HTMLButtonElement>('[data-sub]').forEach((b) => b.addEventListener('click', () => { subMercadoPuerta = b.dataset.sub!; k.refrescar(); }));
          if (extra) extra.cablear?.(k);
          else if (sub === 'caravanas') cablearCaravanas(cuerpo, p, interior, ejecutarYRefrescar, k.refrescar);
          else if (sub === 'rutas') cablearRutas(cuerpo, p, ejecutarYRefrescar, k.refrescar);
          else cablearOrdenes(cuerpo, interior, ejecutarYRefrescar);
        },
      };
    };
  }
  // «Almacén» (0.222.0): entre el almacén de tu plaza y el carro de tu columna sin entrar, en los dos sentidos (motor 2026-11-19, nucleo 0.50.0),
  // el Líder de la columna; el almacén lo da la plaza propia vista a la puerta. 0.223.0: en tu residencia, con el selector «Personal ↔ carro»
  // (la que antes era «Carga»)
  const sitiosPuerta = [
    ...(interior && lider && interior.almacen ? [sitioDePlaza(p, interior)] : []),
    ...(aLaPuerta && p.heroe.residenciaId === a.id ? [sitioPersonal(p)] : []),
  ];
  if (sitiosPuerta.length) {
    acciones.push({ id: 'almacen', etiqueta: 'Almacén', icono: '📦', ventana: true, titulo: 'Pasa bienes entre un almacén y el carro de tu columna sin entrar.' });
    ventanas.almacen = () => ({ titulo: 'Almacén', icono: '📦', ancho: 'centrada', html: htmlAlmacenes(p, sitiosPuerta, escaparHtml), cablear: (cuerpo) => cablearAlmacenes(cuerpo, p, sitiosPuerta, ejecutarYRefrescar, escaparHtml) });
  }
  if (interior) {
    acciones.push({ id: 'guarnicion', etiqueta: 'Guarnición', icono: '🛡', ventana: true, titulo: 'Deja o recoge tropa de tu columna sin entrar.' });
    ventanas.guarnicion = () => ({
      titulo: 'Guarnición', icono: '🛡', ancho: 'normal',
      html: SUBPESTANA_GUARNICION.html(contexto(interior, document.createElement('div'))),
      cablear: (cuerpo) => SUBPESTANA_GUARNICION.cablear?.(contexto(interior, cuerpo)),
    });
  }
  if (mercado) {
    acciones.push({ id: 'mercado', etiqueta: 'Mercado', icono: iconoEdificio('mercado', 18), ventana: true });
    ventanas.mercado = () => ({
      titulo: 'Mercado', icono: iconoEdificio('mercado', 28), ancho: 'normal',
      html: `${htmlMercadoDePlaza(p, a.id, escaparHtml)}<p id="mapa-seleccion-error" class="faction-error" role="alert"></p>`,
      cablear: (cuerpo) => cablearMercadoDePlaza(cuerpo, a.id, { ejecutarConDatos: ejecutarConDatosYRefrescar, aviso: avisoMapa }, p.heroeId),
    });
  }
  if (caravanasALaPuerta(p, a.id)) {
    acciones.push({ id: 'caravanas', etiqueta: 'Caravanas', icono: '🐫', ventana: true });
    ventanas.caravanas = () => ({ titulo: 'Caravanas de tu columna', icono: '🐫', ancho: 'normal', html: htmlCaravanasAdjuntas(p, escaparHtml), cablear: (cuerpo) => cablearCaravanasAdjuntas(cuerpo, p, ejecutarYRefrescar) });
  }
  if (x.propio && tabernasDisponibles(p).some((t) => t.origen.tipo === 'asentamiento' && t.origen.id === a.id)) {
    acciones.push({ id: 'taberna', etiqueta: 'Taberna', icono: iconoEdificio('taberna', 18), ventana: true });
    ventanas.taberna = () => ({ titulo: 'Taberna', icono: iconoEdificio('taberna', 28), ancho: 'ancha', html: renderPanelIntel(p, escaparHtml, a.id), cablear: (cuerpo) => cablearPanelIntel(cuerpo, p, ejecutarYRefrescar, () => { olvidarEdicion(cuerpo); invalidar(cuerpo); renderSeleccionMapa(); }) });
  }
  return { acciones, ventanas, batallaId: batalla?.battleId };
}

/** La subpestaña elegida en la ventana Mercado de la puerta de tu plaza (sobrevive a los repintados). */
let subMercadoPuerta = '';

/** Las partes del Mercado interno que se manejan con la columna a la puerta (motor 906fb24), solo las que puedes usar: Órdenes (Gobernador o
 * Tesorero), Caravanas y Rutas (cualquier residente; en Rutas solo quien tiene el cargo da y cambia encargos) y las extra visibles (Región, con cargo). Quien llama ya
 * sabe que resides. */
function subsDeMercadoALaPuerta(p: ProyeccionJugador, a: Asentamiento): [string, string][] {
  const k = a.cargos;
  const ordenes = [k?.gobernadorId, k?.tesoreroId].includes(p.heroeId);
  const cargoDeRutas = ordenes || k?.maestroCaravanasId === p.heroeId;
  const c = { proyeccion: p, asentamiento: a, cuerpo: document.createElement('div'), ejecutar: ejecutarYRefrescar, refrescar: renderSeleccionMapa, cargo: null, resideAqui: true, escapar: escaparHtml } as ContextoPlaza;
  return [
    ...(ordenes ? [['ordenes', 'Órdenes'] as [string, string]] : []),
    ['caravanas', 'Caravanas'],
    ['rutas', 'Rutas'],
    ...(cargoDeRutas ? SUBPESTANAS_MERCADO_EXTRA.filter((x) => x.visible?.(c) ?? true).map((x) => [x.id, x.etiqueta] as [string, string]) : []),
  ];
}

/** Ficha de un campamento de bandidos (Doc 1.9): se ataca con la columna, llegando hasta él. Si cae, su botín va al
 * carro; si aguanta, el héroe queda herido y la columna pierde la mitad del carro. */
/** A qué distancia está tu columna de `punto` y, si no puedes atacarlo, por qué (vacío = puedes). Es solo un aviso:
 * el que decide es el backend. */
/** `conSoldados`: solo un asedio pide soldados en la columna (Combate §6 del motor: «un héroe solo no abre un asedio»); contra bandidos el héroe
 * suma su poder (15) y puede atacar sin tropa. */
function alcanceDeAtaque(proyeccion: ProyeccionJugador, punto: { x: number; y: number }, conSoldados = false): { distancia: number | null; impide: string } {
  const columna = miColumna(proyeccion);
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
        : alBorde! > radioDeAtaque() ? `Acércate: estás a ${alBorde} del borde y se ataca a ${radioDeAtaque()}.`
          : sinSoldados ? 'Tu columna no lleva soldados vivos: sal del campamento con tropa para atacar.'
            : protegido ? `Estás a menos de ${radioDeProteccionMercenarios()} del campamento de mercenarios ${protegido.id}: a su lado nadie inicia un combate.`
              : '';
  return { distancia, impide };
}

/** Atacar una plaza de otra Facción es asediarla (Doc 5.12.4): llegar a ella solo es acampar delante. Una batalla,
 * cuando se ordena; si cae pasa a tu Facción, y si aguanta quedas herido. */
async function atacarPlaza(cont: HTMLElement, boton: HTMLButtonElement, asentamientoId: string): Promise<void> {
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!proyeccion) return;
  boton.disabled = true;
  const mensaje = await ejecutarYRefrescar('atacar', { heroeId: proyeccion.heroeId, objetivo: { tipo: 'asentamiento', id: asentamientoId } });
  if (mensaje) {
    boton.disabled = false;
    const error = cont.querySelector<HTMLElement>('#mapa-seleccion-error');
    if (error) error.textContent = mensaje;
    return;
  }
  const despues = estadoCliente.proyeccionUltima;
  const enBatalla = despues?.batallas?.some((b) => b.ladoPropio !== undefined && b.contexto.asentamientoId === asentamientoId);
  const caida = despues && asentamientosDelMapa(despues).find((a) => a.id === asentamientoId)?.faccionId === despues.faccionId;
  // Sin combate (sin tropa a ninguno de los dos lados) la plaza aguanta y nadie queda herido: se mira, no se supone.
  const herido = despues && minutosHerido(despues) !== null;
  avisoMapa(enBatalla ? 'Empieza la batalla por la plaza.' : caida ? 'La plaza cae: ahora es de tu Facción.' : herido ? 'La plaza aguanta: quedas herido.' : 'La plaza aguanta.');
}

function renderSeleccionCampamento(cont: HTMLElement, proyeccion: ProyeccionJugador, campamento: CampamentoBandido): void {
  const { distancia, impide } = alcanceDeAtaque(proyeccion, campamento.posicion);
  const nivel = nivelesBandidos(() => renderSeleccionMapa())?.[String(campamento.nivel)];
  const acosa = campamento.asentamientoId
    ? `a ${escaparHtml(asentamientosDelMapa(proyeccion).find((a) => a.id === campamento.asentamientoId)?.nombre ?? campamento.asentamientoId)}`
    : campamento.campamentoMercenariosId ? `al campamento ${escaparHtml(nombreDeCampamento(estadoCliente.mapaCache?.mapa, proyeccion.campamentosMercenarios, campamento.campamentoMercenariosId))}` : '';
  if (!pintar(cont, `
    <button class="mapa-seleccion-cerrar" type="button" aria-label="Cerrar selección">×</button>
    <span class="faction-kicker">Campamento de bandidos${ayuda('mapa:ficha-bandidos', `Plano esquemático: el servidor no publica el trazado de los campamentos de bandidos. Cada día solo los primeros dan recursos; después, solo monedas. ${impide.length > 70 ? `${escaparHtml(impide)} ` : ''}Si cae, su botín (madera, piedra, trigo y monedas) va al carro de tu columna (lo que no quepa se pierde); mientras tu Facción no tiene plaza, es lo que llena el Fondo de la Caravana de Fundación. Si aguanta, quedas herido y pierdes la mitad del carro.`)}</span>
    <h3>Bandidos · nivel ${campamento.nivel}</h3>
    <div class="bandidos-nivel" title="Nivel ${campamento.nivel} de 3">${[1, 2, 3].map((n) => `<i${n <= campamento.nivel ? ' class="on"' : ''}></i>`).join('')}<span>Nivel ${campamento.nivel} de 3</span></div>
    ${svgPlanoBandidos(campamento)}
    <div class="mapa-seleccion-datos">
      <div><span>Nivel</span><strong>${campamento.nivel}</strong></div>
      <div><span>Poder</span><strong>${campamento.poder}</strong></div>
      ${nivel ? `<div><span>Defensores</span><strong>${nivel.unidades}</strong></div>${nivel.botinPorHeroe !== undefined || nivel.monedasPorHeroe !== undefined ? `<div class="dato-largo"><span>Botín por héroe</span><strong>${escaparHtml(textoDeBotin({ madera: nivel.botinPorHeroe ?? 0, piedra: nivel.botinPorHeroe ?? 0, trigo: nivel.botinPorHeroe ?? 0 }, nivel.monedasPorHeroe ?? 0, 1, '') ?? 'nada')}</strong></div>` : ''}` : ''}
      ${htmlCupoBandidos(proyeccion.heroe.bandidosDestruidos ?? [], proyeccion.instante, Boolean(campamento.campamentoMercenariosId) && !(proyeccion.heroe.residenciaId?.startsWith('camp-') && !tieneAsentamientoPropio(proyeccion)))}
      ${distancia !== null ? `<div><span>Distancia</span><strong>${distancia}</strong></div>` : ''}
      ${((t) => t ? `<div class="dato-largo"><span>Tiempo hasta allí</span><strong>${escaparHtml(t)}</strong></div>` : '')(textoTiempoHasta(proyeccion, campamento.posicion))}
      ${acosa ? `<div class="dato-largo"><span>Acosa</span><strong>${acosa}</strong></div>` : ''}
    </div>
    ${htmlAccionesPuerta([{ id: 'marchar', etiqueta: 'Marchar aquí', icono: '➜' }, { id: 'atacar', etiqueta: 'Atacar', icono: '⚔', principal: true, motivo: impide || undefined }], escaparHtml)}
    ${impide && impide.length <= 70 ? `<p class="mapa-lista-vacia">${escaparHtml(impide)}</p>` : ''}
    <p id="mapa-seleccion-error" class="faction-error" role="alert"></p>`, undefined, claveSeleccion())) return;
  cont.querySelector('.mapa-seleccion-cerrar')?.addEventListener('click', () => { seleccionMapa = null; renderSeleccionMapa(); });
  cont.querySelector('[data-puerta="marchar"]')?.addEventListener('click', () => void marcharAObjetivo({ tipo: 'punto', punto: campamento.posicion }));
  cont.querySelector<HTMLButtonElement>('[data-puerta="atacar"]')?.addEventListener('click', async (evento) => {
    const boton = evento.currentTarget as HTMLButtonElement;
    boton.disabled = true;
    const mensaje = await ejecutarYRefrescar('atacar', { heroeId: proyeccion.heroeId, objetivo: { tipo: 'campamento', id: campamento.id } });
    if (mensaje) {
      boton.disabled = false;
      const error = cont.querySelector<HTMLElement>('#mapa-seleccion-error');
      if (error) error.textContent = mensaje;
      return;
    }
    // con las batallas jugadas, atacar solo abre la batalla: lo que pase lo cuentan su aviso y su informe (antes salía «destruido» porque
    // el campamento deja de verse mientras se lucha)
    if (estadoCliente.proyeccionUltima?.batallas.some((b) => b.ladoPropio && ['convocando', 'asignada', 'en_curso'].includes(b.estado))) return;
    const sigue = estadoCliente.proyeccionUltima?.campamentosBandidos.some((c) => c.id === campamento.id);
    avisoMapa(sigue ? 'El campamento aguanta: quedas herido y pierdes la mitad del carro.' : 'Campamento destruido: su botín va a tu carro.');
  });
}

/** Una acción de la ficha de Selección: manda el comando y, si lo rechaza, deja el motivo en `#mapa-seleccion-error`. */
function cablearAccionSeleccion(cont: HTMLElement, selector: string, tipo: string, params: object, alAcabar?: () => void): void {
  cont.querySelector<HTMLButtonElement>(selector)?.addEventListener('click', async (evento) => {
    const boton = evento.currentTarget as HTMLButtonElement;
    boton.disabled = true;
    const mensaje = await ejecutarYRefrescar(tipo, params);
    boton.disabled = false;
    fijarErrorSeleccion(cont, mensaje);
    if (!mensaje) alAcabar?.();
  });
}

/** Ficha de un campamento de mercenarios (Doc 1.9b): enclave neutral, cualquiera entra con su columna a la puerta. */
function renderSeleccionMercenarios(cont: HTMLElement, proyeccion: ProyeccionJugador, campamento: CampamentoMercenarios): void {
  const columna = miColumna(proyeccion);
  const distancia = columna ? distanciaAlBorde(proyeccion, columna.posicionActual, campamento.posicion) : null;
  const tuyo = campamento.residentesIds.includes(proyeccion.heroeId);
  const entraEjercito = columna !== undefined && (columna.tipo === 'ejercito' || columna.participantes.length > 1);
  const soyLider = columna?.liderId === proyeccion.heroeId;
  const puerta = puertaDeCampamento(proyeccion, campamento, distancia, entraEjercito && !soyLider);
  ofrecerVentanas(claveSeleccion(), puerta.ventanas);
  if (!pintar(cont, `
    <button class="mapa-seleccion-cerrar" type="button" aria-label="Cerrar selección">×</button>
    <span class="faction-kicker">Campamento de mercenarios${tuyo ? ' · tu residencia' : ''}${ayuda('mapa:ficha-mercenarios', `${entraEjercito ? (soyLider ? 'Tu ejército entra entero y se desarma en la puerta: los que residen aquí entran con su tropa y su carro; los demás, de visita, con su columna aparcada. Si lleva caravanas adjuntas, tienen que ser de este lugar.' : 'Solo el Líder hace entrar al ejército.') : 'Se entra con la columna a la puerta.'} Junto al campamento nadie inicia un combate.`)}</span>
    <h3>${escaparHtml(nombresDeCampamentosDelMapa(estadoCliente.mapaCache?.mapa, proyeccion.campamentosMercenarios)[proyeccion.campamentosMercenarios.indexOf(campamento)] ?? campamento.id)}</h3>
    <div class="mapa-seleccion-datos">
      <div><span>Residentes</span><strong>${campamento.residentesIds.length}</strong></div>
      ${distancia !== null ? `<div><span>Distancia</span><strong>${Math.ceil(distancia - 1e-9)}</strong></div>` : ''}
      ${((t) => t ? `<div class="dato-largo"><span>Tiempo hasta allí</span><strong>${escaparHtml(t)}</strong></div>` : '')(textoTiempoHasta(proyeccion, campamento.posicion))}
    </div>
    ${htmlAccionesPuerta(puerta.acciones, escaparHtml)}
    ${entraEjercito && !soyLider ? '<p class="mapa-lista-vacia">Solo el Líder hace entrar al ejército.</p>' : ''}
    <p id="mapa-seleccion-error" class="faction-error" role="alert"></p>`, undefined, claveSeleccion())) return;
  cablearBotonesDeVentana(cont, claveSeleccion(), renderSeleccionMapa);
  cont.querySelector('.mapa-seleccion-cerrar')?.addEventListener('click', () => { seleccionMapa = null; renderSeleccionMapa(); });
  cont.querySelector('[data-puerta="marchar"]')?.addEventListener('click', () => void marcharAObjetivo({ tipo: 'punto', punto: campamento.posicion }));
  cablearAccionSeleccion(cont, '[data-puerta="entrar"]', 'entrarEnCampamento', { campamentoId: campamento.id, heroeId: proyeccion.heroeId }, () => { seleccionMapa = null; });
  cablearAccionSeleccion(cont, '[data-puerta="viveres"]', 'repostarEnCampamento', { campamentoId: campamento.id }, () => avisoMapa('Víveres llenos en el campamento.'));
}

/** Lo que se hace a la puerta de un campamento de mercenarios (0.193.0). Sin cambios en el motor: su mercado, su tablón, el fondo de refundación y
 * reclutar solo llegan estando dentro, así que no salen aquí. Directas: Marchar aquí, Entrar, Llenar víveres (gratis, con sitio en los víveres).
 * Ventanas: Taberna (Mirada e informe, pagando con el carro) y Carga (tu almacén
 * personal, si resides aquí). */
function puertaDeCampamento(p: ProyeccionJugador, c: CampamentoMercenarios, distancia: number | null, sinEntrar: boolean): { acciones: AccionPuerta[]; ventanas: Record<string, () => VentanaPuerta> } {
  const acciones: AccionPuerta[] = [{ id: 'marchar', etiqueta: 'Marchar aquí', icono: '➜' }];
  const ventanas: Record<string, () => VentanaPuerta> = {};
  const col = miColumna(p);
  // Entrar, solo con la columna a la puerta (Víctor 2026-11-10: que no salga hasta que se pueda)
  const aLaPuerta = col !== undefined && distancia !== null && distancia <= radioDePuerta();
  if (!sinEntrar && aLaPuerta) acciones.push({ id: 'entrar', etiqueta: col && col.participantes.length > 1 ? 'Entrar con el ejército' : 'Entrar', icono: '🚪', principal: true });
  if (!col || distancia === null || distancia > radioDePuerta()) return { acciones, ventanas };
  const hueco = capacidadDeViveres() * Math.max(1, col.participantes.length) - Math.floor(p.heroe.viveres ?? 0);
  if (hueco >= 1) acciones.push({ id: 'viveres', etiqueta: 'Llenar víveres', icono: '🌾', titulo: 'Gratis en el campamento.' });
  if (tabernasDisponibles(p).some((t) => t.origen.tipo === 'campamento' && t.origen.id === c.id)) {
    acciones.push({ id: 'taberna', etiqueta: 'Taberna', icono: iconoEdificio('taberna', 18), ventana: true });
    ventanas.taberna = () => ({ titulo: 'Taberna', icono: iconoEdificio('taberna', 28), ancho: 'ancha', html: renderPanelIntel(p, escaparHtml, c.id), cablear: (cuerpo) => cablearPanelIntel(cuerpo, p, ejecutarYRefrescar, () => { olvidarEdicion(cuerpo); invalidar(cuerpo); renderSeleccionMapa(); }) });
  }
  // Con la columna parada a la puerta, el motor (906fb24) da el ámbito CAMPAMENTO: su Mercado y su tablón de Mercenarios, con los paneles de dentro.
  if ((p.campamentosAbiertos ?? []).includes(c.id)) {
    const seccion = (s: 'mercado' | 'mercenarios', titulo: string, icono: string, ancho: 'normal' | 'ancha'): (() => VentanaPuerta) => () => ({
      titulo, icono, ancho,
      html: `${htmlSeccionCampamento(s, p, c, escaparHtml)}<p id="camp-error" class="faction-error" role="alert"></p>`,
      cablear: (cuerpo) => cablearCampamento(cuerpo, p, c, ejecutarYRefrescar, { ejecutarConDatos: ejecutarConDatosYRefrescar, repintar: () => { olvidarEdicion(cuerpo); invalidar(cuerpo); renderSeleccionMapa(); } }),
    });
    if ((c.tablon?.length ?? 0) > 0) {
      acciones.push({ id: 'mercenarios', etiqueta: 'Mercenarios', icono: '⚔', ventana: true, titulo: 'Los que se ofrecen en el tablón del campamento.' });
      ventanas.mercenarios = seccion('mercenarios', 'Mercenarios', '⚔', 'ancha');
    }
    acciones.push({ id: 'mercado', etiqueta: 'Mercado', icono: iconoEdificio('mercado', 18), ventana: true });
    ventanas.mercado = seccion('mercado', 'Mercado del campamento', iconoEdificio('mercado', 28), 'normal');
  }
  if (p.heroe.residenciaId === c.id || c.residentesIds.includes(p.heroeId)) {
    // «Almacén» (0.223.0, antes «Carga»): tu almacén personal y el carro, la misma ventana que la de la plaza
    const sitios = [sitioPersonal(p)];
    acciones.push({ id: 'almacen', etiqueta: 'Almacén', icono: '📦', ventana: true, titulo: 'Pasa bienes entre tu almacén personal y el carro.' });
    ventanas.almacen = () => ({ titulo: 'Almacén', icono: '📦', ancho: 'centrada', html: htmlAlmacenes(p, sitios, escaparHtml), cablear: (cuerpo) => cablearAlmacenes(cuerpo, p, sitios, ejecutarYRefrescar, escaparHtml) });
  }
  return { acciones, ventanas };
}

/** Ficha de un alijo de exploración (Doc 1.9b): se abre estando en el sitio, y lo que trae va al carro de la columna. */
function renderSeleccionAlijo(cont: HTMLElement, alijo: Alijo): void {
  const contenido = alijo.monedas > 0 ? `${alijo.monedas} monedas` : `${alijo.cantidad} de ${(RECURSO_NOMBRE[alijo.recurso] ?? alijo.recurso).toLowerCase()}`;
  if (!pintar(cont, `
    <button class="mapa-seleccion-cerrar" type="button" aria-label="Cerrar selección">×</button>
    <span class="faction-kicker">Alijo${ayuda('mapa:ficha-alijo', 'Hay que estar en el sitio. Lo que trae va al carro de tu columna (lo que no quepa se pierde); las monedas, a tu bolsa.')}</span>
    <h3>${escaparHtml(contenido)}</h3>
    ${htmlAccionesPuerta([{ id: 'marchar', etiqueta: 'Marchar aquí', icono: '➜' }, { id: 'abrir', etiqueta: 'Abrir', icono: '🎁', principal: true }], escaparHtml)}
    <p id="mapa-seleccion-error" class="faction-error" role="alert"></p>`, undefined, claveSeleccion())) return;
  cont.querySelector('.mapa-seleccion-cerrar')?.addEventListener('click', () => { seleccionMapa = null; renderSeleccionMapa(); });
  cont.querySelector('[data-puerta="marchar"]')?.addEventListener('click', () => void marcharAObjetivo({ tipo: 'punto', punto: alijo.posicion }));
  cablearAccionSeleccion(cont, '[data-puerta="abrir"]', 'abrirAlijo', { alijoId: alijo.id }, () => { seleccionMapa = null; avisoMapa(`Alijo abierto: ${contenido} ${alijo.monedas > 0 ? 'a tu bolsa' : 'al carro'}.`); });
}

// --- INTEL DE LAS TABERNAS (Doc 5.12.10) ---------------------------------------------------------

/** Pinta el panel de Intel dentro de `cont` (la taberna de la plaza o del campamento: la intel no se compra desde el mapa). Si nada cambió no
 * toca el DOM, para no llevarse lo que se está escribiendo con el sondeo de 3 s. `repintar` es cómo se vuelve a pintar en ese sitio. */
function pintarIntel(cont: HTMLElement, p: ProyeccionJugador, repintar: () => void): void {
  const html = renderPanelIntel(p, escaparHtml);
  pintar(cont, html, () => cablearPanelIntel(cont, p, ejecutarYRefrescar, () => { olvidarEdicion(cont); invalidar(cont); repintar(); }), 'intel');
}

// --- RIEL DE ICONOS Y MENÚ DE ESQUINA DEL MAPA (T5) ---------------------------------------------

type PanelRiel = 'columna' | 'ejercito' | 'cosas' | 'fundar';
let panelMapaAbierto: PanelRiel | null = null;
let menuEsquinaAbierto = false;
/** ¿Está montado el modo mundo (la pantalla Mapa)? Desde dentro de una plaza el modo mapa es solo para mirar. */
let enModoMundo = false;

/** Los radios de visión del servidor (`VISION`), para el encuadre de la cámara 3D: el héroe solo y la columna con soldados. */
let radiosDeVision: RadiosDeVision = { solo: 15, ejercito: 30 };

/** La vista previa de fundar para la vista 3D: la zona con que nacería la plaza, dónde cabría una aldea y las parcelas de bosque alrededor del
 * punto. Se recalcula solo cuando cambia el punto o la proyección. */
let fundacion3d: { clave: string; valor: FundacionEnVista | null } = { clave: '', valor: null };
function fundacionEnVista(): FundacionEnVista | null {
  const pos = estadoCliente.modoFundacionActivo ? estadoCliente.posicionFundacion : null;
  const clave = pos ? `${pos.x.toFixed(1)},${pos.y.toFixed(1)}:${estadoCliente.proyeccionUltima?.version ?? 0}:${estadoCliente.mapaCache?.mapa ? 1 : 0}` : '';
  if (clave !== fundacion3d.clave) {
    const sitio = pos ? sitioAqui(pos) : null;
    fundacion3d = { clave, valor: pos ? { centro: pos, radio: radioZonaInicial(), sitios: sitiosDeAldeaAlFundar(pos), parcelas: parcelasAlFundar(pos), ...(sitio ? { valido: sitio.motivo === null, prohibidos: sitio.prohibidos } : {}) } : null };
  }
  return fundacion3d.valor;
}

/** ¿Se puede fundar en `pos`, y dónde no se funda alrededor? (`ui/sitioDeFundacion.ts`). `null` mientras no estén el mapa y la proyección. */
function sitioAqui(pos: { x: number; y: number }): SitioDeFundacion | null {
  const p = estadoCliente.proyeccionUltima, mapa = estadoCliente.mapaCache?.mapa;
  return p && mapa ? sitioDeFundacion(p, mapa, pos) : null;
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
  const reglas = { vision: radiosDeVision, radioZonaInicial: radioZonaInicial(), radioProteccion: radioDeProteccionMercenarios() };
  const clave = `${claveSeleccion()}|${fundacion3d.clave}|${reglas.vision.solo},${reglas.vision.ejercito},${reglas.radioZonaInicial},${reglas.radioProteccion}`;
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

/** ¿Tiene el jugador algún asentamiento propio a la vista o en memoria? Sirve para destacar el icono de
 * Fundar mientras aún no tiene ninguno (no es el gate real: eso lo decide el backend). */
function tieneAsentamientoPropio(proyeccion: ProyeccionJugador): boolean {
  return asentamientosDelMapa(proyeccion).some((a) => a.faccionId === proyeccion.faccionId);
}

/** La Caravana de Fundación de campamento de la que eres titular (Doc 1.8/1.9b): la llevas tú y fundas tú. */
function caravanaDeFundacion(proyeccion: ProyeccionJugador) {
  return proyeccion.caravanas.find((c) => c.titularId === proyeccion.heroeId && c.tipo === 'construccion');
}

async function fundarAqui(): Promise<void> {
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!proyeccion) return;
  try {
    const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, 'fundar', {});
    if (!respuesta.resultado.ok) {
      // El motor dice el porqué en el código (agua, campamento o plaza demasiado cerca…); el detalle solo trae las coordenadas.
      const codigo = respuesta.resultado.codigoError ?? '';
      const explicado = explicarError(codigo);
      throw new ApiError(409, explicado !== codigo ? explicado : respuesta.resultado.detalleError ?? (codigo || 'No se pudo fundar aquí.'));
    }
    await refrescarDatosJuego(); // fundar te deja DENTRO: el router lleva a la pantalla Asentamiento
    // Con fundadores que residen en una plaza, la fundación espera a que decidan si se mudan (motor 0.99): el panel enseña la espera.
    const p = estadoCliente.proyeccionUltima;
    if (p && miColumna(p)?.fundacionPendienteHasta) { renderPanelRiel(); return; }
    estadoCliente.modoFundacionActivo = false;
    estadoCliente.posicionFundacion = null;
    panelMapaAbierto = null;
    renderPanelRiel();
  } catch (err) {
    const error = document.querySelector<HTMLElement>('#mapa-fundar-error');
    if (error) error.textContent = mensajeError(err);
  }
}

/** Abre (o cierra, si ya estaba) un panel del riel. Fundar además enciende la previsualización sobre el
 * canvas (círculo de zona + nodos), centrada en la columna del jugador. */
function abrirPanelRiel(panel: PanelRiel): void {
  menuEsquinaAbierto = false;
  sincronizarMenuEsquina();
  panelMapaAbierto = panelMapaAbierto === panel ? null : panel;
  const columna = estadoCliente.proyeccionUltima ? miColumna(estadoCliente.proyeccionUltima) : undefined;
  estadoCliente.modoFundacionActivo = panelMapaAbierto === 'fundar' && Boolean(columna);
  estadoCliente.posicionFundacion = estadoCliente.modoFundacionActivo && columna ? columna.posicionActual : null;
  renderPanelRiel(); // la vista 3D lee la vista previa de fundar en cada fotograma
}

// --- MENÚ DE ESQUINA (compartido entre las pantallas Mapa y Asentamiento) -----------------------

/** Markup del avatar + menú desplegable + overlay JSON. Las clases llevan prefijo `mapa-` por herencia,
 * pero el componente es común a las dos pantallas a pantalla completa. Crónica e Información (esta, solo en la plaza) salieron de la barra
 * del jugador a este menú, junto a «Cerrar sesión» (Víctor, 2026-12-14). */
function menuEsquinaHtml(conInformacion = false): string {
  const nombre = estadoCliente.proyeccionUltima?.heroe.displayName ?? estadoCliente.usuarioActivo;
  const iniciales = escaparHtml(nombre.substring(0, 2).toUpperCase());
  return `
    <button class="mapa-avatar" type="button" aria-label="Menú de sesión">${iniciales}</button>
    <div class="mapa-menu" hidden>
      <button data-menu="cronica" type="button">Crónica</button>
      ${conInformacion ? '<button data-menu="informacion" type="button">Información</button>' : ''}
      <button data-menu="refrescar" type="button">Refrescar</button>
      <button data-menu="rejilla" type="button">${textoRejilla()}</button>
      <button data-menu="pantalla" type="button">${textoPantallaCompleta()}</button>
      <button data-menu="partidas" type="button">Cambiar de partida</button>
      <button data-menu="logout" type="button">Cerrar sesión</button>
    </div>
`;
}

/** La rejilla de movimiento del servidor sobre el 3D (menú de la esquina); se recuerda en este navegador. */
let rejillaVisible = (() => { try { return localStorage.getItem('bronzeage.rejilla') === '1'; } catch { return false; } })();
let navegacion3d: Navegacion | null = null;
/** La vista 3D montada ahora, si la hay (para la rejilla). */
let vista3dActiva: VistaMundo3D | null = null;

function textoRejilla(): string {
  return rejillaVisible ? '✓ Rejilla de movimiento' : 'Mostrar rejilla de movimiento';
}

function textoPantallaCompleta(): string {
  return document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
}

/** Entra o sale de la pantalla completa del navegador (menú de la esquina). */
async function alternarPantallaCompleta(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen();
      // en Android, ya en pantalla completa, se puede fijar el horizontal; donde no, se ignora
      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape').catch(() => {});
    }
  } catch { /* el navegador la puede negar (sin gesto, iframe): no pasa nada */ }
}

// el texto del menú sigue al estado real (también al salir con Esc)
document.addEventListener('fullscreenchange', () => {
  document.querySelectorAll<HTMLButtonElement>('[data-menu="pantalla"]').forEach((b) => { b.textContent = textoPantallaCompleta(); });
});

function aplicarRejilla(): void {
  if (!vista3dActiva) return;
  if (rejillaVisible && !navegacion3d) {
    const grafo = grafoDeNavegacion();
    navegacion3d = grafo ? navegacionDesdeGrafo(grafo) : null;
  }
  vista3dActiva.fijarRejilla(navegacion3d, rejillaVisible);
}

function sincronizarMenuEsquina(): void {
  const menu = document.querySelector<HTMLElement>('.mapa-menu');
  if (menu) menu.hidden = !menuEsquinaAbierto;
}

function cablearMenuEsquina(contenedor: HTMLElement): void {
  contenedor.querySelector('.mapa-avatar')?.addEventListener('click', () => { menuEsquinaAbierto = !menuEsquinaAbierto; sincronizarMenuEsquina(); });
  contenedor.querySelector('[data-menu="cronica"]')?.addEventListener('click', () => {
    menuEsquinaAbierto = false;
    sincronizarMenuEsquina();
    panelJugador = panelJugador === 'cronica' ? null : 'cronica';
    renderPanelJugador(true);
  });
  contenedor.querySelector('[data-menu="informacion"]')?.addEventListener('click', () => { menuEsquinaAbierto = false; sincronizarMenuEsquina(); alternarVentanaPlaza('informacion'); });
  contenedor.querySelector('[data-menu="refrescar"]')?.addEventListener('click', () => { menuEsquinaAbierto = false; sincronizarMenuEsquina(); void refrescarDatosJuego(); });
  contenedor.querySelector<HTMLButtonElement>('[data-menu="rejilla"]')?.addEventListener('click', (ev) => {
    rejillaVisible = !rejillaVisible;
    try { localStorage.setItem('bronzeage.rejilla', rejillaVisible ? '1' : ''); } catch { /* sin almacenamiento: vale para esta sesión */ }
    (ev.currentTarget as HTMLButtonElement).textContent = textoRejilla();
    menuEsquinaAbierto = false;
    sincronizarMenuEsquina();
    aplicarRejilla();
  });
  contenedor.querySelector<HTMLButtonElement>('[data-menu="pantalla"]')?.addEventListener('click', () => {
    menuEsquinaAbierto = false;
    sincronizarMenuEsquina();
    void alternarPantallaCompleta();
  });
  contenedor.querySelector('[data-menu="partidas"]')?.addEventListener('click', () => volverALasPartidas());
  contenedor.querySelector('[data-menu="logout"]')?.addEventListener('click', () => cerrarSesionYVolverALogin());
  sincronizarMenuEsquina();
}

// --- BARRA SUPERIOR DEL JUGADOR (héroe, escuadras, Facción) Y VISTA DE MAPA DESDE DENTRO ---------------

/** El menú del jugador abierto (la barra es la misma en el mapa, el campamento y el asentamiento). Se cierra al cambiar de pantalla. */
let panelJugador: PanelJugador | null = null;
/** La pestaña abierta de la ventana Compañía (grupo, amigos, bloqueados). */
let pestanaCompania: PestanaCompania = 'grupo';
/** La pestaña abierta de la pantalla de Facción; se recuerda al cerrarla y volverla a abrir. */
let pestanaFaccion: PestanaFaccion = 'miembros';
/** ¿Está abierto el mapa «desde dentro» (botón Mapa de la barra) sobre el campamento o el asentamiento? */
let vistaMapaAbierta = false;
let controlVistaMapa: ControlMapa | null = null;
/** Elegir un punto en el modo mapa (la aldea agrícola, `ui/pueblos.ts`): el clic lo manda en vez de solo mirar; con `carta`, el clic elige el
 * `punto` y sale la carta junto a él, que lo manda con «Colocar aquí». Se olvida al cerrar el mapa. */
let eleccionEnMapa: { texto: string; zona?: { x: number; y: number }[]; alElegir: (q: { x: number; y: number }) => Promise<string | null>; sitios?: SitiosDeAldea | null; carta?: (q: { x: number; y: number }) => string; punto?: { x: number; y: number } } | null = null;
selectorDePunto.abrir = (texto, centro, zona, alElegir, sitios, cultivo, carta) => {
  eleccionEnMapa = { texto, zona, alElegir, sitios, carta };
  // eligiendo el sitio de una aldea con la capa de fertilidad puesta, la capa pasa a su cultivo: lo que se ve debajo de los cuadritos verdes es
  // la tierra de ese cultivo y no la de otro (0.194.0, Víctor 2026-11-10)
  if (cultivo && capasDelMapa().fertilidad && cultivosDeLasCapas().includes(cultivo)) { fijarCultivoDeLaCapa(cultivo); aplicarCapas(); }
  alternarVistaMapa(true, centro);
};

/** Pinta el botón activo de la barra y el panel abierto (`.jugador-panel`). Se llama al montar y en cada refresco; si nada cambió no toca el
 * DOM, o el sondeo de 3 s se llevaría lo que se está escribiendo. */
function renderPanelJugador(forzar = false): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  const barra = document.querySelector<HTMLElement>('.jugador-barra');
  const panel = document.querySelector<HTMLElement>('.jugador-panel');
  if (!barra || !panel || !proyeccion) return;
  actualizarCapaSocial(proyeccion, { ejecutar: ejecutarYRefrescar, escapar: escaparHtml });
  barra.querySelectorAll<HTMLButtonElement>('[data-panel-jugador]').forEach((boton) => {
    boton.classList.toggle('activo', boton.dataset.panelJugador === panelJugador);
  });
  barra.querySelector('[data-ver-mapa]')?.classList.toggle('activo', vistaMapaAbierta);
  pintarAlertas(barra, proyeccion);
  // La Facción va a pantalla completa; el resto, en el panel lateral.
  if (panelJugador !== 'faccion' && panelJugador !== 'base') panel.classList.remove('jugador-panel-completo', 'jugador-panel-faccion');
  if (panelJugador !== 'misiones') panel.classList.remove('jugador-panel-diario');
  if (panelJugador !== 'base') panel.classList.remove('jugador-panel-base');
  if (panelJugador === null) { panel.hidden = true; vaciar(panel); return; }
  panel.hidden = false;
  // La Base conserva el scroll al repintarse (cada clic del Séquito repinta); al cambiar de pestaña cambia el ámbito y vuelve arriba.
  if (forzar) invalidar(panel, panelJugador === 'base');
  if (panelJugador !== 'cronica') soltarCronica();
  if (panelJugador === 'cronica') {
    // La crónica del mundo (`ui/cronica.ts`): se pide al abrirla y lo nuevo llega en vivo.
    pintar(panel, htmlCronica(proyeccion, escaparHtml), () => cablearCronica(panel, () => { if (panelJugador === 'cronica') renderPanelJugador(true); }), 'cronica');
    return;
  }
  if (panelJugador === 'compania') {
    // La ventana Compañía (`ui/compania.ts`): el grupo, los amigos y los bloqueados.
    const social = datosSociales();
    if (!social) return;
    pintar(panel, htmlCompania(social, { pestana: pestanaCompania, yoId: proyeccion.heroeId, conectados: amigosEnElMundo(), nombreDePlaza: (id) => proyeccion.asentamientos.find((a) => a.id === id)?.nombre ?? 'una plaza' }, escaparHtml), () => cablearCompania(panel, {
      ejecutar: ejecutarYRefrescar, susurrar: (nombre) => { panelJugador = null; renderPanelJugador(true); susurrarAAmigo(nombre); },
      cambiarPestana: (x) => { pestanaCompania = x; renderPanelJugador(true); }, repintar: () => renderPanelJugador(true), cerrar: () => { panelJugador = null; renderPanelJugador(true); },
    }), `compania-${pestanaCompania}`);
    return;
  }
  if (panelJugador === 'avisos') {
    const cerrar = (): void => { panelJugador = null; renderPanelJugador(true); };
    pintar(panel, htmlAvisos(historialDeAvisos(), escaparHtml), () => cablearAvisos(panel, () => renderPanelJugador(), mostrarInforme, cerrar, (punto) => { cerrar(); alternarVistaMapa(true, punto); }), panelJugador);
    return;
  }
  if (panelJugador === 'base') {
    // La Base personal (`ui/basePersonal.ts`), a pantalla completa como la Facción. Con un loadout a medio editar no se repinta sola.
    if (!forzar && baseOcupada()) return;
    panel.classList.add('jugador-panel-completo', 'jugador-panel-faccion', 'jugador-panel-base');
    const repintar = (): void => renderPanelJugador(true);
    // En marcha el carro y la ración cambian con cada tick: se repinta solo si cambió, devolviendo lo que se estaba escribiendo.
    pintar(panel, htmlBasePersonal(proyeccion, escaparHtml, repintar), () => cablearBasePersonal(panel, proyeccion, {
      ejecutar: ejecutarYRefrescar, aplicar: aplicarYRefrescar, repintar,
      cerrar: () => { panelJugador = null; renderPanelJugador(true); },
      abrirInforme: mostrarInforme,
      abrirFaccion: (x) => { pestanaFaccion = x; panelJugador = 'faccion'; renderPanelJugador(true); },
      verEnMapa: (punto) => { panelJugador = null; renderPanelJugador(true); alternarVistaMapa(true, punto); },
    }), ambitoBase());
    return;
  }
  if (panelJugador === 'faccion') {
    // Creando una Facción o buscando a cuál pedir ingreso, el formulario es del jugador: solo se repinta al cambiar de modo (`forzar`).
    if (!forzar && proyeccion.faccionId === null && panel.querySelector('#form-crear-faccion, #input-buscar-faccion')) return;
    // Con Facción, a pantalla completa y por pestañas (sustituye al panel lateral); sin ella, la elección de crear o pedir ingreso.
    const propia = proyeccion.facciones.find((f) => f.id === proyeccion.faccionId);
    const pestana = propia ? (pestanaFaccion === 'resumen' ? 'miembros' : pestanaFaccion) : 'resumen';
    let cuerpo: string;
    if (propia && pestana === 'tablon') {
      cuerpo = propia.tablon ? `<section class="faccion-tablon">${htmlTablon(proyeccion, { tipo: 'faccion', id: propia.id, tablon: propia.tablon }, escaparHtml)}</section>` : '<p class="mapa-lista-vacia">Tu Facción aún no tiene tablón.</p>';
    } else if (propia && pestana === 'tecnologia') {
      // antes, el botón «Tecnología» de la barra de arriba (hasta la 0.121): la tecnología es de la Facción
      cuerpo = `<section class="faccion-tecnologia">${htmlTecnologia(proyeccion, escaparHtml, false)}</section>`;
    } else if (propia && pestana === 'ejercitos') {
      // antes, al pie del panel Ejército del mapa (hasta la 0.131)
      cuerpo = htmlEjercitosFaccion(proyeccion, escaparHtml);
    } else if (propia && pestana === 'misiones') {
      cuerpo = `<section class="faccion-misiones" data-dueno="faccion">${htmlListaMisiones(proyeccion, 'faccion', escaparHtml)}</section>`;
    } else {
      cuerpo = renderPestanaFaccion(proyeccion, escaparHtml, pestana, propia && pestana === 'miembros' ? htmlMiembrosFaccion(proyeccion, propia, escaparHtml) : '', Boolean(propia));
    }
    const pendientes = propia?.reyId === proyeccion.heroeId ? (propia.solicitudesIds ?? []).length : 0;
    const pestanas = propia
      ? `<nav class="faccion-pestanas" role="tablist">${PESTANAS_FACCION.map(([id, nombre]) => `<button type="button" role="tab" class="faccion-pestana${id === pestana ? ' activo' : ''}" aria-selected="${id === pestana}" data-pestana-faccion="${id}">${nombre}${id === 'miembros' && pendientes ? ` <span class="faccion-aviso">${pendientes}</span>` : ''}</button>`).join('')}</nav>`
      : '';
    const cabecera = `<div class="faccion-cabecera"><div class="mapa-panel-jugador">${propia ? 'Facción' : escaparHtml(proyeccion.heroe.displayName)}</div><button class="btn-secondary" type="button" data-cerrar-faccion aria-label="Cerrar">Cerrar</button></div>`;
    // Con Facción: el panel fijo de la izquierda (escudo, nombre, plazas, títulos y Dejar) y, a la derecha, las pestañas.
    const html = propia
      ? `${cabecera}<div class="faccion-marco">${htmlLateralFaccion(proyeccion, escaparHtml)}<div class="faccion-principal">${pestanas}<div class="faccion-cuerpo${pestana === 'diplomacia' ? ' faccion-cuerpo-diplomacia' : pestana === 'plazas' || pestana === 'tecnologia' ? ' faccion-cuerpo-ancho' : ''}">${cuerpo}</div></div></div>`
      : `${cabecera}<div class="faccion-cuerpo">${cuerpo}</div>`;
    panel.classList.add('jugador-panel-completo');
    panel.classList.toggle('jugador-panel-faccion', Boolean(propia));
    pintar(panel, html, () => {
      cablearFaccion(panel, proyeccion, () => renderPanelJugador(true));
      cablearPlazasFaccion(panel, () => renderPanelJugador(true));
      cablearListaDiplomacia(panel, () => renderPanelJugador(true));
      panel.querySelectorAll<HTMLButtonElement>('[data-pestana-faccion]').forEach((b) => b.addEventListener('click', () => {
        pestanaFaccion = b.dataset.pestanaFaccion as PestanaFaccion;
        renderPanelJugador(true);
      }));
      panel.querySelector('[data-cerrar-faccion]')?.addEventListener('click', () => { panelJugador = null; renderPanelJugador(true); });
      // Diplomacia: la Facción pulsada en la lista de la derecha se abre en el centro.
      panel.querySelectorAll<HTMLButtonElement>('[data-elegir-faccion]').forEach((b) => b.addEventListener('click', () => {
        elegirFaccion(b.dataset.elegirFaccion === proyeccion.faccionId ? null : b.dataset.elegirFaccion ?? null);
        renderPanelJugador(true);
      }));
      // «Ver en el mapa» de la pestaña Plazas: cierra la ventana y centra el mapa en la plaza.
      panel.querySelectorAll<HTMLButtonElement>('[data-centrar-x]').forEach((b) => b.addEventListener('click', () => {
        panelJugador = null;
        renderPanelJugador(true);
        alternarVistaMapa(true, { x: Number(b.dataset.centrarX), y: Number(b.dataset.centrarY) });
      }));
      const seccion = panel.querySelector<HTMLElement>('.faccion-misiones');
      if (seccion) cablearMisiones(seccion, proyeccion, ejecutarYRefrescar, () => renderPanelJugador(true));
      const tecnologia = panel.querySelector<HTMLElement>('.faccion-tecnologia');
      if (tecnologia) cablearTecnologia(tecnologia, ejecutarYRefrescar);
      const ejercitos = panel.querySelector<HTMLElement>('.faccion-ejercitos');
      if (ejercitos) cablearPanelEjercito(ejercitos, proyeccion, ejecutarYRefrescar, (m) => mostrarAviso(m, true));
      const tablon = panel.querySelector<HTMLElement>('.faccion-tablon');
      if (tablon) cablearTablon(tablon, ejecutarYRefrescar, () => renderPanelJugador(true));
    }, `faccion:${pestana}`);
    return;
  }
  if (panelJugador === 'misiones') {
    // La ventana de misiones va centrada, como el diario de misiones de WoW: lista a la izquierda y la misión abierta a la derecha. Dentro de una
    // plaza con tablón, con la pestaña de su tablón (que antes iba en la plaza, en Centro urbano).
    panel.classList.add('jugador-panel-diario');
    const plaza = proyeccion.heroe.ubicacion.tipo === 'asentamiento' ? proyeccion.asentamientos[0] : undefined;
    const tablon = plaza?.tablon ? { html: htmlTablon(proyeccion, { tipo: 'plaza', id: plaza.id, tablon: plaza.tablon }, escaparHtml), plaza: plaza.nombre ?? plaza.id, viendo: misionesEnTablon } : undefined;
    pintar(panel, htmlPanelMisiones(proyeccion, escaparHtml, tablon), () => {
      if (tablon?.viendo) cablearTablon(panel.querySelector<HTMLElement>('.diario-tablon') ?? panel, ejecutarYRefrescar, () => renderPanelJugador(true));
      else cablearMisiones(panel, proyeccion, ejecutarYRefrescar, () => renderPanelJugador(true));
      panel.querySelectorAll<HTMLButtonElement>('[data-diario-vista]').forEach((b) => b.addEventListener('click', () => { misionesEnTablon = b.dataset.diarioVista === 'tablon'; renderPanelJugador(true); }));
      panel.querySelector('[data-mision-cerrar]')?.addEventListener('click', () => { panelJugador = null; renderPanelJugador(true); });
    }, `misiones:${tablon?.viendo ? 'tablon' : 'lista'}`);
    return;
  }
}

/** Los indicadores de peligro de la barra: quién te persigue ahora (`teSigue` de los ejércitos avistados) y los avisos sin leer (rojo si alguno es un ataque). */
function pintarAlertas(barra: HTMLElement, p: ProyeccionJugador): void {
  const estados = barra.querySelector<HTMLElement>('.jugador-estados');
  // en la plaza, lo que le pasa a ella va en su blasón (`renderPanelEdificios` solo lo pinta donde está el riel)
  const htmlDeEstados = htmlEstados(p, escaparHtml, !vistaMapaAbierta && Boolean(document.querySelector('.asent-riel')));
  if (estados && estados.dataset.pintado !== htmlDeEstados) { estados.innerHTML = htmlDeEstados; estados.dataset.pintado = htmlDeEstados; }
  const sigue = p.ejercitosAvistados.filter((x) => x.teSigue);
  const alerta = barra.querySelector<HTMLElement>('.jugador-alerta');
  if (alerta) {
    alerta.hidden = sigue.length === 0;
    const quien = sigue.map((x) => `${p.facciones.find((f) => f.id === x.faccionId)?.nombre ?? 'sin Facción'}: ${x.heroeIds.map((id) => nombreDeHeroe(p, id)).join(', ') || `${x.participantes} héroes`}`).join(' · ');
    alerta.textContent = sigue.length === 0 ? '' : `⚠ Te persigue${sigue.length === 1 ? ' una columna' : `n ${sigue.length} columnas`} (${quien})`;
    alerta.title = 'Una columna ajena va tras la tuya. En el mapa, púlsalo para abrir su ficha (huir o plantar cara).';
    // En el mapa el aviso lleva a la ficha de quien te persigue (`ui/interaccionAjena.ts`).
    alerta.style.cursor = sigue.length === 0 ? '' : 'pointer';
    alerta.onclick = sigue.length === 0 ? null : () => { if (!document.querySelector('.mapa-seleccion')) return; seleccionMapa = { tipo: 'ejercitoAjeno', id: sigue[0]!.id }; renderSeleccionMapa(); };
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

/** El briefing de un combate, encima de lo que haya, hasta que se cierre. */
function mostrarInforme(informe: InformeDeCombate): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!proyeccion) return;
  document.querySelector('.briefing-fondo')?.remove();
  const fondo = document.createElement('div');
  fondo.className = 'briefing-fondo';
  fondo.innerHTML = `<section class="briefing" role="dialog" aria-label="Informe de combate"><button class="mapa-seleccion-cerrar" type="button" aria-label="Cerrar informe">×</button>${htmlInforme(informe, proyeccion, escaparHtml)}</section>`;
  fondo.addEventListener('click', (ev) => { if (ev.target === fondo || (ev.target as HTMLElement).closest('.mapa-seleccion-cerrar')) fondo.remove(); });
  document.body.appendChild(fondo);
}

/** En la ventana Misiones, dentro de una plaza con tablón: ¿se está viendo el tablón en vez de la lista? */
let misionesEnTablon = false;

/** Desde el rastreador: abre el panel Misiones en la pestaña de ese dueño. */
function abrirMisiones(d: Parameters<typeof elegirPestanaMisiones>[0], id?: string): void {
  elegirPestanaMisiones(d, id);
  misionesEnTablon = false;
  panelJugador = 'misiones';
  renderPanelJugador(true);
}

function cablearBarraJugador(contenedor: HTMLElement): void {
  contenedor.querySelectorAll<HTMLButtonElement>('[data-panel-jugador]').forEach((boton) => {
    boton.addEventListener('click', () => {
      const id = boton.dataset.panelJugador as PanelJugador;
      menuEsquinaAbierto = false;
      sincronizarMenuEsquina();
      panelJugador = panelJugador === id ? null : id;
      renderPanelJugador(true);
    });
  });
  contenedor.querySelector('[data-ver-mapa]')?.addEventListener('click', () => alternarVistaMapa());
}

/** Abre o cierra la Base personal (tecla B y yelmo de la barra). */
function alternarBase(abrir = panelJugador !== 'base'): void {
  if (!document.querySelector('.jugador-barra')) return;
  menuEsquinaAbierto = false;
  sincronizarMenuEsquina();
  panelJugador = abrir ? 'base' : null;
  renderPanelJugador(true);
}
// B abre o cierra la Base y Esc la cierra (o cierra el modo mapa); nunca mientras se escribe ni con un diálogo encima.
document.addEventListener('keydown', (ev) => {
  const t = ev.target as HTMLElement | null;
  if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
  if (ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('.dialogo-velo, .briefing-fondo')) return;
  if ((ev.key === 'b' || ev.key === 'B') && !ev.repeat) { ev.preventDefault(); alternarBase(); }
  else if (ev.key === 'Escape' && panelJugador === 'base' && !document.querySelector('.ta-ficha:not([hidden])')) { ev.stopImmediatePropagation(); alternarBase(false); }
  // con una ventana de la puerta abierta, Esc la cierra
  else if (ev.key === 'Escape' && ventanaPuertaAbierta() && !vistaMapaAbierta && panelJugador === null) { ev.stopImmediatePropagation(); cerrarVentanaPuerta(); renderSeleccionMapa(); }
  // con el modo mapa abierto (y nada encima), Esc lo cierra como la ✕ de su esquina
  else if (ev.key === 'Escape' && vistaMapaAbierta && panelJugador === null && !document.querySelector('.eleccion-clic, .mapa-capas-lista:not([hidden])')) { ev.stopImmediatePropagation(); alternarVistaMapa(false); }
}, true);

/** Dónde está el héroe en el mundo, para centrar el mapa: su columna, o el campamento o la plaza donde está. */
function posicionDelHeroe(p: ProyeccionJugador): { x: number; y: number } | null {
  return miColumna(p)?.posicionActual ?? campamentoActual(p)?.posicion ?? p.asentamientos[0]?.posicion ?? null;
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

/** Abre o cierra el MODO MAPA (botón Mapa de la barra, en cualquier pantalla): el mapa del mundo con la visión de ahora y zoom libre. En el
 * mundo, un clic sobre un elemento marcha hacia él (como en el modo mundo); en el suelo, nada. Se abre centrado en el héroe, o en `centro` («Mis cosas», el panel de ejército). */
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
  if (cargaDelMapa) abrirCarga('mundo', 'Abriendo el mapa');
  if (abrir) {
    pantalla.insertAdjacentHTML('beforeend', `<div class="mapa-screen mapa-interior">
      <div class="mapa-lienzo"><canvas id="mapa-interior"></canvas></div>
      ${htmlCapas('mapa', reglasDeAldea().fertilidadMinima, cultivosDeLasCapas())}
      <div class="mapa-zoom"><button type="button" data-zoom="in" aria-label="Acercar">+</button><button type="button" data-zoom="out" aria-label="Alejar">−</button></div>
      <button class="asent-ventana-cerrar mapa-interior-cerrar" type="button" title="Cerrar el mapa (Esc)" aria-label="Cerrar el mapa">✕</button>
      ${eleccionEnMapa ? `<div class="mapa-eleccion" role="status"><span>${escaparHtml(eleccionEnMapa.texto)}</span><p class="faction-error" data-eleccion-error role="alert"></p></div>` : ''}
    </div>`);
    const interior = pantalla.querySelector<HTMLElement>('.mapa-interior')!;
    cablearCapas(interior, aplicarCapas, cultivosDeLasCapas);
    // Eligiendo un punto, el clic lo manda; si el motor lo rechaza se dice por qué y se puede probar otro sitio.
    const alClicar = (evento: PointerEvent): void => {
      const eleccion = eleccionEnMapa;
      if (!controlVistaMapa) return;
      // Sin elegir sitio, en el mundo: un clic sobre un elemento (plaza, campamento, pueblo, avanzada…) lo selecciona y marcha hacia él, como en
      // el modo mundo; se vuelve al mundo para verlo. Un clic en el suelo no mueve a nadie, y desde dentro de una plaza el mapa sigue siendo para mirar.
      if (!eleccion) {
        // lo que anda, donde está ahora (como se pinta): la última proyección lo tiene donde lo dejó el servidor, a veces minutos atrás
        const p = proyeccionAlInstante() ?? estadoCliente.proyeccionUltima;
        if (!p || !enModoMundo) return;
        // con la lista de qué hay bajo el clic abierta, otro clic en el mapa solo la cierra
        if (eleccionClicAbierta()) { cerrarEleccionClic(); return; }
        resolverClic(p, objetosBajoElClic(p, controlVistaMapa.aMundo(evento)), (bajo) => {
          seleccionMapa = bajo.seleccion;
          alternarVistaMapa(false);
          renderSeleccionMapa();
          if (bajo.ir) void marcharAObjetivo(bajo.ir);
        }, () => {});
        return;
      }
      const q = controlVistaMapa.aMundo(evento);
      if (eleccion.carta) { eleccion.punto = q; pintarCartaDeEleccion(interior); void pintarVistaMapa(); return; }
      enviarEleccion(interior, eleccion, q);
    };
    // Arranca a un cuarto de la escala de visión (cuatro veces lo que ves de radio); de ahí, hasta el mundo entero o hasta la visión.
    const control = instalarZoomPan(interior, interior.querySelector<HTMLElement>('.mapa-lienzo')!, { alCambiar: () => void pintarVistaMapa(), factorInicial: eleccionEnMapa ? 1 : 0.25, alClicar });
    controlVistaMapa = control;
    void radioDeVision().then((r) => control.fijarRadioVision(r));
    interior.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((b) => b.addEventListener('click', () => control.zoomHacia(b.dataset.zoom === 'in' ? 1 : -1)));
    interior.querySelector('.mapa-interior-cerrar')?.addEventListener('click', () => alternarVistaMapa(false));
    void pintarVistaMapa(centro ?? true);
  } else {
    // De vuelta al modo mundo: la vista 3D vuelve a pintar sola, y a poner la escala de agarre de sus clics.
    eleccionEnMapa = null;
    seguirLoQueSeMira();
  }
  renderPanelJugador();
}

/** Manda el punto elegido; si el motor lo rechaza se dice por qué (en el letrero de arriba) y se puede probar otro sitio. */
function enviarEleccion(interior: HTMLElement, eleccion: NonNullable<typeof eleccionEnMapa>, q: { x: number; y: number }): void {
  const error = interior.querySelector<HTMLElement>('[data-eleccion-error]');
  if (error) error.textContent = 'Enviando…';
  void eleccion.alElegir(q).then((mensaje) => {
    if (mensaje) { if (error) error.textContent = mensaje; return; }
    eleccionEnMapa = null;
    alternarVistaMapa(false);
  });
}

/** La carta del punto elegido (la de la aldea, `htmlCartaDeAldea`), junto a él: a su derecha si cae en la mitad izquierda de la vista y a su
 * izquierda si no. Se recoloca en cada repintado del mapa (arrastrar, zoom). */
function pintarCartaDeEleccion(interior: HTMLElement): void {
  const eleccion = eleccionEnMapa, vista = controlVistaMapa?.zonaVisible();
  let carta = interior.querySelector<HTMLElement>('.eleccion-carta');
  if (!eleccion?.punto || !eleccion.carta || !vista) { carta?.remove(); return; }
  if (!carta || carta.dataset.punto !== `${eleccion.punto.x},${eleccion.punto.y}`) {
    carta?.remove();
    interior.insertAdjacentHTML('beforeend', `<div class="eleccion-carta">${eleccion.carta(eleccion.punto)}</div>`);
    carta = interior.querySelector<HTMLElement>('.eleccion-carta')!;
    carta.dataset.punto = `${eleccion.punto.x},${eleccion.punto.y}`;
    const punto = eleccion.punto;
    carta.querySelector('[data-aldea-colocar]')?.addEventListener('click', () => enviarEleccion(interior, eleccion, punto));
    carta.querySelector('[data-aldea-otro]')?.addEventListener('click', () => { eleccion.punto = undefined; pintarCartaDeEleccion(interior); void pintarVistaMapa(); });
  }
  const ancho = interior.clientWidth, alto = interior.clientHeight;
  const x = ((eleccion.punto.x - vista.minX) / (vista.maxX - vista.minX)) * ancho, y = ((eleccion.punto.y - vista.minY) / (vista.maxY - vista.minY)) * alto;
  const separa = 46, w = carta.offsetWidth, h = carta.offsetHeight;
  carta.style.left = `${Math.max(8, Math.min(ancho - w - 8, x < ancho / 2 ? x + separa : x - separa - w))}px`;
  carta.style.top = `${Math.max(8, Math.min(alto - h - 8, y - h / 2))}px`;
}

/** Los cultivos con capa de fertilidad en la lista: los que tu Facción ya desbloqueó (0.192.0, Víctor 2026-11-10). */
const cultivosDeLasCapas = (): Cultivo[] => cultivosDesbloqueados(estadoCliente.proyeccionUltima);

/** Las capas puestas o quitadas (botón de capas, en el modo mundo o en el mapa): las casillas de las dos pantallas dicen lo mismo, la vista 3D
 * pone o quita los nombres de los nodos y toma la distancia de carga, y el modo mapa se repinta. */
function aplicarCapas(): void {
  const c = capasDelMapa();
  document.querySelectorAll<HTMLInputElement>('.mapa-capas [data-capa]').forEach((casilla) => {
    const capa = casilla.dataset.capa as keyof CapasDelMapa;
    casilla.checked = c[capa];
    const leyenda = casilla.closest('.mapa-capas-lista')?.querySelector<HTMLElement>(`[data-leyenda="${capa}"]`);
    if (leyenda) leyenda.hidden = !c[capa];
  });
  const cultivo = cultivoVisible(cultivosDeLasCapas());
  document.querySelectorAll<HTMLInputElement>('.mapa-capas [data-capa-fertilidad]').forEach((r) => { r.checked = c.fertilidad && r.dataset.capaFertilidad === cultivo; });
  document.querySelectorAll<HTMLElement>('.mapa-capas [data-leyenda="fertilidad"]').forEach((l) => { l.hidden = !c.fertilidad; });
  vista3dActiva?.fijarNombresDeNodos(c.nombresDeNodos);
  vista3dActiva?.fijarFertilidad(c.fertilidad, reglasDeAldea().fertilidadMinima, cultivo);
  vista3dActiva?.fijarDistanciaDeCarga(distanciaDeCarga());
  if (vistaMapaAbierta) void pintarVistaMapa();
}

/** Qué se sabe de cada parcela de bosque, para la capa del modo mapa: se rehace cuando llega otra proyección (no con la del instante). */
let parcelasConocidas: { de: ProyeccionJugador; estadoDe: NonNullable<CapasTematicas['parcelas']>['estadoDe'] } | null = null;

/** Lo que el modo mapa pinta según las capas puestas. */
function capasTematicas(): CapasTematicas {
  const c = capasDelMapa(), base = estadoCliente.proyeccionUltima;
  if (c.parcelas && base && parcelasConocidas?.de !== base) parcelasConocidas = { de: base, estadoDe: clasificadorDeParcelas(base) };
  return {
    sinNombres: !c.nombresDeNodos,
    ...(c.fertilidad ? { fertilidad: { minimaAldea: reglasDeAldea().fertilidadMinima, cultivo: cultivoVisible(cultivosDeLasCapas()) } } : {}),
    ...(c.parcelas && parcelasConocidas ? { parcelas: { estadoDe: parcelasConocidas.estadoDe } } : {}),
  };
}

/** Da al lienzo del mapa la proporción del mundo (el del motor no es cuadrado); cambiar el alto borra el lienzo, así que solo si hace falta. */
function ajustarLienzo(canvas: HTMLCanvasElement, ancho: number, alto: number): void {
  const h = Math.round((canvas.width * alto) / ancho);
  if (canvas.height !== h) canvas.height = h;
}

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
  if (donde) controlVistaMapa?.centrar(donde, mapa.config.ancho, mapa.config.alto);
  controlVistaMapa?.fijarMundo(mapa.config.ancho, mapa.config.alto);
  if (!controlVistaMapa) return;
  const alDia = seguirLoQueSeMira();
  if (cargaDelMapa && controlVistaMapa.zonaVisible()) {
    cargaDelMapa = false;
    void (alDia ?? Promise.resolve()).then(cerrarCarga);
  }
  const escala = controlVistaMapa.transformar(ctx);
  pintarTerreno(ctx, mapa, p, escala, true, capasTematicas());
  pintarMiradas(ctx, p.miradasIntel ?? [], p.instante, escala);
  // Eligiendo el sitio de una aldea: la zona de la plaza, que es donde cabe.
  const zona = eleccionEnMapa?.zona;
  if (zona && zona.length > 2) {
    ctx.beginPath();
    zona.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x * escala, q.y * escala) : ctx.lineTo(q.x * escala, q.y * escala)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(216, 184, 120, 0.12)';
    ctx.fill();
    ctx.strokeStyle = '#d8b878';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // y encima los aros de separación de las plazas (la propia también) y los pueblos, para ver por qué un sitio no vale
  // Los cuadritos buenos llevan el color de su fertilidad en la capa de su cultivo (la rampa de la capa de fertilidad del mapa).
  if (eleccionEnMapa?.sitios) {
    const minima = reglasDeAldea().fertilidadMinima;
    pintarSitiosDeAldea(ctx, eleccionEnMapa.sitios, escala, (f) => { const [r, g, b] = colorDeFertilidad(f, minima); return `rgba(${r}, ${g}, ${b}, 0.9)`; });
    pintarArosDeAldea(ctx, eleccionEnMapa.sitios, escala);
  }
  // el sitio tocado, con lo que mide la aldea: claro si cabe, rojo si la carta dice que no; y su carta, junto a él
  const interior = canvas.closest<HTMLElement>('.mapa-interior');
  if (eleccionEnMapa?.punto && interior) {
    const q = eleccionEnMapa.punto, noCabe = Boolean(interior.querySelector('.eleccion-carta .carta-aldea-motivo'));
    const color = noCabe ? '#e2675a' : '#fff2c0';
    ctx.beginPath();
    ctx.arc(q.x * escala, q.y * escala, Math.max(6, radioDelMapa('aldea', 1) * escala), 0, Math.PI * 2);
    ctx.fillStyle = noCabe ? 'rgba(226, 103, 90, 0.25)' : 'rgba(255, 242, 192, 0.22)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(q.x * escala, q.y * escala, 4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  if (interior) pintarCartaDeEleccion(interior);
  // con la Caravana de Fundación (o el panel ⌂ abierto), dónde se fundaría y dónde no: a esta escala se ven los círculos de los campamentos
  const pos = estadoCliente.modoFundacionActivo ? estadoCliente.posicionFundacion : null;
  if (pos) {
    const sitio = sitioDeFundacion(p, mapa, pos);
    pintarPrevisualizacionFundacion(ctx, mapa, pos, escala, sitiosDeAldeaAlFundar(pos), parcelasAlFundar(pos), { valido: sitio.motivo === null, prohibidos: sitio.prohibidos });
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Pinta el riel (estado activo de cada icono) y el panel lateral abierto. Se llama al montar el Mapa y en
 * cada refresco. */
function renderPanelRiel(): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  const riel = document.querySelector<HTMLElement>('.mapa-riel');
  const panel = document.querySelector<HTMLElement>('.mapa-panel');
  if (!riel || !panel || !proyeccion) return;

  const columna = miColumna(proyeccion);
  const puedeFundar = Boolean(columna);
  // Llevando la Caravana de Fundación, el mapa enseña siempre dónde se puede fundar, siguiendo a la columna, y el panel ⌂ se abre solo la
  // primera vez (Víctor, 2026-11-22: «fundar sin adivinar»).
  const llevada = columna?.caravanaFundacionId;
  if (llevada && panelFundarAbiertoPor !== llevada) { panelFundarAbiertoPor = llevada; panelMapaAbierto = 'fundar'; }
  estadoCliente.modoFundacionActivo = Boolean(columna) && (panelMapaAbierto === 'fundar' || Boolean(llevada));
  estadoCliente.posicionFundacion = estadoCliente.modoFundacionActivo && columna ? columna.posicionActual : null;
  riel.querySelector('[data-panel="fundar"]')?.toggleAttribute('hidden', !puedeFundar);
  riel.querySelectorAll<HTMLButtonElement>('[data-panel]').forEach((boton) => {
    boton.classList.toggle('activo', boton.dataset.panel === panelMapaAbierto);
  });
  riel.querySelector('[data-panel="fundar"]')?.classList.toggle('destaca', puedeFundar && !tieneAsentamientoPropio(proyeccion));

  // El Ejército va en una ventana centrada, como la de Misiones (0.132.0); el resto, en el panel junto al riel.
  panel.classList.toggle('mapa-panel-ventana', panelMapaAbierto === 'ejercito');
  if (panelMapaAbierto === null) { panel.hidden = true; vaciar(panel); return; }
  panel.hidden = false;
  if (panelMapaAbierto === 'columna') {
    const almacen = almacenALaPuerta(proyeccion);
    pintar(panel, htmlColumna(proyeccion, escaparHtml, almacen !== null), () => cablearColumna(panel, proyeccion, ejecutarYRefrescar, () => {
      if (!almacen) return;
      seleccionMapa = almacen; // su ficha ofrece la ventana «Almacén» (`puertaDePlaza`, `puertaDeCampamento`)
      abrirVentanaPuerta(claveSeleccion(), 'almacen');
      renderSeleccionMapa();
    }), 'columna');
  } else if (panelMapaAbierto === 'ejercito') {
    // El modo mundo no se separa del héroe: ver otro sitio es abrir el modo mapa allí.
    pintar(panel, htmlPanelEjercito(proyeccion, escaparHtml), () => {
      cablearPanelEjercito(panel, proyeccion, ejecutarYRefrescar, avisoMapa);
      panel.querySelector('[data-cerrar-ejercito]')?.addEventListener('click', () => abrirPanelRiel('ejercito'));
    }, 'ejercito');
  } else if (panelMapaAbierto === 'cosas') {
    const asentamientos = asentamientosDelMapa(proyeccion).filter((a) => a.faccionId === proyeccion.faccionId);
    const columnas = proyeccion.ejercitos;
    const htmlCosas = `
      <span class="faction-kicker">Mis cosas</span>
      <div class="mapa-lista">
        <strong>Asentamientos</strong>
        ${asentamientos.length > 0
          ? asentamientos.map((a) => `<button class="mapa-lista-item" type="button" data-centrar-x="${a.posicion.x}" data-centrar-y="${a.posicion.y}">${escaparHtml(a.nombre ?? a.id)}<span>Nivel ${a.nivel}${a.recordado !== null ? ' · recordado' : ''}</span></button>`).join('')
          : '<p class="mapa-lista-vacia">Ninguno a la vista.</p>'}
        <p id="mapa-cosas-error" class="faction-error" role="alert"></p>
        <strong>Columnas</strong>
        ${columnas.length > 0
          ? columnas.map((e) => `<button class="mapa-lista-item" type="button" data-centrar-x="${e.posicionActual.x}" data-centrar-y="${e.posicionActual.y}">${e.participantes.some((p) => p.heroeId === proyeccion.heroeId) ? 'Tu columna' : escaparHtml(e.id)}<span>${e.estado}</span></button>`).join('')
          : '<p class="mapa-lista-vacia">Ninguna.</p>'}
      </div>`;
    pintar(panel, htmlCosas, () => panel.querySelectorAll<HTMLButtonElement>('.mapa-lista-item').forEach((boton) => {
      boton.addEventListener('click', () => alternarVistaMapa(true, { x: Number(boton.dataset.centrarX), y: Number(boton.dataset.centrarY) }));
    }), 'cosas');
  } else {
    // fundar: solo con una Caravana de Fundación enganchada, y donde se está (Doc 1.3, 1.8)
    // La de fundación va en `caravanaFundacionId` de la columna (motor d8ef09c), no en `caravanasAdjuntasIds`; funda el Líder de la columna.
    const caravana = (llevada ? proyeccion.caravanas.find((c) => c.id === llevada) : undefined) ?? caravanaDeFundacion(proyeccion);
    const enganchada = Boolean(llevada || (caravana && columna?.caravanasAdjuntasIds?.includes(caravana.id)));
    const esLider = !columna?.liderId || columna.liderId === proyeccion.heroeId;
    const htmlFundar = `
      <span class="faction-kicker">Fundar asentamiento${!caravana && !enganchada
        ? ayuda('mapa:fundar', 'Una Facción sin plaza la compra en un campamento de mercenarios con el fondo de sus héroes; con plaza, se lanza desde Centro urbano › Fundación. Quien la compra o la lanza la lleva.')
        : enganchada ? ayuda('mapa:fundar', `Se funda donde está ahora tu columna: en tierra firme y llana, fuera del bosque cerrado y de la orilla del río, fuera del territorio de otra plaza, a ${distanciasDeFundar().plazas} o más de cualquier plaza y a ${distanciasDeFundar().campamentos} o más de cualquier campamento de mercenarios. El aro de la zona sale verde donde se puede y rojo donde no; los círculos rojos son donde no se funda.`) : ''}</span>
      ${columna?.fundacionPendienteHasta && columna.fundacionPendienteHasta > proyeccion.instante
        ? `<p class="fundacion-gate ok">Fundando: cada fundador que vive en otra plaza decide si se muda. Quedan ${Math.ceil((columna.fundacionPendienteHasta - proyeccion.instante) / 1000)} s; la columna espera parada.</p>
          ${esLider ? '<button id="btn-cancelar-fundacion" class="btn-secondary" type="button">Cancelar la fundación</button>' : ''}`
        : !caravana && !enganchada
        ? '<p>Se funda con una Caravana de Fundación.</p>'
        : enganchada && !esLider
          ? `<p>Tu ejército lleva la Caravana de Fundación. Funda su Líder, ${escaparHtml(nombreDeHeroe(proyeccion, columna!.liderId!))}, donde esté la columna.</p>`
        : enganchada
          ? `${((sitio) => sitio?.motivo
              ? `<p class="fundacion-gate falta fundar-aqui-no">Aquí no: ${escaparHtml(sitio.motivo)}</p><p class="asent-lado-nota">Marcha con tu columna hasta que el aro se ponga verde.</p>`
              : `<p class="fundacion-gate ok fundar-aqui-si">Aquí se puede fundar.</p>`)(estadoCliente.posicionFundacion ? sitioAqui(estadoCliente.posicionFundacion) : null)}
            <p>Estos son los recursos a tu alcance:</p>
            <div id="mapa-fundar-recursos">${resumenRecursosFundacion(escaparHtml, false)}</div>
            ${estadoCliente.posicionFundacion && sitioAqui(estadoCliente.posicionFundacion)?.motivo ? '' : '<button id="btn-fundar-aqui" class="btn-primary" type="button">Fundar aquí</button>'}`
          : `<p>Tu Caravana de Fundación espera en ${caravana!.origenCampamentoId ? 'su campamento' : 'su plaza'}. Para llevártela, sal de allí como ejército y, al partir, elige llevarla; o lleva tu ejército a la puerta y engánchala.</p>
            <button id="btn-enganchar-caravana" class="btn-primary" type="button">Enganchar caravana</button>`}
      <p id="mapa-fundar-error" class="faction-error" role="alert"></p>`;
    pintar(panel, htmlFundar, () => {
      panel.querySelector('#btn-fundar-aqui')?.addEventListener('click', () => void fundarAqui());
      panel.querySelector('#btn-cancelar-fundacion')?.addEventListener('click', async () => {
        const mensaje = await ejecutarYRefrescar('cancelarFundacionPendiente', { heroeId: proyeccion.heroeId });
        const error = document.querySelector<HTMLElement>('#mapa-fundar-error');
        if (error) error.textContent = mensaje ?? '';
      });
      panel.querySelector('#btn-enganchar-caravana')?.addEventListener('click', async () => {
        const mensaje = await ejecutarYRefrescar('adjuntarCaravana', { ejercitoId: columna?.id, caravanaId: caravana?.id, heroeId: proyeccion.heroeId });
        const error = document.querySelector<HTMLElement>('#mapa-fundar-error');
        if (error) error.textContent = mensaje ?? '';
      });
    }, 'fundar');
  }
}

// Pantalla MAPA (`montarMapa`): el mundo alrededor del héroe a pantalla completa, en 3D (`montarVista3D`, docs/Mundo_3D.md), con movimiento
// por clic y el panel de Selección; el botón Mapa abre encima el modo mapa, en 2D.

/** El selector «añadir a víveres» (abierto o no, y la cantidad que va eligiendo): vive entre repintados, porque el sondeo de 3 s rehace la barra. */
let selectorViveres: { abierto: boolean; cantidad: number } = { abierto: false, cantidad: 1 };

/**
 * Barra inferior del mundo abierto: los VÍVERES de tu héroe (backend Doc 5.13, 2026-10-08): el trigo que come tu columna, siempre contigo y nunca
 * descargable, hasta `LOGISTICA.capacidadViveresPorHeroe`. El carro ya no se come; de él se pasa trigo con «`pasarAViveres`» (solo el Líder, solo lo que
 * cabe). En un ejército el backend suma los víveres de todos, pero la proyección solo trae los tuyos: aquí, los tuyos frente a lo que cabe a un héroe.
 */
function pintarComida(p: ProyeccionJugador): void {
  const caja = document.querySelector<HTMLElement>('.mapa-comida');
  if (!caja) return;
  const columna = p.ejercitos.find((x) => x.participantes.some((y) => y.heroeId === p.heroeId));
  if (!columna) { caja.hidden = true; selectorViveres.abierto = false; return; }
  // Los víveres de una columna son los de todos sus héroes: caben `capacidadViveresPorHeroe` por cada uno (`racion::capacidad_viveres` del motor).
  const capacidad = capacidadDeViveres(() => { invalidar(caja); pintarComida(p); }) * Math.max(1, columna.participantes.length);
  const viveres = Math.floor(p.heroe.viveres ?? 0);
  const hueco = Math.max(0, capacidad - viveres);
  const enElCarro = Math.floor(columna.suministro?.['trigo'] ?? 0);
  const maximo = Math.min(enElCarro, hueco);
  const esLider = columna.liderId === p.heroeId;
  const motivo = !esLider ? 'Solo el Líder de la columna pasa trigo del carro a los víveres.' : enElCarro < 1 ? 'El carro no lleva trigo.' : hueco < 1 ? 'Tus víveres están llenos.' : '';
  if (motivo) selectorViveres.abierto = false;
  selectorViveres.cantidad = Math.max(1, Math.min(selectorViveres.cantidad, maximo || 1));
  const fraccion = capacidad > 0 ? Math.min(1, viveres / capacidad) : 0;
  // Marcha forzada a la izquierda de los víveres: encendida o apagada; solo el Líder la cambia (`marchaForzada { ejercitoId, activa }`).
  const forzada = columna.marchaForzada === true;
  const botonForzada = `<button type="button" class="mapa-forzada${forzada ? ' activa' : ''}" data-viveres="forzada" aria-pressed="${forzada}"${esLider ? '' : ' disabled'} title="${escaparHtml(`Marcha forzada ${forzada ? 'puesta' : 'quitada'}: ×1,5 de velocidad y, solo mientras marcha, ×2 de víveres.${esLider ? ` Pulsa para ${forzada ? 'quitarla' : 'ponerla'}.` : ' Solo el Líder la cambia.'}`)}">» Marcha forzada</button>`;
  // Al lado, la velocidad de la columna en iconos, del color de su ritmo frente a la infantería ligera (ui/velocidadColumna.ts).
  const velocidad = htmlIndicadorVelocidad(velocidadEstimadaDeColumna(p, columna), escaparHtml);
  const vuelta = vueltaABase(p, columna);
  const botonVuelta = vuelta?.estado === 'lista' ? `<button type="button" class="btn-secondary" data-viveres="volver" title="Gratis: entras al instante en ${escaparHtml(vuelta.destino)}. Se puede usar una vez al día.">🏠 Volver a la base</button>`
    : vuelta?.estado === 'impedida' ? `<button type="button" class="btn-secondary" disabled title="${escaparHtml(vuelta.motivo)}">🏠 Volver a la base</button>`
    : vuelta ? `<small class="mapa-volver-espera" title="Volver a la base: podrás usarlo de nuevo dentro de ${textoDeEspera(vuelta.faltaMs)}.">🏠 ${textoDeEspera(vuelta.faltaMs)}</small>` : '';
  const html = `${botonForzada}${botonVuelta}${velocidad}<span>🌾 Víveres</span><div class="mapa-comida-barra"><i style="width:${(fraccion * 100).toFixed(1)}%"></i></div><strong>${viveres} / ${capacidad}</strong>
    <button type="button" class="btn-secondary" data-viveres="abrir"${motivo ? ' disabled' : ''} title="${escaparHtml(motivo || 'Pasa trigo del carro a tus víveres: lo que cabe.')}">＋ desde el carro</button>
    ${selectorViveres.abierto ? `<div class="mapa-comida-selector"><span>Trigo del carro: ${enElCarro} · cabe ${hueco}</span><input type="range" min="1" max="${maximo}" value="${selectorViveres.cantidad}" data-viveres="barra" /><input type="number" class="form-input" min="1" max="${maximo}" value="${selectorViveres.cantidad}" data-viveres="cantidad" /><button type="button" class="btn-primary" data-viveres="confirmar">Pasar a víveres</button><p class="faction-error" data-campo="error-viveres" role="alert"></p></div>` : ''}`;
  caja.hidden = false;
  caja.classList.toggle('poca', fraccion < 0.25);
  caja.title = 'Víveres: el trigo que come tu columna: en marcha, media ración; acampada, una vigésima parte de eso. Sin víveres, la moral cae y la tropa deserta. Siempre van contigo.';
  const valor = (): number => Math.max(1, Math.min(maximo, Math.floor(Number(caja.querySelector<HTMLInputElement>('input[data-viveres="cantidad"]')?.value ?? 1)) || 1));
  pintar(caja, html, () => {
    caja.querySelector<HTMLButtonElement>('[data-viveres="forzada"]')?.addEventListener('click', async (ev) => {
      const boton = ev.currentTarget as HTMLButtonElement;
      boton.disabled = true;
      const mensaje = await ejecutarYRefrescar('marchaForzada', { ejercitoId: columna.id, activa: !forzada });
      boton.disabled = false;
      if (mensaje) avisoMapa(mensaje);
    });
    caja.querySelector<HTMLButtonElement>('[data-viveres="volver"]')?.addEventListener('click', async (ev) => {
      const boton = ev.currentTarget as HTMLButtonElement; // antes del await: después, currentTarget ya es null
      if (vuelta?.estado !== 'lista' || !(await confirmar('No podrás volver a usarlo en 24 h.', { titulo: `¿Volver ahora a ${vuelta.destino}?`, aceptar: 'Volver' }))) return;
      boton.disabled = true;
      const mensaje = await ejecutarYRefrescar('volverABase', { heroeId: p.heroeId });
      boton.disabled = false;
      if (mensaje) avisoMapa(mensaje);
    });
    caja.querySelector('[data-viveres="abrir"]')?.addEventListener('click', () => { selectorViveres = { abierto: !selectorViveres.abierto, cantidad: maximo || 1 }; pintarComida(p); });
    caja.querySelector<HTMLInputElement>('input[data-viveres="barra"]')?.addEventListener('input', (ev) => {
      selectorViveres.cantidad = Number((ev.target as HTMLInputElement).value);
      const n = caja.querySelector<HTMLInputElement>('input[data-viveres="cantidad"]'); if (n) n.value = String(selectorViveres.cantidad);
    });
    caja.querySelector<HTMLInputElement>('input[data-viveres="cantidad"]')?.addEventListener('input', () => {
      selectorViveres.cantidad = valor();
      const b = caja.querySelector<HTMLInputElement>('input[data-viveres="barra"]'); if (b) b.value = String(selectorViveres.cantidad);
    });
    caja.querySelector<HTMLButtonElement>('[data-viveres="confirmar"]')?.addEventListener('click', async (ev) => {
      const boton = ev.currentTarget as HTMLButtonElement;
      boton.disabled = true;
      const mensaje = await ejecutarYRefrescar('pasarAViveres', { cantidad: valor() });
      boton.disabled = false;
      if (mensaje === null) { selectorViveres.abierto = false; return; }
      const error = caja.querySelector<HTMLElement>('[data-campo="error-viveres"]'); if (error) error.textContent = mensaje;
    });
  }, 'viveres');
}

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
  menuEsquinaAbierto = false;
  app.innerHTML = `<div class="mapa-screen">
    <div class="mapa-lienzo"><p class="mapa-cargando">Cargando el mundo…</p></div>
    ${htmlBarraJugador(proyeccion, escaparHtml)}
    <aside class="mapa-panel" hidden></aside>
    <aside class="jugador-panel" hidden></aside>
    <aside class="mapa-seleccion" hidden></aside>
    ${HTML_VENTANA_PUERTA}
    <p class="mapa-aviso" role="status" hidden></p>
    <div class="mapa-abajo">
      <nav class="mapa-riel" aria-label="Paneles del mapa">
        <button type="button" data-panel="columna" title="Lo que llevas: tropa y carro" aria-label="Lo que llevas: tropa y carro">⚔</button>
        <button type="button" data-panel="ejercito" title="Ejército: quién va, su tropa, la carga y las caravanas" aria-label="Ejército">⚑</button>
        <button type="button" data-panel="cosas" title="Mis cosas" aria-label="Mis cosas">📍</button>
        <button type="button" data-panel="fundar" title="Fundar asentamiento" aria-label="Fundar asentamiento" hidden>⌂</button>
      </nav>
      <div class="mapa-comida" role="status" hidden></div>
    </div>
    <div class="mapa-zoom-movil" role="group" aria-label="Zoom del mapa"><button type="button" data-zoom-mundo="in" aria-label="Acercar" title="Acercar">+</button><button type="button" data-zoom-mundo="out" aria-label="Alejar" title="Alejar">−</button></div>
    ${htmlCapas('mundo', reglasDeAldea().fertilidadMinima, cultivosDeLasCapas())}
    ${menuEsquinaHtml()}
  </div>`;
  const contenedor = document.querySelector<HTMLElement>('.mapa-screen')!;
  cablearCapas(contenedor, aplicarCapas, cultivosDeLasCapas);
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
      if (bajo.ir) void marcharAObjetivo(bajo.ir);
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
  listoDeLaVista = montarVista3D(lienzo, alClicar).then((v) => { if (desmontado) v?.destruir(); else { vista3d = vista3dActiva = v; aplicarRejilla(); aplicarCapas(); } });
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
    guardarVistaMapa(gameId, { escala: 1, cx: donde?.x ?? 0, cy: donde?.y ?? 0, panel: panelMapaAbierto === 'fundar' ? null : panelMapaAbierto, seleccion: seleccionMapa });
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

  contenedor.querySelectorAll<HTMLButtonElement>('.mapa-riel [data-panel]').forEach((boton) => {
    boton.addEventListener('click', () => abrirPanelRiel(boton.dataset.panel as PanelRiel));
  });
  cablearMenuEsquina(contenedor);
  cablearBarraJugador(contenedor);

  renderPanelRiel();
  if (seleccionMapa) renderSeleccionMapa();
}

// --- VENTANA «SALIR AL MUNDO» (ui/ventanaSalida.ts): la misma en la plaza, el campamento y el pueblo ---------------------------

const HTML_VELO_SALIDA = '<div class="salida-velo" hidden><section class="salida-ventana" role="dialog" aria-label="Salir al mundo"></section></div>';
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

function abrirVentanaSalida(): void {
  reiniciarVentanaSalida();
  ventanaSalidaAbierta = true;
  renderVentanaSalida();
}

function cerrarVentanaSalida(): void {
  ventanaSalidaAbierta = false;
  renderVentanaSalida();
}

function renderVentanaSalida(): void {
  const velo = document.querySelector<HTMLElement>('.salida-velo');
  const ventana = velo?.querySelector<HTMLElement>('.salida-ventana');
  const p = estadoCliente.proyeccionUltima;
  if (!velo || !ventana) return;
  const lugar = p && ventanaSalidaAbierta ? lugarDeSalida(p) : null;
  if (!p || !lugar) { velo.hidden = true; vaciar(ventana); return; }
  if (velo.hidden) {
    velo.hidden = false;
    // Se cierra con el fondo (una vez por velo: cada pantalla monta el suyo) o con Escape.
    if (!velo.dataset.cableado) {
      velo.dataset.cableado = '1';
      velo.addEventListener('click', (ev) => { if (ev.target === velo) cerrarVentanaSalida(); });
    }
  }
  pintarVentanaSalida(ventana, p, lugar, ejecutarYRefrescar, cerrarVentanaSalida, renderVentanaSalida, escaparHtml);
}

// --- PANTALLA ASENTAMIENTO (T6) -----------------------------------------------------------------

/** Las ventanas de la plaza (Víctor, 2026-11-02, «rehacer la interfaz de asentamiento»): cada una con su icono en el riel de la izquierda, salvo la
 * subida de nivel (el medallón del blasón) e Información (el menú del avatar). Solo hay una abierta, a media pantalla, junto al riel. */
type VentanaPlaza = 'construccion' | 'gobierno' | 'defensa' | 'territorio' | 'reclutamiento' | 'taberna' | 'mercado' | 'armeria' | 'ejercito' | 'aedas' | 'mercenarios' | 'ascenso' | 'informacion' | 'almacen' | 'estado' | 'edificio';
let ventanaPlaza: VentanaPlaza | null = null;
/** La subpestaña elegida en cada ventana que tiene varias. */
const subDeVentana: Partial<Record<VentanaPlaza, string>> = {};
/** Lo que cuelga del blasón: la tarjeta de la residencia (la casa) o la de la capital (la corona). */
let popBlason: 'residencia' | 'capital' | null = null;
/** ¿Se está cambiando el nombre en el blasón? Sobrevive a los repintados del sondeo. */
let editandoNombrePlaza = false;

/** ¿Resides en la plaza donde estás? (fundadores y quienes compraron casa: así lo cuenta la proyección). */
function resideEnLaPlaza(p: ProyeccionJugador, a: Asentamiento): boolean {
  return (a.casasCompradas ?? []).includes(p.heroeId);
}

/**
 * Mudar tu base a esta plaza (`cambiarResidencia`, Doc 2.5): atómico, deja la residencia actual (otra plaza de tu Facción o el campamento de mercenarios donde vivas)
 * y toma esta; tu campamento se muda contigo, tu guarnición se suelta y hay un enfriamiento antes de volver a mudarte. El backend valida Facción, puerta y
 * enfriamiento, y su motivo se enseña tal cual.
 */
async function mudarseAEstaPlaza(): Promise<void> {
  const p = estadoCliente.proyeccionUltima;
  const a = p?.asentamientos[0];
  if (!p || !a) return;
  const guarnicion = p.heroe.escuadrones.some((s) => s.enGuarnicion);
  const aviso = `Vas a hacer de ${a.nombre ?? a.id} tu base: dejas de residir donde vives ahora y tu campamento se muda contigo.${guarnicion ? ' Tu guarnición se suelta.' : ''} Después hay que esperar un tiempo para volver a mudarte. ¿Seguro?`;
  if (!(await confirmar(aviso, { titulo: '¿Hacer de esta plaza tu base?', aceptar: 'Hacerla mi base' }))) return;
  errorDePlaza(await ejecutarYRefrescar('cambiarResidencia', { destinoId: a.id, heroeId: p.heroeId }));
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

/** Lanza un comando de gestión del asentamiento y refresca; el rechazo sale flotando (`errorDePlaza`). El botón pulsado (`boton`) se queda «en
 * marcha» hasta que llega la respuesta, para que el clic se note al momento (Víctor, 2026-11-03: pasaban segundos sin que la interfaz dijera
 * nada). En la consola queda cuánto tardó cada parte: el motor en contestar, la proyección y los paneles, y la vista 3D. */
async function ejecutarAccionAsent(tipo: string, params: Record<string, unknown>, boton?: HTMLElement | null): Promise<void> {
  boton?.classList.add('pendiente');
  boton?.setAttribute('aria-busy', 'true');
  const t0 = performance.now();
  try {
    const respuesta = await ejecutarComando(estadoCliente.gameIdActivo, tipo, params);
    const t1 = performance.now();
    if (!respuesta.resultado.ok) throw errorDeRechazo(respuesta.resultado, 'El servidor rechazó la operación.');
    await refrescarDatosJuego();
    const t2 = performance.now();
    const dibujo = dibujoPlaza?.hecho;
    void (dibujo ?? Promise.resolve(0)).then((ms) => console.info(`[plaza] ${tipo}: motor ${Math.round(t1 - t0)} ms · proyección y paneles ${Math.round(t2 - t1)} ms · vista 3D ${Math.round(ms)} ms`));
  } catch (err) {
    errorDePlaza(mensajeError(err));
  } finally {
    boton?.classList.remove('pendiente');
    boton?.removeAttribute('aria-busy');
  }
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
const RIEL: { id: VentanaPlaza; titulo: string; icono: string; requiere?: { tipo: string; nombre: string }; deVisita?: true }[] = [
  { id: 'construccion', titulo: 'Construcción', icono: ICONO_RIEL.construccion },
  { id: 'gobierno', titulo: 'Gobierno', icono: ICONO_RIEL.gobierno },
  { id: 'defensa', titulo: 'Defensa', icono: iconoEdificio('muralla', 28) },
  { id: 'territorio', titulo: 'Territorio', icono: ICONO_RIEL.territorio, deVisita: true },
  { id: 'reclutamiento', titulo: 'Reclutamiento', icono: iconoEdificio('barracon', 28) },
  { id: 'taberna', titulo: 'Taberna', icono: iconoEdificio('taberna', 28), requiere: { tipo: 'taberna', nombre: 'una Taberna' } },
  { id: 'mercado', titulo: 'Mercado', icono: iconoEdificio('mercado', 28), requiere: { tipo: 'mercado', nombre: 'un Mercado' }, deVisita: true },
  // la Armería (0.207.0, motor 457c278): tienda, forja y, al Tesorero o al Gobernador, abrir la forja; también de visita
  { id: 'armeria', titulo: 'Armería', icono: iconoEdificio('armeria', 28), requiere: { tipo: 'armeria', nombre: 'una Armería' }, deVisita: true },
  // unirse a un ejército de tu Facción que pasa cerca (antes, el botón «Ejércitos» de arriba): solo sale cuando hay a cuál (`ejercitosParaUnirse`)
  { id: 'ejercito', titulo: 'Unirse a un ejército', icono: ICONO_RIEL.ejercito },
  // los Aedas de la plaza (Víctor, 2026-11-07; antes en Facción → Tecnología): solo sale con un Aeda dentro, itinerante parado o residente
  { id: 'aedas', titulo: 'Aedas', icono: ICONO_RIEL.aedas },
  // los mercenarios a sueldo de la plaza (Facción › Mercenarios pasó aquí, 2026-12-03): solo sale si la plaza tiene alguno
  { id: 'mercenarios', titulo: 'Mercenarios', icono: ICONO_RIEL.mercenarios },
];

/** Un clic en uno de estos edificios (en pie) en la vista 3D abre su ventana, además de su ficha. */
const VENTANA_DE_EDIFICIO: Record<string, VentanaPlaza> = { barracon: 'reclutamiento', galeriaDeTiro: 'reclutamiento', caballerizas: 'reclutamiento', taberna: 'taberna', mercado: 'mercado', albergueCaravanas: 'mercado', armeria: 'armeria', centroUrbano: 'ascenso' };
/** La subpestaña de esa ventana que abre el clic, si no es la primera: el Albergue de caravanas lleva a las Caravanas del Mercado y el Centro urbano a «Subir de nivel». */
const SUB_DE_EDIFICIO: Record<string, string> = { albergueCaravanas: 'caravanas', centroUrbano: 'subir' };

/** Las subpestañas extra de Centro urbano que ya tienen ventana; las que se añadan sin sitio salen en Gobierno. Misiones y Tablón van en el botón
 * Misiones de la barra; la Residencia, en la casa del blasón; Información, en el menú del avatar. */
const EXTRAS_CON_SITIO = new Set(['guarnicion', 'muralla', 'puerta', 'residencia', 'tesoreria', 'misiones', 'tablon', 'pueblos', 'informacion']);

function subpestanas(lista: [string, string][], actual: string, avisos: readonly string[] = []): string {
  return `<div class="asent-tabs asent-subtabs">${lista.map(([id, nombre]) => `<button class="asent-tab${id === actual ? ' activo' : ''}" type="button" data-sub="${id}">${nombre}${avisos.includes(id) ? '<b class="asent-aviso-atencion" aria-label="Lista">!</b>' : ''}</button>`).join('')}</div>`;
}

/** ¿Se puede lanzar ya una Caravana de Fundación desde esta plaza? Enciende el «!» de su pestaña en la ventana de la plaza (Víctor, 2026-11-04). */
function fundacionListaEn(p: ProyeccionJugador, a: Asentamiento): boolean {
  return a.faccionId === p.faccionId && fundacionLista({ proyeccion: p, asentamiento: a, resideAqui: resideEnLaPlaza(p, a), escapar: escaparHtml, refrescar: renderPanelEdificios });
}

/** Lo que reciben las piezas de la plaza para pintarse en `cuerpo`. */
function contextoPlaza(p: ProyeccionJugador, a: Asentamiento, cuerpo: HTMLElement): ContextoPlaza {
  return { proyeccion: p, asentamiento: a, cuerpo, ejecutar: ejecutarYRefrescar, refrescar: renderPanelEdificios, cargo: cargoConstructor(a, p.heroeId), resideAqui: resideEnLaPlaza(p, a), escapar: escaparHtml };
}

/** Con la plaza tomada solo siguen Defensa, Territorio, Estado y Almacén (y la Información); el resto sale en el riel apagado con su candado. */
const VENTANAS_DE_TOMADA = new Set<VentanaPlaza>(['defensa', 'territorio', 'estado', 'almacen', 'informacion', 'edificio']);
const ventanaUsable = (v: VentanaPlaza, a: Asentamiento): boolean => !a.tomada || VENTANAS_DE_TOMADA.has(v);

/** ¿Se puede abrir ahora esa ventana en esta plaza? */
function ventanaDisponible(v: VentanaPlaza, p: ProyeccionJugador, a: Asentamiento): boolean {
  const ajena = esPlazaAjena(p, a);
  if (v === 'informacion') return true;
  if (v === 'ascenso') return !ajena;
  // el detalle del edificio elegido: lo abre el botón «Detalle» de su ficha y se cierra si ya no hay edificio elegido
  if (v === 'edificio') return Boolean(edificioElegidoEn(a));
  // la ventana del Almacén: se abre con un clic en su placa de la barra de arriba
  if (v === 'almacen') return !ajena && Boolean(a.almacen);
  // la ventana del Estado: con un clic en su placa (Víctor, 2026-12-02), si llega alguno de sus medidores
  if (v === 'estado') return !ajena && (typeof a.nutricionPoblacion === 'number' || typeof a.medidorMantenimiento === 'number');
  // construir es cosa del Gobernador o del Maestro de Obras (el motor: `AlternarAutoConstruccion` y la cola, `Cargo(GOBERNADOR_O_MAESTRO)`)
  if (v === 'construccion') return !ajena && Boolean(cargoConstructor(a, p.heroeId));
  if (v === 'ejercito') return !ajena && ejercitosParaUnirse(p, a).length > 0;
  if (v === 'aedas') return hayAedasEnPlaza(p, a);
  // con mercenarios en la plaza o, ya sin ellos, mientras quede un contrato acabado por valorar (se valora en esta ventana)
  // (o con Taberna activa: ahí se contrata el tablón de la región)
  if (v === 'mercenarios') return !ajena && ((a.contratos ?? []).some((c) => !estaContigo(c)) || pendientesDeValorar(p, false) > 0 || tabernaActiva(a));
  // la Armería activa: lo dice la plaza (`armeriaActiva`, también la ajena) o, si no llega, sus edificios
  if (v === 'armeria') return Boolean(a.armeriaActiva) || a.edificios.some((e) => e.tipo === 'armeria' && e.estado === 'activo');
  // de visita en una plaza ajena, Territorio solo sale si hay algo que ver (su zona con nodos, pueblos o avanzadas a la vista)
  if (v === 'territorio' && ajena) return hayTerritorioQueVer(p, a);
  const def = RIEL.find((x) => x.id === v);
  if (!def || (ajena && !def.deVisita)) return false;
  return !def.requiere || a.edificios.some((e) => e.tipo === def.requiere!.tipo && e.estado === 'activo');
}

/** Si la ventana de ascenso lleva encima la explicación de «rinde como» (el blasón la abre; se cierra con su botón o al cambiar de ventana). */
let explicarRinde = false;

/** Abre una ventana de la plaza (o ninguna, con `null`) y repinta; con `explicar`, la de ascenso lleva encima por qué la plaza rinde como un nivel menos. */
function abrirVentanaPlaza(v: VentanaPlaza | null, explicar = false): void {
  const plaza = estadoCliente.proyeccionUltima?.asentamientos[0];
  if (v && plaza && !ventanaUsable(v, plaza)) return;
  ventanaPlaza = v;
  explicarRinde = explicar;
  renderPanelEdificios();
}
const alternarVentanaPlaza = (v: VentanaPlaza): void => abrirVentanaPlaza(ventanaPlaza === v ? null : v);

/**
 * Pinta lo de la plaza que sale de la proyección: el blasón (con lo que cuelga de él), la franja de ocupación, las obras en marcha, el riel, la
 * ficha del edificio elegido y la ventana abierta. Se llama al montar y en cada refresco o sondeo; guarda el nombre de cuando pintaba la columna
 * derecha por los sitios que ya lo llaman. Cada pieza solo se repinta si cambió.
 */
function renderPanelEdificios(): void {
  const p = estadoCliente.proyeccionUltima, a = p?.asentamientos[0];
  const riel = document.querySelector<HTMLElement>('.asent-riel');
  if (!p || !a || !riel) return;
  const ajena = esPlazaAjena(p, a);
  pintarBlasones(p, a);
  const ocupacion = document.querySelector<HTMLElement>('.asent-ocupacion');
  if (ocupacion) { const html = htmlOcupacion(a); ocupacion.hidden = !html; pintar(ocupacion, html, undefined, 'ocupacion'); }
  const cargo = cargoConstructor(a, p.heroeId);
  const obras = document.querySelector<HTMLElement>('.asent-obras-hud');
  if (obras) {
    // las obras en marcha con su barra y la cola (quien tiene cargo la ordena desde aquí) y, debajo, las de sus pueblos y aldeas en el mapa
    const html = ajena ? '' : htmlObrasHud(a, escaparHtml, Boolean(cargo), p.obrasDeMapa ?? []);
    obras.hidden = !html;
    pintar(obras, html, () => cablearAccionesAsentLado(obras, a, cargo), 'obras');
  }
  repintarFicha();
  if (ventanaPlaza && (!ventanaDisponible(ventanaPlaza, p, a) || !ventanaUsable(ventanaPlaza, a))) ventanaPlaza = null;
  // Construcción no abre ventana: su cajón ocupa el sitio del riel, con «Volver» para recuperarlo (Víctor, 2026-11-03)
  const construyendo = ventanaPlaza === 'construccion';
  riel.closest('.plaza-3d')?.classList.toggle('construyendo', construyendo);
  riel.classList.toggle('asent-riel-cajon', construyendo);
  if (construyendo) {
    pintar(riel, htmlCajonConstruir(a, cargo), () => {
      riel.querySelector('[data-riel-volver]')?.addEventListener('click', () => { construidosAbiertos = false; abrirVentanaPlaza(null); });
      // «Construidos» abre y cierra su ventana encima del cajón sin repintar nada más
      const ventanaConstruidos = riel.querySelector<HTMLElement>('.construidos-ventana');
      const botonConstruidos = riel.querySelector<HTMLButtonElement>('[data-cajon-construidos]');
      const fijarConstruidos = (abierta: boolean): void => {
        construidosAbiertos = abierta;
        if (ventanaConstruidos) ventanaConstruidos.hidden = !abierta;
        botonConstruidos?.classList.toggle('activo', abierta);
        botonConstruidos?.setAttribute('aria-expanded', String(abierta));
      };
      botonConstruidos?.addEventListener('click', () => fijarConstruidos(!construidosAbiertos));
      riel.querySelector('[data-construidos-cerrar]')?.addEventListener('click', () => fijarConstruidos(false));
      cablearAccionesAsentLado(riel, a, cargo);
      cablearPanelObras(riel, renderPanelEdificios);
      // los construidos: un clic elige el edificio en la vista 3D, con su ficha (la ventana sigue abierta para elegir otro)
      riel.querySelectorAll<HTMLButtonElement>('[data-construido]').forEach((b) => b.addEventListener('click', () => elegirEdificio(construidoAlClicar(b.dataset.construido!))));
    }, 'riel:construir');
  } else {
    const enMarcha = a.edificios.filter((e) => e.mejora || e.estado === 'en_construccion').length;
    const botones = RIEL.filter((v) => ventanaDisponible(v.id, p, a)).map((v) => {
      // sin sitio para más gente, Construcción lleva el «!» (Víctor, 2026-11-07): hace falta una Vivienda
      const insignia = v.id === 'construccion' && faltaVivienda(a) ? '<b class="asent-aviso-atencion" title="No cabe más gente: hace falta una Vivienda">!</b>'
        : v.id === 'construccion' && enMarcha ? `<b class="asent-riel-insignia">${enMarcha}</b>`
        : v.id === 'mercenarios' && mercenariosQuePidenAtencion(p, a) ? `<b class="asent-riel-insignia" title="Contratos a punto de vencer o por valorar">${mercenariosQuePidenAtencion(p, a)}</b>` : '';
      const apagada = !ventanaUsable(v.id, a);
      return `<button type="button" class="asent-riel-boton${v.id === ventanaPlaza ? ' activo' : ''}${apagada ? ' apagado' : ''}" data-ventana-plaza="${v.id}" data-etiqueta="${escaparHtml(apagada ? 'Tomada: no se puede usar' : v.titulo)}" aria-label="${escaparHtml(v.titulo)}" aria-pressed="${v.id === ventanaPlaza}"${apagada ? ' aria-disabled="true"' : ''}>${v.icono}${apagada ? CANDADO : insignia}</button>`;
    }).join('');
    pintar(riel, botones, () => riel.querySelectorAll<HTMLButtonElement>('[data-ventana-plaza]').forEach((b) => b.addEventListener('click', () => alternarVentanaPlaza(b.dataset.ventanaPlaza as VentanaPlaza))), 'riel');
  }
  pintarVentanaPlaza(p, a, ajena);
}

/** ¿Está abierta la ventana «Construidos» del cajón? Vive entre repintados; «Volver» la cierra. */
let construidosAbiertos = false;

/** El cajón de Construcción, en el sitio del riel: «Volver», «Construidos», la auto-construcción y lo que se puede poner en la cola, por tipos.
 * «Construidos» (Víctor, 2026-11-06; sustituye a la barra de abajo de 0.153.0) abre encima del cajón, con su mismo ancho, la ventana de los
 * edificios ya construidos por tipo. Solo con cargo (sin él, el botón de Construcción ni sale). */
function htmlCajonConstruir(a: Asentamiento, cargo: 'gobernador' | 'maestroObras' | null): string {
  const n = cuantosConstruidos(a);
  return `<div class="cajon-construir">
      ${n ? `<div class="construidos-ventana" role="region" aria-label="Edificios construidos"${construidosAbiertos ? '' : ' hidden'}>${htmlConstruidosVentana(a, escaparHtml)}</div>` : ''}
      <div class="cajon-construir-cab">
        <button type="button" class="cajon-volver" data-riel-volver aria-label="Volver al riel">← Volver</button>
        ${n ? `<button type="button" class="cajon-volver cajon-construidos-boton${construidosAbiertos ? ' activo' : ''}" data-cajon-construidos aria-expanded="${construidosAbiertos}">${iconoEdificio('vivienda', 16)}<span>Construidos</span><b>${n}</b></button>` : ''}
        <h2>${ICONO_RIEL.construccion}<span>Construcción</span></h2>
        ${cargo ? htmlAutoConstruccion(a) : ''}
      </div>
      <div class="cajon-construir-cuerpo">${htmlConstruir(a, cargo, escaparHtml, faltaVivienda(a) ? 'vivienda' : undefined)}</div>
    </div>`;
}

/** Una ventana de la plaza: su título e icono, sus subpestañas (si tiene varias), lo que pinta y lo que cablea, y si va ancha o estrecha. */
interface ContenidoVentana { titulo: string; icono: string; subs: [string, string][]; sub: string; html: string; cablear: () => void; ancho?: 'ancha' | 'estrecha' | 'completa' | 'centrada' | 'grande'; avisos?: string[]; cabecera?: string }

/** La ventana abierta, junto al riel; sin ventana, escondida y vacía. */
function pintarVentanaPlaza(p: ProyeccionJugador, a: Asentamiento, ajena: boolean): void {
  const ventana = document.querySelector<HTMLElement>('.asent-ventana');
  const titulo = ventana?.querySelector<HTMLElement>('.asent-ventana-titulo');
  const cuerpo = ventana?.querySelector<HTMLElement>('.asent-edif-cuerpo');
  if (!ventana || !titulo || !cuerpo) return;
  if (!ventanaPlaza || ventanaPlaza === 'construccion') { ventana.hidden = true; vaciar(cuerpo); return; }
  const v = ventanaPlaza;
  const x = contenidoDeVentana(v, contextoPlaza(p, a, cuerpo), ajena);
  ventana.hidden = false;
  ventana.dataset.ancho = x.ancho ?? 'normal';
  ventana.setAttribute('aria-label', x.titulo);
  pintar(titulo, x.cabecera ?? `<span class="asent-ventana-icono" aria-hidden="true">${x.icono}</span><h2>${x.titulo}</h2>`, undefined, 'titulo');
  pintar(cuerpo, `${x.subs.length > 1 ? subpestanas(x.subs, x.sub, x.avisos) : ''}<div class="asent-lado-cuerpo">${x.html}</div>`, () => {
    cuerpo.querySelectorAll<HTMLButtonElement>('[data-sub]').forEach((b) => b.addEventListener('click', () => { subDeVentana[v] = b.dataset.sub!; explicarRinde = false; renderPanelEdificios(); }));
    x.cablear();
  }, `${v}:${x.sub}`);
}

/** Qué lleva cada ventana. Lo que antes era una subpestaña de Centro urbano sigue pintándose con lo suyo (`SUBPESTANAS_CENTRO_EXTRA`). */
function contenidoDeVentana(v: VentanaPlaza, c: ContextoPlaza, ajena: boolean): ContenidoVentana {
  const { proyeccion: p, asentamiento: a, cuerpo } = c;
  const def = RIEL.find((x) => x.id === v);
  const base = { titulo: def?.titulo ?? '', icono: def?.icono ?? '', subs: [] as [string, string][], sub: '' };
  const extra = (id: string): SubpestanaPlaza | undefined => SUBPESTANAS_CENTRO_EXTRA.find((s) => s.id === id && (s.visible?.(c) ?? true));
  const elegir = (subs: [string, string][]): string => (subs.some(([id]) => id === subDeVentana[v]) ? subDeVentana[v]! : subs[0]?.[0] ?? '');
  // una ventana hecha de subpestañas extra (Defensa, Territorio): cada una con su html y su cableado
  const deExtras = (ids: string[], nombres: Record<string, string> = {}): ContenidoVentana => {
    const lista = ids.flatMap((id) => { const s = extra(id); return s ? [s] : []; });
    const subs = lista.map((s) => [s.id, nombres[s.id] ?? s.etiqueta] as [string, string]);
    const sub = elegir(subs);
    const s = lista.find((x) => x.id === sub);
    return { ...base, subs, sub, html: s ? s.html(c) : '<p class="asent-lado-nota">Aquí no hay nada que ver todavía.</p>', cablear: () => { cablearPlegables(cuerpo); s?.cablear?.(c); } };
  };
  switch (v) {
    case 'construccion':
      // no se pinta como ventana: es el cajón del riel (`htmlCajonConstruir`)
      return { ...base, html: '', cablear: () => undefined };
    case 'gobierno': {
      // Cargos (con los residentes debajo), Políticas (la subpestaña 'tesoreria') y lo que se añada sin sitio
      const otras = [extra('tesoreria'), ...SUBPESTANAS_CENTRO_EXTRA.filter((s) => !EXTRAS_CON_SITIO.has(s.id) && (s.visible?.(c) ?? true))].filter((s): s is SubpestanaPlaza => Boolean(s));
      const subs: [string, string][] = [['cargos', 'Cargos'], ...otras.map((s) => [s.id, s.etiqueta] as [string, string])];
      const sub = elegir(subs);
      const s = otras.find((x) => x.id === sub);
      // centrada y ancha (0.251.1): las sillas a la izquierda y los residentes, de donde se nombra, a la derecha
      return {
        ...base, subs, sub, ancho: 'centrada',
        html: s ? s.html(c) : htmlCargosPlaza(c),
        cablear: () => { cablearPlegables(cuerpo); if (s) s.cablear?.(c); else cablearCargosPlaza(c); },
      };
    }
    case 'defensa': return deExtras(['guarnicion', 'muralla', 'puerta']);
    // a ventana completa (Víctor, 2026-11-06)
    // de visita (plaza ajena o de tu Facción sin residir) solo se mira lo que hay, sin catálogo de lo que se podría marcar (Víctor, 2026-11-18)
    case 'territorio': return { ...deExtras(['pueblos'], { pueblos: 'Pueblos y aldeas' }), ancho: 'completa' };
    case 'almacen':
      // a pantalla completa: qué va en la barra de arriba, el almacén con su neto por minuto, la extracción y la reserva de recursos del Tesorero
      // a la izquierda (la reserva vino de Gobierno → Tesorería, Víctor 2026-11-04); los talleres a la derecha
      // «Tu carga» (Víctor, 2026-11-07: se perdió al hacer la Base personal en 0.161.0): el carro y el almacén personal con el de la plaza, para
      // pasar de uno a otro. 0.223.0 (Víctor 2026-11-19, opción 2): la ventana «Almacén» de la puerta, con el selector «Plaza ↔ carro» /
      // «Personal ↔ carro» cuando estás en tu residencia
      const subsAlmacen: [string, string][] = [['almacen', 'Almacén'], ['carga', 'Tu carga']];
      if (elegir(subsAlmacen) === 'carga') {
        const sitios = sitiosDentroDePlaza(p, a);
        return {
          titulo: 'Almacén', icono: iconoEdificio('almacen', 28), subs: subsAlmacen, sub: 'carga', ancho: 'completa',
          html: `<div class="alm-dentro">${htmlAlmacenes(p, sitios, escaparHtml)}</div>`,
          cablear: () => cablearAlmacenes(cuerpo, p, sitios, ejecutarYRefrescar, escaparHtml),
        };
      }
      return {
        titulo: 'Almacén', icono: iconoEdificio('almacen', 28), subs: subsAlmacen, sub: 'almacen', ancho: 'completa',
        html: `<div class="cols-completa"><div class="col-completa">${htmlEleccionBarra(a, escaparHtml)}${htmlExtraccion(c)}<div class="almacen-reserva">${htmlReservaRecursos(c)}</div></div><div class="col-completa">${htmlRecetas(c)}</div></div>`,
        cablear: () => {
          cablearEleccionBarra(cuerpo, a, () => { renderPieDePlaza(); renderPanelEdificios(); }, (m) => mostrarAviso(m, true));
          cablearProduccionYRecetas(c);
          cablearTesoreria(c);
        },
      };
    case 'estado': {
      // las raciones, cómo come la plaza, la despensa y pausar el consumo (Víctor, 2026-12-02 y 2026-12-05). 0.251.1 (Víctor 2026-12-07): dos
      // pestañas, Consumo y Mantenimiento (esta, si la plaza paga); cómo come y la despensa a la izquierda, las raciones a la derecha; se pausa tocando el alimento
      // 0.261.18: y Orden, si llega el orden público de la plaza
      const subs: [string, string][] = a.mantenimiento || a.ordenPublico ? [['consumo', 'Consumo'], ...(a.mantenimiento ? [['mantenimiento', 'Mantenimiento'] as [string, string]] : []), ...(a.ordenPublico ? [['orden', 'Orden'] as [string, string]] : [])] : [];
      const sub = elegir(subs);
      if (sub === 'orden') {
        return {
          titulo: 'Estado', icono: '🍞', subs, sub, ancho: 'completa', html: htmlPestanaOrden(a, escaparHtml, campamentosDeDescontento(p.campamentosBandidos, a), fichasDeIncidentes(p, a), a.cargos?.gobernadorId === p.heroeId || a.cargos?.tesoreroId === p.heroeId),
          cablear: () => {
            cuerpo.querySelectorAll<HTMLElement>('[data-ord-pestana]').forEach((b) => b.addEventListener('click', () => {
              elegirPestanaOrden(b.dataset.ordPestana as Parameters<typeof elegirPestanaOrden>[0]);
              invalidar(cuerpo);
              renderPanelEdificios();
            }));
            cuerpo.querySelectorAll<HTMLButtonElement>('[data-celebrar-fiesta]').forEach((b) => b.addEventListener('click', () => {
              b.disabled = true;
              void ejecutarYRefrescar('celebrarFiesta', { asentamientoId: a.id, fiesta: b.dataset.celebrarFiesta! }).then((m) => { b.disabled = false; if (m) mostrarAviso(m, true); });
            }));
            cuerpo.querySelectorAll<HTMLButtonElement>('[data-orden-recuperar]').forEach((b) => b.addEventListener('click', () => {
              const id = b.dataset.ordenRecuperar!;
              b.disabled = true;
              void ejecutarYRefrescar('recuperarEstructura', { heroeId: p.heroeId, ...(id.startsWith('av-') ? { avanzadaId: id } : { puebloId: id }) }).then((m) => { b.disabled = false; if (m) mostrarAviso(m, true); });
            }));
            cuerpo.querySelectorAll<HTMLElement>('[data-orden-ir]').forEach((b) => b.addEventListener('click', () => {
            const [ventana, destino] = b.dataset.ordenIr!.split(':') as [VentanaPlaza | 'mapa', string];
            // la fila de la fiesta lleva a la pestaña Fiestas de esta misma ventana
            if (destino === 'fiestas') { elegirPestanaOrden('fiestas'); invalidar(cuerpo); renderPanelEdificios(); return; }
            if (ventana === 'mapa') {
              const pr = estadoCliente.proyeccionUltima;
              const donde = (pr?.campamentosBandidos.find((c) => c.id === destino) ?? pr?.pueblos?.find((x) => x.id === destino) ?? pr?.avanzadas?.find((x) => x.id === destino))?.posicion;
              if (donde) { abrirVentanaPlaza(null); alternarVistaMapa(true, donde); }
              return;
            }
            subDeVentana[ventana] = destino;
            abrirVentanaPlaza(ventana);
          }));
          },
        };
      }
      if (sub === 'mantenimiento') return { titulo: 'Estado', icono: '🍞', subs, sub, ancho: 'completa', html: htmlMantenimiento(a, escaparHtml), cablear: () => undefined };
      return {
        titulo: 'Estado', icono: '🍞', subs, sub, ancho: 'completa',
        html: `<div class="estado-arriba"><div>${htmlComoCome(a, escaparHtml)}${htmlDespensa(a, escaparHtml, pausaConsumo(p, a))}</div>${htmlRaciones(p, a, escaparHtml)}</div>`,
        cablear: () => {
          cablearRaciones(cuerpo, a, ejecutarYRefrescar, () => { invalidar(cuerpo); renderPanelEdificios(); });
          cablearPausarConsumo(cuerpo, a, ejecutarYRefrescar);
        },
      };
    }
    case 'mercenarios': {
      // «Contratar» (el tablón de los campamentos de la región, con Taberna activa) y «Mercenarios» (los de la plaza)
      const subs: [string, string][] = tabernaActiva(a) ? [['contratar', 'Contratar'], ['mercenarios', 'Contratados']] : [];
      const repintar = (): void => { olvidarEdicion(cuerpo); invalidar(cuerpo); renderPanelEdificios(); };
      if (elegir(subs) === 'contratar') {
        return { ...base, subs, sub: 'contratar', ancho: 'completa', html: htmlMercenariosDeRegion(p, a, escaparHtml), cablear: () => cablearMercenariosDeRegion(cuerpo, ejecutarYRefrescar, repintar) };
      }
      return { ...base, subs, sub: subs.length ? 'mercenarios' : '', ancho: 'completa', html: htmlMercenariosPlaza(p, a, escaparHtml), cablear: () => cablearMercenariosPlaza(cuerpo, p, a, ejecutarYRefrescar, repintar, (texto, centro, alElegir) => selectorDePunto.abrir?.(texto, centro, undefined, alElegir)) };
    }
    case 'reclutamiento':
      return { ...base, ancho: 'completa', html: htmlReclutamiento(p, a, escaparHtml, renderPanelEdificios), cablear: () => cablearReclutamiento(cuerpo, p, a, ejecutarYRefrescar, renderPanelEdificios) };
    case 'taberna':
      return { ...base, ancho: 'completa', html: renderPanelIntel(p, escaparHtml), cablear: () => cablearPanelIntel(cuerpo, p, ejecutarYRefrescar, () => { olvidarEdicion(cuerpo); invalidar(cuerpo); renderPanelEdificios(); }) };
    case 'mercado': {
      if (ajena) {
        // las órdenes abiertas de la plaza, que se toman con el carro de tu columna (`comerciarEnPlaza`), como desde su ficha en el mapa
        const ordenes = htmlMercadoDePlaza(p, a.id, escaparHtml);
        return {
          ...base, ancho: 'completa',
          html: `${ordenes || '<p class="asent-lado-nota">No hay órdenes abiertas de compra ni de venta a la vista.</p>'}<p id="mapa-seleccion-error" class="faction-error" role="alert"></p>`,
          cablear: () => cablearMercadoDePlaza(cuerpo, a.id, { ejecutarConDatos: ejecutarConDatosYRefrescar, aviso: avisoMapa }, p.heroeId),
        };
      }
      const extras = SUBPESTANAS_MERCADO_EXTRA.filter((x) => x.visible?.(c) ?? true);
      // Rutas, solo los residentes (Peticiones_Playtest §5)
      const subs: [string, string][] = [['ordenes', 'Órdenes'], ['caravanas', 'Caravanas'], ...(c.resideAqui ? [['rutas', 'Rutas'] as [string, string]] : []), ...extras.map((s) => [s.id, s.etiqueta] as [string, string])];
      const sub = elegir(subs);
      const s = extras.find((x) => x.id === sub);
      // sin residir (de visita en una plaza de tu Facción) no hay boleta: las órdenes abiertas se toman con tu carro, como en una plaza ajena (Víctor, 2026-11-18)
      const tomarOrdenes = sub === 'ordenes' && !s && !c.resideAqui;
      return {
        ...base, ancho: 'completa', subs, sub,
        html: tomarOrdenes ? `${htmlMercadoDePlaza(p, a.id, escaparHtml) || '<p class="asent-lado-nota">No hay órdenes abiertas de compra ni de venta a la vista.</p>'}<p id="mapa-seleccion-error" class="faction-error" role="alert"></p>`
          : s ? s.html(c) : sub === 'caravanas' ? htmlCaravanas(p, a, escaparHtml, renderPanelEdificios) : sub === 'rutas' ? htmlRutas(p, a, escaparHtml, renderPanelEdificios) : htmlOrdenes(p, a, escaparHtml),
        cablear: () => {
          if (s) s.cablear?.(c);
          else if (tomarOrdenes) cablearMercadoDePlaza(cuerpo, a.id, { ejecutarConDatos: ejecutarConDatosYRefrescar, aviso: avisoMapa }, p.heroeId);
          else if (sub === 'caravanas') cablearCaravanas(cuerpo, p, a, ejecutarYRefrescar, renderPanelEdificios);
          else if (sub === 'rutas') cablearRutas(cuerpo, p, ejecutarYRefrescar, renderPanelEdificios);
          else cablearOrdenes(cuerpo, a, ejecutarYRefrescar);
        },
      };
    }
    case 'armeria': {
      const subs = pestanasDeArmeria(p, a, c.resideAqui);
      const sub = elegir(subs);
      return {
        ...base, ancho: 'completa', subs: subs.length > 1 ? subs : [], sub,
        html: htmlArmeria(p, a, c.resideAqui, sub, escaparHtml),
        cablear: () => cablearArmeria(cuerpo, a, ejecutarYRefrescar, () => { invalidar(cuerpo); renderPanelEdificios(); }),
      };
    }
    case 'ascenso': {
      // la ventana grande del medallón del blasón: Subir de nivel, Fundación (solo quien reside en la plaza) y Población
      const reside = !ajena && c.resideAqui;
      const subs = (Object.entries(PESTANAS_NIVEL) as [string, string][]).filter(([id]) => id !== 'fundacion' || reside);
      const sub = elegir(subs);
      const f = faccionDuena(p, a);
      const abrirSub = (id: string) => () => { subDeVentana.ascenso = id; explicarRinde = false; renderPanelEdificios(); };
      return {
        ...base, subs, sub, ancho: 'grande', titulo: a.nombre ?? a.id,
        cabecera: htmlCabeceraNivel({ escudo: svgSigilo(f?.sigilo, 40, { granRey: f?.granRey }), nombre: a.nombre ?? a.id, faccion: f?.nombre ?? 'Sin Facción', nivel: a.nivel }, escaparHtml),
        avisos: reside && fundacionListaEn(p, a) ? ['fundacion'] : [],
        ...(sub === 'fundacion' ? { html: htmlFundacionDePlaza(c), cablear: () => cablearFundacionDePlaza(c) }
          : sub === 'poblacion' ? { html: htmlPoblacion(c), cablear: () => cablearPoblacion(cuerpo, { irASubir: abrirSub('subir'), construirVivienda: () => { elegirGrupoDe('vivienda'); abrirVentanaPlaza('construccion'); } }) }
            : { html: (explicarRinde && a.nivelActual !== undefined && a.nivelActual !== a.nivel ? htmlExplicacionRinde(a.nivel, a.nivelActual, a.rachaMantenimientoSano ?? 0, escaparHtml) : '') + (htmlAscensoPlaza(p, a, c.cargo === 'gobernador', escaparHtml, renderPanelEdificios) || '<p class="asent-lado-nota">Cargando los requisitos…</p>'), cablear: () => { cablearAccionesAsentLado(cuerpo, a, c.cargo); cuerpo.querySelectorAll('[data-rinde-cerrar]').forEach((x) => x.addEventListener('click', (ev) => { if ((x as HTMLElement).classList.contains('vn-rinde-fondo') && ev.target !== x) return; explicarRinde = false; renderPanelEdificios(); })); } }),
      };
    }
    case 'edificio': {
      // el detalle del edificio elegido (Víctor, 2026-12-19): sus recetas y su información; la mejora está en la ficha pequeña
      const edificio = edificioElegidoEn(a)!;
      return { ...base, ancho: 'grande', titulo: EDIFICIO_NOMBRE[edificio.tipo] ?? edificio.tipo, cabecera: htmlCabeceraEdificio(edificio, escaparHtml), html: htmlDetalleEdificio(p, a, edificio, escaparHtml), cablear: () => cablearDetalleEdificio(c, edificio) };
    }
    case 'ejercito':
      return { ...base, ancho: 'estrecha', html: htmlUnirseDesdePlaza(p, a, escaparHtml), cablear: () => cablearUnirseDesdePlaza(cuerpo, p, a, ejecutarYRefrescar) };
    case 'aedas':
      return { ...base, html: htmlVentanaAedas(p, a, escaparHtml), cablear: () => { cablearPlegables(cuerpo); cablearVentanaAedas(cuerpo, a, ejecutarYRefrescar, (m) => mostrarAviso(m)); } };
    case 'informacion': {
      const s = SUBPESTANAS_CENTRO_EXTRA.find((x) => x.id === 'informacion');
      return { titulo: 'Información', icono: '<b class="asent-ventana-interrogacion">?</b>', subs: [], sub: '', html: s ? s.html(c) : '', cablear: () => { cablearPlegables(cuerpo); s?.cablear?.(c); } };
    }
  }
}

/** Una plaza de otra Facción (o de una Facción, si no tienes): de visita solo se ve lo de fuera. */
function esPlazaAjena(p: ProyeccionJugador, a: Asentamiento): boolean {
  return Boolean(a.faccionId) && a.faccionId !== p.faccionId;
}

function cablearAccionesAsentLado(cont: HTMLElement, a: Asentamiento, cargo: 'gobernador' | 'maestroObras' | null): void {
  cont.querySelector('#chk-autoconstruccion')?.addEventListener('change', (ev) => {
    void ejecutarAccionAsent('alternarAutoConstruccion', { asentamientoId: a.id, pausada: !(ev.target as HTMLInputElement).checked });
  });
  cont.querySelector<HTMLButtonElement>('#btn-solicitar-ascenso')?.addEventListener('click', (ev) => void ejecutarAccionAsent('solicitarAscenso', { asentamientoId: a.id }, ev.currentTarget as HTMLElement));
  cont.querySelector('[data-ir-orden]')?.addEventListener('click', () => { subDeVentana.estado = 'orden'; abrirVentanaPlaza('estado'); });
  if (!cargo) return;
  cont.querySelectorAll<HTMLButtonElement>('[data-construir]').forEach((b) => b.addEventListener('click', () => {
    // Uno apagado dice por qué no, en vez de pedirlo.
    if (b.classList.contains('apagado')) { errorDePlaza(b.title); return; }
    void ejecutarAccionAsent('anadirEdificioManualmente', { asentamientoId: a.id, cargo, tipo: b.dataset.construir }, b);
  }));
  cont.querySelectorAll<HTMLButtonElement>('[data-mejorar]').forEach((b) => {
    b.addEventListener('click', () => void ejecutarAccionAsent('mejorarEdificioAhora', { asentamientoId: a.id, cargo, edificioId: b.dataset.mejorar }, b));
  });
  // cancelar una obra o mejora en curso (motor 87f74932): no devuelve nada, se confirma
  cont.querySelectorAll<HTMLButtonElement>('[data-obra-cancelar]').forEach((b) => b.addEventListener('click', () => {
    const edificio = a.edificios.find((x) => x.id === b.dataset.obraCancelar);
    if (!edificio) return;
    void confirmarCancelarObra(edificio).then((ok) => { if (ok) void ejecutarAccionAsent('cancelarConstruccion', { asentamientoId: a.id, cargo, edificioId: edificio.id }, b); });
  }));
  cont.querySelectorAll<HTMLButtonElement>('[data-cola-mover]').forEach((b) => {
    b.addEventListener('click', () => void ejecutarAccionAsent('moverEnCola', { asentamientoId: a.id, cargo, edificioId: b.dataset.edificio, direccion: b.dataset.colaMover }, b));
  });
  cont.querySelectorAll<HTMLButtonElement>('[data-cola-quitar]').forEach((b) => {
    b.addEventListener('click', () => void ejecutarAccionAsent('quitarDeCola', { asentamientoId: a.id, cargo, edificioId: b.dataset.colaQuitar }, b));
  });
}

/** La barra de arriba de la plaza (antes, abajo): Almacén, Estado y Orden en una sola barra, cada placa solo si llega lo suyo (`ui/hudPlaza.ts`). */
function renderPieDePlaza(): void {
  const pie = document.querySelector<HTMLElement>('.asent-pie');
  if (!pie) return;
  const p = estadoCliente.proyeccionUltima, a = p?.asentamientos[0];
  const html = a ? htmlPieDePlaza(a, escaparHtml) : '';
  pie.hidden = !html;
  pie.classList.toggle('tomada', Boolean(a?.tomada));
  pintar(pie, html, () => {
    const almacen = pie.querySelector<HTMLElement>('[data-abrir-almacen]');
    almacen?.addEventListener('click', () => alternarVentanaPlaza('almacen'));
    almacen?.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternarVentanaPlaza('almacen'); } });
    // cada pieza abre el Estado en su pestaña (mantenimiento, nutrición y raciones → Consumo, Orden); otro clic en la misma, con esa pestaña abierta, lo cierra
    const pestanaDe = (el: Element | null): string | undefined =>
      el?.closest('.nutricion, .raciones-medalla') ? 'consumo' : el?.closest('[data-nombre="Mantenimiento"]') ? 'mantenimiento' : undefined;
    const alternarEstado = (sub: string | undefined): void => {
      if (!sub) { alternarVentanaPlaza('estado'); return; }
      if (ventanaPlaza === 'estado' && subDeVentana.estado === sub) { abrirVentanaPlaza(null); return; }
      subDeVentana.estado = sub;
      abrirVentanaPlaza('estado');
    };
    const estado = pie.querySelector<HTMLElement>('[data-abrir-estado]');
    estado?.addEventListener('click', (ev) => alternarEstado(pestanaDe(ev.target as Element)));
    estado?.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternarEstado(undefined); } });
    const orden = pie.querySelector<HTMLElement>('[data-abrir-orden]');
    orden?.addEventListener('click', () => alternarEstado('orden'));
    orden?.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternarEstado('orden'); } });
  }, 'pie');
}

/** El botón de salir, abajo a la izquierda (0.113.0; antes, arriba a la derecha junto a «Ejércitos», que se quitó): «Salir al mundo» si resides
 * en la plaza, «Salir» si estás de visita. */
function renderPanelAsent(): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  const botonSalir = document.querySelector('.asent-barra #btn-salir-mundo');
  const plazaActual = proyeccion?.asentamientos[0];
  if (botonSalir && proyeccion && plazaActual) botonSalir.textContent = resideEnLaPlaza(proyeccion, plazaActual) ? 'Salir al mundo' : 'Salir';
}

/**
 * Pantalla ASENTAMIENTO: la plaza en 3D a pantalla completa y su HUD encima, repartido por los bordes (Víctor, 2026-11-02, «rehacer la interfaz
 * de asentamiento»: había demasiado en muy poco espacio). Arriba a la izquierda, el blasón (con el nombre, la casa, la corona y el medallón que
 * abre la subida), la subida en curso, el riel de las ventanas y las obras en marcha; al borde derecho, el rastreador de misiones y la ficha del
 * edificio elegido; arriba al centro, Población, Almacén y Estado (0.112.0) y, debajo, la ocupación militar; abajo, el riel; abajo a la izquierda,
 * «Salir al mundo» (0.113.0); abajo a la derecha, pegado a los bordes, el minimapa. El «?» de la barra abre Información.
 */
function montarAsentamiento(): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  const asentamiento = proyeccion?.asentamientos[0];
  if (!proyeccion || !asentamiento) { montar('cargando'); return; }
  estadoCliente.modoVista = 'asentamiento';
  menuEsquinaAbierto = false;
  ventanaPlaza = null;
  popBlason = null;
  editandoNombrePlaza = false;
  app.innerHTML = `<div class="asent-screen plaza-3d">
    ${htmlBarraJugador(proyeccion, escaparHtml)}
    <div class="asent-cuerpo">
      <div class="asent-centro">
        <div class="asent-mapa asent-mapa-3d">
          <div class="ciudad3d-escena"></div>
        </div>
      </div>
      <aside class="asent-izq">
        <div class="asent-blason"></div>
        <div class="asent-blason-pop" hidden></div>
        <div class="asent-ascenso-hud" role="status" hidden></div>
        <div class="asent-obras-hud" hidden></div>
      </aside>
      <aside class="asent-der"></aside>
      <div class="asent-ocupacion" role="status" hidden></div>
      <div class="asent-pie" hidden></div>
      <nav class="asent-riel" aria-label="Ventanas de la plaza"></nav>
      <div class="asent-lienzo asent-minimapa" title="Minimapa: un clic lleva la vista ahí"><canvas id="mapa" width="900" height="900"></canvas></div>
      <header class="asent-barra">
        <div class="asent-barra-acciones">
          <button id="btn-salir-mundo" class="btn-primary" type="button">Salir al mundo</button>
        </div>
      </header>
      <section class="asent-ventana asent-edificios" role="dialog" aria-label="Plaza" hidden>
        <header class="asent-ventana-cab"><div class="asent-ventana-titulo"></div><button class="asent-ventana-cerrar" type="button" data-ventana-cerrar title="Cerrar (Esc)" aria-label="Cerrar">✕</button></header>
        <div class="asent-edif-cuerpo"></div>
      </section>
    </div>
    <div class="asent-tooltip" hidden></div>
    ${HTML_VELO_SALIDA}
    <aside class="jugador-panel" hidden></aside>
    ${menuEsquinaHtml(true)}
  </div>`;
  vigilarPieArriba(app.querySelector<HTMLElement>('.plaza-3d'));
  const contenedor = document.querySelector<HTMLElement>('.asent-screen')!;
  contenedor.querySelector('#btn-salir-mundo')?.addEventListener('click', () => { menuEsquinaAbierto = false; sincronizarMenuEsquina(); abrirVentanaSalida(); });
  contenedor.querySelector('[data-ventana-cerrar]')?.addEventListener('click', () => abrirVentanaPlaza(null));
  document.addEventListener('pointerdown', cerrarPopFuera, true);
  cablearMenuEsquina(contenedor);
  cablearBarraJugador(contenedor);
  cablearTooltipEdificios(contenedor);
  montarCiudad3D(contenedor);
  cablearVistaCiudad(contenedor, {
    proyeccion: () => estadoCliente.proyeccionUltima ?? undefined, escapar: escaparHtml, abrirDetalle: () => abrirVentanaPlaza('edificio'), ejecutar: ejecutarYRefrescar,
    redibujar: () => { if (estadoCliente.proyeccionUltima) void dibujarPantallaSegunModo(estadoCliente.proyeccionUltima); },
    repintarLista: renderPanelEdificios,
    // elegir un edificio en la lista de Construcción cierra la ventana, para ver cómo la cámara va a él
    enfocar: (id) => { if (ventanaPlaza) abrirVentanaPlaza(null); ciudad3d?.vista.enfocar(id); },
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
  limpiarPantalla = () => { clearInterval(sondeo); clearInterval(relojAscenso); document.removeEventListener('pointerdown', cerrarPopFuera, true); desmontarCiudad3D(); };
  renderPanelEdificios();
  renderPieDePlaza();
  renderPanelAsent();
  void dibujarPantallaSegunModo(proyeccion);
}

/** Un clic fuera del blasón y de lo que cuelga de él lo recoge (salvo en un diálogo de confirmación, que es suyo). */
function cerrarPopFuera(ev: PointerEvent): void {
  if (!popBlason || (ev.target as Element | null)?.closest?.('.asent-blason, .asent-blason-pop, .dialogo-velo')) return;
  popBlason = null;
  renderPanelEdificios();
}

// Esc recoge lo que cuelga del blasón y, si no hay nada, cierra la ventana abierta de la plaza.
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || !document.querySelector('.plaza-3d') || ventanaSalidaAbierta || document.querySelector('.dialogo-velo, .eleccion-clic')) return;
  if (popBlason) { popBlason = null; renderPanelEdificios(); return; }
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
 * la casa de la residencia y la corona de la capital. Debajo, la tarjeta que cuelga de la casa o de la corona, y la subida en curso. Solo se repinta lo que cambió.
 */
function pintarBlasones(p: ProyeccionJugador, a: Asentamiento): void {
  const hud = document.querySelector<HTMLElement>('.asent-blason');
  const f = faccionDuena(p, a);
  const propia = Boolean(p.faccionId) && a.faccionId === p.faccionId;
  const reside = resideEnLaPlaza(p, a);
  const real = p.facciones.find((x) => x.id === a.faccionId);
  const capital = a.capitalDeFaccionId !== undefined && a.capitalDeFaccionId === a.faccionId;
  const corona: BlasonHud['capital'] = propia && capital ? 'si' : propia && real?.reyId === p.heroeId ? 'puede' : null;
  if ((popBlason === 'residencia' && !propia) || (popBlason === 'capital' && !corona)) popBlason = null;
  if (!(reside && a.cargos?.gobernadorId === p.heroeId)) editandoNombrePlaza = false;
  if (hud) {
    const b: BlasonHud = {
      nombre: a.nombre ?? a.id,
      faccion: f?.nombre ?? 'Sin Facción',
      rey: !propia && real?.reyId ? nombreDeHeroe(p, real.reyId) : undefined,
      escudo: svgSigilo(f?.sigilo, 64, { granRey: f?.granRey }),
      nivel: a.nivel,
      nivelActual: a.nivelActual,
      renombrar: reside && a.cargos?.gobernadorId === p.heroeId,
      editando: editandoNombrePlaza,
      residencia: propia ? (reside ? 'dentro' : 'fuera') : null,
      capital: corona,
      abierto: popBlason,
      // titila con su «!» solo para quien puede pedir la subida, el Gobernador; los demás de la Facción ven el medallón quieto
      ascenso: propia ? (a.cargos?.gobernadorId === p.heroeId && ascensoPosible(p, a, renderPanelEdificios) ? 'listo' : 'abrir') : null,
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
      residencia: () => { popBlason = popBlason === 'residencia' ? null : 'residencia'; renderPanelEdificios(); },
      capital: () => { popBlason = popBlason === 'capital' ? null : 'capital'; renderPanelEdificios(); },
      ascenso: () => { if (ventanaPlaza !== 'ascenso') subDeVentana.ascenso = 'subir'; alternarVentanaPlaza('ascenso'); },
      rinde: () => { subDeVentana.ascenso = 'subir'; abrirVentanaPlaza('ascenso', true); },
      poblacion: () => { subDeVentana.ascenso = 'poblacion'; abrirVentanaPlaza('ascenso'); },
    }), 'blason');
    // shortcut: solo se recorta al repintar el blasón; si la ventana cambia de ancho sin repintarlo, el «+N» espera al siguiente cambio de la plaza
    if (repintado) recortarEfectos(hud);
  }
  pintarPopBlason(p, a);
  pintarAscensoHud();
}

/** La tarjeta que cuelga del blasón: la de la residencia (resides aquí y «Dejar», o «Hacerla mi base») o la de la capital («Designar», si eres el Rey). */
function pintarPopBlason(p: ProyeccionJugador, a: Asentamiento): void {
  const pop = document.querySelector<HTMLElement>('.asent-blason-pop');
  if (!pop) return;
  if (!popBlason) { pop.hidden = true; vaciar(pop); return; }
  const c = contextoPlaza(p, a, pop);
  pop.hidden = false;
  pintar(pop, `<div class="resid-tarjetas">${popBlason === 'residencia' ? htmlResidencia(c) : htmlCapital(c)}</div>`, () => {
    cablearResidencia(c);
    pop.querySelector('#btn-mudarme')?.addEventListener('click', () => void mudarseAEstaPlaza());
  }, `pop:${popBlason}`);
}

/** La subida de nivel en curso de la plaza (`ascenso`), bajo el blasón y encima del minimapa (Víctor, 2026-11-02): a qué nivel sube, cuánto
 * lleva, lo que falta y la barra, que avanza cada segundo. Sin obra de ascenso no se ve. */
function pintarAscensoHud(): void {
  const hud = document.querySelector<HTMLElement>('.asent-ascenso-hud');
  if (!hud) return;
  const p = estadoCliente.proyeccionUltima, x = p?.asentamientos[0]?.ascenso;
  hud.hidden = !x;
  if (!p || !x) { delete hud.dataset.nivel; return; }
  if (hud.dataset.nivel !== String(x.nivelObjetivo)) {
    hud.dataset.nivel = String(x.nivelObjetivo);
    hud.innerHTML = `<span class="asent-ascenso-hud-cab"><span>Subiendo a <b>nivel ${x.nivelObjetivo}</b></span><b class="asent-ascenso-hud-pct"></b></span>${barraAvance(0)}<small class="asent-ascenso-hud-falta"></small>`;
  }
  const t = instanteDeMundo() ?? p.instante, total = x.completaEn - x.iniciadoEn;
  const hecho = total > 0 ? Math.max(0, Math.min(1, (t - x.iniciadoEn) / total)) : 1;
  const textos: [string, string][] = [['.asent-ascenso-hud-pct', `${Math.floor(hecho * 100)} %`], ['.asent-ascenso-hud-falta', x.completaEn > t ? `⏳ faltan ${textoEnTiempoReal(x.completaEn - t)}` : '⏳ terminando']];
  for (const [sel, texto] of textos) { const el = hud.querySelector<HTMLElement>(sel); if (el && el.textContent !== texto) el.textContent = texto; }
  const barra = hud.querySelector<HTMLElement>('.obra-barra i');
  if (barra) barra.style.width = `${(hecho * 100).toFixed(1)}%`;
}

/** El rótulo flotante de la muralla en la vista 3D: qué es, de qué nivel, y si aún no está levantada. */
function htmlTooltipMuralla(m: MurallaElegida): string {
  const nombre = m.clase === 'puerta' ? 'Puerta' : m.clase === 'torre' ? 'Torre de la muralla' : 'Muralla';
  return `<strong>${nombre}</strong><span>${m.enPie ? `Nivel ${m.nivel}` : 'Sin levantar todavía'}</span>`;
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
      // su ficha y, si es el Barracón, la Taberna o el Mercado (en pie), también su ventana
      alElegir: (id) => {
        elegirEdificio(id);
        const p = estadoCliente.proyeccionUltima, a = p?.asentamientos[0];
        const e = id && a ? a.edificios.find((x) => x.id === id) : undefined;
        const v = e?.estado === 'activo' ? VENTANA_DE_EDIFICIO[e.tipo] : undefined;
        if (v && e && SUB_DE_EDIFICIO[e.tipo] && p && a && ventanaDisponible(v, p, a)) { subDeVentana[v] = SUB_DE_EDIFICIO[e.tipo]; if (ventanaPlaza === v) renderPanelEdificios(); }
        if (v && p && a && ventanaPlaza !== v && ventanaDisponible(v, p, a)) abrirVentanaPlaza(v);
      },
      alPasar: (id, evento) => {
        const p = estadoCliente.proyeccionUltima;
        const edificio = id ? p?.asentamientos[0]?.edificios.find((e) => e.id === id) : undefined;
        if (!tooltip) return;
        if (!p || !edificio || !evento) { tooltip.hidden = true; return; }
        tooltip.innerHTML = htmlTooltipEdificio(p, edificio, escaparHtml);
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

    tooltip.innerHTML = htmlTooltipEdificio(proyeccion, edificio, escaparHtml);
    tooltip.hidden = false;
    tooltip.style.left = `${Math.min(window.innerWidth - tooltip.offsetWidth - 8, evento.clientX + 14)}px`;
    tooltip.style.top = `${Math.min(window.innerHeight - tooltip.offsetHeight - 8, evento.clientY + 14)}px`;
  });
  canvas.addEventListener('mouseleave', () => { tooltip.hidden = true; });
}

function renderVistaLogin(errorMensaje?: string): void {
  // el acceso no pasa por `montar` (el cierre de sesión lo pinta directo): aquí se suelta la pantalla completa y la orientación fijada
  ajustarOrientacion('login');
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
    escapar: escaparHtml,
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
    pintarTerreno(ctx, mapa, proyeccion, escalaMundo);
    pintarMiradas(ctx, proyeccion.miradasIntel ?? [], proyeccion.instante, escalaMundo);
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
      if (mapa) void mundoDeBatalla(mapa).then((w) => { if (w && ciudad3d === c3) c3.vista.fijarTerreno(w); });
      c3.vista.fijar(ciudadEnVista(asentamiento, trazado, { instante: proyeccion.instante, minutosDeObra: (e) => minutosDeObra(asentamiento, e), epoca: asentamiento.estiloEpoca, sigilo: faccionDuena(proyeccion, asentamiento)?.sigilo }));
      c3.vista.seleccionar(edificioSeleccionado());
      c3.minimapa.fijarTrazado(trazado);
    }
    if (!asentamiento) { ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillText('No perteneces a ningún asentamiento aún.', 20, 40); }
  }
  if (estadoCliente.modoFundacionActivo && estadoCliente.posicionFundacion && estadoCliente.mapaCache?.mapa) {
    pintarPrevisualizacionFundacion(ctx, estadoCliente.mapaCache.mapa, estadoCliente.posicionFundacion, escalaMundo, sitiosDeAldeaAlFundar(estadoCliente.posicionFundacion), parcelasAlFundar(estadoCliente.posicionFundacion));
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** El instante de MUNDO de la partida, legible. Sustituye al `Tick: ${proyeccion.tick}` que llevaba
 * imprimiendo `undefined` desde que la Fase D retiro el `tick` del contrato: lo que viaja es `instante`, ms
 * desde la epoca Unix, y lo que le importa al jugador es la fecha de su mundo, no el contador del motor. */
function fechaDeMundo(instante: number | undefined): string {
  if (typeof instante !== 'number' || !Number.isFinite(instante)) return 'Fecha desconocida';
  return new Date(instante).toLocaleString();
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
    abrirPresencia(estadoCliente.gameIdActivo);
    // El Líder de un ejército «decide yo» tiene 10 s para contestar: se le avisa por sondeo hasta que el backend le mande el evento (`columna.union_pedida`).
    for (const x of peticionesNuevasConv(respuesta)) {
      mostrarAviso(`${nombreDeHeroe(respuesta, x.heroeId)} pide unirse a tu ejército en preparación (botón «Salir al mundo» / «Salir»).`, true);
    }
    for (const x of peticionesNuevas(respuesta)) {
      mostrarAviso(`${nombreDeHeroe(respuesta, x.heroeId)} pide unirse a tu ejército: ${Math.max(0, Math.ceil((x.expiraEn - respuesta.instante) / 1000))} s para contestar (botón ⚑ del mapa).`, true);
    }
    actualizarSeguimiento(respuesta, (texto) => mostrarAviso(texto));
    preguntarPendientes(respuesta, (id) => nombreDeHeroe(respuesta, id), (id) => {
      const c = respuesta.caravanas.find((x) => x.id === id);
      return c ? `«${nombreDeCaravana(c)}»` : 'una caravana de tu columna';
    }, ejecutarYRefrescar);
    repostarAlEntrar(respuesta);
    fijarCanalesTiempoReal(canalesDe(respuesta));
    void avisarDeEventos(estadoCliente.gameIdActivo, respuesta.version);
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

/** El aviso de «gira el móvil»: lo enseña el CSS solo en un móvil en vertical y solo con la clase `en-juego` (todo menos el acceso y las partidas). */
function asegurarAvisoHorizontal(): void {
  if (document.querySelector('.pide-horizontal')) return;
  const aviso = document.createElement('div');
  aviso.className = 'pide-horizontal';
  aviso.innerHTML = '<div class="pide-icono" aria-hidden="true">📱</div><strong>Gira el móvil</strong><span>El juego se ve en horizontal. Ponlo apaisado para continuar.</span><button type="button" class="btn-primary pide-pantalla-completa">Pantalla completa</button>';
  aviso.querySelector('.pide-pantalla-completa')?.addEventListener('click', () => { if (!document.fullscreenElement) void alternarPantallaCompleta(); });
  document.body.appendChild(aviso);
}

/** En un móvil ya en pantalla completa (donde el navegador deja fijar la orientación), las partidas van en vertical y el juego en horizontal; el acceso (al cerrar sesión) sale de la pantalla completa y suelta la orientación. Donde no se puede (fuera de pantalla completa, iOS), se ignora. */
function ajustarOrientacion(pantalla: Pantalla): void {
  try {
    // al cerrar sesión (Víctor, 2026-11-18) el acceso sale de la pantalla completa y suelta la orientación fijada: el móvil vuelve a su postura normal
    if (pantalla === 'login') {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      (screen.orientation as ScreenOrientation & { unlock?: () => void }).unlock?.();
      return;
    }
    if (!document.fullscreenElement || !window.matchMedia('(pointer: coarse)').matches) return;
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    void o.lock?.(pantalla === 'partidas' ? 'portrait' : 'landscape').catch(() => {});
  } catch { /* sin API de orientación: nada que hacer */ }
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
  asegurarAvisoHorizontal();
  ajustarOrientacion(pantalla);
  document.body.classList.toggle('en-juego', pantalla !== 'login' && pantalla !== 'partidas');
  desmontarPantalla();
  switch (pantalla) {
    case 'login': renderVistaLogin(); break;
    case 'partidas': montarPantallaPartidas(); break;
    case 'cargando': app.innerHTML = '<div class="login-container"><div class="login-card"><p class="login-subtitle">Cargando partida…</p></div></div>'; break;
    case 'heroe': montarHeroe(); break;
    case 'campamento': montarCampamento(); break;
    case 'mapa': montarMapa(); break;
    case 'asentamiento': montarAsentamiento(); break;
    case 'pueblo': montarPueblo(); break;
    case 'avanzada': montarAvanzada(); break;
  }
}

/** Rellena los trozos dinámicos de la pantalla ya montada (el DOM se monta una vez, guard de
 * `pantallaMontada`; aquí se le vuelca la proyección en cada refresco): Mapa vuelve a pintar el canvas,
 * legacy repinta panel + canvas + JSON como hacía antes. */
/** La tarjeta «Tu primera plaza» (`ui/caminoPrimeraPlaza.ts`) en el campamento y en el mundo, mientras tu Facción no tiene plaza. */
function pintarCaminoPrimeraPlaza(p: ProyeccionJugador): void {
  const campamento = pantallaMontada === 'campamento' ? campamentoActual(p) : undefined;
  const precio = costoDeRefundacion(() => { const q = estadoCliente.proyeccionUltima; if (q) pintarCaminoPrimeraPlaza(q); });
  pintarCamino(p, campamento ? { campamento } : {}, precio, hacerPasoDelCamino, escaparHtml);
}

/** Lo que hace el botón de la tarjeta del camino, con lo de la pantalla montada. */
function hacerPasoDelCamino(a: AccionCamino): void {
  const p = estadoCliente.proyeccionUltima;
  if (!p) return;
  switch (a.tipo) {
    case 'faccion': panelJugador = 'faccion'; renderPanelJugador(true); return;
    case 'parte': abrirParteCampamento(a.parte); return;
    case 'salir': abrirVentanaSalida(); return;
    case 'bandidos':
      // se selecciona su ficha (con «Atacar») y la columna marcha hacia él
      seleccionMapa = { tipo: 'campamento', id: a.id };
      renderSeleccionMapa();
      void marcharAObjetivo({ tipo: 'punto', punto: a.posicion });
      return;
    case 'marchar': void marcharAObjetivo({ tipo: 'punto', punto: a.posicion }); return;
    case 'entrar':
      void ejecutarYRefrescar('entrarEnCampamento', { campamentoId: a.campamentoId, heroeId: p.heroeId }).then((m) => { if (m) avisoMapa(m); });
      return;
    case 'fundar': if (panelMapaAbierto !== 'fundar') abrirPanelRiel('fundar'); return;
  }
}

function refrescarPantalla(pantalla: Pantalla): void {
  const proyeccion = estadoCliente.proyeccionUltima;
  if (!proyeccion) return;
  // la columna anda: si lo que se carga a su alrededor se sale de lo pedido, se pide otro trozo
  seguirLoQueSeMira();
  if (pantalla === 'mapa' || pantalla === 'campamento' || pantalla === 'asentamiento' || pantalla === 'pueblo' || pantalla === 'avanzada') {
    renderPanelJugador();
    pintarRastreador(proyeccion, abrirMisiones, escaparHtml);
    pintarCaminoPrimeraPlaza(proyeccion);
    if (vistaMapaAbierta) void pintarVistaMapa();
  }
  if (pantalla === 'mapa') { pintarComida(proyeccion); renderSeleccionMapa(); renderPanelRiel(); return; }
  if (pantalla === 'campamento' || pantalla === 'pueblo' || pantalla === 'avanzada' || pantalla === 'asentamiento') renderVentanaSalida();
  if (pantalla === 'campamento') { const c = campamentoActual(proyeccion); if (c) pintarCampamento(proyeccion, c); return; }
  if (pantalla === 'pueblo') { pintarPueblo(proyeccion); return; }
  if (pantalla === 'avanzada') { pintarAvanzada(proyeccion); return; }
  if (pantalla === 'asentamiento') { renderPanelEdificios(); renderPieDePlaza(); renderPanelAsent(); programarDibujoPlaza(proyeccion); return; }
}

// --- PANTALLAS DE CARGA ---------------------------------------------------------------------------
// Entre el mundo y las vistas de dentro (plaza, campamento, pueblo) y al entrar en la partida (Víctor, 2026-11-02; `ui/pantallaCarga.ts`).
const EN_PARTIDA = new Set<Pantalla>(['mapa', 'asentamiento', 'campamento', 'pueblo', 'avanzada']);
const VISTA_DE_PANTALLA: Partial<Record<Pantalla, VistaDeCarga>> = { mapa: 'mundo', asentamiento: 'asentamiento', campamento: 'campamento', pueblo: 'pueblo', avanzada: 'pueblo' };
/** La promesa de la vista que se acaba de montar, si pinta algo que tarda (el mundo en 3D baja el relieve y arma el terreno). */
let listoDeLaVista: Promise<unknown> | null = null;

/** Hay pantalla de carga al pasar de una vista de la partida a otra, y al entrar en ella (desde la lista de partidas o la espera de «cargando»). */
function hayQueCargar(desde: Pantalla | null, hacia: Pantalla): boolean {
  if (!EN_PARTIDA.has(hacia) && hacia !== 'cargando') return false;
  return desde === null || desde === 'partidas' || desde === 'cargando' || EN_PARTIDA.has(desde);
}

function tituloDeCarga(hacia: Pantalla): string {
  const p = estadoCliente.proyeccionUltima;
  switch (hacia) {
    case 'mapa': return pantallaMontada && EN_PARTIDA.has(pantallaMontada) ? 'Saliendo al mundo' : 'Entrando en el mundo';
    case 'asentamiento': return `Entrando en ${p?.asentamientos[0]?.nombre ?? 'la plaza'}`;
    case 'campamento': return 'Entrando en el campamento';
    case 'pueblo': { const x = p && puebloActual(p); return x ? `Entrando en ${nombreDePueblo(x)}` : 'Entrando en el pueblo'; }
    case 'avanzada': { const x = p && avanzadaActual(p); return x ? `Entrando en la ${nombreDeEtapa(x.etapa).toLowerCase()}` : 'Entrando en la avanzada'; }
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
    if (conCarga) abrirCarga(VISTA_DE_PANTALLA[destino] ?? null, tituloDeCarga(destino));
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

/** La partida se abrió en otra pestaña con la misma cuenta: el servidor admite una sola sesión por cuenta y cerró esta. Se queda quieta (si se
 * reconectara sola, echaría a la otra, y así sin parar) hasta que el jugador elija seguir aquí, lo que a su vez cierra la otra. */
function mostrarSesionReemplazada(): void {
  if (document.querySelector('#sesion-reemplazada')) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="sesion-reemplazada" class="login-container" style="position:fixed;inset:0;z-index:1000;background:rgba(10,8,6,0.85)">
    <div class="login-card"><p class="login-subtitle">Has abierto la partida en otra pestaña o ventana con esta misma cuenta. El servidor solo admite una a la vez, así que esta se ha desconectado.</p>
    <button id="btn-seguir-aqui" class="btn-primary" type="button">Jugar en esta pestaña</button></div></div>`);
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
  document.body.insertAdjacentHTML('beforeend', `<div id="servidor-reiniciando" class="login-container" style="position:fixed;inset:0;z-index:1000;background:rgba(10,8,6,0.85)">
    <div class="login-card"><p class="login-subtitle">El servidor está en mantenimiento. Tu partida está a salvo: la página se recargará sola cuando vuelva.</p></div></div>`);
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
  avisoDeBatalla(b, ataco ? 'Vas a la batalla' : '¡Te atacan!', 'Entrar en la batalla', ENTRAR_EN_S);
}

/** El aviso fijo arriba para entrar en una batalla asignada; uno a la vez. Con `segundos`, cuenta atrás y entra solo al acabar. */
function avisoDeBatalla(b: Batalla, texto: string, boton: string, segundos = 0): void {
  document.querySelector('#aviso-batalla')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div id="aviso-batalla" class="login-card" style="position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:950;display:flex;gap:12px;align-items:center;padding:10px 14px">
    <span>${texto}<span class="aviso-batalla-cuenta"></span></span><button class="btn-primary" type="button">${boton}</button></div>`);
  const aviso = document.querySelector('#aviso-batalla')!, cuenta = aviso.querySelector('.aviso-batalla-cuenta')!;
  let quedan = segundos, reloj = 0;
  const entrar = () => { clearInterval(reloj); aviso.remove(); abrirLaBatalla(b); };
  aviso.querySelector('button')!.addEventListener('click', entrar);
  if (!segundos) return;
  cuenta.textContent = `: entras en ${quedan} s`;
  reloj = window.setInterval(() => {
    if (!aviso.isConnected) return clearInterval(reloj);
    if (--quedan <= 0) return entrar();
    cuenta.textContent = `: entras en ${quedan} s`;
  }, 1000);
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
  abrirCarga(null, 'Entrando en la batalla');
  desmontarPantalla();
  app.innerHTML = '';
  pantallaMontada = null;
  document.body.insertAdjacentHTML('beforeend', '<div id="batalla" style="position:fixed;inset:0;z-index:900;background:#000"></div>');
  const caja = document.querySelector('#batalla') as HTMLElement;
  cambiarLugarDelChat();
  void import('./batalla/vista').then(({ abrirBatalla }) => abrirBatalla(caja, {
    url: import.meta.env.VITE_BATALLAS ?? `ws://${location.hostname}:8790`, battleId: b.id, token: b.asignacionPropia!.token, ticket: b.ticket!,
    nombreFaccion: (id) => (id && estadoCliente.proyeccionUltima?.facciones.find((f) => f.id === id)?.nombre) || '',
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
  montarPanelRendimiento(); // F10: panel de rendimiento (solo mide abierto)
  // F4: órdenes de administración con otra cuenta; solo de pruebas, fuera del paquete de producción (Víctor, 2026-12-13)
  if (import.meta.env.DEV) void import('./ui/panelAdmin').then(({ montarPanelAdmin }) => montarPanelAdmin({ entrar: entrarComoAdmin, datos: datosParaAdmin }));
  window.addEventListener('hashchange', enrutar);
  alCargarSigilos(() => { const p = estadoCliente.proyeccionUltima; if (p) void dibujarPantallaSegunModo(p); });
  alEventoTiempoReal(alEventoDelServidor);
  alTickDeMundo(alEventoDelServidor); // el tick del reloj de mundo avisa de que hay que pedir la proyección (backend 4e037c4)
  alLlegarInforme(mostrarInforme);
  cablearAvisoSaqueo({
    unirse: (battleId) => ejecutarYRefrescar('unirseABatalla', { heroeId: estadoCliente.proyeccionUltima!.heroeId, battleId }),
    cancelar: (battleId) => ejecutarYRefrescar('cancelarBatalla', { battleId }), escapar: escaparHtml,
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
