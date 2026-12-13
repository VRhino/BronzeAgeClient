// Panel de órdenes de administración (Víctor, 2026-12-12): se abre y se cierra con F4. Para probar en local sin guiones: entras con una
// cuenta de administración (otra que la tuya: el motor deja una sola sesión por cuenta y echaría tu partida), eliges la orden en el combo,
// rellenas sus parámetros en JSON y la envías; debajo sale lo que contestó el motor. Formato de cada orden: `Comandos_Parametros.md` del motor.
import { Resultado, type ResultadoOrden } from '../contrato/gen/bronzeage/v1/session_pb';
import type { Sesion } from '../contrato/sesion';

/** Lo tuyo que rellena las plantillas: ids y la posición (en milésimas) de tu primer ejército. */
export interface DatosPropios {
  cuenta?: string;
  heroe?: string;
  faccion?: string;
  ejercito?: string;
  posicion?: { x: number; y: number };
}

/** Cada código de `administracion` con la plantilla de sus parámetros. Cantidades y coordenadas en milésimas. */
export function plantillas(d: DatosPropios): Record<string, Record<string, unknown>> {
  const heroe_id = d.heroe ?? 'heroe-1', faccion_id = d.faccion ?? 'f-1', ejercito_id = d.ejercito ?? 'ej-1', asentamiento_id = 'as-1';
  const posicion = d.posicion ?? { x: 0, y: 0 };
  return {
    crear_ejercito: { cuenta: d.cuenta ?? '', faccion_id, posicion, velocidad: 500, viveres: 350_000 },
    dar_caravana_fundacion: { ejercito_id },
    dar_escuadra: { heroe_id, tropa_id: 'milicia_lanceros', cantidad: 25 },
    fijar_controlador: { heroe_id, controlador: 'humano' },
    colocar_bandidos: { posicion, nivel: 1 },
    fijar_faccion_de_heroe: { heroe_id, faccion_id },
    fijar_nivel_faccion: { faccion_id, nivel: 1 },
    fijar_relacion: { faccion_a_id: faccion_id, faccion_b_id: 'f-2', relacion: 'guerra' },
    fijar_tecnologias: { faccion_id, tecnologias: [] },
    dar_suministro: { ejercito_id, recurso: 'viveres', cantidad: 100_000 },
    dar_almacen_personal: { heroe_id, recurso: 'madera', cantidad: 100_000 },
    dar_monedas: { heroe_id, cantidad: 100 },
    colocar_heroe: { heroe_id, ubicacion: asentamiento_id },
    fijar_residencia: { heroe_id, residencia: asentamiento_id },
    herir_heroe: { heroe_id },
    dar_recursos: { asentamiento_id, recurso: 'madera', cantidad: 100_000 },
    dar_fondo_monedas: { asentamiento_id, cantidad: 100 },
    fijar_nivel_asentamiento: { asentamiento_id, nivel: 2 },
    agrandar_zona: { asentamiento_id },
    reclamar_parcela: { asentamiento_id },
    soltar_parcela: { asentamiento_id, parcela: 0 },
    colocar_aeda: { asentamiento_id, residente: false },
    fijar_catalogo_misiones: { catalogo: '{}' },
  };
}

/** Lo que contestó el motor, en una línea o dos. */
export function textoDelResultado(r: ResultadoOrden): string {
  if (r.resultado === Resultado.ORDEN_RECHAZADA) return `Rechazada: ${r.rechazo?.codigo ?? ''} ${r.rechazo?.mensaje ?? ''}`.trim();
  const creadas = r.creadas.length ? `\nCreadas: ${r.creadas.map((c) => c.id).join(', ')}` : '';
  return (r.resultado === Resultado.ORDEN_SIN_CAMBIOS ? 'Sin cambios' : 'Aceptada') + creadas;
}

/** Manda la orden con los parámetros escritos en JSON. Un JSON que no se lee no sale. */
export async function enviarOrden(s: Pick<Sesion, 'ordenar'>, codigo: string, texto: string): Promise<string> {
  let parametros: unknown;
  try { parametros = JSON.parse(texto); } catch (e) { return `JSON no válido: ${(e as Error).message}`; }
  if (!parametros || typeof parametros !== 'object' || Array.isArray(parametros)) return 'Los parámetros van entre { }';
  try { return textoDelResultado(await s.ordenar({ case: 'administracion', value: { codigo, parametros: parametros as never } })); }
  catch (e) { return `Error: ${(e as Error).message}`; }
}

export interface ConexionAdmin {
  /** Abre la sesión de administración con esa cuenta; falla con un mensaje para el panel. */
  entrar(nick: string, clave: string): Promise<Sesion>;
  /** Tus ids y la posición de tu primer ejército, para las plantillas. */
  datos(): Promise<DatosPropios>;
}

let caja: HTMLElement | null = null;
let sesion: Sesion | null = null;

function abrir(c: ConexionAdmin): void {
  caja = document.createElement('aside');
  caja.className = 'rendimiento-panel panel-admin';
  caja.innerHTML = `<div class="rendimiento-cab"><span>Administración <small>F4 para cerrar</small></span></div>
    <form class="panel-admin-entrar"><input name="nick" placeholder="cuenta admin" autocomplete="off"><input name="clave" type="password" placeholder="clave"><button>Entrar</button></form>
    <small class="panel-admin-datos"></small>
    <select class="panel-admin-orden"></select>
    <textarea class="panel-admin-parametros" rows="8" spellcheck="false"></textarea>
    <button type="button" class="panel-admin-enviar">Enviar</button>
    <pre class="panel-admin-resultado"></pre>`;
  const $ = <T extends HTMLElement>(sel: string) => caja!.querySelector<T>(sel)!;
  const combo = $<HTMLSelectElement>('.panel-admin-orden'), parametros = $<HTMLTextAreaElement>('.panel-admin-parametros');
  const resultado = $('.panel-admin-resultado'), enviar = $<HTMLButtonElement>('.panel-admin-enviar'), form = $<HTMLFormElement>('.panel-admin-entrar');
  let datos: DatosPropios = {};
  const rellenar = () => { parametros.value = JSON.stringify(plantillas(datos)[combo.value], null, 2); };
  combo.innerHTML = Object.keys(plantillas({})).map((k) => `<option>${k}</option>`).join('');
  combo.addEventListener('change', rellenar);
  const conectada = () => { form.hidden = !!sesion && sesion.estado !== 'cerrada'; enviar.disabled = !form.hidden; };
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    resultado.textContent = 'Entrando…';
    c.entrar(String(f.get('nick')), String(f.get('clave'))).then(
      (s) => { sesion = s; resultado.textContent = 'Dentro.'; conectada(); },
      (e: Error) => { resultado.textContent = e.message; },
    );
  });
  enviar.addEventListener('click', () => {
    if (!sesion) return;
    // una sesión cerrada guarda la orden sin mandarla nunca: se vuelve a entrar
    if (sesion.estado === 'cerrada') { sesion = null; conectada(); resultado.textContent = 'La sesión de administración se cerró: vuelve a entrar.'; return; }
    resultado.textContent = 'Enviando…';
    void enviarOrden(sesion, combo.value, parametros.value).then((t) => { resultado.textContent = t; });
  });
  // las teclas del panel no mueven la cámara ni abren otras ventanas
  caja.addEventListener('keydown', (ev) => { if (ev.key !== 'F4') ev.stopPropagation(); });
  document.body.appendChild(caja);
  conectada();
  rellenar();
  void c.datos().then((d) => {
    datos = d;
    $('.panel-admin-datos').textContent = `Tú: cuenta ${d.cuenta ?? '?'} · ${d.heroe ?? 'sin héroe'} · ${d.faccion ?? 'sin facción'} · ${d.ejercito ?? 'sin ejército'}${d.posicion ? ` en ${d.posicion.x}, ${d.posicion.y}` : ''}`;
    rellenar();
  });
}

/** Escucha F4 (una vez, al arrancar el cliente). La sesión de administración sigue abierta al cerrar el panel. */
export function montarPanelAdmin(c: ConexionAdmin): void {
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'F4' || ev.repeat) return;
    ev.preventDefault();
    if (caja) { caja.remove(); caja = null; } else abrir(c);
  });
}
