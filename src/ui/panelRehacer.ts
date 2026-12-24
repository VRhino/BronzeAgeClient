// Construir › Rehacer: lo arrasado, en el orden en que se levanta solo. Lo igual y seguido va junto en una carta; lo que pide un nivel que la ciudad ha perdido espera debajo.
import { nivelesDeEdificio } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE } from '../paletas';
import type { Asentamiento, Edificio } from '../tiposDominio';
import { arrasados, costeDeRehacer, dibujoRoto, filaDeRehacer, fraccionArrasado, minutosDeRehacer, nivelQuePide } from './arrasada';
import { confirmar } from './dialogo';
import type { ContextoPlaza } from './ganchos';
import { cuentaAtras, duracion } from './juegoVisual';
import { cablearLengua, confirmarCancelarObra, enCola, lenguaDeConstruir } from './panelObras';
import { acto, cinta, cuantos, escapar, letrero } from './piezas';
import { funcionDe } from './tipsPlaza';
import { alTocar, mandar, motivoDePago, precio, reloj, type Pintado } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

const nombreDe = (tipo: string): string => EDIFICIO_NOMBRE[tipo] ?? tipo;
const nivelDe = (e: Edificio): number => e.nivelInterno ?? 1;
const conNiveles = (e: Edificio): boolean => Object.keys(nivelesDeEdificio(e.tipo) ?? {}).length > 1;
const iguales = (x: Edificio, y: Edificio): boolean => x.tipo === y.tipo && (nivelDe(x) === nivelDe(y) || !conNiveles(x)) && x.estado === y.estado;
const fraccion = (): string => { const f = fraccionArrasado(); return f === 0.5 ? 'a mitad de precio y de tiempo' : `al ${Math.round(f * 100)} % de precio y de tiempo`; };

/** La cinta de la plaza arrasada, mientras quede algo que se pueda ir levantando. */
export const cintaDeArrasada = ({ asentamiento: a, cargo }: ContextoPlaza): string =>
  (filaDeRehacer(a).length || arrasados(a).some((e) => e.estado === 'en_construccion')
    ? `<span class="ar-cinta">${dibujoA('arrasada2', 46)}<span><strong>Arrasaron ${escapar(a.nombre ?? 'la ciudad')}</strong>Queda${arrasados(a).length > 1 ? 'n' : ''} ${cuantos(arrasados(a).length, 'edificio')} por rehacer.</span>${cargo ? acto('Rehacer', 'data-cinta-ir="construccion:rehacer"', { id: 'martillo' }) : ''}</span>` : '');

/** El edificio de la carta tocada. */
let tocado = '';

function repartir(a: Asentamiento): { cartas: Edificio[][]; esperan: Map<number, Edificio[][]> } {
  const cartas: Edificio[][] = [], esperan = new Map<number, Edificio[][]>(), suyo = a.nivelActual ?? a.nivel;
  for (const e of arrasados(a)) {
    const pide = nivelQuePide(e), grupos = pide > suyo ? esperan.get(pide) ?? [] : cartas;
    const junto = pide > suyo ? grupos.find((g) => iguales(g[0]!, e)) : [grupos.at(-1)].find((g) => g && iguales(g[0]!, e));
    if (junto) junto.push(e); else grupos.push([e]);
    if (pide > suyo) esperan.set(pide, grupos);
  }
  return { cartas, esperan: new Map([...esperan].sort(([x], [y]) => x - y)) };
}

function carta(a: Asentamiento, l: Edificio[], i: number): string {
  const e = l[0]!, coste = costeDeRehacer(e), enObra = e.estado === 'en_construccion', no = enObra ? '' : motivoDePago(a, coste), cada = conNiveles(e) ? `Nivel ${romano(nivelDe(e))}` : l.length > 1 && !enObra ? 'Cada uno' : '';
  const como = enObra ? `<span class="ar-obra">En obra, ${cuentaAtras(Math.min(...l.map((x) => x.completaEn ?? Infinity)))}</span>` : `${precio(a, coste)}${no ? `<span class="vp-motivo">${escapar(no)}</span>` : reloj(duracion(minutosDeRehacer(a, e)))}`;
  return `<button type="button" class="vp-edif${no ? ' pobre' : ''}" data-roto="${escapar(e.id)}" aria-pressed="${l.some((x) => x.id === tocado)}"${letrero(nombreDe(e.tipo), [funcionDe(e.tipo)])}><i class="ar-orden">${i + 1}</i>${dibujoRoto(e.tipo, 78)}<b>${escapar(nombreDe(e.tipo))}${l.length > 1 ? ` ×${l.length}` : ''}</b>${cada ? `<small>${cada}</small>` : ''}${como}</button>`;
}

export function htmlRehacer(c: ContextoPlaza): Pintado {
  const { asentamiento: a } = c, { cartas, esperan } = repartir(a), total = arrasados(a).length;
  const luego = [...esperan].map(([nivel, grupos]) => `${cinta(`Esperan al nivel ${romano(nivel)}`)}<div class="vp-balda ar-espera">${grupos.map((l) => `<span class="vp-enpie" tabindex="0"${letrero(nombreDe(l[0]!.tipo), [`No se rehace hasta que la ciudad vuelva al nivel ${romano(nivel)}.`])}>${dibujoRoto(l[0]!.tipo, 58)}${l.length > 1 ? `<b>${l.length}</b>` : ''}<small>${escapar(nombreDe(l[0]!.tipo))}${conNiveles(l[0]!) ? ` ${romano(nivelDe(l[0]!))}` : ''}</small>${precio(null, costeDeRehacer(l[0]!))}</span>`).join('')}</div>`).join('');
  const turnos = cartas.filter((l) => l[0]!.estado === 'en_cola'), i = turnos.findIndex((l) => l.some((e) => e.id === tocado)), obra = cartas.find((l) => l[0]!.estado === 'en_construccion' && l.some((e) => e.id === tocado)), sel = turnos[i] ?? obra;
  const boton = (texto: string, atributo: string, apagado = false, clase = ''): string => `<button type="button" class="${clase}" ${atributo}${apagado ? ' disabled' : ''}>${texto}</button>`;
  return {
    lengua: lenguaDeConstruir(c, true),
    html: `<div class="ar-cab">${dibujoA('arrasada2', 92)}<span><b>${cuantos(total, 'edificio')} por rehacer</b>Se levantan solos ${cartas.length ? 'y en este orden' : `cuando la ciudad vuelva al nivel ${romano([...esperan.keys()][0] ?? 1)}`}, ${fraccion()}.</span></div>${cartas.length ? `<div class="vp-solar">${cartas.map((l, n) => carta(a, l, n)).join('')}</div>` : ''}${luego}`,
    pie: cartas.length ? `<div class="vp-cuadrillas"><div class="vp-turnos"><span class="ar-sel">${sel ? `<b>${escapar(nombreDe(sel[0]!.tipo))}</b>` : 'Toca uno para cambiar su turno.'}</span>${!sel ? '' : `<span class="vp-mueve">${obra ? boton('Dejar la obra', 'data-roto-dejar', false, 'mal')
      : boton('Antes', 'data-roto-mover="arriba"', i === 0) + boton('Después', 'data-roto-mover="abajo"', i === turnos.length - 1) + boton('No rehacerlo', 'data-roto-quitar', false, 'mal')}</span>`}</div></div>` : '',
  };
}

export function cablearRehacer(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a } = c, base = { asentamientoId: a.id, cargo: c.cargo };
  const laCarta = (): Edificio[] => repartir(a).cartas.find((l) => l.some((e) => e.id === tocado))!;
  cablearLengua(c);
  alTocar(cuerpo, 'data-roto', (id, b) => { tocado = b.getAttribute('aria-pressed') === 'true' ? '' : id; c.refrescar(); });
  alTocar(cuerpo, 'data-roto-mover', async (direccion, b) => {
    // la cola es una sola: entre dos cartas puede haber obras de las de siempre o de las que esperan nivel, y cada orden adelanta un puesto
    const cola = enCola(a), visibles = filaDeRehacer(a), arriba = direccion === 'arriba', l = laCarta(), e = arriba ? l[0]! : l.at(-1)!;
    const vecino = visibles[visibles.indexOf(e) + (arriba ? -1 : 1)]!;
    tocado = e.id;
    for (let n = Math.abs(cola.indexOf(vecino) - cola.indexOf(e)); n > 0; n -= 1) if (!(await mandar(c, b, 'moverEnCola', { ...base, edificioId: e.id, direccion }))) return;
  });
  alTocar(cuerpo, 'data-roto-quitar', async (_v, b) => {
    const e = laCarta().at(-1)!, nombre = nombreDe(e.tipo);
    if (await confirmar(`Sus ruinas desaparecen y no se devuelve nada. Para tener ${nombre} otra vez habrá que levantarlo desde cero, a su precio entero.`, { titulo: `¿No rehacer ${nombre}?`, aceptar: 'No rehacerlo', cancelar: 'Dejarlo en la fila', peligro: true })) await mandar(c, b, 'quitarDeCola', { ...base, edificioId: e.id });
  });
  alTocar(cuerpo, 'data-roto-dejar', async (_v, b) => {
    const e = laCarta().at(-1)!;
    if (await confirmarCancelarObra(e)) await mandar(c, b, 'cancelarConstruccion', { ...base, edificioId: e.id });
  });
}
