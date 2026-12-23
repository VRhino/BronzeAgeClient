// Defensa › Puerta: a quién deja pasar la plaza (la manda el Gobernador o el Rey), los vetados por su nombre (solo el Gobernador, y nunca un vecino) y si las columnas aliadas comen del Granero
// (el Gobernador o el Tesorero). Los de tu Facción y los vecinos pasan siempre.
import { puertaCerradaAPorDefecto } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { GrupoPuerta } from '../tiposDominio';
import type { ContextoPlaza } from './ganchos';
import { cinta, escapar, heroe, lacre } from './piezas';
import { alTocar, fila, mandar, nombre, palanca, persona } from './ventanaPlaza';

const GRUPOS: Record<GrupoPuerta, [nombre: string, dibujo: string]> = {
  neutrales: ['Neutrales', `<span style="--faccion:#8f897b">${heroe('arco_lanza', 74)}</span>`], aliados: ['Aliados y vasallos', `<span style="--faccion:#e0b23f">${heroe('espada_escudo_mediano', 74)}</span>`],
  enemigos: ['Enemigos', `<span style="--faccion:#d9493a">${heroe('hacha_dos_manos', 74)}</span>`], aedas: ['Aedas', dibujoA('aedas', 70)],
};
const cerradaA = ({ asentamiento: a }: ContextoPlaza): GrupoPuerta[] => a.puertaCerradaA ?? (puertaCerradaAPorDefecto() as GrupoPuerta[]);

/** La plaza donde se está eligiendo a quién vetar. */
let vetandoEn: string | null = null;

export function htmlPuerta(c: ContextoPlaza): { html: string } {
  const { proyeccion: p, asentamiento: a } = c, no = cerradaA(c), soyGobernador = c.cargo === 'gobernador' && c.resideAqui, mando = !a.tomada && (soyGobernador || p.facciones.find((f) => f.id === a.faccionId)?.reyId === p.heroeId);
  const cerrada = no.length === Object.keys(GRUPOS).length, vetados = a.vetadosIds ?? [], viveres = a.permiteReabastecerAliados === true, sirve = !a.tomada && c.resideAqui && [a.cargos?.gobernadorId, a.cargos?.tesoreroId].includes(p.heroeId);
  const vetado = (id: string): string => `<span class="vp-cand vp-vet">${persona(p, id, 58)}<b>${nombre(p, id)}</b>${soyGobernador ? `<button type="button" class="vp-liso" data-perdonar="${escapar(id)}">Perdonar</button>` : ''}</span>`;
  let vetar = '';
  if (soyGobernador && vetandoEn !== a.id) vetar = '<button type="button" class="vp-cand" data-vetando><span class="vp-mas">+</span><b>Vetar a alguien</b></button>';
  else if (soyGobernador) {
    const candidatos = [...new Set([...Object.keys(p.nombresDeCompaneros), ...p.heroesVisibles.map((h) => h.heroeId)])].filter((id) => id !== p.heroeId && !(a.casasCompradas ?? []).includes(id) && !vetados.includes(id));
    vetar = `<span class="vp-aquien">${candidatos.length ? '¿A quién?' : 'No hay a quién vetar.'} Un vecino de la plaza no se puede vetar.</span>${candidatos.map((id) => `<button type="button" class="vp-cand" data-vetar="${escapar(id)}">${persona(p, id, 58)}<b>${nombre(p, id)}</b></button>`).join('')}`;
  }
  return { html: `<div class="vp-entrada">${dibujoA(cerrada ? 'porton' : 'portonAbierto', 150)}<span class="vp-rotulo"><b>${cerrada ? 'Cerrada' : no.length ? 'Entornada' : 'Abierta'}</b>${cerrada ? 'Solo pasan los tuyos.' : no.length ? 'Los tuyos pasan siempre.' : 'Pasa todo el mundo.'}</span></div>
    <div class="vp-grupos">${(Object.keys(GRUPOS) as GrupoPuerta[]).map((g) => `<button type="button" class="vp-grupo${no.includes(g) ? ' no' : ''}" data-pasa="${g}" aria-pressed="${!no.includes(g)}"${mando ? '' : ' disabled'}><span class="vp-alto">${GRUPOS[g][1]}</span><b>${GRUPOS[g][0]}</b><small>${no.includes(g) ? 'No pasan' : 'Pasan'}</small></button>`).join('')}</div>
    <p class="vp-pista">${mando ? 'Toca un grupo para dejarle pasar o cerrarle la puerta.' : 'La puerta la mandan el Gobernador y el Rey.'}</p>
    ${cinta('Vetados')}<div class="vp-cola">${vetados.map(vetado).join('')}${vetar || (vetados.length ? '' : '<p class="vp-nadie">Nadie</p>')}</div>
    ${fila(dibujoA('r-trigo', 38), 'Víveres a los aliados', viveres ? 'Sus columnas comen de tu Granero al llegar.' : 'Aquí no se les da de comer.', sirve ? palanca(viveres, 'Víveres a los aliados', 'data-viveres') : lacre(viveres ? 'Sí' : 'No', viveres ? 'v' : ''))}` };
}

export function cablearPuerta(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a, proyeccion: p } = c, base = { asentamientoId: a.id, heroeId: p.heroeId };
  alTocar(cuerpo, 'data-pasa', (g, b) => { const no = cerradaA(c); void mandar(c, b, 'fijarPuerta', { ...base, cerradaA: (Object.keys(GRUPOS) as GrupoPuerta[]).filter((x) => no.includes(x) !== (x === g)) }); });
  alTocar(cuerpo, 'data-vetando', () => { vetandoEn = a.id; c.refrescar(); });
  alTocar(cuerpo, 'data-vetar', async (vetadoId, b) => { if (await mandar(c, b, 'vetarJugador', { ...base, vetadoId, vetar: true })) { vetandoEn = null; c.refrescar(); } });
  alTocar(cuerpo, 'data-perdonar', (vetadoId, b) => void mandar(c, b, 'vetarJugador', { ...base, vetadoId, vetar: false }));
  alTocar(cuerpo, 'data-viveres', (_v, b) => void mandar(c, b, 'alternarReabastecerAliados', { asentamientoId: a.id, permitido: a.permiteReabastecerAliados !== true }));
}
