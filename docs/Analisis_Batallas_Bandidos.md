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
- **Cliente** (este repo, 0.255.16): `src/main.ts`, `src/ui/panelBatalla.ts`, `src/ui/informeCombate.ts`, `src/contrato/` y `src/apiCliente.ts`.
- **Render**: la documentación de [Web Services](https://render.com/docs/web-services), [WebSockets](https://render.com/docs/websocket.md),
  [Private Network](https://render.com/docs/private-network) y [Deploy for Free](https://render.com/docs/free).

---

## 0. En corto

1. **El jugador manda su batalla en tiempo real**, como en un Total War. Cada escuadra es un bloque con frente, flancos y retaguardia, y él
   la despliega, la mueve, cambia su formación, carga y la retira. El contacto, el daño y la moral los calculan las reglas de §3. La IA
   maneja al enemigo y, mientras el jugador no está, sus escuadras.
2. **Un servidor de batalla externo en TypeScript, en este repo** (`servidor-batalla/`). Tiene dos piezas (§4.2):
   - **un relé**, que el lanzador de siempre arranca junto al motor, como arranca a Conquest;
   - **el servidor de batallas en Render**, donde entran los jugadores por `wss`.

   El relé recibe el ticket, se lo pasa a Render y devuelve al motor `inicio` y `BattleResult`, que el motor aplica con su
   `aplicar_resultado` de siempre.
3. **Las batallas sin ningún humano se resuelven con la tirada de números** en el propio relé, en el acto, sin pasar por Render.
4. **Todos los tipos usan el mismo campo y los mismos bloques.** Caravanas, pueblos y avanzadas son casi la batalla básica; solo el asedio
   añade algo grande (la muralla). El orden: bandidos → columna contra columna → caravanas, pueblos y avanzadas → asedio.
5. **Lo primero que se puede probar es una batalla contra bandidos que se manda, aunque sea fea** (fase 0).

---

## 1. Decisiones de Víctor (2026-12-09)

| # | Pregunta | Decisión | Dónde está |
|---|---|---|---|
| 1 | Batallas sin ningún humano | «yo lo resolvería con números»: la tirada de siempre, dentro del relé | §3.11 |
| 2 | Batallas con humanos en las que no entra ninguno | «como dices»: se espera 60 s y se juega en tiempo real con la IA | §3.8 |
| 3 | Atacar a alguien desconectado | «no te pueden atacar desconectado… solo pueden atacar elementos que estén presentes». Comprobado, con sus excepciones | §2.4 |
| 4 | Conquest | «no usan conquest»: es una solución provisional y más simple, mientras Conquest se termina | encuadre y §6 |
| 5 | Dónde corre | «levantarlo en render»: el servidor de batallas en Render; el relé, junto al motor | §4.2 |
| 6 | Orden de los tipos | «me parece bien» | §3.10 y §5 |
| 7 | El héroe | El aura de general en su primera escuadra | §3.7 |
| 8 | El asedio | Como se propuso: puertas que rompe la infantería, bonus en la muralla y la plaza central como objetivo | §3.10 |
| 9 | Cuántos héroes entran | «mismas reglas que conquest»: 5 por bando, y 15 en un asedio o una avanzada. Comprobado | §2.1 y §3.8 |
| 10 | Premio al buen mando | Como mucho +15 puntos de victorias frente a los números con la misma IA | §5 y §6 |
| 11 | Bandidos | Milicia primero | §3.8 |
| 12 | Tropas de tiro en cuerpo a cuerpo | «ya hay toda la data… no hay que inventar más»: como en Conquest, no tienen cuerpo a cuerpo. Comprobado | §3.5 |
| 13 | Frenar cargas con las lanzas | Fuera de la primera versión | §3.4 |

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

---

## 3. La batalla: lo que manda el jugador y las reglas por debajo

El jugador ve un campo, sus escuadras como bloques formados y las del enemigo, y las manda. Por debajo, el servidor de batallas calcula el
contacto, el daño y la moral con estas reglas. No hay colliders ni soldados sueltos.

Todas las cifras son un **primer borrador** que se ajusta jugando (§5). Las reglas corren **solo** en el servidor de batallas, que es el
único que decide. Usan números de coma flotante, en metros y segundos, y un azar con semilla (sacada del `battle_id`) para poder repetir una
batalla en las pruebas. El cliente solo pinta.

### 3.1 El campo

- **Un rectángulo llano de 240 × 160 m, siempre.** Cada bando tiene su franja de despliegue en un extremo. No hay relieve, bosque ni ríos:
  eso se queda para Conquest. Solo el asedio añade muralla y edificios (§3.10).
- **Despliegue:** hay una fase de preparación. En la fase 0 dura 15 s, el despliegue es automático (en línea, en el orden del ticket) y
  solo se puede cambiar la formación. Desde la fase 1, cada humano coloca sus bloques dentro de su franja durante 60 s, o hasta que todos
  los humanos del bando digan «listo».
- **Duración máxima:** la del ticket menos un margen: 10 min normalmente y 25 en un asedio o una avanzada. Si se acaba el tiempo, gana el
  defensor (`tiempo_agotado`).
- **Sin pausa:** el mundo es compartido.

### 3.2 El bloque

Cada escuadra es **un bloque**: un rectángulo con centro, rumbo, columnas × filas y sus soldados.

- **Formaciones** (las familias del motor; cada escuadra solo puede tomar las de su `formaciones_permitidas`):

  | Formación | Filas | Separación (lateral × entre filas) | Efecto |
  |---|---|---|---|
  | línea | 3 | 1,0 × 1,2 m | la de referencia |
  | muro de escudos | 4 | 0,8 × 1,0 m | bloqueo frontal ×1,5; velocidad ×0,6 |
  | testudo | cuadrado | 0,8 × 0,8 m | acierto a distancia recibido ×0,2; cuerpo a cuerpo ×0,8; velocidad ×0,5 |
  | cuña | estrecha (frente = n/5) | 1,0 × 1,2 m | carga ×1,3 |
  | dispersa | 2 | 2,0 × 2,4 m | acierto a distancia recibido ×0,5; cuerpo a cuerpo ×0,7 |

  Al perder hombres, el bloque mantiene el frente y pierde filas.
- **Velocidad** en m/s: andando, `velocidad / 20` (la del catálogo: 1,5 la infantería de 30); corriendo, ×2,2. Gira a 30° por segundo (45° la
  caballería). Va en línea recta.
- **Aliados:** dos bloques amigos **pueden solaparse**.
- **Cambiar de formación** tarda 3 s, y mientras dura el bloque recibe un 25 % más de daño.

### 3.3 Contacto: todo con geometría

- **Hay contacto** cuando el borde de un bloque está a 1 m o menos del de un enemigo. El que se mueve se para y los dos quedan **trabados**.
- **El lado** se mide con el ángulo desde el frente del bloque tocado: hasta 45°, **frente**; de 45° a 135°, **flanco**; más, **retaguardia**.
- **Cuántos luchan:** `combatientes = min(soldados, ⌊ancho del contacto / separación⌋)`. Lucha la primera fila. En el catálogo todas las
  tropas de cuerpo a cuerpo tienen `alcance` 2, así que no hay datos para dar segunda fila a las lanzas, y no se inventan. Flanquear rinde
  porque el bloque tocado no gira y pelea con menos frente útil.
- **Salir del contacto:** un bloque trabado que se mueve se desengancha, pero los 3 primeros segundos recibe golpes por la retaguardia.

### 3.4 Daño cuerpo a cuerpo

En cada paso de 250 ms, cada bloque trabado hace daño a cada enemigo con el que está en contacto:

```
golpes      = combatientes × 0,25 s / cadencia
dañoGolpe   = Σ tipo  max(0,05·d, d − max(0, defensa_B − penetración_A)) × (1 − min(alivio_B, 75 %))     // la fórmula de Conquest
daño        = golpes × dañoGolpe × acierto(0,6)
            × lado        (frente 1 · flanco 1,5 · retaguardia 2)
            × bloqueo     (solo de frente: 1 − bloqueo_B / (bloqueo_B + 500))
            × carga       (1 + bonusCarga, los 3 s siguientes al impacto)
            × nivel       (1 + 0,03 × nivel_A)
            × moral       (vacilante 0,85)
            × día         (1 ± varianzaCombate, una tirada por bloque al empezar)
bajas_B     = ⌊(daño acumulado en B) / vida_B⌋
```

- **Las cifras** (vida, daño, penetración, defensa, alivio, bloqueo, cadencia y alcance) salen de `TROPAS_RECLUTABLES.combate`, en los
  datos de juego del motor (`/v1/datos/<versión>`).
- **Carga:** cuenta si el bloque corrió 15 m o más en los 4 s anteriores al contacto. `bonusCarga` es 1,0 en la caballería y 0,3 en la
  infantería. Frenar una carga con las lanzas queda **fuera de la primera versión** (decisión 13).
- **Escala:** 25 milicianos contra 25, en línea y de frente, causan unas 0,29 bajas por segundo. Un choque de igual a igual dura uno o dos
  minutos y lo decide la moral: hay tiempo para mandar un segundo bloque al flanco.

### 3.5 A distancia, y las tropas de tiro en cuerpo a cuerpo

Sin proyectiles. Un bloque con `municion` que no está trabado y tiene un enemigo a su `alcance` dispara al objetivo ordenado, o al más
cercano:

```
disparos  = soldados × 0,25 s / cadencia        // gastan munición
aciertos  = disparos × precisión/100 × distancia (1 hasta la mitad del alcance, 0,5 en el máximo) × formación del objetivo
daño      = aciertos × dañoGolpe × lado × bloqueo (solo de frente) × nivel × día
```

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

### 3.6 Moral y desbandada

Cada bloque tiene una moral de 0 a 100, que empieza en la `moral` del ticket (hoy 100). La **disciplina** escala las pérdidas:
`× (1,2 − 0,1 × tier)`, con el `tier` del catálogo.

| Causa | Efecto |
|---|---|
| Bajas | −150 × (bajas del paso / soldados al empezar) |
| Trabado por el flanco o por la retaguardia | −2 o −4 por segundo |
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

- **Cada humano manda los bloques de sus escuadras** (las de su `heroe_id`) y ve los de todos.
- **Un mercenario de Séquito** (`comandante_id`) lo manda su comandante si está en la batalla. Si no, la IA.
- **Los héroes bot y las escuadras sin héroe** (guarniciones, escoltas, carreteros y bandidos) los maneja la IA de su bando.
- **Entran todos los héroes del ticket** (decisión 9). La capacidad del motor (5, o 15 en un asedio o una avanzada) ya frena a quien se une
  después.
- **Un humano que no está** (aún no ha entrado o se le cayó la conexión): sus bloques **mantienen la posición**, devuelven los golpes y
  disparan al enemigo más cercano a su alcance. Puede entrar o volver con su token mientras dure la batalla. No se manda `salida`.
- **Si no entra ningún humano** de los que hay en el ticket, se espera **60 s** y la batalla empieza en tiempo real con la IA, para que
  puedan entrar a mitad (decisión 2).
- **La IA**, simple:
  - **los bandidos de un campamento**: 1, 2 o 3 bloques de milicia, de 10, 15 y 20 hombres por bloque según el nivel (decisión 11). Esperan
    delante del campamento y cargan contra el más cercano cuando se acerca a 40 m;
  - **los demás defensores** forman delante de lo que defienden y atacan lo que entre en su radio;
  - **un atacante bot** avanza en línea y ataca al más cercano.
- **Quien se une después** aparece por el borde de su bando. Si llega en los últimos 30 s, no se despliega (`desplegados = 0`).

### 3.9 El final

- **Gana un bando** cuando el otro no tiene ningún bloque firme ni vacilante: `aniquilacion`.
- **En un asedio**, también si el atacante toma la plaza central: `objetivos_capturados` (§3.10).
- **Si se acaba el tiempo**, gana el defensor: `tiempo_agotado`.
- **El resultado** lleva `porEscuadra` (desplegados, supervivientes y muertos, una entrada por cada escuadra del ticket y de las
  incorporaciones) y `porHeroe` (`participo` y `derrotado`). Los bandidos de un campamento no van, porque no estaban en el ticket. El
  servidor comprueba el checklist de §2.3 antes de mandarlo.
- **El informe:** con servidor, el motor emite `evento_pve.aplicada` o `batalla.aplicada` (con `ganaElAtacante`) y el botín. El cliente arma
  el informe con eso y con las bajas por escuadra que le manda el servidor de batallas al acabar.

### 3.10 Cada tipo de batalla: qué añade y en qué orden (decisiones 6 y 8)

Por el encuadre (es provisional y más simple que Conquest), cada tipo añade **lo mínimo** sobre la batalla básica:

| Orden | Tipo | Qué añade | Cómo se gana |
|---|---|---|---|
| 1 | **Campamento de bandidos** | El campamento como decorado y la plantilla de bandidos | Aniquilación; el tiempo, para el campamento |
| 2 | **Columna contra columna** | Humanos en los dos bandos y varios por bando, cada uno con su token; los mercenarios con su comandante | Aniquilación; el tiempo, para el defensor |
| 3 | **Caravana** (disputa, aguante y acoso) | Los carros como decorado detrás de los defensores. **No hay reglas de carros en el campo**: si gana el atacante, el resultado nombra en `carros_perdidos` los últimos ⌈n/2⌉ carros de cada caravana, la misma regla que con números (`carros_a_perder` en `caravana.rs`). El motor necesita esa lista: con el camino de Unity, una lista vacía es «no se pierde ninguno» | Aniquilación; el tiempo, para el defensor |
| 3 | **Saqueo de pueblo** y **avanzada** | Solo la guarnición de serie como defensora y un decorado. **No hay objetivo que tomar ni trazado por etapa** | Aniquilación; el tiempo, para el defensor |
| 4 | **Asedio** | La muralla del `SettlementBattleSnapshot`: las celdas en pie no se cruzan. Las puertas son tramos con vida que solo daña la infantería pegada a ellos. Un bloque cuyo camino corta la muralla va por la puerta abierta más cercana (un solo punto de paso, sin buscar caminos). Los defensores sobre la muralla tienen +25 % de defensa y no pierden moral por flanco. Los edificios son obstáculos rectangulares. Hay una plaza central que tomar | La plaza central (atacantes en ella y ningún defensor durante 60 s), aniquilación o el tiempo, para el defensor |

### 3.11 Las batallas sin ningún humano (decisión 1)

Si en el ticket no hay ningún participante humano (`es_bot` en todos, o solo escuadras sin héroe), **el relé la resuelve con números en el
acto**, sin pasar por Render, y libera el puerto enseguida:
- **el poder de cada bando**, con la fórmula del combate con números y el `poderBase` de los datos de juego; los bandidos de un campamento,
  con el poder de su nivel;
- **una tirada** `poder × (1 ± varianza)` por bando; el empate lo gana el defensor;
- **las bajas**: un 5 % al ganador y un 25 % al perdedor, repartidas por escuadra y redondeadas para que cuadren con los autorizados;
- en una caravana, los `carros_perdidos` de §3.10;
- `razon`, `aniquilacion` (o `tiempo_agotado` si gana el defensor) y una duración de 1 s.

`aplicar_resultado` pone el resto: botín, conquista, heridos y la mitad del carro.

---

## 4. La arquitectura

### 4.1 Por qué no todo en el navegador

Un navegador no puede entregar un resultado al motor: su sesión no manda mensajes de batalla (`rol_no_permitido`). Darle la cuenta de
servidor de batalla sería dejar que cualquiera falsee cualquier batalla de la partida. Y si el navegador no entrega el resultado, la
batalla la resolvería el motor con números y mandar no serviría de nada. Por eso, como en Conquest, decide un servidor de batalla aparte, y
el navegador pinta y pide.

### 4.2 Las dos piezas, y por qué hacen falta dos con Render (punto 5)

**Lo que hay en Render y no casa con el lanzador:**
- Un *web service* de Render recibe el tráfico público en **un solo puerto** (`PORT`, 10000 por defecto), detrás de `https`/`wss` en
  `<nombre>.onrender.com`, y los clientes entran **sin número de puerto**. Puede escuchar en más puertos, pero solo para otros servicios
  de Render de la misma región, por la red privada. Un servicio gratis ni siquiera puede recibir por la red privada.
- El lanzador quiere **un proceso por batalla en su propio puerto** (`--puerto <n>`, de `LANZADOR_PUERTOS`, sin repetir), y publica
  `LANZADOR_HOST:<n>` a los jugadores.
- El lanzador habla con el motor **sin cifrar** (`ws://` y HTTP sobre TCP). Desde Render solo llegaría a un motor que estuviera también en
  Render, por la red privada.

Solo con configuración, el lanzador no puede vivir en Render y servir varias batallas por un único puerto `wss`. **Sin tocarlo, la
alternativa más simple es partir el servidor de batalla en dos**:

1. **El relé** (`servidor-batalla/rele.ts`). Corre **junto al motor**, donde hoy corre el lanzador para Conquest, con
   `LANZADOR_PROCESO=node` y `LANZADOR_ARGUMENTOS=<repo>/servidor-batalla/rele.ts`. El lanzador lo arranca una vez por batalla:
   1. Lee el `ticket` y la `asignacion` del socket local (Protobuf delimitado, como `EnlaceLanzador.cs`).
   2. **Sin ningún humano** (§3.11), resuelve con números, manda `inicio` y `resultado`, espera los acuses y sale.
   3. **Con humanos**, abre una conexión **saliente** `wss` al servidor de batallas de Render. Le pasa el ticket, la asignación y las
      incorporaciones, y recibe el `inicio` y el `resultado`, que entrega al lanzador. Cuando llega el acuse, sale.
   4. Ignora `--puerto`: no escucha nada.
2. **El servidor de batallas** (`servidor-batalla/servidor.ts`), **un único proceso Node en un web service de Render**, con todas las
   batallas a la vez y un solo puerto público. Enruta por `battleId`:
   - `wss://<nombre>.onrender.com/rele/<battleId>`: el relé, con un secreto compartido entre los dos (`SECRETO_RELE`, en el entorno de los dos).
     No es ninguna credencial del motor.
   - `wss://<nombre>.onrender.com/batalla/<battleId>`: los jugadores, con el token de su héroe (§4.3).
   - Hace correr las reglas de §3 a 4 Hz para cada batalla.

**Qué acaba en `asignacion_propia`:** `host` = `LANZADOR_HOST` = `<nombre>.onrender.com`; `puerto` = el número que el lanzador tomó de
`LANZADOR_PUERTOS`, que nadie escucha; y `protocolo` = `"udp"`, fijo. **El cliente web solo usa el `host`** y entra en
`wss://<host>/batalla/<battleId>`. `LANZADOR_PUERTOS` queda como el tope de batallas a la vez (por ejemplo, `7777-7826` para 50), sin abrir
ningún puerto.

**Por qué así:**
- El motor no se expone: el relé solo hace conexiones salientes, y la cuenta de servidor de batalla se queda con el lanzador, junto al motor.
- Vale esté donde esté el motor. Si el motor estuviera también en Render, el lanzador y el relé irían con él, en su mismo servicio o como un
  *background worker* que le habla por la red privada.
- Si el relé y Render están en la misma máquina (desarrollo), todo funciona igual con `ws://localhost`.

**Lo que hay que saber de Render:**
- Un web service **gratis se duerme** tras un rato sin tráfico y tarda en despertar. El relé reintenta la conexión, y el plazo de inicio
  (5 min) da margen, pero el primer jugador esperaría. Una instancia de pago no se duerme.
- **Un despliegue o un reinicio** del servicio corta las batallas en curso: vencen como `fallida`, sin castigo.

**Cómo se sabe que funciona:**
- **En local:** una prueba de punta a punta con un motor con `batallas_en_unity`, el lanzador apuntando al relé y el servidor de batallas
  en `localhost`. Un cliente de prueba entra con el token, manda sus bloques contra el campamento y el motor aplica el resultado. Es la
  prueba de `crates/lanzador/tests/lanzador.rs`, con órdenes de verdad.
- **Además:** una batalla de bots que se resuelve con números sin tocar Render.

### 4.3 El protocolo entre el cliente y el servidor de batallas

Es propio de este repo (`servidor-batalla/protocolo.ts`, que el cliente importa), fuera del contrato del motor. Va por JSON y lleva la
versión en un campo `v`.

- **Entrar:** el primer mensaje es `{ v, entrar: { token } }`, en `/batalla/<battleId>`. El token dice qué héroe es y qué bloques manda. La
  última conexión de un héroe se queda el mando.
- **Del servidor:**
  - `campo` al entrar: el tipo, la fase, el plazo, los decorados, la muralla, los bloques y cuáles mandas;
  - `paso` 4 veces por segundo, con los bloques que cambian;
  - `fin`, con el ganador, la razón y las bajas por escuadra.
- **Del cliente:** `orden { id, bloques[], accion }`, con estas acciones:
  - `desplegar { x, y, rumbo }`, en la preparación;
  - `mover { x, y, rumbo?, correr }`;
  - `atacar { bloque, correr }`;
  - `formacion { familia }`;
  - `alto`;
  - `retirada`;
  - `listo`.

  Cada orden recibe `ok` o un rechazo con su código (`no_es_tuyo`, `huyendo`, `formacion_no_permitida`, `fuera_del_campo`,
  `fuera_de_la_franja` o `acabada`).

### 4.4 El cliente

- **`src/batalla/`**:
  - `conexion.ts`: el `wss` con `asignacion_propia`.
  - `estado.ts`: interpola entre los dos últimos pasos. Es puro, con vitest.
  - `vista.ts`: una escena de three.js con cámara de general. En la fase 0, rectángulos con una flecha de rumbo; en la fase 1, figuras
    instanciadas (`mundo3d/figuras.ts`) con su estandarte y su barra de moral.
  - `mando.ts`: qué orden sale de cada gesto, como en un Total War:
    - clic o recuadro para seleccionar;
    - clic derecho en el suelo para mover; arrastrar fija el frente;
    - clic derecho en un enemigo para atacar; doble, corriendo;
    - F1-F4 para la formación.
  - `hud.ts`: las tarjetas de escuadra, Alto, Retirada, Listo, el reloj y los avisos.
- **El flujo:** «Atacar» o «Unirse» → llega `asignacion_propia` → se abre la vista. Cerrarla no para la batalla, y la ficha gana «Volver a
  la batalla». Si te atacan, sale un aviso con «Entrar en la batalla». Al acabar, el informe.
- **El cliente no decide nada:** lo pinta y lo pide.

### 4.5 Lo que no se toca

El motor queda como está. Solo cambia la **configuración**:
- la partida se crea con «batallas en Unity»;
- el lanzador lleva `LANZADOR_PROCESO=node`, `LANZADOR_ARGUMENTOS` con el relé, `LANZADOR_HOST` con el nombre de Render y
  `LANZADOR_PUERTOS` con el tope de batallas;
- el relé y Render llevan `SECRETO_RELE`.

---

## 5. Fases

Cada fase se puede jugar. Respecto a la versión anterior se recortan, por el encuadre:
- **el lugar** (relieve, bosque y ríos): fuera, el campo es siempre llano;
- **las reglas de carros** de las caravanas;
- **el objetivo y el trazado** del pueblo y de la avanzada;
- **los grupos** con Ctrl+número.

| Fase | Qué se hace | Qué se ve | Cómo se sabe que está hecha |
|---|---|---|---|
| **0. Una batalla contra bandidos que se manda, aunque sea fea** | Las reglas mínimas (mover, contacto, cuerpo a cuerpo, moral y final), el relé con la resolución con números de las batallas sin humanos, el servidor de batallas, el protocolo, y la vista con rectángulos para seleccionar, mover, atacar y dar el alto. Todo en local. Mientras tanto, las batallas con humanos de otros tipos se juegan en el mismo campo, sin sus añadidos | Atacas un campamento, mueves tus bloques, rodeas a los bandidos, huyen y el campamento cae en el mapa | La prueba de punta a punta de §4.2 y que Víctor la juegue contra un motor local |
| **1. Que se sienta Total War, y en Render** | Formaciones, correr y cargar, tiro, desengancharse, despliegue a mano, el aura del héroe, figuras, HUD con moral y avisos. El servidor de batallas en Render | La batalla de bandidos con buen aspecto, jugable desde cualquier sitio | Víctor la juega y le gusta. Un batch IA contra IA da como mucho +15 puntos de victorias frente a los números (decisión 10) |
| **2. Columna contra columna** | Varios humanos por bando y en los dos bandos, los mercenarios con su comandante, las incorporaciones y el aviso de «te atacan» | Dos jugadores se enfrentan, cada uno con lo suyo | Una prueba con dos clientes que mandan a la vez y una partida entre dos personas |
| **3. Caravanas, pueblos y avanzadas** | Los decorados, la guarnición como defensora y los `carros_perdidos` | Asaltar una caravana o saquear un pueblo | El motor acepta el resultado en cada contexto y aplica sus consecuencias |
| **4. Asedio** | Muralla, puertas, edificios, el bonus en la muralla y la plaza central; hasta 15 héroes por bando | El asalto a una plaza | Una conquista aplicada tras un asedio jugado, y fluido con 40 bloques |

---

## 6. Riesgos

- **Todas las batallas de la partida pasan por el relé.** Si el lanzador o el relé fallan, ningún combate se resuelve, y vencen como
  `fallida` sin castigo a los 5 min. Con humanos, también dependen de que Render esté arriba.
- **Los puertos ya no son un problema.** Las batallas sin humanos se resuelven en el acto y sueltan su puerto enseguida. Las demás ocupan un
  número de `LANZADOR_PUERTOS`, que solo es un tope y se puede subir con la configuración.
- **Render:** un servicio gratis que se duerme retrasa el primer arranque, y un despliegue corta las batallas en curso (§4.2).
- **No convive con Conquest** en la misma partida: el lanzador arranca siempre el mismo ejecutable y reclama todo ticket. Está decidido: estas
  partidas no usan Conquest (decisión 4).
- **La economía:** con buen mando se gana más que con números. Lo acota la decisión 10 (como mucho +15 puntos) y lo frena la ventana de 24 h
  del botín. Por el camino de Unity la experiencia es fija por escuadra (4 si gana y 2 si pierde).
- **La latencia entre dos jugadores:** una orden se aplica en el paso siguiente (entre 250 ms y la ida y vuelta). Con bloques que tardan
  segundos en llegar pesa poco, pero hay que medirla en la fase 2.
- **El asedio** es la pieza más grande. Va el último y en su versión mínima.

---

## 7. Lo que sigue abierto

1. **¿Dónde corre el motor en producción?** Decide dónde va el lanzador con el relé, que siempre va junto al motor (§4.2). Si el motor está
   en Render, los dos van en su servicio o en un *background worker* a su lado. Si está en otra máquina, van en esa máquina.
2. **¿Instancia gratis o de pago en Render?** La gratis se duerme y el primer jugador esperaría a que despierte. Recomiendo una de pago
   desde que se juegue en serio (fase 1); para probar, vale la gratis.

Los puntos 3, 9 y 12 no dejan nada abierto: el código confirma la presencia (§2.4) y las capacidades (§2.1), y las tropas de tiro no tienen
cuerpo a cuerpo en ningún sitio (§3.5).

---

## 8. Lo que no cambia

- El motor entero: núcleo, proto, acceso, lanzador y servidor.
- Cuándo se puede atacar, y a quién: solo a lo que está presente (§2.4).
- Las consecuencias (`aplicar_resultado`): botín, objetos, heridos, mitad del carro, carros de la caravana, conquista y experiencia.
- Las partidas sin «batallas en Unity», que siguen resolviendo todo con números.
