# Batallas del navegador por individuos

Diseño de 2026-12-15 (hilo «Rehacer el mapa de las batallas de pueblo»). Víctor: el paso de las escuadras por calles y huecos es tosco;
hay que abordarlo «como individuos dentro de la tropa que se mueven», no como tropa. Caso de estudio: Total War Warhammer 3.
Este documento acota el cambio antes del código. Cuando esté hecho, lo que quede vigente pasa a `docs/Analisis_Batallas_Bandidos.md` §3 y
§4.4 y este fichero se borra.

## 1. La idea

- La **escuadra** es la formación: un ancla (x, y, rumbo, columnas) con sus sitios, y lleva las órdenes, el camino (A\*), la moral y el
  estado. Es lo que manda el jugador; nada cambia en órdenes, cartas, selección, trazo, Espacio ni en el resultado que va al motor.
- Cada **hombre** existe en el servidor de batallas: tiene posición, persigue su sitio y esquiva los sólidos (sus formas reales, no celdas
  de 4 m) y a sus compañeros. Por un paso estrecho la escuadra **no cambia de formación**: los hombres se apretujan y pasan siguiendo el
  rastro del ancla, y al salir vuelven a su sitio.
- El cliente pinta los hombres donde el servidor dice.

## 2. Decidido por Víctor

- Los aliados se estorban (2026-12-25; antes se cruzaban sin tocarse): dos hombres de escuadras aliadas no ocupan el mismo sitio.
  - Cada hombre anda hasta topar con el aliado que tiene delante, y se abre hueco a empujones a la mitad de su paso; parada su escuadra y ocupado
    su sitio, espera donde está (`entreAliados`). Los que se pisan se apartan (`taponar`): el que marcha empuja más que el parado, y los que llevan una
    escala o empujan una torre o un ariete, o van a cogerlos, se abren paso.
  - La escuadra espera a la aliada que tiene delante si va al mismo lado y no más despacio; si es más lenta, la adelanta entre sus hombres. La que
    llega a un sitio ocupado por otra parada se queda delante. La que va a atacar rodea por un lado a la aliada que ya pelea; si no cabe (una puerta,
    una calle), se mete entre sus hombres (`aliadaDelante`). Los que huyen o se retiran y la caballería lanzada no esperan a nadie.
- Escalas (fusionado en 0.268.23): soldado 1,80 m, separaciones de Conquest (línea 1,05, muro 0,65, cuña 1,1, dispersa 2,0); celda del
  trazado = frente de la milicia de lanceros en línea (4,55 m/ul).
- Lucha sobre las murallas: al final, como problema propio.

## 3. Por defecto (propuestos sin respuesta; cambian si Víctor dice otra cosa)

| # | Punto | Por defecto | Fase |
|---|-------|-------------|------|
| 1 | Vida | Cada hombre tiene su vida; el daño de las cifras actuales cae en hombres concretos (los que están al alcance del arma) | 2 |
| 2 | Enemigos | Se taponan: un hombre no atraviesa a un enemigo. El empuje por masa, fuera | 2 (empuje 4) |
| 3 | Tiro propio | Los aliados no paran los disparos propios; sin fuego amigo | 3 |
| 4 | Cuerpo | Radio 0,3 m a pie (cabe en el muro de 0,65 m), 0,8 m a caballo (velocidad ≥ 60) y 1,2 m el carro de guerra (`RADIO_CARRO`, 2026-12-20) | 1 |
| 5 | Cambiar de formación | Sigue la regla de 3 s con +25 % de daño hasta la fase 4 | 4 |
| 6 | Banderas, suministros y carros | Cuentan los hombres que están dentro del círculo, no el centro de la escuadra | 1 |
| 7 | Carga | El bonus solo para los hombres que llegan corriendo | 2 |
| 8 | Altura | En el suelo, sin ventaja por altura. En lo alto del muro de piedra (fuerte y ciudadela), la de «El muro» (Víctor, 2026-12-23) | §8 |
| 9 | Obstáculos y proyectiles | Casas y empalizadas paran el tiro tenso; el que va por alto pasa por encima; el bosque, por probabilidad según los metros cruzados. Se vuelve a preguntar al empezar la fase 3 | 3 |
| 10 | Forma de tiro de cada tropa | Tabla del cliente, sin tocar el motor | 3 |

## 4. Fases (un PR cada una, sin fusionar hasta su orden)

1. **Movimiento por hombre**, con el combate aún por escuadra (este documento, §5).
2. **Cuerpo a cuerpo y bajas por hombre**: pelean los hombres al alcance del arma; vida por hombre; enemigos que se taponan; carga por hombre.
3. **Tiro sobre hombres**: cada descarga se calcula al disparar (dónde cae cada proyectil) y se aplica al llegar; obstáculos; forma de tiro por tropa.
4. **Formaciones deformadas y empuje**: el bonus de formación es de cada hombre en su sitio con un compañero al lado; una formación parada en una
   calle reparte sus sitios al ancho y conserva el bonus; empuje por masa; quitar o no la regla de cambio de formación.

## 5. Fase 1: movimiento por hombre

### 5.1 Qué cambia

- **Sólidos con su forma real** (`servidor-batalla/solidos.ts`, nuevo): las casas y la extracción como cajas giradas (`Caja` de
  `src/batalla/campo/pueblo.ts`), la cerca y las empalizadas como tramos (`Tramo`) con sus huecos, y el agua honda y los acantilados de la
  rejilla. Con un índice por cubos para que sea barato. Son datos planos (salen del hilo del campo, `campoAparte.ts`, por `postMessage`).
- **El camino del ancla**: el A\* sigue sobre una rejilla, pero lo bastante fina para que todo hueco del trazado de 3 m o más quede abierto
  (hoy 4 m: una puerta de 6,8 m puede quedar en una celda o en ninguna).
- **El ancla ya no se pone en columna**: fuera `porElPaso`, `anchoLibre` y `Bloque.estrecho`. Las columnas son las de su formación. El ancla
  anda por su camino y **espera a sus hombres**: si se le quedan atrás (rezago), frena; no se queda nunca parada del todo mientras haya rastro.
- **Cada hombre** (`servidor-batalla/hombres.ts`, nuevo, puro): persigue su sitio. Si de él a su sitio no hay línea despejada (con su radio),
  va al punto más adelantado del rastro del ancla que vea despejado. Se aparta de sus compañeros de escuadra (los enemigos, en la fase 2;
  los aliados, §2). Nunca entra en un sólido: el paso de cada hombre se trocea a ≤ 0,4 m y se saca fuera del sólido si hace falta.
  Velocidad: la de su escuadra hasta ×1,25 para alcanzar su sitio; con la escuadra quieta, 1,4 m/s (como `ANDAR` del cliente).
- **Los sitios** son los de `sitios()` de `src/batalla/soldados.ts` (puro, sin three), los mismos que ya pinta el cliente; el servidor los
  importa. El hombre `i` va al sitio `i`; al caer hombres o cambiar de formación, `repartir()` reasigna (se pasa a un módulo común si hace falta).
- **Bajas** (el número sigue saliendo por escuadra): cae el hombre de la primera fila más cercano al enemigo que hizo el daño; en el tiro, uno al azar con semilla.
- **Desbandada y retirada**: los hombres siguen al ancla como al andar. `shortcut:` cada uno huyendo por su cuenta, en la fase 2.
- **Contacto y daño**: siguen por el rectángulo del ancla, como hoy. `shortcut:` hasta la fase 2.
- **Banderas, suministros y carros**: `enCirculo` cuenta los hombres dentro del círculo.

### 5.2 Red

`BloqueVisto` gana `desvios: number[]`: tríos planos `[i, dx, dy]` con los hombres que están a más de 0,25 m de su sitio, en decímetros
enteros respecto a su sitio. En formación por campo abierto va vacío. El cliente calcula los sitios con la misma función y la misma semilla
(`b.id`), y cada soldado de `Tropa` persigue la posición del servidor (sitio + desvío) con su suavizado de siempre. Lo del cliente que deje
de usarse (la reasignación propia de sitios, si sobra) se quita.

### 5.3 Firmas que se fijan para trabajar en paralelo

```ts
// servidor-batalla/solidos.ts
export interface Solidos { /* datos planos: cajas, tramos, celdas de agua/acantilado y el índice */ }
export function solidosDe(trazado: Trazado | null, noSePisa: Rejilla): Solidos;
export function choca(s: Solidos, p: P, radio: number): boolean;
export function sacar(s: Solidos, p: P, radio: number): P;              // el punto libre más cercano
export function despejado(s: Solidos, a: P, b: P, radio: number): boolean; // el segmento a→b, con ese radio, no toca nada

// servidor-batalla/hombres.ts
export interface Hombre { x: number; y: number }
/** Mueve los hombres de una escuadra un paso hacia sus destinos (sitio i → destinos[i]); devuelve el rezago (m, percentil 80 de la distancia a su sitio). */
export function moverHombres(hombres: Hombre[], destinos: P[], rastro: P[], s: Solidos, o: { velocidad: number; radio: number; dt: number }): number;
```

### 5.4 Cómo se sabe que está hecho

1. Una milicia en línea (30 hombres, 10 de frente) cruza la puerta de 6,8 m de una empalizada y una calle entre dos casas más estrecha que su
   frente: llega toda al otro lado, en sus sitios, **sin cambiar de columnas**, y ningún hombre está dentro de un sólido en ningún paso.
2. Por campo abierto, marchando en formación, `desvios` va vacío (o casi).
3. Dos escuadras aliadas que se cruzan llegan las dos; diez mandadas al mismo punto no se amontonan.
4. Una bandera cuenta los hombres dentro de su círculo.
5. Prueba de carga 15 contra 15 (~900 hombres): el paso medio por debajo de 1,5 ms en el PC de Víctor; se da la cifra antes y después.
6. Las ~250 pruebas de batalla pasan (las que miraban la columna en paso estrecho se reescriben para mirar lo nuevo).
7. Capturas en la aldea de trigo nivel 1: una milicia entrando por la cerca, por la abertura de la granja del centro y por la puerta del
   campamento, antes y después.

## 6. Fase 2: cuerpo a cuerpo y bajas por hombre

### 6.1 Qué cambia

- **Vecinos** (`servidor-batalla/pelea.ts`, nuevo, puro): al empezar cada paso, todos los hombres en campo de todas las escuadras en cubos de
  2 m. Con ellos se buscan los enemigos al alcance y se taponan; también los aliados de otra escuadra (§2).
- **Alcance**: el `combate.alcance` de la tropa (el «↔ 2 m» de la ficha), de borde a borde de los cuerpos (centros menos los dos radios). Las de
  tiro, en cuerpo a cuerpo, 1 m (y su `cuerpoDeTiro`).
- **Quién pega a quién**: cada hombre, al enemigo más cercano a su alcance, prefiriendo el que tiene delante (el rumbo de su escuadra). Una
  escuadra está **trabada** con otra si algún hombre suyo tiene a uno de ella al alcance: eso para la orden de mover, da la moral por lados, el
  desenganche, `queHace` y la IA, como el rectángulo hasta ahora.
- **El miedo, según cuántos** (Víctor, 2026-12-26, 0.271.192; antes, uno solo por la espalda asustaba como una escuadra entera): lo que quita por
  segundo que le peguen de flanco o de espaldas crece con los hombres que le pegan por ahí, y es entero desde un tercio de los suyos (`moral.asusta`).
- **Daño por hombre**, a ritmo continuo como hoy (sin tiradas, para que el equilibrio no cambie): cada hombre que pega hace
  `dt / cadencia × danoGolpe × acierto`, por el lado (frente, flanco o retaguardia: dónde está el que pega respecto al rumbo de la escuadra del
  que recibe; en la que entra a pelear, por dónde le entró la escuadra: «El flanco, al entrar»; de la caballería que carga, por dónde entró:
  «Carga por hombre»), el bloqueo, la formación, el día, el cambio de
  formación, el nivel, vacilante y su carga.
- **Heridas por hombre** (`Bloque.heridas`, en paralelo a `hombres`): el daño cae en el hombre al que se pega. Cuántos caen lo sigue diciendo la
  herida de la escuadra (uno por cada `vida`, como antes); **quiénes, los más heridos** (su sitio lo ocupa el último, como en la fase 1). Con la
  vida de cada uno a secas, cada hombre de la primera fila recibía de uno solo y caían todos a la vez a la media hora de pelea, y ninguno antes.
  El tiro (por escuadra hasta la fase 3) cae en hombres al azar con semilla; los suministros curan primero a los más heridos.
- **Afianzada** (brace, `docs/Analisis_Batallas_Bandidos.md` §3.4): cada hombre pega hasta a 3 enemigos distintos (`blancosDe`, los más cercanos
  primero) a ±30° de su rumbo, con el daño entero a cada uno; los de la 2.ª fila, con el alcance más la separación entre filas. Todos los
  que alcanzan cuentan para trabar la escuadra. Las demás escuadras siguen con un solo blanco por hombre (`blancoDe`).
- **Enemigos que se taponan**: tras andar, ningún hombre queda a menos de los dos radios de un enemigo (se aparta él, y fuera de los sólidos).
- **Entran todos** (Víctor, 2026-12-26, 0.271.184; antes solo se adelantaba la primera fila, hasta 4 m): en una escuadra de infantería trabada
  que no se va (sin orden de mover), cada hombre, de cualquier fila, va a por el enemigo más cercano que ve, a 18 m como mucho y hasta tenerlo a
  medio alcance; a por cada enemigo van dos, y el que no encuentra hueco espera detrás (`ENTRA`, `entrar`). Acabada la pelea vuelven a sus
  sitios. No entra contra la caballería que la está arrollando, hasta que pasa la carga, ni tras quien se va (retirada, orden de mover o
  escaramuza).
- **El flanco, al entrar** (Víctor, 2026-12-26, 0.271.185; antes duraba toda la pelea, porque la escuadra trabada no se giraba): la que entra a
  pelear da la cara al primero que la toca y se gira hacia él, a 30° por segundo. Le recibe por donde le entró (de 45° a 135°, de flanco; más,
  de espaldas) solo hasta tenerlo a 45° o menos; desde ahí lo mira cada hombre, como en el choque de frente. Los demás que la tocan le pegan,
  mientras siga con ese, por donde le entraron: con la cara dada a otro no se puede girar. Si el primero cae o se va, se gira hacia el siguiente
  (`frentes`, `encarar`). Vale para el daño, el bloqueo y la moral. No se giran, y el lado lo sigue mirando cada hombre: la afianzada, el muro de
  escudos, las de tiro, la caballería, la arrollada por una carga mientras dura, y la que está en lo alto del muro o lleva una escala, una torre
  o un ariete.
- **La bandera va con sus hombres** (Víctor, 2026-12-26, 0.271.192; antes se quedaba donde empezó la pelea, hasta 19 m atrás al ir a ayudar a otra):
  en la escuadra que entra a pelear, cuando los hombres se apartan de media más de 4 m de sus sitios, el ancla los sigue a su paso
  (`ENTRA.bandera`). Acabada la pelea, forma ahí. No la sigue la que está en guardia sin orden de atacar, que vuelve a su puesto, ni la que está en
  lo alto del muro o lleva una escala, una torre o un ariete.
- **Cerrar la línea** (`cerrarLinea`), lo de antes, queda para el muro de escudos y las de tiro (la primera fila, 4 m como mucho) y para la caballería (toda).
- **La afianzada guarda la línea** (Víctor, 2026-12-26, 0.271.184): nadie sale de su sitio ni la escuadra se gira. Mientras toca al enemigo sus
  sitios quedan fijos: el de detrás tapa el hueco del que cae delante y los demás no se mueven; entre dos hombres no cabe un enemigo (`FIJA`,
  `fijarLaFila`). A los 3 s sin tocar a nadie vuelve a formar. La máquina no la saca de ahí. La de lanza a la que pillan sin afianzar (andando o
  formando) entra como las demás.
- **El muro de escudos no se atraviesa** (Víctor, 2026-12-26, 0.271.189; antes, los enemigos se metían entre sus hombres y lo cruzaban, sobre todo al
  empujar): mientras toca al enemigo guarda la línea como la afianzada, y el enemigo de a pie que acaba dentro de su rectángulo, o al otro
  lado, sale por el lado por el que venía (`sacarDelMuro`). El rectángulo va con los hombres, no con el ancla, que al empujar se les adelanta.
  Rodearlo sí se puede: un muro solo se cubre de frente, y los flancos los cubre otra tropa. Solo en el suelo; la caballería, con sus reglas.
  Los suyos sí lo cruzan, y son ellos los que se apartan: la que guarda la línea no se descoloca (Víctor, 2026-12-26, 0.271.192; `taponarTodos`).
- **Carga por hombre**: la escuadra carga como hoy (12 m corridos en 4 s al trabarse, y la moral del cargado), pero el bonus de daño solo lo
  llevan los hombres que llegan corriendo (lo que anduvo cada uno en la ventana de la carga, la mitad de esos metros o más). La caballería que se
  mete en el enemigo le pega por el lado por el que entró, aunque lo atraviese, hasta que se separan 4 m (`entradas`; Víctor, 2026-12-26,
  0.271.189; antes, mirado hombre a hombre, la carga de frente acababa pegando por la espalda, y la de la espalda, de frente). Si la cargada se
  gira hacia los caballos, de frente.
- **Huida y retirada**: cada hombre corre por su cuenta hacia su borde, sin formación (el ancla sigue marcando dónde está la escuadra).
- `shortcut:` el desenganche (los que lo tenían trabado le siguen dando mientras se aleja) sigue por escuadra; con lo del alcance si se nota.

### 6.2 Red

`BloqueVisto.golpean`: los hombres (índices) que pegan en este paso; el cliente anima solo a esos. Gizmos F11: una línea roja de cada hombre
a quien pega y su alcance (`GizmosDelBloque.golpes`, tríos `[i, x, y]` en cm).

### 6.3 Cómo se sabe que está hecho

1. Cara a cara, línea contra línea: solo pegan las primeras filas.
2. En ningún paso hay dos enemigos solapados (a menos de los dos radios).
3. Un ataque por el flanco cuenta flanco (al entrar: §6.1).
4. La carga solo para los que llegan corriendo.
5. Equilibrio: un 30 contra 30 de milicias de frente dura y causa bajas dentro de ±25 % de lo de main; la batalla de la prueba de carga acaba
   parecida (escuadras en pie).
6. Prueba de carga 15 contra 15 en pleno combate: ≤ 2 ms por paso.
7. Capturas con F11: choque de frente, ataque por el flanco y pelea en una calle de la aldea.

## 7. Fase 3: tiro sobre hombres

Decidido por Víctor (2026-12-15): las casas, las empalizadas y la cerca del pueblo paran el tiro tenso; el tiro por alto pasa por encima; cada
descarga se calcula al disparar (dónde cae cada proyectil, sobre hombres concretos) y se aplica al llegar; la forma de tiro de cada tropa
(tensa o por alto) va en una tabla del cliente; los aliados no paran los disparos propios y no hay fuego amigo; el bosque (parar por
probabilidad) no entra ahora.

### 7.1 Qué cambia

- **La tabla** (`src/batalla/tirosDeTropa.ts`, la leen el servidor y el navegador, como `formasDeTropa.ts`): por tropa, `tensa` o `alto` y la
  velocidad del proyectil (m/s). Arcos (arqueros, compuestos, escitas, inmortales, jinetes escitas): por alto. Hondas y jabalinas (honderos,
  rodios, agrianos, escaramuzadores, peltastas): tenso. La que no está, tenso.
- **Disparos por hombre**: cada hombre de la escuadra que tira suelta un proyectil cada `cadencia` s (cada uno con su desfase, para que no
  salgan todos a la vez). El blanco de la escuadra sigue siendo el de hoy (`blancoDeTiro`: abanico y alcance).
- **Dónde cae, al disparar**: a un hombre al azar (con semilla) del blanco. Acierta con la probabilidad de hoy (precisión × distancia ×
  formación), así que el daño medio no cambia; el que falla cae en el suelo a 1–4 m de él. El tiro tenso que cruza una casa, una empalizada o
  la cerca cae en ella (`tope` en `solidos.ts`); el agua y los acantilados no paran nada.
- **Al llegar**: tarda distancia / velocidad (el alto, ×1,3 por el arco). Si el hombre al que iba sigue vivo, recibe el golpe de hoy (con el lado
  de la escuadra que tira respecto al rumbo del blanco, como hoy: por tirador, la batalla grande de la IA se quedaba sin acabar); si cayó antes, el proyectil se pierde. Los vuelos van en `Batalla.vuelos`.
- Sin fuego amigo: un proyectil solo puede dañar al hombre al que iba.
- `shortcut:` el bosque no para nada; por probabilidad, cuando haya bosque en los campos de batalla.

### 7.2 Red

- `BloqueVisto.disparos`: los proyectiles que salieron en este paso, `[i, x, y, vuela, acierta]` (el tirador `i`, dónde cae en cm, el vuelo en
  ms y si da a un hombre). El cliente los vuela de verdad (`piedras.ts`) desde el hombre `i` hasta su punto: deja de echarlos a su ritmo.
- Gizmos (F11): los proyectiles en el aire de cada escuadra, de dónde a dónde y si van por alto: el cliente pinta su trayectoria y una cruz
  donde caen (roja si dan, gris si no).

### 7.3 Cómo se sabe que está hecho

1. Una casa entre honderos y blanco: sus piedras caen en la casa y el blanco no recibe daño; con arqueros, el daño llega.
2. El daño llega con el retraso del vuelo, al hombre al que iba; el que cae antes no recibe el suyo.
3. Equilibrio ±25 % frente a main: tiradores contra infantería y tiradores contra tiradores (bajas a los 60 s).
4. Carga 15 contra 15 no peor que la de la fase 2.
5. Capturas con F11: tiro tenso parado por una casa y tiro por alto por encima.

## 8. El muro (fase 1, 0.271.107)

Las batallas en lo alto del muro de piedra del fuerte y de la ciudadela (desde 0.271.109): reglas aprobadas por Víctor el 2026-12-23. La
plaza y su empalizada no lo tienen. Las escalas van en la fase 2 (§9); las torres de asedio, el ariete y la empalizada que se rompe, después.

### 8.1 Qué cambia

- **Dos pisos.** Cada escuadra y cada hombre está en un piso: el suelo o lo alto del muro (`Bloque.piso`, en bits: 1 el suelo, 2 el muro, 3
  en una subida, que es de los dos). Se pisan el paso del muro, los machones y los torreones; las torres, no. Solo se cambia de piso por las
  subidas de 6 m: quien pisa el muro desde el suelo de arriba de un patio, o el suelo desde el muro, sigue en su piso (antes se quedaba
  arriba sin su escuadra y la batalla se atascaba). Bajo el torreón de una puerta, unos pasan por el suelo y otros están encima (`servidor-batalla/muro.ts`, `CLASE`).
- **Caminos.** El A* busca primero en el piso de la escuadra; si no llega, por los dos pisos, juntos en las subidas (`buscarCaminoEnPisos`).
  Las zonas sin salida se saben sin buscar, también entre pisos (`seTocan`): se rehacen solo dentro del campo jugable cada vez que cambia una
  puerta (`prepararZonas`, en `rehacer`), y en un paso solo se rebuscan 6 caminos por el cambio de una puerta (`REBUSCAS_POR_PASO`); las
  demás siguen con su camino viejo hasta el paso siguiente, para que abrir una puerta no dé un tirón.
- **Las mismas órdenes arriba.** El clic derecho o el trazo en lo alto del muro mandan con `piso: 2`; el servidor encaja la formación en el
  paso (`enElMuro`): de cara al campo, con las filas que caben en lo hondo; de través, cortando el paso, los que caben a lo ancho (una
  milicia de 25, 12 de frente).
- **Golpes, empujones y choques**, solo entre hombres del mismo piso; el de una subida, con los dos.
- **La caballería y los carros no suben.**
- **El tiro:** del muro al suelo, +20 % de alcance; del suelo a uno del paso o de un torreón, el pretil para la mitad de lo que le da (no al
  de una subida); entre dos de arriba, normal (`ALTURA`).
- **La huida:** la que huye del muro baja por su subida más cercana, en formación, hasta el pie; con un enemigo en esa subida, se queda y pelea.
- **Banderas:** el muro no tiene; estar arriba no cuenta para tomar la de abajo.
- **Las puertas** empiezan cerradas, y cerradas no se pasan. El dueño (al empezar, el defensor) las abre y cierra con un clic; no se cierra
  la que tiene a alguien en su boca: la orden espera a que quede libre. Quien aguanta 20 s solo en su torreón pasa a mandarla. Una escuadra de
  a pie pegada a una cerrada la golpea entera (los de delante pegan y los de detrás empujan): con 20 hombres o más cae en 7 min (`PUERTA.rompe`),
  y con más escuadras no antes; la rota ya no se cierra. Su hueco se pisa en todo su ancho.
- **La IA del fuerte:** el defensor pone sus tiradores tras el pretil junto a las puertas de fuera, una escuadra de infantería en cada una y
  la reserva en la X; tiene cerradas las de fuera y abiertas las dos de dentro mientras no pierda la X. El atacante, con todas las de fuera
  cerradas, va a romper la más cercana; con alguna de fuera abierta y todas las de dentro cerradas, la más cercana de dentro. La infantería de la IA va a por los de su piso.

### 8.2 Cómo se sabe que está hecho

`pruebas/batallaMuroPisable.test.ts`: la milicia de través forma 12 de frente; dos milicias pelean arriba sin caerse; nadie pega a otro piso,
tampoco bajo el torreón; el +20 % y la mitad del pretil, y el de la subida sin pretil; una puerta sin ariete cae en 7 min; el torreón
aguantado 20 s; la puerta que espera a su boca libre; de un sitio del muro a otro sin bajar; la huida por la subida y la que se queda; en una
subida pelean el de arriba y el de abajo; en una batalla de la IA en el fuerte nadie se queda en otro piso que su escuadra; y la IA
atacante va a romper una de dentro cuando las de fuera están abiertas. En la mesa, `?tipo=fuerte&lado=defensor` juega la defensa.

## 9. Las escalas (fase 2, 0.271.108)

Las reglas de Víctor del 2026-12-23 (la página «Las escalas»). La IA atacante con escalas es la fase 4; las torres de asedio, el ariete y la
empalizada que se rompe, después.

### 9.1 Qué cambia

- **Los juegos.** Un juego son 4 escalas juntas, 6 m de ancho. Hay 3 en el fuerte y 4 en la ciudadela (`ESCALA.juegos`,
  en `servidor-batalla/escalas.ts`, el único sitio donde se cambia la cantidad; la mesa la coge al abrir la batalla siguiente). Empiezan tirados
  en fila delante de la bandera del atacante.
- **Cogerlas.** Clic derecho en un juego tirado: la escuadra va a él y se lo carga. Solo el atacante y solo los de a pie (`no_a_pie`). Con él a
  cuestas no corre (se le quita la carrera), no tira y no forma muro de escudos (`con_escala`). Si la escuadra huye o cae, el juego queda en el
  suelo, donde lo dejó, y otra lo puede coger.
- **Apoyarlas.** Con el juego a cuestas, clic derecho en el muro: va a su pie y lo apoya en 5 s. Vale en un trozo de muro sin torreón (ni puerta)
  ni torre al lado, por el lado de fuera; en un muro de dentro, por el lado que no da a la base del defensor. Delante, 1,5 a 6 m de suelo que
  se pise (ni agua, ni roca, ni cobertura), y ninguna otra escala, ni un sitio de torre mientras quede una entera, a menos de 7 m (`sitioDeEscala`, el mismo en el cliente y en el servidor). Al
  pasar el ratón por el muro con una escuadra con escala elegida se ve la escala, verde donde vale y roja donde no; donde no vale, la orden ni
  se manda. En el fuerte, el muro de dentro tiene el cortado de roca delante por el lado del atacante: solo vale el de fuera.
- **Apoyada es una subida más** del mapa de pisos: su caja (6 m de ancho, del pie, 4 m fuera de la cara del muro, a 2 m sobre el paso) se
  pisa en los dos pisos y es `CLASE.escala`, con enlace. Los caminos, las zonas, la huida y el cambio de piso la usan sin más. Se pone y se
  quita en su sitio (el muro, sus clases y sus enlaces, y solo sus celdas en las zonas del muro: `retocarZonas`): apoyar o tirar una escala
  cuesta lo que abrir una puerta (36 ms frente a 37).
- **Trepar.** Por ella se va a 0,6 m/s: una milicia de 25 está arriba en unos 25 s sin nadie enfrente. Detrás suben otras por la misma, y por
  ella también se baja. Quien trepa (en la escala, sin pisar aún el paso: `trepa`) no pega ni para golpes: recibe un 50 % más, y el pretil no
  le protege. Por la escala, sobre la cara del muro, cada uno va con los sólidos del muro; fuera de ella, con los del suelo.
- **Tirarlas.** Con defensores en la cabeza de la escala (el paso junto a ella) y ningún atacante arriba junto a ella, en 5 s la tiran: quien
  va por encima de la mitad muere, los de debajo caen a su pie (2 s derribados), y quien ya pisa el muro se queda arriba. La escuadra sigue donde
  quedan más de sus hombres. La caída se puede levantar una vez; a la segunda, se rompe.
- **La IA del defensor** manda una escuadra de a pie a la cabeza de cada escala que se apoya o está apoyada, antes que guardar las puertas.
- **La huida:** quien huye de arriba baja por su escala si es su bajada más cercana (solo por las de su bando).
- **En pantalla:** los juegos tirados, el de cada escuadra sobre sus cabezas, la que se alza mientras se apoya, la apoyada y la rota; y los que
  trepan, a su altura a lo largo de la escala.

### 9.2 Cómo se sabe que está hecho

`pruebas/batallaEscalas.test.ts`: una milicia apoya en 5 s y sube sus 25 hombres en 15–35 s a un tramo vacío; en uno defendido la rechazan, se
la tiran, y ninguno de los que trepan pega; quien trepa recibe un 50 % más; con la escala a cuestas no se corre, no se tira ni se forma muro de
escudos, y la caballería no la coge; la segunda caída la rompe, y la que huye la suelta y otra la coge; la IA del defensor acude a la cabeza;
quien huye de arriba baja por ella; y si se la tiran con la escuadra arriba, nadie cambia de piso. El 15 contra 15 del fuerte cuesta lo mismo
que en la fase 1 (5,8 ms de media por paso). En la mesa, `?tipo=fuerte` juega el asalto con escalas.

### 9.3 La ciudadela (0.271.109)

Las mismas reglas del muro y de las escalas: su muro de piedra se pisa, con sus 22 subidas; sus seis puertas empiezan cerradas (la grande y la
norte de la ciudad, que dan al campo; la del fuerte, su poterna, la alta y la rampa, de dentro); y tiene sus 4 juegos, que si caen en el agua
de delante de la bandera del atacante se le acercan hasta suelo que se pise (`alPisable`, la regla de `alSeco`). La atalaya se queda con su
empalizada, sin segundo piso ni escalas (`ponerMuro`, solo en las etapas 2 y 3). Con todo cerrado, el defensor llega desde donde nace a sus
cuatro banderas, por el muro y sus subidas. La IA del defensor tiene abiertas las de dentro mientras conserva todas sus banderas menos la base:
en el fuerte, la X; en la ciudadela, en cuanto cae la A o la B de la ciudad, cierra el fuerte. Las zonas sin salida ya eran de los dos pisos (§8).
`pruebas/batallaEscalas.test.ts` («la ciudadela»): sus 4 juegos se pueden coger y con ellos se toma un tramo vacío de la muralla de la ciudad; en una batalla de la IA
nadie se queda en otro piso que su escuadra. En la mesa, `?tipo=ciudadela` (y `&lado=defensor`).

## 10. Las torres de asedio (fase 3, 0.271.110)

Cifras en `servidor-batalla/torres.ts` (`TORRE`, por ajustar jugando); lo demás, en `muro.ts`.

- **Dónde.** Una en el fuerte y dos en la ciudadela (una por sitio), cada una frente a su sitio, a `TORRE.salida` (150 m) de la cara del muro
  por su carril o lo más lejos que quepa en el campo y se pise, nunca a menos de `TORRE.fueraDeTiro` (100 m): unos 2,5 min de empuje;
  ninguna en la atalaya. Los sitios donde se arriman vienen del plano (`asedio` en `fuerte-v2.json` y `ciudadela-v2.json`,
  de `pruebas/planos-aldea/avanzadas2.py`): un punto del muro y su normal de fuera; `obraDeFuerte` los pasa al campo con `cara`, medio fondo
  del muro. Su carril, de `TORRE.carril` m hasta la cara del muro, se pinta en el suelo para los dos bandos.
- **Empujarla.** Clic derecho en una torre parada con escuadras de a pie del atacante elegidas (`{coger:{torre}}`): van a ella (con doble clic,
  `correr`, a la carrera; lo mismo para coger un juego de escalas) y la empujan al llegar, ya sin correr; en la que ya empujan, el clic no hace nada; con ella, clic derecho en el carril de un sitio libre (`{arrimar:{sitio}}`): van a su pie y, por él, recto hasta el muro. La torre va
  delante de su escuadra, a `TORRE.velocidad` (1 m/s) con 20 hombres y, con menos, como la toma de un carro (`velocidadDeTorre`). Los que
  empujan no tiran, y los tiros que les llegan de delante de la torre le dan a ella. Rechazos: `sin_torre`, `torre_ocupada`, `no_se_arrima`.
- **Arrimada.** Su subida (`subidaDeTorre`: de su espalda a `TORRE.entra` m dentro del paso del muro, `TORRE.puente` m de ancho, 5 hombres)
  se estampa como la de una escala (`apoyar`, clase `CLASE.puente`, que como la escala pasa sobre la cara del muro); es una subida más del
  atacante (`subidaDe`). Ya no se mueve ni la tiran.
- **Romperla.** `TORRE.vida` 26000: cada tiro le quita su daño y cada hombre de a pie del defensor pegado a ella `TORRE.golpe` por s. Una
  escuadra de 20 arqueros le quita unos 480 por s y la tiene a tiro los últimos ~28 m: con una llega con la mitad; con dos cae a unos 4 m.
  Si cae arrimada, se quita su subida y muere uno de cada dos de los que hay en ella; los demás, al piso que pisan.
- **Si la sueltan.** Si la escuadra que la empuja huye o cae, la torre se queda parada donde está y otra la puede coger.
- **La IA del defensor.** Sus escuadras de tiro suben al muro junto a lo amenazado (el sitio adonde va una torre o, mientras no tenga, el más cercano a ella, desde que empieza la batalla:
  por el muro tardan más que ella; la cabeza de una escala
  que se apoya, una puerta que golpean: `amenazas` en `ia.ts`), repartidas, y tiran a los que empujan una torre si los tienen a tiro, antes
  que a otro blanco; y manda una
  escuadra de a pie a lo alto del muro del sitio adonde va o donde está (en `repartir`, tras las de las escalas). El uso de las torres por la IA
  del atacante es la fase 4 (§11).

`pruebas/batallaTorres.test.ts`: desde su base, con una escuadra de arqueros llega (y a los que empujan no les da) y con dos cae casi al llegar;
20 hombres a 1 m/s y 10 más despacio; cuántas hay y solo en un sitio marcado y libre; por el puente de 5 en fondo y arriba en formación; si
huye su escuadra se queda y otra la coge; si cae, muere la mitad de los de dentro; y la IA del defensor. En la mesa, `?tipo=fuerte` y
`?tipo=ciudadela` (y `&lado=defensor`).
Cuánto tarda en el fuerte, desde que empieza la batalla hasta que baja el puente, con la escuadra de a pie más cercana a la torre (a 438 m de
ella, en su campamento): andando, 406 s en llegar a ella y 135 s de empuje (9 min); a la carrera, 186 s y 135 s (5 min 20 s).
Coste, 15 contra 15 en el fuerte (1200 s), medido a la vez que la fase 2 en el mismo PC: 13,4 ms por paso de media y p95 40,3 contra
14,6 y 44,1 sin torres, así que no cuesta más.

## 11. La máquina que ataca (fase 4, 0.271.111)

Solo en las batallas con muro (`batalla.pisos`: fuerte y ciudadela); las demás no cambian. Todo en `servidor-batalla/ia.ts` (`asaltar`,
`elegirTramo`, `cubrir`; cifras en `ASALTO`, por ajustar jugando). Las órdenes de escalas y torres de `muro.ts` aceptan `heroe` null: la de la
IA, que no pasa por `ordenar`.

- **Reparto.** Cada 2 s, antes de las puertas y las banderas: una escuadra de a pie por torre (la más cercana; la que ya empuja, a su sitio, el
  más cercano), una por juego de escalas mientras quede al menos otra para la puerta, que rompe como antes. Van a por la torre o el juego a la
  carrera mientras no tienen enemigos a 60 m (`IA.formar`). Nunca coge lo que coge o lleva una
  escuadra de un humano, ni manda a esas escuadras.
- **El tramo.** Para cada juego que lleva, de los tramos del muro de fuera que valen (`sitioDeEscala`), el de menos defensores a 20 m, sin irse
  más de 120 m más lejos que el más cercano y lejos (40 m) de las otras vías, para que la defensa se reparta. Al llegar a 40 m del pie, si
  tiene 8 o más defensores, busca otro a menos de 60 m con la mitad o menos; una vez.
- **Arriba.** Con defensores a 20 m, a por ellos (limpiar la cabeza de su subida); si no, al torreón de la puerta de fuera más cercana que no
  es suya: tomado, la puerta se abre (`mandarPuertas`) y entran los de fuera. Abajo, por cada escala puesta o torre arrimada, la escuadra de a
  pie más cercana (a 70 m) sube por ella.
- **Escala caída.** Vuelve al suelo y la coge de nuevo la escuadra de a pie más cercana que no esté en lo alto del muro (desde allí no llega)
  si queda otra para la puerta; si no, sigue a la puerta.
- **Con un hueco ya abierto** (una puerta rota o suya, en la plaza). No coge más material, pero quien lleva escalas las pone, quien empuja una
  torre la arrima y se sube por ellas; el ariete se suelta. La que un choque paró de camino a una pieza o al muro, sigue.
- **Tiradores.** Sin nadie a tiro, se acercan desde fuera a la vía más cercana hasta tener a tiro lo alto del muro de allí.
- **Caballería.** Espera junto a su bandera mientras no haya una puerta de fuera abierta o rota.

`pruebas/batallaAsalto.test.ts`: no le quita a un humano el juego al que va; lleva el suyo al tramo con menos defensores; su caballería espera.
Diez asaltos entre máquinas, 15 contra 15 (`hoplitas`, `arqueros` y `espadachines` por héroe), hasta 1500 s, con las vías por su primer momento
(s): en el fuerte, una escala puesta a los 121, la torre empujada a los 176 y arrimada a los 311, el primero arriba a los 265-298 y la puerta
tomada o rota en 4 de 5 (545-760); en la ciudadela, las dos torres empujadas a los 129 y arrimadas a los 265, una puerta rota a los 144, una
escala puesta a los 162, el primero arriba a los 286 y una puerta tomada en 1 de 5. Gana el defensor las diez: en el fuerte, 4 por aniquilación
(614-1211 s) y 1 por tiempo; en la ciudadela, 1 por aniquilación (869 s) y 4 por tiempo. Ninguna escuadra parada sin motivo (60 s sin moverse
con orden de ir y sin enemigo a 40 m). Sin ajustar el equilibrio.
Coste, 15 contra 15 en el fuerte, medido seguido contra la fase 3 en el mismo PC: 17,0 ms por paso de media y p95 51 contra 12,5 y 31; pero la
batalla es otra (en la fase 3 la máquina no asaltaba y apenas se peleaba): lo nuevo (`asaltar` y `cubrir`) se lleva 639 ms de 59 s, el 1,1 %.


## 12. Las plazas (fase 6)

El asedio se juega en la plaza real del jugador: la foto del ticket (`SettlementBattleSnapshot`: sus edificios, el estado de cada uno y su
recinto de muralla, celda a celda, con sus brechas) y el contexto del asalto (`ContextoAsedio`: la fase y si la puerta principal está abierta).
El motor no se toca. Todo sale de `src/batalla/campo/plaza.ts` (`planoDePlaza`, en m del plano; `plazaEnCampo`, colocado en el campo como el
fuerte) y lo usan igual el servidor y el cliente. Las medidas, en `PLAZA`, por ajustar jugando.

- **La plaza en el campo.** Los edificios son sólidos (su huella, medio metro por dentro de sus celdas), y lo de entre ellos se pisa. La vista
  pinta la ciudad de la visita (`ciudadDePlaza` da lo mismo que `ciudadEnVista`, `pruebas/batallaPlazaComoLaVisita.test.ts`): desde el contrato
  0.85.0 la foto trae el trazado (calles y caminos), el nivel, la época, el ascenso, la receta, el buey y la mejora de cada edificio, los recintos
  que no defiende y las celdas por levantar; el sigilo, el del bando dueño. Sin ello (un motor de antes), las calles se sacan de las huellas.
- **Sobre su terreno.** Con el recorte de la foto, el campo se centra entre las dos placas de la plaza (`alSitioDeLaPlaza`): la plaza queda en su
  sitio del mundo y con su norte, sobre el relieve del recorte tal cual (el de la visita), y se aplana como en la visita (`asentarPlaza`, con el
  mismo `aplanarGrupos`). La plaza no gira (Víctor, 2026-12-24): el atacante nace delante de la puerta principal si su placa cae en seco y sin
  acantilado y desde ella se llega a pie a la puerta; si no, delante de otra puerta de fuera (de la más cercana a la principal a la más lejana);
  si no, en el punto de tierra más cercano a 170 m o más del muro desde el que se llega a pie a una puerta; si no, en el que llega a más caras
  del muro (dos o más), y entra por el muro (`Plaza.porPuerta` falso; las escalas y las torres, solo en los tramos a los que se llega,
  `Plaza.alcanza`). Los caminos se miran en una rejilla de 2 m con lo construido, como el suelo del servidor (`frenteDePlaza`, `campo/ticket.ts`;
  `Frente` en `Spawns.frente`, y el plano, `planoDePlaza(t, frente)`). Si no es la principal, el campo se rehace centrado entre las placas
  nuevas, con ellas puestas (`generarCampo(…, fijas)`). Solo sin ninguno de esos sitios (o en el interior, con las placas en agua), el llano de
  antes (atajo). Bajo la muralla, cada celda en su terraza, a escalones de un cuarto de celda
  (3,4 m), y entre dos vecinas un escalón como mucho (ninguno junto a una puerta o una torre: `limitarMuro`); por lo alto se sube por peldaños
  de unos 35 cm en la mitad de la celda más baja (`alturaDePaso`), los mismos que se ven. Las escalas miden lo que
  haga falta; no se ponen donde lo que suben pasa del muro más un escalón, ni las torres donde su pie queda a más de medio metro del pie del muro
  (`plazaSobreRelieve`): se busca otro tramo, de hasta 12 sitios.
- **Lo que se pisa, como en la visita** (0.271.123). La puerta de piedra tiene el eje de la de la visita (`ejeDePuerta`, de frente a su calle
  aunque el muro doble a su lado), con un pilar de 3 m en cada punta y todo lo demás libre: 10,65 m la de una celda y 24,3 la de dos, sin nada en
  medio (Víctor, 2026-12-25; `puertasDeMuro`). Sus hojas llenan la boca (`altoDeBoca`). Al torreón de cada puerta se sube por la
  boca de dentro de su paso, a todo su ancho (`Plaza.escaleras`, subida en la rejilla del muro): bajo el torreón, quien sale de ella va al piso
  del destino de su escuadra (`pisoEn`). Lo señala un vano al pie de cada pilar y otro arriba.
  Las calles y caminos de la visita se abren siempre en el suelo (`abrirCalles`, aunque el relieve los marque de
  acantilado), y el defensor forma solo donde se llega a pie a su puerta principal (`sitiosDePlaza`: no en un patio cerrado ni en la franja de
  junto al muro que cierran las casas). La plaza de armas y el parque se pisan enteros, y la plaza, toda menos su centro (4 m).
- **La muralla, por nivel del recinto.**
  - Sin recinto: nada.
  - 1, empalizada (3 m): no se pisa ni lleva escalas. Cada celda tiene `PLAZA.estacas` de vida (hombres × s, `estaquear`): una escuadra de 40 que la
    golpea pegada por fuera la tumba en un minuto, y el hueco (13,65 m) se cruza a pie. Sus puertas, como las otras.
  - 2, piedra, y 3, adarve: el muro del fuerte (`alzarMuro`) en cualquier anillo, con 12,6 m de paso. Lo que se pisa es lo que se dibuja: los dos
    salen de `formaDeMuro` (`ciudad3d/murallas.ts`). Lleva torres de 10 m hacia fuera, un torreón sobre cada puerta, una subida de
    6 m por dentro cada 80–100 m, solo donde se llega a su pie andando desde la base (`subidasAlcanzables`): a lo largo del muro, sin meterse en
    él, o, si las casas cierran esa franja, de frente, donde una calle llega hasta él; su rellano, a la altura
    del muro al que da. Lo alto, según la Era de la plaza (`estiloEpoca` del ticket) y el nivel (`altoDeMuro`; docs/Mundo_3D.md, «La muralla»).
- **Escalas, torres y arietes.** En un asedio, los que el atacante armó en su cerco (`ContextoAsedio.armas` del ticket, contrato 0.89.0;
  `Plaza.armas`), también ninguno. En una retoma, que no tiene cerco, los de su nivel: piedra, 4 juegos y 1 torre; adarve, 5 y 2; y un ariete.
  Contra una empalizada, solo arietes. La torre sin sitio y el ariete sin puerta van como un juego de escalas más. Los sitios de las torres los
  elige el juego: de los tramos rectos adonde llega el atacante (`Frente.fuera`), los más largos sin torre ni puerta, con el carril de delante
  libre; de ellos, los más cercanos a su base. Sin torres, los carriles no se pintan.
- **Minimapa** (`minimapa.ts`; también en el fuerte, la ciudadela, los pueblos y las aldeas). El suelo con su relieve y, encima, los campos, las
  calles, los puentes, las cercas, las casas, la muralla (en claro) y sus puertas (en oscuro), sacados del trazado y de la obra de la batalla.
- **Brechas.** Cada una, 4 celdas sin muro (55 m) con escombros, que se cruzan a pie y cortan el paso de arriba. Con `puertaAbierta`, la principal
  empieza abierta.
- **Banderas.** La base del defensor, junto al palacio si está dentro de la muralla que se defiende (si no, junto al centro
  urbano); la A y la B, en el sitio más abierto (una plaza o un cruce ancho)
  entre las dos puertas principales y la base, cada una con su suministro. La base no se toma hasta que caen la A y la B (`trasTodas`). El
  atacante nace fuera, delante de la puerta del frente (la principal, si cabe), a 170 m (fuera de tiro); A, entre esa puerta y la base, y sus
  escalas, delante de él. El Tesoro, si lo hay, es una bandera más que no decide la batalla:
  va al resultado como el objetivo `tesoro`, con quien la tiene (Batalla_Unity_Ciclo.md).
- **Las dos fases del nivel 5.** Murallas, la batalla de siempre. Interior: el muro es del atacante, con sus puertas abiertas, sin escalas ni torres,
  y el atacante nace por dentro de la puerta principal. Para que haya calle de por medio, A y B quedan a `PLAZA.calle` (170 m) o más de él, el
  defensor nace a 170 m o más y el atacante no pasa de su placa hacia la base.
- **Retoma y levantamiento.** Desde el contrato 0.85.0 llegan con la plaza (`MapaAsentamiento`; `contextoDePlaza`). En la retoma, la de
  siempre: los rebeldes defienden tras la muralla y el dueño ataca de fuera, con escalas y torres. En el levantamiento, como el interior: los
  rebeldes atacan desde dentro, junto a la celda de muralla más lejana de la base (sin muralla, la casa), sin escalas ni torres, y nacen dentro.
  Con `MapaReferencia` (un motor de antes), como hasta ahora.
- **La máquina** (`ia.ts`, `repartir`).
  - El defensor pone una escuadra en Guardia por dentro de cada hueco (brecha o empalizada tumbada) y de cada trozo de empalizada golpeado en
    los últimos 10 s.
  - El atacante, con un hueco de su lado (una brecha, la empalizada tumbada o una puerta de fuera abierta o rota, no más de 150 m más lejos que
    la puerta), va primero a su boca, a 20 m por fuera, y de allí a por las banderas, sin escalas ni torres. Así no busca a la vez el camino por
    las calles cada escuadra desde su placa: eran 45 búsquedas de unos 180 ms en el mismo paso. Una brecha al otro lado de la plaza no se usa:
    sube con escalas.
  - Sin hueco, contra la empalizada: cada escuadra de a pie, al trozo más cercano. Con muro de piedra, al asalto (§11).

La mesa: `?tipo=asedio&plaza=1..5&brechas=0..3`, y `&fase=murallas|interior`, `&abierta=1` y `&lado=defensor`. Con `&heroes=N` (hasta 15), cada
bando con N héroes, los que faltan de la máquina, y mandas solo lo tuyo; con `&mirar=1`, solo miras (vale también en el fuerte y la ciudadela).

## 13. El ariete (0.271.124)

Cifras en `servidor-batalla/torres.ts` (`ARIETE`, por ajustar jugando); lo demás, en `muro.ts` (`alzarMuro`, `embestir`, `torrear`) y en
`ia.ts` (`embestidas`, `salirAlAriete`). Es una torre más de `Batalla.torres`, con `ariete`: se coge y se empuja igual (`{coger:{torre}}`),
a `ARIETE.velocidad` (0,5 m/s con 20 hombres), y los que lo empujan no tiran.

- **Dónde.** Uno en cada batalla con puertas de fuera: el fuerte, la ciudadela y la retoma de una plaza con recinto (empalizada o muro); en su
  asedio, los que se armaron (hasta 2), uno al lado de otro, y cada uno golpea su mitad de la hoja. Ninguno en la
  atalaya, en la plaza sin muro, en el interior de una de nivel 5 ni en la plaza a cuyas puertas no se llega a pie desde el atacante
  (`Plaza.porPuerta`, que entra por el muro: a cambio, un juego de escalas más). Sale de cara a la puerta principal (la de fuera más cercana a la base del
  atacante), a `ARIETE.salida` (100 m) de ella o lo más cerca que quepa en el campo y se pise.
- **Golpear.** Con él, clic derecho en la hoja de una puerta cerrada del otro bando (`{arrimar:{puerta}}`): la escuadra lo lleva hasta tocarla. Con
  la punta contra la hoja la golpea (`golpea`, el tronco se balancea): `ARIETE.hombres` (20) empujando la rompen en `ARIETE.rompe` (60 s), con
  menos, más despacio (10, en 2 min). Rota, se abre, y el ariete deja de golpear.
- **Su tejado.** De los tiros a los que lo empujan, se come los de frente (como la torre) y los de arriba: los de lo alto del muro y los que caen
  en arco. Los hombres de a pie del otro bando pegados a él le pegan `TORRE.golpe` por s, como a la torre.
- **Romperlo.** `ARIETE.vida`, la mitad de la de una torre (13000). Los tiros le hacen `ARIETE.tiros` (el 20 %) de su daño; los golpes, todo:
  una escuadra de 20 arqueros tirándole desde el muro no lo para antes de que rompa la puerta; dos, sí. Roto, se queda donde cayó, un montón de
  maderos, ruedas y pieles.
- **La IA del atacante.** Contra la empalizada, una escuadra de a pie va a por él antes que a la empalizada (si le queda otra para ella); con muro
  de piedra, la que queda después del reparto del asalto (§11). Lo lleva a la puerta de fuera cerrada más cercana a él; con una de fuera ya
  rota o suya, lo suelta.
- **La IA del defensor.** Sus tiradores tiran primero a los que empujan una torre o el ariete (`blancoDeTiro`); y, mientras golpea una puerta,
  si tiene otra de fuera, la abre y sale por ella su escuadra de a pie más cercana, a por los que lo empujan.
