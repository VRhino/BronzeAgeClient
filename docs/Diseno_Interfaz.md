# Guía de interfaz — "bronce y arcilla"

Sistema visual del **cliente-jugador** (pantallas nuevas: login, facción, mapa, asentamiento).
Léelo antes de diseñar o maquetar cualquier pantalla nueva. La interfaz anterior vive en `#/legacy`
y **no** sigue esta guía — no la toques.

## Índice

1. [Dirección](#1-dirección)
2. [Referencias](#2-referencias)
3. [Tokens](#3-tokens)
4. [Componentes](#4-componentes)
5. [Estructura de pantalla](#5-estructura-de-pantalla)
6. [Reglas al añadir UI](#6-reglas-al-añadir-ui)
7. [Dónde vive en el código](#7-dónde-vive-en-el-código)
8. [El listón: interfaces de juego](#8-el-listón-interfaces-de-juego)

---

## 1. Dirección

**Juego de estrategia de la Edad de Bronce.** Placas de bronce, tablillas, oro pulido, terracota;
nada de "glassmorphism" azul ni neón. Warm-dark: negros cálidos (`#0c0a08`) en vez de azul marino.
El mapa es el héroe; la UI es un marco de bronce a su alrededor, con profundidad (sombras, filetes,
biseles) pero sin ruido.

Tono: sobrio, "arqueológico". Titulares en versales serif (como una inscripción). Datos en sans,
legibles. El oro es para lo importante (acción principal, valores destacados), el bronce para el
chasis, la terracota para avisos.

**Antes de diseñar una interfaz nueva, mira el §8**: ahí están las pantallas que marcan el listón (Víctor, 2026-12-13).

## 2. Referencias

- **Total War: Rome** — HUD de mármol + bronce, cornisas, serif imperial, minimapa enmarcado en
  bronce. → [Total War Wiki — User interface](https://totalwar.fandom.com/wiki/User_interface)
- **Total War Saga: Troya** — la referencia más cercana en tema (Egeo micénico, Edad de Bronce).
  Barra de recursos arriba con icono + reserva + renta por recurso; paleta bronce/terracota,
  motivos geométricos egeos. Es el modelo de la tira de recursos del asentamiento.
  → [Total War Wiki — A Total War Saga: Troy](https://totalwar.fandom.com/wiki/A_Total_War_Saga:_Troy)
- **Nebuchadnezzar / Pharaoh / Zeus** (Impressions city-builders) — paneles de piedra, recursos
  sobredimensionados y legibles de un vistazo, iconografía clara.
  → [PC Gamer — Nebuchadnezzar](https://www.pcgamer.com/nebuchadnezzar-channels-classic-city-builders-like-pharaoh-and-zeus/)
- **Game UI Database** — catálogo de HUDs de estrategia para pescar patrones concretos.
  → [gameuidatabase.com](https://www.gameuidatabase.com/index.php?plat=2)
- **Bronze Age** (Commodore Shawn) — 4X/city-builder de la Edad de Bronce, mismo tema.
  → [itch.io](https://commodoreshawn.itch.io/bronze-age)
- Técnica CSS: marcos ornamentales con **bordes concéntricos** apilados y **elementos de esquina**
  absolutos; 9-slice / `border-image` si algún día hay assets. (No hay assets: todo es CSS.)

## 3. Tokens

Definidos en `:root` de `src/style.css`. Úsalos, no metas hex sueltos.

| Token | Valor | Para |
|---|---|---|
| `--tinta` | `#0b0805` | juntas oscuras, sombras de contacto |
| `--marco-bg` / `--marco-bg-alt` | `#191410` / `#221a12` | fondo de panel (gradiente entre los dos) |
| `--marco-panel` | `#14100c` | fondo de columna lateral |
| `--bronce` / `--bronce-osc` | `#a9793f` / `#6b4a29` | bordes, chasis, hilera de dentículos |
| `--oro` / `--oro-claro` | `#d8b878` / `#f1dcae` | acción principal, valores destacados, titulares |
| `--terracota` | `#bf5233` | avisos, notas de estado ("parado", "en obra") |
| `--pergamino` | `#ede0c4` | texto sobre paneles cálidos |
| `--fuente-titulo` | `'Cinzel', serif` | `h1/h2/h3`, `.faction-kicker`, nombres |
| `--placa` / `--placa-sutil` | `box-shadow` multi-capa | el "marco de placa de bronce" (ver abajo) |
| `--denticulo` | `repeating-linear-gradient` | moldura de dentículo (hilera de dientes de bronce) |

Los de la interfaz nueva, de barro y bronce, están en `:root` de `src/estilos/piezas.css`:

| Token | Para |
|---|---|
| `--barro` / `--barro-claro` | el fondo de lo que se lee (el blasón, los letreros) |
| `--barniz` / `--tinta-barro` | la banda de las cabeceras y las rayas / el texto sobre barro |
| `--bronce-placa` | el fondo de lo que se pulsa (la barra, la repisa, las obras) |
| `--marco` | el marco doble de bronce de toda pieza nueva; sustituye a `--placa` |
| `--espirales` | la banda de espirales de las ventanas |
| `--faccion` | el color de la Facción en los dibujos, azul si aún no tienes (el rojo es del enemigo); lo pone la pantalla en su raíz |

Se conservan los tokens viejos (`--accent-gold`, `--radius-*`, `--transition`, …); los nuevos los
complementan.

### El marco de placa de bronce

`box-shadow: var(--placa)` sobre cualquier caja da: filete claro interior → junta oscura → banda de
bronce → junta exterior → sombra proyectada. Combínalo con `border: 1px solid var(--bronce)`,
`border-radius: 2–3px` (esquinas casi rectas, es metal) y fondo
`linear-gradient(180deg, var(--marco-bg-alt), var(--marco-bg))`.

### Dentículo

`background: var(--denticulo)` en una tira de 2–4 px (un `::after` a `top:6px` o pegado a un borde)
remata cabeceras y paneles con la moldura clásica. `opacity: .5` para que sea sutil.

## 4. Componentes

- **Dibujos** (`src/dibujos/dibujos.svg`, `dibujo(id)`) — los iconos de la interfaz nueva, en una hoja con un `<symbol id="d-…">` cada uno: los edificios son
  `e-<tipo>` y los recursos `r-<recurso>`, con los nombres del motor. Sustituyen a los emojis. La hoja no se edita a mano: la saca `exporta.js` de la maqueta
  aprobada (`node exporta.js <salida.svg>`), que vive fuera del repo, en los ficheros del proyecto. `pruebas/dibujos.test.ts` avisa si el código pide uno que falta.
- **Letrero** (`.letrero` dentro de `.tip-ficha`) — la ficha de barro que sale al pasar por encima de una pieza de la plaza o del mundo: un título y una o dos líneas.
- **Losa** (`.losa`, `src/ui/piezas.ts` y `src/estilos/piezas.css`) — la ventana o la carta de barro: `cabecera` de barniz con su ✕, `banda` de espirales, `lenguetas` para sus
  partes, `cinta` para los títulos de dentro, `nota` (dibujo, nombre y una línea) para cada fila, `recursos` y `adobes` para las cantidades, `lacre` para lo que es de un vistazo
  («Tuya», «En guerra») y `acto` para los botones: `fuerte` (bronce claro) la acción principal, `peligroso` (rojo) lo que no tiene vuelta. Lo que no se puede sale apagado y su
  motivo se lee debajo, en `.losa-motivo`.
- **Muñecos** (`tropa(id)`, `heroe(clase)`) — cada tropa y cada clase de héroe con su figura; el color del suelo es el tier de la tropa.
- **Panel flotante** — `.mapa-panel`, `.mapa-seleccion`, `.asent-panel`, `.login-card`:
  fondo cálido + `border` bronce + `--placa` + tira de dentículo. Sin `backdrop-filter`.
- **Botón primario** (`.btn-primary`) — placa de oro embosada: gradiente `--oro-claro → --oro →
  #b98f4e`, texto `#201509` en versales `--fuente-titulo`, brillo interior arriba, sombra de canto.
  Hover sube 1 px; active baja 1 px. Uno por pantalla (la acción principal).
- **Botón secundario** (`.btn-secondary` y afines: riel, zoom, menú, pestañas de la barra) — bronce
  oscuro `linear-gradient(#241c14, #17110c)`, borde `--bronce-osc`, texto `--pergamino`. Estado
  `.activo`/`.active`: borde `--oro` + glow interior.
- **Kicker** (`.faction-kicker`) — versal serif, `letter-spacing: .22em`, color `--oro`, con una
  barrita de bronce (`::before`, 14×2 px) delante. Es la etiqueta de sección.
- **Ficha de dato** (`.faction-stats div`, `.asent-nivel`, …) — cajita `--marco-bg-alt` con borde
  `--bronce-osc`, `border-radius: 2px`; label en `--text-muted`, valor en `--oro-claro`.
- **Fila de lista** (`.asent-edif-item`, `.mapa-lista-item`) — fondo cálido translúcido, borde
  `--bronce-osc`; si representa algo con color propio (edificio), muesca de 3 px a la izquierda con
  ese color (`--swatch`). Hover: borde `--bronce` + tinte oro.
- **Tooltip** (`.asent-tooltip`) — panel mini con `--placa-sutil`; título en `--fuente-titulo` +
  `--oro-claro`, cuerpo `--text-secondary`. `pointer-events: none`, sigue al cursor, clamp al viewport.
- **Tooltip con ficha** (`.ta-tip`, de los árboles de tecnologías y de tropas; y desde 0.192.0 `.ta-tip.tip-ficha`, `ui/tipFicha.ts`) —
  placa de bronce de hasta 400 px: cabecera con el icono (svg del edificio o emoji del recurso), el nombre en `--fuente-titulo` `--oro-claro`
  y una línea `.ta-meta`; secciones con `h4` en versal dorada con su barrita de bronce, listas, y piezas `.ta-rec` (icono y cifra, en rojo
  `.falta` lo que no hay). Un elemento lo pide con `data-tip="tipo:argumento"` (`atributoTip`) y quien sabe pintar ese tipo se apunta con
  `registrarTip`. Sigue al ratón (encima si abajo no cabe), con el teclado sale junto al elemento, y se va al
  salir, con Esc o al hacer clic. Si un repintado cambia el elemento por otro igual, pasa a él con las cifras nuevas. En la plaza va sobre barro
  (`.letrero.vp-letrero`): lo usan las cartas de «Construir» y los recursos del Almacén (`ui/tipsPlaza.ts`).
- **Tira de recursos** (`.asent-recursos`) — chips `icono + cifra` flotando abajo-centro sobre el
  mapa, uno por recurso con `floor(cantidad) >= 1`. Cada chip lleva una **barra de llenado**
  (`--llenado: %` sobre `cantidad / capacidad`) en el borde inferior, y un **tooltip** al pasar el
  cursor (`::after` con `data-nombre` + `data-detalle`, dos líneas). Oro por defecto, terracota al
  90 %+. Icono y nombre salen de `RECURSO_ICONO` / `RECURSO_NOMBRE` (`src/paletas.ts`).
- **Medallón del héroe** (`.mapa-avatar`) — el yelmo del color de tu Facción con tu nivel. Abre Tu base por el héroe; los ajustes, la Crónica y «Cerrar sesión» están ahí.
- **Lienzo del mapa** (`.mapa-lienzo`, `.asent-lienzo`) — marco `--placa` + `inset` oscuro (viñeta),
  esquinas casi rectas. El canvas lo llena al 100 %.

## 5. Estructura de pantalla

- **Fondo**: siempre `position: fixed; inset: 0`, warm-dark con viñeta radial. El mapa, a pantalla
  completa y en 3D (mundo, plaza, campamento, pueblos y avanzadas).
- **Chrome flotante**: el medallón del héroe arriba-derecha y paneles que se despliegan junto a su disparador.
- **Avisos y elecciones, arriba al centro**: bajo la barra salen los avisos (`.aviso-global`) y, en el mundo y en el modo
  mapa, la lista de qué hay bajo un clic cuando son dos o más cosas (`.eleccion-clic`, 0.93.0): una losa de barro con una
  fila por cosa (su dibujo, qué es y un detalle). Mientras está abierta, el aviso que hubiera espera debajo.
- **Lo que corre prisa** (`.av-placas`, `ui/prisa.ts`, 0.271.110): una placa de pergamino, con su reloj y sus botones, por cada cosa que no espera: tu batalla empieza, un ejército
  convoca, alguien te persigue, te invitan a un grupo o te piden entrar en el tuyo. Van en la misma pila que `.aviso-global`, encima de él; se ve la primera y las demás se abren
  con «Y N más». Con la ventana que ya las enseña abierta (Avisos, Compañía), no se repiten. Una nueva se añade en `placasDe`, no como otro cartel.
- **Misiones** (`.losa.vp.ms`, `src/estilos/misiones.css`, clases `ms-…`; maqueta aprobada por Víctor, 2026-12-23): `ui/ventanaMisiones.ts`, con las tuyas, las de tu plaza y las de tu Facción. Las cumplidas van
  delante y se cobran con «Recoger». Lo que siguen las misiones, sin pantalla, en `misiones.ts`.
- **El tablón de encargos** (`src/estilos/tablon.css`, clases `en-…`; maqueta aprobada por Víctor, 2026-12-24): `ui/tablon.ts`, con las reglas en `ui/tablonLogica.ts`, dentro de Misiones para tu ciudad y de la ventana de la Facción para la suya.
  - Cada encargo es un papel clavado, con su escena (qué, adónde), quién lo ha cogido, los sitios que quedan y lo que se lleva cada uno. En oro, el tuyo; en verde y con sello, el cumplido. Con más de ocho salen los sellos por clase.
  - Un cargo lo cuelga desde **la mesa**: lo que os falta ahora, ya escrito, o una de las seis clases. El papel de muestra va arriba, tumbado y a todo el ancho, y cambia con cada toque; debajo, lo que se elige, con los bienes por familias (primero, lo que falta). Lo que se puede prometer va encima, en «Para pagar».
  - En el de tu ciudad, arriba, el regalo del primer encargo del día y las medallas que ya llevas; debajo, **la semana** (`ui/tablonSemana.ts`): los tres que más ayudaron la pasada y, en cuatro casillas, de dónde sale tu Participación de esta.
  - En el mapa grande (`ui/tablonMapa.ts`), el estandarte «Encargos» los señala con un papel sobre su sitio. Desde la carta de un sitio, «Pedir ayuda en el tablón»; desde la mesa, «Buscar en el mapa» (`ui/elegirSitio.ts`).
- **El rollo de misiones** (`.ms-rollo`, `ui/misionesEnPantalla.ts`): a la derecha, junto a los estandartes, hasta tres misiones que eliges con el banderín, también las que coges del tablón, y arriba la guía de quien llega
  (`guia.ts`; su lógica, en `capitulos.ts`): los seis capítulos en sellos, los pasos del que toca y su botón. Se enrolla con su lengüeta; en el móvil son aros.
- **«Elige casa»** (`src/estilos/guia.css`, clases `ec-…`; maqueta aprobada por Víctor, 2026-12-24): la misma guía es un libro arriba de «Las tuyas» (`ui/guia.ts`), donde se pregunta antes de saltar un capítulo.
  - Las dos cartas, unirse o fundar (`ui/eligeCasa.ts`), se abren solas al acabar el segundo capítulo y, desde el libro, hasta que la carta queda fijada.
  - El tablón del campamento (`ui/tablonCampamento.ts`), para quien no tiene ciudad: quién busca gente, los tres encargos y, a la Facción que perdió la suya, sus dos salidas.
  - A la puerta de una ciudad que busca gente sale una placa verde (`ui/prisa.ts`), y los bandidos a los que manda la guía llevan una flecha encima (`mundo3d/carteles.ts`).
- **Avisos** (`.losa.vp.av`, `src/estilos/avisos.css`, clases `av-…` y `cr-…`; maqueta aprobada por Víctor, 2026-12-23): `ui/ventanaAvisos.ts`, con lo tuyo por clases (un sello por clase, con lo que no has leído) y **Crónica
  del mundo** (`cronica.ts`), por días.
- **Informe de combate** (`ui/informeCombate.ts` saca los datos y `ui/parteCombate.ts` lo pinta, dentro de Avisos): cada bando en su campo, el tuyo siempre azul y a la izquierda, el enemigo rojo y a la derecha mirando hacia
  ti, con lo que queda de cada uno (Víctor, 2026-12-23). Vale para bandidos y para los combates entre jugadores, con lo que ganas o pierdes del carro. Del motor no llegan bajas por escuadra, así que no salen.
- **La batalla** (`src/batalla/`, `src/estilos/batalla.css` y `batallaTab.css`; clases `bt-…`, `bc-…` las cartas, `bd-…` la tablilla, `bn-…` los dos bandos, `bf-…` el final, `bk-…` las teclas y `be-…` la entrada; maqueta aprobada
  por Víctor, 2026-12-23). Abajo, las cartas **sueltas, sin cuadro que las encierre, con la barra de órdenes debajo**, juntas por su dueño, cuyo nombre las elige todas. El color de la carta y de la túnica dice de quién es:
  lo tuyo amarillo, tus mercenarios verde, aliados azul y enemigo rojo; la rareza va en la tira de debajo de la moral. Una orden sale solo si las elegidas pueden usarla. Arriba, los dos bandos con el reloj en medio y, colgando,
  lo que se disputa. **Antes de empezar no se enseña nada del enemigo**, ni su número: al entrar va en sombra y siempre con las mismas figuras.
  Se juega también **con el dedo**: tocar lo tuyo elige, tocar el suelo o al enemigo con algo elegido manda allí, un dedo mueve la cámara y dos la giran y la acercan. En pantallas chicas la tablilla sale plegada.
- **Chat** (`.chat-raiz`, `ui/chat.ts`; lógica sin DOM en `ui/chatLogica.ts`; `src/estilos/chat.css`, clases `ch-…`; Víctor, 2026-12-16 y 2026-12-23): uno solo para todas las pantallas
  (mundo, plaza, campamento, pueblo y batalla), abajo a la izquierda, montado por `ui/capaSocial.ts`. **Cerrado es solo un botón** (`.chat-boton`) con los mensajes sin leer; se abre con él o con Intro y
  se cierra con ✕ o Esc, y en una pantalla chica arranca cerrado. **En batalla** arranca cerrado: Intro lo abre y deja todas las teclas a la escritura, y otro Intro envía y lo cierra.
  Los canales van en una columna (en el móvil, arriba) y son los que tienes ahora: Región en el mapa, el sitio donde estás con su nombre, Batalla y Bando combatiendo,
  Facción si tienes una, Grupo si estás en uno, y uno por cada privado abierto. **Cada canal tiene su color**, en su punto y en el nombre de quien habla (región arena, plaza
  terracota, Facción oro, grupo verde, privado violeta, batalla rojo, bando azul). Tocar un nombre abre su tarjeta (`.ch-con`: Facción y nivel, susurrar, invitar, amistad y Bloquear, que pide un segundo toque). Solo baja
  al último mensaje si ya estabas abajo. Los bloqueados no se ven en ningún canal. El historial (100 mensajes por canal) se guarda en el navegador por héroe y se borra al cerrar sesión (`borrarHistorialDeChat`).
- **Con una ventana abierta** el chat y la tira del grupo se apartan o se esconden si no caben, y vuelven al cerrarla.
- **Tira del grupo** (`.cp-tira`, `htmlTira`): **solo se ve si estás en un grupo**. A la izquierda, un renglón por integrante, tú incluido (Víctor, 2026-12-16): su figura, su nombre, la corona del Líder, espadas rojas
  si combate y los muñecos de los mercenarios que manda. Tocar uno abre su ficha en Compañía. Una lengüeta la pliega y se recuerda en el navegador; en el móvil no sale.
- **Compañía** (`.losa.vp.cp`, `ui/compania.ts`, `src/estilos/compania.css`, clases `cp-…`; maqueta aprobada por Víctor, 2026-12-23): la abre el estandarte «Compañía», con lo que espera respuesta (`pendientesDeCompania`).
  **Grupo**: los cinco sitios con quien está en cada uno y sus mercenarios, el +10 % de experiencia y, para el Líder, quién pide entrar, invitar, dar el mando y echar; sin grupo, juntar uno o pedir entrar en otro.
  **Amigos**: los conectados primero y las peticiones. **Bloqueados**: la lista con «Desbloquear». Tocar a alguien abre su ficha (`.bp-ficha`) con lo que puedes hacer.
- **La entrada** (`src/estilos/entrada.css` y `nacer.css`, clases `ent-…`; maqueta aprobada por Víctor, 2026-12-23), todo lo de antes de jugar:
  - **Acceso** (`ui/pantallaAcceso.ts`): la puerta de una ciudad, con «Entrar» y «Crear cuenta» en la hoja, la Guía y las tres últimas Novedades (`ui/novedades.ts`; una versión sin nada para el jugador se salta).
    Lo que falla se dice junto a su campo y no se borra nada de lo escrito.
  - **Partidas** (`ui/pantallaPartidas.ts`): un nicho por partida, con tu héroe dentro o su sombra si aún no tienes. El botón dice lo que va a pasar («Entrar con Ajax», «Unirme y crear mi héroe»).
  - **Crear el héroe** (`ui/nacer.ts`), en dos pasos: **quién eres** (`nacerQuien.ts`: el friso de las clases, su arma, su tropa y el nombre) y **dónde naces** (`nacerDonde.ts` y el mapa, `nacerMapa.ts`). De un campamento cerrado
    no se elige nada: solo se mira. «Compararlo» pone dos frente a frente y marca en verde lo que gana, solo si se ve distinto.
  - **La carga** (`ui/pantallaCarga.ts`): `docs/Pantallas_De_Carga.md`.
  - **Los avisos que paran el juego** (`ponerEstela`, `main.ts`): otra pestaña con tu cuenta o el servidor en mantenimiento, grabados en una estela de piedra.
- **Vista de la plaza** (`.ciudad-screen.plaza-3d`, `src/estilos/plaza.css`; maqueta aprobada por Víctor, 2026-12-23): la plaza en 3D (`docs/Ciudad_3D.md`) a pantalla
  completa y, encima, por los bordes (piezas en `ui/hudPlaza.ts`):
  - arriba a la izquierda, en columna (`.asent-izq`): el blasón de barro (`.pz-blason`) con el escudo de la Facción dueña, el nivel en un sello que abre «Subir de nivel»
    (con una flecha verde cuando ya se puede), el nombre con su lápiz ✎ si resides aquí, la población con su ritmo y una cuenta por cada parte del techo, y los efectos
    en marcha. Dos marcas a la derecha, el hogar (residencia) y la corona (capital), abren la carta de tu base (`.pz-base`, `ui/cartaBase.ts`), junto al blasón.
    Debajo, la subida en curso y las obras (`.pz-obras`), con su avance en una hilera de adobes, y la cola;
  - arriba al centro, la barra (`.pz-barra`): el almacén (cada recurso llena su hueco; en rojo, lleno), la columna del mantenimiento, el cuenco de la comida y la tira del
    Orden. Cada pieza abre su ventana, y otro toque la cierra. Debajo, las cintas (`.asent-ocupacion`): ocupación, levantamiento, plaza tomada, ciudad arrasada o decisión por tomar;
  - a la derecha, el medallón del héroe con su nivel (abre Tu base), los estandartes del jugador (`.jugador-botones`), el rollo de misiones y la carta del
    edificio elegido (`.vp-carta`, `ui/cartaEdificio.ts`): lo que hace, su obra, lo que añade el nivel siguiente con lo que pide, y «Entrar» si tiene ventana;
  - abajo, la puerta de salir (`.pz-salir`), la repisa de ventanas (`.pz-riel`; con candado lo que no se puede usar con la plaza tomada) y el minimapa redondo
    (`.asent-minimapa`);
  - las ventanas, una sola a la vez y con ✕ (o Esc) para cerrar. **Las de barro** (`.pz-losa.vp`, `src/estilos/ventanas.css`, clases `vp-…`; maqueta aprobada por Víctor,
    2026-12-23) salen todas de `ui/losasPlaza.ts`: cada una es una lista de partes, y cada parte dice qué pinta, cómo se cablea y cuándo se ve. Lo que comparten (precio, reloj,
    nivel en puntos, fila, persona, mandar una orden) está en `ui/ventanaPlaza.ts`:
    - **Construir** (`panelObras.ts`): una carta por edificio, en cinco grupos, con cuántos se pueden pagar ya; lo que está en pie; lo de fuera de la muralla; y abajo, las obras y la cola;
      mientras haya algo arrasado, **Rehacer** (`panelRehacer.ts`, `arrasada.ts`): los edificios rotos por turno y los que esperan a un nivel perdido;
    - **Gobierno** (`panelGobierno.ts`): las cinco sillas del consejo con quien se sienta y los vecinos en un podio; y las decisiones de la ciudad
      (`panelDecisiones.ts`, `decisiones.ts`, `estilos/decisiones.css`) en cinco estelas, una por nivel, con las cartas entre las que se elige;
    - **Defensa** (`panelMuralla.ts`, `panelGuarnicion.ts`, `panelPuerta.ts`): el plano de la muralla, la tropa sobre las almenas y a quién deja pasar la puerta;
    - **Territorio** (`panelTerritorio.ts`, `fichaTerritorio.ts`): el trozo de mundo de la plaza con su suelo de verdad, más alto cuanto más alta es la pantalla y siempre a la misma escala, y la ficha de lo que se toca o de lo que se va a marcar;
    - **La ciudad** (`panelCentro.ts`, `panelGente.ts`, `panelFundacionDePlaza.ts`): subir de nivel, la gente en friso y fundar otra. Se abre por el nivel o por la gente del blasón;
    - **Almacén** (`panelAlmacen.ts`): lo guardado en estantes con lo que entra y sale, los talleres, la raya de la reserva y tu carro;
    - **La comida** (`panelComida.ts`), **Mantenimiento** (`panelMantenimiento.ts`) y **El Orden** (`panelOrden.ts`), desde su pieza de la barra. En La comida, lo guardado lleva candado y conserva su color; lo que no hay es un plato vacío. En El Orden, lo que suma y lo que resta tiran de una soga;
    - **Reclutar** (`reclutar.ts`, `fichaTropa.ts`, `estilos/reclutar.css`): un patio por edificio con su tropa de pie; la ficha de cada una dice lo que cuesta, cómo pelea, de dónde sale su
      equipo y a qué tropas lleva. Solo salen las que se pueden reclutar y las que ya tienes; reponer está en Tu base;
    - **Armería** (`armeriaTienda.ts`, `armeriaForja.ts`; las reglas, en `armeria.ts`): el puesto con lo que vende y tu mochila para vender; la forja con su yunque y las recetas en un estante por
      tier; y a quién se abre.
    Solo se ofrece lo que el jugador puede mandar; con la plaza tomada, la ventana lo dice arriba y no ofrece nada. Una línea que tiene remedio lleva a la ventana donde se arregla (`data-ir="ventana:parte"`);
    - **Mercado** (`estilos/comercio.css`, clases `me-…` y `ru-…`; lo común, en `mercadoComun.ts`): **Órdenes** (`mercadoPuestos.ts`; si no vives allí, comprar y vender con tu carro, `mercadoMostrador.ts`),
      **Caravanas** (`mercadoFlota.ts`; las cuentas, en `flotaLogica.ts`), **Rutas** (`mercadoRutas.ts`; las reglas, en `rutasLogica.ts`) y **Región** (`mercadoRegion.ts`).
      Trazar una ruta o mandar una caravana pone el mapa detrás (`mapaDeRutas.ts`; el suelo es el del mapa grande, `pintarFondo` de `mapa/pintar.ts`, como en la taberna y en Territorio): se toca la ciudad y, si no vale, dice por qué. Un botón enciende y apaga las tierras de cada Facción, con el suelo aclarado; vale también en la taberna y se recuerda. En «Sin parar», cada parada cuenta lo que quedó a bordo de la vuelta
      anterior; en «Una vez», no. La comisión se enseña con la moneda partida. Lo que se paga con otra cosa y sin oro lleva siempre el mismo dibujo, dos flechas cruzadas (`CRUCE`): la orden «A cambio», el trato que paga lo que la ciudad vende con lo que la ciudad compra (`tratoACambio`, con las cuentas del motor) y la parada de una ruta que vende y compra. A la puerta de una plaza se abre la misma ventana, con lo que allí se puede;
    - **Aedas** (`ventanaAedas.ts`; las cuatro siguientes, con `estilos/sitios.css`, clases `st-…`): los que están en la ciudad, de pie en la sala; se toca a quién oír. El de paso vende saberes y el que vive en ella canta épicas;
    - **Taberna** (las reglas, en `tabernaLogica.ts`): **El local** (`tabernaLocal.ts`), con quien vende cada cosa en su mesa; **El mapa** (`tabernaMapa.ts`), que se pone detrás de la ventana como en las rutas: se suelta el halcón
      en un sitio o se manda al espía a una ciudad; y **Lo que sabéis** (`tabernaSabeis.ts`, `informePlaza.ts`), con cada ciudad por dentro y lo que contó el mercader de la región;
    - **Mercenarios** (`mercenarios.ts`): **Contratar** (`mercenariosHoguera.ts`), los que se ofrecen alrededor de su hoguera y su contrato en pergamino; y **A sueldo** (`mercenariosSueldo.ts`), dónde está y qué hace cada uno, con lo que tu cargo puede mandarle;
    - **Salir al mundo** (`ventanaSalida.ts`; las reglas, en `salidaLogica.ts`): arriba, tu columna formada ante la puerta (`salidaFormacion.ts`), que cambia al tocar, con el Liderazgo, los hombres y el paso; debajo, **Tu tropa** (`salidaTropa.ts`),
      **La carga** (`salidaCarga.ts`: el carro, las caravanas que salen contigo y los víveres) y **Quién viene** (`salidaGente.ts`: tu Séquito, quién puede unirse, los ejércitos que se preparan o esperan a la puerta y, en el tuyo, quién va). Es la misma
      ventana en una plaza, un pueblo, una avanzada y un campamento, con lo que en cada sitio se puede;
  - la carta de la aldea nueva (`htmlCartaDeAldea`, `ui/pueblos.ts`) sale en el mapa, junto al punto tocado: cómo es la tierra, lo que daría y lo que cuesta, o por qué no cabe;
  - de pie (hasta 760 px de ancho) la barra baja sobre la repisa, que pasa a dos filas, el minimapa no sale y las ventanas ocupan la pantalla; en el móvil apaisado la
    repisa y los estandartes se quedan en dibujos;
  - el campamento de mercenarios (`ui/campamento.ts`, 0.271.108) es la misma pantalla que la plaza: su blasón, su barra con lo que tienes allí, sus estandartes y su repisa. Sus ventanas son **Campamento** (qué es, qué hay en él, tu tropa y vivir allí),
    **Tablón** (`tablonCampamento.ts`, si tu Facción no tiene ciudad), **Mercado** (`campamentoMercado.ts`: el puesto en baldas; quien vive allí paga con su almacén o con su carro, y quien está de paso, con su carro), **Mercenarios**, **Taberna** (solo con Facción) y **Para fundar** (`campamentoFondo.ts`, si tu Facción no
    tiene plaza); **Tropa** y **Armería** son las de la plaza. Un clic en una pieza (taberna, mercado, barracón…) abre su ventana;
  - un pueblo, una aldea o una avanzada por dentro (`ui/lugarDeFuera.ts`, 0.271.113) es también la misma pantalla: su blasón, con de quién es y su nivel; una barra con lo que guarda, su rebaño si es ganadera o tus víveres si es un
    fuerte o una ciudadela; y la repisa con hasta cuatro ventanas. La **del lugar** (Aldea, Pueblo, Atalaya, Fuerte, Ciudadela) lleva sus niveles, lo que rinde, lo que falta para subirlo o repararlo y quién está dentro contigo; **Guarnición**
    (`guarnicionDeFuera.ts`) y **Almacén** son las mismas que a su puerta, en el mundo; y **El carro**, solo en los pueblos, dice dónde va y quién lo escolta. De visita solo sale la del lugar. Un clic en su almacén o en su barracón abre su ventana;
- **Login**: tarjeta central (`.login-card`) sobre el fondo, como un menú de campaña.
- **La Facción** (`.losa.vp.bp.fa`, `src/estilos/faccion.css`, clases `fa-…`; maqueta aprobada por Víctor, 2026-12-23): una ventana en cualquier pantalla, con el blasón de la barra. `ui/faccion.ts` tiene la ventana
  y la lista de pestañas, y cada una va en su fichero; lo común, en `faccionComun.ts`, y las reglas sin pantalla, en `faccionLogica.ts`. Una acción solo sale a quien puede hacerla:
  - **Reino** (`faccionReino.ts`): la sala del trono, lo que trae el nivel siguiente y «Pide tu atención», donde cada aviso lleva a su sitio; debajo, el resumen y dejar la Facción;
  - **Ciudades** (`faccionCiudades.ts`): cada una con su Gobernador, su orden y su gente, y la hora a la que se os puede asaltar. El Rey nombra Gobernador de cualquiera desde aquí;
  - **Gente** (`faccionGente.ts`): las dos sillas, la puerta (`faccionPuerta.ts`: abierta, con permiso o cerrada, a quién buscáis y quién pide entrar), los Reclutas por ascender, los ejércitos que están fuera y los ciudadanos, los que más han hecho delante;
    un Recluta va en crudo, sin los colores (`enCrudo`), hasta que lo ascienden. Lo que no puede hacer no se le ofrece en ninguna ventana (`soyRecluta` y `puedeTenerCargo`, en `faccionLogica.ts`);
  - **Diplomacia** (`faccionDiplomacia.ts`): los tratos en corro alrededor de vuestro escudo. Con muchos, un montón por clase, y las guerras, por frentes: cada señora con sus vasallas. Proponer, firmar y romper salen en
    la ficha de cada reino, y lo que no se puede deshacer se pregunta antes;
  - **Saber** (`faccionSaber.ts`): cada saber es un medallón con el aro que ha llenado el mundo;
  - **Tablón** (`faccionTablon.ts`): los encargos de la Facción (el mismo tablón que el de la ciudad) y las hazañas del reino;
  - sin Facción (`faccionNueva.ts`): entrar en una (al momento si su puerta está abierta; si no, pidiéndolo, en varias a la vez) o crear la tuya con su escudo pieza a pieza.
- **El mundo** (`.mundo-screen`, `src/estilos/mundo.css`; maqueta aprobada por Víctor, 2026-12-23): el mapa en 3D (`docs/Mundo_3D.md`) a pantalla completa y, por los bordes
  (`ui/hudMundo.ts`):
  - arriba a la izquierda, el blasón de tu columna: tu escudo, tu nivel, con cuántos vas, qué haces ahora (`ui/queHaces.ts`) y un muñeco por escuadra, o por héroe si vais varios;
  - arriba al centro, la barra: los víveres con «Llenar», el carro, el paso y la palanca de la marcha forzada. Debajo, la cinta roja de «Sin víveres»;
  - a la derecha, lo mismo que en la plaza: el medallón del héroe, los estandartes y el rollo de misiones;
  - abajo, la repisa (Lo que llevas, Ejército, Fundar, Volver a la base y Vista) y el minimapa redondo, que abre el modo mapa. Sin botones de zoom, salvo en pantalla táctil;
  - las ventanas (`.mapa-panel.losa`), a la izquierda y una a la vez: **Lo que llevas** (tropa, carro y caravanas; `ui/panelColumna.ts`, `ui/caravanasAdjuntas.ts`), **Ejército**
    (quién va con qué tropa, los mercenarios de cada uno debajo de él, y lo que te toca hacer; `ui/ejercitos.ts`), **Fundar** (`ui/ventanaFundar.ts`) y **Vista** (`ui/capasMapa.ts`);
  - la carta de lo que tocas (`.mu-carta`), a la derecha: todas pasan por `htmlFicha` (`ui/fichaMundo.ts`): su dibujo con el color de su Facción, el lacre de lo que es para ti, lo que
    se sabe y lo que puedes hacer. Si es un sitio y tu columna está lejos, la primera acción es «Marchar»;
  - de pie (hasta 760 px) la barra baja sobre la repisa y las cartas y ventanas van a lo ancho; hasta 960 px la barra baja también, y en el móvil apaisado la repisa se queda en dibujos.
- **El mapa grande** (`.mapa-interior`, `src/estilos/mapa.css`, clases `mg-…`; pasado de la maqueta el 2026-12-24): el mundo en 2D, dibujado, para leerlo de un vistazo y mandar desde él. Se abre y se cierra con la tecla M, con las noticias plegadas; al elegir dónde va una aldea, los colores van de lo peor a lo mejor de la tierra donde cabe y «Sugerir sitio» la pone en el mejor.
  Lo pinta `src/mapa/` y las piezas de alrededor son de `ui/mapaGrande.ts`:
  - el suelo es el terreno real (`suelo.ts`: montes, bosques, ríos y mar), con la niebla encima (`niebla.ts`) y la tierra de cada Facción con su borde (`tierras.ts`);
  - cada cosa es una miniatura en el color de su Facción (`cosas.ts` dice qué hay y dónde; `pintar.ts` lo pinta). Un fuego, un cuenco vacío o unas espadas al lado cuentan lo que le pasa. De
    lejos lo menudo es un punto y de cerca cada cosa dice su nombre; un rótulo que no cabe se calla;
  - a la izquierda, los sellos: cada uno abre su bandeja de capas, que se encienden y se apagan (`capas.ts`; se recuerda en el navegador, `bronzeage.mapa.capas`). Abajo, las vistas: con un toque, solo
    lo de la guerra, el comercio o las plazas;
  - a la derecha, los estandartes (Noticias, Rutas, Plazas y Ejércitos) y su tablilla. Al tocar algo en el mapa, la tablilla es su ficha, con lo que puedes ordenar según tu cargo;
  - lo que solo ven los cargos (rutas de la Facción, tramos con peligro y orden de las plazas) no sale a los demás ni en las capas ni en los estandartes;
  - en el móvil de pie los sellos son uno solo, «Capas», y la tablilla sube desde abajo;
  - al elegir el sitio de una aldea o de una avanzada no hay paneles: la zona de la plaza entera y la carta del punto que se toca;
  - el minimapa redondo (`mapa/minimapa.ts`) es el mismo suelo con marcas sencillas, y en el aro, tus plazas que quedan lejos.
- **Tu base** (`.losa.vp.bp`, `src/estilos/base.css`, clases `bp-…`; maqueta aprobada por Víctor, 2026-12-23): todo lo tuyo en una ventana, en cualquier pantalla. Se abre con el
  medallón, el estandarte «Base» o la tecla B. `ui/basePersonal.ts` tiene la ventana y la lista de pestañas; cada una dice qué pinta, cómo se cablea y qué olvida al dejarla:
  - **Héroe** (`panelHeroe.ts`): tu figura, los atributos con sus puntos, tus cargos, dónde estás y dónde vives, y al pie la Crónica y los ajustes;
  - **Equipo** (`baseEquipo.ts`): lo que llevas puesto alrededor de tu figura, lo que pegas y aguantas, la mochila y el almacén. Un objeto es siempre la casilla de `casillaObjeto.ts`: el color
    es su tier, los puntos también, y el dibujo se tiñe del metal;
  - **Tropas** (`baseTropas.ts`): tus huestes en estandartes (los loadouts) y tus escuadras en su orden de combate; al tocar una, cómo forma (solo las formaciones de esa tropa, las que dice el motor), cómo se repone y su sitio en la guarnición;
  - **Séquito** (`sequito.ts`): el Mando, una tienda por mercenario y, del que se mira, su contrato, sus órdenes, su equipo y sus tropas;
  - **Bienes** (`baseBienes.ts`): tu almacén y tu carro, para pasar cosas de uno a otro si están a mano, y los víveres de tu columna;
  - **Hazañas** (`baseHazanas.ts`): lo que has hecho, tus combates y las plazas que conoces por dentro.
- **El cerco** (`src/estilos/cerco.css`; maqueta aprobada por Víctor, 2026-12-23). Las cuentas (turno, próxima brecha, comida) van en `ui/cercoReglas.ts`; el motor decide:
  - **Cercar** (`htmlPlantar`, `ui/cerco.ts`): desde la carta de una ciudad o la repisa, solo si mandas y estás a su pie. Lo que falta se dice en el pie, junto al botón apagado. Si la ciudad era vuestra
    hace menos de siete días lleva «Vuestra ventaja» y el precio de antes tachado; si está arrasada, dice desde cuándo se la puede asaltar;
  - **dentro del campamento** (`ui/cercoMundo.ts`): el mundo, con el blasón y la barra del cerco (comida, madera, héroes, brechas), su repisa (El cerco, El asalto, Quién está, Almacén, Armas, Tablón, Levantarlo) y la puerta
    de salir. Se abre «El cerco» al entrar y «El asalto» cuando empieza. Quien no manda no ve «Levantarlo», «Ampliar» ni «Armar»;
  - **Armas** (`htmlArmas`): escalas, ariete y torre, con un hueco por cada una que cabe (la que se arma, a medias), su madera, lo que tarda y, bajo el botón apagado, qué falta. Arriba, lo que irá al asalto y si la que se arma
    llega a tiempo. Sin muralla que asaltar, el botón de la repisa no sale. Qué muralla tiene la ciudad no se sabe desde fuera: que escalas y torre no valen contra una empalizada va en su texto, y lo comprueba el motor;
  - **te cercan**: cinta roja en la plaza y ventana «El cerco», la primera de la repisa, con el color del atacante (`.pz-cercada`; El cerco, La muralla, La hora, Tablón);
  - **el tablón del cerco** (`ui/cercoTablon.ts` y `ui/cercoTareas.ts`, en `src/estilos/tablon.css`; maqueta aprobada por Víctor, 2026-12-24): lo que suma en el momento, en casillas que llevan a donde se hace; lo que pide
    el mando, en el corcho de siempre (sin paga: «Pedir ayuda»); y quién ayuda más, con podio desde tres. Los tres primeros salen también en el final del cerco. En la ciudad cercada, sin encargos y una lista por cerco;
  - **quién va primero** (`htmlCola`): estandartes más altos cuanto más pesa cada Facción; seis y la tuya, y el resto se cuenta. Quien perdió la ciudad lleva la chapa «Era suya» y va delante;
  - **arrasada y reconquista en el mundo**: la marca de la ciudad usa el dibujo `arrasadaN` y dice «Arrasada» o «Era vuestra»; su carta y las noticias del mapa grande, hasta cuándo;
  - **el final** (`ui/cercoFinal.ts`, `.cerco-sala`): a pantalla completa, encima de lo que haya. Tres cartas para elegir (quedársela, arrasarla, hacerla vasalla), dos si no es la capital; y cómo queda cada bando cuando el cerco se acaba. El reloj y
    el tributo se actualizan sin repintar, para no soltar la barra que se arrastra.
- **Pantalla de carga** (`.pantalla-carga`, 0.102.0, petición de Víctor del 2026-11-02): al pasar del mundo a una plaza, un
  campamento o un pueblo, al volver y al entrar en la partida. Una imagen a pantalla completa (de la mesa de escalas 3D o de la
  vista 3D de la plaza) con un acercamiento lento; el consejo centrado en el cuarto inferior, con «Consejo» encima en Cinzel oro,
  sobre un fondo opaco en el centro que se aclara hacia las orillas; abajo del todo, lo que se carga y la barra de bronce a oro.
  Los consejos se editan sin recompilar (`public/carga/consejos.json`); detalle en `docs/Pantallas_De_Carga.md`.
- **Guía del jugador** (`public/wiki/`, páginas sueltas sin compilar): cuenta las reglas del juego de hoy, en frases cortas, con dibujos y capturas. La lista de páginas (`TEMAS`, en `wiki.js`) da el índice, la portada y los enlaces de anterior y siguiente. Los dibujos (`d/`)
  se sacan de los del juego con `node scripts/dibujos-wiki.mjs`; la cabecera de cada página es una escena de `public/carga/img/`. `pruebas/guia.test.ts` avisa de un enlace roto o de una imagen que falta o sobra.
- Bajo ~820 px la columna lateral se oculta y el mapa ocupa todo.

## 6. Reglas al añadir UI

1. **Reutiliza tokens y componentes.** Si necesitas un panel, que sea un panel (`--placa` + fondo
   cálido). No inventes otro estilo de caja.
2. **Un botón primario por pantalla.** El resto, secundarios.
3. **Titular = `--fuente-titulo`. Dato = Inter.** Nunca serif para cifras densas.
4. **Esquinas casi rectas** (`2–3px`). El metal no tiene `border-radius: 14px`.
5. **`#/legacy` no se toca.** Si reusas un `id`/clase de legacy (p. ej. `#mapa`), acota la regla
   legacy a su contenedor y dale a la pantalla nueva su propio dimensionado.
6. **Sin `backdrop-filter`** en los paneles nuevos (los marcos de bronce son opacos).
7. Colores de estado: `--oro` = bien/destacado, `--terracota` = aviso, rojo (`--danger`) solo para
   destructivo real.
8. **Los cursores son los del juego** (`src/dibujos/cursores.css`, 2026-12-24; elegidos por Víctor en la maqueta): `--cursor-normal`, `pulsar`, `marchar`
   (el estandarte de tu Facción), `atacar`, `disparar`, `agarrar`, `colocar`, `esperar` y `nada`. Botones y apagados ya los llevan; uno del
   sistema no pasa `pruebas/cursores.test.ts`. El de escribir texto sí es el del sistema.
9. Verifica en vivo en login + facción + mapa + asentamiento antes de dar por buena una regla
   compartida — es fácil que un selector agrupado pise el `position` de otro.

## 7. Dónde vive en el código

- **Tokens + bloque de rediseño**: `src/style.css` — `:root` y la sección final
  `/* REDISEÑO ESTILO ESTRATEGIA — "bronce y arcilla" */`.
- **Interfaz nueva**: `src/estilos/piezas.css` (lo común), `src/estilos/plaza.css` (la plaza; lo que lleva `.hud-barro` vale también en el mundo), `src/estilos/ventanas.css` (las ventanas de la plaza), `src/estilos/reclutar.css` (Reclutar y la Armería), `src/estilos/base.css` (Tu base), `src/estilos/comercio.css` (el Mercado y las rutas), `src/estilos/faccion.css` (la Facción), `src/estilos/sitios.css` (Aedas, taberna, mercenarios, campamento, pueblos y avanzadas por dentro, Salir al mundo y la ventana de un héroe ajeno), `src/estilos/misiones.css` (Misiones y el rollo), `src/estilos/avisos.css` (Avisos, el informe, la Crónica y lo que corre prisa), `src/estilos/compania.css` (Compañía y la tira del grupo), `src/estilos/chat.css` (el chat), `src/estilos/mundo.css` (el mundo), `src/estilos/cerco.css` (el cerco), `src/estilos/mapa.css` (el mapa grande), `src/estilos/batalla.css` y `batallaTab.css` (la batalla), `src/estilos/entrada.css` y `nacer.css` (la entrada) y `src/dibujos/`.
- **Fuente**: `<link>` de Google Fonts en `index.html` (Cinzel + Inter).
- **Escala de la vista de asentamiento**: `RADIO_MAPA_ASENTAMIENTO` + `proyeccionAsentamiento` en
  `src/render.ts` (fuente única para dibujo y hit-test).
- **Estructura de las pantallas**: `montarMapa`, `montarAsentamiento` y `montarInterior` (campamento, pueblo y avanzada) en `src/main.ts`.
- Pendientes visuales conocidos: `docs/Features_Pendientes.md` §9.

## 8. El listón: interfaces de juego

Víctor, 2026-12-13: el cliente tiene que parecer **un juego ambientado en la Edad del Bronce y no una consola de administración**. Se irá
logrando poco a poco, y toda interfaz nueva (o la que se rehaga) se mide contra estas, que son las que marcan el tipo de interfaz que
queremos:

| Modelo | Dónde | Qué lo hace de juego |
|---|---|---|
| **Tira del Orden público** | `ui/ordenPublico.ts` (`htmlPlacaOrden` en la barra de arriba, `htmlTiraGrande` en El Orden) | El valor no es una barra: son placas de bronce con remaches, esmaltadas del color de su tramo, con greca arriba y abajo, el fuego a un lado, el disco solar en el 0 y la corona de olivo al otro. La cifra cuelga en una cinta con cola de golondrina. **No se toca**: es la referencia. |
| **El Mercado** | `ui/mercadoPuestos.ts`, `ui/mercadoMostrador.ts`, `ui/mercadoFlota.ts`, `estilos/comercio.css` (2026-12-23) | Dos puestos con toldo y los contratos colgados de una cuerda; la orden es un pergamino con su lacre; la caravana se ve con sus carros, sus animales y su guardia. |
| **Las rutas** | `ui/mercadoRutas.ts`, `ui/mapaDeRutas.ts` (2026-12-23) | La ruta se traza tocando ciudades en el mapa, y en cada una se pone lo que se deja y lo que se recoge en una balda. |
| **La Facción** | `ui/faccionReino.ts`, `ui/faccionDiplomacia.ts`, `estilos/faccion.css` (2026-12-23) | El Rey está en su trono y el Embajador a su lado; un trato son dos escudos con lo que los une o los enfrenta en medio, y el Rey lo firma con su lacre. |
| **La taberna y la hoguera** | `ui/tabernaLocal.ts`, `ui/mercenariosHoguera.ts`, `estilos/sitios.css` (2026-12-23) | No se elige de una lista: se habla con quien está en la mesa o sentado al fuego. |
| **Salir al mundo** | `ui/salidaFormacion.ts` (2026-12-23) | Tu columna se forma ante la puerta según eliges: tú en tu peana, tu tropa, cada mercenario con la suya, el carro y las caravanas detrás. |
| **La gente** | `ui/panelGente.ts`, en La ciudad (2026-12-23) | Cerámica micénica (como el Vaso de los Guerreros): arcilla clara, figuras de barniz marrón rojizo de perfil, una por cada tantos, en procesión; sitio libre en sombra y lo que falta en perfil rojo a trazos. Un solo panel con una banda de espiral corrida arriba y otra abajo, y separaciones sutiles dentro. |
| **El mundo** | `ui/hudMundo.ts`, `ui/fichaMundo.ts`, `mundo3d/carteles.ts`, `estilos/mundo.css` (2026-12-23) | Cada cosa del mapa es un medallón con su dibujo y el aro dice qué es para ti; la tropa son muñecos y no una lista; lo que tocas sale en una carta de barro con su lacre. |
| **El mapa grande** | `ui/mapaGrande.ts`, `src/mapa/`, `estilos/mapa.css` (2026-12-24) | Es un mapa dibujado con miniaturas, no un plano con iconos: lo que pasa en una plaza se ve en la propia plaza, y las capas son sellos que se encienden. |
| **La plaza** | `ui/hudPlaza.ts`, `estilos/plaza.css` (2026-12-23) | El blasón es una tablilla de barro, el almacén se llena por dentro de cada hueco, el mantenimiento es una columna que se agrieta, la comida un cuenco que se vacía y las obras una hilera de adobes. Es el estilo al que pasa toda la interfaz. Sustituye a la maqueta `docs/maquetas/barra-de-la-plaza.html`. |

Lo que tienen en común, y lo que se pide a cualquier interfaz nueva:

1. **El dato se dibuja como un objeto de la época**: placas, contratos, sellos, vasijas, figuras… no barras, tablas ni formularios.
   Cuanto más importante es el dato, más objeto es.
2. **Motivos del Egeo de la Edad del Bronce**: grecas, espiral corrida, lunares, disco solar, olivo, cinta con cola de golondrina.
   Ojo con lo que parece de otro sitio: las figuras de perfil con piel rojiza y coronas de plumas se leen egipcias, y las figuras
   negras sobre terracota son de la Grecia arcaica (posterior). Si dudas, lo micénico.
3. **Un solo panel con remate arriba y abajo**, y dentro separaciones sutiles: no una pila de cajas con borde cada una.
4. **La cifra que importa, grande y en `--fuente-titulo`**; el resto, en letra pequeña debajo. Nada de letreros que no dicen nada.
5. **El estado, con su remedio al lado**: si algo va mal, junto al aviso va el botón que lo arregla (p. ej. «Construir una Vivienda»).
6. **Tendencias con signos, no con texto**: ▲ verde crece, triángulo amarillo de aviso si no crece, ▼ rojo baja.
7. **La leyenda va dentro del panel**, nunca fuera: sin ella se pierde el sentido.
8. **Color con significado**: el del tramo, el de la rareza, el del estado; nunca de adorno.
9. **Se enseña antes en maqueta** y se cierra con Víctor pieza a pieza antes de tocar el código.

