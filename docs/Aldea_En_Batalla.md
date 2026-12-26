# La aldea de cultivo en batalla

El mapa de una aldea de cultivo (trigo, cebada, vid, olivo o sésamo), de nivel 1 a 3: `src/batalla/campo/aldea.ts` (`trazadoDeAldea`).
La batalla y la vista del pueblo al visitarlo en la partida usan el mismo (Víctor, 2026-12-21: «la vista 3D de batalla y la de visita sean
las mismas, las nuevas»): `ciudadDeAldea` arma la ciudad de las dos, y la visita (`aldeaDeVisita`) la saca sin girar y sin lo de la
batalla (campamentos, banderas, bosquecillos, carro y leña de las bocas). Los caminos de los campamentos sí quedan, como caminos de la aldea.

- **La ganadera** (Víctor aprobó el plano v1 el 2026-12-21): las mismas reglas y lo de fuera igual (campamentos en diagonal, suministros
  neutrales, complejos, giro de 40° en batalla), con su propio mapa (`MAPAS_GANADERA`): las calles salen en molinete de las esquinas del
  anillo de la X; en vez de campos de cultivo, corrales redondos (2, 3 y 4) y pastos con su rebaño; 6, 9 y 13 casas. Parcelas en
  `ganadera-N-parcelas.json` (`plano.py <nivel> <carpeta> ganado`).
- **La de mina** (Víctor eligió los trazados A y B2 el 2026-12-21; de momento todas usan el A): `src/batalla/campo/mina.ts` y
  `mina-a-N.json` (`pruebas/planos-aldea/minas.py mina-a <carpeta> <nivel> mina --escena`). La aldea al pie de una cresta de roca que se
  mete entre los dos campamentos, que llegan en L: las banderas del mapa van en las placas, así que la X queda a un lado de su línea, sin
  tocar el motor ni el generador. La roca (27 m) y la explanada de la mina (9 m, de tres celdas de ancho) se alzan en el campo
  (`aplanar`); sus bordes son muros que no se cruzan (`relieveDe(...).muros`, en `cerca`) y a la explanada se sube por dos rampas del
  ancho de una calle. En ella, 1, 2 o 3 bocaminas con su carro, montones de escoria y mineral y el suministro neutral; el horno, en la
  aldea desde el nivel 2; la X, un pozo. Choque solo en lo que se ve. En la batalla, la roca, la explanada y las rampas son el propio
  campo, pintado por clase (`pintarRelieve`); en la visita, su malla (`ciudad3d/relieve.ts`), con los mismos colores. Encima, en las dos, la
  misma cáscara de roca (`ciudad3d/macizo.ts`, 0.271.191, Víctor): caras irregulares con los tonos de la de los bandidos, bordes rotos, peñascos y el
  canto de la explanada. Es solo dibujo: se pisa y se tira por el campo, y sus paredes no se apartan más de 2 m hacia fuera de los muros. Sin
  árboles en la roca, la explanada ni las rampas, ni a menos de 3 ul (`enElRelieve`). Las rampas suben de corrido, sin escalón, y las dos salen de frente al campo, lejos de la pared (0.271.86, tras verlo Víctor). La cantera (0.271.90), con los mismos trazados (`cantera-<a|b>-N.json`):
  frentes de corte a bancos contra la pared en lugar de bocaminas, sillares y rastra en lugar de escoria, sin horno.
- **La B2** (0.271.88): una roca atravesada parte la aldea en dos pasillos que se juntan junto a la X; la explanada, fuera, al pie de la
  cresta norte, con 2 rampas de frente al campo (`mina-b-N.json`). Cada mina elige A o B2 por la id de su pueblo (`trazadoDeMina`): el servidor, el
  campo y la visita la tienen, así que sacan el mismo, sin tocar el contrato. La mesa lo fuerza con `&mina=a|b` o en F9, poniendo una id de
  pueblo que lo saca (`idConTrazado`): tiene que ir en el ticket, porque el servidor arma con él los muros y el suelo. Cada campamento va
  detrás de la fila con que empieza su bando (de la otra placa hacia fuera), no desde la X, que en la mina queda a un lado. Lo alto de la roca no se pisa (`estampar`): nadie se despliega en ella aunque la zona de despliegue la toque.
- Todas las aldeas de cultivo del mismo nivel salen iguales, también en la visita: el estilo y la época siguen viniendo del motor, la planta no.
- **Pendiente para el motor**: la planta que manda para las aldeas de cultivo (`EscenaPueblo`, `urbanismo::planta_de_pueblo`) ya no se usa
  en el cliente. Sigue en el contrato; cuando el motor se pueda tocar, que mande esta (o su semilla) para que cada aldea sea distinta.

## Lo decidido (Víctor, 2026-12-21)

- **Ancho de calle**: ninguna calle ni boca de calle baja del frente de una unidad en línea (una celda, 13,65 m), para que se pueda
  pelear en las calles. Entre edificios quedan pasos de unos 6 m: atajos, no calles.
- **Nada atravesado en las bocas**: ni cercas ni barricadas cierran una entrada. En los niveles 1 y 3, un carro y un montón de leña a
  los lados de la boca por la que llega el camino de cada campamento, de cobertura; en el 2, nada.
- **A la X, en diagonal**: la aldea va girada 40° respecto a la línea de los campamentos, y a la granja del centro solo se llega por
  las esquinas del anillo de calles, nunca de frente.
- **Parcelas** (niveles 2 y 3): cada casa en su parcela, con lo que tiene dentro (fachada, patio en U, paso de 6 m o choza), y huertos
  con almiar o leña. Se choca con lo que se ve; patios y pasos se cruzan. Las cercas de huerto van a trozos y solo hacia el campo.
- **Campos**: el doble de grandes que en la vista del pueblo; su cerca, a trozos sueltos. El del centro, de trigo y abierto.
- **Fuera**: los campamentos delante de cada placa, con su bandera delante de la puerta y a un lado del camino; a cada lado de la
  aldea, un complejo (almacenes y granero, o corral y leñera) con un suministro de nadie al empezar; bosquecillos en los flancos;
  caminos de carro de los campamentos y los complejos a la aldea.

## Los planos

Los niveles 2 y 3 salen de `MAPAS` (una letra por celda) y de `aldea-N-parcelas.json`. Antes de tocar la escena, el cambio se enseña
en imagen. Para sacar las imágenes de un nivel (lectura táctica, solo modelos y parcelas) y rehacer su `aldea-N-parcelas.json`:

```
python pruebas/planos-aldea/plano.py <nivel> <carpeta de las imágenes>
```

Necesita Python con Pillow.
