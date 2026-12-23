// Los consejos del campamento de bandidos de nivel 1 (Víctor, 2026-12-23), solo para el humano: de uno en uno, bajo el reloj; cada uno sale
// hasta que el jugador lo hace una vez y ya no le vuelve a salir (lo guarda `vista.ts` en `localStorage`, por héroe). El que se salta en una
// batalla se quita y vuelve a salir en la siguiente. Puro.
import type { BloqueVisto, Lado, Paso } from '../../servidor-batalla/protocolo';

export const CONSEJOS = [
  'Elige una escuadra y haz clic derecho sobre los granjeros para atacarlos.',
  'El carro recuperado cura a los heridos. Quédate a su lado hasta que sea tuyo.',
  'Los leñadores miran al camino. Rodea la roca: por la espalda haces el doble de daño.',
  'No hace falta matarlos a todos: si caen varios, los demás huyen.',
];

export const claveDeConsejos = (heroe: string) => `bronzeage.consejos.${heroe}`;

/** Lo de una batalla: los consejos ya hechos (de antes o de esta), los saltados en esta y si el jugador ya mandó atacar. */
export interface Consejos {
  hechos: Set<number>;
  saltados: Set<number>;
  ataco: boolean;
}

const fuera = (b: BloqueVisto | undefined) => !b || b.estado === 'desbandada' || b.estado === 'muerto' || b.estado === 'fuera';

/** Anota lo hecho y lo saltado con el paso y devuelve el consejo que toca enseñar, o null. */
export function consejoDe(c: Consejos, paso: Paso, lado: Lado, tuyos: string[]): number | null {
  if (paso.fase !== 'en_curso') return null;
  const grupo = (n: number) => paso.bloques.find((b) => b.id === `bandidos-${n}`), mios = paso.bloques.filter((b) => tuyos.includes(b.id) && !fuera(b));
  const [granjeros, lenadores, mineros] = [grupo(1), grupo(2), grupo(3)];
  const empezado = (g: BloqueVisto | undefined) => !!g && (g.soldados < g.iniciales || g.hace !== 'quieto' || mios.some((b) => Math.hypot(b.x - g.x, b.y - g.y) < 40));
  // por la espalda: una tuya peleando pegada a ellos, detrás de su frente
  const porLaEspalda = !!lenadores && mios.some((b) => {
    const dx = b.x - lenadores.x, dy = b.y - lenadores.y, c = Math.cos(lenadores.rumbo), s = Math.sin(lenadores.rumbo);
    const adelante = (dx * c + dy * s) / (lenadores.fondo / 2), lateral = Math.abs(-dx * s + dy * c) / (lenadores.frente / 2);
    return b.hace === 'combate' && Math.hypot(dx, dy) < (lenadores.frente + lenadores.fondo + b.frente + b.fondo) / 2 && adelante <= -lateral;
  });
  const hecho = [c.ataco, paso.suministros.some((s) => s.dueno === lado), porLaEspalda, paso.bloques.some((b) => b.lado !== lado && b.estado === 'desbandada')];
  const sale = [true, fuera(granjeros), fuera(granjeros), empezado(mineros)];
  const salta = [fuera(granjeros), empezado(lenadores) || fuera(lenadores), fuera(lenadores) || empezado(mineros), false];
  // cuenta lo hecho cuando ya toca: ver huir a los granjeros no enseña lo de los mineros
  hecho.forEach((h, i) => h && sale[i] && c.hechos.add(i));
  salta.forEach((s, i) => s && !c.hechos.has(i) && c.saltados.add(i));
  const i = CONSEJOS.findIndex((_, i) => sale[i] && !c.hechos.has(i) && !c.saltados.has(i));
  return i < 0 ? null : i;
}
