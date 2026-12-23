// Las tropas a caballo de dibujo: cada una, con el caballo y el jinete comunes.
import {
  bola, brazo, caballo, cara, CAPA, capa, HI, HOMBRO_I, hombreras, jinete, lanzaJinete, LI, manta, metros, patas, PI, piernaJinete, RO, tracio, tronco,
  type Pieza, type Tropa,
} from './figurasComun';

const companeros = (t: number, n: number): Pieza[] => {
  const CAST = 0x5b3b27, CRIN = 0x24160e, LEOPARDO = 0xe3ab4a, MANCHA = 0x5b3716;
  const manchas = [[-0.95, 0.2], [-0.6, -0.15], [-0.25, 0.25], [0.25, -0.2], [0.6, 0.15], [0.95, -0.25], [-0.75, -0.32], [0.75, 0.3], [0, -0.05]].map(([a, z]) => bola([0.345 * Math.sin(a!), 0.86 + 0.345 * Math.cos(a!), z!], 0.045, MANCHA, 6)).map(metros);
  const hombre = [
    tronco([[9.5, 20, t], [7.6, 26.5, t], [7.7, 29.5, LI], [9, 38, LI], [10.2, 42.5, LI], [7.5, 46.5, PI], [3.8, 48, PI]], n), ...cara(n), ...tracio(n, RO),
    ...piernaJinete(-1, t, n), ...piernaJinete(1, t, n), ...hombreras(t), ...brazo(HOMBRO_I, [13, 36, 4], [8, 34, 12], t, PI, n), ...[capa(32, 46, 10.5, 9, CAPA, n, 1.6), capa(20, 32, 12, 10.5, t, n, 1.6)].map((g) => g.translate(0, -46, 0).rotateX(1.05).translate(0, 46, -1)),
  ].map(jinete);
  return [
    { nombre: 'monta', pivote: [0, 0, 0], con: [...caballo(CAST, CRIN, n, [manta(0.335, 0.86, 0.85, t), manta(0.35, 0.74, 0.45, LEOPARDO)]), ...hombre], sin: manchas },
    lanzaJinete(t, n, HI),
    ...patas(CAST, LI, n),
  ];
};

export const MONTADAS: Record<string, Tropa> = {
  companeros: { tipo: 'montada', piezas: companeros },
};
