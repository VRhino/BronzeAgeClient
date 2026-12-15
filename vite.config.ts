import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

// A diferencia de `cliente/vite.config.ts`, SIN ningún alias `@motor/*` — es la prueba de que este proyecto
// no depende del motor de ninguna forma. Ver README.md.
//
// El motor (`bronzeage-servidor`) sirve en un solo puerto el acceso, el artefacto de mundo y el WebSocket, con el CORS abierto: el cliente
// lo llama directamente (`VITE_API_BASE`, por defecto el mismo host en el puerto 7878; ver `src/apiCliente.ts`). Sin proxy.

/** Solo en desarrollo, para el banco de pruebas del mundo 3D (`pruebas/mundo3d/`, `npm run mundo3d`): sirve el artefacto de mundo y su paquete
 * de relieve que haya generado el motor (`generador/salida/mundo/` del checkout hermano, o `MOTOR`) en `/__banco/mundo` y `/__banco/relieve`.
 * No es una dependencia del motor: son ficheros que se leen como los bajaría el cliente. */
function bancoMundo3d(): Plugin {
  const motor = process.env.MOTOR ?? ['../BronzeAgeFase0', '../BronzeAge'].map((p) => resolve(p)).find((p) => existsSync(p)) ?? '';
  const dir = join(motor, 'generador/salida/mundo');
  const fichero = (prefijo: string) => (existsSync(dir) ? readdirSync(dir).find((n) => n.startsWith(prefijo) && n.endsWith('.bin')) : undefined);
  return {
    name: 'banco-mundo3d',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__banco', (req, res) => {
        const nombre = req.url === '/mundo' ? fichero('mundo-') : req.url === '/relieve' ? fichero('relieve-') : undefined;
        if (!nombre) {
          res.statusCode = 404;
          res.end(`no hay ${req.url} en ${dir}: genera el mundo en el motor`);
          return;
        }
        res.setHeader('Content-Type', 'application/octet-stream');
        res.end(readFileSync(join(dir, nombre)));
      });
    },
  };
}

/** Solo en desarrollo, para la mesa de batalla (`pruebas/batalla/`, `npm run mesa-batalla`): un POST a `/__mesa/abrir` con un ticket
 * (protobuf en base64) abre una batalla con él en el servidor de batallas de este repo, que corre dentro de Vite (`pruebas/batalla/rele.ts`). Si cambia algo de
 * `servidor-batalla/`, la próxima batalla sale de un servidor nuevo, con el código nuevo. */
function mesaBatalla(): Plugin {
  let actual: { mod: unknown; servidor: Promise<{ puerto: number; cerrar: () => Promise<void> }> } | null = null;
  return {
    name: 'mesa-batalla',
    apply: 'serve',
    configureServer(server) {
      // los datos de juego de muestra, para que la mesa (`--mode mesa`, `.env.mesa`) tenga el catálogo de tropas sin motor
      server.middlewares.use('/v1/datos', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(readFileSync(new URL('./pruebas/plaza/datos.json', import.meta.url)));
      });
      server.middlewares.use('/__mesa/abrir', async (req, res) => {
        try {
          const mod = (await server.ssrLoadModule('/pruebas/batalla/rele.ts')) as typeof import('./pruebas/batalla/rele');
          if (actual?.mod !== mod) {
            void actual?.servidor.then((s) => s.cerrar());
            actual = { mod, servidor: mod.arrancar() };
          }
          let ticket = '';
          for await (const trozo of req) ticket += String(trozo);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(await mod.abrir((await actual.servidor).puerto, ticket)));
        } catch (e) {
          res.statusCode = 500;
          res.end(e instanceof Error ? e.message : String(e));
        }
      });
    },
  };
}

/** Del CHANGELOG, solo lo que enseña la pantalla de acceso (`leerNovedades`, las tres primeras): la versión y la fecha de cada entrada y sus `Novedades:`.
 * El resto (notas técnicas, rutas, atajos) no viaja en el paquete del jugador. */
export function recortarChangelog(md: string, n = 3): string {
  const entradas = md.replace(/\r\n/g, '\n').split(/^## /m).slice(1).flatMap((e) => {
    const lineas = e.split('\n'), i = lineas.findIndex((l) => l.trim() === 'Novedades:');
    if (i < 0) return [];
    const fin = lineas.findIndex((l, k) => k > i && !l.startsWith('- '));
    // del título, solo la versión y la fecha
    const titulo = /^\[[^\]]+\](?:\s*—\s*\d{4}-\d{2}-\d{2})?/.exec(lineas[0]!)?.[0] ?? lineas[0];
    return [`## ${[titulo, ...lineas.slice(i, fin < 0 ? undefined : fin)].join('\n')}\n`];
  });
  return entradas.slice(0, n).join('\n');
}

function changelogDelJugador(): Plugin {
  return {
    name: 'changelog-del-jugador',
    enforce: 'pre',
    load(id) {
      if (!id.endsWith('/CHANGELOG.md?raw')) return;
      return `export default ${JSON.stringify(recortarChangelog(readFileSync(id.slice(0, -'?raw'.length), 'utf8')))};`;
    },
  };
}

/** Las pruebas de la suite de batalla; las demás de `pruebas/` son la de interfaz. */
export const PRUEBAS_BATALLA = ['pruebas/batalla[A-Z]*.test.ts', 'pruebas/campo3d.test.ts', 'pruebas/mesaBatalla.test.ts'];

export default defineConfig({
  root: '.',
  plugins: [bancoMundo3d(), mesaBatalla(), changelogDelJugador()],
  server: {
    port: 5174,
  },
  // Dos suites (Víctor, 2026-12-15): `batalla` (las batallas del navegador: servidor-batalla/, src/batalla/ y la mesa) e `interfaz` (el resto del
  // cliente). `npm run test:batalla`, `npm run test:interfaz` o `npm run test:cambios` (solo la que toca lo cambiado; scripts/pruebas-cambios.mjs).
  test: {
    projects: [
      { extends: true, test: { name: 'batalla', include: PRUEBAS_BATALLA } },
      { extends: true, test: { name: 'interfaz', include: ['pruebas/**/*.test.ts'], exclude: PRUEBAS_BATALLA } },
    ],
  },
});
