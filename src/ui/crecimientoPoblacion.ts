// Cómo se está moviendo la población de la plaza y por qué (Víctor, 2026-12-13: «qué la está afectando… sin tocar al motor»). El motor no manda el ritmo:
// se rehace aquí su cuenta de cada minuto (`Poblacion::crecer` y `Poblacion::nutrir`, crates/asentamiento/src/poblacion.rs) con lo que ya llega de la plaza
// (población, sitio en las casas, nutrición, comida, raciones, orden, políticas y lo que come) y con los bloques del balance (`POBLACION`, `BIENES_DE_CONSUMO`,
// `POLITICA_CATALOGO`). Lo usan el sello de la población del blasón y la pestaña Población de la ventana de la plaza.
import { bloqueDeDatos, catalogoDePoliticas } from '../apiCliente';
import type { Asentamiento } from '../tiposDominio';
import { ahora, miles } from './juegoVisual';
import { poblacionDePlaza } from './panelCentro';

/** Las tres clases, en el orden del motor. */
export const CLASES_POB = [
  { id: 'pesants', icono: '🌾', nombre: 'Pesants' },
  { id: 'artesanos', icono: '⚒️', nombre: 'Artesanos' },
  { id: 'nobleza', icono: '👑', nombre: 'Nobleza' },
] as const;

interface ReglasPob {
  pesants?: { tasaCrecimientoBase?: number }; empujeFundacion?: { tasaCrecimientoPesants?: number }; artesanos?: { tasaCrecimientoBase?: number }; nobleza?: { tasaCrecimientoBase?: number };
  hambre?: { factorCrecimientoMinimo?: number; fraccionMuertePorMinutoHambre?: number; fraccionMuertePorMinutoHambreNobleza?: number };
}
interface BienDeConsumo { modificador?: number; clases?: string[] }

const ESTADO_NOMBRE: Record<string, string> = { bien: 'Bien alimentada', leve: 'Escasez leve', moderada: 'Escasez moderada', grave: 'Escasez grave', hambruna: 'Hambruna' };
const ORDEN_NOMBRE: Record<string, string> = { prosperidad: 'Prosperidad', estabilidad: 'Estabilidad', normalidad: 'Normalidad', tension: 'Tensión', descontento: 'Descontento', insurgencia: 'Insurgencia', rebelion: 'Rebelión', colapso: 'Colapso' };
const POLITICA_NOMBRE: Record<string, string> = { bonanza: 'Bonanza', normal: 'Normal', austeridad: 'Austeridad', racionamiento: 'Racionamiento' };
const BIEN_ICONO: Record<string, string> = { pan: '🍞', carne: '🥩', queso: '🧀', vino: '🍷', cerveza: '🍺', aceite: '🫒', aceiteSesamo: '🌰' };
const BIEN_NOMBRE: Record<string, string> = { pan: 'Pan', carne: 'Carne', queso: 'Queso', vino: 'Vino', cerveza: 'Cerveza', aceite: 'Aceite', aceiteSesamo: 'Aceite de sésamo' };
/** Los bienes que se proponen en «Podría ayudar» cuando no se comen: uno por clase, el de más salto. */
const BIENES_QUE_AYUDAN = ['pan', 'queso', 'vino'];

/** Lo que mueve la población: título, cifra (`×0,9`, `no crece`…), una línea y su multiplicador (`null`: no lo es, como la muerte por hambre). */
export interface FactorPob { titulo: string; valor: string; nota: string; m: number | null }

export interface MovimientoPob {
  /** Almas por minuto de cada clase (negativo: mueren). */
  porClase: [number, number, number];
  total: number;
  /** ▲ crece, ⚠ no crece, ▼ baja. */
  tendencia: 'sube' | 'quieta' | 'baja';
  /** Por qué no crece, cuando no crece (para el sello). */
  motivo: string;
  ayuda: FactorPob[];
  frena: FactorPob[];
  podria: FactorPob[];
  /** El índice en `frena` del que más frena (el de multiplicador más bajo); −1 si no frena nada. */
  clave: number;
}

const coma = (n: number, d = 2): string => (+n.toFixed(d)).toLocaleString('es-ES', { maximumFractionDigits: d });
const veces = (m: number): string => `×${coma(m)}`;

/** Las almas por minuto, como el motor: con 0,01 de precisión arriba y 0,001 abajo. */
export function textoRitmo(v: number): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  return `${v > 0 ? '+' : '−'}${coma(a, a < 0.01 ? 3 : a < 1 ? 2 : 1)}`;
}

/** El ritmo, la tendencia y lo que la mueve; `null` si no llega la población o aún no han llegado las reglas. */
export function movimientoDePoblacion(a: Asentamiento, alCargar?: () => void): MovimientoPob | null {
  const pob = poblacionDePlaza(a, alCargar);
  const reglas = bloqueDeDatos<ReglasPob>('POBLACION', alCargar);
  if (!pob || !reglas || !a.poblacion) return null;
  const hay = [a.poblacion.pesants, a.poblacion.artesanos, a.poblacion.nobleza];
  const cap = [pob.clases[0]?.sitio ?? null, pob.clases[1]?.sitio ?? null, pob.clases[2]?.sitio ?? 0];
  const nut = a.nutricionPoblacion ?? 100;
  const comida = a.comida;
  const estado = comida?.estado ?? 'bien';
  const recuperando = Boolean(comida?.enRecuperacion) || nut <= 0;
  const muere = Boolean(comida?.mortalidad);
  const minimo = reglas.hambre?.factorCrecimientoMinimo ?? 0.2;
  const fComida = minimo + (1 - minimo) * nut / 100;
  // el estado alimentario por el bonus de Bonanza: lo manda el motor (`multiplicador_crecimiento`)
  const fEstado = comida?.crecimiento ?? 1;
  const fOrden = a.ordenPublico?.factorDemografico ?? 1;
  const politicas = catalogoDePoliticas(alCargar)?.catalogo ?? [];
  const fPoliticas = (a.politicasActivas ?? []).reduce((m, x) => {
    const f = politicas.find((p) => p.id === x.politicaId)?.factorCrecimientoPoblacion;
    return typeof f === 'number' ? m * f : m;
  }, 1);
  // shortcut: la ocupación tras una conquista va a ×0,5 (`combate.ocupacion.factorCrecimiento` no llega al cliente) y los Aedas residentes no se cuentan; mejorar si llegan.
  const ocupada = (a.ocupacionHasta ?? 0) > ahora();
  const felicidad = fPoliticas * (ocupada ? 0.5 : 1);
  const bienes = bloqueDeDatos<{ bienes?: Record<string, BienDeConsumo> }>('BIENES_DE_CONSUMO', alCargar)?.bienes ?? {};
  // shortcut: un bien que se come cuenta entero (cobertura 1); el motor no manda la cobertura de cada bien. Mejorar si la manda.
  const comidos = Object.keys(a.comidaPoblacion ?? {}).filter((b) => (a.comidaPoblacion?.[b] ?? 0) > 0 && (bienes[b]?.modificador ?? 1) !== 1);
  const mBienes = CLASES_POB.map((c) => comidos.reduce((m, b) => ((bienes[b]?.clases ?? []).includes(c.id) ? m * (bienes[b]?.modificador ?? 1) : m), 1));
  // las primeras horas de la plaza (`empujeHastaMs`), los pesants crecen a la tasa del empuje de fundación (motor `Poblacion::crecer`)
  const empuje = (a.empujeHastaMs ?? 0) > ahora() ? reglas.empujeFundacion?.tasaCrecimientoPesants : undefined;
  const tasas = [empuje ?? reglas.pesants?.tasaCrecimientoBase ?? 0, reglas.artesanos?.tasaCrecimientoBase ?? 0, reglas.nobleza?.tasaCrecimientoBase ?? 0];
  const espacio = hay.map((h, i) => { const c = cap[i]; return c === null || c === undefined ? 1 : c <= 0 ? 0 : Math.max(0, Math.min(1, (c - h) / c)); });

  let porClase: number[];
  if (muere) {
    const f = [reglas.hambre?.fraccionMuertePorMinutoHambre ?? 0.0005, reglas.hambre?.fraccionMuertePorMinutoHambre ?? 0.0005, reglas.hambre?.fraccionMuertePorMinutoHambreNobleza ?? 0.0001];
    porClase = hay.map((h, i) => -h * f[i]!);
  } else if (recuperando) {
    porClase = [0, 0, 0];
  } else {
    porClase = hay.map((h, i) => h * tasas[i]! * fComida * espacio[i]! * felicidad * mBienes[i]! * fEstado * fOrden);
    // el techo del nivel solo recorta lo que iba a entrar
    const libre = Math.max(0, (pob.techo ?? Infinity) - pob.total);
    const bruto = porClase.reduce((t, x) => t + x, 0);
    if (bruto > libre && bruto > 0) porClase = porClase.map((x) => x * libre / bruto);
  }
  const total = porClase.reduce((t, x) => t + x, 0);
  const tendencia = total < 0 ? 'baja' : total > 0 ? 'sube' : 'quieta';

  // --- lo que la mueve
  const ayuda: FactorPob[] = [], frena: FactorPob[] = [], podria: FactorPob[] = [];
  const nombreEstado = ESTADO_NOMBRE[estado] ?? estado;
  // el plus de Bonanza va en su propia línea («Raciones: Bonanza»); aquí solo el estado
  if (fEstado >= 1 && estado === 'bien') ayuda.push({ titulo: nombreEstado, valor: veces(1), nota: 'Come todo lo que necesita.', m: 1 });
  else frena.push({ titulo: nombreEstado, valor: veces(fEstado), nota: fEstado > 0 ? 'Come menos de lo que necesita: crece a medias.' : 'Come tan poco que no crece nadie.', m: fEstado });
  if (recuperando) {
    const umbral = comida?.umbralRecuperacion ?? 40;
    frena.push({ titulo: 'Recuperándose del hambre', valor: 'no crece', nota: `La nutrición está en ${Math.round(nut)}: no vuelve a crecer hasta ${umbral}.${estado === 'bien' ? '' : ` Y con ${nombreEstado.toLowerCase()} no sube: hace falta que coma bien.`}`, m: 0 });
  } else if (fComida < 1) frena.push({ titulo: `Nutrición ${Math.round(nut)}`, valor: veces(fComida), nota: 'Crece más despacio hasta recuperarla.', m: fComida });
  else ayuda.push({ titulo: `Nutrición ${Math.round(nut)}`, valor: veces(1), nota: 'Llena.', m: 1 });
  if (muere) frena.push({ titulo: 'Muere gente de hambre', valor: 'mueren', nota: 'Hambruna y apenas llega comida: se para en cuanto coma algo más.', m: null });
  for (const b of comidos) {
    const cls = CLASES_POB.filter((c) => (bienes[b]?.clases ?? []).includes(c.id)).map((c) => c.nombre);
    ayuda.push({ titulo: `${BIEN_ICONO[b] ?? ''} ${BIEN_NOMBRE[b] ?? b} en la mesa`.trim(), valor: veces(bienes[b]?.modificador ?? 1), nota: cls.length >= 3 ? 'Las tres clases.' : `${cls.join(', ')}.`, m: bienes[b]?.modificador ?? 1 });
  }
  for (const b of BIENES_QUE_AYUDAN.filter((x) => !comidos.includes(x) && bienes[x])) {
    const cls = CLASES_POB.filter((c) => (bienes[b]?.clases ?? []).includes(c.id)).map((c) => c.nombre);
    podria.push({ titulo: `${BIEN_ICONO[b] ?? ''} Con ${(BIEN_NOMBRE[b] ?? b).toLowerCase()}`, valor: veces(bienes[b]?.modificador ?? 1), nota: `${cls.join(', ')} crecerían más.`, m: bienes[b]?.modificador ?? 1 });
  }
  const politica = comida?.politica ?? 'normal';
  if (politica === 'austeridad' || politica === 'racionamiento') frena.push({ titulo: `Raciones: ${POLITICA_NOMBRE[politica]}`, valor: 'menos comida', nota: politica === 'austeridad' ? 'La ración baja y la nutrición lo nota.' : 'Se come mucho menos de lo que se necesita.', m: null });
  if (politica === 'bonanza' && fEstado > 1) ayuda.push({ titulo: 'Raciones: Bonanza', valor: veces(comida?.bonusBonanza ?? fEstado), nota: 'Sobra comida: crece más.', m: comida?.bonusBonanza ?? fEstado });
  if (politica === 'normal' && estado === 'bien') podria.push({ titulo: 'Raciones: Bonanza', valor: 'más', nota: 'Si sobra comida, crece más.', m: null });
  if (a.ordenPublico) {
    const nombre = `Orden: ${ORDEN_NOMBRE[a.ordenPublico.estado] ?? a.ordenPublico.estado}`;
    if (fOrden > 1) ayuda.push({ titulo: nombre, valor: veces(fOrden), nota: 'La plaza está contenta.', m: fOrden });
    else if (fOrden < 1) frena.push({ titulo: nombre, valor: veces(fOrden), nota: 'El descontento frena el crecimiento.', m: fOrden });
    if (a.ordenPublico.estado !== 'prosperidad') podria.push({ titulo: 'Orden: Prosperidad', valor: 'más', nota: 'Con la plaza en prosperidad crece más.', m: null });
  }
  if (fPoliticas > 1) ayuda.push({ titulo: 'Políticas', valor: veces(fPoliticas), nota: 'Las políticas en vigor la hacen crecer más.', m: fPoliticas });
  else if (fPoliticas < 1) frena.push({ titulo: 'Políticas', valor: veces(fPoliticas), nota: 'Alguna política en vigor frena el crecimiento.', m: fPoliticas });
  if (empuje !== undefined && reglas.pesants?.tasaCrecimientoBase) ayuda.push({ titulo: '🌱 Empuje de la fundación', valor: veces(empuje / reglas.pesants.tasaCrecimientoBase), nota: 'Plaza recién fundada: los pesants crecen más deprisa.', m: empuje / reglas.pesants.tasaCrecimientoBase });
  if (ocupada) frena.push({ titulo: 'Ocupada tras la conquista', valor: veces(0.5), nota: 'Crece a la mitad hasta que acabe la ocupación.', m: 0.5 });
  CLASES_POB.forEach((c, i) => {
    const sitio = cap[i];
    if (sitio === null || sitio === undefined || (i === 2 && hay[i] === 0 && sitio === 0)) return;
    const casa = i === 2 ? 'el Palacio' : 'las Viviendas';
    if (hay[i]! >= sitio) frena.push({ titulo: `Sitio para ${c.nombre}`, valor: 'lleno', nota: `${miles(hay[i]!)} de ${miles(sitio)}: ${casa} ${i === 2 ? 'está lleno' : 'están llenas'}.`, m: 0 });
    else if (espacio[i]! < 0.1) frena.push({ titulo: `Sitio para ${c.nombre}`, valor: veces(espacio[i]!), nota: `${miles(hay[i]!)} de ${miles(sitio)}: ${casa} casi ${i === 2 ? 'lleno' : 'llenas'}.`, m: espacio[i]! });
  });
  if (pob.techo !== undefined) {
    if (pob.total >= pob.techo) frena.push({ titulo: `Techo del nivel ${a.nivel}`, valor: 'lleno', nota: `${miles(pob.techo)}: hay que subir de nivel para crecer más.`, m: 0 });
    else if (pob.total < pob.techo * 0.8) ayuda.push({ titulo: `Techo del nivel ${a.nivel}`, valor: 'lejos', nota: `${miles(pob.techo)}: no frena.`, m: 1 });
  }
  let clave = -1, menor = Infinity;
  frena.forEach((f, i) => { if (f.m !== null && f.m < menor) { menor = f.m; clave = i; } });
  if (muere) clave = frena.findIndex((f) => f.titulo === nombreEstado);
  const motivo = tendencia !== 'quieta' ? '' : clave >= 0 ? frena[clave]!.titulo : 'no crece';
  return { porClase: porClase as [number, number, number], total, tendencia, motivo, ayuda, frena, podria, clave };
}
