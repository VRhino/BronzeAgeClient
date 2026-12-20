// El `Mundo` del generador del campo (`generador.ts`) a partir del mapa del artefacto y su paquete de relieve: lo que el motor sabe del mundo
// para hacer el recorte de una batalla. Lo usan la mesa (`pruebas/campo3d/`) y la vista 3D de los asentamientos (el terreno de alrededor).
import type { PaqueteRelieve } from '../../contrato/gen/bronzeage/v1/world_pb';
import type { Relieve } from '../../mundo/relieve';
import type { MapaGenerado, RasterU8 } from '../../terreno';
import type { Mundo } from './generador';

/** Las celdas de agua del raster de terreno que son mar: las que tocan el borde del mapa o forman una masa grande. */
function marDelTerreno(t: RasterU8): Uint8Array {
  const n = t.columnas * t.filas, mar = new Uint8Array(n), visto = new Uint8Array(n), cola = new Int32Array(n);
  for (let k0 = 0; k0 < n; k0++) {
    if (visto[k0] || t.datos[k0] !== 1) continue;
    let ini = 0, fin = 0, borde = false;
    cola[fin++] = k0;
    visto[k0] = 1;
    while (ini < fin) {
      const k = cola[ini++]!, i = k % t.columnas, j = (k - i) / t.columnas;
      if (i === 0 || j === 0 || i === t.columnas - 1 || j === t.filas - 1) borde = true;
      for (const v of [i > 0 ? k - 1 : -1, i + 1 < t.columnas ? k + 1 : -1, j > 0 ? k - t.columnas : -1, j + 1 < t.filas ? k + t.columnas : -1]) {
        if (v >= 0 && !visto[v] && t.datos[v] === 1) {
          visto[v] = 1;
          cola[fin++] = v;
        }
      }
    }
    if (borde || fin >= 2000) for (let q = 0; q < fin; q++) mar[cola[q]!] = 1;
  }
  return mar;
}

/** De lo que sale un `Mundo`, para rehacerlo en un worker (`ciudad3d/aplanado.worker.ts`): son datos, sin funciones. */
export type FuenteDelMundo = { mapa: MapaGenerado; paquete: PaqueteRelieve };

export function mundoDesde(mapa: MapaGenerado, relieve: Relieve): Mundo & { readonly fuente: FuenteDelMundo } {
  const t = mapa.rasters!.terreno!, b = mapa.rasters?.densidadBosque, f = mapa.rasters?.fertilidad, mar = marDelTerreno(t);
  const indice = (r: RasterU8, i: number, j: number) => Math.min(r.filas - 1, Math.max(0, j)) * r.columnas + Math.min(r.columnas - 1, Math.max(0, i));
  return {
    ancho: mapa.config.ancho,
    alto: mapa.config.alto,
    celda: t.celda,
    alturaEn: (x, y) => relieve.alturaEn(x, y),
    aguaEn: (x, y) => relieve.aguaEn(x, y),
    marEn: (x, y) => {
      const i = Math.floor(x / t.celda), j = Math.floor(y / t.celda);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (mar[indice(t, i + di, j + dj)]) return true;
      return false;
    },
    terrenoCelda: (i, j) => t.datos[indice(t, i, j)]!,
    bosqueCelda: (i, j) => (b ? b.datos[indice(b, i, j)]! : 0),
    fertilidadCelda: (i, j) => (f ? f.datos[indice(f, i, j)]! : 128),
    fuente: { mapa, paquete: relieve.paquete },
    rios: mapa.rios.map((r) => ({ puntos: r.puntos, vados: r.vados ?? [], navegable: r.navegable, ...(r.anchos?.length ? { anchos: r.anchos } : {}) })),
  };
}
