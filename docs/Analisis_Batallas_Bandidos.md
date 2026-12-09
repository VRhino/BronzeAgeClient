# Batallas tácticas contra bandidos: análisis y propuesta

Fecha: 2026-12-09, revisado el mismo día. Estado: **análisis**, no hay nada implementado.

Petición de Víctor: «meter en Bronze Age Client las batallas pero una versión simplificada de la de Conquest, más parecida a la de los Total
War que la que tenemos en Conquest, más resolución matemática que resolución por colliders, de momento solo los bandidos».

**Restricción (Víctor, en la revisión):** «tiene que ser sin tocar el motor, tiene que ser algo puro del cliente o un punto externo como hace
Conquest». Nada de cambios en el núcleo, el proto ni el lanzador de `BronzeAge`. Lo que ya existe (el ciclo de `Batalla`, los tokens, el
`BattleResult` y `aplicar_resultado`) se usa tal cual, con el contrato actual.

Fuentes revisadas:
- **Conquest** (`Conquest_prototype` acedcb60): `Docs/Mechanics/DamageMechanics.md`, `Formations.md`, `UnitEngageSystem.md`,
  `BodyblockSystem.md`, `Docs/GDD.md`, `Docs/Tropas_Del_Motor.md`, `Docs/Arquitectura/28_Del_Mundo_A_La_Batalla_2026-11-13.md`,
  `Assets/Scripts/Combat/DamageFormula.cs` y `HitDirection.cs`; para la conexión, `Assets/Scripts/Net/EnlaceLanzador.cs`, `ArranqueRed.cs` y
  `Assets/Scripts/Mundo/UI/PantallasDeMundo.Batalla.cs`.
- **Motor** (`BronzeAge` fefe4014): `Docs/Mechanics/Combate.md` (§3, §4 y §7.2), `Batalla_Unity_Ciclo.md` (§2, §6, §8, §8.8 y §9),
  `Docs/Coordinacion/05_Contrato_de_Sesion.md` §9, `Generacion_Del_Mundo.md` §13 (`CAMPAMENTOS_BANDIDOS`), `Heroe_Y_Tropa.md`
  (`TROPAS_RECLUTABLES.combate`), `Reloj_Y_Eventos.md`, `proto/bronzeage/v1/battle.proto` y `session.proto`, `crates/nucleo/src/nucleo/batallas.rs`,
  `crates/servidor/src/sesion.rs`, `crates/acceso/src/lib.rs` y `crates/lanzador/src/{lib,mentira}.rs`.
- **Cliente** (este repo, 0.255.16): `src/main.ts` (ficha del campamento, `atacar` y `ORDEN_DEL_CLIC`), `src/ui/panelBatalla.ts`,
  `src/ui/informeCombate.ts`, `src/contrato/` (incluido `gen/bronzeage/v1/session_pb.ts` y `battle_pb.ts`), `src/apiCliente.ts` y
  `docs/Mundo_3D.md`.

---

## 0. La recomendación, en corto

1. **Vía B: un servidor de batalla externo, como Conquest, escrito en TypeScript en este repo** (`servidor-batalla/`). No se toca el motor:
   el **lanzador que ya existe** (`bronzeage-lanzador`) lo arranca como arranca a Conquest, con `LANZADOR_PROCESO=node` y nuestro script en
   `LANZADOR_ARGUMENTOS`. Recibe el ticket y la asignación por el socket local, simula la batalla y devuelve `inicio` y el `BattleResult`, que
   el motor aplica con su `aplicar_resultado` de siempre.
2. **El servidor de batalla es el único que decide.** El cliente web se conecta a él por WebSocket con el token de su héroe
   (`Batalla.asignacion_propia`, que ya le llega), mira la batalla y manda órdenes. Este tráfico es un protocolo propio de este repo, fuera
   del contrato del motor, igual que el tráfico de red de Conquest.
3. **El modelo de batalla (§3) no cambia:** bloques con frente, flancos y retaguardia, contacto con geometría, daño por fórmula y moral, en
   pasos de 250 ms. Lo que dependía del motor desaparece: ya no hace falta trabajar solo con enteros, ni guardarlo en la foto o en el diario.
4. **La vía A (todo en el navegador) no sirve para que la batalla cuente**: un cliente de jugador no puede entregar un resultado al motor
   (`rol_no_permitido`), y darle una cuenta de servidor sería regalar a cualquiera el poder de falsear todas las batallas de la partida. Solo
   valdría como **recreación** de un resultado que el motor ya decidió con números (§4.1).
5. **El precio de la vía B:** la regla de partida `batallas_en_unity` manda **todas** las batallas de la partida a un servidor, no solo las de
   bandidos. Nuestro servidor tiene que resolver también las demás. En la primera versión lo hace con una **autorresolución con números**
   (§3.10). Mezclarlo con Conquest en la misma partida no es fiable sin tocar el lanzador (§6).
6. **Primera versión:** el ataque de un humano a un campamento de bandidos se juega táctico. Todo lo demás (bots, columnas, caravanas,
   asedios) se resuelve con la autorresolución. Se calibra contra el combate con números (±10 puntos de victorias), para que la economía no
   cambie.

---

## 1. Conquest hoy: qué es esencial y qué depende de la física

Conquest es un juego de escuadras de 3 contra 3 en Unity 6 con DOTS: el jugador maneja a su héroe en tercera persona y da órdenes a sus
escuadras. Cada soldado es una entidad con su NavMesh, su collider de arma y su animación.

**Cómo se resuelve hoy un choque en Conquest:**
- **Movimiento:** cada escuadra tiene una formación (una rejilla de huecos). Cada soldado va a su hueco por NavMesh, con evitación ORCA entre
  aliados (`UnitNavMeshSystem`, `UnitAvoidanceSystem`).
- **Contacto:** un anillo de huecos de contacto alrededor del objetivo (`MeleeContactRing`) y repulsión física entre enemigos
  (`UnitBodyblockSystem`, que empuja con `agent.Move`).
- **Golpe:** el arma abre una ventana de golpe ligada a la animación. Si su collider toca al enemigo, se crea un `PendingDamageEvent`, como
  mucho uno por tajo. Si el golpe toca antes el collider del escudo, el escudo absorbe el daño.
- **Daño** (`DamageFormula.Compute`, una función pura): tres tipos (contundente, cortante y perforante). De cada uno se resta la defensa menos
  la penetración, pero siempre pasa al menos el 5 %. Después se aplica el alivio en porcentaje (con un tope del 75 %), el crítico, la
  variación del arma, la carga (según los metros de carrerilla), la dirección del golpe (frente, flanco o espalda, con daño extra), la
  altura (+10 % por metro) y la velocidad cinética.
- **A distancia:** proyectiles que vuelan, con dispersión según la precisión y la velocidad.
- **Moral:** no hay (GDD, línea 488: «No hay moral ni efectos derivados de esta en el MVP»).
- **Final:** por tiempo, por puntos de captura o por aniquilación. El resultado da, por escuadra, los desplegados, los supervivientes y los
  muertos.

| Se lleva a la versión simplificada | Se deja (depende de la física o no hace falta) |
|---|---|
| Las cifras de cada tropa, que ya vienen del motor (`combate`: vida, daño y penetración por tipo, defensa, alivio, bloqueo, cadencia, alcance, precisión y munición) | Collider del arma y ventana de golpe ligada a la animación |
| La fórmula de daño: resta plana por tipo con suelo del 5 % y alivio con tope del 75 % | El escudo como collider: pasa a ser una reducción del daño **frontal** según el `bloqueo` |
| La dirección del golpe: frente, flanco o espalda, con daño extra | Anillo de contacto, bodyblock, NavMesh y ORCA |
| La carga con bonus por carrerilla | Proyectiles que vuelan: se sustituyen por la tasa de acierto de una andanada |
| Las formaciones por familia, con las `formacionesPermitidas` del ticket | Héroe en tercera persona con estamina, habilidades y perks |
| El nivel de escuadra (+3 % por nivel, decisión del 2026-11-11) | Altura por metro, velocidad cinética y retroceso (vuelven en la fase 4 como relieve del lugar, ver §5) |
| Un resultado por escuadra (`porEscuadra`) | Puntos de captura y suministro, y el temporizador del 3 contra 3 |
| **Cómo se conecta: un proceso por batalla que arranca el lanzador del motor** y al que el cliente entra con su token | Netcode for Entities y UDP: nuestro servidor habla WebSocket |

Lo que **se añade**, porque Conquest no lo tiene y Total War sí: **la moral y la desbandada**. En un Total War la mayoría de las batallas
no se ganan matando a todos, sino haciendo huir al enemigo.

---

## 2. Bronze Age hoy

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

  El poder es exactamente el de `milicia_lanceros` (`poderBase` 2) con esos hombres. En el ticket, el motor los manda como **una escuadra
  de `milicia_lanceros`** sin dueño, de nivel 1 y con moral 100 (`batallas.rs:474`). Con una columna sin tropa no se puede destruir ni el
  campamento de nivel 1 (15 × 1,15 < 20).
- **El ciclo de batalla** (`Batalla_Unity_Ciclo.md`). Con la regla de partida `batallas_en_unity`, `atacar` no resuelve: abre una
  `Batalla`, que pasa por `convocando → asignada → en_curso → aplicada` con su ticket congelado. Mientras dura, la columna queda bloqueada
  (`batalla.bloqueado`) y la batalla va en el ámbito `BATALLA:<uuid>`. Al llegar el `BattleResult`, **`aplicar_resultado`** aplica todas las
  consecuencias (§9): heridos, `cantidad = supervivientes`, experiencia (4 por victoria y 2 por derrota), botín de bandidos, mitad del carro,
  chatarra y experiencia de Facción. El contexto `campamento_bandidos` ya existe en el proto.
- **El reloj** va por eventos, sin tick. El reloj de mundo es el de pared multiplicado por un factor: ×1 en producción y ×N en las pruebas y
  el batch.

### 2.2 En el cliente

- **Atacar bandidos.** La ficha del campamento (`main.ts`, ficha de `campamento`) manda `atacar { objetivo: campamento }`. Sin servidores de
  batalla, el motor responde con el resultado ya hecho y el cliente avisa con «Campamento destruido…» o «El campamento aguanta…». El informe
  (`informeCombate.ts`) se arma con los hechos `combate.campamento_destruido` y `combate.ataque_campamento_fallido`.
- **Las batallas de Unity** solo se ven como una ficha (`panelBatalla.ts`: estado, bandos, «Unirse») y una maqueta en el mapa (espadas
  cruzadas, `docs/Mundo_3D.md`). **El cliente web no puede entrar en ellas**: para jugarlas hace falta el ejecutable de Conquest.
- En el código aparecen `batalla`, `ejercito` y `formacion` (`ORDEN_DEL_CLIC`). Son entidades del **mapa estratégico**, no de un campo de
  batalla: `formacion` es un ejército que se está formando, no una formación táctica.
- **No hay ninguna vista táctica.** Lo más cercano es three.js 0.170 en `src/mundo3d/` (cámara, terreno, figuras y maquetas), que se puede
  reutilizar.
- **El contrato generado ya trae todo lo que hace falta para la vía B:** `Batalla.asignacion_propia` (`battle_pb.ts`) y los mensajes del
  socket local entre el lanzador y el proceso, `MensajeParaProcesoDeBatalla` y `MensajeDeServidorDeBatalla` (`session_pb.ts`), con
  `@bufbuild/protobuf` 2.16.

### 2.3 Cómo entra hoy un servidor de batalla (comprobado en el código)

- **La cuenta.** Un servidor de batalla es una cuenta de acceso marcada `servidor`. Solo se da de alta con `POST /v1/registro` y el código
  `CODIGO_REGISTRO_SERVIDORES` del motor (`crates/acceso/src/lib.rs`). Su token **solo** abre la sesión `CLIENTE_SERVIDOR_BATALLA`, y la de un
  jugador solo abre `CLIENTE_UNITY` (`Acceso::identidad`).
- **La sesión.** Por ella llegan los tickets, las incorporaciones y los acuses, y salen `BattleServerAssignment`, `InicioBatalla`,
  `SalidaBatalla`, `BattleResult` y `TokensBatalla` (contrato 05 §9). **Un mensaje de batalla desde otra sesión se rechaza** con
  `rol_no_permitido`: «solo un servidor de batalla envía mensajes de batalla» (`crates/servidor/src/sesion.rs:574`).
- **El ticket se publica a todos los servidores conectados** y gana la primera asignación (`batalla.ya_asignada` para el resto).
- **El lanzador** (`crates/lanzador`, `Batalla_Unity_Ciclo.md` §8.8) es quien abre esa sesión. Reclama **todo** ticket que le llega si tiene
  un puerto libre, **sin mirar el contexto** (`Lanzador::ticket` y `asignacion`). Genera un token al azar por humano y pone en la instancia
  `LANZADOR_HOST`, el puerto y `protocolo: "udp"`, fijo. Después arranca `LANZADOR_PROCESO` con `LANZADOR_ARGUMENTOS` más
  `--batalla <uuid> --lanzador 127.0.0.1:<p> --puerto <n>`, y le habla por un socket TCP local con Protobuf delimitado. Reenvía al motor el
  `inicio`, las `salida` y el `resultado` del proceso, y repite lo que el motor no le acusó si se cae la sesión. Cualquier ejecutable vale:
  el «servidor de batalla de mentira» (`lanzador::mentira`) es el ejemplo del protocolo.
- **El jugador** recibe en el ámbito `BATALLA:<uuid>` su `asignacion_propia { instancia { host, puerto, protocolo }, token, expira_en_ms }`.
  Conquest lo lee ahí y se conecta directamente al proceso (`PantallasDeMundo.Batalla.cs:240-251`). **El motor nunca verifica el token**:
  lo compara el proceso.
- **El resultado** pasa el checklist de §8.5. Si cualquier comprobación falla, se rechaza entero: tiene que llegar de la asignación activa y
  con la revisión vigente; `porEscuadra` tiene que cubrir **exactamente** las escuadras de la batalla (también las incorporadas y las nunca
  desplegadas, con ceros) y `porHeroe` a los héroes que siguen dentro; en cada escuadra, `supervivientes + muertos = autorizados`; con
  `tiempo_agotado` gana el defensor; y la duración no puede pasar de `duracion_maxima_segundos`, que es 15 min (`BATALLA.duracionMinutos.resto`).
- **Plazos** (§6): hay 5 min para asignar, 5 min para empezar y la duración más 5 min para el resultado. Si no llega a tiempo, la batalla
  pasa a `fallida` **sin castigo**: se sueltan los candados y nadie gana ni pierde.
- **El interruptor** es la regla de partida `batallas_en_unity`, que se fija al crear la partida. Con ella, **todo `atacar` abre una
  batalla** (bots contra bots, columnas, caravanas, campamentos de bandidos, pueblos y avanzadas), y el asedio también, tras su convocatoria
  de 30 s. También la abre el acoso de bandidos a una caravana adjunta a una columna con un héroe sano (§2). Sin servidor que la reclame,
  ninguna se resuelve: todas vencen como `fallida`.

**Conclusión:** el motor ya tiene todo lo de **antes** y **después** de la batalla, y ya sabe hablar con un proceso externo que la juegue.
Faltan **la batalla misma** (la simulación), **el proceso** que la sirve y la vista en el cliente.

---

## 3. El modelo de batalla propuesto

Todas las cifras de esta sección son un **primer borrador**: se ajustan en la calibración (§5, fase 0). La simulación corre **solo** en el
servidor de batalla, que es el único que decide. Por eso basta con números de coma flotante de JavaScript, en metros, segundos y radianes.
Para poder repetirla en las pruebas, lleva un generador de azar con semilla (la semilla se saca del `battle_id`) y el diario de órdenes de
la batalla. El cliente no la reproduce: solo la pinta.

### 3.1 El campo

- **Un rectángulo llano de 240 × 160 m.** El atacante despliega en la franja sur (de 0 a 30 m) y los bandidos delante de su campamento, en el
  centro de la franja norte. En la primera versión no hay relieve ni obstáculos. La fase 4 añade el relieve del lugar a partir del artefacto
  de mundo (`BattleMapReference.mapa_id` es su hash), como Conquest.
- **El despliegue es automático:** las escuadras se ponen en línea, en el orden del ticket. Después hay **15 s de preparación** en los que
  solo se puede cambiar la formación.
- **Duración máxima:** 10 min de reloj, por debajo de los 15 min que permite el ticket. Si se acaba el tiempo, **aguanta el campamento**
  (`tiempo_agotado`, que el checklist exige con el defensor como ganador).

### 3.2 El bloque

Cada escuadra es **un bloque**: un rectángulo con centro, rumbo, columnas × filas y sus soldados. No hay soldados sueltos.

- **Geometría de cada formación** (las familias del motor):

  | Formación | Filas | Separación (lateral × entre filas) | Efecto |
  |---|---|---|---|
  | línea | 3 | 1,0 × 1,2 m | la de referencia |
  | muro de escudos | 4 | 0,8 × 1,0 m | bloqueo frontal ×1,5; velocidad ×0,6 |
  | testudo | cuadrado | 0,8 × 0,8 m | acierto a distancia recibido ×0,2; cuerpo a cuerpo ×0,8; velocidad ×0,5 |
  | cuña | estrecha (frente = n/5) | 1,0 × 1,2 m | carga ×1,3 |
  | dispersa | 2 | 2,0 × 2,4 m | acierto a distancia recibido ×0,5; cuerpo a cuerpo ×0,7 |

  Columna y cuadro quedan fuera, porque Conquest tampoco los tiene. El reposo no se usa en batalla. Al perder hombres, el bloque mantiene el
  frente y pierde filas.
- **Velocidad** en m/s: andando, `velocidad_mapa / 20` (infantería 1,5, arqueros 1,2, pesados 0,9 y caballería 4,2); corriendo, ×2,2.
  Gira sobre sí mismo a 30° por segundo (45° la caballería). Va en línea recta, porque en el campo llano no hace falta buscar camino.
- **Aliados:** en la primera versión dos bloques amigos **pueden solaparse**. Es una simplificación que se nota poco y ahorra resolver
  atascos.
- **Cambiar de formación** tarda 3 s. Mientras dura, el bloque está «reformándose» y recibe un 25 % más de daño.

### 3.3 Contacto: todo con geometría

- **Hay contacto** cuando el borde de un bloque está a 1 m o menos del rectángulo de un enemigo. El bloque que se mueve se para y los dos
  quedan **trabados**. No hay colliders: es la intersección de dos rectángulos girados.
- **Qué lado se toca:** se mide el ángulo, visto desde el frente del bloque tocado, hacia el centro del que toca. Hasta 45° es el
  **frente**, entre 45° y 135° el **flanco** y más de 135° la **retaguardia**. Un bloque puede estar trabado con varios enemigos a la vez,
  cada uno por su lado.
- **Cuántos luchan:** `combatientes = min(soldados, ⌊ancho del contacto / separación⌋ × filas que luchan)`. Luchan 1 fila (la primera), 2
  si la tropa tiene `alcance` de 3 o más (lanzas) y 3 las picas (falangitas). El ancho del contacto es el solape de los dos bordes
  enfrentados. Por eso flanquear rinde: el bloque tocado no gira y pelea con menos frente útil.

### 3.4 Daño (cuerpo a cuerpo)

En cada paso de 250 ms, cada bloque trabado hace daño a cada enemigo con el que está en contacto:

```
golpes      = combatientes × 0,25 s / cadencia
dañoGolpe   = Σ tipo  max(0,05·d, d − max(0, defensa_B − penetración_A)) × (1 − min(alivio_B, 75 %))     // la fórmula de Conquest
daño        = golpes × dañoGolpe × acierto(0,6)
            × lado        (frente 1 · flanco 1,5 · retaguardia 2)
            × bloqueo     (solo de frente: 1 − bloqueo_B / (bloqueo_B + 500))
            × carga       (1 + bonusCarga, los 3 s siguientes al impacto)
            × nivel       (1 + 0,03 × nivel_A)          // el mismo +3 % del combate con números
            × moral       (vacilante 0,85)
            × día         (1 ± varianzaCombate, una tirada por bloque al empezar)
bajas_B     = ⌊(daño acumulado en B) / vida_B⌋          // lo que sobra se queda acumulado
```

- **Azar:** una sola tirada por bloque al empezar (el «día bueno o malo» de esa escuadra), con el generador con semilla del servidor y en
  un orden fijo. El resto es valor esperado. Así se reproduce paso a paso y se prueba bien, pero dos batallas iguales no salen idénticas.
- **Carga:** cuenta si el bloque recorrió corriendo 15 m o más en los 4 s anteriores al contacto. `bonusCarga` es 1,0 en la caballería y
  0,3 en la infantería (×1,3 en cuña). En la primera versión, frenar una carga con las lanzas queda fuera (§7).
- **Comprobación de escala:** 25 milicianos en línea contra 25 (frente de 9) causan unas 0,29 bajas por segundo. Un choque frontal de igual
  a igual dura entre uno y dos minutos y lo decide la moral, no el aniquilamiento.
- **Las cifras de cada tropa** salen de `TROPAS_RECLUTABLES.combate` en los datos de juego que sirve el motor (`/v1/datos/<versión>`, la
  versión viene en el ticket). El servidor de batalla los baja como el cliente.

### 3.5 Daño a distancia

Sin proyectiles. Un bloque con `municion` mayor que 0, que no está trabado y que tiene un enemigo dentro de su `alcance`, dispara a su
objetivo (el ordenado o, si no hay, el más cercano):

```
disparos  = soldados × 0,25 s / cadencia        // gastan munición, uno por soldado y andanada
aciertos  = disparos × precisión/100 × distancia (1 hasta la mitad del alcance, 0,5 en el alcance máximo) × formación del objetivo
daño      = aciertos × dañoGolpe × lado × bloqueo (solo de frente) × nivel × día
```

Trabado en cuerpo a cuerpo, un bloque de tiro pelea con el 30 % de su daño. Las tropas de distancia del catálogo solo tienen el daño del
proyectil; es una pregunta abierta (§7).

### 3.6 Moral y desbandada

Cada bloque tiene una moral de 0 a 100. Empieza en la `moral` de su `SquadSnapshot` del ticket (hoy 100). La **disciplina** escala todas
las pérdidas de moral: `× (1,2 − 0,1 × tier)`, de modo que una leva de tier 1 pierde ×1,1 y una élite de tier 5 pierde ×0,7.

| Causa | Efecto |
|---|---|
| Bajas | −150 × (bajas del paso / soldados al empezar): perder un 10 % de golpe son −15 |
| Trabado por el flanco o por la retaguardia | −2 o −4 por segundo |
| Recibir una carga | −10 al impacto |
| Un aliado entra en desbandada a 40 m o menos | −5, una vez por aliado |
| Superado en contacto (enemigos trabados con él > 2 × los suyos) | −1 por segundo |
| El héroe propio a 30 m o menos | +1 por segundo, hasta su moral inicial |
| El bloque del héroe entra en desbandada | −10 a todos los suyos |
| Sin enemigos a 30 m o menos | +1 por segundo, hasta el 70 % de la inicial |

- **Estados:** **firme** con 50 o más; **vacilante** entre 25 y 50 (daño ×0,85); **en desbandada** por debajo de 25. Un bloque en
  desbandada huye corriendo hacia su borde, no obedece órdenes y no se defiende: quien lo persigue le pega por la retaguardia y él no
  devuelve golpes.
- **Rehacerse:** se recupera +2 por segundo sin enemigos a 30 m o menos. Al llegar a 40 vuelve a vacilante. Solo se puede rehacer **una vez**
  por batalla.
- **Salir del campo:** un bloque que llega a su borde (huyendo o con la orden de retirada) sale de la batalla. Sus supervivientes cuentan
  como vivos y vuelven a la columna. En un Total War el que huye no muere: aquí tampoco.

### 3.7 El héroe

En la primera versión, el héroe **va con su primera escuadra**, como el general de un Total War. No es un bloque aparte:
- da el aura de moral de §3.6;
- si su bloque se desbanda, los demás pierden moral;
- al acabar, `derrotado` = su bando pierde, como en el combate con números (queda herido).

Los +15 del héroe en el combate con números quedan representados por el aura, y la calibración los ajusta. **Si la columna no tiene
soldados vivos**, no hay batalla táctica: la decide la autorresolución (§3.10) y pierde, como hoy. Con los servidores encendidos ya no se
puede volver a los números del motor.

### 3.8 La IA

- **Bandidos** (`milicia_lanceros`, sin dueño, nivel 1): nivel 1, un bloque de 10; nivel 2, dos bloques de 15; nivel 3, tres bloques de 20.
  Son los mismos hombres y el mismo poder que hoy, repartidos desde la única escuadra del ticket. Esperan delante del campamento, mirando
  hacia donde llega el atacante. Cuando un enemigo se acerca a 40 m o menos, cargan contra el más cercano. En el nivel 3, el tercer bloque
  espera a que haya contacto y rodea para entrar por el flanco.
- **Las escuadras del jugador sin órdenes** (también si el jugador nunca se conecta, se desconecta o cierra la vista): mantienen su
  posición, devuelven los golpes si las trabaron y las de tiro disparan al enemigo más cercano que tengan a su alcance. La batalla sigue sin
  él y acaba igual. **No se manda `salida`**: el héroe sigue dentro y su resultado llega al final, como el de los demás.
- **Quien se une después** (`IncorporacionBatalla`: un campamento de bandidos admite a cualquiera como atacante) entra como bloques nuevos
  por el borde sur, con la misma IA. Si llega en los últimos 30 s, no se despliega: cuenta con todos sus hombres y `desplegados = 0`. El
  checklist lo permite.
- **Para el batch:** una IA de atacante simple: avanzar en línea y atacar al más cercano. Sirve para calibrar contra el combate con números.

### 3.9 El final

- **Gana un bando** cuando el otro no tiene ningún bloque firme ni vacilante: todos muertos, fuera del campo o en desbandada. La batalla
  acaba en ese paso, sin persecución. La razón es `aniquilacion` (no hay que inventar una «desbandada»: el contrato es el que es).
- **Si se acaba el tiempo**, gana el defensor con `tiempo_agotado`.
- **Resultado:** el proceso compone el `BattleResult` con `porEscuadra` (desplegados, supervivientes al cierre y muertos, una entrada por
  **cada** escuadra del ticket y de las incorporaciones) y `porHeroe` (`participo` y `derrotado` si su bando pierde). Comprueba él mismo el
  checklist de §2.3 antes de mandarlo. El lanzador lo reenvía y el motor lo aplica tal cual: si gana el atacante, el campamento cae con su
  botín por héroe; si gana el campamento, el atacante queda herido y pierde la mitad del carro. Lo de siempre.
- **El informe:** con servidor, el motor ya no emite `combate.campamento_destruido`, sino `evento_pve.aplicada` (con `ganaElAtacante`) y el
  botín. El informe del cliente se arma con eso y con las bajas por escuadra que el propio servidor de batalla le manda al acabar.

### 3.10 La autorresolución: todo lo que no es táctico

Con `batallas_en_unity` encendida, al servidor le llegan **todas** las batallas de la partida. Las que no se juegan tácticas (cualquier
contexto que no sea un campamento atacado por un humano con soldados vivos, o una batalla sin humanos) se resuelven **en el acto**, sin
esperar a nadie:

- **El poder de cada bando** es la misma fórmula que el combate con números: `Σ poderBase × cantidad × (1 + 0,03 × nivel) + 15 por héroe`,
  con `poderBase` sacado de los datos de juego. Para la plaza de un asedio se usa lo que el ticket trae de ella: sus defensores y su
  muralla en pie.
- **Una tirada** `poder × (1 ± varianza)` por bando. El empate lo gana el defensor.
- **Las bajas**: un 5 % al ganador y un 25 % al perdedor, repartidas por escuadra en proporción a sus hombres y redondeadas para que cuadre
  `supervivientes + muertos`.
- **Las consecuencias** las pone `aplicar_resultado`, que ya iguala el premio del camino de Unity con el de los números (botín de bandidos,
  conquista y mitad del carro). Lo que no se iguala está en §6.

Esta autorresolución es también la **IA contra IA de referencia** para calibrar la batalla táctica.

---

## 4. Las dos vías y el reparto

### 4.1 Comparación

| | **A. Todo en el navegador** | **B. Servidor de batalla externo, como Conquest** |
|---|---|---|
| **Cómo funciona** | La partida va sin servidores de batalla. `atacar` se resuelve con números al instante, como hoy, y el cliente **recrea** la batalla con el modelo de §3, guiada para acabar en el resultado que ya decidió el motor | La partida va con `batallas_en_unity`. El lanzador del motor arranca un proceso Node por batalla, que juega la batalla y entrega el `BattleResult` |
| **Quién decide** | El motor, con números. La batalla del navegador **no decide nada**: las órdenes no cambian quién gana ni las bajas | El proceso de batalla. El navegador solo pinta y pide |
| **Riesgo de trampa** | Ninguno, porque no decide nada. Si se quisiera que el navegador decidiera, haría falta darle una cuenta de servidor de batalla: con ella cualquiera podría asignarse **cualquier** batalla de la partida (también asedios y batallas contra otros jugadores) y mandar el resultado que quisiera. **Inaceptable** | Bajo: el jugador solo manda órdenes, que el proceso valida (que el bloque sea suyo, que no huya y que la formación esté permitida). Como mucho puede jugar bien. El token de entrada es de un solo héroe y una sola batalla, y lo compara el proceso |
| **Si el jugador se desconecta** | Nada: el resultado ya estaba aplicado. Al volver, ve el informe | La batalla sigue en el proceso con la IA de §3.8 y acaba igual. Puede volver a entrar con el mismo token mientras dure |
| **Cómo llega el resultado al motor** | No llega: lo decide el propio motor | Por el lanzador: el proceso manda `MensajeDeServidorDeBatalla.resultado` por el socket local y el lanzador lo reenvía por su sesión `CLIENTE_SERVIDOR_BATALLA` |
| **Credenciales** | Ninguna nueva | La cuenta de servidor de batalla del lanzador (`LANZADOR_NICK`, `LANZADOR_CLAVE` y `CODIGO_REGISTRO_SERVIDORES`), que ya existe y vive en el panel. Nuestro proceso **no** lleva credenciales del motor. El cliente de un jugador no puede usarla, y aunque la tuviera, su sesión no podría mandar mensajes de batalla (`rol_no_permitido`) |
| **Tráfico cliente ↔ batalla** | No hay | Un protocolo propio, fuera del contrato del motor, como el de Netcode en Conquest: WebSocket al `host:puerto` de `asignacion_propia`, con JSON pequeño (§4.3) |
| **Lo que no resuelve** | No es un Total War: mandar no sirve de nada. La columna queda libre en cuanto el motor resuelve, a veces antes de que acabe la recreación | Todas las batallas de la partida pasan por el servidor (§3.10). No convive bien con Conquest en la misma partida (§6) |

**Recomendación: la vía B.** Es la única en la que mandar bien cambia el resultado, que es lo que pide un Total War, y no toca el motor:
usa el lanzador, la cuenta, el ticket, los tokens y el `BattleResult` tal como están. La vía A solo tiene sentido como adorno sobre el
combate con números, y no la recomiendo como objetivo, porque obliga a hacer toda la vista sin que el jugador mande de verdad.

### 4.2 El servidor de batalla (`servidor-batalla/`, en este repo)

Un proceso Node 24 por batalla. Node 24 ejecuta TypeScript sin compilar; si los imports del contrato generado se lo impiden, se usa `tsx`. Lo arranca el lanzador con
`LANZADOR_PROCESO=node` y `LANZADOR_ARGUMENTOS=<repo>/servidor-batalla/proceso.ts`, igual que arranca `PruebaRed.exe` de Conquest.

- **`modelo/`**, puro y sin E/S: `Campo`, `Bloque`, `Orden` y `paso(campo, órdenes) → fin?`, con la IA y la autorresolución. Es TypeScript
  compartido: el cliente importa sus tipos y su geometría para pintar, pero nunca lo ejecuta para decidir.
  - **Cómo se sabe que está bien:** las pruebas de vitest de cada regla (el flanco ×1,5, el bloqueo solo de frente, la carga, la
    desbandada, rehacerse una vez, salir por el borde) y un dorado de trazas: la misma semilla y las mismas órdenes dan el mismo hash, paso a
    paso.
- **`proceso.ts`**, el bucle:
  1. Lee `--batalla`, `--lanzador` y `--puerto`, y se conecta al socket local del lanzador (Protobuf delimitado con `@bufbuild/protobuf`,
     como `EnlaceLanzador.cs`).
  2. Recibe el `ticket` y la `asignacion` (con los tokens). Baja los datos de juego del motor si no los tiene en caché.
  3. Si la batalla no es táctica (§3.10), manda `inicio` y el `resultado` enseguida y termina.
  4. Si es táctica, abre un WebSocket en `--puerto`. Espera al jugador hasta 30 s (si no llega, juega la IA), manda `inicio` y simula a
     4 Hz con reloj de pared, porque el mundo va a ×1.
  5. Al acabar, comprueba el checklist, manda el `resultado`, espera el `acuse` y sale. Las bajas por escuadra van también a los
     espectadores, para el informe.
- **Cómo se sabe que funciona entero:** una prueba de punta a punta contra un motor local con `batallas_en_unity` y el lanzador apuntando a
  nuestro proceso. Se ataca un campamento, el proceso lo juega con la IA, el motor aplica el resultado, el campamento cae o aguanta y la
  columna queda libre. Es la prueba que hace `crates/lanzador/tests/lanzador.rs` con el proceso de mentira.

### 4.3 El protocolo entre el cliente y el servidor de batalla

Es propio de este repo (`servidor-batalla/protocolo.ts`, que el cliente importa) y no pasa por el motor. Usa JSON por WebSocket, versionado
con un campo `v`.

- **Entrar:** `{ v, entrar: { battleId, token } }` como primer mensaje. Un token que no es el de la asignación cierra la conexión. Un héroe
  puede volver a entrar y el último en conectarse se queda la sesión.
- **Del servidor:** `campo` al entrar (el campo entero: tamaño, fase, plazo y bloques) y después `paso` 4 veces por segundo con los bloques
  que cambian (id, x, y, rumbo, soldados, moral, estado, formación y contactos). Como mucho son 10 bloques de unos 120 bytes: unos 5 KB/s.
  Al acabar llega `fin` con el ganador, la razón y las bajas por escuadra.
- **Del cliente:** `orden { id, bloques[], accion }`, con estas acciones: `mover { x, y, rumbo?, correr }`, `atacar { bloque, correr }`,
  `formacion { familia }`, `alto` y `retirada`. Cada orden tiene su respuesta: `ok`, o un rechazo con su código (`no_es_tuyo`, `huyendo`,
  `formacion_no_permitida`, `fuera_del_campo` o `acabada`). Las órdenes se aplican en el paso siguiente, en el orden en que llegan.
- **La dirección:** la `instancia` de `asignacion_propia` trae `protocolo: "udp"`, porque el lanzador lo pone fijo. El cliente web no lo
  mira. Sabe que es una batalla nuestra porque la juega en la partida que la tiene.

### 4.4 El cliente (mostrar y mandar)

- **`src/batalla/`**, un módulo nuevo:
  - `conexion.ts`: el WebSocket con el servidor de batalla, con `asignacion_propia` y el protocolo de §4.3.
  - `estado.ts`: guarda los dos últimos pasos e **interpola** posición y rumbo para pintar a 60 fps. Es puro y se prueba con vitest.
  - `vista.ts`: una escena de three.js aparte. Suelo llano con la textura del bioma, y cada bloque como figuras instanciadas en su rejilla
    (`mundo3d/figuras.ts`), del color de su bando y con el estandarte y el icono de su tropa (`iconosTropa`). Las figuras se mueven con un
    paso de marcha y hay un destello en el contacto. Barra de moral sobre cada bloque.
  - `ordenes.ts`: un clic en un bloque propio lo selecciona (con mayúsculas, varios); un clic en el suelo lo mueve (como `marcharAlSuelo`);
    arrastrar fija el rumbo; un clic en un enemigo lo ataca; doble clic, corriendo; las teclas F1-F4 cambian la formación, como en
    Conquest. Es puro donde se pueda: qué orden sale de cada gesto.
  - `hud.ts`: las tarjetas de escuadra (soldados, barra de moral, estado y formación) y los botones Alto y Retirada.
- **El flujo:** «Atacar» en la ficha del campamento devuelve el `battleId`. Cuando llega `asignacion_propia`, se abre la vista de batalla.
  Cerrarla no para la batalla. La ficha de la batalla en el mapa (`panelBatalla.ts`) gana «Volver a la batalla». Al acabar sale el informe
  (§3.9).
- **Lo que no hace el cliente:** decidir nada. Ni el contacto, ni el daño, ni la moral, ni si una orden vale: lo pinta y lo pide.

### 4.5 Lo que no se toca

El motor (núcleo, proto, acceso, lanzador y servidor) queda como está. Solo cambia su **configuración**, que ya existe: la partida se crea
con «batallas en Unity», y el lanzador del panel apunta a `node` y a nuestro script en vez de a Conquest o al proceso de mentira.

---

## 5. Fases

| Fase | Dónde | Qué se hace | Qué se ve | Cómo se sabe que está hecha |
|---|---|---|---|---|
| **0. El modelo y su calibración** | `servidor-batalla/modelo` | El modelo de §3 con IA contra IA, la autorresolución y un `batch` en Node que enfrenta las dos por nivel de campamento y tamaño de columna | Nada en el juego. Víctor ve una tabla por nivel de campamento: victorias, bajas y duración, con números y con la batalla táctica | Las pruebas de cada regla y el dorado de trazas pasan, y el batch da ±10 puntos de victorias respecto a los números en los niveles 1-3 |
| **1. El proceso, sin vista** | `servidor-batalla/proceso.ts` | El socket con el lanzador, la autorresolución de todo lo que no es táctico y la batalla táctica jugada por la IA | En una partida con «batallas en Unity», atacar un campamento bloquea la columna 1-2 min y después cae o aguanta. Todo lo demás se resuelve al momento | La prueba de punta a punta de §4.2 contra un motor local con el lanzador |
| **2. Ver la batalla** | cliente | `src/batalla/` para mirar: conexión, interpolación, vista y HUD sin órdenes | Al atacar a unos bandidos se abre la vista: tus escuadras y los bandidos chocan, unos huyen y sale el informe | Una prueba en el navegador contra el motor local y el proceso: se ven bloques que se mueven y se recibe el `fin` |
| **3. Dar órdenes** | cliente y proceso | Las órdenes de §4.3 (mover, atacar, alto, correr y carga, formación) y su interfaz | El Total War básico: mover, rodear, cargar por el flanco y hacer huir a los bandidos | Un dorado de órdenes: el mismo diario da la misma batalla. En la app, flanquear rompe antes al bloque de los bandidos que atacarlo de frente |
| **4. Más allá** | sobre todo el cliente | Retirada por bloque, despliegue a mano en la franja, sonidos y avisos de «¡carga!» y «¡huyen!», la vista en el móvil, el relieve del lugar, la emboscada del acoso a una caravana jugable y bandidos variados | Más control y batallas distintas según el sitio | Que Víctor la juegue y le parezca bien; cada añadido con su prueba |

---

## 6. Riesgos

- **Todas las batallas de la partida pasan por nuestro servidor.** Con `batallas_en_unity`, si el lanzador está parado o nuestro proceso
  falla, ningún combate se resuelve: si nadie los reclama, vencen como `fallida` sin castigo a los 5 min. Además, las batallas contra otros jugadores y los
  asedios dejan de ser instantáneos y bloquean la columna unos segundos. Hay que probar la autorresolución con todos los contextos (columna,
  caravana con `carros_perdidos`, pueblo, avanzada y asedio) y con los bots.
- **Puede que no se iguale todo con el combate con números.** Por el camino de Unity, `aplicar_resultado` da una experiencia fija por
  escuadra (4 si gana y 2 si pierde). El motor ya iguala a propósito el botín y la experiencia de Facción contra bandidos, pero el batch
  tiene que comparar el resto, contexto por contexto.
- **Convivir con Conquest en la misma partida.** El lanzador reclama todo ticket sin mirar el contexto y arranca siempre el mismo
  ejecutable. Si se conectaran a la vez el lanzador de Conquest y el nuestro, cada batalla se la llevaría el que llegue antes, al azar. Sin
  tocar el lanzador, la salida es que nuestro proceso haga de **despachador**: lee el ticket y, si no es táctico, arranca `PruebaRed.exe`
  de Conquest y le reenvía el socket. Es posible, pero queda fuera de la primera versión (§7).
- **Llegar al proceso desde el navegador.** El navegador entra en `LANZADOR_HOST:<puerto>`, así que esa máquina y los puertos 7777-7786 tienen
  que estar abiertos al jugador. Si el cliente se sirve por `https`, el navegador exige `wss`, y cada proceso necesita el certificado o un
  proxy delante. En local y en la LAN vale `ws`.
- **Desequilibrar la economía.** Con buen mando se gana más de lo que darían los números, y con ello más botín. Lo frenan la ventana de 24 h
  del botín (8 completas, luego −15 % cada una) y la calibración de la fase 0. Hay que medirlo en el batch con una IA «buena» además de la
  simple.
- **Un proceso que se cae a mitad.** El lanzador no guarda nada y nuestro proceso tampoco: la batalla vence como `fallida`, sin castigo. Es
  lo mismo que pasa con Conquest. Molesta, pero nadie pierde nada.
- **Latencia.** Una orden se aplica en el paso siguiente: entre 250 ms y el tiempo de ida y vuelta. Para un Total War sin microgestión vale.
  No hay pausa, porque el mundo es compartido.
- **El tamaño de la tarea en el cliente.** La vista de batalla es la pieza más grande. Para que la fase 2 sea pequeña, solo se mira.

---

## 7. Preguntas abiertas para Víctor

Cada una lleva la respuesta que recomiendo, para que baste con un sí o un no.

1. **¿Vía B (servidor de batalla externo en TypeScript que arranca el lanzador de siempre) o vía A (recreación en el navegador de un
   resultado decidido con números)?** Recomiendo la B: es la única en la que mandar bien cambia el resultado.
2. **Las partidas con batallas tácticas mandan todos los combates a nuestro servidor** (los que no son bandidos, con la misma tirada que los
   números). ¿Te vale que esas partidas no usen Conquest? Recomiendo que sí en la primera versión, con el despachador hacia Conquest como
   mejora posterior si hace falta.
3. **¿Dónde corre el servidor de batalla en producción?** En la misma máquina que el motor y el lanzador, con los puertos 7777-7786
   abiertos. ¿Hace falta `wss` desde el primer día, porque el cliente se sirve por `https`?
4. **¿Tiempo real con órdenes, o desplegar y mirar?** Recomiendo tiempo real sin pausa (fase 3), pasando antes por «solo mirar» (fase 2).
5. **Si el jugador no entra o se desconecta**, ¿sigue la batalla con sus escuadras quietas defendiéndose? Recomiendo que sí.
6. **El héroe:** ¿aura de general en su primera escuadra (§3.7) o un bloque propio que lucha y puede caer? Recomiendo el aura en la
   primera versión.
7. **Calibración:** ¿la batalla táctica debe ganar lo mismo que los números cuando las dos IA son simples, o premiar el buen mando y por
   cuánto? Recomiendo lo mismo con IA simple, y como mucho +15 puntos con IA buena.
8. **Bandidos:** ¿1, 2 o 3 bloques de milicia según el nivel (los mismos hombres que hoy), o con variedad desde el principio? Recomiendo
   milicia en la primera versión y variedad en la fase 4.
9. **Tropas de tiro en cuerpo a cuerpo:** el catálogo solo da el daño del proyectil. ¿Un 30 % de ese daño, o una cifra de cuerpo a cuerpo
   propia? Recomiendo el 30 %: añadir la cifra al catálogo sería tocar el motor.
10. **Frenar cargas con las lanzas y la emboscada del acoso a una caravana jugable:** ¿fuera de la primera versión? Recomiendo que sí.

Quedan resueltas por la restricción, y no hace falta preguntarlas: si se acaba el tiempo gana el campamento (lo exige el checklist con
`tiempo_agotado`), y quien se une a la batalla ya empezada entra (lo exige la completitud del resultado).

---

## 8. Lo que no cambia

- El motor entero: núcleo, proto, acceso, lanzador y servidor.
- Cuándo se puede atacar: sano, con columna, al alcance y lejos de un campamento de mercenarios.
- Las consecuencias de ganar o perder (`aplicar_resultado`): el botín con su ventana de 24 h, los objetos, los heridos, la mitad del carro
  y la experiencia.
- La aparición y reaparición de los campamentos y su nivel.
- Las partidas sin «batallas en Unity», que siguen resolviendo todo con números, como hoy.
