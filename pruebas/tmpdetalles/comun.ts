// Banco TEMPORAL de maquetas (19-12, hilo «Evaluar detalles del cliente jugador"): pinta piezas reales del cliente con su CSS y datos de ejemplo.
// Se borra al implementar. Sirve /v1/datos desde pruebas/plaza/datos.json.
import datos from '../plaza/datos.json';
import { bloqueDeDatos } from '../../src/apiCliente';

const real = window.fetch.bind(window);
window.fetch = (async (u: RequestInfo | URL, i?: RequestInit) =>
  String(u).includes('/v1/datos') ? new Response(JSON.stringify(datos), { headers: { 'content-type': 'application/json' } }) : real(u, i)) as typeof fetch;

/** Espera a que lleguen los datos de juego y llama a pintar. */
export function alListo(pintar: () => void): void {
  if (bloqueDeDatos('TROPAS_RECLUTABLES', () => setTimeout(pintar, 0))) pintar();
}
export const caso = new URLSearchParams(location.search).get('caso') ?? '';
export const escapar = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
