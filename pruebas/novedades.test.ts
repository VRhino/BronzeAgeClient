import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leerNovedades, montarAcceso } from '../src/ui/pantallaAcceso';

const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');

describe('Novedades del CHANGELOG en el acceso', () => {
  const nov = leerNovedades(changelog);

  it('saca las 3 últimas versiones con Novedades, en orden y con viñetas', () => {
    expect(nov.map((v) => v.version)).toEqual(['0.251.0', '0.250.0', '0.249.0']);
    expect(nov[0]!.fecha).toBe('2026-12-07');
    for (const v of nov) expect(v.vinetas.length).toBeGreaterThanOrEqual(3);
    expect(nov[0]!.vinetas).toContain('Al cargar el carro, botones +10, +50 y +100.');
    expect(nov[0]!.vinetas.some((t) => t.startsWith('Motor'))).toBe(false);
  });

  it('sin jerga técnica', () => {
    for (const t of nov.flatMap((v) => v.vinetas)) expect(t).not.toMatch(/contrato\b|[oó]rden|rechaz|motor|proyecci/i);
  });

  it('el login lleva el panel', () => {
    // Sin DOM: un `app` de mentira que guarda el HTML y no encuentra nada.
    const app = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] } as unknown as HTMLElement;
    montarAcceso(app, { registrar: async () => {}, entrar: async () => {}, mensajeError: String, escapar: (s) => s });
    expect(app.innerHTML).toContain('acceso-novedades');
    expect(app.innerHTML).toContain('v0.251.0');
    expect(app.innerHTML).toContain('form-entrar');
  });
});
