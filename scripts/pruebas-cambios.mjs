// Las pruebas de lo cambiado (Víctor, 2026-12-15): la suite entera del área que se ha tocado (`batalla`: servidor-batalla/, src/batalla/ y sus pruebas;
// `interfaz`: el resto del código) y, de la otra, solo las pruebas que importan algo de lo cambiado (`vitest --changed`, por el grafo de módulos).
// Uso: `npm run test:cambios` (contra origin/main) o `npm run test:cambios -- <rama o commit>`. Cuenta lo commiteado, lo sin commitear y lo nuevo.
import { execSync, spawnSync } from 'node:child_process';

const base = process.argv[2] ?? 'origin/main';
const lineas = (c) => execSync(c, { encoding: 'utf8' }).split('\n').filter(Boolean);
const cambiados = [...new Set([...lineas(`git diff --name-only ${base}`), ...lineas('git ls-files --others --exclude-standard')])];

const deBatalla = (f) => /^(servidor-batalla|src\/batalla|pruebas\/batalla)\//.test(f) || /^pruebas\/(batalla[A-Z]\w*|campo3d|mesa[A-Z]\w*)\.test\.ts$/.test(f);
// shortcut: package.json cuenta como no-código (casi siempre es la versión); si cambian dependencias, lanzar `npm test` a mano
const deCodigo = (f) => !/(\.md$|^docs\/|^package\.json$)/.test(f);
const codigo = cambiados.filter(deCodigo);
const enteras = { batalla: codigo.some(deBatalla), interfaz: codigo.some((f) => !deBatalla(f)) };

console.log(`${cambiados.length} ficheros cambiados frente a ${base}; suite entera: ${Object.keys(enteras).filter((k) => enteras[k]).join(' y ') || 'ninguna'}`);
let fallo = 0;
for (const [suite, entera] of Object.entries(enteras)) {
  const args = ['vitest', 'run', '--project', suite, ...(entera ? [] : ['--changed', base, '--passWithNoTests'])];
  console.log(`\n▶ ${suite}: ${entera ? 'entera' : 'solo las que importan lo cambiado'}`);
  fallo ||= spawnSync('npx', args, { stdio: 'inherit', shell: process.platform === 'win32' }).status ?? 1;
}
process.exit(fallo);
