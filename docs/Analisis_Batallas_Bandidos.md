# Batallas al estilo Total War, empezando por los bandidos: análisis y propuesta

Fecha: 2026-12-09, con dos revisiones del mismo día. Estado: **análisis**, no hay nada implementado.

Petición de Víctor: «meter en Bronze Age Client las batallas pero una versión simplificada de la de Conquest, más parecida a la de los Total
War que la que tenemos en Conquest, más resolución matemática que resolución por colliders, de momento solo los bandidos».

**Primera corrección:** «tiene que ser sin tocar el motor, tiene que ser algo puro del cliente o un punto externo como hace Conquest». Nada
de cambios en el núcleo, el proto, el acceso ni el lanzador de `BronzeAge`. Lo que ya existe (el ciclo de `Batalla`, los tokens, el
`BattleResult` y `aplicar_resultado`) se usa tal cual, con el contrato actual.

**Segunda corrección:** «no quiero una simulación, no quiero un auto resolver de total war si no más bien una batalla de totalwar ish, me
explico y si ahora todas las batallas irían por ahí todos los tipos». **El producto es la batalla que manda el jugador**, en tiempo real:
desplegar, mover, flanquear, cargar y hacer huir al enemigo. Las cuentas de §3 son solo las reglas internas del combate, como en un Total
War, sin colliders. Y **todas las batallas van por ahí**: columna contra columna, caravanas, pueblos, avanzadas, asedios y bandidos. Los
bandidos son el primer caso que se implementa, pero el diseño tiene que valer para todos.

Fuentes revisadas:
- **Conquest** (`Conquest_prototype` acedcb60): `Docs/Mechanics/DamageMechanics.md`, `Formations.md`, `UnitEngageSystem.md`,
  `BodyblockSystem.md`, `Docs/GDD.md`, `Docs/Tropas_Del_Motor.md`, `Docs/Arquitectura/28_Del_Mundo_A_La_Batalla_2026-11-13.md`,
  `Assets/Scripts/Combat/DamageFormula.cs` y `HitDirection.cs`; para la conexión, `Assets/Scripts/Net/EnlaceLanzador.cs`, `ArranqueRed.cs` y
  `Assets/Scripts/Mundo/UI/PantallasDeMundo.Batalla.cs`.
- **Motor** (`BronzeAge` fefe4014): `Docs/Mechanics/Combate.md` (§3, §4, §7.1 y §7.2), `Batalla_Unity_Ciclo.md` (§2, §4, §6, §8, §8.8 y
  §9), `Docs/Coordinacion/05_Contrato_de_Sesion.md` §9, `Generacion_Del_Mundo.md` §13 (`CAMPAMENTOS_BANDIDOS`), `Heroe_Y_Tropa.md`
  (`TROPAS_RECLUTABLES.combate`), `Reloj_Y_Eventos.md`, `proto/bronzeage/v1/battle.proto` y `session.proto`,
  `crates/nucleo/src/nucleo/batallas.rs`, `crates/servidor/src/sesion.rs`, `crates/acceso/src/lib.rs` y
  `crates/lanzador/src/{lib,main,mentira}.rs`.
- **Cliente** (este repo, 0.255.16): `src/main.ts` (ficha del campamento, `atacar` y `ORDEN_DEL_CLIC`), `src/ui/panelBatalla.ts`,
  `src/ui/informeCombate.ts`, `src/contrato/` (incluidos `gen/bronzeage/v1/session_pb.ts` y `battle_pb.ts`), `src/apiCliente.ts` y
  `docs/Mundo_3D.md`.

---

## 0. La recomendación, en corto

1. **Una batalla que se manda en tiempo real**, al estilo Total War. Cada escuadra es un bloque con frente, flancos y retaguardia. El
   jugador despliega, mueve, cambia de formación, carga y hace retirarse a sus bloques. El contacto, el daño y la moral se calculan con
   reglas (§3), no con colliders. La IA solo maneja al enemigo y, si el jugador no está, sus escuadras.
2. **Vía B: un servidor de batalla externo en TypeScript, en este repo** (`servidor-batalla/`). No se toca el motor:
   - el **lanzador que ya existe** (`bronzeage-lanzador`) lo arranca como arranca a Conquest, con `LANZADOR_PROCESO=node`;
   - recibe el ticket por el socket local, abre un WebSocket para los jugadores, hace correr la batalla y entrega `inicio` y `BattleResult`;
   - el motor aplica el resultado con su `aplicar_resultado` de siempre.
3. **El navegador entra con el token de su héroe** (`Batalla.asignacion_propia`, que ya le llega), ve el campo y manda órdenes. El servidor
   de batalla es el único que decide. El tráfico entre los dos es un protocolo propio de este repo, fuera del contrato del motor, como el
   tráfico de red de Conquest.
4. **Todas las batallas son jugables, con el mismo campo y los mismos bloques.** Cada tipo añade lo suyo encima:
   - columna contra columna: varios humanos;
   - caravanas: carros que proteger o llevarse;
   - pueblo y avanzada: una guarnición y un objetivo que tomar;
   - asedio: muralla, puertas y edificios.

   El orden es de lo más sencillo a lo más grande (§3.10 y §5).
5. **Lo primero que se puede probar es una batalla contra bandidos que se manda, aunque sea fea** (fase 0): rectángulos en un suelo llano,
   seleccionar, mover y atacar. Después se hace que se sienta Total War y se añaden los demás tipos uno a uno.
6. **Queda abierto** qué hacer con las batallas en las que no hay ningún humano (bot contra bot) o en las que no entra ninguno (§7).
7. **La vía A (todo en el navegador) no sirve.** Un cliente de jugador no puede entregar un resultado al motor (`rol_no_permitido`). Darle
   una cuenta de servidor sería dejar que cualquiera falsee cualquier batalla. Y sin entregar el resultado, la batalla del navegador no
   decidiría nada (§4.1).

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
| El nivel de escuadra (+3 % por nivel, decisión del 2026-11-11) | Altura por metro, velocidad cinética y retroceso (vuelven con el relieve del lugar, §5) |
| Un resultado por escuadra (`porEscuadra`) y los objetivos que se capturan | El suministro y el temporizador del 3 contra 3 |
| **Cómo se conecta: un proceso por batalla que arranca el lanzador del motor** y al que el cliente entra con su token | Netcode for Entities y UDP: nuestro servidor habla WebSocket |

Lo que **se añade**, porque Conquest no lo tiene y Total War sí: **la moral y la desbandada**. En un Total War la mayoría de las batallas
no se ganan matando a todos, sino haciendo huir al enemigo. Y lo que **cambia**: el jugador no maneja a un héroe en tercera persona, sino que
**manda a sus escuadras desde arriba**, como un general.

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

  El poder es exactamente el de `milicia_lanceros` (`poderBase` 2) con esos hombres.
  - **Cuando se ataca un campamento**, el bando defensor del ticket **va vacío** y solo trae el `nivel` del campamento. Lo que hay dentro lo
    pone el servidor de batalla con la plantilla de ese nivel (decisión del autor del 2026-12-03, `batallas.rs`, `apertura_de_campamento`).
  - **Cuando los bandidos acosan a una columna con caravanas**, el motor sí los manda: una escuadra de `milicia_lanceros` sin dueño, con los
    hombres del nivel (`bandidos_en_batalla`).
  - Con una columna sin tropa no se puede destruir ni el campamento de nivel 1 (15 × 1,15 < 20).
- **El ciclo de batalla** (`Batalla_Unity_Ciclo.md`). Con la regla de partida `batallas_en_unity`, `atacar` no resuelve: abre una
  `Batalla`, que pasa por `convocando → asignada → en_curso → aplicada` con su ticket congelado. Mientras dura, la columna queda bloqueada
  (`batalla.bloqueado`) y la batalla va en el ámbito `BATALLA:<uuid>`. Al llegar el `BattleResult`, **`aplicar_resultado`** aplica todas las
  consecuencias (§9): heridos, `cantidad = supervivientes`, experiencia (4 por victoria y 2 por derrota), botín de bandidos, mitad del carro,
  conquista, chatarra y experiencia de Facción.
- **Qué trae el ticket de cada tipo** (§4 del ciclo y `battle.proto`):

  | Contexto | Atacante | Defensor | Mapa |
  |---|---|---|---|
  | `campamento_bandidos` | su columna | vacío; solo el `nivel` | el recorte del lugar |
  | `campo_abierto` | su columna | la columna atacada (`solitarios`: persecución entre columnas personales; si no, campal entre ejércitos) | el recorte del lugar |
  | `caravana` | su columna | la escolta cedida o, sin escolta, una escuadra de carreteros. Los carros con su carga y la `modalidad`: **disputa** fuera de zona propia, **aguante** en zona propia | el recorte del lugar |
  | `caravana` (acoso) | los bandidos (una escuadra de milicia) | los héroes de la columna con sus caravanas adjuntas | el recorte del lugar |
  | `saqueo_pueblo` | un ejército | la guarnición de serie (30 mineros) y quien se una. Lo protegido no se lo puede llevar | el recorte del lugar |
  | `avanzada` | un ejército | la guarnición de serie y la de jugadores, y la `etapa` | el recorte del lugar |
  | `asedio` | un ejército | la guarnición y quien se una de los que están dentro | `SettlementBattleSnapshot`: edificios (posición, ancho, alto y estado) y recintos de muralla con sus celdas en pie |

  Cada bando trae sus participantes (héroes humanos y bots, con `es_bot` y el `comandante_id` de un mercenario de Séquito) y sus escuadras
  sin héroe. La capacidad es de 5 héroes por bando, y de 15 en un asedio o una avanzada. La duración máxima es de 15 min, y de 30 en un
  asedio o una avanzada. El resultado puede traer `objetivos` capturados y la razón `objetivos_capturados`.
- **El reloj** va por eventos, sin tick. El reloj de mundo es el de pared multiplicado por un factor: ×1 en producción y ×N en las pruebas y
  el batch. El mundo sigue mientras se lucha.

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
  un puerto libre, **sin mirar el contexto** (`Lanzador::ticket` y `asignacion`). Si no tiene puerto, lo deja en cola.
  - Genera un token al azar por humano y pone en la instancia `LANZADOR_HOST`, el puerto y `protocolo: "udp"`, fijo.
  - Arranca `LANZADOR_PROCESO` con `LANZADOR_ARGUMENTOS` más `--batalla <uuid> --lanzador 127.0.0.1:<p> --puerto <n>`, y le habla por un
    socket TCP local con Protobuf delimitado.
  - Reenvía al motor el `inicio`, las `salida` y el `resultado` del proceso, y repite lo que el motor no le acusó si se cae la sesión.
  - Los puertos se configuran en `LANZADOR_PUERTOS` (`7777-7786` por defecto: 10 batallas a la vez).
  - Cualquier ejecutable vale: el «servidor de batalla de mentira» (`lanzador::mentira`) es el ejemplo del protocolo.
- **El jugador** recibe en el ámbito `BATALLA:<uuid>` su `asignacion_propia { instancia { host, puerto, protocolo }, token, expira_en_ms }`.
  Conquest lo lee ahí y se conecta directamente al proceso (`PantallasDeMundo.Batalla.cs:240-251`). **El motor nunca verifica el token**:
  lo compara el proceso.
- **El resultado** pasa el checklist de §8.5. Si cualquier comprobación falla, se rechaza entero:
  - tiene que llegar de la asignación activa y con la revisión vigente;
  - `porEscuadra` tiene que cubrir **exactamente** las escuadras de la batalla (también las incorporadas y las nunca desplegadas, con
    ceros), y `porHeroe` a los héroes que siguen dentro;
  - en cada escuadra, `supervivientes + muertos = autorizados`;
  - con `tiempo_agotado` gana el defensor;
  - la duración no puede pasar de `duracion_maxima_segundos`.
- **Plazos** (§6): hay 5 min para asignar, 5 min para empezar y la duración más 5 min para el resultado. Si no llega a tiempo, la batalla
  pasa a `fallida` **sin castigo**: se sueltan los candados y nadie gana ni pierde.
- **El interruptor** es la regla de partida `batallas_en_unity`, que se fija al crear la partida. Con ella, **todo `atacar` abre una
  batalla** de cualquier tipo, también entre bots, y el asedio tras su convocatoria de 30 s. También la abre el acoso de bandidos a una
  columna con caravanas. Sin servidor que la reclame, ninguna se resuelve: todas vencen como `fallida`.

**Conclusión:** el motor ya tiene todo lo de **antes** y **después** de la batalla, y ya sabe hablar con un proceso externo que la juegue.
Faltan **la batalla misma**, **el proceso** que la sirve y la vista en el cliente.

---

## 3. La batalla: lo que manda el jugador y las reglas por debajo

Lo que ve y hace el jugador es lo de un Total War: un campo, sus escuadras como bloques formados y las del enemigo. Despliega, mueve,
encara, cambia de formación, corre, carga y retira. Por debajo, el servidor de batalla calcula el contacto, el daño y la moral con las
reglas de esta sección. **No hay colliders ni soldados sueltos**, pero tampoco hay nada que se resuelva solo: cada bloque hace lo que se le
manda.

Todas las cifras son un **primer borrador** que se ajusta jugando (§5). Las reglas corren **solo** en el servidor de batalla, que es el
único que decide. Por eso basta con números de coma flotante de JavaScript, en metros, segundos y radianes. Para poder repetir una batalla
en las pruebas, lleva un generador de azar con semilla (sacada del `battle_id`) y el diario de órdenes. El cliente no la reproduce: la
pinta.

### 3.1 El campo

- **Un rectángulo de 240 × 160 m** en la primera versión, llano y sin obstáculos. Cada bando tiene su franja de despliegue en un extremo.
  Los tipos que lo necesitan añaden encima sus elementos (carros, la guarnición del objetivo y la muralla, §3.10). El relieve del lugar
  (`RecorteDelLugar`: altura, bosque y ríos) llega en su fase (§5).
- **Despliegue:** al empezar hay una fase de preparación. En la fase 0 son 15 s con despliegue automático (en línea, en el orden del
  ticket) y solo se puede cambiar la formación. Desde la fase 1, el jugador **coloca sus bloques a mano** dentro de su franja durante 60 s,
  o hasta que todos los humanos del bando digan «listo».
- **Duración máxima:** la del ticket menos un margen: 10 min en la mayoría de los tipos y 25 en un asedio o una avanzada. Si se acaba el
  tiempo, gana el defensor (`tiempo_agotado`, que el checklist exige así).
- **Sin pausa.** El mundo es compartido y sigue mientras se lucha, como con Conquest.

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
  Gira sobre sí mismo a 30° por segundo (45° la caballería). Va en línea recta, porque en el campo llano no hace falta buscar camino. Con
  obstáculos (la muralla, los edificios o un río) hará falta un camino sencillo por rejilla, en su fase.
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
- **Salir del contacto:** un bloque trabado que recibe la orden de moverse se desengancha, pero los 3 primeros segundos recibe golpes por la
  retaguardia. Retirarse de un combate tiene un precio, como en un Total War.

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
  un orden fijo. El resto es valor esperado. Así, lo que decide es cómo se manda y no la suerte.
- **Carga:** cuenta si el bloque recorrió corriendo 15 m o más en los 4 s anteriores al contacto. `bonusCarga` es 1,0 en la caballería y
  0,3 en la infantería (×1,3 en cuña). En la primera versión, frenar una carga con las lanzas queda fuera (§7).
- **Comprobación de escala:** 25 milicianos en línea contra 25 (frente de 9) causan unas 0,29 bajas por segundo. Un choque frontal de igual
  a igual dura entre uno y dos minutos y lo decide la moral, no el aniquilamiento. Hay tiempo para mandar: flanquear con un segundo bloque
  mientras el primero aguanta.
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
proyectil; es una pregunta abierta (§7). El cliente pinta las andanadas como flechas que vuelan, aunque por debajo no existan.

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
- **Rehacerse:** se recupera +2 por segundo sin enemigos a 30 m o menos. Al llegar a 40 vuelve a vacilante y obedece otra vez. Solo se puede
  rehacer **una vez** por batalla.
- **Salir del campo:** un bloque que llega a su borde (huyendo o con la orden de retirada) sale de la batalla. Sus supervivientes cuentan
  como vivos y vuelven a la columna. En un Total War el que huye no muere: aquí tampoco.

### 3.7 El héroe

En la primera versión, el héroe **va con su primera escuadra**, como el general de un Total War. No es un bloque aparte:
- da el aura de moral de §3.6;
- si su bloque se desbanda, los demás pierden moral;
- al acabar, `derrotado` = su bando pierde, como en el combate con números (queda herido).

Si la columna no tiene soldados vivos, el héroe entra igual: es un bloque mínimo sin fuerza que solo puede retirarse. Pierde, como con
números.

### 3.8 Quién manda cada bloque

- **Cada humano manda los bloques de sus escuadras** (las de su `heroe_id`) y nada más. Con varios humanos en un bando, cada uno manda lo
  suyo y ve lo de todos.
- **Un mercenario de Séquito** (`comandante_id`) obedece a su comandante si este está en la batalla: el comandante manda sus bloques como si
  fueran suyos. Si no está, lo maneja la IA.
- **Los héroes bot y las escuadras sin héroe** (guarniciones, escoltas, carreteros y bandidos) los maneja la IA de su bando.
- **Un humano que no está** (no ha entrado todavía, cerró la vista o se desconectó): sus bloques **mantienen la posición**, devuelven los
  golpes si los traban y los de tiro disparan al enemigo más cercano a su alcance. Puede entrar o volver con su token mientras dure la
  batalla y recupera el mando. **No se manda `salida`**: el héroe sigue dentro y su resultado llega al final, como el de los demás.
- **La IA enemiga**, en la primera versión:
  - **los bandidos de un campamento** (la plantilla que pone el servidor): 1, 2 o 3 bloques de milicia, de 10, 15 y 20 hombres por bloque
    según el nivel. Son los mismos hombres y el mismo poder que hoy. Esperan delante del campamento y cargan contra el más cercano cuando
    se acerca a 40 m. En el nivel 3, el tercer bloque espera al contacto y rodea para entrar por el flanco;
  - **los demás defensores** forman delante de su objetivo y atacan a lo que entre en su radio;
  - **un atacante bot** avanza en línea y ataca al más cercano.

  Mejorarla (reservas, flanqueos, retirada de los que vacilan) es trabajo de las fases siguientes.
- **Quien se une después** (`IncorporacionBatalla`) aparece por el borde de su bando, con su mando o con la IA. Si llega en los últimos 30 s,
  no se despliega: cuenta con todos sus hombres y `desplegados = 0`, como permite el checklist.
- **Más héroes que plazas** (5, o 15 en un asedio): en la primera versión entran todos al campo. La capacidad del motor ya frena a quien se
  une. Si hiciera falta una cola de refuerzos como la de Conquest, es una pregunta abierta.

### 3.9 El final

- **Gana un bando** cuando el otro no tiene ningún bloque firme ni vacilante (todos muertos, fuera del campo o en desbandada). La razón es
  `aniquilacion`.
- **O cuando cumple su objetivo**, en los tipos que lo tienen (§3.10). La razón es `objetivos_capturados`, con los `objetivos` del
  resultado.
- **Si se acaba el tiempo**, gana el defensor con `tiempo_agotado`.
- **Resultado:** el proceso compone el `BattleResult` con `porEscuadra` (desplegados, supervivientes al cierre y muertos, una entrada por
  **cada** escuadra del ticket y de las incorporaciones) y `porHeroe` (`participo` y `derrotado` si su bando pierde). Los bandidos de un
  campamento no van en el resultado, porque no estaban en el ticket. El proceso comprueba él mismo el checklist de §2.3 antes de mandarlo.
  El lanzador lo reenvía y el motor lo aplica tal cual: el botín, la conquista, la mitad del carro y los heridos de siempre.
- **El informe:** con servidor, el motor ya no emite `combate.campamento_destruido`, sino `evento_pve.aplicada` o `batalla.aplicada` (con
  `ganaElAtacante`) y el botín. El informe del cliente se arma con eso y con las bajas por escuadra que el propio servidor de batalla le
  manda al acabar.

### 3.10 Cada tipo de batalla: qué añade y en qué orden

Todos usan el campo, los bloques, el mando, el contacto, el daño y la moral de arriba. Cada tipo añade solo lo suyo, y el orden va de lo
que menos añade a lo que más:

| Orden | Tipo | Qué añade | Cómo se gana | Lo más delicado |
|---|---|---|---|---|
| 1 | **Campamento de bandidos** | El campamento en el centro del campo (decorado) y su plantilla de bandidos por nivel | Aniquilación o desbandada de los bandidos; si se acaba el tiempo, aguanta el campamento | Nada nuevo: es el caso base |
| 2 | **Columna contra columna** (`campo_abierto`) | **Humanos en los dos bandos** y varios humanos por bando, cada uno con su token; los mercenarios de Séquito con su comandante; las incorporaciones de los dos lados | Aniquilación o desbandada; el tiempo da la victoria al defensor | El defensor a menudo no estará conectado cuando lo atacan (§7); justicia con latencias distintas |
| 3 | **Caravana** (disputa, aguante y acoso de bandidos) | **Los carros** como bloques lentos que no luchan. En la disputa, el atacante se lleva cada carro que alcanza y retiene unos segundos sin enemigos cerca (van a `carros_perdidos`). En el aguante, el defensor gana si aguanta el tiempo. En el acoso atacan los bandidos (la escuadra de milicia del ticket) | Disputa: hacer huir a la escolta o llevarse los carros. Aguante: aguantar | Que la regla de los carros reproduzca lo que el motor espera de cada modalidad (`Combate.md` §7.1) |
| 4 | **Saqueo de pueblo** y **avanzada** | **Un objetivo** en el centro (la plaza del pueblo o el recinto de la avanzada), que el atacante toma si tiene bloques en él y ninguno enemigo durante 60 s. Defiende la guarnición de serie, con quien se una. La avanzada dura hasta 30 min y tiene un trazado sencillo por etapa | `objetivos_capturados`, aniquilación o tiempo (gana el defensor) | Dar a cada etapa de avanzada un trazado distinto sin que lo mande el motor |
| 5 | **Asedio** | **La muralla y los edificios** del `SettlementBattleSnapshot`. Las celdas de muralla en pie bloquean el paso. Las puertas son tramos de muralla con vida que solo daña la infantería pegada a ellas (un ariete implícito). Los defensores en un tramo de muralla reciben un bonus de defensa y de moral. Los edificios son obstáculos. Hay un objetivo, la plaza central. Se juega entre muchos: hasta 15 héroes por bando, y hasta 30 min | `objetivos_capturados` (la plaza central), aniquilación o tiempo (gana el defensor) | Es el tipo más grande: obstáculos, camino por rejilla, el combate en la muralla y el rendimiento con 30 bloques o más |

### 3.11 Las batallas sin humanos

Con `batallas_en_unity` llegan también las batallas en las que **no hay ningún humano**: bot contra bot, o los bandidos que acosan a una
columna de bots. También hay batallas con humanos **en las que no entra ninguno**. Esto **queda abierto** (§7, pregunta 1). Estas son las
opciones:

- **IA contra IA a velocidad acelerada** (por ejemplo ×20: una batalla de 5 min en 15 s). Usa las mismas reglas que una batalla jugada, así
  que lo que pasa en el mundo es coherente con lo que el jugador ve en el campo. **Es la que recomiendo.**
- **La misma tirada que el combate con números**, en el acto. Es rápida y ya está calibrada, pero sigue otras reglas que la batalla
  jugada.
- **IA contra IA en tiempo real.** Es la más fiel, pero deja columnas de bots bloqueadas durante minutos y ocupa puertos del lanzador.

Para las batallas con humanos en las que no entra ninguno, recomiendo esperar **60 s** con la batalla en preparación. Si sigue sin entrar
nadie, se juega en tiempo real con la IA, para que cualquiera pueda entrar a mitad.

---

## 4. Las dos vías y el reparto

### 4.1 Comparación

| | **A. Todo en el navegador** | **B. Servidor de batalla externo, como Conquest** |
|---|---|---|
| **Cómo funciona** | La partida va sin servidores de batalla. `atacar` se resuelve con números al instante, como hoy, y el navegador solo podría **recrear** una batalla cuyo resultado ya está decidido | La partida va con `batallas_en_unity`. El lanzador del motor arranca un proceso Node por batalla, al que entran los jugadores. El proceso hace correr la batalla que mandan y entrega el `BattleResult` |
| **Quién decide** | El motor, con números: mandar no cambia nada. **No es una batalla jugable**, que es justo lo que Víctor no quiere | El proceso de batalla, según lo que mandan los jugadores. El navegador pinta y pide |
| **Riesgo de trampa** | Para que el navegador decidiera haría falta darle una cuenta de servidor de batalla. Con ella, cualquiera podría asignarse **cualquier** batalla de la partida y mandar el resultado que quisiera. **Inaceptable** | Bajo: el jugador solo manda órdenes, que el proceso valida (que el bloque sea suyo, que no huya y que la formación esté permitida). El token es de un solo héroe y una sola batalla, y lo compara el proceso |
| **Si el jugador se desconecta** | Da igual, porque ya estaba resuelto | La batalla sigue y sus bloques aguantan en su sitio (§3.8). Puede volver a entrar con el mismo token |
| **Cómo llega el resultado al motor** | No llega: lo decide el propio motor | Por el lanzador: el proceso manda `MensajeDeServidorDeBatalla.resultado` por el socket local y el lanzador lo reenvía por su sesión `CLIENTE_SERVIDOR_BATALLA` |
| **Credenciales** | Ninguna nueva | La cuenta de servidor de batalla del lanzador (`LANZADOR_NICK`, `LANZADOR_CLAVE` y `CODIGO_REGISTRO_SERVIDORES`), que ya existe y vive en el panel. Nuestro proceso **no** lleva credenciales del motor. El cliente de un jugador no puede usarla, y aunque la tuviera, su sesión no podría mandar mensajes de batalla (`rol_no_permitido`) |
| **Tráfico cliente ↔ batalla** | No hay | Un protocolo propio, fuera del contrato del motor, como el de Netcode en Conquest: WebSocket al `host:puerto` de `asignacion_propia` (§4.3) |

**Recomendación: la vía B.** Es la única en la que se juega de verdad, y no toca el motor: usa el lanzador, la cuenta, el ticket, los
tokens y el `BattleResult` tal como están.

### 4.2 El servidor de batalla (`servidor-batalla/`, en este repo)

Un proceso Node 24 por batalla. Node 24 ejecuta TypeScript sin compilar; si los imports del contrato generado se lo impiden, se usa `tsx`.
Lo arranca el lanzador con `LANZADOR_PROCESO=node` y `LANZADOR_ARGUMENTOS=<repo>/servidor-batalla/proceso.ts`, igual que arranca
`PruebaRed.exe` de Conquest.

- **`reglas/`**, puro y sin E/S: `Campo`, `Bloque`, `Orden` y `paso(campo, órdenes) → fin?`, más lo propio de cada tipo (§3.10) y la IA.
  Es TypeScript compartido: el cliente importa sus tipos y su geometría para pintar y para enseñar lo que hará una orden (por ejemplo, la
  silueta del bloque en su destino), pero nunca lo ejecuta para decidir.
  - **Cómo se sabe que está bien:**
    - pruebas de vitest de cada regla (el flanco ×1,5, el bloqueo solo de frente, la carga, la desbandada, rehacerse una vez, salir por el
      borde y desengancharse);
    - un dorado de órdenes: la misma semilla y las mismas órdenes dan el mismo hash, paso a paso;
    - pruebas de mando: flanquear rompe antes a un bloque que atacarlo de frente, y una carga por la retaguardia lo hace huir.
- **`proceso.ts`**, el bucle:
  1. Lee `--batalla`, `--lanzador` y `--puerto`, y se conecta al socket local del lanzador (Protobuf delimitado con `@bufbuild/protobuf`,
     como `EnlaceLanzador.cs`).
  2. Recibe el `ticket` y la `asignacion` (con los tokens). Baja los datos de juego del motor si no los tiene en caché.
  3. Monta el campo del tipo que toque y abre un WebSocket en `--puerto`.
  4. Espera a los humanos en la preparación (§3.1 y §3.11), manda `inicio` y hace correr la batalla a 4 Hz con reloj de pared, porque el
     mundo va a ×1. Aplica las órdenes de los jugadores y la IA.
  5. Al acabar, comprueba el checklist, manda el `resultado`, espera el `acuse` y sale. Las bajas por escuadra van también a los jugadores,
     para el informe.
  6. Las incorporaciones que llegan por el socket ponen bloques nuevos en el campo.
- **Cómo se sabe que funciona entero:** una prueba de punta a punta contra un motor local con `batallas_en_unity` y el lanzador apuntando a
  nuestro proceso. Un cliente de prueba entra con el token, manda sus bloques contra el campamento, el motor aplica el resultado y el
  campamento cae o aguanta. Es la prueba que hace `crates/lanzador/tests/lanzador.rs` con el proceso de mentira, pero con órdenes de verdad.

### 4.3 El protocolo entre el cliente y el servidor de batalla

Es propio de este repo (`servidor-batalla/protocolo.ts`, que el cliente importa) y no pasa por el motor. Usa JSON por WebSocket, versionado
con un campo `v`.

- **Entrar:** `{ v, entrar: { battleId, token } }` como primer mensaje. Un token que no es de la asignación cierra la conexión. El token dice
  qué héroe es y, con él, qué bloques manda (§3.8). Un héroe puede volver a entrar, y la última conexión se queda el mando.
- **Del servidor:**
  - `campo` al entrar: el tipo, el tamaño, la fase (preparación, combate o acabada), el plazo, los elementos del tipo (carros, objetivo y
    muralla), los bloques y cuáles manda este jugador;
  - después, `paso` 4 veces por segundo con los bloques que cambian (id, x, y, rumbo, soldados, moral, estado, formación y contactos).
    Con 10 bloques son unos 5 KB/s; en un asedio con 40 bloques, unos 20 KB/s;
  - al acabar, `fin` con el ganador, la razón y las bajas por escuadra.
- **Del cliente:** `orden { id, bloques[], accion }`, con estas acciones:
  - `desplegar { x, y, rumbo }`, solo en la preparación y dentro de la franja;
  - `mover { x, y, rumbo?, correr }`;
  - `atacar { bloque, correr }`;
  - `formacion { familia }`;
  - `alto`;
  - `retirada`;
  - `listo`, que termina la preparación.

  Cada orden tiene su respuesta: `ok`, o un rechazo con su código (`no_es_tuyo`, `huyendo`, `formacion_no_permitida`, `fuera_del_campo`,
  `fuera_de_la_franja` o `acabada`). Las órdenes se aplican en el paso siguiente, en el orden en que llegan.
- **La dirección:** la `instancia` de `asignacion_propia` trae `protocolo: "udp"`, porque el lanzador lo pone fijo. El cliente web no lo
  mira. Sabe que es una batalla nuestra porque la juega en la partida que la tiene.

### 4.4 El cliente: la vista de batalla y el mando

- **`src/batalla/`**, un módulo nuevo:
  - `conexion.ts`: el WebSocket con el servidor de batalla, con `asignacion_propia` y el protocolo de §4.3.
  - `estado.ts`: guarda los dos últimos pasos e **interpola** posición y rumbo para pintar a 60 fps. Es puro y se prueba con vitest.
  - `vista.ts`: una escena de three.js aparte, con cámara de general (desplazar, girar, acercar). En la fase 0 los bloques son rectángulos de
    color con una flecha de rumbo. Después pasan a ser figuras instanciadas en su rejilla (`mundo3d/figuras.ts`), del color de su bando y con
    el estandarte y el icono de su tropa (`iconosTropa`), con paso de marcha, un destello en el contacto y una barra de moral.
  - `mando.ts`: las órdenes, como en un Total War:
    - clic en un bloque propio para seleccionarlo (con mayúsculas o recuadro, varios);
    - clic derecho en el suelo para moverlo; arrastrar fija el frente y el ancho;
    - clic derecho en un enemigo para atacarlo; doble, corriendo;
    - las teclas F1-F4 para la formación, como en Conquest;
    - grupos con Ctrl+número.

    Es puro donde se pueda: qué orden sale de cada gesto.
  - `hud.ts`: las tarjetas de escuadra (soldados, barra de moral, estado y formación), los botones Alto, Retirada y Listo, el reloj de la
    batalla y los avisos («¡carga!», «¡huyen!»).
- **El flujo:** «Atacar» (o «Unirse» en `panelBatalla.ts`) devuelve el `battleId`. Cuando llega `asignacion_propia`, se abre la vista de
  batalla. Cerrarla no para la batalla, y la ficha gana «Volver a la batalla». Si te atacan, sale un aviso con «Entrar en la batalla». Al
  acabar sale el informe (§3.9).
- **Lo que no hace el cliente:** decidir nada. Ni el contacto, ni el daño, ni la moral, ni si una orden vale: lo pinta y lo pide.

### 4.5 Lo que no se toca

El motor (núcleo, proto, acceso, lanzador y servidor) queda como está. Solo cambia su **configuración**, que ya existe:
- la partida se crea con «batallas en Unity»;
- el lanzador del panel apunta a `node` y a nuestro script, en vez de a Conquest o al proceso de mentira;
- si hace falta, se amplían los puertos en `LANZADOR_PUERTOS`.

---

## 5. Fases

La primera fase ya es una batalla que se manda. Cada fase siguiente la hace mejor o añade un tipo.

| Fase | Qué se hace | Qué se ve | Cómo se sabe que está hecha |
|---|---|---|---|
| **0. Una batalla contra bandidos que se manda, aunque sea fea** | Lo mínimo de las reglas (mover, encarar, contacto, daño cuerpo a cuerpo, moral y desbandada, final). El proceso con el lanzador. El protocolo. La vista cenital con rectángulos. Seleccionar, mover, atacar y alto. La IA de los bandidos. Mientras tanto, las batallas de otros tipos de esa partida se juegan con las mismas reglas en el campo llano, sin sus añadidos | Atacas un campamento, se abre la vista, mueves tus bloques, rodeas a los bandidos, huyen, y el campamento cae en el mapa | La prueba de punta a punta de §4.2, las pruebas de mando y que Víctor la juegue contra un motor local |
| **1. Que se sienta Total War** | Formaciones, correr y cargar, tiro a distancia, desengancharse, despliegue a mano, el aura del héroe, figuras en vez de rectángulos, HUD con moral y avisos, grupos y arrastrar el frente | La batalla de bandidos con buen aspecto y mando completo | Pruebas de cada regla, y Víctor la juega y le gusta. Un batch IA contra IA comprueba que la economía no se dispara (§6) |
| **2. Columna contra columna** | Varios humanos por bando y en los dos bandos, los mercenarios de Séquito con su comandante, incorporaciones, el aviso de «te atacan» y la entrada a mitad | Dos jugadores se enfrentan con sus columnas, cada uno manda lo suyo | Una prueba con dos clientes de prueba que mandan a la vez, y una partida de prueba entre dos personas |
| **3. Caravanas** | Los carros, la disputa, el aguante y el acoso de bandidos | Asaltar una caravana para llevarte carros, o defender la tuya de los bandidos | El resultado trae los `carros_perdidos` correctos y el motor lo acepta en las dos modalidades |
| **4. Pueblo y avanzada** | El objetivo que se toma y la guarnición de serie. El trazado de la avanzada por etapa | Tomar la plaza de un pueblo defendida por los mineros | `objetivos_capturados` aceptado por el motor y saqueo aplicado |
| **5. Asedio** | La muralla, las puertas, los edificios, el camino por rejilla, el combate en la muralla y la plaza central. Hasta 15 héroes por bando | El asalto a una plaza: romper la puerta, subir a la muralla y tomar la plaza | Una conquista aplicada por el motor tras un asedio jugado, y el rendimiento con 40 bloques |
| **6. El lugar** | El relieve del `RecorteDelLugar` (la altura da bonus y frena), el bosque (frena y protege del tiro) y los ríos (solo se cruzan por el vado), para todos los tipos. Variedad de bandidos | Batallas distintas según el sitio | Pruebas de cada efecto del terreno |

Las fases 2-5 se pueden reordenar si Víctor prefiere otro tipo antes. Solo el asedio tiene que ir después de que haya obstáculos, y la
columna contra columna conviene antes que el resto, porque es la primera con varios humanos.

---

## 6. Riesgos

- **Todas las batallas de la partida pasan por nuestro servidor.** Con `batallas_en_unity`, si el lanzador está parado o nuestro proceso
  falla, ningún combate se resuelve: si nadie los reclama, vencen como `fallida` sin castigo a los 5 min. Mientras un tipo no tenga sus
  añadidos, se juega en el campo llano (fase 0).
- **El defensor no estará.** En el mundo, a una columna o a una plaza la atacan cuando su dueño puede estar desconectado. Sus bloques
  aguantan en su sitio con la IA, y quien ataca tiene ventaja. Es el mismo problema que con Conquest, pero se notará más cuando todo se
  juegue. Hay que decidir cuánto espera la batalla y cómo se avisa (§7).
- **Los puertos y las batallas de bots.** Cada batalla ocupa un puerto del lanzador mientras dura (10 por defecto). Si los bots luchan mucho
  y sus batallas duran minutos, llenan los puertos, y las de los humanos esperan en la cola o vencen. Por eso importa la respuesta a las
  batallas sin humanos (§3.11). Los puertos se pueden ampliar con la configuración.
- **Convivir con Conquest en la misma partida.** El lanzador reclama todo ticket sin mirar el contexto y arranca siempre el mismo
  ejecutable. Las partidas con estas batallas no usan Conquest. Si un día hiciera falta mezclarlos, nuestro proceso podría hacer de
  **despachador**: lee el ticket y, según el tipo, arranca `PruebaRed.exe` de Conquest y le reenvía el socket.
- **Llegar al proceso desde el navegador.** El navegador entra en `LANZADOR_HOST:<puerto>`, así que esa máquina y sus puertos tienen que
  estar abiertos al jugador. Si el cliente se sirve por `https`, el navegador exige `wss`, y cada proceso necesita el certificado o un proxy
  delante. En local y en la LAN vale `ws`.
- **Desequilibrar la economía.** Con buen mando se gana más que con números, y con ello más botín. Es lo que se busca, pero con medida. Lo
  frenan la ventana de 24 h del botín (8 completas, luego −15 % cada una) y un batch IA contra IA que compare con los números. Además, por
  el camino de Unity la experiencia es fija por escuadra (4 si gana y 2 si pierde).
- **Justicia entre jugadores.** En una batalla entre dos humanos, una orden se aplica en el paso siguiente (entre 250 ms y el tiempo de ida y
  vuelta). Con 4 pasos por segundo y bloques que tardan segundos en llegar, la diferencia de latencia pesa poco, pero hay que medirla.
- **Un proceso que se cae a mitad.** El lanzador no guarda nada y nuestro proceso tampoco: la batalla vence como `fallida`, sin castigo. Es
  lo mismo que pasa con Conquest. Molesta, pero nadie pierde nada.
- **El tamaño del asedio.** Es casi un juego aparte (obstáculos, muralla, 15 héroes por bando). Por eso va el último de los tipos.

---

## 7. Preguntas abiertas para Víctor

Cada una lleva la respuesta que recomiendo, para que baste con un sí o un no.

1. **Batallas sin ningún humano (bot contra bot, o bandidos contra una columna de bots):** ¿IA contra IA acelerada, la misma tirada que
   los números, o IA contra IA en tiempo real? Recomiendo IA contra IA acelerada (×20), porque sigue las mismas reglas que las batallas
   jugadas (§3.11).
2. **Batallas con humanos en las que no entra ninguno:** ¿cuánto se espera antes de empezar con la IA? ¿Y se juega en tiempo real, para
   que puedan entrar a mitad, o acelerada? Recomiendo 60 s de espera y tiempo real.
3. **Si te atacan estando desconectado**, tus bloques aguantan en su sitio con la IA. ¿Te vale, o el defensor ausente debería tener algo
   más (una IA mejor o un bonus de defensa)? Recomiendo la IA que aguanta en la primera versión, y medirlo.
4. **Las partidas con estas batallas no usan Conquest.** ¿Te vale? Recomiendo que sí, con el despachador hacia Conquest como mejora
   posterior si hace falta.
5. **¿Dónde corre el servidor de batalla en producción?** En la misma máquina que el motor y el lanzador, con sus puertos abiertos. ¿Hace
   falta `wss` desde el primer día, porque el cliente se sirve por `https`?
6. **El orden de los tipos** después de los bandidos: columna contra columna, caravanas, pueblo y avanzada, y asedio (§5). ¿Te vale, o
   quieres otro antes?
7. **El héroe:** ¿aura de general en su primera escuadra (§3.7), o un bloque propio de guardia que lucha y puede caer, como el general de un
   Total War? Recomiendo el aura en la primera versión.
8. **El asedio:** ¿te vale la propuesta (puertas que rompe la infantería pegada a ellas, defensores con bonus en la muralla y la plaza
   central como objetivo), o quieres escalas y arietes de verdad? Recomiendo la propuesta para la primera versión del asedio.
9. **Más héroes que plazas:** ¿entran todos al campo, o hay una cola de refuerzos que entra cuando un héroe se queda sin bloques? Recomiendo
   que entren todos, porque la capacidad del motor ya frena a quien se une.
10. **Cuánto premiar el buen mando:** ¿cuánto más debería ganar quien manda bien frente al combate con números? Recomiendo medirlo en el
    batch y que no pase de +15 puntos de victorias contra la misma IA.
11. **Bandidos:** ¿1, 2 o 3 bloques de milicia según el nivel (los mismos hombres que hoy), o con variedad (hostigadores y hacheros) desde
    el principio? Recomiendo milicia en la fase 0 y variedad en la 6.
12. **Tropas de tiro en cuerpo a cuerpo:** el catálogo solo da el daño del proyectil. ¿Un 30 % de ese daño? Recomiendo que sí: añadir otra
    cifra al catálogo sería tocar el motor.
13. **Frenar cargas con las lanzas:** ¿fuera de la primera versión? Recomiendo que sí, y meterlo en la fase 1 si se echa en falta.

---

## 8. Lo que no cambia

- El motor entero: núcleo, proto, acceso, lanzador y servidor.
- Cuándo se puede atacar: sano, con columna, al alcance y lejos de un campamento de mercenarios.
- Las consecuencias de ganar o perder (`aplicar_resultado`): el botín con su ventana de 24 h, los objetos, los heridos, la mitad del carro,
  la conquista y la experiencia.
- La aparición y reaparición de los campamentos y su nivel.
- Las partidas sin «batallas en Unity», que siguen resolviendo todo con números, como hoy.
