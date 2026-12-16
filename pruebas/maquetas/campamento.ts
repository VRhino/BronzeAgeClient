// Maqueta 2: la Tropa del campamento sin préstamo, con el código real de pantallaCampamento.ts (prototipo sin commitear).
import { anchoDeParteCampamento, cablearCampamento, htmlSeccionCampamento } from '../../src/ui/pantallaCampamento';
import { datosDeReclutamiento } from '../../src/ui/arbolReclutamiento';
import { tropasReclutables } from '../../src/apiCliente';

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const esc0 = (id: string, tropaId: string, cantidad: number) => ({ id, tropaId, nombre: tropaId, cantidad, nivel: 1, experiencia: 0, contenedor: { tipo: 'campamento', campamentoId: 'camp-1' } });

export function pintar(caso: string): void {
  const heroe = { id: 'heroe-1', nombre: 'Ayax', escuadrones: [esc0('esc-1', 'lenadores', 22), esc0('esc-2', 'granjeros', 30)], almacenPersonal: { oro: 45 }, ubicacion: { tipo: 'mercenarios', campamentoId: 'camp-1' }, liderazgo: 14 };
  const oferta = (id: string, precio: number) => ({ tropaId: id, precioPorSoldado: precio, desbloqueada: true });
  const p: any = {
    heroeId: 'heroe-1', heroe, ejercitos: [], pueblos: [], asentamientos: [], faccionId: null,
    tecnologia: { era: 'reinos_palaciales', propias: { adoptadas: [], aparecidas: [] } }, tecnologiasAdoptadas: [],
    mercadoCampamento: { reclutamiento: { poblacion: 140, topePoblacion: 190, tropas: [oferta('lenadores', 1), oferta('granjeros', 1), oferta('mineros', 1), oferta('lanceros_mimbre', 4), oferta('honderos', 3)] } },
  };
  const c: any = { id: 'camp-1', nombre: 'Campamento del Vado', residentesIds: ['heroe-1'], presentesIds: ['heroe-1'], edificios: ['barracon', 'galeriaDeTiro'], tablon: [], posicion: { x: 0, y: 0 } };
  const app = document.getElementById('app')!;
  const dibujar = () => {
    if (!datosDeReclutamiento(dibujar)) return;
    if (caso === 'camp-mercado') {
      c.mercado = { madera: 400, piedra: 300, trigo: 900, cobre: 120, estano: 60, piel: 80, alumbre: 35, cobreArsenical: 22, casiteritaPura: 18, hierroMeteorico: 6, pielDeToro: 14 };
      p.heroe.almacenPersonal = { oro: 640, alumbre: 2 };
      p.mercadoCampamento.precios = { madera: 1.2, piedra: 1.5, trigo: 0.8, cobre: 2.4, estano: 3, piel: 2, alumbre: 50, cobreArsenical: 50, casiteritaPura: 50, hierroMeteorico: 50, pielDeToro: 50 };
      p.mercadoCampamento.cupoRestante = { madera: 200, piedra: 200, alumbre: 18, cobreArsenical: 20, casiteritaPura: 20, hierroMeteorico: 20, pielDeToro: 20 };
    }
    if (caso === 'camp-todo') {
      // todo lo del campamento ofrecido, para ver las franjas por tier en varias Eras
      p.tecnologia.era = 'polis_imperios';
      p.mercadoCampamento.reclutamiento.tropas = (tropasReclutables() ?? []).filter((t) => t.edificio !== 'centroUrbano').map((t) => oferta(t.id, 5));
      c.edificios = ['barracon', 'galeriaDeTiro', 'caballerizas'];
    }
    app.innerHTML = `<div class="asent-screen camp-screen plaza-3d" style="position:relative;width:100vw;height:100vh">
      <section class="asent-ventana" data-ancho="${anchoDeParteCampamento(caso === 'camp-mercado' ? 'mercado' : 'tropa')}" style="position:absolute">
        <header class="asent-ventana-cab"><div class="asent-ventana-titulo"><h2>${caso === 'camp-mercado' ? 'Mercado' : 'Tropa'}</h2></div><button class="asent-ventana-cerrar" type="button">✕</button></header>
        <div class="asent-edif-cuerpo camp-lado"><div class="asent-lado-cuerpo">${htmlSeccionCampamento(caso === 'camp-mercado' ? 'mercado' : 'tropa', p, c, esc)}</div></div>
      </section></div>`;
    cablearCampamento(app, p, c, async () => null, {} as any);
    const id = caso.split('-')[1];
    if (id) setTimeout(() => app.querySelector<HTMLElement>(`[data-nodo="${id}"]`)?.click(), 300);
  };
  dibujar();
}
