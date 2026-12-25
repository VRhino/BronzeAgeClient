import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leerNovedades } from '../src/ui/novedades';
import { montarAcceso } from '../src/ui/pantallaAcceso';

const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
// la versión de package.json: cada versión nueva abre la lista sin tocar esta prueba
const version = (JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }).version;

describe('Novedades del CHANGELOG en el acceso', () => {
  const nov = leerNovedades(changelog);

  it('saca las 3 últimas versiones con Novedades, en orden y con viñetas', () => {
    expect(nov).toHaveLength(3);
    expect(/^## \[([^\]]+)\]/m.exec(changelog)?.[1]).toBe(version);
    expect(nov[0]!.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const v of nov) expect(v.vinetas.length).toBeGreaterThanOrEqual(1);
    for (const t of nov.flatMap((v) => v.vinetas)) expect(t).not.toMatch(/^[-*]\s/); // la viñeta sin su guion
    expect(nov[0]!.vinetas.some((t) => t.startsWith('Motor'))).toBe(false);
  });

  it('salta las versiones en las que no se nota nada', () => {
    const md = ['## [3.0.0] — 2026-01-03', 'Novedades:', '- Nada que se vea: arreglo interno.', '', '## [2.0.0]', 'Novedades:', '- Un carro nuevo.', ''].join('\n');
    expect(leerNovedades(md)).toEqual([{ version: '2.0.0', fecha: undefined, vinetas: ['Un carro nuevo.'] }]);
  });

  it('sin jerga técnica', () => {
    for (const t of nov.flatMap((v) => v.vinetas)) expect(t).not.toMatch(/contrato\b|[oó]rdenes|rechaz|motor|proyecci/i);
  });

  it('el login lleva el panel', () => {
    // Sin DOM: un `app` de mentira que guarda el HTML y no encuentra nada.
    const app = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] } as unknown as HTMLElement;
    montarAcceso(app, { registrar: async () => {}, entrar: async () => {}, mensajeError: String, escapar: (s) => s });
    expect(app.innerHTML).toContain('ent-novedades');
    expect(app.innerHTML).toContain(`Versión ${version}`);
    expect(app.innerHTML).toContain('form-entrar');
  });
});

describe('el CHANGELOG del paquete del jugador (`recortarChangelog` de vite.config.ts)', () => {
  it('lleva las mismas Novedades y nada más: ni las notas técnicas ni las versiones que no se enseñan', async () => {
    const { recortarChangelog } = await import('../vite.config');
    const recortado = recortarChangelog(changelog);
    expect(leerNovedades(recortado)).toEqual(leerNovedades(changelog));
    expect(recortado).not.toMatch(/shortcut:|`|\.ts\b|motor/);
    expect(recortado.length).toBeLessThan(5000);
  });
});
