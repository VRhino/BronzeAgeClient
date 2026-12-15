// La mesa pide siempre los datos de juego a Vite, que sirve los de muestra (`pruebas/plaza/datos.json`, con los que se hacen sus tickets):
// también abierta desde el cliente de siempre (el 5174 del panel), que los pediría al motor. Sin motor no había catálogo de tropas, y las
// cartas salían sin el color de su tier y las tropas de tiro sin su ficha ni su alcance (Víctor, 2026-12-15).

/** `…:7878/v1/datos` → `/v1/datos`; lo demás, igual. */
export const aVite = (url: string): string => url.replace(/^https?:\/\/[^/]+(?=\/v1\/datos$)/, '');

export function datosDeMuestra(): void {
  const f = window.fetch.bind(window);
  window.fetch = (u, init) => f(typeof u === 'string' ? aVite(u) : u, init);
}
