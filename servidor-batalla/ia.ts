// La IA de las escuadras sin humano (docs/Analisis_Batallas_Bandidos.md §3.8), fase 1: «lo más básico, que se mueva». No hay niebla: ve todo. Cada
// pocos segundos reparte tareas a su bando (banderas, carros o campo abierto) y cada escuadra hace la suya con las órdenes y los modos de siempre
// (`mover`, `atacar`, Guardia, Escaramuza, la formación): ninguna regla de combate propia. Las escuadras de un humano no las toca nunca.
import { activo, ALTURA, pisable, pisoDe, VELOCIDAD_CABALLERIA, blancoDeJabalinas, empujarSiPuede, bloqueada, distancia, escondido, esDeTiro, fondo, hombresDe, ponerFormacion, REGLAS, trabados, type Batalla, type Bloque, type OrdenDeBloque } from './reglas';
import { enPoligono } from '../src/batalla/campo/bandidos';
import type { Lado } from './protocolo';
import { arrimarTorre, cogerEscala, dePuerta, embestir, empujarTorre, escalarMuro, mandarPuerta, PUERTA } from './muro';
import { cabezaDe, pieDe, pisaEn, sitioDeEscala, type Escala } from './escalas';
import { fueraDe, reservados } from './torres';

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
  /** En el asalto, la que lleva una escala o empuja una torre (o va a por ella): se deja con su orden (`asaltar`). */
  asalto?: true;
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
  oleadas(batalla);
  for (const lado of ['atacante', 'defensor'] as const) pensarBando(batalla, lado);
}

/** Los bandidos de un campamento (no los de un saqueo de caravana). */
const deCampamento = (batalla: Batalla, b: Bloque) => b.id.startsWith('bandidos-') && !batalla.carros?.length;

function pensarBando(batalla: Batalla, lado: Lado): void {
  const mios = batalla.bloques.filter((b) => b.lado === lado && 'ia' in b.mando && activo(b));
  const enemigos = batalla.bloques.filter((e) => e.lado !== lado && activo(e) && !e.sinFuerza && !escondido(e));
  if (!mios.length || !enemigos.length) return;
  const aliados = batalla.bloques.filter((b) => b.lado === lado && activo(b));
  const contacto = new Map(aliados.map((a) => [a, trabados(batalla, a)]));
  const trabadosConAliados = new Set([...contacto.values()].flat());
  const amenazas = aliados.filter((a) => esDeTiro(a.tropa)).flatMap((a) => contacto.get(a)!);
  const cuerpos = mios.filter((b) => !esDeTiro(b.tropa) && !deCampamento(batalla, b) && !b.vigia);
  const tareas = repartir(batalla, lado, cuerpos);
  if (batalla.puertas) mandarPuertas(batalla, lado);
  const seguidos: Bloque[] = [];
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
    if (tareas.get(b)?.asalto) continue;
    const toca = contacto.get(b)!;
    if (toca.length) {
      if ('quieto' in b.orden && !b.afianzada) b.orden = { atacar: toca[0]!.id };
      continue;
    }
    formacion(b, enemigos);
    if (reponer(batalla, b)) continue;
    if (esDeTiro(b.tropa)) {
      if (lado === 'defensor' && batalla.puertas && enElPretil(batalla, b, mios, enemigos)) continue;
      if (lado === 'atacante' && batalla.pisos && cubrir(batalla, b, enemigos)) continue;
      // en el asalto, ni tras la que lleva una escala o empuja una torre ni tras la que guarda su base
      const delante = lado === 'atacante' && batalla.pisos ? aliados.filter((a) => !tareas.get(a)?.asalto && !tareas.get(a)?.puesto) : aliados;
      tirador(batalla, b, delante, enemigos, trabadosConAliados, seguidos);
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

/** Los de ruta corren por ella hasta tener un enemigo a menos de tantos m; los que salen solos van andando hasta tenerlo a menos de `ANDA_HASTA`;
 * los que siguen a otro, `DETRAS` m detrás de él mientras no tenga a nadie a menos de `SIGUE_HASTA`. */
const RUTA_HASTA = 28, ANDA_HASTA = 40, DETRAS = 40, SIGUE_HASTA = 30;
/** Los que guardan una bandera vuelven a ella si no tienen a nadie a menos de tantos m; las oleadas, a tantos s de la alarma. */
const PUESTO_HASTA = 45, OLEADA_TRAS = 30;

/** Sale cada oleada de un campamento de bandidos: un grupo por cada salida con alguna de sus banderas aún suya, hasta que no quedan. */
function oleadas(batalla: Batalla): void {
  const o = batalla.oleada;
  if (!o || batalla.alarma === undefined || batalla.t < (o.proxima ??= batalla.alarma + OLEADA_TRAS)) return;
  o.proxima += o.cada;
  for (const s of o.salidas) {
    if (!o.reserva.length) return;
    if (!batalla.banderas?.some((f) => s.si.includes(f.id) && f.dueno === f.de)) continue;
    const b = o.reserva.shift()!;
    [b.x, b.y, b.vigia!.puesto] = [s.en.x, s.en.y, copia(s.en)];
    batalla.bloques.push(b);
  }
}
/** De frente: hasta 70° a cada lado de su rumbo. */
const VISTA_DE_FRENTE = (70 * Math.PI) / 180;
const angulo = (d: number) => Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));

/** Los bandidos de un campamento con escena (Víctor, 2026-12-23): quietos hasta ver a alguien o perder un hombre (y reaccionan en la decisión
 * siguiente), sin avisarse entre ellos; los que escoltan un carro, andando con él; los de patrulla, de ida y vuelta por ella. Con su bandera
 * tomada 3 s salen todos y nadie guarda. La alarma de la batalla es el primero que se alerta (o la bandera); los que oyen, se alertan sus `oye` s
 * después. Los escondidos saltan también al pisar el atacante la trampa o al no quedar ningún grupo a la vista (los que oyen, solo si aún no
 * hubo alarma), y ya no se esconden más. Alertados, los de ruta corren por ella hasta tener a alguien a 28 m; luego van a por el más cercano;
 * los que guardan su sitio, solo a por quien entra en él, y luego vuelven a él y a su rumbo. Los de `sale` se alertan a sus s de empezar y van
 * andando hasta tener a alguien a 40 m (alertados antes, corren y sin ruta); los que siguen a otro grupo van 40 m detrás de él mientras no tenga a
 * nadie a 30 m. Alertado el caudillo, los demás dejan de guardar y salen. Los de un puesto, mientras siga siendo suyo, vuelven a él si no tienen
 * a nadie a 45 m. */
function vigilar(batalla: Batalla, b: Bloque, enemigos: Bloque[]): void {
  const v = b.vigia!;
  const ve = (e: Bloque) => distancia(b, e) <= (angulo(Math.atan2(e.y - b.y, e.x - b.x) - b.rumbo) <= VISTA_DE_FRENTE ? v.frente : v.espalda);
  const bandera = !!batalla.banderas?.some((f) => f.base && f.de === b.lado && f.tomando && f.tomando !== b.lado && f.progreso >= 3 * (f.toma ?? REGLAS.bandera.toma));
  if (bandera) {
    delete v.guarda;
    batalla.alarma ??= batalla.t;
  }
  const caudillo = batalla.bloques.find((x) => x.id === batalla.caudillo);
  if (caudillo?.vigia?.alerta && caudillo !== b && v.guarda !== undefined) {
    delete v.guarda;
    v.alerta = true;
  }
  if (!v.alerta) {
    const sale = v.sale !== undefined && batalla.t >= v.sale;
    const oye = v.oye !== undefined && batalla.alarma !== undefined && batalla.t >= batalla.alarma + v.oye;
    const solos = (v.oye === undefined || batalla.alarma === undefined) && !batalla.bloques.some((x) => x.lado === b.lado && activo(x) && x.vigia && !x.vigia.oculto);
    const salta = v.oculto && (enemigos.some((e) => v.trampa && hombresDe(e).some((h) => enPoligono(v.trampa!, h))) || solos);
    v.alerta = bandera || oye || sale || !!salta || b.soldados < b.iniciales || enemigos.some(ve);
    if (v.alerta && v.sale !== undefined && !sale) delete v.sale, delete v.ruta;
    if (v.alerta) {
      delete v.oculto;
      batalla.alarma ??= batalla.t;
    } else if (v.escolta) escoltar(batalla, b, v.escolta);
    else if (v.patrulla) {
      const p = v.patrulla;
      if (mide(b, p[0]!) <= IA.tolerancia) p.push(p.shift()!);
      poner(b, { mover: copia(p[0]!) });
    }
    return;
  }
  formacion(b, enemigos);
  const toca = trabados(batalla, b);
  if (toca.length) {
    if (!('atacar' in b.orden) && !b.afianzada) poner(b, { atacar: toca[0]!.id });
    return;
  }
  if (v.ruta && enemigos.some((e) => distancia(b, e) < RUTA_HASTA)) delete v.ruta;
  if (v.ruta) {
    if (mide(b, v.ruta[0]!) <= IA.tolerancia) v.ruta.shift();
    if (v.ruta[0]) return poner(b, { mover: copia(v.ruta[0]), correr: true });
    delete v.ruta;
  }
  const puesto = v.bandera && batalla.banderas?.find((f) => f.id === v.bandera);
  if (puesto && puesto.dueno === puesto.de && !enemigos.some((e) => distancia(b, e) <= PUESTO_HASTA)) return poner(b, mide(b, v.puesto) > IA.tolerancia ? { mover: copia(v.puesto), rumbo: v.rumbo } : { quieto: true });
  const lider = v.sigue ? batalla.bloques.find((x) => x.id === v.sigue) : undefined, atras = batalla.huida[b.lado];
  if (lider && activo(lider) && !enemigos.some((e) => distancia(lider, e) < SIGUE_HASTA)) return poner(b, { mover: { x: lider.x + atras.x * DETRAS, y: lider.y + atras.y * DETRAS } });
  const e = mejorPor(v.guarda === undefined ? enemigos : enemigos.filter((x) => mide(v.puesto, x) <= v.guarda!), (x) => distancia(b, x));
  if (e) return poner(b, { atacar: e.id, correr: v.sale === undefined || distancia(b, e) < ANDA_HASTA });
  if (v.guarda === undefined) return;
  poner(b, mide(b, v.puesto) > IA.tolerancia || angulo(b.rumbo - v.rumbo) > 0.3 ? { mover: copia(v.puesto), rumbo: v.rumbo } : { quieto: true });
}

/** A quién se dio cada sitio del fuerte: el defensor, una escala, una torre o una puerta; el atacante, la subida de una escala o una torre. */
const guardianes = new WeakMap<object, string>();
/** Las escuadras del atacante que ya han estado en lo alto del muro: no vuelven a por una escala (si no, al bajar subían otra vez, sin fin). */
const subieron = new WeakSet<Bloque>();
/** La escuadra de `libres` que ya guardaba `sitio`; si no, la más cercana a `p`, que se lo queda: si se eligiera cada vez la más cercana, dos se
 * lo cambiarían sin fin (la que va de camino a una escalera se aleja en planta). */
function guardian(sitio: object, libres: Bloque[], p: P): Bloque | undefined {
  const b = libres.find((x) => x.id === guardianes.get(sitio)) ?? mejorPor(libres, (x) => mide(x, p));
  if (b) guardianes.set(sitio, b.id);
  return b;
}

/** Anda tras su carro, a 6 m, mientras huye. */
function escoltar(batalla: Batalla, b: Bloque, id: string): void {
  const c = batalla.carros?.find((x) => x.id === id), q = c?.huye?.[0];
  if (!c || !q || c.dueno !== c.de) return;
  const n = mide(c, q) || 1, u = { x: (q.x - c.x) / n, y: (q.y - c.y) / n };
  poner(b, { mover: { x: c.x - u.x * 6, y: c.y - u.y * 6 }, rumbo: Math.atan2(u.y, u.x) });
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
  // en una plaza: los huecos del muro (las brechas y la empalizada tumbada) y la empalizada que golpean, cada uno con su normal hacia fuera
  const deEstacas = (e: NonNullable<Batalla['estacas']>[number]) => { const c = e.cajas[0]!; return { x: c.x, y: c.y, nx: -Math.sin(c.giro), ny: Math.cos(c.giro) }; };
  const huecos = [...(batalla.brechas ?? []), ...(batalla.estacas ?? []).filter((e) => e.vida <= 0).map(deEstacas)];
  // golpeadas: las que han perdido vida en los últimos 10 s (la vida no se recupera, y una que ya nadie toca no necesita guardia)
  const golpeadas = (batalla.estacas ?? []).filter((e) => e.vida > 0 && batalla.t - (e.golpe ?? -Infinity) < 10).map(deEstacas);
  const aPie = () => libres.filter((x) => x.tropa.velocidad < VELOCIDAD_CABALLERIA);
  // los huecos por los que entra el atacante: los que no le quedan mucho más lejos que la puerta más cercana (una brecha al otro lado de la plaza
  // es una vuelta de medio kilómetro); con ninguno, al muro
  // shortcut: en línea recta desde el medio de sus escuadras y con 150 m a mano, no por el camino; medirlo por el camino si escoge mal jugando
  const pie = lado === 'atacante' && (huecos.length || batalla.dentroDePlaza) ? aPie() : [], medio = pie.length ? { x: pie.reduce((t, x) => t + x.x, 0) / pie.length, y: pie.reduce((t, x) => t + x.y, 0) / pie.length } : null, aPuerta = medio && fuera.length ? Math.min(...fuera.map((p) => mide(medio, p.hoja))) : Infinity;
  // en una plaza, una puerta de fuera abierta o rota es un hueco más (en el fuerte, la toma `asaltar`)
  // (ninguna si a ninguna se llega a pie: se sigue por el muro)
  const abiertas = batalla.dentroDePlaza && !batalla.sinPuerta ? fuera.filter((p) => p.abierta || p.rota).map((p) => { const q = dePuerta(p, 1); return { x: p.hoja.x, y: p.hoja.y, nx: q.x - p.hoja.x, ny: q.y - p.hoja.y }; }) : [];
  const porHueco = medio ? [...huecos, ...abiertas].filter((h) => mide(medio, h) <= aPuerta + 150) : [];
  if (lado === 'defensor') salirAlAriete(batalla, libres, tareas);
  // el defensor: una escuadra en Guardia por dentro de cada hueco y de cada trozo de empalizada que golpean, antes que las puertas
  if (lado === 'defensor') for (const h of [...huecos, ...golpeadas]) {
    const sitio = { x: h.x - h.nx * IA.puerta, y: h.y - h.ny * IA.puerta }, b = mejorPor(aPie(), (x) => mide(x, sitio));
    if (!b) break;
    libres.splice(libres.indexOf(b), 1);
    tareas.set(b, guardia(sitio));
  }
  // la cabeza de cada escala que el atacante apoya o tiene apoyada, antes que las puertas: una escuadra, a tirarla
  if (lado === 'defensor') for (const e of batalla.escalas ?? []) {
    if (e.estado !== 'apoyando' && e.estado !== 'puesta') continue;
    const b = guardian(e, libres.filter((x) => x.tropa.velocidad < VELOCIDAD_CABALLERIA), e.sitio!);
    if (!b) break;
    libres.splice(libres.indexOf(b), 1);
    tareas.set(b, { meta: cabezaDe(e.sitio!), radio: IA.carga, piso: 2 });
  }
  // y una al paso del muro adonde va cada torre de asedio, o donde está arrimada
  if (lado === 'defensor') for (const t of batalla.torres ?? []) {
    const s = t.sitio === undefined || t.estado === 'rota' ? undefined : batalla.pisos!.obra.asedio[t.sitio];
    const b = s && guardian(t, libres.filter((x) => x.tropa.velocidad < VELOCIDAD_CABALLERIA), s);
    if (!s || !b) continue;
    libres.splice(libres.indexOf(b), 1);
    tareas.set(b, { meta: { x: s.x, y: s.y }, radio: IA.carga, piso: 2 });
  }
  if (fuera.length && lado === 'defensor') for (const p of fuera) {
    const b = guardian(p, libres, p.hoja);
    if (!b) break;
    libres.splice(libres.indexOf(b), 1);
    tareas.set(b, guardia(dePuerta(p, -IA.puerta)));
  }
  // el atacante: por un hueco, si lo hay (sin escalas ni torres: va a por las banderas); si no, contra la empalizada, cada escuadra de a pie al
  // trozo más cercano, pegada a él por fuera; con muro de piedra, al asalto
  // el ariete, a la puerta: contra la empalizada, antes que ella (dejándole una escuadra); con muro de piedra, con la que quede del asalto
  if (lado === 'atacante' && !porHueco.length && batalla.estacas?.length) embestidas(batalla, libres, tareas, 1);
  if (lado === 'atacante' && !porHueco.length && batalla.estacas?.length) for (const b of aPie()) {
    const e = mejorPor(batalla.estacas.filter((x) => x.vida > 0), (x) => mide(b, x.cajas[0]!));
    if (!e) break;
    const h = deEstacas(e), c = e.cajas[0]!, d = c.fondo / 2 + fondo(b) / 2 + 0.6;
    tareas.set(b, { meta: { x: h.x + h.nx * d, y: h.y + h.ny * d }, radio: IA.carga, pegada: true });
    libres.splice(libres.indexOf(b), 1);
  }
  else if (lado === 'atacante' && batalla.pisos && !porHueco.length) {
    // los que ya van con él no los coge el asalto; las demás, primero para él
    embestidas(batalla, libres, tareas, Infinity);
    asaltar(batalla, libres, tareas);
    embestidas(batalla, libres, tareas, 0);
  }
  // con hueco ya no se coge más material, pero las que llevan escalas o empujan una torre acaban de ponerlas, y se sube por ellas
  if (lado === 'atacante' && batalla.pisos && porHueco.length) {
    embestidas(batalla, libres, tareas, Infinity, true);
    asaltar(batalla, libres, tareas, false);
  }
  // con hueco, los de fuera, primero a su boca, a 20 m (un camino por el campo); de allí, a por las banderas: así no buscan todos a la vez el
  // camino por las calles hasta ellas
  // (menos la que guarda su base, la misma siempre: si no, iba y venía entre las dos órdenes a 45 m del hueco)
  const enSuBase = new Map((porHueco.length ? batalla.banderas ?? [] : []).filter((f) => f.de === lado).map((f) => [f, guardian(f, libres, f)]));
  if (porHueco.length) for (const b of aPie()) {
    if ([...enSuBase.values()].includes(b)) continue;
    const h = mejorPor(porHueco, (x) => mide(b, x))!, boca = { x: h.x + h.nx * 20, y: h.y + h.ny * 20 };
    // ya en lo alto del muro, en el hueco (de 55 m) o cerca: a por las banderas; medido al hueco y no a la boca, para no ir y venir de una orden a otra en su borde
    if (batalla.dentroDePlaza?.(b) || pisoDe(b) === 2 || mide(b, h) <= 45) continue;
    tareas.set(b, { meta: boca, radio: IA.carga });
    libres.splice(libres.indexOf(b), 1);
  }
  if (romper && lado === 'atacante' && !porHueco.length && !batalla.sinPuerta) {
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
      const b = libres.find((x) => x === enSuBase.get(f)) ?? mejorPor(libres, (x) => mide(x, f))!;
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
  // a una meta de lo alto del muro no se ha llegado mientras no se esté arriba: la tolerancia cabe en media escala
  else poner(b, sitio && (mide(b, sitio) > (t.pegada ? 0.5 : IA.tolerancia) || (t.piso && pisoDe(b) !== t.piso)) ? { mover: sitio, ...(t.piso && { piso: t.piso }) } : { quieto: true });
}

/** Las puertas que manda la IA de `lado`: el defensor, las de fuera cerradas y las de dentro abiertas mientras tenga la X (en la ciudadela,
 * todas las suyas menos la base: caída una de la ciudad, cierra el fuerte); el atacante, la que gane, abierta. */
function mandarPuertas(batalla: Batalla, lado: Lado): void {
  const conX = !batalla.banderas?.some((f) => f.de === 'defensor' && !f.base && f.dueno !== 'defensor');
  for (const p of batalla.puertas!) {
    if (p.dueno !== lado || p.rota) continue;
    const abierta = lado === 'atacante' || (!p.fuera && conX) || salidas.get(batalla) === p.id;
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
    ...(batalla.torres ?? []).flatMap((t) => (t.estado !== 'rota' && !t.ariete ? [t.sitio !== undefined ? asedio[t.sitio]! : mejorPor(asedio, (s) => mide(s, t))!] : [])),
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

/** Lo que dejan libre los tiradores a cada lado de una puerta abierta (m). */
const BOCA_LIBRE = 8;

/** Tiradores: no cargan. Disparan al enemigo más cercano a su alcance; mejor uno que no esté trabado con los suyos. Si no tienen a quién, se
 * quedan detrás del cuerpo a cuerpo más cercano, mirando hacia el enemigo. Donde hay puertas, para no taparlas, cada uno detrás de uno
 * distinto mientras haya (`seguidos`, los ya elegidos), y en la boca de una abierta no se paran a tirar. */
function tirador(batalla: Batalla, b: Bloque, aliados: Bloque[], enemigos: Bloque[], trabadosConAliados: Set<Bloque>, seguidos: Bloque[]): void {
  [b.guardia, b.escaramuza] = [false, true];
  const municion = b.tropa.combate.municion!, alcance = b.tropa.combate.alcance;
  const dist = (e: Bloque) => distancia(b, e);
  const blancos = (b.tiros ?? municion) > 0 ? enemigos.filter((e) => dist(e) <= alcance) : [];
  // Víctor puede cambiarlo: si todos los que alcanza están trabados con los suyos, dispara al más cercano igualmente
  const blanco = mejorPor(blancos.filter((e) => !trabadosConAliados.has(e)), dist) ?? mejorPor(blancos, dist);
  const estorba = batalla.puertas?.some((p) => (p.abierta || p.rota) && mide(b, p.torreon) <= p.torreon.fondo / 2 + BOCA_LIBRE);
  if (blanco && !estorba) return poner(b, { atacar: blanco.id });
  const cuerpos = aliados.filter((a) => !esDeTiro(a.tropa) && !a.sinFuerza && pisoDe(a) === 1), sueltos = batalla.puertas ? cuerpos.filter((a) => !seguidos.includes(a)) : [], cuerpo = mejorPor(sueltos.length ? sueltos : cuerpos, (a) => mide(a, b));
  // sin cuerpo a cuerpo al que seguir, va hacia el enemigo más cercano y se para a su alcance
  if (!cuerpo) return poner(b, { atacar: mejorPor(enemigos, dist)!.id });
  seguidos.push(cuerpo);
  const e = mejorPor(enemigos, (x) => mide(x, cuerpo))!, n = mide(e, cuerpo) || 1, u = { x: (e.x - cuerpo.x) / n, y: (e.y - cuerpo.y) / n };
  const atras = (fondo(cuerpo) + fondo(b)) / 2 + IA.detras, detras = { x: cuerpo.x - u.x * atras, y: cuerpo.y - u.y * atras }, sitio = !batalla.pisos || pisable(batalla, detras) ? detras : copia(cuerpo);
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
  if ((b.cambiando ?? 0) > 0 || b.vigia?.fija) return;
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

// ─────────────────────────── el asalto al muro (fase 4) ───────────────────────────

/** Las cifras del asalto, por ajustar jugando. `cerca`: a cuántos m de un sitio se cuentan sus defensores; `lejos`: cuánto más lejos que el
 * tramo más cercano puede irse a buscar uno; `aparte`: a menos de tantos m de otra vía, un tramo cuenta como el mismo; `defendido`: con tantos
 * defensores, al llegar se busca otro (una vez) a menos de `cambio` m; `subir`: a cuántos m de una subida está la escuadra que sube por ella. */
const ASALTO = { cerca: 20, lejos: 120, aparte: 40, defendido: 8, cambio: 60, subir: 70 };

/** El tramo que tiene pensado cada juego de escalas de la IA, y si ya cambió de tramo. */
const planes = new WeakMap<Escala, { p: P; cambio: boolean }>();
const pisaFuera = new WeakMap<object, (p: P) => boolean>();
/** Los hombres del defensor en lo alto del muro a `ASALTO.cerca` m de `p`. */
const defensores = (batalla: Batalla, p: P) =>
  batalla.bloques.reduce((n, b) => n + (b.lado === 'defensor' && activo(b) && pisoDe(b) & 2 && mide(b, p) <= ASALTO.cerca ? (b.hombres?.length ?? b.soldados) : 0), 0);
/** ¿La manda la IA? */
const deIa = (batalla: Batalla, id: string | undefined) => !!id && 'ia' in (batalla.bloques.find((b) => b.id === id)?.mando ?? {});

/** Los sitios por donde ya va o entra el asalto: los tramos de las escalas, los sitios de las torres y las puertas que golpea. */
function vias(batalla: Batalla, sin?: Escala): P[] {
  const asedio = batalla.pisos!.obra.asedio;
  return [
    ...(batalla.escalas ?? []).flatMap((e) => (e === sin ? [] : e.sitio ? [e.sitio] : planes.has(e) ? [planes.get(e)!.p] : [])),
    ...(batalla.torres ?? []).flatMap((t) => (t.sitio !== undefined && t.estado !== 'rota' ? [asedio[t.sitio]!] : [])),
  ];
}

/** El tramo del muro de fuera adonde lleva `b` su juego `e`: de los que valen, el de menos defensores, sin irse mucho más lejos que el más
 * cercano y lejos de las otras vías, para que la defensa se reparta; con `cerca` de, solo a menos de `ASALTO.cambio` m de él. */
function elegirTramo(batalla: Batalla, b: Bloque, e: Escala, cerca?: P): P | undefined {
  const q = batalla.pisos!, pisa = pisaFuera.get(q) ?? pisaEn(q.suelo.noSePisa), otras = vias(batalla, e);
  pisaFuera.set(q, pisa);
  const puestas = [...(batalla.escalas ?? []).flatMap((x) => (x !== e && x.sitio ? [x.sitio] : [])), ...reservados(batalla.torres, q.obra.asedio)];
  const valen = q.muros.filter((m) => m.fuera && (!cerca || mide(m, cerca) <= ASALTO.cambio) && sitioDeEscala(q.obra, q.dentro, pisa, m, puestas)?.vale);
  if (!valen.length) return undefined;
  const d0 = Math.min(...valen.map((m) => mide(b, m)));
  return mejorPor(valen.filter((m) => mide(b, m) <= d0 + ASALTO.lejos), (m) => defensores(batalla, m) * 30 + mide(b, m) * 0.3 + (otras.some((o) => mide(o, m) < ASALTO.aparte) ? 200 : 0));
}

/** La puerta que el defensor de la IA abre para salir a por el ariete (`salirAlAriete`). */
const salidas = new WeakMap<Batalla, string>();
/** Adónde mandó cada ariete el atacante de la IA (la puerta). */
const embestidos = new WeakMap<object, string>();

/** El defensor de la IA contra el ariete que golpea una de sus puertas (docs/Batallas_Por_Individuos.md, «El ariete»): sus tiradores le tiran
 * (`blancoDeTiro`) y, si tiene otra puerta de fuera, la abre y sale por ella su escuadra de a pie más cercana, a por los que lo empujan. */
function salirAlAriete(batalla: Batalla, libres: Bloque[], tareas: Map<Bloque, Tarea>): void {
  salidas.delete(batalla);
  const t = batalla.torres?.find((x) => x.ariete && x.golpea), g = t && batalla.puertas!.find((p) => p.id === t.golpea);
  const salida = g && mejorPor(batalla.puertas!.filter((p) => p.fuera && p !== g && p.dueno === 'defensor' && !p.rota), (p) => mide(p.hoja, t));
  const b = salida && mejorPor(libres.filter((x) => x.tropa.velocidad < VELOCIDAD_CABALLERIA), (x) => mide(x, t));
  if (!b) return;
  salidas.set(batalla, salida.id);
  libres.splice(libres.indexOf(b), 1);
  tareas.set(b, { meta: copia(t), radio: IA.carga });
}

/** El ariete del atacante de la IA: el que empuja, a la puerta de fuera cerrada más cercana a él; el parado, la escuadra de a pie más cercana,
 * si le quedan otras `deja`; sin puertas de fuera cerradas (con una rota o suya), lo sueltan. Lo que no se toca: lo que coge o empuja una escuadra de un humano. */
function embestidas(batalla: Batalla, libres: Bloque[], tareas: Map<Bloque, Tarea>, deja: number, hueco = false): void {
  // con un hueco o una puerta de fuera ya rota o suya, ya hay por dónde entrar: el ariete no sirve (la que abre el defensor para salir, sí cuenta)
  const fuera = (batalla.puertas ?? []).filter((p) => p.fuera), cerradas = hueco || fuera.some((p) => p.rota || p.dueno === 'atacante') ? [] : fuera.filter((p) => !p.abierta);
  const aPie = () => libres.filter((x) => x.tropa.velocidad < VELOCIDAD_CABALLERIA && pisoDe(x) !== 2);
  const tomar = (b: Bloque) => (libres.splice(libres.indexOf(b), 1), tareas.set(b, { radio: 0, asalto: true }));
  for (const t of batalla.torres ?? []) {
    if (!t.ariete || t.estado === 'rota') continue;
    const b = libres.find((x) => x.id === (t.estado === 'empujada' ? t.lleva : t.cogiendo));
    if (b && t.estado === 'empujada' && !cerradas.length) Object.assign(t, { estado: 'parada', lleva: undefined });
    else if (b) {
      tomar(b);
      const p = t.estado === 'empujada' && !t.golpea ? mejorPor(cerradas, (q) => mide(q.hoja, t))! : undefined;
      // a la puerta; y otra vez si ya llegó sin tocarla (se paró antes)
      if (p && (embestidos.get(t) !== p.id || 'quieto' in b.orden) && !embestir(batalla, null, b.id, p.id)) embestidos.set(t, p.id);
    } else if (t.estado === 'parada' && cerradas.length && !(t.cogiendo && !deIa(batalla, t.cogiendo)) && aPie().length > deja) {
      const c = mejorPor(aPie(), (x) => mide(x, t))!;
      if (!empujarTorre(batalla, null, c.id, t.id)) tomar(c);
    }
  }
}

/** El reparto del atacante de la IA en una batalla con muro (docs/Batallas_Por_Individuos.md, «La máquina que ataca»): una escuadra de a pie por
 * torre, una por juego de escalas mientras quede alguna más para la puerta; las que llegan arriba limpian la cabeza de su subida y toman el
 * torreón de la puerta más cercana (que entonces se abre, `mandarPuertas`); la caballería espera fuera a que haya una puerta abierta. Lo
 * que no se toca: lo que coge o lleva una escuadra de un humano. */
function asaltar(batalla: Batalla, libres: Bloque[], tareas: Map<Bloque, Tarea>, coge = true): void {
  const q = batalla.pisos!, asedio = q.obra.asedio, aPie = () => libres.filter((x) => x.tropa.velocidad < VELOCIDAD_CABALLERIA);
  const tomar = (b: Bloque | undefined, t: Tarea = { radio: 0, asalto: true }) => b && (libres.splice(libres.indexOf(b), 1), tareas.set(b, t));
  const libre = (id: string | undefined) => libres.find((x) => x.id === id);
  // a por una torre o un juego, a la carrera mientras no haya enemigos cerca
  const tranquila = (b: Bloque) => !batalla.bloques.some((e) => e.lado !== b.lado && activo(e) && distancia(b, e) <= IA.formar);
  const aCarrera = (b: Bloque) => void ('mover' in b.orden && (b.orden.correr = tranquila(b)));
  // las torres: la que empuja, a su sitio; la parada, la escuadra de a pie más cercana
  for (const t of batalla.torres ?? []) {
    if (t.estado === 'rota' || t.estado === 'arrimada' || t.ariete) continue;
    const b = libre(t.estado === 'empujada' ? t.lleva : t.cogiendo);
    if (b) {
      tomar(b);
      // (a por ella o a su sitio, otra vez si un choque la paró)
      if (t.estado === 'parada' && 'quieto' in b.orden) empujarTorre(batalla, null, b.id, t.id, tranquila(b));
      if (t.estado === 'parada') aCarrera(b);
      if (t.estado === 'empujada' && (t.sitio === undefined || 'quieto' in b.orden)) arrimarTorre(batalla, null, b.id, t.sitio ?? asedio.indexOf(mejorPor(asedio, (s) => mide(s, t))!));
    } else if (coge && t.estado === 'parada' && !(t.cogiendo && !deIa(batalla, t.cogiendo)) && aPie().length > 1) {
      const c = mejorPor(aPie(), (x) => mide(x, t))!;
      if (!empujarTorre(batalla, null, c.id, t.id, tranquila(c))) tomar(c);
    }
  }
  // las escalas: la que lleva, a su tramo (y, al llegar defendido, a otro mejor cerca, una vez); la tirada, la escuadra de a pie más cercana
  for (const e of batalla.escalas ?? []) {
    if (e.estado === 'rota' || e.estado === 'puesta') continue;
    // la que va a por un juego tirado desde lo alto del muro no llega a él: lo deja para otra
    if (e.estado === 'suelo' && libre(e.cogiendo) && pisoDe(libre(e.cogiendo)!) === 2) e.cogiendo = undefined;
    const b = libre(e.estado === 'suelo' ? e.cogiendo : e.lleva);
    if (b) {
      tomar(b);
      if (e.estado === 'suelo' && 'quieto' in b.orden) cogerEscala(batalla, null, b.id, e.id, tranquila(b));
      if (e.estado === 'suelo') aCarrera(b);
      const plan = planes.get(e);
      if (e.estado === 'llevada' && (!e.sitio || 'quieto' in b.orden)) {
        const p = elegirTramo(batalla, b, e);
        if (p && !escalarMuro(batalla, null, b.id, p)) planes.set(e, { p, cambio: false });
      } else if (e.estado === 'llevada' && plan && !plan.cambio && e.sitio && mide(b, pieDe(e.sitio)) < 40 && defensores(batalla, plan.p) >= ASALTO.defendido) {
        const p = elegirTramo(batalla, b, e, plan.p);
        plan.cambio = true;
        if (p && defensores(batalla, p) * 2 <= defensores(batalla, plan.p) && !escalarMuro(batalla, null, b.id, p)) plan.p = p;
      }
    } else if (coge && e.estado === 'suelo' && !(e.cogiendo && !deIa(batalla, e.cogiendo)) && aPie().length > 1) {
      const c = mejorPor(aPie().filter((x) => pisoDe(x) !== 2), (x) => mide(x, e));
      if (c && !cogerEscala(batalla, null, c.id, e.id, tranquila(c))) tomar(c);
    }
  }
  const subidas = [
    ...(batalla.escalas ?? []).flatMap((e) => (e.estado === 'puesta' && e.lado !== 'defensor' ? [{ de: e as object, pie: pieDe(e.sitio!), arriba: cabezaDe(e.sitio!) }] : [])),
    ...(batalla.torres ?? []).flatMap((t) => (t.estado === 'arrimada' ? [{ de: t as object, pie: { x: t.x, y: t.y }, arriba: fueraDe(asedio[t.sitio!]!, -3) }] : [])),
  ];
  // arriba: con defensores cerca, a por ellos; si no, al torreón de la puerta de fuera más cercana que no es suya
  const cerradas = (batalla.puertas ?? []).filter((p) => p.fuera && !p.rota && p.dueno !== 'atacante');
  // y la que ya iba a un torreón sigue hasta él aunque su camino pise una subida o el suelo: si no, ahí la mandaban a una escala o a la puerta, y
  // al volver arriba otra vez al torreón, sin fin
  const aTorreon = (b: Bloque) => 'mover' in b.orden && b.orden.piso === 2 && cerradas.some((p) => mide((b.orden as { mover: P }).mover, p.torreon) < 1);
  for (const b of aPie().filter((x) => (pisoDe(x) === 2 || aTorreon(x)))) {
    subieron.add(b);
    if (batalla.bloques.some((d) => d.lado === 'defensor' && activo(d) && pisoDe(d) & 2 && distancia(b, d) <= ASALTO.cerca)) tomar(b, { radio: ASALTO.cerca + 10 });
    else if (cerradas.length) tomar(b, { meta: copia(mejorPor(cerradas, (p) => mide(b, p.torreon))!.torreon), radio: ASALTO.cerca, piso: 2 });
  }
  // abajo: por cada subida suya (escala puesta o torre arrimada), la escuadra de a pie más cercana, si está a mano, sube a lo alto del muro
  for (const s of subidas) {
    const b = guardian(s.de, aPie().filter((x) => !subieron.has(x) && mide(x, s.pie) <= ASALTO.subir), s.pie);
    if (b) tomar(b, { meta: s.arriba, radio: 15, piso: 2 });
  }
  // la caballería, fuera, junto a su bandera, mientras no haya una puerta de fuera abierta o rota
  const base = batalla.banderas?.find((f) => f.de === 'atacante');
  if (coge && base && !(batalla.puertas ?? []).some((p) => p.fuera && (p.abierta || p.rota)))
    for (const b of libres.filter((x) => x.tropa.velocidad >= VELOCIDAD_CABALLERIA)) tomar(b, { puesto: copia(base), radio: REGLAS.guardia.radio });
}

/** Los tiradores del atacante de la IA en una batalla con muro: sin nadie a tiro, se acercan a la vía más cercana del asalto hasta tener a tiro lo
 * alto del muro de allí, desde fuera; con alguien a tiro, tiran como siempre (`tirador`). Devuelve si se ocupó. */
function cubrir(batalla: Batalla, b: Bloque, enemigos: Bloque[]): boolean {
  const alcance = b.tropa.combate.alcance;
  if ((b.tiros ?? b.tropa.combate.municion!) <= 0 || enemigos.some((e) => distancia(b, e) <= alcance)) return false;
  // ya abierta una puerta, entran tras los suyos (`tirador`)
  if ((batalla.puertas ?? []).some((p) => p.fuera && (p.abierta || p.rota))) return false;
  const v = mejorPor(vias(batalla), (p) => mide(b, p));
  if (!v) return false;
  // desde fuera: del lado del campo, en la recta de la vía a la escuadra o, si ahí no se pisa (una casa), al lado, a la misma distancia
  const g = Math.atan2(b.y - v.y, b.x - v.x), sitio = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.8, -0.8].map((a) => ({ x: v.x + Math.cos(g + a) * alcance * 0.8, y: v.y + Math.sin(g + a) * alcance * 0.8 })).find((p) => pisable(batalla, p));
  if (!sitio) return false;
  [b.guardia, b.escaramuza] = [false, true];
  poner(b, mide(b, sitio) > IA.tolerancia ? { mover: sitio } : { quieto: true });
  return true;
}

