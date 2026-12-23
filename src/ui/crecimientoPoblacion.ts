// Cómo se está moviendo la población de la plaza y por qué (Víctor, 2026-12-13: «qué la está afectando… sin tocar al motor»). El motor no manda el ritmo:
// se rehace aquí su cuenta de cada minuto (`Poblacion::crecer` y `Poblacion::nutrir`, crates/asentamiento/src/poblacion.rs) con lo que ya llega de la plaza
// (población, sitio en las casas, nutrición, comida, raciones, orden, políticas y lo que come) y con los bloques del balance (`POBLACION`, `BIENES_DE_CONSUMO`,
// `POLITICA_CATALOGO`). Lo usan el sello de la población del blasón y la pestaña Población de la ventana de la plaza.
import { bloqueDeDatos, catalogoDePoliticas } from '../apiCliente';
import { RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento } from '../tiposDominio';
import type { VentanaPlaza } from './ganchos';
import { ahora, miles } from './juegoVisual';
import { nombreDeTramo } from './ordenPublico';
import { poblacionDePlaza } from './panelCentro';
import { NOMBRE_ESTADO, NOMBRE_POLITICA } from './raciones';
import { romano } from './ventanaHeroeAjeno';

/** Las tres clases, en el orden del motor: cómo se llama su grupo. */
const CLASES_POB = [['pesants', 'campesinos'], ['artesanos', 'artesanos'], ['nobleza', 'nobles']] as const;

interface ReglasPob {
  pesants?: { tasaCrecimientoBase?: number }; empujeFundacion?: { tasaCrecimientoPesants?: number }; artesanos?: { tasaCrecimientoBase?: number }; nobleza?: { tasaCrecimientoBase?: number };
  hambre?: { factorCrecimientoMinimo?: number; fraccionMuertePorMinutoHambre?: number; fraccionMuertePorMinutoHambreNobleza?: number };
}
interface BienDeConsumo { modificador?: number; clases?: string[] }

/** Los bienes que se proponen en «Qué ayudaría» cuando no se comen: uno por clase, el de más salto. */
const BIENES_QUE_AYUDAN = ['pan', 'queso', 'vino'];

/** Lo que mueve la población: su dibujo, su nombre, su cifra (`×0,9`, `nadie`…), una línea, su multiplicador (`null`: no lo es, como la muerte por hambre) y la ventana donde se cambia. */
export interface FactorPob { id: string; titulo: string; valor: string; nota: string; m: number | null; ir?: [VentanaPlaza, string?] }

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
  const politicas = (catalogoDePoliticas(alCargar)?.catalogo ?? []).flatMap((x) => {
    const f = x.factorCrecimientoPoblacion;
    return typeof f === 'number' && f !== 1 && a.politicasActivas?.some((y) => y.politicaId === x.id) ? [{ id: x.id, nombre: x.nombre, f }] : [];
  });
  const fPoliticas = politicas.reduce((m, x) => m * x.f, 1);
  // shortcut: la ocupación tras una conquista va a ×0,5 (`combate.ocupacion.factorCrecimiento` no llega al cliente) y los Aedas residentes no se cuentan; mejorar si llegan.
  const ocupada = (a.ocupacionHasta ?? 0) > ahora();
  const felicidad = fPoliticas * (ocupada ? 0.5 : 1);
  const bienes = bloqueDeDatos<{ bienes?: Record<string, BienDeConsumo> }>('BIENES_DE_CONSUMO', alCargar)?.bienes ?? {};
  // shortcut: un bien que se come cuenta entero (cobertura 1); el motor no manda la cobertura de cada bien. Mejorar si la manda.
  const comidos = Object.keys(a.comidaPoblacion ?? {}).filter((b) => (a.comidaPoblacion?.[b] ?? 0) > 0 && (bienes[b]?.modificador ?? 1) !== 1);
  const mBienes = CLASES_POB.map(([id]) => comidos.reduce((m, b) => ((bienes[b]?.clases ?? []).includes(id) ? m * (bienes[b]?.modificador ?? 1) : m), 1));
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
  const mesa: [VentanaPlaza, string?] = ['comida', 'mesa'], raciones: [VentanaPlaza, string?] = ['comida', 'raciones'];
  const nombreEstado = NOMBRE_ESTADO[estado] ?? estado;
  // el plus de Bonanza va en lo suyo; aquí solo el estado
  if (estado === 'bien' && fEstado >= 1) ayuda.push({ id: 'hambre', titulo: 'Come bien', valor: '✓', nota: 'Come todo lo que necesita.', m: 1, ir: mesa });
  else frena.push({ id: 'hambre', titulo: nombreEstado, valor: veces(fEstado), nota: fEstado > 0 ? 'Come menos de lo que necesita: crece a medias.' : 'Come tan poco que no crece nadie.', m: fEstado, ir: mesa });
  if (recuperando) {
    const umbral = comida?.umbralRecuperacion ?? 40;
    frena.push({ id: 'hambre', titulo: 'Se repone del hambre', valor: 'nadie', nota: `Tiene ${Math.round(nut)} de salud y no vuelve a crecer hasta ${umbral}.${estado === 'bien' ? '' : ' Mientras coma mal no sube.'}`, m: 0, ir: mesa });
  } else if (fComida < 1) frena.push({ id: 'hambre', titulo: `Salud ${Math.round(nut)} de 100`, valor: veces(fComida), nota: 'Crece más despacio hasta recuperarla.', m: fComida, ir: mesa });
  if (muere) frena.push({ id: 'hambre', titulo: 'Muere gente de hambre', valor: 'mueren', nota: 'Apenas llega comida: se para en cuanto coma algo más.', m: null, ir: mesa });
  const quienes = (b: string): string => { const l = CLASES_POB.filter(([id]) => (bienes[b]?.clases ?? []).includes(id)); return l.length === 3 ? 'todos' : l.map(([, n]) => n).join(' y '); };
  for (const b of comidos) ayuda.push({ id: `r-${b}`, titulo: `${RECURSO_NOMBRE[b] ?? b}: ${quienes(b)}`, valor: veces(bienes[b]?.modificador ?? 1), nota: 'Lo que se come en la mesa.', m: bienes[b]?.modificador ?? 1, ir: mesa });
  for (const b of BIENES_QUE_AYUDAN.filter((x) => !comidos.includes(x) && bienes[x])) podria.push({ id: `r-${b}`, titulo: `${RECURSO_NOMBRE[b] ?? b}: ${quienes(b)}`, valor: veces(bienes[b]?.modificador ?? 1), nota: 'Si llegara a la mesa.', m: bienes[b]?.modificador ?? 1, ir: mesa });
  const politica = comida?.politica ?? 'normal';
  if (politica === 'austeridad' || politica === 'racionamiento') frena.push({ id: 'hambre', titulo: NOMBRE_POLITICA[politica]!, valor: 'menos', nota: 'Se sirve menos comida de la que se necesita.', m: null, ir: raciones });
  if (politica === 'bonanza' && fEstado > 1) ayuda.push({ id: 'hambre', titulo: NOMBRE_POLITICA.bonanza!, valor: veces(comida?.bonusBonanza ?? fEstado), nota: 'Sobra comida: crece más.', m: comida?.bonusBonanza ?? fEstado, ir: raciones });
  if (politica === 'normal' && estado === 'bien') podria.push({ id: 'hambre', titulo: NOMBRE_POLITICA.bonanza!, valor: 'más', nota: 'Si sobra comida, crece más.', m: null, ir: raciones });
  if (a.ordenPublico) {
    const titulo = `Orden: ${nombreDeTramo(a.ordenPublico.estado)}`;
    if (fOrden > 1) ayuda.push({ id: 'orden', titulo, valor: veces(fOrden), nota: 'La plaza está contenta.', m: fOrden, ir: ['orden'] });
    else if (fOrden < 1) frena.push({ id: 'orden', titulo, valor: veces(fOrden), nota: 'El descontento frena a la gente.', m: fOrden, ir: ['orden'] });
    if (a.ordenPublico.estado !== 'prosperidad') podria.push({ id: 'orden', titulo: `Orden: ${nombreDeTramo('prosperidad')}`, valor: 'más', nota: 'Con más Orden crece más.', m: null, ir: ['orden'] });
  }
  for (const x of politicas) (x.f > 1 ? ayuda : frena).push({ id: `p-${x.id}`, titulo: x.nombre, valor: veces(x.f), nota: 'Una política sellada.', m: x.f, ir: ['gobierno', 'politicas'] });
  if (empuje !== undefined && reglas.pesants?.tasaCrecimientoBase) ayuda.push({ id: 'brote', titulo: 'Plaza recién fundada: campesinos', valor: veces(empuje / reglas.pesants.tasaCrecimientoBase), nota: 'El empuje de las primeras horas.', m: empuje / reglas.pesants.tasaCrecimientoBase });
  if (ocupada) frena.push({ id: 'batalla', titulo: 'Ocupada tras la conquista', valor: veces(0.5), nota: 'Crece a la mitad hasta que acabe la ocupación.', m: 0.5 });
  CLASES_POB.forEach(([, quien], i) => {
    const sitio = cap[i];
    if (sitio === null || sitio === undefined || (i === 2 && hay[i] === 0 && sitio === 0)) return;
    const lleno = hay[i]! >= sitio;
    if (lleno || espacio[i]! < 0.1) frena.push({ id: i === 2 ? 'e-palacio' : 'e-vivienda', titulo: `${lleno ? 'No' : 'Casi no'} caben más ${quien}`, valor: lleno ? 'lleno' : veces(espacio[i]!), nota: `Son ${miles(hay[i]!)} y caben ${miles(sitio)} ${i === 2 ? 'en el Palacio' : 'en las Viviendas'}.`, m: lleno ? 0 : espacio[i]!, ir: ['construccion'] });
  });
  if (pob.techo !== undefined && pob.total >= pob.techo) frena.push({ id: `ciudad${a.nivel}`, titulo: `Tope del nivel ${romano(a.nivel)}`, valor: 'lleno', nota: `Caben ${miles(pob.techo)}: hay que subir de nivel para crecer más.`, m: 0, ir: ['ciudad', 'subir'] });
  let clave = -1, menor = Infinity;
  frena.forEach((f, i) => { if (f.m !== null && f.m < menor) { menor = f.m; clave = i; } });
  if (muere) clave = frena.findIndex((f) => f.titulo === nombreEstado);
  const motivo = tendencia !== 'quieta' ? '' : clave >= 0 ? frena[clave]!.titulo : 'no crece';
  return { porClase: porClase as [number, number, number], total, tendencia, motivo, ayuda, frena, podria, clave };
}
