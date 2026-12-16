// Maqueta 7: efectos sobre la plaza (empuje, fiesta, protección, Tesoro a salvo, ocupación) y el mantenimiento solo con su icono, en la barra de arriba.
import { bloqueDeDatos } from '../../src/apiCliente';
import { htmlBlasonHud, htmlEfectosIconos, htmlPieDePlaza, poblacionDelBlason } from '../../src/ui/hudPlaza';
import { svgSigilo } from '../../src/sigilo/sigilo';

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const x = (cantidad: number, capacidad = 800) => ({ cantidad, capacidad });
const COMIDA = { politica: 'normal', estado: 'bien', coberturaInstantanea: 1, coberturaMedia: 1, tramoDesde: 80, mortalidad: false, umbralRecuperacion: 40, enRecuperacion: false, bonusBonanza: 1, crecimiento: 1, talleres: 1, recaudacion: 1 };
const H = 3600_000;

export function pintar(caso: string): void {
  const t = Date.now();
  const mant = caso.endsWith('mal') ? { medidorMantenimiento: 22, nivelActual: 2 } : caso.endsWith('perdiendo') ? { medidorMantenimiento: 64, mantenimientoPorMinuto: -0.4 } : { medidorMantenimiento: 96, mantenimientoPorMinuto: 0.2 };
  const a: any = {
    id: 'p1', nombre: 'Micenas', nivel: 3, poblacion: { pesants: 74, artesanos: 0, nobleza: 0 }, nutricionPoblacion: 100, comida: COMIDA,
    almacen: { madera: x(310), piedra: x(60), trigo: x(420), oro: x(95) }, ...mant,
    edificios: Array.from({ length: 6 }, (_, i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo', nivelInterno: 1 })),
    empujeHastaMs: t + 17 * H + 40 * 60_000, fiesta: { id: 'banquete', hastaMs: t + 9 * H }, protegidaHasta: t + 5 * H,
    ...(caso.endsWith('mal') ? { ocupacionHasta: t + 30 * H } : {}),
  };
  const app = document.getElementById('app')!;
  const dibujar = () => {
    if (!bloqueDeDatos('POBLACION', dibujar) || !bloqueDeDatos('EDIFICIO_CATALOGO', dibujar)) return;
    if (caso.includes('movil')) {
      const b = { nombre: 'Micenas', faccion: 'Casa de Atreo', escudo: svgSigilo(undefined, 64, {}), nivel: 3, renombrar: true, editando: false, residencia: 'dentro' as const, capital: 'si' as const, abierto: null, ascenso: 'abrir' as const, poblacion: poblacionDelBlason(a, dibujar), efectos: htmlEfectosIconos(a, esc) };
      app.innerHTML = `<div class="plaza-3d mq-movil" style="position:relative;width:915px;height:412px;background:#3b4a2c;zoom:1"><aside class="asent-izq" style="position:absolute;left:8px;top:8px"><div class="asent-blason">${htmlBlasonHud(b, esc)}</div></aside>`
        + `<div class="asent-pie" style="left:300px;right:8px;top:8px">${htmlPieDePlaza(a, esc)}</div></div>`;
      return;
    }
    app.innerHTML = `<div class="plaza-3d" style="position:relative;width:1000px;height:110px"><div class="asent-pie" style="left:12px;right:12px">${htmlPieDePlaza(a, esc)}</div></div>`;
  };
  dibujar();
}
