// El panel de la mesa de batalla (F9): enseña el ticket y deja cambiarlo. Tipo y duración, los héroes de cada bando (nombre, clase, a tus órdenes)
// con sus escuadras (tropa, efectivos, nivel), las escuadras sin héroe y el resto del contexto en JSON. Edita el `BattleTicket` tal cual y
// avisa con `alCambiar`; «Abrir con este ticket» llama a `alAbrir`.
import { create, fromJsonString, toJsonString } from '@bufbuild/protobuf';
import {
  BattleParticipantSnapshotSchema, BattleSideSchema, ContextoEstrategicoSchema, PuebloEnBatallaSchema, SquadSnapshotSchema, TipoEstructuraOcupable, type BattleTicket, type SquadSnapshot,
} from '../../src/contrato/gen/bronzeage/v1/battle_pb';
import datosJson from '../plaza/datos.json';
import { escuadra, heroe, idConTrazado, MESAS, YO } from './tickets';
import { trazadoDeMina } from '../../src/batalla/campo/mina';

type Lado = 'atacante' | 'defensor';
const d = datosJson.documentos;
const TROPAS = d.Heroe_Y_Tropa.TROPAS_RECLUTABLES.map((t) => [t.id, t.nombre] as const);
const CLASES = d.Objetos_Del_Heroe.CLASES_HEROE.clases.map((c) => [c.id, c.nombre] as const);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const opciones = (lista: readonly (readonly [string, string])[], elegida: string) =>
  lista.map(([id, nombre]) => `<option value="${id}"${id === elegida ? ' selected' : ''}>${esc(nombre)}</option>`).join('');

// Los recursos de los extractores (`RECURSO_DE_EXTRACTOR` de motor/proyeccion.ts) y los cultivos de la aldea
// con lo que produce cada uno (`CULTIVOS` de ui/pueblos.ts). shortcut: copiados a mano, de ahí si cambian los de serie
const RECURSOS = ['cobre', 'estano', 'hierro', 'oro', 'piedra'];
const CULTIVOS: Record<string, string> = { trigo: 'trigo', cebada: 'cebada', vid: 'uva', oliva: 'aceituna', sesamo: 'sesamo', ganado: 'piel' };
const lista = (ids: string[]) => ids.map((id) => [id, id] as const);

/** La clave de `MESAS` del tipo del ticket. */
export const tipoDe = (t: BattleTicket) => Object.keys(MESAS).find((k) => MESAS[k]!.contexto.case === t.contextoEstrategico?.tipo.case) ?? 'bandidos-1';

export function montarPanel(caja: HTMLElement, inicial: BattleTicket, alCambiar: (t: BattleTicket) => void, alAbrir: () => void, alVolverALaMuestra: (tipo: string) => void): void {
  let t = inicial;
  const bando = (l: Lado) => (t[l] ??= create(BattleSideSchema));
  const escuadraEn = (l: Lado, p: string, e: number): SquadSnapshot => (p === 's' ? bando(l).escuadrasSinHeroe[e] : bando(l).participantes[Number(p)]!.escuadras[e])!;

  const filaEscuadra = (l: Lado, p: string, e: number, s: SquadSnapshot) => `<div class="fila" data-lado="${l}" data-p="${p}" data-e="${e}">
    <select data-k="tropa">${opciones(TROPAS, s.tropaId)}</select>
    <input data-k="efectivos" type="number" min="1" value="${s.efectivosAutorizados}" title="efectivos" style="width:4em">
    <input data-k="nivel" type="number" min="1" value="${s.nivel}" title="nivel" style="width:3em">
    <button data-a="quitar-escuadra" title="quitar">✕</button></div>`;

  function htmlBando(l: Lado): string {
    const b = bando(l), hombres = [...b.participantes.flatMap((p) => p.escuadras), ...b.escuadrasSinHeroe].reduce((s, e) => s + e.efectivosAutorizados, 0);
    const heroes = b.participantes.map((p, i) => `<div class="heroe" data-lado="${l}" data-p="${i}">
      <div class="fila"><input data-k="nombre" value="${esc(p.heroe?.displayName ?? '')}" style="width:9em">
        <select data-k="clase">${opciones(CLASES, p.heroe?.classDefinitionId ?? '')}</select>
        ${p.heroeId === YO ? '<b>tú</b>' : `<label><input data-k="ordenes" type="checkbox"${p.comandanteId === YO ? ' checked' : ''}> a tus órdenes</label>
        <button data-a="quitar-heroe" title="quitar héroe">✕</button>`}</div>
      ${p.escuadras.map((s, e) => filaEscuadra(l, String(i), e, s)).join('')}
      <button data-a="mas-escuadra">+ escuadra</button></div>`).join('');
    return `<h4>${l === 'atacante' ? 'Atacante' : 'Defensor'} · ${hombres} hombres${hombres ? '' : ' (vacío: bandidos o rebeldes, según el tipo)'}</h4>${heroes}
      <div class="heroe" data-lado="${l}" data-p="s"><div>Sin héroe (IA)</div>${b.escuadrasSinHeroe.map((s, e) => filaEscuadra(l, 's', e, s)).join('')}
      <button data-a="mas-escuadra">+ escuadra</button></div>
      <div data-lado="${l}"><button data-a="mas-heroe">+ héroe de la IA</button></div>`;
  }

  /** El contexto del ticket si es de un pueblo (saqueo, intento de ocupación o contra rebeldes), con su `tipo` propio donde lo tiene. */
  const delPueblo = () => {
    const c = t.contextoEstrategico?.tipo;
    return c?.case === 'saqueoPueblo' || c?.case === 'intentoOcupacion' || c?.case === 'contraRebeldes' ? c.value : undefined;
  };
  function filaPueblo(): string {
    const v = delPueblo();
    if (!v) return '';
    const p = (v.pueblo ??= create(PuebloEnBatallaSchema)), aldea = p.tipo === TipoEstructuraOcupable.ESTRUCTURA_ALDEA;
    const grave = 'gravedad' in v ? `<label>gravedad <input data-k="gravedad" type="number" min="1" max="4" value="${v.gravedad}" style="width:3em"></label>` : '';
    return `<div class="fila">Pueblo <select data-k="ptipo">${opciones([['extractor', 'Extractor'], ['aldea', 'Aldea']], aldea ? 'aldea' : 'extractor')}</select>
      ${aldea ? `<select data-k="pcultivo">${opciones(lista(Object.keys(CULTIVOS)), p.cultivo ?? '')}</select>`
        : `<select data-k="precurso">${opciones(lista(RECURSOS), p.recurso)}</select> <label>mina <select data-k="ptrazado">${opciones([['a', 'A'], ['b', 'B2']], trazadoDeMina('puebloId' in v ? (v.puebloId ?? '') : ''))}</select></label>`}
      <label>nivel <input data-k="pnivel" type="number" min="1" max="5" value="${p.nivel}" style="width:3em"></label>${grave}</div>`;
  }

  function pintar(): void {
    caja.innerHTML = `<h3>Ticket de la batalla <small>(F9 lo cierra)</small></h3>
      <div class="fila">Tipo <select data-k="tipo">${opciones(Object.entries(MESAS).map(([k, m]) => [k, m.nombre]), tipoDe(t))}</select></div>
      <div class="fila">Duración <input data-k="duracion" type="number" min="60" value="${t.reglas?.duracionMaximaSegundos ?? 1800}" style="width:5em"> s</div>
      ${filaPueblo()}
      ${htmlBando('atacante')}${htmlBando('defensor')}
      <details><summary>Contexto (nivel, carros, gravedad…) en JSON</summary>
        <textarea data-k="contexto" rows="12" spellcheck="false">${esc(toJsonString(ContextoEstrategicoSchema, t.contextoEstrategico ?? create(ContextoEstrategicoSchema), { prettySpaces: 2 }))}</textarea>
        <div class="error-json"></div></details>
      <div class="fila"><button data-a="abrir"><b>Abrir con este ticket</b></button><button data-a="muestra">Volver a la muestra</button></div>`;
  }

  caja.addEventListener('change', (ev) => {
    const el = ev.target as HTMLInputElement, k = el.dataset.k, fila = el.closest<HTMLElement>('[data-lado]')?.dataset ?? {};
    const l = fila.lado as Lado, p = fila.p ?? '', e = Number(fila.e);
    if (k === 'tipo') return alVolverALaMuestra(el.value);
    if (k === 'duracion') t.reglas = { ...t.reglas!, duracionMaximaSegundos: Number(el.value) };
    if (k === 'contexto') {
      try {
        t.contextoEstrategico = fromJsonString(ContextoEstrategicoSchema, el.value);
        caja.querySelector('.error-json')!.textContent = '';
      } catch (err) {
        caja.querySelector('.error-json')!.textContent = String(err);
        return;
      }
    }
    const v = delPueblo();
    if (v && (k === 'ptipo' || k === 'pcultivo' || k === 'ptrazado' || k === 'precurso' || k === 'pnivel' || k === 'gravedad')) {
      const pu = (v.pueblo ??= create(PuebloEnBatallaSchema));
      if (k === 'ptipo') {
        const aldea = el.value === 'aldea';
        pu.tipo = aldea ? TipoEstructuraOcupable.ESTRUCTURA_ALDEA : TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR;
        pu.cultivo = aldea ? 'trigo' : undefined;
        pu.recurso = aldea ? CULTIVOS.trigo! : RECURSOS[0]!;
      }
      if (k === 'pcultivo') { pu.cultivo = el.value; pu.recurso = CULTIVOS[el.value] ?? el.value; }
      if (k === 'precurso') pu.recurso = el.value;
      // en un extractor de mina, el trazado (A o B2): sale de la id del pueblo (`campo/mina.ts`), así que se cambia esa
      if (k === 'ptrazado' && 'puebloId' in v) v.puebloId = idConTrazado(el.value as 'a' | 'b');
      if (k === 'pnivel') pu.nivel = Math.min(5, Math.max(1, Number(el.value)));
      if (k === 'gravedad' && 'gravedad' in v) v.gravedad = Math.min(4, Math.max(1, Number(el.value)));
      if ('tipo' in v) [v.tipo, v.nivel] = [pu.tipo, pu.nivel];
      alCambiar(t);
      return pintar();
    }
    const h = p && p !== 's' ? bando(l).participantes[Number(p)]! : null;
    if (k === 'nombre' && h?.heroe) h.heroe.displayName = el.value;
    if (k === 'clase' && h?.heroe) h.heroe.classDefinitionId = el.value;
    if (k === 'ordenes' && h) h.comandanteId = el.checked ? YO : undefined;
    if (k === 'tropa') escuadraEn(l, p, e).tropaId = el.value;
    if (k === 'efectivos') escuadraEn(l, p, e).efectivosAutorizados = Math.max(1, Number(el.value));
    if (k === 'nivel') escuadraEn(l, p, e).nivel = Math.max(1, Number(el.value));
    alCambiar(t);
    // el recuento de hombres de cada bando
    if (k === 'efectivos') pintar();
  });

  caja.addEventListener('click', (ev) => {
    const a = (ev.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a, fila = (ev.target as HTMLElement).closest<HTMLElement>('[data-lado]')?.dataset ?? {};
    if (!a) return;
    if (a === 'abrir') return alAbrir();
    if (a === 'muestra') return alVolverALaMuestra(tipoDe(t));
    const l = fila.lado as Lado, p = fila.p ?? '', b = bando(l), unico = Date.now().toString(36);
    if (a === 'mas-escuadra') {
      const h = p === 's' ? undefined : b.participantes[Number(p)]!;
      (h ? h.escuadras : b.escuadrasSinHeroe).push(create(SquadSnapshotSchema, escuadra(h?.heroeId, unico, 'milicia_lanceros', 20)));
    }
    if (a === 'quitar-escuadra') (p === 's' ? b.escuadrasSinHeroe : b.participantes[Number(p)]!.escuadras).splice(Number(fila.e), 1);
    if (a === 'mas-heroe') b.participantes.push(create(BattleParticipantSnapshotSchema, heroe(`ia-${unico}`, 'Héroe de la IA', CLASES[0]![0], [['milicia_lanceros', 20]])));
    if (a === 'quitar-heroe') b.participantes.splice(Number(p), 1);
    alCambiar(t);
    pintar();
  });
  // lo que se escribe aquí no son órdenes de la batalla (la H, la R, las F)
  caja.addEventListener('keydown', (ev) => ev.stopPropagation());
  pintar();
}

