// El terreno de alrededor (`aplanado.ts`), fuera del hilo principal: el campo natural (1-2,5 s al entrar en una plaza grande; el mundo, 0,3 s la
// primera vez) y el aplanado de lo construido (0,5-1,5 s por construcción).

import type { Mundo } from '../batalla/campo/generador';
import { mundoDesde } from '../batalla/campo/mundo';
import { Relieve } from '../mundo/relieve';
import { aplanarGrupos, campoNatural, type PedidoDeCampo, type RespuestaDeCampo } from './aplanado';

let mundo: Mundo | null = null, ultimo: ReturnType<typeof campoNatural> | null = null;

self.onmessage = (m: MessageEvent<PedidoDeCampo>) => {
  const { mundo: fuente, punto, radio, ...e } = m.data;
  if (fuente) mundo = mundoDesde(fuente.mapa, new Relieve(fuente.paquete));
  const n = campoNatural(mundo!, punto, radio), c = n.campo, nuevo = n !== ultimo;
  ultimo = n;
  const r = aplanarGrupos({ ...e, alturas: Float32Array.from(n.alturas), lamina: c.lamina, nAlturas: c.nAlturas, pasoAlturas: c.pasoAlturas, lado: c.lado, sitio: n.sitio });
  const respuesta: RespuestaDeCampo = { ...r, campo: nuevo ? c : null, sitio: n.sitio };
  (self as unknown as Worker).postMessage(respuesta, [r.alturas.buffer, ...(r.natural ? [r.natural.buffer] : [])]);
};
