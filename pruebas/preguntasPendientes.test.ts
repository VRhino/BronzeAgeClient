// Las preguntas con plazo del motor 0.99: la mudanza al fundar y la llamada a casa de una caravana. Cerrar sin elegir hace lo de no contestar.
import { describe, expect, it } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import { preguntasDe } from '../src/ui/preguntasPendientes';

const proy = (heroe: object) => ({ heroeId: 'h1', instante: 1000, heroe }) as unknown as ProyeccionJugador;
const nombre = (id: string) => (id === 'h2' ? 'Bea' : id);
const caravana = () => '«La lenta»';

describe('preguntasDe', () => {
  it('mudanza: «Me quedo» (lo de no contestar) manda mudarse: false', () => {
    const [q] = preguntasDe(proy({ mudanzaAlFundar: { ejercitoId: 'ej-1', punto: { x: 0, y: 0 }, venceEn: 61_000 } }), nombre, caravana);
    expect(q?.orden).toBe('responderMudanzaAlFundar');
    expect(q?.texto).toContain('60 s');
    expect(q?.params(true)).toEqual({ heroeId: 'h1', mudarse: true });
    expect(q?.params(false)).toEqual({ heroeId: 'h1', mudarse: false });
  });
  it('mudanza ya contestada o vencida: no se pregunta', () => {
    expect(preguntasDe(proy({ mudanzaAlFundar: { ejercitoId: 'ej-1', punto: { x: 0, y: 0 }, venceEn: 61_000, yaContestado: true } }), nombre, caravana)).toEqual([]);
    expect(preguntasDe(proy({ mudanzaAlFundar: { ejercitoId: 'ej-1', punto: { x: 0, y: 0 }, venceEn: 500 } }), nombre, caravana)).toEqual([]);
  });
  it('llamada: «Entregarla» (lo de no contestar) manda entregar: true', () => {
    const [q] = preguntasDe(proy({ llamadasCaravana: [{ caravanaId: 'car-4', llamadaPor: 'h2', venceEn: 31_000 }] }), nombre, caravana);
    expect(q?.orden).toBe('responderLlamadaDeCaravana');
    expect(q?.texto).toContain('Bea quiere que «La lenta» vuelva');
    expect(q?.params(false)).toEqual({ heroeId: 'h1', caravanaId: 'car-4', entregar: true });
    expect(q?.params(true)).toEqual({ heroeId: 'h1', caravanaId: 'car-4', entregar: false });
  });
});
