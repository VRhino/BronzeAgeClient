// Maqueta 7: el empuje de la fundación en el blasón, bajo la población (prototipo en hudPlaza.ts).
import { bloqueDeDatos } from '../../src/apiCliente';
import { htmlBlasonHud, poblacionDelBlason } from '../../src/ui/hudPlaza';
import { svgSigilo } from '../../src/sigilo/sigilo';

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const COMIDA = { politica: 'normal', estado: 'bien', coberturaInstantanea: 1, coberturaMedia: 1, tramoDesde: 80, mortalidad: false, umbralRecuperacion: 40, enRecuperacion: false, bonusBonanza: 1, crecimiento: 1, talleres: 1, recaudacion: 1 };

export function pintar(): void {
  const a: any = {
    id: 'p1', nombre: 'Micenas', faccionId: 'f1', nivel: 1, nivelActual: 1, poblacion: { pesants: 74, artesanos: 0, nobleza: 0 }, nutricionPoblacion: 100, comida: COMIDA,
    edificios: Array.from({ length: 6 }, (_, i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo', nivelInterno: 1 })),
    empujeHastaMs: Date.now() + 17 * 3600_000 + 40 * 60_000,
  };
  const app = document.getElementById('app')!;
  const dibujar = () => {
    if (!bloqueDeDatos('POBLACION', dibujar) || !bloqueDeDatos('NIVEL_ASENTAMIENTO', dibujar) || !bloqueDeDatos('EDIFICIO_CATALOGO', dibujar)) return;
    const b = { nombre: 'Micenas', faccion: 'Casa de Atreo', escudo: svgSigilo(undefined, 64, {}), nivel: 1, renombrar: true, editando: false, residencia: 'dentro' as const, capital: 'si' as const, abierto: null, ascenso: 'abrir' as const, poblacion: poblacionDelBlason(a, dibujar) };
    app.innerHTML = `<div class="asent" style="position:relative;width:520px;height:260px;background:#3b4a2c"><aside class="asent-izq" style="position:absolute;left:12px;top:12px"><div class="asent-blason">${htmlBlasonHud(b, esc)}</div></aside></div>`;
  };
  dibujar();
}
