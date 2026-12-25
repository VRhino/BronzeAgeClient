// Lo que dice el cursor sobre una pieza de asedio (src/batalla/apuntarAsedio.ts).
import { expect, test } from 'vitest';
import { cogerPieza } from '../src/batalla/apuntarAsedio';

const aPie = { id: 'a', aPie: true }, jinetes = { id: 'j', aPie: false };

test('libre y con una de a pie elegida, el clic la coge; con solo caballería, ya cargada, rota o de otra, el motivo; puesta o arrimada, por dónde se sube; la tuya, nada', () => {
  expect(cogerPieza({ tipo: 'ariete', estado: 'parada' }, [jinetes, aPie])).toEqual({ texto: 'Clic derecho: empujar el ariete', vale: true });
  expect(cogerPieza({ tipo: 'escalas', estado: 'suelo' }, [aPie])).toEqual({ texto: 'Clic derecho: coger las escalas', vale: true });
  expect(cogerPieza({ tipo: 'torre', estado: 'parada' }, [jinetes])).toEqual({ texto: 'Solo la cogen las escuadras de a pie', vale: false });
  expect(cogerPieza({ tipo: 'torre', estado: 'parada' }, [{ ...aPie, carga: 'escalas' }, jinetes])).toEqual({ texto: 'Esa escuadra ya lleva otra pieza', vale: false });
  expect(cogerPieza({ tipo: 'torre', estado: 'parada' }, [{ ...aPie, carga: 'escalas' }, { id: 'c', aPie: true }])?.vale).toBe(true);
  expect(cogerPieza({ tipo: 'escalas', estado: 'rota' }, [aPie])).toEqual({ texto: 'Rota', vale: false });
  expect(cogerPieza({ tipo: 'torre', estado: 'empujada', lleva: 'otra' }, [aPie])).toEqual({ texto: 'Ya la lleva otra escuadra', vale: false });
  expect(cogerPieza({ tipo: 'torre', estado: 'empujada', lleva: 'a' }, [aPie])).toBeNull();
  expect(cogerPieza({ tipo: 'torre', estado: 'arrimada' }, [aPie])).toEqual({ texto: 'Para subir, clic derecho en lo alto del muro', vale: false });
  expect(cogerPieza({ tipo: 'escalas', estado: 'puesta', lleva: 'a' }, [aPie, jinetes])?.texto).toBe('Para subir, clic derecho en lo alto del muro');
  expect(cogerPieza({ tipo: 'escalas', estado: 'puesta' }, [{ ...aPie, arriba: true }, jinetes])).toBeNull();
});
