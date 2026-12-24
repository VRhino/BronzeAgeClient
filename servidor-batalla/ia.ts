// La IA de las escuadras sin humano (docs/Analisis_Batallas_Bandidos.md §3.8), fase 1: «lo más básico, que se mueva». No hay niebla: ve todo. Cada
// pocos segundos reparte tareas a su bando (banderas, carros o campo abierto) y cada escuadra hace la suya con las órdenes y los modos de siempre
// (`mover`, `atacar`, Guardia, Escaramuza, la formación): ninguna regla de combate propia. Las escuadras de un humano no las toca nunca.
import { activo, ALTURA, pisoDe, VELOCIDAD_CABALLERIA, blancoDeJabalinas, empujarSiPuede, bloqueada, distancia, esDeTiro, fondo, ponerFormacion, REGLAS, trabados, type Batalla, type Bloque, type OrdenDeBloque } from './reglas';
import type { Lado } from './protocolo';
import { mandarPuerta, PUERTA, type Puerta } from './muro';
import { cabezaDe } from './escalas';

interface P {
  x: number;
  y: number;
}

/** Las decisiones de la IA, por ajustar jugando: Víctor puede cambiarlas. */
const IA = {
  // shortcut: decide cada 2 s de juego, no cada paso (coste): tarda hasta 2 s en reaccionar; bajarlo si se nota torpe y la CPU lo aguanta
  cada: 2,
  // a menos de tantos metros del enemigo, el cuerpo a cuerpo corre y carga; más lejos, anda
  carga: 40,
  // hasta dónde acude a quien ataca a sus tiradores
  socorro: 60,
  // por debajo de esta fracción de sus hombres está «muy herida» y va a su suministro
  muyHerida: 0.5,
  // se pone en muro de escudos si los tiradores que le apuntan suman esta fracción de sus hombres
  muro: 0.5,
  // sale del reposo con un enemigo a estos metros (o a su alcance, si es mayor)
  formar: 60,
  // los metros que deja un tirador entre su fondo y el del cuerpo a cuerpo al que sigue
  detras: 4,
  // a menos de tantos metros de su sitio ya está en él
  tolerancia: 6,
  // en el fuerte, a cuántos metros por dentro de su puerta de fuera la guarda el defensor
  puerta: 14,
};

/** Qué hace una escuadra de cuerpo a cuerpo: `puesto`, lo guarda en Guardia; `meta`, va allí; sin ninguno, va a por el enemigo. `radio`: hasta dónde
 * reacciona al enemigo. `pegada`: llega a la meta del todo (la hoja de una puerta, a romperla). */
interface Tarea {
  puesto?: P;
  meta?: P;
  radio: number;
  pegada?: boolean;
  /** El piso de la meta: 2, en lo alto del muro (la cabeza de una escala). */
  piso?: 2;
}
const LIBRE: Tarea = { radio: Infinity };

const mide = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const copia = (p: P): P => ({ x: p.x, y: p.y });
const mejorPor = <T>(l: T[], clave: (x: T) => number): T | undefined => l.reduce<T | undefined>((m, x) => (!m || clave(x) < clave(m) ? x : m), undefined);
const poner = (b: Bloque, o: OrdenDeBloque): void => void ([b.orden, b.cola] = [o, []]);

/** Cada `IA.cada` segundos, decide por todas las escuadras de la IA de los dos bandos. */
export function pensarIa(batalla: Batalla, dt: number): void {
  batalla.iaEn = (batalla.iaEn ?? 0) - dt;
  if (batalla.iaEn > 0) return;
  batalla.iaEn = IA.cada;
  for (const lado of ['atacante', 'defensor'] as const) pensarBando(batalla, lado);
}

/** Los bandidos de un campamento (no los de un saqueo de caravana). */
const deCampamento = (batalla: Batalla, b: Bloque) => b.id.startsWith('bandidos-') && !batalla.carros?.length;

function pensarBando(batalla: Batalla, lado: Lado): void {
  const mios = batalla.bloques.filter((b) => b.lado === lado && 'ia' in b.mando && activo(b));
  const enemigos = batalla.bloques.filter((e) => e.lado !== lado && activo(e) && !e.sinFuerza);
  if (!mios.length || !enemigos.length) return;
  const aliados = batalla.bloques.filter((b) => b.lado === lado && activo(b));
  const contacto = new Map(aliados.map((a) => [a, trabados(batalla, a)]));
  const trabadosConAliados = new Set([...contacto.values()].flat());
  const amenazas = aliados.filter((a) => esDeTiro(a.tropa)).flatMap((a) => contacto.get(a)!);
  const cuerpos = mios.filter((b) => !esDeTiro(b.tropa) && !deCampamento(batalla, b));
  const tareas = repartir(batalla, lado, cuerpos);
  if (batalla.puertas) mandarPuertas(batalla, lado);
  for (const b of mios) {
    if (b.vigia) {
      vigilar(batalla, b, enemigos);
      continue;
    }
    if (deCampamento(batalla, b)) {
      // Víctor puede cambiarlo: los bandidos de un campamento esperan y cargan contra el más cercano a `REGLAS.radioIa`, como siempre
      const e = mejorPor(enemigos.filter((x) => distancia(b, x) <= REGLAS.radioIa), (x) => distancia(b, x));
      if (e && 'quieto' in b.orden) b.orden = { atacar: e.id, correr: true };
      continue;
    }
    const toca = contacto.get(b)!;
    if (toca.length) {
      if ('quieto' in b.orden) b.orden = { atacar: toca[0]!.id };
      continue;
    }
    formacion(b, enemigos);
    if (reponer(batalla, b)) continue;
    if (esDeTiro(b.tropa)) {
      if (lado === 'defensor' && batalla.puertas && enElPretil(batalla, b, mios, enemigos)) continue;
      tirador(b, aliados, enemigos, trabadosConAliados);
      // las de jabalinas lanzan en cuanto tienen a quién (y no les queda ninguna en el aire)
      if (blancoDeJabalinas(batalla, b)) b.andanada = true;
    } else {
      // en el fuerte, a por los de su piso: a los de lo alto del muro no se llega sin subir (las escalas, más adelante)
      cuerpoACuerpo(b, tareas.get(b) ?? LIBRE, batalla.pisos ? enemigos.filter((e) => pisoDe(e) & pisoDe(b)) : enemigos, amenazas);
      // las de muro de escudos, trabadas de frente, empujan en cuanto pueden (¡Empujad!)
      empujarSiPuede(batalla, b);
    }
  }
}

/** De frente: hasta 70° a cada lado de su rumbo. */
const VISTA_DE_FRENTE = (70 * Math.PI) / 180;
const angulo = (d: number) => Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));

/** Los bandidos del campamento de nivel 1 (Víctor, 2026-12-23): quietos hasta ver a alguien o perder un hombre (y reaccionan en la decisión siguiente), sin avisarse entre ellos.
 * Alertados, van a por el más cercano; los que guardan su sitio, solo a por quien entra en él, y luego vuelven a él y a su rumbo. */
function vigilar(batalla: Batalla, b: Bloque, enemigos: Bloque[]): void {
  const v = b.vigia!;
  const ve = (e: Bloque) => distancia(b, e) <= (angulo(Math.atan2(e.y - b.y, e.x - b.x) - b.rumbo) <= VISTA_DE_FRENTE ? v.frente : v.espalda);
  if (!v.alerta) return void (v.alerta = b.soldados < b.iniciales || enemigos.some(ve));
  formacion(b, enemigos);
  const toca = trabados(batalla, b);
  if (toca.length) {
    if (!('atacar' in b.orden)) poner(b, { atacar: toca[0]!.id });
    return;
  }
  const e = mejorPor(v.guarda === undefined ? enemigos : enemigos.filter((x) => mide(v.puesto, x) <= v.guarda!), (x) => distancia(b, x));
  if (e) return poner(b, { atacar: e.id, correr: true });
  if (v.guarda === undefined) return;
  poner(b, mide(b, v.puesto) > IA.tolerancia || angulo(b.rumbo - v.rumbo) > 0.3 ? { mover: copia(v.puesto), rumbo: v.rumbo } : { quieto: true });
}

/** La tarea de cada escuadra de cuerpo a cuerpo de `lado`: con carros, escoltarlos o ir a por los ajenos; con banderas, guardar las propias y, el
 * atacante, ir a por las del defensor, y la reserva del defensor, acudir a la que le toman; si no, a por el enemigo. */
function repartir(batalla: Batalla, lado: Lado, cuerpos: Bloque[]): Map<Bloque, Tarea> {
  const tareas = new Map<Bloque, Tarea>(), libres = [...cuerpos];
  const guardia = (sitio: P): Tarea => ({ puesto: copia(sitio), radio: REGLAS.guardia.radio });
  const aOtra = (b: Bloque, sitios: P[]): Tarea => ({ meta: copia(mejorPor(sitios, (s) => mide(b, s))!), radio: IA.carga });
  // en el fuerte: el defensor pone una escuadra junto a cada puerta de fuera, por dentro; el atacante, con todas las de fuera cerradas, va a romper
  // la más cercana de ellas, y con las de fuera abiertas y todas las de dentro cerradas, la más cercana de dentro
  const fuera = batalla.puertas?.filter((p) => p.fuera) ?? [], dentro = batalla.puertas?.filter((p) => !p.fuera) ?? [];
  const romper = [fuera, dentro].find((ps) => ps.length && ps.every((p) => !p.abierta));
  // la cabeza de cada escala que el atacante apoya o tiene apoyada, antes que las puertas: una escuadra, a tirarla
  if (lado === 'defensor') for (const e of batalla.escalas ?? []) {
    if (e.estado !== 'apoyando' && e.estado !== 'puesta') continue;
    const b = mejorPor(libres.filter((x) => x.tropa.velocidad < VELOCIDAD_CABALLERIA), (x) => mide(x, e.sitio!));
    if (!b) break;
    libres.splice(libres.indexOf(b), 1);
    tareas.set(b, { meta: cabezaDe(e.sitio!), radio: IA.carga, piso: 2 });
  }
  // y una al paso del muro adonde va cada torre de asedio, o donde está arrimada
  if (lado === 'defensor') for (const t of batalla.torres ?? []) {
    const s = t.sitio === undefined || t.estado === 'rota' ? undefined : batalla.pisos!.obra.asedio[t.sitio];
    const b = s && mejorPor(libres.filter((x) => x.tropa.velocidad < VELOCIDAD_CABALLERIA), (x) => mide(x, s));
    if (!s || !b) continue;
    libres.splice(libres.indexOf(b), 1);
    tareas.set(b, { meta: { x: s.x, y: s.y }, radio: IA.carga, piso: 2 });
  }
  if (fuera.length && lado === 'defensor') for (const p of fuera) {
    const b = mejorPor(libres, (x) => mide(x, p.hoja));
    if (!b) break;
    libres.splice(libres.indexOf(b), 1);
    tareas.set(b, guardia(dePuerta(p, -IA.puerta)));
  }
  if (romper && lado === 'atacante') {
    // solo los de a pie: la caballería no rompe puertas
    for (const b of libres.filter((x) => x.tropa.velocidad < VELOCIDAD_CABALLERIA)) {
      // pegada a su hoja, por el lado de la escuadra
      const p = mejorPor(romper, (q) => mide(b, q.hoja))!, d = fondo(b) / 2 + 0.6;
      tareas.set(b, { meta: mejorPor([dePuerta(p, d), dePuerta(p, -d)], (q) => mide(b, q))!, radio: IA.carga, pegada: true });
      libres.splice(libres.indexOf(b), 1);
    }
  }
  if (batalla.carros?.length) {
    const vivos = batalla.carros.filter((c) => !c.asegurado), propios = vivos.filter((c) => c.dueno === lado), ajenos = vivos.filter((c) => c.dueno !== lado);
    // escolta sus carros; el bando que no los tiene (o los asalta) va a por los del otro
    for (const b of libres.splice(0)) {
      if (propios.length) tareas.set(b, guardia(mejorPor(propios, (c) => mide(b, c))!));
      else if (ajenos.length) tareas.set(b, aOtra(b, ajenos));
    }
  } else if (batalla.banderas?.length) {
    const otro: Lado = lado === 'atacante' ? 'defensor' : 'atacante', suyas = batalla.banderas.filter((f) => f.de === lado);
    // contra rebeldes que ya solo tienen tiradores, el defensor no guarda nada: todos salen a por ellos (Víctor, 2026-12-14)
    const rebeldes = batalla.bloques.filter((e) => e.lado === otro && activo(e) && e.id.startsWith('rebeldes-'));
    const soloTiradores = lado === 'defensor' && rebeldes.length > 0 && rebeldes.every((e) => esDeTiro(e.tropa));
    // una escuadra en Guardia en cada bandera suya (el atacante deja libre al menos una, que ataque), la más cercana a ella
    for (const f of soloTiradores ? [] : suyas) {
      if (libres.length <= (lado === 'atacante' ? 1 : 0)) break;
      const b = mejorPor(libres, (x) => mide(x, f))!;
      libres.splice(libres.indexOf(b), 1);
      tareas.set(b, guardia(f));
    }
    if (lado === 'atacante') {
      const objetivos = batalla.banderas.filter((f) => f.de === otro && f.dueno !== lado && !bloqueada(batalla.banderas!, f));
      if (objetivos.length) for (const b of libres) tareas.set(b, aOtra(b, objetivos));
    } else {
      // la reserva acude a la bandera que le toman o ha perdido; sin ninguna, espera y reacciona a `REGLAS.radioIa`, o contra los rebeldes sale a
      // por los que quedan (Víctor, 2026-12-14)
      const tomadas = suyas.filter((f) => f.tomando === otro || f.disputado || f.dueno !== lado);
      for (const b of libres) tareas.set(b, tomadas.length ? aOtra(b, tomadas) : rebeldes.length ? LIBRE : { radio: REGLAS.radioIa });
    }
  }
  return tareas;
}

/** Cuerpo a cuerpo: socorre a sus tiradores si los atacan, ataca al enemigo a su alcance (corriendo, si está cerca) y si no, va a su sitio. */
function cuerpoACuerpo(b: Bloque, t: Tarea, enemigos: Bloque[], amenazas: Bloque[]): void {
  const sitio = t.puesto ?? t.meta;
  b.guardia = !!t.puesto;
  if (t.puesto) b.puesto = t.puesto;
  const alcanza = (e: Bloque) => (t.puesto ? mide(t.puesto, e) : distancia(b, e)) <= t.radio;
  const socorro = t.puesto ? undefined : mejorPor(amenazas.filter((e) => distancia(b, e) <= IA.socorro), (e) => distancia(b, e));
  const e = socorro ?? mejorPor(enemigos.filter(alcanza), (x) => distancia(b, x));
  if (e) poner(b, { atacar: e.id, correr: distancia(b, e) <= IA.carga });
  else poner(b, sitio && mide(b, sitio) > (t.pegada ? 0.5 : IA.tolerancia) ? { mover: sitio, ...(t.piso && { piso: t.piso }) } : { quieto: true });
}

/** El punto a `d` m de la hoja de `p`, hacia fuera del fuerte (hacia dentro, si `d` < 0). */
function dePuerta(p: Puerta, d: number): P {
  const dx = p.hoja.x - p.torreon.x, dy = p.hoja.y - p.torreon.y, n = Math.hypot(dx, dy) || 1;
  return { x: p.hoja.x + (dx / n) * d, y: p.hoja.y + (dy / n) * d };
}

/** Las puertas que manda la IA de `lado`: el defensor, las de fuera cerradas y las de dentro abiertas mientras tenga la X (en la ciudadela,
 * todas las suyas menos la base: caída una de la ciudad, cierra el fuerte); el atacante, la que gane, abierta. */
function mandarPuertas(batalla: Batalla, lado: Lado): void {
  const conX = !batalla.banderas?.some((f) => f.de === 'defensor' && !f.base && f.dueno !== 'defensor');
  for (const p of batalla.puertas!) {
    if (p.dueno !== lado || p.rota) continue;
    const abierta = lado === 'atacante' || (!p.fuera && conX);
    if (abierta !== (p.abierta && !p.cerrar)) mandarPuerta(batalla, lado, p.id, abierta);
  }
}

/** Lo que el atacante amenaza del muro: el sitio de cada torre (adonde va, donde está arrimada o, parada, el más cercano), la cabeza de cada escala que apoya o tiene apoyada
 * y la hoja de cada puerta de fuera que golpean. */
function amenazas(batalla: Batalla): P[] {
  const asedio = batalla.pisos?.obra.asedio ?? [];
  return [
    // la que aún no tiene sitio (parada o empujada), al más cercano: la defensa la ve desde el principio y espera allí, que por el muro tarda
    // más en llegar que la torre
    ...(batalla.torres ?? []).flatMap((t) => (t.estado !== 'rota' ? [t.sitio !== undefined ? asedio[t.sitio]! : mejorPor(asedio, (s) => mide(s, t))!] : [])),
    ...(batalla.escalas ?? []).flatMap((e) => ((e.estado === 'apoyando' || e.estado === 'puesta') && e.lado !== 'defensor' && e.sitio ? [cabezaDe(e.sitio)] : [])),
    ...(batalla.puertas ?? []).flatMap((p) => (p.fuera && !p.rota && p.vida < PUERTA.vida ? [p.hoja] : [])),
  ];
}

/** Los tiradores del defensor del fuerte, tras el pretil: cada uno en su trozo de muro junto a lo amenazado o a las puertas de fuera, de cara al campo, y desde
 * allí tiran a quien alcancen (con lo que da la altura); devuelve si lo hace. Sin munición, como los demás (`reponer`). */
function enElPretil(batalla: Batalla, b: Bloque, mios: Bloque[], enemigos: Bloque[]): boolean {
  const fuera = batalla.puertas!.filter((p) => p.fuera), muros = batalla.pisos?.muros.filter((m) => m.fuera);
  if (!fuera.length || !muros?.length || (b.tiros ?? b.tropa.combate.municion!) <= 0) return false;
  // los trozos de muro de fuera más cerca de lo amenazado (el sitio adonde va una torre, una escala que se apoya, una puerta que golpean) o, sin
  // nada amenazado, de una puerta (sin pisar su torreón), repartidos por turno entre los tiradores
  const tiradores = mios.filter((x) => esDeTiro(x.tropa)), i = tiradores.indexOf(b), amenazado = amenazas(batalla);
  let sitio: P | undefined;
  if (amenazado.length) {
    const q = amenazado[i % amenazado.length]!, cerca = muros.slice().sort((m, n) => mide(m, q) - mide(n, q));
    sitio = cerca[Math.floor(i / amenazado.length) % Math.min(3, cerca.length)];
  } else {
    const p = fuera[i % fuera.length]!, cerca = muros.filter((m) => mide(m, p.torreon) > p.torreon.ancho / 2 + 4).sort((m, n) => mide(m, p.hoja) - mide(n, p.hoja));
    sitio = cerca[Math.floor(i / fuera.length) * 3 % Math.max(1, cerca.length)];
  }
  if (!sitio) return false;
  b.guardia = false;
  b.escaramuza = false;
  const blanco = mejorPor(enemigos.filter((e) => distancia(b, e) <= b.tropa.combate.alcance * ALTURA.alcance), (e) => distancia(b, e));
  if (blanco && b.piso === 2) poner(b, { atacar: blanco.id });
  else poner(b, mide(b, sitio) > IA.tolerancia || b.piso !== 2 ? { mover: copia(sitio), piso: 2 } : { quieto: true });
  return true;
}

/** Tiradores: no cargan. Disparan al enemigo más cercano a su alcance; mejor uno que no esté trabado con los suyos. Si no tienen a quién, se
 * quedan detrás del cuerpo a cuerpo más cercano, mirando hacia el enemigo. */
function tirador(b: Bloque, aliados: Bloque[], enemigos: Bloque[], trabadosConAliados: Set<Bloque>): void {
  [b.guardia, b.escaramuza] = [false, true];
  const municion = b.tropa.combate.municion!, alcance = b.tropa.combate.alcance;
  const dist = (e: Bloque) => distancia(b, e);
  const blancos = (b.tiros ?? municion) > 0 ? enemigos.filter((e) => dist(e) <= alcance) : [];
  // Víctor puede cambiarlo: si todos los que alcanza están trabados con los suyos, dispara al más cercano igualmente
  const blanco = mejorPor(blancos.filter((e) => !trabadosConAliados.has(e)), dist) ?? mejorPor(blancos, dist);
  if (blanco) return poner(b, { atacar: blanco.id });
  const cuerpo = mejorPor(aliados.filter((a) => !esDeTiro(a.tropa) && !a.sinFuerza), (a) => mide(a, b));
  // sin cuerpo a cuerpo al que seguir, va hacia el enemigo más cercano y se para a su alcance
  if (!cuerpo) return poner(b, { atacar: mejorPor(enemigos, dist)!.id });
  const e = mejorPor(enemigos, (x) => mide(x, cuerpo))!, n = mide(e, cuerpo) || 1, u = { x: (e.x - cuerpo.x) / n, y: (e.y - cuerpo.y) / n };
  const atras = (fondo(cuerpo) + fondo(b)) / 2 + IA.detras, sitio = { x: cuerpo.x - u.x * atras, y: cuerpo.y - u.y * atras };
  poner(b, mide(b, sitio) > IA.tolerancia ? { mover: sitio, rumbo: Math.atan2(u.y, u.x) } : { quieto: true });
}

/** Muy herida o sin munición, y libre: va a su suministro y se queda hasta reponerse; devuelve si lo está haciendo. */
function reponer(batalla: Batalla, b: Bloque): boolean {
  const s = mejorPor((batalla.suministros ?? []).filter((x) => x.dueno === b.lado), (x) => mide(b, x));
  const municion = b.tropa.combate.municion ?? 0, sinMunicion = municion > 0 && (b.tiros ?? municion) <= 0;
  if (!s) return (b.repone = false);
  const dentro = mide(b, s) <= REGLAS.suministro.radio, repuesta = b.herida === 0 && (b.tiros ?? municion) >= municion;
  if (b.repone && dentro && repuesta) [b.repone, b.curada] = [false, true];
  else if (!b.repone && (sinMunicion || (!b.curada && b.soldados < IA.muyHerida * b.iniciales))) b.repone = true;
  if (b.repone) poner(b, dentro ? { quieto: true } : { mover: copia(s), correr: true });
  return !!b.repone;
}

/** Sale del reposo con el enemigo cerca. Muro de escudos si le tiran mucho (y la tropa lo permite); de vuelta a línea cuando ya no hay tiradores enemigos a su alcance. El resto del tiempo
 * no cambia de formación: cambiar cuesta 3 s recibiendo más daño. */
function formacion(b: Bloque, enemigos: Bloque[]): void {
  if ((b.cambiando ?? 0) > 0) return;
  // en reposo no hay brace ni habilidades: forma en línea (o dispersa, si no la tiene) con un enemigo cerca o al ir a atacarle; las levas, que
  // solo tienen reposo, se quedan en él
  if (b.formacion === 'reposo') {
    const formada = ['linea', 'dispersa'].find((f) => b.permitidas.includes(f));
    if (formada && ('atacar' in b.orden || enemigos.some((e) => distancia(e, b) <= Math.max(IA.formar, b.tropa.combate.alcance)))) ponerFormacion(b, formada);
    return;
  }
  const tiro = enemigos.filter((e) => e.blanco === b.id).reduce((s, e) => s + e.soldados, 0);
  const amenazado = enemigos.some((e) => esDeTiro(e.tropa) && (e.tiros ?? e.tropa.combate.municion!) > 0 && distancia(e, b) <= e.tropa.combate.alcance);
  if (b.formacion !== 'muro_escudos' && b.permitidas.includes('muro_escudos') && tiro >= IA.muro * b.soldados) ponerFormacion(b, 'muro_escudos');
  else if (b.formacion === 'muro_escudos' && !amenazado && b.permitidas.includes('linea')) ponerFormacion(b, 'linea');
}
