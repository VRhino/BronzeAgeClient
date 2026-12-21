import { writeFileSync } from 'fs';
import { create } from '@bufbuild/protobuf';
import { PuebloEnBatallaSchema, TipoEstructuraOcupable } from '../../src/contrato/gen/bronzeage/v1/battle_pb';
import { trazadoDeAldea } from '../../src/batalla/campo/aldea';
const nivel = Number(process.argv[2] ?? 3);
const cultivo = process.argv[4] ?? 'trigo';
const p = create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel, recurso: cultivo, cultivo });
const sp = { atacante: { x: 175, y: 0 }, defensor: { x: -175, y: 0 }, eje: { x: 1, y: 0 }, puntos: [], giro: 0, distancia: 175, radio: 25 };
const t = trazadoDeAldea(p, sp as never)! as any, a = t.planta, g = -a.giro, k = a.metrosPorUl;
const pl = (q: { x: number; y: number }) => [(q.x / k) * Math.cos(g) - (q.y / k) * Math.sin(g), (q.x / k) * Math.sin(g) + (q.y / k) * Math.cos(g)];
writeFileSync(process.argv[3]!, JSON.stringify({
  edificios: a.escena.edificios, calles: a.escena.calles, caminos: a.escena.caminos, recintos: a.recintos, arboles: a.arboles, vallas: a.vallas, atrezo: a.atrezo,
  cerca: t.cerca.map((q: any) => [...pl(q.a), ...pl(q.b)]), banderas: { atacante: pl(t.banderas.atacante), defensor: pl(t.banderas.defensor) }, suministros: [pl(t.suministros.atacante), pl(t.suministros.defensor), ...t.afueras.map(pl)],
}));
