import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leerNovedades, montarAcceso } from '../src/ui/pantallaAcceso';

const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
// la versión de package.json: cada versión nueva abre la lista sin tocar esta prueba
const version = (JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }).version;

describe('Novedades del CHANGELOG en el acceso', () => {
  const nov = leerNovedades(changelog);

  it('saca las 3 últimas versiones con Novedades, en orden y con viñetas', () => {
    expect(nov).toHaveLength(3);
    expect(nov[0]!.version).toBe(version);
    expect(nov[0]!.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const v of nov) expect(v.vinetas.length).toBeGreaterThanOrEqual(1);
    expect(nov.find((v) => v.version === '0.251.0')?.vinetas).toContain('Al cargar el carro, botones +10, +50 y +100.');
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
    expect(app.innerHTML).toContain(`v${version}`);
    expect(app.innerHTML).toContain('form-entrar');
  });
});
