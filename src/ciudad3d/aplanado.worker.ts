// El terreno de alrededor (`aplanado.ts`), fuera del hilo principal: el campo natural (1-2,5 s al entrar en una plaza grande; el mundo, 0,3 s la
// primera vez) y el aplanado de lo construido (0,5-1,5 s por construcción).

import { ZONA, zonaDelCampo, type Mundo, type P } from '../batalla/campo/generador';
import { mundoDesde } from '../batalla/campo/mundo';
import { puentesDe } from '../batalla/campo/puente';
import { Relieve } from '../mundo/relieve';
import { asentarCiudad } from './asiento';
import { aplanarGrupos, asentarOrillas, campoNatural, type PedidoDeCampo, type RespuestaDeCampo } from './aplanado';

let mundo: Mundo | null = null, ultimo: ReturnType<typeof campoNatural> | null = null;

self.onmessage = (m: MessageEvent<PedidoDeCampo>) => {
  const { mundo: fuente, punto, radio, calles, ...e } = m.data;
  if (fuente) mundo = mundoDesde(fuente.mapa, new Relieve(fuente.paquete));
  const n = campoNatural(mundo!, punto, radio), c = n.campo, nuevo = n !== ultimo;
  const r = e.asiento ? { alturas: asentarCiudad(c, e.asiento.planta, n.sitio, e.asiento.metrosPorUl), cota: NaN } : aplanarGrupos({ ...e, alturas: Float32Array.from(n.alturas), lamina: c.lamina, nAlturas: c.nAlturas, pasoAlturas: c.pasoAlturas, lado: c.lado, sitio: n.sitio });
  const enElAgua = (q: P) => { const z = zonaDelCampo(c, n.sitio.x + q.x, n.sitio.y + q.y); return z === ZONA.somero || z === ZONA.honda; };
  const puentes = puentesDe(calles, enElAgua).map((b) => ({ ...b, x: b.x + n.sitio.x, y: b.y + n.sitio.y }));
  asentarOrillas({ ...c, alturas: r.alturas }, n.alturas, puentes);
  const respuesta: RespuestaDeCampo = { ...r, campo: nuevo ? c : null, sitio: n.sitio, puentes };
  (self as unknown as Worker).postMessage(respuesta, [r.alturas.buffer]);
  ultimo = n;
};
