// La ventana «Salir al mundo», la misma en la plaza, el campamento, el pueblo y la avanzada: arriba tu columna formada y debajo tu tropa, la carga y quién viene. Con un ejército en
// preparación es la misma ventana, con los suyos. Su CSS, en `estilos/sitios.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { mostrar as mostrarAviso } from './avisos';
import { confirmar } from './dialogo';
import type { Ejecutar } from './panelCarro';
import { acto, banda, cabecera, lenguetas } from './piezas';
import { pintar } from './repintado';
import { cablearSalidaCarga, htmlSalidaCarga } from './salidaCarga';
import { cablearFormacion, htmlFormacion, mirarA } from './salidaFormacion';
import { cablearSalidaGente, htmlSalidaGente } from './salidaGente';
import { convocar, queVan, quienEntra, quienes, reiniciarSalida, salidaDe, salir, seElige, tePasas, tomada, type LugarDeSalida, type Salida } from './salidaLogica';
import { cablearSalidaTropa, htmlSalidaTropa } from './salidaTropa';
import { alTocar, cuerpoConFicha, mandar } from './ventanaPlaza';

export interface ContextoSalida extends Salida { cuerpo: HTMLElement; ejecutar: Ejecutar; repintar: () => void; cerrar: () => void }

interface Parte { id: string; nombre: string; html: (s: Salida) => string; cablear: (s: ContextoSalida) => void; hay: (s: Salida) => boolean }
const PARTES: Parte[] = [
  { id: 'tropa', nombre: 'Tu tropa', html: htmlSalidaTropa, cablear: cablearSalidaTropa, hay: seElige },
  { id: 'carga', nombre: 'La carga', html: htmlSalidaCarga, cablear: cablearSalidaCarga, hay: (s) => !tomada(s) },
  { id: 'gente', nombre: 'Quién viene', html: htmlSalidaGente, cablear: cablearSalidaGente, hay: ({ l }) => l.tipo !== 'pueblo' && l.tipo !== 'avanzada' },
];
let parte = '';

/** Se llama al abrir la ventana: empieza por esa parte (si no, por la primera) y con tu grupo activo. */
export function reiniciarVentanaSalida(por: string): void {
  parte = por;
  mirarA('');
  reiniciarSalida();
}

function htmlPie(s: Salida, contigo: boolean): string {
  const { l, c } = s, caravanas = queVan(s).length, pega = tePasas(s);
  const ir = (texto: string, id = 'puerta', orden = 'ir'): string => (pega ? '<span class="me-pega">Llevas más tropa de la que te deja tu Liderazgo.</span>' : '') + acto(texto, `data-salida="${orden}"`, { id, clase: 'fuerte', apagado: pega });
  return `<div class="losa-pie">${c ? c.soyLider ? acto('Cancelar', 'data-salida="cancelar"', { clase: 'peligroso' }) + ir('Salir con el ejército') : acto('Separarme de ellos', 'data-salida="separarme"')
    : quienEntra() !== 'nadie' ? ir('Convocar ejército', 'ejercito', 'convocar')
      : ir(caravanas ? `Salir con ${caravanas > 1 ? 'las caravanas' : 'la caravana'}` : !seElige(s) ? 'Salir con mi columna' : contigo && l.tipo !== 'pueblo' ? 'Salir en ejército' : 'Salir')}</div>`;
}

/** Pinta la ventana en `cuerpo`. `cerrar` la quita; `repintar` la vuelve a pintar con lo último que mandó el servidor. */
export function pintarVentanaSalida(cuerpo: HTMLElement, p: ProyeccionJugador, l: LugarDeSalida, ejecutar: Ejecutar, cerrar: () => void, repintar: () => void): void {
  const s: ContextoSalida = { ...salidaDe(p, l), cuerpo, ejecutar, repintar, cerrar }, partes = PARTES.filter((x) => x.hay(s)), ahora = partes.find((x) => x.id === parte) ?? partes[0]!, filas = quienes(s), yo = filas.find((x) => x.yo);
  const aviso = tomada(s) ? `<p class="st-nota st-pega">${dibujoA('levanta', 34)}Los rebeldes tienen la ciudad: no sale nada de su almacén ni ninguna caravana.</p>` : '';
  const html = `${cabecera('Salir al mundo', 'data-salida-cerrar', 'puerta')}${banda}${partes.length > 1 ? lenguetas(partes.map((x) => x.nombre), partes.indexOf(ahora), 'data-salida-parte', partes.map((x) => x.id === 'gente' && Boolean(s.c?.soyLider && s.c.peticiones.some((y) => y.expiraEn > p.instante)))) : ''}
    ${cuerpoConFicha({ html: `${htmlFormacion(s, filas)}${aviso}${ahora.html(s)}` })}${htmlPie(s, filas.length > 1 || Boolean(yo?.suyos.length))}${banda}`;
  pintar(cuerpo, html, () => {
    alTocar(cuerpo, 'data-salida-cerrar', cerrar);
    alTocar(cuerpo, 'data-salida-parte', (i) => { parte = partes[Number(i)]!.id; repintar(); });
    alTocar(cuerpo, 'data-salida', (que, b) => void mandarSalida(s, que, b));
    cablearFormacion(cuerpo, repintar);
    ahora.cablear(s);
  }, `salida:${ahora.id}`);
}

async function mandarSalida(s: ContextoSalida, que: string, b: HTMLElement): Promise<void> {
  const { p, ejecutar, repintar, cerrar } = s, { heroeId } = p;
  if (que === 'separarme') { await mandar(s, b, 'separarseDeConvocatoria', { heroeId }); return; }
  if (que === 'cancelar') {
    if (await confirmar('El ejército se deshace y cada uno se queda aquí dentro.', { titulo: '¿Cancelar la salida?', aceptar: 'Cancelarla', cancelar: 'Seguir' })) await mandar(s, b, 'cancelarConvocatoria', { heroeId });
    return;
  }
  b.toggleAttribute('disabled', true);
  if (que === 'convocar') {
    const no = await convocar(s, ejecutar);
    b.toggleAttribute('disabled', false);
    if (no) mostrarAviso(no, true); else parte = 'gente';
    repintar();
    return;
  }
  const { error, avisos } = await salir(s, ejecutar);
  b.toggleAttribute('disabled', false);
  if (error) mostrarAviso(error, true); else cerrar(); // fuera, se pasa solo al mapa
  avisos.forEach((x) => mostrarAviso(x, true));
}
