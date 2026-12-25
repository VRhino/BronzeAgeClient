// Una avanzada en la vista 3D de dentro. El motor no manda planta de una avanzada: cada etapa es un plano fijo, el mismo que su batalla
// (`batalla/campo/fuerte.ts`, docs/Mundo_3D.md):
//   atalaya    el plano v1: el cerro, la empalizada con dos puertas, la torre de vigía, el pozo, la leñera y las arboledas;
//   fuerte     el plano v2 (Víctor, 2026-12-23): el cerro con sus dos zonas, el muro de piedra con torres, torreones y subidas, y sus edificios;
//   ciudadela  el plano v2: el fuerte arriba y la ciudad baja en media luna, con el río.
// En ruinas, los edificios son escombro y del muro o la empalizada queda uno de cada dos trozos.
import type { AvanzadaDeMapa, Edificio, RectanguloLocal } from '../tiposDominio';
import { planoDe, relieveDePlano, type Etapa } from '../batalla/campo/fuerte';
import { CIUDAD3D } from './config';
import { ciudadEnVista, type CiudadEnVista, type FuerteEnVista, type OpcionesCiudad } from './estado';

const T = 3;
/** El nivel de plaza (el suelo) y lo que abarca y lo tupido de cada etapa (ul, para la cámara). */
const VISTA: Record<Etapa, { plaza: number; extension: number; nucleo: number }> = {
  1: { plaza: 1, extension: 36, nucleo: 34 }, 2: { plaza: 3, extension: 50, nucleo: 32 }, 3: { plaza: 4, extension: 70, nucleo: 62 },
};

/** Con qué maqueta se dibuja cada edificio de los planos; los demás (las casas en L y los patios, por cuerpos), viviendas. */
const MAQUETA: Record<string, string> = {
  torre: 'torreHomenaje', megaron: 'salaConsejo', barracon: 'barracon', almacen: 'almacen', establo: 'caballerizas', taller: 'carpinteria', cobertizo: 'lenera',
  torreVigia: 'torreVigia', pozo: 'pozo', lenera: 'lenera',
};

/** La avanzada de una etapa en ul, con el origen del plano en (0, 0): en la visita y en su batalla (`batalla/vistaCampo.ts`), de los mismos
 * datos que la batalla. */
export function ciudadDeFuerte(o: OpcionesCiudad, id = 'fuerte', enRuinas = false, etapa: Etapa = 2): CiudadEnVista {
  const plano = planoDe(etapa), k = CIUDAD3D.metrosPorUl, huellas: Record<string, RectanguloLocal> = {}, giros: Record<string, number> = {};
  const edificios: Edificio[] = plano.edificios.map(([t, x, y, l, f, a], i) => {
    const e = `${id}-${t}-${i}`;
    huellas[e] = { x: (x - l / 2) / k, y: (y - f / 2) / k, ancho: l / k, alto: f / k };
    giros[e] = a;
    return { id: e, tipo: MAQUETA[t] ?? 'vivienda', estado: enRuinas ? 'en_cola' : 'activo', danado: enRuinas || undefined, posicion: { x: x / k, y: y / k } };
  });
  const v = VISTA[etapa];
  const c = ciudadEnVista({ id, nivel: v.plaza, edificios, recintos: [] }, { calles: [], caminos: [], huellas, murallas: [], radio: v.extension * 0.7, celda: T }, o)!;
  for (const e of c.edificios) e.giro = giros[e.id];
  const fuerte: FuerteEnVista = {
    epoca: o.epoca?.era,
    piezas: plano.piezas.filter(([t], i) => !enRuinas || (t !== 'muro' && t !== 'estaca') || i % 2).map(([t, ...q]) => [t, ...q.map((n, j) => (j === 4 ? n : n / k))] as FuerteEnVista['piezas'][number]),
    pretiles: (enRuinas ? [] : plano.pretiles).map(([x0, y0, x1, y1, h, a]) => [x0 / k, y0 / k, x1 / k, y1 / k, h / k, a]),
    cercas: plano.cercas.map((q) => q.map((n) => n / k) as FuerteEnVista['cercas'][number]),
    cobertura: plano.cobertura.map(([t, x, y, g, h]) => [t, x / k, y / k, g, h / k]),
    empalizada: plano.empalizada.map((q) => q.map((n) => n / k) as FuerteEnVista['empalizada'][number]),
  };
  return { ...c, fuerte, relieve: relieveDePlano(etapa), extension: v.extension, nucleo: v.nucleo };
}

/** La avanzada que se dibuja por dentro. */
export function avanzadaEnVista(x: Pick<AvanzadaDeMapa, 'id' | 'etapa' | 'enRuinas'>, o: OpcionesCiudad): CiudadEnVista {
  return ciudadDeFuerte(o, x.id, x.enRuinas, Math.max(1, Math.min(3, x.etapa)) as Etapa);
}

/** La planta de la avanzada en SVG, para el minimapa y para cuando no hay 3D: el muro trozo a trozo, las calles y los edificios. */
export function svgPlanoAvanzada(c: CiudadEnVista, nombre: (tipo: string) => string): string {
  const L = c.extension + 6;
  const rect = (r: RectanguloLocal, clase: string, titulo = ''): string =>
    `<rect class="${clase}" x="${r.x}" y="${r.y}" width="${r.ancho}" height="${r.alto}">${titulo ? `<title>${titulo}</title>` : ''}</rect>`;
  // el muro o la empalizada, las torres y los torreones, cada trozo girado
  const piezas = (c.fuerte?.piezas ?? []).filter(([t]) => t !== 'hoja' && t !== 'subida').map(([, u, v, l, s, g]) =>
    `<rect class="plano-muro muro" x="${-l / 2}" y="${-s / 2}" width="${l}" height="${s}" transform="translate(${u} ${v}) rotate(${(g * 180) / Math.PI})"/>`).join('');
  return `<svg class="plano-avanzada" viewBox="${-L} ${-L} ${2 * L} ${2 * L}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Planta de la avanzada">
    ${c.caminos.map((r) => rect(r, 'plano-camino')).join('')}${c.calles.map((r) => rect(r, 'plano-calle')).join('')}
    ${piezas}${c.edificios.map((e) => rect(e, `plano-edificio${e.danado ? ' caido' : ''}`, nombre(e.tipo))).join('')}</svg>`;
}
