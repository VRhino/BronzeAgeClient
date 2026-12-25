# Cercas y espacios abiertos de una ciudad

Lo que en los mapas del fuerte está dibujado a mano (las cercas que dicen por dónde se anda), en las ciudades sale de reglas, como el trazado:
valen para cualquier ciudad, crecen con ella y dan lo mismo en la visita, en la batalla y en su servidor. Víctor, 2026-12-25: los patios que
parecen libres y no se pisan, cerrados; los huecos grandes, abiertos para dar juego; y «convertir esto en reglas que se puedan aplicar así
como el trazado».

El código está en `src/ciudad3d/manzanas.ts` (`manzanasDe`), con sus medidas en `MANZANAS`. Lee solo el trazado que manda el motor: calles y
caminos, huellas de los edificios, celdas de la muralla y agua (en la batalla, desde el contrato 0.93.0). Si Conquest las necesita, la función puede pasar a él.

## Las reglas

Todo va por celdas del trazado (13,65 m).

1. **Dentro y fuera.** Con muralla, dentro es lo que cierran la muralla y el agua. Sin ella, solo cuentan los huecos de menos de 8 celdas que
   rodean calles y casas. Fuera no se cerca nada más que los solares.
2. **Se anda** por las calles, los caminos, la plaza (menos su altar), la plaza de armas y el parque. También, siempre, por las celdas que tocan
   la muralla, aunque sea en diagonal, y por las dos de orilla que el trazado del motor deja libres: por ahí van la ronda, el pie de las escaleras y
   el paseo de la orilla.
3. **Espacio grande**: un hueco en el que caben cuadros de 2 × 2 celdas seguidos hasta sumar 8 o más. Queda abierto, cercado y con entradas.
4. **Hueco pequeño**: si toca un solar, se cierra con su manzana, con un bancal. Si no toca ninguno, o si es el único paso entre dos sitios por
   donde se anda, se queda abierto.
5. **La manzana** es el conjunto de solares y huecos cerrados que se tocan. Tiene otro color de suelo y una cerca de 1,2 m por su borde, 0,7 m por
   dentro y con las esquinas cortadas. No hay cerca donde un edificio ya da pared a menos de 1,6 m, ni en granjas, corrales, mercados y
   puestos. Es de zarzo hasta el nivel 2 y de tapia desde el 3. Los pozos y los patios de gremios son solares como los demás.

### Los espacios grandes

6. **Entradas**: de 2 a 4, de 10,9 m, una por cada calle suelta que toque y las demás lo más lejos posible unas de otras, a 2,5 celdas como poco. El que
   no puede tener dos se cierra.
7. **Qué es cada uno**: patio de carga (carros y leña) si a dos celdas tiene tres talleres o más, y al menos la mitad que casas. Si no,
   huerto (olivos en hileras) o era (almiares), según su sitio. No llevan tapias sueltas (Víctor, 2026-12-25: mejor el espacio vacío).
8. **El claro**: un cuadro de 2 × 2 celdas sin nada, el que más espacio tiene alrededor. En la era lleva la parva. En las celdas de las entradas
   tampoco hay nada.
9. **Lo que hay en cada celda** sale de su sitio (`hash3`), no de la ciudad entera: al construir al lado, lo demás no se mueve.

## En la batalla

- Los huecos cerrados y la cobertura no se pisan (`Plaza.casas`), y las cercas de los espacios no se cruzan (`Trazado.cerca`), como en las aldeas y el
  fuerte. Paran a la tropa y las jabalinas; las flechas pasan por encima. No se rompen.
- Las banderas, los suministros y las subidas al muro se colocan después, contando con todo ello.
- **Suministros de nadie**: en los claros de los dos espacios más grandes que queden a 40 m o más de cualquier bandera y suministro
  (`PLAZA.entreSuministros`).

## Medido en las nueve ciudades de prueba

De 2 a 8 espacios en las de nivel 5; en la de nivel 3 no cabe ninguno, y tampoco hay suministro de nadie. Las cercas de la batalla son las de la
visita, y se llega a pie desde la base a todas las puertas, subidas, banderas y suministros. Lo comprueban `pruebas/manzanas.test.ts` y `pruebas/batallaCercas.test.ts`.
