import { expect, test, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({ bloqueDeDatos: () => null, catalogoDeTecnologia: () => null, tropasReclutables: () => [], oroPorSoldado: () => 0 }));
import datos from './plaza/datos.json';
import { datosDesdeCatalogo } from '../src/ui/arbolTecnologias';
import { grafoDeTropas, seRecluta, type EstadoPlaza } from '../src/ui/grafoTropas';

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
  eraMundo: 'crisis_adaptacion', niveles: { barracon: 2, galeriaDeTiro: 2 },
};

test('se recluta con la tecnología adoptada, su edificio al nivel y la Era del mundo abierta', () => {
  const sale = (id: string, x: Partial<EstadoPlaza> = {}) => seRecluta(G, { ...mitad, ...x }, id);
  expect(sale('lanceros_mimbre')).toBe(true);
  expect(sale('honderos')).toBe(true);
  expect(sale('shardana')).toBe(false);
  expect(sale('espadachines_bronce')).toBe(true);
  expect(sale('espadachines_bronce', { niveles: { barracon: 1 } })).toBe(false);
  // Era II: ni con la tecnología se recluta antes de que empiece
  expect(sale('shardana', { adoptadas: [D.tropas.find((t) => t.id === 'shardana')!.tecnologia], eraMundo: 'reinos_palaciales' })).toBe(false);
});
