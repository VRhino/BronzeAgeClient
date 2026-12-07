// El almacén por ámbito: foto, delta (entera, parcial de cualquier clase, y quita), niebla parcial, revocado, huecos y el `Hola` de reanudación.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { AmbitoTipo, TipoEntidad } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { MensajeDeServidorSchema, TipoCambio, TipoCliente, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';
import { Almacen, Incoherencia, clave, clavesSuscritas } from '../src/contrato/almacen';

type Init = Parameters<typeof create<typeof MensajeDeServidorSchema>>[1];
const m = (x: Init): MensajeDeServidor['cuerpo'] => create(MensajeDeServidorSchema, x).cuerpo;
const plaza = { tipo: AmbitoTipo.AMBITO_ASENTAMIENTO, id: 'as-3' };
const vista = { tipo: AmbitoTipo.AMBITO_VISTA, id: 'f-1' };

function conPlaza(): Almacen {
  const a = new Almacen();
  a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: plaza, version: 10n, entidades: [
    { cuerpo: { case: 'asentamiento', value: { id: 'as-3', nombre: 'Tirinto', nivel: 2, versionInterior: 4n } } },
    { cuerpo: { case: 'heroe', value: { id: 'heroe-1', displayName: 'Ana' } } },
  ] } } }));
  return a;
}

describe('almacén', () => {
  test('la foto sustituye al ámbito y nombra las entidades por su clase e id', () => {
    const a = conPlaza();
    expect(a.ambitos.get('ASENTAMIENTO:as-3')?.version).toBe(10n);
    expect([...a.ambitos.get('ASENTAMIENTO:as-3')!.entidades.keys()]).toEqual([clave(TipoEntidad.ASENTAMIENTO, 'as-3'), clave(TipoEntidad.HEROE, 'heroe-1')]);
  });

  test('la delta parcial de la plaza copia solo los campos de la máscara; la entera reemplaza; la quita borra', () => {
    const a = conPlaza();
    a.aplicar(m({ cuerpo: { case: 'delta', value: { ambito: plaza, desde: 10n, hasta: 12n, eventos: [{ codigo: 'plaza.subio' }], cambios: [
      { tipo: TipoCambio.CAMBIO_ACTUALIZA, entidad: TipoEntidad.ASENTAMIENTO, id: 'as-3', reemplaza: false, campos: ['version', 'version_interior', 'nivel'],
        datos: { cuerpo: { case: 'asentamiento', value: { id: 'as-3', nivel: 3, versionInterior: 5n } } } },
      { tipo: TipoCambio.CAMBIO_ACTUALIZA, entidad: TipoEntidad.HEROE, id: 'heroe-1', reemplaza: true, datos: { cuerpo: { case: 'heroe', value: { id: 'heroe-1', displayName: 'Ana la Roja' } } } },
      { tipo: TipoCambio.CAMBIO_QUITA, entidad: TipoEntidad.CARAVANA, id: 'car-9' },
    ] } } }));
    const [p] = a.todas('asentamiento');
    expect([p?.nivel, p?.nombre, p?.versionInterior]).toEqual([3, 'Tirinto', 5n]);
    expect(a.todas('heroe')[0]?.displayName).toBe('Ana la Roja');
    expect(a.ambitos.get('ASENTAMIENTO:as-3')?.version).toBe(12n);
    expect(a.hechos.map((h) => h.evento.codigo)).toEqual(['plaza.subio']);
  });

  test('el campamento parcial (contrato 0.49.0) copia solo su máscara, también en la VISTA, y deja el tablón y la planta que ya tenía', () => {
    const a = new Almacen();
    const camp = { id: 'camp-0', version: 7n, mercado: { porId: { madera: 50_000n } }, tablon: [{ heroeId: 'heroe-9' }], planta: [{ id: 'camp-0-0' }] };
    a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: vista, version: 1n, entidades: [{ cuerpo: { case: 'campamentoMercenarios', value: camp } }] } } }));
    a.aplicar(m({ cuerpo: { case: 'delta', value: { ambito: vista, desde: 1n, hasta: 2n, cambios: [
      { tipo: TipoCambio.CAMBIO_ACTUALIZA, entidad: TipoEntidad.CAMPAMENTO_MERCENARIOS, id: 'camp-0', reemplaza: false, campos: ['version', 'mercado'],
        datos: { cuerpo: { case: 'campamentoMercenarios', value: { id: 'camp-0', version: 8n, mercado: { porId: { madera: 40_000n } } } } } },
    ] } } }));
    const [c] = a.todas('campamentoMercenarios');
    expect([c?.version, c?.mercado?.porId.madera, c?.tablon.length, c?.planta.length]).toEqual([8n, 40_000n, 1, 1]);
  });

  test('cualquier entidad de la VISTA puede llegar parcial (motor 0.86.0): un héroe con solo su nivel y su equipo, que se borra si no viene', () => {
    const a = new Almacen();
    const heroe = { id: 'heroe-9', version: 3n, displayName: 'Bea', nivel: 2, equipamiento: { arma: { itemDefinitionId: 'lanza' }, casco: { itemDefinitionId: 'casco' } } };
    a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: vista, version: 1n, entidades: [{ cuerpo: { case: 'heroe', value: heroe } }] } } }));
    a.aplicar(m({ cuerpo: { case: 'delta', value: { ambito: vista, desde: 1n, hasta: 2n, cambios: [
      { tipo: TipoCambio.CAMBIO_ACTUALIZA, entidad: TipoEntidad.HEROE, id: 'heroe-9', reemplaza: false, campos: ['version', 'nivel', 'equipamiento'],
        datos: { cuerpo: { case: 'heroe', value: { id: 'heroe-9', version: 4n, nivel: 3 } } } },
    ] } } }));
    const [h] = a.todas('heroe');
    expect([h?.version, h?.nivel, h?.displayName, h?.equipamiento]).toEqual([4n, 3, 'Bea', undefined]);
  });

  test('una delta que no empieza donde acabó la anterior es una incoherencia', () => {
    const a = conPlaza();
    expect(() => a.aplicar(m({ cuerpo: { case: 'delta', value: { ambito: plaza, desde: 11n, hasta: 12n } } }))).toThrow(Incoherencia);
    expect(() => a.aplicar(m({ cuerpo: { case: 'delta', value: { ambito: vista, desde: 0n, hasta: 1n } } }))).toThrow(Incoherencia);
  });

  test('la niebla parcial sobrescribe los bytes de sus tramos', () => {
    const a = new Almacen();
    a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: vista, version: 1n, niebla: { tamanoCelda: 5000, columnas: 32, filas: 1, celdas: new Uint8Array(4), visibles: new Uint8Array(4) } } } }));
    a.aplicar(m({ cuerpo: { case: 'delta', value: { ambito: vista, desde: 1n, hasta: 2n, niebla: { parcial: true, tramosCeldas: [{ desde: 1, datos: new Uint8Array([0xff, 0x0f]) }], tramosVisibles: [{ desde: 3, datos: new Uint8Array([1]) }] } } } }));
    const n = a.ambitos.get('VISTA:f-1')!.niebla!;
    expect([...n.celdas]).toEqual([0, 0xff, 0x0f, 0]);
    expect([...n.visibles]).toEqual([0, 0, 0, 1]);
    expect(n.columnas).toBe(32);
  });

  test('el Hola de reanudación lleva cada ámbito salvo la VISTA y la secuencia interior de cada plaza', () => {
    const a = conPlaza();
    a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito: vista, version: 7n } } }));
    const h = a.hola({ token: 't', cliente: TipoCliente.CLIENTE_UNITY, versionCliente: 'x' });
    expect(h.versionesConocidas).toEqual({ 'ASENTAMIENTO:as-3': 10n });
    expect(h.versionesInterioresConocidas).toEqual({ 'ASENTAMIENTO:as-3': 4n });
    expect(h.compresiones).toEqual(['zstd']);
  });

  test('los ámbitos suscritos de la Bienvenida llevan la misma clave con que el almacén los guarda, de todos los tipos', () => {
    // Al reconectar se descarta lo que la Bienvenida no nombra: con otra clave se tiraban el campamento, la batalla y la Facción.
    const tipos = [AmbitoTipo.AMBITO_HEROE, AmbitoTipo.AMBITO_ASENTAMIENTO, AmbitoTipo.AMBITO_CAMPAMENTO, AmbitoTipo.AMBITO_BATALLA,
      AmbitoTipo.AMBITO_FACCION, AmbitoTipo.AMBITO_VISTA, AmbitoTipo.AMBITO_ADMIN];
    const a = new Almacen();
    const ambitos = tipos.map((tipo, i) => ({ tipo, id: `x-${i}` }));
    for (const ambito of ambitos) a.aplicar(m({ cuerpo: { case: 'foto', value: { ambito, version: 1n } } }));
    const b = m({ cuerpo: { case: 'bienvenida', value: { ambitos: ambitos.map((ambito) => ({ ambito, version: 1n })) } } });
    if (b.case !== 'bienvenida') throw new Error('no es una Bienvenida');
    const suscritos = clavesSuscritas(b.value.ambitos);
    expect([...suscritos].sort()).toEqual([...a.ambitos.keys()].sort());
    expect(suscritos.has('CAMPAMENTO:x-2')).toBe(true);
    expect(suscritos.has('FACCION:x-4')).toBe(true);
  });

  test('el revocado descarta el ámbito', () => {
    const a = conPlaza();
    a.aplicar(m({ cuerpo: { case: 'revocado', value: { ambito: plaza, motivo: 'salió' } } }));
    expect(a.ambitos.size).toBe(0);
  });
});
