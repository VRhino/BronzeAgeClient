// La carga del carro al salir: +10 / +50 / +100 junto a «Todo», topados a lo que hay y a lo que cabe en el carro.
import { describe, expect, it } from 'vitest';
import { htmlCargaDeSalida, topeDeCarga } from '../src/ui/cargaDeSalida';

const e = (s: string): string => s;

describe('botones de la carga', () => {
  it('cada ficha lleva +10, +50, +100 y Todo', () => {
    const html = htmlCargaDeSalida({ trigo: 300 }, 'la plaza', e);
    for (const k of [10, 50, 100]) expect(html).toContain(`data-carga-mas="${k}" data-carga-de="trigo">+${k}</button>`);
    expect(html).toContain('data-carga-todo="trigo">Todo');
  });
  it('el tope respeta lo que hay y lo que cabe en el carro', () => {
    expect(topeDeCarga(20, 50, 300, 500, 0)).toBe(70);
    expect(topeDeCarga(20, 100, 60, 500, 0)).toBe(60); // solo hay 60
    expect(topeDeCarga(20, 100, 300, 500, 450)).toBe(50); // con lo demás solo caben 50
    expect(topeDeCarga(0, Infinity, 300, 500, 100)).toBe(300); // «Todo»
    expect(topeDeCarga(0, 10, 300, 500, 600)).toBe(0); // ya va lleno
  });
});
