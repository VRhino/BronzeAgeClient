# Índice de comandos del cliente jugador

Fuente, en el repositorio del **backend**: `src/session/comandos/registro.ts` (el catálogo) y
`src/session/comandos/esquemas.ts` (la forma de los `params`). Última revisión: **2026-10-09**, contra
`BronzeAgeFase0@02bd153` (`main`) y el canon de `Docs/Game`.

> **Sync 2026-12-16 — grupos, amigos y chat (contrato 0.76.0, revisión `638268a` del motor en Rust):** +12 órdenes, de la 258 a la 269 de `Orden.cuerpo`
> (sección «Grupos, amigos y bloqueados», abajo), todas cableadas. Son del **motor en Rust**, no del backend TypeScript de este índice: no entran en
> los recuentos de arriba (120 / 119). El nombre que usa el cliente es el caso del `oneof` en camelCase (`invitar_a_grupo` → `invitarAGrupo`), lo que
> `traducirOrden` (`src/motor/ordenes.ts`) casa solo. El chat no son órdenes: `Hablar` y `PedirFicha` van por la sesión (ver `API_CONTRACT.md`).

> **Sync 2026-10-09 — contraste completo con el backend:** el catálogo registrado trae **120 comandos de partida**, todos con el rol `jugador`
> (`crearFaccionNpc` es solo del admin y ya no está en `registro.ts`). Se añaden a este índice los que faltaban (campamentos de mercenarios,
> Aedas y tecnología, diplomacia, puerta, residencia, intel, recetas, capital); se retiran `comprarCasa`, `fijarPoliticaDeAcceso`,
> `fundarAsentamiento` (hoy es `fundar`) y `atacarCampamentoBandidos`, que ya no existen. `vetarJugador` **sí existe** (Doc 1.10.5). Los comandos de
> **Unity** (batalla, creación completa del héroe, equipo, perks) quedan marcados «no aplica». Hay además un endpoint nuevo:
> `GET /v1/jugador/partidas` (`02bd153`), al final.

> **Sync 2026-10-07 — batallas con héroes y ejércitos en campo (backend `101c035`):** +`organizarEjercito { heroeId, politicaDeUnion:
> 'aceptar' | 'preguntar' }`, +`cancelarFormacion { heroeId }` y +`admitirOtrasFacciones { faccionId, admitir }`; `unirseABatalla` acepta `lado`
> (obligatorio en una persecución). Cableados en `src/ui/panelBatalla.ts` y `src/ui/faccionGente.ts`, junto con `unirseEnCampo` y
> `separarseDelEjercito`. Solo un ejército abre un asedio (`atacar` una plaza con una columna personal se rechaza). Rechazos de dominio:
> `batalla.invalida`, `movilizacion.invalida`.

> **Sync 2026-10-05 — taberna e intel (backend `c6dda58`):** +`comprarMirada { origen, centro }` y +`comprarInformePlaza { origen,
> asentamientoId }` (`origen = { tipo: 'asentamiento' | 'campamento', id }`). Los cablea `src/ui/tabernaMapa.ts`. Rechazo de dominio:
> `intel.invalida`. Esta tabla sigue contando los comandos de la revisión del 2026-09-26: desde entonces el backend ha añadido
> los de los campamentos de mercenarios, los Aedas y estos dos (el esquema publicado trae 102).

El backend registra **120 comandos de partida** y la matriz admite el rol `jugador` en todos (ver la nota de 2026-10-09 arriba). La interfaz cablea **119 entradas de este índice**; el resto solo es alcanzable llamando a
mano al wrapper `ejecutarComando` de `src/apiCliente.ts`, o no aplica (Unity).

> **Sync 2026-09-26 — ritmo de crecimiento y asedio como orden:** (1) +`solicitarAscenso`: el nivel de un
> asentamiento **ya no sube solo** al cumplir población y edificios; eso pasa a ser el requisito para pedirlo. Lo pide
> el Gobernador, se paga entero del almacén, tarda una obra (`asentamiento.ascenso`) y exige solvencia al nivel
> destino y cupo de la Facción; la evaluación viaja en `proyeccion.ascensoDeAsentamiento`. (2) `atacar` acepta
> `objetivo: { tipo: 'asentamiento', id }`: **llegar a una plaza enemiga solo es acampar delante**; asediarla es
> atacarla a 15 o menos. Con servidores de batalla, `atacar` abre una batalla de Unity y devuelve `{ battleId }`.
> (3) +`unirseABatalla` y +`cancelarBatalla` (ciclo de Batalla, opt-in con `SERVIDORES_BATALLA`; sin eso todo se
> resuelve con números y `proyeccion.batallas` llega vacío). Todo comando que toque algo que está en una batalla
> activa se rechaza con `batalla.bloqueado`. (4) `mejorarEdificioAhora` ya no termina la mejora: la **arranca**
> (`edificio.mejora`, con duración), ocupa una de las 2 cuadrillas de obra y se rechaza si están las dos ocupadas.
> Recuento: 74 → 77 en el backend, 76 de jugador.

> **Sync 2026-09-15 — Herido y bandidos con columna:** (1) `atacar` acepta `objetivo: { tipo: 'campamento', id }`:
> un campamento de bandidos se ataca con la columna que llega a él (Doc 1.9), y sale `atacarCampamentoBandidos`
> (el ataque desde una plaza). Recuento: 75 → 74 en el backend, 73 de jugador. (2) La Tregua de columna
> desaparece: el héroe que pierde una batalla queda **herido** 2 minutos (`heroe.heridoHasta`, también en
> `heroesVisibles`); no ataca, no persigue y sus escuadras no combaten, y a una columna de solo heridos no se la
> puede atacar ni perseguir. (3) Al caer una plaza, quien estaba dentro sale junto a ella, en una columna.

> **Sync 2026-09-14 (2) — fases 2 y 3 del Héroe:** +5 comandos del héroe sobre sí mismo, sin `heroeId` en los
> `params` (el actor es siempre su propio héroe): `repartirPuntos`, `guardarLoadout`, `borrarLoadout`,
> `asignarGuarnicion` y `retirarGuarnicion`, con un rechazo común, `heroe.invalido`. Los usa Tu base
> (cliente 0.5.0). Ningún comando existente cambia
> de forma; sí de significado: `escuadronIds` y `escoltaEscuadronIds` son ids de escuadras de TU héroe
> (`proyeccion.heroe.escuadrones`), una escuadra en guarnición no puede salir, escoltar ni atacar (la maneja la
> IA), y ni `guarnecer` ni `entrarEnAsentamiento` dejan ya la tropa en la plaza: la devuelven al campamento de su
> héroe. Recuento: 70 → 75 en el backend, 74 de jugador.

> **Sync 2026-09-14 — modelo de Héroe:** se juega con un héroe, no con el jugador. (1) Todos los `params`
> `jugadorId` pasan a `heroeId`, y `sucesorId`, `solicitanteId`, `vetadoId` y `nuevoReyId` también son ids de
> héroe. (2) +`crearHeroe`: una membresía sin héroe no puede mandar ningún otro comando (`403`). (3) Fuera
> `alternarFaccionNpc`: una Facción de jugador ya no se cede a la IA; las Facciones NPC las crea el admin con
> `crearFaccionNpc`. Recuento: 69 → 70 en el backend, 69 de jugador.

> **Sync 2026-09-08 — un supuesto roto:** `fundarAsentamiento` **ya no acepta `posicion`** (backend
> `76d7e9b`/`4fe611b`, "se funda DONDE SE ESTÁ", Doc 1.3). El backend deriva la posición de la columna del
> fundador, que exige estar en campo abierto (`salirAlMundo`, aún sin cablear). El cliente dejó de mandar
> `posicion` (`confirmarFundacion` en `src/main.ts`), pero el punto que se elige en el mapa es hoy **solo la
> vista previa de recursos** — el flujo real de fundación necesita la presencia del jugador. Ver
> `Analisis_Brecha_Backend.md`.

La lectura de conjunto —por qué faltan, en qué orden conviene atacarlos y qué más hay sin consumir aparte de
los comandos— está en [`Analisis_Brecha_Backend.md`](Analisis_Brecha_Backend.md).

## Criterio para marcar un comando

Marcar `[x]` únicamente cuando exista una interacción de la interfaz que construya sus `params`, invoque
`ejecutarComando(gameId, tipo, params)` y gestione su respuesta o su error. Tener el endpoint o la función
wrapper definidos no cuenta como aplicado.

## Checklist de implementación en la interfaz

### Héroe

- [x] `crearHeroe` — `displayName`, `classDefinitionId`, `genero` (`masculino` \| `femenino`), `avatar` (`{ cabezaId, peloId, barbaId, cejasId }`) · devuelve `{ heroeId }`; el héroe aparece en el mundo con su columna. Único comando que admite una membresía sin héroe · pantalla Héroe, **provisional**: solo el nombre, con clase, género y avatar fijos (`Features_Pendientes.md` §0.1) · **Unity:** la creación completa (clase, género y aspecto salen del catálogo de Conquest) no aplica al cliente web

Los cinco siguientes no llevan `heroeId`: el actor es su propio héroe. Los manda Tu base: los puntos en Héroe (`src/ui/panelHeroe.ts`) y los demás en Tropas (`src/ui/baseTropas.ts`). Rechazo de dominio: `heroe.invalido`.

- [x] `repartirPuntos` — `atributos` (`{ fuerza?, destreza?, armadura?, vitalidad? }`, enteros) · cada punto suma 1, tope 100, sin pasar de `puntosDeAtributoSinGastar`; hoy ningún nivel da puntos
- [x] `guardarLoadout` — `displayName`, `squadIds` (los perks salieron del contrato con el motor c82d6ed); opcionales: `loadoutId` (ausente = uno nuevo), `activo` · devuelve `{ loadoutId, liderazgoTotal }`; las escuadras tienen que caber en el Liderazgo, y el activo es el que defiende tu residencia mientras estás dentro
- [x] `borrarLoadout` — `loadoutId`
- [x] `asignarGuarnicion` — `squadId` · una escuadra de tu campamento pasa a la guarnición de tu residencia, dentro de `heroe.cupoGuarnicion`; de visita en una plaza de tu Facción (motor 7a6a0c48), una de tu columna pasa a la guarnición de esa plaza (`contenedor: plaza`) · ventana Defensa → Guarnición (0.138.0, 0.139.0)
- [x] `retirarGuarnicion` — `squadId` · la dejada de visita vuelve a tu columna, solo desde dentro (`guarnicion.no_estas_dentro`)

### Fundación y expansión

- [x] `fundar` — sin `params` (`{}`; antes `fundarAsentamiento`): se funda DONDE SE ESTÁ, con la Caravana de Fundación enganchada a tu columna; los ciudadanos de la columna son cofundadores, hasta 5 (Doc 1.3) · riel del mapa › Fundar
- [x] `lanzarCaravanaFundacion` — `origenAsentamientoId` · La ciudad › Fundar otra (`ui/panelFundacionDePlaza.ts`)
- [x] `desarmarCaravanaFundacion` — `caravanaId` · La ciudad › Fundar otra (titular, caravana suelta y en la puerta de su plaza)

### Facción y ciudadanía

- [x] `crearFaccion` — `nombre`, `sigilo` (campo, emblema y dos colores del catálogo; no se cambia nunca) · ventana de Facción sin tener ninguna › Crear la tuya (`ui/faccionNueva.ts`)
- [x] `unirseAFaccion` — `faccionId` · pestaña Facción, lista buscable
- [x] `dejarFaccion` — `{}` · Facción › Reino, al pie (`ui/faccionReino.ts`)
- [x] `cambiarResidencia` — `destinoId`, `heroeId` (nuevo 2026-09-08, Doc 2.5) · atómico: deja la residencia actual (libera vivienda, vacía cargos locales viejos) + toma una nueva en otra plaza de tu Facción con hueco y permiso; tu campamento se muda contigo y tu guarnición se suelta (2026-09-14). Prerrequisito de consolidar una conquista · botón «Hacer de esta plaza mi base» en la barra de la plaza (solo en una plaza de tu Facción donde no resides)

### Cargos y decisiones

- [x] `asignarRey` — `{ faccionId, heroeId }` · Facción › Gente › Ceder el trono (`ui/faccionGente.ts`)
- [x] `asignarEmbajador` — `{ faccionId, heroeId }` · Facción › Gente, en la silla del Embajador o en la ficha del ciudadano (`ui/faccionGente.ts`)
- [x] `asignarCargoLocal` — `asentamientoId`, `cargo`, `heroeId` · Gobierno › Cargos (`ui/panelGobierno.ts`; el Rey nombra Gobernador; el Gobernador, el resto) y Facción › Ciudades, donde el Rey nombra Gobernador de cualquiera (`ui/faccionCiudades.ts`)
- [x] `elegirDecision` — `asentamientoId`, `decisionId` · Gobierno › Decisiones (el Gobernador, desde dentro y con su base en la ciudad; una por nivel y para siempre)

### La guía de quien llega (`ui/capitulos.ts`, `ui/guia.ts`)

- [x] `elegirRama` — `rama` (`unirse` o `fundar`) · las cartas de «Elige casa» (`ui/eligeCasa.ts`), solas al acabar el segundo capítulo, desde el libro de Misiones y en el tablón del campamento
- [x] `saltarCapitulo` — `capitulo` · Misiones › Las tuyas, en el libro, después de preguntarlo

### Encargos (`ui/tablon.ts`)

- [x] `colgarEncargo` — `duenoId` (ciudad, Facción o cerco), `objetivo` (`tipo`, `objetivoId`, `recurso?`), `cantidad`, `puestos`, `plazoMs`, `paga`, `texto` · Misiones › tu ciudad y Facción › Tablón, «Colgar un encargo»; mapa grande, «Pedir ayuda en el tablón» (cada cargo, lo de su oficio); campamento del cerco › Tablón, «Pedir ayuda» (el Rey, un General o quien lo plantó)
- [x] `aceptarEncargo` · `dejarEncargo` · `cobrarEncargo` — `encargoId` · en su papel y, los tuyos, en Misiones › Las tuyas
- [x] `retirarEncargo` — `encargoId` · en su papel (quien lo colgó, el Gobernador o el Rey, si nadie lo ha aceptado)
- [x] `premiarEncargo` — `encargoId`, `premio` · en el papel de otro cargo (el Gobernador, con medallas o planos)

### Construcción y gestión local

- [x] `anadirEdificioManualmente` — `asentamientoId`, `cargo`, `tipo` · Construir
- [x] `quitarDeCola` — `asentamientoId`, `cargo`, `edificioId` · Construir, o la carta del edificio
- [x] `moverEnCola` — `asentamientoId`, `cargo`, `edificioId`, `direccion` (`arriba` \| `abajo`) · Construir
- [x] `mejorarEdificioAhora` — `asentamientoId`, `cargo`, `edificioId` · arranca la mejora (se paga ya, dura `edificio.mejora.completaEn`, ocupa cuadrilla) · pestaña Edificios (⬆); la mejora en curso sale en la pestaña Cola
- [x] `alternarAutoConstruccion` — `asentamientoId`, `pausada` · Construir, «Obras solas»
- [x] `solicitarAscenso` — `asentamientoId` · solo el Gobernador residente, sin `cargo` · pestaña Resumen, «Subir a nivel N», apagado mientras `ascensoDeAsentamiento.puede` sea falso (se listan los bloqueos, el coste, la obra y el déficit de mantenimiento). Rechazo de dominio: `ascenso.invalido`
- [x] `calibrarReservaManual` — `asentamientoId`, `recurso`, `valor` (0–999) · Almacén › Reserva (solo el Tesorero residente presente)
- [x] `renombrarAsentamiento` — `asentamientoId`, `nombre` (vacío = volver a mostrar el id; hasta 32 caracteres) · lápiz ✎ del blasón de la plaza (solo residentes; 0.98.0)

### Murallas — sistema completo

- [x] `comprometerRecinto` — `asentamientoId`, `cargo`, `nivel` (1 \| 2 \| 3) · Defensa › Muralla
- [x] `abandonarRecinto` — `asentamientoId`, `recintoId` · Defensa › Muralla; solo el Gobernador, sin `cargo`
- [x] `mejorarRecinto` — `asentamientoId`, `cargo`, `recintoId` · Defensa › Muralla (`ui/panelMuralla.ts`)

### Diplomacia

- [x] `proponerRelacion` — `{ tipo: 'alianza'|'vasallaje', faccionAId, faccionBId, tributoRecurso?, tributoCantidad? }` (ahora deja una propuesta pendiente) · Facción › Diplomacia, en la ficha de ese reino (`ui/faccionDiplomacia.ts`)
- [x] `romperRelacion` — `{ relacionId, iniciadorFaccionId }` · Facción › Diplomacia, en la ficha de ese reino (romper alianza / liberar vasalla)
- [x] `rebelionVasallo` — `{ relacionId }` · Facción › Diplomacia, en la ficha de la señora (solo la vasalla)
- [x] `proponerAnexion` — `faccionAId` (absorbente), `faccionBId`: Rey o Embajador (Facción › Diplomacia, `ui/faccionDiplomacia.ts`)
- [x] `responderAnexion` — `propuestaId`, `aceptar`: solo el Rey de la absorbida
- [x] `retirarAnexion` — `propuestaId`: Rey o Embajador de la absorbente
- [x] `proponerFusion` — `faccionAId`, `faccionBId`, `nuevoNombre`, `nuevoReyId` (el Rey de A o el de B): solo el Rey de A (Facción › Diplomacia, `ui/faccionDiplomacia.ts`)
- [x] `responderFusion` — `propuestaId`, `aceptar`: solo el Rey de B
- [x] `retirarFusion` — `propuestaId`: solo el Rey de A

### Comercio

- [x] `colocarOrdenMercado` — `asentamientoId`, `tipo` (`compra` \| `venta`), `recurso`, `cantidad`; opcionales: `precio`, `aCambio` (solo en una compra: no paga con oro) y `duracionMs` (de mundo) · pestaña Mercado › Órdenes de la plaza (solo residentes); lista las órdenes en pie de la plaza
- [x] `comerciarEnPlaza` — `{ heroeId, asentamientoId, ordenId, cantidad }` → `{ cantidad, valor, comision }` · Mercado de una plaza donde no vives, dentro o a su puerta (`src/ui/mercadoMostrador.ts`)
- [x] `comerciarACambio` — `{ heroeId, asentamientoId, ordenVentaId, ordenCompraId, cantidad }` (lo que te llevas de la de venta) · la misma ventana, «Pagas con» y «A cambio de»

### Caravanas — revamp del backend 2026-09-08 (`Revamp_Caravanas_Definicion.md`)

Una caravana ya no nace lista: se crea un casco vacío, se le montan carros y animales, y se lanza a mano.

- [x] `crearCaravana` — `asentamientoId` (casco vacío) · pestaña Mercado › Caravanas
- [x] `agregarCarroCaravana`, `comprarAnimalCaravana` — Plaza → Mercado → Caravanas (ahora con precio y motivo)
- [x] `comprarAnimalCaravana` — `caravanaId`, `carroIndice`, `tipoAnimal` (`buey` \| `caballo` \| `camello`) — el buey cuesta oro (economía del oro, 2026-09-08) · Mercado › Caravanas
- [x] `moverCarroCaravana` — `desdeCaravanaId`, `haciaCaravanaId`, `carroIndice` · Mercado › Caravanas
- [x] `renombrarCaravana` — `caravanaId`, `nombre` (vacío = sin nombre; hasta 32 caracteres, `caravana.nombre_largo`; motor e4923d4d) · Mercado › Caravanas, junto al nombre (quien reside en su origen y está dentro). El nombre (`Caravana.nombre`, solo en las propias) sale también en «Lo que llevas» y en la escolta
- [x] `asignarEscolta` — `caravanaId`, `heroeId`, `escuadronIds` · Mercado › Caravanas: cede escuadras a una caravana comercial parada en su origen; cupo en puntos de Liderazgo (`caravanas[].escoltaLiderazgo`), `comercio.caravana_invalida` si no cabe (nuevo 2026-10-08, Doc 3.13.4)
- [x] `quitarEscolta` — `caravanaId`, `heroeId`, `escuadronIds?` · allí mismo: retira las tuyas, vuelven al campamento
- [x] `pasarAViveres` — `cantidad` · responde `{ movido }` · botón «＋ desde el carro» de la barra de víveres del mundo abierto: pasa trigo del carro a TUS víveres, solo lo que cabe (350 por héroe); solo el Líder de la columna (nuevo 2026-10-08, Doc 5.13)
- [x] `prepararCaravana` — `caravanaId`, `heroeId`, `destinoAsentamientoId`, `carga` (recurso→cantidad); opcional: `escoltaEscuadronIds` — lanzamiento manual con preparación (escolta sin héroe, Doc 3.13.4) · Mercado › Caravanas: destino y carga del almacén (la escolta se cede en el taller)
- [x] `cancelarCaravana` — `caravanaId` · Mercado › Caravanas, solo en `preparando`
- [x] `moverCargaCaravanaAparcada` — `{ heroeId, caravanaId, asentamientoId, recurso, cantidad, sentido: 'cargar'|'descargar' }` · Mercado › Caravanas (`src/ui/mercadoFlota.ts`) · en casa, solo descargar
- [x] `detenerEncargo` — `{ caravanaId }` · Mercado › Rutas (`src/ui/mercadoRutas.ts`)
- [x] `enviarCaravanaAlOrigen` — `{ heroeId, caravanaId, asentamientoId }` · Mercado › Caravanas, en una aparcada

### Militar

- [x] `reclutarTropa` — `{ asentamientoId, heroeId, tropaId }` · Plaza → Reclutamiento (ahora con oro por soldado)
- [ ] `iniciarAsedio` — `atacanteId`, `defensorId`, `escuadronIds` · **no aplica**: vía directa entre dos asentamientos vecinos que el backend conserva sin movilizar (`ejercitos.ts`), pero el canon (Doc 5.12.3-5.12.4) solo reconoce asediar con **Atacar** desde un ejército a distancia de choque, que es lo que usa el cliente (`atacar`)

### Ejército en preparación (backend 2026-10-08, Doc 5.14.5)

Ventana «Salir al mundo» de la plaza y del campamento, pestaña «Quién viene» (`ui/ventanaSalida.ts`, `ui/salidaGente.ts`):

- [x] `convocarEjercito` — `heroeId`, `politicaDeUnion` (`aceptar` | `preguntar`), `escuadronIds`, `carga` · convoca dentro del lugar; espera sin caducidad
- [x] `unirseAConvocatoria` — `heroeId`, `convocatoriaId`, `escuadronIds`, `carga` · misma Facción y mismo lugar
- [x] `responderPeticionDeConvocatoria` — `heroeId` (Líder), `convocatoriaId`, `solicitanteId`, `aceptar`
- [x] `separarseDeConvocatoria` — `heroeId` · un integrante no Líder; sigue dentro
- [x] `cancelarConvocatoria` — `heroeId` · solo el Líder; nadie se mueve
- [x] `cambiarSeleccionDeConvocatoria` — `heroeId`, `escuadronIds` (en orden de combate), `carga` · «Tu tropa» y «La carga» con el ejército ya convocado, solo lo propio
- [x] `partirConvocatoria` — `heroeId` · solo el Líder; salen todos juntos como UN ejército quieto en la puerta, que dirige el Líder con `marcharA`

### Ejércitos y logística de campaña

- [x] `movilizarEjercito` — `asentamientoId`, `heroeId`, `escuadronIds`, `objetivo`: `{ tipo: 'asentamiento', id }` o `{ tipo: 'punto', punto: { x, y } }`; opcional: `politicaDeUnion` (`rechazar` \| `aceptar` \| `preguntar`, Doc 5.14.1 — qué hacer con quien pida unirse en campo) · `objetivo` opcional desde 2026-10-08 (sin él sale quieto); la UI usa la convocatoria + `partirConvocatoria`
- [x] `unirseAEjercito` — `ejercitoId`, `asentamientoId`, `heroeId`, `escuadronIds` · «Salir al mundo» › Quién viene › Ya en marcha, y el icono «Unirse» de la repisa, que lleva allí (solo salen cuando se puede): sumarte con tropa de tu campamento a un ejército de tu Facción que pasa a ≤ 60 de la plaza
- ~~`replegarEjercito`~~ — retirada por el motor (los ejércitos no vuelven solos); el cliente quitó su botón en 0.255.2. Parar la marcha es `estacionarEjercito`
- [x] `estacionarEjercito` — `ejercitoId` · ventana ⚑ Ejército del mapa (Líder, en marcha)
- [x] `alternarReabastecerAliados` — `{ asentamientoId, permitido }` · Defensa › Puerta
- [x] `adjuntarCaravana` — `{ ejercitoId, caravanaId, heroeId }` · de visita, al salir: las aparcadas marcadas en «Salir al mundo» › La carga (`src/ui/salidaLogica.ts`); acepta también `aparcada`. El flujo de la Caravana de Fundación del panel `fundar` sigue igual.
- [x] `soltarCaravana` — `{ ejercitoId, caravanaId, heroeId }` · «Salir al mundo» › La carga › Dejarla aquí / Devolver a la flota (solo dentro). Sustituye a `aparcarCaravana`, retirada en el contrato 0.35.0
- [x] `cargarCaravana` — `{ ejercitoId, caravanaId, asentamientoId, recurso, cantidad }` · «Lo que llevas» › caravana enganchada › Cargar
- [x] `entregarDeCaravana` — `{ ejercitoId, caravanaId, acuerdoId }` · «Lo que llevas» › caravana enganchada › Entregar
- [x] `guarnecer` — `asentamientoId`, `heroeId` (nuevo 2026-09-09, Doc 5.12.4 / Ocupacion §2.3) · un ejército en la puerta de una plaza de su Facción donde residen todos los que van en él se deshace: la tropa vuelve a sus campamentos y el carro al almacén; los héroes quedan DENTRO (2026-09-14). Las caravanas adjuntas pasan a `'aparcada'` en esa plaza · botón «Entrar con el ejército» de la ficha de una plaza propia (backend 2026-10-08: el ejército se desarma; residentes entran normal, el resto de visita; las caravanas adjuntas deben ser del lugar)

### Presencia del jugador (Doc 1.10)

Nuevos desde el "jugador situado" (backend, 2026-09-05/06): dónde está un jugador en el mundo deja de ser
implícito y pasa a ser estado que estos comandos mueven. Sin ellos no hay forma de sacar a un jugador de su
residencia, así que **tampoco hay forma de usar el comercio ni la interacción de abajo**, que exigen tener una
columna plantada en algún sitio.

- [x] `salirAlMundo` — `asentamientoId`, `heroeId`, `escuadronIds`, `carga` (mapa recurso → cantidad; puede ir vacío) · única salida con pantalla de equipamiento — sales de tu propia residencia con el roster y el almacén delante · hoy en seco, botón «Salir al mundo» (falta la pantalla de equipamiento, `Features_Pendientes.md` §1.1)
- [x] `marcharA` — `heroeId`, `objetivo`: `{ tipo: 'asentamiento', id }` o `{ tipo: 'punto', punto: { x, y } }` · rectifica el rumbo de la columna en la que vas, sin límite de veces · clic en el mapa
- [x] `entrarEnAsentamiento` — `asentamientoId`, `heroeId` · en tu residencia disuelve la columna (tropas a tu campamento, carro al almacén); en cualquier otra la deja aparcada intacta · botón «Entrar» del panel de Selección
- [x] `salirDeAsentamiento` — `{ asentamientoId, heroeId }` · `src/ui/salidaDePlazaAjena.ts` (panel «Salir» de la plaza, `pintarSalidaAsentamiento` en `main.ts`)
- [x] `fijarPuerta` — `{ asentamientoId, heroeId, cerradaA[] }` · Defensa › Puerta (`ui/panelPuerta.ts`)
- [x] `vetarJugador` — `{ asentamientoId, heroeId, vetadoId, vetar }` · Defensa › Puerta

### Interacción en el mapa (Doc 5.12.3)

El menú de clic sobre algo en marcha. Los encuentros ya no son automáticos por pasar cerca: hay que haber
decidido acercarse (`inspeccionar`) o ir a por algo (`atacar`/`perseguir`) para que pase cualquier cosa.

- [x] `inspeccionar` — `{ heroeId, objetivo: { tipo: 'asentamiento', id } }` (además de ejército y caravana) · ficha de plaza ajena del mapa (`main.ts`) + `ui/interaccionAjena.ts`
- [x] `atacar` — `heroeId`, `objetivo`: la misma forma que `inspeccionar`, `{ tipo: 'campamento', id }` para un campamento de bandidos (Doc 1.9) · panel de Selección del mapa, **campamentos**; desde el contrato 0.82.0 una plaza no se ataca: se cerca (`plantarCerco`, `ui/cerco.ts`). A una columna de otra Facción sin caravanas se la ataca sin declarar la guerra, por 2 de reputación; con caravanas, y a una caravana suelta, hace falta `declaraGuerra` (`ui/interaccionAjena.ts`). Con servidores de batalla devuelve `{ battleId }`
- [x] `perseguir` — `{ heroeId, objetivo: { tipo: 'ejercito'|'caravana', id } }` · ficha de columna/caravana ajena
- [x] `dejarDePerseguir` — `{ heroeId }` · ficha de la presa que persigues

### Composición de columna compartida (Doc 5.14)

Varios jugadores pueden compartir una columna. La política de quién entra la fija el Líder al parir la columna
(`movilizarEjercito.politicaDeUnion`, arriba); estos comandos gestionan la vida de esa composición después.

- [x] `unirseEnCampo` — `ejercitoId`, `heroeId` · pedir unirse a una columna que ya está en marcha · Facción › Gente, los ejércitos que están fuera, y ficha del ejército en el mapa
- [x] `responderPeticionDeUnion` — `ejercitoId`, `heroeId`, `solicitanteId`, `aceptar` (boolean) · solo el Líder, y solo si su política es `preguntar` · ventana ⚑ Ejército del mapa (Líder, política «decide el Líder»)
- [x] `separarseDelEjercito` — `heroeId` (sin `ejercitoId`: se sale de la columna en la que vas, y solo puedes ir en una) · ventana ⚑ Ejército
- [x] `cederLiderazgo` — `ejercitoId`, `heroeId`, `sucesorId` · el Líder es quien formó la columna y el único que puede cancelar la marcha; para irse tiene que ceder antes · ventana ⚑ Ejército del mapa (Líder)

### Batallas de Unity (doc 02 §3.1)

Solo tienen efecto si el backend declara `SERVIDORES_BATALLA` (en Render, hoy no). **No aplica al cliente web** (Unity): `Features_Pendientes.md`, «No aplica».

- [ ] `unirseABatalla` — `heroeId`, `battleId` · un compañero de Facción a distancia de ataque, mientras el bando no esté lleno · **Unity: no aplica**
- [ ] `cancelarBatalla` — `battleId` · solo quien la inició, antes de que empiece · **Unity: no aplica**

## Comandos que faltaban en este índice (contraste de 2026-10-09)

### Campamentos de mercenarios y almacén personal (Doc 1.9b)

- [x] `residirEnCampamento` — `heroeId`, `campamentoId` · ventana Campamento, solo si no resides
- [x] `reclutarEnCampamento` — `{ tropaId, pagarCon }` · Campamento → Tropa → Reclutar (ahora con precio y bloqueos reales)
- [x] `pedirPrestamo` — `tropaIds` · pestaña Tropa del campamento (leva comunal prestada)
- [x] `reponerPrestamo` — sin `params` · pestaña Tropa
- [x] `abrirAlijo` — `alijoId` · ficha del alijo en el mapa
- [x] `comprarEnCampamento` — `recurso`, `cantidad`; opcional: `campamentoId`, `pagarCon` (`almacenPersonal` \| `carro`, motor e4923d4d) · Mercado del campamento (`src/ui/campamentoMercado.ts`): el residente paga con su almacén personal o con el carro que lleva (el de su columna o, dentro y sin columna, el suyo); con el carro no se vende trigo y lo comprado va al carro
- [x] `aportarARefundacion` — `recurso`, `cantidad`, `lado` (`almacen` \| `carro`) · campamento › Para fundar (el lado `carro` vale también dentro del campamento, con el carro que llevas; motor e4923d4d)
- [x] `retirarDeRefundacion` — `recurso`, `cantidad`, `lado` · campamento › Para fundar
- [x] `comprarCaravanaDeRefundacion` — sin `params` · campamento › Para fundar
- [x] `entrarEnCampamento` — `campamentoId`, `heroeId` · ficha del campamento (también con un ejército entero)
- [x] `salirDelCampamento` — `campamentoId`, `heroeId`, `escuadronIds`, `carga` · «Salir al mundo»
- [x] `guardarEnAlmacenPersonal` / `sacarDelAlmacenPersonal` — `recurso`, `cantidad` · panel del Carro
- [x] `ordenarEscuadras` — `escuadronIds` (orden de combate) · panel de la columna del mapa
- [x] `elegirFormacion` — `escuadronId`, `formacion` (id de `FORMACIONES`) · Base › Tropas, en cada escuadra (0.205.0), solo las que esa tropa toma en batalla (0.271.180): la de reposo y las abiertas siempre, las cerradas con Disciplina de formación; mientras la escuadra combate no sale el selector (`batalla.bloqueado`). Rechazos traducidos: `formacion.desconocida`, `formacion.sin_tecnologia`, `escuadra.ajena`
- [x] `pasarAViveres` — ver Caravanas
- [x] `equiparObjeto` — `casilla` (de la mochila) · Base › Equipo, ficha de la pieza: «Ponérsela» dentro de una plaza, un pueblo o un campamento y sin escuadras en batalla (D2), si lo que vuelve cabe en la mochila (0.206.0)
- [x] `desequiparObjeto` — `hueco` (casco \| torso \| guantes \| pantalones \| botas \| montura; el arma no) · Base › Equipo, con sitio en la mochila
- [x] `usarObjeto` — `casilla`; opcional: `escuadronId` (la que recibe una medalla de tropa) · Base › Equipo: medallas y cofre de monturas
- [x] `guardarObjeto` / `sacarObjeto` — `casilla`, `cantidad` · Base › Equipo, solo dentro de tu residencia (D22). Rechazos traducidos: `equipo.*`, `mochila.llena`, `objeto.*`, `inventario.*`, `almacen_objetos.*`
- [x] `comprarObjeto` — `objeto` (id de `OBJETOS`) · ventana Armería › Tienda, dentro de cualquier plaza con la Armería activa (también ajena): armas, armaduras y monturas hasta `tiendaHastaTier` con los metales de la plaza; el botón, solo con monedas y sitio en la mochila (0.207.0)
- [x] `venderObjeto` — `casilla`, `cantidad` · Armería › Tienda, columna Vender: cualquier cosa de la mochila, a `ventaPct` de su ficha
- [x] `forjarObjeto` — `objeto` · Armería › Forja, si la forja está abierta a tu grupo (tu Facción, siempre): las recetas de los tiers que abre la Era, con plano, crisoles, materiales a mano (residencia: almacén personal y carro; fuera: el carro de la columna) e impuesto con el recargo; lo que falta, plegado y dicho
- [x] `configurarForja` — `asentamientoId`, `grupo` (`aliados` \| `neutrales` \| `enemigos`), `abierta`, `recargoPct` (de `OBJETOS.forja.recargosPct`) · Armería › Abrir la forja, solo el Tesorero o el Gobernador, residentes y dentro, con el fondo a la vista. Rechazos traducidos: `armeria.*`, `forja.*`, `sin_cambios`
- [x] `contratarMercenario` — `mercenarioId`, `trabajo`, `objetivo` y `plazoDias` (o, el permanente, `residenciaAsentamientoId`); opcional: `pagarCon` (`almacenPersonal` \| `carro`, motor 2b2c2a58; en la ventana Mercenarios de tu plaza, también `almacenPlaza` y `fondoPlaza`, el fondo de la forja a la tarifa en monedas, 0.207.0) · ventana Mercenarios del campamento o de la plaza: quien reside en el campamento elige con qué paga: su almacén personal o el carro que lleva (el de su columna o, dentro y sin columna, el que trajo); de visita, el carro de su columna
- [x] `prorrogarContrato` — `mercenarioId`, `plazoDias` · Tu base › Séquito y la ventana Mercenarios de la plaza; sin `pagarCon`, el motor cobra del carro de la columna o, dentro del campamento donde resides y sin columna, del almacén personal

### Residencia, capital y Facción

- [x] `dejarResidencia` — `{ heroeId }` · la carta de tu base
- [x] `designarCapital` — `{ faccionId, asentamientoId }` · la carta de tu base (`ui/cartaBase.ts`)
- [x] `solicitarIngreso` — `faccionId` · ventana de Facción sin tener ninguna › Entrar en una (`ui/faccionNueva.ts`); con la puerta abierta entra al momento
- [x] `responderSolicitud` — `faccionId`, `heroeId`, `aceptar` · Facción › Gente, los que piden entrar (el Rey, el Embajador y los Gobernadores; `ui/faccionPuerta.ts`)
- [x] `fijarPuertaDeFaccion` — `faccionId`, `puerta` (`abierta`, `con_permiso`, `cerrada`) · Facción › Gente (el Rey; `ui/faccionPuerta.ts`)
- [x] `fijarBuscaDeFaccion` — `faccionId`, `texto` · Facción › Gente, a quién buscáis (el Rey; `ui/faccionPuerta.ts`)
- [x] `ascenderRecluta` — `faccionId`, `heroeId` · Facción › Gente, la ficha del Recluta (el Rey, el Embajador y el Gobernador de donde vive; `ui/faccionGente.ts`)
- [x] `expulsarDeFaccion` — `faccionId`, `heroeId` · la misma ficha y, para el Rey, la de cualquier ciudadano (`ui/faccionGente.ts`)
- [x] `admitirOtrasFacciones` — `faccionId`, `admitir` · Facción › Gente (`ui/faccionGente.ts`)

### Diplomacia (Doc 2.4)

- [x] `declararGuerra` — `{ faccionAId, faccionBId }` · Facción › Diplomacia, en la ficha de ese reino (`ui/faccionDiplomacia.ts`)
- [x] `proponerPaz` — `{ relacionId, faccionId }` · Facción › Diplomacia, en cada guerra (`ui/faccionDiplomacia.ts`)

### Gestión local

- [x] `alternarReceta` — `asentamientoId`, `recurso`, `pausada` · Almacén › Talleres (`ui/panelAlmacen.ts`)
- [x] `elegirReceta` — `asentamientoId`, `cargo`, `edificioId`, `insumo` (`uva` \| `cebada` \| `aceituna` \| `sesamo`) · ficha de la bodega o la prensa, solo
  las recetas que caben en el tope de la plaza (`ui/vistaCiudad.ts`, `ui/recetasUnicas.ts`; motor b55e90f)
- [x] `comprarMirada` — `origen` (`{ tipo: 'asentamiento' \| 'campamento', id }`), `centro` · Taberna › El mapa (Doc 5.12.10)
- [x] `comprarInformePlaza` — `origen`, `asentamientoId` · Taberna › El mapa

### Ejércitos en campo

- [x] `organizarEjercito` — `heroeId`, `politicaDeUnion` (`aceptar` \| `preguntar`) · formación en campo
- [x] `cancelarFormacion` — `heroeId`

### Tecnología y Aedas (Doc 6)

Sin ninguna interfaz. La proyección trae `tecnologia` (era, logros y `propias`: `aparecidas`, `adoptadas`, `reveladas`); hoy solo se lee `adoptadas` para filtrar el reclutamiento.

- [x] `adoptarTecnologia` — `{ faccionId, tecnologiaId }` · Facción › Saber (`ui/faccionSaber.ts`)
- [x] `comprarTecnologiaAeda` — `{ asentamientoId, tecnologiaId }` · ventana «Aedas» del riel de la plaza (`src/ui/ventanaAedas.ts`, 0.170.0; antes en Tecnología), y desde la ficha del Aeda en el mapa (`src/ui/aedas.ts`, 0.169.0)
- [x] `empezarEpica` — `{ asentamientoId, aedaId, tecnologiaId }` · ventana «Aedas» del riel de la plaza, solo con `epicasPosibles`
- [x] `abandonarEpica` — `{ asentamientoId, aedaId }` · ídem, con confirmación

### Presencia (no se usan como comando)

`conectarse` y `desconectarse` (`heroeId`) los sustituye el WebSocket de presencia: abrirlo conecta, cerrar el último socket desconecta.

### Cableados en 0.28.0 que no estaban listados

- [x] `responderRelacion` — `{ propuestaId, aceptar }` · Facción › Diplomacia, propuestas recibidas (`ui/faccionDiplomacia.ts`)
- [x] `retirarRelacion` — `{ propuestaId }` · Facción › Diplomacia, propuestas enviadas (`ui/faccionDiplomacia.ts`)

### Grupos, amigos y bloqueados (contrato 0.76.0, motor `638268a`; diseño: `Docs/Mechanics/Grupos_Y_Chat.md` del motor)

Siete órdenes del grupo (258-264; el héroe ha de estar en el mundo y fuera de batalla: `heroe.fuera_del_mundo`, `batalla.bloqueado`) y cinco de amigos y bloqueados (265-269; valen también fuera del mundo y en batalla). Ninguna lleva `heroeId` propio: el actor es el héroe de la sesión. El contrato llama `jefe` al líder del grupo; la interfaz dice «líder» (`liderId` en `src/contrato/social.ts`). Grupo de 2 a 5 héroes, de cualquier Facción; el grupo nace cuando el invitado acepta. Los rechazos no tienen traducción en `ui/erroresServidor.ts`: se enseña el texto que manda el motor (`detalleError`). Se enseñan en la ventana Compañía (`ui/compania.ts`, `Diseno_Interfaz.md` §5) o en el menú del nombre del chat (`ui/chat.ts`).

- [x] `invitarAGrupo` (258) — `nombre`; sin grupo puede invitar cualquiera, con grupo solo el líder y con sitio · pestañas Grupo y Amigos de Compañía («Invitar», atajos de amigos conectados) y «Invitar al grupo» del menú del nombre. Rechazos: `grupo.no_eres_jefe`, `grupo.lleno`, `grupo.no_conectado` (no existe, no está en el mundo o hay un bloqueo: el mismo texto para los tres), `grupo.es_bot`, `grupo.ya_en_grupo`
- [x] `responderInvitacionGrupo` (259) — `grupoId`, `si` · placa de aviso de invitación (`.compania-aviso-placa`, arriba al centro). Rechazos: `grupo.invitacion_caducada`, `grupo.ya_en_grupo`, `grupo.lleno`, `grupo.companero_enfrente`
- [x] `pedirEntrarEnGrupo` (260) — `nombre` (de cualquier miembro, no hace falta el del líder) · pestaña Grupo sin grupo y «Pedir entrar en su grupo» del menú del nombre. Rechazos: `grupo.ya_en_grupo`, `grupo.no_en_grupo`, `grupo.lleno`, `grupo.no_conectado`, `grupo.es_bot`
- [x] `responderSolicitudGrupo` (261) — `heroeId`, `si` · solo el líder: «Piden entrar» de la pestaña Grupo y placa de aviso. Rechazos: `grupo.no_eres_jefe`, `grupo.no_en_grupo`, `grupo.invitacion_caducada`, `grupo.ya_en_grupo`, `grupo.lleno`, `grupo.companero_enfrente`
- [x] `salirDelGrupo` (262) — sin `params` · pestaña Grupo › «Salir del grupo». Rechazo: `grupo.no_en_grupo`
- [x] `expulsarDelGrupo` (263) — `heroeId` · solo el líder, a otro miembro (✕ de la fila). Rechazos: `grupo.no_eres_jefe`, `grupo.no_en_grupo`
- [x] `pasarMandoDelGrupo` (264) — `heroeId` · solo el líder, a otro miembro (♛ de la fila). Si el líder se va, el mando pasa al miembro más antiguo. Mismos rechazos
- [x] `pedirAmistad` (265) — `nombre` · pestaña Amigos y «Pedir amistad» del menú del nombre. Rechazos: `social.heroe_desconocido`, `social.es_bot`, `social.uno_mismo`, `social.ya_amigos`, `social.bloqueado` (si TÚ lo tienes bloqueado; si te bloqueó él no lo notas: queda solo en tus enviadas), `social.tope_amigos`, `social.tope_solicitudes`
- [x] `responderAmistad` (266) — `heroeId`, `si` · «Piden tu amistad» de la pestaña Amigos. Rechazos: `social.sin_solicitud`, `social.tope_amigos`
- [x] `quitarAmistad` (267) — `heroeId` · pestaña Amigos y menú del nombre; también retira tu solicitud enviada
- [x] `bloquear` (268) — `nombre` · solo desde el menú del nombre del chat, con un segundo clic de confirmación (`.confirmar`). Corta chat, grupo y amistad en los dos sentidos y no avisa; el juego no cambia. Rechazos: `social.heroe_desconocido`, `social.es_bot`, `social.uno_mismo`, `social.tope_bloqueados`
- [x] `desbloquear` (269) — `heroeId` · pestaña Bloqueados de Compañía

Los topes (100 amigos, 100 bloqueados, 100 solicitudes, grupo de 5, invitación y solicitud de 60 s) son del motor; el cliente copia 5, 100 y 60 s solo para dibujar (`MAX_GRUPO`, `MAX_LISTA`, `VIDA_MS` de `ui/compania.ts`) y no los hace cumplir. Sin hechos propios: el estado llega por el `Heroe` propio y la entidad `Grupo` (`src/contrato/social.ts`).

## Comandos retirados del backend

No implementar: se retiraron en el Paso 11 del movimiento de ejércitos, sustituidos por encuentros que
dispara la geometría durante el tick (ver `src/engine/combate.ts` en el backend). Estuvieron listados en
versiones anteriores de este documento.

- `combateCampoAbierto`
- `interceptarCaravana`
- `atacarCampamentoBandidos` (ahora `atacar` con `objetivo: { tipo: 'campamento' }`)
- `fundarAsentamiento` (ahora `fundar`)
- `comprarCasa` y `fijarPoliticaDeAcceso` (descartados; la puerta es `fijarPuerta`)
- `alternarFaccionNpc` (las Facciones NPC las crea el admin)

## Contrato HTTP común

```http
POST /v1/jugador/partidas/{gameId}/comandos
Authorization: sesion <sesionId>
Content-Type: application/json
```

```json
{
  "tipo": "nombreDelComando",
  "params": {},
  "idempotencyKey": "opcional-y-unica"
}
```

El backend valida la forma de `params` según `tipo` (`additionalProperties: false`: un campo de más es un
`400`), comprueba autorización y reglas de dominio, y devuelve `resultado`. En caso de éxito **también
devuelve la `proyeccion` del jugador ya actualizada** (Fase C6, "respuesta autosuficiente"): no hace falta un
`GET` aparte tras cada comando. Hoy el cliente descarta esa proyección y encadena un `GET` de más.

Estados esperados: `400` body, tipo o `params` inválidos; `401` sesión inválida; `403` no autorizado (también cualquier
comando que no sea `crearHeroe` mientras la membresía no tenga héroe); `409`
**fallo de persistencia** (y `404` partida no abierta).

Un **rechazo de dominio no es un error HTTP**: llega como `200` con `resultado.ok === false` y un
`resultado.codigoError` ("sin recursos", "plaza ocupada"...). Hay que comprobar las dos cosas —el status y
`resultado.ok`—, tal como hace `ejecutarYRefrescar` en `src/main.ts`.

### Sesión y partidas

- [x] `GET /v1/jugador/partidas` — partidas abiertas con `membresia` y el héroe propio (`nombre`, `nivel`, `faccion` con emblema) · pantalla «Partidas» tras el login (backend 02bd153); entrar = unirse si aún no eres miembro (`POST …/membresia`)
