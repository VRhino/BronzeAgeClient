// El aplanado de lo construido (`aplanado.ts`, `aplanarGrupos`), fuera del hilo principal: 0,5-1,5 s por construcción en una plaza grande.

import { aplanarGrupos, type Encargo } from './aplanado';

self.onmessage = (m: MessageEvent<Encargo>) => {
  const r = aplanarGrupos(m.data);
  (self as unknown as Worker).postMessage(r, [r.alturas.buffer, ...(r.natural ? [r.natural.buffer] : [])]);
};
