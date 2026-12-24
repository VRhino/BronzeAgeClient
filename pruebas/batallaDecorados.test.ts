// Los decorados de los campamentos de bandidos (`src/batalla/decorados.ts`, `vistaBandidos.ts`), en las diez escenas: pocos triángulos y pocas
// mallas, y nada de más de 0,6 m fuera de lo que no se pisa (su huella y medio metro).
import * as THREE from 'three';
import { describe, expect, test, vi } from 'vitest';
import { alturaDelCampo } from '../src/batalla/campo/generador';
import { trazadoDelTicket } from '../src/batalla/campo/pueblo';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { aSegmento, type P } from '../src/batalla/decorados';
import { MESAS, ticketDe } from './batalla/tickets';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { pintarBandidos } = await import('../src/batalla/vistaBandidos');

const dentroDe = (q: P, p: P[]) => {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i]!.y > q.y) !== (p[j]!.y > q.y) && q.x < ((p[j]!.x - p[i]!.x) * (q.y - p[i]!.y)) / (p[j]!.y - p[i]!.y) + p[i]!.x) d = !d;
  return d;
};

describe('los decorados de los bandidos', () => {
  for (const tipo of Object.keys(MESAS).filter((k) => k.startsWith('bandidos-'))) test(tipo, () => {
    const t = ticketDe(tipo), c = campoDelTicket(t), traz = trazadoDelTicket(t, c.spawns!)!, b = traz.bandidos!;
    const suelo = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('color', new THREE.BufferAttribute(new Float32Array(c.nAlturas ** 2 * 3), 3)));
    const g = pintarBandidos(c, b, traz.campamentos.defensor.tramos, suelo);
    let mallas = 0, triangulos = 0;
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
      mallas++;
      if (o instanceof THREE.Mesh) triangulos += ((o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3) * (o instanceof THREE.InstancedMesh ? o.count : 1);
    });
    expect(mallas).toBeLessThanOrEqual(25);
    expect(triangulos).toBeLessThanOrEqual(120_000);
    // lo que no se pisa: las piezas (su rectángulo), los tramos (con medio grueso: el muro, 0,7 m; la empalizada, 0,2) y las rocas
    const piezas = b.escena.piezas.map(([, x, y, largo, fondo, giro]) => ({ q: b.en([x, y]), largo, fondo, giro: giro + b.giro }));
    const tramos = [...traz.cerca.map((s) => ({ ...s, medio: 0 })), ...b.muros.map((s) => ({ ...s, medio: 0.7 })), ...traz.campamentos.defensor.tramos.map((s) => ({ ...s, medio: 0.2 }))];
    const huella = (q: P) =>
      piezas.some((p) => { const dx = q.x - p.q.x, dy = q.y - p.q.y, u = dx * Math.cos(p.giro) + dy * Math.sin(p.giro), v = -dx * Math.sin(p.giro) + dy * Math.cos(p.giro); return Math.abs(u) <= p.largo / 2 + 0.5 && Math.abs(v) <= p.fondo / 2 + 0.5; }) ||
      tramos.some((s) => aSegmento(q, s.a, s.b) <= s.medio + 0.5) || b.rocas.some((r) => dentroDe(q, r) || r.some((a, i) => aSegmento(q, a, r[(i + 1) % r.length]!) <= 0.5));
    const fuera: string[] = [];
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || o.name === 'vientos') return;
      const p = o.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const q = { x: p.getX(i), y: p.getZ(i) };
        if (p.getY(i) - alturaDelCampo(c, q.x, q.y) > 0.6 && !huella(q)) fuera.push(`${o.name} ${q.x.toFixed(1)},${q.y.toFixed(1)} a ${(p.getY(i) - alturaDelCampo(c, q.x, q.y)).toFixed(2)} m`);
      }
    });
    expect(fuera.slice(0, 10)).toEqual([]);
  }, 30_000);
});
