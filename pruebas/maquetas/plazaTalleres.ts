// Maqueta 3b: «Construidos» separado por receta y los Talleres de la ventana Almacén, con el código real (prototipo sin commitear).
import { htmlConstruidosVentana } from '../../src/ui/panelObras';
import { fichaRecurso, htmlRecetas, recursosDelAlmacen } from '../../src/ui/vistaCiudad';
import { nivelesDeEdificio } from '../../src/apiCliente';

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let n = 0;
const ed = (tipo: string, nivel = 1, receta?: string) => ({ id: `e${++n}`, tipo, estado: 'activo', nivelInterno: nivel, ...(receta ? { receta } : {}) });

export function pintar(caso: string): void {
  const a: any = {
    id: 'p1', nombre: 'Micenas', nivel: 3, nivelActual: 3,
    edificios: [ed('centroUrbano', 3), ...Array.from({ length: 8 }, () => ed('vivienda')), ed('granja', 2), ed('granja', 2), ed('lenera', 2), ed('almacen', 2), ed('granero'),
      ed('armeria', 3, 'armaCobre'), ed('armeria', 3, 'armaCobre'), ed('armeria', 2, 'armaduraBasica'),
      ed('fundicion', 2, 'lingoteCobre'), ed('fundicion', 2, 'lingoteBronce'), ed('curtiduria', 2, 'cuero'),
      ed('bodega', 1, 'vino'), ed('prensa', 1, 'aceite'), ed('barracon', 2), ed('galeriaDeTiro'), ed('mercado')],
    almacen: {}, recetasPausadas: ['lingoteBronce'], manoDeObra: { ratioPesants: 1, ratioArtesanos: 0.8 },
  };
  const p: any = { heroeId: 'h1', asentamientos: [a], tecnologia: { propias: { adoptadas: ['metalurgia_cobre', 'aleacion_bronce'] } }, tecnologiasAdoptadas: ['metalurgia_cobre', 'aleacion_bronce'] };
  const app = document.getElementById('app')!;
  const dibujar = () => {
    if (!nivelesDeEdificio('armeria', dibujar)) return;
    const c: any = { proyeccion: p, asentamiento: a, cuerpo: app, ejecutar: async () => null, refrescar: dibujar, cargo: 'gobernador', resideAqui: true, escapar: esc };
    if (caso === 'plaza-almacen') {
      const x = (cantidad: number, porMinuto = 0, capacidad = 2400) => ({ cantidad, capacidad, porMinuto, produccion: Math.max(0, porMinuto), consumido: Math.max(0, -porMinuto) });
      a.almacen = { madera: x(1840, 6), piedra: x(920, 3), alumbre: x(7, 0.1), trigo: x(1200, 2), cobre: x(640, 4), cobreArsenical: x(12, 0.13), estano: x(210, 1.5), casiteritaPura: x(3, 0.05),
        oro: x(5400, 9, 20800), piel: x(300, 2), pielDeToro: x(4, 0.07), hierro: x(80, 1), hierroMeteorico: x(1, 0.03), lingoteCobre: x(160, 3), armaCobre: x(40, 2) };
      app.innerHTML = `<div class="asent-lado-cuerpo" style="width:720px;margin:24px"><span class="faction-kicker">Almacén</span><div class="prod-fichas">${recursosDelAlmacen(a).map(([r, v]) => fichaRecurso(r, v as any, esc, r === 'oro' ? { protegido: 2000, sinSaqueoHasta: Date.now() + 18 * 3600_000 + 20 * 60_000 } : undefined)).join('')}</div></div>`;
      return;
    }
    app.innerHTML = caso === 'plaza-construidos'
      ? `<div class="cajon-construir" style="position:absolute;left:24px;bottom:24px;width:760px;height:60px"><div class="construidos-ventana">${htmlConstruidosVentana(a, esc)}</div></div>`
      : `<div class="asent-lado-cuerpo" style="width:520px;margin:24px">${htmlRecetas(c)}</div>`;
  };
  dibujar();
}
