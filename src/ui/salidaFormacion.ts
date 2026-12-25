// Salir al mundo: tu columna formada ante la puerta, con sus carros, sus mercenarios y a qué paso irá. CSS en `estilos/sitios.css`.
import { carreta, dibujo, dibujoA } from '../dibujos/dibujos';
import type { Caravana } from '../tiposDominio';
import { barra } from './casillaObjeto';
import { miles } from './juegoVisual';
import { letrero, tropa } from './piezas';
import { liderazgoUsado, pasoDe, queVan, todos, type Fila, type Salida } from './salidaLogica';
import { cifraVelocidad } from './velocidadColumna';
import { alTocar, nombre, persona } from './ventanaPlaza';

/** De quién se mira la tropa; sin elegir, la tuya. */
let mirado = '';
export const mirarA = (id: string): void => { mirado = id; };

/** El primer carro de una caravana con lo que más lleva. */
export function carroDeCaravana(c: Caravana, escala: number): string {
  const { tipoCarro, animal } = c.carros?.[0] ?? { tipoCarro: 'basico', animal: 'buey' }, carga = Object.entries(c.contenido ?? {}).filter(([, n]) => n >= 1).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([r]) => r);
  return carreta(tipoCarro, animal, carga, escala);
}

const grupo = ({ p }: Salida, f: Fila, clase: string, tropas: number, heroe: number, rotulo: string): string =>
  `<div class="st-gpo ${clase}"><span>${f.tropas.map((id) => tropa(id, tropas)).join('')}${persona(p, f.id, heroe, clase === 'st-g-m' ? 'm' : '')}</span><b>${rotulo}</b></div>`;

export function htmlFormacion(s: Salida, filas: Fila[]): string {
  const { p, l } = s, lider = filas[0]!, f = filas.find((x) => x.id === mirado) ?? filas.find((x) => x.yo) ?? lider, v = pasoDe(s, filas), van = todos(filas), hombres = van.reduce((t, x) => t + (x.hombres ?? 0), 0), usado = liderazgoUsado(s), tope = p.heroe.liderazgoBase;
  const carros = f === lider ? queVan(s).map((c) => carroDeCaravana(c, 0.5)).join('') : '', nivel = p.heroesVisibles.find((h) => h.heroeId === f.id)?.nivel, suyo = f.yo ? 'Tú' : nombre(p, f.id);
  return `<div class="st-forma${filas.length > 1 ? ' st-varios' : ''}">${dibujo(l.tipo === 'campamento' ? 'sala-noche' : 'sala-puerta')}
    ${filas.length > 1 ? `<div class="st-tropel" role="group" aria-label="Quién va en el ejército">${filas.map((x, i) => `<button type="button" data-mirar-a="${x.id}" aria-pressed="${x === f}"${letrero(x.yo ? 'Tú' : nombre(p, x.id), [`${i ? 'Va en el ejército' : 'Es el Líder'}. Toca para ver su tropa.`])}>${persona(p, x.id, 44, x.aSueldo ? 'm' : '')}${i ? '' : dibujoA('corona', 22)}<b>${x.yo ? 'Tú' : nombre(p, x.id)}</b></button>`).join('')}</div>` : ''}
    ${f.suyos.length ? `<div class="st-fil st-seq">${f.suyos.map((m) => grupo(s, m, 'st-g-m', 48, 62, nombre(p, m.id))).join('')}</div>` : ''}
    <div class="st-fil"><div class="st-gpo st-g-c"><span>${carros}${dibujoA('caravana', 46)}</span></div>${grupo(s, f, f.yo ? 'st-g-y' : f.aSueldo ? 'st-g-m' : 'st-g-o', 72, 100, suyo)}</div>
    <div class="st-cifras">${f.yo ? `<span${letrero('Liderazgo', ['Lo que ocupa tu tropa, de lo que puedes llevar.'])} tabindex="0">${dibujoA('corona', 22)}<b>${usado} de ${tope}</b>${barra(usado / (tope || 1), usado > tope ? 'r' : 'o')}</span>` : `<span><b>${suyo}</b>${f.aSueldo ? 'A sueldo' : nivel ? `Nivel ${nivel}` : ''}</span>`}
      <span>${dibujoA('columna', 26)}<b>${miles(hombres)}</b>${van.some((x) => x.hombres === null) ? ' o más' : ' hombres'}</span>
      <span${letrero('El paso', [`${cifraVelocidad(v.valor)} al minuto. Marca el paso ${v.limita}.`])} tabindex="0"><span class="st-fles">${[7, 14, 21, 28, 33].map((n) => `<i${v.valor >= n ? ' class="si"' : ''}></i>`).join('')}</span><b>${cifraVelocidad(v.valor)}</b></span></div></div>`;
}

export function cablearFormacion(cuerpo: HTMLElement, repintar: () => void): void {
  alTocar(cuerpo, 'data-mirar-a', (id) => { mirarA(id); repintar(); });
  ajustarFilas(cuerpo);
}

/** Encoge cada fila hasta que quepa a lo ancho; si los mercenarios quedan pequeños, forman de dos en dos. */
function ajustarFilas(cuerpo: HTMLElement): void {
  cuerpo.querySelectorAll<HTMLElement>('.st-fil').forEach((f) => {
    f.classList.remove('st-par');
    f.style.setProperty('--z', '1');
    const ancho = f.clientWidth - 16, partes = Array.from(f.children, (x) => (x as HTMLElement).offsetWidth + 6), suma = partes.reduce((t, n) => t + n, 0), par = f.matches('.st-seq') && partes.length > 2 && ancho / suma < 0.72;
    f.classList.toggle('st-par', par);
    f.style.setProperty('--z', Math.min(1, ancho / (par ? Math.max(...partes) * 2 : suma)).toFixed(3));
  });
}
