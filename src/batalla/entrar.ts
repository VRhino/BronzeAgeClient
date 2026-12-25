// Los dos bandos del ticket y la pantalla de entrar en la batalla, en HTML puro. Aparte de `vista.ts`, que se carga mientras se enseña. Su CSS,
// `estilos/entrada.css`.
import type { BattleTicket } from '../contrato/gen/bronzeage/v1/battle_pb';
import type { Lado } from '../../servidor-batalla/protocolo';
import { dibujoA, figura } from '../dibujos/dibujos';
import { escapar, heroe } from '../ui/piezas';

/** El título de la batalla, por el tipo del ticket; y cómo se llaman las tropas sin héroe. */
export const TITULO: Record<string, string> = {
  campamentoBandidos: 'Campamento de bandidos', campoAbierto: 'Batalla en campo abierto', caravana: 'Asalto a una caravana', saqueoCaravana: 'Saqueo de caravana',
  asedio: 'Asedio', cerco: 'Salida contra el cerco', saqueoPueblo: 'Saqueo de un pueblo', avanzada: 'Asalto a una avanzada', intentoOcupacion: 'Ocupación', contraRebeldes: 'Contra los rebeldes', levantamiento: 'Levantamiento', retoma: 'Retoma de la plaza',
};
export const sinHeroe = (tipo: string, lado: Lado): string | undefined =>
  tipo === 'campamentoBandidos' || (tipo === 'saqueoCaravana' && lado === 'atacante') ? 'Bandidos' : tipo === 'caravana' || tipo === 'saqueoCaravana' ? 'Escolta de la caravana' : undefined;

type NombreDeFaccion = (id: string | null) => string;

/** Los héroes de tu bando y los del otro, la Facción del otro si es una sola y cómo se le llama: por ella, por lo que son sus tropas sin héroe o «El enemigo». */
export function losDosBandos(ticket: BattleTicket, lado: Lado, nombreFaccion?: NombreDeFaccion) {
  const otro: Lado = lado === 'atacante' ? 'defensor' : 'atacante', mios = ticket[lado]?.participantes ?? [], suyos = ticket[otro]?.participantes ?? [];
  const faccionId = suyos.every((p) => p.faccionId === suyos[0]!.faccionId) ? suyos[0]?.faccionId : undefined;
  return { mios, suyos, faccionId, enemigo: (faccionId && nombreFaccion?.(faccionId)) || (!suyos.length && sinHeroe(ticket.contextoEstrategico?.tipo.case ?? '', otro)) || 'El enemigo' };
}

const grupo = (clase: string, cabeza: string, tropas: string[], nombre: string): string =>
  `<span class="be-hueste ${clase}">${cabeza}<span>${tropas.map((t) => figura(`t-${t}`, 66)).join('')}</span>${nombre && `<b>${escapar(nombre)}</b>`}</span>`;

/** Tu bando con sus tropas frente al otro, que va en sombra y siempre igual: hasta empezar no se sabe qué trae. */
export function htmlEntrar(ticket: BattleTicket, yo: string, nombreFaccion: NombreDeFaccion): string {
  const lado: Lado = ticket.defensor?.participantes.some((p) => p.heroeId === yo) ? 'defensor' : 'atacante', { mios, enemigo } = losDosBandos(ticket, lado, nombreFaccion);
  const papel = (p: (typeof mios)[number]) => (p.heroeId === yo ? 0 : p.comandanteId === yo ? 1 : 2);
  const huestes = [...mios].sort((a, b) => papel(a) - papel(b)).map((p) => {
    const quien = papel(p);
    return grupo(['bt-tuyo', 'bt-mercenario', ''][quien]!, heroe(p.heroe?.classDefinitionId ?? '', quien ? 122 : 158, quien === 2 ? '' : quien ? 'm' : 'y'), p.escuadras.map((e) => e.tropaId), quien ? p.heroe?.displayName ?? '' : 'Tú');
  });
  return `<h2>${TITULO[ticket.contextoEstrategico?.tipo.case ?? ''] ?? 'Batalla'}</h2><div class="be-frente">
    <section class="${mios.length > 8 ? 'muchos' : mios.length > 3 ? 'varios' : ''}"><div>${huestes.join('')}</div><h3>${lado === 'atacante' ? 'Atacáis' : 'Defendéis'}</h3></section><i>${dibujoA('batalla', 72)}</i>
    <section class="ene"><div>${grupo('', heroe('espada_escudo_mediano', 140), ['lanceros_pesados', 'espadachines_bronce', 'hacheros_ligeros'], '')}${grupo('', heroe('hacha_dos_manos', 122), ['honderos', 'carros_guerra'], '')}</div><h3>${escapar(enemigo)}</h3><small>No los verás hasta empezar</small></section></div>`;
}
