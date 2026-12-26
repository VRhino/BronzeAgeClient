// La experiencia y la formación de una escuadra (0.205.0, motor 457c278).
//  - La curva (`MILITAR.experienciaParaSubirEscuadra`, Heroe_Y_Tropa §10.2): lo que pide cada nivel para pasar al siguiente, 1.375 en total
//    hasta el 10. La experiencia de la escuadra es la acumulada (`militar::escuadra::nivel_de_escuadra`), así que lo que lleva hacia el
//    siguiente es lo acumulado menos lo que pidieron los niveles ya pasados. En los niveles de `nivelesHabilidadEscuadra` gana una habilidad
//    de Conquest.
//  - La formación (Heroe_Y_Tropa §10.4): la de reposo y las que no piden tecnología, siempre; las cerradas, con Disciplina de formación en
//    la Facción; sin Facción, solo las que no piden nada. Se elige con `elegirFormacion` salvo mientras la escuadra combate (el ticket ya
//    congeló la suya). De esas, cada tropa solo tiene las que toma en batalla (`formacionesEnBatalla`).
import { bloqueDeDatos } from '../apiCliente';
import { formacionesEnBatalla } from '../batalla/formasDeTropa';
import type { Escuadron } from '../tiposDominio';

interface Militar { experienciaParaSubirEscuadra?: number[]; nivelMaximoEscuadra?: number; nivelesHabilidadEscuadra?: number[] }
interface FamiliaDeFormacion { id: string; nombre: string; tecnologia: string | null }

const militar = (): Militar | null => bloqueDeDatos<Militar>('MILITAR');
const CURVA = [10, 25, 50, 100, 150, 200, 250, 275, 315];

/** Hacia el siguiente nivel: lo que lleva, lo que pide y el %; `null` en el nivel de tope. */
export function progresoDeEscuadra(s: Pick<Escuadron, 'nivel' | 'experiencia'>): { lleva: number; pide: number; pct: number } | null {
  const curva = militar()?.experienciaParaSubirEscuadra ?? CURVA;
  const tope = militar()?.nivelMaximoEscuadra ?? curva.length + 1;
  if (s.nivel >= tope || s.nivel < 1 || s.nivel > curva.length) return null;
  const pasado = curva.slice(0, s.nivel - 1).reduce((t, x) => t + x, 0);
  const pide = curva[s.nivel - 1]!;
  const lleva = Math.max(0, Math.min(pide, Math.floor(s.experiencia - pasado)));
  return { lleva, pide, pct: Math.round((lleva / pide) * 100) };
}

/** El siguiente nivel en el que la escuadra gana una habilidad, o `null` si ya no le queda ninguno. */
export function siguienteHabilidad(nivel: number): number | null {
  return (militar()?.nivelesHabilidadEscuadra ?? [4, 7, 10]).find((n) => n > nivel) ?? null;
}

/** Las familias de `FORMACIONES`, la de reposo la primera. */
export const familiasDeFormacion = (): FamiliaDeFormacion[] => bloqueDeDatos<{ familias?: FamiliaDeFormacion[] }>('FORMACIONES')?.familias ?? [];

/** Las que puede elegir una escuadra de un héroe con estas tecnologías adoptadas en su Facción (`null`: sin Facción). */
export function formacionesPermitidas(adoptadas: readonly string[] | null): FamiliaDeFormacion[] {
  return familiasDeFormacion().filter((f) => !f.tecnologia || Boolean(adoptadas?.includes(f.tecnologia)));
}

/** Las formaciones que esta tropa toma en batalla y en cuál empieza (`actual`). `orden`: la familia que se manda al elegirla; `puede`: tu Facción la
 * conoce; `enBatalla`: se puede poner allí aunque no la conozca. */
export function formacionesDeTropa(tropaId: string, formacion: string | undefined, adoptadas: readonly string[] | null) {
  const todas = familiasDeFormacion().map((f) => f.id), conocidas = formacionesPermitidas(adoptadas).map((f) => f.id), elegida = formacion || 'reposo';
  const suyas = formacionesEnBatalla(tropaId, todas, elegida), alli = formacionesEnBatalla(tropaId, conocidas, elegida).permitidas;
  return {
    actual: suyas.formacion,
    // la compacta de la caballería no es una familia del motor: es como forma si va en reposo
    lista: suyas.permitidas.map((id) => { const orden = todas.includes(id) ? id : 'reposo'; return { id, orden, puede: conocidas.includes(orden), enBatalla: alli.includes(id) }; }),
  };
}

/** El nombre de una familia por su id; la de reposo si viene vacía. */
export function nombreDeFormacion(id: string | undefined): string {
  if (id === 'compacta') return 'Compacta';
  const fs = familiasDeFormacion();
  return (fs.find((f) => f.id === (id || fs[0]?.id)) ?? null)?.nombre ?? (id || 'En reposo');
}

/** Cómo se ven los soldados en cada formación: una fila por línea; `o` un hombre, `=` un escudo al frente y `#` hombro con hombro. */
const FILAS: Record<string, string> = {
  reposo: '.ooo./.ooo./.ooo.', linea: 'ooooooo/ooooooo', columna: 'oo/oo/oo/oo', dispersa: 'o.o.o.o/.o.o.o./o.o.o.o', muro_escudos: '=======/ooooooo', testudo: '#####/#####/#####', cuadro: 'ooooo/o...o/o...o/ooooo', cuna: '...o.../..ooo../.ooooo./ooooooo', compacta: 'ooooo/ooooo/ooooo',
};
/** El dibujo de una formación, de `alto` píxeles; una que no se conoce, la de reposo. */
export function dibujoDeFormacion(id: string, alto: number): string {
  const filas = (FILAS[id] ?? FILAS.reposo!).split('/');
  return `<svg class="bp-for" width="${alto * 1.5}" height="${alto}" viewBox="0 0 45 30" aria-hidden="true">${filas.flatMap((fila, j) => [...fila].map((q, i) => {
    const x = 22.5 + (i - (fila.length - 1) / 2) * 6, y = 15 + (j - (filas.length - 1) / 2) * 7;
    return q === 'o' ? `<circle cx="${x}" cy="${y}" r="2.4"/>` : q === '=' ? `<path d="M${x - 2.6} ${y - 2.5}h5.2v5h-5.2Z" fill="#8f3a26"/>` : q === '#' ? `<path d="M${x - 2.7} ${y - 3.1}h5.4v6.2h-5.4Z"/>` : '';
  })).join('')}</svg>`;
}
