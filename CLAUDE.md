# BronzeAgeClient: reglas de trabajo para Claude

## Cómo se trabaja el código

Modo **ponytail** siempre encendido, en nivel full, en la nube y en el PC (decidido por el autor el 2026-11-27): en todo trabajo de código se siguen las reglas de `.claude/skills/ponytail/SKILL.md` aunque no se invoque. El nivel ultra no se usa. Antes de abrir un PR se pasa `/ponytail-review`. Un atajo con un límite conocido se marca en el código con un comentario `shortcut: <el límite>, <cuándo mejorarlo>` (decidido por el autor el 2026-11-27), y `/ponytail-debt` los lista todos.

- **Cambios quirúrgicos.** Cada línea cambiada sale de lo pedido. No se retoca código, comentarios ni formato de al lado. Lo muerto ajeno se señala, no se borra; lo que deja huérfano el cambio propio, sí.
- **Criterio de éxito comprobable.** Antes de empezar, cada tarea dice cómo se sabrá que está hecha: «arregla X» pasa a «una prueba que reproduce X, y que pase».
- **El cambio más pequeño no recorta las reglas de la casa.** La subida de versión en `package.json` y el `CHANGELOG.md` forman parte del cambio. Cada versión lleva en su entrada del CHANGELOG, bajo el título, una línea `Novedades:` con viñetas para el jugador, sin jerga técnica (nada de contrato, órdenes, rechazos, motor ni ficheros): son las que enseña la pantalla de acceso (requisito de Víctor del 2026-12-07).

## Las pruebas

Dos suites (decidido por Víctor el 2026-12-15): `batalla` (las batallas del navegador: `servidor-batalla/`, `src/batalla/` y sus pruebas; la lista está en `PRUEBAS_BATALLA` de `vite.config.ts`) e `interfaz` (el resto). Tras un cambio se lanza `npm run test:cambios`: la suite entera del área tocada y, de la otra, solo las pruebas que importan algo de lo cambiado. `npm run test:batalla` y `npm run test:interfaz` lanzan una suite; `npm test`, las dos. Una prueba nueva de batalla se llama `pruebas/batalla<Algo>.test.ts` para caer en su suite.
