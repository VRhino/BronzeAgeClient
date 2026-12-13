// Las preguntas con plazo que el motor hace al héroe (motor 0.99, pruebas del 2026-12-11):
//   «¿Te mudas a la plaza nueva?» a cada fundador que reside en una plaza    → responderMudanzaAlFundar { heroeId, mudarse }
//   «¿La entregas o sigues con ella?» al Líder cuando llaman a casa a una caravana de su columna → responderLlamadaDeCaravana { heroeId, caravanaId, entregar }
// Cada una se enseña una vez, en un cuadro del juego. Cerrarlo sin elegir (o que otro cuadro lo cierre) hace lo mismo que no contestar: no mudarse,
// entregar la caravana.
import type { ProyeccionJugador } from '../apiCliente';
import { confirmar } from './dialogo';

export interface Pregunta {
  clave: string;
  titulo: string;
  texto: string;
  /** El botón que se aparta de lo que pasa sin contestar. */
  aceptar: string;
  /** El botón que hace lo mismo que no contestar. */
  cancelar: string;
  orden: string;
  params: (aceptada: boolean) => object;
}

const segundos = (p: ProyeccionJugador, vence: number): number => Math.max(0, Math.ceil((vence - p.instante) / 1000));

/** Las preguntas vivas del héroe, sin contestar. */
export function preguntasDe(p: ProyeccionJugador, nombre: (heroeId: string) => string, caravana: (caravanaId: string) => string): Pregunta[] {
  const h = p.heroe;
  const lista: Pregunta[] = [];
  const m = h.mudanzaAlFundar;
  if (m && m.yaContestado === undefined && m.venceEn > p.instante) {
    lista.push({
      clave: `mudanza|${m.ejercitoId}|${m.venceEn}`,
      titulo: '¿Te mudas a la plaza nueva?',
      texto: `Vas a fundar una plaza. Si te mudas, pasa a ser tu residencia: pierdes los cargos que tengas donde vives ahora y no podrás cambiar de residencia en 3 días. Si te quedas, serás su fundador sin mudarte. Tienes ${segundos(p, m.venceEn)} s; si no eliges, te quedas.`,
      aceptar: 'Me mudo',
      cancelar: 'Me quedo',
      orden: 'responderMudanzaAlFundar',
      params: (si) => ({ heroeId: p.heroeId, mudarse: si }),
    });
  }
  for (const l of h.llamadasCaravana ?? []) {
    if (l.venceEn <= p.instante) continue;
    lista.push({
      clave: `llamada|${l.caravanaId}|${l.venceEn}`,
      titulo: 'Llaman a casa a una caravana',
      texto: `${nombre(l.llamadaPor)} quiere que ${caravana(l.caravanaId)} vuelva a su plaza. Si la entregas, se suelta de tu columna y vuelve sola. Tienes ${segundos(p, l.venceEn)} s; si no eliges, se entrega.`,
      aceptar: 'Sigo con ella',
      cancelar: 'Entregarla',
      orden: 'responderLlamadaDeCaravana',
      params: (si) => ({ heroeId: p.heroeId, caravanaId: l.caravanaId, entregar: !si }),
    });
  }
  return lista;
}

const vistas = new Set<string>();
let abierta = false;

/** Enseña, de una en una, las preguntas que aún no se han enseñado. La respuesta va con `responder`. */
export function preguntarPendientes(p: ProyeccionJugador, nombre: (heroeId: string) => string, caravana: (caravanaId: string) => string, responder: (orden: string, params: object) => Promise<unknown>): void {
  if (abierta) return;
  const q = preguntasDe(p, nombre, caravana).find((x) => !vistas.has(x.clave));
  if (!q) return;
  vistas.add(q.clave);
  abierta = true;
  void confirmar(q.texto, { titulo: q.titulo, aceptar: q.aceptar, cancelar: q.cancelar }).then((si) => {
    abierta = false;
    void responder(q.orden, q.params(si));
  });
}
