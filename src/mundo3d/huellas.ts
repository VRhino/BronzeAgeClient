// Lo que ocupa en el suelo cada maqueta del mundo 3D (0.175.0, Víctor 2026-11-07): de aquí salen el aro de lo seleccionado («el círculo
// alrededor de la maqueta es demasiado grande, que sea del tamaño de la maqueta»), la zona de clic y el claro sin árboles. El colisionador
// de cliente de 0.175.0 se quitó en 0.177.0 (Víctor: con la marcha parada al borde no se llegaba a la puerta para entrar).
import { RADIO_CERCO } from '../mundo/cercos';
import { radioDelMapa, radioDePlaza as radioReal } from '../mundo/tamanos';
import { MUNDO3D } from './config';

const M = (): number => MUNDO3D.maqueta;
/** Pueblos y aldeas (empalizada, casas, campos). */
const P = (): number => MUNDO3D.maqueta * MUNDO3D.pueblo;
/** Avanzadas (atalaya, fuerte, ciudadela). */
const A = (): number => MUNDO3D.maqueta * MUNDO3D.avanzada;

// Lo que mide cada maqueta tal como se dibuja, a su escala de siempre: de aquí sale cuánto se agranda para llegar al borde real del motor.
/** Una plaza: su muralla (desde el nivel 3) o el borde de sus casas: el caserío (1) y el poblado (2), más recogidos. */
export const dibujadoDePlaza = (radioCiudad: number, nivel: number): number => radioCiudad * M() * (nivel <= 1 ? 0.62 : nivel === 2 ? 0.8 : 1);
/** Un pueblo: su empalizada. */
export const dibujadoDePueblo = (): number => 0.58 * P();
/** Una aldea: hasta donde llegan sus campos. */
export const dibujadoDeAldea = (): number => 1.4 * P();
/** Una avanzada: la cerca de la atalaya; las torres de las esquinas del fuerte; las torres del recinto de la ciudadela. */
export const dibujadoDeAvanzada = (etapa: number): number => (etapa <= 1 ? 0.3 : 0.5) * A();
export const dibujadoDeCampamento = (): number => 0.63 * M() * MUNDO3D.campamento;
export const dibujadoDeBandidos = (): number => 0.48 * M() * MUNDO3D.campamento;
export const dibujadoDeAlijo = (): number => 0.14 * M() * MUNDO3D.alijo;

// Lo que ocupa cada cosa en el mundo: su borde real, el de `TAMANOS_MAPA` del motor (Víctor, 2026-12-07: «el tamaño de las maquetas no va acorde al borde
// real del objeto en el mundo»). Las maquetas se agrandan hasta él, y con él van el aro de lo seleccionado, la zona de clic y el claro sin árboles.
/** Una plaza, por nivel y muralla. */
export const radioDePlaza = (nivel: number, muralla?: boolean): number => radioReal(nivel, !!muralla);
/** Un pueblo, o una aldea por nivel con sus campos. */
export const radioDePueblo = (aldea: boolean, nivel = 1): number => (aldea ? radioDelMapa('aldea', nivel) : radioDelMapa('pueblo'));
/** Una avanzada por etapa (1 atalaya, 2 fuerte, 3 ciudadela). */
export const radioDeAvanzada = (etapa: number): number => radioDelMapa('avanzada', etapa);
/** Una obra: la de un pueblo o una aldea ocupa ya el borde de lo que será (su replanteo); las demás, el andamio. */
export const radioDeObra = (tipo?: string): number => (tipo === 'pueblo' ? radioDePueblo(false) : tipo === 'aldea' ? radioDePueblo(true, 1) : 0.4 * M());
export const radioDeCampamento = (): number => radioDelMapa('campamentoMercenarios');
export const radioDeBandidos = (): number => radioDelMapa('campamentoBandidos');
/** El campamento de un cerco (`mundo/cercos.ts`). */
export const radioDeCerco = (): number => RADIO_CERCO;
export const radioDeAlijo = (): number => radioDelMapa('alijo');
export const radioDeBatalla = (): number => 0.65;

/** Lo que el aro de lo seleccionado deja de holgura alrededor de la maqueta. */
export const HOLGURA_ARO = 0.12;
