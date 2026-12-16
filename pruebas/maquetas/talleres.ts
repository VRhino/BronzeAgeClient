// Maqueta 3: talleres de una receta (armería, fundición, curtiduría, gran fundición). La ficha del edificio en la plaza, con datos inventados.
import datosJson from './datos.json';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../../src/paletas';

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const CAT: any = (datosJson as any).documentos.Economia_Construccion.EDIFICIO_CATALOGO;
// los raros aún no tienen icono (maqueta de los raros, después): marcador provisional
const RARO: Record<string, [string, string]> = { alumbre: ['🧂', 'Alumbre'], cobreArsenical: ['🟠', 'Cobre arsenical'], casiteritaPura: ['💠', 'Casiterita pura'], hierroMeteorico: ['☄️', 'Hierro meteórico'], pielDeToro: ['🐂', 'Piel de toro'] };
const ico = (r: string) => RARO[r]?.[0] ?? RECURSO_ICONO[r] ?? '📦';
const nom = (r: string) => RARO[r]?.[1] ?? RECURSO_NOMBRE[r] ?? r;
const TEC: Record<string, string> = { metalurgia_cobre: 'Metalurgia del cobre', aleacion_bronce: 'Aleación del bronce', forja_hierro_temprana: 'Forja del hierro temprana', bronce_calidad_militar: 'Bronce de calidad militar', bronce_laminado: 'Bronce laminado', forja_hierro_estandarizada: 'Forja del hierro estandarizada' };
const NOMBRE: Record<string, string> = { armeria: 'Armería', fundicion: 'Fundición', curtiduria: 'Curtiduría', granFundicion: 'Gran fundición' };
const fmt = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

interface Caso { tipo: string; nivel: number; activa: string; adoptadas: string[]; activos: Record<string, number>; almacen: Record<string, number>; otras: string[]; sinCargo?: boolean }
const CASOS: Record<string, Caso> = {
  'taller-armeria': { tipo: 'armeria', nivel: 3, activa: 'armaCobre', adoptadas: ['metalurgia_cobre', 'aleacion_bronce', 'bronce_calidad_militar', 'forja_hierro_temprana'], activos: { fundicion: 2 },
    almacen: { madera: 900, lingoteCobre: 40, lingoteBronce: 12, lingoteHierro: 0, cuero: 60, cueroCurtido: 4, cueroCalidad: 0, casiteritaPura: 3, cobreArsenical: 1, hierroMeteorico: 0 }, otras: ['armaduraBasica', 'armaCobre'] },
  'taller-curtiduria': { tipo: 'curtiduria', nivel: 2, activa: 'cuero', adoptadas: [], activos: {}, almacen: { piel: 80, cuero: 30, alumbre: 0 }, otras: [] },
  'taller-sin-cargo': { tipo: 'armeria', nivel: 1, activa: 'armaMadera', adoptadas: ['metalurgia_cobre'], activos: {}, almacen: { madera: 300, lingoteCobre: 5 }, otras: ['armaMadera'], sinCargo: true },
};

const chips = (consume: Record<string, number>, almacen: Record<string, number>) => Object.entries(consume).map(([r, n]) =>
  `<span class="vn-ficha mq-insumo${RARO[r] ? ' raro' : ''}${(almacen[r] ?? 0) < n ? ' falta' : ''}" title="${esc(nom(r))}${RARO[r] ? ' · materia rara' : ''}">${ico(r)} ${fmt(n)} <small>${esc(nom(r).toLowerCase())}</small></span>`).join('');

function ficha(c: Caso): string {
  const recetas: any[] = CAT[c.tipo].niveles[String(c.nivel)].recetas;
  const puede = (r: any) => !r.requiereTecnologia || c.adoptadas.includes(r.requiereTecnologia);
  const activa = recetas.find((r) => r.produce === c.activa);
  const otras = recetas.filter((r) => r.produce !== c.activa && puede(r));
  const ocultas = recetas.filter((r) => !puede(r));
  const falta = Object.entries(activa.consumePorUnidad).filter(([r, n]) => (c.almacen[r] ?? 0) < (n as number)).map(([r]) => nom(r).toLowerCase());
  const pideEdif = (r: any) => r.requiereEdificio && (c.activos[r.requiereEdificio.tipo] ?? 0) < r.requiereEdificio.nivel ? `Pide ${NOMBRE[r.requiereEdificio.tipo] ?? r.requiereEdificio.tipo} N${r.requiereEdificio.nivel}` : '';
  const carta = (r: any) => {
    const bloqueo = pideEdif(r);
    return `<button type="button" class="mq-receta${bloqueo ? ' bloqueada' : ''}"${bloqueo || c.sinCargo ? ' disabled' : ''}>
      <span class="mq-receta-cab"><span class="mq-receta-ico">${ico(r.produce)}</span><b>${esc(nom(r.produce))}</b><small>${fmt(r.produccionBase)}/min</small></span>
      <span class="mq-receta-insumos">${chips(r.consumePorUnidad, c.almacen)}</span>
      ${bloqueo ? `<span class="mq-receta-pie bloq">🔒 ${esc(bloqueo)}</span>` : c.sinCargo ? '' : '<span class="mq-receta-pie">Hacer esto ➜</span>'}
    </button>`;
  };
  const plaza = c.otras.length > 1 ? `<div class="mq-plaza"><span class="faction-kicker">Las ${c.otras.length + 0} ${NOMBRE[c.tipo].toLowerCase()}s de la plaza</span>
      <div class="mq-plaza-fila">${c.otras.map((p, i) => `<span class="vn-ficha${i === c.otras.length - 1 ? ' esta' : ''}">${ico(p)} ${esc(nom(p))}${i === c.otras.length - 1 ? ' <small>· esta</small>' : ''}</span>`).join('')}</div></div>` : '';
  return `<div class="asent-lado-cabecera"><span class="faction-kicker">${NOMBRE[c.tipo]}</span><button type="button" class="asent-ficha-cerrar">✕</button></div>
    <div class="asent-ficha-grid"><div><span>Nivel</span><strong>${c.nivel}</strong></div><div><span>Estado</span><strong>Activo</strong></div></div>
    <div class="ficha-mejora ficha-receta">
      <span class="faction-kicker">Hace ahora <span class="ayuda-i" title="Un taller trabaja una sola receta. Elige qué hace; cambia al momento y sin coste.">ⓘ</span></span>
      <div class="mq-receta activa">
        <span class="mq-receta-cab"><span class="mq-receta-ico grande">${ico(activa.produce)}</span><b>${esc(nom(activa.produce))}</b><small>${fmt(activa.produccionBase)}/min</small></span>
        <span class="mq-receta-insumos">${chips(activa.consumePorUnidad, c.almacen)}<small class="mq-por">por unidad</small></span>
        ${falta.length ? `<span class="mq-receta-pie falta">⏸ Parada: falta ${esc(falta.join(' y '))} en el almacén</span>` : '<span class="mq-receta-pie ok">● Trabajando</span>'}
      </div>
      ${plaza}
      ${otras.length ? `<span class="faction-kicker">${c.sinCargo ? 'También sabe hacer' : 'Cambiar a'}</span><div class="mq-recetas">${otras.map(carta).join('')}</div>` : ''}
      ${c.sinCargo ? '<p class="asent-lado-nota">Lo que hace cada taller lo eligen el Gobernador y el Maestro de Obras.</p>' : ''}
      ${ocultas.length ? `<p class="asent-lado-nota">Con ${[...new Set(ocultas.map((r) => TEC[r.requiereTecnologia] ?? r.requiereTecnologia))].join(', ')}: ${ocultas.length} receta${ocultas.length > 1 ? 's' : ''} más.</p>` : ''}
    </div>`;
}

const CSS = `
.mq-recetas { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.mq-receta { display: flex; flex-direction: column; gap: 6px; padding: 8px 10px; text-align: left; font: inherit; color: inherit; cursor: pointer;
  background: linear-gradient(180deg, #4a3520, #2c1f12); border: 1px solid #8a6a3a; border-radius: 3px; box-shadow: inset 0 1px 0 rgba(255,220,150,.15), 0 2px 4px rgba(0,0,0,.4); }
.mq-receta:hover:not(:disabled) { border-color: var(--oro); }
.mq-receta.activa { cursor: default; border: 2px solid var(--oro); background: linear-gradient(180deg, #5c4224, #33230f); }
.mq-receta.bloqueada { opacity: .55; cursor: default; }
.mq-receta:disabled { cursor: default; }
.mq-receta-cab { display: flex; align-items: center; gap: 8px; }
.mq-receta-cab b { color: var(--oro-claro); font-size: 13px; line-height: 1.2; }
.mq-receta-cab small { margin-left: auto; color: var(--pergamino); font-size: 12px; white-space: nowrap; }
.mq-receta-ico { display: inline-grid; place-items: center; width: 26px; height: 26px; background: #140d07; box-shadow: inset 0 0 0 1px #6b4a29; border-radius: 2px; font-size: 15px; }
.mq-receta-ico.grande { width: 38px; height: 38px; font-size: 22px; }
.mq-receta-insumos { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.mq-insumo { font-size: 12px; padding: 2px 6px; }
.mq-insumo.raro { box-shadow: inset 0 0 0 1px #a978d8; background: #1d1028; color: #e0c8ff; }
.mq-insumo.raro.falta { box-shadow: inset 0 0 0 1px #8a3020; }
.mq-por { color: var(--text-muted); font-size: 11px; }
.mq-receta-pie { font-size: 11.5px; color: var(--oro-claro); }
.mq-receta-pie.ok { color: #9fd08a; } .mq-receta-pie.falta { color: #f0a594; } .mq-receta-pie.bloq { color: var(--text-muted); }
.mq-plaza-fila { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.mq-plaza .vn-ficha { font-size: 12px; } .mq-plaza .vn-ficha.esta { box-shadow: inset 0 0 0 1px var(--oro); }
`;

export function pintar(caso: string): void {
  const c = CASOS[caso] ?? CASOS['taller-armeria']!;
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  document.getElementById('app')!.innerHTML = `<div style="display:flex;justify-content:flex-end;align-items:flex-start;min-height:100vh;background:#1b140d">
    <aside class="asent-ficha" style="width:460px;margin:24px">${ficha(c)}</aside></div>`;
}
