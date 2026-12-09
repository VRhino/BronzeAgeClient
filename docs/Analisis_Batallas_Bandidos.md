# Batallas tácticas contra bandidos: análisis y propuesta

Fecha: 2026-12-09. Estado: **análisis**, no hay nada implementado.

Petición de Víctor: «meter en Bronze Age Client las batallas pero una versión simplificada de la de Conquest, más parecida a la de los Total
War que la que tenemos en Conquest, más resolución matemática que resolución por colliders, de momento solo los bandidos».

Fuentes revisadas:
- **Conquest** (`Conquest_prototype` acedcb60): `Docs/Mechanics/DamageMechanics.md`, `Formations.md`, `UnitEngageSystem.md`,
  `BodyblockSystem.md`, `Docs/GDD.md`, `Docs/Tropas_Del_Motor.md`, `Docs/Arquitectura/28_Del_Mundo_A_La_Batalla_2026-11-13.md`, y
  `Assets/Scripts/Combat/DamageFormula.cs` y `HitDirection.cs`.
- **Motor** (`BronzeAge` fefe4014): `Docs/Mechanics/Combate.md` (§3, §4 y §7.2), `Batalla_Unity_Ciclo.md` (§3, §8 y §9),
  `Generacion_Del_Mundo.md` §13 (`CAMPAMENTOS_BANDIDOS`), `Heroe_Y_Tropa.md` (`TROPAS_RECLUTABLES.combate`), `Reloj_Y_Eventos.md`,
  `proto/bronzeage/v1/battle.proto` y `orders.proto`, y `crates/nucleo/src/nucleo/batallas.rs`.
- **Cliente** (este repo, 0.255.16): `src/main.ts` (ficha del campamento, `atacar` y `ORDEN_DEL_CLIC`), `src/ui/panelBatalla.ts`,
  `src/ui/informeCombate.ts`, `src/contrato/` y `docs/Mundo_3D.md`.

---

## 0. La recomendación, en corto

1. **La batalla la simula el motor, en un módulo puro y determinista** (`crates/combate/src/tactica`): bloques rectangulares con frente,
   flancos y retaguardia, contacto calculado con geometría, daño por fórmula (la de Conquest, sin colliders), moral y desbandada, y pasos
   fijos de 250 ms de mundo. Todo con enteros, como el resto del combate del motor.
2. **Se monta sobre el ciclo de batalla que ya existe.** La `Batalla` del motor (estados, candado de la columna, ámbito `BATALLA:<uuid>`)
   y su `aplicar_resultado` (heridos, bajas, botín, caída del campamento, experiencia) ya sirven para Unity. La batalla táctica es otro
   «servidor de batalla», pero dentro del motor: al acabar compone un `BattleResult` y llama al mismo `aplicar_resultado`. **No hay que tocar
   ninguna consecuencia.**
3. **El cliente solo la enseña y da órdenes**: una vista de batalla en three.js (encima del mundo, como el modo mapa) que pinta los bloques
   con su interpolación, y órdenes `OrdenTactica` por el WebSocket de siempre.
4. **Primera versión: solo `atacar` a un campamento de bandidos**, con un héroe humano en la columna y soldados vivos. Los bots, el acoso a
   caravanas y la columna sin soldados siguen con números, como hoy.
5. **Se calibra contra el combate con números**: un batch con los dos bandos manejados por la IA tiene que dar, por nivel de campamento, el
   mismo porcentaje de victorias que `resolver_combate` (±10 puntos). Así el botín y la economía no cambian por meter la batalla.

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

  El poder es exactamente el de `milicia_lanceros` (`poderBase` 2) con esos hombres. En Unity, el motor los manda como **una escuadra de
  `milicia_lanceros`** sin dueño, de nivel 1 y con moral 100 (`batallas.rs:474`). Con una columna sin tropa no se puede destruir ni el
  campamento de nivel 1 (15 × 1,15 < 20).
- **El ciclo de batalla** (`Batalla_Unity_Ciclo.md`). Con la regla de partida `batallas_en_unity`, `atacar` no resuelve: abre una
  `Batalla`, que pasa por `convocando → asignada → en_curso → aplicada` con su ticket congelado. Mientras dura, la columna queda bloqueada
  (`batalla.bloqueado`) y la batalla va en el ámbito `BATALLA:<uuid>`. Al llegar el `BattleResult`, **`aplicar_resultado`** aplica todas las
  consecuencias (§9): heridos, `cantidad = supervivientes`, experiencia, botín de bandidos, mitad del carro, chatarra y experiencia de
  Facción. El contexto `campamento_bandidos` ya existe en el proto.
- **El reloj** va por eventos, sin tick. El reloj de mundo es el de pared multiplicado por un factor: ×1 en producción y ×N en las pruebas y
  el batch.

### 2.2 En el cliente

- **Atacar bandidos.** La ficha del campamento (`main.ts`, ficha de `campamento`) manda `atacar { objetivo: campamento }`. Sin servidores de
  Unity, el motor responde con el resultado ya hecho y el cliente avisa con «Campamento destruido…» o «El campamento aguanta…». El informe
  (`informeCombate.ts`) se arma con los hechos `combate.campamento_destruido` y `combate.ataque_campamento_fallido`.
- **Las batallas de Unity** solo se ven como una ficha (`panelBatalla.ts`: estado, bandos, «Unirse») y una maqueta en el mapa (espadas
  cruzadas, `docs/Mundo_3D.md`). **El cliente web no puede entrar en ellas**: para jugarlas hace falta el ejecutable de Conquest.
- En el código aparecen `batalla`, `ejercito` y `formacion` (`ORDEN_DEL_CLIC`). Son entidades del **mapa estratégico**, no de un campo de
  batalla: `formacion` es un ejército que se está formando, no una formación táctica.
- **No hay ninguna vista táctica.** Lo más cercano es three.js 0.170 en `src/mundo3d/` (cámara, terreno, figuras y maquetas), que se puede
  reutilizar.

**Conclusión:** el motor ya tiene todo lo de **antes** y **después** de la batalla. Lo que falta es **la batalla misma** (la simulación) y la
vista en el cliente.

---

## 3. El modelo de batalla propuesto

Todas las cifras de esta sección son un **primer borrador**: se ajustan en la calibración (§5, fase 0). Unidades internas: milímetros,
décimas de grado y milésimas, todo en enteros. Los senos y cosenos salen de la tabla `trazado::cos_sen_1000` que ya usa el motor.

### 3.1 El campo

- **Un rectángulo llano de 240 × 160 m.** El atacante despliega en la franja sur (de 0 a 30 m) y los bandidos delante de su campamento, en el
  centro de la franja norte. En la primera versión no hay relieve ni obstáculos. La fase 4 añade el relieve del lugar con el
  `RecorteDelLugar` que el motor ya manda a Conquest.
- **El despliegue es automático:** las escuadras se ponen en línea, en el orden de la columna. Después hay **15 s de preparación** en los que
  solo se puede cambiar la formación.
- **Duración máxima:** 10 min de mundo. Si se acaba el tiempo, **aguanta el campamento**, como en el combate con números, donde un empate
  lo gana el defensor (`TIEMPO_AGOTADO`).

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

- **Azar:** una sola tirada por bloque al empezar (el «día bueno o malo» de esa escuadra), con el `Rng` determinista del motor y en un orden
  fijo. El resto es valor esperado. Así se reproduce paso a paso y se prueba bien, pero dos batallas iguales no salen idénticas.
- **Carga:** cuenta si el bloque recorrió corriendo 15 m o más en los 4 s anteriores al contacto. `bonusCarga` es 1,0 en la caballería y
  0,3 en la infantería (×1,3 en cuña). En la primera versión, frenar una carga con las lanzas queda fuera (§7).
- **Comprobación de escala:** 25 milicianos en línea contra 25 (frente de 9) causan unas 0,29 bajas por segundo. Un choque frontal de igual
  a igual dura entre uno y dos minutos y lo decide la moral, no el aniquilamiento.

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

Cada bloque tiene una moral de 0 a 100. Empieza en la `moral` de su `SquadSnapshot` (hoy 100). La **disciplina** escala todas las pérdidas
de moral: `× (1,2 − 0,1 × tier)`, de modo que una leva de tier 1 pierde ×1,1 y una élite de tier 5 pierde ×0,7.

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

Los +15 del héroe en el combate con números quedan representados por el aura, y la calibración los ajusta. Si la columna no tiene soldados
vivos, la batalla **no es táctica**: se resuelve con números, como hoy, porque un héroe solo no puede destruir el campamento.

### 3.8 La IA

- **Bandidos** (`milicia_lanceros`, sin dueño, nivel 1): nivel 1, un bloque de 10; nivel 2, dos bloques de 15; nivel 3, tres bloques de 20.
  Son los mismos hombres y el mismo poder que hoy. Esperan delante del campamento, mirando hacia donde llega el atacante. Cuando un enemigo
  se acerca a 40 m o menos, cargan contra el más cercano. En el nivel 3, el tercer bloque espera a que haya contacto y rodea para entrar por
  el flanco.
- **Las escuadras del jugador sin órdenes** (también si el jugador se desconecta o cierra la vista): mantienen su posición, devuelven los
  golpes si las trabaron y las de tiro disparan al enemigo más cercano que tengan a su alcance. La batalla sigue sin él y acaba igual.
- **Para el batch:** una IA de atacante simple: avanzar en línea y atacar al más cercano. Sirve para calibrar contra el combate con números.

### 3.9 El final

- **Gana un bando** cuando el otro no tiene ningún bloque firme ni vacilante: todos muertos, fuera del campo o en desbandada. La batalla
  acaba en ese paso, sin persecución. La razón es `ANIQUILACION`, o una `DESBANDADA` nueva si Víctor quiere distinguirla.
- **Si se acaba el tiempo**, gana el defensor.
- **Resultado:** con `porEscuadra` (desplegados, supervivientes y muertos) y `porHeroe` (`derrotado` si su bando pierde) se compone un
  `BattleResult`, y entra por **`aplicar_resultado`** tal cual. Si gana el atacante, el campamento cae con su botín por héroe. Si gana el
  campamento, el atacante queda herido y pierde la mitad del carro. Lo de siempre.

---

## 4. Reparto: motor, contrato y cliente

### 4.1 Motor (autoritativo y determinista)

- **`crates/combate/src/tactica/`**, puro y sin depender del núcleo, como el resto de `combate`: `Campo`, `Bloque`, `Orden` y
  `paso(&mut Campo, &[Orden]) -> Option<Fin>`. Solo enteros: ni un `f32`.
  - **Cómo se sabe que está bien:** las pruebas de cada regla (el flanco ×1,5, el bloqueo solo de frente, la carga, la desbandada, rehacerse
    una vez, salir por el borde) y un dorado de trazas (la misma semilla y las mismas órdenes dan el mismo hash, paso a paso).
- **El núcleo:**
  - `atacar` contra un campamento, con la regla de partida nueva **`batallas_tacticas`**, un héroe humano en la columna y soldados vivos,
    abre una `Batalla` de contexto `campamento_bandidos` que **va directa a `en_curso`**: no hay servidor que asignar ni tokens. Lleva un
    `tactica: Campo` dentro.
  - Una cita **`SucesoBatalla::PasoTactico`** cada 250 ms de mundo por cada batalla táctica activa. Es la única cosa del motor que hace
    algo a paso fijo. Con 10 batallas a la vez son 40 citas por segundo, y cada paso cuesta microsegundos.
  - **`OrdenTactica`** como orden normal: se valida, se anota en el diario y se aplica en el **paso siguiente**, en el orden de llegada.
    Repetir el diario da la misma batalla.
  - Al acabar, el núcleo compone el `BattleResult`, llama a `aplicar_resultado` y emite los hechos de siempre:
    `combate.campamento_destruido` o `combate.ataque_campamento_fallido`, **con las bajas por escuadra**, para que el informe del cliente
    funcione sin cambios.
  - **La foto** (`BANxx`) guarda el `Campo` de cada batalla táctica: una partida que se reinicia a mitad de una batalla la continúa.
- **`batch tactica`:** el mismo emparejamiento con números y con la batalla táctica (IA contra IA), por nivel de campamento y tamaño de
  columna. Mide el porcentaje de victorias, las bajas, la duración y el coste por paso. Es el criterio de calibración (§5, fase 0).

### 4.2 Contrato (proto)

- **`orders.proto`:** `OrdenTactica { battle_id, heroe_id, escuadra_ids[], oneof accion }`, con estas acciones:
  - `Mover { destino, rumbo?, correr }`
  - `Atacar { bloque_id, correr }`
  - `Formacion { familia }`, solo de `formacionesPermitidas`
  - `Alto {}`
  - `Retirada {}`: el bloque sale por su borde.

  Rechazos: `tactica.no_existe`, `tactica.no_es_tuyo`, `tactica.huyendo`, `tactica.formacion_no_permitida`, `tactica.fuera_del_campo` y
  `tactica.acabada`.
- **`battle.proto`:**
  - `CampoTactico { lado_x, lado_y, paso_ms, paso, fase (preparacion | combate | acabada), bloques[], hasta }`.
  - `BloqueTactico { id, lado, squad_id?, tropa_id, heroe_id?, x, y, rumbo, columnas, filas, soldados, soldados_al_empezar, moral, estado,
    formacion, destino?, objetivo_id?, contactos[{ bloque_id, lado_propio }], municion? }`.
  - `estado` es uno de: formado, marchando, corriendo, trabado, reformando, desbandada, fuera o destruido.
  - Va dentro de la `Batalla` del ámbito `BATALLA:<uuid>`, que ya llega a quien combate.
- **`reglas`:** `batallas_tacticas` (bool), en `GET /v1/datos` como `batallas_en_unity`.
- **Ancho de banda:** como mucho 10 bloques de ~60 bytes, 4 veces por segundo: unos 2,5 KB/s por espectador. Se puede mandar entero; el
  cambio parcial por máscara que ya existe (`parcial.ts`) es una mejora para después.

### 4.3 Cliente (mostrar y mandar)

- **`src/batalla/`**, un módulo nuevo:
  - `estado.ts`: guarda los dos últimos pasos e **interpola** posición y rumbo para pintar a 60 fps. Es puro y se prueba con vitest.
  - `vista.ts`: una escena de three.js aparte. Suelo llano con la textura del bioma, y cada bloque como figuras instanciadas en su rejilla
    (`mundo3d/figuras.ts`), del color de su bando y con el estandarte y el icono de su tropa (`iconosTropa`). Las figuras se mueven por un
    paso de marcha y hay un destello en el contacto. Barra de moral sobre cada bloque.
  - `ordenes.ts`: un clic en un bloque propio lo selecciona (con mayúsculas, varios); un clic en el suelo lo mueve (como `marcharAlSuelo`);
    arrastrar fija el rumbo; un clic en un enemigo lo ataca; doble clic, corriendo; las teclas F1-F4 cambian la formación, como en
    Conquest. Es puro donde se pueda: qué orden sale de cada gesto.
  - `hud.ts`: las tarjetas de escuadra (soldados, barra de moral, estado y formación) y los botones Alto y Retirada.
- **El flujo:** «Atacar» en la ficha del campamento abre la vista de batalla con el `battleId` que devuelve `atacar`. Cerrarla no para la
  batalla. La ficha de la batalla en el mapa (`panelBatalla.ts`) gana «Volver a la batalla». Al acabar, el informe de siempre
  (`informeCombate.ts`).
- **Lo que no hace el cliente:** decidir nada. Ni el contacto, ni el daño, ni la moral, ni si una orden vale: lo pinta y lo pide.

---

## 5. Fases

| Fase | Dónde | Qué se hace | Qué se ve | Cómo se sabe que está hecha |
|---|---|---|---|---|
| **0. El modelo y su calibración** | motor | `combate::tactica` con IA contra IA y `batch tactica` | Nada en el juego. Víctor ve una tabla por nivel de campamento: victorias, bajas y duración, con números y con la batalla táctica | Las pruebas de cada regla y el dorado de trazas pasan, y el batch da ±10 puntos de victorias respecto a los números en los niveles 1-3 |
| **1. Ver la batalla** | motor, contrato y cliente | `batallas_tacticas`, la `Batalla` táctica con su cita de paso, la proyección del `CampoTactico`, `aplicar_resultado`; la vista de batalla solo para mirar | Al atacar a unos bandidos se abre la vista: tus escuadras y los bandidos chocan, unos huyen y sale el informe. La batalla se juega sola en 1-2 min | Una prueba de punta a punta contra un motor local (como en 0.255.16): atacar, ver bloques que se mueven, recibir el resultado, el campamento cae o aguanta y el informe sale |
| **2. Dar órdenes** | motor, contrato y cliente | `OrdenTactica` (mover, atacar, alto, correr y carga, formación) y su interfaz | El Total War básico: mover, rodear, cargar por el flanco y hacer huir a los bandidos | Un dorado de órdenes: el mismo diario da la misma batalla. En la app, flanquear rompe antes al bloque de los bandidos que atacarlo de frente |
| **3. Lo que falta para que se sienta bien** | sobre todo el cliente | Retirada por bloque, despliegue a mano en la franja, sonidos y avisos de «¡carga!» y «¡huyen!», atajos, y la vista en el móvil | Más control y más lectura de lo que pasa | Que Víctor la juegue y le parezca bien |
| **4. Más allá de los bandidos de `atacar`** | motor y cliente | El relieve del lugar (`RecorteDelLugar`: la altura da bonus y el bosque frena), la emboscada del acoso a una columna, bandidos variados por nivel (hostigadores, hacheros) y unirse a una batalla táctica | Batallas distintas según el sitio, y la emboscada jugable | Cada una con su prueba y su calibración |

---

## 6. Riesgos

- **Desequilibrar la economía.** Con buen mando se gana más de lo que darían los números, y con ello más botín. Lo frenan la ventana de 24 h
  del botín (8 completas, luego −15 % cada una) y la calibración de la fase 0. Hay que medirlo en el batch con una IA «buena» además de la
  simple.
- **Un paso fijo en un motor por eventos.** Es la primera cosa a 4 Hz del motor. Hay que vigilar el coste en el batch y que el diario no
  crezca: los pasos no se anotan, porque salen del reloj; solo se anotan las órdenes.
- **Latencia.** Una orden se aplica en el paso siguiente: entre 250 ms y el tiempo de ida y vuelta. Para un Total War sin microgestión vale.
  No hay pausa, porque el mundo es compartido.
- **Convivir con Conquest.** `campamento_bandidos` ya es un contexto de Unity. Si una partida tiene a la vez `batallas_en_unity` y
  `batallas_tacticas`, hay que decidir quién gana (§7).
- **Repetibilidad.** Solo enteros y la tabla de senos del motor. Un `f32` en la simulación rompería el dorado y la repetición del diario.
- **El tamaño de la tarea en el cliente.** La vista de batalla es la pieza más grande. Para que la fase 1 sea pequeña, solo se mira.

---

## 7. Preguntas abiertas para Víctor

Cada una lleva la respuesta que recomiendo, para que baste con un sí o un no.

1. **¿Sustituye a la batalla de Conquest contra bandidos o convive con ella?** Recomiendo una regla de partida, `batallas_tacticas`. Con
   ella, los bandidos que ataca un humano van por la batalla táctica del motor aunque haya servidores de Unity, y el resto sigue como esté
   configurado.
2. **¿Tiempo real con órdenes, o desplegar y mirar?** Recomiendo tiempo real sin pausa (fase 2), pasando antes por «solo mirar» (fase 1).
3. **Si el jugador cierra la vista o se desconecta**, ¿sigue la batalla con sus escuadras quietas defendiéndose? Recomiendo que sí.
4. **El héroe:** ¿aura de general en su primera escuadra (§3.7) o un bloque propio que lucha y puede caer? Recomiendo el aura en la
   primera versión.
5. **Si se acaba el tiempo (10 min)**, ¿aguanta el campamento con sus consecuencias (heridos y mitad del carro)? Recomiendo que sí, como el
   empate con números.
6. **Calibración:** ¿la batalla táctica debe ganar lo mismo que con números cuando las dos IA son simples, o premiar el buen mando y por
   cuánto? Recomiendo lo mismo con IA simple, y como mucho +15 puntos con IA buena.
7. **Bandidos:** ¿1, 2 o 3 bloques de milicia según el nivel (los mismos hombres que hoy), o con variedad desde el principio? Recomiendo
   milicia en la fase 1 y variedad en la fase 4.
8. **Tropas de tiro en cuerpo a cuerpo:** el catálogo solo da el daño del proyectil. ¿Un 30 % de ese daño, o una cifra de cuerpo a cuerpo
   propia en `TROPAS_RECLUTABLES`? Recomiendo el 30 % hasta que haya cifras propias.
9. **Frenar cargas con las lanzas y unirse a una batalla táctica ya empezada:** ¿fuera de la primera versión? Recomiendo que sí.

---

## 8. Lo que no cambia

- Cuándo se puede atacar: sano, con columna, al alcance y lejos de un campamento de mercenarios.
- Las consecuencias de ganar o perder (`aplicar_resultado` y `Combate.md` §7.2): el botín con su ventana de 24 h, los objetos, los heridos,
  la mitad del carro y la experiencia.
- La aparición y reaparición de los campamentos y su nivel.
- Los bots y el batch militar, que siguen con números.
