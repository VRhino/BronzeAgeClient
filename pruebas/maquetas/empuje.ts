// Maqueta 7: el empuje de la fundación en la barra de la plaza (prototipo sin commitear en hudPlaza.ts).
import { bloqueDeDatos } from '../../src/apiCliente';
import { htmlAlmacenPie, htmlEstadoPie, htmlPoblacionPie } from '../../src/ui/hudPlaza';

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const x = (cantidad: number, capacidad = 800) => ({ cantidad, capacidad });

export function pintar(): void {
  const a: any = {
    id: 'p1', nombre: 'Micenas', nivel: 1, nivelActual: 1, poblacion: { pesants: 74, artesanos: 0, nobleza: 0 },
    edificios: Array.from({ length: 6 }, (_, i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo', nivelInterno: 1 })),
    almacen: { madera: x(310), piedra: x(60), trigo: x(420), oro: x(95) }, empujeHastaMs: Date.now() + 17 * 3600_000 + 40 * 60_000,
  };
  const app = document.getElementById('app')!;
  const dibujar = () => {
    if (!bloqueDeDatos('NIVEL_ASENTAMIENTO', dibujar) || !bloqueDeDatos('EDIFICIO_CATALOGO', dibujar)) return;
    app.innerHTML = `<div class="asent-pie" style="position:relative;display:flex;gap:8px;margin:24px;flex-wrap:wrap">${htmlPoblacionPie(a, esc)}${htmlAlmacenPie(a, esc)}${htmlEstadoPie(a, esc)}</div>`;
  };
  dibujar();
}
