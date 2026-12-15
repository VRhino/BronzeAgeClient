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

- Los aliados se cruzan: los hombres de escuadras aliadas no se apartan entre sí (2026-12-15 13:30).
- Escalas (fusionado en 0.268.23): soldado 1,80 m, separaciones de Conquest (línea 1,05, muro 0,65, cuña 1,1, dispersa 2,0); celda del
  trazado = frente de la milicia de lanceros en línea (4,55 m/ul).
- Lucha sobre las murallas: al final, como problema propio.

## 3. Por defecto (propuestos sin respuesta; cambian si Víctor dice otra cosa)

| # | Punto | Por defecto | Fase |
|---|-------|-------------|------|
| 1 | Vida | Cada hombre tiene su vida; el daño de las cifras actuales cae en hombres concretos (los que están al alcance del arma) | 2 |
| 2 | Enemigos | Se taponan: un hombre no atraviesa a un enemigo. El empuje por masa, fuera | 2 (empuje 4) |
| 3 | Tiro propio | Los aliados no paran los disparos propios; sin fuego amigo | 3 |
| 4 | Cuerpo | Radio 0,3 m a pie (cabe en el muro de 0,65 m) y 0,8 m a caballo (velocidad ≥ 60) | 1 |
| 5 | Cambiar de formación | Sigue la regla de 3 s con +25 % de daño hasta la fase 4 | 4 |
| 6 | Banderas, suministros y carros | Cuentan los hombres que están dentro del círculo, no el centro de la escuadra | 1 |
| 7 | Carga | El bonus solo para los hombres que llegan corriendo | 2 |
| 8 | Altura | Sin ventaja por altura de momento | — |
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
  va al punto más adelantado del rastro del ancla que vea despejado. Se aparta de sus compañeros de escuadra (no de los aliados: se cruzan;
  los enemigos, en la fase 2). Nunca entra en un sólido: el paso de cada hombre se trocea a ≤ 0,4 m y se saca fuera del sólido si hace falta.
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
3. Dos escuadras aliadas que se cruzan llegan las dos.
4. Una bandera cuenta los hombres dentro de su círculo.
5. Prueba de carga 15 contra 15 (~900 hombres): el paso medio por debajo de 1,5 ms en el PC de Víctor; se da la cifra antes y después.
6. Las ~250 pruebas de batalla pasan (las que miraban la columna en paso estrecho se reescriben para mirar lo nuevo).
7. Capturas en la aldea de trigo nivel 1: una milicia entrando por la cerca, por la abertura de la granja del centro y por la puerta del
   campamento, antes y después.
