# Cliente de jugador

Cliente de jugador de Bronze Age Collapse. Vive en su propio repositorio y **habla con el backend
(`BronzeAgeFase0`) solo por red**: sin alias `@motor/*`, sin `paths` en `tsconfig.json`, sin import de su
código fuente. Ese aislamiento es el criterio de cierre de la Fase C del backend.

Nace de una decisión concreta (2026-08-26, hito **C11b** del roadmap del backend,
`Docs/Arquitectura/3_Plan_Evolucion_Roadmap.md`): en vez de que el backend rasterice el terreno y lo sirva
como imagen/rejilla, este cliente lleva su **propia copia** de las funciones puras de evaluación de terreno
(`src/terreno/`) y lo recalcula él mismo a partir de los parámetros públicos que ya sirve
`GET /jugador/partidas/:gameId/mapa/:mapaId` (Fase C11a).

## Documentación

- [`docs/Analisis_Brecha_Backend.md`](docs/Analisis_Brecha_Backend.md) — qué ofrece el backend, qué consume
  este cliente y qué falta, con checklist. **Empezar por aquí.**
- [`docs/COMANDOS.md`](docs/COMANDOS.md) — los 76 comandos de partida y cuáles están cableados.
- [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) — endpoints, formas de petición y respuesta.
- [`docs/Features_Pendientes.md`](docs/Features_Pendientes.md) — cómo se quiere que sea la interfaz.
- [`docs/Mundo_3D.md`](docs/Mundo_3D.md) — el paso del modo mundo a 3D: decisiones, valores, piezas y fases.

## Por qué duplicar el terreno en vez de importarlo

Duplicar el evaluador de terreno (no importarlo) es una decisión informada, no una improvisación — ver
`Docs/Arquitectura/9_Reglas_vs_Simulacion.md` en el backend: las funciones
de `src/terreno/` de aquí son **T2a** ("regla de entrada propia/no privilegiada, el cliente puede calcularla
sin viaje de red") — el terreno lo ve todo el mundo por igual, no es información privilegiada de ningún
jugador ni de ningún rival. El coste aceptado es el mismo que en cualquier T2a: la fórmula existe dos veces
(servidor por autoridad — aunque hoy el servidor tampoco la ejecuta para nada propio, solo la generó una vez —
y cliente por presentación) y puede divergir si una cambia sin la otra. Ver `src/terreno/README.md` para el
detalle y la disciplina de mantenimiento.

## Qué hace hoy

- **Mapa del mundo**: terreno (biomas, relieve, ríos, bosques fusionados), nodos de recurso, niebla de guerra
  con sus tres estados, fronteras propias y ajenas, asentamientos vistos y recordados, ejércitos propios y
  avistados, caravanas, caminos y campamentos de bandidos.
- **Vista de asentamiento**: el trazado urbano que llega calculado en la proyección, con murallas y
  edificios.
- **Panel de interacción**: pestañas de Facción (crear, unirse), Asentamientos (fundar con previsualización
  sobre el mapa, almacén, edificios, muralla) e Información.
- **Héroe**: si la membresía no tiene héroe, la única pantalla es la de crearlo (provisional: solo el nombre).
  Su nombre sale en el menú de esquina, el panel de Facción y el selector de cargos. El **panel Héroe** (riel del
  Mapa y barra del Asentamiento) enseña su ficha y reparte atributos, lista sus escuadras con la guarnición, y
  gestiona sus loadouts. Si está herido, lo dice y cuánto le queda.
- **Bandidos**: clic en un campamento abre su ficha y marcha hacia él; con la columna a 15 o menos, «Atacar». Las plazas de
  otra Facción se cercan (contrato 0.82.0), y el cliente aún no lo tiene.
- **Subida de nivel**: la pestaña Resumen enseña si la plaza puede subir, qué cuesta y qué lo impide; el Gobernador
  la pide. Las mejoras de edificio tardan y salen en la Cola.
- **Compañía y chat** (contrato 0.77.0): grupos de hasta 5 héroes, amigos y bloqueados en la ventana «Compañía» (botón de la barra del jugador, con insignia de pendientes), la tira
  del grupo y los avisos de invitación sobre cualquier pantalla, y el chat por canales (región, o el de dentro en una plaza, un campamento, un pueblo o una avanzada; Facción, grupo, privado, batalla y bando) abajo a la izquierda. Las 12 órdenes
  están en [`docs/COMANDOS.md`](docs/COMANDOS.md); la pantalla, en `docs/Diseno_Interfaz.md` §5.
- **Comandos**: 23 de los 76 de jugador — ver [`docs/COMANDOS.md`](docs/COMANDOS.md).

Las zonas de Facción llegan ya fusionadas del servidor y **así debe seguir siendo**: fusionarlas aquí con
`unirFormas`/`unirPoligonos` no se puede, porque su entrada (la posición de asentamientos rivales) es
privilegiada (T2b, doc 9 del backend). Terreno y bosques sí se fusionan localmente porque son T2a.

## Qué NO hace todavía

El detalle, con checklist, está en
[`docs/Analisis_Brecha_Backend.md`](docs/Analisis_Brecha_Backend.md). En titulares:

- **`asentamientos` ya no es "todos los tuyos".** Desde el 2026-09-06 (jugador situado) el campo trae
  SOLO la plaza donde el jugador está físicamente parado —cero o un elemento—, no la lista completa de su
  Facción. `src/ui/pestanaAsentamientos.ts` sigue escrito sobre el supuesto viejo (`asentamientos[0]`), así
  que un jugador que salga a caminar con su columna verá su propia pestaña de Asentamientos vacía. Es un bug
  latente, no solo una carencia — ver el detalle en `docs/Analisis_Brecha_Backend.md`, sección "Lo más
  urgente".
- **La fundación elige un punto en el mapa que ya no se envía.** Desde el 2026-09-08 `fundarAsentamiento`
  solo lleva `faccionId` — el backend funda donde está la columna del fundador (Doc 1.3). El punto que se
  marca en el mapa es hoy solo la vista previa de recursos; el flujo real necesita `salirAlMundo`, sin
  cablear. Ver `CHANGELOG.md`.
- **Sin tiempo real**: el único refresco es el botón de recargar. El WebSocket de la partida y el cursor
  `/eventos` están sin consumir.
- **53 de 76 comandos sin interfaz**, entre ellos todo el sistema militar, el de ejércitos, el de comercio,
  el de diplomacia, la interacción en el mapa y la composición de columna compartida.
- **La creación del héroe es provisional** (clase, género y aspecto fijos), y el panel Héroe aún no tiene equipo
  ni perks — ver `docs/Features_Pendientes.md` §0.
- **Sin leer `GET /v1/balance`**: hay valores del servidor copiados a mano en `src/ui/`.
- No soporta partidas creadas con `region` (ver la limitación documentada en `src/terreno/elevacion.ts`).
- No crea partidas (eso es administración): asume que una partida con el `gameId` indicado ya existe.

## Uso

Desde la fase 7 (2026-10-26) el cliente habla con el **motor en Rust** (`VRhino/BronzeAge`) por la sesión del contrato 05 (ver
[`src/contrato/README.md`](src/contrato/README.md)). Requiere el servidor del motor corriendo aparte, con su artefacto de mundo:

```bash
# en el motor (la primera vez, el mundo: cd generador && npm ci && npm run generar && npx tsx scripts/generar-mundo.ts 42 salida/mundo)
CODIGO_REGISTRO_BOTS=dev-bots ADMINISTRADORES=jefa cargo run --release -p servicio   # 127.0.0.1:7878
```

```bash
npm install
npm run dev        # http://127.0.0.1:5174
```

El login es con **cuenta** del servicio de acceso del motor (nick + contraseña). La primera vez se marca "No tengo cuenta — crear una"; si
el servidor arrancó con `CODIGO_REGISTRO`, hay que poner ese código. El token se guarda en `localStorage`; cuando caduca (12 h) la UI vuelve
al login. El motor tiene **una sola partida** por servidor: la pantalla de partidas enseña solo «Mundo». La primera vez hay que crear el héroe
(el motor aún le pone «Héroe N»).

El servidor sirve en un solo puerto el HTTP de acceso, el artefacto de mundo y el WebSocket, con el CORS abierto: por defecto el cliente lo
busca en el mismo host, puerto 7878; `VITE_API_BASE=http://<host>:<puerto>` lo apunta a otro (también para `npm run build`).

En `npm run dev`, `?sinNiebla` en la URL quita la niebla del mapa (para mirar el terreno entero) y `sesionBronzeAge` en la consola es la
sesión, con su almacén.

**F4** abre, solo con `npm run dev` (nunca en producción), el panel de órdenes de administración (`src/ui/panelAdmin.ts`): se entra con una cuenta de administración que no sea
la tuya (el motor deja una sola sesión por cuenta y cerraría tu partida), se elige la orden, se rellena su JSON (la plantilla ya lleva tus
ids y la posición de tu primer ejército, en milésimas) y debajo sale lo que contestó el motor. La forma de cada orden está en
`Docs/Mechanics/Comandos_Parametros.md` del motor. **F10** abre el de rendimiento.

La pantalla de acceso enseña las Novedades del `CHANGELOG.md`, pero el paquete no lleva el fichero entero: el plugin `changelogDelJugador`
de `vite.config.ts` lo deja en la versión, la fecha y las líneas `Novedades:` de las tres últimas entradas. Las notas técnicas no salen del repo.

### Mesa de batalla (la interfaz de dentro de una batalla, sin partida)

```powershell
npm run mesa-batalla
```

Abre `http://localhost:5176/pruebas/batalla/` con una batalla viva y jugable contra la IA, sin motor, lanzador ni cuenta: el plugin
`mesaBatalla` de `vite.config.ts` arranca dentro de Vite el servidor de batallas de este repo (`servidor-batalla/`) y hace de relé con un
ticket de muestra (`pruebas/batalla/tickets.ts`, el `BattleTicket` del contrato, con tropas de `pruebas/plaza/datos.json`). `?tipo=` elige
la muestra: `campamento`, `campo-abierto`, `caravana`, `asedio`, `saqueo-pueblo`, `avanzada`, `saqueo-caravana`, `intento-ocupacion`,
`contra-rebeldes`, `levantamiento` y `retoma`.

**F9** abre el panel del ticket (`pruebas/batalla/panel.ts`): el tipo, la duración, los héroes de cada bando (nombre, clase, si van a tus
órdenes) con sus escuadras (tropa, efectivos, nivel), las escuadras sin héroe y el resto del contexto en JSON. Lo que cambias se guarda en el
navegador; «Abrir con este ticket» lo juega, y «Volver a la muestra» (o `?tipo=`) empieza de cero. F9 es una tecla que la batalla no usa.
Cada carga abre una batalla nueva con el ticket guardado, también la recarga de Vite al guardar un fichero de la interfaz
(`src/batalla/`); un cambio en `servidor-batalla/` vale desde la siguiente.

La mesa solo existe en local: el plugin es solo de `vite` en desarrollo (`apply: 'serve'`) y `npm run build` no construye `pruebas/`, así que
`dist/` no lleva nada de ella.

Todo sale en campo llano. El asedio no tiene murallas, y en los cuatro de rebeldes (intento de ocupación, contra rebeldes, levantamiento y
retoma) el servidor de batallas aún no pone a los rebeldes de poder fijo: su bando sale vacío y la batalla se gana al empezar.

### Batallas en local

Las batallas se juegan en el servidor de batallas de este repo (`servidor-batalla/`), con el motor y su lanzador en local. Hacen falta
cuatro procesos, cada uno en su terminal (en PowerShell; en el motor se compilan `bronzeage-servidor` y `bronzeage-lanzador`):

```powershell
# 1. el motor, con las batallas en Unity y un código para dar de alta al lanzador
$env:BRONZEAGE_BATALLAS_EN_UNITY = '1'; $env:CODIGO_REGISTRO_SERVIDORES = 'srv-local'; <motor>\target\debug\bronzeage-servidor.exe
# 2. el servidor de batallas (ws://127.0.0.1:8792)
$env:SECRETO_RELE = 'rele-local'; $env:PUERTO_BATALLAS = '8792'; npm run batallas
# 3. el lanzador del motor, que arranca el relé de este repo por cada batalla
$env:LANZADOR_MOTOR = '127.0.0.1:7878'; $env:LANZADOR_NICK = 'lanzador-local'; $env:LANZADOR_CLAVE = 'clave-lanzador-local'
$env:CODIGO_REGISTRO_SERVIDORES = 'srv-local'; $env:LANZADOR_HOST = 'ws://127.0.0.1:8792'; $env:LANZADOR_PUERTOS = '7801-7810'
$env:LANZADOR_PROCESO = 'node'; $env:LANZADOR_ARGUMENTOS = '--import tsx <este repo>/servidor-batalla/rele.ts'
$env:BATALLAS = 'ws://127.0.0.1:8792'; $env:SECRETO_RELE = 'rele-local'; <motor>\target\debug\bronzeage-lanzador.exe
# 4. el cliente
npm run dev
```

`LANZADOR_ARGUMENTOS` se parte por espacios: la ruta del relé no puede llevar ninguno. Cambiar algo de `servidor-batalla/` pide reiniciar
el servidor de batallas (las batallas abiertas se pierden); al guardar un fichero del cliente, Vite recarga la página y quien esté en una
batalla sale de ella.

Las pruebas de punta a punta (`pruebas/batallaPuntaAPunta.test.ts`) van contra todo esto levantado, con una cuenta de administración:

```powershell
$env:BATALLAS_E2E = '1'; $env:BRONZEAGE_URL = 'http://127.0.0.1:7878'; $env:ADMIN_NICK = '<nick>'; $env:ADMIN_CLAVE = '<clave>'
$env:BATALLAS = 'ws://127.0.0.1:8792'; npx vitest run pruebas/batallaPuntaAPunta.test.ts
```
