// La recompensa de una misión (recompensas flexibles, motor 168a3be; Misiones §4-§8): la FIJA de su tipo (plaza →
// participación, Facción → XP de Facción, héroe → ninguna) y la LISTA libre (recurso, oro, xp, tropa y, desde el motor 457c278, objeto). Aquí se convierte en premios con su
// cifra y adónde va cada cosa al reclamar; los pinta `misionesPiezas.ts`.
import type { PagaEncargo, RecompensaMision } from '../tiposDominio';
import { RECURSO_NOMBRE } from '../paletas';
import { bloqueDeDatos, tropasReclutables } from '../apiCliente';
import { nombreDeObjeto } from './objetosHeroe';

/** Quién cobra: el héroe (su cadena y sus encargos), la plaza o la Facción. */
export type CobroMision = 'personal' | 'plaza' | 'faccion';

export interface Premio {
  tipo: 'participacion' | 'xp' | 'oro' | 'monedas' | 'recurso' | 'tropa' | 'objeto';
  cifra: string;
  /** Lo que es, en minúscula: «madera», «XP de Facción»… */
  nombre: string;
  /** Adónde va al reclamar, para el `title`. */
  destino: string;
  /** Qué recurso, tropa u objeto es. */
  clave?: string;
  /** Por qué hoy no te lo llevas. */
  hoyNo?: string;
}

const cifra = (n: number): string => (Number.isInteger(n) ? String(n) : n.toLocaleString('es-ES', { maximumFractionDigits: 2 }));

function nombreDeTropa(id: string): string {
  return tropasReclutables()?.find((t) => t.id === id)?.nombre ?? id.replace(/_/g, ' ');
}

const ALMACEN: Record<CobroMision, string> = { personal: 'a tu almacén personal', plaza: 'al almacén de la plaza', faccion: 'al almacén de la capital de la Facción' };

/** Los premios de una misión, la fija primero. `participacion` y `xp` son las fijas (solo una vale según el tipo). */
export function premiosDeMision(fija: { participacion?: number; xp?: number }, lista: readonly RecompensaMision[], cobro: CobroMision): Premio[] {
  const premios: Premio[] = [];
  if (fija.participacion && fija.participacion > 0) {
    const destino = cobro === 'personal' ? 'Participación en tu ciudad, al cumplirlo' : 'Participación en la plaza, para quien la reclama';
    premios.push({ tipo: 'participacion', cifra: cifra(fija.participacion), nombre: 'de participación', destino });
  }
  if (fija.xp && fija.xp > 0) premios.push({ tipo: 'xp', cifra: cifra(fija.xp), nombre: 'XP de Facción', destino: 'Experiencia para la Facción' });
  for (const r of lista) {
    if (r.cantidad <= 0) continue;
    if (r.tipo === 'xp') premios.push({ tipo: 'xp', cifra: cifra(r.cantidad), nombre: 'XP de Facción', destino: cobro === 'personal' ? 'Experiencia para tu Facción (sin Facción no suma)' : 'Experiencia para la Facción de la plaza' });
    else if (r.tipo === 'oro') premios.push({ tipo: 'oro', cifra: cifra(r.cantidad), nombre: 'oro', destino: `Oro ${ALMACEN[cobro]}` });
    else if (r.tipo === 'monedas') premios.push({ tipo: 'monedas', cifra: cifra(r.cantidad), nombre: 'monedas', destino: 'A tu bolsa' });
    else if (r.tipo === 'recurso' && r.clave) premios.push({ tipo: 'recurso', clave: r.clave, cifra: cifra(r.cantidad), nombre: (RECURSO_NOMBRE[r.clave] ?? r.clave).toLowerCase(), destino: `${RECURSO_NOMBRE[r.clave] ?? r.clave} ${ALMACEN[cobro]}` });
    else if (r.tipo === 'tropa' && r.clave) premios.push({ tipo: 'tropa', clave: r.clave, cifra: cifra(r.cantidad), nombre: nombreDeTropa(r.clave), destino: 'Soldados que nacen en el campamento donde resides: completan tu escuadra de esa tropa hasta su tope y lo que sobra se pierde' });
    else if (r.tipo === 'objeto' && r.clave) premios.push({ tipo: 'objeto', clave: r.clave, cifra: cifra(r.cantidad), nombre: nombreDeObjeto(r.clave), destino: DESTINO_OBJETO });
  }
  return premios;
}

const DESTINO_OBJETO = 'A tu mochila; si no cabe, a tu almacén de objetos, y si tampoco, se pierde';

/** Los objetos que puede prometer un encargo. */
export const OBJETO_DE_PREMIO: Record<Exclude<keyof PagaEncargo, 'monedas'>, string> = { medallasHeroe: 'medalla_heroe_muy_pequena', medallasUnidad: 'medalla_tropa_pequena', planos2: 'plano_2', planos3: 'plano_3' };
/** Lo que se lleva cada uno por un encargo. */
export function premiosDeEncargo({ monedas, ...objetos }: PagaEncargo): Premio[] {
  const lista = Object.entries(objetos).map(([k, cantidad]): RecompensaMision => ({ tipo: 'objeto', clave: OBJETO_DE_PREMIO[k as keyof typeof OBJETO_DE_PREMIO], cantidad }));
  const [participacion, ...resto] = premiosDeMision({ participacion: bloqueDeDatos<{ participacion: number }>('ENCARGOS')?.participacion ?? 10 }, lista, 'personal');
  return [participacion!, ...(monedas ? [{ tipo: 'monedas' as const, cifra: cifra(monedas), nombre: 'monedas', destino: 'A tu bolsa' }] : []), ...resto.map((x) => ({ ...x, destino: 'A tu mochila o a tu almacén de objetos' }))];
}

/** Los premios en una línea de texto: «10 de participación, 300 madera, Medalla del héroe pequeña ×3». */
export function textoDePremios(premios: readonly Premio[]): string {
  return premios.map((p) => (p.tipo !== 'objeto' ? `${p.cifra} ${p.nombre}` : p.cifra === '1' ? p.nombre : `${p.nombre} ×${p.cifra}`)).join(', ') || 'sin recompensa';
}
