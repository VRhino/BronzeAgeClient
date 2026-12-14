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

export default defineConfig({
  root: '.',
  plugins: [bancoMundo3d(), mesaBatalla()],
  server: {
    port: 5174,
  },
});
