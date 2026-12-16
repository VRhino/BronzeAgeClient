import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({ bloqueDeDatos: () => null, catalogoDeTecnologia: () => null, tropasReclutables: () => [], oroPorSoldado: () => 0 }));
import datos from './plaza/datos.json';
import { datosDesdeCatalogo } from '../src/ui/arbolTecnologias';
import { disponerTropas, estadoTropa, grafoDeTropas, type EstadoPlaza } from '../src/ui/arbolReclutamiento';

const docs = (datos as unknown as { documentos: Record<string, Record<string, unknown>> }).documentos;
const bloque = <T,>(n: string): T => Object.values(docs).find((d) => n in d)![n] as T;
const D = datosDesdeCatalogo(
  { TECNOLOGIAS: bloque('TECNOLOGIAS'), ERAS: bloque('ERAS'), TARIFA_ADOPCION: bloque('TARIFA_ADOPCION') },
  bloque('TROPAS_RECLUTABLES'),
  bloque('EDIFICIO_CATALOGO'),
);
const G = grafoDeTropas(D);
const mitad: EstadoPlaza = {
  adoptadas: ['leva_comunal', 'hostigamiento_tribal', 'metalurgia_cobre', 'aleacion_bronce', 'escudos_ligeros', 'armamento_palacial', 'arqueria_palacial', 'cria_caballar', 'canteria'],
  aparecidas: ['carros_guerra', 'bronce_calidad_militar'], eraMundo: 'crisis_adaptacion', niveles: { barracon: 2, galeriaDeTiro: 2 }, escuadras: { honderos: 20 },
};

describe('árbol de reclutamiento', () => {
  it('carriles por el edificio donde se recluta', () => {
    expect(G.carriles.slice(0, 4).map((c) => c.id)).toEqual(['centroUrbano', 'barracon', 'galeriaDeTiro', 'caballerizas']);
  });
  it('B va tras A cuando B necesita la tecnología que habilita a A; de las hermanas, una sola línea', () => {
    expect(G.nodos.get('lanceros_pesados')!.preds).toEqual([{ de: 'espadachines_cobre', tipo: 'hito' }, { de: 'shardana', tipo: 'hito' }]);
    expect(G.nodos.get('arqueros_compuesto')!.preds).toEqual([{ de: 'arqueros', tipo: 'hito' }]);
    // espadachines de bronce y hacheros armados salen con la misma tecnología: se dibuja una, el tooltip nombra las dos
    expect(G.nodos.get('shardana')!.preds.map((p) => p.de)).toEqual(['espadachines_bronce']);
    expect(G.nodos.get('shardana')!.todos.map((p) => p.de).sort()).toEqual(['espadachines_bronce', 'hacheros_armados']);
  });
  it('en la Era, una franja de columnas por tier (tier 1 a la izquierda), de 2 columnas como mucho y sin cartas de otro tier', () => {
    disponerTropas(G, 2);
    const vis = [...G.nodos.values()].filter((n) => n.col !== undefined);
    for (const era of new Set(vis.map((n) => n.era))) {
      const tierDeCol = new Map<number, Set<number>>(), colsDeTier = new Map<number, Set<number>>();
      for (const n of vis.filter((x) => x.era === era)) {
        const t = n.d.tier ?? 1;
        tierDeCol.set(n.col!, (tierDeCol.get(n.col!) ?? new Set()).add(t));
        colsDeTier.set(t, (colsDeTier.get(t) ?? new Set()).add(n.col!));
      }
      for (const s of tierDeCol.values()) expect(s.size).toBe(1);
      for (const s of colsDeTier.values()) expect(s.size).toBeLessThanOrEqual(2);
      const tiers = [...tierDeCol].sort((a, b) => a[0] - b[0]).map(([, s]) => [...s][0]!);
      expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
    }
  });
  it('un carril plegado no ocupa columnas', () => {
    const con = disponerTropas(G, 2).NCOL;
    const sin = disponerTropas(G, 2, new Set(['barracon', 'galeriaDeTiro', 'caballerizas'])).NCOL;
    expect(sin).toBeLessThan(con);
  });
  it('estado en la plaza', () => {
    expect(estadoTropa(G, mitad, 'lanceros_mimbre')).toBe('lista');
    expect(estadoTropa(G, mitad, 'honderos')).toBe('tuya');
    expect(estadoTropa(G, mitad, 'shardana')).toBe('adoptable');
    expect(estadoTropa(G, mitad, 'guerreros_filisteos')).toBe('bloqueada');
    expect(estadoTropa(G, { ...mitad, niveles: { barracon: 1 } }, 'espadachines_bronce')).toBe('edificio');
    expect(estadoTropa(G, { ...mitad, eraMundo: 'reinos_palaciales' }, 'shardana')).toBe('futura');
  });
});
