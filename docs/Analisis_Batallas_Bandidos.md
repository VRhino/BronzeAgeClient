# Batallas al estilo Total War, empezando por los bandidos

Fecha: 2026-12-09. Estado: **versión decidida** (con las respuestas de Víctor del mismo día), sin nada implementado.

Petición de Víctor: «meter en Bronze Age Client las batallas pero una versión simplificada de la de Conquest, más parecida a la de los Total
War que la que tenemos en Conquest, más resolución matemática que resolución por colliders, de momento solo los bandidos».

**El encuadre.** Es **una solución provisional y más simple que el combate de Conquest, mientras Conquest se termina** (Víctor: «es una
respuesta rápida, y más simple que el combate de conquest mientras este se termina»). Por eso, en cada duda, gana lo simple: no se
sobrediseña, no se inventan datos y lo que no hace falta para jugar se queda fuera.

Las tres condiciones de Víctor:
- **No se toca el motor** («tiene que ser sin tocar el motor… un punto externo como hace Conquest»). Ni el núcleo, ni el proto, ni el
  acceso, ni el lanzador de `BronzeAge`.
- **Es una batalla que se manda**, no una simulación ni una autorresolución («una batalla de totalwar ish»). Las cuentas de §3 son las reglas
  por debajo, sin colliders.
- **Todos los tipos de batalla van por ahí**: bandidos, columna contra columna, caravanas, pueblos, avanzadas y asedios.

**Se trabaja fuera de `main`** (Víctor: «vamos a trabajar fuera de main hasta que tengamos algo usable real»): el desarrollo va en una
rama propia y no entra en `main` hasta que haya algo que se pueda usar de verdad.

Y tres precisiones posteriores: el motor corre en Render en producción; de momento se prueba en local; y el campo de batalla sale de la
**mesa de batalla** que ya existe en este repo (`pruebas/campo3d/`), que se reutiliza (§2.5).

Fuentes revisadas:
- **Conquest** (`Conquest_prototype` acedcb60):
  - documentación: `Docs/Mechanics/DamageMechanics.md`, `Formations.md`, `UnitEngageSystem.md`, `BodyblockSystem.md`, `Docs/GDD.md` y
    `Docs/Tropas_Del_Motor.md`;
  - código: `Assets/Scripts/Combat/DamageFormula.cs` y `HitDirection.cs`; `Assets/Scripts/Net/EnlaceLanzador.cs`;
    `Assets/Scripts/Mundo/UI/PantallasDeMundo.Batalla.cs`; `Assets/Scripts/Editor/TropasDelMotor.cs`;
  - recursos: `Assets/Resources/Squads/` (`Levy_Archers`, `BronzeAge/honderos` y `BronzeAge/arqueros`).
- **Motor** (`BronzeAge` fefe4014):
  - documentación: `Docs/Mechanics/Batalla_Unity_Ciclo.md`, `Combate.md`, `Presencia_Y_Convocatoria.md` y `Heroe_Y_Tropa.md`
    (`TROPAS_RECLUTABLES`); `Docs/Coordinacion/05_Contrato_de_Sesion.md` §9; `proto/bronzeage/v1/battle.proto` y `session.proto`;
  - código: `crates/nucleo/src/nucleo/{batallas,columnas,combates}.rs`, `crates/combate/src/{ciclo,caravana}.rs`,
    `crates/servidor/src/sesion.rs`, `crates/acceso/src/lib.rs` y `crates/lanzador/src/{lib,main,motor,mentira}.rs`.
  - para el campo: `crates/nucleo/src/nucleo/lugar.rs` (`lugar_de_batalla` y `batalla_grande`) y `crates/nucleo/examples/ticket_del_lugar.rs`.
- **Cliente** (este repo, 0.255.16): `src/main.ts`, `src/ui/panelBatalla.ts`, `src/ui/informeCombate.ts`, `src/contrato/` y `src/apiCliente.ts`;
  y la mesa de batalla, `pruebas/campo3d/{generador,banco}.ts` (commit `bcca110`, `npm run campo3d`).
- **Render**: la documentación de [Web Services](https://render.com/docs/web-services), [WebSockets](https://render.com/docs/websocket.md),
  [Private Network](https://render.com/docs/private-network) y [Deploy for Free](https://render.com/docs/free).

---

## 0. En corto

1. **El jugador manda su batalla en tiempo real**, como en un Total War. Cada escuadra es un bloque con frente, flancos y retaguardia, y él
   la despliega, la mueve, cambia su formación, carga y la retira. El contacto, el daño y la moral los calculan las reglas de §3. La IA
   maneja al enemigo y, mientras el jugador no está, sus escuadras.
2. **Un servidor de batalla externo en TypeScript, en este repo** (`servidor-batalla/`). Tiene dos piezas (§4.2):
   - **un relé**, que el lanzador de siempre arranca como arranca a Conquest;
   - **el servidor de batallas**, donde entran los jugadores por WebSocket.

   El relé recibe el ticket, se lo pasa al servidor de batallas y devuelve al motor `inicio` y `BattleResult`, que el motor aplica con su
   `aplicar_resultado` de siempre. **Todo se prueba en local hasta después del asedio**; Render es la última fase (fase 5). En Render, el lanzador, el relé y el servidor de batallas irán juntos en un
   servicio nuevo, que le habla al motor por la red privada (§4.2).
3. **Las batallas sin ningún humano se resuelven con la tirada de números** en el propio relé, en el acto.
4. **El campo es el de la mesa de batalla**: el mismo generador que ya hace el campo con el recorte del lugar que manda el motor en el
   ticket, con su relieve, sus ríos, su vegetación y los sitios de despliegue de cada bando. El cliente lo pinta tal cual. Las reglas, en la
   primera versión, solo usan su tamaño y los sitios de despliegue: **el terreno se ve, pero no cuenta** (§3.1).
5. **Todos los tipos usan el mismo campo y los mismos bloques.** Caravanas, pueblos y avanzadas son casi la batalla básica; solo el asedio
   añade algo grande (la muralla). El orden: bandidos → columna contra columna → caravanas, pueblos y avanzadas → asedio.
6. **Lo primero que se puede probar es una batalla contra bandidos que se manda, aunque sea fea** (fase 0), en local y en el campo real del
   lugar.

---

## 1. Decisiones de Víctor (2026-12-09)

| # | Pregunta | Decisión | Dónde está |
|---|---|---|---|
| 1 | Batallas sin ningún humano | «yo lo resolvería con números»: la tirada de siempre, dentro del relé | §3.11 |
| 2 | Batallas con humanos en las que no entra ninguno | «como dices»: se espera 60 s y se juega en tiempo real con la IA | §3.8 |
| 3 | Atacar a alguien desconectado | «no te pueden atacar desconectado… solo pueden atacar elementos que estén presentes». Comprobado, con sus excepciones | §2.4 |
| 4 | Conquest | «no usan conquest»: es una solución provisional y más simple, mientras Conquest se termina | encuadre y §6 |
| 5 | Dónde corre | «levantarlo en render»: un servicio nuevo en Render con el lanzador, el relé y el servidor de batallas | §4.2 |
| 6 | Orden de los tipos | «me parece bien» | §3.10 y §5 |
| 7 | El héroe | El aura de general en su primera escuadra | §3.7 |
| 8 | El asedio | Como se propuso: puertas que rompe la infantería y la plaza central como objetivo. En la muralla de piedra, en vez del bonus, se pelea arriba (docs/Batallas_Por_Individuos.md §8, Víctor 2026-12-23) | §3.10 |
| 9 | Cuántos héroes entran | «mismas reglas que conquest»: 5 por bando, y 15 en un asedio o una avanzada. Comprobado | §2.1 y §3.8 |
| 10 | Premio al buen mando | Como mucho +15 puntos de victorias frente a los números con la misma IA | §5 y §6 |
| 11 | Bandidos | Milicia primero | §3.8 |
| 12 | Tropas de tiro en cuerpo a cuerpo | «ya hay toda la data… no hay que inventar más»: como en Conquest, no tienen cuerpo a cuerpo. Comprobado | §3.5 |
| 13 | Frenar cargas con las lanzas | Fuera de la primera versión | §3.4 |
| 14 | Dónde corre el motor | «en producción el motor también corre en render» | §4.2 |
| 15 | Dónde se prueba | «de momento probemos en local» y «a render lo llevamos al final luego de que tengamos asedios»: las fases 0-4, en local; Render, la fase 5 | §5 |
| 16 | El campo | «la mesa de batalla… vamos a reutilizarlo»: el generador y el pintado de `pruebas/campo3d/`, movidos al cliente | §2.5, §3.1 y §4.4 |

---

## 2. Lo que ya hay

### 2.1 En el motor

- **Combate con números** (`crates/combate`, `Combate.md` §3-§4). El poder de un bando es
  `Σ poderBase × cantidad × (1 + 0,03 × nivel) + 15 por cada héroe sano`. Contra un campamento de bandidos hay **una** tirada:
  `poder × (1 ± varianza)` contra el poder fijo del campamento. Si gana el atacante, tiene un 5 % de bajas y el campamento cae con su botín
  por héroe. Si pierde, tiene un 25 % de bajas, sus héroes quedan heridos y pierde la mitad del carro (§7.2).
- **Los bandidos** (`CAMPAMENTOS_BANDIDOS`):

  | Nivel | Poder | Hombres | Peso al aparecer |
  |---|---|---|---|
  | 1 | 20 | 10 | 50 % |
  | 2 | 60 | 30 | 30 % |
  | 3 | 120 | 60 | 20 % |

  El poder es exactamente el de `milicia_lanceros` (`poderBase` 2) con esos hombres.
  - **Cuando se ataca un campamento**, el bando defensor del ticket **va vacío** y solo trae el `nivel` del campamento. Lo que hay dentro lo
    pone el servidor de batalla con la plantilla de ese nivel (autor, 2026-12-03; `apertura_de_campamento` en `batallas.rs`).
  - **Cuando los bandidos acosan a una columna con caravanas**, el motor sí los manda: una escuadra de `milicia_lanceros` sin dueño, con los
    hombres del nivel (`bandidos_en_batalla`).
- **El ciclo de batalla** (`Batalla_Unity_Ciclo.md`). Con la regla de partida `batallas_en_unity`, `atacar` no resuelve: abre una
  `Batalla`, que pasa por `convocando → asignada → en_curso → aplicada` con su ticket congelado. Mientras dura, la columna queda bloqueada
  y la batalla va en el ámbito `BATALLA:<uuid>`. Al llegar el `BattleResult`, **`aplicar_resultado`** aplica todas las consecuencias (§9):
  heridos, `cantidad = supervivientes`, experiencia (4 por victoria y 2 por derrota), botín de bandidos, mitad del carro, carros de la
  caravana, conquista, chatarra y experiencia de Facción.
- **Qué trae el ticket de cada tipo, y cuántos héroes caben** (§4 del ciclo, `battle.proto` y `Contexto::capacidad` y `duracion` en
  `crates/combate/src/ciclo.rs`):

  | Contexto | Atacante | Defensor | Héroes por bando | Duración máxima |
  |---|---|---|---|---|
  | `campamento_bandidos` | su columna | vacío; solo el `nivel` | 5 | 15 min |
  | `campo_abierto` | su columna | la columna atacada | 5 | 15 min |
  | `caravana` | su columna | sin héroes: la escolta cedida o una escuadra de carreteros; los carros y la `modalidad` (disputa o aguante) | 5 | 15 min |
  | `caravana` (acoso) | los bandidos (una escuadra de milicia) | los héroes de la columna con sus caravanas | 5 | 15 min |
  | `saqueo_pueblo` | un ejército | la guarnición de serie (30 mineros) y quien se una | 5 | 15 min |
  | `avanzada` | un ejército | la guarnición de serie y la de jugadores | **15** | **30 min** |
  | `asedio` | un ejército | la guarnición y quien se una de los que están dentro; edificios y muralla en `SettlementBattleSnapshot` | **15** | **30 min** |

  Las cifras son `BATALLA.capacidad` (`asedio` 15, `resto` 5) y `BATALLA.duracionMinutos` (`asedio` 30, `resto` 15). La avanzada «se juega
  como un asedio» en capacidad y duración (`es_de_asedio`). **Al abrir no se recorta**: si la columna lleva más héroes, todos van al ticket.
  La capacidad solo frena a quien se une. **Conquest usa las mismas**: solo enseña `CapacidadMaxima` del ticket (`PantallasDeMundo.Batalla.cs:159`)
  y no he encontrado en su código ninguna cola de refuerzos. Así que entran todos los del ticket.
- **El reloj** va por eventos, sin tick, a ×1 en producción. El mundo sigue mientras se lucha.

### 2.2 En el cliente

- **Atacar bandidos.** La ficha del campamento manda `atacar { objetivo: campamento }`. Sin servidores de batalla, el motor responde con el
  resultado ya hecho, y el informe (`informeCombate.ts`) se arma con `combate.campamento_destruido` y `combate.ataque_campamento_fallido`.
- **Las batallas de Unity** solo se ven como una ficha (`panelBatalla.ts`) y una maqueta en el mapa. El cliente web no puede entrar en ellas.
- **No hay ninguna vista táctica.** three.js 0.170 en `src/mundo3d/` (cámara, terreno y figuras) se puede reutilizar.
- **El contrato generado ya trae lo necesario:** `Batalla.asignacion_propia` (`battle_pb.ts`) y los mensajes del socket local entre el
  lanzador y su proceso, `MensajeParaProcesoDeBatalla` y `MensajeDeServidorDeBatalla` (`session_pb.ts`), con `@bufbuild/protobuf` 2.16.

### 2.3 Cómo entra hoy un servidor de batalla (comprobado en el código)

- **La cuenta.** Un servidor de batalla es una cuenta marcada `servidor`. Solo se da de alta con `POST /v1/registro` y el código
  `CODIGO_REGISTRO_SERVIDORES` (`crates/acceso`). Su token **solo** abre `CLIENTE_SERVIDOR_BATALLA`, y el de un jugador, `CLIENTE_UNITY`.
- **La sesión.** Por ella llegan los tickets, las incorporaciones y los acuses, y salen la asignación, el inicio, las salidas, el resultado
  y los tokens (contrato 05 §9). **Un mensaje de batalla desde otra sesión se rechaza** con `rol_no_permitido`
  (`crates/servidor/src/sesion.rs:574`). Por eso un navegador no puede entregar un resultado, y por eso se descarta hacerlo todo en el
  navegador.
- **El lanzador** (`crates/lanzador`, ciclo §8.8) abre esa sesión. Reclama todo ticket si tiene un puerto libre, **sin mirar el contexto**,
  con un token al azar por humano. En la instancia pone `LANZADOR_HOST`, el puerto y `protocolo: "udp"`, fijo. Después arranca
  `LANZADOR_PROCESO` con `LANZADOR_ARGUMENTOS` más `--batalla <uuid> --lanzador 127.0.0.1:<p> --puerto <n>`, le habla por un socket TCP local
  con Protobuf delimitado y reenvía al motor lo que el proceso contesta.
  - **Habla con el motor sin cifrar:** el login por HTTP sobre un `TcpStream` y la sesión por `ws://` (`motor.rs:60`), a `LANZADOR_MOTOR`.
  - `LANZADOR_PUERTOS` es una lista de puertos distintos (`lanzador::puertos` quita los repetidos). Cada batalla en curso ocupa uno, y las
    que no tienen puerto esperan en cola.
- **El jugador** recibe en `BATALLA:<uuid>` su `asignacion_propia { instancia { host, puerto, protocolo }, token, expira_en_ms }`. Conquest
  lo lee ahí y se conecta al proceso (`PantallasDeMundo.Batalla.cs:240-251`). **El motor nunca verifica el token.**
- **El resultado** pasa el checklist de §8.5. Si cualquier comprobación falla, se rechaza entero:
  - tiene que llegar de la asignación activa;
  - `porEscuadra` tiene que cubrir **exactamente** las escuadras de la batalla (las incorporadas y las no desplegadas, con ceros);
  - `porHeroe` va a los héroes que siguen dentro;
  - en cada escuadra, `supervivientes + muertos = autorizados`;
  - con `tiempo_agotado` gana el defensor;
  - la duración no puede pasar de la máxima.
- **Plazos** (§6): hay 5 min para asignar, 5 min para empezar y la duración más 5 min para el resultado. Si no llega, la batalla pasa a
  `fallida` sin castigo.
- **El interruptor** es la regla de partida `batallas_en_unity`, que se fija al crear la partida. Con ella, todo `atacar` abre una batalla,
  de cualquier tipo y también entre bots, y la abre también el acoso de bandidos a una columna con caravanas.

### 2.4 A quién se puede atacar: la presencia (punto 3, comprobado)

Víctor tiene razón en lo esencial: **una columna en el mapa solo existe mientras su héroe está en el mundo.**
- Al salir del mundo, el héroe se lleva sus escuadras, su parte del carro y sus víveres (`sale_del_mundo`, `columnas.rs:441`). Si iba solo,
  **la columna deja de existir** y no queda nada que atacar. Si iba en un ejército con más gente, se separa con lo suyo y los demás siguen.
- **`cerrar_sesion`** (cerrar sesión desde el cliente) lo saca **en el acto** (`Presencia_Y_Convocatoria.md` §7).

Las excepciones, concretas:
- **Si se cae la conexión sin cerrar sesión**, el héroe sigue en el mundo **2 min 30 s** (`PRESENCIA.retardoDesconexionMs` = 150 000),
  moviéndose como iba. **Si le persiguen**, la salida se aplaza hasta **5 min** más (`topeAplazamientoMs` = 300 000). En ese tiempo se le
  puede atacar, y sus bloques aguantarán con la IA (§3.8).
- **En plena batalla** la salida espera a que acabe: el héroe sigue dentro y sus bloques también.
- **Las caravanas adjuntas** de una columna que desaparece **vuelven solas a su origen** y se pueden atacar por el camino. Pero una batalla
  de caravana nunca tiene un héroe defensor: la defiende su escolta o los carreteros, con la IA.
- **Plazas, pueblos y avanzadas** siguen ahí aunque su dueño no esté. Los defiende la **guarnición**, con la IA. Un residente desconectado
  dentro de una plaza no defiende en persona («Desconectado no es ausente», `Presencia_Y_Convocatoria.md` §13). Solo se unen al asedio los
  que están dentro y conectados.

Así que **no hay un riesgo de «defensor ausente»**: un humano solo defiende si está presente, y lo que sigue en el mundo sin su dueño lo
defiende la guarnición, que es lo previsto.

### 2.5 La mesa de batalla (`pruebas/campo3d/`, punto 16)

**Qué es.** La mesa (`npm run campo3d`, commit `bcca110`) hace el mismo recorte del lugar que mandaría el motor en el ticket
(`crearTicket`). Con solo ese recorte, genera el campo de batalla (`generarCampo`, según `Campo_De_Batalla_Del_Lugar.md` de Conquest) y lo
pinta a escala de batalla con three.js (`Vista3D.pintar`, en `banco.ts`).

El campo (`Campo`) trae:
- el lado y el área jugable: **600 m** en una batalla pequeña y **1000 m** en una grande, más un anillo de fondo de 700 m;
- las alturas cada 2 m;
- las zonas cada 4 m: llano, colina, bosque claro y cerrado, arena, agua somera y honda, camino y acantilado;
- la lámina de agua, los vados, los árboles y la decoración del suelo;
- **los spawns**: la placa de cada bando, los tres puntos de cada uno y el eje entre los dos.

**El motor ya hace lo mismo.** `lugar.rs` sigue a la mesa («Es lo mismo que hace `recortar` en la mesa del campo de BronzeAgeClient»), con
la misma escala (75 m por u), los mismos lados y el mismo anillo. El ejemplo `cargo run -p nucleo --example ticket_del_lugar` exporta el
recorte del motor en el JSON de la mesa, para cargarlo con «cargar ticket» y comparar.

**`TicketDelLugar` (la mesa) frente a `RecorteDelLugar` (lo que manda el motor en `battle.proto`):**

| | Mesa (`TicketDelLugar`, JSON) | Motor (`BattleMapReference` + `RecorteDelLugar`, protobuf) | Qué hay que hacer |
|---|---|---|---|
| Unidades | u con tres decimales | milésimas enteras | Dividir entre 1000 |
| Hash del mundo, centro y punto | `mapa_id`, `centro` y `punto` en el ticket | `mapa_id` y `centro` en `BattleMapReference`; el punto, en el contexto (`ContextoCampamentoBandidos.punto`…) | Leerlos de su sitio |
| Lado del recorte | `lado_recorte` | `lado` | Lo mismo |
| Alturas | lista de u16 sobre `metros_altura` 1000 | `bytes`, u16 little-endian, 0..65535 = 0..1000 m | Desempaquetar |
| Agua | una cifra por muestra (`'0'`, `'1'`, `'2'`) | `bytes`, 2 bits por muestra | Desempaquetar |
| Clase de terreno | `terreno`, una rejilla por celda | **no va**: «sale de la altura (los umbrales del mundo)» | Calcularla de la altura con los umbrales del generador del mundo (agua 0,375, costa 0,42, colina 0,545, montaña 0,6 y cima 0,685), como hace el ejemplo del motor |
| Bosque y fertilidad | rejillas de 0..255 | `RejillaDelLugar` con `bytes` | Desempaquetar |
| Humedad | no la usa | `humedad` | Ignorarla, como la mesa |
| Ríos y caminos | en u | en milésimas (`anchos` también); `caminos`, vacío en los dos | Dividir entre 1000 |
| Procedencias | `procedencia_atacante` y `procedencia_defensor` | iguales | Lo mismo |
| Tamaño de la batalla | `contexto.solitarios`: persecución pequeña, campal grande | `batalla_grande`: grande con **6 héroes o más** en un bando, o con **5 carros o más** en una caravana sin héroes que la defiendan | **Sacarlo del `lado`**: 26,667 u es la pequeña y 32 u la grande |
| Qué tipos lo traen | campo abierto y caravana | campo abierto, caravana y **campamento de bandidos** (`lugar_de_batalla`). **No** pueblo, avanzada ni asedio. Tampoco si el motor no tiene el paquete de relieve | Pueblo y avanzada: un campo llano y grande, de 1000 m (cliente 0.268.12, Víctor 2026-12-15; antes, el pequeño). Asedio: su `SettlementBattleSnapshot` (§3.10), también en el llano grande |

En resumen: la estructura coincide. Basta con un **lector del ticket real**, `recorteDelTicket(BattleTicket) → Recorte`, que haga lo mismo
que el `leerTicket` de la mesa pero desde el protobuf. Todo lo que hay de `generarCampo` en adelante se usa tal cual.

---

## 3. La batalla: lo que manda el jugador y las reglas por debajo

El jugador ve un campo, sus escuadras como bloques formados y las del enemigo, y las manda. Por debajo, el servidor de batallas calcula el
contacto, el daño y la moral con estas reglas. No hay colliders ni soldados sueltos.

Todas las cifras son un **primer borrador** que se ajusta jugando (§5). Las reglas corren **solo** en el servidor de batallas, que es el
único que decide. Usan números de coma flotante, en metros y segundos, y un azar con semilla (sacada del `battle_id`) para poder repetir una
batalla en las pruebas. El cliente solo pinta.

### 3.1 El campo

- **El campo de la mesa** (§2.5), generado con el recorte del ticket: un cuadrado jugable de **600 m** (batalla pequeña) o **1000 m**
  (grande), con su relieve, sus ríos y su vegetación.
  - Pueblos y avanzadas no traen recorte: se usa un campo llano y pequeño, hecho con el mismo generador a partir de un recorte sin
    relieve ni agua.
  - Si falta el paquete de relieve, se hace lo mismo.
  - El asedio usa su plaza (§3.10).
- **Despliegue en los spawns de la mesa:** cada bando despliega alrededor de su placa (radio de 25 m) y mira hacia el eje.
  - Los spawns de la mesa están a 275 m del centro (450 en la grande). Andando a 1,5 m/s, eso son 6 minutos hasta el contacto, demasiado
    para una batalla de 10. Por eso el servidor llama a `generarCampo` con sus propios `PARAMETROS`: **100 m en la pequeña y 150 en la
    grande**. Son cifras de la mesa, no código nuevo, y el generador ya sabe acortar hasta 100 m si el terreno lo pide.
  - En la fase 0 hay 15 s de preparación, el despliegue es automático (en línea delante de la placa, en el orden del ticket) y solo se
    cambia la formación.
  - Desde la fase 1, cada humano coloca sus bloques en un rectángulo de 200 m de lado a lado y 100 de fondo, centrado en su placa y de cara al enemigo (hasta el 2026-12-20, 120 × 60 m), durante 60 s (hasta el 2026-12-12, un radio de 60 m; Víctor pidió el rectángulo al jugarlo), o hasta que todos los de su
    bando digan «listo».
- **El borde:** un bloque sale de la batalla al cruzar el borde del área jugable. El que huye va hacia el borde que tiene detrás de su
  placa.
- **El terreno se ve, pero no cuenta** en la primera versión. Las reglas de §3.2-§3.6 usan del campo solo el tamaño, los spawns y el eje.
  El relieve, el bosque y el agua no frenan ni dan bonus.
  - **Por qué:** es lo más simple, y así el servidor no tiene que generar el mismo campo que el cliente número a número. El servidor genera
    su campo una vez, para los spawns, y **se los manda al cliente** en el mensaje `campo`; el cliente genera el suyo para pintarlo. Si los
    dos difieren en algún decimal, no importa: lo que cuenta es lo del servidor. El ruido de la mesa es un hash entero (`ruido.ts`), así que
    el mismo recorte da el mismo campo en el mismo motor de JavaScript. Pero no hace falta garantizarlo entre el navegador y Node.
  - **Lo que se ve raro:** un bloque puede cruzar un río fuera del vado o subir un acantilado. Lo atenúa que el motor nunca pone el centro
    pegado a un río sin vado y que el campo abierto es siempre terrestre.
  - **Si al jugarlo molesta** (se decide en la fase 1): se añade solo que **el agua honda y el acantilado no se pisan**. El servidor manda en
    `campo` su rejilla de «no se pisa» (las zonas de 4 m de su propio campo: unos 22 KB en la pequeña, una vez). Un bloque que llega a esa
    zona se para, y el cliente usa esa misma rejilla para enseñar por dónde se puede ir. Tampoco hace falta generar lo mismo en los dos
    lados. La altura y el bosque se quedan sin efecto: eso es de Conquest.
  - **Hecho, con camino (cliente 0.268.5, Víctor 2026-12-14: «es la base para todo lo demás»):** la rejilla de 1 m del servidor marca lo que
    no se pisa: agua honda, acantilado, y las casas, la cerca y las empalizadas de un pueblo (cliente 0.268.7, Víctor 2026-12-14: la cerca y
    las empalizadas «no dejar pasar», solo se entra por sus entradas; en 0.268.5 frenaban al 35 %). Bloques y carros buscan camino con A* (`servidor-batalla/camino.ts`, 8 direcciones, sin
    cortar esquinas de lo que no se pisa) y lo alisan; se busca solo al cambiar de destino, y en línea recta sin nada en medio no se busca.
    Así rodean las casas y el agua honda (ya no se paran en la orilla) y entran en un pueblo por sus entradas. La ruta que enseña el
    navegador lleva los puntos del rodeo. Con celdas de 1 m todo hueco del trazado de 3 m o más queda abierto (con las de 4, una puerta de
    6,8 m podía caer en una celda o en ninguna). Esquiva el centro del bloque (su ancla); por un paso más estrecho que su frente la escuadra
    no cambia de columnas: pasan sus hombres, uno a uno (§3.2). A un destino que se mueve (un enemigo) se le rebusca el camino al alejarse 8 m
    o la décima parte de lo que falta. Además de la rejilla, el servidor tiene **los sólidos con su forma real** (`servidor-batalla/solidos.ts`):
    las casas y la extracción como cajas giradas, la cerca y las empalizadas como tramos, y el
    agua honda y el acantilado de la rejilla de zonas, con un índice por cubos de 8 m; son lo que no atraviesa ningún hombre.
    Coste: 15 contra 15 (900 hombres) peleando en la aldea de trigo de nivel 1, 1,9 ms por paso de media (p95 ~4,5 ms); antes de los
    hombres, 1,0 ms.
- **Duración máxima:** la del ticket menos un margen: 10 min normalmente y 25 en un asedio o una avanzada. Si se acaba el tiempo, gana el
  defensor (`tiempo_agotado`).
- **Sin pausa:** el mundo es compartido.

### 3.2 El bloque

Cada escuadra es **un bloque**: un rectángulo con centro, rumbo, columnas × filas y sus soldados.

- **Formaciones** (las familias del motor; cada escuadra solo puede tomar las de su `formaciones_permitidas`):

  | Formación | Filas | Separación (lateral × entre filas) | Efecto |
  |---|---|---|---|
  | reposo | 3 (el tier 1, 4) | por el tier: 2,2 / 1,8 / 1,5 / 1,25 / 1,1 m (0.271.74) | sin brace ni habilidades (0.271.73) |
  | línea | 3 | 1,05 × 1,05 m | la de referencia |
  | muro de escudos | 2 (0.271.71) | 0,65 × 0,65 m | bloqueo frontal ×1,5; velocidad ×0,6; pega ×0,75; flancos y espalda ×1,5; ¡Empujad! (0.271.72) |
  | cuña | en punta: filas de 1, 2, 3… (0.271.35) | 1,1 × 1,1 m | solo caballería y carros (0.271.72); carga ×1,3; la caballería se mete ×1,5; parada, flancos ×1,25 |
  | compacta | 3 | 1,0 × 1,0 m | la de la caballería, sin efectos |
  | cuadro | 6 | 1,0 × 1,0 m | solo la falange; ver «La falange» en §3.5 |
  | dispersa | 4 | 2,0 × 2,0 m | acierto a distancia recibido ×0,5; cuerpo a cuerpo ×0,7 |

  **Qué toma cada tropa** lo dice el motor desde el 2026-12-26 (`formaciones` de `TROPAS_RECLUTABLES`, Heroe_Y_Tropa §10.4, con lo que decidió Víctor
  el 2026-12-21): el ticket trae ya solo las suyas (`formaciones_permitidas`) y en cuál empieza. La tabla visual de todas está en la rama
  `claude/capturas-figuras`, `capturas/tabla-formaciones/`.

  **El reposo** (0.271.73–74) muestra el entrenamiento: su cohesión va por el tier (`REPOSO_POR_TIER`), con la separación y el desorden bajando
  del 1 (en turba) al 5 (alineados, casi como en línea). En reposo no hay brace ni habilidades: ni jabalinas ni «Al choque».

  **Al girar** (0.271.70, `reasignar` en `reglas.ts`): un giro de más de 20° (`REGLAS.pivote`) no lo hace el bloque entero sobre su centro.
  La escuadra encara ya el rumbo nuevo y cada hombre va por su cuenta a su nuevo puesto, repartidos para no cruzarse: los más adelantados a la
  1.ª fila y en cada fila de izquierda a derecha. Igual al llegar al final de un trazo. El que huye, se retira, se desengancha o va lanzado a la
  carga gira andando, como antes.

  **¡Empujad!** (0.271.72, botón y tecla P; `REGLAS.empuje`): solo en muro de escudos y contra la infantería trabada de frente con su 1.ª
  fila (la caballería no se deja). Echa atrás a esos hombres y a sus vecinos a 1,2 m (1 m los tier 1–3, 2 m los 4–5), que quedan
  desequilibrados 1,5 / 2,5 s: no pegan, no bloquean y reciben ×1,5. El muro da ese paso adelante, formado, y golpea a la vez; la tropa
  empujada lo da atrás entera, con su bandera, y nadie se mete en el muro ni lo atraviesa (0.271.189, `docs/Batallas_Por_Individuos.md` §6.1). Espera 25 / 15 s; se ve
  en el botón y en la ficha. La IA empuja en cuanto puede.

  Las separaciones son las de Conquest (sus `*_Line`, `_ShieldWall`, `_Testudo`, `_Wedge` y `_Dispersed.asset`; Víctor, 2026-12-15).
  Al perder hombres, el bloque mantiene el frente y pierde filas. Las montadas (velocidad ≥ 60) forman, como poco, a 1,7 × 1,7 m; los
  **carros de guerra** (`carros_guerra`; Víctor, 2026-12-20, cliente 0.271.31; más separados en 0.271.32), con el sitio de un carro con sus dos
  caballos (unos 3 × 2 m), a **3,5 × 4,5 m** como poco, aunque su velocidad sea la de la infantería. Van a **84** (`VELOCIDAD_CARRO`, la de la
  caballería ligera; 0.271.33), no a los 30 del catálogo. En **cuña** forman en punta entera (filas de 1, 2, 3…; 6 carros, 1-2-3), como
  todas desde 0.271.35. **Tiran** flechas con el arco compuesto (alcance 55 m, acierto 60, 24
  disparos: los de `arqueros_compuesto`; el motor no les da tiro, lo añade `combateDe` en `src/batalla/tirosDeTropa.ts`), parados como las
  demás de tiro, y con Alt+clic derecho van al cuerpo a cuerpo (o con el modo **Al choque**, tecla B, que se queda puesto: no tiran y
  atacar es cargar; también los jinetes escitas, 0.271.34); y **cargan y cuentan como caballería** en la carga y las bonificaciones
  (§3.4), sin el cuerpo a cuerpo mínimo de las de tiro.
- **Sus hombres** (docs/Batallas_Por_Individuos.md, fase 1). El bloque es la formación: su ancla (centro, rumbo y columnas) con sus sitios,
  los de `sitiosDe` (`src/batalla/soldados.ts`, los mismos que pinta el navegador). Cada hombre existe en el servidor
  (`servidor-batalla/hombres.ts`): el hombre `i` persigue el sitio `i`; si no lo ve en línea despejada (con su radio, 0,3 m a pie, 0,8 a
  caballo, velocidad ≥ 60, y 1,2 el carro de guerra), va al punto más adelantado que vea del rastro del ancla (sus últimos 40 m); se aparta de los suyos y de los
  aliados y nunca entra en un sólido (§3.1). Corre hasta ×1,25 la velocidad de su escuadra; con ella quieta, a 1,4 m/s. Se crean
  en sus sitios en el primer paso del bloque, y en la desbandada y la retirada siguen al ancla igual.
- **El ancla espera a sus hombres:** con un rezago (el percentil 95 de lo que les falta hasta adonde van: su sitio o, si no lo ven, el rastro del ancla) de más de 2 m, frena: su velocidad
  por `1 − (rezago − 2) / 3`, hasta un cuarto, sin pararse del todo.
- **Al cambiar de formación** cambian los sitios; cada hombre conserva su número y anda al nuevo.
- **Velocidad** en m/s: andando, `velocidad / 20` (la del catálogo: 1,5 la infantería de 30); corriendo, ×2,2. Gira a 30° por segundo (45° la
  caballería). Va en línea recta.
- **Aliados:** se estorban (docs/Batallas_Por_Individuos.md §2).
- **Cambiar de formación** tarda 3 s, y mientras dura el bloque recibe un 25 % más de daño.

### 3.3 Contacto: todo con geometría

- **Hay contacto** cuando el borde de un bloque está a 1 m o menos del de un enemigo. El que se mueve se para y los dos quedan **trabados**.
- **El lado** se mide con el ángulo desde el frente del bloque tocado: hasta 45°, **frente**; de 45° a 135°, **flanco**; más, **retaguardia**.
- **Cuántos luchan:** `combatientes = min(soldados, ⌊ancho del contacto / separación⌋)`. Lucha la primera fila. En el catálogo todas las
  tropas de cuerpo a cuerpo tienen `alcance` 2, así que no hay datos para dar segunda fila a las lanzas, y no se inventan. Flanquear rinde
  al entrar, hasta que el bloque tocado se gira, y toda la pelea si ya pelea con otro (Víctor, 2026-12-26, `docs/Batallas_Por_Individuos.md` §6.1).
- **Salir del contacto:** un bloque trabado que se mueve se desengancha, pero los 3 primeros segundos recibe golpes por la retaguardia. Al salir no atraviesa al enemigo: el bloque no avanza un paso si con él su rectángulo entra, o se mete más, en el de un enemigo en campo (alejarse sí puede); si el enemigo le tapa el camino, se queda parado ante él y pelean; el que se ha desbandado no se para (si no, queda encajado entre dos enemigos y ninguno se mueve).
- **Por el rectángulo del ancla**, no por sus hombres: el contacto, el lado y el daño (hasta la fase 2 de docs/Batallas_Por_Individuos.md).
  Las bajas sí caen en hombres concretos: en el cuerpo a cuerpo, el de la primera fila más cercano al que más daño hizo; en el tiro, uno al
  azar (con semilla). Su sitio lo ocupa el último hombre, que va andando a él.
- **Banderas, suministros y carros** cuentan los hombres que están dentro de su círculo, no el centro del bloque.

### 3.4 Daño cuerpo a cuerpo

En cada paso de 250 ms, cada bloque trabado hace daño a cada enemigo con el que está en contacto:

```
golpes      = combatientes × 0,25 s / cadencia
vida        = 2 × la del catálogo, de toda tropa y solo en estas batallas (Víctor, 2026-12-26, `combateDe`)
dañoGolpe   = Σ tipo  max(0,05·d, d − max(0, defensa_B − penetración_A)) × (1 − min(alivio_B, 75 %))     // la fórmula de Conquest
daño        = golpes × dañoGolpe × acierto(0,6)
            × lado        (frente 1 · flanco 1,5 · retaguardia 2)
            × bloqueo     (solo de frente: 1 − bloqueo_B / (bloqueo_B + 500))
            × carga       (1 + bonusCarga, los 3 s siguientes al impacto)
            × nivel       (1 + 0,03 × nivel_A)
            × moral       (vacilante 0,85)
            × día         (1 ± varianzaCombate, una tirada por bloque al empezar)
            × brace       (1,15 si A está afianzada)
            × contraCarga (2 si A está afianzada y B es caballería que le carga de frente)
            × lanza       (1,5 si A es de lanza y B, caballería)
            × jinete      (1,25 si A es caballería y B, de tiro)
            × cuñaParada  (1,25 si B está en cuña, sin carga, y A le pega por el flanco)
bajas_B     = ⌊(daño acumulado en B) / vida_B⌋
```

- **Las cifras** (vida, daño, penetración, defensa, alivio, bloqueo, cadencia y alcance) salen de `TROPAS_RECLUTABLES.combate`, en los
  datos de juego del motor (`/v1/datos/<versión>`).
- **Carga:** cuenta si el bloque corrió 15 m o más en los 4 s anteriores al contacto. `bonusCarga` es 1,0 en la caballería y 0,3 en la
  infantería. Frenar una carga con las lanzas: ver «Afianzarse», abajo.
- **La carga de la caballería es un impacto** (Víctor, 2026-12-20, cliente 0.271.35; también los carros). Al cargar:
  - **Golpe de impacto:** cada jinete que llega corriendo da un golpe más, entero y con el bonus de la carga, al alcanzar a su primer enemigo
    (uno por jinete y carga).
  - **Se mete en el enemigo:** el ancla sigue recta a la carrera aunque esté trabada, `PENETRA` metros contados desde que toca (más su
    alcance y su radio, que se van en llegar al cuerpo; 0.271.37) (carros 6; pesada —compañeros, tesalia, noble persa, asiria— 4,5; ligera
    —exploradores, jinetes asirios y escitas, pródromos— 3); en cuña, ×1,5; frena en los últimos 2 m. Mientras le dura la carga, sus
    jinetes **arrollan**: apartan a los enemigos que pillan (pesan 10 contra 1 al separarse los que se pisan), y el golpe de impacto
    **despide** a su enemigo 2,5 m y a los suyos que tiene al lado (a 1,3 m o menos) 1,5 m, hacia donde va el jinete y hacia fuera, hasta 4 m
    cada uno; los despedidos se quedan donde caen 1,75 s antes de volver a su sitio (`Hombre.aturdido`), y el cliente los pinta
    despedidos deprisa y ladeados (`BloqueVisto.derribados`; 0.271.38): la línea queda abollada. Pega por el lado por el que entró, aunque la
    atraviese (0.271.189, `docs/Batallas_Por_Individuos.md` §6.1).
  - **Se reparten a pegar:** trabada, cada jinete (no solo los de la primera fila) se acerca al enemigo más cercano, como mucho 4 m.
  - **Rebota** contra lanzas afianzadas o un muro de escudos de frente: ni se mete ni da golpe de impacto, y recibe el castigo de siempre.
  - **Categorías** (0.271.48, `CATEGORIA` en protocolo.ts, `REGLAS.categorias`): ligera (exploradores, jinetes asirios, pródromos, jinetes
    escitas), media (caballería asiria, tesalia), pesada (noble persa, compañeros) y carros. Por categoría (ligera / media / pesada / carros):
    velocidad ×1,1 / 1 / 0,9 / 1; golpe de impacto ×0,6 / 1 / 1,5 / 1,5; se mete 2 / 3,5 / 5 / 6 m; despide 1,5 / 2,5 / 3 / 3 m; quita 5 / 10 /
    15 / 15 de moral. **El choque se paga:** de frente, cada arrollado devuelve al jinete un golpe ×1 / 0,5 / 0,25 / 0,5; por el flanco o la
    espalda, nada. Contra lanzas afianzadas o muro, la ligera recibe el doble; y pega ×1,5 a los que huyen y a los de tiro.
  - **Formaciones de la caballería** (0.271.49): solo dispersa, compacta y cuña (las demás no se pueden ordenar; la
    que traiga, a compacta). Por tier (`POR_TIER`; 2 / 3 / 4 / 5): separación entre jinetes ×1,25 / 1,1 / 1 / 0,9 (sin bajar de 1,6 m) y bonus
    de la carga en cuña ×1,2 / 1,3 / 1,4 / 1,5 (la infantería, ×1,3). Compacta, la carga normal; dispersa, la carga normal y la mitad de las flechas.
  - **La cuña parada** (trabada y ya sin carga) recibe ×1,25 por los flancos.
  - **Retirarse y recargar** (0.271.36; botón, tecla Y, solo caballería y carros): sale del choque pagando 1 s de desenganche (no 3), se
    aleja 35 m del enemigo a la carrera y vuelve a cargarle (`REGLAS.vuelta`). El modo **Cargar y volver** (tecla M) lo hace solo al acabar
    cada carga, mientras ataca.
- **Afianzarse (brace)** (Víctor, 2026-12-20; revisado el mismo día, cliente 0.271.26: **no es una orden, es un estado**): de las tropas de
  lanza (`milicia_lanceros`, `lanceros_mimbre`, `lanceros_pesados`, `hoplitas_ciudadanos`, `falangitas`). Se gana sola cuando la escuadra
  está parada (orden «quieto», sin cola), en **Línea** o en **Muro de escudos** (si la tropa lo tiene), sin estar cambiando de formación, y
  con **todos sus hombres en su sitio** (a 0,3 m o menos del hueco que les toca en la formación). Se pierde al recibir una orden de mover,
  atacar o retirada, al cambiar de formación o al desbandarse; peleando la conserva y nadie sale de la línea (con la orden de atacar la rompe y
  entra entera, como las demás: Víctor, 2026-12-26, `docs/Batallas_Por_Individuos.md` §6.1). Se
  ve en la carta (un escudo) y en la ficha («Afianzados»); ya no hay tecla B ni botón en el riel. Mientras dura: **+15 %** de daño en sus golpes; cada hombre pega hasta a **3 enemigos distintos** a su alcance a la vez, con el daño entero a
  cada uno; la **2.ª fila pega por encima de la 1.ª** (su alcance crece lo que separa una fila de la siguiente); y solo pegan **hacia delante**,
  a ±30° del rumbo. Contra la **caballería que le carga de frente**: esta pierde el bonus de la carga contra ella (la moral de la carga sí la
  quita) y recibe **el doble** del daño de la escuadra afianzada mientras le dura la carga (3 s). Las de la IA también se afianzan solas al pararse así.
- **Bonificaciones del cuerpo a cuerpo**, con o sin brace: las tropas de lanza **+50 %** contra la caballería, y la caballería **+25 %**
  contra las de tiro. Cifras en `REGLAS.brace` y `REGLAS.bonos`.
- **Escala:** 25 milicianos contra 25, en línea y de frente, causan unas 0,29 bajas por segundo. Un choque de igual a igual dura uno o dos
  minutos y lo decide la moral: hay tiempo para mandar un segundo bloque al flanco.

### 3.5 A distancia, y las tropas de tiro en cuerpo a cuerpo

Sin proyectiles. Un bloque con `municion` que no está trabado y tiene un enemigo a su `alcance` dispara al objetivo ordenado, o al más
cercano:

```
disparos  = soldados × 0,25 s / recarga         // gastan munición; en andanadas de toda la escuadra, cada uno con 0–0,6 s de retraso
aciertos  = disparos × precisión/100 × distancia (1 hasta la mitad del alcance, 0,5 en el máximo) × formación del objetivo
daño      = aciertos × dañoGolpe × lado × bloqueo (solo de frente) × nivel × día
```

**El ritmo de tiro** (0.271.51, Víctor, 2026-12-20: tiraban demasiado rápido): `recarga` (`tirosDeTropa.ts`) es la del servidor de
batallas, no la `cadencia` del catálogo (que se queda para el cuerpo a cuerpo): arco 5 s (arqueros, compuesto, escitas, jinetes escitas,
carros), honda 4 s (honderos, rodios), inmortales 3,8 s (0.271.52: 1 s menos que en 0.271.51, que hacían poco daño); las jabalinas, la del catálogo. Y **en andanadas**: toda la escuadra tira una
vez por recarga, cada hombre con su retraso fijo de 0 a 0,6 s. 20 arqueros a 30 m de 30 hacheros ligeros: 14 bajas el primer minuto; sus 24 flechas, 120 s.

**Los escudos contra proyectiles** (0.271.54, Víctor, 2026-12-20; `ESCUDOS` y `escudoDe` en `tirosDeTropa.ts`, `escudoContraTiro` en
`reglas.ts`): en vez del bloqueo del catálogo (que sigue para el cuerpo a cuerpo), el escudo de la figura de cada tropa para una parte de lo que
le llega de frente: rodela 15 %, pelta 20 %, mimbre 25 %, redondo 35 %, grande (aspis, el de ocho) 45 %, torre 55 %; sin escudo, nada. Por el
flanco y la espalda, nada. Las flechas de lejos (más del 60 % de su alcance, 0.271.55) caen por alto y pasan por encima: la mitad; las de más cerca van tensas y el escudo las para enteras. En muro de escudos, ×1,5 hasta el 80 %.

**La falange** (0.271.63, Víctor, 2026-12-20): los falangitas solo forman en dispersa, línea (3 filas de fondo) y cuadro (6 filas, F8). En
línea y en cuadro se afianzan como las demás de lanza (el brace). El del cuadro es un brace mejorado (`REGLAS.braceCuadro`, 0.271.65): +25 % de
daño, hasta 3 enemigos por hombre, ×3 a la caballería que le carga de frente (que rebota sin entrar) y la infantería que le carga de frente
pierde su bonus; el cuadro forma 6 filas de fondo (0.271.67) y, afianzado, pegan sus 4 primeras por encima de la primera (0.271.66), y en línea, la 1.ª y la 2.ª. Su precio, afianzado o no: ×0,8 de velocidad y ×1,5 recibido por flancos y espalda.

**Las jabalinas** (0.271.56, Víctor, 2026-12-20; `REGLAS.jabalina`): todas como habilidad (escaramuzadores, peltastas e ificrates 3
lanzamientos, agrianos 4). Atraviesan el escudo: contra ellas para la mitad de su cifra. Cada andanada que llega de frente rompe el escudo
un 10 % más, hasta el 50 %, para toda la batalla y contra todo, también el bloqueo del cuerpo a cuerpo (0.271.57, Víctor eligió esto en vez
de trabarlo 10 s). Quita 5 de moral de una vez por andanada, y otros 5 si al blanco le cargan en los 5 s siguientes. Contra la caballería,
×1,25.

**Las tropas de tiro no luchan cuerpo a cuerpo (decisión 12, comprobado).**
- El catálogo del motor tiene **un solo** bloque de daño por tropa. En las de distancia (honderos, escaramuzadores, arqueros y arqueros con
  arco compuesto) es el del proyectil: los honderos, por ejemplo, 126 contundente, `alcance` 30, `precision` 30 y `municion` 30.
- **No hay ningún campo de cuerpo a cuerpo para ellas**, ni en el motor ni en Conquest:
  - Conquest pone las cifras del motor de una tropa de distancia en su módulo de tiro, y «su cuerpo a cuerpo queda el de su base»
    (`Tropas_Del_Motor.md`);
  - su base es la de los arqueros de leva (`arc01`, `TropasDelMotor.cs:91-107`), y esa base **no tiene módulo de cuerpo a cuerpo**:
    `meleeData: {fileID: 0}` en `Levy Archers.asset`, igual que en las tropas importadas `honderos.asset` y `arqueros.asset`.
- Así que no hay nada que inventar. Trabado, un bloque de tiro **no hace daño**: recibe golpes y pierde moral. Hay que sacarlo antes del
  contacto, como en un Total War. Queda descartado el 30 % que se proponía antes.
- **Revisado (Víctor, 2026-12-14, cliente 0.268.2): cuerpo a cuerpo mínimo.** Trabado, un bloque de tiro golpea con el daño de su proyectil
  por `REGLAS.cuerpoDeTiro` = 0,1, con su cadencia y las mismas cuentas que el cuerpo a cuerpo. Sale de las cifras del catálogo: la tropa de
  tiro más fuerte (arqueros escitas, 348 cada 2 s) da así 17 por hombre y segundo, la mitad que la de cuerpo a cuerpo más floja (granjeros y
  mineros, 58 cada 1,6 s: 36); unos arqueros dan 10 y unos honderos 7. Siguen sin ganar a nadie trabados: sacarlos antes del contacto sigue
  siendo lo suyo.
- **Las jabalinas, una habilidad (Víctor, 2026-12-20, cliente 0.271.21).** Las tropas de `LANZAMIENTOS` (`src/batalla/tirosDeTropa.ts`; hoy
  solo `escaramuzadores_jabalina`, con 3) no tiran solas. La habilidad «Lanzar jabalinas» (su botón, tecla L, orden `{ jabalinas: true }`;
  la IA la usa sola en cuanto tiene a uno a tiro) hace que en el paso siguiente **cada hombre lance una** al objetivo que tenga a tiro (el
  mandado o, a voluntad, el más cercano), con el daño y la precisión del catálogo. Gasta un lanzamiento y no se puede volver a lanzar hasta
  que caen todas las que vuelan. Su munición son esos lanzamientos (`datosDe` la pone en `municion`); sin ellos pelean cuerpo a cuerpo como
  cualquier tropa de tiro, y el suministro las repone como a las demás (confirmado por Víctor). En el cliente, cada hombre suelta la de la mano
  mientras vuela la suya, y el haz de la espalda tiene las que le quedan sin contar la de la mano. Peltastas, peltastas de Ifícrates y agrianos
  siguen tirando como hoy hasta que Víctor diga cuántos lanzamientos les da.

### 3.6 Moral y desbandada

Cada bloque tiene una moral de 0 a 100, que empieza en la `moral` del ticket (hoy 100). La **disciplina** escala las pérdidas:
`× (1,2 − 0,1 × tier)`, con el `tier` del catálogo.

| Causa | Efecto |
|---|---|
| Bajas | −150 × (bajas del paso / soldados al empezar) |
| Trabado por el flanco o por la retaguardia (hasta que se gira, §3.3) | −2 o −4 por segundo, entero si le pegan por ahí tantos como un tercio de sus hombres; con menos, en proporción |
| Recibir una carga | −10 al impacto |
| Un aliado entra en desbandada a 40 m o menos | −5, una vez por aliado |
| El héroe propio a 30 m o menos | +1 por segundo, hasta su moral inicial |
| El bloque del héroe entra en desbandada | −10 a todos los suyos |
| Sin enemigos a 30 m o menos | +1 por segundo, hasta el 70 % de la inicial |

- **Estados:** **firme** con 50 o más; **vacilante** entre 25 y 50 (daño ×0,85); **en desbandada** por debajo de 25. En desbandada, el bloque
  huye hacia su borde, no obedece y no devuelve golpes.
- **Rehacerse:** +2 por segundo sin enemigos a 30 m o menos. A los 40 vuelve a obedecer. Solo **una vez** por batalla.
- **Salir del campo:** un bloque que llega a su borde (huyendo o con la orden de retirada) sale. Sus supervivientes cuentan como vivos.

### 3.7 El héroe (decisión 7)

El héroe **va con su primera escuadra**, como el general de un Total War. Da el aura de moral de §3.6. Si su bloque se desbanda, los demás
pierden moral. Al acabar, `derrotado` es que su bando pierde. Si la columna no tiene soldados vivos, el héroe entra como un bloque mínimo
sin fuerza que solo puede retirarse.

### 3.8 Quién manda cada bloque

- **Se eligen** con un clic en el bloque o en su carta; con Mayús se suma y con Ctrl (⌘ en Mac) se suma o se quita sin tocar los
  demás (cliente 0.267.8). Las órdenes van a todos los elegidos.
- **Mover varias a la vez guardando la forma** (cliente 0.268.1): un clic derecho en el suelo con varias elegidas manda a cada una a su
  punto desplazado respecto al centro del grupo (antes iban en una fila delante del punto). El reparto lo hace el servidor, que recibe una
  sola orden con todos los bloques y un punto; el navegador repite la misma cuenta (`src/batalla/trazo.ts`, común a los dos) para
  pintar las huellas y guardar el destino de «Espacio».
- **Trazar la línea** (cliente 0.268.1, el gesto de Total War): arrastrar con el botón derecho (más de 12 px; menos es un clic) pinta
  una huella en el suelo por escuadra elegida, con una raya hacia donde mira. La longitud del trazo es el frente y miran a la izquierda de
  quien lo traza (perpendicular al trazo). Al soltar va una sola orden `mover { x, y, rumbo, frente }`, con el centro del trazo en
  `x, y`. Cada escuadra toma una parte del frente, en el orden de izquierda a derecha que ya lleva, y de esa parte salen sus hombres de
  frente, recortados a lo que admite su tropa (de la raíz cuadrada de sus hombres a la mitad: dos filas como mínimo). Con cuerpo a cuerpo y
  tiro elegidos a la vez (formación de ejército), el cuerpo a cuerpo va en la fila de delante, con su borde en la línea, y los tiradores en
  otra detrás, del mismo frente. En la preparación, `mover` despliega con el mismo reparto; si algún sitio se sale de la zona de
  despliegue, el grupo entero se corre lo justo para entrar (`meterEnZona`, Víctor 2026-12-14: así no se pisan); si no cabe de fondo o de
  ancho, lo que se salga no se coloca. En combate, un trazo que cambia los hombres de frente cuesta como cambiar de formación (§3.2: 3 s
  recibiendo más daño); con el mismo frente, nada. El doble clic derecho y la C (a la carrera) valen también con el trazo. Una
  escuadra que llega a su sitio se gira de golpe al rumbo del trazo.
- **Cada humano manda los bloques de sus escuadras** (las de su `heroe_id`) y ve los de todos.
- **Un mercenario de Séquito** (`comandante_id`) lo manda su comandante si está en la batalla. Si no, la IA.
- **Ceder el mando a un aliado** (Víctor 2026-12-16, cliente 0.271.0). Quien manda una escuadra por ser suya (o la de un mercenario de su Séquito)
  puede cederla, en la preparación o en combate, a otro humano de **su bando** que esté conectado (quién va en cada bando lo decide el motor; ni a
  un bot ni a la IA). La escuadra sigue siendo de su dueño: sus bajas, abatidos y experiencia, y si el dueño sale de la batalla, sale con él. El
  aliado le da todas las órdenes **menos la retirada** (`solo_el_dueno`), y no puede volver a cederla, pero sí **devolverla** (botón «Devolver» del
  riel, en el sitio de «Ceder», con las elegidas todas prestadas). El dueño la **recupera** cuando quiera, y si el aliado se desconecta vuelve sola al
  dueño al momento. Al aliado le llega sin preguntar, con un aviso. En el servidor, `Bloque.cedidaPor`
  guarda al dueño y `mando` pasa al aliado (`ceder`, `recuperar` y `devolverCedidos` de `reglas.ts`); a los dos les llega su `campo` otra vez
  con sus `tuyos` nuevos. En el cliente, el botón «Ceder» del riel (con las elegidas todas tuyas y algún aliado conectado) abre un botón por aliado;
  la carta de la que cediste sigue con las tuyas, apagada y con el nombre del aliado, y un clic la recupera; las que te ceden van juntas bajo «De dueño». La bandera de todo lo que mandas es amarilla, también la de tus mercenarios y la de las prestadas; el
  modelo sigue con el color de quien es (verde, mercenario o prestada; azul, la que cediste).
  Pruebas: `pruebas/batallaCeder.test.ts` y `batallaHud.test.ts`.
- **Los héroes bot y las escuadras sin héroe** (guarniciones, escoltas, carreteros y bandidos) los maneja la IA de su bando.
- **Entran todos los héroes del ticket** (decisión 9). La capacidad del motor (5, o 15 en un asedio o una avanzada) ya frena a quien se une
  después.
- **Un humano que no está** (aún no ha entrado o se le cayó la conexión): sus bloques **mantienen la posición**, devuelven los golpes y
  disparan al enemigo más cercano a su alcance. Puede entrar o volver con su token mientras dure la batalla. No se manda `salida`.
- **Si no entra ningún humano** de los que hay en el ticket, se espera **60 s** y la batalla empieza en tiempo real con la IA, para que
  puedan entrar a mitad (decisión 2).
- **La IA** (0.268.4, fase 1: «lo más básico, que se mueva»; `servidor-batalla/ia.ts`). No hay niebla: ve todo. Cada 2 s de juego reparte tareas a
  las escuadras de cada bando que no manda un humano (las de un humano no las toca nunca, ni si no está) y cada una las cumple con las órdenes y los
  modos de siempre; no hay reglas de combate propias. Las cifras (`IA` en `ia.ts`) están por ajustar jugando.
  - **El plan del bando.** Con **banderas**: cada bando deja una escuadra de cuerpo a cuerpo en Guardia en cada bandera suya (la más cercana a ella; el
    atacante, que solo tiene la base, deja siempre al menos una libre para atacar). El atacante va a por la bandera del defensor sin tomar y sin
    bloquear más cercana, y a por la base en cuanto se desbloquea. La reserva del defensor acude a la bandera que le toman o ha perdido, y si no hay
    ninguna, espera y reacciona a 40 m; contra **rebeldes** (ocupación), sale a por los que quedan, y cuando a los rebeldes solo les quedan
    tiradores, salen también los de la Guardia, para acabar aniquilándolos (cliente 0.268.8, Víctor 2026-12-14). Con **carros** (caravana y saqueo): quien tiene carros escolta el más cercano, en Guardia y atacando a quien lo
    toma; quien no los tiene, o los asalta, va a por los carros del otro. La IA no mueve carros: los de un bando sin humanos los lleva solo el motor
    (§3.10.1). En **campo abierto** y en lo que quede sin tarea, a por el enemigo más cercano.
  - **Cuerpo a cuerpo:** va delante de sus tiradores; ataca andando y, a menos de 40 m del enemigo, corriendo (carga); acude a quien ataca a sus tiradores
    (hasta 60 m), salvo si guarda un puesto. Trabada, sigue peleando.
  - **Tiradores:** no cargan. Con Escaramuza, tiran al enemigo más cercano a su alcance que no esté trabado con los suyos (si todos lo están, al más
    cercano igualmente) y, sin blanco, se colocan detrás del cuerpo a cuerpo aliado más cercano, mirando hacia el enemigo. Sin cuerpo a cuerpo al que seguir,
    van hacia el enemigo y se paran a su alcance. Donde hay puertas, cada escuadra sigue a una distinta mientras haya, y ni en una puerta abierta ni
    a menos de 8 m de ella se para a tirar.
  - **Muy heridas** (menos de la mitad de sus hombres) **o sin munición**, y sin estar trabadas: van a su suministro y se quedan hasta reponerse. Como el
    suministro no devuelve a los muertos, por las heridas van una sola vez (`curada`); por la munición, las que haga falta.
  - **Formación:** muro de escudos si los tiradores que les apuntan suman la mitad de sus hombres y la tropa lo permite; de vuelta a línea cuando no
    queda ninguno a su alcance. No cambia de formación en otro caso (cuesta 3 s recibiendo más daño). Sin tecnología para el muro, no lo usa.
  - **Los bandidos de un campamento** (`bandidos-N`): los grupos de su escena, cada uno con lo suyo (§3.15). Los de un saqueo de caravana salen de la
    plantilla de su nivel, también en escuadras completas, y siguen el plan: 25 hombres en el nivel 1, 50 en el 2, 75 en el 3, 106 en el 4 y
    124 en el 5, la banda de su fortaleza. Lo que gana en el 3 no basta en el 4 ni en el 5 (Víctor, 2026-12-25). Simulado, los para un héroe
    con una milicia o dos levas en el 1, con dos milicias y honderos en el 2, con dos escuadras de lanceros de mimbre y arqueros en el 3 y con
    dos de espadachines de bronce, lanceros pesados y arqueros en el 4; así gana la mitad en el 5, que pide dos héroes.
  - **Lo que no hace** (fases siguientes): buscar camino o rodear el agua, flanquear, caballería a los flancos, un frente único de todo el ejército,
    emparejar enemigos por tipo, reservas por moral, retirarse ni calles de asedio. Un solo nivel de dificultad.
- **Quien se une después** aparece por el borde de su bando. Si llega en los últimos 30 s, no se despliega (`desplegados = 0`).

### 3.9 El final

- **Gana un bando** cuando el otro no tiene ningún bloque firme ni vacilante: `aniquilacion`.
- **En los tipos con banderas** (§3.12, el asedio entre ellos), también quien toma la bandera base del otro bando, sea el atacante o el
  defensor: `objetivos_capturados` (en el protocolo del servidor de batallas, `bandera_base`). Si caen las dos en el mismo paso, gana el
  atacante.
- **Si se acaba el tiempo**, gana el defensor: `tiempo_agotado`. En una batalla de caravana es empate, y hay dos finales más: la rendición y
  todos los carros asegurados (§3.10.1, apartado 6).
- **El resultado** lleva `porEscuadra` (desplegados, supervivientes y muertos, una entrada por cada escuadra del ticket y de las
  incorporaciones) y `porHeroe` (`participo` y `derrotado`). Los bandidos de un campamento no van, porque no estaban en el ticket. El
  servidor comprueba el checklist de §2.3 antes de mandarlo.
- **El informe:** con servidor, el motor emite `evento_pve.aplicada` o `batalla.aplicada` (con `ganaElAtacante`) y el botín. El cliente arma
  el informe con eso y con las bajas por escuadra que le manda el servidor de batallas al acabar.
- **La pantalla del final** (victoria, derrota o empate) lleva «Volver al mapa» con una cuenta atrás de 10 s, como la de entrar: al acabar
  vuelve sola al mapa (Víctor 2026-12-16, cliente 0.271.2; `VOLVER_EN_S` de `vista.ts`).

### 3.10 Cada tipo de batalla: qué añade y en qué orden (decisiones 6 y 8)

Por el encuadre (es provisional y más simple que Conquest), cada tipo añade **lo mínimo** sobre la batalla básica:

| Orden | Tipo | Qué añade | Cómo se gana |
|---|---|---|---|
| 1 | **Campamento de bandidos** | Una de las diez escenas de su nivel, con su terreno, sus grupos y su objetivo (§3.15) | Aniquilación o, desde el nivel 2, el objetivo; el tiempo, para el campamento |
| 2 | **Columna contra columna** | Humanos en los dos bandos y varios por bando, cada uno con su token; los mercenarios con su comandante | Aniquilación; el tiempo, para el defensor |
| 3 | **Caravana** (disputa, aguante y emboscada de bandidos) | La batalla de carros (§3.10.1): cada bando lleva carros a su círculo de llegada y los asegura; se roban como banderas que se mueven. El resultado lleva un objetivo por carro (`car-N:i`) con el bando que se lo queda | Rendición o aniquilación; todos los carros asegurados o el tiempo, empate (§3.10.1) |
| 3 | **Saqueo de caravana** (`saqueo_caravana`, motor del 2026-12-13) | La misma batalla de carros, con los bandidos de la plantilla de su nivel en el bando **atacante** (el ticket lo trae vacío). Los carros que se quedan los bandidos, el motor los destruye | Aniquilación; el tiempo, para el defensor. **Sin empate ni rendición**: los carros asegurados se quedan con su bando, pero no acaban la batalla |
| 3 | **Saqueo de pueblo**, **intento de ocupación** y **contra rebeldes** (cliente 0.268.5; banderas y rebeldes, 0.268.6; cerca sólida y columna, 0.268.7) | El pueblo en el campo llano (el ticket trae su tipo, nivel, recurso y cultivo desde el contrato 0.73.0; `src/batalla/campo/pueblo.ts`, el mismo trazado en el servidor y en el navegador, con el azar del `pueblo_id`): casas que no se pisan, una cerca con cuatro entradas que no se cruza (§3.1), los campos de la aldea según su cultivo o la extracción del extractor, y a las afueras, detrás de la placa de cada bando, su campamento con empalizada, con su bandera delante y otra en el centro del pueblo (§3.12). Defiende el saqueo la guarnición de serie de 30 mineros, como en el motor; los rebeldes de la ocupación y la recuperación los pone el servidor (§3.12) | La base enemiga con el centro (§3.12) o aniquilación; el tiempo, para el defensor |
| 3 | **Avanzada** | Solo la guarnición de serie como defensora, en el campo llano y pequeño (el motor no manda recorte para ella). **No hay trazado por etapa** | Aniquilación; el tiempo, para el defensor |
| 4 | **Asedio** | La muralla del `SettlementBattleSnapshot`: las celdas en pie no se cruzan. Las puertas son tramos con vida que solo daña la infantería pegada a ellos. Un bloque cuyo camino corta la muralla va por la puerta abierta más cercana (un solo punto de paso, sin buscar caminos). En la muralla de piedra se sube y se pelea arriba, con la ventaja de la altura en el tiro (docs/Batallas_Por_Individuos.md §8: ya en el fuerte); la empalizada no se pisa. Los edificios son obstáculos rectangulares. El defensor tiene las banderas A y B y su base C (§3.12), que sustituyen a la plaza central | La bandera base del otro bando (§3.12), aniquilación o el tiempo, para el defensor |

**La aldea de trigo de nivel 1, con la planta del juego** (cliente 0.268.9, Víctor 2026-12-14/15). El pueblo se rehace caso a caso sobre la
planta que se ve al entrar en él (`src/batalla/campo/aldea.ts`); el resto sigue con el trazado de arriba.

- **La planta.** Es una plantilla copiada del motor (`urbanismo::planta_de_pueblo`): la del banco de la vista de la aldea, ahora en
  `src/ciudad3d/plantasDePueblo/`. Se elige por el tipo, el cultivo y el nivel del ticket, y no hace falta tocar el motor. Pero todas las
  aldeas de trigo de nivel 1 salen iguales en batalla; la de cada pueblo (sale de su semilla) pediría que el motor la mandara en el ticket.
- **La escala** (Víctor, 2026-12-15). Las unidades van a la de Conquest, en metros: el soldado de 1,8 m y sus separaciones (§3.2). El
  trazado va aparte: la calle es espacio de batalla y una celda (3 ul) mide el frente de una escuadra de milicia de lanceros en línea, 13 de
  frente a 1,05 m, **13,65 m: 4,55 m por ul**. Con ella crece todo el trazado (calles, casas, cercas, campamentos), también en alto; la
  aldea ocupa unos 137 × 109 m. La vista del pueblo y de la plaza va a la misma escala (`CIUDAD3D.metrosPorUl`).
- **Lo que no se pisa.** Las casas y el almacén. La cerca de las granjas. El corral, por su cerca redonda (24 tramos), cerrada: su portillo de la
  maqueta (0,4 ul, 1,8 m) es más estrecho que los 3 m que deja abiertos la rejilla de 1 m. Las calles quedan libres.
- **La granja del centro.** Lleva la bandera neutral. Su cerca queda solo en las cuatro esquinas, con una abertura del ancho de una calle
  en cada frente, y sin choza ni almiar.
- **Los campamentos.** Fuera de la aldea, delante de la placa de cada bando, va un recinto de 5 × 5 celdas con la empalizada de la vista
  de la aldea (`murallas.ts`, nivel 1). Su puerta da a la aldea y solo se entra por ella. La bandera de cada bando, en su placa.
- **Los arranques** (0.268.10, Víctor: «más lejos del pueblo»). Las placas van al radio de la planta (22 ul, 100 m) más 75 m de holgura:
  a 175 m del centro, en vez de los 100 m de los demás pueblos. Así quedan unos 75 m de campo abierto entre la aldea y cada campamento.
- **El dibujo** (0.268.11, Víctor: «que se vea como en la vista 3D del pueblo»). Es lo de la vista de la aldea tal cual:
  - los modelos de `src/ciudad3d`;
  - su suelo (`Suelo`, difuminado por fuera para fundirse con el campo);
  - sus calles y caminos (`Calzada`).

  Para pintarlo plano, el campo es llano bajo la aldea hasta 35 m más allá de su radio, y vuelve suave al relieve hasta 150 m (`aplanar`).
  Una vuelta corta se veía como un anillo oscuro. Los campamentos, fuera de lo llano, van a la altura del suelo más bajo de su huella.
- **Sin el adorno de entre las casas** (Víctor, 2026-12-19): ni huertos, rediles, almiares, hornos, leña ni árboles sueltos; tampoco en
  la vista de la aldea.

#### 3.10.1 Batallas de caravana (Víctor, 2026-12-11)

Una batalla de caravana es una disputa por los **carros**: cada bando intenta llevar carros a su círculo de llegada y asegurarlos. Sustituye a
la fila «Caravana» de arriba tal como se pensó al principio (carros de decorado y `carros_perdidos`). El diseño está cerrado y pide cambiar
el motor y el contrato (apartado 9): es la excepción a «el motor no se toca» de §8. Punto de partida: contrato 0.55, motor de `main` 441bede3,
cliente 0.262.23. Recoge también la segunda y la tercera ronda de decisiones de Víctor (2026-12-11), que el motor ya cumple (contrato 0.56.0,
rama `claude/batallas-caravana` del motor).

##### 1. Caravanas y carros

Lo que se disputa son los carros, no las caravanas. Una caravana es un grupo de carros con un dueño.

| Clase | Qué es | Carros | Qué lleva |
| --- | --- | --- | --- |
| Comercial | La caravana de una plaza, que va y vuelve entre asentamientos | Varios | Mercancía |
| De fundación | La que funda o refunda; sale de una plaza o del campamento de mercenarios | Uno | Los materiales para fundar |

- Solo un **ejército** lleva caravanas. Una columna personal no lleva ninguna.
- Todos los carros se pueden robar, de las dos clases.
- Los carros no reciben daño: no se destruyen en la batalla.
- **La carga va dentro de los carros** (segunda ronda): quien gana un carro gana lo que lleva, y quien lo pierde lo pierde con su carga.
  Nada se desvía a la carga del ejército.

##### 2. Cuándo hay batalla de caravana

La caravana de fundación es la que decide: en cuanto un bando lleva una, ejército contra ejército pasa a ser batalla de caravana.

| Situación | Qué batalla es | Quién defiende | ¿Cambia el motor? |
| --- | --- | --- | --- |
| Un ejército ataca a otro y ninguno lleva una de fundación, lleven comerciales o no | Batalla de ejércitos (campo abierto). Si pierde el que lleva comerciales, cada una pierde la mitad de sus carros, hacia arriba | El ejército atacado | No |
| Un ejército ataca a otro y alguno de los dos, o los dos, lleva una de fundación | Batalla de caravana: se juegan todas las caravanas de los dos bandos | Cada ejército, sus carros | Sí: hoy es campo abierto |
| Se ataca a una caravana comercial en ruta (en tránsito o volviendo) | Batalla de caravana | Su escolta, los mercenarios que van en ella o, sin ellos, los carreteros | No |
| Se ataca a una caravana que va sola, comercial o de fundación | Batalla de caravana | La escolta o los carreteros | No |
| Los bandidos atacan una columna con cualquier caravana | Emboscada de bandidos | Los héroes sanos de la columna | Solo con la de fundación |
| Una caravana que ya está en una batalla | No se puede atacar: está dentro de la batalla, fuera del mundo, como los héroes | — | No |

- **Iniciar:** solo un ejército inicia una batalla de caravana. Una columna personal no puede iniciarla.
- **Columna con todos sus héroes heridos** (tercera ronda): ningún jugador puede atacarla; los bandidos sí la emboscan, y entonces no hay
  batalla (apartado 3).
- **Batalla abierta:** toda batalla de caravana queda abierta en el mundo; se unen jugadores mientras quede sitio en su bando y quede tiempo.
- **Disputa o aguante:** en zona del dueño o de un aliado es aguante; fuera, disputa. Para las comerciales, igual que hoy.

##### 3. Emboscada de bandidos (PvE)

Los bandidos atacan una columna que lleva cualquier caravana. Es una batalla de caravana con nombre propio, distinta de la de jugadores.

- **Atacan** los bandidos, que arrancan sin carros.
- **Defienden** solo los héroes sanos de la columna.
- **Si todos los héroes están heridos**, no hay batalla: se resuelve con números, y si pierde la columna pierde sus caravanas.
- **Si ganan los bandidos**, se llevan y destruyen solo los carros que tengan al acabar; la carga del ejército de la columna no se toca.
- **Lo que se llevan los bandidos** a su círculo se destruye al acabar.
- **Los bandidos nunca se rinden**, y nadie se une a su bando.

Hoy el motor ya abre batalla cuando la columna lleva comerciales; con solo la de fundación la resuelve con números, y eso cambia.

##### 4. Quién puede unirse

A cada bando solo se unen las **facciones amigas** de la facción de ese bando, y nunca quien lleve caravanas.

- **Facciones amigas:** la misma facción, sus aliadas, sus vasallas, su señora y las otras vasallas de su misma señora.
- **La facción del bando** es la del ejército que inició la batalla por ese bando. Si el bando es una caravana sola (escolta o carreteros), la dueña de la caravana.
- **No se unen:** un ejército sin bandera ni un héroe sin facción.
- **Con caravanas no se une nadie:** el ejército recibe el aviso de que no puede unirse porque lleva caravanas.
- **Al bando de los bandidos** no se une nadie.
- **La regla del Rey es de los ataques a plazas** (segunda ronda), no de esta batalla: en asedios, saqueos de pueblos y aldeas y avanzadas, al
  bando atacante solo se unen la Facción atacante y sus amigas, salvo que su Rey admita otras Facciones en sus ataques; entonces se une
  también cualquiera que no sea amiga del defensor. El defensor no cambia.

##### 5. La batalla de carros en el campo

Cada bando gana un carro cuando lo lleva a su círculo de llegada y lo deja allí 1 minuto.
Ejemplo: Tercios-1 con 3 carros (TA, TB, TC) contra Hafa-1 con 2 (HA, HB).

**Al empezar**

- Cada ejército aparece a un lado del centro, separado del otro, con sus carros detrás en una **zona de arranque** rectangular.
- Cada bando tiene un **círculo de llegada** cerca de su borde.
- Al principio cada carro lo controla su dueño.
- Un bando sin carros (el que asalta una caravana en ruta o sola, o los bandidos) arranca sin ellos: su trabajo es robar los del otro y llevarlos a su círculo, o acabar con todas sus tropas.
- Quien se une a mitad de batalla aparece en el círculo de llegada de su bando.

**El control de un carro**

- Cada carro tiene un **círculo de influencia** y se conquista como una bandera: una barra de 30 s que llena el bando que tiene soldados dentro, más deprisa cuantos más.
- Con soldados de los dos bandos dentro, la barra se para.
- Si el que conquista se va, la barra se vacía poco a poco hasta 0 y el carro sigue del bando que lo tenía.
- Sin nadie dentro, el carro sigue del último bando que lo controló.

**El movimiento**

- Un carro controlado se mueve solo, como una tropa más, a paso lento: la infantería lo alcanza, pero no desespera.
- Mientras se disputa, no se mueve.
- Le da órdenes **cualquier jugador** de su bando.
- Si el que lo movía se desconecta, el carro sigue de su bando, quieto, hasta que otro jugador lo mueva.

**Asegurar un carro**

- Un carro que pasa **1 minuto** dentro del círculo de llegada de un bando desaparece del campo y queda **asegurado** para ese bando.
- Un carro asegurado ya no se disputa, y nada se lo quita: tampoco la rendición ni el exterminio.
- Si el enemigo entra en el círculo mientras el carro se asegura, la cuenta se para, sin volver a empezar, hasta que se vaya.

##### 6. Cómo acaba la batalla

Hay cuatro finales; dos acaban en empate, y en el empate nadie sale herido.

| Final | Resultado | Los carros no asegurados | Heridos |
| --- | --- | --- | --- |
| Rendición: la vota la mitad más uno de los jugadores conectados del bando. Retirarse no es rendirse: un jugador solo tiene que rendirse él | Gana el otro bando | Todos para el otro bando | Los del bando que se rinde |
| Exterminio de todas las tropas de un bando, antes del tiempo | Gana el que extermina | Todos para el que extermina | Los del bando exterminado |
| Todos los carros asegurados | Empate | No queda ninguno: cada bando, los suyos | Nadie |
| Se acaba el tiempo | Empate | Cada carro, para el último bando que lo controló | Nadie: los vivos salen sin herida |

- Los carros ya asegurados no cambian de manos en ningún final.
- La IA (escolta, carreteros, bandidos) nunca se rinde: solo pierde por exterminio o por tiempo. El motor rechaza la rendición de un bando
  sin humanos.
- Experiencia: 4 al ganador y 2 al perdedor, como hoy; en empate, 4 para todos. La experiencia de Facción se da por participar, gane o
  pierda, también en empate (tercera ronda).
- El atacado y quien lleva caravanas en la batalla están obligados a pelear: no pueden bajarse de ella.

##### 7. Qué se lleva cada bando

Cada bando se queda con los carros que defendió más los que capturó, y todo va al ejército que inició la batalla por ese bando.

- **Quien se une** juega para su bando, y lo que logra es para el ejército inicial de ese bando. Si el ejército inicial ya no está, recibe el siguiente ejército de ese bando.
- **Sin «mitad del carro»** (segunda ronda): el bando que pierde no entrega la mitad de la carga de su ejército. Solo cambian de manos los
  carros. La chatarra de las bajas sigue como en el resto de batallas: al ganador, hasta su capacidad.
- **Sin el 70 % del aguante:** disputa y aguante no cambian nada en esta batalla. Un carro perdido se pierde entero con su carga, y no se
  salva ningún carro con tracción.
- **Los carros robados**, comerciales o el de fundación, se van con el ejército que los roba como **una caravana nueva por bando**, con esos
  carros y lo que llevan. El carro de fundación pasa con sus materiales dentro, como un carro más; la caravana de fundación de quien lo
  pierde deja de existir, también en aguante.
- **Origen de la caravana nueva:** la plaza de su facción más cercana a la batalla. Si la facción no tiene plazas, el diseño pedía el
  campamento de mercenarios más cercano, pero el modelo de caravana no admite un campamento como origen: el motor destruye esos carros
  (atajo marcado en el motor).
- **Cupo** (tercera ronda): la caravana nueva cuenta en el cupo de caravanas y de carros de su plaza de origen aunque lo supere; esa plaza no
  puede crear caravanas ni añadir carros hasta que se libere sitio.
- **Carros sin ejército que los reciba** (el inicial se fue y no queda otro en su bando): se quedan parados en la plaza de origen como
  caravana de ese bando.
- **La escolta** cedida a una caravana solo cae (a 0, de vuelta al campamento de su héroe) si su bando pierde. Si gana o hay empate, conserva
  a sus soldados y sigue con su caravana, aunque pierda un carro.
- **Los bandidos** destruyen todo lo que se llevan.
- **Quien pierde** (rendición o exterminio) sale herido, además de perder sus carros.

##### 8. Valores provisionales

Son un punto de partida para probar; se ajustan jugando.

| Valor | Provisional | Por qué |
| --- | --- | --- |
| Separación entre los dos ejércitos al empezar | 120 m | Unos 40 s de infantería al paso hasta el contacto |
| Zona de arranque de los carros | 40 × 20 m, detrás de su ejército | Caben unos 8 carros en dos filas |
| Círculo de llegada | 25 m de radio, a 40 m del borde de su bando | Se ve bien y cabe un grupo de carros |
| Círculo de influencia de un carro | 15 m de radio | Un bloque pegado al carro lo cubre |
| Conquista de un carro | 30 s con 1 soldado, hasta 3 veces más rápida con muchos | Que una escuadra de 20 lo gane en unos 10 s |
| Velocidad del carro | 1,0 m/s | La infantería anda a unos 1,5 m/s y corre a unos 3 |
| Tiempo para asegurar | 60 s dentro del círculo de llegada | Decidido |
| Héroes por bando y duración | 15 héroes y 30 minutos, como un asedio, también en la emboscada de bandidos | Decidido (tercera ronda) |

##### 9. Cambios en el motor

**Hechos** en la rama `claude/batallas-caravana` del motor (contrato 0.56.0, sin push), con la segunda y la tercera ronda; su descripción
al día está en `Docs/Mechanics/Batalla_Unity_Ciclo.md`, «Batallas de caravana». Lo que sigue es el plan tal como se pensó, con lo que
cambiaron las rondas siguientes.

**9.1 Contrato (`proto/bronzeage/v1/battle.proto`)**

| Mensaje | Hoy | Cambio |
| --- | --- | --- |
| `CaravanaEnJuego` (ticket) | Su id y sus carros | Añade su **bando** y su **clase** (comercial o de fundación) |
| `BattleResult.objetivos` | Existe; el motor lo lee y no lo usa | Por cada carro (`car-N:i`), qué bando se lo queda |
| `BattleResult.carros_perdidos` | Quita carros a las comerciales | Se deja de usar |
| `RazonVictoria` | Objetivos, aniquilación, tiempo | Añade **rendición** y **todos asegurados** |
| `BattleResult.ganador` | Siempre atacante o defensor | Admite **empate** |

**9.2 El modelo de la batalla**

- `CaravanaEnBatalla` (`crates/combate/src/ciclo.rs`) guarda el bando y la clase de cada caravana.

**9.3 Validar el resultado (`crates/combate/src/resultado.rs`)**

- Cada carro del ticket aparece una vez en `objetivos`, en formato `car-N:i`. Un carro sin nombrar o desconocido: **se rechaza el resultado**.
- Hoy el validador de `carros_perdidos` solo acepta `N:i`; deja de hacer falta.
- El empate solo vale en batallas de caravana, con la razón tiempo o todos asegurados. La rendición, solo en batallas de caravana y con un ganador.

**9.4 Aplicar el resultado (`aplicar_resultado`, `crates/nucleo/src/nucleo/batallas.rs`)**

- Reparte los carros al ejército inicial de cada bando (o al siguiente de ese bando), como dice apartado 7.
- Destruye entera la de fundación de quien la pierde; sustituye a `caer_fundacion` (`fundacion.rs`) y a su 70 % del aguante.
- Crea una caravana nueva por bando con los carros robados (el de fundación incluido, con sus materiales), enganchada al ejército que los
  recibe, con la plaza de origen de apartado 7. Sin «mitad del carro» del ejército que pierde.
- Lo que ganan los bandidos se destruye.
- Heridos con `herir_heroes` (`combates.rs`): en rendición y exterminio, el bando que pierde; en empate, nadie.
- Experiencia: en empate, 4 para todos.
- Proyecciones y avisos a las facciones de las caravanas y los ejércitos afectados.

**9.5 Abrir las batallas**

- **Ejército contra ejército con una de fundación en cualquier bando:** batalla de caravana con todas las caravanas de los dos bandos. Hoy abre campo abierto (`apertura_de_columna`, `combates.rs`).
- **Emboscada de bandidos a una columna con solo la de fundación:** abre batalla con los héroes sanos. Hoy `apertura_de_acoso` (`batallas.rs`) solo mira las comerciales.
- **Solo un ejército** inicia una batalla de caravana: comprobar si hoy una columna personal puede asaltar una caravana y, si puede, rechazarlo.

**9.6 Unirse (`unirse_a_batalla`, `batallas.rs`)**

- Solo facciones amigas del bando (apartado 4), con la relación de alianza (`aliadas`) y de vasallaje (`senora_de`) que ya tiene el motor.
- Rechazos nuevos: sin facción o sin bandera, lleva caravanas, bando de bandidos.

**9.7 Sin servidores de batalla (con números)**

- Si gana el atacante, cada caravana comercial del perdedor pierde la mitad de sus carros, hacia arriba, y la de fundación del perdedor se destruye.

##### 10. Cambios en el servidor de batallas y el cliente

Van después del cambio del motor.

**10.1 Lo que ya funcionaba (cliente 0.262.23)**

- El asalto a una caravana de fundación que vuelve sola se jugó de punta a punta en local, contra el motor real: se vio el carro detrás de los carreteros y ganó el atacante en 103 s.
- El cliente pinta los carros detrás del defensor, y los aros de suministro siguen el relieve.
- Un jugador desconectado sale con sus mercenarios y ya no deja la columna atrapada.

**10.2 Servidor de batallas (`servidor-batalla/`): hecho en el cliente 0.263.0**

- Lee del ticket el bando de cada caravana (`carrosDelTicket`); un ticket sin `caravanas` cuenta sus carros como del defensor.
- Coloca los carros de cada bando 15 m detrás de su zona de arranque (filas de 8, a 5 m) y su círculo de llegada a 40 m del borde, del lado
  por el que huye; quien se une aparece en el círculo de llegada de su bando. Desde el 0.264.3 el campo manda el rectángulo que los encierra
  (`CampoDeBatalla.arranques`, con 5 m de margen) y la vista dibuja su borde, del color del bando.
- El estado de cada carro (`carrear`, `servidor-batalla/reglas.ts`): bando que lo controla, barra de conquista (30 s con un soldado, hasta
  tres veces más rápida con 20; parada con los dos bandos; se vacía sin el que la toma), quieto con enemigos en su círculo, asegurando (60 s
  que se paran con el enemigo en el círculo de llegada) y asegurado.
- Las órdenes `carro` de cualquier jugador del bando lo llevan a 1 m/s; se para si el que lo movía se desconecta.
- Por turnos (Víctor, 2026-12-20): el jugador que tiene un carro elegido (acción `carros`, la lista de los que tiene) es el único que lo manda (a los demás, `carro_ocupado`) hasta que lo suelta o se desconecta; los demás ven en su carta quién lo tiene.
- La rendición, con la mitad más uno de los conectados del bando que no han salido.
- Los cuatro finales: rendición, exterminio, todos asegurados (empate) y tiempo (empate en una caravana).
- Manda al motor `objetivos` (cada carro y su bando: el asegurado se queda con su bando; el resto, para el que gana, o con quien lo
  controle en un empate), la razón y el ganador o el empate. Fuera el atajo de `carrosPerdidos`.
- La IA de un bando sin humanos lleva sus carros a su círculo; sus bloques siguen el plan de §3.8. Los bandidos se llevan así los que roban.
- Con números (sin humanos), una caravana cuenta como un exterminio: todos los carros, para el que gana.
- Desde el cliente 0.264.7, las placas de una caravana están a 60 m del centro (los ejércitos, a 120 m uno del otro), y el carro o el
  círculo de llegada que cae en agua honda o en un acantilado se acerca a la placa de su bando hasta pisar tierra (`alSeco`).
- Desde el cliente 0.268.5 el carro busca camino como los bloques (§3.1).
- Desde el cliente 0.266.0, el saqueo de una caravana (`saqueoCaravana`) se juega con los mismos carros: `bandidosDeLaBatalla` pone a los
  bandidos de su nivel en el bando atacante, y `Batalla.saqueo` quita el empate (todos asegurados no acaba; el tiempo es del defensor) y la
  rendición (`sin_carros`), que el motor no admite fuera de una batalla de caravana.

**10.3 Cliente (`src/batalla/vista.ts` y su interfaz): hecho en el cliente 0.263.0**

- Los carros de cada bando, vivos, con su círculo de influencia (amarillo si se disputa o está elegido) y una barra con la conquista, del
  color de quien lo toma, o la cuenta de asegurar.
- Los círculos de llegada con el color de cada bando, siguiendo el relieve.
- Clic izquierdo en un carro propio lo elige; con un carro elegido, el clic derecho lo manda allí.
- Un recuadro con los carros de cada bando y su estado, y los avisos al tomar, perder o asegurar uno.
- El botón de rendición y su recuento.
- La pantalla de fin: victoria, derrota o empate, y cuántos carros se queda cada bando.
- En el minimapa, cada carro que sigue en el campo es un rombo del color de quien lo controla, con borde amarillo si se disputa (0.264.7).

**10.4 Pruebas**

- `pruebas/batallaCaravana.test.ts`: la colocación, la conquista, mover y asegurar, la IA, los finales, el reparto, el resultado, los
  números, los textos y la rendición en el servidor real.
- De punta a punta en local (`pruebas/batallaPuntaAPunta.test.ts`), contra el motor de la rama `claude/batallas-caravana` (e84fde7f):
  la emboscada de bandidos a un ejército con su caravana de fundación, defendida (gana el defensor por aniquilación en 58 s), la
  misma emboscada rendida (gana el atacante por rendición y se lleva el carro) y un ejército humano contra uno bot que lleva la de fundación
  (gana el atacante en 127 s). Una emboscada sin humanos dentro acabó en empate con todos los carros asegurados (la IA llevó el carro a su
  círculo en 180 s). El motor aceptó los cuatro resultados, con un objetivo por carro.
- Siguen pendientes el asalto a una caravana comercial (Víctor prepara una partida con dos asentamientos; se respalda antes del ataque y se
  restaura antes de cada prueba) y la caravana de fundación que sale del campamento de mercenarios.

### 3.11 Las batallas sin ningún humano (decisión 1)

Si en el ticket no hay ningún participante humano (`es_bot` en todos, o solo escuadras sin héroe), **el relé la resuelve con números en el
acto**, sin pasar por Render, y libera el puerto enseguida:
- **el poder de cada bando**, con la fórmula del combate con números y el `poderBase` de los datos de juego; los bandidos de un campamento,
  con el poder de su nivel;
- **una tirada** `poder × (1 ± varianza)` por bando; el empate lo gana el defensor;
- **las bajas**: un 5 % al ganador y un 25 % al perdedor, repartidas por escuadra y redondeadas para que cuadren con los autorizados;
- en una caravana, la tirada cuenta como un exterminio: todos los carros, para el que gana (§3.10.1, apartado 6);
- `razon`, `aniquilacion` (o `tiempo_agotado` si gana el defensor, salvo en una caravana, donde el tiempo sería empate) y una duración de 1 s.

`aplicar_resultado` pone el resto: botín, conquista, heridos y la mitad del carro (en una caravana, sin la mitad del carro: §3.10.1, apartado 7).

---

### 3.12 Suministros y banderas (Víctor, 2026-12-14)

Son dos cosas distintas, las dos con la misma mecánica de toma (`tomar` en `servidor-batalla/reglas.ts`): con un solo bando dentro del
círculo de 20 m, si no es el dueño, la barra sube; si entra el dueño, vuelve a 0; con los dos bandos dentro, la toma se para (disputado).

| | Suministro | Bandera |
|---|---|---|
| Se toma en | 30 s | 60 s |
| Qué hace | Cura la vida de los heridos y repone la munición, un 10 % del total por segundo, a las escuadras de su dueño dentro de su zona. **No devuelve a los hombres muertos.** En disputa, ni cura ni repone | Nada: no repone. Es un objetivo |
| Se ve como | Una casita con el tejado del color de su dueño | Un asta con su paño del color de su dueño |

**Sin banderas** (campo abierto, campamento de bandidos salvo lo de su escena, §3.15, caravana y saqueo de caravana): solo dos suministros, uno en la placa de cada bando
(ya no hay uno en el centro).

**Con banderas** (cada bando tiene al final una **base**; la batalla se gana tomando la del otro, además de la aniquilación de siempre):

- El **defensor** tiene sus banderas delante de su placa y su base en ella, con un suministro a 25 m de cada una. Su base está **bloqueada**
  (no se puede tomar, y la barra no avanza) mientras él conserve alguna de sus otras banderas. Si recupera una que había perdido, la base
  se vuelve a bloquear y **pierde lo que llevara tomado**.
- El **atacante** tiene en su placa su bandera base, con un suministro a 25 m. Su base no está bloqueada: el defensor puede intentar
  tomarla desde el principio (si la pierde, pierde el atacante).
- Si las dos bases caen en el **mismo paso**, gana el atacante (Víctor, 2026-12-14).
- Con el **tiempo agotado**, gana el defensor, como ya era (en una caravana sigue siendo el empate de §3.10.1).

La configuración va como datos, por tipo de batalla, en `servidor-batalla/banderas.ts` (`BANDERAS_POR_TIPO`: por bando, cada bandera
con su sitio y el de su suministro, en metros desde su placa hacia el enemigo y a la izquierda; la última de cada bando es su base):

| Tipo (`case` del ticket) | Defensor | Atacante |
|---|---|---|
| `asedio`, `retoma` | Banderas A y B, base C | Base |
| `avanzada`, `levantamiento` (y los de un pueblo si el ticket no dice cómo es) | Bandera A, base B | Base |
| `saqueoPueblo` (con el pueblo del ticket) | Bandera del **centro** (de nadie) y su base | Base |
| `intentoOcupacion`, `contraRebeldes` (con el pueblo del ticket) | Bandera del **centro** (de nadie) y su base | Ninguna |
| `campoAbierto`, `campamentoBandidos`, `caravana`, `saqueoCaravana` | Sin banderas | Sin banderas |

**En un pueblo** (cliente 0.268.6, Víctor 2026-12-14), las banderas salen del trazado (§3.10), no de la tabla: la del **centro** del pueblo
empieza **de nadie** (blanca), la base de cada bando está delante de su campamento y su suministro, dentro. La base de un bando **solo la
puede tomar el otro mientras tenga el centro**; si lo pierde, se vuelve a bloquear y lo que llevara tomado vuelve a 0 (`bloqueada`).
- **Saqueo** (Facción contra Facción): centro y una base por bando. Gana quien toma la base del otro; con el tiempo, el defensor.
- **Ocupación** (`intentoOcupacion`, atacan los rebeldes): centro y la base del defensor. Los rebeldes van a por el centro y luego a por la
  base: ganan con las dos; pierden si mueren todos; con el tiempo, gana el defensor.
- **Recuperación** (`contraRebeldes`, con `recuperacion` o sin ella, defienden los rebeldes): centro y la base de los rebeldes, que las
  defienden. Ganan los atacantes con las dos; con el tiempo, los rebeldes.
- **Los rebeldes** los pone el servidor cuando su bando viene vacío (`rebeldesDeLaBatalla`): el poder fijo del motor por gravedad
  (`ORDEN_PUBLICO.rebeldes.poder`: 200, 250, 300 y 400 frente a un pueblo o aldea; 300, 375, 450 y 600 frente a una atalaya), con tropas de
  tier gravedad + 1 (de 2 a 5): dos tercios de la primera de a pie de cuerpo a cuerpo de ese tier y un tercio de la primera de tiro, en
  escuadras de como mucho 30 (`escuadrasRebeldes`). No van en el resultado (como los bandidos) y, sin humanos, cuentan con su poder fijo.

El servidor manda las banderas en cada paso (`Paso.banderas`: dueño, lo tomado, quién la toma, disputada, base y bloqueada). El cliente las
pinta en el campo, en el minimapa (aro del color de su dueño con su bandera, estrella si es la base, gris y a rayas si está bloqueada, y un
arco con lo tomado), bajo el reloj (un medallón por bandera, de tu lado al del enemigo, con el candado de la base bloqueada, y una cinta por
cada toma en marcha) y en los avisos y el texto del final. En `BattleResult`, tomar la base es `OBJETIVOS_CAPTURADOS` y no lleva `objetivos`
(no hay objetivos con id en el ticket para las banderas).

### 3.13 Cartas que avisan, fuerzas y modos de comportamiento (Víctor, 2026-12-14; cliente 0.268.2)

**En el cliente, solo con lo que ya manda el servidor:**
- **La carta parpadea en rojo** (`estado.ts`, `atacadas`) cuando su escuadra pierde hombres de un paso al siguiente, cuando una escuadra enemiga de tiro la
  tiene de `blanco`, o cuando lucha (`hace`) pegada a un enemigo que no es de tiro; sigue 1,5 s tras el último ataque. *Atajo:* «pegada» es a menos de la
  suma de las medias diagonales de los dos bloques, no de borde a borde.
- **La barra de hombres de la carta**, al pie: lo recién perdido sale en otro tono y se vacía en 1,2 s (`anotarPerdidas`,
  `htmlCarta`): el vaciado es una animación CSS (`bc-vaciar`) con el retraso negativo de lo que lleva, porque las cartas se rehacen en cada cambio y una
  transición no sobreviviría.
- **Los dos bandos** (`htmlCima`), a los lados del reloj: los hombres en pie de cada bando sobre los que entraron (`fuerzas`), también en diez escudos; el
  tuyo, azul y a la izquierda; el enemigo, rojo y a la derecha. Sin el héroe suelto y sin los caídos ni los que salieron del campo. Antes de empezar no se enseña
  (no se ve al enemigo).

**En el servidor, los modos de comportamiento** de las escuadras de un humano (`Bloque.guardia`, `escaramuza` y `sinVoluntad`; `ponerModo`, que valida el
dueño, que esté en pie y que la tropa pueda usar el modo). De serie, todos apagados salvo Disparar a voluntad: el comportamiento es el de antes; la IA (§3.8) usa Guardia y Escaramuza
por su cuenta, pero no los de los humanos. En el paso solo viajan los que se apartan de lo de serie.

| Modo | Tecla | Quién | Qué hace |
|---|---|---|---|
| Guardia | G | todas | Al mandarle atacar guarda su `puesto`; si el objetivo se aleja más de `REGLAS.guardia.radio` (30 m) del puesto, lo da por perdido y vuelve a él, y lo mismo al morir el objetivo. No cambia mover ni lo que hace al estar trabada |
| Escaramuza | V | tiro | Si un cuerpo a cuerpo enemigo en pie y no trabado con ella se acerca a menos de `REGLAS.escaramuza.radio` (20 m), retrocede a la carrera sin girar y ese paso no dispara. No actúa con una orden de mover o de retirada |
| Disparar a voluntad | T | tiro | Encendido (de serie), tira al más cercano en su abanico si no tiene objetivo mandado; apagado, solo al objetivo de su orden `atacar` |

**Alt+clic derecho** sobre un enemigo manda `atacar` con `cuerpo`: las de tiro no disparan ni se paran a su alcance, se acercan hasta el contacto. En el
contacto golpean con su cuerpo a cuerpo mínimo (§3.5, decisión 12 revisada: una décima parte del golpe de su proyectil). Las teclas
G, V y T no chocan con las de la batalla ni con las de Chrome; el botón de cada modo, solo si alguna de las elegidas puede usarlo, está en el riel junto a las
formaciones. Pruebas: `pruebas/batallaModos.test.ts`, `batallaHud.test.ts` y `batallaEstado.test.ts`.

### 3.14 Comodidades de la batalla del navegador (0.268.3)

**Cola de órdenes (Mayús+clic derecho).** Se encadena una orden de mover o atacar detrás de la que lleva el bloque (puntos de paso y, al final,
un ataque). La cola vive en el servidor (`Bloque.cola`, `reglas.ts`, como mucho `MAX_COLA` = 16): al acabar la orden (llega, o el enemigo ya no
está en el campo) empieza la siguiente. Cada punto se valida al encadenarlo como una orden normal (`fuera_del_campo`, `no_se_pisa`,
`no_existe`; y `cola_llena`). Una orden normal, Alto, Retirada, la desbandada o rehacerse la vacían; **un choque en el camino también**: el bloque
se para trabado y la ruta se pierde (decisión de 0.268.3, para no desengancharlo solo). Sin orden en marcha, encadenar es dar la orden. El protocolo
lleva `encadenar` en `mover` y `atacar`.
El servidor manda en cada paso la `ruta` de cada bloque (`BloqueVisto.ruta`: el punto de su orden y los de su cola; en un ataque, donde está el
enemigo ahora), **solo en los de tu bando**: el enemigo no ve tus órdenes. Por eso, en combate, el paso ya no es uno para todos sino uno por bando. Con
Espacio mantenido se dibuja la ruta entera de cada escuadra (línea por tramos y una cruz en cada punto). El cliente ya no adivina destinos al dar la orden.
Sin dibujo de ruta a mano alzada. Tras una orden de mover o atacar (clic derecho, trazo o Alt), la de las escuadras que la recibieron se ve sola un
momento (`RECIEN_MS`, 1,8 s desde el clic, los últimos 0,7 desvaneciéndose: `FUNDIDO_MS`), con los círculos de donde acabarán si es de
mover (Víctor 2026-12-16, cliente 0.271.3). El cursor sobre un enemigo (su huella o su bandera) es una espada; sobre una tuya, la mano.

**Cámara de escuadra.** F (con algo elegido) hace que la cámara siga el centro de lo elegido; otra F la suelta. Se suelta sola al mover la cámara con
el teclado, al girarla con el botón central, al pulsar el minimapa o saltar a un grupo o a una ociosa, y cuando ya no queda ninguna de esas escuadras en
pie. Acercar o alejar con la rueda no la suelta. F de «fijar» (la V es de Escaramuza, §3.13). Doble clic en una
carta centra la vista en esa escuadra (`llevarA`).

**Recordar el despliegue.** Al dar «Listo» se guarda en `localStorage` (`bronzeage.despliegue.<héroe>.<tipo de batalla>`) la colocación de cada escuadra
tuya relativa a tu rectángulo de despliegue (`f` hacia el fondo de tu bando y `l` a su derecha, en metros desde su centro) y su formación
(`despliegue.ts`, puro). Al entrar en una batalla del mismo tipo antes de empezar, si son exactamente las mismas escuadras con las mismas tropas y
todas caen dentro del rectángulo, se aplica como despliegue inicial (las órdenes de siempre; el servidor las valida); si no, se ignora. Por ir relativo
a la placa, vale aunque cambie de sitio o de bando.

**Teclas configurables.** Todas las teclas de la batalla (también las de cámara de `vistaCampo.ts`) pasan por una tabla única (`teclas.ts`: acción →
tecla física, `KeyboardEvent.code`; se guarda en `localStorage`, `bronzeage.teclas`). El segundo sello de arriba a la izquierda, o K, abre el panel (`panelTeclas.ts`): pulsar la
tecla de una acción y luego la nueva la cambia; no deja repetir una tecla (dice de quién es), ni usar Esc, F4, F9, F10, F11, F12 (otros usos) ni
modificadores; «Dejar las teclas como venían» vuelve a las de fábrica. Con el dedo, el panel enseña los gestos en su lugar. Con Ctrl o Alt (del navegador) no hay acción; Ctrl+A (todo el ejército) es fija. Mayús no se
configura: guarda el grupo, elige todas las ociosas y acelera la cámara. Los modos de §3.13 (G, V y T) también están en la tabla. Los rótulos del riel y de las pestañas enseñan las teclas vigentes. Atajo: si lo guardado repite una tecla se vuelve a la tabla de fábrica entera.

### 3.15 Los campamentos de bandidos, por escenas (Víctor, 2026-12-23; cliente 0.271.104 y 0.271.131)

Cada campamento es siempre la misma escena: la elige un hash de su id entre las de su nivel (`escenaDelCampamento`, `src/batalla/campo/bandidos.ts`),
y la ficha del mundo la nombra antes de atacar. Son los mismos bandidos vayan uno o varios héroes. El motor sigue mandando solo el nivel; las escenas
están en datos, en metros, en `src/batalla/campo/bandidos-*.json`.

| Nivel | Escena | Bandidos | También se gana |
|---|---|---|---|
| 1 | Los merodeadores (con consejos para aprender) | 90 | |
| 2 | La emboscada del bosque | 75, 50 escondidos | Su bandera, 30 s |
| 2 | El paso estrecho | 70 | Su bandera, 30 s |
| 2 | Los carros que huyen | 95 | Dos de sus tres carros; si escapan dos, se pierde |
| 3 | La guarida | 95, 25 de patrulla | Su bandera, 30 s |
| 3 | El rescate del carro | 95, 50 de refuerzo | El carro robado llega a tu lado del río |
| 4 | El caudillo te busca | 103 | La escuadra del caudillo huye |
| 4 | El campamento del caudillo | 83 | La escuadra del caudillo huye |
| 5 | La fortaleza | 124 y hasta 4 grupos de 25 | Las banderas A y B (60 s) y después la C |
| 5 | Las tres hogueras | 149 y hasta 9 grupos de 25 | Las tres hogueras apagadas (15 s cada una) |

- **Cada grupo es una escuadra completa** (Víctor, 2026-12-25): los hombres no están en los datos de la escena, salen de `unidadesPorDefecto` de su
  tropa, y los refuerzos igual. Su poder real pasa del que el motor cuenta por nivel (el de la ficha y el botín), que no cambia.
- **Quién los gana**, simulado con el servidor de batallas: el nivel 1, un héroe nuevo con dos levas (con una sola pierde); el 2, dos héroes nuevos o
  uno con dos milicias y honderos; el 3, uno así; el 4, uno de nivel 12; el 5 pide dos (Víctor, 2026-12-23). Cargar de frente contra el caudillo se
  pierde 2 de cada 8 veces.
- **La alarma** (`Batalla.alarma`) la da el primero que ve a alguien, o su bandera pisada 3 s. Cada grupo ve hasta su `frente` y su `espalda`; con la
  alarma, unos guardan su sitio, otros salen a los segundos que diga su escena y los escondidos saltan.
- **Los refuerzos** del nivel 5 llegan cada minuto: en la fortaleza mientras conserven A o B; en las hogueras, uno por cada hoguera encendida.
- **Al motor**, un objetivo cumplido es `OBJETIVOS_CAPTURADOS`, y los carros escapados, `TIEMPO_AGOTADO`.
- **El terreno** sigue el relieve del sitio con sus lomas, a un 12 % de cuesta como mucho, sin agua ni acantilados bajo el plano; fuera de él, el recorte
  del mundo entero.
- **Los decorados** se hacen por código (`src/batalla/decorados.ts`, `vistaBandidos.ts`).

## 4. La arquitectura

### 4.1 Por qué no todo en el navegador

Un navegador no puede entregar un resultado al motor: su sesión no manda mensajes de batalla (`rol_no_permitido`). Darle la cuenta de
servidor de batalla sería dejar que cualquiera falsee cualquier batalla de la partida. Y si el navegador no entrega el resultado, la
batalla la resolvería el motor con números y mandar no serviría de nada. Por eso, como en Conquest, decide un servidor de batalla aparte, y
el navegador pinta y pide.

### 4.2 Las dos piezas, en local y en Render (puntos 5 y 14)

**Por qué dos piezas.** Lo que hay en Render no casa con el lanzador tal como es:
- Un *web service* de Render recibe el tráfico público en **un solo puerto** (`PORT`), detrás de `https`/`wss` en
  `<nombre>.onrender.com`, y los clientes entran sin número de puerto. Puede escuchar en más puertos, pero solo para otros servicios de
  Render de la misma región, por la red privada. Un servicio gratis no puede recibir tráfico privado, aunque sí enviarlo a servicios de
  pago.
- El lanzador quiere **un proceso por batalla en su propio puerto** (`--puerto <n>`, de `LANZADOR_PUERTOS`, sin repetir) y publica
  `LANZADOR_HOST:<n>` a los jugadores.
- El lanzador habla con el motor **sin cifrar** (`ws://` y HTTP sobre TCP, a `LANZADOR_MOTOR`), así que solo llega a un motor de Render por
  la red privada.

Sin tocar el lanzador, la solución más simple es separar al que habla con el lanzador del que sirve a los jugadores:

1. **El relé** (`servidor-batalla/rele.ts`). El lanzador lo arranca una vez por batalla, con `LANZADOR_PROCESO=node` y
   `LANZADOR_ARGUMENTOS=<ruta>/servidor-batalla/rele.ts`.
   1. Lee el `ticket` y la `asignacion` del socket local (Protobuf delimitado, como `EnlaceLanzador.cs`).
   2. **Sin ningún humano** (§3.11), resuelve con números, manda `inicio` y `resultado`, espera los acuses y sale.
   3. **Con humanos**, se conecta al servidor de batallas (`/rele/<battleId>`, con el secreto `SECRETO_RELE`). Le pasa el ticket, la
      asignación y las incorporaciones, y recibe el `inicio` y el `resultado`, que entrega al lanzador. Cuando llega el acuse, sale.
   4. Ignora `--puerto`: no escucha nada.
2. **El servidor de batallas** (`servidor-batalla/servidor.ts`): **un solo proceso Node** con todas las batallas a la vez y **un solo
   puerto**. Enruta por `battleId`: el relé entra por `/rele/<battleId>` y los jugadores por `/batalla/<battleId>`, con el token de su
   héroe (§4.3). Hace correr las reglas de §3 a 4 Hz para cada batalla.

**Qué acaba en `asignacion_propia`:**
- `host` = `LANZADOR_HOST`;
- `puerto` = el número que el lanzador tomó de `LANZADOR_PUERTOS`, que nadie escucha;
- `protocolo` = `"udp"`, fijo.

**El cliente web solo usa el `host`**, y se conecta a `<host>/batalla/<battleId>`. `LANZADOR_PUERTOS` queda como el tope de batallas a la
vez (por ejemplo, `7777-7826` para 50), sin abrir ningún puerto.

**En local (fases 0-4).** El motor, el lanzador, el relé y el servidor de batallas corren en la misma máquina, con el panel del motor:
- `LANZADOR_MOTOR` es el de siempre (`127.0.0.1:7878`) y `LANZADOR_HOST` es `localhost`;
- el servidor de batallas escucha en `ws://localhost:<puerto>`, por ejemplo el 8790;
- el cliente, en desarrollo, sabe ese puerto por una variable de Vite (`VITE_BATALLAS`).

**En Render (fase 5, después del asedio).** El motor ya corre en Render. Hay tres formas de colocar el lanzador sin tocar el motor:

| | **Un servicio nuevo de batallas con todo dentro** (recomendada) | El lanzador y el relé en el servicio del motor | El lanzador y el relé en un *background worker* |
|---|---|---|---|
| Qué es | Un *web service* nuevo cuyo arranque levanta el lanzador (el binario de `crates/lanzador`, compilado sin cambios) y el servidor de batallas. El relé lo arranca el lanzador en ese mismo contenedor y habla con el servidor de batallas por `localhost` | El arranque del servicio del motor levanta también el lanzador y Node | Un servicio aparte, solo con el lanzador y el relé, que habla con el servidor de batallas por `wss` público |
| Cómo llega al motor | `LANZADOR_MOTOR` = la dirección privada del motor (`<servicio-motor>:<puerto>`), por la red privada, sin cifrar | `127.0.0.1:<puerto>`, como en local | Por la red privada, como la primera |
| Qué exige | Que el motor sea **de pago**, porque un servicio gratis no recibe tráfico privado. Y el servicio de batallas también de pago, porque lleva dentro el lanzador, que tiene que estar siempre despierto (abajo) | Cambiar el despliegue del motor (su imagen y su orden de arranque). No es su código, pero sí su servicio, y no está en el repo del motor | Motor de pago y otro servicio más, de pago (Render no tiene *background workers* gratis) |
| Piezas en Render | 2 (motor y batallas) | 1, pero mezclada | 3 |

**Recomiendo el servicio nuevo de batallas con todo dentro:** no toca ni el código ni el despliegue del motor, todo lo nuestro va junto y se
despliega desde este repo, y el relé y el servidor de batallas se hablan por `localhost`. `LANZADOR_HOST` es `<batallas>.onrender.com`, y
los jugadores entran por `wss://<batallas>.onrender.com/batalla/<battleId>`. Si el motor se quedara en un plan gratis, la única forma sería
la segunda.

**Lo que hay que saber de Render:**
- **Un servicio gratis se duerme** tras un rato sin tráfico de entrada, y con él todo lo que lleva dentro. Un lanzador dormido no reclama
  los tickets, y las batallas vencerían sin jugarse. Por eso el servicio de batallas tiene que ser **de pago**, o al menos no dormirse.
- Un despliegue o un reinicio corta las batallas en curso, que vencen como `fallida` sin castigo.

**Cómo se sabe que funciona:**
- **En local:** una prueba de punta a punta con un motor con `batallas_en_unity`, el lanzador apuntando al relé y el servidor de batallas
  en `localhost`. Un cliente de prueba entra con el token, manda sus bloques contra el campamento y el motor aplica el resultado. Es la
  prueba de `crates/lanzador/tests/lanzador.rs`, con órdenes de verdad. Además, una batalla de bots que se resuelve con números sin tocar el
  servidor de batallas.
- **En Render:** la misma partida jugada desde el cliente publicado.

**Si la batalla no se puede abrir** (0.271.187), el servidor de batallas cierra el relé con `PERDIDA`: los héroes salen sin castigo, como cuando se
reinicia, y a quien entra se le responde `no_existe` en el acto. Que un lugar no tenga sitio para los bandos ya no es un motivo: si las placas no
caben a su distancia se prueban hasta 50 m más lejos y, si tampoco, se juega el mismo lugar sin agua (`campoDelTicket`).

### 4.3 El protocolo entre el cliente y el servidor de batallas

Es propio de este repo (`servidor-batalla/protocolo.ts`, que el cliente importa), fuera del contrato del motor. Va por JSON y lleva la
versión en un campo `v`.

- **Entrar:** el primer mensaje es `{ v, entrar: { token } }`, en `/batalla/<battleId>`. El token dice qué héroe es y qué bloques manda. La
  última conexión de un héroe se queda el mando.
- **Del servidor:**
  - `campo` al entrar: el tipo, la fase, el plazo, **los spawns del servidor** (placas, eje y zonas de despliegue), la muralla de un asedio,
    los bloques y cuáles mandas. Si se añade lo de «no se pisa» (§3.1), también esa rejilla. El relieve no viaja: el cliente genera el
    campo con el ticket, que ya recibe en `BATALLA:<uuid>`;
  - `paso` 4 veces por segundo, con los bloques que cambian; cada bloque, con `desvios`: tríos planos `[i, dx, dy]` de los hombres que
    están a más de 0,25 m de su sitio, en decímetros respecto a él (sin ninguno, no va);
  - `fin`, con el ganador (o `null`, empate), la razón y las bajas por escuadra; en una caravana, también con quién se queda cada carro.
  - En una caravana (§3.10.1), `campo` trae además el círculo de llegada de cada bando (`llegadas`) y el radio del círculo de un carro, y
    cada `paso` trae los carros (quién los controla, la barra de conquista, si se disputan, la cuenta de asegurar y si ya están asegurados)
    y, por bando, los votos de rendición y los jugadores conectados.
- **Del cliente:** `orden { id, bloques[], accion }`, con estas acciones:
  - `desplegar { x, y, rumbo }`, en la preparación;
  - `mover { x, y, correr, rumbo?, frente? }`; `rumbo` y `frente` (m) son el trazo (§3.8): `x, y` es su centro. `rumbo` solo gira;
    `frente` sin `rumbo`, o no positivo o no finito, se rechaza;
  - `atacar { bloque, correr, cuerpo? }` (`cuerpo`, con Alt+clic derecho: las de tiro van al contacto en vez de tirar, §3.13);
  - `modo { cual, activo }`, con `cual` en `guardia`, `escaramuza` o `voluntad` (§3.13);
  - `formacion { familia }`;
  - `alto`;
  - `retirada`;
  - `listo`;
  - `ceder { a }` (al héroe aliado `a`) y `recuperar` (el dueño la recupera o el aliado la devuelve), §3.8;
  - `aLaCarrera` (true o false): la C y el botón » con elegidas de camino les cambian el paso a la orden que llevan y a su cola (`aCorrer`); sin ninguna
    de camino, la C solo marca que la próxima orden va corriendo;
  - en una caravana, `carro { id, mover { x, y } }` (cualquier jugador del bando que controla el carro y que no lo tenga elegido otro), `carros` (la lista de los carros que tiene elegidos: coge los libres y suelta los demás) y `rendirse` (`true` vota la
    rendición de tu bando, `false` retira el voto).

  Las posiciones van en metros del campo, desde su centro, como en la mesa. Cada orden recibe `ok` o un rechazo con su código
  (`no_es_tuyo`, `no_es_aliado`, `solo_el_dueno`, `huyendo`, `formacion_no_permitida`, `fuera_del_campo`, `fuera_de_la_franja`, `acabada`, `carro_ajeno`,
  `carro_asegurado`, `sin_carros`, `modo_no_permitido` u `orden_invalida`, un rumbo o un frente que no valen). Una orden de mover, atacar, alto o retirada a varios bloques la cumplen los que pueden: el rechazo
  solo llega si no la cumple ninguno (cliente 0.267.8).

### 4.4 El cliente, y dónde vive el código de la mesa

**Lo que se reutiliza de la mesa tal cual:**
- **La generación del campo:** `generarCampo` y lo que usa (`leerElLugar`, el relieve, los ríos y vados, el bosque, la decoración y los
  spawns), con sus `PARAMETROS`.
- **El pintado del terreno:** la clase `Vista3D` de `banco.ts`, con su `pintar(campo)` (suelo con color por zona, lámina de agua, árboles y
  decoración instanciados) y sus ayudas (`nieblaDelCampo`, `alturaDelMundo` y `superficieEn`).
- **Los spawns:** `Campo.spawns` (placas, puntos y eje). El servidor los usa para el despliegue, y la vista los pinta como en la mesa.
- **La consulta del campo:** `alturaDelCampo` y `zonaDelCampo`, para poner los bloques sobre el suelo.

**Lo que es nuevo:**
- `recorteDelTicket`, el lector del protobuf real (§2.5);
- el campo llano de pueblos y avanzadas;
- los bloques, el mando y el HUD.

**Dónde vive:**

| Qué | De | A | Quién lo usa |
|---|---|---|---|
| El generador | `pruebas/campo3d/generador.ts` | `src/batalla/campo/generador.ts` (se mueve, no se copia) | El cliente, el servidor de batallas y la mesa |
| El lector del ticket real y el campo llano | (nuevo) | `src/batalla/campo/ticket.ts` | El cliente y el servidor de batallas |
| El pintado del campo | la clase `Vista3D` de `pruebas/campo3d/banco.ts` | `src/batalla/vistaCampo.ts` | El cliente y la mesa |
| La mesa (la fase del mundo, el panel y las cifras) | `pruebas/campo3d/banco.ts` | se queda, importando de `src/batalla/` | La calibración |
| La mesa de batalla: la vista de dentro con un ticket de muestra (2026-12-14) | (nuevo) | `pruebas/batalla/` (`npm run mesa-batalla`, README) | La interfaz de la batalla |

El servidor de batallas importa de `src/batalla/campo/` y nunca de la vista, así que no arrastra three.js por el pintado. Pero hay un
detalle que comprobar en la fase 0: el generador importa `chaikin` de `src/mundo3d/lineas.ts` y `probabilidades` y `TIPOS_DE_MATA` de
`src/mundo3d/matas.ts`, y esos dos módulos importan `three` y otros de `mundo3d`. Si en Node eso tira de algo del navegador, se separan esas
tres funciones a un módulo puro. Es un cambio pequeño, solo de imports.

**`src/batalla/`, además:**
- `conexion.ts`: el WebSocket con `asignacion_propia` (o `VITE_BATALLAS` en local).
- `estado.ts`: interpola entre los dos últimos pasos. Es puro, con vitest.
- `soldados.ts`: los sitios de cada bloque (los mismos en el servidor) y la `Tropa`, cuyo soldado `i` persigue al hombre `i` del servidor
  (su sitio más su desvío). Al caer un hombre, el último soldado toma su sitio desde donde estaba, como en el servidor.
- `vista.ts`: monta `vistaCampo` con el campo del ticket, una cámara de general y los bloques encima. En la fase 0, rectángulos con una
  flecha de rumbo, puestos sobre el suelo con `alturaDelCampo`; en la fase 1, figuras instanciadas (`mundo3d/figuras.ts`), como las de los
  spawns de la mesa, con su estandarte y su barra de moral.
- `mando.ts`: qué orden sale de cada gesto, como en un Total War:
  - clic o recuadro para seleccionar;
  - clic derecho en el suelo para mover; arrastrar fija el frente;
  - clic derecho en un enemigo para atacar; doble, corriendo;
  - F1-F4 para la formación.
- `hud.ts`: las cartas, la barra de órdenes, la tablilla de la elegida, los dos bandos con el reloj y lo que se disputa. `tab.ts`, los dos bandos frente a
  frente; `entrar.ts`, la pantalla de entrar; `final.ts`, la del final; `panelTeclas.ts`, cómo se manda; `tacto.ts`, lo que hace un toque del dedo.

**El flujo:** «Atacar» o «Unirse» → llega `asignacion_propia` → se abre la vista. Cerrarla no para la batalla, y la ficha gana «Volver a la
batalla». Si te atacan, sale un aviso con «Entrar en la batalla». Al acabar, el informe. **El cliente no decide nada:** lo pinta y lo
pide.

### 4.5 Lo que no se toca

El motor queda como está, código y despliegue. Solo cambia la **configuración**:
- la partida se crea con «batallas en Unity»;
- el lanzador lleva `LANZADOR_PROCESO=node`, `LANZADOR_ARGUMENTOS` con el relé, `LANZADOR_HOST` (`localhost` o el nombre de Render),
  `LANZADOR_MOTOR` (en Render, la dirección privada del motor) y `LANZADOR_PUERTOS` con el tope de batallas;
- el relé y el servidor de batallas llevan `SECRETO_RELE`.

---

## 5. Fases

Cada fase se puede jugar. Todas hasta el asedio se prueban en local; Render es la última. Todo va en una rama propia, fuera de `main`, hasta que haya algo usable de verdad. Por el encuadre, se recortan:
- **las reglas del terreno**: se ve y no cuenta (§3.1);
- **el objetivo y el trazado** del pueblo y de la avanzada;
- **los grupos** con Ctrl+número.

| Fase | Qué se hace | Qué se ve | Cómo se sabe que está hecha |
|---|---|---|---|
| **0. Una batalla contra bandidos que se manda, aunque sea fea, en el campo real** | Mover el generador y el pintado de la mesa a `src/batalla/` y escribir `recorteDelTicket`. Las reglas mínimas (mover, contacto, cuerpo a cuerpo, moral y final). El relé, con la resolución con números de las batallas sin humanos. El servidor de batallas y el protocolo. La vista con el campo de la mesa y rectángulos para seleccionar, mover, atacar y dar el alto. Mientras tanto, las batallas con humanos de otros tipos se juegan en el campo llano, sin sus añadidos | Atacas un campamento y se abre su campo, con el relieve y los ríos del sitio. Mueves tus bloques, rodeas a los bandidos, huyen y el campamento cae en el mapa | La prueba de punta a punta de §4.2 en local, la mesa sigue funcionando con el código movido, y Víctor la juega |
| **1. Que se sienta Total War** | Formaciones, correr y cargar, tiro, desengancharse, despliegue a mano alrededor de la placa, el aura del héroe, figuras, HUD con moral y avisos. Se decide si hace falta «no se pisa» (§3.1) | La batalla de bandidos con buen aspecto | Víctor la juega en local y le gusta. Un batch IA contra IA da como mucho +15 puntos de victorias frente a los números (decisión 10) |
| **2. Columna contra columna** | Varios humanos por bando y en los dos bandos, los mercenarios con su comandante, las incorporaciones y el aviso de «te atacan» | Dos jugadores se enfrentan, cada uno con lo suyo | Una prueba con dos clientes que mandan a la vez y una partida entre dos personas |
| **3. Caravanas, pueblos y avanzadas** | El campo llano de pueblos y avanzadas, la guarnición como defensora y la batalla de carros de §3.10.1, tras el cambio del motor y del contrato | Asaltar una caravana o saquear un pueblo | El motor acepta el resultado en cada contexto y aplica sus consecuencias |
| **4. Asedio** | Muralla, puertas, edificios, el bonus en la muralla y las banderas (§3.12); hasta 15 héroes por bando | El asalto a una plaza | Una conquista aplicada tras un asedio jugado, y fluido con 40 bloques |
| **5. En Render** | El servicio nuevo de batallas con el lanzador, el relé y el servidor de batallas, unido al motor por la red privada | Todas las batallas, desde el cliente publicado | Una batalla jugada en producción y aplicada por el motor |

---

## 6. Riesgos

- **Todas las batallas de la partida pasan por el relé.** Si el lanzador o el relé fallan, ningún combate se resuelve: vencen como
  `fallida` sin castigo a los 5 min. Con humanos, también dependen del servidor de batallas.
- **Los puertos ya no son un problema.** Las batallas sin humanos se resuelven en el acto. Las demás ocupan un número de
  `LANZADOR_PUERTOS`, que solo es un tope y se sube con la configuración.
- **El terreno que no cuenta** puede verse raro: bloques que cruzan un río o suben un acantilado. Se decide en la fase 1 si hace falta «no
  se pisa» (§3.1).
- **El generador en Node.** Arrastra módulos de `mundo3d` que importan `three`. Se comprueba en la fase 0, y la salida es separar tres
  funciones (§4.4).
- **Generar el campo cuesta** en cada entrada (la mesa lo mide en `informe.ms`). Se hace una vez por batalla en el servidor y una en el
  cliente. Si pesa en móviles, se puede bajar la decoración.
- **Render (fase 5):** el motor y el servicio de batallas tienen que ser de pago: el motor, para recibir por la red privada; el de batallas, para no
  dormirse con el lanzador dentro. Un despliegue corta las batallas en curso (§4.2).
- **No convive con Conquest** en la misma partida. Está decidido: estas partidas no lo usan (decisión 4).
- **La economía:** con buen mando se gana más que con números. Lo acota la decisión 10 y lo frena la ventana de 24 h del botín. Por el
  camino de Unity, la experiencia es fija por escuadra (4 si gana y 2 si pierde).
- **La latencia entre dos jugadores:** una orden se aplica en el paso siguiente. Pesa poco con bloques que tardan segundos en llegar, pero se
  mide en la fase 2.
- **El asedio** es la pieza más grande. Va el último de los tipos, antes de Render, y en su versión mínima.

---

## 7. Lo que sigue abierto

1. **¿Instancia gratis o de pago en Render?** Se decide en la fase de Render (fase 5) y no bloquea nada antes. Con la colocación recomendada, **los dos tienen que ser de
   pago**: el motor, para recibir por la red privada; el servicio de batallas, para que el lanzador que lleva dentro no se duerma. Si el
   motor está en un plan gratis, la única forma es meter el lanzador y el relé en su servicio, cambiando su despliegue (§4.2).
2. **¿Hace falta «no se pisa» en el agua honda y el acantilado?** Se decide jugando la fase 1 (§3.1). Recomiendo empezar sin.

Los puntos 3, 9 y 12 no dejan nada abierto: el código confirma la presencia (§2.4) y las capacidades (§2.1), y las tropas de tiro no
tienen cuerpo a cuerpo en ningún sitio (§3.5). El punto 14 cierra dónde corre el motor.

---

## 8. Lo que no cambia

- El motor entero: núcleo, proto, acceso, lanzador y servidor. La excepción son las batallas de caravana (§3.10.1, apartado 9).
- Cuándo se puede atacar, y a quién: solo a lo que está presente (§2.4).
- Las consecuencias (`aplicar_resultado`): botín, objetos, heridos, mitad del carro, conquista y experiencia. Los carros de las caravanas cambian (§3.10.1, apartado 7).
- Las partidas sin «batallas en Unity», que siguen resolviendo todo con números.
