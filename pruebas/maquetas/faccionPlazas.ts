// Banco: la pestaña Plazas de la Facción, con una plaza propia desplegada (cómo se ve hoy).
import { bloqueDeDatos } from '../../src/apiCliente';
import { cablearPlazasFaccion, renderPestanaFaccion } from '../../src/ui/pestanaFaccion';

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const x = (cantidad: number, capacidad: number, porMinuto: number) => ({ cantidad, capacidad, porMinuto });
const COMIDA = { politica: 'normal', estado: 'bien', coberturaInstantanea: 1, coberturaMedia: 1, tramoDesde: 80, mortalidad: false, umbralRecuperacion: 40, enRecuperacion: false, bonusBonanza: 1, crecimiento: 1, talleres: 1, recaudacion: 1 };
const H = 3600_000;

export function pintar(caso: string): void {
  const t = Date.now();
  const plaza = (id: string, nombre: string, nivel: number, extra: any = {}): any => ({
    id, nombre, faccionId: 'f1', nivel, posicion: { x: 120, y: 340 }, poblacion: { pesants: 640, artesanos: 120, nobleza: 12 }, nutricionPoblacion: 100, comida: COMIDA,
    medidorMantenimiento: 92, mantenimientoPorMinuto: 0.1,
    edificios: [
      ...Array.from({ length: 8 }, (_, i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo', nivelInterno: 1 })),
      { id: 'o1', tipo: 'carpinteria', estado: 'en_construccion', iniciadoEn: t - H, completaEn: t + H },
      { id: 'o2', tipo: 'mercado', estado: 'activo', mejora: { nivelObjetivo: 2, iniciadoEn: t - H, completaEn: t + 2 * H } },
    ],
    almacen: { madera: x(1310, 2000, 4.2), piedra: x(460, 2000, 1.1), trigo: x(1820, 2000, -2.3), carne: x(140, 800, 0.4), pan: x(60, 800, -0.2), oro: x(2950, 20800, 3.1), lingoteBronce: x(40, 800, 0) },
    guarnicionIds: ['e1', 'e2'], guarnicion: [{ heroeId: 'h1', tropaId: 'lanceros', cantidad: 40 }, { heroeId: 'h2', tropaId: 'honderos', cantidad: 30 }],
    ordenPublico: { efectivo: 12, hacia: 15, sinTopeDeComida: 15, sinIncidentes: 15, estado: 'normalidad', factores: [], guarnicion: 70, guarnicionRequerida: 60, factorProduccion: 1, factorDemografico: 1 },
    ...extra,
  });
  const p: any = {
    heroeId: 'h1', faccionId: 'f1', heroe: { id: 'h1', displayName: 'Atreo' },
    facciones: [{ id: 'f1', nombre: 'Casa de Atreo', reyId: 'h1', capitalId: 'p1', miembros: [{ id: 'h1', residenciaId: 'p1' }, { id: 'h2', residenciaId: 'p1' }] }],
    asentamientos: [], asentamientosConocidos: [], asentamientosAvistados: [],
    plazasPropias: [plaza('p1', 'Micenas', 3, { empujeHastaMs: t + 10 * H, fiesta: { id: 'banquete', hastaMs: t + 9 * H } }), plaza('p2', 'Tirinto', 2, { medidorMantenimiento: 58, mantenimientoPorMinuto: -0.3, ordenPublico: { efectivo: -34, hacia: -40, sinTopeDeComida: -40, sinIncidentes: -40, estado: 'descontento', factores: [], guarnicion: 10, guarnicionRequerida: 60, factorProduccion: 1, factorDemografico: 1 } }), plaza('p4', 'Argos', 2, { ordenPublico: { efectivo: -58, hacia: -52, sinTopeDeComida: -52, sinIncidentes: -52, estado: 'insurgencia', factores: [], guarnicion: 0, guarnicionRequerida: 60, factorProduccion: 1, factorDemografico: 1 } }), plaza('p3', 'Pilos', 4, { ordenPublico: { efectivo: 62, hacia: 60, sinTopeDeComida: 60, sinIncidentes: 60, estado: 'prosperidad', factores: [], guarnicion: 90, guarnicionRequerida: 60, factorProduccion: 1, factorDemografico: 1 } })],
    nombresDeCompaneros: { h2: 'Néstor' }, heroesVisibles: [],
  };
  const app = document.getElementById('app')!;
  const ancho = caso.endsWith('movil') ? 640 : 1180;
  let abierta = false;
  const dibujar = () => {
    if (!bloqueDeDatos('POBLACION', dibujar) || !bloqueDeDatos('EDIFICIO_CATALOGO', dibujar) || !bloqueDeDatos('ORDEN_PUBLICO', dibujar)) return;
    app.innerHTML = `<aside class="jugador-panel jugador-panel-completo jugador-panel-faccion" style="position:relative;inset:auto;width:${ancho}px;margin:12px"><div class="faccion-cuerpo faccion-cuerpo-ancho">${renderPestanaFaccion(p, esc, 'plazas')}</div></aside>`;
    cablearPlazasFaccion(app, dibujar);
    if (!abierta) { abierta = true; app.querySelector<HTMLElement>('[data-plaza-detalle="p1"]')?.click(); }
  };
  dibujar();
}
