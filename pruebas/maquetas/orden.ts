// Maqueta 6: fiestas y filas nuevas del orden (fiesta, falta la cesta), con la pestaña Orden real (prototipo sin commitear).
import { bloqueDeDatos } from '../../src/apiCliente';
import { elegirPestanaOrden, htmlPestanaOrden } from '../../src/ui/ordenPublico';

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const x = (cantidad: number) => ({ cantidad, capacidad: 9999 });

export function pintar(caso: string): void {
  const ahora = Date.now();
  const [, est, tab] = caso.split('-');
  elegirPestanaOrden((tab as any) ?? 'resumen');
  const curso = est === 'fiesta';
  const a: any = {
    id: 'p1', nombre: 'Micenas', nivel: 3, nivelActual: 3, poblacion: { pesants: 820, artesanos: 260, nobleza: 40 },
    almacen: { oro: x(5400), carne: x(140), pan: x(30), vino: x(60), cerveza: x(10) },
    ordenPublico: { efectivo: curso ? 14 : 2, hacia: curso ? 15 : -5, sinTopeDeComida: curso ? 15 : -5, sinIncidentes: curso ? 15 : -5, estado: 'normalidad',
      factores: [{ id: 'guarnicion', puntos: 10 }, ...(curso ? [{ id: 'fiesta', puntos: 20 }] : []), { id: 'cesta', puntos: -10 }, { id: 'mantenimiento', puntos: -5 }],
      guarnicion: 30, guarnicionRequerida: 60, factorProduccion: 1, factorDemografico: 1 },
    ...(curso ? { fiesta: { id: 'festival', hastaMs: ahora + 17 * 3600_000 }, fiestaDescansoHastaMs: ahora + 65 * 3600_000 } : est === 'descanso' ? { fiestaDescansoHastaMs: ahora + 31 * 3600_000 } : {}),
  };
  const app = document.getElementById('app')!;
  const dibujar = () => {
    if (!bloqueDeDatos('ORDEN_PUBLICO', dibujar)) return;
    app.innerHTML = `<div style="width:1180px;margin:24px">${htmlPestanaOrden(a, esc)}</div>`;
  };
  dibujar();
}
