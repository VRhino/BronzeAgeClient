# Features pendientes

Lo que le falta al cliente‑jugador, **contrastado con el backend** (`BronzeAgeFase0@02bd153`: comandos de `src/session/comandos/registro.ts` y canon de `Docs/Game`). Revisado el **2026-10-09**, versión del cliente **0.28.0**. Con 0.26.0 se construyó todo lo pendiente de la revisión anterior que dependía solo del cliente; lo que queda es verificar en vivo y lo que espera al backend.

- Guía visual (leer antes de diseñar UI nueva): [`Diseno_Interfaz.md`](Diseno_Interfaz.md).
- Inventario de info y acciones del asentamiento: [`Panel_Asentamiento.md`](Panel_Asentamiento.md).
- Intención de producto / UX a mano: [`notas.md`](notas.md).
- Catálogo de comandos (qué está cableado): [`COMANDOS.md`](COMANDOS.md).
- Detalle de cada bloque de 0.26.0 (qué hace, comandos, qué quedó sin verificar): [`bloques/`](bloques/).
- Lo que hay que pedir al backend, reunido: [`Peticion_Backend.md`](Peticion_Backend.md) (**borrador sin enviar**).

## Índice

1. [Hecho](#1-hecho)
2. [Pendiente — cliente](#2-pendiente--cliente)
3. [Pendiente — backend](#3-pendiente--backend)
4. [Sin verificar en vivo](#4-sin-verificar-en-vivo)
5. [No aplica](#5-no-aplica)

---

## 1. Hecho

- **Sesión:** login solo con la cuenta y pantalla de partidas (tu héroe, Facción con emblema y nivel; «Cambiar de partida»).
- **Héroe y mundo:** barra del jugador (Base —Héroe, Equipo, Tropas, Séquito, Bienes y Hazañas, desde 0.271.102—, Facción, Misiones, Compañía, Avisos y Mapa; la Tecnología, como pestaña de la Facción desde 0.123.0), panel Héroe, tiempo real por WebSocket con sondeo de apoyo, presencia, avisos por eventos, panel del Carro, víveres, repintado mínimo (`ui/repintado.ts`) y mapa de errores (`ui/erroresServidor.ts`). **La vista del mapa persiste** (zoom, pan, panel y selección, por partida).
- **Salir al mundo** (tropa y carga; como ejército) y **ejércitos** completos: formar, unirse, preparación, sin destino fijo, entrar entero a campamento o plaza. **Salir de una plaza donde no resides** (`salirDeAsentamiento`).
- **Mapa:** fichas de plaza (con **mercado de la plaza: tomar una orden ajena**), campamentos, alijos, ejércitos propios y **columnas y caravanas ajenas** (inspeccionar, perseguir, atacar/interceptar, dejar de perseguir, plantar cara a quien te persigue, fichas públicas de héroes ajenos).
- **Plaza por edificio:**
  - **Centro urbano:** Resumen, Edificios, Producción, Cola, Cargos, **Muralla, Puerta (puerta y veto), Residencia (dejar residencia, capital), Tesorería (reserva y políticas), Fundación (caravana de fundación de plaza), Recetas, Aliados (reabastecer aliados), Información**.
  - **Reclutamiento**, **Taberna** (intel) y **Mercado:** Órdenes, Caravanas (taller, escolta y carga), Rutas y Región.
  - **Vista de la ciudad:** clic en un edificio (ficha con mejora y cola), resaltado cruzado con la lista, tooltip con producción, escala derivada del contenido.
- **Caravanas con ejército:** enganchar, soltar, cargar y entregar (panel «Lo que llevas»). **Tope de la flota del Mercado** (caravanas y carros) en Mercado › Caravanas.
- **Campamentos de mercenarios:** planta, residir, préstamo de leva, **reclutar y reponer pagando oro**, mercado, fondo de refundación, taberna, salir.
- **Facción:** crear, unirse, solicitar ingreso, puerta y a quién buscáis, Reclutas (ascender y echar), cargos locales, anexión, fusión, admisión de otras Facciones, **traspaso del trono, Embajador, dejar la Facción y toda la diplomacia** (alianza, vasallaje con tributo, guerra, paz, romper, rebelión).
- **Interfaz limpia (0.27.0):** texto explicativo tras un botón «ⓘ» en plaza, mapa, ejércitos, campamento y paneles del jugador; paneles laterales más anchos con tres columnas en plaza y campamento; Mercado con una sola pestaña Caravanas (escolta y aparcadas dentro de cada caravana); emblema de la ciudad en los trueques; sigilo completo de la Facción en el mapa.
- **Tecnología y Aedas:** era y logros, adoptar, comprar a un Aeda, épicas.
- **Grupos, amigos y chat (0.270.0, contrato 0.76.0):** las 12 órdenes de grupo y amistad, la ventana «Compañía» (Grupo, Amigos, Bloqueados) con su insignia en la barra, la tira del grupo, los avisos de invitación y el chat por canales con menú de nombre y tarjeta (`Diseno_Interfaz.md` §5, `COMANDOS.md`).

## 2. Pendiente — cliente

1. **Mis asentamientos fuera de visión** (§6.2 antiguo): probablemente ya resuelto en el servidor (las plazas propias son ojos de la Facción y salen siempre como avistadas); falta confirmarlo en vivo.

Todo lo demás del cliente está construido; el trabajo abierto es **verificarlo con estado real** (§4) y cuando el backend publique lo de §3 quitar las copias a mano que hay en el cliente.

## 3. Pendiente — backend

El backend contestó a [`Peticion_Backend.md`](Peticion_Backend.md) (A0 a A5 hechos: aceptación de relaciones, balance, catálogo de tecnología, `romperRelacion` y `perseguir` validados, informes de inspección, `escoltada`, almacén de la plaza a la puerta, nombre de partida y tick por WebSocket) y el cliente ya lo usa. Queda solo:

1. **Un campo `adjunta`** en `caravanasAvistadas`: hoy el cliente deduce «va adjunta a un ejército» por posición (pegada a un ejército avistado).
2. **`permiteReabastecerAliados` de plazas aliadas** (para cargar desde una plaza aliada que abra su almacén): el backend lo dejó fuera a propósito.
3. **«Leva Forzosa»:** la proyección no trae el factor resuelto del coste de reclutamiento, así que la fila de plaza no lo aplica al equipo.
4. **Los bots no contestan propuestas de relación** (solo anexión): una propuesta a una Facción de bots solo caduca.
5. **Avisos que faltan en el cliente** (no son del backend): propuestas de anexión y de fusión recibidas y la caída de una plaza no generan aviso.

## 4. Sin verificar en vivo

Todo lo de 0.26.0 se probó con **proyección fabricada** (el servidor rechaza los comandos de una plaza que no existe y se comprobó que el rechazo se ve) salvo lo que dice «en vivo». Falta ver con estado real:

- **Plaza:** Muralla, Puerta, Residencia, Tesorería, Fundación (lanzar y desarmar), Recetas, Aliados (el interruptor y la restricción por cargo), mejorar y quitar de cola desde la ficha del edificio; salida real de una plaza ajena con columna aparcada; **Mercado:** órdenes, caravanas, trueques (aceptar y proponer con éxito), aparcadas (cargar y enviar al origen). La ficha de edificio no se vio en captura (el navegador no componía fotogramas).
- **Mapa:** resultado real de inspeccionar, atacar y perseguir (e informe de combate), «Dejar de perseguir» con un `persiguiendo` real, tomar una orden ajena (cantidad servida), restaurar la selección de plaza o alijo, cambio de partida con la vista guardada, `localStorage` bloqueado.
- **Caravanas con ejército:** enganchar, soltar, cargar y entregar aceptados por el servidor; la regla «solo el Líder» no se aplica porque el servidor deja a cualquiera de la columna.
- **Campamento:** pagar con el carro, reponer con bajas, que la escuadra nueva se una a la columna, precio con reputación o sin asentamientos. *(Verificado en vivo: reclutar honderos y escaramuzadores, rechazos por tecnología y por falta de oro.)*
- **Facción:** rebelión, guerra arrastrada por vasallaje con terceros, sucesión del trono con más de dos ciudadanos, un rechazo de dominio en estos paneles. *(Verificado en vivo con dos cuentas: alianza, guerra, paz, vasallaje, rebelión, Embajador, trono, dejar la Facción.)*
- **Tecnología:** adoptar, comprar, empezar y abandonar con éxito; botones apagados por cargo.
- **Compañía y chat (0.270.0):** la lógica va con pruebas (`pruebas/chatLogica.test.ts`, `pruebas/compania.test.ts`, `pruebas/social.test.ts`); falta verlo contra el motor con dos cuentas reales: invitar y aceptar, expulsar y pasar el mando, un privado, un bloqueo y los amigos conectados.

- **Tanda 3 (0.28.0):** con dos cuentas en vivo se probó la diplomacia (propuesta, aceptación, rechazo, retirada y caducidad) y reclutar en campamento con precio real; con proyección fabricada, la barra de materiales, la tecnología con catálogo, los informes de inspección, el almacén a la puerta y los avisos agrupados con eventos simulados. Falta ver con estado real: eventos reales de intel y combate en los avisos, un `inspeccionar` real, la vista de un miembro que no es Rey en diplomacia y los comandos de caravana y de reclutar en plaza.
- **Interfaz (0.27.0):** el ancho real de las columnas nuevas se vio solo en capturas de Chrome propio a cuatro tamaños (el panel integrado del navegador está oculto); la ficha de edificio por clic en el lienzo; las filas de tropas y el formulario de Mirada e Informe de la Taberna en pantalla; Muralla con botones apagados y la vista `#/legacy`; Anexión y Fusión con propuestas; la ayuda de elegir o crear Facción. Y los comandos de Mercado (escolta, aparcadas) con estado real.

## 5. No aplica

**Unity** (lo resuelve Conquest, no el cliente web):
- Creación completa del héroe: género y aspecto (la pantalla pide ya el nombre y la clase, 0.204.0).
- Los perks ya no existen en el motor (c82d6ed): los abre el nivel en Conquest. El equipo, la mochila y el almacén de objetos sí están en el cliente web (Base › Equipo, 0.206.0); la tienda y la forja, en la ventana Armería de la plaza (0.207.0).
- Batallas de Unity: `unirseABatalla`, `cancelarBatalla`, `proyeccion.batallas`, token de asignación.

**Descartado del canon:**
- Entrar a una plaza solo con llegar a la puerta (se queda el botón «Entrar»).
- `comprarCasa` (ya no existe) y `fijarPoliticaDeAcceso` (lo sustituye `fijarPuerta`).
- `iniciarAsedio`: el canon solo reconoce asediar con «Atacar» desde un ejército (Doc 5.12.4); es una vía directa entre plazas vecinas que el backend conserva sin movilizar.

**Resuelto por el backend:** columna huérfana (el héroe huérfano ya no existe, Doc 0) y fundación grupal (los ciudadanos de la columna son cofundadores, Doc 1.3).
