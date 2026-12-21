// Las figuras simples de las tropas iniciales en la batalla del navegador (Víctor, 2026-12-14: «proto simple», piezas de three.js y no los
// modelos de Conquest): la túnica del color de quién la lleva y lo que distingue a cada una. Granjeros, sombrero de paja y horca; leñadores,
// piel a los hombros y hacha; mineros, gorro, cinto ancho y pico; milicia, lanza larga sin escudo (y otra figura de rodillas para la fila de
// delante de su línea); honderos, cinta en la cabeza, zurrón y honda. Las medidas, en las del muñeco del mapa (0,136 de alto = 1,8 m).
// Cada pieza es un hijo de la figura, que `Tropel` pinta por instancias; las del arma giran en la mano (`ponerPostura`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ZANCADA } from './soldados';

function caja(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

/** Una barra de grosor `g` de (y0, z0) a (y1, z1) en el plano x: para los tramos del arco recurvo. */
function tramo(x: number, y0: number, z0: number, y1: number, z1: number, g: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(g, Math.hypot(y1 - y0, z1 - z0), g).rotateX(Math.atan2(z1 - z0, y1 - y0)).translate(x, (y0 + y1) / 2, (z0 + z1) / 2);
}

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color });
const MAT = { piel: lambert(0xc89a78), madera: lambert(0x8a6440), hierro: lambert(0x6f6f73), bronce: lambert(0xc08a3e), paja: lambert(0xd9c07a), cuero: lambert(0x5a3c22), pelaje: lambert(0x7a5a3a), lana: lambert(0x3a2e24), piedra: lambert(0x9a948a), mimbre: lambert(0xc29a55), mimbreOscuro: lambert(0x8a6a35), cobre: lambert(0xe0905a), hueso: lambert(0xe6dcc2), buey: lambert(0xb08a5a), crin: lambert(0xa83228), lino: lambert(0xe8e0c8) };
const TUNICAS = new Map<number, THREE.MeshLambertMaterial>();
const tunica = (color: number) => {
  let m = TUNICAS.get(color);
  if (!m) TUNICAS.set(color, (m = lambert(color)));
  return m;
};

/** Dónde lleva el arma: la mano derecha, de pie y de rodillas. Las piezas del arma se hacen con la mano en el origen. */
const MANO = new THREE.Vector3(0.034, 0.06, 0.004), MANO_RODILLA = new THREE.Vector3(0.034, 0.05, 0.01);

const G = {
  cuerpo: caja(0.055, 0.1, 0.045, 0, 0.05, 0),
  cabeza: caja(0.036, 0.036, 0.036, 0, 0.118, 0),
  // de rodillas: la pierna doblada delante, el cuerpo más bajo
  pierna: caja(0.05, 0.026, 0.06, 0, 0.013, 0.012),
  cuerpoRodilla: caja(0.055, 0.062, 0.045, 0, 0.057, -0.006),
  cabezaRodilla: caja(0.036, 0.036, 0.036, 0, 0.106, -0.004),
  sombrero: new THREE.CylinderGeometry(0.006, 0.032, 0.016, 10).translate(0, 0.143, 0),
  piel: caja(0.06, 0.04, 0.05, 0, 0.082, -0.002),
  gorro: caja(0.04, 0.012, 0.04, 0, 0.142, 0),
  cinto: caja(0.06, 0.016, 0.05, 0, 0.042, 0),
  cinta: caja(0.039, 0.008, 0.039, 0, 0.126, 0),
  zurron: caja(0.012, 0.026, 0.024, -0.035, 0.042, 0.004),
  // el arco corto en la mano izquierda, de pie y combado hacia delante (1,45 m), con su cuerda; el carcaj a la espalda con las plumas asomando
  arco: new THREE.TorusGeometry(0.06, 0.005, 4, 12, Math.PI * 0.75).rotateZ(-Math.PI * 0.375).rotateY(-Math.PI / 2).translate(-0.036, 0.062, -0.028),
  arcoCuerda: caja(0.0015, 0.11, 0.0015, -0.036, 0.062, -0.005),
  carcaj: new THREE.CylinderGeometry(0.01, 0.008, 0.075, 8).rotateZ(-0.35).translate(0.01, 0.07, -0.032),
  plumas: caja(0.016, 0.014, 0.012, 0.024, 0.11, -0.032),
  // el arco compuesto: más corto y en M, los brazos hacia atrás y las puntas de asta vueltas hacia delante, con la cuerda tocándolas
  arcoRecurvo: mergeGeometries([1, -1].map((s) => tramo(-0.036, 0.062 + s * 0.008, 0.03, 0.062 + s * 0.044, 0.012, 0.007)).concat(caja(0.008, 0.018, 0.009, -0.036, 0.062, 0.031))),
  arcoPuntas: mergeGeometries([1, -1].map((s) => tramo(-0.036, 0.062 + s * 0.043, 0.012, 0.062 + s * 0.056, 0.026, 0.006))),
  arcoRecurvoCuerda: caja(0.0015, 0.1, 0.0015, -0.036, 0.062, 0.016),
  // las armas, desde la mano
  horcaMango: caja(0.006, 0.16, 0.006, 0, 0.035, 0),
  horcaPuas: caja(0.02, 0.022, 0.004, 0, 0.12, 0),
  hachaMango: caja(0.006, 0.15, 0.006, 0, 0.045, 0),
  hachaHoja: caja(0.004, 0.028, 0.026, 0, 0.105, 0.012),
  picoMango: caja(0.006, 0.15, 0.006, 0, 0.045, 0),
  picoCabeza: caja(0.006, 0.008, 0.06, 0, 0.115, 0),
  // la lanza de la milicia, de 2,5 m (0,19): la más larga, pero sin que el lancero parezca más grande que los demás
  lanzaAsta: caja(0.006, 0.19, 0.006, 0, 0.05, 0),
  lanzaPunta: new THREE.ConeGeometry(0.007, 0.024, 6).translate(0, 0.157, 0),
  // el escudo de mimbre, en el brazo izquierdo y algo adelantado: un tablero alto de mimbre claro con tres tiras de trenzado más oscuro
  mimbre: caja(0.05, 0.078, 0.006, -0.024, 0.062, 0.027),
  mimbreTiras: mergeGeometries([0.04, 0.062, 0.084].map((y) => caja(0.052, 0.006, 0.002, -0.024, y, 0.031))),
  // el casquete de cuero, media esfera sobre la cabeza
  casquete: new THREE.SphereGeometry(0.022, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.134, 0),
  // la espada corta de cobre, de unos 85 cm (0,065) desde la mano, algo gruesa para que se vea de lejos: empuñadura, guarda y hoja en punta
  espadaPuno: caja(0.007, 0.018, 0.007, 0, 0.002, 0),
  espadaGuarda: caja(0.007, 0.005, 0.022, 0, 0.013, 0),
  espadaHoja: new THREE.CylinderGeometry(0.0015, 0.009, 0.065, 4).scale(0.6, 1, 1).translate(0, 0.048, 0),
  // la bandolera de cuero, cruzada del hombro derecho a la cadera izquierda
  bandolera: new THREE.BoxGeometry(0.012, 0.11, 0.05).rotateZ(0.55).translate(0, 0.055, 0),
  // el hacha de guerra de una mano: mango corto y hoja de bronce en media luna, más ancha que la del leñador
  hachaGuerraMango: caja(0.006, 0.11, 0.006, 0, 0.035, 0),
  hachaGuerraHoja: new THREE.CylinderGeometry(0.022, 0.022, 0.004, 10, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).translate(0, 0.075, 0.003),
  // la rodela de cuero en el brazo izquierdo, con su bollón de bronce
  rodela: new THREE.CylinderGeometry(0.025, 0.025, 0.005, 12).rotateX(Math.PI / 2).translate(-0.03, 0.055, 0.027),
  rodelaBollon: new THREE.SphereGeometry(0.006, 6, 4).translate(-0.03, 0.055, 0.03),
  // el casco cónico de bronce y el escudo redondo grande de bronce, en el brazo izquierdo
  cascoConico: new THREE.ConeGeometry(0.025, 0.032, 8).translate(0, 0.148, 0),
  // la corona de plumas de los filisteos: una fila de plumas tiesas todo alrededor de la cabeza, sobre una cinta
  coronaPlumas: mergeGeometries(Array.from({ length: 10 }, (_, i) => {
    const g = (i / 10) * Math.PI * 2;
    return caja(0.006, 0.034, 0.003, 0, 0.017, 0).rotateX(0.18).rotateY(g).translate(Math.sin(g) * 0.017, 0.134, Math.cos(g) * 0.017);
  })),
  // la espada larga de hierro (de las de hoja recta y punta, larga para la época)
  espadaLarga: new THREE.CylinderGeometry(0.0015, 0.008, 0.095, 4).scale(0.6, 1, 1).translate(0, 0.063, 0),
  // los cuernos de los shardana: dos medias lunas que salen de los lados del casco hacia fuera y arriba, y la bola en lo alto del casco
  cuernos: (() => {
    const cuerno = new THREE.TorusGeometry(0.022, 0.0045, 4, 8, Math.PI / 2).rotateZ(Math.PI / 2).translate(0.04, 0.13, 0);
    return mergeGeometries([cuerno, cuerno.clone().rotateY(Math.PI)]);
  })(),
  bolaCasco: new THREE.SphereGeometry(0.006, 6, 4).translate(0, 0.158, 0),
  escudoRedondo: new THREE.CylinderGeometry(0.034, 0.034, 0.005, 14).rotateX(Math.PI / 2).translate(-0.028, 0.055, 0.028),
  // el escudo micénico en ocho, de piel de toro (Víctor, 2026-12-20, para los hequetai): dos círculos, el de abajo algo mayor, con la cintura
  // estrecha, delante del brazo izquierdo
  escudoOcho: mergeGeometries([[0.026, 0.088], [0.03, 0.04]].map(([r, y]) => new THREE.CylinderGeometry(r!, r!, 0.006, 14).rotateX(Math.PI / 2).translate(-0.03, y!, 0.036))),
  // los lanceros pesados micénicos: el escudo de torre de piel de buey, que tapa del hombro a la rodilla, y el casco alto de colmillos
  escudoTorre: caja(0.058, 0.11, 0.008, -0.026, 0.062, 0.03),
  cascoColmillos: new THREE.ConeGeometry(0.023, 0.042, 8).translate(0, 0.152, 0),
  // los hacheros armados: la coraza de bronce sobre la túnica y el hacha doble (labrys) de mango largo, sus dos hojas abiertas en mariposa
  coraza: caja(0.059, 0.05, 0.049, 0, 0.072, 0),
  // la panoplia de los hequetai (la de Dendra): el cuello alto de bronce y las hombreras anchas, y el casco con la cresta de crin
  cuelloAlto: new THREE.CylinderGeometry(0.02, 0.026, 0.016, 10).translate(0, 0.104, 0),
  hombreras: mergeGeometries([-1, 1].map((x) => caja(0.022, 0.012, 0.054, x * 0.036, 0.098, 0))),
  cresta: caja(0.006, 0.022, 0.044, 0, 0.162, -0.004),
  labrysMango: caja(0.006, 0.17, 0.006, 0, 0.05, 0),
  labrysHojas: new THREE.ExtrudeGeometry(new THREE.Shape([[0, -0.005], [0.028, -0.024], [0.028, 0.024], [0, 0.005], [-0.028, 0.024], [-0.028, -0.024]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.004, bevelEnabled: false })
    .translate(0, 0, -0.002).rotateY(Math.PI / 2).translate(0, 0.12, 0),
  // la jabalina, de 1,8 m (0,136) desde la mano, con su punta de bronce, y el haz de tres a la espalda
  jabalinaAsta: caja(0.005, 0.136, 0.005, 0, 0.048, 0),
  jabalinaPunta: new THREE.ConeGeometry(0.0055, 0.018, 5).translate(0, 0.125, 0),
  hazJabalinas: [-0.25, 0, 0.25].map((g) => caja(0.004, 0.13, 0.004, 0, 0, 0).rotateZ(0.5 + g * 0.3).translate(-0.004 + g * 0.02, 0.075, -0.028)),
  // la pelta de los peltastas: el escudo ligero en media luna, los cuernos arriba (un círculo con un bocado de otro), en el brazo izquierdo
  pelta: (() => {
    const R = 0.028, r = 0.017, c = 0.021, y = (R * R - r * r + c * c) / (2 * c), x = Math.sqrt(R * R - y * y), a = Math.atan2(y, x), b = Math.atan2(y - c, x);
    const s = new THREE.Shape(), n = 16;
    for (let i = 0; i <= n; i++) {
      const t = a - (i / n) * (Math.PI + 2 * a);
      s[i ? 'lineTo' : 'moveTo'](R * Math.cos(t), R * Math.sin(t));
    }
    for (let i = 0; i <= n; i++) {
      const t = Math.PI - b + (i / n) * (Math.PI + 2 * b);
      s.lineTo(r * Math.cos(t), c + r * Math.sin(t));
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false }).translate(-0.03, 0.05, 0.026);
  })(),
  // el gorro tracio de piel de zorro, alto y con la punta vencida hacia delante
  gorroTracio: new THREE.ConeGeometry(0.021, 0.042, 8).rotateX(0.45).translate(0, 0.148, 0.007),
  // el aspis de los hoplitas: el escudo redondo grande de bronce, mayor que el redondo, con su reborde
  aspis: new THREE.CylinderGeometry(0.042, 0.042, 0.006, 16).rotateX(Math.PI / 2).translate(-0.028, 0.058, 0.03),
  // el casco corintio de bronce, que tapa la cara (algo mayor que la cabeza), con la cresta de crin de delante atrás; la de los espartiatas, de lado
  corintio: caja(0.04, 0.04, 0.04, 0, 0.12, 0),
  crestaCorintio: caja(0.006, 0.02, 0.046, 0, 0.15, -0.002),
  crestaLado: caja(0.05, 0.02, 0.006, 0, 0.15, 0),
  // la capa roja de los espartiatas, a la espalda
  capa: caja(0.058, 0.09, 0.006, 0, 0.058, -0.026),
  // la sarisa de los falangitas, de unos 5,5 m (0,3): la más larga, apuntando arriba en reposo
  sarisaAsta: caja(0.005, 0.3, 0.005, 0, 0.09, 0),
  sarisaPunta: new THREE.ConeGeometry(0.006, 0.022, 6).translate(0, 0.25, 0),
  // la lambda (Λ) de los espartiatas en la cara del aspis, como en su bandera (Víctor, 2026-12-20): dos trazos que se juntan arriba
  lambdaIzq: new THREE.BoxGeometry(0.006, 0.05, 0.002).rotateZ(-0.27).translate(-0.035, 0.056, 0.0335),
  lambdaDer: new THREE.BoxGeometry(0.006, 0.05, 0.002).rotateZ(0.27).translate(-0.021, 0.056, 0.0335),
  // el escudo macedonio de los falangitas: redondo, de bronce, más pequeño que el aspis, colgado del cuello delante del pecho (las dos manos van
  // a la sarisa), con la estrella en el centro
  escudoMacedonio: new THREE.CylinderGeometry(0.032, 0.032, 0.005, 16).rotateX(Math.PI / 2).translate(-0.012, 0.064, 0.03),
  estrella: new THREE.CylinderGeometry(0.009, 0.009, 0.002, 8).rotateX(Math.PI / 2).translate(-0.012, 0.064, 0.0335),
  // la tiara persa de tela, alta y blanda; el gorro escita de fieltro, en punta derecha
  tiara: caja(0.04, 0.026, 0.04, 0, 0.145, 0),
  gorroEscita: new THREE.ConeGeometry(0.021, 0.05, 8).translate(0, 0.155, 0),
  hondaCuerda: caja(0.002, 0.05, 0.002, 0, -0.025, 0),
  hondaPiedra: caja(0.008, 0.008, 0.008, 0, -0.052, 0),
};

type Parte = [THREE.BufferGeometry, THREE.Material, 'pie' | 'rodilla' | 'arma' | 'armaRodilla' | 'cuerpo' | 'haz'];

/** Las piezas de cada tropa (sin el cuerpo y la cabeza, que llevan todas). Todas del mismo tamaño: sombreros y pieles poco más anchos
 * que la cabeza y el cuerpo, y las herramientas acaban a la misma altura, algo por encima de la cabeza; solo la lanza sube un poco más. */
const PIEZAS: Record<string, (color: THREE.Material) => Parte[]> = {
  granjeros: () => [[G.sombrero, MAT.paja, 'cuerpo'], [G.horcaMango, MAT.madera, 'arma'], [G.horcaPuas, MAT.hierro, 'arma']],
  lenadores: () => [[G.piel, MAT.pelaje, 'cuerpo'], [G.hachaMango, MAT.madera, 'arma'], [G.hachaHoja, MAT.hierro, 'arma']],
  mineros: () => [[G.gorro, MAT.lana, 'cuerpo'], [G.cinto, MAT.cuero, 'cuerpo'], [G.picoMango, MAT.madera, 'arma'], [G.picoCabeza, MAT.hierro, 'arma']],
  milicia_lanceros: (t) => [
    [G.pierna, t, 'rodilla'], [G.cuerpoRodilla, t, 'rodilla'], [G.cabezaRodilla, MAT.piel, 'rodilla'],
    [G.lanzaAsta, MAT.madera, 'arma'], [G.lanzaPunta, MAT.bronce, 'arma'], [G.lanzaAsta, MAT.madera, 'armaRodilla'], [G.lanzaPunta, MAT.bronce, 'armaRodilla'],
  ],
  // los lanceros con escudo de mimbre (Víctor, 2026-12-20, la primera de las que no tenían figura): la lanza de la milicia y el escudo de mimbre
  lanceros_mimbre: () => [[G.mimbre, MAT.mimbre, 'cuerpo'], [G.mimbreTiras, MAT.mimbreOscuro, 'cuerpo'], [G.lanzaAsta, MAT.madera, 'arma'], [G.lanzaPunta, MAT.bronce, 'arma']],
  // los espadachines de espada corta de cobre: casquete y cinto de cuero, la espada en la mano derecha, sin escudo
  espadachines_cobre: () => [[G.casquete, MAT.cuero, 'cuerpo'], [G.cinto, MAT.cuero, 'cuerpo'], [G.espadaPuno, MAT.cuero, 'arma'], [G.espadaGuarda, MAT.cobre, 'arma'], [G.espadaHoja, MAT.cobre, 'arma']],
  // los hacheros ligeros: la cabeza descubierta con una cinta de cuero, bandolera, rodela y el hacha de guerra de bronce; sin armadura
  hacheros_ligeros: () => [[G.cinta, MAT.cuero, 'cuerpo'], [G.bandolera, MAT.cuero, 'cuerpo'], [G.rodela, MAT.cuero, 'cuerpo'], [G.rodelaBollon, MAT.bronce, 'cuerpo'], [G.hachaGuerraMango, MAT.madera, 'arma'], [G.hachaGuerraHoja, MAT.bronce, 'arma']],
  // los espadachines de bronce: casco cónico y escudo redondo grande, los dos de bronce, y la espada de bronce
  // los guerreros filisteos (Peleset): la corona de plumas, el escudo redondo de madera con bollón y la espada larga de hierro
  guerreros_filisteos: () => [[G.coronaPlumas, MAT.hueso, 'cuerpo'], [G.cinta, MAT.bronce, 'cuerpo'], [G.escudoRedondo, MAT.madera, 'cuerpo'], [G.rodelaBollon, MAT.bronce, 'cuerpo'], [G.espadaPuno, MAT.cuero, 'arma'], [G.espadaGuarda, MAT.hierro, 'arma'], [G.espadaLarga, MAT.hierro, 'arma']],
  // los shardana: el casco de bronce con dos cuernos grandes y la bola en lo alto, el escudo redondo de cuero con bollón y la espada larga de bronce
  shardana: () => [[G.casquete, MAT.bronce, 'cuerpo'], [G.cuernos, MAT.hueso, 'cuerpo'], [G.bolaCasco, MAT.bronce, 'cuerpo'], [G.escudoRedondo, MAT.cuero, 'cuerpo'], [G.rodelaBollon, MAT.bronce, 'cuerpo'], [G.espadaPuno, MAT.cuero, 'arma'], [G.espadaGuarda, MAT.bronce, 'arma'], [G.espadaLarga, MAT.bronce, 'arma']],
  // los hequetai: la panoplia de bronce con el cuello alto y las hombreras anchas, el casco con la cresta roja de crin, la espada larga y el
  // escudo en ocho de piel de toro
  hequetai: () => [[G.escudoOcho, MAT.buey, 'cuerpo'], [G.coraza, MAT.bronce, 'cuerpo'], [G.cuelloAlto, MAT.bronce, 'cuerpo'], [G.hombreras, MAT.bronce, 'cuerpo'], [G.casquete, MAT.bronce, 'cuerpo'], [G.cresta, MAT.crin, 'cuerpo'], [G.espadaPuno, MAT.cuero, 'arma'], [G.espadaGuarda, MAT.bronce, 'arma'], [G.espadaLarga, MAT.bronce, 'arma']],
  espadachines_bronce: () => [[G.cascoConico, MAT.bronce, 'cuerpo'], [G.escudoRedondo, MAT.bronce, 'cuerpo'], [G.espadaPuno, MAT.cuero, 'arma'], [G.espadaGuarda, MAT.bronce, 'arma'], [G.espadaHoja, MAT.bronce, 'arma']],
  // los lanceros pesados micénicos: escudo de torre, casco alto de colmillos de jabalí (blanco hueso) y la lanza larga
  lanceros_pesados: () => [[G.escudoTorre, MAT.buey, 'cuerpo'], [G.cascoColmillos, MAT.hueso, 'cuerpo'], [G.lanzaAsta, MAT.madera, 'arma'], [G.lanzaPunta, MAT.bronce, 'arma']],
  // los hacheros armados: casco redondo y coraza de bronce, y el hacha doble de bronce a dos manos
  hacheros_armados: () => [[G.casquete, MAT.bronce, 'cuerpo'], [G.coraza, MAT.bronce, 'cuerpo'], [G.labrysMango, MAT.madera, 'arma'], [G.labrysHojas, MAT.bronce, 'arma']],
  // los escaramuzadores con jabalina: el haz de jabalinas a la espalda (cada una aparte, `haz`: se van gastando) y una en la mano; sin escudo ni armadura
  escaramuzadores_jabalina: () => [...G.hazJabalinas.map((h): Parte => [h, MAT.madera, 'haz']), [G.jabalinaAsta, MAT.madera, 'arma'], [G.jabalinaPunta, MAT.bronce, 'arma']],
  // los peltastas tracios (Víctor, 2026-12-20): la pelta de mimbre, el gorro de piel de zorro y las jabalinas, en la mano y en el haz
  peltastas: () => [[G.pelta, MAT.mimbre, 'cuerpo'], [G.gorroTracio, MAT.pelaje, 'cuerpo'], ...G.hazJabalinas.map((h): Parte => [h, MAT.madera, 'haz']), [G.jabalinaAsta, MAT.madera, 'arma'], [G.jabalinaPunta, MAT.bronce, 'arma']],
  // los peltastas de Ifícrates: la pelta de bronce, el casco cónico (pilos) y la coraza de lino
  peltastas_ificrates: () => [[G.pelta, MAT.bronce, 'cuerpo'], [G.cascoConico, MAT.bronce, 'cuerpo'], [G.coraza, MAT.lino, 'cuerpo'], ...G.hazJabalinas.map((h): Parte => [h, MAT.madera, 'haz']), [G.jabalinaAsta, MAT.madera, 'arma'], [G.jabalinaPunta, MAT.bronce, 'arma']],
  // los agrianos, montañeses peonios: la piel a los hombros y la cinta, sin escudo ni armadura, y las jabalinas
  agrianos: () => [[G.piel, MAT.pelaje, 'cuerpo'], [G.cinta, MAT.cuero, 'cuerpo'], ...G.hazJabalinas.map((h): Parte => [h, MAT.madera, 'haz']), [G.jabalinaAsta, MAT.madera, 'arma'], [G.jabalinaPunta, MAT.bronce, 'arma']],
  // los hoplitas ciudadanos (Víctor, 2026-12-20): el casco corintio con su cresta, el aspis de bronce y la lanza
  hoplitas_ciudadanos: () => [[G.aspis, MAT.bronce, 'cuerpo'], [G.corintio, MAT.bronce, 'cuerpo'], [G.crestaCorintio, MAT.crin, 'cuerpo'], [G.lanzaAsta, MAT.madera, 'arma'], [G.lanzaPunta, MAT.bronce, 'arma']],
  // los epilektoi, hoplitas escogidos: como los hoplitas, y la coraza de bronce
  epilektoi: () => [[G.aspis, MAT.bronce, 'cuerpo'], [G.corintio, MAT.bronce, 'cuerpo'], [G.crestaCorintio, MAT.crin, 'cuerpo'], [G.coraza, MAT.bronce, 'cuerpo'], [G.lanzaAsta, MAT.madera, 'arma'], [G.lanzaPunta, MAT.bronce, 'arma']],
  // los espartiatas: el corintio con la cresta de lado, la capa roja y el aspis con la lambda
  espartiatas: () => [[G.aspis, MAT.bronce, 'cuerpo'], [G.lambdaIzq, MAT.crin, 'cuerpo'], [G.lambdaDer, MAT.crin, 'cuerpo'], [G.corintio, MAT.bronce, 'cuerpo'], [G.crestaLado, MAT.crin, 'cuerpo'], [G.capa, MAT.crin, 'cuerpo'], [G.lanzaAsta, MAT.madera, 'arma'], [G.lanzaPunta, MAT.bronce, 'arma']],
  // los hipaspistas macedonios: el casco tracio de bronce, la coraza de lino, el aspis y la lanza
  hipaspistas: () => [[G.aspis, MAT.bronce, 'cuerpo'], [G.gorroTracio, MAT.bronce, 'cuerpo'], [G.coraza, MAT.lino, 'cuerpo'], [G.lanzaAsta, MAT.madera, 'arma'], [G.lanzaPunta, MAT.bronce, 'arma']],
  // los falangitas (Víctor, 2026-12-20, mejorada): la sarisa a dos manos, el escudo macedonio colgado delante del pecho con su estrella, el
  // casco tracio de bronce y la coraza de lino
  falangitas: () => [[G.escudoMacedonio, MAT.bronce, 'cuerpo'], [G.estrella, MAT.hueso, 'cuerpo'], [G.gorroTracio, MAT.bronce, 'cuerpo'], [G.coraza, MAT.lino, 'cuerpo'], [G.sarisaAsta, MAT.madera, 'arma'], [G.sarisaPunta, MAT.hierro, 'arma']],
  // los inmortales persas: la tiara de tela, el escudo de mimbre y el arco con su carcaj
  inmortales: () => [[G.tiara, MAT.lino, 'cuerpo'], [G.mimbre, MAT.mimbre, 'cuerpo'], [G.mimbreTiras, MAT.mimbreOscuro, 'cuerpo'], [G.arco, MAT.madera, 'cuerpo'], [G.arcoCuerda, MAT.hueso, 'cuerpo'], [G.carcaj, MAT.cuero, 'cuerpo'], [G.plumas, MAT.hueso, 'cuerpo']],
  // los arqueros escitas: el gorro de fieltro en punta, el arco en M y el carcaj (gorito)
  arqueros_escitas: () => [[G.gorroEscita, MAT.cuero, 'cuerpo'], [G.arcoRecurvo, MAT.cuero, 'cuerpo'], [G.arcoPuntas, MAT.hueso, 'cuerpo'], [G.arcoRecurvoCuerda, MAT.hueso, 'cuerpo'], [G.carcaj, MAT.cuero, 'cuerpo'], [G.plumas, MAT.hueso, 'cuerpo']],
  // los honderos rodios: como los honderos, con el casquete y la bandolera de cuero
  honderos_rodios: () => [[G.casquete, MAT.cuero, 'cuerpo'], [G.bandolera, MAT.cuero, 'cuerpo'], [G.zurron, MAT.cuero, 'cuerpo'], [G.hondaCuerda, MAT.cuero, 'arma'], [G.hondaPiedra, MAT.piedra, 'arma']],
  // los arqueros de arco compuesto: el arco en M de dos colores (brazos oscuros, puntas claras), el casco de bronce y el coselete de cuero
  arqueros_compuesto: () => [[G.arcoRecurvo, MAT.cuero, 'cuerpo'], [G.arcoPuntas, MAT.hueso, 'cuerpo'], [G.arcoRecurvoCuerda, MAT.hueso, 'cuerpo'], [G.carcaj, MAT.cuero, 'cuerpo'], [G.plumas, MAT.hueso, 'cuerpo'], [G.casquete, MAT.bronce, 'cuerpo'], [G.coraza, MAT.cuero, 'cuerpo']],
  // los arqueros: el arco corto en la izquierda y el carcaj a la espalda; sin escudo ni armadura
  arqueros: () => [[G.arco, MAT.madera, 'cuerpo'], [G.arcoCuerda, MAT.hueso, 'cuerpo'], [G.carcaj, MAT.cuero, 'cuerpo'], [G.plumas, MAT.hueso, 'cuerpo']],
  honderos: (t) => [[G.cinta, t, 'cuerpo'], [G.zurron, MAT.cuero, 'cuerpo'], [G.hondaCuerda, MAT.cuero, 'arma'], [G.hondaPiedra, MAT.piedra, 'arma']],
};

/** La figura de la tropa `tropaId` con la túnica `color`; `null` si no es una de las iniciales (va el muñeco de siempre). */
export function figuraDeTropa(tropaId: string, color: number): THREE.Group | null {
  if (CABALLERIA[tropaId]) return figuraMontada(tropaId, color);
  if (tropaId === CARRO) return figuraCarro(color);
  const piezas = PIEZAS[tropaId];
  if (!piezas) return null;
  const t = tunica(color), g = new THREE.Group();
  const partes: Parte[] = [[G.cuerpo, t, 'pie'], [G.cabeza, MAT.piel, 'pie'], ...piezas(t)];
  for (const [geo, mat, papel] of partes) {
    const m = new THREE.Mesh(geo, mat);
    m.name = papel;
    if (papel === 'arma') m.position.copy(MANO);
    if (papel === 'armaRodilla') m.position.copy(MANO_RODILLA);
    // las de rodillas, apagadas hasta que se arrodilla
    m.visible = papel !== 'rodilla' && papel !== 'armaRodilla';
    m.updateMatrix();
    g.add(m);
  }
  ponerPostura(g, tropaId, false, 0);
  return g;
}

/** Las jabalinas de un hombre de las de jabalinas como habilidad: las que le quedan (con la de la mano) y si tiene una en la mano (no vuela la suya). */
export interface Jabalinas { quedan: number; enMano: boolean }

/** El tamaño de cada figura frente a la milicia (Víctor, 2026-12-14: la milicia tiene el tamaño bueno; las levas, con sombrero, piel o
 * gorro y juntas, se veían más grandes). */
export const escalaDeTropa = (tropaId: string): number => (tropaId === 'granjeros' || tropaId === 'lenadores' || tropaId === 'mineros' ? 0.85 : 1);

/** Cómo lleva el arma cada tropa: inclinada hacia delante (rad, sobre el eje x) en reposo y cuánto se mueve al golpear. */
const ARMA: Record<string, { reposo: number; golpe: number }> = {
  granjeros: { reposo: 0.35, golpe: 0.9 },
  lenadores: { reposo: 0.2, golpe: 1.6 },
  mineros: { reposo: 0.2, golpe: 1.6 },
  milicia_lanceros: { reposo: 0.15, golpe: 0.5 },
  lanceros_mimbre: { reposo: 0.15, golpe: 0.5 },
  espadachines_cobre: { reposo: -0.1, golpe: 1.5 },
  hacheros_ligeros: { reposo: 0.2, golpe: 1.6 },
  espadachines_bronce: { reposo: -0.1, golpe: 1.5 },
  guerreros_filisteos: { reposo: -0.1, golpe: 1.5 },
  shardana: { reposo: -0.1, golpe: 1.5 },
  hequetai: { reposo: -0.1, golpe: 1.5 },
  lanceros_pesados: { reposo: 0.15, golpe: 0.5 },
  hacheros_armados: { reposo: 0.1, golpe: 1.7 },
  escaramuzadores_jabalina: { reposo: 0.1, golpe: 1 },
  peltastas: { reposo: 0.1, golpe: 1 },
  peltastas_ificrates: { reposo: 0.1, golpe: 1 },
  agrianos: { reposo: 0.1, golpe: 1 },
  honderos: { reposo: 0, golpe: 0 },
  honderos_rodios: { reposo: 0, golpe: 0 },
  hoplitas_ciudadanos: { reposo: 0.15, golpe: 0.5 },
  epilektoi: { reposo: 0.15, golpe: 0.5 },
  espartiatas: { reposo: 0.15, golpe: 0.5 },
  hipaspistas: { reposo: 0.15, golpe: 0.5 },
  falangitas: { reposo: 0.05, golpe: 0.4 },
};

/** Las de lanza: al luchar, la bajan al frente. */
const DE_LANZA = new Set(['milicia_lanceros', 'lanceros_mimbre', 'lanceros_pesados', 'hoplitas_ciudadanos', 'epilektoi', 'espartiatas', 'hipaspistas', 'falangitas']);

/** Las de jabalina: al tirar, la blanden sobre el hombro, de punta al frente, en vez de voltear la honda. */
const DE_JABALINA = new Set(['escaramuzadores_jabalina', 'peltastas', 'peltastas_ificrates', 'agrianos']);

/** La mano del hondero al voltear la honda: por encima de la cabeza; la del de jabalina, a la altura del hombro y algo atrás. */
const MANO_VOLTEO = new THREE.Vector3(0.034, 0.15, 0.004);
const MANO_JABALINA = new THREE.Vector3(0.034, 0.1, -0.03);
/** La sarisa formada: tendida, casi horizontal, en las dos primeras filas; alzada e inclinada hacia delante en las de atrás (rad). */
const SARISA_TENDIDA = 1.45, SARISA_ALZADA = 0.6;
/** En el cuadro (6 filas) las 4 primeras la tienden, escalonada: cada fila de atrás, desde sus manos, más larga (`largo`, × por fila: lo
 * que mide una fila, 1 m, sobre lo que llega la sarisa), algo más alta (y) y algo más alzada (rad), para que sus puntas salgan por delante de
 * la primera fila y pasen por encima de los de delante (Víctor, 2026-12-20: adelantada en la mano, los de detrás parecían sin sarisa); las de detrás, alzada, cada fila un poco
 * más derecha (`alzaAtras`, rad por fila), el abanico que sube (Víctor, 2026-12-20). */
const ESCALON = { largo: 0.35, y: 0.004, alza: 0.03, alzaAtras: 0.4 };
/** Las piezas del escudo (y lo que lleva pintado o encima), que en el muro se mueven juntas. */
const PIEZAS_ESCUDO = new Set<THREE.BufferGeometry>([G.aspis, G.lambdaIzq, G.lambdaDer, G.escudoRedondo, G.rodelaBollon, G.escudoOcho, G.escudoTorre, G.mimbre, G.mimbreTiras]);
/** El muro de escudos formado (Víctor, 2026-12-21): la 1.ª fila adelanta el escudo (`adelanta`) y lo corre hacia el vecino de la izquierda
 * (`abre`), solapándolo; las de detrás lo suben (`sube`) y lo pegan a la espalda del de delante (`pega`); y las de lanza de las 2 primeras
 * filas la tienden al frente por encima de los escudos (`lanza`, rad; la mano, `alto` más arriba). */
const MURO = { adelanta: 0.012, abre: -0.008, sube: 0.02, pega: 0.008, lanza: 1.35, alto: 0.012, empujon: 0.03 };

/** De pie o de rodillas (la milicia), y el golpe: `golpe` de 0 a 1 (0, quieto con el arma en su sitio). La lanza de pie, al luchar, baja
 * hacia delante; la de rodillas va casi tendida al frente. `volteo`: el hondero que dispara, la honda girando sobre la cabeza en ese ángulo
 * (rad), o el de jabalina que la blande (`DE_JABALINA`); `null`, colgando. `erizo`: la fila del falangita si la falange está formada (quieta o
 * luchando), para tender o alzar la sarisa; `null`, la lleva derecha. `cuadro`: la falange está en cuadro, y la tienden sus 4 primeras filas, escalonada, y las de detrás la alzan en abanico. `muro`: la fila del hombre si su escuadra está formada en muro de escudos (quieta o luchando); `null`, como siempre; `empujon`, de 1 a 0, el escudo de la 1.ª fila adelantado de golpe (¡Empujad!). `paso`: la fase y la velocidad del soldado, para el aire de un caballo. Pone al día las matrices de las piezas que cambian. */
export function ponerPostura(g: THREE.Group, tropaId: string, rodilla: boolean, golpe: number, volteo: number | null = null, paso: { fase: number; velocidad: number } = { fase: 0, velocidad: 0 }, jabalinas: Jabalinas | null = null, erizo: number | null = null, cuadro = false, muro: number | null = null, empujon = 0): void {
  if (CABALLERIA[tropaId] || tropaId === CARRO) return ponerPosturaMontada(g, golpe, paso.fase, paso.velocidad, tropaId !== CARRO);
  const a = ARMA[tropaId] ?? { reposo: 0, golpe: 0 };
  let haz = 0;
  for (const o of g.children) {
    // las de jabalinas como habilidad: en el haz, las que quedan sin contar la de la mano; la de la mano, si le quedan y no está volando
    if (o.name === 'haz') o.visible = !jabalinas || haz++ < jabalinas.quedan - 1;
    else if (o.name === 'arma' && jabalinas && !jabalinas.enMano) o.visible = false;
    else if (o.name === 'pie') o.visible = !rodilla;
    else if (o.name === 'rodilla') o.visible = rodilla;
    else if (o.name === 'cuerpo' && PIEZAS_ESCUDO.has((o as THREE.Mesh).geometry)) {
      o.position.set(muro === 0 ? MURO.abre : 0, muro !== null && muro > 0 ? MURO.sube : 0, muro === 0 ? MURO.adelanta + MURO.empujon * empujon : muro !== null ? MURO.pega : 0);
      o.updateMatrix();
    } else if (o.name === 'arma') {
      o.visible = !rodilla;
      o.scale.set(1, 1, 1);
      // la sarisa formada (`erizo`, la fila del hombre): las dos primeras filas la tienden al frente, empujando poco, y las de atrás la llevan
      // alzada e inclinada hacia delante: el erizo de la falange; en cuadro, las 4 primeras tendida y escalonada y las de detrás, en abanico (`ESCALON`)
      if (tropaId === 'falangitas' && erizo !== null) {
        const k = cuadro && erizo < 4 ? erizo : 0;
        o.position.set(MANO.x, MANO.y + ESCALON.y * k, MANO.z);
        o.scale.set(1, 1 + ESCALON.largo * k, 1);
        const alzada = cuadro ? Math.max(SARISA_ALZADA, SARISA_ALZADA + ESCALON.alzaAtras * (5 - erizo)) : SARISA_ALZADA;
        o.rotation.set(erizo < (cuadro ? 4 : 2) ? SARISA_TENDIDA - ESCALON.alza * k + 0.04 * golpe : alzada, 0, 0, 'XYZ');
        o.updateMatrix();
        continue;
      }
      if (volteo !== null && DE_JABALINA.has(tropaId)) {
        // casi tendida y algo alzada, adelante y atrás como quien toma impulso
        o.position.copy(MANO_JABALINA);
        o.rotation.set(Math.PI / 2 - 0.35 + 0.25 * Math.sin(volteo / 3), 0, 0, 'XYZ');
        o.updateMatrix();
        continue;
      }
      if (volteo !== null) {
        // la cuerda casi tendida, dando vueltas alrededor de la vertical de la mano alzada
        o.position.copy(MANO_VOLTEO);
        o.rotation.set(Math.PI / 2 + 0.25, volteo, 0, 'YXZ');
        o.updateMatrix();
        continue;
      }
      if (muro !== null && muro < 2 && DE_LANZA.has(tropaId)) {
        o.position.set(MANO.x, MANO.y + MURO.alto, MANO.z);
        o.rotation.set(MURO.lanza + 0.1 * golpe, 0, 0, 'XYZ');
        o.updateMatrix();
        continue;
      }
      o.position.copy(MANO);
      // la lanza de pie, luchando, se baja al frente; las herramientas, un golpe de arriba abajo (de una vez: cada cambio de giro rehace el cuaternión)
      o.rotation.set(DE_LANZA.has(tropaId) ? a.reposo + (golpe > 0 ? 0.9 + a.golpe * golpe : 0) : a.reposo + a.golpe * golpe, 0, 0, 'XYZ');
      o.updateMatrix();
    } else if (o.name === 'armaRodilla') {
      o.visible = rodilla;
      // apagada, no se mueve
      if (!rodilla) continue;
      o.rotation.x = 1.35 + 0.15 * golpe;
      o.updateMatrix();
    }
  }
}

// ---- La caballería: un jinete sobre su caballo, con las mismas piezas simples que la infantería ----

/** De metros a las medidas de la figura (0,136 = 1,8 m): el caballo se dibuja en metros para que mida lo que el servidor le da. */
const M = 0.136 / 1.8;
/** El cuerpo del caballo: 1,6 m de largo, el diámetro del radio de un montado en el servidor (`RADIO_MONTADO` 0,8 m, hombres.ts). */
export const LARGO_CABALLO_M = 1.6;
const LOMO = 1.15 * M; // la altura del lomo, donde se sienta el jinete
const PATA = 0.7 * M; // el largo de cada pata, de la cadera al suelo

/** Cada caballería se distingue por el pelaje del caballo y lo que lleva el jinete; la base es la misma (se suman las demás montadas aquí). */
const CABALLERIA: Record<string, { pelaje: THREE.Material; señas?: () => [THREE.BufferGeometry, THREE.Material][]; arma?: () => [THREE.BufferGeometry, THREE.Material][] }> = {
  exploradores_caballo: { pelaje: lambert(0x7a4a2a) },
  // los jinetes asirios: caballo negro con la gualdrapa roja a los costados y el casco cónico de bronce
  jinetes_asirios: { pelaje: lambert(0x2a2622), señas: () => [[GM.gualdrapa, MAT.crin], [GM.cascoConico, MAT.bronce]] },
  // los jinetes escitas: caballo bayo claro, el gorro alto y puntiagudo de fieltro rojo, el gorito (la funda del arco) a la cadera y el arco
  // compuesto en la mano en vez de la lanza: tiran a caballo
  jinetes_escitas: {
    pelaje: lambert(0xc9b48a),
    señas: () => [[GM.gorroPicudo, MAT.crin], [GM.gorito, MAT.cuero]],
    arma: () => [[GM.arcoJinete, MAT.cuero], [GM.arcoJinetePuntas, MAT.hueso]],
  },
  // los pródromos (exploradores macedonios): caballo gris, el pétaso (el sombrero griego de ala ancha) de paja y la lanza larga, la sarisa
  // de caballería, que asoma muy por delante
  prodromos: {
    pelaje: lambert(0x8e8c86),
    señas: () => [[GM.petaso, MAT.paja]],
    arma: () => [[GM.astaLarga, MAT.madera], [GM.puntaLarga, MAT.hierro]],
  },
  // la caballería asiria (la pesada, no los jinetes): el caballo acorazado con la barda de bronce hasta las rodillas, y el jinete con coraza y
  // casco cónico de hierro
  caballeria_asiria: {
    pelaje: lambert(0x4a3020),
    señas: () => [[GM.barda, MAT.bronce], [GM.coraza, MAT.hierro], [GM.cascoConico, MAT.hierro]],
  },
  // la caballería tesalia: caballo blanco (los de Tesalia, los más afamados), la capa púrpura al viento y el casco beocio de bronce, de ala
  // ancha y caída
  caballeria_tesalia: {
    pelaje: lambert(0xdcd6c8),
    señas: () => [[GM.capa, PURPURA], [GM.cascoBeocio, MAT.bronce]],
  },
  // la caballería noble persa, pesada (Víctor, 2026-12-20: «¿no era pesada?»): caballo alazán bajo una barda de tela acolchada azul oscuro y
  // un petral de bronce grande al pecho, y el jinete con la coraza de escamas de bronce y la tiara (el capuchón blanco que envuelve la cabeza)
  caballeria_noble_persa: {
    pelaje: lambert(0x8a3a1a),
    señas: () => [[GM.barda, ACOLCHADO], [GM.petral, MAT.bronce], [GM.coraza, MAT.bronce], [GM.tiara, BLANCO]],
  },
  // los compañeros (la caballería de Alejandro): caballo castaño oscuro con la piel de leopardo de silla, el jinete con la coraza blanca de
  // lino, la capa roja y el casco frigio de bronce, con la cimera vencida hacia delante (Víctor, 2026-12-20: la capa y otro casco)
  companeros: {
    pelaje: lambert(0x3a2418),
    señas: () => [[GM.gualdrapa, LEOPARDO], [GM.coraza, BLANCO], [GM.capa, MAT.crin], [GM.cascoFrigio, MAT.bronce]],
  },
};
const PURPURA = lambert(0x6a2a6a), ACOLCHADO = lambert(0x24345e), LEOPARDO = lambert(0xc8902a);

const GM = {
  cuerpo: caja(0.5 * M, 0.5 * M, LARGO_CABALLO_M * M, 0, LOMO - 0.25 * M, 0),
  cuello: new THREE.BoxGeometry(0.22 * M, 0.7 * M, 0.3 * M).rotateX(0.7).translate(0, LOMO + 0.05 * M, 0.78 * M),
  cabeza: new THREE.BoxGeometry(0.2 * M, 0.25 * M, 0.55 * M).rotateX(-0.5).translate(0, LOMO + 0.28 * M, 1.12 * M),
  cola: new THREE.BoxGeometry(0.1 * M, 0.55 * M, 0.1 * M).rotateX(-0.3).translate(0, LOMO - 0.35 * M, -0.88 * M),
  // la pata cuelga de la cadera (el origen de la pieza), para que gire desde ahí
  pata: caja(0.14 * M, PATA, 0.14 * M, 0, -PATA / 2, 0),
  torso: caja(0.055, 0.06, 0.045, 0, LOMO + 0.03, 0),
  cabezaJinete: caja(0.036, 0.036, 0.036, 0, LOMO + 0.078, 0),
  piernaJinete: caja(0.016, 0.05, 0.022, 0, LOMO - 0.02, 0),
  asta: caja(0.006, 0.15, 0.006, 0, 0.04, 0),
  punta: new THREE.ConeGeometry(0.007, 0.024, 6).translate(0, 0.127, 0),
  // un poco más ancha que el caballo, para que asome a los costados
  gualdrapa: caja(0.5 * M + 0.016, 0.45 * M, 0.75 * M, 0, LOMO - 0.2 * M, -0.05 * M),
  cascoConico: new THREE.ConeGeometry(0.022, 0.045, 8).translate(0, LOMO + 0.115, 0),
  // el gorro escita: más alto que el casco y con la punta vencida hacia delante
  gorroPicudo: new THREE.ConeGeometry(0.019, 0.056, 8).rotateX(0.35).translate(0, LOMO + 0.122, 0.006),
  // el gorito a la cadera izquierda, inclinado, con la punta del arco asomando por arriba
  gorito: caja(0.012, 0.05, 0.03, 0, 0, 0).rotateX(-0.5).translate(-0.04, LOMO + 0.005, -0.02),
  // la barda: cubre el caballo de punta a punta y baja más que la gualdrapa; y la coraza, sobre el torso del jinete
  barda: caja(0.5 * M + 0.02, 0.62 * M, LARGO_CABALLO_M * M + 0.01, 0, LOMO - 0.28 * M, 0),
  coraza: caja(0.06, 0.04, 0.05, 0, LOMO + 0.04, 0),
  // la capa, de los hombros hacia atrás y caída sobre la grupa
  capa: caja(0.06, 0.008, 0.07, 0, 0, 0).rotateX(-0.6).translate(0, LOMO + 0.035, -0.045),
  // el casco beocio: la copa y el ala ancha, algo caída
  cascoBeocio: mergeGeometries([new THREE.SphereGeometry(0.02, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, LOMO + 0.094, 0), new THREE.CylinderGeometry(0.024, 0.03, 0.008, 10).translate(0, LOMO + 0.09, 0)]),
  // por fuera de la barda: más ancho y por delante de ella
  petral: caja(0.5 * M + 0.03, 0.5 * M, 0.12 * M, 0, LOMO - 0.22 * M, 0.84 * M),
  tiara: mergeGeometries([caja(0.042, 0.05, 0.042, 0, LOMO + 0.083, -0.002), caja(0.022, 0.02, 0.022, 0, LOMO + 0.113, 0.008)]),
  // el casco frigio: la copa redonda y la cimera alta, de bronce, vencida hacia delante
  cascoFrigio: mergeGeometries([new THREE.SphereGeometry(0.021, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, LOMO + 0.092, 0), new THREE.ConeGeometry(0.016, 0.04, 8).rotateX(0.8).translate(0, LOMO + 0.115, 0.012)]),
  petaso: mergeGeometries([new THREE.CylinderGeometry(0.032, 0.032, 0.004, 12).translate(0, LOMO + 0.098, 0), new THREE.CylinderGeometry(0.014, 0.018, 0.014, 10).translate(0, LOMO + 0.105, 0)]),
  // la lanza larga: el doble de lo que sube la de las demás
  astaLarga: caja(0.006, 0.26, 0.006, 0, 0.07, 0),
  puntaLarga: new THREE.ConeGeometry(0.007, 0.028, 6).translate(0, 0.214, 0),
  // el arco compuesto (el de los arqueros de arco compuesto) traído a la mano: desde ella, como la lanza
  arcoJinete: G.arcoRecurvo.clone().translate(0.036, -0.062 + 0.03, -0.016),
  arcoJinetePuntas: G.arcoPuntas.clone().translate(0.036, -0.062 + 0.03, -0.016),
};
/** Las caderas de las cuatro patas (delantera izquierda, delantera derecha, trasera izquierda, trasera derecha), y la mano del jinete. */
const CADERAS = [[-0.17, 0.62], [0.17, 0.62], [-0.17, -0.62], [0.17, -0.62]].map(([x, z]) => new THREE.Vector3(x! * M, PATA, z! * M));
const MANO_JINETE = new THREE.Vector3(0.036, LOMO + 0.045, 0.008);
const REPOSO_ARMA = 0.9, GOLPE_ARMA = 0.6;

function figuraMontada(tropaId: string, color: number): THREE.Group {
  const t = tunica(color), pelaje = CABALLERIA[tropaId]!.pelaje, g = new THREE.Group();
  const pieza = (geo: THREE.BufferGeometry, mat: THREE.Material, nombre: string, en?: THREE.Vector3) => {
    const m = new THREE.Mesh(geo, mat);
    m.name = nombre;
    if (en) m.position.copy(en);
    m.updateMatrix();
    g.add(m);
  };
  for (const geo of [GM.cuerpo, GM.cuello, GM.cabeza, GM.cola]) pieza(geo, pelaje, 'monta');
  CADERAS.forEach((c, i) => pieza(GM.pata, pelaje, `pata${i}`, c));
  pieza(GM.torso, t, 'monta');
  pieza(GM.cabezaJinete, MAT.piel, 'monta');
  for (const [geo, mat] of CABALLERIA[tropaId]!.señas?.() ?? []) pieza(geo, mat, 'monta');
  for (const x of [-0.034, 0.034]) pieza(GM.piernaJinete, t, 'monta', new THREE.Vector3(x, 0, 0));
  for (const [geo, mat] of CABALLERIA[tropaId]!.arma?.() ?? [[GM.asta, MAT.madera], [GM.punta, MAT.bronce]] as const) pieza(geo, mat, 'arma');
  ponerPostura(g, tropaId, false, 0);
  return g;
}

/** El carro de guerra (Víctor, 2026-12-20), en metros como el caballo: dos caballos blancos uncidos delante, la caja de madera sobre dos ruedas
 * y, de pie dentro, el auriga y el arquero con casco, el arco compuesto y el carcaj (tiran y cargan). Unos 3 × 2 m, lo que le da el servidor
 * (`SEPARACION_CARRO` y `RADIO_CARRO`). Los caballos trotan como los de los montados, pero el carro no bota: va liso (Víctor, 2026-12-20). */
const CARRO = 'carros_guerra';
/** Las que van lisas, sin el vaivén de andar de los soldados (`Soldado.alto` y `.balanceo`, que suben, bajan y mecen la figura entera): el carro. */
export const vaLiso = (tropaId: string) => tropaId === CARRO;
const SUELO_CARRO = 0.5; // la altura del piso de la caja (m)
const CABALLOS_CARRO = [-0.33, 0.33].map((x) => new THREE.Vector3(x * M, 0, 0.45 * M));
const GC = {
  caja: caja(1.2 * M, 0.5 * M, 0.8 * M, 0, (SUELO_CARRO + 0.25) * M, -0.95 * M),
  ruedas: mergeGeometries([-0.68, 0.68].map((x) => new THREE.CylinderGeometry(0.45 * M, 0.45 * M, 0.08 * M, 12).rotateZ(Math.PI / 2).translate(x * M, 0.45 * M, -0.95 * M))),
  lanza: caja(0.06 * M, 0.06 * M, 1.4 * M, 0, 0.85 * M, 0.15 * M),
  // los dos de pie en la caja: el auriga delante a la izquierda, el combatiente detrás a la derecha
  torsos: mergeGeometries([[-0.2, -0.7], [0.25, -1.0]].map(([x, z]) => caja(0.45 * M, 0.6 * M, 0.3 * M, x! * M, (SUELO_CARRO + 1.2) * M, z! * M))),
  cabezas: mergeGeometries([[-0.2, -0.7], [0.25, -1.0]].map(([x, z]) => caja(0.27 * M, 0.27 * M, 0.27 * M, x! * M, (SUELO_CARRO + 1.64) * M, z! * M))),
  casco: new THREE.SphereGeometry(0.17 * M, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0.25 * M, (SUELO_CARRO + 1.72) * M, -1.0 * M),
};
// el arco y el carcaj del arquero: los de los arqueros de arco compuesto, en su sitio de la caja
const ARQUERO_CARRO = (geo: THREE.BufferGeometry) => geo.clone().translate(0.25 * M, SUELO_CARRO * M, -1.0 * M);
const BLANCO = lambert(0xe2dccd);

function figuraCarro(color: number): THREE.Group {
  const t = tunica(color), g = new THREE.Group();
  const pieza = (geo: THREE.BufferGeometry, mat: THREE.Material, nombre: string, en?: THREE.Vector3) => {
    const m = new THREE.Mesh(geo, mat);
    m.name = nombre;
    if (en) m.position.copy(en);
    m.updateMatrix();
    g.add(m);
  };
  for (const c of CABALLOS_CARRO) {
    for (const geo of [GM.cuerpo, GM.cuello, GM.cabeza, GM.cola]) pieza(geo.clone().translate(c.x, 0, c.z), BLANCO, 'monta');
    CADERAS.forEach((h, i) => pieza(GM.pata, BLANCO, `pata${i}`, h.clone().add(c)));
  }
  pieza(GC.caja, MAT.madera, 'monta');
  pieza(GC.ruedas, MAT.cuero, 'monta');
  pieza(GC.lanza, MAT.madera, 'monta');
  pieza(GC.torsos, t, 'monta');
  pieza(GC.cabezas, MAT.piel, 'monta');
  pieza(GC.casco, MAT.bronce, 'monta');
  for (const [geo, mat] of [[G.arcoRecurvo, MAT.cuero], [G.arcoPuntas, MAT.hueso], [G.arcoRecurvoCuerda, MAT.hueso], [G.carcaj, MAT.cuero], [G.plumas, MAT.hueso]] as const) pieza(ARQUERO_CARRO(geo), mat, 'monta');
  ponerPostura(g, CARRO, false, 0);
  return g;
}

/** El aire del caballo según la velocidad del jinete (m/s): quieto, al trote o al galope (cuando corre o carga). */
const TROTE_MIN = 0.3, GALOPE_MIN = 5;
export const aireDe = (velocidad: number): 'quieto' | 'trote' | 'galope' => (velocidad < TROTE_MIN ? 'quieto' : velocidad < GALOPE_MIN ? 'trote' : 'galope');

/** Cada aire: metros por ciclo de las patas, cuánto giran (rad) y lo que sube el lomo (m). Al galope, las patas de cada par juntas y el salto
 * más largo; al trote, en diagonal y el paso más corto. */
const AIRE = { trote: { ciclo: 3, giro: 0.5, bote: 0.06 }, galope: { ciclo: 5, giro: 0.9, bote: 0.18 } };

/** El cabeceo de un montado (rad, Víctor, 2026-12-20: «como un galopar, hacia enfrente y hacia atrás», en vez del vaivén de lado de la
 * infantería): acompasado con sus patas (`fase` de ZANCADA), suave al trote y más amplio al galope; quieto, nada. */
const CABECEO = { trote: 0.04, galope: 0.1 };
export function cabeceoDe(fase: number, velocidad: number): number {
  const aire = aireDe(velocidad);
  return aire === 'quieto' ? 0 : Math.sin((fase * ZANCADA) / AIRE[aire].ciclo) * CABECEO[aire];
}
/** Las montadas (no el carro, que va liso), que cabecean en vez de mecerse de lado. */
export const cabecea = (tropaId: string) => !!CABALLERIA[tropaId];

/** Pone la postura de un caballo con su jinete: `fase` de ZANCADA (la del soldado) y `velocidad` mueven las patas y el lomo; `golpe` baja la lanza. */
function ponerPosturaMontada(g: THREE.Group, golpe: number, fase: number, velocidad: number, bota = true): void {
  const aire = aireDe(velocidad), a = aire === 'quieto' ? null : AIRE[aire], f = a ? (fase * ZANCADA) / a.ciclo : 0;
  const bote = a && bota ? Math.abs(Math.sin(f)) * a.bote * M : 0;
  for (const o of g.children) {
    if (o.name === 'monta') o.position.y = bote;
    else if (o.name === 'arma') {
      o.position.copy(MANO_JINETE).y += bote;
      o.rotation.x = REPOSO_ARMA + GOLPE_ARMA * golpe;
    } else if (o.name.startsWith('pata')) {
      const i = Number(o.name.slice(4));
      // trote: la delantera izquierda con la trasera derecha; galope: delanteras juntas y traseras juntas, algo desfasadas
      const desfase = aire === 'galope' ? (i < 2 ? 0 : 2.5) : i === 0 || i === 3 ? 0 : Math.PI;
      o.rotation.x = a ? Math.sin(f + desfase) * a.giro : 0;
      o.position.y = PATA + bote; // la cadera sube con el lomo (x y z, los de cada caballo, se quedan)
    } else continue;
    o.updateMatrix();
  }
}
