// El campo de una batalla, generado en un hilo aparte (worker_thread): `generarCampo` tarda 2–2,5 s de CPU y, en el hilo del servidor,
// congelaría el reloj de todas las demás salas (prueba de carga 15 contra 15, 2026-12-14). Un solo hilo para todas: con una CPU, más no
// acaba antes. Del campo vuelve solo lo que usa el servidor.
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { fromBinary } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { planoDePlaza } from '../src/batalla/campo/plaza';
import type { Campo } from '../src/batalla/campo/generador';
import type { Rejilla } from '../src/batalla/campo/pueblo';
import { sueloDe, type Solidos } from './solidos';

export interface CampoDelServidor {
  tipo: string;
  spawns: NonNullable<ReturnType<typeof campoDelTicket>['spawns']> | null;
  jugable: number;
  /** Lo que no se pisa (agua honda, acantilados, y las casas, la cerca y las empalizadas de un pueblo) para el A*: celdas de `CELDA_CAMINO` m (`SUELO`). */
  noSePisa: Rejilla;
  /** Los sólidos con su forma real, para el movimiento de cada hombre. */
  solidos: Solidos;
  /** En la plaza con muralla: el relieve del campo (`alturaDelCampo`), para ver dónde llegan sus escalas y sus torres (`plazaSobreRelieve`). */
  relieve?: Pick<Campo, 'lado' | 'pasoAlturas' | 'nAlturas' | 'alturas'>;
}

export { CELDA_CAMINO } from './solidos';

/** El campo del ticket (protobuf) tal como lo usa el servidor. */
function campoDelServidor(ticket: Uint8Array): CampoDelServidor {
  const t = fromBinary(BattleTicketSchema, ticket), c = campoDelTicket(t);
  const relieve = planoDePlaza(t)?.nivel ? { lado: c.lado, pasoAlturas: c.pasoAlturas, nAlturas: c.nAlturas, alturas: c.alturas } : undefined;
  return { tipo: c.informe.tipo, spawns: c.spawns ?? null, jugable: c.jugable, ...sueloDe(t, c), relieve };
}

if (!isMainThread) parentPort!.on('message', ({ id, ticket }: { id: number; ticket: Uint8Array }) => {
  try {
    parentPort!.postMessage({ id, campo: campoDelServidor(ticket) });
  } catch (e) {
    parentPort!.postMessage({ id, error: e instanceof Error ? e.message : String(e) });
  }
});

/** El hilo, que se crea al primer campo; si muere, los campos que esperaban fallan y el siguiente crea otro. */
export function hiloDeCampos(): { campo: (ticket: Uint8Array) => Promise<CampoDelServidor>; cerrar: () => Promise<void> } {
  let hilo: Worker | null = null, siguiente = 0;
  const esperan = new Map<number, { ok: (c: CampoDelServidor) => void; mal: (e: Error) => void }>();
  const arrancar = (): Worker => {
    const w = new Worker(new URL(import.meta.url), { execArgv: ['--import', 'tsx'] });
    w.unref();
    w.on('message', (m: { id: number; campo?: CampoDelServidor; error?: string }) => {
      const e = esperan.get(m.id);
      esperan.delete(m.id);
      if (m.campo) e?.ok(m.campo);
      else e?.mal(new Error(m.error));
    });
    const caido = (err: unknown) => {
      if (hilo === w) hilo = null;
      for (const e of esperan.values()) e.mal(new Error(`el hilo del campo cayó: ${err instanceof Error ? err.message : String(err)}`));
      esperan.clear();
    };
    w.on('error', caido);
    w.on('exit', (code) => caido(`salió con ${code}`));
    return w;
  };
  return {
    campo: (ticket) => new Promise((ok, mal) => {
      hilo ??= arrancar();
      const id = siguiente++;
      esperan.set(id, { ok, mal });
      hilo.postMessage({ id, ticket });
    }),
    cerrar: async () => {
      const w = hilo;
      hilo = null;
      await w?.terminate();
    },
  };
}
