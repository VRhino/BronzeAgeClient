# Changelog — Cliente de jugador

Formato: cada entrada anota la **fecha de sincronización con el backend** (`BronzeAgeFase0`) y contra qué
commit suyo se midió. La brecha detallada vive en `docs/Analisis_Brecha_Backend.md` y `docs/COMANDOS.md`.

## [0.271.195] — 2026-12-26 · Escudos con más colores y mejores emblemas

Novedades:
- Al crear tu Facción hay 48 colores para el escudo, ordenados de claro a oscuro; antes eran 12.
- El león, la galera, la espada, la lanza, el arco, la pirámide, el papiro, el obelisco, el múrex y la corona doble tienen dibujo nuevo.
- Hay 26 emblemas más, como la Puerta de los Leones, otros tres leones, la hidra, el centauro, el caballo de Troya o el laberinto.
- El emblema ocupa más sitio en el escudo y se distingue mejor de lejos.

Pide el motor con el catálogo de sigilos versión 5. `src/sigilo/catalogoSigilos.json`, `src/sigilo/emblemas.json`, `haloPara` (`src/sigilo/sigilo.ts`).

## [0.271.194] — 2026-12-26 · El resultado entero de la batalla y sugerir dónde va la aldea

Novedades:
- Al acabar una batalla se ven todas las tropas, las tuyas, las aliadas y las enemigas: cuántos quedan, cuántos perdió y a cuántos abatió cada una. La pantalla espera 30 segundos antes de volver sola al mapa.
- Al colocar una aldea, los colores distinguen de un vistazo la tierra peor de la mejor, y el botón «Sugerir sitio» la pone en el mejor: solo queda marcarlo.
- Al entrar en una ciudad, un pueblo, un campamento o una avanzada, la pantalla de carga espera a que esté también el relieve de alrededor.
- El mapa se abre y se cierra con la tecla M, y ya no saca el panel de avisos por su cuenta.
- Los yacimientos salen de serie en el mapa grande.
- En Hazañas se ve cuántas batallas ganaste y cuántas perdiste.
- Al salir al mundo, si tocas otra vez la caravana elegida, se queda en casa.

`htmlFinal` (`src/batalla/final.ts`), `sitioSugerido` (`src/ui/elegirSitio.ts`), `colorDelSitio` (`src/mundo/capasDelMapa.ts`), `asentada` (`src/ciudad3d/vista.ts`), `src/mapa/capas.ts`.

## [0.271.193] — 2026-12-26 · Pelear con varias tropas a la vez

Novedades:
- El miedo a que te ataquen por el costado o por la espalda depende de cuántos te atacan por ahí: un hombre suelto ya no hace huir a una tropa entera.
- Tu caballería puede cruzar tu muro de escudos sin descolocarlo.
- La bandera va con sus hombres cuando ganan una pelea y corren a ayudar a otra tropa. Si quieres que vuelvan a su puesto al acabar, ponles la guardia.

`REGLAS.moral.asusta`, `ENTRA.bandera` y `taponarTodos` (`servidor-batalla/reglas.ts`). `docs/Batallas_Por_Individuos.md` §6.1.

## [0.271.192] — 2026-12-26 · Más sitio en pantallas grandes y obras que dicen cómo van

Novedades:
- En pantallas anchas, al abrir Misiones, tu base o cualquier otra ventana de la derecha, la comida y el Orden se siguen viendo arriba. En las demás, la barra encoge y no deja un hueco vacío.
- En La comida, lo guardado se ve con su color y un candado, y lo que no hay, como un plato vacío.
- Hasta dónde se ve el mundo se puede cambiar también desde tu base, en Ajustes. En el mundo sigue en el botón «Vista».
- En el mapa grande, la aldea ganadera tiene el tamaño de los demás pueblos.
- Una obra de fuera de la muralla que ya tiene los materiales enseña cuánto lleva y cuánto le falta, y no los materiales.
- En pantallas altas, el mapa de Territorio es bastante más alto y enseña más tierra.

`avanceDeObraDeFuera` (`src/ui/pueblos.ts`), `proporcion` y `encuadre` (`src/ui/panelTerritorio.ts`), `pasarDeDistancia` (`src/ui/capasMapa.ts`), `src/estilos/base.css`.

## [0.271.191] — 2026-12-26 · La roca de las canteras y las minas

Novedades:
- La montaña de las canteras y de las minas tiene roca de verdad: caras irregulares, bordes rotos y peñascos, al visitarlas y en sus batallas. Se pasa por los mismos sitios que antes.
- Los árboles ya no salen de dentro de la montaña.

`src/ciudad3d/macizo.ts` (`docs/Mundo_3D.md`). `rehacerTerreno` (`src/ciudad3d/vista.ts`) tampoco planta en el cerro de un fuerte.

## [0.271.190] — 2026-12-26 · Colgar un encargo, a todo el ancho

Novedades:
- Al colgar un encargo, el papel va arriba y todo lo que eliges ocupa la ventana entera: casi siempre se ve de una vez, sin bajar.
- Lo que pides está ordenado en Materias, Comida, Taller y Guerra. Si a la ciudad le falta algo, sale lo primero.

`htmlEditor` y `queBien` (`src/ui/tablon.ts`), `src/estilos/tablon.css`. «¿A dónde?» solo sale si hay más de un sitio.

## [0.271.189] — 2026-12-26 · El muro no se atraviesa, y las cargas

Novedades:
- El muro de escudos mantiene la formación, también al empujar: los enemigos ya no se meten entre sus hombres ni lo atraviesan, y la tropa empujada retrocede entera. Rodearlo sí pueden, así que cúbrele los flancos.
- Las cargas de caballería cuentan por el lado por el que entras: por el costado o por la espalda hacen mucho más daño que de frente.
- Cargar de frente contra una buena tropa de a pie sale más caro que antes, sobre todo con la caballería ligera y la media.

`sacarDelMuro`, `fijarLaFila`, `aplicarEmpuje` y `entradas` (`servidor-batalla/reglas.ts`). `docs/Batallas_Por_Individuos.md` §6.1.

## [0.271.188] — 2026-12-26 · Las tropas caminan por el mapa

Novedades:
- En el mapa del mundo, las tropas y los caballos caminan mientras se mueven, y se paran cuando llegan.
- El escudo de tu Facción ya no se sale de su forma en ninguna ventana.

`FigurasDeColumna.andar` (`src/mundo3d/figuras.ts`), con las posturas de la batalla. Los `clipPath` de los sigilos comparten id y Chrome deja de recortar si el primero de la página está oculto: `svgFormas` (`src/sigilo/sigilo.ts`) los pone una vez al principio de `body`, siempre pintados.

## [0.271.187] — 2026-12-26 · Que toda batalla empiece

Novedades:
- Las batallas junto a un río, un vado o un lago ya no se quedan sin empezar: siempre hay sitio para los dos bandos.
- Si unos bandidos te interceptan, un aviso te dice qué pasa y cuánto falta para la batalla.
- Si una batalla no puede empezar, se te dice y vuelves al mapa sin perder nada.

`generarCampo`: si las placas no caben a su distancia, hasta 50 m más lejos; `campoDelTicket`: si tampoco, el lugar sin agua, como en los campamentos de bandidos. `servidor.ts`: si no puede abrir la sala, cierra el relé con `PERDIDA` (salen sin castigo) y responde `no_existe` en el acto. `prisa.ts`: la placa `espera:`. `docs/Analisis_Batallas_Bandidos.md` §4.2.

## [0.271.186] — 2026-12-26 · Cada tropa, con su figura en el mapa

Novedades:
- En el mapa del mundo, cada tropa marcha con su propia figura: leñadores, honderos, falangitas, jinetes, carros de guerra… También las de los demás y las escoltas de tus caravanas.
- Los héroes van delante a caballo, cada uno con las armas de su clase. Los mercenarios, encapuchados.

`TropaDeColumna` y `ColumnaEnVista.jinetes` (`src/mundo3d/`) llevan la tropa de cada escuadra y la clase de cada héroe. Las tropas, con la pieza de lejos de las figuras de batalla; los héroes, en `src/batalla/figurasHeroes.ts`. `docs/Mundo_3D.md`, «Cómo se pinta».

## [0.271.185] — 2026-12-26 · El flanco, al entrar

Novedades:
- Atacar por el costado o por la espalda hace más daño solo al entrar: la tropa atacada se gira hacia ti y desde entonces le pegas de frente.
- Si la tropa ya está peleando con otra, no se puede girar: entrarle por el costado hace más daño toda la pelea.
- Los lanceros que guardan la línea y el muro de escudos no se giran: ahí el costado cuenta siempre.

`frentes` y `encarar` (`servidor-batalla/reglas.ts`): la infantería que entra a pelear da la cara al primero que la toca y guarda por dónde le entró cada uno. Las de tiro y la caballería, como antes. `docs/Batallas_Por_Individuos.md` §6.1.

## [0.271.184] — 2026-12-26 · Entran todos a pelear

Novedades:
- Al chocar, toda la tropa entra a pelear. Antes se quedaba en formación mientras pegaban solo los del borde.
- Los lanceros quietos en línea guardan la línea: no salen ni se giran, pegan con las dos filas a lo que les llega y, si cae uno de delante, el de detrás ocupa su sitio.
- Si les mandas atacar, rompen la línea y entran todos, como las demás tropas.
- En batalla, todas las tropas aguantan el doble de daño, para que la pelea dure.

`entrar` y `fijarLaFila` (`servidor-batalla/reglas.ts`): cada hombre va al enemigo más cercano que ve, dos por enemigo; la afianzada fija sus sitios mientras toca al enemigo. `combateDe` (`src/batalla/tirosDeTropa.ts`) dobla la vida del catálogo solo en las batallas del navegador. El muro de escudos, las de tiro y la caballería pelean como antes. El cliente pone de rodillas o en erizo solo a la tropa formada, por la fila donde está cada hombre. `docs/Batallas_Por_Individuos.md` §6.1.

## [0.271.183] — 2026-12-26 · Las formaciones, y el rango de tu mercenario

Novedades:
- Los bandidos dan más madera: 15, 20, 25, 30 y 40 para cada héroe, del nivel I al V.
- Alrededor de los campamentos de mercenarios ya no hay bandidos de nivel III. Vuelven a los cinco minutos, y siempre quedan al menos cuatro de nivel I.
- Reponer leñadores, granjeros y mineros ya no cuesta oro ni materiales: solo gente.
- El botín de los bandidos enseña el trigo que dan de verdad.
- En Tu base › Tropas ya puedes dejar a tu caballería en compacta o en cuña, y a tus falangitas en cuadro, antes de la batalla.
- En Tu base › Séquito vuelve a verse el rango de tu mercenario, el renombre que lleva y lo que le falta para subir, esté donde esté.
- En Tu base › Tropas, la hueste activa lleva escrito «Activa» y las demás se activan con «Activar». Si no tienes ninguna activa, la siguiente que guardes lo será.
- En la barra del campamento, los reclutas que le quedan llevan el dibujo de reclutar y solo su número, para que no parezcan tus tropas.
- La misión «Ciudadano» se cumple también si entraste en una Facción antes de que se abriera.

Pide el motor 0.146.0 (contrato 0.94.0): la ficha y el nivel del mercenario vienen en su contrato del Séquito (`Contrato.ficha` y `Contrato.nivel`). Las formaciones de cada tropa vienen en `formaciones` de `TROPAS_RECLUTABLES` y el ticket trae ya solo las suyas. El botín de madera va aparte en `maderaPorHeroe` de `CAMPAMENTOS_BANDIDOS`. Fuera la copia
de la regla (`formacionesEnBatalla`, `formacionesDe`, `formacionVista`, `MURO_DE_ESCUDOS`).

## [0.271.181] — 2026-12-26 · Tu mercenario, con su figura

Novedades:
- Al salir al mundo, el mercenario que acabas de contratar sale con su figura, no en silueta.
- En el equipo de tu mercenario, el hueco vacío mide lo mismo que las piezas que lleva.

`persona` (`ui/ventanaPlaza.ts`) saca la clase del mercenario de tu Séquito de su arma cuando no está entre los héroes a la vista.

## [0.271.180] — 2026-12-26 · Cada tropa, con sus formaciones

Novedades:
- En Tu base, cada tropa enseña solo las formaciones que de verdad toma en batalla: los granjeros, leñadores y mineros, en reposo; la milicia, también en línea; la caballería, dispersa, compacta y cuña.
- Mientras no tienes Facción, tus tropas y tu héroe van de azul. Antes iban de rojo, como el enemigo.
- En el mapa, los héroes sin Facción que te cruzas van de gris, no de rojo.

La regla de qué toma cada tropa (`formacionesEnBatalla`, `src/batalla/formasDeTropa.ts`) sale de `servidor-batalla/batalla.ts` y la usan los dos. `faccionColor` sin Facción devolvía el primer color de la paleta, el rojo.

## [0.271.179] — 2026-12-25 · El minimapa enseña el campo de batalla

Novedades:
- El minimapa de la batalla ya no es una mancha verde: se ven las cuestas, las calles, las casas, los campos, los puentes, la muralla con sus torres y dónde están las puertas. También en el mapa grande que sale con la tecla Tab.
- En las ciudades partidas por un río, la torre de asedio ya encuentra un trozo de muralla al que arrimarse. Antes, en algunas, no tenía ninguno.
- Al empezar la batalla de una ciudad grande, la «N» que marca el norte ya no tapa la pantalla: está en el borde del campo.

`Minimapa` (`batalla/minimapa.ts`) recibe el trazado y la obra del sitio. Los sitios de las torres (`campo/plaza.ts`) se buscan solo en los tramos a los que llega el atacante. La «N» (`vistaCampo.ts`) iba a 560 m fijos, dentro de los campos de 1.300 m. `docs/Batallas_Por_Individuos.md`.

## [0.271.178] — 2026-12-25 · Las puertas en cuesta, sin techo bajo

Novedades:
- En las puertas del fuerte y la ciudadela que suben una cuesta, el techo sube con ella: ya no queda bajo al llegar arriba.

`torreon` (`ciudad3d/acabados.ts`): el dintel, a escalones, a 5 m del suelo del paso (en las dos puertas del recinto alto quedaba a 2,9 m). `docs/Mundo_3D.md`, «La muralla».

## [0.271.177] — 2026-12-25 · La muralla nueva, en las ciudades

Novedades:
- Las ciudades estrenan la muralla del fuerte: piedra con sus juntas, paso enlosado, almenas y torres. Cambia con la Era de la ciudad y con el nivel de su muralla.
- Las puertas son anchas de lado a lado, sin una columna en medio, y más altas: en las ciudades, dos tercios de su muro.
- Donde la muralla sube por una cuesta, lo hace con peldaños por los que tu tropa pasa de un tramo a otro.
- Las escaleras de dentro llegan justo a la altura del muro, con un descansillo arriba para cruzar.
- El estandarte de la Facción ondea en las torres de las puertas también en la batalla: en las ciudades, en el fuerte y en la ciudadela.
- En las puertas del fuerte y la ciudadela ya no asoman trozos de muro dentro del paso.

`formaDeMuro`, `puertasDeMuro` y `alturaDePaso` (`ciudad3d/murallas.ts`) dan la muralla de la visita, de la batalla y lo que se pisa en ella; los acabados son los de `acabados.ts`. Fuera la muralla de antes de los niveles 2 y 3 y `ALTO_DE_ADARVE`: el alto sale de la Era (`estiloEpoca` del ticket) y del nivel. `docs/Mundo_3D.md`, «La muralla».

## [0.271.176] — 2026-12-25 · Los arqueros ya no tapan la puerta

Novedades:
- Cuando cae una puerta, los arqueros que lleva la máquina ya no se quedan parados en ella: entran detrás de los suyos y dejan el paso libre.

`tirador` (`servidor-batalla/ia.ts`): donde hay puertas, cada escuadra de tiro sigue a un cuerpo a cuerpo distinto y no se para a tirar en la boca de una puerta abierta ni a menos de 8 m (`BOCA_LIBRE`). Simulado, 15 contra 15: de 12 escuadras de tiro paradas en la boca, a 4 como mucho; a los 9 min de caer la puerta han entrado 31 escuadras en vez de 25.

## [0.271.175] — 2026-12-25 · Las ciudades, con sus cercas y sus huertos

Novedades:
- En la ciudad se ve por dónde se anda: cada manzana de casas lleva su cerca, de zarzo al principio y de tapia desde el nivel 3, y los patios de dentro quedan cerrados.
- Los huecos grandes son ahora huertos, eras y patios de carga, con sus entradas y con olivos, almiares, carros o leña para cubrirse.
- En la batalla, las cercas paran a las tropas y las jabalinas, pero no las flechas.
- En los dos espacios más grandes de la ciudad hay un suministro que al empezar no es de nadie: es de quien lo tome.

Cliente: las reglas, en `ciudad3d/manzanas.ts` (`manzanasDe`) y en `docs/Cercas_De_Ciudad.md`; salen del trazado que ya manda el motor, y son las mismas en la visita, en la batalla y en su servidor. El agua, también en la batalla, es la del trazado: el motor la manda en el ticket desde el contrato 0.93.0. Las nueve ciudades de prueba, rehechas con las dos celdas de orilla libre del motor (`trazado` 0.8.0). Pruebas: `manzanas.test.ts` y `batallaCercas.test.ts`.

## [0.271.174] — 2026-12-25 · Las tropas se estorban y la puerta es un sitio donde pelear

Novedades:
- Las tropas de tu bando ya no se amontonan en el mismo sitio: se estorban al moverse, esperan a la que llevan delante y rodean a la que ya está peleando.
- La puerta de una muralla se cruza por todo su ancho y se pelea en ella de lado a lado.
- El ariete va a la mitad de velocidad. Romper una puerta sin él lleva siete minutos, aunque se junten varias escuadras.
- El estandarte sube con la escuadra a lo alto de la muralla, y desde ahí se elige con un clic.

`servidor-batalla`: `entreAliados` y `aliadaDelante` (`reglas.ts`), `taponar` también entre aliados, `PUERTA.rompe` y `ARIETE.velocidad`; el tejado del ariete deja pasar el 20 % de los tiros, para que una escuadra de arqueros siga sin pararlo y dos sí. En `ciudadela-v2.json`, fuera las dos cercas que tapaban los lados de la «puerta del fuerte». La regla, en `docs/Batallas_Por_Individuos.md` §2.

## [0.271.173] — 2026-12-25 · La muralla nueva del fuerte

Novedades:
- El fuerte y la ciudadela estrenan muralla: piedra con sus juntas, paso enlosado, almenas, esquinas labradas y torres con su puerta.
- Cambia con la Era de su ciudad: piedras enormes al principio; adobe con vigas en la tercera; sillares y torres con tejado y ventanas al final.
- Las torres que guardan cada entrada llevan el pendón de tu Facción.

`fabricas.ts` dibuja la piedra y `acabados.ts` dice qué lleva cada Era; `montarFuerte` los usa y `trazadoDeFuerte` recibe la época de la plaza madre, que el ticket trae en `ContextoAvanzada.estilo_epoca_madre` (motor 0.92.0; con uno de antes, la Era I). El contrato generado es el de ese motor.

## [0.271.172] — 2026-12-25 · La batalla en las ciudades de río, bien plantada

Novedades:
- En algunas ciudades junto a un río, la base del defensor caía dentro de una casa y casi no había escaleras para subir a la muralla. Ya no pasa.

Cliente: en `hacerPlano` (`batalla/campo/plaza.ts`), las celdas pegadas al agua del recorte también cierran el anillo, y luego son de dentro o de fuera según lo que tengan más cerca: el motor lo cierra contra su cuenta del agua, que se aparta de ella hasta una celda. Medido en las siete ciudades de prueba con agua: rio-3 pasa de 2 subidas a 17 y rio-meandro, de 3 a 16. Prueba: `batallaPuente.test.ts`.

## [0.271.171] — 2026-12-25 · Ríos, puentes y una sola muralla, también al visitar la ciudad

Novedades:
- Al visitar una ciudad se ven su río o su mar, con sus orillas y su puente, y también salen en el plano pequeño de la ciudad.
- Las ciudades junto a un río pueden pedir un puente en «Construir», desde el nivel 3: la calle mayor cruza a la otra orilla y la ciudad crece también por ese lado. Solo sale donde se puede hacer.
- La muralla es una sola y se amplía: la ventana enseña la de ahora y la ampliada, dice cuántos edificios se han quedado fuera y solo ofrece ampliarla cuando ya hay bastantes. Junto a un río o al mar, el dibujo enseña el agua que la cierra.
- La fachada de cada edificio da a la calle a la que se construyó, en la visita y en la batalla.

Cliente: `Edificio.frente` y `TrazadoAsentamiento.agua` salen de la proyección (`motor/proyeccion.ts`); `ciudadEnVista` y el plano de la batalla usan esa fachada y, sin ella, la de antes. `batalla/campo/puente.ts` (`puentesDe`, `tableroDe`, antes en `plaza.ts`) y `asentarOrillas` (`ciudad3d/aplanado.ts`, antes en `ticket.ts`) valen para la batalla y la visita; la visita pinta los puentes con `pintarPuentes` y aparta su suelo del agua con `enLaOrilla`, y su campo lleva el río donde lo cuenta el motor (`fondo_del_valle: 0`). El agua (`batalla/agua.ts`) ya no depende de la escala de la escena. `ui/rejilla.ts`: `edificiosFuera` y `admitePuente`, iguales que en el motor (comparados en 9 y en 200 ciudades); el motor no dice si cabe un puente, así que el cliente lo saca del trazado. Las nueve ciudades de prueba, rehechas con el motor de hoy y también en el banco de la visita. Pruebas: `rejilla.test.ts`, `muralla.test.ts`, `ciudad3d.test.ts` y `batallaPuente.test.ts`.

## [0.271.170] — 2026-12-24 · La ciudad junto al río, con su puente

Novedades:
- La batalla en una ciudad que cruza un río se juega con su puente: un tablero de madera sobre pilas de piedra, siempre por encima del agua, por el que pasan las tropas.
- Junto a un río o al mar, el agua cierra la ciudad donde no hay muralla: lo de dentro queda dentro, y el suelo de la ciudad baja a la orilla sin escalón.
- Ya no crecen árboles atravesando la muralla ni en medio de los caminos.
- Los caminos anchos se ven empedrados y ya no como dos sendas cruzadas.
- Las casas, los almacenes, los talleres y los demás edificios dan la fachada a la calle, y no a la espalda o a un lado.

Cliente: el plano de la plaza lee el agua del recorte (`aguaDelPlano`, `batalla/campo/plaza.ts`): cierra el anillo abierto a un río o al mar y da los puentes de las calles que lo cruzan (`puentesDe`), con la altura de su tablero en `tableroDe` (1,2 m sobre el agua más alta de su huella y 10 m de rampa en cada punta), que dibuja `pintarPlaza` y pisa `Vista` (`alturaDePuente`). El campo se centra en la muralla y el atacante (`centroDeCampo`), con el río donde lo pinta el mundo (`fondo_del_valle: 0`), y `asentarPlaza` vuelve a la orilla de antes en 24 m y deja llana la calle en las puntas de cada puente. `enElPueblo` cuenta el muro y las calles. `redDeCalles`: el camino de dos celdas es calzada. En la mesa de batalla, `?tipo=asedio&ciudad=` (`pruebas/batalla/ciudadesNuevas.ts`), nueve ciudades de prueba salidas de las reglas nuevas del trazado, con campos de 1.000 y 1.300 m; el lado del campo lo pone el recorte del motor, que hoy manda el de 1.000. Pruebas: `batallaPuente.test.ts`, `batallaPlazaComoLaVisita.test.ts` y `ciudad3d.test.ts`. La maqueta de cada edificio se gira entera hacia su calle (`Marco`, `ciudad3d/modelos.ts`); los cuadrados pueden dar a cualquiera de los cuatro lados (`ciudad3d/estado.ts`).

## [0.271.169] — 2026-12-24 · Las ciudades grandes ya no cuelgan la página

Novedades:
- La batalla en una ciudad grande carga mucho antes y el navegador ya no da la página por colgada.

Cliente: `hacerPlano` (`batalla/campo/plaza.ts`) miraba cada sitio posible de escalera contra todas las casas y todos los tramos del muro, y el plano se hace varias veces por carga: ahora, solo contra las cajas que pueden tocarlo (`junto`). El plano sale igual. Prueba en `pruebas/batallaPlazaSubida.test.ts`.

## [0.271.168] — 2026-12-24 · El agua y las orillas de las batallas, segunda vuelta

Novedades:
- El agua de las batallas tiene olas que no se repiten y el sol la hace destellar a trozos, sin manchas blancas.
- Los ríos son algo más verdosos y terrosos que el mar, y el agua se ve clara en el borde y más cerrada donde cubre.
- La orilla ya no sale recta ni a dientes: el agua se retira a trozos, con vetas claras en los ríos y olas que rompen en la playa del mar.
- Junto al agua, la arena o el barro mojado tiene el borde roto, guijarros y, en la playa, una línea de algas, y el agua sube y baja por ella; también dentro de las ciudades.
- La tierra oscura junto a los ríos es una franja estrecha y no un manchón.
- Los juncos crecen en matas tupidas en ríos y lagos, nunca en el mar ni en su playa ni en medio del río; las piedras de la orilla, de varios tamaños hasta un metro.

Cliente: el agua de la batalla, aparte (`batalla/agua.ts`: `laminaDeLaVista`, `materialDelAgua`, `mallaDelAgua` y `franjaDeOrilla`, esta solo en `Vista3D.pintar`); `mundo3d/agua.ts` vuelve a como estaba. La lámina sigue dos vértices en seco, sin verse: la orilla es una distancia con signo al agua del campo, suavizada, y donde el suelo corta antes la lámina, por donde la corta (junto a los ríos el suelo sigue bajo el nivel del agua de 8 a 14 m más allá del agua del campo: por eso salían los dientes). En `pintarPlaza` el suelo de la ciudad solo se quita donde el agua cubre más de 0,3 m, y junto al agua se desvanece sobre el terreno. `orillas.ts`: `distanciasDe` (al agua, a tierra y al mar, con el mar sembrado por el recorte y seguido por la lámina), `sinJunco` y `enElAgua`; `juntoAlMar` desaparece. La visita sigue mojando el suelo por vértice. Solo se ve: ni las alturas ni las zonas cambian. Pruebas nuevas en `pruebas/batallaOrillas.test.ts`.

## [0.271.167] — 2026-12-24 · El agua y las orillas de las batallas

Novedades:
- En las batallas el agua ya no es una lámina azul: tiene olas que se mueven, brilla al sol, refleja el cielo y, en los ríos, las olas bajan con la corriente; en los rápidos hace espuma.
- Las orillas de ríos, lagos y costas están acabadas: arena o tierra mojada junto al agua, a trozos de distinto ancho y con grava, piedras que asoman del agua y juncos en los ríos y los lagos (en el mar, no).

Cliente: `terrenoDelCampo` (`batalla/vistaCampo.ts`) pinta la lámina con el material de `Agua` (`mundo3d/agua.ts`, que ahora acepta escala, fuerza de las olas y sin niebla de guerra) con los atributos `profundidad`, `corriente` (por la caída de la lámina), `rapido` y `oscurece`. `batalla/orillas.ts`: `distanciaAlAgua`, `mojarOrilla` (en `pintarSuelo`) y `piedrasYJuncos` (en la decoración); los juncos del generador tampoco salen en la playa del mar. Solo se ve: ni las alturas ni por dónde se pisa cambian. Prueba en `pruebas/batallaOrillas.test.ts`.

## [0.271.166] — 2026-12-25 · Los que asaltan caravanas, completos

Novedades:
- Los bandidos que asaltan tu caravana también llevan las tropas completas: veinticinco en el nivel I, cincuenta en el II y setenta y cinco en el III.
- En los niveles IV y V vienen más: ciento seis y ciento veinticuatro, con espadachines de bronce. Lo que te vale en el III ya no basta.
- Cuando defiendes una caravana, el enemigo ya se llama «Bandidos», no «Escolta de la caravana».
- Con dos héroes defendiéndola se les para bien. Si vas solo, en el nivel I basta una milicia; en el II, lleva dos y honderos; en el III, lanceros de mimbre y arqueros; en el IV, espadachines de bronce, lanceros pesados y arqueros. Al V no vayas solo.

- Mismo motor y sin partida nueva. `PLANTILLA_BANDIDOS` (`servidor-batalla/batalla.ts`) solo dice qué tropas van; cuántos son sale de `unidadesPorDefecto`.
- Las batallas de caravana sin ningún jugador se siguen resolviendo con el poder del motor por nivel.

## [0.271.165] — 2026-12-25 · Lo que ha salido jugando la guía y la ciudad abandonada

Novedades:
- Al levantar tu primera aldea y tu primera cantera, la guía te dice qué le falta a la obra y te lleva hasta ella.
- Si llevas a un mercenario contigo, el botón «Entrar en la ciudad» de la guía ya te mete dentro.
- «Ver el tablón» abre el de tu ciudad también cuando estás fuera de ella.
- Si tu Facción pierde su ciudad, el tablón del campamento ya no te ofrece entrar en la tuya.
- Se lee bien el aviso de que el Rey lleva días fuera y puede perder el trono.
- Los avisos llaman a cada caravana por su nombre, o por su número si ya no existe.

- Los pasos de las obras, en `levantar` de `ui/capitulos.ts`; los otros dos de la guía, en `hacerPasoDeGuia` de `main.ts`; las caravanas, en `laCaravana` de `ui/avisos.ts`.
- El motivo de un fallo que da el servidor empieza en mayúscula (`detalleLegible` de `apiCliente.ts`).

## [0.271.164] — 2026-12-25 · Escaleras con rellano

Novedades:
- En el fuerte y en la ciudadela, las escaleras del muro acaban en un rellano con su murete, abierto hacia el paso: ya no terminan en el vacío.
- Las que suben a un tramo de muro en cuesta llegan ahora a su altura.

`avanzadas2.py` corta los pretiles en los 6 m de arriba de cada subida, le pone los suyos y toma la altura del paso en su rellano; de su salida se han llevado `piezas` y `pretiles` a los dos JSON. `montarFuerte` y `arribaDelFuerte` hacen llanos esos 6 m (`TOPE_SUBIDA`, ahora en `ciudad3d/config.ts`), que las reglas ya trataban como rellano.

## [0.271.163] — 2026-12-25 · Los arqueros entran con los suyos

Novedades:
- Rota la puerta, los arqueros que manda la máquina al asalto entran detrás de su infantería, en vez de quedarse fuera mirando al muro.
- Las escalas ya no se apoyan en las torres que flanquean una puerta: no llegaban arriba.
- En el asalto de la máquina, la misma escuadra guarda siempre su campamento: antes dos se iban turnando a medio camino.

`Plaza.flancos` lleva las torres de puerta montadas en el muro y `sitioDeEscala` las mira como a las demás. En `ia.ts`, `cubrir` deja paso a `tirador` con una puerta abierta, y `tirador`, en un asalto, sigue a la infantería que entra; `enSuBase` fija quién guarda cada bandera propia antes de mandar al resto al hueco.

## [0.271.162] — 2026-12-25 · Repaso del asalto a la muralla

Novedades:
- Los arqueros que manda la máquina al asalto ya no se quedan parados detrás de una casa: buscan un hueco al lado, llegan a tiro del muro y disparan.
- Una escala ya no se puede apoyar donde se arrima una torre de asedio, mientras quede alguna torre entera: se quedaba metida dentro.
- En las murallas en cuesta, las torres de la puerta ya no tienen almenas flotando.

`cubrir` (ia.ts) mandaba a los tiradores a un punto fijo de la recta al muro, aunque ahí no se pisara: sin camino, no se movían. `reservados` (torres.ts) da los sitios de torre que `sitioDeEscala` ya no ofrece. Las piezas de una torre de muralla llevan `pie`, y `alzarPiezas` las sube todas lo mismo.

## [0.271.161] — 2026-12-25 · Asaltas con lo que armaste

Novedades:
- En el asalto a una ciudad salen las escalas, los arietes y las torres que armasteis en el campamento del cerco. Si no armasteis nada, no hay nada: toca romper la puerta a golpes.
- Con dos arietes, los dos pueden golpear la misma puerta a la vez.
- Si una torre no tiene muro donde arrimarse, o a ninguna puerta se llega por tierra, en su lugar tenéis un juego de escalas más.
- Las torres salen frente a los trozos de muralla más cercanos a tu campamento, no al otro lado de la ciudad.
- La máquina ya no se olvida de las escalas y de las torres cuando cae la puerta: acaba de ponerlas y sube por ellas mientras otros entran.

Contrato 0.89.0 (motor c70a2e18). `contextoDePlaza` lee `ContextoAsedio.armas` y `ponerMuroDePlaza` las pone; la retoma, el fuerte y la ciudadela siguen con su número fijo. En `ia.ts`, con un hueco abierto el reparto seguía de largo sin pasar por `asaltar`. En la mesa, `&armas=6,2,3` (escalas, arietes, torres).

## [0.271.160] — 2026-12-25 · Las piezas de asedio se ven mejor

Novedades:
- Con una escuadra elegida, al pasar el ratón por las escalas, la torre o el ariete se ilumina un aro y aparece qué hace el clic derecho; si no se puede coger, te dice por qué (solo los de a pie, ya la lleva otra escuadra, la tuya ya lleva una o está rota).
- Mientras alguien lleva las escalas o empuja la torre o el ariete, un halo bajo ellos lo enseña a los dos bandos: amarillo si lo llevan tus elegidas.
- Con la torre elegida, los carriles libres se ponen verdes; con el ariete, las puertas que puede romper llevan un aro verde; y con las escalas, junto a la que se ve en el muro, aparece si se puede apoyar ahí.
- Con la escala apoyada o la torre arrimada, un aro verde en el suelo marca por dónde se sube, y al pasar el ratón por lo alto del muro aparece «Clic derecho: subir al muro».

Para pasar el ratón por una pieza, `asedioBajo` (src/batalla/vista.ts) mira, en el mismo orden que el clic derecho, lo que hay bajo el cursor y si vale: lo usan el cursor de mano, los aros y el rótulo de siempre (`.bt-atiro`). Lo que dice sobre una pieza sale de `cogerPieza` (src/batalla/apuntarAsedio.ts), con las reglas de coger del servidor; su prueba, `pruebas/batallaApuntarAsedio.test.ts`.

## [0.271.159] — 2026-12-24 · El ariete

Novedades:
- Nuevo: el ariete. En cada asedio con puertas, el atacante tiene uno delante de la puerta principal: una escuadra lo empuja hasta ella y la rompe en un minuto.
- Su tejado de pieles protege a los que lo empujan de las flechas de la muralla y de las de frente, y las flechas apenas le hacen daño: una escuadra de arqueros no lo para, dos sí. Roto, se queda en el campo hecho un montón de maderos.
- El defensor le tira desde la muralla y, si tiene otra puerta, sale por ella a por los que lo empujan.
- Si a ninguna puerta de la ciudad se llega por tierra, no hay ariete: el atacante lleva en su lugar un juego de escalas más.
- En la ciudadela, el ariete también rompe las puertas de dentro.
- Si a ninguna puerta se llega por tierra, el atacante sigue subiendo por el muro aunque abra una puerta desde dentro, sin quedarse esperando delante de ella.

Servidor: el ariete es una torre más (`Torre.ariete`, cifras en `ARIETE`, `torres.ts`); sale en `alzarMuro` frente a la puerta principal; `embestir` (`muro.ts`, orden `{arrimar:{puerta}}`) lo lleva a una puerta y `torrear` la golpea con él; los tiros de arriba y de frente se los come él, al 30 % (`ARIETE.tiros`, `disparar`, `reglas.ts`); y la IA lo lleva a la puerta (`embestidas`) y sale a por él por otra puerta (`salirAlAriete`, `ia.ts`); sin puerta a la que se llegue (`Batalla.sinPuerta`), la IA atacante no va a una puerta abierta ni a romper una. Cliente: su figura (`src/batalla/ariete.ts`), su tronco que se balancea al golpear, y el clic derecho en la puerta. Docs §13. Pruebas en `pruebas/batallaAriete.test.ts`.

## [0.271.158] — 2026-12-24 · La ciudad en su sitio, también junto al mar

Novedades:
- El asedio de una ciudad junto al mar o en cuesta se juega en su sitio, sobre su terreno de verdad, como en la visita, y ya no en un llano.
- Si delante de la puerta principal no hay sitio en tierra, el atacante llega por delante de otra puerta o, si no, por el punto de tierra más cercano desde el que se puede ir a pie hasta la ciudad.
- Si a ninguna puerta se llega por tierra, el asalto es por la muralla: las escalas y las torres van solo a los tramos a los que se llega a pie.
- El suelo que la ciudad allana para sus casas y su muralla se anda en la batalla, aunque antes fuera una ladera empinada.
- Las puertas de las murallas de piedra se ven abiertas y con sus hojas, ya no tapiadas, y en la batalla se pasa por ellas como se ve: por todo su hueco y, en las dobles, por sus dos pasos.
- Por el torreón de cada puerta de piedra se sube a la muralla y se baja de ella, con un vano a cada lado del paso, y la tropa sube entera, sin atascarse.
- Las escaleras de dentro de la muralla están donde una calle llega hasta ella: ya no quedan medio metidas en el muro ni encerradas entre casas.
- La base del defensor queda siempre dentro de la muralla, aunque el palacio esté fuera, y en un levantamiento todos los rebeldes empiezan dentro.
- Las calles de la ciudad siempre se andan, y los defensores ya no empiezan encerrados en un patio: llegan a su puerta y a su muralla.
- En las batallas dentro de una ciudad, las tropas ya pueden cruzar y formar en las plazas y los parques.
- Las ciudades grandes cargan antes, en la batalla y en la visita, y ya no pueden dejar bloqueada la tarjeta gráfica.

Cliente: `campoDelTicket` (`campo/ticket.ts`) pone las placas de la plaza (`generarCampo(…, fijas)`, sin buscarlas), la asienta y, sobre ese terreno, elige el frente (`frenteDePlaza`: la puerta principal, otra puerta, tierra a 170 m o más con camino a una puerta o, si no, a dos caras del muro o más, en una rejilla de 2 m con lo construido); si no es el de la principal, rehace el campo centrado entre las placas nuevas. `Frente` (`campo/plaza.ts`) va en `Spawns.frente` y elige el plano (`planoDePlaza(t, frente)`), con `Plaza.alcanza` y `Plaza.porPuerta`. `asentarPlaza` rehace el acantilado de lo aplanado. El llano queda solo como atajo (ningún caso en una muestra de 20 sitios fundables). Prueba en `pruebas/batallaPlazaComoLaVisita.test.ts`.

El suelo pintado (`borroso`, `ciudad3d/suelo.ts`, y la máscara de `difuminarSuelo`, `ciudad3d/vista.ts`): lo difuminado se pinta sin filtro en un lienzo aparte y pasa al suelo con un solo `drawImage` con `blur`. Con la tarjeta (Skia Graphite), cada relleno con `blur` guardaba una capa hasta acabar el lienzo, y uno por calle (390 en la plaza 5 de 2700×2700) pedía más de 10 GB antes de verse el campo: ahora la plaza 5 monta en 8,6 s con 0,84 GB. Se ve igual (diferencia media por canal de 0,015 sobre 255). Prueba: `pruebas/batallaSueloBorroso.test.ts`.

La puerta de piedra: el eje de la batalla es el de la visita (`ejeDePuerta`, `ciudad3d/murallas.ts`), los lienzos se recortan hasta dejar libre el paso que se ve (`MEDIO_PASO` a cada lado) y una puerta de dos celdas lleva una jamba en medio; las hojas, de la altura del hueco (`hojasDePiedra`, las mismas de la visita). La subida del torreón (`Plaza.escaleras`), la boca de dentro de su paso, es subida en la rejilla del muro (`alzarMuro`); quien sale de ella bajo el torreón va al piso del destino de su escuadra (`Ruta.piso`), y la visita le pone sus vanos (`vanosDeEscalera`). Las demás subidas (`subidasPosibles`), pegadas al muro sin meterse en él o de frente a él, y solo las que alcanza el defensor: `plazaEnCampo` guardaba la plaza de antes de elegirlas. Si el palacio queda fuera del recinto que se defiende, la base va junto al centro urbano. Las calles y caminos de la visita (`Trazado.calles`) se abren en el suelo de la batalla (`abrirCalles`, `servidor-batalla/solidos.ts`), y el defensor nace solo donde se llega a pie a su puerta principal (`sitiosDePlaza`). La plaza de armas y el parque no son sólidos, y de la plaza, solo su centro (4 m). Pruebas en `pruebas/batallaPlazaPuerta.test.ts`, `pruebas/batallaPlazaSubida.test.ts` y `pruebas/batallaPlazaAbierta.test.ts`.

## [0.271.157] — 2026-12-24 · Torres en cuesta y batallas que abren antes

Novedades:
- La torre de asedio también sirve en cuesta: se hace tan alta como pida el más alto de sus sitios y baja el puente justo al borde de la muralla donde se arrima.
- Si en una plaza no queda ningún sitio para la torre, el asaltante recibe a cambio un juego de escalas más por cada torre que no puede llevar.
- La batalla de una plaza con muralla abre bastante antes: el terreno se prepara en un tercio del tiempo, y queda exactamente igual.

Servidor: `plazaSobreRelieve` (`campo/plaza.ts`) acepta los sitios de torre cuyo pie queda a un escalón o menos del pie del muro; la vista hace la torre con el alto del más alto de sus sitios (`altoDeTorre`) y pone el puente a la altura del de su sitio (`TorreMontada.alto`, `torreDeAsedio.ts`); sin sitios, `ponerMuroDePlaza` (`muro.ts`) da un juego de escalas más por torre. La carga: `cubica` (`campo/generador.ts`) sin funciones creadas en cada llamada (con tsx, el servidor les ponía nombre a cada una), el seno y el coseno de cada octava una vez, y `aplanarHuellas` (`campo/aldea.ts`) solo en el recuadro de cada grupo (sus huellas, su margen y el talud más largo que puede salir); el mismo campo, muestra a muestra. Pruebas en `pruebas/batallaPlazaMuroEnCuesta.test.ts` y `pruebas/batallaPlaza.test.ts`. Mesa: en el asedio, la retoma y el levantamiento, `&plaza=1`, `3` y `5` son las plazas de verdad del banco de la plaza 3D (`aldea`, `pueblo` y `ciudad`) en su sitio del mundo del motor, sobre su terreno (`&mundo=x,y`; por omisión, el de Lámpsaco); la 2 y la 4, o con `&muestra=1`, las de muestra en el llano.

## [0.271.156] — 2026-12-24 · La plaza de la batalla, la de la visita

Novedades:
- La plaza de la batalla es la misma que ves al visitarla: las mismas calles y caminos, los mismos edificios con sus obras, sus mejoras y sus bueyes, la misma época, el mismo estandarte y la muralla que aún está por levantar.
- La plaza está en su sitio del mundo, con su norte y sobre su terreno: entre lomas, cada casa en su rellano, como en la visita.
- En cuesta, la muralla baja y sube a escalones suaves de una torre a otra, y por lo alto se anda en rampa. Las escalas miden lo que haga falta, y donde el suelo queda demasiado bajo no se pueden poner; la torre de asedio solo va donde su puente casa con el muro.
- La retoma se juega en la ciudad: los rebeldes la defienden tras su muralla y los que vienen a recuperarla llevan escalas y torres.
- El levantamiento también: los rebeldes se alzan dentro de la ciudad, en el barrio más lejos de la base, sin escalas ni torres.

Cliente: contrato 0.85.0 (`003feaa`), regenerado. `src/batalla/campo/plaza.ts`: `Plaza.visita` (nivel, época, ascenso, trazado, recintos, celdas por levantar y sigilo, del bando dueño), `ciudadDePlaza` y `dePlano` (de `vistaCampo.ts`), `contextoDePlaza` (asedio, retoma y levantamiento), `arribaDePlaza` sobre el relieve y `plazaSobreRelieve` (escalas que llegan y torres que casan, de `masAsedio`). `campo/ticket.ts`: el recorte de la foto, el campo centrado entre las placas de la plaza (`alSitioDeLaPlaza`) y aplanado como en la visita (`asentarPlaza`). El aplanado, compartido con la visita en `ciudad3d/aplanado.ts` (`gruposDeCiudad`, `huellasDe`, `rellanos`, `MARGEN`, `TALUD`); la muralla, a un escalón como mucho entre celdas (`limitarMuro` en `campo/aldea.ts`, `muroParaAplanar` y `enRampa` en `ciudad3d/murallas.ts`), en la visita y en la batalla; `alzarPiezas` y `alzarMalla`, en `vistaCampo.ts`. El servidor recibe el relieve de la plaza del hilo de campos (`campoAparte.ts`). Pruebas: `pruebas/batallaPlazaComoLaVisita.test.ts`, `batallaPlazaMuroEnCuesta.test.ts` y `batallaPlazaRetomaYLevantamiento.test.ts`; `fotoDeAsentamiento` y `recorteDelLugar` en `pruebas/batalla/tickets.ts`.

## [0.271.155] — 2026-12-24 · Las plazas

Novedades:
- El asedio se juega en tu plaza de verdad: sus casas, talleres y templos donde los tienes, dañados si lo están, y sus calles entre ellos.
- La muralla es la que tiene la plaza. Sin muralla, se entra por donde se quiera. La empalizada no se pisa ni se escala: una escuadra pegada a ella la tumba en un minuto y por el hueco se pasa a pie. La de piedra y la de adarve se pisan arriba, con sitio para pelear, y tienen sus torres y sus escaleras por dentro.
- Contra la piedra, el asaltante lleva 4 juegos de escalas y 1 torre de asedio; contra el adarve, 5 escalas y 2 torres.
- Las brechas de la muralla se ven con sus escombros y se cruzan a pie. Si la puerta principal estaba abierta, la batalla empieza con ella abierta.
- El defensor tiene dos banderas entre las puertas y su base, junto al centro de la plaza; la base no se toma hasta que caen las otras dos. Si la plaza guarda un tesoro, tiene su propia bandera.
- En una ciudad de nivel 5 el asalto va en dos fases: primero las murallas y luego el interior, donde el asaltante ya tiene el muro y las puertas abiertas y empieza dentro.
- La máquina que defiende guarda por dentro cada brecha y cada trozo de empalizada que le golpean. La que ataca tumba la empalizada, o entra por una brecha si la tiene cerca; si no, sube con escalas y torres.
- En la segunda fase de una ciudad de nivel 5 hay calle de por medio: el defensor despliega lejos de la puerta por la que entra el asaltante, y sus dos banderas también.
- En la visita a la ciudad, la muralla de piedra es más ancha, con sus torres hacia fuera, igual que en la batalla.

Servidor: `src/batalla/campo/plaza.ts` (`planoDePlaza`, `plazaEnCampo`, cifras en `PLAZA`), `servidor-batalla/muro.ts` (`ponerMuroDePlaza`, `estaquear`), las banderas de la plaza en `batalla.ts` (`trasTodas` en `reglas.ts`), el objetivo `tesoro` en `servidor.ts` y la máquina en `ia.ts` (`repartir`). Vista en `vistaCampo.ts` (`pintarPlaza`, `empalizada`); la muralla de la visita, en `ciudad3d/murallas.ts` (`GRUESO`). Mesa: `?tipo=asedio&plaza=1..5&brechas=0..3`, con `&fase=murallas|interior`, `&abierta=1` y `&lado=defensor`; en todas, `&heroes=N` (hasta 15) llena los dos bandos con héroes de la máquina y `&mirar=1` deja solo mirar. Docs en `docs/Batallas_Por_Individuos.md` §12; pruebas en `pruebas/batallaPlaza.test.ts`. La retoma y el levantamiento aún no traen la plaza en el ticket.

## [0.271.154] — 2026-12-24 · Quien ya subió, sigue adelante

Novedades:
- En la ciudadela, las escuadras de la máquina que ya han subido a la muralla no vuelven atrás a subir otra vez por la escala.

Servidor: `servidor-batalla/ia.ts` (`asaltar`): sin puertas de fuera que tomar, la de lo alto iba a una bandera y, al pisar una subida o el suelo, volvía a la escala, sin fin. Ahora la que ya estuvo arriba no entra en el reparto de las subidas (`subieron`). Prueba en `pruebas/batallaAsalto.test.ts`.

## [0.271.153] — 2026-12-24 · La misma escuadra a la misma escala

Novedades:
- Al asaltar, las escuadras de la máquina ya no se turnan una escala a medio camino: la que va a subir por ella, sube.

Servidor: `servidor-batalla/ia.ts` (`asaltar`): cada subida (escala puesta o torre arrimada) conserva su escuadra con `guardian`, como los sitios del defensor; antes, la más cercana en cada decisión. Prueba en `pruebas/batallaAsalto.test.ts`.

## [0.271.152] — 2026-12-24 · De camino, sin cambiar de idea

Novedades:
- Al asaltar, las escuadras de la máquina que van a una escala o a una puerta siguen hasta allí aunque de camino pasen por una escalera de la muralla.

Servidor: `servidor-batalla/ia.ts` (`asaltar`): el filtro de 0.271.114 (solo va a una escala la que está en el suelo o a su pie) dejaba sin su escala a la que pisaba de camino una subida fija, y en la ciudadela iba y venía entre la escala y una bandera. Ahora basta una regla: la que va a un torreón lo conserva (`aTorreon`) y no se la manda a una escala; las demás, como antes. Sobra `ASALTO.trepando`. Prueba en `pruebas/batallaAsalto.test.ts`.

## [0.271.151] — 2026-12-24 · Camino de la torre de la puerta

Novedades:
- En la ciudadela, las escuadras de la máquina que van a tomar una puerta desde la muralla ya no se quedan yendo y viniendo entre la escalera y la puerta de abajo.

Servidor: `servidor-batalla/ia.ts` (`asaltar`): la que iba a un torreón lo conserva aunque su camino pase por el suelo (`aTorreon`); si no, abajo la mandaba a romper la puerta y en la subida volvía al torreón. Lo destapó el arreglo de 0.271.114. Prueba en `pruebas/batallaAsalto.test.ts`.

## [0.271.150] — 2026-12-24 · Cada defensa, en su sitio

Novedades:
- Las escuadras de la máquina que defienden un fuerte ya no se cambian el puesto una y otra vez: cada una va al suyo y lo guarda.

Servidor: `servidor-batalla/ia.ts` (`repartir`, `guardian`): el defensor daba cada escala, torre y puerta a la más cercana en cada decisión, y dos podían cambiárselas sin fin. Ahora la que lo tiene lo conserva. Prueba en `pruebas/batallaAsalto.test.ts`.

## [0.271.149] — 2026-12-24 · La que iba y venía por el muro

Novedades:
- Al asaltar, las escuadras de la máquina que ya andan por lo alto de la muralla no se quedan yendo y viniendo al pasar por una escalera: siguen hasta la puerta.

Servidor: `servidor-batalla/ia.ts` (`asaltar`): al pisar una subida fija (piso 3) contaba como «abajo» y se la mandaba a la cabeza de una escala; en el muro (piso 2), al torreón de la puerta. Alternaba cada 2 s. Ahora solo va por una escala o una torre la que está en el suelo o a `ASALTO.trepando` m de su pie. Prueba en `pruebas/batallaAsalto.test.ts`.

## [0.271.148] — 2026-12-24 · Acorralada, se queda y pelea

Novedades:
- Una escuadra sin bajada en la muralla se queda y pelea de verdad: ya no amaga con huir una y otra vez.
- La huida de tu héroe desanima a los suyos una sola vez, aunque le corten el paso y vuelva a intentarlo.

Servidor: `servidor-batalla/reglas.ts`. `acorralada` cuenta también a la que está en la subida misma (piso 3): antes huía y volvía cada 2 s, y si era la del héroe restaba moral a todo su bando cada vez. Con `heroeRestado`, el héroe resta una vez por huida (hasta rehacerse). Prueba en `pruebas/batallaMuroPisable.test.ts`.

## [0.271.147] — 2026-12-24 · La escuadra que se quedaba al pie de su escala

Novedades:
- Al asaltar un fuerte o una ciudadela, las escuadras de la máquina ya no se quedan paradas a media escala: suben hasta arriba.

Servidor: `servidor-batalla/ia.ts` (`cuerpoACuerpo`): a una meta de lo alto del muro no se ha llegado hasta pisar ese piso, aunque esté dentro de la tolerancia en planta. Prueba en `pruebas/batallaAsalto.test.ts`.

## [0.271.146] — 2026-12-24 · La máquina que ataca

Novedades:
- Cuando la máquina asalta un fuerte o una ciudadela, empuja sus torres, lleva sus escalas a los tramos de muralla con menos defensa y manda gente a romper una puerta.
- Reparte las escalas por tramos distintos para que la defensa tenga que dividirse; si al llegar el tramo está muy defendido, prueba otro cercano.
- Los que suben limpian primero lo alto de su escala o su torre y luego van a tomar la puerta más cercana para abrirla a los de fuera.
- Si le tiran una escala, la vuelve a levantar mientras le quede gente.
- Su caballería espera fuera hasta que hay una puerta abierta, y sus arqueros cubren desde fuera a los que suben.
- Nunca toca una escala o una torre que un jugador ya ha ido a coger.

Servidor: `servidor-batalla/ia.ts` (`asaltar`, `elegirTramo`, `cubrir`, cifras en `ASALTO`); las órdenes de escalas y torres de `muro.ts` aceptan la de la IA (`heroe` null). Docs en `docs/Batallas_Por_Individuos.md` §11; pruebas en `pruebas/batallaAsalto.test.ts`.

## [0.271.145] — 2026-12-24 · Las torres de asedio

Novedades:
- El asaltante tiene una torre de asedio en el fuerte y dos en la ciudadela, cada una a unos 150 m de la muralla, frente a su sitio.
- Una escuadra de a pie la empuja con clic derecho: con 20 hombres va al paso, con menos más despacio, y los que empujan van tapados por delante. Con doble clic va a por ella a la carrera (y a por un juego de escalas), aunque empujando o con la escala a cuestas no se corre: así, en el fuerte, la torre llega al muro en algo más de 5 minutos.
- Solo se arrima en los sitios marcados en el suelo, que ven los dos bandos; al tocar el muro baja el puente y se pasa de cinco en cinco, listo para pelear.
- Las flechas y los golpes la rompen: con una escuadra de arqueros tirándole llega, con dos cae antes de llegar; si cae con gente dentro, muere la mitad.
- Si la escuadra que la empuja huye, la torre se queda donde está y otra la puede coger.
- La defensa espera cada torre desde el principio en lo alto del muro por donde llegará, sube allí sus arqueros (y donde se apoya una escala o golpean una puerta), tira a los que empujan y manda gente a donde se va a arrimar.

Servidor y cliente: `servidor-batalla/torres.ts` (cifras y geometría), `muro.ts` (`empujarTorre`, `arrimarTorre`, `torrear`, `danarTorre`; arrimada, su subida es `CLASE.puente` con el mismo `apoyar` de las escalas), los sitios `asedio` de los planos del fuerte y la ciudadela, órdenes `coger.torre` y `arrimar`, `Paso.torres`. Docs en `docs/Batallas_Por_Individuos.md` §10; pruebas en `pruebas/batallaTorres.test.ts`.

## [0.271.144] — 2026-12-23 · La ciudadela, con muralla que se pisa y escalas

Novedades:
- En la ciudadela se sube a la muralla, se forma y se pelea arriba, como en el fuerte.
- Sus seis puertas empiezan cerradas: las dos de la ciudad, la del fuerte, su poterna y las dos que suben a la parte alta.
- El asaltante tiene cuatro juegos de escalas para la muralla de la ciudad o la del fuerte.
- La defensa cierra las puertas del fuerte en cuanto pierde una de las banderas de la ciudad.

Servidor y cliente: la ciudadela (de `claude/atalaya-ciudadela`) con el muro y las escalas: `obraDeFuerte`, `arribaDelFuerte` y `ponerMuro` van por etapa (2 y 3; la atalaya, sin muro), `ESCALA.juegos.ciudadela`; la IA del defensor tiene abiertas las de dentro mientras conserva todas sus banderas menos la base. Docs en `docs/Batallas_Por_Individuos.md` §9.3; pruebas en `pruebas/batallaEscalas.test.ts` («la ciudadela»).

## [0.271.143] — 2026-12-23 · Las escalas de asalto

Novedades:
- En el asalto a un fuerte hay tres juegos de escalas delante de tu campamento: clic derecho en uno y una escuadra de a pie se lo carga.
- Con la escala a cuestas no se corre, no se dispara ni se forma muro de escudos; si la escuadra huye, la deja en el suelo para otra.
- Clic derecho en la muralla con ella y va a apoyarla, en 5 segundos. Al pasar el ratón ves dónde quedaría: verde si cabe, roja si no (junto a una torre o una puerta, o con agua o roca delante).
- Por la escala se sube despacio, sin pelear y recibiendo más golpes; una escuadra sin nadie enfrente está arriba en unos 25 segundos, y otras pueden subir detrás.
- Si los defensores llegan arriba antes que tú, la empujan: los de arriba de la escala mueren y los de abajo caen. Se puede volver a levantar una vez; a la segunda se rompe.
- La defensa manda gente a cada escala que se apoya, y quien huye desde lo alto del muro baja por la suya si le queda cerca.

Servidor y cliente: los juegos (`servidor-batalla/escalas.ts`, `ESCALA`) y su sitio, el mismo en los dos (`sitioDeEscala`); apoyada, la escala es una subida más del mapa de pisos (`CLASE.escala`), puesta y quitada en su sitio con sus zonas retocadas (`retocarZonas`), sin más tirón que abrir una puerta; las órdenes `coger` y `escalar`, `Paso.escalas` y cinco rechazos nuevos; quien trepa va a su paso, sin pegar y con un 50 % más de daño; la caída (`muro.ts`, `escalear`); y la IA del defensor a su cabeza. El cliente pinta los juegos, la escala a cuestas, la que se alza, la apoyada y la rota, y a los que trepan a su altura, con la escala fantasma verde o roja. Reglas en `docs/Batallas_Por_Individuos.md` §9; pruebas en `pruebas/batallaEscalas.test.ts`; la mesa, `?tipo=fuerte`.

## [0.271.142] — 2026-12-23 · Se pelea en lo alto del muro

Novedades:
- En el fuerte se sube a la muralla por sus escaleras de piedra y se forma y se pelea arriba, como abajo: clic derecho o una línea sobre el muro.
- Una escuadra arriba mira al campo, o cruza el paso de lado a lado para cortarlo.
- Solo se pelea con quien está a la misma altura: los de abajo no alcanzan a los de arriba ni bajo el torreón de una puerta.
- Desde el muro se tira más lejos, y el parapeto para la mitad de lo que llega desde abajo.
- Las puertas empiezan cerradas: el defensor las abre y las cierra con un clic; quien aguanta solo 20 s en su torreón las manda, y la infantería pegada a una puerta la rompe en unos minutos.
- La caballería no sube; quien huye del muro baja por su escalera y, si se la cortan, se queda y pelea.
- Las puertas se ven como están: dos hojas de tablones cerradas, abiertas de par en par sobre sus goznes, o la rota tirada en el suelo.
- Si la puerta de fuera ya está abierta, el asaltante va a romper una de las de dentro.

Servidor y cliente: dos pisos (`servidor-batalla/muro.ts`), caminos por los dos con sus zonas, golpes, empujes y choques por piso, el tiro con la altura, las puertas (abrir, cerrar, tomar y romper) y la IA del fuerte (sin hombres que se quedan en el muro sin su escuadra, y abrir una puerta ya no da tirones); el cliente manda `piso: 2` al muro, pinta arriba a los de `arriba` y las hojas de `puertas` en su estado (el modelo del fuerte ya no trae las suyas). Las reglas, en `docs/Batallas_Por_Individuos.md` §8; corregidas las del asedio en `docs/Analisis_Batallas_Bandidos.md`. Pruebas en `pruebas/batallaMuroPisable.test.ts`; la mesa juega la defensa con `?tipo=fuerte&lado=defensor`.

## [0.271.141] — 2026-12-23 · La atalaya y la ciudadela

Novedades:
- El asalto a una atalaya se libra en su plano: un cerro bajo con una empalizada de dos puertas, la torre de vigía, el pozo, la leñera y arboledas alrededor. Los dos bandos llegan de lados distintos y se la disputan: gana el centro quien lo tome, y con él puede ir a por la base enemiga.
- El asalto a una ciudadela se libra en la suya: el fuerte arriba y, a sus pies, una ciudad en media luna con su muralla, sus calles y casas cercadas y el río.
- En la ciudadela las banderas caen por orden: primero una de las dos de la ciudad (A o B), después la del fuerte (C) y por último la base de arriba. Una bandera ya perdida se puede recuperar.
- La defensa de la ciudadela sale de dentro, y nadie empieza dentro de una casa, un muro, una cerca o el agua.
- La visita a la atalaya y a la ciudadela enseña el mismo plano que su batalla.
- Una escuadra mandada a un sitio al que no se puede llegar ya no congela la batalla un instante.
- En la ciudadela, el río cruza el campo de borde a borde; en la atalaya, los caminos llegan hasta sus puertas.
- En la visita del fuerte y de la ciudadela, lo de fuera del muro es hierba, como en la batalla.
- En la ciudadela ya no crece ningún árbol dentro del río.

Cliente: los planos salen de `pruebas/planos-aldea/avanzadas.py --escena` (`atalaya-v1.json`) y `avanzadas2.py --etapa 3 --escena` (`ciudadela-v2.json`), con el formato del fuerte; `campo/fuerte.ts`, `montarFuerte` y `ciudadDeFuerte` sirven las tres etapas. `bloqueada` admite `tras` (las banderas que han de caer antes). Los muros son sólidos y no se andan. La mesa `avanzada` pasa a llamarse `atalaya` y hay una nueva, `ciudadela`; pruebas en `pruebas/batallaAvanzadas.test.ts`. Las decisiones, en `docs/Mundo_3D.md` («La atalaya y la ciudadela»). El A* sabe de antemano, por zonas de la rejilla, cuándo no hay camino: en la ciudadela, buscar hasta agotar la rejilla costaba hasta 1,6 s por paso. El río de la ciudadela sigue `LARGO_RIO` (600 m) por cada cabo con el ancho y el rumbo de sus últimas filas; los caminos de la atalaya (`avanzadas.py`) acaban 6 m dentro de su puerta; la ladera de la visita es de hierba en las tres etapas.

## [0.271.140] — 2026-12-23 · El fuerte, en piedra

Novedades:
- El asalto a un fuerte tiene su plano propio: un cerro con un cortado de roca, una muralla de piedra con torres y una puerta grande con su torreón.
- Se entra por la puerta grande o por la poterna; dentro, una puerta alta y una rampa suben a la parte de arriba.
- La bandera de abajo se gana primero: mientras la defensa la tenga, su base de arriba no se puede tomar. Hay dos suministros a los lados.
- Dentro hay casas y talleres en manzanas cercadas, con calles y callejones; fuera, piedras, carros y restos de muro donde cubrirse.
- La defensa empieza dentro del fuerte y el asaltante delante de su campamento; nadie aparece dentro de una casa, un muro o una cerca.

Cliente: el plano sale de `pruebas/planos-aldea/avanzadas2.py --escena` a `src/batalla/campo/fuerte-v2.json`; `campo/fuerte.ts` lo lleva al trazado (obstáculos, relieve, campamento, banderas y suministros) y `ciudad3d/modelos.ts` (`montarFuerte`) lo pinta en la batalla y en la visita. La muralla es un sólido y las puertas están abiertas: ni se anda por la muralla ni hay escalas; el adarve y sus pretiles solo se ven. Las cercas son sólidas, el despliegue usa los sitios del plano (`sitiosDeFuerte`), también para los que se unen (`incorporar`: el defensor, junto a su base aunque la batalla haya empezado) y el suelo se tiñe por `RelieveDeAldea.tinte`. El servidor ya no cae si una escuadra empujaría a un hombre que acaba de morir (`empujables`). Pruebas cortas de rutas por las cuatro bocas y de 15 contra 15 en `pruebas/batallaFuerte.test.ts`, y la mesa `?tipo=fuerte`. Las decisiones, en `docs/Mundo_3D.md` («El fuerte v2»).

## [0.271.139] — 2026-12-25 · Las tropas de los bandidos, completas

Novedades:
- Las tropas de los bandidos van completas en todas las guaridas: veinticinco lanceros, veinte honderos, veinte jinetes… Los refuerzos también.
- Son más duras. En la de nivel I lleva al menos dos tropas. A las de nivel II, si acabas de empezar, ve con otro héroe.
- La guía de quien empieza siempre te manda a las guaridas de menos nivel.

- Mismo motor y sin partida nueva. El botín y el poder de la carta no cambian: los pone el motor por nivel.
- Los grupos de `src/batalla/campo/bandidos-*.json` ya no dicen cuántos son: `gruposDeBandidos` (`servidor-batalla/batalla.ts`) y la carta del mundo usan `unidadesPorDefecto`. El tercer grupo del paso estrecho se separa de su hoguera, que ya no cabía.
- `bandidosParaIr` (`ui/capitulos.ts`) ordena siempre por nivel. El saqueo de caravanas sigue con su plantilla.

## [0.271.138] — 2026-12-25 · Los avisos de tu ausencia

Novedades:
- Al volver al juego, Avisos te enseña lo que pasó mientras no estabas, con su hora y sin ver. Da igual desde qué ordenador o móvil entres.
- Avisos dice cuándo os declaran la guerra, cuándo os ofrecen la paz y cuándo se firma.
- Al empezar una partida nueva, ya no salen los avisos de la anterior.
- Una ciudad sin sitio para guarnición ya no cuelga en su tablón encargos de guardia que nadie podía cumplir.

- Pide el motor con contrato 0.91.0 (`Foto.eventos` del ámbito del héroe), que pide partida nueva.
- `Sesion.alEventoDeAusencia` los reparte y `consultarEventos(desde)` tira los que ya se avisaron: vuelven en cada foto. Fuera el modo `historico` de `ui/avisos.ts`: la primera vez también entra sin ver.

## [0.271.137] — 2026-12-25 · Las cuentas de cada ruta

Novedades:
- En el mapa, Rutas enseña lo que ha dado cada una en los últimos siete días: lo que ha entregado, el oro que ha ganado o gastado y lo que le han robado. Arriba está la suma de todas; toca una cifra y las rutas se ordenan por ella.
- En la ficha de una ruta ves cada día por separado. «Ver dónde» te lleva al sitio del último robo.
- Dos capas nuevas en el mapa: «Dónde han robado» pone una calavera en cada sitio, y «Más ancha si mueve más» engorda las rutas que más llevan.

- Pide el motor con contrato 0.90.0 (`Encargo.dias` y `Encargo.robos`, PR 169), que pide partida nueva.
- La cuenta, en `ui/cuentaDeRutas.ts`; la lista y la ficha, en `ui/mapaGrande.ts`; las calaveras y el grosor, en `mapa/pintar.ts`.

## [0.271.136] — 2026-12-25 · Lo que ha salido jugando el cerco y los encargos

Novedades:
- El cartel de que os han cercado, o de que vas sin víveres, ya no queda tapado por los avisos.
- Tras una batalla, el informe dice si los heridos son de los tuyos o del enemigo.
- Al conquistar una ciudad, el aviso dice cuál. Al pasar un cargo a otra persona, de qué ciudad era.
- «Conoce una ciudad» se cumple al llegar a la puerta de cualquier ciudad que busque gente, aunque la tenga cerrada.
- En el tablón, un encargo ya cumplido dice hasta cuándo puedes recoger el premio.
- Si la ciudad pierde un nivel, las obras que lo pedían te dicen qué nivel esperan.
- En el asalto a una ciudad de nivel 5, la ventana dice bien en cuál de los dos días estás: la muralla o el interior.

- Mismo motor y sin partida nueva. Ajustes a los últimos cambios del rediseño: `queVisitar` (`ui/tablonCampamento.ts`) no mira la puerta; el texto de «Cortar convoyes» cuenta a los aliados de la ciudad y a quien esté en guerra con vosotros; `quEspera` (`ui/arrasada.ts`) dice qué nivel espera una obra.
- El hecho `cargo.relevo` trae la ciudad en el sobre, no en el payload.
- `htmlAsalto` (`ui/cerco.ts`) mira la fase en la batalla: `cita.fase` cuenta desde 0.

## [0.271.135] — 2026-12-25 · Armas de asedio en el campamento

Novedades:
- En el campamento de vuestro cerco hay una ventana nueva, «Armas»: allí se arman juegos de escalas, arietes y torres de asedio con la madera que hayáis llevado.
- Las mandan armar el Rey, un General o quien plantó el cerco. Hace falta Carpintería militar para las escalas y el ariete, y Trabajos de asedio para la torre.
- Se hace una cada vez. Caben dos arietes y cuatro torres; escalas, las que queráis.
- Al asalto van las que estén listas diez minutos antes, y se gastan. La ventana dice si la que se está armando llega a tiempo.
- Cuidado con las salidas: si los defensores ganan una, perdéis un arma.

- Pide el motor con contrato 0.89.0 (`armar_en_cerco`, `CampamentoDeCerco.armas` y `armando`, `ContextoAsedio.armas`), con partida nueva.
- `htmlArmas` (`ui/cerco.ts`) y sus cuentas en `ui/cercoReglas.ts` (`impideArmar`, `salenLasArmas`, `sirvenLasArmas`); costes, tiempos y topes, del bloque `CERCO` del motor. La ventana del asalto dice qué armas llevan los atacantes. Avisos de `cerco.arma_lista` y de la que se pierde en una salida, y textos de los cuatro rechazos nuevos.
- Dibujos `escalas` y `torre`.

## [0.271.132] — 2026-12-25 · La calle mayor la eliges tú

Novedades:
- Al fundar eliges por dónde va la calle mayor de tu ciudad: de norte a sur o de este a oeste. Por sus dos puntas se entra: ahí irán las puertas de la muralla, y por ahí te atacarán. La ves pintada en el suelo antes de fundar.
- Ya se puede fundar junto a un río o al mar. Allí la calle mayor la decide el agua.
- En tu ciudad, la calle mayor se ve como una sola calle ancha.

- Pide el motor con contrato 0.88.0 (`OrdenFundar.calle_mayor`), que pide partida nueva. El contrato regenerado trae también lo del trazado nuevo (0.87.0), que aún no se pinta aquí.
- `calleAlFundar` (`ui/sitioDeFundacion.ts`) da las puntas de la calle, o nada si hay agua a menos de 956 m, con el relieve fino si se tiene; la elección, en `ui/ventanaFundar.ts`; el dibujo, en `dibujos/calleMayor.ts`; la calle en el suelo, en `mundo3d/marcas.ts` y `mapa/sitio.ts`. El respaldo de `ORILLA_RIO.radio.plaza` pasa de 8 a 1,35, el del motor.
- `redDeCalles` (`ciudad3d/calles.ts`): un camino de dos celdas de ancho es explanada, no dos sendas con huecos. Es la misma línea que lleva el PR 159.

## [0.271.131] — 2026-12-24 · Bandidos de nivel 2 a 5

Novedades:
- Las guaridas de bandidos de nivel 2 a 5 ya no son una pelea en campo abierto: hay nueve distintas, y cada una es siempre la misma. Al tocarla en el mapa ves cuál es y cuántos la guardan.
- Desde el nivel 2 ganas acabando con todos o cumpliendo lo que pide cada una. Te lo dice antes de empezar.
- Nivel 2: una emboscada en el bosque, un paso estrecho entre rocas y tres carros que huyen. Fíjate en los pájaros: donde vuelan, hay alguien escondido.
- Nivel 3: la guarida, con empalizada y una patrulla que vuelve, y el rescate de un carro robado al otro lado de un río con dos vados.
- Nivel 4: el caudillo. Haz huir a su escuadra y ganas. Unas veces viene él a buscarte y otras espera en su campamento, con jinetes.
- Nivel 5: una fortaleza con muralla y tres banderas, y tres hogueras que llaman a más bandidos hasta que las apagas. Id al menos dos héroes.
- Los campamentos se ven mucho mejor: empalizadas de troncos, muros de piedra, tiendas, carros con su buey, botín, barricadas, peñas talladas y hogueras que arden y echan humo.
- Tienen las cuestas y los árboles del sitio del mapa donde están, y sus rocas, caminos y bosques salen en el minimapa.

- Mismo motor (rama del rediseño, contrato sin cambios) y sin partida nueva.
- Las escenas, en datos: `src/batalla/campo/bandidos-{1..5}*.json`; `escenaDelCampamento(id, nivel)` elige una por un hash de la id, y la usan el servidor, la vista y la ficha del mundo (`main.ts`), que cuenta sus bandidos. La plantilla por nivel sigue para el saqueo de caravana.
- Servidor: `vigia` (`ia.ts`) con alarma, escondidos (`oculto`, fuera del paso del otro bando), `oye`, `patrulla`, `ruta`, `sale`, `sigue` y `puesto`; carros con `huye`, `casa` del robado, `caudillo`, `hogueras` y `oleada`. Razones nuevas `carros_tomados`, `caudillo` y `hogueras` (al motor, OBJETIVOS_CAPTURADOS) y `carros_escapados` (TIEMPO_AGOTADO). `docs/Analisis_Batallas_Bandidos.md` §3.15.
- El terreno del campamento sigue el relieve de su sitio (12 % como mucho); un río o un acantilado ya no lo dejan en el campo llano. Las escuadras del despliegue que caen en una roca retroceden hasta donde se pisa.
- Decorados por código en `src/batalla/decorados.ts` (una malla de color por vértice por escena), montados en `vistaBandidos.ts`. `batallaDecorados.test.ts` fija el tope: 120 000 triángulos y 25 mallas. El carro de bueyes nuevo sale también en las batallas de caravana.
- En la interfaz: las hogueras y los carros escapados en `htmlMetas`, el objetivo en la preparación, los avisos «¡Emboscada!» y «Les llegan refuerzos.», los finales nuevos en `textoDelFin` y los círculos de llegada en el minimapa. Un suministro que empieza sin dueño (campamentos y afueras de las aldeas) ya no se llama «tu suministro». Los carros de un campamento no llevan carta: van solos.

## [0.271.130] — 2026-12-24 · Elige casa

Novedades:
- Si acabas de llegar, una guía de seis capítulos te lleva de tu primera batalla a tu primer encargo. Cada uno te dice qué toca, te lleva con un botón y paga medallas. Puedes saltarte los que quieras, sin su premio.
- En el tercero eliges casa: unirte a una Facción o fundar la tuya. Dos cartas te enseñan lo que ganas con cada una.
- El campamento de mercenarios tiene tablón: qué Facciones buscan gente, cuántos de los suyos han jugado hoy y a cuánto queda su ciudad.
- En ese tablón hay tres encargos para quien empieza, a 100 monedas cada uno.
- Si estás sin Facción y llegas a la puerta de una ciudad que busca gente, te ofrece entrar allí mismo.
- Al dejar una Facción, un círculo junto a tu medallón cuenta lo que te falta para poder entrar en otra.
- Si tu Facción se queda sin ciudad, el tablón del campamento te enseña las dos salidas que tienes.

- Contrato del motor 5bdf98c (partida nueva): `Heroe` 68 a 71 y 73, `CampamentoMercenarios` 26 y 27, `FaccionDelDirectorio` 14 y 15, y las órdenes `elegirRama` y `saltarCapitulo`. Nuevos `ui/capitulos.ts`, `ui/guia.ts`, `ui/eligeCasa.ts` y `ui/tablonCampamento.ts`; se va `ui/caminoPrimeraPlaza.ts`. Guía: los seis capítulos, elegir casa y el tablón del campamento.

## [0.271.129] — 2026-12-24 · El regalo del día y tu semana

Novedades:
- El tablón de tu ciudad te dice si aún te espera el regalo del primer encargo del día.
- Debajo ves a los tres que más ayudaron la semana pasada y de dónde sale tu Participación de esta: encargos, batallas, guarnición y tropas que pelean sin ti.
- Cada día cuentan para tu Participación los cinco primeros encargos. Los demás se cumplen y se cobran igual, y el papel te avisa.
- Al colgar un encargo ves cuántas monedas hay para pagar.
- El tablón de tu ciudad se ve también desde fuera de ella.
- Una guardia se pide solo donde cabe tropa.
- Si una de vuestras ciudades cae en ruinas, te llega un aviso, y la Crónica dice cuál era y de quién.

- Contrato del motor d401895 (partida nueva): `TablonDeEncargos.fondo`, `Heroe` 67 y 74, `Asentamiento` 114 y `nombre` y `faccionId` en `asentamiento.ruinas`. Nuevo `ui/tablonSemana.ts`. Con ese motor, las rayas rojas de la avanzada rival en obras ya tienen respuesta. Guía: tu semana.

## [0.271.128] — 2026-12-24 · El tablón del cerco

Novedades:
- El campamento de un cerco tiene su propio tablón: te dice qué ayuda, cuánto suma cada cosa y quién ayuda más.
- Todo suma solo, sin aceptar nada: traer trigo, madera y piedra, escoltar, cortar convoyes, frenar una salida y estar en el asalto.
- El Rey, un General o quien plantó el cerco pueden pedir ayuda y colgar hasta tres encargos.
- La ciudad cercada tiene el suyo: traer trigo, cerrar brechas, ganar una salida y estar en la defensa.
- Al acabar el cerco salen los tres que más ayudaron, y quedan en la Crónica.

- Contrato del motor d401895 (partida nueva): `Cerco` 27 a 31 y `PuestoDeCerco`; encargos `salida` y `asalto` con `cerco-N` de dueño; hechos `cerco.ayuda` y `primeros` en `cerco.acabado`. Nuevos `ui/cercoTablon.ts` y `ui/cercoTareas.ts`. El filtro del tablón ya no se queda puesto cuando desaparecen sus botones. Guía: el tablón del cerco.

## [0.271.127] — 2026-12-24 · El tablón de encargos

Novedades:
- El tablón cambia por completo: en vez de misiones que salen solas, los que mandan cuelgan lo que hace falta de verdad y pagan a quien lo hace.
- Hay seis clases de encargo: traer material, llevar algo a otra ciudad, escoltar una caravana, echar a unos bandidos, guardar un sitio y atacar a un enemigo.
- Cada papel dice qué se pide, hasta cuándo, quién lo ha cogido, cuántos sitios quedan y qué se lleva cada uno.
- El que aceptas lo puedes llevar en pantalla y ver dónde es en el mapa. Al cumplirlo te avisa, y lo cobras en Misiones.
- Si tienes un cargo, el tablón te enseña lo que os falta y lo cuelgas con un toque, o lo escribes a tu gusto y eliges el sitio en el mapa.
- En el mapa grande, el estandarte «Encargos» marca dónde hace falta gente. Desde la carta de un sitio puedes pedir ayuda para él.
- El Gobernador puede añadir medallas y planos al encargo de otro cargo.
- Tu Facción tiene su propio tablón, que llevan el Rey y el Embajador.

- Contrato del motor 9e83024 (partida nueva): `TablonDeEncargos` en `Asentamiento` 113 y `Faccion` 40, y sus seis órdenes; fuera las misiones recurrentes (`aceptar_mision`, `elegir_tablon`). Nuevos `ui/tablonMapa.ts` y `estilos/tablon.css`; `ui/tablon.ts` y `ui/tablonLogica.ts`, rehechos. Guía: el tablón y cómo colgar un encargo.

## [0.271.126] — 2026-12-24 · Las ciudades grandes ya no bloquean la tarjeta

Novedades:
- Las ciudades grandes cargan antes, en la visita y en la batalla, y ya no pueden dejar bloqueada la tarjeta gráfica.

El suelo pintado (`borroso`, `ciudad3d/suelo.ts`, y la máscara de `difuminarSuelo`, `ciudad3d/vista.ts`): lo difuminado se pinta sin filtro en un lienzo aparte y pasa al suelo con un solo `drawImage` con `blur`. Con la tarjeta (Chrome con Skia Graphite), cada relleno con `blur` guardaba una capa hasta acabar el lienzo, y uno por calle pedía más de 11 GB al abrir la visita de una ciudad de nivel 5 (`pruebas/ciudad3d`, `ciudad.bin`); con el cambio, ~1 GB. Se ve igual (diferencia media por canal de 0,015 sobre 255 en el suelo de una plaza de nivel 5). Prueba: `pruebas/sueloBorroso.test.ts`.

## [0.271.125] — 2026-12-24 · Lo que te afecta, a la vista

Novedades:
- Junto al medallón de tu héroe sale un círculo por cada cosa que te afecta, con lo que le queda: si estás herido, si a tu tropa le faltan víveres y si llevas una medalla puesta.
- Al tocar un círculo se abre tu base y te explica qué te pasa y hasta cuándo.
- Las medallas del héroe ya no dan experiencia de golpe: con una puesta aprendes más en cada batalla durante dos horas, que solo corren mientras juegas.
- Tus medallas están en tu base, junto a tu héroe, para ponerte una con dos toques. Cuando se acaba, un aviso te dice cuántas te quedan.
- El informe de cada batalla dice cuánta experiencia ganas y cuánta te da la medalla.
- Si tu tropa pasa hambre, ves cuánto falta para que empiece a irse.

- Contrato del motor 3a1abde (partida nueva): `medalla_experiencia_pct`, `medalla_vence_en_ms` y el hecho `heroe.experiencia_de_batalla`. Nuevo `ui/efectosHeroe.ts`; fuera `ui/estados.ts`. Guía: lo que te afecta y las medallas.

## [0.271.124] — 2026-12-24 · La tierra tiene forma

Novedades:
- Las fronteras siguen el terreno: corren por el llano y se frenan en montes, bosques y ríos. Las que habéis visto se recuerdan aunque estéis lejos.
- El sitio de una aldea o de una atalaya se elige en el mapa. Una línea dorada marca dónde cabe, y al tocar un punto una carta dice si vale, por qué, y lo que daría.
- La tercera aldea va en la tierra que gana la ciudad con el nivel 2, la cuarta en la del nivel 3, y así.
- Las atalayas, los fuertes y las ciudadelas empujan la frontera, también dentro de la tierra de otra Facción. Antes de marcarlos ves a rayas la tierra que ganaríais.
- Al fundar ves la forma de la tierra con la que nacería la ciudad.
- Si otra Facción marca una avanzada que os quitaría tierra, os llega un aviso.
- Si nadie de una Facción entra en el juego en diez días, sus ciudades quedan abandonadas. El mapa las enseña apagadas y dice cuándo pierden un nivel o caen en ruinas.
- Un pueblo saqueado sigue trabajando, pero durante 12 horas no vigila ni sujeta la frontera. Su carta dice cuánto le queda.

- Contrato del motor 3a1abde (partida nueva): `base_por_nivel`, `abandonada_desde_ms`, `pierde_nivel_en_ms`, `sin_sujetar_hasta_ms` y la zona de las plazas conocidas; petición `pedir_frontera` y respuesta `frontera_prevista`; hecho `zona.avanzada_rival`. Nuevos `mapa/sitio.ts` y `ui/elegirSitio.ts`; fuera `mundo/zonasRecordadas.ts`. Guía: dónde va cada aldea y la frontera, con tres capturas.

## [0.271.123] — 2026-12-24 · Cinco decisiones

Novedades:
- Las políticas desaparecen. En su lugar, cada ciudad toma una decisión por nivel, para siempre: cómo se construye, de qué vive, cómo se defiende, cómo viaja y cómo comercia. La elige su Gobernador, y antes de elegir ve lo que gana y lo que paga.
- Si arrasan tu ciudad, ves qué edificios han quedado rotos y en qué orden se levantan. Lo hacen solos, a mitad de precio y de tiempo; tú puedes cambiar los turnos o dejar alguno sin rehacer.
- La muralla caída también se levanta sola, a mitad de precio.
- Una ciudad arrasada baja de nivel: el medallón, la ventana de subir y Gobierno te dicen qué perdió y qué pide para volver.
- Quien pasa cinco días sin entrar en el juego pierde sus cargos. Su silla avisa antes de que ocurra, y los avisos cuentan quién la pierde y quién la gana.
- Una ciudad en manos de los rebeldes te dice cuándo caerá en ruinas.
- Al cercar una ciudad, o al mirarla de cerca, ves las decisiones que ha tomado.

- Contrato del motor 3a1abde (partida nueva): `decisiones`, `decisiones_elegibles`, `relevos`, `ruina_en_ms`, `via_rapida`, `Edificio.arrasado`, `Recinto.arrasado` y `EstadoTecnologia.ciudades_activas` por Era. Orden nueva `elegirDecision`; fuera `activarPolitica` y los tablones de misiones recurrentes, cuya interfaz se queda sin datos hasta los encargos. Nuevos `decisiones.ts`, `panelDecisiones.ts`, `arrasada.ts` y `panelRehacer.ts`. Guía: decisiones, rehacer lo arrasado y relevo de cargos, con cuatro capturas.

## [0.271.122] — 2026-12-24 · Hasta los cimientos

Novedades:
- Al tomar una ciudad ya no se saquea: podéis arrasarla. Os lleváis parte de su oro y ella sigue siendo suya, pero baja de nivel, sin muralla y con edificios rotos. Una de nivel 1 desaparece para siempre.
- A una ciudad arrasada no la asalta nadie en siete días. El mapa la enseña ardiendo y te dice hasta cuándo.
- Si os quitan una ciudad tenéis siete días para reconquistarla con ventaja: cercarla cuesta la mitad, vais los primeros en el turno y no os piden prestigio.
- Esperar turno ante una ciudad suma un 25 % más de peso cada día, sin tope.
- Podéis atacar a una columna de otra Facción que vaya sin caravanas sin empezar una guerra. Cuesta 2 de reputación, y su carta lo dice antes.
- Al acabar un cerco, los dos bandos ven cómo ha quedado la ciudad: su nivel, la gente que se ha ido y el oro que se han llevado.
- Arreglado: en el móvil tumbado, el reloj de una petición tapaba el botón de cerrar de las ventanas del mundo.

- Contrato del motor 0dd5ad5 (partida nueva): `arrasada_hasta_ms` y `reconquista` de la ciudad, `Cerco.reconquista`, los finales 1 a 3 y el motivo 8 de `cerco.acabado`. Dibujos nuevos `arrasada1` a `arrasada3`. Guía: el cerco, con dos capturas rehechas y una nueva.

## [0.271.121] — 2026-12-24 · Llamad a la puerta

Novedades:
- Quien entra en una Facción empieza de Recluta: vive y pelea como los demás, pero aún no saca del almacén, no lleva caravanas, no tiene cargos, no funda y no empieza guerras. Lo ascienden el Rey, el Embajador o el Gobernador de su ciudad.
- El Rey elige cómo se entra: puerta abierta, con permiso o cerrada. Y escribe a quién buscáis, para que lo lea quien busca Facción.
- Al buscar Facción ves la puerta de cada una y a quién busca. En las abiertas entras al momento.
- También el Embajador y los Gobernadores dejan pasar a quien pide entrar, y ven su clase y su nivel.
- El Rey puede echar a cualquiera; el Embajador y los Gobernadores, a los Reclutas.
- Si el Rey lleva muchos días sin entrar, su silla avisa de a qué hora pasa el trono a otro.
- El juego te avisa cuando entras en una Facción, cuando te dicen que no, cuando te ascienden y cuando te echan.
- Lo que el mundo ha de hacer para descubrir cada saber depende ahora de cuántas ciudades haya, y la ventana de Saber lo explica.
- Arreglado: al dejar tu Facción, o si te echaban, seguías viéndola hasta volver a entrar en el juego.

- Contrato del motor ef8f7d8 (partida nueva; no se fusiona hasta que lo haga esa rama): `Faccion.solicitudes`, `puerta`, `busca`, `relevo_rey_en_ms`, el rango de cada miembro y `EstadoTecnologia.ciudades_activas`. Órdenes nuevas: `fijarPuertaDeFaccion`, `fijarBuscaDeFaccion`, `ascenderRecluta` y `expulsarDeFaccion`. Nuevo `faccionPuerta.ts`. `proyectar` ya no toma la Facción de la bienvenida cuando el héroe no tiene ninguna.

## [0.271.120] — 2026-12-24 · Una cosa por otra

Novedades:
- En el mercado de otra ciudad ya no hace falta oro: puedes pagar lo que venden con lo que ellos compran. Eliges con qué pagas y ves cuánto das y cuánto te llevas.
- Al comprar algo para tu ciudad puedes pedirlo «A cambio»: no aparta oro, y quien lo traiga se lleva algo de lo que vendéis.
- Tú eliges cuánto tiempo está en pie lo que vendes o pides: 1, 3 o 7 días.
- Las rutas hacen lo mismo solas: lo que la caravana vende en una ciudad paga lo que compra allí, y el oro solo pone lo que falte.
- El primer trato del día con otra Facción da reputación a las dos, y el mercado te avisa antes de cerrarlo.
- Se van los trueques: todo eso se hace ahora con los contratos del mercado.

- Contrato 0.86.0 (motor d9aa824, partida nueva; no se fusiona hasta que lo haga esa rama). Fuera `mercadoTrueques.ts`, los trueques de `caravanasAdjuntas.ts` y la palanca «Reservada». Nuevos `tratoACambio` (`mercadoLogica.ts`, espejo de `servir_a_cambio`) y `CRUCE` (`mercadoComun.ts`); `mercadoMostrador.ts` manda `comerciarACambio`, y `mercadoPuestos.ts`, `aCambio` y `duracionMs`. `oroDelCircuito` empareja en cada parada ajena lo que se deja con lo que se recoge antes de mover oro. La guía (`public/wiki/mercado.html`), al día, con sus capturas.
## [0.271.119] — 2026-12-24 · La guía, de nuevo

Novedades:
- La Guía del jugador es nueva de arriba abajo: textos cortos, dibujos y capturas del juego de hoy.
- Empieza por un camino de cinco pasos, de crear tu cuenta a fundar tu primera plaza.
- Cuatro páginas que faltaban: Orden y comida, El cerco, Batallas, y Compañía y chat.
- Se lee bien en el móvil.
- Al preguntarte si te mudas a la plaza nueva, el aviso ya dice lo que de verdad esperas para volver a cambiar de casa: 2 horas, no 3 días.

- `public/wiki/`: 27 páginas con el aspecto de la interfaz nueva; la lista de páginas está en `wiki.js`. Los dibujos salen de los del juego con `scripts/dibujos-wiki.mjs`. `pruebas/guia.test.ts` vigila enlaces, imágenes y la lista. Detalle en `docs/Diseno_Interfaz.md`.

## [0.271.118] — 2026-12-24 · Cargas dibujadas

Novedades:
- Las pantallas de carga estrenan diecinueve escenas dibujadas, una para cada consejo: la muralla con sus puertas, la caravana con escolta, el campamento de noche, la taberna…
- Con el móvil tumbado, el título y el consejo ya no tapan el dibujo.

- `public/carga/`: una imagen WebP por consejo, con su mismo id, en lugar de las nueve fotos que solo usaba la carga. Las tres del fondo de la entrada se quedan. Cómo se dibujan: `docs/Pantallas_De_Carga.md`.

## [0.271.117] — 2026-12-24 · Las tierras, también en las rutas

Novedades:
- El mapa de las rutas y el de la taberna enseñan las tierras de cada Facción, con el suelo más claro para que resalten las ciudades y los caminos.
- Un botón nuevo del mapa las enciende y las apaga, y se acuerda de cómo lo dejaste.

- `mapaDeRutas.ts`: `pintarTierras` sobre un velo claro, y los caminos posibles con borde. El botón (`data-tierras`) guarda su estado en `localStorage` (`bronzeage.rutas.tierras`); apagado, el mapa es el de antes. Territorio no cambia.

## [0.271.116] — 2026-12-24 · La cara de los tuyos

Novedades:
- Los héroes de tu grupo y de tu Facción salen siempre con su clase, aunque no los tengas a la vista. Antes se veían en sombra.
- La ficha de un amigo que está en el mundo también enseña su clase.

- Contrato 0.84.0 (`MiembroGrupo.clase`, `MiembroFaccion.clase` y `FichaDeHeroe.clase`). `proyeccion.clasesDeCompaneros` junta las del grupo y la Facción, y `persona` (`ui/ventanaPlaza.ts`) las usa cuando el héroe no se ve. Con un motor anterior siguen en sombra. Tocar a un amigo pide siempre su ficha: al deshacerse el grupo se quedaba sin nivel ni Facción.

## [0.271.115] — 2026-12-24 · El mapa grande

Novedades:
- El mapa es nuevo: un mundo dibujado, con sus montes, bosques y ríos, donde cada ciudad, ejército, caravana o campamento es una miniatura del color de su Facción.
- Lo que pasa se ve en el sitio: el fuego de un levantamiento, el cuenco vacío del hambre, el asedio o el Aeda que está en la plaza.
- A la izquierda enciendes y apagas lo que quieres ver, y abajo tienes vistas ya hechas: Guerra, Comercio, Plazas y Limpio.
- A la derecha, las noticias, tus plazas y los ejércitos de tu Facción. Tocas uno y el mapa te lleva hasta él.
- Al tocar algo en el mapa sale su ficha con lo que puedes hacer, y puedes marchar hacia allí sin salir del mapa.
- Si tienes un cargo, ves las rutas de la Facción, dónde corren peligro y el orden de cada plaza, y puedes mandar volver a las caravanas de tu plaza.
- El minimapa es nuevo: las ciudades de tu Facción que quedan lejos salen en su borde.
- Al elegir el sitio de una aldea ves de entrada toda la tierra donde cabe.
- El mapa de las rutas, el de la taberna y el de Territorio tienen el mismo suelo dibujado.

Cliente: el mapa lo pinta `src/mapa/` y sus paneles son de `ui/mapaGrande.ts` (`estilos/mapa.css`). Las capas del mapa van aparte de las del mundo (`bronzeage.mapa.capas`). Fuera, el pintor anterior: marcas, capas temáticas y rótulos de `render.ts`, `iconosMapa`, `sigilo/lienzo`, `minimapaMundo` y el botón de capas. El suelo de las rutas, la taberna y Territorio sale de `pintarFondo`; con eso se van `pintarTerreno`, su niebla y el evaluador de ruido de `src/terreno/`, que solo servía para mapas sin artefacto. Mismo motor.

## [0.271.114] — 2026-12-24 · Arreglos pequeños

Novedades:
- La ventana de la muralla y la del mantenimiento cuentan bien los tramos en pie: antes daban uno de más, y un anillo salía cerrado cuando aún le faltaba el último.
- Al elegir dónde naces, el mapa se acerca y se aleja con dos dedos.
- Si el servidor entra en mantenimiento durante una batalla, ahora ves el aviso.

Cliente: `Recinto.avance` son las celdas levantadas (así lo manda el motor), no la última. `#servidor-reiniciando` se ve también con la batalla abierta. `nacerMapa` lleva los dedos como `mapaDeRutas`. El blasón de un pueblo sin nombre propio no repite su tipo, y salen los emojis de `textoPausados` y del hecho `sequito.repuesto`. Mismo motor.

## [0.271.113] — 2026-12-24 · Pueblos y avanzadas por dentro

Novedades:
- Los pueblos, las aldeas y las avanzadas por dentro tienen la misma cara que tu ciudad: su blasón, su barra con lo que guardan y su repisa con ventanas.
- En la ventana del lugar ves sus niveles, lo que rinde, lo que falta para subirlo o repararlo y quién está dentro contigo.
- La guarnición y el almacén son iguales por dentro que a la puerta: tocas una tropa para dejarla o recogerla, y tocas algo en tu carro para dejarlo.
- Toca el almacén o el barracón de un pueblo para abrir su ventana.
- En un fuerte o una ciudadela ves tus víveres arriba y los llenas con su trigo de un toque.
- Al mirar de cerca a un héroe de otra Facción ves su tropa, con cuántos hombres le quedan a cada una, y lo que lleva puesto, pieza a pieza.

Cliente: campamento, pueblo y avanzada comparten pantalla (`montarInterior` en `main.ts`, clases `.interior-…`); las ventanas de los dos últimos están en `ui/{lugarDeFuera,guarnicionDeFuera}`, con su lista en `losasPlaza.ts`, y reutilizan las fichas de Territorio, `panelGuarnicion` y `panelAlmacen`. `ventanaHeroeAjeno`, rehecha con las piezas comunes; con ella la ventana de la puerta tiene una sola forma. Sin uso, y fuera: `hudInterior`, `eleccion`, `iconosEdificio`, `liderazgo`, `menuJugadorMovil`, `hudBronce.css`, `ventanaNivel.css` y lo que quedaba del estilo anterior en `style.css`. Queda con el estilo anterior el mapa grande.

## [0.271.112] — 2026-12-24 · La entrada

Novedades:
- El juego se abre ante la puerta de una ciudad. Entras o creas tu cuenta en la misma tablilla, y lo que esté mal se dice junto a su campo, sin borrarte nada.
- Cada partida es un nicho con tu héroe dentro. Si aún no tienes, ves su sombra y el botón te lleva a crearlo.
- Crear tu héroe va en dos pasos: primero quién eres, con las clases de pie en un friso, su arma, su tropa y tu nombre; y después dónde naces, sobre el mapa.
- Al elegir dónde naces ves qué minerales y animales tiene cerca cada campamento, qué tropas se contratan en él y qué campamento le queda al lado. Puedes poner dos frente a frente.
- La pantalla de carga enseña el mundo de ahora, con tu héroe andando hacia el sitio al que vas, y sus consejos están al día.
- En el móvil ya no hay que girarlo: todo el juego se juega también de pie.

Cliente: pantallas nuevas en `ui/{pantallaAcceso,pantallaPartidas,novedades}` y `ui/nacer{,Quien,Donde,Mapa}` (clases `ent-…`, en `estilos/entrada.css` y `nacer.css`), que sustituyen a `eleccionCampamento` y al selector de clase; `PartidaListada.heroe` trae la clase. `abrirCarga` recibe la clase y el color de tu héroe, y hay vista de carga `avanzada`. Los avisos que tapan el juego son una estela (`ponerEstela`). Sale `pide-horizontal` y lo que quedó sin uso en `style.css`. Las imágenes `mesa-*` de la carga pasan a ser `mundo-*`, del mundo en 3D, y siete consejos dejan de decir reglas o botones que ya no existen. Las versiones sin `Novedades:` se saltan en la pantalla de acceso. Mismo motor.

## [0.271.111] — 2026-12-24 · La batalla

Novedades:
- La batalla tiene la misma cara que el resto del juego. Tus tropas son cartas con su figura, juntas por su dueño, y debajo están las acciones que puedes hacer con las que eliges.
- El color dice de quién es cada tropa: lo tuyo en amarillo, tus mercenarios en verde, los aliados en azul y el enemigo en rojo. Toca el nombre de un dueño para elegir todas las suyas.
- Al entrar ves a los tuyos frente al enemigo, que va en sombra: no sabes qué trae hasta que empieza.
- Arriba están los dos bandos con lo que les queda y, bajo el reloj, lo que se disputa: suministros, banderas o carros, con lo que lleva tomado cada uno.
- La tablilla de la tropa elegida enseña sus hombres, su moral, su munición y su escudo, y dentro lleva su ficha de combate.
- Con Tab ves los dos bandos frente a frente, héroe por héroe, con el mapa en medio.
- Al acabar ves cómo ha ido, lo que le queda a cada tropa tuya y a cuántos ha abatido cada bando.
- La batalla se juega también en el móvil, con el dedo: toca una tropa para elegirla y toca el suelo o al enemigo para mandarla. Un dedo mueve la cámara y dos la giran y la acercan.
- Pedir la rendición en una caravana ahora pregunta antes.

Cliente: el HTML de la batalla se rehace entero en `batalla/{hud,tab,entrar,final,panelTeclas}` (clases `bt-…`, `bc-…`, `bd-…`, `bn-…`, `bf-…`, `bk-…` y `be-…`), con 24 dibujos nuevos; el toque del dedo, en `batalla/tacto`. El minimapa es redondo y pinta el campo que ve la cámara. `abrirCarga` admite una escena en el sitio de la imagen. La tabla de daño de Reclutar y la de la batalla son la misma (`cifrasDeCombate`); sale `htmlFichaCombate`. Los avisos de batalla, los rótulos de las tropas y el servidor de batallas no cambian. El mismo motor, sin partida nueva.

## [0.271.110] — 2026-12-24 · Misiones, avisos, compañía y chat

Novedades:
- Las misiones son contratos en un tablón: las cumplidas van delante, con su premio dibujado, y se cobran con Recoger. Las de tu plaza y las de tu Facción están en la misma ventana.
- Las misiones que sigues salen en un rollo junto a los estandartes. Eliges hasta tres, y ahora también las que coges del tablón.
- Lo que corre prisa sale arriba con su reloj y sus botones: tu batalla empieza, un ejército convoca, alguien te persigue o te invitan a un grupo. Lo contestas ahí mismo.
- El informe de una batalla enseña los dos bandos frente a frente: el tuyo en azul a la izquierda y el enemigo en rojo a la derecha, con lo que queda de cada uno y lo que ganaste o perdiste.
- Los avisos están ordenados por clases y por días, y la Crónica del mundo está en la misma ventana.
- Compañía enseña a tu grupo de pie, con los mercenarios de cada uno. Toca a alguien para susurrarle, invitarlo, darle el mando o pedirle amistad.
- El chat tiene los canales en una columna, cada uno con su color. Al tocar un nombre ves quién es y qué puedes hacer con él.
- Todo esto vale también en el móvil de pie.

Cliente: las misiones van en `ventanaMisiones`, `misionesPiezas` y `misionesEnPantalla` (clases `ms-…`), y el tablón de la plaza y el de la Facción comparten `tablon` y `tablonLogica`. Los avisos, en `ventanaAvisos`, `parteCombate` y `cronica` (`av-…`, `cr-…`); lo que tiene reloj, en `prisa`, con una lista única (`placasDe`) que sustituye a `preguntasPendientes`, al cartel de la batalla y a los avisos sociales. Compañía y la tira del grupo, en `compania` (`cp-…`), y el chat, en `chat` (`ch-…`). Salen la ventana Información, `plegable`, `detallesPlaza.css` y unas 290 reglas de `style.css` que ya no usaba nadie. El mismo motor, sin partida nueva.

## [0.271.109] — 2026-12-24 · Los cursores del juego

Novedades:
- El ratón ya no es la flecha de siempre. Normalmente es una punta de lanza, y una mano sobre lo que se puede pulsar.
- En el mundo y en la batalla te dice qué pasará al hacer clic: el estandarte del color de tu Facción si vas a marchar, la espada si vas a atacar y el arco si tus tiradores tienen al enemigo a tiro.
- Al mover el mapa salen cuatro puntas de lanza; al elegir un sitio, una mira de bronce; si algo no se puede, una lanza rota; y si hay que esperar un momento, un reloj de agua.

Cliente: los nueve dibujos están en `dibujos/cursores.css` (`--cursor-…`), que sale de la maqueta como `dibujos.svg`; `dibujos/estandarte.ts` pone el color de la Facción. En el mundo lo eligen `mundo3d/vista` (`pasar`) y `mundo3d/entrada`, y en la batalla `batalla/vista`, donde sobran `CURSOR_ESPADA` y `CURSOR_ARCO`. `pruebas/cursores.test.ts` no deja pedir un cursor del sistema. Salen las reglas sin uso `.pendiente` y `.mapa-fundacion-activo`. El mismo motor, sin partida nueva.

## [0.271.108] — 2026-12-23 · Taberna, Aedas, mercenarios y Salir al mundo

Novedades:
- La taberna es nueva: hablas con el halconero, el espía, el mercader o el minero en su mesa. Las Miradas y los informes se piden tocando el sitio en el mapa, y ves lo que cuesta antes de pagar.
- Los informes de una ciudad enemiga ya se pueden leer: su plano, sus murallas, quién está dentro y su guarnición. Antes se pagaban y no llegaban.
- Los mercenarios que se ofrecen están alrededor de su hoguera. Al tocar uno ves su equipo, su tropa y su fama, y eliges con qué pagas y por cuántos días. En A sueldo ves dónde está cada uno y qué le puedes mandar.
- Salir al mundo enseña tu columna formada ante la puerta, y cambia según eliges tropa, carga, caravanas y mercenarios. Arriba ves tu Liderazgo, cuántos sois y a qué paso iréis.
- Desde Salir al mundo decides quién se puede unir a ti, y te unes a un ejército que se prepara o que espera a la puerta.
- El campamento de mercenarios tiene la misma pantalla que las ciudades. Si estás de paso, su mercado te vende de todo menos trigo; antes solo te enseñaba el trigo.
- Los Aedas están de pie en la sala: toca a uno para oír lo que vende o encargarle una épica.
- Todo esto vale también en el móvil de pie.

Cliente: clases `st-…` en `estilos/sitios.css`. La taberna son `tabernaLocal`, `tabernaMapa` y `tabernaSabeis` (reglas en `tabernaLogica`; el plano de un informe, en `informePlaza`, también para Tu base › Hazañas); los mercenarios, `mercenariosHoguera` y `mercenariosSueldo`; el campamento, `campamento`, `campamentoMercado` y `campamentoFondo`; y la salida, `ventanaSalida` con `salida{Logica,Formacion,Tropa,Carga,Gente}`. `mapaDeRutas` sirve también a la taberna. `motor/proyeccion` ya pasa `informesPlaza`, que iba siempre vacío. Al partir en ejército desde una plaza, las caravanas y su carga van en `partirConvocatoria`. Salen `convocatoria`, `salidaComoEjercito`, `caravanasDeSalida`, `panelIntel`, `tabernaRegion` y `rumores`, con su CSS. El mismo motor, sin partida nueva.

## [0.271.107] — 2026-12-23 · La Facción, como un reino

Novedades:
- La ventana de tu Facción es nueva y vale también en el móvil de pie. Al abrirla ves la sala del trono, con el Rey y el Embajador, y debajo lo que pide tu atención: tócalo y te lleva a su sitio.
- En Ciudades se ve cada una con su Gobernador, su orden y su gente. El Rey puede nombrar Gobernador de cualquiera sin ir hasta ella, y elegir la hora a la que os pueden asaltar.
- En Gente están quienes piden entrar, los ejércitos que hay fuera y todos los ciudadanos, con los que más han hecho por la Facción delante.
- En Diplomacia, tus tratos rodean tu escudo y se ve de un vistazo quién es aliado, vasallo, enemigo o comercia contigo. Con muchos a la vez se juntan por clases, y las guerras, por bandos.
- Antes de romper una alianza, declarar una guerra o rebelarte, te dice a quién arrastra y cuánta reputación cuesta.
- En Saber, cada saber es un medallón que se va llenando con lo que hace todo el mundo. Al tocarlo te dice lo que falta, lo que abre y lo que cuesta.
- El Tablón junta las misiones de hoy y de la semana y las hazañas del reino, y desde ahí sigues una en pantalla.
- Si no tienes Facción, puedes pedir entrar en varias a la vez, y crear la tuya con su escudo pieza a pieza.

Cliente: `ui/faccion.ts` es la ventana, con una pestaña por fichero (`faccionReino`, `faccionCiudades`, `faccionGente`, `faccionDiplomacia`, `faccionSaber`, `faccionTablon`) y `faccionNueva` para quien no tiene ninguna; lo común, en `faccionComun`, y las reglas sin pantalla, en `faccionLogica`. Estilos en `estilos/faccion.css`. Salen `pestanaFaccion`, `panelDiplomacia`, `panelAnexion`, `panelFusion`, `panelAdmision`, `panelCargos`, `panelTecnologia`, `arbolTablero` y `participacion`, con su CSS. `svgSigilo` tiene la opción `canto` (bronce y contorno oscuro). El mismo motor, sin partida nueva.

## [0.271.106] — 2026-12-23 · El Mercado, los trueques y las rutas sobre el mapa

Novedades:
- El Mercado es nuevo y vale también en el móvil de pie. Tus ventas y tus compras son contratos colgados en dos puestos: toca uno para ver lo servido, lo que queda y lo que ha dejado la comisión.
- Las rutas se trazan sobre el mapa: tocas la ciudad en vez de buscarla en una lista, y en cada parada pones lo que la caravana deja y lo que recoge. Si una ciudad no vale, te dice por qué.
- En una ruta sin parar, cada parada cuenta lo que quedó a bordo de la vuelta anterior: lo que recoges en la tercera se puede dejar en la primera.
- Antes de salir se ve lo que tarda la vuelta y, en las ciudades de fuera, el oro que se paga y el que se cobra.
- Mandar una caravana a otra ciudad se hace también tocando el mapa.
- La flota se ve con sus carros, sus animales, su carga y su guardia. Al tocar una caravana la llevas al taller, la cargas, le pones escolta o la llamas a casa.
- La comisión se ve en cada trato, antes de cerrarlo. Al comprar o vender en otra plaza ves lo que pagas o cobras de verdad.
- Un trueque es un pacto entre dos ciudades: se ve lo que da cada una y cómo va la entrega. Si tienes muchos a la vez, primero salen los que esperan tu respuesta.
- A la puerta de otra ciudad se abre este mismo Mercado, con lo que allí puedes hacer.
- Con el dedo, los letreros que explican una cifra o un sello se quedan abiertos hasta que tocas en otro sitio.
- En los mapas, los caminos se ven como caminos de tierra, y en el de Territorio ya no salen mezclados los iconos antiguos.
- Corregido: el tiempo de marcha que decía la pantalla para caravanas y ejércitos no era el de verdad, porque no contaba bien el terreno ni los caminos ya hechos.
- Corregido: al prestar equipo a un mercenario se ofrecían piezas que no podía llevar.

Cliente: el Mercado entra en `ui/losasPlaza.ts` con una parte por fichero: `mercadoPuestos` (tus contratos), `mercadoMostrador` (comerciar donde no vives), `mercadoTrueques`, `mercadoFlota`, `mercadoRutas` y `mercadoRegion`, con lo común en `mercadoComun` y las reglas sin pantalla en `mercadoLogica`, `flotaLogica` y `rutasLogica`. `mapaDeRutas` pone el mapa detrás de la ventana (`Pintado.mapa`) y `regla` es la barra de elegir cantidad. `pintarTerreno` tiene la capa `soloSuelo` (terreno, ríos, caminos y niebla), que usan ese mapa y el de Territorio. `accionesPuerta.ts` abre una losa de la plaza a la puerta. Una orden trae ya `comisionPropia` y `comisionAjena`. `mundo/tiempoDeMarcha.ts`: el coste de cada tramo lleva su largo y los que ya son camino, su factor. `medirRitmoDeMundo` da un ritmo entero. Estilos en `estilos/comercio.css`. Fuera `panelMercado`, `encargoCaravana`, `panelTrueques`, `mercadoDePlaza` y sus reglas de `style.css`. `docs/Diseno_Interfaz.md`, `docs/COMANDOS.md` y `docs/Panel_Asentamiento.md`, al día. Mismo motor (`c72ce4b`), sin partida nueva.

## [0.271.104] — 2026-12-23 · Los merodeadores, el campamento de bandidos de nivel 1

Novedades:
- El campamento de bandidos de nivel 1 tiene su propio mapa: un camino, dos rocas grandes, bosque, tiendas, una hoguera y un carro volcado.
- Los bandidos esperan en tres grupos y no se mueven hasta que te ven o les cae un hombre. Los leñadores solo pelean si te acercas a su puesto.
- Junto al carro volcado hay un suministro sin dueño: quédate a su lado y será tuyo.
- La primera vez te van dando cuatro consejos para aprender a atacar, a curar a tus heridos, a coger al enemigo por la espalda y a hacerle huir.
- Tus escuadras ya no se quedan paradas delante del enemigo sin pelear, y los que huyen rodean las rocas en vez de quedarse contra ellas.

Cliente y servidor de batallas: el plano en `src/batalla/campo/bandidos-1.json` y `bandidos.ts` (girado al eje de llegada; se aplana debajo, rocas de relieve que no se pisan, caminos pintados en curva, bosques propios; si el recorte trae agua honda o acantilado dentro, el campo llano de las aldeas). Se engancha por `trazadoDelTicket` con `Trazado.bandidos`. Los grupos, con `Bloque.vigia` (`vigilar` en `ia.ts`): de frente ±70° a su alcance y por detrás al de espalda; los leñadores guardan 14 m de su puesto. Siempre los mismos 20, sin rehacerse; huyen a (190,−84) del plano. Un suministro de nadie y sin banderas. Consejos en `consejos.ts`, guardados por héroe en `localStorage`. Mesa `?tipo=bandidos-1` (`&consejos=1` los olvida). Luego: los hombres cierran filas contra su blanco a 1 m aunque ninguno lo alcance (`tocaSuBlanco`); el que huye guarda su punto de salida (`salida`) y sus hombres corren hacia el siguiente punto de su ruta; los vigías reaccionan en la decisión siguiente y los leñadores ven 6 m por la espalda; las levas de los grupos, en reposo (`formacionesDe`). `modelos-tanda2`, en `SIN_TIRO` de `batallaIaFin`. El nivel 2 y el saqueo de caravana, igual. Pruebas en `pruebas/batallaBandidos.test.ts`.

## [0.271.103] — 2026-12-23 · Las tropas con la cara de sus cartas

Novedades:
- En la batalla, cada tropa se ve como en su carta: con su casco, su escudo, su ropa y su arma, y un contorno oscuro.
- Andan moviendo las piernas, tiran tajos y estocadas; en el muro de escudos cada uno cubre al de su izquierda.
- Los honderos hacen girar la honda, los de jabalina gastan el haz de la espalda y los arqueros tensan el arco hasta la cara.
- Los caballos tienen crin, cola y su manta o su barda, y el carro de guerra lleva dos caballos, ruedas que giran y su arquero.
- Todas llevan una sombra bajo los pies, para que no parezcan flotar.
- El color de tu bando se ve también por la espalda y de lejos: en la cresta, la túnica, la capa, el borde del escudo o la manta del caballo.

Cliente: `batalla/figurasDibujo.ts`, nuevo: cada figura en pocas piezas (cuerpo, brazo del arma con su arma, brazo del escudo con su escudo y las piernas), cada una una sola geometría con color por vértice, un material para todas y el contorno dentro de la misma geometría (la copia del revés); y una pieza entera y más simple para verlas de lejos (desde 120, 100 o 70 m según la calidad). `figuraDeTropa` y `ponerPostura` siguen siendo la entrada; `ponerPostura` lleva `lejos`. El arma va en la derecha (−x) y el escudo en la izquierda (+x), y en el muro el escudo se corre a +x. `vista.ts`: la sombra (una malla instanciada) y el cambio de lejos por escuadra con margen. Mesas `?tipo=modelos` (las cuatro en los dos bandos) y `?tipo=modelos-muchas` (15 escuadras por bando). Fuera de `figurasTropa.ts` lo que dejan sin uso estas cuatro. Las otras 33, igual. Luego, `figurasDibujo.ts` se parte: las piezas comunes en `figurasComun.ts` y las tropas por familias (`figurasInfanteria.ts`, `figurasTiradores.ts`, `figurasMontadas.ts`), cada una `{ tipo, piezas, lanza?, postura? }`; la de lejos, sin tapas, codos, rodillas ni ojos (todas bajo 700 triángulos a pie). Tanda 1: las 12 de infantería de choque, con la milicia de rodillas (pieza `rodilla`) y la sarisa en su pieza (`arma`, con el erizo y el cuadro de antes); `pruebas/batallaModelos.test.ts` recorre todas las de dibujo. Mesas `?tipo=modelos-tanda1`, `-tanda2` y `-tanda3`. Sin el estado global de la de lejos: lo dice el número de lados (`lejos(n)`, 4 o menos), así que de cerca los tubos de 4 lados van sin tapas. Bronce oscuro `BRD`; `tabla` en cuadros de dos tonos (`mimbre`); el casco tracio, mayor y con cubrenuca. Tanda 3: las 7 caballerías y `carros_guerra` en `figurasMontadas.ts` (el carro: `monta`, `ruedas`, `arco` y ocho patas); su sombra en `vista.ts`. `funda` pinta el borde (la mitad de abajo de la caída y la tira de atrás) del dueño; `capucha` en las piezas comunes; los compañeros, con `montada`, `hombre` y `vuela` como las demás. Tanda 2: las 13 levas y tiradores en `figurasTiradores.ts`, con sus posturas (honda, jabalina con haz y arco); pruebas de la honda, la jabalina, el arco (también a caballo y en el carro) y las ruedas del carro. Rojos fijos de las levas y los tiradores, a teja (`TEJA`); el haz de repuesto, fuera de la de lejos. Fuera de `figurasTropa.ts` las figuras viejas (piezas, caballería y carro de antes): ya todas son de dibujo.

## [0.271.102] — 2026-12-23 · Tu base, Reclutar y la Armería, de barro y bronce

Novedades:
- Tu base es nueva y vale también en el móvil de pie: tu héroe, su equipo, tus tropas, tu Séquito, tus bienes y tus hazañas. Se abre tocando tu yelmo, el estandarte «Base» o con la tecla B.
- El equipo va alrededor de tu figura. El color de cada pieza dice su tier, y al tocar una se ve lo que ganas o pierdes frente a la que llevas.
- Tus grupos de tropa son estandartes. Al tocar una tropa eliges cómo forma, cuándo pelea y si guarda tu base, y la repones.
- De cada mercenario de tu Séquito se ve cuánto le queda contigo, lo que le mandas, su equipo y sus tropas, cada cosa en su pestaña.
- En Hazañas quedan tus combates, con las bajas y el botín, y lo que sabes por dentro de otras plazas.
- Reclutar enseña un patio por edificio con las tropas que puedes tener. La ficha de cada una dice lo que cuesta, cómo pelea, de dónde sale su equipo y a qué tropas lleva.
- La Armería tiene su puesto para comprar y vender, que marca lo que mejora lo tuyo, y una forja donde se ve trabajar la pieza y la calidad con la que sale.
- El campamento de mercenarios usa las mismas ventanas de tropa y de Armería.
- La Crónica, los ajustes y «Cerrar sesión» están ahora en Tu base, al pie del héroe.
- Corregido: cambiar el orden en que pelean tus tropas no se veía en la lista.

Cliente: `ui/basePersonal.ts` es la ventana y la lista de pestañas; cada una en su fichero: `panelHeroe`, `baseEquipo`, `baseTropas`, `sequito`, `baseBienes` y `baseHazanas`, con lo común en `baseComun` y los objetos en `casillaObjeto`. Reclutar en `reclutar.ts` y `fichaTropa.ts`; la Armería en `armeriaTienda.ts` y `armeriaForja.ts`, con las reglas en `armeria.ts`. Estilos en `estilos/base.css` y `estilos/reclutar.css`. El motor manda las escuadras sin ordenar: `motor/proyeccion.ts` las pone por `escuadronesIds`. Fuera el menú de esquina, el árbol de reclutamiento (queda su grafo, `grafoTropas.ts`), `detallesSequito.css`, `detallesForja.css` y unas 400 reglas de `style.css`. `docs/Diseno_Interfaz.md`, `docs/COMANDOS.md` y `docs/Panel_Asentamiento.md`, al día.

## [0.271.101] — 2026-12-23 · Las ventanas de la plaza, de barro y bronce

Novedades:
- Las ventanas de la plaza son nuevas y valen también en el móvil de pie: Construir, Gobierno, Defensa, Territorio, La ciudad, Almacén, La comida, Mantenimiento y El Orden.
- Al tocar un edificio sale su carta: lo que hace ahora, lo que gana con el nivel siguiente y qué le falta.
- En Gobierno, los cargos son sillas: toca una y elige quién se sienta.
- Territorio enseña el terreno de verdad alrededor de la plaza, con tus pueblos, avanzadas, obras y yacimientos. Toca uno para ver cómo va o qué puedes mandar.
- En El Orden, lo que suma y lo que resta tiran de una soga. Toca una línea para ir a la ventana donde se arregla.
- Se pueden comprar cabezas de ganado para una aldea con el rebaño pequeño, y sofocar un levantamiento sin esperar a que empiece.
- Subir la plaza de nivel y celebrar una fiesta piden confirmación, porque gastan mucho de una vez.
- En una plaza tomada por los rebeldes, las ventanas lo dicen y ya no ofrecen lo que no se puede hacer.
- Corregidos dos avisos: el de cambio de raciones, que podía nombrar otra ración, y el del levantamiento, que decía que se paraba subiendo el Orden.

Cliente: `ui/losasPlaza.ts` reúne las ventanas y sus partes; lo común, en `ui/ventanaPlaza.ts` y `estilos/ventanas.css`. Cada una en su fichero: `panelObras`, `panelGobierno`, `panelMuralla`, `panelGuarnicion`, `panelPuerta`, `panelTerritorio` y `fichaTerritorio`, `panelCentro`, `panelGente`, `panelFundacionDePlaza`, `panelAlmacen`, `panelComida`, `panelMantenimiento` y `panelOrden`; la carta de un edificio en `cartaEdificio` y la de tu base en `cartaBase`. `ContextoPlaza` lleva `ir`, `verEdificio`, `verEnMapa` y `salir`. `ordenPoliticas` va por ración, que es el número del evento (el motor sirve el bloque por orden alfabético). Fuera `panelTesoreria`, `panelResidencia`, `panelAliados`, `pestanaMuralla`, `pestanaPoblacion`, `ventanaNivel`, `estilos/detallesEdificio.css`, sentar en un cargo arrastrando y el CSS que dejan sin uso. Las pruebas de ventanas comparten `pruebas/plaza/contexto.ts`. `docs/Diseno_Interfaz.md` y `docs/COMANDOS.md`, al día.

## [0.271.100] — 2026-12-23 · El cerco

Novedades:
- Las ciudades se conquistan con un cerco. Si eres Rey o General, lleva tu ejército al pie de una ciudad enemiga y pulsa «Cercar»: ahí ves qué hace falta, qué cuesta y cuándo sería el primer asalto.
- El campamento tiene sus propias ventanas: en qué va el cerco, quién va primero, las brechas de la muralla, quién está dentro, la comida que queda y el almacén, que se amplía con madera y piedra.
- El día del asalto todos ven cuántos héroes van, cuánto dura y el botón para unirse. Con la batalla empezada también se entra, mientras quede sitio.
- Al tomar una ciudad se elige entre quedársela, saquearla o, si es la capital, hacer vasalla a su Facción. Antes de elegir se ve cuánto oro, botín y tributo sacarías.
- Si cercan tu ciudad, una cinta roja lo avisa y la ventana «El cerco» dice quién es, a qué hora ataca y cómo cerrar las brechas. Desde ahí se sale a por ellos.
- Los campamentos de cerco se ven en el mapa, con la bandera de quien ataca, y se les puede atacar.
- Los avisos y la Crónica cuentan cada paso de un cerco.

Cliente: contrato 0.83.0 (`c72ce4b`). Las ventanas en `ui/cerco.ts` y `ui/cercoMuralla.ts`, las cuentas en `ui/cercoReglas.ts`, el mapa y la pantalla de dentro del campamento en `ui/cercoMundo.ts`, el final en `ui/cercoFinal.ts` y los avisos en `ui/cercoAvisos.ts`; `estilos/cerco.css`. El campamento se pinta en 3D (`mundo3d/maquetas.ts`) y en 2D (`render.ts`), apartado de la ciudad por `mundo/cercos.ts`. Dentro del campamento la columna no marcha y la repisa del mundo pasa a ser la suya. `dibujo(id, faccion)` pinta un dibujo con el color de otra Facción. Las brechas no salen aún en la batalla del navegador. `docs/Diseno_Interfaz.md` y `docs/Mundo_3D.md`, al día.

## [0.271.99] — 2026-12-23 · El mundo, de barro y bronce

Novedades:
- El mundo estrena la misma interfaz que la plaza. Arriba, el blasón de tu columna, con tu tropa y lo que estás haciendo; al lado, los víveres, el carro, el paso y la marcha forzada; abajo, Lo que llevas, Ejército, Fundar y Vista.
- Cada cosa del mapa lleva su marca, con su dibujo y su nombre, y el borde dice qué es para ti: un sol amarillo, tú; azul, los tuyos y tus aliados; púas rojas, un enemigo; bronce, los demás.
- Al tocar algo sale su carta: qué es para ti, lo que se sabe y lo que puedes hacer. Si está lejos, «Marchar» lleva allí a tu columna.
- En Ejército se ve a cada héroe con su tropa y, debajo de él, a sus mercenarios con la suya.
- Sobre cada ciudad del mapa ondea la bandera de su Facción, grande y con su emblema.
- Fundar pinta en el suelo dónde se puede y dónde no, y cuenta el trigo, el bosque y los yacimientos que tendría la plaza.
- «Llenar» pasa de una vez a los víveres todo el trigo del carro que quepa.
- Hay un minimapa redondo; al tocarlo se abre el mapa entero.

Cliente: `ui/hudMundo.ts` (blasón, barra, cinta y repisa), `ui/fichaMundo.ts` (`htmlFicha`: todas las cartas con la misma forma y «Marchar» si tienen `lugar`), `ui/ventanaFundar.ts`, `mundo3d/capaFundar.ts` (el suelo de Fundar), `ui/queHaces.ts`, `ui/minimapaMundo.ts`, `ui/piezas.ts` y `.losa` (ventanas y cartas), `mundo3d/carteles.ts` (qué marca lleva cada cosa) y `estilos/mundo.css`. Las marcas amontonadas se reparten por importancia. La entrega de materiales de una obra va en su carta. Unirse a un ejército desde la plaza pide que esté a la puerta (`aLaPuerta`), como el motor. Fuera «Mis cosas», el selector de cantidad de los víveres, `estilos/detallesMapa.css` y el CSS que deja sin uso. Lo de dentro de los sitios y las ventanas de la plaza, sin cambios. `docs/Diseno_Interfaz.md` y `docs/Mundo_3D.md`, al día.

## [0.271.98] — 2026-12-23 · La plaza, de barro y bronce

Novedades:
- La plaza estrena interfaz, la primera de todas las que van a cambiar. El blasón es una tablilla de barro; el almacén, la comida, el mantenimiento y el Orden van en una sola barra, y las obras avanzan en una hilera de adobes.
- Dibujos nuevos, con su nombre debajo, para Construir, Gobierno, Defensa y las demás ventanas. Tus propias ventanas (Base, Facción, Misiones…) son ahora estandartes a la derecha.
- Se sale al mundo por la puerta de la ciudad, abajo a la izquierda, y el minimapa es redondo.
- En el móvil, la comida y el mantenimiento están siempre a la vista.
- Una cinta roja avisa del levantamiento, de la ocupación o de la plaza tomada.
- Las fronteras muestran los huecos de verdad: donde manda un pueblo de otra Facción, tu territorio se corta.
- El botón «Atacar» de las ciudades desaparece: se conquistan con un cerco, que llegará al mapa más adelante.
- Los campamentos de bandidos enseñan su nivel sobre 5.

Cliente: contrato 0.82.0 (`60e783f`): `zona` llega como varios anillos (`Point[][]`, con huecos) y la pintan `mundo/fronteras.ts`, `render.ts` y el mapa 3D; fuera `atacar` con `asentamiento`. Interfaz: `src/dibujos/` (una hoja de símbolos sacada de la maqueta, `dibujo(id)`), `estilos/piezas.css` (colores, marco y espirales) y `estilos/plaza.css`; `ui/hudPlaza.ts`, rehecho (`htmlBlasonHud`, `htmlBarraPlaza`, `htmlObrasHud`, `htmlTomada`), y borrado el CSS que deja sin uso. El Estado sale de serie en la barra del móvil. Campamento, pueblo, avanzada y mundo, sin cambios. `docs/Diseno_Interfaz.md`, al día.

## [0.271.97] — 2026-12-22 · Los rebeldes de una plaza, una turba

Novedades:
- Los rebeldes que se levantan contra una plaza, o que la defienden cuando se retoma, son ahora una turba: granjeros, leñadores y mineros, milicia y honderos. Son muchos más hombres, más débiles uno a uno, y crecen con el nivel de la plaza.
- Forman en varias filas delante de su campamento, con los honderos detrás.

Cliente: `escuadrasRebeldes` (`servidor-batalla/batalla.ts`), en una plaza, reparte 400 × nivel de poder en tercios: tier 1 (granjeros, leñadores y mineros a partes iguales), `milicia_lanceros` y `honderos`, en escuadras de 30 como mucho; los de pueblo, aldea y atalaya no cambian, y la gravedad 4 de la retoma sale. `crearBatalla` pone esa turba en filas del ancho de la zona de despliegue (200 m), hacia atrás. Mesa: `&plaza=1..5` en levantamiento y retoma. La prueba de la IA sola ya los juega con sus honderos.

## [0.271.96] — 2026-12-22 · Rebeldes en las plazas y bandidos de nivel 4 y 5

Novedades:
- En el levantamiento de una plaza, los rebeldes atacan; al retomar una plaza tomada, la defienden. Son más cuanto mayor es la plaza.
- Los campamentos de bandidos de nivel 4 y 5 traen su propia tropa: lanceros de mimbre y honderos, y en el 5 también espadachines de bronce.

Cliente: `rebeldesDeLaBatalla` (`servidor-batalla/batalla.ts`) pone los del `levantamiento` (atacantes, con la gravedad del ticket) y los de la `retoma` (defensores, gravedad 4), con 400 de poder por nivel de plaza (`ORDEN_PUBLICO.rebeldes.poderDePlazaPorNivel`, 400 de respaldo); `resolverConNumeros` cuenta ese poder. `PLANTILLA_BANDIDOS` lleva la tropa de cada bloque y los niveles 4 y 5 (anexo B.8). En la mesa, los dos tipos se juegan y `jugable` sale; la prueba de la IA sola los juega sin tropas de tiro, como el asedio.

## [0.271.95] — 2026-12-21 · La mesa de batallas, en su puerto

Novedades:
- Nada que se vea: arreglo interno.

Cliente: `npm run mesa-batalla` arranca en el 5176 (`--strictPort`), sin chocar con el cliente de juego, que sigue en el 5174; el README, al día.

## [0.271.94] — 2026-12-21 · El suministro de la explanada, entero arriba

Novedades:
- En las aldeas de mina y de cantera, la explanada se ensancha alrededor de su suministro: todo su círculo queda arriba, y ya no se puede tomar desde el pie del acantilado. Se sigue subiendo por las dos rampas de siempre.

Cliente: `explanada_de_suministro` en `minas.py` (A, en 12,−6; B2, en −3,5,−11) y los `mina|cantera-<a|b>-N.json`, regenerados; la bocamina que caía dentro pasa a la pared más cercana. La prueba de la mina pide los círculos del suministro de la explanada y de las banderas enteros a su altura.

## [0.271.93] — 2026-12-21 · El otro suministro de la mina, el apartado

Novedades:
- En las aldeas de mina y de cantera, el suministro de la explanada vuelve arriba, junto a las bocaminas y los frentes de corte.
- El que estaba junto al corral, lejos de todo, pasa a la aldea, cerca de la plaza y a la misma distancia para los dos bandos.

Cliente: deshace la 0.271.91; `SUMS` de `minas.py` mueve el del corral (A, celda −5,3; B2, 1,4, o 4,8 en el 3) y los `mina|cantera-<a|b>-N.json`, regenerados. La prueba de la mina pide ese neutral a la altura de la X y a menos de 140 m.

## [0.271.92] — 2026-12-21 · Una sola tabla de minas

Novedades:
- Nada que se vea: arreglo interno.

Cliente: `MINAS` (`campo/mina.ts`) sale de `RECURSO_DE_EXTRACTOR` (`motor/proyeccion.ts`), sin copia propia.

## [0.271.91] — 2026-12-21 · El suministro de la mina, en la aldea

Novedades:
- En las aldeas de mina y de cantera, el suministro neutral que estaba arriba, en la explanada, baja a la aldea, entre la plaza y el pie de las rampas: más cerca de la lucha, y a la misma distancia para los dos bandos.

Cliente: `SUMS` de `minas.py` (A, celda 5,−3; B2, 0,−5, o −2,−4 en el 3) y los `mina|cantera-<a|b>-N.json` regenerados; la prueba de la mina comprueba que el neutral queda a la altura de la X y a menos de 100 m.

## [0.271.90] — 2026-12-21 · Las canteras al pie de la roca

Novedades:
- Las aldeas de cantera de nivel 1 a 3 tienen los mismos dos mapas que las de mina, en la batalla y al visitarlas: la explanada alta con sus rampas, pero en lugar de bocaminas, frentes de corte a bancos contra la pared, y en lugar de escoria, sillares apilados y la rastra con su bloque.
- Sin horno de fundir: la cantera no lo necesita.

Cliente: `MINAS.piedra = 'cantera'` y `cantera-<a|b>-N.json` (`minas.py mina-<a|b> <carpeta> N cantera --escena`, que ahora nombra el fichero por el tipo); `frente` y `sillares` en `deMina` (`modelos.ts`), con su choque en `trazadoDeAldea`; el color de su explanada en `COLOR.mina.cantera`. Las pruebas que querían un pueblo sin mapa propio usan ahora un aserradero (`madera`). En la mesa, F9 → recurso «piedra».

## [0.271.89] — 2026-12-21 · Los campamentos de la mina, detrás de su tropa

Novedades:
- En las aldeas de mina, cada campamento queda justo detrás de donde forma su tropa al empezar, y esa primera fila sale entera en llano, sin roca ni empalizada debajo.

Cliente: el trazado de mina (A o B2) sale de la id del pueblo (`trazadoDeMina`, que pasan `campoDelTicket`, `trazadoDelTicket` y `aldeaDeVisita`), sin usar `cultivo`; la mesa lo fuerza con una id de pueblo que lo saca (`idConTrazado`, `&mina=` y F9). Cada campamento va de la otra placa hacia fuera de la suya (`fuera` en `trazadoDeAldea`; en las de cultivo, igual que antes). La prueba de la mina comprueba la fila del servidor.

## [0.271.88] — 2026-12-21 · La mina partida por la roca

Novedades:
- Las aldeas de mina tienen un segundo mapa: una roca larga parte la aldea en dos pasillos que se juntan junto al centro, y la mina queda fuera, en una explanada al pie de la cresta, con dos rampas de cara al campo.
- Cada mina tiene uno de los dos mapas, y es el mismo en la batalla y al visitarla.
- Ya no se puede desplegar encima de la roca.

Cliente: `conTrazado` (`campo/mina.ts`) elige A o B2 por la id del pueblo (desde la 0.271.89, `trazadoDeMina`, sin `cultivo`); `mina-b-N.json` de `minas.py mina-b`. En `minas.py`, las rampas de la B2 salen de frente al campo y la punta de la roca atravesada sale de la zona de despliegue del atacante. `estampar` marca lo alto de la roca como no pisable. En la mesa, `&mina=a|b` o «mina» en F9.

## [0.271.87] — 2026-12-21 · La bandera del campamento, fuera de la roca

Novedades:
- La bandera de cada campamento queda en llano, junto al camino de su puerta, sin que su círculo se meta en la roca.

Cliente: la bandera de cada campamento busca, delante de la puerta, un lado con su círculo entero fuera del relieve (`libre` en `trazadoDeAldea`); si no cabe a ninguno, sobre el camino. En todos los niveles y trazados de mina; en las demás aldeas, igual que antes. La prueba de la mina comprueba que el círculo es llano.

## [0.271.86] — 2026-12-21 · Las rampas de la mina, lisas

Novedades:
- Las rampas que suben a la explanada de la mina son ahora una cuesta lisa de tierra, sin picos ni huecos en los lados.
- Las paredes de roca y su pie se ven de roca: ya no sale hierba en lo empinado.
- La rampa de la derecha ya no va pegada a la pared de la cresta: sale de frente hacia el campo y baja a la calle de la aldea.

Cliente: en la batalla el relieve de la mina deja de ser una malla aparte; se pinta en el propio campo (`pintarRelieve` en `vistaCampo.ts`, con `coloresDeRelieve`). La rampa sube de corrido entre sus vecinas sin muro, pesadas por cercanía (`relieveDe`), y la malla de la visita va a 1,1 m. En el plano (`minas.py`), la rampa del este pasa a (12, -1..-2), de cara al campo; las distancias siguen en 328 m.

## [0.271.85] — 2026-12-21 · Aldeas de mina al pie de la roca

Novedades:
- Las aldeas de mina de nivel 1 a 3 tienen mapa nuevo, en la batalla y al visitarlas: la aldea al pie de una cresta de roca, con la mina en una explanada alta a la que se sube por dos rampas.
- En la explanada, las bocaminas con sus carros, los montones de escoria y mineral y un suministro sin dueño; desde el nivel 2, el horno de fundir en la aldea.
- Los dos bandos llegan desde lados distintos, con la roca entre ellos, y recorren lo mismo hasta el centro.

Cliente: `src/batalla/campo/mina.ts` (el mapa `mina-a-N.json` de `pruebas/planos-aldea/minas.py`, el relieve con sus muros y dónde va en el campo), que usan `plantaDe`, `aplanar` y `trazadoDeAldea`; la malla del relieve en `src/ciudad3d/relieve.ts`, en la batalla y en la visita; lo de la mina en `montarAdornos`.

## [0.271.84] — 2026-12-21 · Aldeas ganaderas para pelear en sus calles

Novedades:
- Las aldeas ganaderas de nivel 1 a 3 tienen mapa nuevo, en la batalla y al visitarlas: calles anchas que salen en molinete del centro, corrales redondos con su choza y su ganado, y pastos con rebaños de ovejas en lugar de campos de trigo.
- Fuera, como en las de cultivo: los campamentos en diagonal, los almacenes, granero, corral y leñera a los lados con sus suministros sin dueño.

Cliente: `MAPAS_GANADERA` y `ganadera-N-parcelas.json` en `src/batalla/campo/aldea.ts` (la ganadera ya pasa por `plantaDe`); el pasto en `modelos.ts`; `plano.py` acepta `ganado`.

## [0.271.83] — 2026-12-21 · La aldea que visitas es la de la batalla

Novedades:
- Al visitar una aldea de cultivo de nivel 1 a 3, ves la misma aldea en la que se pelea: sus calles anchas, las casas con sus patios, chozas, almiares y leña, los campos grandes con la cerca a trozos y, a los lados, sus almacenes, granero, corral y leñera.
- Todas las aldeas de cultivo del mismo nivel tienen por ahora la misma forma.

Cliente: `aldeaDeVisita` (`src/batalla/campo/aldea.ts`) saca la planta de la batalla sin girar y sin campamentos, banderas, bosquecillos ni barricadas, en lugar de la del motor (`main.ts`, y el banco ciudad3d). `ciudadDeAldea` arma la ciudad de las dos vistas, y `montarAdornos` (`modelos.ts`) pinta en las dos lo que no es edificio (`CiudadEnVista.adornos`). Pendiente para el motor en `docs/Aldea_En_Batalla.md`.

## [0.271.82] — 2026-12-21 · Aldeas para pelear en sus calles

Novedades:
- Las batallas en aldeas de cultivo (trigo, cebada, vid, olivo y sésamo) tienen un mapa nuevo. La aldea está girada y se llega a la bandera del centro en diagonal, solo por las esquinas de las calles que la rodean.
- Todas las calles tienen el ancho de una escuadra en línea, para poder pelear en ellas. Entre algunas casas quedan pasos estrechos que sirven de atajo.
- En los niveles 2 y 3, cada casa tiene su parcela con patio, cobertizo, choza, almiares o leña. Las tropas chocan con lo que se ve y cruzan los patios.
- Los campos de cultivo son el doble de grandes y su cerca va a trozos, con huecos para pasar.
- A cada lado de la aldea hay un complejo con un suministro que no es de nadie al empezar: hay que ir a tomarlo. Hay también bosquecillos en los flancos y caminos de carro hasta los campamentos.
- La bandera de cada campamento está delante de su puerta, a un lado del camino.
- Las tropas rodean de antemano los árboles y los montones pequeños, en vez de toparse con ellos.

Cliente y servidor de batallas: `trazadoDeAldea` (`src/batalla/campo/aldea.ts`) usa la planta de trigo para toda aldea de cultivo de nivel 1 a 3 (`CULTIVOS`), con los campos del doble de área (`agrandarCampos`), la aldea girada 40° y los complejos, bosquecillos y caminos de fuera. Los niveles 2 y 3 salen de `MAPAS` y de `aldea-N-parcelas.json` (`cuerpoDeAldea`, en `modelos.ts`). La cerca a trozos de los campos (`trozosDeCerca`, `EdificioEnVista.aTrozos`) solo la pinta la batalla. `estampar` (`pueblo.ts`) marca también la celda del centro de cada sólido. Los suministros de los complejos (`Trazado.afueras`) empiezan sin dueño (`batalla.ts`). Decisiones en `docs/Aldea_En_Batalla.md`, con la herramienta de planos (`pruebas/planos-aldea/`).

## [0.271.81] — 2026-12-21 · La choza del centro, y sin árboles en la aldea

Novedades:
- En las batallas de aldea, la granja del centro, la de la bandera neutral, vuelve a tener su choza en una esquina. No tapa las entradas y las tropas chocan con ella.
- Ya no salen árboles ni matorrales dentro de la aldea ni dentro de los campamentos.

Cliente y servidor de batallas: en `granja` (`src/ciudad3d/modelos.ts`), la abierta lleva su choza (o su casita, desde el estilo 3) en la esquina, entre la cerca y las aberturas. Solo la pinta la batalla, la única que abre una granja. `trazadoDeAldea` saca también su choque de la maqueta. `enElPueblo` (`src/batalla/vistaCampo.ts`) quita los árboles y la decoración del círculo de la planta y de los campamentos.

## [0.271.80] — 2026-12-21 · Sin esperar al que se topa con una casa

Novedades:
- Cuando un lado de tu escuadra se topa con una casa al avanzar, los hombres de ese lado ya no la rodean uno a uno mientras el resto los espera. Se ponen al momento detrás de la escuadra, en el camino que lleva, y vuelven a su sitio en cuanto pasan la casa. La escuadra no cambia de forma y sigue a su paso.

Servidor de batallas: `aCubierto` de `reglas.ts`, desde `moverSusHombres`. Si el rectángulo de la escuadra toca algo sólido, el hombre cuyo sitio cae en un sólido va a un hueco libre del rastro del ancla, a 1,5, 3, 4,5 o 6 m de la última fila, por turnos. Así su rezago no frena al ancla (`freno`). Sin hueco libre, a su sitio, como antes. En campo abierto solo cuesta una consulta `libre` por escuadra y paso.

## [0.271.79] — 2026-12-21 · Se choca con lo que se ve

Novedades:
- En las batallas de aldea, las tropas solo chocan con las casas y el almacén que se ven, con su forma: la choza redonda, la casa larga o la casa con patio. El suelo de alrededor ya no para a nadie.
- Al empezar, tus escuadras solo se pueden colocar fuera de tu campamento: la zona de despliegue acaba antes de su empalizada.

Cliente y servidor de batallas: `trazadoDeAldea` (`src/batalla/campo/aldea.ts`) saca las casas de las piezas de su maqueta (`montarEdificio`) que se levantan del suelo, de 0,6 ul de alto o más y de 1 ul² de planta o más: las cajas, como cajas; las redondas, un polígono de 16 tramos. Antes era el solar entero menos 0,4 ul. La zona de despliegue de un pueblo (`despliegues` de `Batalla`, en `batalla.ts`; la usa `zonaDeDespliegue`) acaba por detrás donde empieza el campamento.

## [0.271.78] — 2026-12-21 · Un campamento más limpio

Novedades:
- Fuera de la empalizada del campamento ya no quedan tiras de tierra sueltas ni el puente de tablas delante de la entrada: solo las estacas sobre la hierba, las dos torres y el dintel de la puerta.
- Las torres de la puerta quedan detrás de la empalizada, sin postes que asomen por delante de las estacas.
- Los troncos de la empalizada van pegados unos a otros: ya no se ve a través de ellos, parece un muro.

Cliente: con `pasoAbierto` (`src/ciudad3d/murallas.ts`), la empalizada no monta foso ni puente, las torres de la puerta van 0,8 ul por detrás de la línea de las estacas y las estacas, a 0,15 ul en vez de 0,22 (miden 0,17 de grueso). La vista de la aldea no cambia.

## [0.271.77] — 2026-12-21 · Campamentos bien cerrados y con la entrada despejada

Novedades:
- En las batallas de aldea, la empalizada de cada campamento cierra bien: cada lado es una sola hilera de estacas y las esquinas encajan. Antes, una parte salía metida hacia dentro.
- La entrada del campamento es el doble de ancha y ya no tiene hojas de puerta: se ve tan ancha como el hueco por el que pasan las tropas.
- Las tropas ya no se hunden junto a la empalizada ni en la entrada: el campamento no tiene el terraplén de tierra y las estacas están en el suelo.
- Las estacas están justo donde chocan las tropas: ya no parece que las atraviesen.

Cliente: los campamentos de `pintarAldea` (`src/batalla/vistaCampo.ts`) se montan centrados en sí mismos, porque `montarMurallas` saca el lado de fuera del centro (0, 0) y el campamento está lejos de él. Nuevo `pasoAbierto` de `montarMurallas` (`src/ciudad3d/murallas.ts`), solo para la batalla: el paso ocupa toda la celda de puerta, como el hueco del servidor, sin hojas; sin talud (medía 1,9 m a la escala de la batalla y llenaba también el paso), y las estacas en el suelo y sobre la línea de los tramos del servidor, no 1,4 m hacia fuera. La vista de la aldea no cambia.

## [0.271.76] — 2026-12-21 · Las aldeas de trigo, como son

Novedades:
- Las batallas en una aldea de trigo de nivel 2 o 3 se libran en la aldea de verdad, la misma que ves al entrar en ella: sus casas, su almacén, el corral del buey y sus 4 o 6 granjas con su cerca, que corta el paso. Hasta ahora solo la de nivel 1 salía así.

Cliente y servidor de batallas: `plantaDe` de `src/batalla/campo/aldea.ts` elige la planta de `aldea-2.json` y `aldea-3.json` por nivel, y la escena lleva el nivel del pueblo en `nivelMadre`. Pruebas en `pruebas/batallaAldea.test.ts`.

## [0.271.75] — 2026-12-21 · El enemigo también forma

Novedades:
- Las escuadras del enemigo ya no se quedan en reposo cuando te acercas: a unos 60 pasos, o al ir a atacar, forman en línea (o dispersa, si no la tienen). Así lanzan sus jabalinas y se afianzan con las lanzas como las tuyas. Las levas, que solo saben estar en reposo, siguen igual.

Servidor de batallas: `formacion` de `ia.ts` saca del reposo (`IA.formar`). Cliente: la colocación propia del reposo de levas, milicia y honderos pasa a ser la de su tier (`REPOSO_POR_TIER`), y fuera `TURBA` y `DESVIO.reposo`, que ya no se usaban. Pruebas en `pruebas/batallaIaReposo.test.ts`.

## [0.271.74] — 2026-12-21 · La cohesión del reposo, paso a paso

Novedades:
- En reposo, cada tier se ve distinto: cuanto más entrenada la tropa, más juntos y más ordenados están sus hombres. Las levas de tier 1 van muy separadas y en desorden, y las de tier 5 forman alineadas, casi como en línea.

Servidor de batallas y cliente: `REPOSO_POR_TIER` en `src/batalla/formasDeTropa.ts`, con la separación (2,2 · 1,8 · 1,5 · 1,25 · 1,1 m) y el desorden (0,45 · 0,32 · 0,2 · 0,12 · 0) de cada tier; `formaDe` y `columnasPara` toman el tier. La mesa `reposo`, con una tropa de cada tier. Pruebas en `pruebas/batallaFormaciones.test.ts`.

## [0.271.73] — 2026-12-21 · El reposo según el entrenamiento

Novedades:
- El reposo enseña lo entrenada que está la tropa: las levas de tier 1 van en turba, cada tier forma más ordenado, y las de tier 5 están alineadas, algo más sueltas que en línea.
- En reposo no hay habilidades: no se lanzan jabalinas ni se puede ir «Al choque». El botón se apaga y, si se pulsa la tecla, un aviso lo explica. Tampoco se afianzan, como ya pasaba.
- Fuera la columna, que formaba igual que la línea.
- Los honderos ya pueden formar en línea, como los honderos rodios.

Servidor de batallas: `FORMACIONES.reposo`, sin `columna` (`reglas.ts`, `batalla.ts`); `en_reposo` en `lanzarJabalinas`, `blancoDeJabalinas` y `ponerModo`; `BloqueVisto.tier` (`protocolo.ts`, `servidor.ts`). Cliente: `REPOSO_POR_TIER` en `sitios` (`soldados.ts`), la línea de los honderos (`formasDeTropa.ts`), el botón apagado (`hud.ts`, `vista.ts`). Pruebas en `pruebas/batallaFormaciones.test.ts`.

## [0.271.72] — 2026-12-21 · ¡Empujad!

Novedades:
- Las tropas en muro de escudos tienen una nueva orden, «¡Empujad!» (tecla P o su botón): la primera fila echa atrás a la infantería enemiga que tiene pegada de frente, que se queda un momento sin pegar ni cubrirse y recibe más; el muro da un paso al frente y golpea a la vez. A la caballería no le afecta.
- Las tropas de tier 3 empujan 1 m, aturden 1,5 s y esperan 25 s para volver a empujar; las de tier 4 y 5, 2 m, 2,5 s y 15 s. Los enemigos también lo usan.
- La espera se ve en el botón, que se va vaciando con los segundos que faltan, y en la ficha de la escuadra («⟳ 12 s»).
- El muro de escudos ahora tiene un precio: pega un 25 % menos y recibe ×1,5 por los flancos y la espalda.
- Se quita el testudo, y la cuña queda solo para la caballería y los carros. Las demás formaciones guardan su tecla; F5 queda libre.

Servidor de batallas: `empujar`, `empujables`, `aplicarEmpuje`, `empujeDe`, `REGLAS.empuje` y `REGLAS.muro` (`reglas.ts`); la IA empuja (`ia.ts`); `BloqueVisto.empujeEspera`, `empujeTotal` y `empujon` (`protocolo.ts`, `servidor.ts`); sin testudo ni cuña a pie (`batalla.ts`). Cliente: botón, tecla y ficha (`hud.ts`, `teclas.ts`, `vista.ts`, `batalla.css`); el escudo adelantado de golpe (`figurasTropa.ts`). Pruebas en `pruebas/batallaMuro.test.ts` y `pruebas/batallaFormaciones.test.ts`.

## [0.271.71] — 2026-12-21 · El muro de escudos

Novedades:
- El muro de escudos (F4) solo lo forman las tropas de escudo mediano o grande: lanceros pesados, hoplitas, epilektoi, espartiatas, hipaspistas, hequetai, espadachines de bronce, shardana, guerreros filisteos, lanceros de mimbre e inmortales. Las demás ya no lo ven en la barra.
- El muro pasa a 2 filas de fondo: la primera adelanta el escudo y lo solapa con el del vecino, la segunda lo pega a la espalda del de delante, y las tropas de lanza la bajan al frente por encima de los escudos.
- Nueva mesa de prueba «Muro de escudos», con todas esas tropas contra arqueros y caballería.

Servidor de batallas: `MURO_DE_ESCUDOS` (`reglas.ts`) filtra la formación en `batalla.ts`; `FORMACIONES.muro_escudos` a n/2 columnas. Cliente: `ponerPostura(..., muro)` mueve las piezas del escudo y tiende la lanza (`figurasTropa.ts`, `vista.ts`). Mesa `muro` en `pruebas/batalla/tickets.ts`. Prueba en `pruebas/batallaMuro.test.ts`.

## [0.271.70] — 2026-12-21 · Cada uno a su puesto

Novedades:
- Al mandar una escuadra hacia otro lado, la formación ya no gira entera sobre su centro: la escuadra encara el camino de golpe y cada soldado va por su cuenta a su nuevo puesto, sin cruzarse con los demás. Al llegar, lo mismo para encararse hacia donde la mandaste.
- Los giros pequeños, de menos de 20°, se siguen haciendo andando.

Servidor de batallas: `reasignar` (los puestos nuevos conservando el orden respecto al nuevo frente) en `andar` y al llegar, `REGLAS.pivote` (`reglas.ts`), `BloqueVisto.reasigna` (`protocolo.ts`, `servidor.ts`). Cliente: `Tropa` aplica los cambios de puesto (`soldados.ts`). Prueba en `pruebas/batallaGiro.test.ts`.

## [0.271.69] — 2026-12-21 · La lambda de Esparta

Novedades:
- Los espartiatas llevan en el escudo la lambda roja de su bandera.

Cliente: `G.lambdaIzq`, `G.lambdaDer` en el aspis de los espartiatas (`figurasTropa.ts`). Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.68] — 2026-12-20 · Guardar el punto

Novedades:
- Una tropa afianzada (en línea o en cuadro) guarda su punto: pelea con lo que le llega, pero nadie sale de la formación tras el enemigo.
- La barra de abajo enseña solo las formaciones que pueden tomar las tropas elegidas; con varias, las que pueden tomar todas.
- La formación dispersa forma 4 filas de fondo en vez de 2, para que no se abra tanto a lo ancho. Vale para todas las tropas.
- El cuadro es solo de la falange: las demás tropas ya no lo ofrecen.

Servidor de batallas: la afianzada no cierra la línea (`moverSusHombres`), la dispersa a `n / 4` (`reglas.ts`), el cuadro solo de los falangitas (`batalla.ts`). Cliente: la barra sin las formaciones que no valen (`hud.ts`), la dispersa a `n / 4` (`formasDeTropa.ts`). Prueba en `pruebas/batallaFalange.test.ts`.

## [0.271.67] — 2026-12-20 · El cuadro de seis filas

Novedades:
- El cuadro de la falange forma 6 filas de fondo. Las 4 primeras tienden la sarisa al frente y pegan; la 5.ª y la 6.ª la llevan alzada, cada una más derecha, y se ve el abanico de sarisas subiendo.
- Cada falangita agarra su propia sarisa: en las filas de atrás es más larga, para que la punta pase por delante de la primera fila.

Cliente: `ESCALON.largo` (la sarisa más larga por fila, desde la mano) y `alzaAtras` (`figurasTropa.ts`); el cuadro de los falangitas, `n / 6` (`formasDeTropa.ts`, `reglas.ts`). Pruebas en `pruebas/batallaCaballo.test.ts` y `pruebas/batallaFalange.test.ts`. docs §3.

## [0.271.66] — 2026-12-20 · Las cuatro filas del cuadro

Novedades:
- En cuadro, las 4 filas de la falange tienden la sarisa al frente, escalonada, y todas sobresalen por delante de la primera fila.
- Con el cuadro afianzado pegan las 4 filas a la vez. En línea no cambia nada: pegan las dos primeras.
- La mesa de la falange trae caballería rival, para probar la carga contra el cuadro.

Servidor de batallas: en cuadro afianzado alcanzan las filas 2.ª a 4.ª, cada una tantas filas más lejos (`reglas.ts`). Cliente: `cuadro` en `ponerPostura`, `ESCALON` (`figurasTropa.ts`, `vista.ts`). Mesa `falange` con caballeria_tesalia. Pruebas en `pruebas/batallaFalange.test.ts` y `pruebas/batallaCaballo.test.ts`. docs §3.

## [0.271.65] — 2026-12-20 · El erizo de la falange

Novedades:
- El cuadro de la falange afianzado hace el erizo: pega un 25 % más (en línea, un 15 %), la caballería que le carga de frente recibe el triple y rebota, y la infantería que le carga de frente pierde el empuje de la carga.
- A cambio, en cuadro la falange anda más despacio y recibe un 50 % más por los flancos y la espalda.
- La carta de la falange marca «Erizo» cuando el cuadro está afianzado.

Servidor de batallas: `REGLAS.braceCuadro` (daño 1,25, blancos 3, contraCarga 3), `REGLAS.cuadro.costado`, `FORMACIONES.cuadro` (velocidad 0,8), la infantería sin bonus contra el cuadro afianzado (`reglas.ts`). Cliente: «Erizo» en `hud.ts`. Prueba en `pruebas/batallaFalange.test.ts`. docs §3.

## [0.271.64] — 2026-12-20 · El cuadro de la falange, mejor que la línea

Novedades:
- La falange afianzada en cuadro pega un 30 % más (en línea, un 15 %), a hasta 4 enemigos por hombre (en línea, 3), y la caballería que le carga de frente recibe el triple (en línea, el doble).

Servidor de batallas: `REGLAS.braceCuadro` (daño 1,3, blancos 4, contraCarga 3). Prueba en `pruebas/batallaFalange.test.ts`. docs §3.

## [0.271.63] — 2026-12-20 · Las formaciones de la falange

Novedades:
- Los falangitas forman solo en dispersa, línea y cuadro (tecla F8).
- En línea forman 3 filas de fondo y en cuadro 4, y en las dos se afianzan quietos como las demás tropas de lanza.
- Por ahora el cuadro se afianza igual que la línea. Sus ventajas propias llegarán pronto.

Servidor de batallas: `FORMACIONES_FALANGE` y `REGLAS.braceCuadro` (de momento igual que `brace`), `braceDe`, el cuadro en `puedeAfianzar` (`reglas.ts`, `batalla.ts`). Cliente: la forma de los falangitas (`formasDeTropa.ts`), el Cuadro en la barra (`hud.ts`, `teclas.ts`). Pruebas en `pruebas/batallaFalange.test.ts`. docs §3.

## [0.271.62] — 2026-12-20 · La falange

Novedades:
- Los falangitas, formados, hacen el erizo: las dos primeras filas tienden la sarisa al frente y las de atrás la llevan alzada e inclinada hacia delante. Andando, la llevan derecha.
- Llevan el escudo macedonio redondo de bronce colgado delante del pecho, con su estrella, y coraza de lino.
- Mesa de pruebas nueva de la falange: falangitas y hoplitas contra granjeros.

Cliente: `erizo` en `ponerPostura` (la fila, si la falange está quieta o luchando; `vista.ts`), `SARISA_TENDIDA`/`SARISA_ALZADA`, `G.escudoMacedonio`, `G.estrella` (`figurasTropa.ts`). Mesa `?tipo=falange`. Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.61] — 2026-12-20 · Todas las tropas a pie con su figura

Novedades:
- Hoplitas: casco corintio con cresta, el aspis grande de bronce y la lanza.
- Epilektoi, como los hoplitas y con coraza de bronce; espartiatas, con la cresta de lado y la capa roja; hipaspistas, con casco tracio de bronce y coraza de lino.
- Falangitas con la sarisa, la lanza larguísima, casco tracio y pelta de bronce.
- Inmortales con su tiara, escudo de mimbre y arco; arqueros escitas con gorro en punta y arco en M; honderos rodios con casquete y bandolera.

Cliente: las ocho en `PIEZAS`, `ARMA` y `DE_LANZA`; `G.aspis`, `corintio`, `crestaCorintio`, `crestaLado`, `capa`, `sarisa…`, `tiara`, `gorroEscita` (`figurasTropa.ts`). Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.60] — 2026-12-20 · Peltastas, ificrates y agrianos con su figura

Novedades:
- Los peltastas llevan su gorro tracio de piel y la pelta, el escudo en media luna de mimbre.
- Los peltastas de Ifícrates, casco cónico de bronce, coraza de lino y pelta de bronce.
- Los agrianos, una piel a los hombros y una cinta en la cabeza, sin escudo.
- Los tres llevan el haz de jabalinas a la espalda, que se va vaciando según lanzan, como los escaramuzadores.

Cliente: `peltastas`, `peltastas_ificrates` y `agrianos` en `PIEZAS` y `ARMA`, `G.pelta`, `G.gorroTracio`, `MAT.lino` (`figurasTropa.ts`). Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.59] — 2026-12-20 · Mesa de jabalinas con rivales de varios niveles

Novedades:
- La mesa de pruebas de jabalinas pone enfrente granjeros, milicia, hacheros ligeros, lanceros de mimbre, espadachines y hoplitas, para comparar cuánto hacen las jabalinas contra cada uno.

Mesa `?tipo=jabalinas` (`pruebas/batalla/tickets.ts`): sin caballería ni lanceros pesados.

## [0.271.58] — 2026-12-20 · Las jabalinas, también andando

Novedades:
- Las tropas de jabalinas ya pueden lanzar mientras caminan hacia el enemigo: antes había que pararlas primero, y si no, decía que no tenían a nadie a tiro.

Servidor de batallas: `blancoDeJabalinas` busca blanco también con orden de mover (`reglas.ts`). Pruebas en `pruebas/batallaJabalinasMesa.test.ts`, con las tropas de la mesa.

## [0.271.57] — 2026-12-20 · Las jabalinas rompen escudos

Novedades:
- Cada andanada de jabalinas que llega de frente rompe el escudo un 10 % más, hasta la mitad, y ya no se arregla en toda la batalla: para menos flechas, piedras y jabalinas, y también defiende peor en el cuerpo a cuerpo. La ficha lo enseña, por ejemplo «redondo · 35 % (−20 %)».
- Ya no traban el escudo un rato: ahora lo rompen.
- Si después de una andanada les cargas en menos de 5 s, pierden el doble de moral por la andanada.
- Las jabalinas hacen un 25 % más de daño a la caballería.
- La mesa de jabalinas tiene también caballería enemiga.

Servidor de batallas: `REGLAS.jabalina` (rompe 0,1, roto 0,5, moral 5, cargaEn 5 s, caballería 1,25), `Bloque.escudoRoto` y `.jabalinazoEn`, `sano` en `escudoContraTiro` y `bloqueoDe`, la moral de la carga (`reglas.ts`); `BloqueVisto.escudoRoto` (`protocolo.ts`, `servidor.ts`). Cliente: la ficha con lo roto (`hud.ts`). Pruebas en `pruebas/batallaJabalinasHabilidad.test.ts`. docs §3.5.

## [0.271.56] — 2026-12-20 · Las jabalinas

Novedades:
- Peltastas, ificrates y agrianos lanzan las jabalinas cuando tú se lo mandas, todos a la vez, como los escaramuzadores: 3 veces los peltastas y los ificrates, 4 los agrianos.
- Las jabalinas pesan y atraviesan el escudo: el escudo para la mitad que contra una flecha o una piedra.
- La andanada de jabalinas que llega de frente traba los escudos durante 10 s: en ese rato el escudo para la mitad contra todo, también en el cuerpo a cuerpo. Lanzar y cargar después tiene premio.
- Cada andanada de jabalinas que les cae quita algo de moral de golpe.
- Mesa nueva de pruebas: jabalinas contra hoplitas, lanceros pesados y granjeros.

Servidor de batallas: `REGLAS.jabalina` (escudo 0,5; traba 10 s; trabado 0,5; moral 5), `escudoContraTiro` y `bloqueoDe` con `trabado`, `Bloque.escudoTrabado` y `.jabalinazo`, `Vuelo.jabalina` (`reglas.ts`); `LANZAMIENTOS` con peltastas, ificrates y agrianos (`tirosDeTropa.ts`). Mesa `?tipo=jabalinas`. Pruebas en `pruebas/batallaJabalinasHabilidad.test.ts`. docs §3.5.

## [0.271.55] — 2026-12-20 · El escudo, mejor contra las flechas de cerca

Novedades:
- Las flechas tiradas de cerca (a menos de algo más de la mitad del alcance del arco) van rectas, y el escudo las para enteras. Solo las de lejos caen desde arriba y el escudo para la mitad, salvo en testudo.

Servidor de batallas: `porAlto` (`reglas.ts`), el arco a más del 60 % de su alcance (`TIRO_LARGO`). Pruebas en `pruebas/batallaEscudos.test.ts`. docs §3.5.

## [0.271.54] — 2026-12-20 · Los escudos paran flechas

Novedades:
- Los escudos paran parte de las flechas, piedras y jabalinas que llegan de frente, según el escudo de cada tropa: rodela 15 %, pelta 20 %, mimbre 25 %, redondo 35 %, grande 45 % y de torre 55 %. Por el flanco o la espalda no paran nada.
- Las flechas caen desde arriba y pasan por encima del escudo: contra ellas el escudo para la mitad, salvo en testudo. En muro de escudos para más.
- Los hequetai llevan su escudo micénico en forma de ocho.
- La ficha de la tropa dice qué escudo lleva y cuánto para.

Servidor de batallas: `escudoContraTiro` (`reglas.ts`) en vez de `bloqueoDe` para los proyectiles; `ESCUDOS` y `escudoDe` (`tirosDeTropa.ts`). Cliente: `escudoOcho` en la figura de los hequetai (`figurasTropa.ts`), el escudo en la ficha (`hud.ts`). Mesa `?tipo=tiro` con blancos de varios escudos. Pruebas en `pruebas/batallaEscudos.test.ts`. docs §3.5.

## [0.271.53] — 2026-12-20 · Las flechas se reparten

Novedades:
- Las flechas y las piedras de una andanada ya no caen todas en el mismo sitio: cada una va a un soldado distinto, y las que fallan caen repartidas a su alrededor.

Servidor de batallas: `disparar` (`reglas.ts`) toma el azar de cada hombre (`turno`) y no el de la escuadra entera, que desde las andanadas de 0.271.51 hacía que los que soltaban en el mismo paso fuesen al mismo hombre y al mismo punto. Prueba en `pruebas/batallaRitmoDeTiro.test.ts`.

## [0.271.52] — 2026-12-20 · Los arqueros tiran algo más rápido

Novedades:
- Arqueros y honderos tiran un segundo antes que en la versión anterior: cada arquero, una flecha cada 5 s; cada hondero, una piedra cada 4. Hacen más daño, y la munición les dura unos dos minutos.
- El cursor del arco, mejor dibujado: la flecha con una sola punta y plumas en la cola, y el arco curvado hacia la punta.

Servidor de batallas: `TiroDeTropa.recarga` (`tirosDeTropa.ts`), arco 5, honda 4, inmortales 3,8. Cliente: `CURSOR_ARCO` redibujado (`vista.ts`). Pruebas en `pruebas/batallaRitmoDeTiro.test.ts`. docs §3.5.

## [0.271.51] — 2026-12-20 · El ritmo de tiro

Novedades:
- Los arqueros y los honderos tiran más despacio: cada arquero, una flecha cada 6 s; cada hondero, una piedra cada 5. Ya no vacían la aljaba en menos de un minuto: les dura dos o tres.
- Tiran en andanadas: toda la tropa suelta casi a la vez, con un poco de diferencia entre unos y otros, en vez de cada uno a su aire.
- Las jabalinas siguen como estaban.
- La ficha de las tropas de tiro dice cada cuánto disparan.
- Con arqueros u honderos elegidos, el cursor sobre un enemigo es un arco en vez de la espada: así sabes que le van a disparar. Con Alt (al cuerpo a cuerpo) o sin munición, vuelve la espada.

Servidor de batallas: `TiroDeTropa.recarga` (`tirosDeTropa.ts`: arco 6, honda 5, inmortales 4,8) en vez de la `cadencia` del catálogo, que se queda para el cuerpo a cuerpo; `reglas.ts` hace que toda la escuadra tire una vez por recarga, cada hombre con su retraso (`desfaseDeAndanada`, 0–0,6 s). La ficha de la batalla enseña la recarga (`htmlFichaCombate`, «⟳»). Cliente: el cursor del arco (`CURSOR_ARCO`, `vaADisparar` en `hud.ts`). Mesa `?tipo=tiro` (arqueros, honderos y compuesto contra hacheros y granjeros). Pruebas en `pruebas/batallaRitmoDeTiro.test.ts`; ajustadas `batallaTiroPorHombre` y `batallaReglas`; en el asedio de `batallaIaFin` se quitan las tropas de tiro (con el tiro lento no acababa antes del plazo). docs §3.5.

## [0.271.50] — 2026-12-20 · La caballería galopa

Novedades:
- Los jinetes ya no se mecen de lado como la infantería: cabecean adelante y atrás al ritmo de su caballo, poco al trote y más al galope. Los carros siguen yendo lisos.

Cliente de batalla: `cabeceoDe` y `cabecea` (`figurasTropa.ts`), acompasados con las patas (`AIRE`); `vista.ts` gira la figura montada sobre su eje lateral en vez de ladearla. Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.49] — 2026-12-20 · Las formaciones de la caballería

Novedades:
- La caballería y los carros solo forman en dispersa, compacta (la nueva, un bloque apretado) y cuña. La línea, el muro de escudos y las demás ya no salen para ellos.
- Cuanto mejor es la caballería, más apretada forma: los exploradores van más abiertos y los compañeros, hombro con hombro.
- La carga en cuña pega más cuanto mejor es la caballería. En compacta la carga es la normal; en dispersa también, pero las flechas les hacen la mitad.

Servidor de batallas: `FORMACIONES.compacta` y `FORMACIONES_CABALLERIA` (reglas.ts); `batalla.ts` deja a la caballería solo esas tres (la formación que traiga, a compacta). `POR_TIER` da por tier la separación de los jinetes (`separacionDe`, ×1,25 / 1,1 / 1 / 0,9, sin bajar de 1,6 m) y el bonus de la carga en cuña (`cargaDeForma`, ×1,2 / 1,3 / 1,4 / 1,5). Cliente de batalla: la Compacta en la barra de formaciones (F7) y su icono. Pruebas en `pruebas/batallaCarga.test.ts`. docs §3.4.

## [0.271.48] — 2026-12-20 · Caballería ligera, media y pesada

Novedades:
- La caballería se divide en ligera, media y pesada, y la ficha de cada tropa dice cuál es.
- La ligera (exploradores, jinetes asirios, pródromos y jinetes escitas) corre más, pero su carga pega poco y apenas entra en la línea. A cambio hace más daño a los que huyen y a los arqueros y honderos.
- La media (caballería asiria y tesalia) carga como hasta ahora.
- La pesada (caballería noble persa y compañeros) va algo más lenta, pero su carga pega más fuerte, entra más hondo, despide más lejos y asusta más.
- Cargar de frente se paga: cada enemigo arrollado de la primera fila devuelve un golpe al jinete. La ligera lo recibe entero, la media la mitad y la pesada un cuarto, gracias a su armadura. Por el flanco o la espalda no hay golpe de vuelta.
- Contra lanzas afianzadas o un muro de escudos, la caballería ligera sale el doble de mal parada.
- La caballería que persigue a una tropa que huye ya no avanza a trompicones.

Servidor de batallas: `CATEGORIA` (protocolo.ts) sustituye a `PENETRA`, y `REGLAS.categorias` (reglas.ts) da por categoría `velocidad` (× la del catálogo), `golpe` (× el golpe de impacto), `penetra`, `empuje`, `moral`, `choque` (× el golpe que devuelve cada arrollado de frente), `rebote` (× lo que recibe de lanzas afianzadas o muro) y `persigue` (× su daño a los que huyen y a los de tiro). `chocaConEnemigo` ya no para contra una escuadra en desbandada. Cliente de batalla: la ficha (`htmlDetalle`, hud.ts) dice la categoría. Pruebas en `pruebas/batallaCarga.test.ts`. docs §3.4.

## [0.271.47] — 2026-12-20 · Los compañeros, con capa y casco frigio

Novedades:
- Los compañeros llevan capa roja y casco frigio de bronce, con la cimera alta vencida hacia delante, en vez del casco redondo con cresta.

Cliente de batalla: `CABALLERIA.companeros` (`figurasTropa.ts`) cambia `GM.cascoCimera` y `GM.cimera` por `GM.capa` (en rojo) y `GM.cascoFrigio`. Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.46] — 2026-12-20 · Los compañeros, con figura propia

Novedades:
- Los compañeros tienen figura propia: caballo castaño oscuro con una piel de leopardo de silla, y el jinete con coraza blanca de lino y casco de bronce con cimera roja.

Cliente de batalla: `CABALLERIA.companeros` (`figurasTropa.ts`, `GM.cascoCimera` y `GM.cimera`; la gualdrapa y la coraza de siempre, en `LEOPARDO` y `BLANCO`). La mesa `?tipo=figuras` los pone junto a la caballería noble persa y la tesalia. Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.45] — 2026-12-20 · La caballería noble persa, pesada

Novedades:
- La caballería noble persa ya parece pesada: el caballo va cubierto con una manta acolchada azul oscuro y una placa de bronce grande al pecho, y el jinete lleva coraza de escamas de bronce, además del capuchón blanco persa.

Cliente de batalla: `CABALLERIA.caballeria_noble_persa` (`figurasTropa.ts`) suma `GM.barda` (de tela, `ACOLCHADO`) y `GM.coraza` (de bronce), y el petral crece para asomar por fuera de la barda. La mesa `?tipo=figuras` la pone junto a la caballería asiria y la tesalia para compararlas. Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.44] — 2026-12-20 · La caballería noble persa, con figura propia

Novedades:
- La caballería noble persa tiene figura propia: caballo alazán con una placa de bronce al pecho y el jinete con el capuchón blanco persa que le envuelve la cabeza.

Cliente de batalla: `CABALLERIA.caballeria_noble_persa` (`figurasTropa.ts`, `GM.petral` y `GM.tiara`). La mesa `?tipo=figuras` la pone junto a la milicia y los exploradores. Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.43] — 2026-12-20 · La caballería tesalia, con figura propia

Novedades:
- La caballería tesalia tiene figura propia: caballo blanco, capa púrpura caída sobre la grupa y casco de bronce de ala ancha.

Cliente de batalla: `CABALLERIA.caballeria_tesalia` (`figurasTropa.ts`, `GM.capa` y `GM.cascoBeocio`). La mesa `?tipo=figuras` la pone junto a la milicia y los exploradores. Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.42] — 2026-12-20 · La caballería asiria, con figura propia

Novedades:
- La caballería asiria tiene figura propia: el caballo cubierto con una barda de bronce de punta a punta y el jinete con coraza y casco cónico de hierro. Se distingue de los jinetes asirios, más ligeros, que llevan caballo negro con manta roja y casco de bronce.

Cliente de batalla: `CABALLERIA.caballeria_asiria` (`figurasTropa.ts`, `GM.barda` y `GM.coraza`). La mesa `?tipo=figuras` la pone junto a la milicia y los exploradores. Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.41] — 2026-12-20 · Los pródromos, con figura propia

Novedades:
- Los pródromos tienen figura propia: caballo gris, sombrero griego de ala ancha de paja y una lanza mucho más larga que la de los demás jinetes.

Cliente de batalla: `CABALLERIA.prodromos` (`figurasTropa.ts`), con `arma` propia (`GM.astaLarga` y `GM.puntaLarga`). La mesa `?tipo=figuras` los pone junto a la milicia y los exploradores. Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.40] — 2026-12-20 · Los jinetes escitas, con figura propia

Novedades:
- Los jinetes escitas tienen figura propia: caballo bayo claro, gorro alto y puntiagudo de fieltro rojo, la funda del arco a la cadera y el arco en la mano en vez de la lanza.

Cliente de batalla: `CABALLERIA.jinetes_escitas` (`figurasTropa.ts`), con `arma` propia (el arco compuesto de los arqueros, traído a la mano del jinete) en vez de la lanza de las demás montadas. La mesa `?tipo=figuras` los pone junto a la milicia y los exploradores. Prueba en `pruebas/batallaCaballo.test.ts`.

## [0.271.39] — 2026-12-20 · La carga no se frena antes de tiempo

Novedades:
- La caballería que carga contra una tropa que huye ya no se frena antes de alcanzarla: llega hasta sus hombres y los arrolla.
- La bandera de una tropa que huye va con sus hombres, en vez de quedarse atrás sola.
- Si a mitad de una carga se cruza otra tropa enemiga, la caballería la arrolla con todo el impulso en vez de pararse en seco.

Causas: (1 y 2) en el servidor de batallas, los hombres de una escuadra en desbandada corren solos hacia el borde, pero su ancla (la bandera, y el rectángulo con el que choca quien la ataca) iba más despacio y se quedaba atrás; la caballería que la perseguía chocaba contra ese rectángulo, se frenaba a media velocidad y nunca llegaba a los hombres, y sin llegar no le contaba la carga. Ahora el ancla de la que huye va al centro de sus hombres (`moverSusHombres`, `reglas.ts`). (3) `mover` paraba en seco a cualquier escuadra cuyo siguiente paso chocaba con el rectángulo de un enemigo, y la que se cruzaba no era su objetivo: se quedaba a 5 m de los hombres, sin carga ni atropello. Ahora la caballería lanzada (la que lleva corridos los metros de una carga, `lanzada`) no se para ahí: sigue hasta tocar a los hombres y le cuenta la carga completa (impacto, penetración, despedidos). Contra lanzas afianzadas o muro de escudos sigue rebotando como antes. Pruebas en `pruebas/batallaCarga.test.ts`.

## [0.271.38] — 2026-12-20 · Se ve el atropello

Novedades:
- Los enemigos que arrolla una carga de caballería salen despedidos hacia atrás y a los lados, trastabillando, y también los que tienen al lado.
- Se quedan un momento donde caen antes de volver a su sitio, así que la línea queda abollada donde entró la caballería.

Causa de que no se viera: en el servidor el golpe de impacto despedía solo a su enemigo 1,5 m, y el arrollado volvía andando a su sitio en el paso siguiente (con 20 jinetes, unos 6 de 30 se movían más de 1 m); y el cliente pinta cada soldado andando hacia su sitio a 1,75 m/s como mucho y mirando adonde anda, así que el poco empuje se veía como un paso atrás tranquilo. Servidor de batallas: `atropellar` (`reglas.ts`) despide `REGLAS.impacto.empuje` (2,5 m) al golpeado y `impacto.vecinos` (1,5 m) a los suyos a `impacto.atropello` m, hacia donde va el jinete y hacia fuera, hasta `impacto.tope` (4 m) por hombre; `Hombre.aturdido` (`hombres.ts`) los deja donde caen `impacto.aturde` (1,75 s); van al cliente como `BloqueVisto.derribados`. Cliente de batalla: `soldados.ts`, el derribado va a 7 m/s, sin girarse y ladeado. Pruebas en `pruebas/batallaCarga.test.ts` y `pruebas/batallaSoldados.test.ts`. docs §3.4.

## [0.271.37] — 2026-12-20 · La caballería atropella

Novedades:
- La caballería que carga de frente ya no se queda clavada en la primera fila: atraviesa la línea enemiga, unas tres filas la ligera y más la pesada y los carros, y frena al perder la carrera.
- Los enemigos arrollados salen despedidos hacia atrás y a los lados: la línea queda deformada.
- Contra lanzas afianzadas o un muro de escudos de frente sigue rebotando, como antes.
- La mesa de pruebas de la carga, sin arqueros por ahora.

Servidor de batallas: la causa de que se pararan en el borde era que `Bloque.penetra` se contaba desde que la lanza alcanzaba al enemigo (2 m de alcance y el radio del caballo): casi toda se iba en llegar al cuerpo, y con 1,5 m de la ligera no pasaban de la primera fila; y el `peso` que aparta duraba solo mientras el ancla se metía (un paso), así que los enemigos volvían a empujarlos. Ahora `penetra` suma `alcanceDe` y `radioDe`; `PENETRA` (`protocolo.ts`) pasa a 6 / 4,5 / 3 (carros / pesada / ligera); `Bloque.arrolla` deja el `peso` toda la carga; el golpe de impacto despide a su enemigo `REGLAS.impacto.empuje` (1,5 m); y el ancla frena en los últimos `impacto.frena` (2 m). La infantería no cambia. Pruebas en `pruebas/batallaCarga.test.ts`. docs §3.4.

## [0.271.36] — 2026-12-20 · Retirarse y recargar

Novedades:
- La caballería y los carros tienen un botón nuevo, «Retirarse y recargar» (tecla Y): salen del choque sin quedarse tanto rato recibiendo por la espalda, se alejan unos 35 m a galope, dan la vuelta y vuelven a cargar al mismo enemigo.
- Y un modo nuevo, «Cargar y volver» (tecla M): mientras está puesto lo hacen solos después de cada carga, golpe tras golpe.
- La mesa de pruebas de la carga usa solo tropas con figura propia.

Servidor de batallas: la orden `recargar` (`protocolo.ts`, rechazo `no_es_caballeria`) y el modo `volver` (`Bloque.cargaYVuelta`, al cliente como `cargaYVuelta`); `volver` (`reglas.ts`) le pone una orden de mover a la carrera 35 m lejos del enemigo con 1 s de desenganche y en la cola el ataque de vuelta (`Bloque.volviendo`: al llegar vacía `ignorar`, para que le cuente la carga); el modo la dispara al acabar cada carga. `PENETRA` pasa a `protocolo.ts` (la usa el cliente para saber cuáles son de caballería). Cliente de batalla: el botón y las teclas Y y M (`teclas.ts`), `conCaballeria` (`hud.ts`). Pruebas en `pruebas/batallaCarga.test.ts`. docs §3.4.

## [0.271.35] — 2026-12-20 · La carga de la caballería se mete en el enemigo

Novedades:
- La cuña es ahora una punta de flecha de verdad para todas las tropas: uno delante, dos detrás, tres detrás de esos…
- La caballería y los carros que llegan cargando dan un golpe de impacto al entrar y se meten en la formación enemiga apartando a los que pillan: los carros, unos 4,5 m; la caballería pesada, 3 m; la ligera, 1,5 m. En cuña se meten la mitad más.
- Tras meterse se reparten a pegar: ya no se quedan solos los dos de delante.
- Contra lanzas afianzadas o un muro de escudos de frente, la carga rebota: ni entra ni da el golpe de impacto.
- Una cuña que se queda parada sufre más por los flancos.

Servidor de batallas: `REGLAS.impacto` y `PENETRA` (`reglas.ts`): al empezar la carga, `Bloque.penetra` (0 si `paraLaCarga`) y el ancla sigue recta aunque esté trabada; `Bloque.impactados`, un golpe de impacto por hombre (`danoDeUno` con una cadencia entera); `taponar` (`pelea.ts`) aparta según el `peso` del grupo (10 la que se mete) y `RADIO_MAX` pasa a 1,2 (el del carro, que no se buscaba entero); `cerrarLinea`, en la caballería, cierran todas las filas; la cuña parada, ×1,25 por los flancos; `FORMACIONES.cuna`, en punta entera para todas (y se quita el caso de los carros en `columnasPara`). Mesa `?tipo=carga`. Pruebas en `pruebas/batallaCarga.test.ts`. docs/Analisis_Batallas_Bandidos.md §3.2 y §3.4.

## [0.271.34] — 2026-12-20 · Al choque: tirar o cargar

Novedades:
- Los carros de guerra y los jinetes escitas tienen un modo nuevo, «Al choque» (botón ⚔ o la tecla B): mientras está puesto no tiran, y al mandarles atacar cargan y van al cuerpo a cuerpo. Quítalo y vuelven a tirar.

Servidor de batallas: el modo `choque` (`MODOS`, `protocolo.ts`; `Bloque.alChoque`, que va al cliente) para las de `tiraYCarga` (`tirosDeTropa.ts`: carros y jinetes escitas): `blancoDeTiro` no tira (como Alt+clic, pero se queda puesto) y no se repliegan en escaramuza; `ponerModo` lo rechaza en las demás. Cliente de batalla: su botón en el riel (`modosDe`, `hud.ts`) y la tecla B (`teclas.ts`, libre desde 0.271.26). docs/Analisis_Batallas_Bandidos.md §3.2.

## [0.271.33] — 2026-12-20 · Carros más rápidos, lisos y con la cuña 1-2-3

Novedades:
- Los carros de guerra van tan rápido como la caballería ligera, andando y a la carrera.
- El carro ya no se mece al moverse: va liso, solo trotan los caballos.
- La cuña es en punta: una delante, dos detrás, tres detrás de esas… (con 6 carros, 1-2-3). Vale para todas las tropas que forman en cuña.

Cliente de batalla: el vaivén de andar de los soldados (`Soldado.alto` y `.balanceo`, `soldados.ts`, que sube, baja y mece la figura entera) también se aplicaba al carro: era el bamboleo; `vaLiso` (`figurasTropa.ts`) lo quita en `pintarBloques` (`vista.ts`) para el carro. La cuña de `sitios` crece de una en una (1, 2, 3…) en vez de dos en dos. Servidor de batallas: `VELOCIDAD_CARRO` = 84 (la de los exploradores a caballo y los jinetes asirios) sobrescribe en `datosDe` la del catálogo (30); `columnasPara` de los carros en cuña, las que pide la punta 1-2-3 (6 → 3 columnas).

## [0.271.32] — 2026-12-20 · Los carros de guerra tiran, cargan y forman en cuña

Novedades:
- Los carros de guerra llevan un arquero con arco compuesto: tiran flechas desde lejos y, cuando los mandas al cuerpo a cuerpo (Alt + clic derecho), cargan como la caballería.
- Cuentan como caballería: su carga pega fuerte y castigan más a las tropas de tiro, pero las lanzas les hacen más daño y una formación de lanzas afianzada les para la carga.
- Pueden formar en cuña, en punta de flecha.
- Forman más separados, y el carro ya no se bambolea al moverse.

Servidor de batallas: `combateDe` (`src/batalla/tirosDeTropa.ts`) añade a `carros_guerra` el tiro de `arqueros_compuesto` (alcance 55, precisión 60, munición 24; `TIRO_AÑADIDO`) y la flecha (`TIROS`); lo usan `datosDe` (y con él las jabalinas como habilidad), la ficha del cliente (`deTiro`) y la de la escuadra (`htmlDetalle`). En `reglas.ts`, los carros cuentan como caballería en la carga y las bonificaciones (`deCaballeria`) y no tienen el cuerpo a cuerpo mínimo de las de tiro; en cuña, `columnasPara` les da la punta de flecha entera (2·⌈√n⌉ − 1 columnas); `batalla.ts` les añade la cuña a las permitidas; `SEPARACION_CARRO` pasa a 3,5 × 4,5 m. `sitios` (`soldados.ts`): en cuña, las filas nunca más juntas que las del servidor. Cliente de batalla: el combatiente del carro, arquero con el arco y el carcaj de los arqueros de arco compuesto; el carro no bota (`ponerPosturaMontada`, `bota`), los caballos trotan. Mesa `figuras`: 6 carros. Pruebas en `pruebas/batallaCarros.test.ts`; docs/Analisis_Batallas_Bandidos.md §3.2.

## [0.271.31] — 2026-12-20 · Los carros de guerra, a su tamaño

Novedades:
- Los carros de guerra ya tienen figura propia en la batalla: dos caballos blancos tirando de un carro de dos ruedas, con el auriga y el guerrero de casco y lanza de pie dentro.
- Los carros ocupan en el campo lo que ocupa un carro de verdad: forman más separados y no se meten unos en otros ni en el enemigo al chocar.

Servidor de batallas: los carros (`CARROS` en `reglas.ts`) forman con `SEPARACION_CARRO` (2,6 × 3,6 m como poco, como `SEPARACION_MONTADA` de las montadas, que pasa a ser `{ lateral, filas }`; `colocacion` y `ensanchada` reciben la separación mínima, `separacionDe(tropa)`), y su hombre tiene `RADIO_CARRO` = 1,2 m (`hombres.ts`; `radioDe`) al moverse, apartarse y pelear. Su velocidad sigue siendo la del catálogo (30): no cuentan como montados para la carga ni las bonificaciones. Cliente de batalla: `figuraCarro` en `figurasTropa.ts`, en metros como el caballo (dos caballos de `GM` en blanco con sus patas, la caja y las ruedas, la lanza del tiro, los dos hombres y el casco del combatiente, y la lanza en `MANO_CARRO`), con la postura de los montados (`ponerPosturaMontada` recibe la mano). Prueba `pruebas/batallaCarros.test.ts`. Mesa `figuras`: los carros en el centro, la milicia y los exploradores a caballo. docs/Analisis_Batallas_Bandidos.md §3.2 y docs/Batallas_Por_Individuos.md.

## [0.271.30] — 2026-12-20 · Figura de los arqueros de arco compuesto

Novedades:
- Los arqueros de arco compuesto ya tienen figura propia en la batalla: el arco más corto, en forma de M, oscuro y con las puntas claras vueltas hacia delante, el casco de bronce y el coselete de cuero.

Cliente de batalla: `arqueros_compuesto` en `PIEZAS` de `figurasTropa.ts` (`G.arcoRecurvo`, brazos hacia atrás en cuero, `G.arcoPuntas` en hueso vueltas hacia delante y `G.arcoRecurvoCuerda`, hechos con `tramo`; `G.carcaj` y `G.plumas` de los arqueros; `G.casquete` en bronce; `G.coraza` en cuero). La flecha con estela, como los demás arcos. Mesa `figuras`: la nueva en el centro, la milicia y el muñeco (carros de guerra).

## [0.271.29] — 2026-12-20 · Figura de los jinetes asirios

Novedades:
- Los jinetes asirios ya tienen figura propia en la batalla: caballo negro con una manta roja a los costados y el jinete con el casco cónico de bronce y la lanza.

Cliente de batalla: `jinetes_asirios` en `CABALLERIA` de `figurasTropa.ts`, con pelaje negro y `señas` nuevas para las montadas (piezas de más que botan con el caballo): `GM.gualdrapa` en `MAT.crin` y `GM.cascoConico` en bronce; la lanza de la base. Mesa `figuras`: la nueva en el centro, la milicia y el muñeco (arqueros de arco compuesto).

## [0.271.28] — 2026-12-20 · Figura de los hequetai

Novedades:
- Los hequetai ya tienen figura propia en la batalla: la armadura de bronce con el cuello alto y las hombreras anchas, el casco con la cresta roja y la espada larga, sin escudo.

Cliente de batalla: `hequetai` en `PIEZAS` de `figurasTropa.ts` (`G.coraza`, `G.cuelloAlto` y `G.hombreras` en bronce, la panoplia de Dendra; `G.casquete` en bronce con `G.cresta` en `MAT.crin`, rojo nuevo; `G.espadaLarga` en bronce); el tajo de los espadachines (`ARMA`: reposo −0,1, golpe 1,5). Mesa `figuras`: la nueva en el centro, la milicia y el muñeco (honderos rodios); el rival, hacheros armados.

## [0.271.27] — 2026-12-20 · Figura de los shardana

Novedades:
- Los shardana ya tienen figura propia en la batalla: el casco de bronce con dos cuernos grandes y una bola en lo alto, el escudo redondo de cuero y la espada larga de bronce.

Cliente de batalla: `shardana` en `PIEZAS` de `figurasTropa.ts` (`G.casquete` en bronce, `G.cuernos`, dos medias lunas de toro abierto a los lados, `G.bolaCasco`; `G.escudoRedondo` en cuero con `G.rodelaBollon`; `G.espadaLarga` en bronce); el tajo de los espadachines (`ARMA`: reposo −0,1, golpe 1,5). Mesa `figuras`: la nueva en el centro, la milicia a un lado y el muñeco (hequetai) al otro; el rival, guerreros filisteos.

## [0.271.26] — 2026-12-20 · Afianzarse ya no es una orden

Novedades:
- Las tropas de lanza se afianzan solas: paradas en línea (o en muro de escudos, si lo tienen) y con todos sus hombres en su sitio. Lo pierden al moverse, al cambiar de formación o al huir.
- Ya no hay botón ni tecla para afianzarse; se ve en la carta (⛨) y en la ficha de la escuadra («Afianzados»).

Servidor de batallas: `afianzada` pasa a ser un estado que se calcula en cada paso (`afianzarse` en `reglas.ts`, tras mover a los hombres): tropa de `TROPAS_DE_LANZA`, orden quieto sin cola, en `linea` o `muro_escudos`, sin cambiar de formación ni desbandada, y la gana con todos sus hombres a `EN_SU_SITIO` = 0,3 m o menos de su hueco; peleando la conserva. Fuera la orden `{ afianzar }` del protocolo, el rechazo `no_puede_afianzar`, la función `afianzar`, la tecla B (`teclas.ts`), el botón ⛨ del riel y `afianzablesDe` (`hud.ts`); la ficha (`htmlDetalle`) dice «Afianzados». Mismos efectos. docs/Analisis_Batallas_Bandidos.md §3.4.

## [0.271.25] — 2026-12-20 · Figura de los guerreros filisteos

Novedades:
- Los guerreros filisteos ya tienen figura propia en la batalla: la corona de plumas alrededor de la cabeza, el escudo redondo de madera con su bollón y la espada larga de hierro.

Cliente de batalla: `guerreros_filisteos` en `PIEZAS` de `figurasTropa.ts` (`G.coronaPlumas`, diez plumas tiesas en corro sobre una cinta de bronce; `G.escudoRedondo` en madera con `G.rodelaBollon`; `G.espadaLarga` de hierro); el tajo de los espadachines (`ARMA`: reposo −0,1, golpe 1,5). Mesa `figuras`: la nueva en el centro, la milicia a un lado y el muñeco (shardana) al otro; el rival, espadachines de bronce.

## [0.271.24] — 2026-12-20 · La estela de las flechas sigue su arco

Novedades:
- La estela de las flechas ahora dibuja el camino que acaba de recorrer cada flecha, curvada como su vuelo, y es de un blanco brillante que se apaga hacia la cola: una andanada deja sus arcos en el aire.

Cliente de batalla (`piedras.ts`): la estela ya no es una raya recta detrás de la flecha sino `TRAMOS` = 8 trozos rectos sobre la parábola del vuelo, del punto de la flecha hacia atrás hasta el último `ESTELA_K` = 30 % del vuelo; blanco con mezcla aditiva (suma luz) y el brillo de cada tramo por instancia (`instanceColor`, de 0,9 junto a la flecha a casi nada en la cola). Sigue por instancias (8 por flecha, capacidad fija) y sin crear objetos por flecha ni por fotograma.

## [0.271.23] — 2026-12-20 · Estela de las flechas

Novedades:
- Las flechas dejan una estela clara detrás mientras vuelan, que se desvanece hacia la cola. Las piedras y las jabalinas no la llevan.
- La flecha que falla ya no levanta la nube de polvo al caer; las piedras y las jabalinas sí.

Cliente de batalla (`piedras.ts`): estela por instancias (`estelas`, una caja de 1 m estirada a lo volado hasta `ESTELA_M` = 5 m, con la transparencia en el color de sus vértices: 0,5 junto a la flecha y 0 en la cola), solo de las flechas; las flechas no levantan polvo. Los vuelos y las nubes pasan a reservas fijas reutilizadas (1024 y 512, el vivo que acaba se cambia por el último; lleno, se recicla el que más ha volado o la nube más vieja): ni `lanzar` ni `actualizar` crean objetos, y `lanzarDisparos` (`vista.ts`) reutiliza dos vectores. Medido en la mesa con dos bloques de arqueros tirándose (F10): `pintarBloques` 0,1 ms antes y después; lo de los proyectiles ya era poco, la reserva quita su basura.

## [0.271.22] — 2026-12-20 · Figura de los arqueros y flechas en el aire

Novedades:
- Los arqueros ya tienen figura propia en la batalla: el arco corto en la mano izquierda y el carcaj con sus plumas a la espalda, sin escudo ni armadura.
- Los arqueros ya no tiran piedras: se ve volar cada flecha, fina, con sus plumas, de punta y en un arco alto.

Cliente de batalla: `arqueros` en `PIEZAS` de `figurasTropa.ts` (`G.arco`, un toro abierto combado hacia delante, `G.arcoCuerda`, `G.carcaj` y `G.plumas`, todas fijas: sin arma que se mueva). Proyectil `flecha` en `TiroDeTropa` (`tirosDeTropa.ts`) para todos los de arco (arqueros, de arco compuesto, escitas, inmortales y jinetes escitas); en `piedras.ts` las que vuelan de punta (jabalina y flecha) van cada una en su `InstancedMesh` (`dePunta`); la flecha, astil de 0,9 m con punta y plumas en cruz, más gruesa que de verdad para verla, en el arco alto de siempre. Tiro continuo como antes. Mesa `figuras`: los arqueros en el centro, la milicia a un lado y el muñeco (guerreros filisteos) al otro; el rival, arqueros.

## [0.271.21] — 2026-12-20 · Las jabalinas, una habilidad

Novedades:
- Los escaramuzadores con jabalina ya no tiran solos: con el botón «Lanzar jabalinas» (tecla L) todos lanzan a la vez al enemigo que tengan a tiro.
- Tienen tres lanzamientos y no pueden lanzar otra vez hasta que caen las jabalinas que van por el aire; después pelean cuerpo a cuerpo, y el suministro se las repone.
- Se ve cómo cada uno suelta la jabalina de la mano y cómo se va vaciando el haz de la espalda.

Servidor de batallas: `lanzarJabalinas` y `blancoDeJabalinas` en `reglas.ts` (orden `{ jabalinas: true }`, rechazos `sin_jabalinas` y `sin_blanco`): la de `LANZAMIENTOS` (`tirosDeTropa.ts`, hoy `escaramuzadores_jabalina` = 3) no tira en el paso de tiro salvo con `andanada`, y entonces lanza una por hombre (`disparar` recibe cuántos); `datosDe` pone sus lanzamientos como su `municion`. La IA la manda sola con un blanco a tiro. Cliente: botón ➶ en el riel (`conJabalinas` en `hud.ts`) y tecla L (`teclas.ts`); la figura (`ponerPostura` con `Jabalinas`) esconde la de la mano mientras vuela la suya (`vuelaHasta` en `vista.ts`) y el haz enseña las que quedan sin la de la mano. Peltastas, peltastas de Ifícrates y agrianos siguen como antes. docs/Analisis_Batallas_Bandidos.md §3.5.

## [0.271.20] — 2026-12-20 · Escaramuzadores con jabalina: figura y jabalinas en el aire

Novedades:
- Los escaramuzadores con jabalina ya tienen figura propia en la batalla: un haz de jabalinas a la espalda y una en la mano, que blanden sobre el hombro al tirar.
- Las tropas de jabalina ya no tiran piedras: se ve volar cada jabalina, de punta, y más tendida que la piedra de la honda.

Cliente de batalla: `escaramuzadores_jabalina` en `PIEZAS` de `figurasTropa.ts` (`G.hazJabalinas`, `G.jabalinaAsta`, `G.jabalinaPunta`); al tirar, las de `DE_JABALINA` (también peltastas, peltastas de Ifícrates y agrianos, cuando tengan figura) la blanden a la altura del hombro (`MANO_JABALINA`) en vez de voltear la honda. Proyectil propio: `proyectil` en `TiroDeTropa` (`tirosDeTropa.ts`; las flechas, de momento, piedras) y `Piedras.lanzar` recibe el tiro: las jabalinas van en su propio `InstancedMesh` (asta de 1,8 m y punta, más gruesas que de verdad para verlas de lejos), orientadas por la tangente del arco, con un arco más bajo que la piedra (`ARCO_JABALINA` 0,12 por metro frente a 0,18). Mesa `figuras`: la nueva en el centro, la milicia a un lado y el muñeco (guerreros filisteos) al otro; el rival, escaramuzadores con jabalina, para ver el tiro de los dos lados.

## [0.271.19] — 2026-12-20 · Figura de los hacheros armados

Novedades:
- Los hacheros armados ya tienen figura propia en la batalla: el hacha doble de bronce de mango largo, con sus dos hojas abiertas en mariposa, coraza y casco redondo de bronce.

Cliente de batalla: `hacheros_armados` en `PIEZAS` de `figurasTropa.ts` (`G.coraza`, `G.casquete` en bronce, `G.labrysMango` y `G.labrysHojas`, un perfil de mariposa extruido); golpe de tajo amplio (`ARMA`: reposo 0,1, golpe 1,7). Sin formaciones propias. Mesa `figuras`: la nueva en el centro, la milicia a un lado y el muñeco (escaramuzadores con jabalina) al otro.

## [0.271.18] — 2026-12-20 · Figura de los lanceros pesados micénicos

Novedades:
- Los lanceros pesados micénicos ya tienen figura propia en la batalla: un escudo de torre que los tapa del hombro a la rodilla, el casco alto y blanco de colmillos de jabalí y la lanza larga, que bajan al frente al luchar.

Cliente de batalla: `lanceros_pesados` en `PIEZAS` de `figurasTropa.ts` (`G.escudoTorre` en `MAT.buey`, `G.cascoColmillos` en `MAT.hueso`, la lanza de la milicia) y en `DE_LANZA`. Sin formaciones propias. Mesa `figuras`: la nueva en el centro, la milicia a un lado y el muñeco (hacheros armados) al otro.

## [0.271.17] — 2026-12-20 · Figura de los espadachines de bronce

Novedades:
- Los espadachines con espadas y escudos de bronce ya tienen figura propia en la batalla: casco cónico y escudo redondo grande, los dos de bronce, y la espada en alto.

Cliente de batalla: `espadachines_bronce` en `PIEZAS` de `figurasTropa.ts` (`G.cascoConico`, `G.escudoRedondo` y la espada de los de cobre en `MAT.bronce`); el mismo tajo que los de cobre. Sin formaciones propias. Mesa `figuras`: la nueva en el centro, la milicia a un lado y el muñeco (lanceros pesados) al otro.

## [0.271.16] — 2026-12-20 · Figura de los hacheros ligeros

Novedades:
- Los hacheros ligeros ya tienen figura propia en la batalla: un hacha de bronce de una mano con hoja en media luna, una rodela de cuero en el brazo izquierdo, bandolera y una cinta en la cabeza; nada que ver con el hacha de trabajo y la piel de los leñadores.

Cliente de batalla: `hacheros_ligeros` en `PIEZAS` de `figurasTropa.ts` (`G.bandolera`, `G.rodela` con `G.rodelaBollon`, `G.hachaGuerraMango` y `G.hachaGuerraHoja`, media luna de un cilindro partido); golpe de tajo como los leñadores (`ARMA`: reposo 0,2, golpe 1,6). Sin formaciones propias. Mesa `figuras`: la nueva en el centro, la milicia a un lado y el muñeco (espadachines de bronce) al otro.

## [0.271.15] — 2026-12-20 · Figura de los espadachines de cobre

Novedades:
- Los espadachines de espada corta de cobre ya tienen figura propia en la batalla: casquete y cinto de cuero, y la espada de cobre rojizo en alto, sin escudo.

Cliente de batalla: `espadachines_cobre` en `PIEZAS` de `figurasTropa.ts` (`G.casquete`, `G.cinto`; espada de empuñadura, guarda y hoja en `MAT.cobre`, algo más larga y gruesa que una de verdad para que se vea de lejos); la llevan casi vertical y golpean de tajo (`ARMA`: reposo −0,1, golpe 1,5). Sin formaciones propias. Mesa `figuras`: la nueva en el centro, la milicia a un lado y el muñeco (hacheros ligeros) al otro.

## [0.271.14] — 2026-12-20 · Figura de los lanceros con escudo de mimbre

Novedades:
- Los lanceros con escudo de mimbre ya tienen figura propia en la batalla: lanza larga y un escudo de mimbre trenzado en el brazo izquierdo.

Cliente de batalla: `lanceros_mimbre` en `PIEZAS` de `figurasTropa.ts` (escudo `G.mimbre` con tres tiras de trenzado unidas en una pieza, la lanza de la milicia); al luchar baja la lanza al frente como la milicia (`DE_LANZA`). Sin formaciones propias: forma como las tropas sin figura. Mesa `figuras`: la nueva junto a la milicia y al muñeco de siempre.

## [0.271.13] — 2026-12-20 · La batalla, más ligera

Novedades:
- El terreno lejano, fuera de la zona de batalla, se dibuja con menos detalle: la mitad de trabajo para la tarjeta gráfica, sin que se note.
- En el panel de teclas (⌨) puedes elegir la calidad de la imagen: Alta, Media o Baja. Si la batalla va a tirones en tu equipo, la Media o la Baja la aligeran.

Cliente de batalla: el F10 enseña los ms de CPU de cada parte (`medir` en `rendimiento.ts`: render, pintarBloques, minimapa, huecos, mensaje con JSON.parse, hud). Suelo basto fuera del área jugable y 16 m de margen (`indicesDelSuelo` en `vistaCampo.ts`: abanicos de 4 × 4 celdas cosidos a lo fino, sin rendijas): de 2,57 a 1,00 millones de triángulos por fotograma en la mesa `muchas` y de 4,05 a 2,01 en el saqueo de pueblo. Medido en un Chrome con ventana y la GPU del PC (RTX 4080 SUPER) sin límite de fps: 1,8 ms por fotograma quieto, 2,7–3,3 ms en combate (15 contra 15); ahí la GPU no limita, así que los fps no cambian: la ganancia es para gráficas flojas. Calidad (`CALIDADES` en `vistaCampo.ts`, guardada en `bronzeage.calidad`): Alta, como hasta ahora (hasta 2 píxeles por píxel, con suavizado); Media, hasta 1,25 (en pantalla de doble densidad, 2,6 veces menos píxeles); Baja, 1 y sin suavizado (4 veces menos, el suavizado en la próxima batalla). En la RTX 4080 a doble densidad las tres dan lo mismo (≈600 fps, 1,65 ms): no la limitan los píxeles. Soldados (`pintarBloques`): el que está igual que en el fotograma anterior no se recoloca ni se pone en postura, y `ponerPostura` gira el arma de una vez (y no la de rodillas apagada): en combate, de 1,10 a 0,95 ms por fotograma y de 2,0 a 1,1 s de `setFromEuler` en 20 s. Los aros, abanicos y bandas del suelo, de una pasada (`forceSinglePass` en `SOBRE_EL_SUELO`, la ruta y los gizmos): three.js pinta lo transparente de dos caras en dos pasadas y rehacía su programa en cada una, en cada fotograma; quieto, de 1,73 a 1,53 ms por fotograma y de 75 a 67 llamadas de dibujo (en combate, de 91 a 78).

## [0.271.12] — 2026-12-20 · Mando de batalla: grupos, carros y lanzas afianzadas

Novedades:
- Al guardar un grupo con Mayús y un número, sus cartas se juntan en la barra con su número; y puedes arrastrar cualquier carta de tropa por la barra para ordenarlas a tu gusto: si la sueltas dentro de un grupo, se une a él, y si la sacas de su grupo, sale. Los carros van siempre aparte, a la derecha.
- En las batallas de caravana, los carros que controlas salen en la barra de tropas y se eligen con el recuadro junto a tus tropas: el clic derecho los lleva adonde mandes.
- Con aliados en tu bando, los carros se manejan por turnos: mientras uno tiene un carro elegido solo él lo manda, y los demás ven en su carta quién lo tiene; en cuanto lo suelta, lo puede coger otro.
- «A la carrera» (la C o el botón ») solo hace correr a las tropas que tienes elegidas, también si la pulsas justo después de darles la orden.
- Las tropas de lanza pueden afianzarse (tecla B) paradas en línea: pegan más fuerte, a varios enemigos a la vez, también desde la segunda fila, y frenan la carga de la caballería que les llega de frente.
- Las lanzas hacen más daño a los jinetes, y la caballería a los arqueros y honderos.
- Ya no se puede atravesar al enemigo: una tropa bien puesta tapa una puerta o un camino.
- La zona para colocar tus tropas antes de dar «Listo» es mucho más grande.
- Mandar mover a tus tropas ya no deja el juego parado un momento, aunque lleves muchas.

Servidor de batallas: orden propia por bloque en `ordenar` (la de atacar se compartía y la C cambiaba la de todas); `chocaConEnemigo` en `andar` (el que huye no se para); `REGLAS.despliegue` 200 × 100; brace (`afianzar`, `REGLAS.brace`, `blancosDe` en `pelea.ts`, `TROPAS_DE_LANZA`) y `REGLAS.bonos` en `danoDeUno`. Cliente: orden de cartas (`ordenDeCartas`, `juntarGrupo`, `moverCarta` en `seleccion.ts`), carta de carro (`htmlCartaCarro`), `carrosElegidos`, «corre la próxima» atado a la selección (`mismaSeleccion`), tecla B y botón ⛨. Carros por turnos: acción `carros` (los que tiene elegidos el jugador) con `elegirCarros`, `Carro.tiene` / `CarroVisto.tiene`, rechazo `carro_ocupado` en `moverCarro`, se sueltan al desconectarse; Ctrl+A elige también tus carros; la C cuenta como en marcha las que acaban de recibir orden (`enMarchaDe` con `recien`); las cartas de carro, tan altas como las de tropa. El punto del suelo bajo el ratón (`rayoAlSuelo`, por las alturas del campo) en vez del rayo contra la malla del suelo: 85 ms por rayo, dos por clic derecho y uno por cada movimiento del trazo; ahora menos de 2 ms. Mesa `muchas` (15 por bando). Barra: los carros fijos a la derecha (no se arrastran), la carta arrastrada sigue al ratón sujeta a la barra, y al soltarla `gruposAlSoltar` la une al grupo en cuyo tramo cae o la saca del que deja. Mesa: `brace` (lanzas contra caballería) y `caravana-dos` (un aliado en otra pestaña con `?como=aliado`). `batallaIaFin` «grande-15x15» sin tropas de tiro (Víctor, 2026-12-20: los tiradores sin munición se persiguen y la batalla acaba por tiempo).

## [0.271.11] — 2026-12-20 · El terreno del mundo alrededor de tus plazas

Novedades:
- Al entrar en una plaza, pueblo, aldea, avanzada o campamento ves el terreno de verdad alrededor: sus lomas, árboles, caminos y ríos, que acaban en niebla.
- La ciudad se asienta sobre el relieve: cada edificio en su terraza, la muralla siguiendo el terreno y las granjas de las afueras en su rellano.
- Fuera los adornos sueltos (huertos, patios, rediles, almiares): entre las casas se ve el terreno del mapa. En las batallas de aldea ya no estorban.
- Construir varias cosas seguidas ya no congela la pantalla, y entrar en una ciudad grande tampoco: el terreno aparece un momento después.
- Una sola ventana de almacén en todas partes: también al salir de una plaza de tu Facción que no es la tuya y en «Lo que llevas».
- La tira de lo que llevas ya no enseña un «caben» de antes de tu última orden.

Terreno (`ciudad3d/vista.ts` `ponerTerreno`/`rehacerTerreno`, `SOBRE_EL_RELIEVE` encendido; `ciudad3d/aplanado.ts` y `aplanado.worker.ts`; `batalla/campo/aldea.ts` `aplanarHuellas`; `batalla/vistaCampo.ts` `terrenoDelCampo`, `rehacerFilasDelSuelo`, pendiente media 5×5 para el paso a roca); relleno de celdas libres borrado (`relleno.ts`); almacén único (`ui/almacenPuerta.ts`, `panelColumna` con `htmlTiraDeCarga`; fuera `htmlCarro`/`cablearCarro`).

## [0.271.10] — 2026-12-19 · Almacén con flechas, la tropa del mercenario y su renombre

Novedades:
- El Almacén del mundo se maneja como Salir al mundo: tu carro frente al almacén, con flechas y arrastre, y arriba las pestañas «Plaza ↔ carro» y «Personal ↔ carro» (si tu almacén personal está en esa plaza). Cada flecha se aplica al momento; si una no se puede usar, sale apagada y dice por qué.
- Al salir o convocar, un mercenario de tu Séquito enseña solo las tropas con las que sale de verdad: las de su loadout fijado o, sin él, las que caben en su Liderazgo.
- Al armar un loadout en tu Base la lista ya no vuelve arriba en cada cambio.
- La carta del mercenario lleva una barra de renombre con lo que falta para el siguiente rango; «rango máximo» solo sale en el último.

Almacén (`ui/almacenPuerta.ts` sobre `ui/cargaDeSalida.ts` en modo «al momento»; fuera el borrador con «Confirmar»); tropa del mercenario (`ui/sequitoLleva.ts` `escuadrasQueLleva`, copia de `conducta::que_lleva`); scroll de la Base (`invalidar(el, conservarScroll)` en `ui/repintado.ts`, ámbito por pestaña); renombre (`ui/mercenarios.ts`, tope del rango siguiente desde el bloque `MERCENARIOS_CONTRATO` si la ficha no lo trae).

## [0.271.9] — 2026-12-19 · Detalles del cliente: Séquito, forja, plaza, salida y mapa

Novedades:
- Séquito: la pestaña de cada mercenario se llama «Tropas»; sus escuadras van en cartas, cada una con su marca de loadout y su botón para reponerla, y arriba «Reponer todo». La ficha enseña su renombre y cuánto le falta para el siguiente rango.
- Forja: lo que llevas en la mochila se puede poner o usar desde la tienda.
- Los avisos de los Aedas dan el precio en monedas de verdad.
- Ficha de edificio más corta: lo que hace ahora, «Cambiar receta», el bloque para mejorarlo (con lo que falta) y «Detalle» con todas las recetas y la información del edificio.
- Blasón: las cuentas de población dicen cuánta gente cabe (diez cuentas, la casa llena; en rojo, la que sobra); «rinde como» abre una explicación con los niveles y lo que falta para recuperarse; los letreros de los efectos ya no se cortan.
- Salir al mundo: tu carro frente al almacén con flechas, y arriba la tira de lo que llevas y lo que cabe. Lo que ya llevas vuelve al almacén de la plaza; en tu campamento, se vacía el carro entero.
- Convocar: se ven las tropas de los mercenarios de tu Séquito y las de los que van contigo, y cuentan en la velocidad del ejército.
- Bandidos: la ficha del campamento dice cuántos te quedan hoy con botín entero y cuándo vuelve; al elegirlos se ve su alcance de asalto a caravanas.
- En el mapa solo se ve punteada tu ruta.
- La plaza en 3D acaba en niebla en el borde del mundo.

Séquito (`ui/sequito.ts` htmlTropas con cartas `.seq-esc`, `ayudaRenombre` en `ui/mercenarios.ts`); forja (`ui/armeria.ts` con `accionesDe`); Aedas (`ui/aedas.ts`, milésimas /1000); ficha de edificio (`ui/vistaCiudad.ts` ficha pequeña + `htmlOrdenesDeEdificio` + ventana 'edificio' `htmlDetalleEdificio`); blasón (`ui/hudPlaza.ts` sarta sobre el tope, botón «rinde como», tip flotante 'efecto'; `ui/ventanaNivel.ts` `htmlExplicacionRinde`); carga al salir (`ui/cargaDeSalida.ts` reescrito: flechas, arrastre, tira; `dejarEnPlaza` en plaza y `vaciarCarro` en campamento, shortcut: por recurso en campamento pide orden del motor); convocatoria (`ui/convocatoria.ts` séquito, héroes a la vista y `escuadrasContigo`); bandidos (`ui/cupoBandidos.ts`, alcance 7 u con shortcut hasta que lo mande el motor); rutas ajenas fuera (`mundo3d/vista.ts`, `render.ts`); borde del mundo (`ciudad3d/vista.ts` `fijarMundo`, niebla y cámara limitada). CSS en `src/estilos/detalles*.css`.

## [0.271.8] — 2026-12-17 · Lo malo de la plaza, en su blasón

Novedades:
- Dentro de la plaza, la escasez, el hambre, la recuperación y la ocupación salen en la carta del blasón, bajo la población, con su punto rojo, como la protección sale con el verde. Arriba ya no se repiten.
- Si no caben todos en la carta, se ven los primeros (antes los malos) y un «+N»; al pasar por encima dice cuáles faltan.

`efectosDePlaza` (ui/hudPlaza.ts) suma los estados de `comida` y pone primero los en contra; `recortarEfectos` deja los que caben y el «+N»; `htmlEstados` (ui/estados.ts) deja fuera los de la plaza cuando se ve su blasón.

## [0.271.7] — 2026-12-17 · La barra de comida de arriba dice lo mismo que el Estado

Novedades:
- La barra de comida de la plaza (arriba y en la pestaña Plazas de la Facción) marca ya lo que come la plaza, igual que «Cómo come la plaza» en el Estado: si hay escasez, el marcador baja a su color.
- Al pasar por encima ya no dice «Nutrición 100» cuando falta comida: dice el estado y cuánto come, por ejemplo «Hambruna · 32 %».

`svgBarraNutricion` (ui/raciones.ts) pinta la cobertura media sobre los cortes de `ESTADO_ALIMENTARIO.estados` (la escala de `htmlComoCome`) en vez de la nutrición; fuera el candado del umbral de recuperación de la barra (sigue en el letrero y en los estados).

## [0.271.6] — 2026-12-17 · Mercado: cada orden con su total

Novedades:
- En el Mercado, cada compra o venta que tienes en pie enseña solo lo que queda por pagar o cobrar en total, sin el precio de cada unidad (sigue al abrirla).
- Las cifras grandes llevan puntos de millar y ya no se salen de la tarjeta: si no caben, el plazo pasa a la línea de abajo.

`ficha` (ui/panelMercado.ts): fuera el span del precio unitario, total con `miles`; `.orden-ficha-datos` con `flex-wrap` y título y total recortados con puntos suspensivos como último recurso.

## [0.271.5] — 2026-12-17 · El rebaño de la aldea ganadera, de un vistazo

Novedades:
- En el resumen de la aldea ganadera, el rebaño se ve como un vaso pintado: cada vaca en su corral, la raya roja del pie de cría y las que faltan para llegar a ella.
- Dice en cada momento qué está pasando: si el rebaño aún se está rehaciendo y solo da leche, si ya se sacrifica lo que nace (piel y carne) o si el almacén está lleno.

`htmlRebano` (ui/pueblos.ts) sustituye la barra del rebaño en `htmlResumenPueblo`; las cabezas se reparten entre corrales solo para pintarlas.
Va con el motor f2a64a1 (PR #109: los corrales nuevos traen su pie de cría al subir de nivel y sin pie no se promete piel ni carne).

## [0.271.4] — 2026-12-16 · Batallas: la ruta de cada orden se desvanece

Novedades:
- La banda verde y los círculos que salen al dar una orden se desvanecen poco a poco en vez de desaparecer de golpe.

`pintarDestinos`: opacidad de la banda y los anillos por `FUNDIDO_MS` (0,7 s) al final de `RECIEN_MS` (ahora 1,8 s); con Espacio, entera.

## [0.271.3] — 2026-12-16 · Batallas: se ve adónde va cada orden

Novedades:
- Al dar una orden de mover o atacar, se ve un momento la banda verde con su flecha hasta el destino y, si es de mover, dónde acabarán tus hombres.
- El cursor se convierte en una espada al pasar sobre una tropa enemiga o su bandera, y en una mano sobre las tuyas.

`pintarDestinos` (vista.ts) pinta, además de con Espacio, la ruta de las que acaban de recibir una orden de mover o atacar durante `RECIEN_MS`;
`CURSOR_ESPADA` (SVG en data URL) con `bloqueEn` en el `pointermove`.

## [0.271.2] — 2026-12-16 · Batallas: vuelta al mapa sola al acabar

Novedades:
- Al acabar una batalla, la pantalla de victoria o derrota te devuelve sola al mapa a los 10 segundos; el botón cuenta los que quedan y puedes volver antes.

`acabar` (vista.ts): cuenta atrás de `VOLVER_EN_S` en el botón, que al llegar a 0 hace lo mismo que pulsarlo.

## [0.271.1] — 2026-12-16 · Batallas: devolver lo prestado y correr con la C

Novedades:
- Si un aliado te ha prestado escuadras, ahora puedes devolvérselas con el botón «Devolver» de la barra de abajo.
- El nombre de quién manda o de quién es una escuadra prestada sale abajo en su carta y ya no tapa los iconos de arriba.
- La C y el botón » hacen correr a las escuadras elegidas que ya van de camino, y las vuelven al paso si ya corrían.
- Todas las escuadras que mandas llevan la bandera amarilla, también tus mercenarios y las prestadas.

`recuperar` vale también para el aliado que la manda (la devuelve); acción nueva `aLaCarrera` (`aCorrer`: cambia `correr` de la orden y la cola). La
etiqueta `.bc-mando` va abajo, en el sitio de `.bc-nivel`; el botón de ceder lleva «Ceder» bajo el icono. Bandera: relación `tuyo` para todo lo de
`tuyos`; el color del modelo, igual que antes.

## [0.271.0] — 2026-12-16 · Batallas: ceder el mando de tus escuadras a un aliado

Novedades:
- En batalla puedes ceder el mando de tus escuadras a un aliado de tu bando: elígelas y pulsa 🤝 en la barra de abajo. Siguen siendo tuyas.
- Tu aliado las mueve y las lanza al ataque, pero solo tú puedes retirarlas. Las recuperas cuando quieras con un clic en su carta.
- Si tu aliado se desconecta, las escuadras vuelven a ti al momento.

Servidor de batallas: acciones `ceder { a }` y `recuperar` (rechazos `no_es_aliado` y `solo_el_dueno`); `Bloque.cedidaPor` guarda al dueño y el
mando pasa al aliado; al cerrarse la conexión del aliado, `devolverCedidos`. El campo lleva `heroe` (tu héroe; antes se deducía de los bloques
que mandas, que ya no vale) y `BloqueVisto.cedida { de, a }` en los de tu bando. Ni motor ni contrato. Docs: Analisis_Batallas_Bandidos.md §3.8 y §4.3.

## [0.270.5] — 2026-12-16 · La tira del grupo se pliega

Novedades:
- La tira del grupo se puede plegar hacia la izquierda con su lengüeta y volver a sacar; se acuerda de cómo la dejaste.
- En el móvil la tira del grupo no sale.
- La tira solo dice dónde está un compañero cuando está en batalla.
- La ventana del chat ya no oscurece el botón «Salir al mundo» que tiene debajo.

`capaSocial.tiraDelGrupo`: la capa lleva las fichas (`.tira-grupo-fichas`) y la lengüeta (`.tira-grupo-lengueta`), que pone `.plegada`
(`translate(-100% - 16px)`) y lo guarda en `localStorage` (`bronzeage.tiraGrupo.plegada`). En el móvil (las mismas consultas que el resto del
cliente: apaisado bajo 520 px o vertical bajo 700 px, con dedo) no se ve. `htmlTiraDelGrupo` deja la plaza y el mapa y pierde `nombreDePlaza`.
`.chat-tablilla`: el marco de `--placa` con una sombra de 10 px en vez de 55.

## [0.270.4] — 2026-12-16 · El chat y la tira del grupo no tapan las ventanas

Novedades:
- Con una ventana abierta (Facción, Base personal, Compañía o las del mapa), el chat y la tira del grupo se apartan y vuelven al cerrarla.

Una regla de `estilos/chat.css`: con un `.jugador-panel` o un `.mapa-panel` sin `hidden`, `.chat-raiz` y `.tira-grupo-capa` no se ven (los dos
están a la izquierda, como esas ventanas). «Susurrar» de Compañía ya cerraba la ventana antes de abrir el chat.

## [0.270.3] — 2026-12-16 · Chat de dentro del campamento y mercenarios en la tira del grupo

Novedades:
- Dentro de un campamento de mercenarios, un pueblo o una avanzada tienes su propio canal para hablar con los que están ahí, con el nombre del sitio en la pestaña.
- La tira del grupo enseña, bajo cada héroe y un poco metidos, los mercenarios que lleva, con el escudo de su rango, su nombre y su nivel.

Sobre el contrato del motor 13851fe (nucleo 0.119.0, contrato 0.77.0, servidor 0.12.0; sin partida nueva): el canal de plaza es ya el de cada sitio con
interior (`Lugar::Dentro`), y `MiembroGrupo.mercenarios` trae el Séquito de cada miembro. `ContextoChat.dentro` da el nombre de la pestaña fuera de
una plaza; `social.ts` lee los mercenarios; `htmlTiraDelGrupo` los pinta (`.compania-merc`). `insigniaDeRango` pasa de `mercenarios.ts` a
`juegoVisual.ts`: `mercenarios.ts` tira de `apiCliente` y no se carga en las pruebas de la tira. Pruebas en `chatLogica`, `social` y `compania`.

## [0.270.2] — 2026-12-16 · Chat en batalla, en el campamento y la tira del grupo

Novedades:
- En batalla el chat empieza cerrado: Intro lo abre y mientras escribes las teclas no mueven la batalla; con Intro se envía, se cierra y vuelves a mandar con el teclado.
- «Quitar selección» en batalla pasa de Intro a Retroceso (se puede cambiar en el panel de teclas).
- La tira del grupo te enseña también a ti, junto a tus compañeros.

`chat.ts`: en batalla (`lugar === 'batalla'`) arranca cerrado, Intro lo abre también con el foco en un botón, e Intro envía y cierra (si el
envío falla se queda abierto con el aviso); `cerrar` suelta el foco de cualquier cosa del chat. `batalla/vista.ts` no atiende teclas que vengan de
`.chat-raiz` ni Intro (salvo con el panel de teclas). `batalla/teclas.ts`: `quitar` de fábrica en `Backspace`; Intro y NumpadEnter reservadas, y una
tabla guardada con una reservada vuelve a la de fábrica en esa acción. `htmlTiraDelGrupo` pierde `yoId`. Pruebas en `batallaTeclas` y `compania`.

## [0.270.1] — 2026-12-16 · Compañía y chat con una cuenta recién creada

Novedades:
- Al entrar por primera vez con una cuenta nueva, la ventana Compañía salía vacía y el chat no aparecía hasta volver a entrar. Arreglado.

La Bienvenida de una cuenta sin héroe llega sin `heroe_id`; el héroe que se crea en esa sesión solo está en su ámbito `HEROE`. `proyectar` ya lo
buscaba allí, pero `datosSociales` (y `salirDelMundo`) solo miraban la Bienvenida: sin datos sociales no se montaba el chat y Compañía salía vacía
(y al cerrar sesión no se mandaba `cerrar_sesion`). Los tres usan ahora `heroePropioId` (motor/proyeccion.ts). Prueba en `social.test.ts`.

## [0.270.0] — 2026-12-16 · Grupos, amigos y chat

Novedades:
- Chat con canales: región, plaza, Facción, grupo, mensajes privados y, en las batallas, batalla y bando. Un botón abajo a la izquierda lo abre (o la tecla Intro) y avisa de lo que no has leído.
- Clic en un nombre del chat para susurrarle, invitarle al grupo, pedirle amistad o bloquearle; Mayús+clic enseña su Facción y su nivel.
- Grupos de hasta cinco héroes, de cualquier Facción: no se atacan entre ellos, ven las columnas de los demás y ganan un 10 % más de experiencia por estar en grupo.
- Nueva ventana «Compañía» en la barra de arriba, con tu grupo, tus amigos y tus bloqueados; las invitaciones y peticiones salen arriba y caducan a los 60 segundos.

Sobre el contrato del motor 638268a (nucleo 0.118.0, contrato 0.76.0, BAN90: pide partida nueva). `contrato/sesion.ts`: `hablar`, `pedirFicha` y `alChat`
(`Dicho`, `ChatRechazado`, `FichaDeHeroe`, `AmigosConectados`, fuera del estado); `contrato/social.ts` lee del `HEROE` el grupo, los amigos y las
invitaciones; `ui/capaSocial.ts` monta encima de cualquier pantalla el chat (`ui/chat.ts`, `ui/chatLogica.ts`), la tira del grupo y los avisos, y
`ui/compania.ts` es la ventana del panel del jugador. El historial del chat (100 por canal) va en `localStorage` por héroe y se borra al cerrar sesión.
En batalla el mundo está desmontado (0.269.17): `abrirLaBatalla` llama a `cambiarLugarDelChat` al entrar y al salir para pasar a los canales
de batalla y bando y volver; la regla de style.css deja ver el chat junto a la pantalla de carga.

## [0.269.17] — 2026-12-16 · Batallas: una pantalla aparte, con pantalla de carga

Novedades:
- Al entrar en una batalla sale una pantalla de carga con un consejo, en vez de quedarse en negro mientras se prepara el campo.
- Mientras dura la batalla, el mundo se cierra del todo para que la batalla vaya más suelta; al salir vuelve con su pantalla de carga.

`abrirLaBatalla` (main.ts) desmonta la pantalla del mundo (`desmontarPantalla`, lo de antes de `montar`: 3D, bucle de dibujo, sondeo de 3 s) y
marca `enBatalla`: mientras, `enrutar` no monta nada y los avisos del servidor no piden la proyección. Al salir, `enrutar` monta la pantalla que
toque con su carga y se pide la proyección. La carga de entrada se cierra con `Opciones.alListo` de `vista.ts` (primer campo pintado). La regla
de style.css que oculta el body en batalla deja ver `.pantalla-carga`.

De paso: `MarcasEnSuelo.destruir` (mundo3d/marcas.ts) lanzaba al vaciar su grupo de selección (un grupo sin geometría) y cortaba el resto de
`VistaMundo3D.destruir`: el terreno, el paisaje, los árboles, la niebla y el cielo del mundo no se liberaban al salir de él (a la plaza, al
campamento o, ahora, a la batalla). Prueba en `mundo3d.test.ts`.

## [0.269.16] — 2026-12-16 · Batallas: fuera las ayudas de pruebas

Novedades:
- En las batallas ya no se pueden encender las ayudas de pruebas con F11, que enseñaban por dónde iban las escuadras enemigas.

Los gizmos (F11) quedan solo en la mesa de pruebas: `Opciones.gizmos` de `vista.ts` (la mesa lo pasa), `htmlTeclas(…, conGizmos)` y
`arrancarServidor(…, conGizmos)`; el servidor de la partida no atiende `{ gizmos }` aunque alguien lo mande a mano. Prueba en
`batallaGizmos.test.ts`.

## [0.269.15] — 2026-12-16 · La barra de arriba de la plaza, más recogida

Novedades:
- La barra del Orden de arriba de la plaza es más corta (un 20 % menos): sigue enseñando lo mismo (el color de cada tramo, hacia dónde va el orden, la cifra, el fuego, el sol y el olivo), solo que más recogida.
- La barra de arriba de la plaza deja la mitad de hueco entre lo que enseña y en sus bordes, así cabe más.

Técnico:
- `PEQUENA` de `src/ui/ordenPublico.ts` redibujada a 272 × 28 (antes 340 × 28): mismas 5 placas por lado, mismos emblemas, greca y remaches a escala. `.ord-pista` a 272 px; en móvil apaisado sigue a 200 px.
- `hudBronce.css`: rellenos y separaciones de la barra a la mitad (barra 7×6 → 4×3 px, placas 12 → 6 px por lado, piezas 8 → 4 px de hueco y 6 → 3 px de relleno lateral).

## [0.269.14] — 2026-12-16 · Batallas: las tropas de distancia vuelven a pegar menos en la mesa

Novedades:
- Honderos, arqueros, jabalineros y el resto de tropas de distancia hacen un 40 % menos de daño, como ya hace el servidor del juego.

Los datos de muestra de la mesa (`pruebas/plaza/datos.json`), regenerados en la 0.269.10 desde el motor de antes del #102, vuelven a llevar
el `dano` ×0,6 de las 11 tropas con `municion` y `VERSION_CATALOGO_TROPAS` 4 (motor 1d80f71, militar 0.24.0).

## [0.269.13] — 2026-12-16 · El Tesoro, el gran tholos

Novedades:
- El Tesoro cambia de aspecto: ahora es un gran tholos. La colina de hierba llena el fondo del solar, rodeada de un anillo de piedra, y un pasillo entre muros lleva desde la calle hasta una fachada alta con la puerta y el triángulo encima.
- Se nota más el nivel: en el 1 es de piedra tosca y pequeño; en el 2 crece, se hace de sillares, con cipreses en la colina y el triángulo labrado; en el 3 es el más grande, con puerta de bronce, columnas a los lados y braseros encendidos a la entrada.
- Sigue vistiéndose según la época de tu plaza: la piedra, la franja y las columnas cambian con ella.

Técnico:
- `tesoro` de `src/ciudad3d/modelos.ts` rehecho con la opción E de la maqueta de 5 (Víctor, 2026-12-16): escala del nivel 0,6, 0,8 y 1 de la huella; `piedraNoble` desde la Era III, `franjaDe` en la cornisa y `columna` en el nivel 3 desde la Era II (en la I, las medias columnas verdes de Atreo). Fuera las opciones A a D y la muestra «Tesoro: 5 opciones» del banco.

## [0.269.12] — 2026-12-16 · El Tesoro, en 3D

Novedades:
- El Tesoro ya se ve en la plaza: una cúpula de piedra enterrada bajo su colina de hierba, con el pasillo de entrada entre muros y la puerta con su dintel y el triángulo encima, como las tumbas de Micenas.
- Crece con su nivel: en el 1 es sencillo y de piedra tosca; en el 2, de sillares, con frisos rojos y tinajas a la puerta; en el 3, columnas a los lados de la puerta, hojas de bronce, braseros encendidos y lingotes guardados.
- Se viste según la época de tu plaza, como el resto de edificios.

Técnico:
- `tesoro` en `src/ciudad3d/modelos.ts` y su `case` en `terminado`: el nivel sale de `EdificioEnVista.nivel`, la fachada y las columnas de la Era (`piedraNoble`, `franjaDe`, `columna`), todo a la medida de la huella (1 × 1 celda de serie) y con el dromos hacia `frente`.
- Banco de la plaza 3D: la muestra «Tesoro: niveles × Eras» (`?plaza=muestra-tesoro&estilo=5`).

## [0.269.11] — 2026-12-16 · Limpieza de código sin uso

Novedades:
- Nada cambia a la vista: quitamos piezas viejas que ya no usaba nadie y el juego pesa un poco menos.

Técnico (revisado con knip, `tsc --noEmit` limpio y las dos suites verdes):
- Borrado lo muerto: `htmlAlmacenPueblo` y `htmlPestanasPueblo` (y el estado y el manejador de pestañas del pueblo que solo servían a ellas), `linea` de `mundo3d/lineas.ts`, la reexportación de `nombreDeAeda` en `ui/aedas.ts`, los reexportes de `evaluarElevacion`, `evaluarTerreno`, `evaluarFertilidad`, `BiomaTipo` y `TerrenoTipo` en `terreno/index.ts`, y las reglas CSS `.asent-tabs-ancho`.
- 154 declaraciones que solo se usaban dentro de su fichero dejan de exportarse.
- Se quedan exportados a propósito los que usan los bancos de pruebas HTML (`pruebas/*/index.html`), que knip no ve: `datosDeMuestra`, `escuadra`, `tamanoDe`, `centroEnTierra`, `hashTexto`, `mundoVacio` y `trazosDeFronteras`. Los tipos del contrato generado (`contrato/gen`) tampoco se tocan.

## [0.269.10] — 2026-12-16 · El equilibrio del arranque (motor cae7afa, contrato 0.75.0)

Novedades:
- Ya no te prestan tropa en el campamento: naces con tus levas (leñadores, granjeros y mineros) y en la Tropa del campamento las repones o reclutas por 1 de oro por soldado.
- Subir la plaza a nivel 2 pide 400 de población en total, y a partir de ahí la gente tiene que comer su cesta; si falta, un botón te lleva al Orden para ver cuánto resta.
- Los edificios que necesitas para subir de nivel salen en cartas con su nombre.
- Cada taller hace una cosa: su ficha dice qué hace ahora y a qué puede cambiar. En Construidos y en el Almacén › Talleres se ven separados por lo que fabrica cada uno.
- Las cartas de Construidos dicen el nivel en una placa («Nv 2») y cuántos hay en otra («×2»), con lo que fabrican al pie.
- Llegan las materias raras (alumbre, cobre arsenical, casiterita pura, hierro meteórico y piel de toro), marcadas en morado junto a su recurso y en el mercado del campamento.
- El Tesoro: en la ficha del oro ves cuánto está a salvo de un saqueo y si tiene tregua.
- Fiestas: banquete, festival y juegos suben el orden de la plaza; las celebran el Gobernador o el Tesorero desde la ventana del Orden, que ahora tiene tres pestañas (Resumen, Fiestas y Qué está pasando).
- En la carta del blasón, bajo la población, iconos de lo que afecta ahora a la plaza (empuje de la fundación, fiesta, protección, Tesoro a salvo, ocupación). En la barra, el mantenimiento es un solo icono que dice si va bien, si pierde o si va mal.
- Facción › Plazas usa la misma barra que la plaza: población, almacén entero, el orden en pequeño con su color, obras y guarnición; los efectos, en el detalle.
- La Tropa de la plaza y del campamento se ordena por tiers dentro de cada Era, sin flechas, en cartas de dos en dos.
- El precio en oro de reclutar en la plaza vuelve a verse (por banda de la tropa), y la ficha del oro cuenta el sueldo de la guarnición.

Contrato regenerado desde el motor cae7afa5 (0.75.0): `empujeHastaMs`, `oroProtegido`, `tesoroSinSaqueoHastaMs`, `fiesta`, `fiestaDescansoHastaMs`,
`Poblacion.cesta` y el ritmo del medidor de mantenimiento llegan a `Asentamiento`; fuera el préstamo entero (órdenes, avisos, misión H2, estilos, wiki
y sus capturas). Orden `celebrarFiesta`; textos de los rechazos `ascenso.falta_poblacion`, `ascenso.sin_cesta` y `fiesta.*`. `oroPorSoldado` lee
`RECLUTAMIENTO_ORO_POR_BANDA` (el bloque por escalón ya no existe y el oro de reclutar salía vacío). El crecimiento de pesants usa la tasa del empuje
mientras dura. `pruebas/plaza/datos.json` regenerado desde Docs/Mechanics del motor cae7afa5 (estaba varios meses atrás) y las pruebas al día.

## [0.269.9] — 2026-12-16 · Limpieza: fuera el código que ya no se usaba

Novedades:
- Nada cambia a la vista: el juego pesa un poco menos al cargar porque se han quitado restos de pantallas antiguas.

Fuera lo que nadie usaba: `avisar` (dialogo.ts), `consumoDeViveres` (apiCliente.ts, y su doble en `basePersonal.test.ts`), `textoDeTipoDeObjeto`
(objetosHeroe.ts) y la copia de `CAP_FUNDACION_POR_NIVEL` en estadoCliente.ts (la buena llega del motor). En `style.css`, 214 reglas y 235 selectores
de 124 clases que ya no salen en ningún sitio (Resumen viejo de la plaza, fichas viejas de reclutamiento, cola y panel viejos de obras, cabecera
de la primera versión…) y los 4 comentarios que se quedaban sin nada debajo.

## [0.269.8] — 2026-12-15 · Batallas: las tropas de distancia pegan menos

Novedades:
- Honderos, arqueros, jabalineros y el resto de tropas de distancia hacen un 40 % menos de daño: los honderos ya no matan casi como una milicia trabada.

Los datos de muestra de la mesa (`pruebas/plaza/datos.json`) siguen al motor (militar 0.23.0, `VERSION_CATALOGO_TROPAS` 3): `dano` ×0,6 en las
11 tropas con `municion`. En la partida lo trae el motor; el servidor de batallas no cambia.

## [0.269.7] — 2026-12-15 · Batallas: los exploradores a caballo se ven sobre su caballo

Novedades:
- Los exploradores a caballo ya no se ven como hombres a pie: cada uno va montado en su caballo.
- El caballo mueve las patas al trote y al galope cuando la tropa avanza o carga, y se queda quieto cuando se detiene.

`figurasTropa.ts`: `CABALLERIA` mapea tropa a pelaje del caballo (por ahora `exploradores_caballo`) y `figuraMontada` arma el caballo (cuerpo de 1,6 m, el diámetro de `RADIO_MONTADO`, cuello,
cabeza, cola y cuatro patas que cuelgan de la cadera) con el jinete encima y su lanza; `ponerPostura` recibe `paso` (fase y velocidad del soldado) y, para la montada, `aireDe` elige quieto, trote
o galope (corte en 5 m/s). `ZANCADA` se exporta de `soldados.ts`. La infantería no cambia. Prueba: `pruebas/batallaCaballo.test.ts`.
## [0.269.6] — 2026-12-15 · Batallas: cada proyectil cae sobre un soldado

Novedades:
- Cada piedra, flecha o jabalina sale de un tirador y cae sobre un soldado concreto; hace daño al llegar, no antes.
- Si el soldado al que iba ya cayó, el proyectil se pierde.
- Las casas, las empalizadas y la cerca del pueblo paran las piedras y las jabalinas; las flechas pasan por encima.
- Los proyectiles que se ven son los de verdad: caen donde caen.
- Con F11, la trayectoria de cada proyectil en el aire y una cruz donde cae, roja si da a alguien.

Fase 3 de `docs/Batallas_Por_Individuos.md` (§7). `src/batalla/tirosDeTropa.ts` (nuevo, lo leen servidor y navegador): tenso o por alto y la
velocidad de cada tropa de tiro. `reglas.ts`: `disparar` (cada hombre uno por `cadencia`, por turnos; a un hombre al azar con semilla; acierta con
la probabilidad de hoy, el que falla a 1–4 m; el tenso, en el primer sólido con `tope` de `solidos.ts`) y `Batalla.vuelos` (el daño, al llegar, al
hombre al que iba si sigue vivo). El lado, el de la escuadra que tira, como hoy. Red: `BloqueVisto.disparos`; gizmos: `vuelos`. El cliente deja
de echar piedras a su ritmo (`piedras.ts` vuela las del servidor). `shortcut:` el bosque no para nada.
Medido: daño a los 60 s frente a main (media de 5, moral sin romper): honderos a milicia +3 %, arqueros a milicia +7 %, arqueros a honderos
+1 % y honderos a arqueros +24 % (los proyectiles en el aire de los tiradores que caen siguen llegando). Carga 15 contra 15: 1,27 ms por paso
frente a 1,26 de la 0.269.5 en la misma tanda.

## [0.269.5] — 2026-12-15 · Batallas: la caballería forma abierta y las escuadras anchas buscan los pasos anchos

Novedades:
- Los jinetes forman más separados, con sitio para sus caballos, sin que los caballos se vean más pequeños.
- Una escuadra ancha prefiere pasar por un hueco ancho si no le alarga mucho el camino; las pequeñas siguen por el atajo.

`reglas.ts`: `colocacion` ensancha a 1,7 m (lateral y entre filas, `SEPARACION_MONTADA`) la de toda tropa con `velocidad >= 60`; llega al navegador por
`frente`, `fondo` y `pieza`, con las que coloca (`sitiosDe`, el trazo), sin tocar la escala del modelo. `camino.ts`: `buscarCamino` toma el `ancho` (el
frente del bloque, solo desde `paso`; los carros y los hombres siguen sin él) y encarece los pasos por celdas con menos holgura que su mitad (hasta 3 m),
con la distancia al obstáculo calculada una vez por rejilla (`holguraDe`, dos pasadas). `PENA_ESTRECHO` (2) marcado como shortcut. Prueba nueva:
`pruebas/batallaCaminoAncho.test.ts`.

## [0.269.4] — 2026-12-15 · Batallas: la huida rodea con su escuadra

Novedades:
- El soldado que huye y se topa con una casa o una cerca la rodea por donde va su escuadra.

`moverSusHombres`: huyendo, el hombre que no ve su destino rodea hasta el ancla (un A* corto), no hasta el borde del campo (un A* largo por
hombre). La carga 15 contra 15 en la misma tanda: 2,00 a 2,08 ms frente a 2,16 a 2,21 de la fase 1 (con el PC ocupado por otros programas); los
mismos resultados (27 escuadras en pie, 670 hombres; el 30 contra 30 de frente, 69,8 s y 31 bajas).

## [0.269.3] — 2026-12-15 · Batallas: cada soldado pelea por su cuenta

Novedades:
- En el cuerpo a cuerpo solo pegan los soldados que tienen a un enemigo al alcance de su arma: de frente, la primera fila; los de atrás esperan su turno.
- La primera fila se adelanta un poco para llegar al enemigo, y los enemigos ya no se atraviesan.
- Cae el soldado más herido, el que estaba recibiendo los golpes.
- Un ataque por el costado cuenta como flanco para cada soldado que lo da.
- El empujón de la carga solo lo llevan los soldados que llegan corriendo.
- Al huir o retirarse, cada soldado corre por su cuenta.
- Con F11, una línea roja de cada soldado al enemigo al que pega y hasta dónde llega su arma.

Fase 2 de `docs/Batallas_Por_Individuos.md` (§6). `servidor-batalla/pelea.ts` (nuevo, puro): los hombres de las escuadras con enemigos cerca, en
cubos de 2 m; `blancoDe` (el enemigo más cercano a `combate.alcance` de borde a borde, prefiriendo el de delante; las de tiro, 1 m) y `taponar`.
`reglas.ts`: `trabados` por hombres (`Batalla.pelea`, que se rehace al moverse los hombres o, fuera de `paso`, alguna ancla); el daño por hombre
(`danoDeUno`, el de siempre por golpe, con el lado del que pega respecto al rumbo del que recibe y la carga si su `corrido` llega a 6 m);
`Bloque.heridas` (quién cae: los más heridos; cuántos, `herida` como antes), `cerrarLinea` (la primera fila, hasta 4 m), la huida por hombre. Fuera
el rectángulo del ancla como contacto (sigue para el desenganche y la moral por lados). Red: `BloqueVisto.golpean`; gizmos: `golpes` y `alcance`.
Medido: un 30 contra 30 de milicias de frente, 69,8 s y 31 bajas (main: 65,5 s y 32); la carga 15 contra 15, +10 % de paso sobre la fase 1 en
la misma tanda (2,14 frente a 1,94 ms, con el PC cargado), 27 escuadras en pie como en la fase 1.

## [0.269.2] — 2026-12-15 · Batallas: cada soldado anda por su cuenta

Novedades:
- En las batallas, cada soldado anda por su cuenta hasta su sitio en la formación: por una puerta o una calle estrecha la escuadra ya no se pone en fila de a uno, sus hombres se apretujan, pasan y al salir vuelven a formar.
- Los soldados ya no atraviesan casas, cercas ni empalizadas: las rodean con su forma de verdad.
- La escuadra espera a los que se quedan atrás.
- Al doblar una esquina, cada soldado va por su lado del camino y no todos por el mismo punto, y el que ve su sitio va derecho a él.
- Las banderas se toman con los hombres que están dentro de su círculo.
- F11 en la batalla enciende y apaga las ayudas de depuración: por dónde puede pasar cada soldado y adónde va.

Fase 1 de `docs/Batallas_Por_Individuos.md` (el combate sigue por escuadra). `servidor-batalla/solidos.ts` (nuevo): casas, cercas, empalizadas
y agua como cajas giradas, tramos y celdas, con un índice por cubos; `choca`, `sacar`, `despejado`. El A* del ancla, a celdas de 1 m
(`CELDA_CAMINO`, `refinar`): todo hueco de 3 m o más queda abierto; `enRecta` recorre todas las celdas que toca el segmento (mirando cada medio
metro se colaba por la esquina de un poste y el ancla se paraba para siempre). `servidor-batalla/hombres.ts` (nuevo): `moverHombres` (su sitio
si lo ve; si no, el rastro del ancla por su carril, apartado a lo ancho lo que su sitio si cabe; pillado tras un muro, el A*), separación entre compañeros, nunca dentro de un sólido.
`reglas.ts`: fuera `porElPaso`, `anchoLibre` y `estrecho`; el ancla frena por el rezago (percentil 95 de lo que les falta a sus hombres hasta
adonde van); las bajas eligen hombre; `enCirculo` por hombres. Red: `BloqueVisto.desvios` (los hombres a más de 25 cm de su sitio, en dm);
`Tropa` sigue al servidor (fuera su `repartir`). El corral de la aldea, por su cerca redonda (era su caja). Carga 15 contra 15 (900 hombres):
el paso medio, de 1,0 a 1,47 ms (p95 de 3,0 a 2,7): una escuadra en campo abierto (o un hombre solo, nada entre él y su sitio) va derecha sin mirar
sólidos (`libre`, `celdasLibres`), el empuje para tras una vuelta sin nadie que se toque, los sitios de la formación se guardan mientras no
cambie, y el A* sin arrays ni funciones de más por celda. La mesa abre el panel de rendimiento con F10 y cuenta lo que dibuja la batalla. Gizmos en F11 (`src/batalla/gizmos.ts`): los sólidos y las celdas del A* rehechos en el
cliente con `sueloDe` (`solidos.ts`, el mismo que usa el hilo del campo), y por escuadra ancla, ruta, rastro, rectángulo de contacto, `metas` y
rezago con `freno`, que el servidor manda en `BloqueVisto.gizmos` solo a la conexión que los pide (`{ gizmos: true }`, `Batalla.gizmos`).

## [0.269.1] — 2026-12-15 · El panel de rendimiento, en F10

Novedades:
- El panel de rendimiento se abre y se cierra con F10.
- F3 queda libre: ya se puede asignar a otra acción de la batalla.

`ui/panelRendimiento.ts` escucha F10 (con `preventDefault`, que en el navegador enfoca la barra de menús); `batalla/vista.ts` deja pasar F10 en vez de F3 al mapa. En `batalla/teclas.ts`, `RESERVADAS` cambia F3 por F10: F3 solo estaba reservada por el panel; la formación 3 la sigue trayendo de fábrica.

## [0.269.0] — 2026-12-15 · Mantenimiento del servidor: aviso y vuelta sola

Novedades:
- Cuando el servidor se para para actualizarse, el juego te avisa de que está en mantenimiento y de que tu partida está a salvo, y la página vuelve sola en cuanto el servidor regresa, ya con la versión nueva.

`src/contrato/sesion.ts`: el `Aviso{servidor.reiniciando}` que el motor manda al pararse cierra la sesión sin reconectar (como `sesion.reemplazada`),
con el error `servidor_reiniciando`. `src/apiCliente.ts`: `alServidorReiniciando` y `servidorDisponible` (`GET /salud`); no se abre otra sesión.
`src/main.ts`: `mostrarServidorReiniciando` pregunta cada 10-20 s y recarga tras 0-30 s al azar, para que no vuelvan todos a la vez.

## [0.268.23] — 2026-12-15 · Soldados a la escala de Conquest; calles del ancho de una línea

Novedades:
- Los soldados forman a la distancia de siempre en Conquest: la línea algo más abierta, el muro de escudos bien apretado y la cuña y la dispersa algo más juntas.
- Cada calle es tan ancha como una línea de milicia de lanceros, y todo el pueblo crece con ella: en las batallas y en la vista del pueblo.
- Ovejas, bueyes y asnos siguen a su tamaño de siempre, aunque el pueblo crezca.

`src/ciudad3d/config.ts`: `CIUDAD3D.metrosPorUl` sale del frente de la milicia de lanceros en línea con su forma propia (`formasDeTropa`), ahora
a 1,05 m: 13,65 m por celda, 4,55 m por ul (antes 3). La aldea en batalla (`ANCHO_DE_CALLE`, `src/batalla/campo/aldea.ts`) va a esa escala en
las tres direcciones (antes 11,7 m, 3,9 m por ul). En la vista del pueblo, que va en ul, solo cambian las bestias y las ovejas (`A_SU_TAMANO`
en `modelos.ts`): a 3/4,55 para seguir a su tamaño en metros. `servidor-batalla/reglas.ts` (`FORMACIONES`) y `src/batalla/formasDeTropa.ts`: las
separaciones de los `.asset` de Conquest (línea 1,05 × 1,05, muro 0,65 × 0,65, cuña 1,1 × 1,1, dispersa 2,0 × 2,0, la milicia en línea 1,05); el
reposo, sin tocar. Pruebas con las cifras nuevas.

## [0.268.22] — 2026-12-15 · Batalla: quien se une antes de empezar entra junto a los suyos

Novedades:
- Si te unes a una batalla que aún está en preparación, tus tropas aparecen junto a las de tu bando, delante de vuestra bandera, y puedes colocarlas como los demás antes de empezar.
- Si te unes cuando la batalla ya ha empezado, sigues entrando por el borde de tu lado del campo, y ahora la cámara arranca mirando a tus tropas, no a la bandera de tu bando.

`servidor-batalla/batalla.ts`: `incorporar` recibe las placas mientras no ha empezado (`servidor.ts`: `sala.fase !== 'en_curso'`) y pone los bloques nuevos en la línea de su bando, a 10 m delante de su placa y a la
derecha del último de los suyos, dentro de la zona de despliegue; antes los ponía siempre a 15 m del borde, fuera del despliegue. Prueba en `pruebas/batallaLote.test.ts`. `src/batalla/vista.ts`: `mirarA` centra la cámara en tus bloques (`centroDe`) y no en tu placa; si el primer
campo llega sin bloques tuyos, mira otra vez cuando llegan.

## [0.268.21] — 2026-12-15 · Batallas: el cuerpo a cuerpo, solo de cerca

Novedades:
- Dos escuadras solo luchan cuerpo a cuerpo cuando de verdad se tocan: ya no se hacen daño de lejos ni con una cerca, una empalizada o una casa en medio.
- Una escuadra que pasa por una calle estrecha o por la abertura de una cerca se ve en columna, como va de verdad, y no en corro.

`servidor-batalla/reglas.ts`: `toca` (y el daño al que se desengancha) pide también `enRecta` entre los dos centros sobre lo que no se pisa. Por un paso,
`porElPaso` deja a 30 mineros en una columna de 51 m cuyo rectángulo, recto, atravesaba la cerca de la granja del centro: golpeaban a 25 m de su centro.
`src/batalla/soldados.ts`: con forma propia de la tropa, `sitios` ya no ignora las columnas del servidor cuando son menos (la columna se pintaba en corro).

## [0.268.20] — 2026-12-15 · Pueblos: el final de cada calle y camino, despejado

Novedades:
- En los pueblos y aldeas, el final de cada calle y de cada camino queda despejado: ya no acaban contra un huerto, un redil, un almiar o unos árboles. Se ve igual al entrar en el pueblo y en sus batallas.

`estado.ts`: la red de calles se calcula antes del relleno, y las dos celdas que siguen a cada final (`forma` 'final') quedan fuera del relleno
(también los árboles del campo). Lo que aún corta algún final es el corral de la planta del motor, que no se toca aquí.

## [0.268.19] — 2026-12-15 · Batalla: círculos de destino en verde y codos redondeados

Novedades:
- Con Espacio, los círculos de dónde quedará cada hombre son ahora del mismo verde que el camino, en vez de amarillos.
- Los caminos con varios puntos doblan con una curva redonda, sin muescas, y donde se cruzan dos caminos el verde no se oscurece.

`seleccion.ts`: `bandaConFlecha` sin punta acaba en un disco de `LADOS_DEL_CODO` lados que redondea el codo. `vista.ts`: `VERDE_RUTA` para la
banda y los anillos de destino; la banda escribe y mira el stencil para pintar cada píxel una vez (`vistaCampo.ts` pide el stencil al renderer).

## [0.268.18] — 2026-12-15 · Las pruebas, en dos suites: batalla e interfaz · motor 04b6ddb (main, contrato 0.73.0)

Novedades:
- Para quien hace el juego: las pruebas se separan en las de las batallas y las del resto, y se puede lanzar solo la parte que toca lo cambiado. Para el jugador no cambia nada.

`vite.config.ts` (`test.projects`): suite `batalla` (`PRUEBAS_BATALLA`: `pruebas/batalla*.test.ts`, `campo3d` y `pruebas/mesa*.test.ts`, 26 ficheros) e `interfaz` (el resto de `pruebas/`, 120).
Antes vitest buscaba pruebas en cualquier carpeta y pasaba también las de otras copias de trabajo metidas dentro (`.claude/worktrees/`), que doblaban el total; ahora solo
`pruebas/`. `npm run test:batalla`, `npm run test:interfaz` y `npm run test:cambios [base]` (`scripts/pruebas-cambios.mjs`): la suite entera del área tocada y, de la otra, solo las
pruebas que importan algo de lo cambiado (`vitest --changed`).

## [0.268.17] — 2026-12-15 · Batalla: la ruta de Espacio, una banda verde con flecha

Novedades:
- Con Espacio, el camino de cada escuadra se ve como una banda verde en el suelo que acaba en una flecha en su destino, también cuando va a atacar a un enemigo. Ya no hay líneas amarillas ni cruces.
- En un camino con varios puntos (con Mayús), la banda sigue cada tramo y solo el último acaba en flecha.
- La flecha se para justo antes de donde quedarán tus hombres, o del enemigo al que vas, sin pisarlos.

`seleccion.ts`: `tramosDeRuta` marca el último tramo (`fin`) y de quién es (`id`), `bandaConFlecha` da sus triángulos y `antesDeLaHuella` lo acorta hasta 1 m antes del borde de la formación de destino o del enemigo. `vista.ts`: `lineasDestino` pasa de
`LineSegments` amarillo a una sola `Mesh` verde semitransparente (misma pasada y `renderOrder`, encima de las calles de la aldea).

## [0.268.16] — 2026-12-15 · Batalla: llevar el grupo tal cual con Alt, y girarlo con Alt+Ctrl

Novedades:
- Con Alt y arrastrando con el botón izquierdo, llevas a las escuadras elegidas tal cual están: cada una a su sitio, a la misma distancia de las demás y mirando hacia donde miraba. Mientras arrastras, ves en el suelo dónde quedará cada hombre.
- Con Alt+Ctrl, el grupo va adonde sueltas el ratón y gira entero hasta mirar hacia donde arrastras.
- El panel de teclas (K) enseña también lo que se hace con el ratón.

`trazo.ts`: `enBloque`, los sitios y rumbos del grupo desplazado o girado alrededor de su centro (sin girar con menos de 2 m de arrastre).
`vista.ts`: Alt+izquierdo con elegidas no hace recuadro; pinta los anillos del trazo con `hombresEn` y al soltar manda una orden de mover
por escuadra con su `rumbo` (sin mensaje nuevo: con una escuadra por orden el servidor la lleva derecha a su sitio). `hud.ts`: sección «Ratón».

## [0.268.15] — 2026-12-15 · Batalla: dónde quedará cada hombre, al colocar y con Espacio

Novedades:
- Al arrastrar con el botón derecho para colocar tus escuadras, ves un círculo en el suelo por cada hombre, justo donde quedará con su formación, y una raya hacia donde mirará la escuadra.
- Con Espacio, si una escuadra va a un sitio (no a atacar a un enemigo), ves también sus hombres en el destino, formados como quedarán allí.

`soldados.ts`: `hombresEn`, los sitios de `Tropa` en otro punto y con otros hombres de frente. `vista.ts`: dos `InstancedMesh` de los
círculos (verde el trazo, amarillo Espacio), por encima de todo. El servidor de batallas manda `sitioFinal` en cada bloque de tu bando cuya
ruta acaba en un sitio, con el rumbo de la orden si lo trae. Coste: 0,055 ms por cuadro con 15 escuadras de 40 hombres. La 0.268.14 es la
del PR #77.

## [0.268.13] — 2026-12-15 · La marca de colocar tropas, encima de las calles de la aldea

Novedades:
- Al pulsar y arrastrar para colocar tus tropas en una aldea, la marca verde del sitio de cada escuadra se ve encima de las calles, el suelo y los huertos, y ya no queda tapada.
- Lo mismo para las líneas amarillas de la ruta de tus escuadras.

`vista.ts`: las líneas de las huellas del trazo y de las rutas de Espacio, transparentes. Three pinta lo opaco antes que lo transparente,
y el suelo y la calzada de la aldea (transparentes, sin escribir profundidad) se pintaban encima; en la pasada de lo transparente su
`renderOrder` (12) las deja las últimas. Las demás marcas del suelo ya eran transparentes.

## [0.268.12] — 2026-12-15 · Batallas de pueblo, avanzada y plaza: en el campo grande · motor 25e260c (rama claude/project-thread-lyaofw, contrato 0.73.0)

Novedades:
- Los ataques a pueblos, aldeas, avanzadas y plazas se libran en el campo grande, de 1000 m de lado, en vez del pequeño de 600 m.
- En los pueblos que no son la aldea de trigo de nivel 1, cada bando empieza a 150 m del centro.

`ticket.ts`: sin recorte del motor, `recorteLlano` hace el grande (32 u) en saqueo de pueblo, ocupación, recuperación, levantamiento,
retoma, avanzada y asedio (`CAMPO_GRANDE`). Generar el campo grande tarda de 1,7 a 2,2 s (el llano pequeño, de 1,1 a 1,2 s).

## [0.268.11] — 2026-12-15 · Batallas de pueblo: la aldea de trigo de nivel 1 se ve como al entrar en ella · motor 25e260c (rama claude/project-thread-lyaofw, contrato 0.73.0)

Novedades:
- En la batalla, la aldea de trigo de nivel 1 se ve igual que en su vista: el mismo suelo, las mismas calles y caminos, y sus huertos, rediles, almiares, hornos, leña y árboles en su sitio.
- El terreno es llano bajo la aldea y vuelve poco a poco a sus lomas hacia los campamentos.
- Las cercas de los huertos, los rediles, los almiares, los hornos y la leña no se pueden atravesar. Los árboles sí, y sus copas se apartan para dejar ver a tus tropas.

`aldea.ts`: `aplanar` (llano hasta 35 m del radio de la planta y vuelta suave hasta 150 m), y el relleno de entre las casas de la vista de la
aldea (`relleno.ts`) en el trazado: sus tablas, tramos de cerca; lo demás con bulto, cajas; los árboles, nada (`esDeArbol`). `vistaCampo.ts`
pinta `Suelo` y `Calzada` de `ciudad3d` tal cual (el suelo, difuminado por fuera), el relleno con `montarRelleno` y sus copas con los huecos
de los árboles de la batalla (`conHuecos`). Fuera `callesPegadas`. Pruebas en `pruebas/batallaAldea.test.ts`; documentado en
`docs/Analisis_Batallas_Bandidos.md` §3.10.

## [0.268.10] — 2026-12-15 · Batallas de pueblo: en la aldea de trigo de nivel 1, los arranques lejos y las calles a la vista · motor 25e260c (rama claude/project-thread-lyaofw, contrato 0.73.0)

Novedades:
- En la aldea de trigo de nivel 1, cada bando empieza bien lejos de la aldea: hay unos 75 m de campo abierto entre las últimas casas y su campamento.
- Las calles y los caminos de la aldea se ven en el suelo, siguiendo las subidas y bajadas del terreno. Se pueden recorrer.

`aldea.ts` (`distanciaDeArranque`): las placas a radio de la planta + `HOLGURA` (75 m), 161 m del centro; `campoDelTicket` las pone ahí en
un pueblo con planta. `vistaCampo.ts` (`callesPegadas`): las calles y caminos en una malla pegada al suelo. Prueba en
`pruebas/batallaAldea.test.ts`; documentado en `docs/Analisis_Batallas_Bandidos.md` §3.10.

## [0.268.9] — 2026-12-15 · Batallas de pueblo: la aldea de trigo de nivel 1, con su planta de verdad · motor 25e260c (rama claude/project-thread-lyaofw, contrato 0.73.0)

Novedades:
- La batalla en una aldea de trigo de nivel 1 se libra en la aldea tal como la ves al entrar: sus chozas, el almacén, las granjas y el corral, dibujados igual. Una calle es lo que ocupa de ancho una escuadra de milicia de lanceros en línea.
- Las casas, el almacén, el corral y la cerca de las granjas no se pueden atravesar; por las calles se pasa.
- La bandera del centro está en la granja del medio, que solo tiene cerca en las esquinas y una entrada del ancho de una calle en cada lado.
- Cada bando tiene su campamento fuera de la aldea, con la misma empalizada que en la vista de la aldea; solo se entra por su puerta, que mira a la aldea.

`src/batalla/campo/aldea.ts` (`trazadoDeAldea`): la planta de plantilla del motor (movidas de `pruebas/ciudad3d/pueblos/` a
`src/ciudad3d/plantasDePueblo/`) a 3,9 m por ul, con lo que no se pisa y los campamentos; `trazadoDelTicket` la usa para la aldea de trigo
de nivel 1. `vistaCampo.ts` la pinta con `montarEdificio` y `montarMurallas` (la granja del centro, con `EdificioEnVista.abierta`). Pruebas en
`pruebas/batallaAldea.test.ts`. Documentado en `docs/Analisis_Batallas_Bandidos.md` §3.10.

## [0.268.8] — 2026-12-14 · Batallas de pueblo: el defensor sale a por los rebeldes · motor 25e260c (rama claude/project-thread-lyaofw, contrato 0.73.0)

Novedades:
- En la ocupación, cuando tus banderas no corren peligro, las escuadras de reserva que lleva el ordenador salen a por los rebeldes que quedan. Si a los rebeldes solo les quedan arqueros u honderos, salen todas a por ellos, así que la batalla acaba con los rebeldes vencidos en vez de por tiempo.

`servidor-batalla/ia.ts` (`repartir`): contra bloques `rebeldes-`, la reserva del defensor sin banderas en peligro va libre, y sin rebeldes de cuerpo a cuerpo no deja Guardia. `pruebas/batallaIaFin.test.ts`
ya no deja pasar el plazo en la ocupación (acaba por aniquilación). Documentado en `docs/Analisis_Batallas_Bandidos.md` §3.8.

## [0.268.7] — 2026-12-14 · Batallas de pueblo: la cerca y las empalizadas no se cruzan, y las escuadras pasan en columna · motor 25e260c (rama claude/project-thread-lyaofw, contrato 0.73.0)

Novedades:
- La cerca del pueblo y la empalizada de los campamentos ya no se pueden saltar: solo se entra por sus entradas y por la puerta del campamento. Las escuadras las rodean solas hasta la entrada más cercana, así que esas entradas son los sitios para cerrar el paso.
- Por una calle estrecha, la entrada de la cerca o la puerta de un campamento, la escuadra se estrecha sola para caber y al salir (o al pararse nada más salir) vuelve a abrir su frente.

`estampar` marca la cerca y las empalizadas como lo que no se pisa (`SUELO` se queda en libre y no se pisa); fuera `FRENA` y el freno de `reglas.ts`, y `enRecta` dice si la recta se ve
libre. `porElPaso` (`reglas.ts`): al andar, las columnas que caben en el paso (`Bloque.estrecho` guarda las de antes), sin `cambiando`. Pruebas en `pruebas/batallaPueblo.test.ts`: desde cada placa y cada campamento se llega al centro, y un bloque que entra por una esquina rodea hasta la entrada sin pisar la cerca; una escuadra en línea pasa en columna por una calle y sale con su frente, también si se para a la salida.
Documentado en `docs/Analisis_Batallas_Bandidos.md` §3.1 y §3.10.

## [0.268.6] — 2026-12-14 · Batallas de pueblo: la bandera del centro, las bases y los rebeldes · motor 25e260c (rama claude/project-thread-lyaofw, contrato 0.73.0)

Novedades:
- En las batallas de pueblo hay una bandera en el centro del pueblo que al empezar no es de nadie, y cada bando tiene su base delante de su campamento.
- La base enemiga solo se puede tomar mientras tengas el centro. Si te lo quitan, la base vuelve a cerrarse y pierdes lo que llevabas tomado.
- Saqueo de un pueblo: gana quien toma la base del otro. Si se acaba el tiempo, gana quien defiende.
- Ocupación: los rebeldes atacan el pueblo y van a por el centro y después a por tu base. Ganan si toman las dos y pierden si caen todos. Si aguantas hasta el final, ganas.
- Recuperación: los rebeldes defienden el centro y su base. Para ganar tienes que tomar las dos antes de que se acabe el tiempo.
- Cuanto más grave es la revuelta, mejores son las tropas de los rebeldes.

`servidor-batalla/batalla.ts`: las banderas y los suministros de un pueblo salen de su trazado (`trazadoDelTicket`); `rebeldesDeLaBatalla` y `escuadrasRebeldes` componen los rebeldes con el poder
fijo de `ORDEN_PUBLICO.rebeldes.poder` (`DatosDeBatalla.rebeldes`, con `shortcut` si `/v1/datos` no lo trae), y `resolverConNumeros` lo cuenta. `reglas.ts`: `Bandera.centro`, dueño `null`
y `bloqueada` con el centro. Protocolo: `BanderaVisto.centro` y dueño `null`. El cliente pinta la del centro blanca mientras no es de nadie (campo, minimapa y cima) y los avisos de las bases
dicen de quién son. Las mesas de ocupación y recuperación ya se juegan. Documentado en `docs/Analisis_Batallas_Bandidos.md` §3.10 y §3.12; pruebas en `pruebas/batallaPuebloBanderas.test.ts`.

## [0.268.5] — 2026-12-14 · Batallas de pueblo: el pueblo en el campo, y las escuadras rodean lo que no se pisa · motor 25e260c (rama claude/project-thread-lyaofw, contrato 0.73.0)

Novedades:
- En el saqueo de un pueblo, en su intento de ocupación y en la lucha contra los rebeldes, la batalla se libra en el propio pueblo: sus casas, su cerca de madera con cuatro entradas, los campos de la aldea según lo que cultiva o la mina del extractor. Cada pueblo tiene su forma, y cuanto más nivel, más grande y con más casas.
- Cada bando tiene su campamento con empalizada a las afueras, detrás de donde empieza.
- Las escuadras ya no se quedan paradas ante una casa, el agua honda o un acantilado: lo rodean. Si mantienes Espacio, ves el rodeo que harán.
- La cerca y las empalizadas se pueden saltar, pero despacio: por las entradas se pasa mucho más rápido, así que son buenos sitios para cerrar el paso.
- Los carros de una caravana también rodean lo que no se puede pisar.
- El saqueo de un pueblo lo defiende su guarnición de 30 mineros, como en el mundo.

Contrato regenerado desde el motor 25e260c (`PuebloEnBatalla` en el saqueo de pueblo, el intento de ocupación y contra rebeldes). `src/batalla/campo/pueblo.ts` (nuevo): el trazado del pueblo
(`trazadoDelTicket`, `PUEBLO`) y `estampar`, que lo marca en la rejilla del servidor (`SUELO`: libre, no se pisa, frena); `campoAparte.ts` lo estampa. `servidor-batalla/camino.ts` (nuevo): A*
(`buscarCamino`), `enRecta`, `sueloEn` y `FRENA`. `reglas.ts`: `haciaPorCamino` (bloques y carros, con `Bloque.ruta` y `Carro.ruta`), la huida y la retirada a un punto fijo del borde (`alBorde`),
`rutaDe` con el rodeo; fuera los `shortcut` de la orilla. `vistaCampo.ts` pinta el pueblo con los colores de la maqueta (`COLORES`, exportado de `maquetas.ts`). La mesa: el pueblo en los tres
tickets, 30 mineros de guarnición y, en F9, el tipo, el recurso o el cultivo, el nivel y la gravedad. Documentado en `docs/Analisis_Batallas_Bandidos.md` §3.1 y §3.10; pruebas en
`pruebas/batallaPueblo.test.ts`.

## [0.268.4] — 2026-12-14 · Batallas: el ordenador juega las banderas, los carros y el campo, con tiradores detrás y suministros · motor 2621c120 (main, contrato 0.72.0)

Novedades:
- Las escuadras que maneja el ordenador ya no se limitan a cargar contra lo más cercano. Con banderas, el atacante va a por las del defensor, y a por la base en cuanto se desbloquea, y deja una escuadra guardando la suya; el defensor guarda cada bandera con una escuadra y manda a las demás adonde se la toman.
- En una caravana, las escuadras escoltan sus carros y atacan a quien se los esté tomando; el que no tiene carros va a por los del otro.
- Los arqueros y honderos del ordenador ya no cargan: se quedan detrás de su cuerpo a cuerpo, se apartan si el enemigo se les echa encima y tiran, si pueden, a quien no esté peleando con los suyos. Las escuadras de cuerpo a cuerpo acuden a defenderlos.
- Las escuadras muy mermadas o sin flechas van a su suministro y vuelven a lo suyo al reponerse. Si les llueven flechas, forman en muro de escudos (si saben) y luego vuelven a la línea.
- Los bandidos de un campamento se portan igual que antes, y las escuadras de un jugador nunca las toca el ordenador.

`servidor-batalla/ia.ts` (nuevo): `pensarIa`, que `paso` llama cada 2 s de juego (`Batalla.iaEn`) y que sustituye a `pensar` de `reglas.ts`; reparte las tareas del bando (`repartir`) y cada escuadra
las cumple con `mover`, `atacar`, Guardia, Escaramuza y la formación (`ponerFormacion`, sacada de `formar`), sin reglas de combate nuevas. `Bloque.repone` y `curada` llevan la cuenta del suministro. Las cifras, en
`IA`. Fuera el `shortcut` de `final` sobre las banderas. Documentado en `docs/Analisis_Batallas_Bandidos.md` §3.8; pruebas en `pruebas/batallaIa.test.ts`.

## [0.268.3] — 2026-12-14 · Batallas: rutas de varias órdenes, cámara que sigue a la escuadra, despliegue recordado y teclas a tu gusto · motor 2621c120 (main, contrato 0.72.0)

Novedades:
- Con Mayús y clic derecho, la orden se pone detrás de la que ya lleva la escuadra: así marcas varios puntos de paso y, al final, un ataque. Al acabar una, sigue con la siguiente. Si se topa con el enemigo por el camino, se para a luchar y pierde la ruta. Una orden normal, Alto o Retirada la borran.
- Mantén Espacio y verás la ruta entera de cada escuadra, con una cruz en cada punto.
- Pulsa F con escuadras elegidas y la cámara las sigue; vuelve a pulsar F para soltarla. También se suelta sola si mueves la cámara con el teclado o con el botón central, o si pulsas el minimapa. Con doble clic en una carta, la vista se centra en esa escuadra.
- Al pulsar «Listo» se recuerda cómo has colocado tus escuadras y su formación; en la próxima batalla del mismo tipo, si llevas las mismas escuadras, se ponen así de salida.
- Nuevo panel de teclas (el botón ⌨ de arriba a la izquierda, o la tecla K): pulsa una acción y luego la tecla que quieras para cambiarla. No deja repetir una tecla, se guarda en tu navegador y tiene un botón para restablecer las de siempre.

`servidor-batalla/reglas.ts`: `Bloque.cola`, `ordenar(..., encadenar)`, `rutaDe` y `MAX_COLA`; el protocolo gana `encadenar` en `mover` y `atacar`, `BloqueVisto.ruta` (solo de los bloques de tu bando) y el rechazo `cola_llena`; en combate el servidor manda un paso por bando
(antes, uno para todos). El cliente: `teclas.ts` (la tabla única de teclas, que también lee `vistaCampo.ts`), `despliegue.ts`, `seleccion.ts` (`centroDe`, `tramosDeRuta`; fuera `destinosEnMarcha` y `teclaDeGrupo`), `hud.ts` (`htmlTeclas`) y `vista.ts`. Documentado en `docs/Analisis_Batallas_Bandidos.md` §3.13.

## [0.268.2] — 2026-12-14 · Batallas: cartas que avisan, barra de fuerzas y modos de comportamiento · motor 2621c120 (main, contrato 0.72.0)

Novedades:
- La carta de una escuadra que recibe ataque parpadea en rojo. En su barra de hombres, lo que acabas de perder se ve un momento en otro tono y se va vaciando, y la barra lleva marcas al 75, 50 y 25 %.
- Arriba, bajo el reloj, una barra con las fuerzas de los dos bandos: los hombres en pie de cada uno, el tuyo en azul y el del enemigo en rojo.
- Cada escuadra tiene modos de comportamiento, con botones junto a las formaciones (solo salen los que sus tropas pueden usar) y con tecla. Guardia (G): mantiene el sitio; si le mandas atacar no persigue a más de 30 m de donde estaba, y vuelve. Escaramuza (V, solo tropas de tiro): se apartan cuando el cuerpo a cuerpo enemigo se les acerca. Disparar a voluntad (T, solo tropas de tiro, encendido de serie): apagado, solo tiran al objetivo que les mandas.
- Alt+clic derecho sobre un enemigo, con escuadras de tiro elegidas: van al cuerpo a cuerpo en vez de tirar.
- Los tiradores ya hacen algo de daño cuerpo a cuerpo, muy poco: menos que cualquier tropa de cuerpo a cuerpo.
- Si no tocas nada, las escuadras se portan igual que antes, y las que manda el ordenador no usan los modos.

El protocolo gana la acción `{ modo: { cual, activo } }` (`MODOS`: guardia, escaramuza, voluntad), el campo `cuerpo` en `atacar`, el rechazo `modo_no_permitido` y, en `BloqueVisto`, `guardia`,
`escaramuza` y `sinVoluntad` (solo viajan si se apartan de lo de siempre). `reglas.ts`: `ponerModo` (validada en el servidor), `Bloque.puesto` y `replegando`, `REGLAS.guardia` y
`REGLAS.escaramuza` (30 y 20 m, por ajustar jugando); `servidor.ts` reparte con `aTodos` las órdenes a varios bloques. El cliente: `estado.ts` (`atacadas`, `anotarPerdidas`, `fuerzas`),
`hud.ts` (`htmlCarta`, la barra de `htmlCima`, `MODO`, `modosDe`, el riel), `batalla.css` y `vista.ts` (teclas G, V y T; Alt con `preventDefault`). Documentado en
`docs/Analisis_Batallas_Bandidos.md` §3.13.

## [0.268.1] — 2026-12-14 · Batallas: mover guardando la forma y trazar la línea con el botón derecho · motor 2621c120 (main, contrato 0.72.0)

Novedades:
- Si mandas a varias escuadras a un punto con el botón derecho, cada una va a su sitio guardando la forma del grupo, en vez de amontonarse delante del punto.
- Arrastra con el botón derecho para trazar la línea, como en Total War: mientras arrastras ves una huella por escuadra, y al soltar se colocan a lo largo del trazo. Cuanto más largo el trazo, más hombres de frente (dentro de lo que admite cada tropa), y miran hacia la izquierda de quien traza.
- Si trazas con escuadras de cuerpo a cuerpo y de tiro a la vez, las de cuerpo a cuerpo forman delante y los tiradores en una segunda fila detrás.
- También sirve para desplegar antes de empezar la batalla, dentro del rectángulo de tu placa: si la línea se sale, tus escuadras se corren juntas lo justo para quedar dentro. El clic derecho corto, el doble clic derecho y la C siguen igual.
- En plena batalla, trazar un frente distinto cuesta lo mismo que cambiar de formación: unos segundos en los que la escuadra recibe más daño.

`Accion.mover` gana `rumbo` y `frente` opcionales y `Rechazo` gana `orden_invalida` (`protocolo.ts`). El reparto (`conForma`, `alTrazo`, `limitesDeColumnas`) es puro, en `src/batalla/trazo.ts`, y lo usan el servidor (`servidor.ts`, `reglas.ts`: `ordenar` y `desplegar` validan y recortan; `enLinea` desaparece) y el navegador (`vista.ts`: huellas y destinos de Espacio). Documentado en `docs/Analisis_Batallas_Bandidos.md` §3.8 y §4.3.

## [0.268.0] — 2026-12-14 · Batallas: banderas, y suministros que curan y reponen munición · motor 2621c120 (main, contrato 0.72.0)

Novedades:
- Las batallas de asedio, retoma, saqueo de pueblo, avanzada y contra rebeldes tienen banderas: el defensor guarda las suyas y su base, y el atacante, su base. Se toman en 60 s; las banderas no curan ni reponen nada.
- Gana quien toma la bandera base del enemigo (y también pierde el atacante que pierde la suya), además de dejar sin tropas al otro bando. Si caen las dos bases a la vez, gana el atacante. Si se acaba el tiempo, gana el defensor.
- La base del defensor está bloqueada hasta que caigan sus otras banderas; si las recupera, vuelve a bloquearse y se pierde lo que se llevara tomado de ella.
- Las banderas se ven en el campo, en el minimapa y arriba, con su dueño, lo que llevan tomado y si están bloqueadas, y avisan cuando cambian de manos. Al acabar la batalla dejan de verse las barras de toma.
- Los suministros (las casitas) ya no devuelven a los hombres caídos: curan a los heridos y reponen la munición de tus escuadras, un 10 % por segundo, mientras estén dentro y nadie del enemigo se lo dispute.
- En el campo abierto, el campamento de bandidos y las caravanas quedan dos suministros, uno para cada bando; ya no hay el del centro.

`servidor-batalla/banderas.ts` es la tabla, por tipo de batalla, de las banderas de cada bando y del suministro que va junto a cada una. `reglas.ts` reúne la toma de
suministros y banderas en `tomar`; `Paso.banderas` y `SuministroVisto.de` (el bando de cada suministro, que sustituye al nombre «centro») viajan por el protocolo, y `Razon`
gana `bandera_base` (en el `BattleResult`, `OBJETIVOS_CAPTURADOS`). `Bloque.curado` desaparece. El cliente pinta las banderas (`vista.ts`, `minimapa.ts`, `hud.ts`) y
`estado.ts` trae sus avisos y el texto del final. Documentado en `docs/Analisis_Batallas_Bandidos.md` §3.12; §3.9, §3.10 y §5 dejan la plaza central del asedio por sus banderas.

## [0.267.9] — 2026-12-14 · Batallas: recuadro, grupos y escuadras ociosas · motor 2621c120 (main, contrato 0.72.0)

Novedades:
- En batalla, arrastra con el botón izquierdo sobre el campo para elegir con un recuadro las escuadras que toca (con Mayús o Ctrl suma a las que ya llevas).
- La cámara se gira arrastrando con el botón central y se desplaza con WASD; Q y E la giran a izquierda y derecha, y Z la sube y X la baja (con Mayús, más deprisa). El botón derecho queda solo para mandar. Ctrl+A elige todo tu ejército, Ctrl+doble clic en una escuadra elige todas las de su tipo, e Intro quita la selección.
- Mayús+1…9 guarda las escuadras elegidas en un grupo y 1…9 lo vuelve a elegir; pulsado dos veces seguidas, centra la cámara en él. Los grupos se ven como pestañas sobre las cartas.
- Manteniendo Espacio, cada escuadra en marcha enseña la línea hasta donde va.
- La tecla . salta a la siguiente escuadra ociosa (quieta y sin combatir) y Mayús+. las elige todas; un botón sobre las cartas dice cuántas hay.

Todo en el cliente (`src/batalla/seleccion.ts`, `vista.ts`, `hud.ts`): el izquierdo ya no mueve la cámara (`mouseButtons` de OrbitControls: izquierdo y derecho nada, central gira;
el recuadro elige por la huella en pantalla). Los grupos van por `e.code` (Digit1…9): en teclado español Mayús+1 es «!». El destino de Espacio se guarda al dar la orden de mover (el servidor no lo manda).

## [0.267.8] — 2026-12-14 · Batallas: elegir varias escuadras con Ctrl+clic · motor 2621c120 (main, contrato 0.72.0)

Novedades:
- En batalla, Ctrl+clic (⌘+clic en Mac) en una escuadra o en su carta la suma a las que llevas elegidas, y si ya estaba elegida la quita.
- Atacar, mover, el alto y la retirada los cumplen todas las elegidas a la vez; si una de ellas huye, las demás obedecen igual.

`elegir` (`src/batalla/estado.ts`) reúne el clic de elegir del campo y de las cartas: solo, con Mayús suma, con Ctrl o ⌘ suma o quita. El
servidor de batallas (`servidor.ts`) ya no corta una orden a varios bloques en el primero que la rechaza: la cumplen los que pueden y el rechazo
solo llega si no la cumple ninguno.

## [0.267.7] — 2026-12-14 · Batalla contra bandidos a la vista de los demás · motor cd03327 (rama claude/project-thread-5g04pd, contrato 0.72.0)

Novedades:
- Cuando alguien ataca un campamento de bandidos, en el mapa se ve la batalla en lugar del campamento.
- Al tocarla, cualquier jugador que llegue a tiempo puede unirse a ella, y se ve cuántos héroes hay y cuántos caben; si ya no queda hueco, lo dice.

Contrato regenerado desde el motor cd03327 (`Batalla.resumen`: contexto y cupo por bando para quien no combate; `bloqueo_campamento_id` con el id
`band-N`). `batallaVisible` (`motor/proyeccion.ts`) ya no tira la batalla sin ticket: lee el resumen; trae `bloqueoCampamentoId` y, contra bandidos,
`campamentoId` y `nivel`. `mundo/bandidos.ts` (`bandidosEnElMapa`) quita del mapa 2D, del 3D y del clic el campamento que está en una batalla. La ficha
de la batalla contra bandidos enseña el nivel del campamento y apaga «Unirse» con el bando lleno.

## [0.267.6] — 2026-12-14 · Lo de cada héroe de otra Facción llega solo mirando de cerca · motor a362aa6 (main, contrato 0.71.0)

Novedades:
- Lo que ves al mirar de cerca una columna de otra Facción (nivel, heridas, si es mercenario, cuántos hombres y de qué nivel) sale de lo que viste en ese momento y vale sus 10 minutos.
- Cuando no se sabe el nivel de un héroe, ya no aparece «nivel 0».
- El tablón de mercenarios enseña el nivel de cada uno, para que sepas a quién contratas.

Contrato regenerado desde el motor a362aa6 (`InspeccionColumna.heroes`, `HeroeInspeccionado`; el héroe público de otra Facción llega sin nivel, herida,
`contratado`, ficha ni cantidades). `ContenidoInforme` de columna con `heroes`; `deCerca` (`ui/interaccionAjena.ts`) da lo que el informe sabe de un héroe
y lo leen la carta, la ventana y el motivo «Solo lleva héroes heridos». Fuera el `shortcut:` de `ventanaHeroeAjeno.ts`. En mercenarios y Séquito, un
nivel 0 no se pinta (un mercenario sin Facción ya no lo manda); el del tablón sale de `OfertaMercenario.nivel` (contrato 0.71.0).

## [0.267.5] — 2026-12-14 · Batallas: cartas de escuadra, estandartes, pantalla del Tab, sin «Al mapa» e informe al acabar · motor 85154aa (main, contrato 0.69.0)

Novedades:
- Las batallas tienen interfaz nueva: abajo una carta por escuadra (la de la tropa, con sus hombres, su moral y su nivel) y encima de cada carta lo que hace o le pasa (huye, sin fuerza, va tu héroe…); al elegir una ves su ficha de combate y cuántos enemigos lleva abatidos.
- Cada escuadra lleva en el campo un estandarte oscuro con el icono de su tropa; encima, su moral y una barra del color de su categoría.
- Las tropas y sus estandartes van del color de quién las lleva: las tuyas amarillas, las de tus mercenarios verdes, las de tus aliados azules y las del enemigo rojas. Lo que eliges se ve en blanco en su estandarte y con un círculo blanco bajo cada uno de sus hombres; ya no hay cuadro bajo las tropas. Su ficha sale a la izquierda, a media altura. También se elige una tropa haciendo clic en su estandarte.
- Las cinco tropas del principio tienen figura y formaciones propias: granjeros, leñadores y mineros van en reposo, sueltos y separados; la milicia de lanceros, en reposo ordenada y separada o en línea de dos filas con la de delante de rodillas; los honderos, en reposo o dispersos. Todas son de un tamaño parecido y sus hombres miran siempre al frente, también dispersos. Nueva formación «En reposo» en el riel.
- Los honderos disparan de verdad a la vista: voltean la honda sobre la cabeza y sus piedras vuelan en arco; las que fallan levantan polvo. Solo tiran hacia delante: al elegirlos ves su abanico de tiro y, al pasar el ratón por un enemigo, si está a tiro. Su carta y su ficha enseñan cuántas piedras les quedan.
- Suministros, carros y barras de toma van en azul si son de tu bando y en rojo si son del enemigo, ataques o defiendas.
- Antes de empezar solo ves a tu bando: el enemigo aparece al empezar la batalla. Mientras preparas, el riel solo trae las formaciones y «Listo».
- Arriba, el tiempo en una sola barra y, debajo, los carros de cada bando (cuáles te han robado y cuáles les has quitado) y las barras de lo que se está tomando.
- Bajo el minimapa, la calavera con cuántos enemigos llevan abatidos tus escuadras, y avisos cortos (2 segundos, como mucho 3 a la vez).
- Con Tab ves la batalla entera: los héroes de cada bando con sus escuadras (en pie, caídos, abatidos y si siguen conectados) y en el centro un minimapa grande.
- En una batalla ya no puedes salir al mapa a mitad (te dejaba derrotado): te quedas hasta el final, y no te llega nada del mundo mientras luchas.
- Los árboles que tapan a tus tropas o a las del enemigo se quedan en el tronco, como en otros juegos de estrategia, para que veas siempre la lucha.
- Al acabar una batalla tienes su informe en los avisos: si ganaste o perdiste, las bajas de cada escuadra, el botín o lo que perdiste.
- Al atacar un campamento ya no sale «Campamento destruido» antes de luchar.
- Cuando en un mismo sitio hay varios campamentos de bandidos, la lista dice a qué distancia está cada uno.

Fallos del análisis del 14-12 (capturas en `/mnt/project-files/batallas-navegador/`):
- «Al mapa» cerraba el socket y el servidor de batallas te expulsaba derrotado a los 15 s, mientras el mapa decía «Tu batalla sigue». Fuera el botón
  (`vista.ts`) y la rama de volver (`main.ts`, `alSalir` sin argumento). Con `#batalla` abierta, `style.css` oculta todo lo demás del `body` (avisos,
  cargas, paneles) salvo la sesión reemplazada y F3, y las teclas se cogen en captura en `window` (`stopImmediatePropagation`, salvo F3): la B o el Esc
  ya no tocan el mapa de debajo.
- Copas que tapan: `materialDeArbolesConHuecos` (`vistaCampo.ts`) descarta en el shader la copa (`tinte` 1 de `mundo3d/especies.ts`) de un árbol cuyo
  centro de copa está a menos de radio del bloque + 5 m de la línea cámara-bloque; la batalla da los bloques vivos en cada cuadro (`Vista3D.huecos`,
  hasta 64). `nieblaDelCampo` encadena el `onBeforeCompile` y la clave de programa que ya tuviera el material.
- Informe: con batallas jugadas el motor no manda `combate.*`, solo `heroe.cierre_batalla` a cada héroe (Batalla_Unity_Ciclo, 2026-11-16), que el
  cliente no oía. `informeDeCierre` (`informeCombate.ts`) lo convierte en informe (`jugada`: sin poderes; bajas por escuadra, botín, carro perdido,
  herido). Prueba: `pruebas/informeCierreBatalla.test.ts`.
- El «Campamento destruido» falso: tras `atacar`, si tu héroe está en una batalla abierta no se avisa (el campamento deja de verse mientras se lucha).
- «Aquí hay N cosas»: eran campamentos distintos del mismo nivel; `rotuloDe` añade la distancia al héroe (`abrirEleccionClic(..., desde)`).
- El saqueo de caravana «sin aviso» no se reproduce en el código: el «¡Te atacan!» sale siempre y entra solo a los 10 s.
HUD de la batalla (maquetas aprobadas por Víctor el 14-12: preparación, Tab y combate):
- Servidor (`servidor-batalla/`): cada bloque manda `tropaId`, `iniciales`, `de` (héroe dueño), `abatidos` (bajas causadas, repartidas por el daño dado:
  `reglas.ts paso`) y `hace` (`queHace`); el paso lleva `heroes` (estado conectado / sin conexión / salió / bot, y si se unió a mitad) solo cuando
  cambia; los carros llevan su bando de origen `de`. Antes de empezar, cada bando recibe su paso sin bloques, carros ni héroes del enemigo.
- Carga (prueba 15 contra 15, 1 CPU): los mensajes de más de 1 KB al jugador van comprimidos una sola vez (`deflateRawSync` nivel 1, en binario) y el mismo
  a todos; el navegador los abre en orden (`DecompressionStream('deflate-raw')`). Sin `perMessageDeflate`, que comprimía una vez por jugador y hundía el
  servidor con 10 batallas. En combate, un solo paso para los dos bandos (en la preparación, uno por bando). `distancia` sin funciones dentro, y una cota
  barata (`lejos`/`cerca`) para no medir a los bloques lejanos: las mismas batallas paso a paso, y con 10 batallas la CPU baja del 81 % al 12 % y la red
  de 22 MB/s a 3,8 MB/s. El campo se genera en un hilo aparte (`campoAparte.ts`, un `worker_thread` para todas las salas) y lo del relé de cada batalla
  va en cola mientras: el tirón al abrir una batalla baja de 2,8 s a 0,3 s. Las pruebas leen los mensajes con `pruebas/mensajeDeBatalla.ts`.
- Servidor igual que lo que pinta el navegador: cada tropa inicial forma con su forma propia (`src/batalla/formasDeTropa.ts`, que ahora lee también
  `reglas.ts`: la milicia en línea a 2 filas de 0,9 m, las levas en reposo a 1,7 m…) y solo toma sus formaciones (levas, reposo; milicia, reposo y línea;
  honderos, reposo y dispersa; la que no es suya pasa a su reposo). `blancoDeTiro` dispara solo dentro del abanico (35° a cada lado desde las esquinas
  del frente, `enAbanico`), y cada `BloqueVisto` lleva `blanco` (a quién disparó en el último paso) y `tiros` (los que le quedan a cada hombre).
- Cliente: `batalla/hud.ts` (cartas, riel, detalle, cima), `batalla/estandarte.ts` (sprite del estandarte), `batalla/tab.ts` + `estilos/batallaTab.css`,
  `estilos/batalla.css`; `vista.ts` monta la HUD nueva y deja fuera Alto/Carrera/Retirada en la preparación. La mesa (`npm run mesa-batalla`) sirve
  `/v1/datos` con los datos de `pruebas/plaza/datos.json`.

## [0.267.4] — 2026-12-14 · La columna ajena en bronce y la ventana de cada héroe · motor 4436f43 (main, contrato 0.69.0)

Novedades:
- Al tocar una columna o un ejército ajeno sale una carta de bronce: cada héroe en su placa, con su escudo, su clase, la tropa que lleva y un ojo.
- El ojo abre la ventana del héroe: su equipo pieza a pieza (toca una para ver su ficha) y la tropa que lleva.
- De lejos solo se ve lo que se ve en el mapa. Su nivel, si está herido, si es mercenario y cuántos hombres lleva cada escuadra y de qué nivel se saben mirando de cerca: el botón «Mirar de cerca» de la ventana, a 8 o menos, y él recibe un aviso. Lo visto vale 10 minutos.
- La cantidad de cada escuadra se ve con un rombo por hombre, y su nivel en números romanos.
- El escudo de arriba de las cartas de columnas y caravanas es algo más grande.

`ui/fichaColumna.ts` (carta, sustituye a la ficha de `interaccionAjena.ts`, que pierde `htmlFicha`, `htmlHeroe` y el «Composición» del informe) y
`ui/ventanaHeroeAjeno.ts` (ventana de la puerta con `ancho: 'heroe'`, centrada y sin barra de título). El motor sigue mandando nivel, heridas, ficha de
mercenario y cantidades en el héroe público: el cliente los esconde sin informe vigente de esa columna (`shortcut:`; pasarán al informe cuando cambie el
motor). El motivo «Solo lleva héroes heridos» tampoco sale sin informe. `.cv-cab` con el escudo a 54 px (gap 8, −4 px a la izquierda). Prueba
`pruebas/fichaColumna.test.ts`.

## [0.267.2] — 2026-12-14 · El juego pesa menos al cargar: fuera las notas internas del registro de cambios · motor 4436f43 (main, contrato 0.69.0)

Novedades:
- El juego tarda un poco menos en cargar la primera vez: ya no descarga las notas internas de cada versión, solo las novedades que se ven al entrar.

El paquete del jugador llevaba `CHANGELOG.md` entero (≈550 KB, con rutas, atajos y trucos de desarrollo) por el `?raw` de `pantallaAcceso.ts`. El
plugin `changelogDelJugador` de `vite.config.ts` (`recortarChangelog`) lo deja en versión, fecha y `Novedades:` de las tres últimas entradas, en
`npm run dev` y en el build. Bundle principal de 3.066 KB a 2.502 KB (gzip de 984 a 796 KB). Prueba en `pruebas/novedades.test.ts`: las mismas
Novedades y nada técnico. Repaso del build: el panel F4 de administración, `sesionBronzeAge`, `?sinNiebla`, la Vía Rápida y la mesa de batalla ya
no viajaban o salían apagados; `wiki/` y `carga/` son del jugador.

## [0.267.1] — 2026-12-14 · Mesa de batalla: el ticket se edita con F4 · motor 4436f43 (main, contrato 0.69.0)

Novedades:
- Para quien hace el juego: en las batallas de prueba se pueden cambiar los ejércitos de cada bando, sus tropas y el tipo de batalla. Para el jugador no cambia nada.

El selector de abajo a la izquierda pasa a un panel que abre F4 (`pruebas/batalla/panel.ts`): tipo, duración, héroes (nombre, clase, a tus órdenes),
escuadras (tropa, efectivos, nivel), escuadras sin héroe y el contexto en JSON. El ticket editado se guarda en `localStorage` y la página lo manda
entero (POST a `/__mesa/abrir`, protobuf en base64); `rele.ts` le pone su `battleId`. En la mesa, F4 no pone el Testudo. Comprobado que
`npm run build` no lleva nada de la mesa.

## [0.267.0] — 2026-12-14 · Mesa de batalla: la batalla por dentro sin partida · motor 4436f43 (main, contrato 0.69.0)

Novedades:
- Para quien hace el juego: ahora se puede abrir una batalla de cada tipo al momento, sin montar una partida, para ir mejorando cómo se ve y se maneja la batalla. Para el jugador no cambia nada.

`npm run mesa-batalla` abre `pruebas/batalla/`: el plugin `mesaBatalla` de `vite.config.ts` arranca dentro de Vite el servidor de batallas
(`pruebas/batalla/rele.ts`, que hace de relé como `batallaDosJugadores.test.ts`) y la página abre `src/batalla/vista.ts` con su token. Once tickets
de muestra del contrato, uno por contexto (`pruebas/batalla/tickets.ts`, `?tipo=`), con tropas y clases de héroe del juego. Los cuatro de rebeldes
abren pero no se juegan: el servidor de batallas no pone a los rebeldes de poder fijo. `pruebas/mesaBatalla.test.ts` abre cada uno y entra.

## [0.266.4] — 2026-12-14 · Elegir el sitio de una aldea con su pergamino, tocar caravanas en el mundo y «Todo en orden» · motor 4436f43 (main, contrato 0.69.0)

Novedades:
- Al elegir dónde levantar una aldea, tocar el mapa ya no la marca a la primera: sale un pergamino junto al punto con la tierra que tiene (y la mejor de la zona), lo que daría por minuto, lo lejos que queda de la plaza, el coste y lo que tarda la obra. La pones con «Colocar aquí» o pruebas «Otro punto».
- Si el sitio no vale, el pergamino te dice por qué (fuera de la zona, tierra pobre, pegada a una plaza, a un pueblo o al río) y te deja elegir otro punto.
- Ya puedes tocar las caravanas en el mundo. Sale su carta de bronce con su escudo, lo que lleva, la escolta y lo lejos que está, y lo que puedes hacer: a la tuya, seguirla (y reclamar la Caravana de Fundación que vuelve sola); a una ajena, inspeccionarla, seguirla o interceptarla; a una enemiga, perseguirla o interceptarla; a una aliada, inspeccionarla o seguirla. De la tuya ves también la carga y sus carros.
- Interceptar la caravana (o atacar la columna) de una Facción con la que no estás en guerra te pide confirmarlo: es declararle la guerra.
- En el Orden de la plaza, «Qué está pasando» dice «Todo en orden» cuando no hay campamentos de descontento ni pueblos en resistencia u ocupados, y avisa de lo que este orden ya permitiría.

`selectorDePunto.abrir` acepta una carta (`htmlCartaDeAldea`, `ui/pueblos.ts`): con ella el clic solo fija `eleccionEnMapa.punto` y la carta (`.orden-detalle`, el pergamino de varillas del Mercado) se pinta junto al punto en cada repintado (`main.ts` `pintarCartaDeEleccion`); el sitio se marca en el lienzo con el aro de la aldea. El porqué sale de `sitioDeAldea` (`mundo/fertilidad.ts`), que comparte la comprobación con `sitiosDeAldea`. Prueba nueva `pruebas/cartaDeAldea.test.ts`.

Caravanas al tocarlas: el clic (2D y 3D) busca en `proyeccionAlInstante()` (lo que pinta la vista; la última proyección se queda atrás mientras marchan) y una ajena vacía ya no pasa por propia (`esCaravanaPropia`, `motor/proyeccion.ts`: la avistada nunca trae su plaza de origen). Carta nueva `ui/fichaCaravana.ts` (`FICHA_CARAVANA_AJENA` sale de `interaccionAjena.ts`; `FICHA_CARAVANA_PROPIA` y `caravanasPropiasBajoElClic`, tipo `caravana`); `interaccionAjena.ts` gana `relacionCon`, el vasallaje como motivo y `peligro` en atacar: sin guerra se confirma y se manda `declaraGuerra`. Seguir llega a las caravanas (`pasoDeSeguir`, `motivoParaSeguir`) y sigue la posición al instante. Reclamar manda `reclamarCaravana` sin `politicaDeUnion`. Orden: `htmlQuePasa` (`ui/ordenPublico.ts`). Pruebas nuevas `pruebas/fichaCaravana.test.ts` y `pruebas/caravanasAlTocar.test.ts`.

## [0.266.3] — 2026-12-14 · Fronteras en greca, la barra abre cada pestaña y la sombra de arriba en su sitio · motor 4436f43 (main, contrato 0.69.0)

Novedades:
- La sombra que cae desde arriba de la pantalla vuelve a verse bien: ahora solo bajan los botones de arriba a la derecha y tu avatar, no la barra entera.
- Las fronteras y tu zona se dibujan en el mundo con una banda de greca del color de cada Facción, y por dentro el color se desvanece en una franja estrecha; el resto de la zona deja el suelo con su color de siempre. Las zonas que solo recuerdas siguen a trazos.
- En la barra de arriba de la plaza, tocar el mantenimiento, la nutrición o el orden abre el Estado justo en esa pestaña; tocarlo otra vez lo cierra.

En la 0.266.2 se bajó la barra del jugador entera (`top: 10px`), con su degradado; ahora la barra vuelve a `top: 0` y solo `.jugador-botones` baja 10 px (`src/style.css`).
Frontera y zona en el 3D: cinta con textura de greca (`trazos.ts`, `ANCHOS.frontera`/`zona` 0.8 u) y, debajo, una cinta de degradado de 3 anchos de banda hacia dentro. Fuera el relleno del territorio en el suelo (`territorio.ts`, `rellenosDeTerritorio`, `ALFA_TERRITORIO`, `MundoEnVista.territorios`; `refuerzo` pasa a `trazos.ts`) y `discontinuo` de `TrazoEnVista`. El mapa 2D no cambia.
Barra de la plaza (`main.ts` `renderPieDePlaza`): la pieza tocada elige la pestaña del Estado (mantenimiento, consumo u orden) y otro clic con esa pestaña abierta la cierra.

## [0.266.2] — 2026-12-13 · La plaza en bronce y greca: barra, riel, blasón y la ventana de nivel, Fundación y Población · motor 4436f43 (main, contrato 0.69.0)

Novedades:
- La barra de arriba de la plaza es una sola pieza, sin letreros, y la nutrición se ve en una barra de bronce con sus tramos y una marca de dónde estás.
- La medalla de las raciones va junto a la barra de nutrición.
- El riel de abajo lleva bandas de greca y botones sin recuadro.
- La carta del blasón enseña la gente de la plaza: cuántas almas hay, si crece, no crece o baja, y cuánto sitio queda en las casas. Al tocarla se abre su detalle.
- El medallón del nivel abre una ventana grande con tres pestañas: Subir de nivel, Fundación (antes en Territorio) y Población.
- La pestaña Población dice cuánto crece cada clase por minuto, qué la está ayudando, qué la frena y qué podría ayudarla.
- Al salir al mundo desde un campamento de mercenarios ya puedes quitar a los de tu Séquito que van contigo: se quedan guardando la plaza donde resides.
- Los botones de arriba a la derecha y tu avatar se separan un poco de la esquina de la pantalla.
- La Crónica y la Información de la plaza se abren ahora desde el menú de tu avatar, junto a «Cerrar sesión».
- Tus escuadras en la Base y en «Lo que llevas» son ahora placas de bronce con el cuadro del color de su rareza, sus datos con letrero y las flechas del orden debajo.
- Las escuadras prestadas por un campamento llevan una cinta «prestada» en su cuadro, en todas las cartas: salida, convocatoria, guarnición, escolta, Base y «Lo que llevas».

Maquetas cerradas con Víctor el 2026-12-13 (docs/Diseno_Interfaz.md §8). `src/ui/crecimientoPoblacion.ts` rehace en el cliente la cuenta del
crecimiento del motor (`Poblacion::crecer`/`nutrir`) con lo que ya llega de la plaza, sin tocar el motor (aproximada: el resto fraccionario no llega
y la cobertura de cada bien se toma entera). Barra, riel y blasón: `src/ui/hudPlaza.ts`, `src/ui/raciones.ts`, `src/estilos/hudBronce.css`. La ventana
'ascenso' pasa a grande con pestañas `subir`, `fundacion` y `poblacion` (`src/ui/ventanaNivel.ts`, `src/ui/pestanaPoblacion.ts`,
`src/estilos/ventanaNivel.css`); Territorio se queda con Pueblos y aldeas. «Quitar» del Contigo en el campamento manda `ordenarMercenario` guardar la
plaza de residencia (`src/ui/salidaComoEjercito.ts`). Crónica sale de la barra del jugador y el «?» de la plaza desaparece: los dos pasan al menú
del avatar (`menuEsquinaHtml`, `src/main.ts`); barra y avatar bajan 10 px y se apartan 10 px del borde (`src/style.css`). Cartas de tropa (opción B de la maqueta): `tropaConColor` lleva `prestada` (la cinta en el
cuadro, `.tropa-cinta`) y todas las cartas de escuadras propias se la pasan; Base y «Lo que llevas» como placa con `htmlFlechasDeOrden`.

## [0.266.1] — 2026-12-13 · Lo de pruebas se queda en pruebas · motor 2f5a523 (rama claude/project-thread-73tpl2, contrato 0.69.0)

Novedades:
- La Vía Rápida de Construcción ya no está entre las políticas que puedes promulgar.

Las batallas de caravana pasan a main (decisiones de Víctor, 2026-12-13). La Vía Rápida (`OCULTAS` en `src/ui/panelTesoreria.ts`) y el
panel de administración F4 (`src/main.ts`, con `import()` dinámico) solo salen con `import.meta.env.DEV` (`npm run dev`): el paquete de
producción no los lleva. El CHANGELOG deja de repetir números: las entradas 0.261.0–0.261.2 de la rama de las batallas pasan a ir dentro
de la 0.262.0; las novedades de la 0.264.0, 0.264.1, 0.264.6 y 0.265.0 ya no anuncian al jugador lo que es de pruebas. README: el F4, solo
con `npm run dev`.

## [0.266.0] — 2026-12-13 · Las batallas de caravana con el saqueo de los bandidos y el levantamiento · motor c7fc60c7 (main 1e325a3b), rama claude/batallas-caravana-sync (contrato 0.69.0)

Novedades:
- Llega a esta versión el levantamiento de los rebeldes y la plaza tomada, con su retoma.
- Cuando los bandidos asaltan una caravana se lucha por los carros en el campo de batalla: los carros que se quedan los bandidos se pierden, y los que salvas siguen su camino.
- La caravana de fundación también se defiende en batalla cuando la asaltan los bandidos.
- Los avisos del saqueo dicen cuántos carros se han perdido.

Une `main` del cliente (0.261.22) y del motor (1e325a3b, orden público fase 4). El saqueo de caravana de los bandidos (contexto `SaqueoCaravana`)
abre la batalla de caravana con carros en `servidor-batalla/`: los bandidos van al lado vacío (`bandidosDeLaBatalla`), sin rendición, y con el
tiempo agotado gana el defensor; `resolverConNumeros` suma su poder a su lado. `src/ui/avisos.ts`: `carrosPerdidos` en los textos del saqueo.
Contrato regenerado desde `claude/batallas-caravana-sync` c7fc60c7. Pruebas: `batallaCaravana` (el saqueo) y `campamentosYSaqueo` (textos).

## [0.265.0] — 2026-12-13 · Las batallas de caravana junto a todo lo nuevo del juego · motor e84fde7f + main 5c06a8ac, rama claude/batallas-caravana-sync (contrato 0.68.0)

Novedades:
- Llega a esta versión todo lo nuevo del juego: el orden público de las plazas (con sus campamentos de descontento, la resistencia y la ocupación de pueblos y atalayas), el saqueo de caravanas por los bandidos, retirar un trueque, la caravana que se monta en el taller, las caravanas perdidas en la flota y los mercenarios sin orden.
- Las batallas de caravana y todo lo de las versiones anteriores siguen igual.

Une `main` del cliente (0.261.0–0.261.21) a la rama de las batallas de caravana (0.264.7). Las entradas de abajo vienen de los dos lados: primero las de la rama (0.264.7 a 0.261.0, batallas) y después las de `main` (0.261.21 a 0.261.0); los números 0.261.0–0.261.2 se repetían porque las dos ramas los usaron por su cuenta (desde la 0.266.1 los de la rama van dentro de la 0.262.0). Contrato regenerado desde el `proto/` de la unión del motor (`claude/batallas-caravana-sync`, aún sin commit), por eso `REVISION` dice `e84fde7f+5c06a8ac`. `src/motor/proyeccion.ts`: las batallas de la proyección salen de `batallaVisible` (de `main`), solo las que están en marcha (de la rama), y los héroes de cada bando cuentan los que se unieron (de la rama). `src/style.css`: los estilos de los dos lados.

## [0.264.7] — 2026-12-12 · Batallas de caravana más cortas y carros a la vista · motor e84fde7f, rama claude/batallas-caravana (contrato 0.56.0)

Novedades:
- En las batallas de caravana los dos ejércitos empiezan a unos 120 m uno del otro: se llega antes al choque.
- Un carro o un círculo de llegada ya no aparece dentro del agua o de un acantilado: se coloca en tierra, hacia su bando.
- Los carros salen en el minimapa de la batalla, del color de su bando y con borde amarillo si se disputan.

`src/batalla/campo/ticket.ts`: en una caravana las placas van a 60 m del centro (`PARAMETROS_CARAVANA`); el generador deja de acortar por debajo de 100 m solo si ya empieza por debajo. `servidor-batalla/batalla.ts`: `alSeco` acerca a su placa los carros y el círculo de llegada que no se pisan, al abrir la sala. `src/batalla/minimapa.ts`: los carros. README: la sección «Batallas en local». `pruebas/batallaPuntaAPunta.test.ts`: la prueba del campamento busca su batalla por su id, no la primera de la lista.

## [0.264.6] — 2026-12-12 · La Vía Rápida de Construcción vuelve a ofrecerse · motor e84fde7f, rama claude/batallas-caravana (contrato 0.56.0)

Novedades:
- Nada nuevo para el jugador: la Vía Rápida de Construcción solo sale en las partidas de prueba (desde la 0.266.1).

`src/ui/panelTesoreria.ts`: `OCULTAS` queda vacío; el filtro sigue para la próxima que haya que esconder.

## [0.264.5] — 2026-12-12 · El carro de la batalla gira y es el del mapa · motor e84fde7f, rama claude/batallas-caravana (contrato 0.56.0)

Novedades:
- En las batallas de caravana los carros giran hacia donde van, con el buey delante, y al empezar miran al centro del campo.
- Los carros de la batalla son los mismos que ves en el mapa, con la lona del color de su bando.
- Alrededor de cada carro se ve ya el círculo en el que hay que meter soldados para robarlo.

- `src/batalla/vista.ts`: `pintarCarros` nunca entraba en el bloque «se movió», porque la primera distancia es NaN y `NaN > 0.5` es falso:
  ni el carro giraba ni se dibujaba su aro (desde el 0.263.0). Ahora `!(d <= 0.5)`. `nuevoCarro` usa el carro del mapa
  (`mundo3d/figuras.ts`, `carro`, ahora exportado y con la lona como parámetro) a 1,5 veces la escala de los soldados.

## [0.264.4] — 2026-12-12 · Los bordes de la batalla, sobre el suelo · motor e84fde7f, rama claude/batallas-caravana (contrato 0.56.0)

Novedades:
- Los bordes y círculos de la batalla se pintan sobre el suelo: los árboles y lo que haya delante ya los tapan, en vez de verse por encima de todo.

- `src/batalla/vista.ts`: los aros y bordes del suelo (despliegue, llegadas, zona de los carros, aro de cada carro y de cada suministro)
  dejan `depthTest: false` por `SOBRE_EL_SUELO` (prueban la profundidad sin escribirla, con `polygonOffset` para no parpadear con el relieve).
  Las barras de los carros y de moral siguen encima de todo.

## [0.264.3] — 2026-12-12 · Despliegue en rectángulo y la zona de los carros a la vista · motor e84fde7f, rama claude/batallas-caravana (contrato 0.56.0)

Novedades:
- Antes de empezar la batalla colocas tus tropas dentro de un rectángulo delante de tu bandera, en lugar de un círculo.
- En las batallas de caravana se ve el borde del rectángulo donde salen los carros de cada bando, de su color.

- `servidor-batalla/reglas.ts`: `REGLAS.despliegue` pasa de un radio de 60 m a `{ ancho: 120, fondo: 60 }`; `zonaDeDespliegue` (centrada en
  la placa, con el eje de huida del bando) y `dentroDe`; `desplegar` recibe la zona. `Batalla.arranques`, el rectángulo de los carros.
- `servidor-batalla/batalla.ts`: `crearBatalla` calcula el rectángulo de los carros de cada bando (5 m de margen alrededor de sus filas).
- `servidor-batalla/protocolo.ts`: `Rect`; `CampoDeBatalla.despliegue` es un `Rect` y `CampoDeBatalla.arranques` es nuevo.
- `src/batalla/vista.ts`: `marcoSobreElCampo` dibuja el borde de un rectángulo pegado al relieve: el de despliegue, en amarillo antes de
  empezar, y el de los carros de cada bando, de su color, toda la batalla.
- Pruebas: el despliegue en el rectángulo (también en la esquina, a más de 60 m de la placa) y cada carro dentro del rectángulo de su bando.

## [0.264.2] — 2026-12-12 · Los carros de la batalla, con buey y del color de su dueño · motor e84fde7f, rama claude/batallas-caravana (contrato 0.56.0)

Novedades:
- En las batallas de caravana el toldo de cada carro es del color del bando que lo tiene, y cambia cuando te lo roban.
- Los carros avanzan de frente, mirando hacia donde van, y un buey tira de cada uno.

- `src/batalla/vista.ts`: `nuevoCarro` devuelve también el material del toldo, que `pintarCarros` tiñe con `COLOR[dueno]`; el carro gira
  hacia su último desplazamiento (`atan2` sobre el eje z, que es su eje largo); buey y lanza delante del carro; `carroEn` sube por los padres
  para que el clic en el buey también elija el carro.

## [0.264.1] — 2026-12-12 · La lista del panel F4 se lee · motor e84fde7f, rama claude/batallas-caravana (contrato 0.56.0)

Novedades:
- Nada nuevo para el jugador: es un arreglo de una herramienta de pruebas.

- `style.css`: `.panel-admin option` con el fondo oscuro del panel (la lista nativa salía blanca con las letras del pergamino).

## [0.264.0] — 2026-12-12 · Panel de administración (F4) · motor e84fde7f, rama claude/batallas-caravana (contrato 0.56.0)

Novedades:
- Nada nuevo para el jugador: es una herramienta para probar la partida, que solo sale en las partidas de prueba (desde la 0.266.1).

- `src/ui/panelAdmin.ts`: el panel (combo con los 23 códigos de `administracion`, plantilla JSON de cada uno rellena con tus ids y la
  posición de tu primer ejército, Enviar y el resultado con los ids creados o el rechazo). Lo que se puede romper (leer el JSON, mandar la
  orden, el texto del resultado) en `pruebas/panelAdmin.test.ts`.
- `apiCliente.ts`: `entrarComoAdmin` abre una sesión `CLIENTE_ADMIN_WEB` con otra cuenta y rechaza la tuya (el motor reemplaza la sesión
  por cuenta, así que echaría tu partida); `datosParaAdmin`, y la cuenta propia por `GET /v1/sesiones/actual` cuando no está en memoria
  (tras recargar la página). El README lo cuenta en «Uso».

## [0.263.0] — 2026-12-11 · Batallas de caravana: la batalla de carros · motor e84fde7f, rama claude/batallas-caravana (contrato 0.56.0)

Novedades:
- En las batallas de caravana se pelea por los carros: cada bando los lleva a su círculo de llegada y, si aguantan allí un minuto, quedan a salvo.
- Para robar un carro rodéalo con tus soldados hasta llenar su barra; con más soldados va más deprisa, y si el enemigo también está, se para.
- Elige un carro de tu bando con un clic y llévalo con el clic derecho, como a tus tropas.
- Tu bando puede rendirse: hace falta que lo vote más de la mitad de los jugadores conectados.
- Una batalla de caravana puede acabar en empate: con todos los carros a salvo o al acabarse el tiempo. Al final ves cuántos carros se queda cada bando.
- Tus aliados que se unen a mitad aparecen en tu círculo de llegada.

- Contrato regenerado desde el motor e84fde7f (`npm run contrato` con `MOTOR=` la copia de la rama): `CaravanaEnJuego.lado` y `.clase`,
  `RazonVictoria.RENDICION` y `TODOS_ASEGURADOS`, `BattleResult.empate`.
- `servidor-batalla/reglas.ts`: los carros (`Carro`, `carrear`): conquista como bandera (30 s con un soldado, hasta 3 veces más rápida con
  20), parada con los dos bandos, se vacía sin el que la toma, se mueven a 1 m/s sin enemigos en su círculo, se aseguran en 60 s en el
  círculo de llegada de su bando (la cuenta se para con el enemigo dentro); los de un bando sin humanos los lleva la IA a su círculo.
  `moverCarro`, `repartoDeCarros` y `final` con empate (todos asegurados o el tiempo en una caravana).
- `servidor-batalla/batalla.ts`: `carrosDelTicket`; en `crearBatalla`, los carros de cada bando 15 m detrás de su placa (filas de 8 a 5 m)
  y los círculos de llegada a 40 m del borde; `incorporar` despliega en el círculo de llegada. `resultadoDe` manda un objetivo por carro,
  `empate` y la razón; fuera el atajo de `carrosPerdidos` y `fraccionCarrosPerdidos`. Con números, una caravana cuenta como exterminio.
- `servidor-batalla/servidor.ts` y `protocolo.ts`: las órdenes `carro` y `rendirse`, la rendición con la mitad más uno de los conectados del
  bando, los carros y los votos en cada paso, los círculos en el campo y el `fin` con `ganador: null` y los carros de cada bando. Si se
  desconecta quien movía un carro, se queda quieto; su voto de rendición se borra.
- `src/batalla/vista.ts` y `estado.ts`: los carros vivos con su círculo, su barra y su cuenta de asegurar, los círculos de llegada, elegir y
  mover un carro, el botón y el recuento de la rendición, los avisos de los carros y la pantalla de fin con empate y reparto de carros.
- Pruebas: `pruebas/batallaCaravana.test.ts` (reglas, resultado, números y la rendición en el servidor) y tres de punta a punta en
  `pruebas/batallaPuntaAPunta.test.ts` contra el motor de la rama: emboscada defendida, emboscada rendida y ejército contra ejército con
  la caravana de fundación.

## [0.262.23] — 2026-12-11 · Batallas: los carros perdidos como los lee el motor · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Arreglado: si ganabas el asalto a una caravana, la batalla no se daba por terminada y tu ejército se quedaba bloqueado hasta que se anulaba.

- `servidor-batalla/batalla.ts`: `carrosPerdidos` manda `"5:0"` en vez de `"car-5:0"`, el formato que acepta el validador del motor
  (el contrato dice el otro). Se adapta el servidor de batallas y no el motor (decisión de Víctor, 2026-12-11); anotado con `shortcut:`.

## [0.262.22] — 2026-12-11 · Batallas: caravanas · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En el asalto a una caravana se ven sus carros en el campo, detrás de los que la defienden.

- `servidor-batalla/batalla.ts`: `carrosPerdidos` nombra, si gana el atacante, los últimos ⌈n × `fraccionCarrosPerdidos`⌉ carros de cada
  caravana en juego (§3.10), en el `BattleResult` jugado y en el resuelto con números. `DatosDeBatalla` lee la fracción de `/v1/datos`.
- `src/batalla/vista.ts`: `ponerCarros`, los carros de decorado en fila 25 m detrás de la placa del defensor.
- Probado contra el motor local (caravana de fundación que vuelve sola, asaltada y ganada): el motor rechaza el resultado con
  `CarroInexistente("car-5:0")`. Su validador espera `"5:0"` aunque el contrato dice `"car-7:0"`: fallo del motor, anotado con `shortcut:`.

## [0.262.21] — 2026-12-11 · Batallas: el que se desconecta sale con sus mercenarios · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Arreglado: si te desconectabas de una batalla y llevabas mercenarios de tu séquito, ellos se quedaban luchando y tu columna seguía atrapada en la batalla hasta que acababa. Ahora salen contigo, derrotados como tú, y puedes moverte en cuanto vuelves al mapa.

- `servidor-batalla/servidor.ts`: `expulsar` saca también a los participantes con `comandante_id` del desconectado, cada uno con su
  `SalidaBatalla` derrotada y sus bajas; el motor solo suelta la columna cuando no queda nadie de ella dentro. Fuera `aLaIA` (`reglas.ts`),
  que se queda sin uso. Prueba en `batallaDosJugadores` (Bea con un mercenario).

## [0.262.20] — 2026-12-11 · Batallas: los aros siguen el terreno · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, el círculo donde colocas tus tropas y los de los puntos de suministro van pegados al suelo y siguen sus cuestas: ya no flotan.

- `src/batalla/vista.ts`: `aroSobreElCampo` sustituye al `RingGeometry` plano del despliegue y de los suministros: cada vértice a la altura
  del campo bajo él (+0,5 m), con un segmento cada 2 m de borde. El de los suministros cuelga de la escena, no de la casita.

## [0.262.19] — 2026-12-11 · Batallas en el mapa · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Mientras dura una batalla, en el mapa se ve la batalla en su sitio, y no los héroes ni las tropas que luchan dentro. Al acabar, la batalla desaparece y vuelven a verse y a poder moverse.
- Arreglado: si una batalla se perdía del todo, los héroes se quedaban a la vista en el mapa sin poder moverse durante media hora. Ahora salen de ella al momento, con todas sus tropas y sin heridas.

- `src/motor/proyeccion.ts`: `batallas` ya no va vacío (resto del paso al motor en Rust): las batallas convocando, asignadas o en curso,
  con su punto, contexto, bandos y `ladoPropio`; las columnas de su `bloqueo_ejercito_ids` no se ven (las ajenas no se listan y las propias
  llevan `enBatalla`, que saltan `mundo3d/estado.ts` y `render.ts`). Prueba en `pruebas/batallasEnElMapa.test.ts`.
- `servidor-batalla/rele.ts`: con la batalla perdida manda `salidasSinCastigo` (`batalla.ts`): cada héroe sale desconectado, sin derrota y
  con sus escuadras enteras, y el motor los suelta en el acto; la batalla se queda en fallida al vencer su plazo (shortcut: el campamento
  de bandidos sigue apartado hasta entonces).

## [0.262.18] — 2026-12-11 · Batallas: cortes de conexión · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Si se corta la conexión con la batalla, el juego vuelve a intentarlo 5 veces, cada 3 segundos, y sigues donde estabas.
- Si la batalla se pierde del todo, queda anulada: nadie gana y nadie pierde hombres, y todos vuelven al mapa como estaban.
- Si solo se te corta a ti y no vuelves en esos intentos, la batalla sigue para los demás y tú sales de ella derrotado: vuelves al mapa herido, con tus tropas y las bajas que llevaran. Los mercenarios de tu séquito siguen luchando solos.

- `src/batalla/vista.ts`: `REINTENTOS` (5) cada `ENTRE_REINTENTOS_MS` (3 s), cada uno con 3 s para que llegue el campo; un error al volver
  cuenta como fallo; agotados, o con `expulsado` al entrar, la pantalla «Fuera de la batalla».
- `servidor-batalla/rele.ts`: si pierde el servidor a mitad, reintenta igual con `retomar`; si el servidor ya no la tiene (cierra con
  `PERDIDA`, 4004) o se agotan, sale sin resultado y el motor la da por fallida al vencer su plazo (shortcut: hasta entonces las columnas
  siguen apartadas; adelantarlo pide al motor una salida «sin resultado»).
- `servidor.ts`: tras `SIN_CONEXION_MS` (15 s) sin volver, `expulsar` manda al relé una `SalidaBatalla` (`SALIDA_DESCONEXION`, derrotado,
  sus escuadras con las bajas de `escuadrasDeLaSalida`), saca sus bloques del campo y da a la IA los de sus mercenarios (`aLaIA`); ya no
  entra (`EXPULSADO`), no frena el «listo» y el resultado final no le nombra (`salidos` en `bajasPorEscuadra` y `resultadoDe`). El relé
  reenvía la salida al lanzador (shortcut: sin relé conectado en ese instante, la salida se pierde). Pruebas en `batallaReglas`,
  `batallaLote` y `batallaDosJugadores`.

## [0.262.17] — 2026-12-11 · Batallas: 10 segundos de aviso y entráis los dos · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Cuando atacas a otro jugador, a él le sale «¡Te atacan!» y a ti «Vas a la batalla», con una cuenta atrás de 10 segundos. Al acabar, entráis los dos en la batalla. Con el botón puedes entrar antes.
- La batalla no empieza antes de tiempo sin el atacado: el «Listo» solo vale cuando los dos estáis dentro y lo habéis dicho. Si no, empieza al acabar la preparación.

- `src/main.ts`: `alAsignarBatalla` muestra a los dos bandos el aviso con cuenta atrás (`ENTRAR_EN_S`, 10 s) y abre la vista al acabar
  (shortcut: la cuenta empieza al recibir la asignación cada cliente). `servidor-batalla/servidor.ts`: `todosListos` pide a todos los humanos
  con token dentro y listos; fuera los 30 s de la 0.257.16.

## [0.262.16] — 2026-12-11 · Batallas: se espera al que atacan · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Arreglado: si atacabas a otro jugador y decías «Listo», la batalla empezaba sin él. Ahora tiene 30 segundos para entrar. Si entra, la batalla no empieza hasta que los dos digáis «Listo» o se acabe la preparación.

- `servidor-batalla/servidor.ts`: `todosListos`, el «listo» de los que están solo adelanta el comienzo si han entrado todos los humanos con
  token o han pasado los 30 s para entrar (`ENTRAR_S`) desde que se abrió la preparación; también lo mira el reloj. Lo reproduce
  `pruebas/batallaDosJugadores.test.ts` (Ana entra sola y dice «listo»).

## [0.262.15] — 2026-12-09 · Batallas, fase 2: dos jugadores frente a frente · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Dos jugadores pueden enfrentarse en la misma batalla, uno en cada bando: cada uno manda solo sus tropas y las dos responden al momento.

- `pruebas/batallaDosJugadores.test.ts` (fase 2): el servidor de batallas de verdad, la prueba de relé y dos clientes, uno por bando y con
  un mercenario: cada uno ve y manda lo suyo (lo ajeno, `no_es_tuyo`), los dos dicen «listo» y se atacan a la vez. Una orden se ve aplicada
  en el paso siguiente (por debajo de 600 ms en la prueba, 250 ms de paso).

## [0.262.14] — 2026-12-09 · Batallas, fase 2: «te atacan» y volver a la batalla · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Si te atacan, ya no se abre la batalla de golpe: sale arriba un aviso con «Entrar en la batalla». Si atacas tú, se abre como siempre.
- En la batalla, el botón «Al mapa» te deja volver al mapa sin pararla. Un aviso con «Volver a la batalla» te lleva de nuevo a ella.

- `src/main.ts` (§4.4): `alAsignarBatalla` abre la vista si `iniciada_por` es tu héroe y, si no, `avisoDeBatalla`, que también sale al
  cerrar la vista a mitad (shortcut: no se quita solo si la batalla acaba sin que entres). `vista.ts`: el botón y `alSalir(acabada)`.

## [0.262.13] — 2026-12-09 · Batallas, fase 2: los que se unen a mitad · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Si te unes a una batalla ya empezada, tus tropas entran por el borde de tu lado, mirando al centro, y luchan desde ese momento. Si llegas en los últimos 30 segundos, ya no entran.

- `servidor-batalla/batalla.ts` (§3.8): `bloquesNuevos` sale de `crearBatalla` (quién manda, el héroe en su primera escuadra o en su bloque
  mínimo) e `incorporar` lo usa con lo que aún no está desplegado: en línea a 15 m del borde de su bando. Se va el shortcut de la fase 0.
- `servidor.ts`: despliega al recibir la incorporación y manda otra vez el campo a quien recibe bloques (un comandante ya dentro y su
  mercenario); `campoPara`. `vista.ts`: con el campo repetido, la cámara se queda donde está.

## [0.262.12] — 2026-12-09 · Batallas, fase 2: los mercenarios con su comandante · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, los mercenarios de tu séquito que luchan a tu lado los mandas tú, como tus propios bloques. Si no estás en esa batalla, luchan solos.

- `servidor-batalla/batalla.ts` (§3.8): el bloque de un participante con `comandante_id` lo manda su comandante si es un humano de su
  bando en el ticket; si no, la IA de su bando. Prueba en `pruebas/batallaLote.test.ts`.

## [0.262.11] — 2026-12-09 · Batallas, fase 1: la retirada y el héroe sin soldados · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, el botón «Retirada» (o la tecla R) saca a tus bloques elegidos corriendo por el borde de tu lado. Los que salen se salvan: sus hombres siguen vivos.
- Si tu héroe llega a una batalla sin soldados, entra él solo: no lucha y solo puede retirarse.
- Arreglado: cuando un bloque que huía salía del campo, el aviso decía que se rehacía. Ahora avisa de que ha salido del campo.

- `servidor-batalla/reglas.ts`: la orden `{ retirada: true }` (§4.3), que corre hacia el borde de su bando como la huida pero obedeciendo;
  el bloque sale con el estado `fuera` de siempre (shortcut: sin rodeo ante el agua honda). `Bloque.sinFuerza` (§3.7): no hace daño, no
  cuenta para ganar y `ordenar` le rechaza todo menos la retirada (`solo_retirada`). Con tipos estrictos en `suministrar`.
- `batalla.ts`: el héroe humano sin bloque entra con uno mínimo de un hombre, `heroe-<id>`, sin escuadra en el resultado.
- `protocolo.ts` y `servidor.ts`: la acción, el rechazo y `BloqueVisto.sinFuerza`. `vista.ts`: el botón, la R y el texto del HUD.
  `estado.ts`: el aviso del que sale del campo.

## [0.262.10] — 2026-12-09 · Batallas, fase 1: minimapa y puntos de suministro · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla hay un minimapa arriba a la derecha, con tu lado abajo: el terreno, los bloques de los dos bandos y los puntos de suministro. Un clic en él lleva la cámara allí.
- Tres puntos de suministro, cada uno una casita con el tejado del color de su dueño: uno junto a tu placa, otro junto a la del enemigo y uno de nadie en el centro. Tus bloques dentro de uno tuyo se curan: un 10 % de su vida por minuto, y recuperan hombres caídos.
- Los suministros se conquistan: un bloque dentro de uno que no es tuyo, sin enemigos dentro, lo toma en 30 segundos. Si entra el dueño, vuelve a empezar, y con los dos bandos dentro ni se cura ni se toma. Avisa al tomar uno o cuando el enemigo empieza a tomarte el tuyo.

- `servidor-batalla/reglas.ts`: `Suministro` y `suministrar` en `paso`, con la toma de Conquest (`SupplyInteraction.System.cs`: a 0 si está el dueño,
  parada si hay disputa) pero en 30 s y no en 100 (Víctor: «muy lenta») y la cura que pidió Víctor (10 % de la vida del bloque; el ritmo, por minuto, y el radio, 20 m al
  centro del bloque, por ajustar jugando). Lo curado se acumula en `curado` hasta un hombre entero.
- `batalla.ts`: uno en cada placa y otro en medio; `servidor.ts`: los manda en cada paso y quita el del centro si no se pisa.
  `protocolo.ts`: `SuministroVisto` en `Paso`.
- `src/batalla/minimapa.ts` (nuevo) y `vista.ts`: el minimapa, las casitas (y no banderas, que serán los puntos de
  captura) y las líneas del HUD; `estado.ts`: `avisosDeSuministros`.
- El lote de la decisión 10 no cambia (−12,2 puntos): la IA atacante no usa los suministros.

## [0.262.9] — 2026-12-09 · Batallas, fase 1: cada soldado anda por su cuenta · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, cada soldado camina a su sitio dentro de su bloque: arrancan por filas, se recolocan andando al girar, cambiar de formación o caer compañeros, y se balancean al andar.
- Las formaciones se distinguen a simple vista: la línea con algún hombre un poco fuera de sitio, la dispersa sin filas, la cuña en punta y el muro y el testudo bien prietos.

- `src/batalla/soldados.ts` (nuevo), con el patrón de Conquest (`Movimiento_Formaciones.md` §2 y §11): `sitios` por formación con un
  desvío fijo por bloque y sitio; `Tropa` sigue cada sitio con persecución proporcional con tope (×1,25), adelanto de 0,4 s y arranque
  en onda por filas; `repartir` da a cada uno el sitio libre más cercano y deshace cruces. Caen los de delante. Pruebas en
  `pruebas/batallaSoldados.test.ts`.
- `vista.ts`: pinta cada soldado desde su `Tropa`, con su rumbo y el vaivén (shortcut: sin piernas ni golpes). Las separaciones son las
  de las reglas, no las de Conquest, para que las figuras llenen el rectángulo que lucha (el muro: 0,8 m aquí y 0,65 m allí).

## [0.262.8] — 2026-12-09 · Batallas, fase 1: el agua honda y el acantilado no se pisan · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, el agua honda y los acantilados ya no se pueden cruzar: tus bloques se paran en la orilla o al pie del cortado, y si mandas a uno ahí te avisa.

- `servidor-batalla/reglas.ts` (§3.1, decisión de Víctor «si hace falta»): `Batalla.noSePisa`, una rejilla de celdas, y `pisable`. `ordenar` y
  `desplegar` rechazan un destino que no se pisa (`no_se_pisa`), y `andar` para el bloque antes de que su centro entre (también al
  huir). Sin buscar camino: shortcut en `andar`.
- `servidor.ts`: la rejilla sale de las zonas `honda` y `acantilado` del mismo campo que pinta el cliente. `protocolo.ts` y `vista.ts`:
  el rechazo nuevo y su texto.

## [0.262.7] — 2026-12-09 · Batallas, fase 1: el lote contra los números y los bloques anchos · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Arreglado: en la batalla, un bloque muy ancho al que atacaban de frente por un extremo se llevaba golpes y sustos como si lo pillaran de lado. Ahora solo cuenta como flanco lo que de verdad le llega por el costado.

- `servidor-batalla/reglas.ts`: `ladoTocado` mide el lado contra el rectángulo del bloque (distancias en medios fondos y medios frentes)
  y no por el ángulo desde el centro: un bloque de 60 hombres (20 de frente) perdía contra los bandidos de nivel 3 y uno de 40 ganaba,
  porque los que le chocaban de frente contra las alas contaban como flanco (×1,5 y −2 de moral por segundo).
- `pruebas/batallaLote.test.ts` (nuevo, decisión 10): 336 batallas IA contra IA contra bandidos (4 tropas, 7 tamaños, 3 niveles, 4
  semillas) frente a `resolverConNumeros`, con las cifras de `pruebas/plaza/datos.json`. Hoy: −12,2 puntos para el atacante en total
  (el límite es +15). Por tropa: milicia −1,2, lanceros de mimbre +17,9, espadachines de cobre +2,4 y honderos −67,9: solos no luchan
  cuerpo a cuerpo (decisión 12) y los bandidos los alcanzan, mientras que los números les cuentan todo su poder.

## [0.262.6] — 2026-12-09 · Batallas, fase 1: movimiento suave, moral a la vista y avisos · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, los soldados se mueven suaves, sin saltitos.
- Encima de cada bloque hay una barra con su moral: verde si está firme, amarilla si vacila y roja si huye. También en la lista de tus bloques.
- Arriba salen avisos cuando uno de tus bloques vacila, huye, se rehace o cae, y cuando el enemigo huye.
- Al acabar se ve cómo huye el último bloque antes de la pantalla final, y los bandidos se llaman «Bandidos».

- `src/batalla/estado.ts` (nuevo, §4.4): `entre` interpola posición y rumbo entre los dos últimos pasos (la vista pinta un paso por
  detrás, cada cuadro) y `avisosDe` saca los avisos de los cambios de estado. Pruebas en `pruebas/batallaEstado.test.ts`.
- `vista.ts`: un bucle por cuadro para los bloques y las barras de moral (un sprite con su lienzo, que se redibuja si cambia); el HUD y
  los avisos, en cada paso.
- `servidor.ts`: manda el último paso antes del `fin`. `batalla.ts`: los bloques de bandidos se llaman «Bandidos».

## [0.262.5] — 2026-12-09 · Batallas, fase 1: despliegas tú · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Antes de empezar la batalla tienes un minuto para colocar tus bloques: elígelos y haz clic derecho donde quieras dentro del círculo amarillo de tu lado.
- Cuando lo tengas, pulsa «Listo»: si todos los que están en la batalla lo pulsan, empieza sin esperar al minuto.

- `servidor-batalla/reglas.ts` (§3.1): `desplegar` pone el bloque a 60 m o menos de la placa de su bando (`fuera_del_despliegue` si no).
  `servidor.ts`: durante la espera y la preparación, `mover` despliega (también varios bloques en línea); la acción `listo` y, cuando
  la dicen todos los conectados, empieza la batalla. La preparación pasa de 15 a 60 s (`PREPARACION_S`). Protocolo: `despliegue` (el radio)
  en `campo`. `vista.ts`: el círculo de la placa y el botón «Listo» hasta que empieza. La prueba de punta a punta dice «listo» al entrar.

## [0.262.4] — 2026-12-09 · Batallas, fase 1: el aura del héroe · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, tu héroe va con tu primera escuadra, marcada con una estrella. Los bloques de su bando que tiene cerca recuperan el ánimo poco a poco.
- Si el bloque del héroe sale huyendo, todo su bando se desanima: protégelo.

- `servidor-batalla/reglas.ts` (§3.6, §3.7): `heroe` en el bloque de la primera escuadra de cada héroe (`batalla.ts`). Aura: +1 de
  moral por segundo, hasta la inicial, a los bloques de su bando a 30 m o menos (también el suyo; se suma a la calma). Al desbandarse el
  bloque del héroe, −10 (por la disciplina) a los demás de su bando. Protocolo: `heroe` en cada bloque; el HUD lo marca con ★. Aún falta
  el bloque mínimo del héroe sin soldados, que llega con la retirada.

## [0.262.3] — 2026-12-09 · Batallas, fase 1: las formaciones · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, cada bloque puede cambiar de formación con F1 a F5 o con sus botones: línea, dispersa, muro de escudos, testudo y cuña. Solo salen las que tu escuadra sabe hacer.
- El muro de escudos para mejor los golpes de frente pero va despacio; el testudo apenas sufre flechas ni piedras; la dispersa sufre menos a distancia y en la pelea; la cuña carga más fuerte.
- Cambiar de formación lleva 3 segundos y, mientras tanto, el bloque está más expuesto.
- Al empezar, cada escuadra forma como la tenías elegida en el mapa.

- `servidor-batalla/reglas.ts` (§3.2): `FORMACIONES` con columnas por hombres, separación y efectos (velocidad, bloqueo frontal, tiro y
  cuerpo a cuerpo recibidos, bonus de carga); `formar` comprueba `formaciones_permitidas` del ticket (sin dueño, las que no piden
  tecnología) y pone 3 s de `cambiando` (daño recibido ×1,25). `frente`, `fondo` y `combatientes` usan la separación de la formación.
  `reposo`, `columna` y `cuadro` forman como la línea (marcado con `shortcut:`). La cuña multiplica el bonus de carga ×1,3.
- `batalla.ts`: cada bloque nace con la `formacion` del ticket y el despliegue usa su frente real.
- Protocolo: la acción `{ formacion }`, el rechazo `formacion_no_permitida`, `columnas` y `formacion` en cada bloque y `formaciones` (las
  permitidas de cada bloque tuyo) en `campo`. `vista.ts`: F1-F5 y los botones de los elegidos; las filas de soldados con las columnas reales.

## [0.262.2] — 2026-12-09 · Batallas, fase 1: el tiro · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, los honderos y los arqueros disparan: quietos, al enemigo que les mandes o al más cercano, siempre que esté a su alcance. De cerca aciertan más.
- Si les mandas atacar desde lejos, se acercan hasta tenerlo a tiro y se paran a disparar. Cada hombre lleva sus disparos contados.
- Si el enemigo los alcanza, no pelean cuerpo a cuerpo: sácalos antes.

- `servidor-batalla/reglas.ts` (§3.5): `blancoDeTiro` y `danoDeTiro`. Dispara el bloque con `municion` que no está trabado ni con una
  orden de mover: disparos = soldados × dt / cadencia, por `precision` y por distancia (1 hasta la mitad del alcance, 0,5 en el máximo),
  por el lado, el bloqueo de frente, el nivel y el día. Cada hombre gasta un disparo por golpe (`tiros`, desde `municion`). Con la orden de
  atacar se para en cuanto el blanco está a su alcance. Aún sin el ×formación del blanco, que llega con las formaciones. Prueba en
  `pruebas/batallaReglas.test.ts`.

## [0.262.1] — 2026-12-09 · Batallas, fase 1: salir de un choque se paga · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, puedes sacar a un bloque de una pelea mandándolo a otro sitio, pero los primeros segundos el enemigo le sigue golpeando por la espalda, más fuerte y quitándole más moral. Mejor salir corriendo.

- `servidor-batalla/reglas.ts` (§3.3): una orden que saca a un bloque de un contacto (que no sea seguir atacando al mismo) le pone 3 s de
  `desengancha`. Mientras dura, los que tenía trabados le dan como por la retaguardia (×2, sin bloqueo, −4 de moral por segundo) aunque ya
  esté despegado, hasta 5 m. Prueba en `pruebas/batallaReglas.test.ts`.

## [0.262.0] — 2026-12-09 · Batallas, fase 1: correr y cargar · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, con doble clic derecho tus hombres van a la carrera, al doble de deprisa.
- Si un bloque llega corriendo al choque, carga: golpea más fuerte los primeros segundos y el enemigo se asusta.
- Los bandidos también cargan cuando te acercas a su campamento.

- `servidor-batalla/reglas.ts`: `correr` en mover y atacar (velocidad ×2,2). Carga si el bloque corrió 12 m en los 4 s antes de tocar a
  un enemigo nuevo: daño ×1,3 (×2 la caballería) durante 3 s y −10 de moral (por la disciplina) al cargado. Son 12 m y no los 15 de §3.4,
  porque la infantería corriendo no llega a 15 en 4 s. La IA ataca corriendo. Pruebas en `pruebas/batallaReglas.test.ts`.
- Protocolo: `correr` opcional en las acciones `mover` y `atacar`; el cliente lo manda con un doble clic derecho (400 ms, 20 px).

### Antes 0.261.2, dentro de la 0.262.0 (fase 0 de las batallas) — 2026-12-09 · En la batalla, varios bloques mandados juntos se ponen en línea · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, si mandas varios bloques a la vez a un punto, ya no se amontonan: forman una línea allí, uno al lado de otro con un hueco entre ellos, sin cruzarse y mirando hacia donde marchaban.

- `servidor-batalla/reglas.ts`: `enLinea` reparte los destinos (perpendicular a la marcha desde el centro de los bloques, 4 m entre
  uno y otro, ordenados por su posición lateral para que no se crucen, centrada en el punto y dentro del campo), con su prueba en
  `pruebas/batallaReglas.test.ts`. `servidor.ts` la usa cuando una orden `mover` lleva más de un bloque; un punto fuera del campo sigue
  rechazándose como antes.

### Antes 0.261.1, dentro de la 0.262.0 (fase 0 de las batallas) — 2026-12-09 · En la batalla, un soldado por cada hombre · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En la batalla, cada bloque son sus soldados: uno por cada hombre que le queda, con la misma figura que en el mapa, en sus filas y con su abanderado. Al caer hombres, se van las últimas filas; el bloque entero se mueve y gira junto.
- Debajo de cada bloque hay una mancha de su color (amarilla si lo tienes elegido) que se ve aunque esté entre árboles.
- Arreglado: la batalla salía oscurecida y no respondía al ratón hasta que acababa.

- `src/batalla/vista.ts`: los bloques se pintan con `soldado()` de `src/mundo3d/figuras.ts` (ahora exportado), instanciados con su `Tropel`
  (`pintar` acepta cualquier lista con `figuras`), a 1,8 m; la caja de antes queda como huella plana y transparente, que es la que se
  elige con el clic. La capa del final usaba `hidden` con un `display:grid` en línea que lo pisaba: tapaba la batalla desde el principio
  (la mesa tiene una regla CSS que la escondía y por eso no se vio). Ahora se enseña con `style.display`.

### Antes 0.261.0, dentro de la 0.262.0 (fase 0 de las batallas) — 2026-12-09 · Batallas contra bandidos en el campo, en local (fase 0) · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Al atacar un campamento de bandidos se abre la batalla: el campo del sitio donde estás, con tus tropas y las de los bandidos como bloques. Elige tus bloques con un clic (con Mayús, varios), mándalos a un punto o contra un bloque enemigo con el botón derecho, y páralos con «Alto» o la H.
- Los bloques pierden hombres y moral al chocar; si la moral cae mucho, huyen. Gana quien deshace al otro; si se acaba el tiempo, aguanta el defensor.
- Las batallas sin nadie que las mande se resuelven solas, como hasta ahora.
- De momento solo en una partida local con las batallas en el campo encendidas: es una primera versión, fea a propósito.

- Fase 0 de `docs/Analisis_Batallas_Bandidos.md`, fuera de `main`. El generador y el pintado del campo de la mesa pasan de `pruebas/campo3d/`
  a `src/batalla/` (`campo/generador.ts`, `vistaCampo.ts` con la clase `Vista3D`); la mesa (`npm run campo3d`) los importa de allí.
  `src/batalla/campo/ticket.ts`: `recorteDelTicket` y `campoDelTicket` (el campo del `BattleTicket`, o uno llano para los tipos sin recorte).
- `servidor-batalla/`: las reglas mínimas, puras y con pruebas (`reglas.ts`: mover, contacto, cuerpo a cuerpo, moral, desbandada y final);
  `batalla.ts` (los bloques del ticket, los bandidos de la plantilla, el resultado y la resolución con números); el relé (`rele.ts`), que
  arranca el lanzador del motor por configuración; el servidor de batallas (`servidor.ts`, `npm run batallas`), un proceso para todas por
  `battleId`, con el protocolo JSON de `protocolo.ts`.
- El cliente abre `src/batalla/vista.ts` a pantalla completa cuando el lanzador asigna una batalla del héroe (`alBatallaAsignada`). El
  servidor de batallas es `VITE_BATALLAS` o el mismo host en el 8790.
- `pruebas/batallaPuntaAPunta.test.ts`: la prueba de punta a punta (§4.2) contra motor, lanzador, relé y servidor de batallas en local; solo
  con `BATALLAS_E2E=1`. Dependencias de desarrollo nuevas: `ws`, `@types/ws` y `tsx`.

## [0.261.22] — 2026-12-13 · Orden público: levantamiento y plaza tomada · proto 87f6bdaf (contrato de la fase 4), el motor lo cambia a la vez

Novedades:
- Si el orden de tu plaza se hunde del todo, los rebeldes pueden convocar un levantamiento: un estandarte rojo cuelga junto a la placa «Orden» con lo que falta para el asalto. La pestaña «Orden» cuenta cuándo es y cómo pararlo: subir el orden o dejar pocos campamentos de descontento.
- Cuando empieza el asalto sale un aviso urgente con «Unirse a la defensa»: defienden la guarnición y los héroes que estén dentro de la plaza.
- Si los rebeldes ganan, la plaza queda tomada: la barra se oscurece con el sello «TOMADA», la plaza no produce ni se administra, y va perdiendo un nivel cada día. Muchas ventanas salen apagadas con candado; el almacén solo admite dejar comida. Sus pueblos y atalayas ocupados ya no se recuperan uno a uno: quedan libres al retomar la plaza.
- Se retoma con «Retomar» desde la ficha de la plaza en el mapa, con un ejército con soldados a su puerta. Quien la lanza puede cancelarla durante 30 segundos y la Facción y sus aliadas pueden unirse. Al retomarla, el orden se recupera y la gente se anima unas horas.
- En el mapa y en el mundo se ven las plazas tomadas (banderas negras, carros volcados, hogueras y casas ardiendo) y las que tienen un levantamiento convocado (estandartes negros, hogueras y tiendas fuera de la muralla).
- Nuevos avisos de «Orden público»: levantamiento convocado, cancelado o sofocado, plaza tomada y retomada, y retoma fallida. No se puede volver a la base a una plaza tomada ni con un levantamiento convocado.

Técnico: contrato regenerado desde 87f6bdaf (`Asentamiento.tomada`, `.levantamiento`, `.retomadaHastaMs`, `ContextoLevantamiento`, `ContextoRetoma`, `recuperarEstructura.asentamientoId`); proyección `tomada`/`levantamiento`/`retomadaHasta` y contextos de batalla; `htmlPlacaOrden` (estandarte, sello), ficha en `htmlPestanaOrden`, `htmlOcupacion` (franja de la tomada), `motivoSinRetomar`, convocatorias `levantamiento` y `retomar` (`saqueo.ts`, `avisoSaqueo.ts`), avisos (`textoDeRebeldes`), rechazos `orden.plaza_tomada`, `orden.levantamiento_convocado` y `orden.no_tomada`, riel apagado (`VENTANAS_DE_TOMADA` en main.ts), `vueltaABase` impedida, almacén y salida de una tomada, `adornoDePlaza` y `fuegosDePlaza` (humo en `chimeneas`, sin cajas) y marca en el mapa 2D. Pruebas en `pruebas/levantamientoYTomada.test.ts`.

## [0.261.21] — 2026-12-13 · Orden público: el humo y los rebeldes se ven mejor en el mundo · sin cambio de contrato

Novedades:
- Las hogueras de los pueblos en resistencia y de las estructuras ocupadas echan el mismo humo suave que el resto del mundo, en lugar de una columna de bloques.
- Las tiendas de los rebeldes y los carros volcados de la entrada son más grandes y se distinguen mejor desde lejos.

Técnico: `hoguera()` de maquetas.ts sin columna de cajas; `chimeneas()` de vida.ts añade una columna a pueblos y avanzadas con incidente (también atalayas). Fuera los colores `humo` y `humoClaro`.

## [0.261.20] — 2026-12-13 · Orden público: resistencia y ocupación de pueblos y atalayas · proto 94c77f20 (contrato de la fase 3), el motor lo cambia a la vez

Novedades:
- Si el orden de tu plaza se hunde, tus pueblos pueden ponerse en resistencia: la mina produce la mitad y la aldea sigue igual, y cada uno resta 5 al orden. Su tarjeta lo cuenta y avisa de cuándo se acaba sola.
- Si sigue cayendo, los rebeldes ocupan pueblos y atalayas: no producen, no vigilan y restan 10 al orden. Se reconocen en la fila de pueblos, en el mapa y en el mundo (bandera negra, carros volcados, fuego).
- Con tu columna a su puerta, la Facción dueña pulsa «Recuperar»: hay 30 segundos para que otros se unan, y quien la lanzó puede cancelarla. Recuperar da experiencia.
- La pestaña «Orden» cuenta los pueblos en resistencia y las estructuras ocupadas, con «Ver en el mapa» y «Recuperar».
- Nuevos avisos cuando un pueblo entra o sale de la resistencia, cuando lo ocupan o lo recuperas, y cuando los rebeldes aguantan o tu guarnición los frena. Un héroe expulsado por la ocupación te sale como aviso urgente.

Técnico: contrato regenerado desde 94c77f20 (`ContextoIntentoOcupacion`, `ContextoContraRebeldes`, incidentes en pueblo y avanzada, `recuperarEstructura`); proyección `incidente`, `src/ui/incidentes.ts` (franja, Recuperar), fichas en la pestaña Orden, avisos y convocatorias (`avisarDeConvocatoriaDeOrden`), maquetas 3D y marca en el mapa 2D. Las cifras salen del bloque `ORDEN_PUBLICO` de /v1/datos.

## [0.261.19] — 2026-12-13 · Orden público: campamentos de descontento y saqueo de caravanas · proto 901a0a09 (contrato 0.66.0), el motor lo cambia a la vez

Novedades:
- Cuando el orden de tu plaza cae demasiado, aparecen campamentos de descontento dentro de tu zona. En el mapa se reconocen por su bandera negra (los de siempre llevan la roja), y te llega un aviso cuando aparece uno, con «📍 Ver en el mapa», y otro cuando se dispersa.
- En la pestaña «Orden» hay una carta nueva, «Qué está pasando»: los campamentos de descontento de tu plaza con su nivel y «Ver en el mapa», y cuántos admite el orden de ahora. «Por qué» cuenta lo que restan, y el tramo dice cómo estaría el orden «sin incidentes».
- Los bandidos ya no se llevan la caravana entera: le roban una parte de la carga y sigue su camino. Te llega un aviso con lo robado y «Ver en el mapa», o con que tu escolta paró el asalto y el campamento cae.
- Tras un saqueo la caravana queda a salvo de los bandidos un rato: en la flota del Mercado lleva «🛡» con los minutos que le quedan.
- Cuando unos bandidos asaltan una caravana de tu Facción, la caravana se para 30 segundos y te sale un aviso urgente con el reloj y «Unirse» para defenderla. Si la batalla sigue abierta al acabar el reloj, el aviso cambia a «Entrar».
- En la flota, la caravana asaltada lleva «¡Asaltada!» con la cuenta atrás hasta que empieza la batalla, y la ficha de esa batalla en el mapa cuenta qué es: saqueo de caravana, nivel del campamento, lo que queda para entrar y la escolta.

- `src/contrato/gen` regenerado desde el motor 901a0a09 (`CampamentoBandidos.origen`, `Caravana.protegidaHastaMs`, `OrdenPublico.sinIncidentes`; `CausaPerdidaCaravana` sin «por bandidos»). Proyección y `tiposDominio`: `CampamentoBandido.origen` (`exterior`/`fundacional`/`descontento`), `Caravana.protegidaHasta`, `OrdenPublico.sinIncidentes`; `CausaPerdida` sin `bandidos` (y fuera su texto). `ordenPublico.ts`: carta «Qué está pasando» (`htmlPestanaOrden` recibe los campamentos de descontento de la plaza), factor `campamentos` en `filasDeOrden`, `topeDeDescontento`; las cifras salen de `descontento` del bloque `ORDEN_PUBLICO`. `avisos.ts`: `bandidos.campamento_aparece`/`_disperso` (solo los de descontento, mismo criterio de quién lo ve que `orden.tramo_cambio`, que comparte `plazaConVoz`), `bandidos.caravana_saqueada`/`saqueo_rechazado`. Mapa: bandera negra en 3D (`maquetas.ts`) y halo claro en el 2D (`render.ts`). `panelMercado.ts`: «🛡 N min». Pruebas en `campamentosYSaqueo`. Convocatoria del saqueo (`bandidos.saqueo_convocado`, `ContextoEstrategico.saqueoCaravana`): `proyeccion.batallas` ya no sale vacía (`batallaVisible` en `motor/proyeccion.ts`; `BatallaVisible` gana `convocatoriaHasta`, `ladoParaUnirse`, `bloqueoCaravanaIds` y el contexto `saqueo_caravana`), `ui/saqueo.ts` (quién ve el aviso, cuenta atrás, texto, «¡Asaltada!»), `ui/avisoSaqueo.ts` (toast con reloj; «Unirse»/«Entrar» mandan `unirseABatalla` como la ficha), contexto del saqueo en `panelBatalla.ts` y «¡Asaltada!» en `panelMercado.ts`. Pruebas en `saqueoConvocado`.

## [0.261.18] — 2026-12-13 · Orden público: medidor de la plaza · proto cbee163a (contrato 0.65.0), el motor lo cambia a la vez

Novedades:
- Cada plaza tiene ahora un orden público: una placa nueva en la barra de arriba de la plaza lo enseña con una cifra, y al pulsarla se abre la pestaña «Orden» del Estado.
- En esa pestaña ves en qué tramo está tu plaza (de Prosperidad a Colapso), qué le hace eso a la producción y al crecimiento, hacia dónde va el orden y cuánto tarda en llegar.
- «Por qué» te cuenta qué lo sube y qué lo baja (hambre, políticas, mantenimiento, guarnición, Aedas…) y te lleva a la ventana donde puedes cambiarlo. Con hambre te dice hasta dónde puede subir el orden aunque lo demás vaya bien.
- Las políticas Presión Fiscal (−20) y Plazas Mayores (+10) muestran lo que dan o quitan al orden, y la Guarnición enseña cuánto orden aporta (en una plaza de nivel 1 no aporta).
- Te llega un aviso cuando el orden de tu plaza cae en Descontento o peor, y cuando se recupera hasta Tensión o mejor.

- `src/contrato/gen` regenerado desde el motor cbee163a (`Asentamiento.ordenPublico`, `OrdenPublico`, `FactorDeOrden`). Proyección y `tiposDominio`: `ordenPublico` (puntos, no milésimas; factores del tramo en multiplicador). Nuevo `ui/ordenPublico.ts` (placa de la barra, pestaña `orden` del Estado en `main.ts`, chips de `panelTesoreria` y `panelGuarnicion`, `avisoDeTramo`); las cifras salen del bloque `ORDEN_PUBLICO` de `/v1/datos` y sin él no se pinta nada. `hudPlaza.ts`: `htmlPieDePlaza` añade la placa y `vigilarPieArriba` cuenta lo que cuelga su etiqueta. `avisos.ts`: `orden.tramo_cambio` (categoría `orden`, solo dentro de la plaza o con cargo en ella). Pruebas en `ordenPublico`.

## [0.261.17] — 2026-12-12 · Solo quien propuso un trueque lo retira · proto 5e53280 (contrato 0.64.0), el motor lo cambia a la vez

Novedades:
- Un trueque propuesto solo lo puede retirar el héroe que lo propuso; a los demás de la plaza ya no les sale «↩ Retirar».

- `src/contrato/gen` regenerado (`AcuerdoTrueque.propuestoPorHeroeId`). Proyección: `propuestoPor`. `panelTrueques.ts`: «↩ Retirar la propuesta» solo si `propuestoPor` es el héroe de la sesión. Prueba en `chipsGrupo2`.

## [0.261.16] — 2026-12-12 · Caravanas perdidas: aviso y ficha gris en la flota · proto 36ab617 (contrato 0.63.0), el motor lo cambia a la vez

Novedades:
- Cuando pierdes una caravana te llega un aviso con su nombre, por qué se perdió (batalla, bandidos, sin camino…), los carros y la carga que se pierden, y «📍 Ver en el mapa» para ir al sitio.
- Si en una batalla la caravana solo pierde algunos carros, también te avisa de cuántos y de la carga que se va con ellos.
- La caravana perdida se queda 24 horas en tu flota como ficha gris «Perdida», con la causa y lo que llevaba; con ✕ la quitas de tu pantalla.
- Una caravana que descartas en el taller no avisa ni deja ficha.

- `src/contrato/gen` regenerado (`Asentamiento.caravanasPerdidas`, `CausaPerdidaCaravana`). Proyección: `caravanasPerdidas` con causa por nombre. `avisos.ts`: `comercio.caravana_perdida` (urgente) y `comercio.carros_perdidos`, con `punto` en la entrada; `panelAvisos.ts`: botón `data-aviso-mapa` que cierra y centra el mapa. `panelMercado.ts`: `.flota-fila.perdida` al final de la lista; el ✕ se guarda en `localStorage` (`bac_caravanas_perdidas_ocultas`, solo las que siguen vivas). Pruebas en `caravanasPerdidas`.

## [0.261.15] — 2026-12-12 · Retirar un trueque propuesto y Trueques como contrato sellado · proto c030b7c (contrato 0.62.0), el motor lo cambia a la vez

Novedades:
- Si propusiste un trueque y la otra plaza aún no ha contestado, puedes retirarlo con «↩ Retirar».
- Un trueque retirado pasa a «Cerrados» marcado como «retirado»; una vez aceptado ya no se puede retirar.
- La pestaña Trueques estrena aspecto de pergamino sellado, como los pedidos del Mercado: a la izquierda, fichas de tus trueques y el elegido en pergamino con lo que entrega cada plaza y lo ya entregado.
- Proponer un trueque: el borrador en pergamino y debajo una sola fila de recursos; con «▲ Das / ▼ Pides» eliges el lado, tocas un recurso para ponerlo (hasta 3 por lado) y escribes la cantidad. Toca un medallón para cambiarla y ✕ para quitarlo. En lo que das solo salen los recursos que tienes.
- Las plazas con las que pactar salen con el blasón de su Facción, de la más cercana a la más lejana; si son muchas, la lista se desplaza.

- `src/contrato/gen` regenerado (`TRUEQUE_RETIRADO = 6`, `retirarTrueque { acuerdoId }`). Proyección: estado `retirado`. `panelTrueques.ts`: botón «↩ Retirar» (`btn-secondary btn-chico`, `data-trueque-retirar`) en los propuestos que mandó esta plaza, apagado para quien no reside. Aspecto «contrato sellado» (boceto 1 de 5): fichas `.trato-ficha` + pergamino `.orden-detalle.trato` por pacto (`vista.ver`), borrador en pergamino con medallones y la boleta de órdenes (`.orden-tipos`, `.orden-inventario`) con estado en `borrador` (destino, lado, elegido, líneas) que sobrevive al repintado; fuera las 3 filas de `htmlEleccion` por lado y el CSS `.pacto*`/`.trueque-*` que quedó huérfano (se queda `.pacto-linea(s)`, que usan pueblos y caravanas). Pruebas en `chipsGrupo2`.

## [0.261.14] — 2026-12-12 · Caravana en taller: se crea y se edita en el taller y se termina para usarla · proto 19ce9f2 (el motor lo cambia a la vez)

Novedades:
- «＋ Crear» te abre la caravana nueva en el taller: le pones carros, animales y escolta y pulsas «Terminar creación» para dejarla lista.
- Las caravanas listas tienen el botón «Al taller»: la abres para cambiarle carros, animales o escolta y la dejas con «Terminar edición».
- «Terminar» pide al menos un carro con su animal; si falta, el botón sale apagado y te dice por qué.
- «Descartar» tira la caravana del taller con sus carros y animales (te pide confirmación); su escolta queda libre.
- Una caravana en el taller sale marcada «En el taller» en la lista y no se puede elegir para comerciar, salir, encargos ni escolta hasta que la termines.

- `src/contrato/gen` regenerado desde 19ce9f2 (`CARAVANA_EN_TALLER = 8`, `llevarCaravanaAlTaller`, `terminarCaravana`; `disolverCaravana` = descartar en el taller). Proyección: estado `en_taller`. `panelMercado.ts`: carros, animales, libres y escolta solo con la caravana en taller (`editable`); `botonAlTaller`, `htmlTallerAcciones` (Terminar creación/edición con motivo si no hay carro con animal, Descartar con confirmación), fuera `data-caravana-disolver`; `accionesDeCarros` devuelve `{quitar, descartar}` solo en taller; «＋ Crear» abre la que aparece nueva y la apunta en localStorage (`shortcut:` con su límite). Fuera de los selectores: `mercenarios.ts` (objetivos de caravana). Pruebas: `caravanaTaller`, `mercadoOrdenesYCarros`, `carrosLibresEnAnadir`, `chipsGrupo2`.

## [0.261.13] — 2026-12-12 · Mercenarios sin orden: se contratan sin objetivo, quedan disponibles y se les quita la orden con «Terminar» · proto c4b1ce9 (contrato 0.59.0), el motor lo cambia a la vez

Novedades:
- Al contratar a un mercenario ya no eliges a qué se dedica ni a qué apunta: solo el plazo (1, 3 o 7 días), permanente o «Para mí».
- Los mercenarios contratados para la plaza llegan libres y disponibles: defienden la plaza si la atacan, y si se alejan, vuelven solos a ella.
- En «Contratados» cada mercenario dice qué está haciendo: Disponible, Volviendo a la plaza, Guarnición de un lugar, Escolta de una caravana, En el ejército de alguien o Atacando bandidos.
- Un mercenario con tarea tiene el botón «Terminar»: la deja y queda disponible. Ya no están Guardar, Atacar ni Unirse en su carta.
- Los disponibles tienen «Atacar bandidos»: se abre el mapa y, al tocar un campamento de bandidos, va a por él.
- En la Guarnición de la plaza, de los pueblos, las aldeas y las avanzadas salen los mercenarios disponibles para ponerlos a guardar y los que ya guardan, con su ✕ para quitarlos.
- Las caravanas admiten como escolta a los disponibles que están en la plaza.
- Al preparar un ejército en Salir al mundo puedes añadir a los mercenarios disponibles de la plaza, y quitarlos.
- «Solo disponibles» enseña a los que no tienen tarea.

- `ui/mercenarios.ts`: `TRABAJO` = temporal | permanente | servicio_personal, `ADMITE` y `TIPOS_ORDEN` sin `ir_a`; fuera `TRABAJOS`, `ORDENES_QUE_SE_DAN`, `objetivosAtacables`, `objetivosDe`, `htmlFilaDeOrden`, `data-merc-tipo`/`data-merc-ordenar` y los objetivos del tablón. `contratarMercenario` sin `objetivo` (temporal y «Para mí» con `plazoDias`, permanente con `residenciaAsentamientoId`). `esDisponible`, `actividadDeMercenario`, `puedeTerminar` («Terminar» → `terminarOrdenMercenario`), «Atacar bandidos» (`selectorDePunto` del mapa, `ordenarMercenario` atacar al campamento tocado), `mercenariosParaEjercito`. `ordenesPosibles(yo, c, caravana)`: el Maestro de Caravanas solo manda guardar sobre una caravana. Guarnición con «Quitar» (se quita el `shortcut:`), escolta con `ubicacion` del pool, `ui/convocatoria.ts` «Mercenarios de la plaza» (`ordenarMercenario` unirse a la convocatoria). `main.ts` pasa el selector de punto a la ventana Mercenarios. `src/contrato/gen` regenerado desde c4b1ce9. Pruebas: `mercenariosPlaza`, `mercenariosDisponibles`, `ordenes`, `sequito`.

## [0.261.12] — 2026-12-12 · Detalles de mercenarios, tropas con su color, Territorio y loadout · sin cambio de motor ni contrato

Novedades:
- Cada tropa se ve con el color de su rareza en todas las ventanas donde sale: su nombre y el cuadro de su icono.
- En Territorio, los nodos cuyo pueblo pide una tecnología que tu Facción aún no tiene salen apagados; al pasar por encima dicen cuál falta (por ahora, el hierro).
- Guardar un loadout desde Salir al mundo ya no avisa de que no cabe en tu Liderazgo cuando sí cabe: guarda solo la tropa que tienes ahí.
- En Salir al mundo puedes volver a añadir a los de tu Séquito que están contigo y no te acompañan.
- En el Séquito y en la ventana Mercenarios ya no está «Ir a»: quedan «Contigo» y «Guardar».
- Los mercenarios que van contigo ya no salen como disponibles en otras ventanas.
- Los mercenarios contratados de la plaza se pueden poner a guardar desde la Guarnición de la plaza, de sus pueblos, aldeas y avanzadas, con la insignia de su rango y su nivel; siguen pudiendo escoltar caravanas.
- La pestaña «Contratados» de la ventana Mercenarios: cada mercenario con sus propios botones (Guardar, Atacar, Unirse), un buscador por nombre, verlos por duración, nombre o nivel, y «Solo disponibles».
- La guarnición de las avanzadas enseña su tropa en cartas, como la de la plaza.
- Los mercenarios de la región se contratan ahora en la ventana Mercenarios de la plaza (pestaña «Contratar», con la Taberna activa); la Taberna queda para sus informes.

- `ui/tropaConColor.ts` nuevo: icono en un cuadro del color de su rareza (`.tropa-cuadro.r-*`) y nombre con su rareza (`.tropa-nombre.r-*`), usado en todas las ventanas con tropa. `ui/pueblos.ts` `nodosLibres` cruza `requiereTecnologia` del catálogo con `tecnologiasAdoptadas`. `ui/ventanaSalida.ts` guarda el loadout solo con `sel.ids`. `ui/salidaComoEjercito.ts` «Tu Séquito aquí» con «Añadir» (`ordenarMercenario` unirse). `ui/sequito.ts` y `ui/mercenarios.ts` sin «Ir a». `ui/sequitoReglas.ts` `estaContigo` filtra el pool, la escolta y la guarnición; `ui/mercenarios.ts` `mercenariosParaGuarnicion` y sección «Mercenarios» en `ui/panelGuarnicion.ts` con `insigniaConNivel` y `htmlMercenariosGuarnicion` (también en `ui/pueblos.ts` y `ui/avanzadas.ts`, pool de la plaza madre, sin Séquito ni cedidos); pestaña «Contratados» con órdenes por carta, buscador, orden y filtro. `main.ts`: ventana Mercenarios con pestañas «Contratar»/«Mercenarios»; Taberna solo Intel. Pruebas: `tropaConColor`, `nodosSinTecnologia`, `guardarLoadoutDeSalida`, `salidaSequito`, `mercenariosDisponibles`, `sequito`, `mercenariosPlaza`.

## [0.261.11] — 2026-12-11 · Pruebas, bloque cliente/motor: título de las misiones, carga real del ejército, llamar a casa a una caravana y fundar con mudanza · motor nucleo 0.99.0, contrato 0.58.0

Novedades:
- El aviso de misión cumplida de los tablones dice el nombre de la misión.
- La carga de tu ejército cuenta el hueco libre de las caravanas que lleva enganchadas, y cada caravana dice cuánto lleva de lo que le cabe.
- El Gobernador, el Tesorero y el Maestro de Caravanas pueden llamar a casa a una caravana de su plaza que vaya con un ejército o esté en otra plaza. Quien manda ese ejército tiene 30 s para quedársela; si no contesta, vuelve sola.
- Al fundar, cada fundador que vive en otra plaza elige si se muda (pierde allí sus cargos y espera 3 días para volver a cambiar de residencia) o se queda como fundador sin mudarse. Hay 60 s para elegir; mientras tanto la columna espera y quien la manda puede cancelar.
- La plaza nueva nace sin Gobernador hasta que el Rey nombre uno. Quien la fundó lleva el título de fundador 🏛️ en la lista de residentes.

- `motor/proyeccion.ts`: `Caravana.capacidad`, `Heroe.llamadasCaravana`, `Heroe.mudanzaAlFundar`, `Ejercito.fundacionPendienteHasta`; fuera `Ejercito.capacidadCarga` (siempre vacía). `apiCliente.ts` `capacidadDeCarga(columna, caravanas)` suma el hueco libre de las adjuntas (ventana de salida, panel del ejército, carro y almacén). `ui/avisos.ts` lee `titulo` del hecho. `ui/preguntasPendientes.ts` nuevo (cuadro de bronce para `responderMudanzaAlFundar` y `responderLlamadaDeCaravana`; cerrar sin elegir = lo de no contestar). `ui/panelMercado.ts` «↩ Llamar a casa» (`llamarCaravanaACasa`). `main.ts`: panel ⌂ con la espera y «Cancelar la fundación» (`cancelarFundacionPendiente`). Quién reside sale solo de `casasCompradas` (los fundadores son solo un título; `ui/participacion.ts` los marca). Contrato regenerado. Pruebas: `tituloMisionEnAviso`, `capacidadDeCarga`, `preguntasPendientes`; las de residencia usan `casasCompradas`.

## [0.261.10] — 2026-12-11 · Detalles de las pruebas: salir con tu ejército, caravanas en el almacén, seguir, avisos, misiones y barra del almacén · sin cambio de motor ni contrato

Novedades:
- Si entras en una plaza con tu ejército, al salir las escuadras que traes siguen contigo: ya no te dice que no tienes tropa.
- Las caravanas de tu columna se cargan desde la ventana Almacén de tu plaza, a su puerta o dentro de ella, y también en la carga al salir al mundo.
- La Caravana de Fundación que espera donde estás sale marcada al salir; si la llevas, sales como ejército. Si no la quieres, la desmarcas.
- Tu ejército, o tú con tu Séquito, ya podéis entrar en las plazas de vuestros aliados (su puerta ha de abrirse a todos).
- Nuevo botón «Seguir» en la ficha de otra columna: la tuya la acompaña mientras la veas, hasta que la dejes de seguir o la mandes a otro sitio.
- Cada aviso tiene su ✕, cada sección un «Borrar leídos», y un aviso se marca como leído al pulsarlo.
- Las misiones hechas salen siempre plegadas en el diario.
- Cada plaza recuerda qué recursos eliges ver en la barra de arriba; lo que elijas en una no cambia las demás.

- `ui/convocatoria.ts` (`escuadrasDeMiColumna`) y `ui/ventanaSalida.ts` (`yaVan`): las escuadras de tu columna cuentan como «ya vienen contigo» (Liderazgo, velocidad) sin mandarse como elegidas; la caravana de Fundación marcada de entrada (`teLaLlevas`, `eleccionDeCaravana`, `caravanasDeSalida.ts` `marcadasEn`), sin `faccionConPlaza`. `ui/caravanasAdjuntas.ts` `htmlCaravanasEnPlaza` en la ventana Almacén (`ui/almacenPuerta.ts`) y en la carga de `ui/ventanaSalida.ts`. `main.ts` `puertaDePlaza`: un ejército entra en una plaza aliada (`faccionAmiga`) como en el motor (`guarnecer`). `ui/seguir.ts` nuevo (marcha al punto del otro cada 1 s si se movió; ficha ajena en `ui/interaccionAjena.ts` y ficha de ejército de tu Facción). `ui/avisos.ts` (`marcarAvisoLeido`, `borrarAvisosLeidos`) y `ui/panelAvisos.ts`. `ui/misiones.ts` «Hechas» con `plegable` cerrado. `ui/hudPlaza.ts` barra por plaza (`bronzeage:barra-almacen-por-plaza`). Pruebas: `ejercitoYaConTigo`, `caravanasEnAlmacen`, `seguir`, `misionesHechasYAvisos`, `barraAlmacen`.

## [0.261.9] — 2026-12-11 · Mercado: barras de venta y compra, fichas más grandes y detalle más visual · sin cambio de motor ni contrato

Novedades:
- Encima de cada barra del Mercado pone ahora «Venta» o «Compra», cada una con su color.
- Las fichas de lo que tienes en pie son más grandes y enseñan de un vistazo el avance, el precio, lo que falta por cobrar o pagar y cuánto les queda.
- Al pulsar lo que tienes a la venta o a la compra se abre un pergamino sellado: la cuenta de cantidad por precio igual a total, una barra con lo vendido o comprado, lo cobrado o pagado y lo que falta, lo apartado, el ritmo y el tiempo que lleva y el que le queda. Desde ahí se puede romper el trato.
- Los tiempos del Mercado salen con minutos: «1 h 30 min» en vez de «2 h».
- Al vender solo salen los recursos que tienes; al comprar salen todos, pero apagados los que ya tienen el almacén lleno.

- `ui/panelMercado.ts`: `.orden-espacios` (dos tarjetas con su tono), ficha con `.orden-ficha-avance` y `.orden-ficha-datos`, detalle como contrato sellado (`.contrato-*`, el ⏳ con `.contrato-vida`; fuera `.orden-detalle-fila`); `tiempo` usa `duracion` de `juegoVisual.ts`; la boleta ofrece cada recurso según `casillaDeOrden` (`ui/mercadoLogica.ts`: oculto al vender sin existencias, apagado al comprar con el almacén lleno); estilos en `style.css`. Prueba en `pruebas/ordenesLista.test.ts`.

## [0.261.8] — 2026-12-11 · Mercado: dos espacios, uno de mercancía y otro de oro · motor `8770e92d` (nucleo 0.96.0), contrato 0.56.0

Novedades:
- El Mercado guarda por separado lo que pones a la venta y el oro con el que compras: cada uno tiene su propio espacio (1.000, 3.000 o 5.000 según el nivel del Mercado). Vender ya no te quita sitio para comprar, ni al revés.
- La pestaña de vender y comprar enseña las dos barras: 📦 Mercancía y 🪙 Oro.

- Contrato 0.56.0 (`src/contrato/REVISION` 8770e92d): `Asentamiento.espacio_comercio_oro_usado` (83); `espacio_comercio_usado` pasa a ser solo el de las ventas. `motor/proyeccion.ts` lo lee a `espacioComercioOroUsado`; `ui/mercadoLogica.ts` `motivoOrden` mira el espacio de su sentido; `ui/panelMercado.ts` pinta dos barras. Pruebas en `pruebas/mercadoOrdenesYCarros.test.ts`.

## [0.261.7] — 2026-12-11 · Mercado: se pide el total en oro y debajo sale el precio por unidad · sin cambio de motor ni contrato

Novedades:
- Al vender o comprar en el Mercado ya no se escribe el precio por unidad: se pone el total en oro, en números enteros, y debajo sale lo que toca por unidad. Igual al vender que al comprar.
- Sin total, sigue saliendo a precio de mercado.

- `ui/panelMercado.ts`: el campo «🪙 Total» (`data-orden="importe"`, enteros) sustituye a «🪙 c/u»; el precio que se manda es `precioDeTotal` (`ui/mercadoLogica.ts`), en millonésimas hacia abajo para que `⌈cantidad × precio⌉` no pase del total. Los precios por unidad se ven con tres decimales por debajo de 1 de oro. Prueba en `pruebas/ordenesLista.test.ts`.

## [0.261.6] — 2026-12-11 · El precio de lo que se vende y se compra en el Mercado · sin cambio de motor ni contrato

Novedades:
- Arreglado: el precio que ponías al vender o comprar en el Mercado, y el tope de precio de las caravanas, se guardaba mil veces más bajo de lo que veías. 200 de queso a 1 de oro se pagaban con 1 de oro en lugar de 200. Lo que pusiste antes de este arreglo se verá casi a 0: bórralo y vuelve a ponerlo.

- `motor/ordenes.ts`: `precio`, `precioMax` y `precioMin` van al motor en millonésimas (`OrdenMercado.precio_unitario` es ppm), no en milésimas. `motor/proyeccion.ts`: `precioUnitario` y los topes de las líneas del encargo se leen en ppm. Prueba en `pruebas/comercioEntreFacciones.test.ts`.

## [0.261.5] — 2026-12-11 · Taberna: con el almacén de la plaza no sale «Para mí» · sin cambio de motor ni contrato

Novedades:
- En los mercenarios de la región, si eliges pagar con el almacén de la plaza ya no aparece «Para mí», porque el almacén no paga tu Séquito: la tarjeta abre en el primer trabajo que sí puede pagar y con sus precios en oro. «Para mí» vuelve a salir pagando con tus monedas o con tu vale, y si era lo único que podías contratar la tarjeta te lo dice.

- `ui/mercenarios.ts`: «Para mí» solo se ofrece si no paga el almacén ni el fondo de la plaza; fuera el cambio forzado a monedas y la nota de la 0.261.3. Prueba en `pruebas/chipsMercenarios.test.ts`.

## [0.261.4] — 2026-12-11 · Mercado: primero la lista, luego la boleta o el detalle · sin cambio de motor ni contrato

Novedades:
- En el Mercado, la pestaña de vender y comprar abre con lo que tienes en pie y una ficha «＋» delante.
- El «＋» abre al lado la boleta para poner algo a la venta o pedirlo.
- Al pulsar una ficha se ve su detalle en ese mismo hueco: cuánto lleva vendido o comprado, el precio, lo que queda por cobrar o pagar, lo apartado y cuándo caduca, con «Borrar» si puedes. Pulsarla otra vez lo cierra.

- `ui/panelMercado.ts`: `htmlOrdenes` pinta la lista con el «＋» y, en la otra columna, la boleta y el detalle de cada orden ocultos según `vistaOrden`; `cablearOrdenes` los muestra u oculta sin repintar. «Borrar» pasa de la ficha al detalle. `style.css`: ficha pulsable, elegida, «＋» y detalle. Prueba en `pruebas/ordenesLista.test.ts`.

## [0.261.3] — 2026-12-11 · Pagar con el vale al contratar para ti desde la taberna · sin cambio de motor ni contrato

Novedades:
- Al contratar un mercenario para ti desde la taberna, tu vale ya cuenta: la firma sale gratis en lugar de pedirte monedas.
- Si eliges pagar con el almacén de la plaza y contratas para ti, la tarjeta avisa de que se paga con tus monedas, porque el almacén no paga tu Séquito.

- `ui/mercenarios.ts`: con «Para mí» desde la región ya no se cambia el vale por las monedas (el motor lo admite, firma.rs `con_vale`); con el almacén se sigue pagando con monedas y sale una nota. Prueba en `pruebas/chipsMercenarios.test.ts`.

## [0.261.2] — 2026-12-11 · El oro de cada parada ajena del encargo · sin cambio de motor ni contrato

Novedades:
- En un encargo a una plaza de otra Facción, cada parada dice cuánto oro pagarás por lo que compras y cuánto cobrarás por lo que vendes, ya con la comisión, y que sale del oro de tu capital y entra en él.
- Si tu capital no tiene oro bastante para todas las compras, la línea sale en rojo y avisa de que comprará menos.

- `ui/comercioEntreFacciones.ts`: `oroDelCircuito` sigue la carga parada a parada y calcula lo pagado y cobrado en cada parada ajena (precio × (1 ± tasaExterna), lote redondeado hacia arriba, primero vende) y el saldo de la capital; sin las políticas de la plaza ajena (`shortcut:`). `ui/encargoCaravana.ts`: la línea bajo la plaza de cada parada ajena, repintada al escribir un precio; el ajuste de las plazas a los chips pasa de `htmlParada` a `htmlParadas` para calcular el oro con las plazas ya ajustadas. Pruebas en `pruebas/comercioEntreFacciones.test.ts` y `pruebas/oroParadaAjena.test.ts`.

## [0.261.1] — 2026-12-11 · Dibujos para los carros y parada ajena del encargo · sin cambio de motor ni contrato

Novedades:
- El carro básico y el reforzado tienen ahora su propio dibujo (caja de tablas o caja con flejes y rueda claveteada) en lugar de una B y una R.
- En el taller, la carta enseña al animal tirando del carro.
- Si no tienes otra plaza de tu Facción, el viaje de la caravana ya explica que solo va a plazas propias y que a las de otra Facción se va con un encargo.
- Arreglado: en un encargo a una plaza de otra Facción, la parada a veces ofrecía todos los recursos en lugar de solo lo que esa plaza tiene a la venta o quiere comprar en su mercado.

- `ui/iconosEdificio.ts`: `iconoCarro(tipo, lado)`; `ui/panelMercado.ts` lo usa en la tira, los huecos libres, las fichas del taller y la carta. `style.css`: la insignia del hueco con el dibujo y la carta con el animal delante del carro. `ui/encargoCaravana.ts`: si la plaza del borrador ya no se ofrece (el borrador nació sin plazas, antes de llegar las órdenes), pasa a la que marcan los chips, así que la parada ajena ofrece solo lo de sus órdenes; prueba en `pruebas/comercioEntreFacciones.test.ts`.

## [0.261.0] — 2026-12-11 · Taller del carretero y carros libres en la tira de la caravana · sin cambio de motor ni contrato

Novedades:
- El contador de carros de la flota pinta en ámbar los que van en una caravana y en azul los que esperan libres en la plaza.
- Los carros libres aparecen en azul junto a los carros de cada caravana: un clic y quedan enganchados; la ✕ los destruye.
- El «+» abre el Taller del carretero: eliges carro y animal con fichas y a la derecha ves la carta del carro que vas a fabricar, con su carga, su velocidad y su precio.

- `ui/panelMercado.ts`: fuera la tarjeta «Carros libres» (`htmlCarrosLibres`); los libres son huecos `carro-fantasma` en la tira (`data-libre-enganchar` → `asignarCarroLibre`, `data-libre-destruir`) y pips `i.libre` en el cupo; el añadir pasa a `carro-taller` (fichas + carta con «Fabricar»). `style.css`: fuera `carro-nuevo*` y `carro-opcion*`. Prueba: `pruebas/carrosLibresEnAnadir.test.ts`.

## [0.260.1] — 2026-12-11 · Las mejoras se distinguen en la cola y en obras · sin cambio de motor ni contrato

Novedades:
- Una mejora de edificio se distingue a simple vista, tanto en la cola como mientras se construye: borde dorado y el nivel al que sube (↑2, ↑3).

- Cola de obras (`ui/hudPlaza.ts`, `style.css`): casilla `mejora` y icono de la obra en marcha `obras-hud-icono mejora`, los dos con la insignia `obras-hud-mejora`; prueba en `pruebas/colaMejoras.test.ts`.

## [0.260.0] — 2026-12-11 · Volver a la base, mejoras en la cola, recompensas de objeto y alijos de monedas · motor 11892965 (nucleo 0.95.0, contrato 0.55.0)

Novedades:
- Nuevo botón «Volver a la base» junto a tus víveres: una vez al día, gratis, te lleva al instante a tu plaza o campamento con tu columna.
- Las mejoras de edificio esperan en la cola de construcción junto a los edificios nuevos: puedes pedirlas aunque no haya constructores libres, moverlas y quitarlas (te devuelve lo pagado).
- Las misiones que dan objetos (medallas, vales de mercenario) ya enseñan su recompensa.
- Tu primera misión te regala una milicia de lanceros completa.
- Los alijos de trigo suelto ahora dan 100 monedas, y los alijos pueden traer planos de forja con algo de suerte.
- Los bandidos siempre dan monedas, aunque ya hayas limpiado muchos campamentos ese día.
- Marchar gasta el doble de víveres que antes.
- Los campamentos de bandidos se ven más pequeños en el mapa.

- Contrato regenerado desde el motor 9239cbf: `OrdenVolverABase` (246), `Heroe.volver_a_base_desde_ms`, `Edificio.mejora_en_cola`, `Mision.titulo/texto`, `Alijo.monedas`, `AlijoAbierto.monedas`.
- Misiones (`motor/proyeccion.ts`, `ui/misiones.ts`): las recompensas `objeto` ya no se descartan (cantidad en piezas); título y texto propios de una misión cuando el motor los trae.
- Volver a la base (`ui/volverABase.ts` nuevo, `main.ts`, `style.css`): botón con confirmación en la barra de víveres solo cuando se puede, y la espera del enfriamiento; textos de `heroe.volver_base_perseguido` y `heroe.volver_base_enfriamiento`.
- Cola de obras (`ui/panelObras.ts`, `ui/hudPlaza.ts`, `ui/vistaCiudad.ts`): mejoras en cola con «→ nivel N», mover y quitar; «Mejorar» ya no depende de una cuadrilla libre; texto de `obra.cola_llena`.
- Alijos de monedas en la ficha y el aviso; respaldo del radio de bandidos 1,29 (`mundo/tamanos.ts`); el título de los víveres dice «una vigésima parte» acampada.
- Pruebas: `pruebas/volverABase.test.ts`, `pruebas/colaMejoras.test.ts`.

## [0.259.0] — 2026-12-11 · Comercio y caravanas: órdenes que apartan, carros libres y acuerdo comercial · motor 725bbab (nucleo 0.94.0, contrato 0.54.0)

Novedades:
- Ya puedes borrar tus ofertas de compra y venta del Mercado; lo que tenían apartado vuelve al almacén.
- Solo puedes tener una oferta de venta y una de compra de cada recurso en cada plaza.
- Lo que pones en una oferta queda apartado en el espacio de comercio de tu Mercado, que ves en una barra; si no cabe, te avisa antes.
- Puedes quitar un carro de una caravana y dejarlo libre en la plaza, pasarlo a otra caravana o destruirlo, y disolver una caravana vacía.
- Nuevo acuerdo comercial entre Facciones: se propone, se acepta y se rompe desde Diplomacia; la alianza y el vasallaje ya lo incluyen.
- Con un acuerdo comercial ves las ofertas de sus plazas y puedes mandarles tus caravanas, solo con lo que compran o venden.
- Si al llegar la plaza ya no compra o vende lo pedido, o ya no hay acuerdo, la ruta se cancela, te avisa y la caravana vuelve a casa.
- Tomar ofertas a distancia pide acuerdo comercial; el informe de la Taberna queda para verlas.
- «Preparar caravana» solo va a plazas de tu Facción.

- Contrato regenerado desde el motor 725bbab (PR del motor «comercio y caravanas»): `Asentamiento.espacio_comercio_*`, `carros_libres`, `OrdenMercado.apartado`, `ORDEN_CANCELADA`,
  `Faccion.acuerdos_comerciales`, `RELACION_COMERCIO` y las órdenes 240-245.
- Mercado (`ui/panelMercado.ts`, `ui/mercadoLogica.ts` nuevo): botón Borrar (`cancelarOrdenMercado`), recursos por sentido, barra de comercio, apartado por orden, aviso previo;
  carros libres (quitar, asignar, destruir) y disolver caravana. Pruebas en `pruebas/mercadoOrdenesYCarros.test.ts`.
- Diplomacia y rutas (`ui/comercioEntreFacciones.ts` nuevo, `ui/panelDiplomacia.ts`, `ui/encargoCaravana.ts`, `ui/tabernaRegion.ts`, `ui/avisos.ts`): acuerdo comercial,
  paradas ajenas solo con comercio y órdenes (precio de la orden por defecto), caravana simple a la misma Facción, «Tomar» con acuerdo; avisos `diplomacia.acuerdo_roto` y
  `comercio.encargo_cancelado`; el mapa de tipos de relación en los avisos pasa a {0 alianza, 1 vasallaje, 2 acuerdo}. Pruebas en `pruebas/comercioEntreFacciones.test.ts`.
- Textos de los rechazos nuevos en `ui/erroresServidor.ts`; fuera `intel.sin_informe_de_ordenes`.

## [0.258.0] — 2026-12-09 · El Centro Urbano abre su ventana y la avanzada a medias se puede quitar · motor a977f7c (nucleo 0.92.0, contrato 0.53.0)

Novedades:
- Un clic en el Centro Urbano de tu plaza abre la ventana para subir de nivel la plaza.
- Cancelar la primera obra de una avanzada ya no falla: el botón quita la avanzada entera, como pide el juego, tras preguntarte.
- La política «Vía Rápida de Construcción» ya no se ofrece.

- `VENTANA_DE_EDIFICIO.centroUrbano = 'ascenso'` (`main.ts`).
- `tarjetaObra` (`ui/pueblos.ts`): con `tipo === 'avanzada'` el ✕ lleva `destruir-avanzada` sobre `av-N` (de `obra-N`) en vez de `cancelarObra`, que el motor rechaza
  con `AVANZADA_NADA_QUE_CANCELAR`. Prueba en `pruebas/territorioPueblos.test.ts`.
- `htmlPoliticas` (`ui/panelTesoreria.ts`): `via_rapida` fuera de las que se pueden activar (`OCULTAS`).

## [0.257.0] — 2026-12-09 · La obra de una aldea dice qué aldea es · motor 74b35bd (nucleo 0.92.0, contrato 0.53.0)

Novedades:
- La obra de una aldea ya no sale siempre como «aldea agrícola» con el trigo. Con la partida de ahora sale como «Obra de aldea», con unas casitas.
- En cuanto el servidor se ponga al día, sale con su nombre y su icono: «Obra de aldea ganadera» con la oveja, «Obra de aldea de viñas» con la uva, y así.

- `ObraDeMapa.cultivo` (contrato 0.53.0, solo en `OBRA_ALDEA`) llega a `ObraDeMapa` del dominio; `aldeaDeObra` e `iconoDeObra` (`ui/pueblos.ts`)
  dan el nombre y el icono de lo que dará, como la aldea activa, en Territorio, la ficha de la obra y el HUD de obras de la plaza (`ui/hudPlaza.ts`).
  Sin el dato (motor de antes), neutra («Obra de aldea», 🏘️) en vez de «agrícola» con 🌾. Prueba en `pruebas/obraDeAldea.test.ts`.

## [0.256.1] — 2026-12-09 · El toque en el mapa cae donde pones el dedo · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- En el móvil en horizontal, tocar el mapa elige el sitio que tienes bajo el dedo. Antes caía más cerca del centro de la pantalla, y por eso una aldea puesta en un sitio de color podía no caber donde la pusiste.
- Arrastrar el mapa con el dedo lo mueve al mismo paso que el dedo.

- `ui/pantallaMapa.ts`: el `zoom: 0.6` de `.mapa-screen` en el móvil apaisado hace que `getBoundingClientRect` y el puntero vayan en px de
  pantalla y `clientWidth` en px del lienzo; `desdeElCentro` y `pxDeLienzo` (`ui/geometriaVista.ts`) pasan el toque y el arrastre a px del
  lienzo. Prueba en `pruebas/toqueConZoom.test.ts`.

## [0.256.0] — 2026-12-09 · Los aros de la aldea al elegir su sitio · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- Al elegir en el mapa el sitio de una aldea salen en rojo los aros donde no cabe: alrededor de cada plaza, la tuya también, y de cada pueblo, aldea u obra cercana. Así se ve por qué un sitio no vale.
- Los cuadritos buenos para la aldea llevan el color de su fertilidad para ese cultivo (la del trigo en la de trigo y la ganadera, la de la vid en la de vid, y así): del amarillo, justa, al verde oscuro, la mejor.
- Los sitios pegados a un río salen en gris: ahí la aldea no cabe.
- El aviso de «demasiado cerca» dice ahora las distancias de verdad (15 de toda plaza y 7,5 de otro pueblo).
- El clic en el suelo del modo mapa vuelve a ser solo para mirar.

- `sitiosDeAldea` devuelve `aros` (plazas a `separacionAPlaza`, pueblos y obras a `separacionAPueblo`, solo los que tocan la caja de la zona) y
  `pintarArosDeAldea` los pinta en el modo mapa al elegir el sitio. Cada sitio válido lleva su fertilidad (`f`) y `pintarSitiosDeAldea`
  lo colorea con `colorDeFertilidad` (la rampa de la capa) en la capa de su cultivo. Con `zona.rio` (`ORILLA_RIO`: media anchura del cauce más la
  aldea mayor de `TAMANOS_MAPA`, como `junto_al_rio` del motor) lo pegado a un río pasa a `cerca`. Se deshace entero el commit de la 0.255.16 (rompía el cliente en Render).

## [0.255.15] — 2026-12-08 · Los pueblos, las aldeas y las avanzadas, en la guía · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- La Guía del jugador estrena la página Pueblos, aldeas y avanzadas: la ventana Territorio, las canteras y minas, las aldeas y sus cultivos, cómo se levanta un pueblo paso a paso llevándole los materiales con una columna, qué hay dentro y las atalayas, fuertes y ciudadelas, con capturas. Con ella la guía ya tiene todas sus páginas.
- La página Avisos e informes enseña ahora cómo sale en pantalla un aviso urgente.

- Solo `public/wiki/`: `pueblos.html` nueva, enlazada desde la portada (ya no queda ninguna tarjeta «pronto»), con 9 capturas
  (`pueblos-*.webp`) de la cantera de Susa marcada, cargada al salir, llevada y entregada de verdad: queda levantándose 4 h. Sin captura de un
  pueblo activo, de su interior ni de una avanzada. `avisos.html` suma `avisos-toast.webp`, el aviso de la misión Manos a la obra que saltó
  al entregar.

## [0.255.14] — 2026-12-08 · Los avisos y los informes, en la guía · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- La Guía del jugador estrena la página Avisos e informes: qué cuenta el número de la campana, qué es urgente, cómo plegar los grupos y marcarlos como leídos, cómo abrir el informe de un combate y qué pasa con los avisos mientras no juegas, con capturas.

- Solo `public/wiki/`: `avisos.html` nueva, enlazada desde la portada, con 4 capturas (`avisos-insignia`, `avisos-panel`, `avisos-grupos`,
  `avisos-informe`), del historial que ya tenía Arkanthos. Sin captura del aviso en pantalla ni de una línea ×N.

## [0.255.13] — 2026-12-08 · Los Aedas y la crónica, en la guía · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- La Guía del jugador estrena la página Aedas y crónica: dónde sale el botón de los Aedas, qué hacen los itinerantes y los residentes, cómo se encarga una épica, sus avisos y cómo leer la crónica del mundo, con capturas.

- Solo `public/wiki/`: `aedas.html` nueva, enlazada desde la portada, con 4 capturas (`aedas-boton`, `aedas-ventana`, `aedas-aviso`,
  `cronica`). Los Aedas de Susa se pusieron con la administración (`colocar_aeda`, itinerantes y un residente); con una sola Facción no hay
  venta ni épica posible que capturar. Las reglas siguen en `tecnologia.html#aedas`, que esta página enlaza.

## [0.255.12] — 2026-12-08 · Las misiones y el tablón, en la guía · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- La Guía del jugador estrena la página Misiones y tablón: la ventana Misiones, cómo seguirlas en pantalla, cómo reclamar y adónde va cada premio, y el tablón de la plaza y de la Facción con sus diarias, semanales, individuales y grupales, con capturas.

- Solo `public/wiki/`: `misiones.html` nueva, enlazada desde la portada, con 9 capturas (`misiones-*.webp`, `tablon-*.webp`): la ventana
  Misiones con Primeros pasos cumplida (reclamada de verdad), Tropa de préstamo en curso, el rastreador, La aldea en Mi plaza, las misiones de
  la Facción con Una capital por reclamar, el tablón de Susa, Guardia del día aceptada, las grupales y la elección de la semana (sin guardar).
  El tablón de la Facción enlaza a `faccion.html#tablon`, que ya lo tenía. No lista las cadenas enteras: el juego no enseña una misión hasta
  que se activa. Reglas de Misiones §2-§4 y §8, Misiones_Recurrentes §1-§5 y BOTIN_OBJETOS.misionDiaria.

## [0.255.11] — 2026-12-08 · La taberna, en la guía · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- La Guía del jugador estrena la página Taberna, información y rumores: dónde hay taberna, quién compra y con qué oro, la Mirada, los informes de plaza y de región y los rumores de estaño, con capturas.
- En la página de Campamentos, la taberna ya dice que se paga con oro.

- Solo `public/wiki/`: `taberna.html` nueva, enlazada desde la portada, con 4 capturas (`taberna-*.webp`) de la taberna de camp-3: vacía
  y sin oro por dentro, la ficha del campamento a la puerta, la Mirada con su precio y la ventana tras comprar una Mirada (83) y los rumores
  de estaño (80). Arkanthos, sin residir allí, salió con su columna; la administración le dio una escuadra (`dar_escuadra`) y 400 de oro en
  el carro (`dar_suministro`). Sin captura (una sola Facción y Susa sin Taberna todavía): el informe de plaza, el de región y los
  mercenarios de la región. `campamento.html`: el pie y el alt de `campamento-taberna.webp` decían «monedas». Reglas de
  Niebla_De_Guerra §6.1-§6.4 y del bloque INTEL.

## [0.255.10] — 2026-12-08 · Los mercenarios, en la guía · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- La Guía del jugador estrena la página Mercenarios y contratos: el tablón, quién puede contratar qué y cuánto cuesta, la ventana Mercenarios de la plaza, cómo mandarlos, los permanentes y las cesiones, la valoración, los rangos y las medallas, con capturas.
- La página Séquito enseña ahora cómo llega la cesión de un permanente de tu Facción.

- Solo `public/wiki/`: `mercenarios.html` nueva, enlazada desde la portada, con 5 capturas (`mercenarios-*.webp`): el tablón de camp-3 visto por
  el Rey, la ventana Mercenarios de Susa con Jorvik (Defender, 1 día) y Arkan 4 (permanente), la barra de órdenes con Atacar, la carta del
  permanente con su cesión propuesta y la valoración de Jorvik despedido. Para firmarlos, la administración dio monedas (`dar_monedas`) y llevó
  a Arkanthos al campamento (`colocar_heroe`). `sequito.html` suma `sequito-cesion.webp`. Reglas de Mercenarios_Por_Contrato §1-§11 y de
  MERCENARIOS_CONTRATO y MEDALLAS_MERCENARIOS.

## [0.255.9] — 2026-12-08 · El Séquito, en la guía · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- La Guía del jugador estrena la página Séquito: cómo contratar mercenarios para ti, el Mando que abre sus plazas, qué les mandas, renovar, la lealtad y el juramento, prestarles equipo y elegir su tropa, con capturas.

- Solo `public/wiki/`: `sequito.html` nueva, enlazada desde la portada, con 8 capturas (`sequito-*.webp`) de la partida local: Arkanthos
  contrata a Orin «Para mí» con el vale de 7 días en camp-3 (llevado allí por la administración, `colocar_heroe`), le presta su casco y abre su
  loadout; luego vuelve a Susa. Reglas de Mercenarios_Por_Contrato §3.4–3.7, §6.7, §8.4 y §8.5 y de los bloques MANDO_SEQUITO y LEALTAD_SEQUITO.

## [0.255.8] — 2026-12-08 · La Base personal y la Armería, en la guía · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- La Guía del jugador estrena la página Base personal y armería: el equipo de tu héroe, la mochila y el almacén de objetos, tus bienes, los loadouts, el historial y cómo comprar, vender y forjar en la Armería, con capturas.

- Solo `public/wiki/`: `base-personal.html` nueva, enlazada desde la portada, con 14 capturas (`base-*.webp`, `armeria-*.webp`) de la partida local:
  la Base de Arkanthos en el mapa y dentro de Susa, y la Armería de Susa (levantada para esto; para la forja, la administración dio a Sparta la
  metalurgia del cobre). Las dos capturas anchas bajan a 1520 px, como el resto.

## [0.255.7] — 2026-12-08 · La ficha del héroe, en la guía y bien contada · motor fefe4014 (nucleo 0.91.0, contrato 0.52.0)

Novedades:
- La barra de experiencia de tu héroe dice ya lo que de verdad pide el nivel siguiente: en el nivel 2, 6 y no 3.
- La Guía del jugador estrena la página Ficha del héroe: la ficha de la Base, cuánto pide cada nivel, cómo repartir los atributos y qué pasa cuando tu héroe queda herido, con capturas.

- `progresionHeroe.ts`: `experienciaParaSubir` sumaba `experienciaPorNivel`, que `PROGRESION_HEROE` ya no trae (la curva va por `incrementos`
  desde el motor del 2026-11-13), así que pedía siempre `experienciaBase` (3) a cualquier nivel. Ahora replica `heroe.rs`: lo del nivel anterior más
  la `suma` del último tramo con `desdeNivel ≤ min(n, nivelDeTope)`. El `PROGRESION_HEROE` de `pruebas/plaza/datos.json` pasa a la curva de hoy
  (3; +3, +10 desde el 10, +20 desde el 20; tope 50) y `claseYNivel.test.ts` comprueba 3, 6, 27, 37, 127, 147, 727, 747 y 747 pasado el tope.
- `public/wiki/ficha-heroe.html` nueva (enlazada desde la portada) con 6 capturas `heroe-*.webp` de la partida local.

## [0.255.6] — 2026-12-08 · La guía, a un clic desde la pantalla de entrada · motor 0e65547 (nucleo 0.88.0, contrato 0.52.0)

Novedades:
- En la pantalla de entrada, a la derecha, una tarjeta abre la Guía del jugador en otra pestaña.

- `pantallaAcceso.ts`: `tarjetaGuia(base)` pinta un enlace a `${BASE_URL}wiki/index.html` (`target="_blank"`, para no perder lo escrito en el
  formulario) en la tercera columna de `.acceso-fila`, que estaba vacía; `.acceso-guia` en `style.css` copia la placa de `.acceso-novedades`. En
  estrecho va debajo de las Novedades; en móvil apaisado se oculta, como ellas. Prueba en `pantallaAcceso.test.ts`. En la guía, `acceso-entrar.webp`
  se rehace con la tarjeta.

## [0.255.5] — 2026-12-08 · La guía, con capturas de una plaza recién fundada · motor 0e65547 (nucleo 0.88.0, contrato 0.52.0)

Novedades:
- La Guía del jugador enseña con capturas el blasón y las obras de tu plaza, la barra de ventanas, la ficha de un edificio y la carta de lo que puedes construir.
- En Reclutamiento salen el interruptor del Gobernador, una carta de tropa, la ficha de los Granjeros, cómo se reponen las bajas y dónde ver tu Liderazgo.
- En Gobierno y defensa salen tu residencia, la corona de la capital y la muralla: cómo se elige y cómo se levanta celda a celda.
- En Facción, el prestigio; y en Bandidos, la ficha de un campamento con «Atacar» ya encendido.
- La guía pesa una cuarta parte menos y carga antes, con las mismas imágenes a la vista.

- Solo `public/wiki/`: 16 capturas nuevas en `img/` (Susa, as-202, con Arkanthos de Rey y Gobernador, en la partida local; nivel 2, escuadra y campamento
  de bandidos puestos por la administración) en `plaza-dentro`, `reclutamiento`, `gobierno`, `faccion` y `bandidos`, con sus comentarios de Capturas.
  De la Base se recorta la línea «En tu campamento de Susa», que nombra campamento a una plaza; la ficha de bandidos promete 5 de trigo y el botín real es 1.
- Las imágenes de la guía pasan de 3,4 MB a 2,5 MB: las 23 capturas de más de 1520 px de ancho bajan a 1520 (la columna de texto mide 760, así que
  basta aun en pantallas de doble densidad) y los 5 PNG que quedaban (`acceso-partidas`, `defensa-guarnicion`, `defensa-puerta`, `gobierno-cargos`,
  `gobierno-politicas`) pasan a webp. Cada `<img>` lleva su `width`/`height` nuevos. Todo webp de calidad 0,82, como el resto.

## [0.255.4] — 2026-12-08 · La emboscada que pierdes avisa · motor 0e65547 (nucleo 0.88.0, contrato 0.52.0)

Novedades:
- Si unos bandidos te emboscan y se llevan tu caravana, ahora te enteras: sale un aviso con lo que perdiste y cuántos de tu tropa cayeron.

- `bandidos.caravana_interceptada` llegaba (el motor lo cuenta a los participantes de la columna, `EventoNucleo.ejercitos`) y `avisos.ts` no tenía rama:
  la caravana, también la de Fundación, y las bajas se perdían en silencio y la tarjeta Tu primera plaza volvía sola al paso 2. Ahora es un aviso urgente
  («Emboscada», Combate): con `ejercitoId`, la emboscada a tu columna; sin él, el asalto a una caravana suelta; con `bajasEscolta` si hubo bajas. Si gana
  la defensa ya avisaba `bandidos.campamento_vencido`, así que `bandidos.caravana_escapa` sigue sin aviso propio.
- **Pruebas**: `emboscada.test.ts`.

## [0.255.3] — 2026-12-08 · El campamento por su nombre en la Taberna, en Salir y en los bandidos · motor d419913 (nucleo 0.86.0, contrato 0.51.0)

Novedades:
- La Taberna, la ventana Salir y la ficha de unos bandidos llaman al campamento por su nombre, el mismo que en el mapa, y no «camp-3».

- 0.251.1 nombró el campamento solo en la tarjeta del mapa; quedaban con el id el título de la Taberna (`tabernasDisponibles`), el destino «Campamento camp-N» de la mirada a mano, el título «Salir de campamento camp-N» (`nombreDe` de `ventanaSalida.ts`, que ahora recibe la proyección) y la línea «Acosa al campamento camp-N» de la ficha de bandidos. Los cuatro tiran de `nombreDeCampamento(mapa, campamentos, id)`, nuevo en `mundo/analisisCampamento.ts` sobre `nombresDeCampamentosDelMapa`; sin artefacto, o con un id que no esté en la lista, sigue el id. Con el nombre largo, la etiqueta «Acosa» se pegaba al valor: `.mapa-seleccion-datos div` gana `gap: 10px`. Prueba en `pruebas/eleccionCampamento.test.ts`. En la guía, `campamento-taberna.webp` y `bandidos-ficha.webp` se rehacen con el nombre.

## [0.255.2] — 2026-12-08 · Sin «Replegar» en la ventana Ejército · motor d419913 (nucleo 0.86.0, contrato 0.51.0)

Novedades:
- La ventana Ejército ya no ofrece un «Replegar» que no funcionaba: para parar la marcha, Acampar aquí.

- La ventana ⚑ Ejército del Líder deja de ofrecer «Replegar (cancelar y volver)»: el motor retiró `replegarEjercito` (los ejércitos no tienen vuelta a casa; `orders.proto` y Movimiento_Ejercitos §13.1) y el botón solo podía dar error. Se van con él su `case` en `cablearPanelEjercito` y el import de `confirmar` en `ejercitos.ts`; `docs/COMANDOS.md` la marca retirada. Parar la marcha sigue siendo «Acampar aquí» (`estacionarEjercito`). La prueba de Novedades pide ahora al menos una viñeta por versión, no tres, para que quepan los parches.

## [0.255.1] — 2026-12-08 · Guía del jugador · motor d419913 (nucleo 0.86.0, contrato 0.51.0)

Novedades:
- Nace la Guía del jugador, en la dirección /wiki/index.html del juego.
- «Entrar en el juego» explica cómo crear la cuenta, elegir partida y qué le pasa a tu héroe al salir.
- «Crear tu héroe» te ayuda a elegir campamento, compara las cinco clases y cuenta con qué nace tu héroe.
- «El campamento» explica tu primer hogar: la tropa prestada, reclutar, el mercado, el fondo para la Caravana de Fundación y cómo salir al mundo.
- «El mapa del mundo» enseña a mover la cámara y tu columna, qué ves entre la niebla, la ficha de lo que tocas, los víveres de la marcha y el Mapa en 2D.
- «Tu primera plaza» te lleva paso a paso hasta fundar: unirte a una Facción, el botín de los bandidos, el Fondo, salir con la Caravana de Fundación y dónde se puede fundar.
- «La plaza por dentro» explica cada parte de la pantalla de tu plaza: el blasón, las obras, la gente, el almacén, el estado y cada ventana.
- «Gobierno y defensa» cuenta qué hace cada cargo, las políticas, mudarte, la capital, la guarnición, la muralla y quién entra por la puerta.
- La guía enseña capturas reales del juego: la lista de partidas, los cargos y las políticas, la guarnición y la puerta, el almacén, las raciones y el mantenimiento, la construcción y lo que pide subir de nivel; también cómo se crea el héroe y la Facción, cada ventana del campamento (el Fondo y la Taberna incluidos), la tarjeta de tu primera plaza, la ficha de unos bandidos y su informe de combate. La portada estrena imagen.
- «Reclutamiento» explica quién recluta en cada plaza, el tablero de tropas, lo que cuesta cada soldado, reponer las bajas y el Liderazgo.
- «Tecnología» enseña el árbol de tu Facción: cómo aparece cada tecnología, quién la adopta y cuánto cuesta, las Eras y qué hacen los Aedas.
- «Facción» explica cómo crear una o pedir entrar, su ventana, el nivel, el prestigio y la reputación, el Rey y el Embajador, el Tablón, la diplomacia y los títulos.
- «Columna y ejército» explica cómo salir al mundo, a qué paso va tu columna, los víveres y el carro, cómo formar o unirte a un ejército, entrar en un sitio y perseguir.
- «Mercado y caravanas» explica cómo poner a la venta o pedir recursos, cómo armar y mandar caravanas, las rutas y los envíos, los peajes, la escolta y los trueques.
- «Bandidos y combate» explica cómo se ataca, quién gana, el botín de los bandidos y cuándo atacan, contra otra columna, interceptar caravanas, asediar plazas y lo que pasa después.
- La velocidad se explica con las mismas flechas de colores del juego y cuánto tarda cada tropa frente a la infantería ligera; los costes llevan el icono de cada recurso.
- Los demás temas irán llegando a la guía poco a poco.

- **Wiki para jugadores** en `public/wiki/` (se sirve en `<base>/wiki/index.html`: en `npm run dev`, `/wiki/` a secas cae en la app; aparte del juego: HTML y CSS propios, sin importar nada de `src/`). Portada con el camino de primeros pasos y el índice de temas (los no escritos, «Próximamente»), y trece páginas: `bandidos.html` (cómo se ataca, poder, bandidos y emboscadas, columna, caravana, asedio, pueblos y avanzadas, después del combate), `mercado.html` (órdenes de `panelMercado.ts`, flota, viaje, encargos de `encargoCaravana.ts`, peajes, escolta y trueques de `panelTrueques.ts`), `columna.html` (la ventana de salida de `ventanaSalida.ts`, Lo que llevas, la velocidad de `velocidadColumna.ts`, víveres, carro, ejército de `ejercitos.ts` y `convocatoria.ts`, entrar y perseguir), `faccion.html` (crear y pedir ingreso, la ventana de `pestanaFaccion.ts` con su panel y sus pestañas, nivel y cupos, prestigio, reputación, Rey y Embajador, Tablón, diplomacia, títulos y abandonar; con capturas en `img/faccion*.webp`, contrastado con Diplomacia_Facciones §3, §5, §6 y §7 y sus bloques; la tarjeta «Diplomacia» de la portada apunta a su apartado), `tecnologia.html` (el árbol de `arbolTecnologias.ts` con sus carriles, Eras visibles y cartas, la ficha, logro del mundo e hito, adopción del Rey en la capital con `TARIFA_ADOPCION`, las Eras con sus plazos y los Aedas itinerantes y residentes con sus épicas; con capturas en `img/tecnologia-*.webp`, contrastado con Tecnologia_Aedas §1-§7), `reclutamiento.html` (quién recluta según resida, sea ciudadano o la plaza lo cierre, el tablero de `arbolReclutamiento.ts` con sus cartas, la ficha, el coste por escalón, una escuadra por tropa, reponer en la Base y el Liderazgo; con capturas en `img/reclutamiento*.webp`, contrastado con Heroe_Y_Tropa §5, §10 y §11 y los bloques LIDERAZGO y RECLUTAMIENTO_ORO_POR_ESCALON), `gobierno.html` (Gobierno y Defensa: los cinco cargos locales y quién los nombra, políticas con sus casillas, residencia con su enfriamiento de 3 días, capital con Palacio, guarnición con su cupo, muralla por niveles y puertas, y la puerta por grupos con vetos; contrastado con Diplomacia_Facciones §3.4, §3.7 y §4, POLITICAS, Murallas y GUARNICION), `plaza-dentro.html` (la pantalla de la plaza por zonas, con la captura de `img/plaza.webp` y `.asent-der`/`.asent-ventana` de `style.css`; blasón, obras, barra de Población, Almacén y Estado, cada ventana del riel con cuándo sale, mantenimiento y subida de nivel contrastados con Economia_Construccion §6, §10 y §11), `plaza.html` (con una captura real de una plaza en `img/plaza.webp`; los seis pasos de la tarjeta de `caminoPrimeraPlaza.ts`, contrastados con Fundacion_Y_Refundacion, Economia_Construccion §3, Combate §7.2 y Diplomacia_Facciones §3: coste 64/8/4, botín del anillo, Fondo, salir como ejército, separaciones y estado inicial de la plaza), `mapa.html` (con una captura real del mundo en `img/mundo.webp`; la vista del mundo por zonas sacadas de `style.css` y de esa captura, con la tarjeta «Tu primera plaza» y el rastreador de misiones, cámara, marcha y selección, visión y niebla compartida, la ficha, el riel, víveres y marcha forzada, capas y el Mapa en 2D; añade «Mapa» a los botones del esquema de `campamento.html`), `campamento.html` (la pantalla por zonas, residir o de paso, cada ventana del riel con sus reglas de `MERCENARIOS`, la caducidad de 48 h de la Caravana de Fundación y la zona segura; su comentario de fuentes anota que el Mercado del cliente enseña al visitante solo el trigo, al revés que el motor), `acceso.html` (acceso, partidas, pantallas de carga, menú de la esquina, salida del mundo con la caída de 2:30, sesión única, móvil y errores frecuentes) y `heroe.html` (la pantalla de elegir campamento por zonas, su ficha, Recomendado, Comparar y Elegir por mí; las cinco clases con sus `atributosBase` y armaduras de `CLASES_HEROE`; nombre de 1 a 24 y único; lo que trae al nacer: 1.500 monedas, equipo de inicio y el vale de contrato de 7 días). Capturas reales en `public/wiki/img/`: el acceso y la lista de partidas, y de una plaza de nivel 1 (Cnido) los cargos, las políticas, la guarnición, la puerta, el Almacén, el Estado con su mantenimiento, el cajón de Construcción y Subir de nivel; con ellas `gobierno.html` suma las políticas propias del Gobernador, que la pestaña Muralla sale desde el nivel 2 (`panelMuralla.ts`) y reabastecer a los aliados (`panelAliados.ts`), y `plaza-dentro.html` las raciones de `raciones.ts`; y de una partida local, crear el héroe (`img/heroe-*.webp`), cada ventana del campamento con su Fondo, su Taberna y la ficha a la puerta (`img/campamento*.webp`), elegir y crear la Facción, las tarjetas de la primera plaza, la ficha y el informe de unos bandidos, la ficha del mapa, la pantalla de carga y la cabecera de la portada (`img/portada.webp`): ninguna página tira ya de `public/carga/img/`. Cada página lleva al pie un comentario con sus fuentes en el código para mantenerla.
## [0.255.0] — 2026-12-08 · La lista de Facciones, solo la que cambia · motor 0e65547 (nucleo 0.88.0, contrato 0.52.0)

Novedades:
- Con muchos jugadores a la vez el juego gasta menos conexión: de la lista de Facciones ya solo llega la que cambia, no la lista entera cada vez.

- **Directorio por Facción**: el motor ya no manda `DirectorioFacciones` (una entidad con todas) sino una `FaccionDelDirectorio` por Facción en la VISTA, y después solo la que cambia (`QUITA` de la que desaparece). `proyectar` las junta por número de Facción en `directorioFacciones`, como antes (`src/motor/proyeccion.ts`); `clave` del almacén (`src/contrato/almacen.ts`) las guarda por su id.
- **Contrato**: regenerado desde el motor 0e65547 (`FACCION_DEL_DIRECTORIO = 36`, `Entidad.faccion_del_directorio = 33`). El estado de tecnología llega ahora, por la subida de los contadores, como mucho una vez por minuto (al momento tras una orden propia): sin cambios en el cliente.
- **Pruebas**: `directorioFacciones.test.ts`.

## [0.254.0] — 2026-12-07 · El mapa solo con lo que se pinta · motor tanda 5 (nucleo 0.86.0, contrato 0.51.0)

Novedades:
- El juego gasta todavía menos conexión en el mapa: de lo que ves solo llega lo que cambia, y de los campamentos de mercenarios, desde fuera, solo lo que se ve.

- **Parciales de cualquier clase**: el motor manda en la VISTA, de lo que el cliente ya tiene, solo los campos que cambiaron (`reemplaza: false` con su máscara) para cualquier entidad. `aplicarParcial` (`src/contrato/parcial.ts`, sustituye a `plaza.ts`) resuelve la máscara con el descriptor de cada clase del `oneof` de `Entidad`.
- **Quién está en el campamento**: `presentes_ids` ya no llega al jugador; el mostrador del campamento busca el tuyo por la ubicación de tu héroe (`mercadoCampamento`).
- **Pruebas**: `almacen.test.ts` (un héroe de la VISTA parcial).

## [0.253.0] — 2026-12-07 · El mapa solo cuando se mira · motor ef81e69 (nucleo 0.84.0, contrato 0.50.0)

Novedades:
- El juego gasta mucha menos conexión: el mapa solo se pone al día en la parte que estás mirando, y con el mapa cerrado, solo lo que tienes alrededor.
- Al abrir el mapa desde dentro de una plaza, un campamento, un pueblo o una avanzada, o al salir al mundo, la pantalla de carga espera a que llegue lo que cambió mientras no mirabas, y todo aparece ya en su sitio.

- **VISTA por lo que se mira**: ya no se pide el mundo entero (`pedirVistaEntera`, quitado). `mirarMapa(zona)` (`src/apiCliente.ts`) pide lo que enseña la pantalla con un 25 % de margen por lado (`src/mundo/zonaMirada.ts`) y otro rectángulo solo cuando lo que se ve se sale: en el modo mapa, lo que enseña su cámara (`ControlMapa.zonaVisible`); en el mundo 3D, la distancia de carga alrededor del héroe; dentro (plaza, campamento, pueblo, avanzada), `null`, que pausa la VISTA (`Sesion.pausarVista`, contrato 0.50.0: el motor sigue al día lo que hay a 100 u del héroe y lo que no tiene lugar; la intel comprada y las fichas conocidas llegan siempre).
- **Pantalla de carga al volver**: `Sesion.cambiarVista` numera cada petición y resuelve cuando llega la `Delta` de VISTA con su `peticionVista` (o la `Foto`); `enrutar` (salir al mundo) y el modo mapa abierto desde dentro esperan a esa respuesta antes de quitar la pantalla de carga. Al reconectar con el mapa cerrado, se reabre con el último rectángulo y se vuelve a pausar.
- **Contrato**: regenerado desde el motor ef81e69 (`CambiarVista.pausa` y `peticion`, `Delta.peticion_vista`).
- **Pruebas**: `mapaEnPausa.test.ts` (la pausa, la espera de la petición, la reconexión en pausa y el margen).

## [0.252.0] — 2026-12-07 · El campamento llega por partes · motor 6330ea6 (nucleo 0.83.0, contrato 0.49.0)

Novedades:
- El juego gasta mucha menos conexión dentro de un campamento de mercenarios y en el mapa: cada compra o leva ya no vuelve a mandar el campamento entero.

- **Campamento parcial**: desde el contrato 0.49.0, el `CampamentoMercenarios` viaja con máscara de campos como la plaza: en CAMPAMENTO, solo lo que cambió (una compra lleva el mercado, no el tablón de unos 22 KB); en la VISTA, a quien ya lo tiene, todo menos la planta. `src/contrato/plaza.ts` hace los dos aplicadores desde el descriptor generado (`aplicarPlaza`, `aplicarCampamento`) y `almacen.ts` acepta el parcial de los dos en cualquier ámbito.
- **Contrato**: regenerado desde el motor 6330ea6 (solo comentarios). La tanda 1 del motor (772ebb4: la VISTA por diferencias, los nombres de héroe una vez por conexión) no pide nada al cliente: los nombres ya se acumulaban.
- **Pruebas**: en `almacen.test.ts`, el campamento parcial en la VISTA; `novedades.test.ts` ya no fija la 0.251.0 entre las tres últimas.

## [0.251.2] — 2026-12-07 · La Extracción con lo que rinde de verdad · motor fe2c7f3 (nucleo 0.81.0, contrato 0.48.0)

Novedades:
- En Extracción, las leñeras y las granjas enseñan lo que dan de verdad: la leñera cuenta lo denso que es su bosque y la granja, lo fértil que es la tierra. Ahora cuadra con lo que sube en el Almacén.

- **Extracción**: la barra de cada extractor usaba la base del catálogo (11 Leñeras: 88/min) y entraban 57,6: el motor multiplica la Leñera por la densidad de su parcela y la Granja por la fertilidad de la zona y el Edicto. Ahora usa `Asentamiento.extraccionConTodos` (contrato 0.48.0, por recurso, lo que darían con todos los pesants) por `ratioPesants`; sin el campo, la base del catálogo. El tooltip dice que ya cuenta la densidad o la fertilidad.
- **Contrato**: regenerado desde el motor fe2c7f3.
- **Pruebas**: en `manoDeObra.test.ts`, el extractor con lo que manda el motor.

## [0.251.1] — 2026-12-07 · Correcciones de la prueba de la 0.251.0 · motor 455bce7 (nucleo 0.80.0, contrato 0.47.0)

Novedades:
- En la entrada, las novedades van pegadas a la izquierda y el acceso queda en el centro.
- En el Mercado, «Pagar con», sus opciones y la lista de lo que se vende ya no van pegados.
- En el mapa, los campamentos de mercenarios se llaman por su región, como al elegir dónde nacer.
- El estado «Herido» enseña cuánto te queda, segundo a segundo.
- La ficha de tu plaza ya no ofrece el Mercado hasta que lo construyes.
- En Extracción, el medidor de artesanos solo sale si algún taller los pide.
- Cada extractor enseña en una barra cuánto da de lo que podría dar con todos sus trabajadores.
- Las obras de pueblos y aldeas en el mapa tienen maqueta propia del tamaño de lo que será: estacas y cordel donde irá la empalizada, cimientos, andamio y material; la aldea, con sus campos marcados. Al arrancar, media empalizada y las casas a media altura.
- En Territorio, cada pueblo y aldea enseña en una carta pequeña por recurso cuánto da de lo que podría dar con todos sus trabajadores.
- En el mapa, el camino de tierra nace del sendero poco a poco, y se ve como tierra con rodadas, no como un tablón.
- Abriendo el juego desde otro equipo de tu red, el mundo se ve igual que en el tuyo: con el relieve fino y el río en su sitio.
- Gobierno se abre en una ventana ancha: los cargos a la izquierda y los residentes a la derecha. Para nombrar, toca un cargo y pulsa «Nombrar aquí» junto a quien quieras, o arrastra a esa persona hasta el cargo.
- La ventana del Estado tiene dos pestañas, Consumo y Mantenimiento. En Consumo, «Cómo come la plaza» y la despensa van a la izquierda y las raciones, en dos filas, a la derecha. Para dejar de comer un alimento, o volver a comerlo, toca su hueco en la despensa.

- **Entrada**: `.acceso-fila` pasa a rejilla de tres columnas: las novedades en la primera, pegadas a la izquierda, y la tarjeta de acceso en la del centro. En pantallas estrechas sigue en columna.
- **Mercado**: `.mercado-pagar` no tenía estilo; ahora es una fila con 8 px entre el rótulo y los chips y 10 px arriba y abajo, como `.camp-pagar-con` y `.mercado-detalle`.
- **Campamento en el mapa**: el título de la ficha sale de `nombresDeCampamentosDelMapa` (nuevo en `mundo/analisisCampamento.ts`, con `numeroDe` traído de `eleccionCampamento.ts`), el mismo nombre por región que en la elección del héroe; sin artefacto, el id.
- **Herido**: el tooltip lleva «Se te pasa en m:ss», que cuenta cada segundo sin repintar la barra (desfase mundo-reloj al pintar, `quedaHasta`).
- **Mercado a la puerta**: el de tu plaza solo con un Mercado activo entre sus edificios (como el riel de dentro).
- **Mano de obra**: cada medidor solo si sus edificios piden alguno (`requeridos* > 0`).
- **Extractores**: «≤ N/min» y el chip «rinde al N %» pasan a `ritmoExtractor`, una barra (oro lo que dan, rojo lo que se pierde) y «X de N/min · %». `.prod-extractor-ritmo` se quita.
- **Obra de pueblo y aldea**: `obraDePueblo` en `mundo3d/maquetas.ts`, dibujada a su borde (`radioDeObra(tipo)` = el del pueblo o la aldea de nivel 1); `ObraEnVista` lleva `tipo`, y el aro, el clic, el claro y «por entregar» usan ese radio. Las de avanzada siguen con el andamio.
- **Territorio**: la barra de ritmo pasa a `juegoVisual.ts` (`barraDeRitmo`, la misma de los extractores) y la carta del pueblo la pinta por recurso en cartas `prod-extractor`, como el Almacén; lo de «con todos» es lo que rinde entre `ratioPesants` (`shortcut:`). Sin `produccion` o a ratio 0 queda el chip «rinde al N %».
- **Caminos**: donde un camino de tierra toca un sendero (a menos de 1 u de su trazo), sus primeros o últimos 3 u se estrechan hasta el ancho del sendero y aparecen mientras el sendero sigue encima esos 3 u y se apaga (`cinta` con `fundir`, y `salir` para el sendero; ancho y alfa por vértice; el material del camino lleva `vertexColors`): nunca queda un paso transparente. Los extremos de cada camino entran en las anclas de `caminoSuave`: el sendero que pasa por donde nace un camino ya no le corta la esquina y los dos se tocan (sin eso, en una partida real no se tocaban y no se fundía nada). La textura del camino, con rodadas más anchas y suaves, orillas casi sin oscurecer y bordes menos rectos. El banco 3D trae un sendero que llega al camino.
- **Relieve sin contexto seguro**: por http a la IP del PC (otra máquina de la red) el navegador no da `crypto.subtle`; `verificarRelieve` fallaba, `obtenerRelieve` caía en silencio al raster de 4 u del artefacto (relieve basto y el río desbordado). Sin `crypto.subtle` se acepta por el hash anunciado (`shortcut:`, como el artefacto), y el fallo del relieve sale ahora en la consola.
- **Gobierno**: ventana `centrada` con `.gobierno-cols` (sillas | residentes). Se quitan el lápiz, los chips de ciudadanos y su ayuda (`cargosEditando`, `htmlEleccion` en `panelCentro.ts`). Quien puede nombrar toca una silla (`marcada`, por plaza, sobrevive al sondeo) y cada residente nombrable lleva «Nombrar aquí» (C), o se arrastra la fila a la silla (B, arrastrar del navegador); los dos piden `asignarCargoLocal`. Nombrable = lo que comprueba el servidor: ciudadano, reside en la plaza y sin marca («sin cargos» para el mercenario); los de visita y los que residen en otra plaza no llevan nada. `htmlResidentesPlaza` acepta una `AccionResidente` por fila y `htmlCargosPlaza` ya pinta los residentes. Sin dejar un cargo vacante: no hay orden para eso.
- **Estado**: pestañas Consumo y Mantenimiento (esta, solo si la plaza manda `mantenimiento`). En Consumo, `.estado-arriba` en dos mitades (cómo come con la despensa debajo | raciones en 2 × 2; una debajo de otra por debajo de 1100 px). Se quita el bloque «Pausar consumo» (`htmlPausarConsumo` y su CSS): con `htmlDespensa(a, e, pausa)` cada hueco es un botón (`data-consumo-pausar`, `aria-pressed`) y `cablearPausarConsumo` manda `pausarConsumo` al revés de como está, con clic o Intro. Quien no pausa ve la despensa como antes, con el sello PAUSA.
- **Pruebas**: `novedades.test.ts` toma la versión de `package.json` en vez de una fija; nuevas `estadoHerido.test.ts`, la del medidor de artesanos y `gobiernoCargos.test.ts` (la de los cargos sale de `chipsGrupo3.test.ts`); las de pausar el consumo de `cincoIdeas.test.ts`, sobre la despensa.

## [0.251.0] — 2026-12-07 · Novedades en la entrada · motor 6c53ce0 (nucleo 0.80.0, contrato 0.47.0)

Novedades:
- La ventana del Estado enseña el mantenimiento de la plaza: qué pide cada minuto, cuánto te dura y cuándo empieza a cobrarse.
- Extracción enseña tus trabajadores: pesants y artesanos, y a cuánto rinden tus edificios y pueblos si te faltan brazos.
- Al cargar el carro, botones +10, +50 y +100.
- Si sales con mercenarios de tu Séquito a tu lado, Salir al mundo te lo dice y puedes dejarlos.
- Los contratos permanentes de mercenarios solo se ofrecen a quien puede firmarlos.
- Muchas elecciones que eran listas desplegables ahora son fichas y cartas que se pulsan.
- Las plazas, pueblos, aldeas, avanzadas y campamentos se ven a su tamaño real en el mapa 3D, y el carro de acarreo desaparece mientras descarga.
- Estas novedades, aquí en la entrada.

- Contrato regenerado desde el motor 6c53ce0 (núcleo 0.80.0, contrato 0.47.0): `Asentamiento.mantenimiento` y `Asentamiento.mano_de_obra` mapeados en `proyeccion.ts` (también en la plaza propia de `FACCION`).
- **Mantenimiento en el Estado**: sección «Mantenimiento» como la despensa (`htmlMantenimiento` en `raciones.ts`): un hueco por recurso con lo que hay, lo que se paga por minuto y lo que dura, y el medidor. En la gracia (`fundadoEn` + `MANTENIMIENTO.graciaMinutos`) u ocupada dice que no paga y hasta cuándo; si algo no llega, «se paga lo que hay y baja el medidor».
- **Mano de obra**: `htmlExtraccion` deja su cálculo propio y pinta dos medidores de `manoDeObra` (pesants, con la parte de los pueblos, y artesanos); chip «rinde al N %» (`chipRinde`) en extractores y granjas, recetas de talleres y cartas de pueblo cuando faltan trabajadores.
- **Carga**: +10 / +50 / +100 junto a «Todo», topados a lo que hay y a lo que cabe (`topeDeCarga`).
- **Mercenarios**: la ficha «Permanente» solo se pinta a quien puede firmarla.
- **Salir al mundo con Séquito**: con mercenarios «Contigo» en el mismo lugar no se ofrece «Columna personal»: «Sales en ejército con», una carta por mercenario con «Quitar» (manda «Guardar» la plaza: el motor no admite `quitar_del_ejercito` fuera de una convocatoria). Sin ellos vuelve la columna.
- **Desplegables a chips** (5.1 a 5.15): componente común `src/ui/eleccion.ts` (`htmlEleccion`: chips, fila con desplazamiento, cartas o fichas, con un input oculto que conserva los atributos del select y lanza `change`); `repintado.ts` vuelve a marcar el chip del valor restaurado. Lugares ordenados por cercanía; facciones con su sigilo; formaciones con dibujo.
- **Novedades en la entrada**: panel a la izquierda del login con las 3 últimas versiones que traen «Novedades:» en este CHANGELOG (`leerNovedades`, leído con `?raw`); se oculta en móvil apaisado.
- **Mapa 3D**: maquetas al borde real de `TAMANOS_MAPA` y el carro de acarreo oculto mientras descarga (`enEstancia`).

## [0.250.0] — 2026-12-07 · Peticiones del playtest · motor ab518c88 (nucleo 0.79.0, contrato 0.46.0)

Novedades:
- Puedes reforzar el carro de acarreo de un pueblo para que lleve más carga.
- Al salir de una plaza de tu Facción, el Líder se lleva también las caravanas libres de su flota.
- Repón a distancia las escuadras que has cedido, pagando con tu almacén.
- Pueblos y aldeas con nombre en el mapa, y el Gobernador puede cambiarlo.
- Mercenarios en la escolta de las caravanas.
- Te avisamos cuando combate una tropa que has cedido, con sus bajas y su resultado.

- **Carro reforzado (§1)**: «Mejorar a reforzado» el carro de acarreo de un pueblo (500 → 800, 40 de madera), para el Gobernador o el Maestro de Obras con Carpintería activa en la madre, con el carro básico y en su pueblo (`mejorar_carro_de_acarreo`). La ficha del carro dice su tipo y capacidad. Textos de `pueblo.sin_carpinteria`, `pueblo.carro_ya_reforzado`, `pueblo.carro_de_viaje` y `pueblo.sin_carro`.
- **Enganchar al salir (§3)**: al salir de una plaza ajena de tu Facción, el Líder también se lleva las comerciales disponibles de su flota (sin ruta ni envío) y la de Fundación que espera allí, como las aparcadas.
- **Reponer la tropa cedida (§4)**: en Base › Tropas, «Reponer» en cada escuadra cedida (guarnición de plaza, pueblo, aldea o avanzada, o escolta) con el precio del motor (`Escuadron.precio_reponer`), pagado del almacén personal (`reponer_cedida`); atenuado si no te llega. Aviso `escuadra.repuesta_a_distancia` y textos de los rechazos.
- **Rutas y escolta (§5)**: la pestaña Rutas del Mercado la ven los residentes de la plaza; solo Gobernador, Tesorero y Maestro de Caravanas tocan los encargos, el resto añade o retira su escolta. Las tarjetas de Rutas y las fichas de las caravanas enseñan la carga y la escolta escuadra a escuadra.
- **Nombres de pueblos (§6)**: pueblos y aldeas con nombre en el mapa (con cartel), la ficha y las listas. «Cambiar nombre» del pueblo (`renombrar_pueblo`) y de la plaza solo para el Gobernador residente.
- **Mercenarios en la escolta (§7)**: fila «Mercenarios» en la preparación, el encargo y Rutas para añadir o sacar a los presentes en la plaza que puedes mandar (`anadir_mercenario_a_caravana`, `quitar_mercenario_de_caravana`); las fichas de la caravana enseñan los que van dentro; un héroe dentro de una caravana está «dentro de una caravana» (`UbicacionHeroe.caravana_id`). Avisos de entrar y salir y textos de los rechazos.
- **Tropa cedida que combate (§8)**: entrada en Avisos con dónde, resultado, bajas, experiencia y si quedó aniquilada (`escuadra.combatio`); con números abre el informe del combate.
- Contrato regenerado desde el motor ab518c88. Pide partida nueva (foto BAN76).

## [0.249.0] — 2026-12-07 · Fallos claros del playtest: acarreo, ejército de visita y subir las minas · motor nucleo 0.78.0 (contrato 0.45.0, sin cambios)

Novedades:
- El carro de acarreo ya no aparece entre las caravanas comerciales.
- Convoca o únete a un ejército de visita en una plaza de tu Facción desde Salir al mundo.
- La Cantera y las minas te dicen por qué aún no se pueden subir.
- Los extractores enseñan lo que sacan de verdad, contando que el yacimiento se agota y vuelve a llenarse.
- El árbol de tecnologías ya no deja saltarse ninguna de sus líneas, ni comprando al Aeda.

- **El carro de acarreo ya no sale entre las caravanas comerciales**: el tipo 3 del contrato (`CARAVANA_DE_ACARREO`) se traducía a «comercial» y el acarreo esperaba un 4 que no existe. La tabla va ahora por los nombres del contrato.
- **Convocar o unirse a un ejército de visita** en una plaza de tu Facción, desde «Salir al mundo», con tu columna tal cual; tu Séquito dentro entra solo en la convocatoria. Es el arreglo 0.199.1 del 10-11, que no había llegado a main.
- **Subir la Cantera y las minas**: si la plaza madre no rinde aún como el nivel que pide el siguiente, la tarjeta y el pueblo por dentro lo dicen («tiene que rendir como nivel N, ahora rinde como M») en vez de no enseñar nada; a quien no tiene cargo de obras, quién lo sube.
- **Lo que saca de verdad un extractor**: además del ritmo de sus edificios, la media que deja su nodo, que se vacía y para 10 minutos (`REGENERACION_NODOS`) antes de volver lleno.
- El árbol de tecnologías: sus líneas son ahora también la dependencia real del motor (nucleo 0.78.0), y ni adoptar ni comprar al Aeda se las saltan.

## [0.248.0] — 2026-12-05 · Raciones, nutrición y despensa (Comida y logística v2.1) · motor d08430c (nucleo 0.77.0, contrato 0.45.0)

- **Nutrición en la placa de Estado**: barra con la nutrición, del color y con el icono del estado alimentario (bien, leve, moderada, grave, hambruna), flecha si sube o baja, raya y candado en el umbral de recuperación (40) y, con mortalidad, late. Al lado, la medalla de la política si no es Normal. El letrero dice el estado, lo que come, lo que recortan el tramo de nutrición y la política, y la política.
- **Raciones** en la ventana del Estado: cuatro cartas (Bonanza, Normal, Austeridad, Racionamiento) con su ración y lo que hacen, sacado de `ESTADO_ALIMENTARIO` y `POLITICAS_ALIMENTARIAS`. El Gobernador o el Tesorero, residentes y dentro y con el plazo libre, eligen con confirmación (`elegirPoliticaAlimentaria`; 24 h sin poder cambiarla); los demás, y el cargo durante el plazo con lo que falta, solo ven la elegida.
- **Cómo come la plaza**: la cobertura media de 15 min sobre los umbrales de los estados y, si recorta, el tramo de nutrición con lo que cuesta en talleres y recaudación.
- **Despensa** (sustituye a «Lo que come la plaza» y a la ficha «Pasa hambre», que con Austeridad o Racionamiento saldría siempre): un hueco por bien de consumo con su dibujo, lo que hay, lo que se come y cuánto dura, lo vacío apagado y lo pausado sellado; la gema de la saciedad con una muesca por bien que se come; la guarnición en una línea.
- **Chips de estado**: Escasez leve, moderada o grave, Hambruna, Mueren de hambre y Recuperándose (n/40), del motor (antes, «Hambre (n)» con nutrición < 100).
- **Avisos**: cambian las raciones de una plaza (`consumo.politica_alimentaria`) y mueren de hambre (`poblacion.hambruna`, por clase). Rechazo `economia.politica_alimentaria_en_enfriamiento` con lo que falta.
- **Sin Sacerdote**: fuera de los cargos del Centro, de las políticas de Gobierno, de la residencia, la participación, el tablón y la base personal; las épicas de los Aedas, el Rey o el Gobernador. Fuera los efectos `factorConsumoComida` y `factorCrecimientoNobleza`.
- **Tips de oro y talleres**: lo que recortan la nutrición y la Austeridad de la plaza.
- Víveres por héroe de reserva 35 (antes 350). Contrato regenerado desde el motor d08430c (pasa por el 0.44.0 de los bandidos).

## [0.247.0] — 2026-12-03 · Reponer la tropa del Séquito con monedas · motor 3b600e7 (nucleo 0.75.0, contrato 0.43.0)

- **Tropa del mercenario**: en la carta de un mercenario del Séquito aparece la sección «Tropa» cuando tú y él estáis dentro de tu residencia (tu plaza o tu campamento) y alguna de sus escuadras propias está mermada: cada una con su icono, una barra y «hombres/completa», y su botón «Reponer · 💰 precio»; con dos o más, arriba «Reponer todo · 💰 total». El precio lo manda el motor (`EscuadraDelSequito.precio_reponer`, `Contrato.precio_reponer_todo`); si no te llegan las monedas el botón sale atenuado con lo que te falta. Manda `reponer_mercenario` (todo o nada).
- **Loadout**: las cartas de escuadra enseñan los hombres como «cantidad/completa» (`EscuadraDelSequito.unidades`).
- **Avisos y rechazos**: el hecho `sequito.repuesto` sale en Avisos («Repones la tropa de …: +N soldados por 💰 M monedas»), y los rechazos nuevos `sequito.no_estan_juntos` y `sequito.nada_que_reponer` tienen su texto; el de `mercenario.sin_contrato` deja de hablar solo de la Facción («No está en tu Séquito ni tiene contrato vigente con tu Facción»: el mismo código sirve al Séquito y a los contratos de plaza).
- Contrato regenerado desde el motor 3b600e74.

## [0.246.0] — 2026-12-03 · Las escuadras del loadout del Séquito, en cartas · motor fa63c85 (nucleo 0.74.0, contrato 0.42.0)

- **Loadout de un mercenario del Séquito**: cada escuadra deja de ser un chip y pasa a ser una carta, con el borde y el nombre del color de su rareza, su icono grande, el nivel (y «prestada» si se la presta su campamento), los hombres, el Liderazgo que ocupa (♛) y su vida, poder y velocidad del catálogo. La elegida va en bronce claro con ✓.
- **Lo que no cabe no se puede elegir**: una escuadra fuera del loadout que ya no entra en el Liderazgo libre sale atenuada, con «No cabe», y no se pulsa.

## [0.245.2] — 2026-12-03 · La distancia al campamento de mercenarios, en entero · motor fa63c85 (nucleo 0.74.0, contrato 0.42.0)

- **Arreglo**: en la ficha del campamento de mercenarios del mapa, «Distancia» salía con todos los decimales (5.234523050897907). Ahora se redondea hacia arriba, como la de los campamentos de bandidos y los avisos de «Acerca tu columna» (está a N del borde).

## [0.245.1] — 2026-12-03 · La ventana Ejército del mapa, centrada otra vez · motor fa63c85 (nucleo 0.74.0, contrato 0.42.0)

- **Arreglo**: la ventana del ⚑ del riel (Ejército) salía cortada por la izquierda, sin el título ni la columna de Integrantes. La regla de escritorio que pega el panel del mapa a la izquierda (`.mapa-screen .mapa-panel { left: 16px }`) ganaba a la de la ventana centrada y, con su `translate(-50%)`, la sacaba media ventana fuera de la pantalla. Ahora esa regla deja fuera a la ventana, como ya hacía la de móvil.

## [0.245.0] — 2026-12-03 · La ficha de cada pieza en el tablón de mercenarios · motor fa63c85 (nucleo 0.74.0, contrato 0.42.0)

- **Tooltip en cada pieza puesta del tablón**: al pasar por encima de un hueco con pieza sale su ficha, la misma de la pestaña Equipo (nombre en el color de su rareza, tipo, metal, atributos, daño, penetración o defensa, salud), en el tooltip de los de Construir (`data-tip="objeto:<id>"`). Sustituye al `title` del navegador.

## [0.244.0] — 2026-12-03 · El equipo de los mercenarios en el tablón · motor 64ff132 (nucleo 0.74.0, contrato 0.42.0)

- **Contrato 0.42.0**: regenerado (`OfertaMercenario.equipamiento`: lo que lleva puesto cada ofrecido). Pide reiniciar el servidor con el motor nuevo (PR VRhino/BronzeAge#67).
- **Las cartas del tablón dicen lo que lleva puesto el mercenario**: bajo su nombre, los siete huecos (arma, casco, torso, guantes, pantalones, botas y montura) con el icono y el nombre de cada pieza, el borde del color de su rareza y los vacíos atenuados con «Vacío», como la pestaña Equipo del héroe pero en pequeño y a dos columnas. En el tablón del campamento y en el de la taberna.

## [0.243.0] — 2026-12-03 · El precio de renovar en el Séquito · motor ba712fd (nucleo 0.73.0, contrato 0.41.0)

- **Contrato 0.41.0**: regenerado (`Contrato.tarifas`: en el Séquito, lo que cuesta hoy renovar cada plazo y juramentar, con el descuento de lealtad). Pide reiniciar el servidor con el motor nuevo.
- **Renovar a distancia dice el precio**: los botones +1, +3 y +7 días llevan lo que cuestan hoy en monedas (💰), ya con tu descuento de lealtad, y se apagan con un «Te faltan N monedas» si no te llega.

## [0.242.0] — 2026-12-03 · Tablón de mercenarios con aire · motor d97c3bc (nucleo 0.72.0, contrato 0.40.0)

- **Cartas del tablón más holgadas**: más anchas (mín. 320 px), con más margen y separación, y plazos y trabajos más grandes. El pie va en dos filas, el texto de la plaza del Séquito arriba y el botón «Contratar» a todo el ancho debajo, así que ya no se sale de la carta. Junta el 0.241.1 de la otra sesión (la misma idea): de ella, que en una pantalla estrecha la carta no pase del ancho y que «7 días» no se parta.

## [0.241.0] — 2026-12-03 · El vale de contrato · motor e84422d (nucleo 0.72.0, contrato 0.40.0)

- **Contrato 0.40.0**: regenerado (solo el comentario de `pagar_con`: ahora admite `vale`). Pide partida nueva en el servidor (cambia la huella de reglas).
- **«Pagar con» tu vale de contrato**: si llevas en la mochila un vale de 7 días, aparece el primero en el tablón de mercenarios (el del campamento y el de la taberna). Con él, la firma de 7 días sale gratis; los otros plazos y el permanente no se pueden elegir. No vale para prorrogar.
- El vale se ve en la mochila con su icono y su ficha, y la misión H19 «Contrata a un mercenario» (con otro vale de premio) sale en las misiones sin tocar nada más: el texto viene del servidor.

## [0.240.0] — 2026-12-03 · Mercenarios al motor · motor a38fb01 (nucleo 0.71.0, contrato 0.39.0)

- **Contrato 0.39.0**: regenerado (los mercenarios los crea y mueve el motor; contratos de plaza o personales; consigna, pieza a elegir, puntos, premios de tropa, retención y juramento). Pide partida nueva en el motor.
- **Botón «Mercenarios» en el riel de la plaza**: abre el pool de esa plaza, con el contrato, la orden y la tropa de cada uno y lo que tu cargo puede hacer (ordenar, prorrogar, despedir, mudar, ceder). Solo sale con mercenarios en la plaza o con un contrato acabado por valorar.
- **Fuera Facción › Mercenarios** y todo lo de ofrecerse como mercenario y reclamar el premio de rango. Un Rey o Embajador que no reside en una plaza no ve trabajos de firma, y se le dice por qué.
- **Séquito**: tu consigna con «Recoger», el contrato retenido con su cuenta atrás y su renovación, y «Juramentar» con la lealtad al tope. Fuera «prestada»: lo que le pones vuelve a ti al soltarlo.
- **Lo que decides de tu mercenario** (en el Séquito y, para quien firmó, en la ventana de la plaza): la pieza de 1 entre 3, también cuando ya se fue, sus puntos de atributo y sus premios de tropa.
- **Preparar el ejército**: «Tu Séquito», con los que van contigo y los que puedes añadir o quitar.
- Textos de los rechazos y avisos nuevos.

## [0.239.0] — 2026-12-02 · El Séquito · motor 6dcb484 (nucleo 0.70.0, contrato 0.38.0)

- **Contrato 0.38.0**: regenerado (Séquito, Mando, lealtades, cesiones, capacidad de la Facción y lo que el comandante ve de los suyos: escuadras, Liderazgo y dónde está). Pide partida nueva en el motor.
- **Pestaña «Séquito» en la Base personal** (diseño cerrado con Víctor sobre su maqueta): arriba el Mando con su barra y las cuatro plazas (las cerradas dicen el nivel que las abre) y las cesiones que te proponen (Aceptar solo con plaza libre, Rechazar). Una carta por mercenario en su orden de entrada en batalla, con flechas ▲▼ y arrastrando: lealtad y su descuento, el plazo, la orden (Contigo, Guardar, Ir a), renovar a distancia con monedas (+1, +3, +7 días) y la automática, Despedir o, el cedido, Devolver. Estando dentro del mismo lugar, Equipo (sus huecos, lo tuyo para prestar, Soltar lo fijado) y Loadout (sus escuadras hasta su Liderazgo, Fijar o Soltar). La pestaña lleva aviso con cesiones por contestar, contratos que vencen en menos de un día y los acabados por valorar.
- **«Para mí» en el tablón y la taberna**, el primer trabajo: con plaza libre en tu Séquito, sin necesidad de Facción; en la taberna, solo con monedas. El pie dice la plaza que ocupará.
- **Facción › Mercenarios**: el Rey y el Embajador ceden un permanente a un miembro y revocan la cesión; el cedido no recibe órdenes de la Facción ni se muda. La cifra de permanentes lleva su máximo.
- **Facción llena**: la franja y la lista dicen miembros sobre el máximo; con la Facción llena, las solicitudes y «Pedir ingreso» dicen «Facción llena» en vez del botón.
- **Avisos y rechazos**: textos para los hechos nuevos (Mando, aviso de vencimiento, fijados, préstamos devueltos, cesiones) y para los rechazos del Séquito y de la Facción llena. El precio de renovar no se enseña: la tarifa la calcula solo el motor.

## [0.238.0] — 2026-12-02 · Lo que rinde cada pueblo, la obra arrancada con sus materiales y lo que come la plaza de verdad · motor 57940ef1 (nucleo 0.68.0, contrato 0.36.0)

- **Contrato 0.36.0**: regenerado. `comidaPoblacion` y `comidaGuarnicion` pasan a ser lo comido en el último paso de minuto; nuevos `necesidadPoblacion`, `necesidadGuarnicion` y `saciedad`.
- **Lo que rinde un pueblo por minuto**: en el Resumen de dentro («Produce», con el aviso si el almacén está lleno) y en su tarjeta de Territorio («⚒ Produce»). Es lo que dan sus edificios aunque el almacén esté lleno; en la ganadera, la leche y, de la piel y la carne, la media de lo que crece el rebaño.
- **La obra arrancada enseña sus materiales**: levantándose, su tarjeta de Territorio y su ficha del mapa dicen lo entregado de cada material (todo), además de la barra y el tiempo.
- **Lo que come la plaza**: las fichas son lo que se comió el último minuto, la necesidad de la población y de la guarnición la manda el motor (fuera el cálculo del cliente y su `shortcut:`) y la cabecera dice cuánto sacia la comida («Sacia ×1,45»). La guarnición dice su propia hambre: lo que necesita y lo que come.
- **Fuera el rechazo `reclutamiento.sin_reserva_de_trigo`**: reclutar ya no pide reserva de trigo (la tropa nueva va a la base del héroe, que no come de la plaza); se va su paso de milésimas a unidades, que solo servía para él.

## [0.237.0] — 2026-12-02 · Las caravanas se desenganchan en la plaza · motor 854a757e (nucleo 0.67.0, contrato 0.35.0)

- **Contrato 0.35.0**: regenerado; se va la orden `aparcarCaravana`, que el cliente no usaba (la sustituye `soltarCaravana`).
- **Dejar una caravana dentro**: en «Salir al mundo», el Líder de la columna ve «Caravanas de tu columna» con un botón por caravana. En una plaza de su Facción que no es su origen, «Dejarla aquí» la deja aparcada; en su origen, «Devolver a la flota» la devuelve con su carga al almacén (lo que no cabe se queda en ella); la de Fundación, solo en su origen, vuelve a esperar. Al entrar en su origen una comercial ya vuelve sola, así que lo normal es ver solo las de otras plazas.
- **Llevarse una aparcada al salir de visita**: en una plaza de tu Facción en la que no resides, si mandas un ejército, «Aparcadas en esta plaza» deja marcar las que te llevas; al pulsar «Salir y retomar mi columna» se enganchan a la puerta (`adjuntarCaravana`), y un rechazo sale en el aviso flotante. Quien reside ya las elegía al salir con el ejército.
- **Fuera el «Soltar» del mapa**: el de «Lo que llevas» siempre se rechazaba, porque el motor solo suelta dentro. También se va el «enganchar» que quedaba cableado allí sin ningún botón que lo disparara.
- **Aviso** de la caravana que deja tu columna: «vuelve a la flota de X y vuelca N en su almacén» (hecho nuevo `ejercito.caravana_en_casa`, y `ejercito.caravana_soltada` con `volcado` y `enCasa`), «queda aparcada en X» o, la de Fundación, «se queda esperando».

## [0.236.0] — 2026-12-02 · Lo que necesita comer la plaza cuando pasa hambre

En la ventana del Estado, «Lo que come la plaza» ya no dice solo «No come nada» cuando el almacén no tiene comida: sale una ficha roja «Pasa hambre» con lo que necesita la población por minuto (habitantes × `POBLACION.consumoComidaPorHabitante` × el consumo de las políticas, dividido por la saciedad de lo que come) y lo que le llega. Debajo, los bienes que la quitan: los básicos (el grueso, a partes iguales) y los de acompañamiento, cada uno con lo que hay, «no hay» o «pausado». La guarnición sin comida dice «También pasa hambre». El motor manda lo que se come, no lo que hace falta: la cifra es exacta sin nada que comer y, con poca comida, se queda por lo bajo (marcado como `shortcut:`).

## [0.235.2] — 2026-12-02 · La obra a falta de materiales se puede pulsar

En Territorio, el botón de una obra de mapa a la que aún le faltan materiales (el que late, con el borde ámbar) no respondía al clic, y su tarjeta tampoco: llevaban la clase `pendiente`, que en todo el cliente marca un botón con su orden en camino (late y no admite clics). Su estado se llama ahora `faltan`, y el botón abre la obra con lo entregado y lo que falta de cada material.

## [0.235.1] — 2026-12-02 · La subida de un pueblo abre su obra desde su tarjeta

En Territorio, con la subida de nivel de un pueblo en marcha, el medallón del nivel que late y el chip «🔨 Subiendo a N» de su tarjeta son botones: abren la obra de la subida, con lo entregado y lo que falta de cada material. Antes no hacían nada y había que buscar el icono ⬆ en la fila.

## [0.235.0] — 2026-12-02 · Cargar la caravana de la plaza al salir con el ejército

- **La caravana elegida se puede cargar**: a la derecha, debajo del carro, sus fichas dejan meter recursos del almacén de la plaza, con la barra de lo que cabe (lo que ya lleva más lo elegido; la capacidad sale del catálogo de carros y las políticas de la plaza, y el motor recorta a lo que quepa). Se carga al salir: tras engancharla a la puerta, una orden `cargarCaravana` por recurso; si alguna se rechaza, el aviso flotante dice cuál y por qué.
- **Fuera el botón «Cambiar»**: la carta elegida lleva arriba a la derecha el icono ⇄ y un clic en ella vuelve a abrir las opciones. «Ya en el carro» pasa a «Ya lleva», que vale para el carro y la caravana.

## [0.234.0] — 2026-12-02 · Preparación del ejército: ventana grande, carga en fichas y caravanas que se contraen

- **Ventana más grande**: con el ejército en preparación, «Salir de…» crece (hasta 1440 px de ancho y casi todo el alto) y mantiene el reparto de dos columnas.
- **Carga del carro en fichas** (también al salir solo): cada recurso es una ficha como las de la reserva de la Tesorería (icono, nombre, lo que hay, cantidad y «Todo»), con una barra de lo que ocupa el carro que se llena al escribir y se pone roja si te pasas. Lo que ya llevas va en chips.
- **Lo que llevan las caravanas**: a la derecha, debajo del carro, una tarjeta por caravana que se lleva el ejército (la de fundación y la de la plaza) con su carga en fichas.
- **Caravanas encima de Integrantes**, y se contraen al elegir: mientras no se elige salen todas; al elegir una (o «Ninguna» / «Se queda aquí») queda solo esa a todo el ancho, con «Cambiar» para volver a abrirlas. «Caravanas de la plaza» pasa a ser una sola como mucho, con la opción «Ninguna» (Víctor, opción 1).

## [0.233.1] — 2026-12-02 · «Caravanas de la plaza» solo con las que están en la plaza

Al preparar el ejército solo salen las caravanas comerciales que están dentro de la plaza (en su posición, como «En la plaza» del Mercado), sin ruta asignada, y sueltas de esa plaza o aparcadas en ella. Antes salía también la suelta que estaba fuera (en un pueblo o en otra plaza) y la que tenía ruta.

## [0.233.0] — 2026-12-02 · Las caravanas de la plaza se van con el ejército

- **Salir al mundo con el ejército** (preparación): debajo de la Caravana de Fundación sale «Caravanas de la plaza», una carta por cada caravana comercial libre (suelta en esta plaza, su origen, o aparcada aquí), con su carga y la marcha del ejército si se la lleva. Solo la ve el Líder y solo si hay alguna. Se marcan las que se lleva; la línea de velocidad de abajo ya cuenta con ellas.
- Al pulsar «Salir con el ejército» se parte y, con el ejército ya a la puerta, se engancha cada caravana marcada (`adjuntarCaravana`; el motor no las lleva en `partirConvocatoria`). Si el motor rechaza una, el ejército ya salió y el motivo sale en el aviso flotante. Igual que en Conquest (paso 11 de la migración). Sin cambios en el motor.

## [0.232.0] — 2026-12-02 · Lo que come la plaza, en fichas y por minuto; aro en las obras por entregar

- **Lo que come la plaza** (ventana del Estado): cada bien es una ficha como las de la reserva de la Tesorería (icono, nombre, lo que hay en el almacén y «▼ 2/min» de lo que se come), la población y la guarnición en rejillas aparte. Todo por minuto, como el resto de cifras del cliente (antes, por hora y en una línea de texto), con hasta dos decimales; el letrero de la Nutrición también pasa a por minuto. El motor ya lo mandaba por minuto.
- **Mundo 3D**: las obras de mapa de tu Facción que esperan materiales (aldeas, pueblos, avanzadas y subidas de nivel) llevan el aro que late de lo seleccionado, para encontrarlas al ir a entregar. Al arrancar la obra (todo entregado), el aro se va.

## [0.231.0] — 2026-12-02 · «Crear facción» como en Conquest

- **Dos columnas**: a la izquierda el nombre y las piezas del sigilo; a la derecha el sigilo a 280 px, el nombre en grande («Tu facción» mientras está vacío), el aviso de que no se podrá cambiar, los motivos y «Crear facción» abajo a la derecha. En móvil apaisado el sigilo baja a 140 px.
- **Cuadros en vez de desplegables**: forma, fondo, emblema y borde se ven cada uno solo en gris (`svgPiezaSigilo`), y los colores como muestras; el elegido, con borde de oro. Los emblemas caben en tres filas y se desplazan dentro. «Orla» pasa a «Borde».
- Tras crear la Facción, la próxima vez se arranca con otro sigilo al azar. La orden al motor y las comprobaciones no cambian. Fuera `opciones()` de `sigilo.ts` y el CSS del selector viejo (`.sigilo-selector`, `.faction-form`), que se quedaban sin uso.

## [0.230.0] — 2026-12-02 · Ventana del Estado y fuera los bancos de pruebas sin uso

- **Ventana del Estado**: un clic en la placa del Estado de la barra de arriba de tu plaza abre «Lo que come la plaza» (población y guarnición, por hora) y «Pausar consumo», que salen de la ventana del Almacén.
- **Fuera los bancos de pruebas que solo se abrían a mano** (`pruebas/aedas/`, `hud/`, `centro/`, `taberna/` y 16 más, y los de `plaza/` y `velocidad/`): nada los lanzaba ni los probaba. Se quedan los datos de `plaza/` y `velocidad/` (los leen las pruebas) y `ciudad3d/`, `mundo3d/` y `campo3d/` (`npm run` y pruebas). Sale con ellos lo que solo usaban ellos (`fijarCronica`, `htmlProduccionYRecetas`).
- **Fuera el código muerto que nadie llamaba**: 17 funciones exportadas sin ninguna llamada (entre ellas `renderPestanaAsentamientos`, la vista vieja de Asentamientos, `obtenerWhoami`, `motivoParaEnganchar`, `planoDeMuralla` y `resumenProduccion`), lo que solo usaban ellas (la pestaña vieja de Muralla, `barraDeTiempo`, los tips de fundación, la `clave()` de la caché del mundo) y su CSS, y dos campos de `estadoCliente` que nadie leía (`pestanaInteraccion`, `puntoFundacionFijado`). Sin cambio para el jugador.

## [0.229.0] — 2026-12-02 · La piel sustituye al ganado y fuera el nodo de ganado (entrada 83 del motor, PR #60)

El recurso `livestock` pasa a `piel` («Piel», 🐑): la aldea ganadera da piel, carne y leche, y la Maravilla y la curtiduría la piden. Sale del todo el nodo de ganado del mundo (tipo, icono y filtro), y el trigo ya se puede pausar (sin que nada lo sustituya; textos del consumo al día). Contrato regenerado desde el motor `7353766f` (solo comentarios nuevos y el recorte del lugar de 0.34.0, que el cliente no usa). Con la saciedad del motor, el letrero de la Nutrición y «Lo que come la plaza» dicen que los básicos se comen a partes iguales y que la variedad sacia más, la ficha de cada bien dice que lo comen todos (los básicos, también la guarnición; el pan, el queso, la carne y lo de lujo hacen que la comida sacie más) y ya no que el trigo pone lo que falta, y el hambre habla de comida, no de trigo. Datos de prueba (`pruebas/plaza/datos.json`): `EDIFICIO_CATALOGO`, `ESPECIES` y `BIENES_DE_CONSUMO` sacados del motor `f2ba6bac`. Va con la partida nueva del motor.

## [0.228.2] — 2026-11-30 · Textos de los rechazos y el aviso nuevos de la revisión del motor (PR #50 a #56)

Texto para `batalla.obligada_a_pelear`, `orden.demasiadas`, `orden.cantidad_excesiva`, `trueque.demasiados`, `trueque.cantidad_excesiva`, `inspeccion.fuera_de_vista`, `heroe.puntos_insuficientes` y `asentamiento.nombre_control`, y aviso de `comercio.caravana_sale_de_batalla`. El contrato 0.34.0 solo añade el recorte del lugar de las batallas, que el cliente no usa. Va con la partida nueva del motor (foto BAN71, mundo 7b019a0c).

## [0.228.1] — 2026-11-26 · Tamaños de las maquetas rehechas (tanda 6 del motor, PR #48 y #49)

Cifras de serie al día (`TAMANOS_MAPA`: plazas 1,38 a 6,27, pueblo 1,27, avanzadas 0,9 / 1,69 / 2,28, bandidos 1,61 y alijo 0,52), y bandidos y alijos cuentan desde su borde. Fundar: nodo a 10 u (antes 12) y orilla de río de la plaza a 8 u (antes 15) cuando faltan los datos. El rebaño de las aldeas ajenas ya lo leía la proyección. Va con la partida nueva.

## [0.228.0] — 2026-11-25 · Ríos del mapa de mundo, rehechos · motor `ea24360`

Contrato 0.33.0 regenerado (`Rio` lleva `caudal` y `anchos` por punto y su `orden`). Va con el mundo nuevo del motor: los ríos salen de su generador nuevo (meandros en proporción, brazos muertos, trenzas y un cauce que siempre baja).

- **Los ríos son parte del suelo, como el mar y los lagos** (`src/mundo3d/rios.ts`): cada tesela del modo mundo talla el cauce en su suelo y pone el agua en la misma lámina que el mar y los lagos. La orilla es donde el suelo corta el agua; las juntas de dos ríos y la boca de un río en un lago o en el mar se unen solas; las olas bajan con la corriente; la tierra junto al agua sale mojada. Fuera las cintas de agua y las orillas en tiras, que se solapaban en las juntas y se doblaban en las curvas. Los vados siguen igual.
- **Cada río tiene su ancho**, que crece aguas abajo con el caudal: en el modo mundo, en el mapa 2D (y su orden en la vista general) y en los árboles, que no crecen en el cauce.
- **La mesa del campo de batalla** (`npm run campo3d`): el mundo a escala del héroe y, con un clic, el campo de batalla que saldría ahí (el ticket del lugar de `Docs/Design/Campo_De_Batalla_Del_Lugar.md` de Conquest). Es una herramienta de pruebas; no cambia el juego.

## [0.227.2] — 2026-11-25 · Playtest: solo se nace en «Claro fluvial» (camp-3)

En «Elige dónde nace tu héroe» solo el camp-3 queda activo; los demás campamentos salen apagados, con «Cerrado en esta prueba», y se pueden mirar pero no elegir para nacer. «Elegir por mí» y «Recomendado» solo cuentan el abierto. Se quita con `CAMPAMENTOS_ABIERTOS` en `eleccionCampamento.ts`.

## [0.227.1] — 2026-11-23 · Encargo: paradas en columna y cantidades con −10 / +10

En el formulario del encargo las paradas van una debajo de otra, y cada recurso que se recoge o se deja lleva botones −10 / +10 en vez del campo de texto (en «Deja», sin tope se lee «Todo»). Los precios de las plazas ajenas siguen siendo un campo.

## [0.227.0] — 2026-11-23 · Rutas compuestas, escalas y lanzamiento de 2 min (tandas 3 a 5 de «Tamaños y distancias del mapa») · motor `32e13bf`

Contrato 0.32.0 regenerado (`ParadaEncargoEn`, `mas_paradas` y `tramo`). Va con la partida nueva del motor.

- **El encargo es un circuito de hasta 5 paradas** (origen → destino → hasta tres más → vuelta al origen): la ventana del encargo pasa a una lista de paradas, cada una con su plaza, su «Deja» y su «Recoge», y un botón para añadir (hasta 5, el origen incluido) y quitar paradas. Las plazas solo cambian con la caravana esperando en su origen; las líneas, siempre. «Deja» ofrece lo que se recoge en cualquier parada del circuito.
- **Una ruta ya puede ir a plazas de otra Facción**, como un envío (con precios en cada línea); sobra el aviso de «una ruta solo va entre plazas tuyas».
- **La ruta** con más de dos paradas se dibuja como una cadena de plazas con la actual marcada, la fase y lo que hace en cada parada; con dos paradas, el dibujo de siempre.
- **Rechazos nuevos con texto**: `encargo.demasiadas_paradas`, `encargo.parada_repetida` y `encargo.deja_sin_recoger`; `encargo.supera_capacidad` dice que se mira la vuelta entera; desaparece `encargo.destino_ajeno`. El hecho `comercio.parada_saltada` avisa de una parada que ya no vale.
- **Lanzar una caravana a mano** tarda como mínimo 2 minutos (`ENCARGO.paradaMinimaMinutos`), también con un solo carro: el botón y la ficha lo dicen.

## [0.226.0] — 2026-11-23 · Tamaños y distancias del mapa, tandas 1 y 2: fundar, aldea y puerta por el contorno · motor `3cd9a30`

Sin cambio de contrato; va con el mundo nuevo y la partida nueva del motor (PR #42, nucleo 0.55.0).

- **Fundar**: las cifras de hoy como respaldo son las nuevas (60 u a otra plaza y a un campamento, zona inicial de 24 u, techos de 30 a 90). Regla nueva: a menos de `FUNDACION.distanciaMinimaANodo` (12 u) de un nodo de recurso no se funda; el aro lo pone en rojo con el motivo «Muy cerca de un yacimiento» y `fundacion.cerca_de_nodo` tiene su texto. El río mira ahora el radio de la plaza (15 u).
- **La aldea**: dos separaciones en vez de una, 15 u a una plaza y 7,5 u a otro pueblo o aldea (`separacionAPlaza` y `separacionAPueblo`); los sitios del mapa, las ayudas y el aviso de «tierra fértil a menos de…» las usan. Los anillos de las aldeas siguen los techos nuevos.
- **La puerta es todo el contorno** (`ui/puerta.ts`): estar a la puerta de una plaza, un pueblo, una aldea, una avanzada o un campamento es estar a 1 u o menos de su borde, por cualquier lado, con el radio de `TAMANOS_MAPA` (la plaza por nivel y muralla, la aldea por nivel, la avanzada por etapa). Vale para Entrar, Llenar víveres, la Armería, el mostrador, la taberna, el almacén de la puerta, dejar y recoger guarnición, la entrega de materiales y los avisos «Acércate…» (que dicen la distancia al borde).
- **Atacar** una plaza, un pueblo, una avanzada o un campamento de bandidos se mide desde el borde del objetivo.
- Los textos del camino a la primera plaza leen la distancia de fundar del motor en vez de «20».

## [0.225.0] — 2026-11-22 · Guía hasta la primera plaza · motor `e5be579`

Solo cliente, sin cambios de contrato. En las pruebas de juego muchos jugadores nuevos no encontraban cómo fundar su primera plaza y lo dejaban a la hora (Víctor, ideas 1, 3 y 4).

- **Tarjeta «Tu primera plaza»** (`ui/caminoPrimeraPlaza.ts`): mientras tu Facción no tiene plaza, arriba a la derecha (encima del rastreador de misiones; en el campamento, en su columna derecha) dice en qué paso de los seis estás (Facción, materiales, aportar, comprar, salir con la caravana, fundar), con una barra de progreso y un botón que lo hace o te lleva allí: «Abrir Facción», «Pedir tropa», «Salir al mundo», «Ir a por los bandidos» (selecciona su ficha y marcha), «Volver al campamento», «Entrar en el campamento», «Aportar al Fondo», «Ir al Fondo», «Salir con la caravana», «Elegir dónde fundar». Se pliega y lo recuerda.
- **Aportar todo lo que llevas**: en el Fondo, un botón que aporta de una vez lo que llevas de cada material que falta, del almacén y después del carro.
- **Salir con la caravana**: al salir del campamento donde espera la Caravana de Fundación de tu Facción, una carta «Llevarme la Caravana de Fundación», marcada de serie si tu Facción aún no tiene plaza, que sustituye a «Cómo sales»: sales ya como ejército abierto llevándola, con un solo clic (`salirDelCampamento` con `politicaDeUnion` y `caravanaFundacionId`). En un ejército convocado, el Líder la tiene elegida de serie en el mismo caso.
- **Fundar sin adivinar** (`ui/sitioDeFundacion.ts`): llevando la caravana, el mundo y el modo mapa enseñan siempre, siguiendo a la columna, el aro de la zona en verde donde se puede fundar y en rojo donde no, con los círculos rojos de los campamentos de mercenarios (20) y de las plazas conocidas (20). El panel ⌂ se abre solo la primera vez, dice «Aquí se puede fundar» o el porqué en lenguaje de juego (agua, pendiente, bosque cerrado, orilla del río, territorio ajeno, cerca de una plaza o de un campamento, cuánto alejarse) y solo enseña «Fundar aquí» donde vale. El motor sigue decidiendo.
- Arreglos de texto: la ayuda de fundar decía «a menos de 100 de un campamento» (son 20) y la ficha de los bandidos decía que su oro va al carro (desde la tanda 69 es madera, piedra, trigo y monedas).
- Bancos: `pruebas/hud/?camp=…&camino=1`, `&caravana=espera`, `&tropa=1`, `&salida=1`; `pruebas/mundo/?camino=1`.

## [0.224.1] — 2026-11-20 · El Fondo del campamento, como una interfaz de juego · motor `b8f8254`

Solo cliente, sin cambios de contrato.

- **Aportar con «+10»**: se quitan el combo, la cantidad y los botones «Aportar», «Lo que falta» y «Retirar». Cada material del precio de la caravana es una carta con su barra y un botón redondo «+10» que suma 10 si los tienes; si falta menos o tienes menos, suma solo eso (el botón lo muestra: «+8», «+5»). Sale del almacén si resides allí y después del carro.
- **Retirar**: un «−10» redondo por material, solo si hay algo puesto; los materiales que no pide el precio salen como carta aparte.
- **Aspecto de juego**: cartas de bronce con medallón de icono, cifra grande, barra de oro (verde al completar) y barra total con «reunido / total»; en móvil caben las cuatro cartas en una fila sin scroll.

## [0.224.0] — 2026-11-19 · Cancelar tu solicitud de ingreso y el enfriamiento de 24 h para entrar · motor `b8f8254`

Contrato 0.31.0 (motor nucleo 0.52.0): orden `cancelar_solicitud` (campo 203) y el rechazo `faccion.cooldown_ingreso`, que sustituye a `faccion.cooldown_creacion`.

- **Cancelar la solicitud**: en la lista de Facciones, junto a «Pedido: decide su Rey», un botón «Cancelar» retira tu solicitud de esa Facción (`cancelarSolicitud`); las que tengas en otras siguen.
- **Enfriamiento al salir**: dejar una Facción ya no impide crear otra. Durante 24 horas no puedes pedir el ingreso en ninguna, tampoco volver a la que dejaste; lo dicen la ayuda de «Abandonar» y el aviso del rechazo.

## [0.223.0] — 2026-11-19 · La ventana «Almacén» también por dentro · motor `0e2efa1`

Sin cambio de contrato (0.30.0). Víctor: reutilizar la transferencia de la puerta dentro de la plaza, con un selector arriba (opción 2).

- **Dentro de la plaza** (Almacén → Tu carga): la misma ventana de la puerta. En tu residencia, un selector arriba: «Plaza ↔ carro» y «Personal ↔ carro»; cada uno guarda su borrador hasta «Confirmar». El Gobernador sigue teniendo «Cerrar el almacén a los ciudadanos» debajo.
- **Dentro del pueblo** (Carga): la misma ventana con el almacén del pueblo.
- **En tu residencia** (Bienes) y a la puerta de tu campamento: la misma ventana con tu almacén personal; «Carga» pasa a «Almacén». A la puerta de tu plaza de residencia, «Almacén» lleva el selector y ya no hay «Carga» aparte. Sin columna, «Todo al almacén personal» sigue debajo.

## [0.222.0] — 2026-11-19 · La ventana «Almacén» a la puerta, en los dos sentidos · motor `0e2efa1`

Sin cambio de contrato (0.30.0). El motor (nucleo 0.50.0) deja ya `dejarEnPlaza` y `dejarEnPueblo` con la columna a la puerta, con las mismas reglas que sacar.

- **«Al carro» pasa a «Almacén»** (📦) a la puerta de una plaza o un pueblo de tu Facción, para el Líder de la columna. Es una ventana centrada en escritorio y a pantalla completa en móvil.
- **Dos lados**: a la izquierda el almacén del sitio y a la derecha el carro de la columna. Cada bien es una ficha con su icono a la izquierda, y solo salen los que tienen algo y se pueden pasar.
- **Cada clic pasa 10 al otro lado** (o lo que quede, o lo que quepa), en los dos sentidos. Nada se manda hasta «Confirmar», que deja primero y saca después; «Deshacer» lo vuelve todo atrás.
- Con el almacén de la plaza cerrado a los ciudadanos, sin cargo no se saca, pero sí se deja. Al pueblo solo se le deja lo que produce, hasta su capacidad.

## [0.221.0] — 2026-11-19 · Al carro a la puerta, cancelar obras de pueblo, armaduras de recluta, Armería en los campamentos y lo que come la plaza · motor `ca67e25`

Contrato 0.30.0 (motor PR #33): `Asentamiento.comida_poblacion` (59) y `comida_guarnicion` (60), y `cancelar_obra` vale sobre la obra de un pueblo. La tanda del 19 de Víctor, motor y cliente a la vez.

- **Al carro sin entrar**: la ficha de una plaza de tu Facción, con tu columna a la puerta, tiene «Al carro» (el Líder): su almacén con un botón por recurso (`cargarDePlaza`). La ficha de un pueblo de tu Facción, igual (`cargarDePueblo`). Dejar sigue siendo de dentro.
- **Tesorero**: con el almacén de la plaza cerrado a los ciudadanos, el Tesorero también saca al carro (dentro y a la puerta).
- **Cancelar la obra de un pueblo o su mejora**: en Territorio, la subida de nivel en obra tiene «Cancelar la mejora» (`cancelarObra`); y a la puerta de la obra, junto a «Entregar materiales», «Cancelar la obra» o «Cancelar la mejora» para el Gobernador o el Maestro de Obras de la madre, también mientras se levanta. Lo entregado no se devuelve.
- **Armaduras de recluta**: la tienda vende las 15 de recluta (tier I, con casco) y ya no las de inicio (`enTienda: false`); se siguen vendiendo a la tienda.
- **Armería en los campamentos de mercenarios**: una parte nueva del campamento, solo tienda (recluta, armas de inicio y monturas I-II); sin forja.
- **Lo que come la plaza**: en la ventana del Almacén, «Lo que come la plaza» con la población y la guarnición por hora; y en el letrero de la Nutrición, las mismas líneas.

## [0.220.1] — 2026-11-18 · Zoom del mundo en móvil: el botón + acerca · motor `810cbf1`

Sin cambio de contrato (0.27.0). Arreglo: el botón + del zoom del mundo (0.220.0) alejaba igual que el −, porque el atributo `data-zoom-3d` no da la clave `zoom3d` en `dataset` (un guion seguido de un número no se convierte). Pasa a `data-zoom-mundo`.

## [0.220.0] — 2026-11-18 · Móvil: zoom del mundo con botones, ficha de bandidos que no desborda y reparto de atributos rediseñado · motor `810cbf1`

Sin cambio de contrato (0.27.0). Cosas que pidió Víctor al probar en su móvil.

- **Zoom del mundo en el móvil**: botones + y − encima del de capas (un paso entre cerca, normal y alejado; se apaga el del tope). Solo en el mundo y solo en móvil; en escritorio sigue la rueda.
- **Ficha de bandidos**: ya no desborda en horizontal (los datos van en dos columnas que caben; el botín, el tiempo hasta allí y «Acosa» ocupan la fila entera).
- **Base personal, pestaña Héroe**: el reparto de puntos de atributo pasa de casillas numéricas a tarjetas con icono, valor, barra y botones − y +, una gema con los puntos por repartir y «Confirmar» / «Deshacer» (no se manda nada hasta confirmar).

## [0.219.2] — 2026-11-18 · Escuadras elegidas: tocar para quitar, sin ✕ · motor `810cbf1`

Sin cambio de contrato (0.27.0).

- **Salir al mundo y convocatoria de ejército**: las escuadras elegidas ya no llevan la ✕ pequeña de la esquina; se quitan tocándolas (en la convocatoria, las flechas ‹ › siguen solo moviéndolas). Las ayudas ⓘ lo dicen así. En guarniciones y escoltas la ✕ sigue como estaba.

## [0.219.1] — 2026-11-18 · El Liderazgo no deja colocar de más y la ventana de Avisos se cierra con ✕ · motor `810cbf1`

Sin cambio de contrato (0.27.0). Arreglos que pidió Víctor.

- **Liderazgo**: ningún cuadro de tropa deja colocar escuadras que pasen del Liderazgo disponible. «Salir al mundo» ya no se rellena sola con todas las escuadras: solo precarga, en orden, las que caben (también al cambiar de loadout). En el editor de loadouts y en «Unirse a un ejército» las casillas que harían pasarse quedan deshabilitadas, y la convocatoria recorta a lo que cabe lo ya guardado. El préstamo del campamento sigue libre: tenerlas disponibles no gasta Liderazgo, equiparlas sí.
- **Avisos**: la ventana tiene título y una ✕ arriba a la derecha, como las demás.

## [0.219.0] — 2026-11-18 · Móvil apaisado: el cajón de Construcción y su ventana «Construidos» se ven bien · motor `810cbf1`

Sin cambio de contrato (0.27.0). Dos arreglos que pidió Víctor al seguir la revisión del móvil apaisado.

- **«Construidos»**: la ventana salía aplastada sobre la cabecera del cajón (su alto máximo se medía sin el zoom del móvil y daba negativo); ahora se ve entera, con la lista de edificios agrupada.
- **Cajón de Construcción**: baja a una sola fila de botones de edificio (212 en vez de 270 unidades, como en escritorio), sin el hueco vacío de abajo; el resto de edificios se alcanza con scroll y la ventana «Construidos» gana ese alto.

## [0.218.0] — 2026-11-18 · Cerrar sesión suelta la pantalla completa, reponer las prestadas desde el Campamento e iconos de clase al nacer · motor `810cbf1`

Sin cambio de contrato (0.27.0). Cambios que pidió Víctor al probar la 0.217.0 en el móvil.

- **Cerrar sesión**: el acceso se pintaba sin pasar por el ajuste de orientación, y el bloqueo de la 0.216.1 nunca se aplicaba. Ahora sale de la pantalla completa y suelta la orientación fijada.
- **Campamento → Tropa**: botón «Reponer las prestadas · N hombres, gratis» en la cabecera y en la ficha de la tropa prestada a medias (`reponerPrestamo`, como en la Base personal); solo sale si se puede reponer donde estás. La carta de la prestada dice N/M hombres.
- **Dónde nace tu héroe**: cada botón de clase lleva a la izquierda el icono de su arma (nuevas, dos dagas cruzadas).

## [0.217.0] — 2026-11-18 · Móvil apaisado: Armería con tienda de casillas y Forja nueva, visitas a plazas, Territorio de plazas ajenas y sin nodos de ganado · motor `810cbf1`

Sin cambio de contrato (0.27.0). Cambios de la revisión pantalla a pantalla del móvil apaisado (Reclutamiento, Taberna, Aedas, Misiones, Avisos, Crónica, visitas a plazas, pueblos y Armería).

- **Armería, tienda**: casillas con el borde del color de su rareza, a los dos lados (comprar a la izquierda, vender a la derecha con la mochila entera); al tocar una sale su ficha junto a la casilla como tooltip, con precio, cantidad y Comprar o Vender. Sin rótulo de Tier.
- **Armería, Forja**: banco de trabajo (estante por hueco, ranuras de receta, yunque y botón Forjar). Forjar dura 3 s con una barra y la ficha de la pieza forjada sale centrada hasta «Continuar».
- **Territorio de otra Facción** (solo lectura): enseña la zona (nodos por tipo y cuántos tienen pueblo a la vista), los pueblos que se ven (qué son, sobre qué nodo, a cuánto, si los asedian) y las avanzadas (etapa, distancia, ruinas, asedio). Sin cupo, nivel, almacén ni textos de vacío; el botón del riel solo sale si hay algo que ver. De visita en una plaza de tu Facción, Territorio sigue en solo lectura.
- **Nodos de ganado**: ya no se enseñan (ni en la zona de Territorio ni en el mapa); un mundo viejo aún los trae y se descartan al bajar el mapa.
- **Mercado de visita** en dos columnas (Venden / Piden); Avisos y Crónica centrados en móvil; tooltips con zoom propio y borde por rareza.
- **Pueblo por dentro**: la ventana Carga enseña el icono de cada recurso.
- Pruebas: bancos del HUD con `?ventana=armeria` (`&sub=forja`, `&justo=1`, `&era=`), `?ajena=1&ventana=territorio` (`&vacia=1`) y `pruebas/pueblos/`.

## [0.216.2] — 2026-11-18 · Móvil apaisado: HUD de la plaza pegado a los bordes, menú único de la barra del jugador y ventana del Almacén más limpia · motor `810cbf1`

Sin cambio de contrato (0.27.0). Cambios que pidió Víctor al seguir la revisión pantalla a pantalla del móvil apaisado.

- **Bordes de la plaza**: el panel de arriba al centro, el del blasón y «Salir al mundo» vuelven a ir pegados a los bordes de la pantalla; las reglas de pantalla estrecha medían sin el zoom y los despegaban. `--pie-fin` y `--botones-ancho` se miden ahora dentro del zoom.
- **Menú de la barra del jugador** (solo móvil apaisado): los botones de arriba a la derecha se juntan en uno (☰) que abre una ventana pequeña al centro, con icono a la izquierda y nombre a la derecha; al elegir una opción se cierra y se abre su ventana. Sale un punto dorado si hay avisos o misiones por reclamar.
- **Placa de Estado** (todas las pantallas): se puede apagar desde la ventana del Almacén («Estado en la barra: sí/no»); de serie va encendida en escritorio y apagada en el móvil. Se guarda en el navegador.
- **Ventana del Almacén** (todas las pantallas): «Pausar consumo» pasa encima de Talleres, en la columna derecha; se quitan los textos «Ahora va sola…» y «Mantenimiento y nutrición…» (la explicación queda en el `title` de «Automática», «Que vaya sola» y del botón de Estado) y la línea que sobraba sobre «Pausar consumo».
- Pruebas: el banco del HUD enseña Gobierno (Cargos y Políticas) y Mercado (Órdenes, Caravanas y Rutas) con sus pestañas reales, y `?pocos=N` simula una plaza con N recursos.

## [0.216.1] — 2026-11-17 · Móvil: sin rastreador de misiones y el acceso vuelve a vertical al cerrar sesión · motor `810cbf1`

Sin cambio de contrato (0.27.0). Dos arreglos que pidió Víctor al probar la 0.216.0 en el móvil.

- **Rastreador de misiones**: en el móvil apaisado ya no sale (la plaza, el campamento y el mundo); las misiones se miran desde su botón de la barra. En escritorio no cambia.
- **Cerrar sesión en pantalla completa**: el acceso y las partidas fijan el vertical y el juego vuelve a fijar el horizontal; antes, al cerrar sesión se quedaba el horizontal puesto y el acceso salía de lado. Donde el navegador no deja fijar la orientación (fuera de pantalla completa, iPhone) no cambia.

## [0.216.0] — 2026-11-17 · Móvil en horizontal: todas las ventanas a pantalla completa, Equipo con almacén y arrastre, y el mundo a su medida · motor `810cbf1`

Sin cambio de contrato (0.27.0). Cierra la revisión pantalla a pantalla para móviles en horizontal (667×375 y 844×390) pedida por Víctor el 2026-11-17. Las reglas de móvil solo valen con la pantalla baja, apaisada y táctil; el escritorio queda como estaba salvo lo que se indica «en todos los tamaños».

- **Móvil apaisado**: la plaza, el campamento y el mundo se reducen al 60 % con `zoom`; las ventanas ocupan toda la pantalla y se cierran con la ✕; los árboles (Tropa, Reclutamiento, Tecnología) sin «Ver todas las conexiones» ni leyenda.
- **Facción y Base personal**: a pantalla completa, con el lateral a la izquierda y las pestañas a la derecha (en una sola fila, fijas arriba mientras se desplaza el contenido).
- **Base personal › Equipo** (en todos los tamaños): tres columnas, con equipo y ficha fijos y el centro con scroll; botones «Mochila» y «Almacén» con su cuenta (5/144…) que cambian lo que se ve debajo; las 144 casillas del almacén siempre visibles; arrastrar un objeto a esos botones lo guarda o lo saca (ratón, o pulsación larga con el dedo).
- **Ficha del objeto** (en todos los tamaños): sin el texto de tier ni el aviso de armadura; el borde y el nombre llevan el color de la rareza; lo que la clase no puede ponerse se marca con el borde rojo de la ficha y la casilla con fondo rojo translúcido. Fuera los víveres de la barra lateral de la Base.
- **Salir al mundo**: a pantalla completa y en dos columnas, sin scroll visible; «Cancelar la salida» y «Salir con el ejército» del mismo tamaño y alineados (en todos los tamaños).
- **Sin Facción**: elegir, crear y pedir ingreso sin desplazamiento; en «Crear facción», las opciones (primero el nombre) a la izquierda, el blasón grande a la derecha y el botón abajo a la derecha.
- **El mundo** (al salir del campamento): ocupa toda la pantalla; la ficha de abajo a la derecha, compacta; el panel «Lo que llevas», las capas y la ventana del Ejército a su medida; el riel centrado sobre la barra de víveres, a la izquierda y en una sola fila; «Marchar aquí» y «Atacar» del mismo alto y alineados (en todos los tamaños).
- Bancos de pruebas nuevos o ampliados: `pruebas/mundo/` y las pestañas y vistas sin Facción de `pruebas/diplomacia/`.

## [0.215.0] — 2026-11-17 · El acceso vuelve a vertical y el juego pide girar el móvil · motor `810cbf1`

Sin cambio de contrato (0.27.0). Víctor 2026-11-17: el acceso se queda en vertical (se deshace la versión en dos columnas de 0.214.0); una vez dentro, el juego pide poner el móvil en horizontal.

- **Aviso «Gira el móvil»**: en un móvil en vertical (ancho ≤ 700 px), todas las pantallas menos el acceso quedan tapadas por un aviso hasta que se gire. En Android, «Pantalla completa» del menú intenta además fijar el horizontal.

## [0.214.0] — 2026-11-17 · Móvil en horizontal: pantalla de acceso · motor `810cbf1`

Sin cambio de contrato (0.27.0). Primera pantalla de la revisión para móviles en horizontal pedida por Víctor el 2026-11-17 (probada a 844×390 y 667×375).

- **Pantalla de acceso**: con la pantalla baja y apaisada, título y pestañas a la izquierda y el formulario a la derecha; entra entera, también «Crear cuenta» con el código de invitación (sin las ayudas largas bajo los campos en ese tamaño).

## [0.213.0] — 2026-11-17 · Menú de la esquina: pantalla completa y sin la interfaz anterior · motor `810cbf1`

Sin cambio de contrato (0.27.0). Lo pidió Víctor el 2026-11-17.

- **Menú de la esquina** (botón superior derecho): quitadas «Ver proyección (JSON)» e «Interfaz anterior»; añadida «Pantalla completa» (pasa a «Salir de pantalla completa» y sigue al Esc).
- **Interfaz anterior fuera**: la ruta `#/legacy`, su pantalla, el panel de pestañas (`ui/panelInteraccion.ts`), el lienzo del mapa (`ui/panelMapa.ts`), la superposición del JSON (y su CSS) y el código que solo ellos usaban en `main.ts`.

## [0.212.0] — 2026-11-17 · La versión del cliente en la pantalla de acceso · motor `810cbf1`

Sin cambio de contrato (0.27.0). Lo pidió Víctor el 2026-11-17, al ver que el cliente publicado en Render era uno de hace dos meses y no había
forma de saberlo mirando la pantalla.

- **Pantalla de acceso** (`ui/pantallaAcceso.ts`): abajo a la derecha, en pequeño, «v0.212.0»: la versión de `package.json` con la que se
  construyó el cliente. Vale para «Entrar» y para «Crear cuenta».

## [0.211.0] — 2026-11-16 · El blasón de la Facción dueña en los pendones de las puertas · motor `810cbf1`

Sin cambio de contrato (0.27.0). Lo pidió Víctor el 2026-11-16: en las banderas de los dos lados de las puertas de la muralla, el blasón de la
Facción dueña de la plaza.

- **Los pendones de las puertas** (`ciudad3d/murallas.ts`): con la plaza de una Facción, el paño toma el color de su campo, algo oscurecido, y
  cada pendón anota dónde va su blasón (`Blason`: en la cara de fuera, centrado sobre la franja ocre con su margen). Vale para todas las Eras y
  todas las puertas, empalizada incluida. Sin dueño conocido, como estaba: paño rojo y sin escudo.
- **La vista 3D** (`ciudad3d/vista.ts`) pone encima de cada pendón un plano con el sigilo completo (el SVG de `svgSigilo` como textura): un
  material por sigilo para todas las banderas, transparente fuera del escudo, solo por delante y adelantado para no parpadear contra el paño.
  Hasta que carga la imagen no se ve; al llegar aparece sin rehacer la ciudad. El sigilo entra en la clave de la muralla: cambia al cambiar de
  dueño.
- **Del cliente**: el sigilo de la dueña sale de las Facciones que ya conoce (`faccionDuena` en `main.ts`, la propia o la del directorio) y
  llega a la plaza con `ciudadEnVista` (`CiudadEnVista.sigilo`).
- **La mesa 3D**: el mando «Blasón» (`?blason=`): el sigilo de ejemplo, sin Facción o uno al azar, en las plazas y en las muestras.
- Pruebas: `pruebas/ciudad3d.test.ts`, que el sigilo llega a la plaza, que cada puerta lleva sus dos escudos sobre la cara de fuera de su
  pendón en las cinco Eras y los tres niveles, y que sin Facción no hay ninguno y con ella solo cambian de color los cuatro paños.

## [0.210.0] — 2026-11-16 · Las murallas por Era y el borde del sitio de reunión · motor `810cbf1`

Sin cambio de contrato (0.27.0). Sigue a la 0.209.0: la muralla de la plaza luce también su Era, y el Centro Urbano de nivel 1 tiene lo del
clan al borde.

- **Las murallas por Era** (`ciudad3d/murallas.ts`): la Era de la plaza manda entera en la muralla, sin turnos por punto (`RecintoEnVista.epoca`,
  de `ciudadEnVista`). La empalizada del nivel 1 es de todas las Eras; el muro de piedra (nivel 2) y la muralla con adarve (nivel 3) se visten
  de su época:
  - Era I, como estaba, pieza a pieza (piedra y adobe con bastiones; la ciclópea con la puerta de los leones).
  - Era II: piedra en seco, tosca (tres hiladas de piedras de varios tonos y un remate de lajas), sin almenas, con torres sencillas de piedra.
  - Era III: adobe con sus vigas de atado de madera sobre un zócalo alto de piedra, con su albardilla, almenas y adarve; torres cuadradas.
  - Era IV: sillería en hiladas sobre un zócalo de piedra clara, con almenas y adarve; torres cuadradas con saeteras.
  - Era V: sillería más alta, con almenas y adarve; torres redondas más altas, con sus bandas, saeteras y su anillo de almenas.
  - La puerta lleva siempre su torre a cada lado, con su pendón, y en el paso el umbral, las jambas, el dintel (de madera hasta la III, de
    piedra en la IV y de mármol en la V), las hojas entreabiertas y los braseros. Nada sale de sus celdas.
  - Ninguna Era se ve más débil que la anterior: en el mismo nivel, ni el muro ni las torres bajan de alto, ni tienen menos piezas.
- **El Centro Urbano de nivel 1**, en una huella grande: al borde, dos chozas del clan (o casillas, según la Era), el corral con su cerca y sus
  ovejas y el huerto con su valla; el centro sigue despejado para el sitio de reunión. La casa del jefe, algo más pequeña.
- **La mesa 3D**: la muestra «muestra-muralla» usa el mando «Era».
- Pruebas: `pruebas/ciudad3d.test.ts`, la Era de la plaza en la muralla, que ninguna Era se ve más débil (alto y piezas, en el pueblo y en
  la ciudad, en los tres niveles), la fábrica de cada Era, la torre a cada lado de la puerta y dentro de su celda en las cinco Eras, y el
  borde del sitio de reunión.

## [0.209.0] — 2026-11-16 · Las Eras IV y V, el suelo de las ciudades altas y el Centro Urbano por nivel · motor `810cbf1`

Sin cambio de contrato (0.27.0). Lo pidió Víctor el 2026-11-16: las Eras IV y V con su propio aire, que avanzar de Era nunca se vea como
retroceder, que una plaza recién fundada no tenga ya un gran edificio y que el suelo pardo no afee las ciudades de nivel alto. La cultura del
asentamiento queda para más adelante.

- **Era IV, clásica**: casas encaladas sobre zócalo de piedra clara, teja a cuatro aguas en las ricas (niveles 4 y 5) y a dos en el resto,
  dos plantas como mucho; lo público de sillería con sus hiladas marcadas; jónicas en lo rico y dóricas en lo demás; templos y estoas de
  mármol; la Sala del Consejo es el bouleuterion (sala cuadrada con tejado a cuatro aguas, ventanas altas y pórtico con frontón); el
  palacio de los niveles 4 y 5, con su propileo a la calle y su patio porticado.
- **Era V, helenística**: estuco con franjas de rojo pompeyano u ocre desde el nivel 4, hasta tres plantas, casas de peristilo en el 5 (patio
  con columnas e impluvio); corintias en lo rico y jónicas en el resto; la Maravilla, el gran templo díptero o sobre un podio alto con su
  escalinata.
- **El Centro Urbano va con el nivel**, en todas las Eras: en el 1, el sitio de reunión (suelo pisado, hogar, corro de bancos de piedra, altar,
  pozo, la casa pequeña del jefe y un árbol grande si cabe); en el 2 y el 3, de transición (la casa larga del jefe con su hogar delante; la
  sala del jefe con su pórtico y su patio de reunión); el edificio grande en el 4 y el palacio en el 5.
- **La Era II sin bajón**: en el mismo nivel nunca se ve más pobre que la I. El héroon, solo en los niveles 2 y 3; en el 4 y el 5, la sala
  grande de piedra con su pórtico de postes, en un recinto con torres y puerta. Las vigas de atado de madera en los muros y en el marco de las
  ventanas donde la I lleva la franja roja, la cumbrera de madera en los tejados de paja, más terrados en las casas ricas y, en la plaza, el
  fuego del altar y dos estelas en vez de los cuernos.
- **El suelo de las ciudades altas**: en los niveles 1 y 2 como estaba; en el 3, la tierra más clara y menos opaca; en el 4 y el 5, lo público
  sobre enlosado claro con su bordillo, las viviendas con un patio encalado con césped y algún bancal, los talleres en tierra clara, el halo
  y la tierra bajo las calles más suaves y las celdas libres vacías de césped (`sueloDeParcela` en `ciudad3d/suelo.ts`).
- **La Era I**, como estaba, pieza a pieza, salvo el Centro Urbano de los niveles 1 a 3 (comprobado edificio a edificio en las tres plazas).
- Pruebas: `pruebas/ciudad3d.test.ts`, que una Era nunca se ve más pobre que la anterior (la II frente a la I y de la III a la V, tipo a tipo y
  nivel a nivel en las tres plazas), lo propio de la IV y la V, el Centro Urbano por nivel, el héroon solo en los niveles 2 y 3, el suelo de
  cada parcela y las huellas en todas las Eras.

## [0.208.0] — 2026-11-16 · Los edificios de la plaza 3D por Era: la crisis y la polis · motor `810cbf1`

Lo pidió Víctor el 2026-11-16: los edificios 3D solo vestían la Edad del Bronce de los palacios y el juego llega hasta Alejandro. Decidió que el
aspecto lo da la Facción de la plaza por sus tecnologías adoptadas: solo de la Era I, se ve de la Era I; con 1, 2 o 3 tecnologías de la Era
siguiente, los primeros atisbos, más cambiada o del todo. El motor guarda en cada plaza la Era más alta a la que llegó y su punto, y nunca baja,
ni al conquistarla. Contrato 0.24.0 → 0.27.0 (solo campos nuevos; los del sigilo en el ticket de batalla aún no se usan).

- **La época de cada edificio** (`epocaDe` en `ciudad3d/estado.ts`): cada casa tiene un turno fijo y luce la Era de la plaza si su turno entra en
  el punto (el 1 cambia una de cada cinco, el 2 tres de cada cinco, el 3 todas) y, si no, la anterior; el gobierno y lo monumental (Centro
  Urbano, Palacio, Sala del Consejo, Maravilla, plaza) cambian con la primera tecnología. El nivel sigue dando el tamaño y la riqueza (`estilo`); la
  época, el vocabulario. La vista rehace un edificio cuando cambia su época.
- **Era I**, como estaba: ni una pieza distinta (se comprobó edificio a edificio, en todos los tipos, tamaños y estilos).
- **Era II, crisis y adaptación**: sin franjas rojas ni cuernos de consagración; postes de madera en vez de columnas; las casas sobre zócalo de
  piedra, de adobe y barro, con paja o terrado; las chozas sobre un anillo de piedras; las casas largas de barro, más absidales; el Centro Urbano
  es el héroon (la gran casa larga absidal del jefe con su galería de postes, el hogar, el granero y la cerca de piedra seca).
- **Era III, polis e imperios**: la teja de barro a dos aguas (con algún terrado, y paja aún en la mitad de las casas pobres); columnas dóricas de
  piedra estucada; las chozas pasan a casillas cuadradas con tejado a cuatro aguas; casas de dos plantas como mucho; la Maravilla es un templo
  con columnas alrededor, frontón y altar; la Sala del Consejo lleva frente de templo; la estoa del Mercado, entablamento y tejado de teja; los
  cobertizos, la estoa del Patio de Gremios y los portones, teja.
- **Eras IV y V**: ya salen con teja, muros más claros (encalado y estuco) y columnas jónicas y corintias; su propio aire, en la siguiente.
- **Del motor** (`810cbf1`, contrato 0.27.0): `Asentamiento.estilo_epoca` (la plaza por dentro), `Pueblo.estilo_epoca_madre` y
  `Avanzada.estilo_epoca_madre`, en `tiposDominio` como `estiloEpoca` y `estiloEpocaMadre`; la vista 3D de la plaza, del pueblo y de la avanzada
  los usan. Sin él (la plaza avistada), la Era I.
- **La mesa 3D** (`npm run ciudad3d`): los mandos «Era» y «Punto» (`?era=&grado=`) y la muestra «Edificios por Era».
- Pruebas: `pruebas/ciudad3d.test.ts`, la época de cada edificio con su punto, que desde la Era II no queda rojo de Cnosos, la teja de la III, el
  héroon, que ninguna pieza sale de su huella en ninguna Era (las tres ciudades y los edificios grandes en seis tamaños) y el campo del motor en
  la plaza y en el pueblo.

## [0.207.1] — 2026-11-13 · Al reconectar ya no se pierden el campamento, la batalla ni la Facción · motor `4a16dab`

Arreglo, sin cambio de contrato (0.24.0). Salió al portar la sesión a Conquest.

- **Al reconectar, la sesión tiraba ámbitos que seguían suscritos.** Tras la `Bienvenida` se descarta del almacén lo que el servidor ya no da
  por suscrito, y la lista de suscritos se armaba con una tabla de tipos de ámbito escrita a mano (`claveCorta` en `contrato/sesion.ts`) que no
  seguía el orden del contrato: CAMPAMENTO salía como FACCION, BATALLA como VISTA, FACCION como BATALLA. Sus claves no casaban con las del
  almacén y esos tres ámbitos se borraban en cada reconexión; como el servidor los reanuda «sin novedad», no volvían hasta su siguiente foto.
  Ahora las claves salen del propio contrato (`clavesSuscritas` en `contrato/almacen.ts`, con `claveDeAmbito`).
- Prueba: `pruebas/almacen.test.ts`, los siete tipos de ámbito con la misma clave en la `Bienvenida` y en el almacén.

## [0.207.0] — 2026-11-12 · La Armería de la plaza: tienda, forja en cualquier plaza con su impuesto, abrir la forja y su fondo · motor `457c278`

La última de las cuatro versiones de lo que el motor pasó al cliente el 2026-11-12. Sin cambio de contrato (0.24.0).

- **La ventana «Armería»** en el riel de la plaza (`ui/armeria.ts`), dentro de cualquier plaza con la Armería activa, también ajena si la puerta
  te dejó entrar. Sus pestañas salen solo cuando se pueden usar: la Tienda siempre, la Forja si está abierta a tu grupo y «Abrir la forja» al
  Tesorero o al Gobernador.
- **La tienda** (`comprarObjeto`, `venderObjeto`): compra armas, armaduras y monturas hasta el tier 2, con los metales que abre la tecnología de la
  Facción de la plaza, filtradas por tipo y, de serie, por lo que admite tu clase; cada una con su rareza y sus cifras plegadas. El botón Comprar
  sale con monedas y sitio en la mochila; si no, «te faltan N» o una línea de mochila llena. Vender: toda la mochila, con lo que pagan por cada
  pieza (la mitad de su ficha) y la cantidad de lo apilado.
- **La forja en cualquier plaza** (`forjarObjeto`): tu grupo sale de la puerta (tu Facción, aliados por alianza o vasallaje, enemigos por guerra o
  neutrales) y, con él, si la forja está abierta y su recargo. Lista lo que puedes forjar ya y pliega el resto, cada uno con lo que te falta: el
  plano y los crisoles de la mochila, una casilla libre, los materiales a mano (en tu residencia, tu almacén personal y tu carro; en otra plaza,
  el carro de la columna con la que entraste) y el impuesto en monedas con el recargo, que va al fondo de la plaza. Los tiers III a V esperan su
  Era (la nota de arriba dice cuáles abre la Era del mundo). Cada coste, en rojo si falta.
- **Abrir la forja** (`configurarForja`): los tres grupos de fuera, cada uno abierta o cerrada y su recargo de la lista (con lo que pagaría un tier
  II), Guardar solo si cambias algo, el aviso de que abrir la forja no abre la puerta y el fondo de la plaza a la vista.
- **El fondo de la plaza** paga contratos de mercenarios en la Taberna: «Pagar con» el fondo, a la tarifa en monedas, para el Rey, el Embajador o
  el Gobernador dentro de su plaza (`pagarCon: fondoPlaza`; `mercenarios.sin_fondo` traducido).
- **Desde fuera**: la ficha de una plaza en el mapa dice «Armería: ⚒️ Tienda y forja» y su rótulo en la vista 3D lleva «⚒️ Armería», también de
  las avistadas (`armeria_activa`).
- **La plaza ajena por dentro**: con lo que trae la `VISTA` de quien está dentro (sus edificios en pie, en obra y dañados, con su huella, y sus
  recintos de muralla), la vista de la ciudad la pinta como la propia; queda probado contra la proyección.
- Avisos nuevos: `heroe.objeto_comprado`, `heroe.objeto_vendido`, `heroe.objeto_forjado` y `asentamiento.forja_configurada`; rechazos `armeria.*`,
  `forja.*` y `sin_cambios` en castellano. Y el espacio duro antes de «%» en los efectos de los objetos (el cofre ya no parte «(5 %)»).
- Bancos: `/pruebas/armeria/` (`?pestana=tienda|forja|abrir`, `&cargo=tesorero`, `&grupo=aliados|neutrales|enemigos` con `&abierta=1`,
  `&era=1..5`, `&llena=1`, `&monedas=N`), `/pruebas/taberna/?ver=mercenarios&fondo=N` y `/pruebas/fichaPlaza/?armeria=1`. Pruebas en
  `pruebas/armeria.test.ts`.

## [0.206.0] — 2026-11-12 · El equipo del héroe, su mochila y su almacén de objetos, el botín y los objetos como premio · motor `457c278`

La tercera de las cuatro versiones de lo que el motor pasó al cliente el 2026-11-12. Sin cambio de contrato (0.24.0).

- **El equipo de siete huecos** (Heroe_Y_Tropa §4.5; `ui/objetosHeroe.ts`), en la pestaña nueva **Base › Equipo**: arma, casco, torso, guantes,
  pantalones, botas y montura, cada uno con su pieza y el color de su rareza. El arma define la clase y no se quita (se cambia por otra); lo demás
  se quita con «Quitársela» si hay sitio en la mochila. La pestaña Bienes se queda con la carga.
- **La mochila (72 casillas) y el almacén de objetos (144)**, por casillas: cada pieza en la suya, lo apilable junto con su cifra, las forjadas con
  ✦. Al elegir una pieza, su ficha: qué es, su tier y rareza, dónde está, su precio, sus atributos y su tabla de daño, penetración o defensa por
  tipo de golpe (una forjada, con las cifras que le salieron por su calidad), y lo que hace un consumible.
- **Las órdenes**, cada una solo donde el motor la acepta (regla de interfaz): `equiparObjeto` («Ponérsela») y `desequiparObjeto` dentro de una
  plaza, un pueblo o un campamento y sin escuadras en batalla (D2); `usarObjeto` para las medallas (con el selector de la escuadra que la recibe:
  ni prestadas ni en el nivel 10) y el cofre de monturas; `guardarObjeto` y `sacarObjeto` con su cantidad, solo dentro de tu residencia (D22).
  Un arma de otra clase avisa de las armaduras que vuelven a la mochila, y no se ofrece si no caben; una armadura que tu clase no admite lo dice.
  Con la mochila llena o una escuadra en batalla, una línea lo explica arriba. Sus rechazos, en castellano.
- **El aviso de botín** (`heroe.botin`): lo que llegó de la batalla, de los bandidos, de la diaria, del alijo, del rango de mercenario o de la
  misión, a la mochila, al almacén (si la mochila estaba llena) o perdido. Y el de `heroe.objeto_usado`: la medalla con su escuadra o el cofre con
  la montura que salió (urgente, para que no pase desapercibida).
- **El equipo de otro héroe**, en la ficha de una columna ajena: las piezas que lleva puestas, en el orden de los huecos y con su rareza.
- **Los objetos como premio**: las recompensas de misión de tipo `objeto` con su icono y su nombre, y las diarias individuales del tablón dicen
  los objetos que dan además (`BOTIN_OBJETOS.misionDiaria`: crisol y las dos medallas pequeñas).
- Bancos: `/pruebas/base/?pestana=equipo` (con `&mochila=llena` y `&batalla=1`), `/pruebas/objetos/` (el equipo ajeno y los avisos) y
  `/pruebas/misiones/` con los premios de objeto. Pruebas en `pruebas/objetosHeroe.test.ts`.

## [0.205.0] — 2026-11-12 · Las Eras IV y V, la ficha de combate de las tropas y la experiencia y la formación de cada escuadra · motor `457c278`

La segunda de las cuatro versiones de lo que el motor pasó al cliente el 2026-11-12. Sin cambio de contrato (0.24.0, como la 0.204.0).

- **Las Eras IV y V** en los dos árboles: las doce tecnologías nuevas en sus carriles (gobierno, infantería, metal, proyectiles, caballería), la
  Era V como la última, «sin plazo», y las seis condiciones de hito nuevas en castellano (escuadras vivas, héroes en la Facción, una plaza de
  nivel N, la Facción a nivel N, columnas en marcha a la vez, un edificio en una plaza de nivel N), con sus doce contadores. La nota de «esos
  edificios piden plaza a nivel N» ya no repite la plaza que pide el propio hito.
- **Lo que cambian tres tecnologías** sin abrir contenido (Tecnologia_Aedas §4.1): Disciplina de formación abre las formaciones cerradas (deja de
  ser «canon, sin efecto»), Ejército permanente da +10 % de experiencia a las escuadras, Logística de campaña sube los víveres de cada héroe ×1,5
  (de 350 a 525, y el cliente ya lo cuenta así al repostar, al pasar a víveres y en la barra de víveres). Las tecnologías de metal dicen qué
  piezas del héroe abren en la Armería (`OBJETOS.metales`).
- **Las diez tropas nuevas** (epílektoi, inmortales, falangitas, hipaspistas, peltastas de Ifícrates, agrianos, caballería tesalia, caballería
  noble persa, pródromos y compañeros) con su icono, y la población de la que salen por su campo `poblacion` (los falangitas, de los artesanos
  aunque sean del escalón 4).
- **La ficha de combate de cada tropa** (`ui/fichaCombate.ts`), en su tooltip del árbol de reclutamiento y del campamento: el tier con el nombre y
  el color de su rareza (`OBJETOS.rarezas`), la vida por soldado, el bloqueo, la cadencia, el alcance, la precisión y la munición de las de
  distancia, y una tabla de daño, penetración, defensa y alivio por tipo (perforante, cortante, contundente); las filas a cero no salen.
- **La experiencia de la escuadra** (`ui/progresionEscuadra.ts`): en Base › Tropas, cada escuadra dice su nivel con una barra hacia el siguiente
  (la curva de `MILITAR.experienciaParaSubirEscuadra`, 10 del 1 al 2 y 1.375 hasta el 10) y en qué nivel gana su próxima habilidad (4, 7 y 10);
  las prestadas, que no ganan experiencia, lo dicen.
- **La formación de la escuadra**: un selector en cada escuadra con las familias de `FORMACIONES` que permite tu Facción (la de reposo, línea,
  columna y dispersa siempre; muro de escudos, testudo, cuadro y cuña con Disciplina de formación), que manda `elegirFormacion`. Mientras la
  escuadra combate sale solo el nombre de la suya, marcada «en batalla»; una que la Facción ya no permite se ve apagada.
- Bancos: los dos árboles con las Eras IV y V en `/pruebas/arboles/` (y `?arbol=tropas`), la experiencia y la formación en `/pruebas/base/`.
  Pruebas en `pruebas/erasYEscuadras.test.ts`.

## [0.204.0] — 2026-11-12 · Para jugar la partida nueva: la clase del héroe, su nivel, el aceite de sésamo y el nivel 5 · motor `457c278`

La primera de las cuatro versiones que recogen lo que el motor pasó al cliente el 2026-11-12 (`Docs/Coordinacion/Pendientes_Cliente_Jugador.md`,
«Ya pasado»), con el reparto que aprobó Víctor. **Hace falta partida nueva (BAN63).** Contrato 0.24.0: `src/contrato/` regenerado (REVISION
457c278). Lo que falta va en 0.205.0 (Eras IV y V, tropas, experiencia de escuadra y formaciones), 0.206.0 (equipo, mochila y almacén de objetos,
botín) y 0.207.0 (Armería, tienda, forja, fondo de la plaza y la plaza ajena por dentro).

- **La clase al crear el héroe** (D21; `ui/clasesHeroe.ts`): la pantalla de elegir campamento pide además la clase, una de las cinco de
  `CLASES_HEROE`, con su armadura, sus atributos de base en puntos y con qué nace (el arma de tier I de la clase, el torso, los guantes, los
  pantalones y las botas de su armadura inicial y el caballo de tiro, como `Equipo::inicial` del motor, nombres de `OBJETOS`). Sin clase el botón
  dice «Elige tu clase» y no se nace; antes se mandaba `Spear`, que el motor ya rechaza (`heroe.clase_desconocida`, traducido). La clase del héroe
  (la de su arma) sale con su nombre en la Base y, la de otro héroe, en su ficha y en la Taberna.
- **El nivel del héroe** (`ui/progresionHeroe.ts`): la Base enseña «Hacia el nivel N» con lo que lleva sobre lo que pide y su barra, sacado de
  `experiencia_hacia_siguiente_nivel` (ahora lo que falta, en milésimas) y de la curva de `PROGRESION_HEROE` (100, 120… 680 desde el 30). Al subir
  llega un aviso con `heroe.nivel_subio` («más Liderazgo y un punto de atributo», hasta el 30). Repartir puntos ya estaba, solo con puntos sin
  gastar. El Liderazgo es el de `liderazgo_base` (nace con 14): el reclutamiento, la salida y los loadouts ya ofrecían solo lo que cabe.
- **Adiós a los perks**: fuera de la proyección, del loadout y de `guardarLoadout`, como en el contrato.
- **El aceite de sésamo** (`aceiteSesamo`, el recurso 42): su nombre, icono y color en el almacén, el mercado, las caravanas y la cola de hechos;
  la prensa de sésamo lo da a él, y `aceite` pasa a llamarse «Aceite de oliva». Se pausa como los demás bienes de la nobleza.
- **La plaza sube al nivel 5**: sin el techo provisional del 4; el coste del 5 (con vino, cerveza y los dos aceites) sale de los datos.
- **Lo pequeño del rescate (motor ebfc4354)**: el carro de acarreo de una madre sin Mercado admite 100 de escolta (antes el cliente no daba
  cupo); en Talleres, una receta que pide otro edificio (hoy el Arma de Hierro de Calidad, una Fundición de nivel 3) sale con candado y dice
  cuál le falta. Fundar ya te dejaba dentro de la plaza nueva: el motor ahora mete la columna y el cliente la sigue sin cambios.
- Datos de prueba (`pruebas/plaza/datos.json`) sacados de nuevo de `Docs/Mechanics` del motor 457c278, ahora con `Objetos_Del_Heroe`. Bancos:
  la clase en `/pruebas/eleccion/`, el nivel en `/pruebas/base/`, el nivel 5 en `/pruebas/centro/?nivel=4`, los aceites y la Fundición en
  `/pruebas/hud/?ventana=almacen&armeria=3&comida=1&tesorero=1&pausa=carne`. Pruebas en `pruebas/claseYNivel.test.ts`.

## [0.203.0] — 2026-11-11 · La aldea ganadera, la de trigo sin corrales, la Granja de un solo nivel y el nivel 2 con dos pueblos · motor `3d05872`

Lo que trae el motor 3d05872 (PR #16), que Víctor pidió adaptar «en interfaces y modelos 3d». **Hace falta partida nueva.** El contrato sigue
en 0.22.0: `src/contrato/` regenerado (REVISION 3d05872), solo comentarios.

- **La aldea ganadera** (cultivo `ganado` en `marcarAldea` y en `Pueblo.cultivo`): al marcar una aldea sale desde el nivel 1, junto al trigo, y la
  carta pasa a llamarse «Aldea ganadera» con su texto (corrales con un rebaño que da ganado, carne y leche; sin granjas; pasta en la tierra del
  trigo). Sus sitios se buscan en la capa de fertilidad del trigo (`capaDeCultivo`, `mundo/fertilidad.ts`), y no sale como casilla aparte en las
  capas del mapa. Su tarjeta de Territorio y su Resumen dentro dicen sus corrales y su rebaño, sin granjas ni fertilidad (no cambia la cría);
  «⬆ Nivel N» habla de corrales. Lo que se le puede dejar es ganado, carne y leche. Su icono, dentro y en la fila, es el corral.
- **La aldea de trigo, sin corrales**: solo granjas y trigo; ni rebaño ni ganado en su tarjeta, su carga o su texto. El ganado sale ahora de «los
  rebaños de las aldeas ganaderas» (tooltip del Almacén, árboles de tropas y de tecnologías: el hito del Corral pide «una aldea ganadera
  activa»), y el rechazo `pueblo.recurso_ajeno` lo dice así.
- **3D**: dentro de la ganadera, sus corrales (la planta del motor: un Corral de ancla, los de su nivel y el del buey) llevan su rebaño, reses y
  ovejas paciendo y un abrevadero; el corral del buey de las demás aldeas se queda vacío. En el mundo, la maqueta de la ganadera cambia los
  campos por corrales redondos de estacas con reses y ovejas.
- **La Granja de la fundación tiene un solo nivel** (80 de trigo por minuto): su ficha ya no ofrece mejora, y su tooltip dice que no sube de
  nivel. Sale de los datos (`EDIFICIO_CATALOGO`), sin regla en el cliente.
- **El nivel 2 de la plaza pide 400 pesants, una Leñera y dos pueblos activos**; la Granja a nivel 2 ya no cuenta. También sale de los datos
  (`NIVEL_ASENTAMIENTO`); la ayuda de «Marcar» lo dice con la cifra de los datos.
- **La guarnición come la carne junto al trigo**, una ración por soldado (antes, toda la carne y luego trigo): el tooltip de la carne lo dice así.
- **Protección y Liga** (lo de 0.202.0, ya en el motor): la ficha de una plaza ajena trae `protegida_hasta_ms`, también tras una conquista, y la
  Liga que manda el motor ya no cuenta la guerra; el cliente no cambia, solo sus comentarios.
- Datos de prueba (`pruebas/plaza/datos.json`) sacados de nuevo de `Docs/Mechanics` del motor 3d05872 (también traen las minas a 10). Bancos: la
  ganadera en `/pruebas/hud/?ventana=territorio&aldeas=1`, en `/pruebas/ciudad3d/?plaza=pueblos/aldea-2&cultivo=ganado` (plantas nuevas del
  motor en `pruebas/ciudad3d/pueblos/`, `aldea-N` y `ganadera-N`) y en `/pruebas/mundo3d/?cultivos`. Pruebas en `pruebas/aldeaGanadera.test.ts`;
  las de la Granja con niveles pasan al Granero.

## [0.202.0] — 2026-11-10 · Protección en la ficha, informe de combate entre jugadores, Liga solo con aliados y panel de Facción sin cuadros

Lo que pidió Víctor el 2026-11-10 con dos capturas (la ficha de Siquem y el panel lateral de la Facción). Sin cambio de contrato.

- **La protección de una plaza en su ficha del mapa** (`ui/proteccionPlaza.ts`): «🛡 Protegida · le queda 18 h» mientras dure, y el Atacar
  apagado con «Está protegida: se podrá atacar dentro de…». Manda `protegida_hasta_ms` si llega (la plaza donde estás y las de tu Facción); de
  una ajena solo llega `fundado_en_ms`, así que se cuenta el día de la fundación (`OCUPACION.proteccionMinutos`, 1440). La que da una conquista
  a una plaza ajena no se ve hasta que el motor mande su fin en esa ficha.
- **El informe de un combate entre jugadores** (`ui/informeCombate.ts`): la ventana que sale contra bandidos sale ahora también columna contra
  columna (para los dos lados), en asedios, pueblos saqueados, avanzadas y caravanas (para los atacantes) y, en un asedio resistido, para los
  residentes de la plaza. Lo que manda el motor llega plano y en milésimas: se traduce, y el `combate.encuentro` que sigue al `combate.resuelto`
  se le suma (`apiCliente.guardarEvento`) para saber contra quién fue. Sin bajas por escuadra, las tablas de escuadras no salen; en su lugar, lo
  que entra o sale del carro y los héroes heridos.
- **La Liga, solo con los aliados** (`sigilo/imperio.ts`, `ligaDe`): las alianzas y los vasallajes activos; la guerra ya no une. El motor
  (`politica::liga`) la sigue contando en la suya, la que llega en la ficha de otras Facciones.
- **El panel lateral de la Facción** (`ui/pestanaFaccion.ts`): fuera los cinco cuadros; el nivel como escudo en la esquina inferior derecha del
  blasón; miembros, prestigio y reputación en una franja con icono y cifra; el Rey y el Embajador en la misma línea.
- Banco: `/pruebas/fichaPlaza/?horas=18` (la ficha) y `?informe=gana|pierde|asedio` (la ventana). Pruebas en `pruebas/proteccionPlaza.test.ts`,
  `pruebas/combateJugadores.test.ts` y `pruebas/ladoFaccion.test.ts`.

## [0.201.0] — 2026-11-10 · La Cantera y las minas suben de nivel · contrato 0.22.0 (motor `c1ad93d`)

El aviso del motor del 2026-11-10 (PR #15): los nodos de estaño traen 300-600 y la Cantera y las minas de pueblo suben del nivel 1 al 3 con la
orden de la aldea, cada nivel atado al de la plaza madre. **Hace falta partida nueva y mundo nuevo** (la huella de las reglas cambia).

- **Contrato 0.22.0** (`src/contrato/` regenerado, REVISION c1ad93d): solo comentarios. `Pueblo.nivel_aldea` llega ahora también en un extractor
  y su mejora en marcha es una `ObraDeMapa` `mejoraAldea` con `destinoId` = el pueblo, como la de la aldea.
- **El nivel del extractor**: en el botón de la fila de Territorio, en el escudo de su tarjeta y en su nombre («Mina de estaño (nivel 2)», en el
  blasón de dentro, la barra del jugador y el mapa). La tarjeta lleva una ficha con lo que saca por su nivel («🪨 Piedra ×1», «⚙ Estaño ×2»),
  con un multiplicador y no un ritmo, como pidió Víctor para los tooltips.
- **«⬆ Nivel N» en la Cantera y las minas** (`siguienteDeExtractor`, `ui/pueblos.ts`): con su coste (180 madera y 60 piedra al 2; 360 y 120 al 3,
  de `PUEBLOS_EXTRACTORES.extractor.niveles`), solo para el Gobernador o el Maestro de Obras residente y dentro, sin mejora en marcha y con la
  plaza ya en el nivel operativo que pide el siguiente. Manda `mejorarAldea { heroeId, puebloId }`. Dentro del pueblo, «Mejorar a nivel N» en el
  Resumen, con la misma regla; el de la aldea, que antes salía a cualquier ciudadano, ahora también solo a quien tiene ese cargo en la madre.
- **La obra de la mejora** se llama por lo que sube («Mejora de la mina a nivel 3», «Mejora de la cantera a nivel 2») en Territorio, en la
  ficha del mapa, en la elección del clic y a la puerta. Como la de la aldea, no ocupa cupo.
- **Rechazos**: `pueblo.no_esta_activo`, `pueblo.mejora_en_curso` y `pueblo.nivel_maximo` hablan del pueblo y no de la aldea;
  `pueblo.nivel_insuficiente` dice que una cantera o una mina no sube por encima del nivel de su plaza.
- Banco: `/pruebas/hud/?ventana=territorio&minas=1`. Pruebas en `pruebas/extractoresPorNivel.test.ts`; `pruebas/plaza/datos.json` lleva
  `PUEBLOS_EXTRACTORES.extractor`.

## [0.200.0] — 2026-11-10 · Las cinco ideas del motor y las etiquetas del mundo bajo los paneles · contrato 0.21.0 (motor `906fb24`)

Lo que pidió Víctor el 2026-11-10 («si todo en una tanda»): las cinco ideas del motor en una sola versión, y antes, el aviso de que las
etiquetas flotantes del mundo se montaban sobre los paneles laterales. **Hace falta partida nueva** (BAN61, la del motor 906fb24).

- **Las etiquetas del mundo, debajo de los paneles.** La capa de nombres del mundo 3D (`.mundo3d-etiquetas`) no tenía contexto de apilamiento
  propio y el cartel de las plazas (`z-index: 1`) empataba con el rastreador de misiones, que va antes en el DOM: ganaba el cartel. La capa lleva
  ahora `z-index: 0` y queda entera por debajo del HUD.
- **Contrato 0.21.0** (`src/contrato/` regenerado, REVISION 906fb24): `Asentamiento.insolvencia_ascenso` (52), `reclutamiento_cerrado_a_ciudadanos`
  (53) y `consumo_pausado` (54) en la proyección; las órdenes `cerrarReclutamientoACiudadanos`, `pausarConsumo` y `comprarRumor`; textos para
  `reclutamiento.solo_reponer`, `consumo.no_se_pausa`, `rumor.sin_novedad` e `intel.sin_oro`.
- **Reclutar con tu columna en una plaza de tu Facción donde no resides** (`ui/reclutamiento.ts`). Si entraste con columna, no estás vetado y la
  plaza no lo cerró, la ficha de la tropa trae el botón Reclutar: la escuadra nueva va a tu columna, come de sus víveres y la paga la plaza. Si no
  cabe en tu Liderazgo (lo que llevas fuera del campamento y de la guarnición de visita de esa plaza), el botón sale apagado y lo dice. Encima del
  árbol, una línea dice cómo reclutas ahí; sin columna o con el reclutamiento cerrado, no hay botón y la ficha dice por qué (cerrado, solo
  repones, en tu Base).
- **«Cerrar el reclutamiento a los ciudadanos»**: un interruptor en la ventana de Reclutamiento, solo para el Gobernador y el General que residen.
- **Rumores en la taberna** (`ui/rumores.ts`): la tarjeta «Rumores» con «Vetas de estaño de la región», 80 de oro (`INTEL.rumores`), en la
  taberna de una plaza (Rey, Embajador o Gobernador; paga el almacén) y en la de un campamento (cualquiera con Facción; paga tu oro). Si tu
  Facción ya tiene exploradas todas las vetas de esa región (mapa y máscara de exploración, como el motor), no hay botón: «Tu Facción ya lo sabe».
- **Pausar consumo** (`ui/consumoPausado.ts`): en la ventana del Almacén, el Gobernador y el Tesorero (residentes y dentro) tienen un interruptor
  por bien de consumo que la plaza tiene, produce o tiene pausado (carne, pan, queso, vino, cerveza, aceite; nunca el trigo). Los demás ven solo
  lo pausado. La pausa sale también en el letrero de la Nutrición, en el tooltip del recurso y en la ventana de Facción (⏸ en la pieza y una
  nota en el Almacén de la plaza).
- **El ascenso ya no depende de la solvencia**: debajo de la tarjeta de subir de nivel, un aviso ámbar con cada recurso que no cubriría el
  mantenimiento del nivel siguiente («llega X y pediría Y por minuto»). El botón no cambia.
- Bancos: `/pruebas/hud/?ventana=almacen&tesorero=1&pausa=carne,pan` (`&sinCargo=1` sin cargo),
  `/pruebas/hud/?ventana=reclutamiento&visita=1&columna=1` (`&cerrado=1`, `&gobernador=1`), `/pruebas/centro/?insolvente=1&pausa=carne,pan`,
  `/pruebas/taberna/?ver=intel` (`&sabido=1`). Pruebas en `pruebas/cincoIdeas.test.ts`; `pruebas/plaza/datos.json` lleva `INTEL.rumores`.

## [0.199.0] — 2026-11-10 · Acciones a la puerta, parte 2: Mercenarios, Mercado y Guarnición sin entrar · motor `906fb24`

Pedido de Víctor del 2026-11-10 tras el 0.193.0. Lo que faltaba se pidió al motor (PR #14, merge 906fb24: el ámbito `CAMPAMENTO` con la columna
parada a la puerta; el Mercado, la flota y los encargos de la plaza propia desde la puerta, con `politicas_activas` y `ultima_caravana_creada_en_ms`
en la ficha propia; la guarnición de la plaza y del pueblo o la aldea propios desde la puerta). En la ficha del mundo, con tu columna a la puerta:

- **Campamento de mercenarios**: botones **Mercenarios** (el tablón, si alguien se ofrece) y **Mercado** (comprar), con los paneles de dentro.
  Salen cuando llega el `CAMPAMENTO` (`ProyeccionJugador.campamentosAbiertos`): con la columna parada a su puerta.
- **Plaza de tu Facción**:
  - **Mercado**: el Mercado interno, si resides, con solo las partes que puedes usar: Órdenes (Gobernador o Tesorero), Caravanas, y Rutas
    y Región (Gobernador, Tesorero o Maestro de Caravanas). Desde fuera no se da escolta ni se tocan las caravanas aparcadas ni se descarga
    al almacén: siguen siendo de dentro. Renombrar una caravana vale también a la puerta.
  - **Guarnición**: dejas escuadras de tu columna (a tu campamento si resides, de visita si no) y recoges las tuyas de vuelta a la columna.
- **Pueblo o aldea de tu Facción**: **Guarnición** con la columna, igual que dentro (`guarnecerPueblo` / `retirarDePueblo`).
- Los encargos de caravana ya no piden estar dentro: valen también con tu columna a la puerta.

## [0.198.2] — 2026-11-10 · Las fronteras del modo mapa abierto desde dentro de la plaza · contrato 0.20.0 (motor `b55e90f`)

Aviso de Víctor del 2026-11-10: al colocar una avanzada desde Territorio, el mapa enseñaba las zonas de plazas vecinas metidas en la tuya;
en la vista 3D salían bien. Sin cambios en el motor ni en el contrato.

- Las zonas de las plazas que solo se recuerdan se recortan contra las de las otras Facciones que se conocen (`zonasDeLoRecordado`), pero la
  plaza en la que estás dentro no va entre las avistadas: el mapa abierto desde dentro no la contaba y las zonas vecinas entraban en la tuya.
  Ahora cuentan también tus plazas con su zona real (`asentamientos` y `plazasPropias`), en el modo mapa y en el mundo 3D.
- Banco `/pruebas/fertilidad/?capa=0&zonas=1`: tu plaza y dos recordadas de otras Facciones que se le acercan. Prueba en
  `pruebas/mundo3d.test.ts`.

## [0.198.1] — 2026-11-10 · La muralla 3D ya no cruza la plaza; el blasón de la Facción en los informes de región · contrato 0.20.0 (motor `b55e90f`)

Dos avisos de Víctor del 2026-11-10 (el primero, urgente). Sin cambios en el motor ni en el contrato.

- **La muralla 3D solo une celdas vecinas**: en una empalizada con un codo de una celda de más y una celda que sobresalía junto a la puerta,
  la vista 3D tendía un muro desde el rincón hasta la puerta por encima de los edificios (en el 2D no estaba). El paseo de `anillosDe` no
  recorría ese anillo de una vez, la vista caía al orden de obra del motor, y cada celda se unía con la de antes y la de después de la lista
  aunque estuvieran a once celdas. Ahora cada celda tiende su tramo hacia sus vecinas de la rejilla (`vecinasDeMuro`: las de lado y, en
  diagonal, solo si ninguna de lado las une ya), sea cual sea el orden; los pasos de puerta y sus torres salen de esas mismas vecinas.
  Banco: `/pruebas/ciudad3d/?plaza=muestra-muralla&muralla=1&gruesa=1`; pruebas en `pruebas/murallaGruesa.test.ts`.
- **El blasón de la Facción** a la izquierda de cada plaza en lo que trae un informe de región (el sigilo completo, de la Facción o del
  directorio); el nivel pasa a la derecha. El nombre real de una plaza que solo se recuerda no llega del motor (`FichaConocida.nombre` va
  siempre vacío), así que sale su id hasta que el motor lo mande.

## [0.198.0] — 2026-11-10 · Taberna: ver lo que trae un informe de región comprado · contrato 0.20.0 (motor `b55e90f`)

Petición de Víctor del 2026-11-10: tras comprar un informe de región solo se veía «comprado» y el tiempo. Sin cambios en el motor ni en el
contrato, y sin tocar lo que ya hacía la taberna.

- **El informe es un botón**: en «Tus informes de región», el de plazas (siempre) y el de órdenes (mientras se ven) abren debajo lo que trae,
  uno a la vez; otro clic lo cierra. El de órdenes caducado sigue como texto.
- **Sus plazas, con un buscador arriba**: las plazas de esa región que ves o recuerdas, sin las de tu Facción ni las de una Facción en guerra
  con la tuya (como el motor), por nombre, con su nivel, Facción, sitio y de cuándo es la ficha. El buscador filtra por nombre o Facción, sin
  tildes, sin repintar (no pierde el foco) y lo buscado sigue tras el sondeo.
- **Las órdenes de cada plaza**: en el de órdenes, cada plaza con órdenes lleva sus ▲ ventas y ▼ compras y un clic abre sus órdenes (cantidad,
  recurso, precio por unidad y caducidad), una plaza a la vez. Solo para verlas: se toman, como antes, desde el Mercado › Región. Las que no
  tienen dicen «sin órdenes».
- Banco `/pruebas/taberna/?ver=intel` con más plazas en las dos regiones, una vista ahora, una de una Facción en guerra y una propia.
  Pruebas en `pruebas/tabernaInformes.test.ts`.

## [0.197.0] — 2026-11-10 · Territorio: los pueblos en botones, un detalle a la vez, y «Marcar» tras un «+» · contrato 0.20.0 (motor `b55e90f`)

Petición de Víctor del 2026-11-10. Sin cambios en el motor ni en el contrato.

- **Los pueblos en botones**: en «Pueblos y aldeas», cada pueblo y cada obra es un botón con su icono (el cultivo de la aldea, el edificio del
  extractor, el de la obra); el nombre sale al pasar el ratón, la aldea lleva su nivel y el borde dice cómo está (rojo, atacado; ámbar, obra
  a falta de materiales; azul, levantándose). Un clic abre su tarjeta de siempre debajo; otro botón la cambia (una sola a la vez) y otro clic
  en el mismo la cierra.
- **«Marcar un pueblo nuevo» tras un «+»**, el primero de la fila: lo abre y lo pliega. Abierto de serie si la plaza no tiene ningún pueblo ni
  obra; con el cupo lleno, el «+» no sale y se dice. Lo abierto se recuerda entre repintados y se olvida al cambiar de plaza.

## [0.196.0] — 2026-11-10 · Tooltip de edificio más corto: sin lo bloqueado, solo el nivel que toca y la producción sin cifras · contrato 0.20.0 (motor `b55e90f`)

Petición de Víctor del 2026-11-10. Sin cambios en el motor ni en el contrato.

- **Sin lo bloqueado**: las recetas y las tropas que piden una tecnología que tu Facción no tiene no salen (antes, la tecnología con ✗ o «y N
  más con tecnologías que tu Facción aún no tiene»); tampoco la mejora a un nivel que pide una, ni los edificios que lo piden si están
  bloqueados. Las frases de la fundición, la carpintería y las caballerizas ya no hablan del bronce ni de los carros de guerra.
- **«Construir»** (sin construir): solo lo del nivel 1, en «Qué da»; fuera la lista de mejoras y el «N niveles» de la cabecera.
- **«Construidos»**: «Lo que tiene», todo junto (sin separar por nivel; con varios de niveles distintos, el mejor), y solo la mejora al nivel
  siguiente, con lo que pide y lo que añade. La cabecera dice el nivel sin «de N».
- **La producción sin cifras**: cada receta dice qué hace y con qué («🍷 Vino, con 🍇 uva»), sin el «hasta N/min» ni el «N por unidad»; la de
  base, solo el recurso («🌾 Trigo»); y en la mejora, «produce más». El coste, la obra, la mano de obra y las cabidas siguen con su cifra.

## [0.195.1] — 2026-11-10 · «Entrar» en la ficha del mundo solo cuando se puede · contrato 0.20.0 (motor `b55e90f`)

Nota de Víctor del 2026-11-10 sobre el 0.193.0. Sin cambios en el motor.

- En la ficha de una plaza o de un campamento de mercenarios, el botón **Entrar** ya no sale hasta que se puede. Hace falta la columna a la
  puerta, sin formación, y una plaza que te abra (tuya, aliada o tu residencia). Con un ejército, además, solo en una de tu Facción y lo
  hace su Líder. En pueblos y avanzadas ya era así.

## [0.195.0] — 2026-11-10 · Almacén: la barra solo con lo que hay; tooltips de recurso sin cifras y tooltip en «Construidos» · contrato 0.20.0 (motor `b55e90f`)

Petición de Víctor del 2026-11-10. Sin cambios en el motor ni en el contrato.

- **«En la barra de arriba»** (ventana del Almacén): de serie solo salen los recursos con algo (1 o más) y los que ya van en la barra, para
  poder quitarlos; el botón **«Mostrar todos»** de la cabecera enseña el resto y pasa a «Solo los que hay». Dura hasta recargar.
- **Tooltip de recurso, sin cifras**: ni existencias ni entradas y salidas por minuto (eso está en la ficha del Almacén), ni la ración, ni el
  «N por unidad» de las recetas, ni ritmos en «De dónde sale», que dice solo el sitio (Horno, Las aldeas de cebada, La recaudación…). Solo
  quedan los multiplicadores (×) y el nivel de la plaza desde el que el mantenimiento pide piedra u oro. Con el almacén lleno, el aviso sigue.
- **«Tipos de población»**, no «clases»: «Lo comen todos los tipos de población», «todos los tipos de población crecen ×…»; también en el
  letrero de Nutrición de la barra.
- **«Para qué sirve» solo con lo que tu Facción puede hacer**: las recetas, los talleres, las mejoras y las tropas que piden una tecnología
  que no tiene no salen (p. ej. el lingote de cobre no dice «Armería hace arma de cobre» sin Metalurgia del cobre).
- **Tooltip en «Construidos»**: cada cuadrito lleva el tooltip con ficha (`data-tip="construido:<tipo>"`) en vez del `title` del navegador:
  cuántos hay y de qué nivel, si alguno se mejora o está dañado, qué hace, lo que da su nivel de ahora (con varios de niveles distintos, el
  mejor), la mejora siguiente con lo que pide y añade, y para qué hace falta en la plaza.
- Banco: `/pruebas/hud/?ventana=almacen&vacios=1`, una plaza con casi todo a 0.

## [0.194.0] — 2026-11-10 · Los sitios de la aldea, con la fertilidad de su cultivo · contrato 0.20.0 (motor `b55e90f`)

Petición de Víctor del 2026-11-10 («que cuando elegimos en Territorio fundar aldea con un cultivo, se muestre la fertilidad de dicho cultivo con
los cuadritos verdes»). Sin cambios en el motor ni en el contrato.

- Los cuadritos verdes de «Elegir el sitio» ya salían de la capa del cultivo elegido (desde 0.190.0); ahora hay una prueba que lo asegura de
  punta a punta (Territorio ➜ sitios de la plaza para la cebada, no para el trigo).
- **Se ven mejor**: cada mancha de cuadritos lleva un borde oscuro y un verde más vivo; sobre el pasto verde del modo mapa apenas se distinguían.
  Vale también para la vista previa al fundar una plaza.
- **La capa de fertilidad sigue a la aldea**: si está puesta al elegir el sitio, pasa al cultivo de esa aldea (lo de debajo de los cuadritos es
  la misma tierra), y su casilla queda marcada.
- **Sin la capa del cultivo en el mundo** (uno generado antes de la cebada y el sésamo), la carta de la aldea y el aviso del mapa lo dicen
  («hay que generar el mundo de nuevo») en vez de no enseñar ningún cuadrito.
- Banco: `/pruebas/fertilidad/?sitios=<cultivo>` pinta los sitios de aldea de ese cultivo en el centro del encuadre; `&capa=0`, sin la capa.
## [0.193.0] — 2026-11-10 · Acciones a la puerta: la ficha del mundo abajo a la derecha, con un botón por acción · contrato 0.20.0 (motor `b55e90f`)

Petición de Víctor del 2026-11-10. Sin cambios en el motor ni en el contrato: si algo no se puede hacer desde fuera, no sale (carro ↔ almacén
de plaza, mercado, tablón, fondo y reclutar del campamento de mercenarios, y contratar con el almacén de la plaza siguen solo dentro).

- **La ficha de la selección del mundo** (`.mapa-seleccion`) pasa abajo a la derecha y lleva debajo una fila de botones: los que actúan al
  pulsarlos (Entrar, Marchar, Llenar víveres, Atacar, Inspeccionar, Unirte a la batalla, Reponer prestadas) y los que abren una ventana a su
  izquierda con el panel de siempre (Carga, Caravanas, Mercado, Taberna, Guarnición, Obra). Esc o ✕ la cierra; al cambiar de selección se
  cierra sola (`ui/accionesPuerta.ts`).
- **Plaza**: víveres a la puerta (`repostar` con `lugarId`, solo tu Facción), Mercado, Caravanas adjuntas (sin soltar), Taberna (intel a la
  puerta para Rey, Embajador o Gobernador, como `resolver_compra`) y Carga del carro si resides y estás a la puerta; la batalla en curso.
- **Campamento de mercenarios**: víveres (`repostarEnCampamento`), Reponer prestadas (`reponerPrestamo`) si resides, Taberna y Carga.
- **Avanzadas y pueblos**: Entrar (Líder), Llenar víveres, Guarnición, Carga al almacén, Obra en curso, Atacar o la batalla.
- Bandidos y alijos con la misma fila de botones.

## [0.192.0] — 2026-11-10 · Tooltips con ficha en Construir y en el Almacén, y una capa de fertilidad por cultivo desbloqueado · contrato 0.20.0 (motor `b55e90f`)

Petición de Víctor del 2026-11-10. Sin cambios en el motor ni en el contrato.

- **Tooltip de los edificios de «Construir»**, con la pinta de los de los árboles de tecnologías y de tropas: su tamaño, si es único o cuántos
  caben por plaza, una frase con su función, el coste (en rojo lo que falta en el almacén) y la obra, lo que da (recetas con su ritmo y sus
  insumos, producción, mano de obra y de qué clase, sitio, cabida, flota, Miradas, el buey, las tropas que recluta, la política de más de la
  Sala del Consejo, el prestigio de la estatua y la Maravilla), sus mejoras nivel a nivel (lo que piden y lo que añaden) y, en la plaza,
  cuántos hay, si hace falta para subirla de nivel y qué edificios lo piden.
- **Tooltip de los recursos del Almacén** (las fichas y los botones de la barra): lo que hay, lo que entra y sale y cuándo se llena o se acaba;
  **para qué sirve** (comida de qué clase y su ración, guarnición, los talleres que lo gastan, el equipo de las tropas, el oro del reclutamiento,
  construir, mejorar, subir la plaza y el mantenimiento), **de dónde sale** (extractores, aldeas por cultivo, rebaños, talleres, recaudación por
  clase, batallas) y **qué lo multiplica** (la Cantería ×1,5 a la piedra, el molino con buey ×2, la fertilidad, el bosque, el crecimiento de la
  clase con la ración entera y las políticas, marcadas las activas en la plaza).
- El tooltip (`ui/tipFicha.ts`) es uno para todo el cliente: `data-tip="tipo:argumento"`, sigue al ratón y sale también con el teclado (las
  fichas del almacén se pueden enfocar), y se va al salir, con Esc o con un clic. Si un repintado cambia la ficha por otra igual, el tooltip
  pasa a ella con las cifras nuevas. El `title` del navegador se quita en esos botones; las cifras siguen en el `aria-label`.
- **Capas del mapa: una casilla de fertilidad por cultivo**, solo de los cultivos que tu Facción ya desbloqueó (el trigo siempre; la vid y la
  cebada con una plaza de nivel 3; el olivo y el sésamo con una de nivel 4). Se pinta una a la vez: marcar otra quita la de antes. Sustituye a la
  casilla única con el cultivo elegido en la leyenda (0.190.0). Las casillas se rehacen al abrir la lista.
- Bancos: `/pruebas/fertilidad/?nivel=N` (el mayor nivel de la Facción: qué cultivos salen). Pruebas nuevas en `pruebas/tipsPlaza.test.ts`.

## [0.191.0] — 2026-11-09 · Cebada, sésamo y una receta por bodega y prensa, parte 2: el 3D · contrato 0.20.0 (motor `b55e90f`)

- **Cebadales y campos de sésamo**: en una aldea de cebada o de sésamo (`Pueblo.cultivo`), cada granja de la vista 3D es un cebadal (la cebada
  en pie en surcos, de verde que amarillea, la parte segada con las gavillas y una hacina, y la choza del campo) o un campo de sésamo
  (hileras de matas altas con su flor, los haces de pie a secar y la estera con la semilla), con la cerca de su estilo y sin salir de su
  parcela. En la planta de minimapa y al pasar el ratón se llaman «Cebadal» y «Campo de sésamo».
- **La bodega y la prensa pintan su receta** (`Edificio.receta`): la bodega de la cerveza cambia el lagar y la parra por la era de la malta,
  el caldero de cocer al fuego y los sacos de cebada, y sus tinajas van abiertas, con la cerveza y la espuma; la del vino sigue como estaba.
  La prensa del sésamo lleva los capachos y los cestos de la semilla clara, la muela de mano y un saco.
- **Se rehace al cambiar**: el edificio se vuelve a montar al elegir otra receta. Arregla de paso lo mismo con el buey del molino, que no se
  veía hasta salir y volver a entrar (0.189.0).
- **Las maquetas del mundo**: las aldeas de cebada llevan campos pálidos con surcos verdes y una hacina; las de sésamo, tierra con hileras de
  matas salpicadas de flor.
- Bancos: la muestra de los talleres de la comida (`/pruebas/ciudad3d/?plaza=muestra-comida`) añade la bodega de la cerveza y la prensa del
  sésamo; el mando «Cultivo», la cebada y el sésamo; el del mundo 3D, `?cultivos` (una aldea de cada cultivo).

## [0.190.0] — 2026-11-09 · Cebada, sésamo y una receta por bodega y prensa, parte 1: la interfaz · contrato 0.20.0 (motor `b55e90f`)

- **Contrato regenerado** desde el motor `b55e90f`: la orden `elegirReceta` (187), `Edificio.receta` (19) y `Edificio.recetaParada` (20), y las
  capas `fertilidadCebada` (23) y `fertilidadSesamo` (24) del artefacto de mundo. Pide mundo y partida nuevos.
- **Tres recursos nuevos**: cebada 🍃, cerveza 🍺 y sésamo 🌼, con su nombre, su icono y su color, en el orden del almacén junto a la uva y la
  aceituna. `RECURSOS_POR_INDICE` (paletas.ts) lee el índice de recurso de un hecho, como el motor.
- **Aldeas de cebada y de sésamo**: se ofrecen al marcar una aldea, junto al trigo, la vid y el olivo, con su tierra (la cebada en la húmeda alta,
  el sésamo en la húmeda baja) y sin corrales. Su tarjeta, su nombre y lo que guardan, como las demás.
- **El cultivo se desbloquea por la Facción**: la vid y la cebada en cuanto una plaza de la Facción ha alcanzado el nivel 3, el olivo y el sésamo
  con el 4, sea cual sea el nivel de la madre (`nivelAlcanzadoEnLaFaccion`, el nivel alcanzado y no el operativo, de las plazas que la Facción
  tiene ahora). Los cinco caben en una fila.
- **La capa de fertilidad, por cultivo**: en el botón de capas, bajo «Fertilidad del suelo», se elige de qué cultivo es (trigo, vid, olivo,
  cebada o sésamo), en el modo mapa y en el mundo 3D. Se recuerda.
- **La receta de la bodega y la prensa** en su ficha: la que trabaja («Vino, con 2 de uva por unidad»), si está parada porque la plaza bajó de
  nivel, y para el Gobernador y el Maestro de Obras los botones de las recetas a las que se puede pasar («Hacer cerveza»). Solo salen las que
  el motor aceptaría: la bodega, una bebida en los niveles 3 y 4 y las dos en el 5; la prensa, siempre una fuente. Si no cabe ninguna, se dice
  por qué. Al pasar el ratón, el edificio dice lo que hace.
- **«Talleres» y la producción de la ficha** cuentan solo la receta activa de cada bodega y prensa, y nada de las paradas.
- **Tres bodegas y tres prensas por plaza**: con tres (contando la cola y las obras), «Construir» ya no ofrece la cuarta.
- **La cerveza en la nutrición**: la nobleza come vino, cerveza y aceite.
- **Avisos y rechazos nuevos**: la receta elegida (`construccion.receta_elegida`), `obra.tope_por_plaza`, `receta.no_se_elige`,
  `receta.desconocida`, `receta.tope_por_plaza` y `edificio.desconocido`; `pueblo.cultivo_bloqueado` habla ya de la Facción.
- Bancos:
  - el HUD (`/pruebas/hud/`): `&bodegas=uva,cebada`, `&prensas=…`, `&parada=N`, `&nivelActual=N`, `?ficha=bodega|bodega2|prensa`, `&grupo=<tipo>` para
    «Construir», y en Territorio `&aldeas=humedas` y `&madre=1` (la madre en el nivel 1 con otra plaza de la Facción en el 4);
  - nuevo `/pruebas/fertilidad/?cultivo=…`: el modo mapa con el mundo del motor y la capa de ese cultivo.

## [0.189.0] — 2026-11-09 · La tanda 69, parte 5: el 3D · sin cambio de contrato (motor `d0326fd`)

- **Los seis edificios nuevos en la plaza 3D**, cada uno en su huella (la del trazado del motor) y en los cinco estilos.
  - El molino tiene la muela de sangre en el patio; con su buey (`Edificio.buey`), el buey va uncido a la vara.
  - El horno tiene dos hornos de cúpula con la brasa, la leña y los panes.
  - La quesera tiene el caldero al fuego, la leche y el estante con los quesos.
  - La bodega tiene el lagar con el mosto bajo una parra y las tinajas del vino.
  - La prensa es de viga, con los capachos de aceituna, la piedra colgada y el aceite.
  - La estatua es una figura con lanza y escudo sobre un pedestal, de piedra hasta el estilo 3 y de bronce desde el 4, con dos braseros.
  - Antes, los seis salían como un bloque cualquiera.
- **Viñas y olivares**: en una aldea de vid o de olivo (`Pueblo.cultivo`), sus granjas son viñas en espaldera u olivares en tresbolillo.
  - Pasa en la vista 3D de dentro, en la planta de minimapa y en el nombre al pasar el ratón («Viña», «Olivar»).
  - En las maquetas del mundo, los campos de la aldea son hileras de cepas o olivos en vez de trigo.
- **La puerta de la muralla resalta del muro**, en los tres niveles (nota de Víctor del 2026-11-08). El trazado no cambia.
  - En todos: hojas entreabiertas, pendones rojos en sus torres y fuego a los lados.
  - En la empalizada: el bucráneo y el puente sobre el foso.
  - En el nivel 2: el umbral enlosado, el marco enlucido y el dintel rojo.
  - En el nivel 3: las jambas y el dintel de piedra clara, y el relieve de los leones con la columna roja.
  - En el mundo, las torres de la puerta de una plaza amurallada llevan un dintel y una bandera cada una.
- Banco de la plaza 3D:
  - muestras «Talleres de la comida y estatua» y «Muralla con puertas rectas» (puertas de la `LAYOUT_VERSION` 7);
  - el mando «Cultivo» para las aldeas;
  - la dirección pone los mandos (`?plaza=…&estilo=…&muralla=…&cultivo=…`), para capturar en la nube sin la ciudad grande.

## [0.188.0] — 2026-11-08 · La tanda 69, parte 4: la taberna regional · sin cambio de contrato (motor `d0326fd`)

- **Informe de la región en la taberna** de una plaza propia, para el Rey, el Embajador o el Gobernador dentro: «Sus plazas» (las fichas de
  las plazas de la región que no son tuyas ni de un enemigo) y «Sus órdenes de mercado» (las ves `INTEL.region.caducidadMinutos`), a
  🪙 60 del almacén de la plaza cada uno (`comprarInformeRegion`). La región sale de la capa `region` del mundo con su nombre. Mientras dura el
  enfriamiento, «Otra vez en …»; con el de órdenes vigente, «A la vista … más».
- **Tus informes de región** en la columna de lo comprado: de qué región y tipo, si aún se ve y cuándo se puede repetir (`Faccion.informesRegion`).
- **Mercado › Región**, solo con un informe de órdenes vigente: las órdenes activas de las plazas ajenas de esas regiones, por plaza y de la
  más cercana a la más lejana, y «Comprarle» / «Venderle» con la cantidad (`tomarOrdenADistancia`), con los cargos de los encargos y una
  caravana libre (la cantidad se topa con lo que cabe y, para venderle, con lo que hay en el almacén).
- **Taberna › Mercenarios de la región**: el tablón de los campamentos de la región (`Asentamiento.mercenariosRegion`), con la distancia y el
  📍 de cada campamento, y contratar desde la plaza pagando con el almacén de la plaza (los tres cargos) o con monedas.
- Banco nuevo `/pruebas/taberna/` (`?ver=intel|mercenarios|mercado`, `&monedas=N`, `&sinCargo=1`).

## [0.187.0] — 2026-11-08 · La tanda 69, parte 3: pagar con monedas · sin cambio de contrato (motor `d0326fd`)

- **Pagar un contrato con monedas** en el tablón del campamento: «Pagar con» ofrece, al final, «Tus monedas» si tienes alguna y estás en el
  campamento (dentro, aunque no residas ni lleves columna, o con tu columna a la puerta). Con ellas, las tarifas se ven y se cobran en monedas
  (`TarifaMercenario.monedas`, 100 por cada oro), «Te faltan» cuenta monedas y `contratarMercenario` lleva `pagarCon: "monedas"`.
- **Prorrogar con monedas** en Facción › Mercenarios: si tienes monedas, junto al plazo sale «🪙 Con oro / 💰 Con monedas»
  (`prorrogarContrato` con `pagarCon`). Sin monedas, como antes.
- **Los hechos dicen lo pagado**: «entra a sueldo de tu Facción por 11.200 monedas» o «por 112 de oro»; la prórroga, igual.
- Banco de mercenarios: `?monedas=N`.

## [0.186.0] — 2026-11-08 · La tanda 69, parte 2: el cultivo de las aldeas · sin cambio de contrato (motor `d0326fd`)

- **Al marcar una aldea se elige su cultivo**: trigo siempre; vid desde el nivel 3 de la plaza y olivo desde el 4 (`PUEBLOS_EXTRACTORES.aldea.cultivos`).
  Con solo el trigo posible no hay nada que elegir. La carta dice lo que da cada uno (trigo con rebaño; uva para la bodega; aceituna para la
  prensa) y `marcarAldea` lleva el `cultivo`.
- **Los sitios de la aldea con la tierra de su cultivo**: la carta y el mapa al elegir el sitio miran la capa de fertilidad de la vid o del
  olivo (`fertilidadVid`, `fertilidadOliva`) en vez de la del trigo.
- **Aldeas de trigo, de viñas y de olivos**: su nombre, su icono y lo que guardan. Las de vid y olivo no tienen corrales (ni en la tarjeta, ni
  al subir de nivel, ni en su trazado por dentro, donde sus granjas son viñas u olivares).
- **Lo que se le puede dejar a una aldea** es lo que produce: lo de su cultivo y, en la de trigo, ganado, carne y leche (antes pedía
  «ganado», que el motor no conoce).

## [0.185.0] — 2026-11-08 · La tanda 69, parte 1: prestigio, alianzas y el buey del molino · sin cambio de contrato (motor `d0326fd`)

- **El prestigio en la ventana de la Facción**, bajo la experiencia: el total, las alianzas activas de las que caben a la vez, las estatuas que
  caben en la capital, la Maravilla si ya se alcanza y lo próximo que abre («A 400: una alianza más»). La ⓘ explica cómo sube y qué da, con
  las cifras de `PRESTIGIO`. Las Facciones conocidas enseñan también su prestigio.
- **El tope de alianzas en Diplomacia**: «Alianza» solo sale en el constructor de la propuesta si a las dos Facciones les cabe otra; una
  alianza recibida con el tope lleno solo se puede rechazar, y la fila dice de quién es el tope.
- **El buey del molino** en la ficha del molino: con el Gobernador o el Maestro de Obras, «Comprar el buey» con su precio (12 de oro del
  almacén de la plaza, `ANIMAL_CATALOGO.buey`), también con la obra en marcha (`asignarBuey`). Con buey, la ficha lo dice y en «Talleres» la
  harina sale a su ritmo doble.
- **Avisos nuevos**: el buey comprado y el prestigio ganado (uno por motivo, con su contador; el que cruza un umbral dice lo que abre: una
  alianza más, otra estatua o la Maravilla).
- **Nutrición**: el letrero cuenta que cada clase come primero lo suyo (carne, pan, queso, vino y aceite) y que el trigo pone lo que falte.

## [0.184.0] — 2026-11-08 · La tanda 69, parte 0: la base para la partida nueva · contrato 0.19.0 (motor `d0326fd`)

Aviso del motor (motor/aviso-tanda-69-2026-11-08.md). Lo que hace falta para jugar la partida nueva sin textos rotos; lo demás llega en
las tandas siguientes.
- **Contrato 0.19.0 regenerado**: monedas del héroe, prestigio y tope de alianzas de la Facción, informes de región, buey del molino,
  cultivo de la aldea, tablón de mercenarios de la región, tarifas en oro y en monedas, y las capas del mundo `region`, `fertilidadVid` y
  `fertilidadOliva` con los nombres de las regiones. Las órdenes nuevas (`asignarBuey`, `comprarInformeRegion`, `tomarOrdenADistancia`)
  ya pasan por el traductor.
- **La comida**: harina, pan, carne, leche, queso, uva, vino, aceituna y aceite tienen nombre, icono y color en el almacén. En «Construir»
  hay una pestaña **Comida** con el molino y el horno desde el nivel 1, la quesera desde el 2, la bodega desde el 3 y la prensa desde el 4,
  cada uno con su icono.
- **La estatua y la Maravilla, por prestigio**: la Maravilla sale con 2000 de prestigio de la Facción; la estatua, solo en la capital y
  tantas como umbrales de prestigio alcance (200, 500…), contando las que están en obra.
- **Las monedas del héroe** (antes `monedasHeroe`) en la Base personal.
- **Los bandidos ya no dan oro**: el informe de combate, el aviso y la ficha del campamento cuentan el botín en madera, piedra y trigo al
  carro y en monedas para cada héroe. «Sin botín» explica por qué.
- **La refundación ya no pide oro**: 64 de madera, 8 de piedra y 40 de trigo.
- **Las caravanas no llevan oro**: el encargo lo explica (lo que compra o vende y los peajes van contra el oro de la capital).
- **Rechazos nuevos con su texto**: sin monedas, prestigio insuficiente, solo en la capital, buey del molino, cultivo bloqueado, tope de
  alianzas, informes de la taberna y mercenarios de otra región.

## [0.183.0] — 2026-11-08 · La tanda de seguridad del motor · sin cambio de contrato (motor `ef5db11`)

Aviso del motor (motor/aviso-seguridad-admin-y-origenes-2026-11-08.md):
- **Cerrar sesión anula el token** en el servidor (`DELETE /v1/sesiones/actual`), sin esperar respuesta. Una sesión caducada no lo llama.
- **Servidor ocupado** (`503 ocupado` al entrar o registrarse): se reintenta solo a los 2 y 4 s; si sigue, «El servidor está ocupado: vuelve a
  intentarlo en unos segundos».
- **Nombres de Facción y de loadout**: 32 caracteres como mucho (crear Facción, fusión y propuesta de Facción nueva, loadout), con los textos
  de los rechazos nuevos (`faccion.nombre_largo`, `faccion.nombre_control`, `loadout.nombre_largo`, `loadout.nombre_control`).
- **CORS cerrado**: en desarrollo no cambia nada. Si el servidor no contesta, el aviso recuerda que un cliente abierto por un nombre de dominio
  o un túnel necesita ese nombre en `BRONZEAGE_ORIGENES`.

## [0.182.0] — 2026-11-08 · De quién es la escolta de una caravana · contrato 0.18.0 (motor `3827e6b`)

Víctor (2026-11-07): la escolta de otro héroe salía como «Escuadra · De otro héroe».
- Contrato regenerado: `Caravana.escolta` (27), la escolta escuadra a escuadra con tropa, soldados y héroe, en el orden de `escoltaIds`.
- En la ventana de Caravanas, cada hueco de escolta ajena enseña su tropa, sus hombres y el nombre de su héroe, como la guarnición de la
  plaza. En la escolta en lista (la del carro de acarreo del pueblo) salen bajo «De otros héroes». Sin el dato, como antes.

## [0.181.0] — 2026-11-07 · Reclutamiento: solo lo que se puede reclutar · sin cambio de contrato (motor `0e283fb`)

Víctor (2026-11-07): «ocultar aquellas tropas de las cuales no se puedan reclutar, en todas las interfaces de reclutamiento».
- El árbol de Reclutamiento de la plaza y el de Tropa del campamento de mercenarios enseñan solo las tropas listas para reclutar (o pedir
  prestadas) y las que ya tienes. Las que piden tecnología, edificio o nivel, o una Era que aún no empieza, no salen; tampoco los carriles
  sin ninguna tropa que reclutar (el edificio que no hay) ni las Eras vacías. Sin nada que reclutar, una línea lo dice.

## [0.180.0] — 2026-11-07 · Salir de una plaza de tu Facción: cambiar entre el carro y su almacén · sin cambio de contrato (motor `0e283fb`)

Víctor (2026-11-07): siendo Rey, en una plaza de su Facción, la ventana de salida no dejaba pasar recursos entre su carro y la plaza.
- Fallaba porque la VISTA no manda lo que cabe en el carro de la columna (`capacidadCarga` llegaba siempre vacío) y 0.178.0 lo exigía. Ahora se
  calcula como el motor: un carro por héroe (`LOGISTICA.capacidadCarroPorJugador`, 500), sin contar las caravanas adjuntas (`capacidadDeCarga`).
  También arregla la barra del carro de tu columna en «Lo que llevas» y en la ventana del Almacén.
- En una plaza de tu Facción en la que no resides, la ventana de salida enseña a la derecha el carro de tu columna y el almacén de la plaza, con
  «Al carro» y «A la plaza» al momento (`cargarDePlaza` / `dejarEnPlaza`), como la ventana del Almacén. Sustituye a la carga al salir de 0.178.0.
- Mover entre el carro y la plaza ya no pide ser el Líder de la columna (el motor no lo pide); sacar sigue cerrado si el Gobernador lo cierra.

## [0.179.0] — 2026-11-07 · Avanzadas desde dentro, muralla y Mercado desde fuera · contrato 0.17.0 (motor `0e283fb`)

Lo que el motor ya acepta (aviso del 2026-11-07, pedido por Víctor):
- **Avanzadas desde dentro**: dentro de la avanzada, con la columna con la que entraste, se deja y se retira guarnición, se deja lo del carro
  en su almacén y se llenan los víveres; el Gobernador de la madre elige la tropa de serie también desde dentro de la avanzada. A la puerta,
  como antes.
- **Muralla desde fuera** (`tieneMuralla`): la maqueta del mundo dibuja la muralla solo si la plaza la tiene (una empezada cuenta). Sin ella,
  la de nivel 3 o más no lleva muro y sus casas llegan al borde; el caserío o el poblado con muralla llevan una empalizada. La plaza
  recordada, sin saberlo, sigue con la de su nivel.
- **Mercado desde fuera** (`mercadoActivo`): la ficha de fuera ya no trae edificios; la orden de Mercado a una plaza ajena mira ese dato.
- La ficha de una plaza avistada en el mundo dice **Muralla** y **Mercado** (Sí / No): lo único que se sabe de dentro desde fuera.

## [0.178.0] — 2026-11-07 · Plazas plegadas, cargar al salir de una plaza de tu Facción y la interfaz del mundo · sin cambio de contrato (motor `8feafd4`)

Víctor (2026-11-07), «unos pequeños cambios del cliente»:
- **Facción → Plazas**: todas plegadas al abrir; sin el botón «Detalle»: la fila de la plaza se pulsa (o Intro) para desplegarla o plegarla.
- **Salir al mundo desde una plaza de tu Facción en la que no resides**: si puedes sacar de su almacén (el Gobernador no lo cerró a los
  ciudadanos, o eres él) y eres el Líder de tu columna, la ventana deja elegir carga del almacén, hasta lo que cabe en el carro de la columna.
  Al salir, cada recurso pasa antes al carro (`cargarDePlaza`) y luego `salirDeAsentamiento`; si uno falla, no se sale y se dice por qué.
- **Interfaz del mundo**: sin el riel de la izquierda ni los botones de zoom (la rueda del ratón sigue). El riel va en fila, centrado encima
  de la barra de víveres; su panel se abre arriba a la izquierda y el botón de capas pasa abajo a la izquierda. El modo mapa (2D) no cambia.

## [0.177.0] — 2026-11-07 · Fuera el colisionador de las maquetas · sin cambio de contrato (motor `8feafd4`)

Víctor (2026-11-07): «vamos a quitar el collider, al parecer evita que se pueda entrar a la plaza por la distancia del tamaño de la maqueta».
- Se quita lo sólido de 0.175.0: la marcha a una plaza, un pueblo, una aldea o una avanzada vuelve a ir a su centro, y columnas, caravanas y
  Aedas se pintan donde los pone el servidor. Se quedan el aro a la medida de la maqueta, la zona de clic y el claro (`huellas.ts`).

## [0.176.0] — 2026-11-07 · Las maquetas, al 0,8 · sin cambio de contrato (motor `8feafd4`)

Víctor (2026-11-07): «vamos a dejar las maquetas en general a un 0,8x de su tamaño actual».
- `MUNDO3D.maqueta` pasa de 1 a 0,8: plazas, pueblos, aldeas, avanzadas, obras, campamentos de mercenarios y de bandidos y alijos, al 0,8 de
  lo que eran en 0.175.0, en planta y en alto. Con ellas encogen su aro, su zona de clic, su claro y lo sólido. Las rocas de los nodos, las
  figuras de las columnas y la marca de batalla no cambian.

## [0.175.0] — 2026-11-07 · Maquetas más compactas, aro a su medida y lo sólido en el mapa · sin cambio de contrato (motor `8feafd4`)

Víctor (2026-11-07): «las maquetas de plazas más compactas y más grandes», «el círculo alrededor de la maqueta es demasiado grande», «los
nodos a la mitad», «aldeas, pueblos y avanzadas más grandes y las plazas más altas, no más grandes» y «que tengan como un collider: lo que se
mueve no puede atravesarlos, al darle clic se queda al borde; solo de cliente».
- **Plazas**: casas más grandes en solares justos y calles estrechas, llenando de la plaza hacia fuera; el caserío y el poblado, más
  recogidos; la ciudad de nivel 5 ya tiene casas entre la ciudadela y la muralla. Todo ×1,7 de alto sin ocupar más suelo. En una plaza
  grande lo de dentro crece con ella en vez de sumar casas sin fin.
- **Pueblos, aldeas y avanzadas**, ×1,6. **Rocas de los nodos** de piedra y metales, a la mitad.
- **Lo que ocupa cada maqueta** (`mundo3d/huellas.ts`), de un solo sitio: el aro de lo seleccionado (antes hasta el doble de grande), la zona
  de clic y el claro sin árboles.
- **Lo sólido, solo en el cliente**: una marcha a una plaza, un pueblo, una aldea o una avanzada, o a un punto de dentro, se queda en su borde
  por el lado de la columna. Lo que el servidor pone dentro (columnas, caravanas, Aedas) se pinta rodeando por el borde, con su ruta, su
  cartel y la cámara. El servidor no cambia: sigue andando su línea.

## [0.174.0] — 2026-11-07 · Se entra en las avanzadas · sin cambio de contrato (motor `8feafd4`)

Víctor (2026-11-07): «a las atalayas y avanzadas en general se debería poder entrar así como se puede en los campamentos, plaza, pueblos y aldeas».
- **Entrar**: en la ficha del mapa de una avanzada operativa de tu Facción (o de una aliada o en vasallaje), con tu columna a su puerta, el botón
  «Entrar» (`entrarEnAvanzada`; con ejército, solo el Líder). Se entra con todo, como en un pueblo, y se sale por la ventana común «Salir al
  mundo» (`salirDeAvanzada`).
- **Por dentro** (`ui/avanzadas.ts`, pantalla `avanzada` en main.ts): el esqueleto de la plaza con la avanzada en 3D detrás
  (`ciudad3d/avanzada.ts`: el recinto y lo de dentro salen de su etapa), el blasón con su icono, su almacén abajo (fuerte y ciudadela), el
  minimapa y el riel: **Resumen** (de qué plaza, en ruinas o atacada, cupo y almacén), **Guarnición** (la de serie por escalón, mermada o no, y
  la tuya con tu cupo), **Almacén** (cada recurso frente a su tope) y **Tropa de serie**. Modelos nuevos: la torre de vigía y la torre del
  homenaje (`modelos.ts`).
- **A la puerta, desde la ficha del mapa** (lo que el motor ya acepta): dejar y retirar escuadras de tu guarnición (quien reside en la madre,
  hasta su cupo), dejar lo del carro en su almacén y llenar los víveres de su trigo (`guarnecerAvanzada`, `retirarDeAvanzada`,
  `depositarEnAvanzada`, `repostar`).
- **Desde dentro**, esas mismas órdenes y elegir la tropa esperan al motor (pedido el 2026-11-07); el cliente las tiene listas detrás de
  `ORDENES_DESDE_DENTRO` y hasta entonces dentro solo se mira.
- **Territorio** de la madre: cada avanzada con su guarnición y su almacén; «⬆» a la etapa siguiente, «🔧 Reparar», «✕ Destruir» y cancelar su
  obra (Gobernador o Maestro de Obras) y la tropa de serie de cada escalón (Gobernador).
- Proyección: la avanzada propia trae almacén, guarnición, tropa elegida e invulnerabilidad; una escuadra en la guarnición de una avanzada ya no
  sale como «en el campamento».
- Banco: `pruebas/avanzadas/` (`?etapa=1|2|3`, `&ruinas=1`, `&parte=resumen|guarnicion|almacen|tropa`, `&gobernador=1`, `&ficha=1`, `&territorio=1`).

## [0.173.0] — 2026-11-07 · Las maquetas de plaza, en manzanas alrededor de su plaza · sin cambio de contrato (motor `8feafd4`)

Víctor (2026-11-07), con la plaza de nivel 2 del mundo 3D: «es un espiral sin sentido, dale más forma de plaza y que no se monten».
- Las casas de la maqueta (`mundo3d/maquetas.ts`, `casas`) van ahora en solares de una cuadrícula girada por plaza, con dos calles que se
  cruzan en el centro y la plaza libre en medio; cada casa en su solar, así que no se montan. Se llenan antes los solares cerca de la plaza.
  El azar se mezcla mejor (`azar`): con el de antes, los índices seguidos daban espirales.
- Nivel 1: la casa del jefe a un lado de la plaza, el pozo en medio y el corral aparte. Nivel 2: la casa grande con su patio a un lado, el
  granero y el pozo enfrente. Del 3 al 5, las casas dejan libres el palacio, el templo y la ciudadela.
- Banco: `pruebas/maquetas/` (desde arriba, sin WebGL; `?rc=` el radio). Prueba: ninguna casa se monta (`pruebas/maquetas.test.ts`).

## [0.172.0] — 2026-11-07 · «Tu carga» en el Almacén de la plaza · sin cambio de contrato (motor `8feafd4`)

Víctor (2026-11-07) no encontraba cómo pasar del carro o del almacén personal al almacén de la plaza: se perdió en 0.161.0, cuando la Base
personal se quedó con el carro sin la plaza (`htmlCarro(..., conPlaza = false)`) y dentro de la plaza no quedó otro sitio.
- La ventana del **Almacén** de la plaza (clic en la placa del Almacén) tiene ahora dos subpestañas: «Almacén», lo de antes, y **«Tu carga»**:
  a la izquierda tu carro y tu almacén personal, a la derecha el almacén de la plaza, con «A la plaza» y «Al carro» en cada recurso
  (`dejarEnPlaza`, `cargarDePlaza`) y el cierre del almacén para el Gobernador.
- **Del almacén personal a la plaza**, «A la plaza» en cada recurso: el motor no tiene orden directa, así que el cliente pasa por el carro
  (`sacarDelAlmacenPersonal` y `dejarEnPlaza`), hasta lo que quepa en él.
- Banco: `pruebas/hud/?ventana=almacen&carga=1`.

## [0.171.0] — 2026-11-07 · La Población se entiende sin leer · sin cambio de contrato (motor `8feafd4`)

Petición de Víctor (2026-11-07): en la placa de Población no se veía que hacían falta Viviendas para que llegue gente y poder subir.
- **Barritas con marcas** (`hudPlaza.ts`, `barraPob`): en pesants y artesanos, una raya clara donde se llena el sitio de las Viviendas (la
  nobleza, el del Palacio) y un rombo dorado con lo que pide el nivel siguiente; si la raya queda antes que el rombo, el tramo entre los dos
  va rayado en rojo. La escala es la mayor de las tres cifras.
- **👥 contra lo que cabe ahora**: la raya es el menor del sitio total y el techo del nivel; de ahí al techo, rayado oscuro.
- **Vivienda con «+»** latiendo junto a la cifra de una clase sin sitio; con cargo de Gobernador o Maestro de Obras se pulsa y abre
  Construcción en la pestaña Ciudad. Construcción lleva entonces el «!» en el riel, y su pestaña y la casilla de la Vivienda también.
- **Flecha** junto a cada clase: ▲ si llegó gente hace menos de 5 min, ▼ si se fue, y dos barras grises (pausa) si está parada por falta de
  sitio. El motor no manda el ritmo: se compara de una proyección a otra (`flechaPob`).
- Banco: `pruebas/hud/?pob=llena|crece|baja` (`&construir=1`, el cajón con la Vivienda marcada).

## [0.170.0] — 2026-11-07 · Los Aedas, en una ventana del riel de la plaza · sin cambio de contrato (motor `8feafd4`)

Petición de Víctor (2026-11-07): «los Aedas son de plaza, no de Facción».
- **Ventana «Aedas»** en el riel de la plaza (icono de la lira, `ICONO_RIEL.aedas`), que solo sale en una plaza de tu Facción con un Aeda
  dentro, itinerante parado o residente (`ui/ventanaAedas.ts`). Itinerante: quién es, cuánto se queda y lo que os vende con su precio en
  oro; «Comprar» solo para el Rey o el Gobernador. Residentes: lo que dan a la plaza, su épica en curso con barra de avance, capítulo, hechos
  y enfriamiento, y «Abandonar» (con confirmación); sin épica, cada épica posible con «Que la cante». Las épicas, para el Rey, el Gobernador
  o el Sacerdote.
- **Facción → Tecnología** pierde las secciones de Aedas residentes e itinerantes y los botones de comprar y de épica de la ficha de la
  carta: queda el árbol (que sigue marcando lo revelado por un Aeda y su precio) y los logros del mundo.
- Banco: `pruebas/hud/?ventana=aedas` (`&sinCargo=1`, `&solo=itinerante|residente`).

## [0.169.0] — 2026-11-07 · Los Aedas en el mundo, sus avisos y la Crónica · sin cambio de contrato (motor `8feafd4`)

Petición de Víctor (2026-11-07), tras revisar qué usaba el cliente de los Aedas (solo el panel de Tecnología):
- **En el mapa.** Los Aedas itinerantes que se ven (`aedasAvistados`, que la VISTA manda como una columna ajena) andan su plan como las
  columnas ajenas (`enMarcha`, `moverAlInstante`). En el mundo 3D, el que va de camino es una figura a pie (manto claro con banda ocre, bastón
  y lira) con su burro (`figurasDeAeda`) y su cartel «📜 nombre»; el parado en una plaza no anda por ella: el cartel de la plaza dice
  «· 📜 Aeda». En el modo mapa, una lira (`dibujarAedasEnMapa`). El motor no los nombra (`aeda-N`): el cliente les da un nombre fijo por su N
  (`mundo/aedas.ts`).
- **Ficha del Aeda** (clic en él o en la plaza donde está parado): dónde está, cuánto se queda y qué hace; parado en una plaza de tu Facción,
  lo que os vende, con «Comprar» solo si eres el Rey o el Gobernador y estás dentro (`ui/aedas.ts`, `FICHA_AEDA`).
- **Avisos** en una categoría nueva, «Aedas y tecnología»: lo que un Aeda revela, la compra, los residentes que llegan o se van y las épicas
  (empieza, capítulo, cumplida, abandonada y por qué). Lo que da una tecnología o quita una épica por conquista sale arriba.
- **Crónica del mundo**, botón nuevo en la barra: la crónica guardada del motor (`PedirCronica`, por páginas, «Más antiguas») y lo nuevo en
  vivo; la frase la compone el cliente (`ui/cronica.ts`), con lo de tu Facción marcado.
- **Tecnología**: los itinerantes con su nombre, y qué da un residente (felicidad, nobleza, cupo por nivel, cada cuánto llega, el título
  «Mecenas de los Aedas»), con las cifras del balance.
Banco nuevo `pruebas/aedas/` (ficha, avisos, crónica y lira; `?ficha=camino`) y un Aeda de mentira en el banco del mundo 3D.

## [0.168.0] — 2026-11-07 · Umbrales de logro por plaza viva y la Aleación del bronce con dos barras · contrato regenerado desde `BronzeAge@8feafd47` (contrato 0.16.0)

El motor (main 8feafd4, núcleo 0.25.0) hace que cuatro logros escalen con las plazas vivas del mundo (N): Escudos ligeros 20×N campamentos de
bandidos, Metalurgia del cobre 1.000×N cobre, Cría de caballos 5×N animales comprados y Aleación del bronce 2.000×N cobre y 1.000×N estaño a la
vez. El catálogo trae `porPlaza` (y `ademas` para la segunda parte) y `EstadoTecnologia` trae `plazas` y `logros_pendientes`. La barra de la
carta y la del tooltip pintan la «y» de ahora (`porPlaza × max(N, 1)`), una por parte: la Aleación lleva dos (cobre y estaño). Una parte está
cumplida si ya no sale entre las pendientes. Banco de diplomacia con N = 12. Hace falta partida nueva y reiniciar el servidor.

## [0.167.0] — 2026-11-07 · La carta de tecnología enseña la barra de su logro · sin cambio de contrato

Petición de Víctor (2026-11-07): en el árbol de tecnologías, la carta que decía «Falta el logro del mundo» lleva ahora la barra de ese logro con
«x / y» dentro y sin texto; la explicación queda en el tooltip. Carta y tooltip comparten la barra (`barraLogro`). La «y» sale todavía del
umbral fijo del catálogo; cuando el motor mande el umbral de cada logro (plazas vivas del mundo), se pintará el suyo.

## [0.166.0] — 2026-11-07 · Cupos de plazas de la Facción en una sola fila · sin cambio de contrato

Petición de Víctor (2026-11-07): en el panel izquierdo de la ventana de Facción, los cupos ocupaban cinco renglones con su barra. Ahora son una
sola fila de cinco casillas (🏛 plazas y los niveles ② a ⑤), cada una con su «usadas/tope» y una raya de lo lleno; llena en terracota, sin cupo
atenuada. El detalle (caravanas de fundación, qué cuenta) va en el título de cada casilla y en la ayuda.

## [0.165.0] — 2026-11-07 · El tablón de mercenarios cabe en su carta y solo enseña lo que se puede firmar · sin cambio de contrato

Petición de Víctor (2026-11-07): en el campamento de mercenarios las cartas del tablón se desbordaban (la fila de los cinco trabajos era más
ancha que la carta). Con la regla de mostrar solo lo que se puede hacer, cada oferta enseña los trabajos que alguno de tus cargos puede firmar
sobre algo a la vista; si no cabe en una fila pasa a dos. Sin Facción, herido o sin ningún trabajo posible, la carta deja el precio a la vista y
quita trabajo, objetivo y botón: la línea de abajo dice por qué. El plazo «Permanente» solo se elige si su trabajo se puede firmar. Banco
`pruebas/hud/?camp=mercenarios&tablon=1` arreglado (tres ofertas) y `&rey=1` con los cinco trabajos.

## [0.164.1] — 2026-11-06 · La barra del logro con el número real · contrato regenerado desde `BronzeAge@aa70ece6` (contrato 0.15.1, solo comentarios)

El motor (main aa70ece6, núcleo 0.24.0) manda ya `EstadoTecnologia.contadores` en la forma pública de `HEROE` (Víctor eligió que los jugadores
vean cuánto llevan los logros). La proyección los pasa siempre y el tooltip pinta «x / y» con el contador real; uno que aún no ha subido cuenta
como 0, así que la barra ya no dice «?». Hay que reiniciar el servidor; no hace falta partida nueva.

## [0.164.0] — 2026-11-06 · Tooltip de tecnología más corto, con «Requisitos» y la barra del logro · sin cambio de contrato

Petición de Víctor (2026-11-06): el tooltip del árbol de tecnologías tenía demasiado. Fuera «Adoptarla» (el coste ya va en la carta y en la caja
de estado), «O sin esperar» y «En el árbol». «Para que aparezca en tu Facción» pasa a «Requisitos», en dos partes: «Servidor», el logro del mundo
como una barra con «x / y» centrado y debajo qué cuenta («Estaño extraído por todas las Facciones»), y «Facción», el hito (con ✓/✗ en una
revelada; la caja de estado ya no lo repite). La barra está llena si el logro ya se cumplió (o la tecnología está revelada); si no, pinta
`EstadoTecnologia.contadores` cuando llegue. Hoy la forma pública de `HEROE` no lo trae (solo `ADMIN`), así que en partida dice «? / y»: el
banco de diplomacia lleva contadores de ejemplo.

## [0.163.0] — 2026-11-06 · Árbol de tecnologías con las líneas que pidió Víctor · sin cambio de contrato

Correcciones de Víctor (2026-11-06), solo de pantalla: el motor no cambia. Las líneas del árbol de tecnologías salen ahora de una lista fija
(`DEPENDE_DE` en `arbolTecnologias.ts`: Aleación del bronce tras Metalurgia del cobre, Panoplia de bronce tras Bronce de calidad militar y
Armamento palacial, Arco compuesto tras Arquería palacial y Aleación del bronce, Caballería organizada tras Forja del hierro temprana y
Equitación militar, etc.); las demás tecnologías solo llevan las líneas de las tecnologías de su hito. Todas son continuas y la leyenda queda en
«depende de la anterior». Esas líneas ordenan las columnas, el «Pide X» de otro carril y el resaltado al pasar el ratón. El tooltip sigue
contando los requisitos reales y añade «En el árbol» con «Va tras» y «Lleva a». La Era de cada carta y el descubrimiento al 30 % no cambian.
`cria_caballar` se llama «Cría de caballos» en todo el cliente (`src/nombresEnPantalla.ts`, aplicado al cargar el balance).

## [0.162.0] — 2026-11-06 · Árboles sin aplastar con una sola Era y ✕ en el modo mapa · sin cambio de contrato

Petición de Víctor (2026-11-06): con una Facción recién fundada el árbol de reclutamiento se veía aplastado (la cabecera de la Era I montada
sobre su título y «Esta plaza no tiene Barracón» palabra a palabra). En el tablero común (`arbolTablero.ts`) cada Era ocupa ahora al menos dos
columnas (la sobrante, vacía; las Eras de después se corren), el Centro Urbano se reparte en cuadro aunque la Era no tenga más tropas, y el
aviso de un carril plegado tiene sitio para una línea. El modo mapa cambia su «Volver» de arriba a la izquierda por una ✕ arriba a la derecha,
como las demás ventanas, y Esc también lo cierra.

## [0.161.0] — 2026-11-06 · Base personal · sin cambio de contrato

Petición de Víctor (2026-11-06): una vista con todo lo que es del jugador, centralizado. La **Base personal** es una ventana a pantalla completa
(`src/ui/basePersonal.ts`, con el marco de la Facción) que sustituye a los botones «Héroe», «Escuadras» y «Carro» de la barra de arriba: se abre
con el yelmo de la barra o con la tecla **B** en cualquier pantalla, y Esc la cierra.
- Lateral: el héroe con su nivel, experiencia, Liderazgo, los puntos sin gastar (llevan a «Héroe»), las monedas, los víveres (con cuánto aguantan
  al paso de ahora en una columna personal, como `racion_columna` del motor, con los datos de `LOGISTICA`, `MILITAR` y `MOVIMIENTO`), dónde
  reside (solo se ve: se cambia desde dentro, con «Ver en el mapa») y sus cargos (Rey → Facción, Embajador → Diplomacia, los locales → su plaza
  en el mapa).
- Tropas: todas las escuadras, estén donde estén, con su barra de hombres frente al tope, nivel, moral, Liderazgo, dónde está cada una (tu
  campamento, tu columna, un pueblo, la guarnición de otra plaza, escolta), el orden de combate con flechas (`ordenarEscuadras`), la guarnición
  y **reponer**, solo donde se puede: dentro de tu plaza, `reclutarTropa` con la escuadra hecha la completa con el equipo y el oro del almacén y
  su gente libre (residiendo, las de tu campamento; las de una columna a su puerta, también como ciudadano); en tu campamento de mercenarios,
  `reclutarEnCampamento` con oro y «Pagar con»; y las prestadas, gratis en su campamento (`reponerPrestamo`). Lo que no llega va en rojo y
  apaga el botón. La pestaña lleva en rojo cuántas escuadras están por debajo de su tope.
- Bienes: el carro y el almacén personal con sus movimientos de siempre (sin el almacén de la plaza, que sigue en su ventana), «Pasar a víveres»
  si eres el Líder de la columna, y el equipo y el inventario del héroe (solo se ven: equiparse aún no es una orden del motor).
- Loadouts y Héroe (atributos, reparto de puntos y la ficha de mercenario) son los del panel del héroe de antes.
- Historial: campamentos de bandidos destruidos, alijos abiertos e informes de combate de la sesión. Plazas conocidas: lo que recuerdas de tu
  plaza al salir al mundo (`plazas_recordadas`) y los informes de plaza comprados en la taberna.
La proyección del héroe trae ahora `residenciaId`, `bandidosDestruidos`, `alijosAbiertos` y `plazasRecordadas` (ya venían en el contrato).
Banco: `pruebas/base/` (`?pestana=…`, `?donde=plaza|camp|columna`).

## [0.160.0] — 2026-11-06 · La Tropa del campamento con el árbol de reclutamiento · sin cambio de contrato

Petición de Víctor (2026-11-06): la Tropa del campamento de mercenarios, con la misma interfaz que el reclutamiento de la plaza (0.159.0),
«Campamento» donde dice Centro Urbano y, en ese carril, pedir prestadas sus tropas. Ahora es el mismo árbol a ventana completa
(`arbolReclutamiento.ts` admite un lugar: plaza o campamento). Carril «Campamento»: las tres tropas que presta (milicia de lanceros, leñadores,
granjeros); su ficha lleva «Pedir prestada · N hombres, gratis» (`pedirPrestamo` con esa tropa) y, si ya la tienes, «Prestada: N hombres».
Barracón, Galería de tiro y Caballerizas son los del campamento (plegados si no los tiene) con lo que el servidor ofrece a quien reside: «Lista ·
🪙 X por soldado», «El campamento aún no la ofrece», o falta el edificio a su nivel. La ficha recluta con `reclutarEnCampamento` y el «Pagar
con» de arriba (almacén personal o carro de la columna), deshabilitada y en rojo si no llega el oro o los reclutas. Se ven las Eras de tu
Facción y, además, la de todo lo que el campamento ya ofrece; sin Facción, el tooltip no marca tecnologías ni la cuenta del 30 %. Como en la
plaza, solo recluta: fuera «Reponer», «Reponer bajas» y la lista «Toda tu tropa» (está en Resumen). Banco: `pruebas/hud/?camp=tropa` (`&faccion=1`).

## [0.159.0] — 2026-11-06 · Árbol de reclutamiento en la pestaña Reclutamiento de la plaza · sin cambio de contrato

Encargo de Víctor (2026-11-06, desde el hilo del árbol de tropas; prototipo https://claude.ai/artifact/WVuwAj63HGUQPnkgfKoKLZ): la pestaña
Reclutamiento de la plaza pasa a ser el árbol de reclutamiento, a ventana completa. Es hermano del de tecnologías (0.158.0): el tablero común sale
a `src/ui/arbolTablero.ts` (rejilla, líneas, resaltado, tooltip, ficha y arrastre) y los dos árboles lo usan. Carriles por el edificio donde se
recluta (Centro Urbano, Barracón, Galería de tiro, Caballerizas), Eras arriba con el mismo descubrimiento al 30 %. Si la plaza no tiene uno de esos
edificios, su carril se pliega: la franja con el nombre y el número de tropas, sin cartas; si lo tiene a menos nivel, la carta se queda en ámbar con
«Falta Barracón 3 · tu plaza: 2». Las tecnologías salen del árbol pero no del tooltip: una tropa va tras otra cuando necesita la tecnología que
habilita a la otra (continua por el hito, a rayas por su edificio o su equipo, punteada por el logro), con una sola línea cuando una tecnología
habilita varias. Colocación nueva: dentro de cada Era, las columnas van por el nivel del edificio que pide la tropa (nivel 1 a la izquierda) y
una tropa siempre a la derecha de su previa; el Centro Urbano, sin niveles, en cuadro; los carriles plegados no ocupan columnas. Cada carta: la
tropa, su edificio y nivel, escalón, escuadra, poder, velocidad, liderazgo y su estado en esta plaza (lista, ya tienes su escuadra, falta el
edificio, falta adoptar, faltan tecnologías, Era bloqueada). Un clic abre la ficha: el tooltip entero (tecnologías marcadas ✓ ! ✗, edificios,
coste por soldado, campaña, va tras / lleva a) y, si está lista y resides en la plaza, «Reclutar N» con el coste de la escuadra (en rojo y
deshabilitado si no llega el almacén o la gente libre). Solo recluta: reponer se hará aparte (Víctor), y con la escuadra hecha la ficha lo dice
sin botón. Banco: `pruebas/hud/?ventana=reclutamiento` (`&plaza=barracon:3,galeriaDeTiro:2,caballerizas:2`, `&inicio=1`, `&visita=1`).

## [0.158.0] — 2026-11-06 · Árbol de tecnologías en la pestaña Tecnología de Facción · sin cambio de contrato

Encargo de Víctor (2026-11-06, desde el hilo del árbol): la pestaña Tecnología de Facción pasa de listas a un árbol de juego de estrategia,
sacado del prototipo (`src/ui/arbolTecnologias.ts`, todo del catálogo de `/v1/datos`). Carriles por tema × columnas por Era; las líneas solo dentro
de un carril, ortogonales, y lo que se pide de otro carril va en la carta como «Pide X». Al pasar el ratón se dibuja el camino entero hasta la carta
y sale la misma ficha flotante del prototipo; «Ver todas las conexiones» las enseña todas. Lo que un logro pide sin decirlo (las tecnologías de la
tropa que hay que reclutar) va como dependencia directa y punteada. Los efectos del canon que el motor aún no aplica llevan «canon, sin efecto aún».
Iconos de edificios y tropas del cliente. Descubrimiento por Eras: de entrada solo se ve la Era en curso; la siguiente aparece, bloqueada, cuando
la Facción ha adoptado al menos el 30 % de las de esa Era (contando las de arranque, redondeando hacia arriba). Un clic en una carta abre su ficha
con lo que se puede hacer: Adoptar (solo el Rey, en la capital, coste en rojo si no llega el almacén), Comprar al Aeda de esa plaza (si la tiene
revelada y está a la venta) o que un Aeda residente cante su épica. Se quedan debajo los logros del mundo cumplidos y los Aedas residentes e
itinerantes. Banco: `pruebas/diplomacia/?pestana=tecnologia` (`&vista=inicio|avanzada`).

## [0.157.0] — 2026-11-06 · «Construidos» en ventana encima del cajón de Construcción · sin cambio de contrato

Petición de Víctor (2026-11-06): fuera la barra de los edificios construidos de abajo del cajón (0.153.0). En su lugar, junto a «← Volver», el botón
«Construidos N», que abre y cierra una ventana que sube desde el cajón con su mismo ancho. Dentro, los edificios construidos agrupados como las
pestañas de Construir (Ciudad, Recursos, Talleres, Militar, Gobierno y Otros, cada grupo con cuántos tiene), con los mismos cuadritos de la barra:
uno por tipo, con ×N y el nivel más alto; un clic elige uno de ese tipo en la vista 3D y el siguiente clic el siguiente. La ventana sigue abierta al
elegir; se cierra con ✕, con el mismo botón o con «Volver». El cajón vuelve a su alto de antes (212 px). Banco: `pruebas/hud/?construir=1&construidos=1`.

## [0.156.0] — 2026-11-06 · Formulario de registro de verdad y la Facción en la tarjeta de la partida · sin cambio de contrato

Dos fallos que vio Víctor (2026-11-06):

- **Registro**: la pantalla de acceso tiene ahora dos formularios, «Entrar» y «Crear cuenta» (`ui/pantallaAcceso.ts`), en vez de una casilla
  «No tengo cuenta». El de alta pide nick, contraseña y repetirla, y comprueba antes de mandar lo mismo que el motor (nick de 3 a 32 caracteres
  con letras, cifras, «_», «-» o «.»; contraseña de 8 a 128). Lo que rechaza el servidor va junto a su campo (nick repetido, código de invitación
  que no coincide, que abre el campo del código) y lo escrito no se pierde al repintar. Si la cuenta se crea pero el login de después falla,
  pasa a «Entrar» con el nick puesto y un aviso, en vez de volver al principio. El nick que se guarda es el del motor (en minúsculas).
- **«Sin Facción» al entrar**: la tarjeta de la partida se pintaba en cuanto llegaba el ámbito `HEROE`, antes que el de `FACCION`. Ahora espera
  también a la Facción del héroe (como mucho 5 s) y, si aún no está, la toma del directorio de Facciones.
- Un fallo del propio cliente ya no dice solo «No se pudo completar la operación»: lleva su texto entre paréntesis y va entero a la consola.
  Al cerrar sesión se desmonta la pantalla de juego en el momento, y un fallo al desmontarla ya no impide montar la siguiente (antes devolvía
  al login).

## [0.155.0] — 2026-11-06 · Cancelar obras en curso, nombre de héroe en uso y avisos de la tanda del motor · contrato 87f74932

Lo del cliente de la tanda del motor del 2026-11-06 (main 87f74932, contrato 0.15.0):

- **Cancelar una obra o una mejora en curso** (orden `cancelar_construccion`, 183). En la ficha del edificio sale «✕ Cancelar la obra»
  o «✕ Cancelar la mejora», y en cada fila en marcha de «Obras» del panel izquierdo un ✕ que aparece al pasar el ratón. Solo lo ve quien
  tiene el cargo (gobernador o maestro de obras) y solo en obras, reconstrucciones o mejoras en curso. Pide confirmación antes de mandarla
  y avisa de que no se devuelve nada de lo pagado.
- **Nombre de héroe en uso**: si `crear_heroe` responde `heroe.nombre_en_uso`, el campo del nombre dice «ya hay un héroe con ese nombre.
  Elige otro nombre.» y queda seleccionado para escribir otro.
- **Avisos nuevos**: `bandidos.campamento_vencido` (vencéis a los bandidos que os emboscaron, el campamento cae y os lleváis su oro) y
  `construccion.obra_cancelada` (obra o mejora cancelada).
- La Vía Rápida en pueblos, aldeas y avanzadas no pide nada al cliente: `completa_en` ya llega acortado.

## [0.154.0] — 2026-11-06 · Mundo 3D: carteles sobre columnas, ejércitos y caravanas · sin cambio de contrato

Petición de Víctor (2026-11-06), en la vista del mundo 3D:

- Sobre cada columna personal, un cartel HTML con el escudo de su Facción y el nombre de su héroe, con el nombre de la Facción más pequeño
  debajo. El héroe es el líder de la columna (o el primero que va en ella): el tuyo de tu ficha, el de otro de su ficha pública.
- Sobre cada ejército, el escudo y el nombre de la Facción.
- Sobre cada caravana suelta, el escudo y el nombre de la Facción (la de su plaza de origen).
- Como los de las plazas, más pequeños, y se pulsan como la columna o la caravana. Sin Facción ni héroe conocido no hay cartel. El escudo se
  dibuja una vez por sigilo y tamaño (`svgSigiloGuardado`), porque los carteles se rehacen en cada fotograma.
- Banco: un ejército ajeno y los carteles de la columna propia, la ajena y las caravanas.

## [0.153.0] — 2026-11-06 · Construcción con la barra de construidos y Territorio a ventana completa · sin cambio de contrato

Petición de Víctor (2026-11-06):

- Construcción (el cajón del riel): abajo, una barra con los edificios ya construidos, un cuadrito por tipo junto a otro con su icono, su nombre,
  cuántos hay (×N) y su nivel más alto; ámbar si alguno se está mejorando y rojo si alguno está dañado. Un clic elige uno de ese tipo en la vista
  3D (y el siguiente clic, el siguiente). Por tipo y no uno a uno: una plaza grande tiene cientos de viviendas. El cajón crece 64 px.
- Territorio pasa a ventana completa: la zona, los pueblos y «Marcar un pueblo nuevo» a la izquierda y las avanzadas a la derecha (en una ventana
  de 1000 px o más; más estrecha, una debajo de otra). Banco: `pruebas/hud/?ventana=territorio&obrasMapa=1`.

## [0.152.0] — 2026-11-05 · Panel de rendimiento con F3 · sin cambio de contrato

Petición de Víctor (2026-11-05, hilo del motor: «visibilidad de rendimiento en cliente y servidor, que se pueda encender y apagar»):

- **F3** abre y cierra un panel abajo a la derecha. Solo mide mientras está abierto (cerrado no cuesta nada):
  - fotograma: fps y ms por fotograma (media, p95 y máximo de los últimos ~4 s);
  - dibujo de cada vista 3D en pantalla (mundo y plaza): llamadas, triángulos, geometrías y texturas (`renderer.info`; las vistas se apuntan en
    `src/rendimiento.ts`);
  - memoria JS (solo en Chrome);
  - red: ping, bytes y mensajes recibidos por segundo, lo que tarda en aplicarse cada foto o cambio, y cada orden por tipo (desde que sale hasta su
    ResultadoOrden) con media y p95.
  - «Copiar» deja todo en el portapapeles como JSON.
- Los contadores de red (`src/contrato/medidas.ts`) van siempre: son sumas y colas cortas de 120 muestras. Prueba: `pruebas/medidas.test.ts`.

## [0.151.0] — 2026-11-04 · Fronteras de lo que solo se recuerda: recortadas donde chocan · sin cambio de contrato

Víctor (2026-11-04): en la vista de mundo las fronteras se ven bien en lo que ves ahora, pero en la segunda capa de la niebla (lo explorado)
se dejan de ver bien; y en el modo mapa, «debería mostrar la frontera cuando chocan las áreas de influencia». De una plaza que ya no se ve, el
servidor da solo el radio (`radioPotencial`), y su zona se pintaba como un círculo entero de rayas cortas que se metía en las vecinas.

- `mundo/zonasRecordadas.ts`: la zona de cada plaza recordada se recorta como lo hace el motor (`territorio::zona::poligono`): contra cada
  disco de otra Facción que la toca, por la recta perpendicular a la que une los centros, a d · r_yo / (r_yo + r_otro) de su centro. Los discos
  son los que se conocen: los que se ven (con el radio de su silueta) y los recordados. Las de la misma Facción no se recortan y se funden al
  pintar, como las que se ven.
- Su frontera va con el trazo de lo que se ve (la raya corta del recuerdo se va) y su relleno con la misma forma.
- Igual en el mundo 3D (`estado.ts`) y en el modo mapa (`render.ts`).

## [0.150.0] — 2026-11-04 · Las obras de avanzada en «Obras» del panel izquierdo · sin cambio de contrato

Petición de Víctor (2026-11-04, 18:48): debajo de «Pueblos y aldeas», una sección «Avanzadas» con las obras de avanzada de la plaza (atalaya
nueva, mejora o reparación), igual: esperando materiales con el % entregado o levantándose con lo que le falta al ritmo del mundo.

## [0.149.1] — 2026-11-04 · El tiempo de las obras de pueblos y aldeas en «Obras», al ritmo del mundo · sin cambio de contrato

Arreglo pedido por Víctor (2026-11-04, 17:59): «Pueblos y aldeas» del panel izquierdo contaba el tiempo de mundo (2 h 7 min) en vez del real
al ritmo del mundo (13 min) que enseña la tarjeta de Territorio; ahora usa lo mismo que ella (`textoEnTiempoReal`).

## [0.149.0] — 2026-11-04 · El mapa a toda la ventana y las obras de pueblos y aldeas en «Obras» · sin cambio de contrato

Petición de Víctor (2026-11-04, 17:54):

- El mapa «desde dentro» (botón Mapa) ocupa toda la ventana, encima de la barra y del HUD; antes dejaba la franja de la barra. Se cierra con «Volver».
- «Obras» del panel izquierdo de la plaza, debajo del blasón, enseña también las obras de sus pueblos y aldeas agrícolas en el mapa: esperando
  materiales (con lo entregado en %) o levantándose (con lo que le falta). Banco: `pruebas/hud/?obrasMapa=1`.

## [0.148.0] — 2026-11-04 · Cupos de plazas por nivel en la Facción y avanzadas desde la plaza · contrato del motor 2484be46

Peticiones de Víctor (2026-11-04), con el motor 2484be46 (contrato 0.14.0; hace falta partida nueva):

- Facción → resumen: el cap de plazas («Plazas 2 + 1 caravana · 3/4») y, de nivel 2 a 5, las plazas que ocupan cada nivel (en él o subiendo a él)
  frente a las que caben a la vez, con barra; debajo, lo que abre el nivel siguiente de la Facción. Datos de `Faccion.capFundacion` y
  `Faccion.cuposDeNivel` (solo la propia); las curvas del nivel siguiente, de `/v1/datos`.
- Avanzadas como la aldea: en Territorio → Avanzadas, el Gobernador o el Maestro de Obras residente ve «🗺 Elegir el sitio de la atalaya», elige
  el punto en el mapa y queda la obra, a la que se llevan los materiales con una columna. Se quita «Colocar avanzada aquí» de «Lo que llevas».

## [0.147.0] — 2026-11-04 · Gobierno → Políticas, la reserva en el Almacén, la obra del mundo sin desbordar y «Lo que llevas» sin «Para enganchar» · sin cambio de contrato

Petición de Víctor (2026-11-04, 15:54):

- Gobierno: la pestaña «Tesorería» se llama «Políticas» y solo lleva las políticas de cargo, a la vista (sin plegar).
- La reserva de recursos del Tesorero pasa a la ventana del Almacén, debajo de la extracción (`htmlReservaRecursos` en panelTesoreria.ts).
- Mundo: la ficha de una obra de pueblo o aldea sin empezar se salía de su caja (280 de ancho): cada material va ahora en dos renglones,
  nombre y cifra arriba, barra y lo que falta (con lo que lleva tu columna) abajo. Banco: `pruebas/hud/?obra=1&sinEmpezar=1`.
- «Lo que llevas» ya no tiene el apartado «Para enganchar»; quedan las caravanas enganchadas a tu columna.

## [0.146.1] — 2026-11-04 · Detener ruta y cancelar encargo con el diálogo del juego · sin cambio de contrato

Petición de Víctor (2026-11-04): «Detener ruta» y «Cancelar encargo» ya no sacan el `confirm` del navegador, sino el diálogo
del juego (título, explicación, «Seguir» y el botón rojo de la acción).

## [0.146.0] — 2026-11-04 · Facción → Plazas: la barra sin letreros y con el almacén entero · sin cambio de contrato

Petición de Víctor (2026-11-04):

- La barra de cada plaza va sin los letreros (Población, Almacén, Estado, Obras y Guarnición); el detalle sigue al pasar el ratón.
- El almacén de la barra enseña todo lo que tiene la plaza, no los recursos elegidos para la barra de arriba de la plaza (eran 5 como mucho en
  la elección de Víctor). Al pasar el ratón, lo que hay, lo que cabe y el neto por minuto.

## [0.145.0] — 2026-11-04 · Propuestas diplomáticas a la vista y encargo con botones de recurso · sin cambio de contrato

Petición de Víctor (2026-11-04):

- **Las propuestas diplomáticas no salían nunca**: el cliente no leía del motor las `Propuesta` (alianza o vasallaje, anexión, fusión) de
  `FACCION`. Ahora van a `propuestasRelacion`, `propuestasAnexion` y `propuestasFusion`, y se ven en «Propuestas activas» de la Facción elegida
  y en la vista de tu Facción (recibidas y enviadas).
- **Encargo con botones de recurso.** En cada parada, «Recoge» enseña un botón con el icono de cada recurso que hay (en el origen, su almacén;
  en el destino, el de esa plaza si es tuya y llega; si no, todos, y en una plaza ajena sin oro). Al pulsarlo sale su fila con la cantidad (y el
  precio máximo en una plaza ajena). «Deja» solo ofrece lo que se recoge en la otra parada, con el tope (vacío = todo) y, en una ajena, el precio
  mínimo. Quitar un recurso de «Recoge» lo quita también de «Deja» en la otra parada. El borrador se guarda por caravana mientras el formulario
  está abierto.

## [0.144.0] — 2026-11-04 · Diplomacia: propuesta por botones, propuestas activas y panel derecho plegable · sin cambio de contrato

Petición de Víctor (2026-11-04):

- **Nueva propuesta** en la ficha de la Facción elegida: una barra de botones con lo que tu héroe puede proponerle ahora (Alianza, Vasallaje,
  Anexión, Fusión y Guerra; lo que no se puede, no sale). Lo pulsado se añade a la propuesta con sus términos (tributo y cantidad por minuto en el
  vasallaje; nombre y Rey de la nueva en la fusión) y «Proponer» la manda entera. El motor admite una cosa por propuesta: otra opción sustituye a
  la que había. El borrador se guarda por Facción mientras dura la sesión.
- **Propuestas activas** al elegir una Facción: todas las que hay en curso entre las dos (alianza, vasallaje, anexión y fusión), recibidas o
  enviadas, con Aceptar, Rechazar o Retirar según quién seas.
- **Panel derecho:** botón para ocultar o mostrar las Facciones de bots (nunca se ocultan la elegida ni las que tienen relación con la tuya), y
  Conocidas y Sin contacto se pliegan.
- En la vista de tu Facción, el formulario de proponer da paso a «elige una Facción en la lista».

## [0.143.0] — 2026-11-04 · Mundo 3D: los carros de las caravanas, de dos en dos · sin cambio de contrato

Petición de Víctor (2026-11-04): en el mundo, los carros de una caravana (o los que arrastra una columna) iban uno detrás de otro. Ahora van en
filas de dos, cada uno con su animal; si son impares, el último va solo en el centro. El carrito del héroe sigue solo, delante de ellos.
Banco: la caravana de prueba lleva cinco carros.

## [0.142.0] — 2026-11-04 · Facción → Plazas a todo el ancho y con la barra de la plaza · sin cambio de contrato

Petición de Víctor (2026-11-04):

- La pestaña Plazas ocupa todo el ancho de la ventana (antes, 960 px como las demás).
- En la vista reducida, debajo del nivel y las coordenadas, va la barra de la plaza en 3D: Población, Almacén (los recursos elegidos para la
  barra) y Estado, más dos placas con lo que se mueve: Obras (subida de nivel, obras y mejoras, recursos a la baja, parados y dañados) y
  Guarnición. Al pasar el ratón, el detalle de cada pieza. «Detalle» y «Ver en el mapa» suben junto al nombre.
- La auto-construcción apagada sale de la vista reducida: queda como nota en el detalle, bajo el almacén.

## [0.141.0] — 2026-11-04 · Caravanas en casa, «Detener ruta» y las plazas propias en la ventana de Facción · contrato 0.13.0 (motor 5776ab69)

Petición de Víctor (2026-11-04), con lo que el motor añadió para ello (`motor/aviso-plaza-propia-y-rutas.md`):

- **Barra del paso exacta.** La barra de la descarga y la carga usa `Encargo.inicio_paso_ms`: ya no arranca cuando el cliente ve empezar el paso.
- **«⏹ Detener ruta»** en las rutas (Caravanas y Mercado → Rutas), solo en las rutas sin detener (`OrdenDetenerEncargo`, `detenerEncargo`): la
  caravana acaba la ida y vuelta comerciando y se queda sin ruta. Detenida, sale «⏹ Última vuelta: vuelve y se queda sin ruta» y se oculta «Cambiar».
- **Descargar al almacén** una caravana en casa (disponible, o esperando en su origen aunque tenga ruta), a quien reside y está dentro: recurso,
  cantidad (vacía = todo ese recurso) y «⬇ Todo» (`moverCargaCaravanaAparcada` con `descargar`). Entra lo que el almacén admite y cabe.
- **Facción → Plazas** con lo de dentro de cada plaza propia (`ProyeccionJugador.plazasPropias`, de `FACCION`): mantenimiento y nutrición en barra,
  población, subida de nivel, obras, recursos a la baja, almacén lleno, edificios parados o dañados, guarnición y auto-construcción apagada en
  chips; con «Detalle», el almacén con lo que entra y sale por minuto, la población por escalón, las obras y mejoras con su barra y la guarnición
  por dueño. La capital, desplegada de entrada.
- El paso de minuto de esas plazas llega parcial en `FACCION` (se aplica como el de `ASENTAMIENTO`), y al reconectar el `Hola` declara su
  `version_interior` con la clave `PROPIA:as-N`.
- Los talleres de fabricación del motor están a 5 minutos de prueba: hace falta partida nueva.

## [0.140.0] — 2026-11-04 · Caravanas: barra de tiempo de la carga y la descarga, y lo que lleva · sin cambio de contrato

Petición de Víctor (2026-11-04):

- En Caravanas y en Rutas, la descarga y la carga de una caravana con encargo salen como una barra de tiempo con lo que queda (azul al descargar,
  oro al cargar), y la píldora de la fase ya no repite el tiempo. El motor solo manda el fin del paso: hasta que mande el inicio (pedido), la barra
  arranca cuando el cliente ve empezar el paso (`Encargo.inicioPaso` ya se usa si llega).
- La ficha de una caravana en la plaza enseña lo que lleva (recurso y cantidad, y el total sobre la capacidad), con ruta o sin ella.
- Pedido al motor: descargar al almacén de la plaza una caravana de la flota que está en casa (todo o una parte) y «Detener ruta» (acaba la ida y
  vuelta comerciando y se queda sin encargo). Los botones llegan cuando esté.

## [0.139.0] — 2026-11-04 · De visita en una plaza de tu Facción: guarnición y escolta con tu columna · contrato del motor 7a6a0c48 (contrato 0.12.0)

Pedido de Víctor (2026-11-04), con la parte del motor ya en main (aviso `motor/aviso-tropas-de-visita.md`):

- **Defensa → Guarnición de visita**: dentro de una plaza de tu Facción donde no resides, el «+» ofrece las escuadras de la columna con la que
  entraste (`asignarGuarnicion`); las tuyas salen «Tuya · de visita» con ✕ para recogerlas a la columna (`retirarGuarnicion`, solo desde dentro).
  El cupo es el de la plaza (`Asentamiento.cupoGuarnicion`, el mismo por héroe que el de un residente).
- **De quién es cada escuadra**: la guarnición llega con `Asentamiento.guarnicion` (tropa, hombres y héroe); las de otros salen con su icono, su
  tropa y «de <héroe>».
- **Escolta de visita**: en Caravanas, con la caravana en casa, el «+» de la escolta ofrece la tropa de tu columna (`asignarEscolta`); la nota de
  la flota lo dice. Lo demás de la flota sigue siendo de residentes.
- `Escuadron.contenedor` admite `{ tipo: 'plaza', asentamientoId }` (campo 7): lo que dejas no vuelve a salir en «Salir al mundo».
- Rechazos nuevos traducidos: `guarnicion.faccion_ajena`, `guarnicion.no_estas_dentro`, `escuadra.fuera_de_tu_columna`.

Bancos: `pruebas/hud/?ventana=defensa&visita=1`, `?ventana=caravanas&visita=1`.

## [0.138.0] — 2026-11-04 · Cupo de Fundación, Guarnición en Defensa, Rutas del Mercado y obras con barras · sin cambio de contrato

Petición de Víctor (2026-11-04, seis puntos):

1. **Cupo de Fundación**: contaba solo la plaza de dentro (`asentamientos`); ahora cuenta todas las plazas de la Facción (también las de
   `asentamientosAvistados`) más las Caravanas de Fundación vivas, como el motor (`plazas_de + fundaciones_de`).
2. **Escolta y guarnición con la tropa de la columna estando de visita**: el motor solo las admite a residentes, desde su campamento. Pedido al
   motor (solo en plazas de tu Facción). Lo que dejas en escolta o guarnición ya no sale en «Salir al mundo» (contenedor escolta / `enGuarnicion`).
3. **Defensa → Guarnición** (nueva subpestaña, `panelGuarnicion.ts`): las escuadras de la guarnición en huecos (las tuyas con ✕ para sacarlas, las de
   otros residentes como «De otro residente» hasta que el motor mande su dueño), tu cupo en Liderazgo con su barra y «+» para dejar escuadras del
   campamento (`asignarGuarnicion` / `retirarGuarnicion`). `Asentamiento.guarnicionIds` llega de `guarnicion_ids`.
   `heroe.guarnicionOcupada` pasa a contarse en Liderazgo (antes sumaba hombres contra un cupo en Liderazgo).
4. **Mercado → Rutas** (nueva pestaña): las caravanas de la flota con ruta o envío, cada una con su dibujo y «✎ Cambiar» / «Cancelar encargo».
5. **Detalle de la ruta** (`htmlRutaVisual`): origen y destino como placas, la carreta sobre el camino donde va, la fase en una píldora de color,
   ruta o envío y las vueltas; en cada parada, «Deja/Vende» y «Recoge/Compra» en fichas con icono, cifra y precio. «Cambiar» y «Cancelar» solo
   salen a quien puede (Gobernador, Tesorero o Maestro de Caravanas, residente y dentro).
6. **Obra de pueblo en el mapa**: lo que pide en filas con icono, barra de lo entregado, «faltan N» y lo que lleva tu columna de ese material
   (verde si alcanza, ámbar si en parte), con la barra y el % del total arriba.

Bancos: `pruebas/hud/?ventana=defensa`, `?ventana=caravanas&sub=rutas`, `?obra=1`.

## [0.137.0] — 2026-11-04 · Mundo 3D: todo lo de encima pisa el suelo que se pinta · sin cambio de contrato

Víctor probó la 0.136.1 (2026-11-04): soldados, héroes y caravanas ya iban bien, pero caminos, la línea de frontera, los nodos, los árboles y lo
demás seguían flotando o hundidos. Era lo mismo: se ponían sobre el relieve fino, y lejos (teselas de 1 o 2 u) o junto al agua el suelo
pintado no va ahí.

- `VistaMundo3D.alturaU` es ahora la del suelo pintado (`Terreno.alturaPintada`; donde aún no hay tesela, el relieve). La usan todos: árboles,
  matas, nodos y rocas, ríos, orillas y vados, caminos, fronteras, zonas y anillos, maquetas, humo, aros, rutas, la rejilla, los nombres, la
  cámara y el clic.
- Lo que se pone una vez se recoloca cuando cambia el suelo de debajo. `Terreno.firma(caja)` resume las teselas bajo una caja y cambia cuando se
  rehace una (otro detalle) o se pone la que faltaba; el contrato es `SueloPintado` (altura, firma y versión).
  - Árboles y matas, por trozo: solo se vuelven a asentar (las mismas mallas; no se rehacen).
  - Ríos, orillas, vados y rocas de nodo: se rehace la tesela del paisaje.
  - Caminos, fronteras, zonas y anillos: se rehace la cinta cuyo suelo cambió.
  - Maquetas: se vuelven a asentar al cambiar el suelo.
  - Rutas, aros, marcas, humo y la rejilla: se rehacen.
- Pruebas: la firma cambia con las teselas de su caja y no con nada más; los árboles de un trozo suben con su suelo sin rehacerse.

## [0.136.2] — 2026-11-04 · Tras cerrar sesión y volver a entrar se pide otra vez la VISTA · sin cambio de contrato

Caso de Víctor (2026-11-04): Víctor no veía en el mundo a Jorge, de su misma Facción, aunque pasaba a su lado; Jorge sí lo veía a él. Con una
copia de la partida (`partidas/mundo3d`) el motor manda bien la columna de Jorge a la sesión de Víctor (por la VISTA, en cuanto sale del
campamento). El fallo era del cliente: la VISTA se pedía una vez por héroe en toda la vida de la página (`vistaPedidaPara`) y no por sesión.
Víctor había cerrado sesión y vuelto a entrar sin recargar: la sesión nueva nunca pidió su VISTA, y sin ella solo llegaba lo propio (su héroe,
su columna y lo de su Facción), nada de las demás columnas. Pasaba igual al cambiar de partida y volver, o al retomar una pestaña reemplazada.
Ahora se pide una vez por cada `Sesion` y héroe.

## [0.136.1] — 2026-11-04 · Mundo 3D: las columnas pisan el suelo que se pinta · sin cambio de contrato

Arreglo de lo que vio Víctor (2026-11-04): en el mundo 3D había columnas y caravanas que andaban por encima del suelo (junto a la costa, con la
sombra muy abajo) y otras medio hundidas (cerca de Alepo). Las figuras se ponían a la altura del relieve fino (0,5 u), pero el suelo que se
pinta no es siempre ese: lejos del héroe las teselas van cada 1 u (desde 80 u) o 2 u (desde 160 u); en el relieve del mundo (semilla 42), las
de 2 u se apartan más de 0,28 u en el 1 % de los puntos y casi 3 u en lo más abrupto (en lomas quedan por debajo y en vaguadas por encima). Y
junto al agua la tierra baja hacia ella (`sueloJuntoAlAgua`), unos metros en una costa alta.

- `Terreno.alturaPintada(x, y)`: la altura de la malla tal como se pinta, por los mismos dos triángulos de cada cuadro, con la tierra bajada
  junto al agua y, en el agua, la lámina. Cada tesela guarda la suya al construirse.
- Columnas y caravanas usan esa altura (`VistaMundo3D.alturaPisada`); donde no hay tesela, la de antes. `Terreno.version` sube cuando se pone o
  se quita una tesela, y una columna quieta se recoloca entonces (al cambiar el detalle de su tesela no se queda flotando).
- Pruebas: la altura coincide con un rayo sobre la malla cerca, lejos y en la costa.

## [0.136.0] — 2026-11-04 · Caravanas: mover un carro, la lista por disponibles y el «!» de Fundación · sin cambio de contrato

Petición de Víctor (2026-11-04):

- En Caravanas de la plaza, con una caravana elegida, un clic sobre un carro de la barra abre una ficha pequeña en el mismo sitio que la de «añadir»
  (son excluyentes): tipo y animal, capacidad, velocidad y factor de carga, la compra de animal si no lo tiene y «Pasarlo a» otra caravana con
  «⇄ Mover» (`moverCarroCaravana`). Si no hay otra caravana comercial disponible en la plaza, lo dice y apunta a «＋ Crear».
- La lista de caravanas de la izquierda pone primero las que están en la plaza; luego las aparcadas de otro origen y al final las que andan fuera.
- Cuando ya se puede lanzar una Caravana de Fundación (residente presente, plaza de nivel 2+, sin enfriamiento, cupo y coste completo en el almacén)
  sale el «!» sobre el botón Territorio del riel y sobre la subpestaña Fundación; se quita al lanzarla (el cupo o el coste dejan de cumplirse).
  Los requisitos son los mismos que pinta la subpestaña (`fundacionLista` en `panelFundacionDePlaza.ts`).

## [0.135.0] — 2026-11-04 · «Pedir ingreso»: primero las Facciones de jugadores · sin cambio de contrato

Petición de Víctor (2026-11-04), en la lista de «Pedir ingreso» sin Facción:

- Las Facciones de bots van detrás de las de jugadores, en cada grupo (con contacto y sin contacto).
- Junto al buscador, la casilla «Ocultar las de bots», marcada de serie: con ella marcada no salen; al quitarla salen, al final.
  Se recuerda mientras dura la sesión.

## [0.134.0] — 2026-11-04 · «Pedir ingreso» usa todo el alto · sin cambio de contrato

Petición de Víctor (2026-11-04): sin Facción, la lista de «Pedir ingreso» se cortaba a 330 px, a media pantalla. Ahora llega hasta abajo de
la ventana y se desplaza ella sola, con el buscador siempre a la vista. Banco: `pruebas/diplomacia/?sinFaccion=1`.

## [0.133.0] — 2026-11-04 · El nombre de cada edificio en el cajón de Construcción · sin cambio de contrato

Petición de Víctor (2026-11-04): en cada botón del cajón de Construcción de la plaza, entre el icono y el coste, el nombre del edificio
(hasta dos líneas; la rejilla pasa de 70 a 84 px por botón para que quepa).

## [0.132.0] — 2026-11-04 · La ventana Ejército del mundo · sin cambio de contrato

Petición de Víctor (2026-11-04):

- **Ventana en vez de panel lateral.** El ⚑ del riel del mapa abre una ventana centrada como la de Misiones (`.mapa-panel-ventana`),
  del alto de lo que lleva.
- **Integrantes con su tropa.** El Líder primero; de cada uno, sus escuadras con hombres y nivel (lo tuyo con su nombre y si es
  prestada; lo de los demás, lo que deja ver el servidor; si no se ve, se dice). Arriba, cuántos héroes y hombres van y si marcha.
- **La carga y las caravanas.** La ocupación del carro y lo que lleva, y de cada caravana enganchada (también la de Fundación) sus
  carros, su escolta y su carga. Cargar y descargar sigue en «Lo que llevas» (⚔).
- **Fuera la marcha forzada** de aquí: se pone junto a los víveres, abajo en el mapa, como hasta ahora.
- **«Ejércitos y formaciones de tu Facción» pasa a la Facción**, en una pestaña «Ejércitos» nueva (tras Plazas), con «Ver en el mapa» y
  «Unirme».
- Banco: `pruebas/ejercito/` (`?lider=1`, `?solo=1`, `?faccion=1`).

## [0.131.0] — 2026-11-04 · La fertilidad del suelo, también en el mundo 3D · sin cambio de contrato

Petición de Víctor (2026-11-04): «agregar el filtro de fertilidad a las capas del mapa para que se apague y se encienda como el nombre de los
nodos».

- El botón de capas del modo mundo tiene ahora «Fertilidad del suelo», con su leyenda (yerma, el corte de la aldea y fértil), igual que el modo
  mapa; las dos pantallas comparten la casilla. Puesta, el suelo del mundo 3D toma la misma rampa de colores que el modo mapa, mezclada antes
  de la luz para que siga el relieve (`mundo3d/capaFertilidad.ts`). Solo sobre lo explorado y nunca en el agua. La textura se hace una vez
  por mundo; poner y quitar la capa no rehace nada.

## [0.130.0] — 2026-11-04 · «Salir al mundo» el doble de grande · sin cambio de contrato

Petición de Víctor (2026-11-04): el botón de abajo a la izquierda, en la plaza, el campamento de mercenarios, el pueblo y la aldea, al doble
(324 × 56 px; antes 163 × 30). Por debajo de 1240 px de ancho no cabe al lado del riel centrado y sube encima de él (la columna izquierda se
acorta para dejarle sitio); en el móvil (≤ 900 px), ×1,4 para no pisar el minimapa. El banco `pruebas/hud/` lleva ya el `id` del botón.

## [0.129.0] — 2026-11-04 · Campamento de mercenarios: solo lo que se usa, y Tropa y Mercado en ventana centrada · sin cambio de contrato

Petición de Víctor (2026-11-04): al empezar la partida hay poco que poner en las ventanas del campamento.

- **El riel solo enseña lo que se puede usar.** Mercenarios sale solo si alguien se ofrece en el tablón del campamento; la Taberna, solo si el
  jugador tiene Facción (`seccionesDeCampamento(p, c)`). Elegir en 3D una pieza cuya parte no está no abre nada.
- **Tropa y Mercado, en una ventana centrada** como la de Misiones (`data-ancho="centrada"`: hasta 960 px de ancho, del alto de lo que lleva,
  entre la barra de arriba y el riel). Mercenarios y Taberna siguen a pantalla completa (`anchoDeParteCampamento`).
- La plaza y el pueblo no cambian: el ancho nuevo solo lo pide el campamento.
- Banco: `pruebas/hud/?camp=resumen|tropa|mercado|mercenarios|taberna` (`&faccion=1`, `&tablon=1`).

## [0.128.1] — 2026-11-03 · Lo que anda en el mundo 3D, en todos los fotogramas · sin cambio de contrato

Petición de Víctor (2026-11-03), sin probar aún en la partida (se prueba al día siguiente):

- **Sin el límite de 15 ms.** Mientras algo marcha, la vista 3D recolocaba las columnas y caravanas como mucho cada 15 ms, de cuando rehacer
  la proyección entera costaba ~1 ms. A 60 Hz no se notaba (16,7 ms entre fotogramas), pero en una pantalla de 120 o 144 Hz lo ajeno se movía
  un fotograma sí y otro no. Desde la 0.126.1 recolocar lo que anda es barato (`moverAlInstante`), así que ahora se hace en cada fotograma
  (`estadoDeLaVista3D`, `main.ts`).

## [0.128.0] — 2026-11-03 · El Albergue de caravanas · contrato del motor b5e27ace (0.11.0), sin cambio

Pedido de Víctor (2026-11-03), pasado por el hilo del motor: el edificio nuevo que da cupo de caravanas y carros (motor b5e27ace,
`albergueCaravanas`, 2 × 3 celdas junto al Mercado), con su modelo 3D en todos los niveles de la plaza y en «añadir edificio».

- **Modelo 3D** (`albergueCaravanas` en `ciudad3d/modelos.ts`), dentro de su huella: un patio cerrado con el portón a la calle (`frente`), la
  casa de los arrieros al fondo, el cobertizo de los carros contra una tapia y, desde el nivel 2, la cuadra contra la otra. El estilo de la
  plaza pone los materiales (valla de zarzo y paja; barro; adobe; enlucido sobre piedra con zaguán; franja y columnas rojas) y el nivel del
  albergue lo de dentro: más carros y bestias, la casa de dos plantas con pórtico y el pozo en el 3. Carros de ruedas macizas, bueyes y
  asnos (`carroParado`, `bestia`); `pozo` se puede poner en cualquier sitio de la huella.
- **Construir**: sale en Gobierno, junto al Mercado, con su icono, solo con un Mercado activo (`motivoParaConstruir` mira el `requiereEdificio`
  del nivel 1). El rechazo nuevo `obra.falta_edificio` tiene su texto.
- **Flota**: el tope de caravanas y carros del Mercado suma el del Albergue activo a su nivel, y la «Ampliación de Flota»
  (`cupoDeFlota(nivelMercado, nivelAlbergue, extra)`); la cabecera dice «Mercado nivel N · Albergue nivel K». Su ficha dice lo que suma. Un
  clic en él en la vista 3D abre el Mercado en Caravanas.
- Pruebas: huella en los cinco estilos, tres niveles, los dos giros y los tres estados; más carros y bestias con el nivel; el portón a la
  calle (`pruebas/ciudad3d.test.ts`); Construir, el rechazo y el cupo (`pruebas/albergueCaravanas.test.ts`). Banco: el muestrario de estilos ×
  niveles y el mando «Albergue» para ponerlo en la aldea, el pueblo o la ciudad. Docs en `Ciudad_3D.md` y `Panel_Asentamiento.md`.

## [0.127.0] — 2026-11-03 · La producción de verdad, también con el almacén lleno · contrato del motor b5e27ace (0.11.0)

Pedido de Víctor (2026-11-03), pasado por el hilo del motor: con el almacén lleno, la ficha del recurso salía a la baja aunque los edificios
siguieran rindiendo, porque `producido_por_minuto` baja a lo que entra.

- Contrato regenerado desde b5e27ace: `Existencia.produccion_por_minuto` (campo 5), lo que rinden los edificios quepa o no. Llega como
  `almacen[r].produccion` (con un servidor anterior, el mismo valor que `producido`).
- La ficha del Almacén dice «produce» con `produccion` y «consume» con `consumido`. Con el almacén LLENO, la flecha y la cifra son el balance
  producción − consumo, no el neto del almacén: ya no sale ▼ por estar lleno. El ▼ del resumen cuenta igual.
- La reserva del Tesorero usa también la producción de verdad para decidir qué recursos enseña.

## [0.126.1] — 2026-11-03 · El mundo 3D, sin reservar memoria en cada fotograma · sin cambio de contrato

Petición de Víctor (2026-11-03): quitar los tirones sueltos de la vista 3D del mundo. Medido en la partida real, en camp-1 con unas 52 columnas
a la vista, con un perfil de reservas de memoria (Chrome sin ventana con la tarjeta, por el protocolo de depuración):

- **La proyección del instante, sin rehacerla entera.** Mientras algo marcha, la vista pedía en cada fotograma (cada 15 ms) la proyección
  completa del juego solo para mover las columnas: unos 75 MB/s de basura. Ahora (`moverAlInstante`, `motor/proyeccion.ts`) se parte de la
  última proyección y solo se recolocan las columnas y caravanas que andan, propias y ajenas. Las ajenas siguen moviéndose en cada fotograma
  con tu columna parada (lo de la 0.105.0). El modo mapa mira si algo anda en la última proyección, sin rehacerla.
- **La niebla** comparaba lo explorado juntando sus dos cadenas enormes en cada fotograma (6 MB/s); ahora las compara tal cual.
- **Los trozos de árboles, matas, suelo y paisaje** rehacían su lista (cientos de claves) en cada fotograma; ahora solo si falta algo, el
  héroe se movió un cuarto de unidad o cambió el alcance, la carga o los claros.
- **Las figuras de las columnas:** sin claves de texto por pieza, sin copias de matrices, y una columna quieta no se recoloca.
- **Antes → después:** memoria reservada en reposo 145 → 17 MB/s; estado por fotograma 0,7-1,5 → 0,13-0,32 ms; JS por fotograma (media)
  5,8-9 → 4,3-5,4 ms; fotogramas con más de 10 ms de JS, de 46-135 a 25-69 de cada 600. Detalle en `docs/Mundo_3D.md`, «Rendimiento (0.126.1)».

## [0.126.0] — 2026-11-03 · La vista de caravanas, rehecha: lista y ficha · sin cambio de contrato

Petición de Víctor (2026-11-03), en Mercado → Caravanas:

- **Lista y ficha.** A la izquierda (un cuarto del ancho) la lista de la flota con lo mínimo: dónde está o adónde va, el candado si está reservada,
  los carros que tiran y la barra de carga. Un clic la abre a la derecha (tres cuartos). La lista se queda a la vista al bajar por la ficha.
- **Solo se maneja la que está en la plaza.** De las que andan fuera se ve dónde están («En aldea agrícola», «En pueblo Cantera», «Hacia Cnosos»,
  «Volviendo a…», «Con un ejército») y nada de dentro. Las aparcadas aquí por un ejército siguen con su carga y «Enviar al origen».
- **Carros en huecos**, como la tropa de «Salir al mundo»: tipo, animal y lo que carga. «+» abre debajo la elección del carro y su animal (con
  su coste; lo que no llega, en rojo) y «Agregar» compra los dos a la vez (`agregarCarroCaravana` y `comprarAnimalCaravana` del carro nuevo); hecho,
  el panel se cierra. Un clic en un carro sin animal deja comprárselo, y en uno con animal, pasarlo a otra caravana parada.
- **Escolta en huecos**: las escuadras tuyas (con ✕ para retirarlas), las de otros residentes, «+» para ceder una y la barra del Liderazgo de
  escolta con lo que han puesto los demás.
- **Viaje o Encargo**: dos pestañas, y solo se ve la elegida. Con encargo en marcha, solo el encargo; sin cargo para dar encargos, solo el viaje.
- **Fuera lo que no se puede usar**: el carro reforzado no sale sin Carpintería, ni el «+» con la flota al tope de carros, ni los controles a
  quien no reside en la plaza.
- Banco: `pruebas/hud/?ventana=caravanas`, con una flota de mentira (en la plaza, de camino, en una aldea y un casco vacío).

## [0.125.1] — 2026-11-03 · Las columnas del mundo 3D, en mallas instanciadas · sin cambio de contrato

Petición de Víctor (2026-11-03): mejorar el rendimiento de la vista 3D del mundo. Medido en la partida real, en camp-1, con unas 50 columnas
de bots a la vista (RTX 4080 SUPER):

- **Una llamada de dibujo por pieza, no por figura.** Cada soldado, jinete o carro eran de 4 a 10 mallas sueltas, todas con sombra: con 50
  columnas, unas 1.000 piezas y unas 2.100 llamadas de dibujo por fotograma. Ahora todas las figuras van en una malla instanciada por pieza y
  material (`Tropel`, `mundo3d/figuras.ts`), que se rellena en cada fotograma. Se ven igual.
- **Antes → después**, zoom normal y carga 320: llamadas de dibujo 2.100 → 224; mandar el dibujo (CPU) 13 → 3 ms; tarjeta 10 → 3,2 ms
  (mediana); de 37-60 FPS con tirones de 45-85 ms a un fotograma que cuesta unos 3,5 ms. Detalle en `docs/Mundo_3D.md`, «Rendimiento (0.125.1)».

## [0.125.0] — 2026-11-03 · El blasón avisa de la subida y la barra del Almacén va sola · sin cambio de contrato

Peticiones de Víctor (2026-11-03):

- **La subida, a la vista.** Cuando la plaza cumple todo lo del nivel siguiente, el medallón del nivel en el blasón parpadea con un halo dorado
  y lleva un «!» ámbar que late (antes, un brillo suave y una flecha verde que no se notaban). Solo lo ve quien puede pedir la subida, el
  Gobernador; los demás de la Facción ven el medallón quieto.
- **La barra del Almacén va sola** mientras el jugador no elija: enseña lo que tiene la plaza (más de 0), hasta 8, en el orden en que llegó. Un
  recurso nuevo entra al final si hay sitio (comprar cobre lo pone el quinto), uno que se acaba sale, y con 8 a la vista el noveno espera a que
  salga otro. En cuanto el jugador pone o quita uno en la ventana del Almacén, manda su elección (la misma en todas sus plazas) y la barra deja
  de cambiar sola; «Que vaya sola» la devuelve al modo automático. La elección se guarda en otra clave
  (`bronzeage:barra-almacen-elegida`), así que todos empiezan en automático. Prueba en `pruebas/barraAlmacen.test.ts`.

## [0.124.0] — 2026-11-03 · El territorio sobre el relieve, solo caminos de tierra y el camino por la plaza · sin cambio de contrato

Peticiones de Víctor (2026-11-03), en el mundo 3D:

- **El territorio se nota.** Las zonas de influencia llevan un relleno suave del color de su Facción sobre el suelo (`mundo3d/territorio.ts`),
  como el del 2D: la tuya al 18 % con su zona fusionada, las ajenas al 13 %, con una franja de 4 u algo más marcada por dentro del borde. El
  suelo lo mezcla antes de la luz, así sigue las laderas. Un color oscuro (el negro) tiñe hasta 1,6 veces más, para que no parezca la sombra de
  una nube. Árboles, matas y agua quedan con su color.
- **Solo caminos de tierra.** En la Edad del Bronce no había calzadas: el escalón más alto de la red de caminos se pinta como camino de tierra
  (dos rodadas), del mismo ancho. Se quitó la textura de adoquines.
- **El camino pasa por la plaza.** Dos caminos que se encuentran en una plaza llegan del servidor como un solo tramo, y el suavizado le cortaba
  la esquina por dentro de la ciudad, sin tocar la maqueta. Ahora el tramo se parte en cada plaza, pueblo o campamento y cada trozo se suaviza
  aparte (`suavizarCamino(puntos, fijos)`).
- **Fronteras más finas.** La raya discontinua de la frontera pasa de 0,24 a 0,12 u y la de tu zona de 0,36 a 0,18 u.

Docs: `docs/Mundo_3D.md` («Territorio y caminos (0.124.0)»).

## [0.123.0] — 2026-11-03 · Respuesta inmediata al construir, Tecnología en la Facción y aviso al guardar el loadout · sin cambio de contrato

Peticiones de Víctor (2026-11-03):

- **Construir responde al momento.** Pasaban segundos entre pulsar un botón de construcción y ver algo en la interfaz. El motor atiende la orden en
  cuanto llega; en el cliente, los paneles esperaban a que se rehicieran el plano 2D y la vista 3D (las mallas de los edificios), y el botón no
  decía nada mientras tanto. Ahora:
  - el botón pulsado (construir, mejorar en la ficha, mover o quitar de la cola, pedir la subida) late en dorado hasta que llega la respuesta;
  - los paneles se pintan primero y la plaza se dibuja en el fotograma siguiente (`programarDibujoPlaza`; varios refrescos seguidos se juntan
    en un solo dibujo);
  - la consola dice cuánto tardó cada parte (`[plaza] anadirEdificioManualmente: motor … ms · proyección y paneles … ms · vista 3D … ms`), para
    saber dónde mirar si sigue tardando.
- **Tecnología, en la ventana de la Facción.** Las tecnologías afectan al jugador a través de su Facción: el botón «Tecnología» de la barra de
  arriba se quita y su contenido pasa a ser una pestaña de la Facción, entre Plazas y Tablón, con las filas como tarjetas y los botones a su tamaño.
- **«Loadout guardado».** En la ventana de salir al mundo, «Guardar loadout» no decía nada cuando salía bien: ahora sale el aviso. Y al guardar ya
  no se arrastran del loadout viejo las escuadras que el héroe ya no tiene (tropa prestada devuelta), que hacían que el motor lo rechazara entero.

## [0.122.0] — 2026-11-03 · Pagar a un mercenario desde dentro del campamento, con el almacén personal o el carro · contrato 2b2c2a58

Petición de Víctor (2026-11-03): poder pagar un contrato de mercenario desde dentro del campamento con el almacén personal o el carro. El motor
lo hace desde 2b2c2a58 (contrato 0.10.0): `OrdenContratarMercenario.pagar_con` y `OrdenProrrogarContrato.pagar_con`.

- **Contrato regenerado** desde el motor 2b2c2a58 (`src/contrato/REVISION`): solo cambia `orders_pb.ts` (los dos `pagarCon`).
- **El tablón de mercenarios elige con qué se paga**, como el mercado del campamento (`fuentesDePago` en `ui/columnaQuePaga.ts`): quien reside
  en el campamento paga con su almacén personal o con el carro que lleva (el de su columna, a la puerta, o, dentro sin columna, el que trajo al
  entrar); de visita, con el carro de su columna. Si hay dos, la píldora de arriba del tablón es un selector «Pagar con» con el oro de cada uno;
  sin elegir, va lo que el motor usa por defecto. Las tarifas que no alcanzan y el motivo del botón miran el oro de lo elegido. Se acaba el
  «sin columna» dentro de tu residencia.
- **La firma manda `pagarCon`** con lo elegido. La prórroga (Facción › Mercenarios) va sin él: el motor cobra del carro de la columna o, dentro
  del campamento donde resides, del almacén personal; su ayuda lo dice.
- Pruebas: `pruebas/mercenariosPago.test.ts` (con qué se paga dentro, a la puerta y de visita) y `pruebas/ordenes.test.ts` (`pagarCon` en la
  orden). El banco de mercenarios lleva `?residente=1`.
- Docs: `COMANDOS.md`.
## [0.121.1] — 2026-11-03 · El humo, en bocanadas suaves · sin cambio de contrato

- Las bocanadas de humo del mundo 3D (0.120.0) parecían piedras grises: ahora son bolas más redondas, más claras y con el borde desvaído.

## [0.121.0] — 2026-11-03 · El tooltip de los recursos de arriba se abre hacia abajo · sin cambio de contrato

Petición de Víctor (2026-11-03): en la barra de Población, Almacén y Estado (arriba desde 0.112.0), el tooltip de cada recurso se abría hacia
arriba y se salía de la pantalla; ahora se abre hacia abajo.

## [0.120.0] — 2026-11-03 · El mundo 3D con vida: nubes, viento, humo y pájaros · sin cambio de contrato

Petición de Víctor (2026-11-03): «mejorar la vista de mundo en general».

- **Sombras de nubes** que pasan despacio sobre el suelo, el agua y los bosques.
- **Viento**: las copas de los árboles se mecen un poco, cada una a su ritmo.
- **Humo** que sube de las plazas (más columnas cuanto más nivel), los pueblos, las avanzadas en pie y los fuegos de los campamentos.
- **Pájaros**: bandadas que dan vueltas cerca del héroe, aleteando y planeando.
- Todo se mueve en el sombreado: el JS de cada fotograma no cambia y son dos mallas más.
- Código: `mundo3d/vida.ts` (nuevo), `niebla.ts` (las nubes), `especies.ts` y `arboles.ts` (el viento). Pruebas en `pruebas/vegetacion.test.ts`.
  Documentado en `docs/Mundo_3D.md`, «El mundo con vida».

## [0.119.0] — 2026-11-03 · Arreglo: el almacén de los pueblos extractores salía vacío · sin cambio de contrato

Fallo que vio Víctor (2026-11-03) en una partida local: el almacén de la cantera de Ugarit salía siempre «Vacío», aunque en el motor tenía
380 de piedra.

- El motor manda el almacén de un extractor en `Pueblo.almacen_local`, sin el nombre del recurso (solo la aldea llega por recurso, en
  `almacen_por_recurso`). La proyección lo guardaba con la clave vacía, y la placa del almacén, el resumen y el acarreo del pueblo quitan las
  claves vacías: lo daban por vacío. Ahora se guarda con el recurso del extractor (`recursoDeExtractor` en `motor/proyeccion.ts`: cantera,
  piedra; mina, oro; minaCobre, cobre; minaEstano, estaño; minaHierro, hierro; el `produccionBase<Recurso>` de cada uno en el catálogo).
- Pruebas en `pruebas/almacenPueblo.test.ts`.
## [0.118.0] — 2026-11-03 · Suelo con vegetación y siete especies de árbol en el mundo 3D · sin cambio de contrato

Petición de Víctor (2026-11-03): «mejorar el piso, con vegetación y diferentes tipos de árboles».

- **Suelo**: verde de pasto donde el suelo es fértil (la fertilidad del artefacto), pajizo donde no, por manchas; un grano fino que de cerca
  quita lo liso.
- **Siete especies de árbol**: encina, olivo, pino piñonero, ciprés, abeto, palmera y álamo, según la altura y el agua cercana (álamos y
  palmeras en las riberas, pinos en la costa, abetos en la montaña). Los bosques van por manchas de una especie con otras sueltas.
- **Vegetación baja** cerca del héroe (hasta 48 u): hierba por matojos, flores por manchas en los prados, matas de monte bajo, juncos en la
  orilla y piedras en las laderas. La hierba, las flores y los juncos se mecen con el viento.
- Coste en el banco: 1,30 M triángulos frente a 0,95 M y 622 mallas frente a 438; el JS de cada fotograma no cambia. De lejos, las copas
  redondas de cuatro especies van en una sola malla.
- Código: `mundo3d/especies.ts`, `matas.ts` y `ruido.ts` (nuevos); `arboles.ts` (una malla por especie, agua cercana), `terreno.ts` (color
  por fertilidad y grano), `fuente.ts` (`fertilidadEn`). Pruebas en `pruebas/vegetacion.test.ts`. Documentado en `docs/Mundo_3D.md`.

## [0.117.0] — 2026-11-03 · Los puestos del mercado como tiendas y las puertas de muralla entre dos torres · sin cambio de contrato

Peticiones de Víctor (2026-11-03): que los puestos de mercado de más allá del nivel 1 sean tiendas (los de varias celdas, varias tiendas con
varias puertas o una tienda grande), y que las puertas de muralla sean puertas de verdad con una torre a cada lado, también en la empalizada.

- **Puestos de mercado** (`ciudad3d/modelos.ts`): en una plaza de nivel 1 siguen siendo tenderetes. Del nivel 2 en adelante, cada celda es una
  tienda con su cuerpo al fondo, su portal, el mostrador sacado a la calle, el toldo sobre postes y tinajas o cestos delante; de barro y paja en
  el 2 y de adobe, piedra o palacio (una o dos plantas) del 3 al 5. Un puesto de varias celdas puede ser, fijo por puesto, una tienda grande
  con el portal en medio, dos mostradores y un pórtico corrido (de columnas en el 4 y el 5).
- **Abren a la calle**: `ciudadEnVista` mira las celdas vecinas del trazado a cada lado largo del puesto y apunta en `EdificioEnVista.frente` el
  que da a una calle o un camino (si no se sabe, a suertes).
- **Puertas de muralla entre dos torres** (`ciudad3d/murallas.ts`): las celdas de muro que tocan el paso llevan la torre de la puerta, más alta
  que el muro. En la empalizada, dos torres de madera unidas por una pasarela; en el nivel 2, torres cuadradas de piedra y adobe que salen del
  muro, y el paso con jambas, dintel, hojas y el muro por encima; en el nivel 3, torres macizas más altas a los lados de la puerta de los Leones.
  Van con los ejes de la celda (en una esquina no salen de ella) y solo donde la celda toca el paso. El motor no cambia.
- **Un puesto de mercado de una plaza de nivel 2 o más nunca se queda en tenderete** (`estiloDe`): puede ir un estilo atrás, como las casas,
  pero no por debajo del 2.
- **Arreglo: la muralla de una plaza se dibuja de vecina en vecina** (`ciudadEnVista`). El motor manda las celdas en el orden de sus obras y
  puede llevar una torre al final de la lista; el cliente las encadenaba en ese orden, así que el anillo salía abierto, con un muro tendido de
  punta a punta por dentro de la plaza y la puerta con una sola torre. Ahora el dibujo las encadena como la empalizada del campamento
  (`anillosDe`, que pasa a `estado.ts`) si hacen un solo anillo; lo levantado y lo mejorado sigue el orden del motor.
- Pruebas en `pruebas/ciudad3d.test.ts`: las tiendas no salen de su huella en ninguna forma, estilo ni lado; el toldo cae del lado de la calle;
  en la ciudad del banco, el frente de cada puesto da a una calle; un puesto de nivel 2 o más no es tenderete; la muralla de la ciudad del
  banco sale cerrada y de vecina en vecina; y en el pueblo y la ciudad, en cada nivel de muralla, una torre a cada lado del paso, más alta que
  el muro y dentro de su celda.
- Docs: `Ciudad_3D.md`.
## [0.116.0] — 2026-11-03 · Sin velo sobre el blasón y la barra de arriba, con sus letreros debajo · sin cambio de contrato

Peticiones de Víctor (2026-11-03):

- El degradado oscuro del borde de arriba de la plaza (la barra del jugador) queda por detrás del blasón y de la barra de Población, Almacén y
  Estado, que ya no se leen con velo (`.plaza-3d > .jugador-barra`, z-index 2).
- En la barra de arriba, los letreros «Población», «Almacén» y «Estado» van por debajo de cada placa, y la raya de color también abajo. La barra
  sube a la altura del blasón.

## [0.115.0] — 2026-11-03 · Construcción sin la pestaña «Todos» · sin cambio de contrato

Petición de Víctor (2026-11-03): en el cajón de Construcción ya no está la pestaña «Todos». Siempre hay un tipo elegido; al abrir, el primero que
tiene algo que construir (`grupoConstruir`, ui/panelObras.ts).

## [0.114.0] — 2026-11-03 · La plaza sin «Ejércitos», con el blasón arriba del todo y «Salir al mundo» abajo a la izquierda · sin cambio de contrato

Petición de Víctor (2026-11-03, 13:29):

- **La barra del jugador, sin el nombre del héroe ni «Dentro de…»** en la plaza, el campamento y el pueblo: el blasón ya dice dónde estás. Lo que
  avisa de peligro (te persiguen, estados) sale bajo la barra de Población, Almacén y Estado.
- **El blasón y lo que cuelga debajo** (obras, subida) suben arriba del todo.
- **Población, Almacén y Estado** a la altura del blasón, a su tamaño (ya no estiran) y centrados en el hueco hasta los botones del jugador. Si no
  caben, el Almacén pasa a dos filas y, más estrecho, a una fila suya debajo. Se mide dónde acaba (`--pie-fin`) y lo que ocupan los botones
  (`--botones-ancho`) para que ventanas, ocupación y avisos vayan debajo.
- **Fuera el botón «Ejércitos»** y su panel. Lo que hacía (unirse con tropa del campamento a un ejército de tu Facción que pasa cerca,
  `unirseAEjercito`) sale ahora como icono del riel **solo cuando se puede** (`ejercitosParaUnirse`: resides, tienes tropa libre, la columna
  admite y está a `radioReabastecimiento` o menos), y su ventana enseña solo esos ejércitos.
- **«Salir al mundo», abajo a la izquierda** (en móvil, encima del riel). El misiones sube a ras de la barra del jugador. El cajón de
  Construcción queda entre el botón y el minimapa.

## [0.113.0] — 2026-11-03 · Agua de verdad en el mundo 3D · sin cambio de contrato

Petición de Víctor (2026-11-03): «hay que mejorar la vista del agua, q no solo sea el piso pintado de azul».

- **Mar y lagos**: una lámina de agua transparente a su nivel, sobre un fondo que baja desde la orilla (nada junto a ella, 31 m a 6 u). Turquesa
  donde cubre poco, azul hondo mar adentro, con olas que se mueven, brillo del sol, el cielo reflejado al mirar de lado y espuma en la orilla.
- **Orilla suave**: la costa ya no sigue los dientes de las muestras de agua; la tierra baja hacia el agua sin hundirse.
- **Ríos**: la misma agua, somera en los bordes y honda en medio, con la corriente bajando río abajo; la orilla de tierra mojada se desvanece
  hacia fuera en vez de ser una raya marrón.
- El clic y lo que se pone encima del agua van a la altura de la lámina; todo sigue bajo la niebla de guerra.
- Junto al mar, unos 0,1 M triángulos más (0,81 M frente a 0,71 M); el mismo tiempo de construcción y el mismo coste por fotograma.
- Código: `mundo3d/agua.ts` (nuevo), `terreno.ts` (fondo y lámina por tesela), `paisaje.ts` (ríos), `niebla.ts` (`parchear`, para los materiales
  que ya cambian su sombreado). Pruebas en `pruebas/agua.test.ts`. Documentado en `docs/Mundo_3D.md`, «El agua».

## [0.112.0] — 2026-11-03 · La barra de Población, Almacén y Estado, arriba al centro · sin cambio de contrato

Petición de Víctor (2026-11-03): la barra de Población, Almacén y Estado sube arriba y ocupa el hueco entre el blasón y el panel de misiones.

- **Arriba al centro** (`.plaza-3d .asent-pie`): de la columna del blasón a la de las misiones (`--der-ancho`), en una sola fila: Población y Estado a
  su tamaño y el Almacén estira lo que sobra; si sus recursos no caben en una fila (pantallas medianas), van en dos iguales (`--n`, `--n2`, consulta
  de contenedor). En móvil va a todo lo ancho bajo la barra del jugador y el blasón y «Salir al mundo» bajan.
- **Lo demás se pone debajo**: su alto se mide (`vigilarPieArriba`, ui/hudPlaza.ts, en `--pie-arriba`) y las ventanas, la franja de ocupación, el
  aviso de batalla del pueblo y los avisos flotantes empiezan bajo ella. Abajo solo queda el riel (o el cajón de Construcción). Vale también para el
  campamento y el pueblo, que usan el mismo esqueleto.

## [0.111.0] — 2026-11-03 · Distancia de carga del mundo, ajustable · sin cambio de contrato

Petición de Víctor (2026-11-03): que el mundo no se cargue entero, sino hasta una distancia que sea un valor de configuración.

- **Distancia de carga** en el botón de capas del modo mundo, apartado «Vista»: un deslizador de 100 a 480 u que se recuerda en el navegador.
  De serie, 320 u, lo que se cargaba antes.
- Hasta ahí se construyen el suelo, el paisaje, los árboles y las rayas, como antes, y ahora también las maquetas (plazas, pueblos, avanzadas,
  campamentos…), las columnas y caravanas ajenas con sus rutas y los nombres, que antes se ponían en todo el mundo conocido.
- La bruma acaba justo donde acaba lo cargado: alejado ya no se ve el borde del suelo.
- Con menos carga, el suelo fino llega menos lejos. En el banco, con el héroe solo: 0,93 M triángulos y 11.800 árboles con 320 u; 0,61 M y
  10.400 con 160 u; 0,47 M y 7.700 con 100 u. Con la cámara a 30° apenas cambia lo que se ve.
- El banco del mundo 3D acepta `?carga=N`.

## [0.110.0] — 2026-11-03 · Construcción en un cajón bajo la barra, mejorar en la ficha y solo lo que se puede hacer · sin cambio de contrato

Peticiones de Víctor (2026-11-03, 12:55), con la premisa «si no lo puedo hacer, para qué lo muestro»:

- **Construcción sale del riel como cajón** (`htmlCajonConstruir`, main.ts): al pulsarla, el riel se esconde y en su sitio sale el cajón con
  «← Volver», la auto-construcción y la rejilla de construir por tipos; la barra de Población, Almacén y Estado sube con él (`.plaza-3d.construyendo`,
  `--riel-alto`). Ya no hay ventana de Construcción.
- **Solo quien puede tocarla ve la construcción**: el botón de Construcción, el cajón y la auto-construcción salen solo al Gobernador o al
  Maestro de Obras de la plaza (el motor autoriza `AlternarAutoConstruccion` y la cola con `Cargo(GOBERNADOR_O_MAESTRO)`; el Rey sin uno de
  esos cargos no puede).
- **Obras bajo el blasón con su barra**: el panel de obras en marcha (`htmlObrasHud`) lleva la barra de avance estimada y el tiempo que queda de
  cada obra, y la cola en casillas numeradas; con cargo, al pasar por una casilla salen ◀ ✕ ▶. Ya no abre Construcción.
- **Mejorar, en la ficha del edificio** (`ui/vistaCiudad.ts`): con cargo, «Mejorar a N+1» con el coste en chips (en rojo lo que falta) y el tiempo
  de obra; si la plaza, el edificio que pide o la tecnología no llegan, no sale. Durante la obra o la mejora, su barra y lo que queda. Sin cargo,
  la ficha ya no dice «es cosa del Gobernador»: solo informa. La lista de Edificios de Construcción desaparece.
- **Solo lo que se puede hacer**: en el riel ya no salen Taberna ni Mercado con candado (salen al tener el edificio activo), y en construir no
  salen los edificios que el cliente sabe que no se pueden pedir (único ya levantado, nivel de plaza, tecnología, nivel de Facción, capital).
  Lo que no se puede pagar todavía sí sale, con el coste en rojo.
- Bancos: `pruebas/hud/?construir=1` (el cajón) y `?ficha=mejora|activo|obra` (la ficha); `pruebas/plaza/` enseña la rejilla de construir.

## [0.109.0] — 2026-11-03 · Botón de capas: quitar los nombres de los nodos, fertilidad y parcelas de bosque en el modo mapa · sin cambio de contrato

Petición de Víctor (2026-11-03): que los nombres de los nodos se puedan quitar en el mapa de mundo, y que el modo mapa tenga una capa de
fertilidad y otra de parcelas de bosque que se pongan y quiten, solo sobre lo que ya se vio alguna vez.

- **Botón de capas** encima del zoom, en el modo mundo y en el modo mapa: abre una lista de casillas. Lo marcado se recuerda en este navegador
  y vale en las dos pantallas.
- **Nombres de los nodos** (puestos de serie). Quitados, el mundo 3D no pone los de los nodos cercanos (la vista previa de fundar sigue
  nombrando los de su zona) y el modo mapa no los escribe bajo los iconos.
- **Fertilidad del suelo** (modo mapa): de óxido a ocre donde no llega a la fertilidad que pide la aldea agrícola, y de paja a verde hondo
  desde ella; el salto de color marca dónde cabe una aldea. Leyenda con la rampa y el corte.
- **Parcelas de bosque** (modo mapa): cada parcela con su círculo de 4 u, más llena cuanto más densa; verde libre, ámbar con Leñera, rojo en
  la zona de otra Facción.
- Las dos capas van encima de la niebla pero solo sobre las celdas exploradas alguna vez; lo no explorado sigue tapado.

## [0.108.0] — 2026-11-03 · El campamento y el pueblo a pantalla completa, y pagar mercenarios con el carro de la columna · sin cambio de contrato

Peticiones de Víctor (2026-11-03): el campamento de mercenarios, los pueblos y las aldeas con la vista 3D a pantalla completa como la plaza, y
mercado, tropa, mercenarios y taberna a pantalla completa; y un fallo: al pagar a un mercenario no se veía el oro del carro.

- **Campamento, pueblo y aldea con el esqueleto de la plaza** (`.plaza-3d`): la escena 3D llena la pantalla; arriba a la izquierda, un blasón
  con el icono del sitio (`ui/hudInterior.ts`); al borde derecho, el rastreador de misiones; abajo, el pie y el riel (como la plaza desde 0.104.0);
  el minimapa en la esquina. Las pestañas de antes son ventanas del riel, con el mismo contenido: en el campamento Resumen, Tropa, Mercado,
  Mercenarios, Fondo y Taberna (Tropa, Mercado, Mercenarios y Taberna a pantalla completa); en el pueblo Resumen, Guarnición, Acarreo y Carga.
  Un clic en una pieza del campamento abre su parte; Esc o ✕ cierra la ventana. Ninguna abierta al entrar.
- **El pie del campamento**: tu almacén personal (si resides allí) y el carro que llevas, cada uno solo si lleva algo. El del pueblo, su almacén.
- **Pagar a un mercenario**: el tablón leía el carro propio del héroe (`heroe.carro`), pero el motor cobra la tarifa del carro de la columna en la
  que vas (`columna_que_lleva`). Ahora el tablón cuenta el oro de esa columna (`ui/columnaQuePaga.ts`), dentro de visita o a la puerta. Dentro de
  tu residencia no vas en columna y el motor no deja contratar: el tablón lo dice («sin columna») y el botón explica que hay que salir a la puerta
  con la columna. Pruebas en `pruebas/mercenariosPago.test.ts`; el banco de mercenarios lleva el oro en la columna.
- `ui/pueblos.ts` separa las partes del pueblo (`pestanasDePueblo`) de lo que va dentro (`htmlCuerpoPueblo`).
- Docs: `Diseno_Interfaz.md`.
## [0.107.0] — 2026-11-03 · La barra del Almacén con 8 recursos elegidos y su ventana con la producción · sin cambio de contrato

Petición de Víctor (2026-11-03): que la barra de abajo enseñe como mucho 8 recursos, elegidos por el jugador en un panel de Almacén que se
abre con un clic en esa barra, a pantalla completa, y que se lleve la producción.

- **La placa Almacén de la barra de abajo lleva como mucho 8 recursos**, los que elijas y en tu orden, también si están a 0. De partida:
  trigo, madera, piedra, cobre, estaño, oro, lingote de bronce y ganado. Ahora cabe en una fila también a 1280 px.
- **Un clic en la placa (o Intro con el foco en ella) abre la ventana Almacén**, a pantalla completa como Mercado y Taberna. A la izquierda,
  «En la barra de abajo», con todos los recursos de la plaza para poner o quitar, con un contador «5/8» (con 8, avisa de que hay que
  quitar uno antes), el almacén con su neto por minuto y la extracción. A la derecha, los talleres.
- **La producción sale de Construcción**: el plegable Producción ya no está allí, solo en el Almacén.
- La elección se guarda en el navegador (`localStorage`), igual para todas tus plazas. El motor no guarda nada de esto.
- El banco `pruebas/hud/?ventana=almacen` abre la ventana de verdad.

## [0.106.0] — 2026-11-03 · Mercado y Taberna de la plaza a pantalla completa · sin cambio de contrato

Petición de Víctor (2026-11-03, tercer punto del frente de interfaces): mercado, tropa, mercenarios y taberna a pantalla completa. Aquí van los
dos de la plaza. Tropa y Mercenarios son del campamento y llegan cuando pase al esqueleto de la plaza.

- **Las ventanas Mercado y Taberna ocupan toda la pantalla**, de la barra de arriba al riel, que se queda a la vista para cambiar de ventana.
  Mientras están abiertas tapan el blasón, la barra de Población, Almacén y Estado y el minimapa. Se cierran como siempre (✕, Esc o su icono).
- **Con 1000 px de ancho o más, el contenido va en dos columnas**: en Órdenes, la boleta a la izquierda y las órdenes en pie a la derecha; en
  Trueques, los trueques en curso y cerrados a la izquierda y el formulario de proponer a la derecha; en la Taberna, Mirada e Informe a la
  izquierda y tus Miradas e Informes a la derecha. Las caravanas van en rejilla, una tarjeta al lado de otra.
- En una ventana más estrecha nada cambia: las columnas son `display: contents` y se apilan como antes (vale para cuando estos paneles se usen
  en el campamento o en otra ventana).
- El banco `pruebas/hud/` abre Mercado y Taberna a pantalla completa (`?ventana=mercado`).
## [0.105.0] — 2026-11-03 · El mundo sin saltos y el acarreo dentro hasta que sale · sin cambio de contrato

Fallos que vio Víctor (2026-11-03): con 40-50 héroes en marcha, tras un rato las columnas y caravanas iban a saltos; y las miniaturas de
acarreo se veían en el mundo mientras estaban dentro de su pueblo.

- **Lo ajeno anda sin saltos.** Con tu columna parada, las columnas y caravanas de otros solo se recolocaban cuando llegaba algo del servidor
  (medido con 45 cuentas de prueba: 1,5 veces por segundo, a saltos de casi 1 u). Ahora, mientras van por su plan (`enMarcha`), se recolocan
  en cada fotograma como las tuyas.
- **Las rutas no se vuelven a trazar cada vez que algo avanza**: se trazan una vez y se acortan por delante. Con 30 carros de acarreo en marcha,
  el peor fotograma baja de 50 a 20 ms. Las rutas de lo que está más allá de lo que se carga no se pintan.
- **El carro de acarreo no está en el mapa mientras carga dentro de su pueblo**: solo se ve cuando sale lleno, y a la vuelta. En general, de
  tus caravanas solo se ven las que van de camino o están aparcadas en el campo; las que esperan dentro de su plaza o de una parada, no. En
  el mundo 3D y en el modo mapa.
- Los nombres sobre el mundo se colocan sin recolocar la página en cada fotograma; los refrescos por cambios del servidor ya no se retrasan
  sin fin cuando llegan muchos seguidos; el almacén guarda solo los últimos 500 hechos.
- Banco del mundo 3D: `?acarreo=N` pone N carros de acarreo en marcha, para medir. Pruebas de lo que anda, de qué caravanas se ven y del
  trazado de las rutas.

## [0.104.0] — 2026-11-03 · El riel de la plaza, debajo de la barra de abajo · sin cambio de contrato

Petición de Víctor (2026-11-03, segundo punto del frente de interfaces): mover el riel de botones de la izquierda debajo de la barra central
inferior (Población, Almacén y Estado).

- **El riel es ahora una fila de iconos al pie de la pantalla**, centrada con la barra de Población, Almacén y Estado, que sube para dejarle
  sitio. El nombre de cada ventana sale encima del icono al pasar el ratón. La ventana elegida se marca con una raya dorada abajo.
- **Debajo del blasón solo quedan las obras en marcha** (y la subida en curso).
- Las ventanas y la columna izquierda descuentan la altura del riel para no meterse debajo.
- Va con las clases comunes `asent-*`: el campamento y los pueblos lo tendrán igual cuando pasen al esqueleto de la plaza.
- Banco nuevo `pruebas/hud/` con el esqueleto de la plaza (`?ventana=mercado` abre una ventana, `?3d=1` pone la ciudad en 3D, `?fondo=<url>`
  una imagen de fondo).

## [0.103.0] — 2026-11-03 · La ventana de Diplomacia se adapta a la pantalla · sin cambio de contrato

Petición de Víctor (2026-11-03, primer punto del frente de interfaces): que la diplomacia se adapte al tamaño de la pantalla.

- **Ocupa todo el ancho de la ventana de la Facción.** Antes el centro se quedaba en 960 px aunque sobrara pantalla. Ahora la ficha va en el
  centro y la lista de Facciones a la derecha, a toda la altura, y cada columna se desplaza por su cuenta.
- **El formulario de proponer** va en una rejilla con un rótulo sobre cada campo (A, Qué, Tributo, Por minuto). El tributo solo aparece al
  elegir vasallaje. Los campos de anexión y fusión son más bajos.
- **Pantallas medianas y bajas** (afecta a toda la ventana de la Facción): por debajo de 1280 px el panel de la izquierda se estrecha y el
  escudo se achica; por debajo de 1100 px los datos de la Facción pasan a filas «rótulo … cifra» y la Liga se apila. Con menos de 800 px de
  alto, escudo y pestañas más bajos. Por debajo de 900 px todo va en una columna, con la lista de Facciones arriba en una franja.
- Banco nuevo `pruebas/diplomacia/` (`?elegida=fac-2` para ver otra Facción), sin servidor.

## [0.102.0] — 2026-11-02 · Pantallas de carga con consejos · sin cambio de contrato

Petición de Víctor (2026-11-02): pantallas de carga entre la vista del mundo y las de dentro, con consejos del juego e imágenes tomadas de la
mesa. Es todo del cliente: el motor no guarda ni sirve nada de esto.

- **Al pasar del mundo a una plaza, un campamento o un pueblo, al volver al mundo y al entrar en la partida**, sale una pantalla de carga:
  la imagen del consejo a pantalla completa, el consejo centrado en el cuarto inferior sobre un fondo opaco que se aclara hacia las orillas,
  y abajo lo que se está haciendo («Entrando en Pesinunte», «Saliendo al mundo») con la barra de carga.
- Dura lo que tarde en pintarse la vista nueva (el mundo en 3D baja el relieve y arma el terreno) y como poco 2,2 s, para leer el consejo.
  No repite el mismo consejo dos veces seguidas, tampoco al recargar.
- **Los consejos están en un archivo del cliente**, `public/carga/consejos.json`, con sus imágenes en `public/carga/img/`. Se lee al jugar,
  así que se cambia sin recompilar. Cada consejo dice en qué vistas sale (mundo, plaza, campamento o pueblo) y se puede apartar sin borrarlo.
  Lo editará una página nueva del cliente de administración, como la de misiones.
- De salida, 19 consejos y 12 imágenes: seis de la mesa de escalas 3D del motor y seis de la vista 3D de la plaza.
- Código en `src/ui/pantallaCarga.ts`; la abre el router de pantallas. Formato del archivo en `docs/Pantallas_De_Carga.md`. Pruebas de la
  elección del consejo y de que el catálogo que va con el cliente vale (ids únicos, vistas válidas, imágenes que existen).

## [0.101.0] — 2026-11-02 · Los pueblos y las aldeas en 3D · contrato 0.9.0 (`VRhino/BronzeAge@61366539`)

Petición de Víctor (2026-11-02): la vista 3D también dentro de los pueblos extractores y las aldeas agrícolas. El motor manda ahora su
planta a quien está dentro (`Pueblo.planta`, `trazado` y `nivel_madre`).

- **Dentro de un pueblo o una aldea, el centro es la vista 3D** y la planta en SVG queda de minimapa abajo a la derecha (un clic lleva la
  vista ahí). Cada pieza en su huella exacta; las casas, con el estilo de la plaza madre hasta el 3.
- **Modelos nuevos**: la bocamina de cada metal (un cerrillo de peñas con la entrada apuntalada, la escombrera y el mineral de su color) y
  la cantera (un crestón con dos gradas cortadas en piedra clara, los bloques sacados y su rastra).
- Al pasar el ratón, el nombre de la pieza; si lo están atacando, una franja roja arriba.
- Sin planta (un motor anterior) o sin WebGL, el anillo de huecos de siempre.
- Contrato regenerado desde el motor 61366539 (encima del e4923d4d de 0.100.0: solo añade la planta del pueblo).
- Banco: la cantera, una mina de cada metal y las aldeas de nivel 1 a 3; pruebas de las huellas y de que los modelos no salen de su parcela.

## [0.100.0] — 2026-11-02 · Nombre de caravana y carro en el campamento · contrato 0.8.0 (`VRhino/BronzeAge@e4923d4d`)

Tanda del motor del 2026-11-02 (aviso en `motor/aviso-tanda-2026-11-02.md`). Contrato regenerado desde e4923d4d.

- **Las caravanas tienen nombre** (`renombrar_caravana`, `Caravana.nombre`): en Mercado › Caravanas, un lápiz ✎ junto al nombre (para quien
  reside en su origen y está dentro). Intro o ✓ lo guarda; vacío la deja sin nombre; Esc o ✕ lo deja como estaba. Hasta 32 caracteres. El
  nombre sale también en «Lo que llevas», en la escolta y al mover un carro de una caravana a otra.
- **La Granja sale del menú de construir**: la ciudad solo tiene la de la fundación, que se sigue mejorando (el motor responde `obra.unico`).
- **Mercado del campamento: «Pagar con»** (`pagar_con`): el residente elige su almacén personal o el carro que lleva aquí (el de su columna o,
  dentro y sin columna, el suyo). Con el carro no se vende trigo y lo comprado va al carro. El visitante, como antes, con el carro.
- **Fondo de refundación**: el lado carro vale también dentro del campamento, con el carro que llevas; ya no hace falta pasarlo antes al almacén.
- El nombre de la plaza se corta en 32 caracteres, como el motor (antes el campo dejaba 40).
- Sin cambios: el ascenso de prueba de 10 minutos y los diez campamentos de bandidos por plaza ya se leen del motor.

## [0.99.0] — 2026-11-02 · Clic en la muralla para abrir Defensa · sin cambios de contrato (`VRhino/BronzeAge@a17f8536`)

- **Un clic en la muralla de la vista 3D abre la ventana Defensa**: un muro o una torre, en su subpestaña Muralla; la puerta, en Puerta.
  Hasta ahora solo se abría desde el riel. En una plaza ajena no se abre (Defensa no está de visita).
- Al pasar el ratón por la muralla, un tooltip con lo que es (Muralla, Puerta, Torre de la muralla) y su nivel, o «Sin levantar todavía».
- La vista 3D elige la pieza más cercana que toca el rayo, sea de un edificio o de la muralla (`MurallaElegida`, `alElegirMuralla`,
  `alPasarMuralla`); si no toca ninguna, la celda de muralla donde da en el suelo.

## [0.98.0] — 2026-11-02 · La plaza repartida por los bordes · sin cambios de contrato (`VRhino/BronzeAge@a17f8536`)

Petición de Víctor (2026-11-02): la interfaz del asentamiento metía demasiado en muy poco espacio. Se reparte por los bordes de la
pantalla y cada parte va en su propia ventana (`src/ui/hudPlaza.ts`).

- **El pie de la pantalla, en tres grupos separados por color**: **Población** (total frente al techo del nivel y cada clase frente a su
  sitio), **Almacén** y **Estado** (nutrición y mantenimiento en verde, ámbar o rojo). El detalle, al pasar el ratón.
- **El minimapa, abajo a la derecha y pegado a los bordes.**
- **El blasón lo reúne todo de la plaza**: el nombre se cambia ahí mismo con el lápiz ✎ (si resides en ella); la casa dice si resides
  aquí y abre la tarjeta de la residencia; la corona marca la capital y, al Rey, le deja designarla. El medallón del nivel abre «Subir de
  nivel» y brilla con una ⬆ cuando la plaza ya puede subir.
- **Un riel de iconos bajo el blasón**, cada uno con su ventana: Construcción (con las obras en marcha en una insignia), Gobierno (Cargos y
  Tesorería), Defensa (Muralla y Puerta), Territorio (Pueblos y aldeas, Fundación), Reclutamiento, Taberna y Mercado. Con candado si falta
  el edificio.
- **Las ventanas, una a la vez y a media pantalla** junto al riel, con ✕ o Esc para cerrar; la ciudad sigue a la vista. Reclutamiento y
  Mercado, más anchas.
- **Un clic en el Barracón, la Galería de tiro o las Caballerizas abre Reclutamiento**; en la Taberna o el Mercado, la suya.
- **El Resumen desaparece**: la auto-construcción pasa a Construcción y la ocupación militar, a una franja roja arriba al centro.
- **Las obras en marcha, bajo el riel**: hasta tres con su cuenta atrás, y un clic abre Construcción.
- **El rastreador de misiones y la ficha del edificio, al borde derecho.**
- **Misiones y Tablón de la plaza, en el botón «Misiones» de la barra**, en dos pestañas. Información, en el «?» de la barra.
- Se quita el botón «Asentamiento» de la barra y su ventana a pantalla completa (0.92.0).
- Pantallas pequeñas: el pie se compacta bajo 1440 px, el riel encoge con poca altura y, bajo 900 px, la ventana ocupa todo el ancho.

## [0.97.0] — 2026-11-02 · El campamento de mercenarios en 3D · sin cambios de contrato (`VRhino/BronzeAge@a17f8536`)

- **La pantalla del campamento lleva la vista 3D en el centro** (`src/ciudad3d/campamento.ts`), con la planta en SVG de minimapa en la
  esquina. Un clic en él lleva la vista ahí. Se dibuja como una plaza de nivel 1, con cada pieza en la huella exacta que manda el motor.
- **Las viviendas del campamento son tiendas**: una grande de lona o pieles, dos pequeñas o una redonda de pieles, cada una con su lumbre y, a
  veces, un armero con lanzas y escudo.
- **La empalizada**, celda a celda en el orden de su anillo, con una sola puerta ancha. Dentro, el suelo despejado y pisado, con leña y heno.
- **Clic en una pieza**: abre la pestaña de lo que se hace en ella (Taberna, Mercado o Tropa). Al pasar por encima, su nombre.
- La planta del campamento trae también los caminos y el radio del trazado (`EscenaCampamento.caminos`, `radio`).
- En la plaza, dos celdas de puerta seguidas en una empalizada son ahora una sola puerta ancha.
- **Banco** (`npm run ciudad3d`): tres campamentos reales del motor.

## [0.96.1] — 2026-11-02 · Arreglo: la barra de la subida de nivel · sin cambios de contrato (`VRhino/BronzeAge@a17f8536`)

- **La placa «Subiendo a nivel N» de la plaza contaba mal**: salía al 0 % y con años por delante. El reloj que la mueve cada segundo
  (`instanteDeMundo` en `apiCliente.ts`) daba el instante de mundo sin la época del contrato (`EPOCA_CONTRATO`), y los plazos de la proyección
  la llevan. Ahora va en la misma escala: con una obra de 8 h empezada hace 2, marca 25 % y «faltan 6 h».

## [0.96.0] — 2026-11-02 · Cerrar sesión saca al héroe del mundo en el acto · sync con `VRhino/BronzeAge@a17f8536`

- **Contrato regenerado** (orden nueva `cerrar_sesion`, campo 180). Sin rechazos nuevos ni cambios de foto.
- **«Cerrar sesión» y «Cambiar de partida»** mandan `cerrar_sesion` con tu héroe, esperan el resultado (4 s como mucho) y luego cierran la conexión: el héroe sale del mundo en el acto, aunque le persigan; si está en batalla, en cuanto acaba (`salirDelMundo` en `apiCliente.ts`).
- Cerrar la pestaña sin más sigue siendo una caída (2:30, hasta 5 min si le persiguen). El servidor ya lleva la presencia por la conexión, así que el cliente no manda `conectarse` ni `desconectarse`.

## [0.95.0] — 2026-11-02 · La subida de nivel a la vista en la plaza · sin cambios de contrato (`VRhino/BronzeAge@a17f8536`)

- **Mientras la plaza sube de nivel**, en la vista de la plaza aparece bajo el blasón, colgando de él y encima del minimapa, una placa con
  «Subiendo a nivel N», el porcentaje, la barra de la obra y lo que falta. Avanza cada segundo, sin esperar al servidor, y desaparece al
  terminar. Sin obra de ascenso, no está.

## [0.94.0] — 2026-11-02 · Las calles de la plaza 3D · sin cambios de contrato (`VRhino/BronzeAge@a17f8536`)

- **Las calles, celda a celda** (`src/ciudad3d/calles.ts`, `src/ciudad3d/calzada.ts`). El motor las manda en tiras de una celda de alto, y
  antes las rodadas iban todas de este a oeste y los cruces eran iguales. Ahora se juntan en una red y cada celda sabe con qué vecinas se une:
  tramo, esquina, cruce en T, cruce en X o final.
  - Las rodadas siguen la calle: rectas en los tramos, en curva en las esquinas, girando en las T y cruzándose en las X. En los finales, la
    vuelta del carro.
  - Los cruces se ensanchan y se gastan en el centro, a veces con un charco. Llevan un guardacantón de piedra en las esquinas que dan a una
    casa.
  - **Principales y callejones**: se cuentan los recorridos de cada edificio y de cada puerta hasta el centro urbano. Las más usadas son
    principales (más anchas, con rodadas) y las demás, callejones (con una senda de pisadas). Los bloques de 2 × 2 celdas son explanadas.
    Los caminos de fuera serpentean, con dos rodadas y hierba en medio.
  - **Losas**: en el nivel 4, las principales y las explanadas; en el 5, todas. Van en hiladas que siguen la calle, con bordillo y un rosetón
    en los cruces en X. En el 5, las principales llevan en medio la calzada de losas grandes de Cnosos.
  - Las juntas no se notan: en el borde, la anchura es la media de las dos celdas y las rodadas van en el mismo sitio. Las teselas iguales se
    pintan una vez, en un atlas (unas 140 en una ciudad de 480 celdas de calle), y todas las calles van en una sola malla.
- El trazado no se toca: solo cambia cómo se pinta cada celda que el motor da por calle.
- **Banco publicado**: las ciudades ya no se leen con `fetch` (la página publicada no lo deja con un `data:` y salía vacía).

## [0.93.0] — 2026-11-02 · El mundo 3D: zoom de cerca, caminos, carros y la lista bajo el clic · sin cambios de contrato (`VRhino/BronzeAge@a17f8536`)

- **Zoom de cerca**: un tercer zoom a 0,6 veces el normal (9 u en pantalla el héroe solo, 18 con soldados), además del normal y el alejado.
  La rueda y los botones + y − pasan de uno en uno.
- **Caminos que parecen caminos**: el trazado que manda el servidor nodo a nodo (una escalera cada 4 u) se suaviza (puntos medios, sin los
  vértices que no doblan y con las curvas redondeadas; los cruces no se mueven), y cada escalón lleva su textura con los bordes fundidos con
  el suelo: el sendero, una huella de tierra pisada; el camino, tierra con dos rodadas; la calzada, adoquines con bordillo. Son más anchos
  (0,4 / 0,65 / 0,9 u) y los árboles se apartan del trazado nuevo.
- **Carros**: si tu columna lleva algo en el carro, un carrito pequeño sin animal va justo detrás de la formación. Los carros de caravana
  (sueltas, enganchadas y el de fundación) van a 1,5 veces y siempre con su animal: el de la caravana (buey, caballo o camello) o un buey.
  Una caravana suelta pinta un carro por cada uno de los suyos (hasta tres).
- **Escolta**: una caravana suelta lleva delante su escolta, las escuadras cedidas (hasta tres); una ajena escoltada, una.
- **Varias cosas bajo el clic**: en el mundo y en el modo mapa, si el clic cae sobre dos o más cosas, antes de hacer nada sale arriba al
  centro, donde salen los avisos, una lista para elegir con cuál (símbolo, qué es y de quién). Elegir una hace lo de un clic sobre ella sola;
  Esc, un clic fuera o un clic en el mapa la cierran.

## [0.92.0] — 2026-11-02 · La plaza en 3D a pantalla completa · sin cambios de contrato (`VRhino/BronzeAge@a17f8536`)

- **Toda la pantalla es la plaza en 3D**, también bajo la barra del jugador, que en la plaza pasa a transparente y de iconos, como en el
  mundo. Lo demás flota encima:
  - **arriba a la izquierda**, el **blasón** de la plaza: el escudo completo de la Facción dueña, con el medallón del nivel en su esquina,
    el nombre de la ciudad y la Facción (y «rinde como N» si el mantenimiento la baja). Debajo, el **minimapa** de antes, la ficha del
    edificio elegido y el rastreador de misiones;
  - **arriba a la derecha**, bajo la barra, «Ejércitos» (su panel se abre debajo) y «Salir al mundo»;
  - **abajo al centro**, el almacén, flotando.
- **Botón «Asentamiento»** en la barra, el primero por la derecha, en oro y con su nombre. Abre a pantalla completa la **ventana
  «Asentamiento»** con todo lo que iba en la columna derecha. Tiene el aire de la de Facción: en el lateral, el escudo grande, el nombre,
  la Facción y el nivel, y las pestañas de los edificios en vertical con su icono; a la derecha, el contenido de cada pestaña, igual que
  antes. Se cierra con ✕, Esc, el mismo botón o un clic fuera del marco; al elegir un edificio en su lista, se cierra y la cámara va a él.
- Pantalla estrecha: la columna de la izquierda se estrecha, «Asentamiento» queda en icono y la ventana pasa a una sola columna; en el
  móvil, la barra deja el nombre del héroe y sus botones se desplazan de lado. Sin WebGL, el 2D vuelve al centro a pantalla entera.
- El campamento y el pueblo no cambian.

## [0.91.0] — 2026-11-02 · La plaza en 3D · sin cambios de contrato (`VRhino/BronzeAge@a17f8536`)

- **La plaza en 3D** (`src/ciudad3d/`, `docs/Ciudad_3D.md`): la vista de la plaza (la tuya o la ajena desde dentro) pasa a una escena 3D con
  three.js, con el cielo y la luz del mundo 3D. El 2D de siempre queda de minimapa en la esquina, con lo que abarca la cámara en dorado; un
  clic en él lleva la vista ahí. Sin WebGL, el 2D a pantalla entera, como antes.
- **El trazado manda**: cada edificio se monta en código dentro de su huella, la muralla en sus celdas y las calles y caminos son los del
  trazado. Una prueba comprueba que ninguna pieza asoma más de 60 cm fuera de su huella.
- **El estilo va con el nivel de la plaza**:
  - del 1 al 5: chozas y casas largas de paja; barro; adobe de techo plano con patio; enlucido de dos plantas; y el palacio de Cnosos, con
    columnas y franjas rojas;
  - la muralla, por su nivel: empalizada con foso, piedra y adobe con bastiones, y ciclópea con su puerta de los Leones;
  - al subir de nivel, las casas cambian por partes; algunas se quedan un nivel atrás.
- **Las celdas libres**: huertos, patios, rediles, hornos, leña, almiares y árboles, y bosquecillos en el campo de alrededor.
- **Las obras**: armazón que crece con el avance, con su cuenta atrás. La cola, en estacas (solo en la propia). Andamios al mejorar, y ruina
  si está dañada.
- **El manejo**:
  - arrastrar desplaza; con el botón derecho o Mayúsculas gira e inclina; la rueda acerca. También WASD, Q/E y R/F.
  - el clic elige el edificio, con la misma ficha y el mismo tooltip de antes;
  - elegir en la lista lleva la cámara a él.
- **Banco** `npm run ciudad3d` (`pruebas/ciudad3d/`): una aldea, un pueblo y una ciudad reales del motor. Tiene mandos de estilo, muralla,
  obras, plaza ajena, saqueo y subida de nivel.

## [0.90.0] — 2026-11-02 · Misiones, Tablón y Territorio con aire de juego · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **Misiones** (las de la plaza y, con las mismas cartas, las de la Facción): cabecera con 📜 en marcha y 🏆 por reclamar en chips. Cada misión, una carta con su sello (📜 en curso, 🏆 cumplida), sus objetivos en barras doradas y la recompensa en fichas con icono, como en el diario; la cumplida brilla y su «🎁 Reclamar» late. «◇ Seguir» / «◆ Siguiendo» pasa a la cabecera. Las hechas, en fichas verdes plegadas.
- **Tablón**: cada columna con su cabecera (☀️ Diarias, 📅 Semanales), lo que falta para renovarse, una barra de lo que ya pasó del periodo y 🏆 si hay algo por reclamar. Las misiones, en las mismas cartas, con su sello (👥 grupal, 👤 individual, 🏆 cumplida), el estado en una píldora del color de la carta, «✋ Aceptar» y «🎁 Reclamar». Elegir las de la semana que viene, en casillas con su marca y la cuenta (ámbar con el cupo lleno), y «📌 Guardar la elección».
- **Territorio**: la zona de influencia en fichas (una por tipo de nodo y otra para el bosque) con los libres en grande y una casilla por sitio, verde la libre; fuera la tabla. El cupo de pueblos y el de avanzadas, en chips con casillas. Cada pueblo, una tarjeta: emblema (🌾 aldea, el edificio del extractor), escudo de nivel de la aldea (girando si sube), ⚔ ¡Atacado!, fertilidad, granjas y corrales en chips, el almacén y el rebaño en barras (ámbar casi lleno), el carro de acarreo con su carreta, su estado, lo que lleva y su escolta, y «⬆ Nivel N» con lo que pide, «🛒 Reponer carro» con su coste (rojo lo que falta en el almacén) y «✕ Destruir». Cada obra, una tarjeta con lo entregado de cada material en fichas con barra (como un trueque) o, levantándose, lo que le queda, y «✕ Cancelar». Marcar, en dos cartas: la aldea (coste en fichas, su anillo y si hay tierra) y el extractor (los nodos libres como casillas, la más cercana marcada). Las avanzadas, en tarjetas con su icono por etapa, ⚔ o 🏚, y lo que pide la atalaya en fichas.
- Los rechazos de las tres pestañas salen flotando (fuera los errores en línea de misiones, tablón y territorio). El banco `pruebas/centro/` suma Misiones, Tablón y Territorio (misiones de plaza, tablón con catálogo y elección, zona con nodos y parcelas, pueblos, obras y avanzadas).

## [0.89.0] — 2026-11-02 · Muralla, Puerta, Tesorería y Fundación con aire de juego · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **Muralla**: el plano de los anillos celda a celda (en pie con el color de su material, la celda que se levanta latiendo, lo que falta punteado, puertas en oro y torres con borde). Cada anillo, una tarjeta con su escudo de nivel, el material (🪵 empalizada, 🪨 muro de piedra, 🏰 muralla con adarve), puertas (cada abertura cuenta una, aunque mida dos celdas), torres y celdas en chips, el multiplicador de defensa (`1 + (bono − 1) × integridad / puertas`, Murallas §9.1), la barra de obra o de mejora, la celda en curso con lo que le falta y el coste por celda (la tarifa acumulada al levantar y la diferencia al mejorar, Murallas §11). ⬆ Mejorar y ✕ Abandonar (ahora con confirmación). Para trazar, los tres anillos como casillas con su bono, su ritmo y su coste por celda, con candado si la plaza no llega.
- **Puerta**: el portón con su estado (abierta, a medias o cerrada; fijada o por defecto) y una casilla por grupo (🕊️ neutrales, 🤝 aliados, ⚔️ enemigos, 📜 aedas) con candado; lo marcado se guarda en un borrador hasta «⚑ Fijar la puerta» (o «Deshacer»). Los vetados, en fichas con ✕ para levantar el veto, y «⛔ Vetar». **Reabastecer a los aliados**, en una tarjeta con interruptor.
- **Tesorería**: la reserva en fichas por recurso con lo que hay frente a lo que cabe y una raya roja donde empieza la reserva (ámbar si la plaza está por debajo); «🔒 Guardar» y «Descartar». Políticas: cada cargo con su emblema, sus slots en casillas, lo que tiene en vigor con la barra de lo que le queda y lo que puede activar como cartas con sus efectos en chips (🔨 −25 %, 💰 +60 %: verde lo que favorece a la plaza, rojo lo que la castiga); las de otros pools que puede activar el Gobernador, plegadas.
- **Fundación**: la carreta con su coste en fichas (lo que hay frente a lo que pide, con su barra; en rojo lo que falta), los requisitos como pilotos con su porqué y «🏕️ Lanzar caravana». Las caravanas de la plaza, en tarjetas como las del Mercado, con su titular, su estado y la barra de lo que les queda antes de caducar.
- Los rechazos de estas pestañas salen flotando (fuera los errores en línea de muralla, puerta, aliados, tesorería y fundación). El banco `pruebas/centro/` suma Muralla, Puerta, Tesorería y Fundación (y anillos de muralla en las escenas).

## [0.88.0] — 2026-11-02 · Mercado (Órdenes, Caravanas y Trueques) con aire de juego · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **Órdenes**: una boleta con ▲ Vender / ▼ Comprar (ámbar y azul), el almacén como inventario de casillas con el icono y lo que hay (lo que hay, primero; lo vacío, apagado) para elegir el recurso, cantidad y precio por unidad con lo que cobras o pagas en total, y «Poner a la venta» / «Pedir». El oro de la plaza, en un chip. Las órdenes en pie, en fichas con el icono, ▲/▼, su barra de cumplido, el precio y lo que les queda.
- **Caravanas**: cabecera con el icono del Mercado y su nivel, los cupos de caravanas y carros en casillas (llenas las usadas), el Liderazgo de escolta por caravana y «＋ Crear». Cada caravana, una tarjeta con su carreta, borde y sello del color de su estado (dorado parada, ámbar preparándose, aparcada o esperando; azul en camino o de vuelta), el destino debajo y «Reservada» en interruptor; cuatro cifras grandes (📦 carga, velocidad con el color de ritmo de la columna, ⏱ preparación, 🛞 carros que tiran) y cada carro como una casilla con su animal y B/R (punteada en rojo si no tiene). La aparcada aquí lleva su carga en fichas y una fila recurso · cantidad · ⬆ Cargar · ⬇ Descargar, con «↩ Enviar al origen».
- **Trueques**: cada pacto, con las dos plazas frente a frente (escudo, nombre y lo que da cada una en fichas con lo entregado y su barra), el estado como sello (📜 sin contestar, 🤝 en vigor, ✔ cumplido, ✕ rechazado, ⌛ expirado) y el plazo; si te toca contestar, resaltado y con «✓ Aceptar» y «✕ Rechazar». Para proponer, la plaza en tarjetas y una balanza ▲ Das / ▼ Recibes con tres líneas por lado. Los cerrados, apagados.
- Todos los rechazos de Mercado (órdenes, flota, escolta, encargos, aparcadas y trueques) salen flotando: fuera el error en línea. La carreta pasa a `ui/juegoVisual.ts` (`ICONO_CARRETA`), que comparte con la Caravana de Fundación al convocar. El banco `pruebas/centro/` suma Órdenes, Caravanas y Trueques.

## [0.87.0] — 2026-11-02 · Reclutamiento y Taberna con aire de juego · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **Reclutamiento**: la gente libre en chips arriba (🌾 pesants, ⚒️ artesanos, 👑 nobleza; resaltada la clase de la que sale la tropa elegida). La ficha de la tropa es una carta: retrato con su escalón en estrellas, poder y velocidad en barras contra lo mejor del catálogo (la velocidad con el color de ritmo de la columna: rojo, blanco o azul), liderazgo y hombres libres en chips (en rojo si no llegan), tu escuadra con su barra (o «escuadra nueva»), el coste total en chips (en rojo lo que falta en el almacén) y el botón ⚔ Reclutar / ↻ Reponer +N / ✓ Completa. Debajo, una rejilla por edificio militar con su icono y su nivel en rombos; cada casilla, con el icono y el nombre de la tropa y, si ya tienes su escuadra, su barra y la cuenta (✓ completa). El rechazo sale flotando.
- **Taberna**: cabecera con la taberna (su icono, el oro y las Miradas abiertas como ojos encendidos). Dos tarjetas de servicio, 👁 Mirada (radio y duración, «mirar alrededor de…» o 📍 x/y, y el precio en un chip, rojo si no alcanza el oro) y 📜 Informe de plaza (precio por nivel). Tus Miradas en casillas con la barra del tiempo que les queda (azul abierta, gris enfriándose); tus Informes con el nivel en escudo. El Informe abierto: escudo, Facción y antigüedad, chips de héroes, hombres de guarnición y edificios, el plano, los edificios y la guarnición como iconos con su cuenta, y cada recinto de muralla con su barra de celdas levantadas y sus puertas. El mismo panel sirve en la taberna de un campamento de mercenarios. Los rechazos salen flotando (fuera `#intel-error`).
- El banco `pruebas/centro/` suma Reclutamiento y Taberna.

## [0.86.0] — 2026-11-02 · Centro urbano (subida de nivel, Resumen y Cargos) con aire de juego · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **Subida de nivel**: tarjeta con el escudo del nivel de ahora ➜ el del siguiente (punteado si aún no se puede, dorado si sí), un piloto por requisito (verde cumplido, rojo no, gris lo que comprueba el servidor), el tiempo de obra en días y el botón ⬆. Los requisitos, plegados, con barras (pesants, artesanos, pueblos), los edificios pedidos como iconos encendidos o apagados, el nivel pedido en rombos y el coste en chips (en rojo lo que falta). Durante la obra, el escudo en obra, la barra y lo que falta. Los requisitos se calculan como antes (`NIVEL_ASENTAMIENTO`, `ASCENSO_ASENTAMIENTO`); `htmlAscensoLocal` sale de `ui/pueblos.ts` y se va el camino del backend TS (`ascensoDeAsentamiento`, que el motor no proyecta).
- **Resumen**: cabecera con el escudo de la Facción, el nombre con un lápiz ✎ para cambiarlo (Intro guarda, Esc cancela; antes era un formulario siempre abierto), etiquetas 👑 Capital y 🏠 Tu base, y el nivel en escudo («rinde como N» si el mantenimiento lo baja). Población por clases (🌾 pesants, ⚒️ artesanos, 👑 nobleza) con barra contra su sitio (Viviendas activas × `capacidadPesants`/`capacidadArtesanos`, `capacidadNobles` del Palacio), rayado lo que no cabe, la marca dorada de lo que pide el nivel siguiente y el techo del nivel (`techoPoblacion`). Mantenimiento y nutrición en medidores de color con una palabra de estado (al día / con retrasos / en ruina; bien comidos / escasea / hambre). La ocupación, en una banda roja con lo que falta. Auto-construcción, en un interruptor.
- **Residencia y capital** (al pie del Resumen), en tarjetas: 🏠 resides aquí (tus cargos y «Dejar»), 🏕️ no resides (con «Hacerla mi base», que sale del Resumen) y 👑 capital (lo es, puedes designarla o por qué no). Sus rechazos salen flotando.
- **Cargos**: una silla por cargo con su emblema (🏛️ Gobernador, 🔨 Maestro de Obras, 💰 Tesorero, 🐂 Maestro de Caravanas, ⚔️ General, 🔥 Sacerdote), vacantes en hueco, la tuya en dorado y cuántos hay ocupados. Lápiz ✎ (o ＋ en una vacante) abre el combo, ✓ nombra y ✕ cancela; el rechazo sale flotando. **Residentes y participación** en ranking: 🥇🥈🥉, emblemas de sus cargos, barra contra el primero; 🧳 quien suma sin residir. El Maestro de Caravanas ya sale entre los cargos del ranking.
- Piezas comunes en `ui/juegoVisual.ts` (tiempos, barras, rombos de nivel, chips de coste, escudos de nivel y medidores), que usa también el panel de obras; `duracion` pasa a días desde 24 h. Resumen y Cargos salen de `main.ts` a `ui/panelCentro.ts`. Banco `pruebas/centro/` (Gobernador y Rey, de visita, y subiendo de nivel bajo ocupación).

## [0.85.0] — 2026-11-02 · «Construir» por tipos · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **Construir** lleva pestañas por tipo encima de la rejilla: Todos, Ciudad (vivienda, almacén, granero), Recursos (granja, leñera), Talleres (fundiciones, curtiduría, armería, carpintería), Militar (barracón, galería de tiro, caballerizas) y Gobierno (sala del consejo, palacio, taberna, mercado, maravilla). La elegida enseña solo los suyos y sigue elegida entre repintados; cada pestaña lleva en verde cuántos se pueden poner ya en la cola. Los grupos son solo de la interfaz (el catálogo del motor no los trae): un edificio nuevo cae en «Otros» (`GRUPOS_CONSTRUIR`, `cablearPanelObras` en `ui/panelObras.ts`).

## [0.84.0] — 2026-11-02 · Panel de obras de la plaza con aire de juego de estrategia · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **Centro urbano › Edificios** rediseñado (`ui/panelObras.ts`, sacado de `main.ts`): más iconos, estados y barras que texto.
  - **Construir**: casillas con el icono y el coste en chips debajo (en rojo lo que falta en el almacén; más de dos recursos, «+N»), candado si no se puede. Coste, tiempo y motivo en el título.
  - **Edificios**: una tarjeta por tipo con el icono grande, ×N, el nivel en rombos (llenos hasta el nivel, vacíos hasta el máximo del catálogo), insignias 🔨 en obra, ⬆ mejorándose, ⏸ parado por almacén lleno (late) y ⚠ dañado, el botón ⬆ de mejorar (solo si queda nivel) y la barra de la mejora al pie. Las que aún no están en pie salen en fantasma.
  - **Obras** (antes «Cola», ahora antes que Producción): lo que está en obra (construcción, reconstrucción o mejora) con su barra de avance y lo que falta; lo que espera, en casillas numeradas con ◀ ✕ ▶. La barra es una estimación: duración del catálogo (`tiempoConstruccionMinutos`, `obraMinutos` del nivel o `× MEJORA_EDIFICIO.multiplicadorPorNivel`) × `factorTiempoConstruccion` de las políticas activas (× `OCUPACION.fraccionCosteReconstruccion` si se reconstruye).
  - **Producción**: el almacén en fichas (neto ▲▼ en color, lo que hay frente a lo que cabe, tira de lo que entra frente a lo que sale, «LLENO» o ⏳ si se acaba en menos de una hora), la mano de obra en un medidor, los extractores como edificio ➜ recurso y los talleres como insumos ➜ producto con un interruptor ▶ / ❚❚. En la cabecera de cada plegable, avisos en chips (▼ recursos a la baja, 📦 llenos, ⏸ parados; 🔨 en obra, ⌛ en espera).
- Banco `pruebas/plaza/` (una plaza de mentira con los datos de juego del motor, con y sin cargo).

## [0.83.0] — 2026-11-02 · Rechazos de la plaza flotando arriba al centro · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **Los rechazos de la gestión de la plaza** (construir, mejorar, la cola, recetas, renombrar, mudarse, pedir ascenso y la ficha de un edificio) ya no se escriben al pie del panel, donde se perdían: salen como el aviso flotante de los combates (`.aviso-global`), arriba al centro, con el borde de peligro. Desaparecen `#asent-lado-error` y `[data-ficha-error]`.

## [0.82.0] — 2026-11-02 · Velocidad de la columna a la vista, caravana de fundación en tarjetas y aviso de madera al fundar · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **Velocidad de la columna en «Salir al mundo»** (y con un ejército en preparación): una línea encima de la tropa con la cifra en u/min, un icono de cuatro flechas y quién marca el paso. Se rehace al quitar o añadir escuadras, al cambiar de loadout y al elegir llevarse la Caravana de Fundación; de visita enseña la de tu columna con sus caravanas. **Rojo** por debajo de la infantería ligera, **blanco** igual, **azul** por encima. Sale de las mismas reglas que el motor (`velocidad_de_columna`): `TROPAS_RECLUTABLES.velocidad`, `CARAVANA_CATALOGO`, `ANIMAL_CATALOGO` y `MOVIMIENTO` de `GET /v1/datos`; la «ligera» es la velocidad más común del catálogo de tropas (hoy 30). Nuevo `ui/velocidadColumna.ts`; `velocidadDeColumna` (`mundo/tiempoDeMarcha.ts`) pasa a usarlo.
- **Barra de víveres**: al lado de «Marcha forzada», la velocidad de tu columna solo con el icono (1-2 flechas rojas, 3 blancas, 4 azules); la cifra y quién marca el paso van en el título. Con marcha forzada se enciende en azul.
- **Caravana de Fundación al convocar**: el radio pasa a dos tarjetas («Se queda aquí» con una puerta, «Llevárnosla» con una carreta y su carga en iconos), cada una con el paso al que marcharía el ejército.
- **Fundar asentamiento**: sin parcelas de bosque libres el aviso añade que sin madera no se pueden construir edificios nuevos.
- Banco `pruebas/velocidad/` (salida, ejército en preparación, barra de víveres y aviso de fundar, sin servidor) y prueba `pruebas/velocidadColumna.test.ts`.

## [0.81.0] — 2026-11-02 · Ríos con orilla, cielo en el mundo 3D y aviso a la altura de las misiones · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **El aviso que se va solo** sale centrado a la altura del rastreador de misiones, justo bajo la barra del jugador.
- **Ríos en el mundo 3D**: donde el suelo ya es agua (un lago, el mar) el río se acaba en la orilla, y su agua, del color del lago, se mete un poco en él para fundirse; un cauce que el generador deja a pocas u del agua se alarga hasta ella. Ya **no se pintan vados en medio de un lago** (ni pegados a su orilla). Cada río lleva una orilla de tierra mojada a cada lado que sigue al relieve y una corriente más clara en medio (`tramosEnTierra`, `alargarHastaElAgua` en `mundo3d/paisaje.ts`).
- **Cielo** en el mundo 3D (`mundo3d/cielo.ts`): una bóveda que va con la cámara, del horizonte claro al cénit azul, con el halo del sol donde está la luz de la escena y nubes altas que derivan despacio. La bruma lejana es del color del horizonte, así el suelo se funde con el cielo.

## [0.80.0] — 2026-11-02 · Niebla al elegir campamento, avisos arriba y cámara 3D suave · sin cambios de contrato (`VRhino/BronzeAge@168a3bea`)

- **Elegir campamento**: todo lo que queda fuera de la frontera (250 u) de algún campamento va bajo **niebla de guerra**, nubes oscuras que derivan despacio, en el mapa y en el minimapa; de lejos solo se ven los círculos de tierra de cada campamento. Los yacimientos y bandidos de fuera no se pintan, y fuera del mundo la niebla no se abre.
- **Los avisos que se van solos** (`.aviso-global`) salen centrados en la mitad de arriba de la pantalla, con una entrada corta, en vez de abajo a la derecha.
- **Mundo 3D, cámara**: sigue a la columna con un muelle amortiguado (y el cambio de zoom y lo que se levanta sobre las laderas, también suaves); un salto de más de 60 u se corta. La proyección del instante se rehace en cada fotograma mientras algo marcha (antes, cada 33 ms), para que la columna avance sin tirones.
- **Mundo 3D, lo nunca visto**: deja ver el mapa a media luz (alfa 206, entre el recordado, 158, y el opaco), con su bosque; los nombres de los yacimientos siguen solo en lo explorado. El 2D no cambia.

## [0.79.0] — 2026-11-01 · Recompensas de misión flexibles · sync con `VRhino/BronzeAge@168a3bea`

- **Contrato regenerado** (`RecompensaMision`; `Mision.participacion` y `recompensas`; `DefinicionMisionRecurrente.recompensas`; fuera `Mision.recompensa` y `DefinicionMisionRecurrente.oro`). Hace falta **partida nueva** (cambia la huella de las reglas).
- **La recompensa de cada misión** es la fija de su tipo (plaza → participación, Facción → XP de Facción) y la lista libre (recurso, oro, XP y tropa), con su icono, en la ventana de Misiones, en las listas de la plaza y la Facción, en el botón Reclamar y en el tablón (tarjetas y elección de la semana). La fija va destacada; cada premio dice en su `title` adónde va al reclamar (almacén personal, de la plaza o de la capital; la tropa nace en el campamento donde resides y completa tu escuadra, lo que sobra se pierde; la participación de una grupal se reparte entre los que aportaron) (`ui/recompensasMision.ts`).
- El aviso de **misión reclamada** dice todo lo que se dio: participación, XP, oro, recursos y soldados.
- Mensaje para el rechazo nuevo `mision.sin_capital`, y los de `almacen_personal.lleno`, `mision.almacen_lleno` y `heroe.sin_residencia` explican que reclamar es todo o nada.
- Banco nuevo `pruebas/misiones/`.

## [0.78.0] — 2026-11-01 · Elegir campamento con el mapa · sync con `VRhino/BronzeAge@b57d4b27`, sin cambios en el contrato

- **Pantalla nueva para elegir dónde nace el héroe** (`ui/eleccionCampamento.ts`), como la de elegir punto de partida de un juego de estrategia: el mapa del mundo con cada campamento como un estandarte de color; al elegir uno, la cámara vuela hasta él, marca su zona cercana (150 u) y su frontera (250 u), pinta su suelo de cerca y deja en penumbra lo de fuera. Se arrastra y se acerca con la rueda; un minimapa con todos los estandartes lleva a cualquiera. Lista y mapa van a la par (clic en la tarjeta o en el estandarte, flechas en la lista).
- **Nombre por región:** cada campamento se llama como la región del generador donde cae (con el rumbo si dos comparten región), sin tocar el motor. Es aproximado cerca de las lindes: el artefacto no trae la semilla que las mueve.
- **Ficha de cada campamento:** su edificio militar (derivado como el motor, `edificiosMilitares[huella mod 3]`) con las tropas que recluta desde el primer día y las que se abrirán con la tecnología; la gente que reside y que nació allí; y lo que hay alrededor, leído del artefacto: mezcla de terreno, fertilidad y bosque del foco, yacimientos (cerca y en la frontera, con el más cercano), río, costa o lago, bandidos y el campamento vecino.
- **«Recomendado», «Elegir por mí» y comparar:** una nota del cliente (poca gente, tierra fértil, yacimientos en el foco, pocos bandidos, agua cerca) marca el recomendado y sus razones; «Elegir por mí» sortea entre los tres mejores; marcando «Comparar» en dos tarjetas se ven lado a lado, con lo mejor de cada fila en verde.
- `MapaGenerado` trae ahora los campamentos y los bandidos iniciales del artefacto; `obtenerMapa` sirve sin `mapaId` (antes de tener héroe).
- Banco nuevo `pruebas/eleccion/` (con el artefacto que sirve `/__banco/mundo`) y pruebas de la lectura (`pruebas/eleccionCampamento.test.ts`).

## [0.77.0] — 2026-11-01 · Mercenarios por contrato · sync con `VRhino/BronzeAge@7aa44b90`

- **Contrato regenerado** (contrato 0.5.0): `Faccion.contratos`, `MiembroFaccion.marca`, `Heroe.contrato`, `ficha_mercenario` y `contratado`, `CampamentoMercenarios.tablon` y las órdenes 171-179.
- **Tablón del campamento** (subpestaña «Mercenarios»): cada ofrecido en una tarjeta con su insignia de rango, el renombre hacia el rango siguiente, sus medallas (con la cuenta y el umbral siguiente), su historial y su tropa propia. El plazo se elige pulsando su precio (1, 3, 7 días o permanente), en rojo si no llega el oro del carro; el trabajo, con su icono. Solo se ofrecen los objetivos que tus cargos alcanzan, ordenados por cercanía y con la distancia, y la tarjeta dice con qué puesto firmarás. «Contratar» se apaga con el motivo (sin Facción, herido, sin cargo que firme, falta oro). Se ordena por renombre o por precio.
- **Facción › Mercenarios**: arriba, los contratos acabados por valorar (👍/👎, mientras dura el plazo) y el recuento (a sueldo, temporales, permanentes, sin orden). Una barra de órdenes como la de un RTS: se marcan hasta 16 y solo se encienden las órdenes que admiten todos los marcados y que tus cargos pueden dar; «Guardar» de un defensor o un escolta se limita al objetivo de su contrato, e «Ir a» deja elegir un lugar tuyo o escribir el punto. Cada contrato en una tarjeta: dónde anda (📍 lo centra en el mapa), el trabajo y su objetivo, la barra del plazo (en rojo cuando queda menos de una quinta parte), la orden vigente con quién la dio y cuándo caduca, y Prorrogar, Mudar (permanente, Rey o Embajador) y Despedir, apagados para quien no podría firmarlo. La pestaña lleva una cifra con lo que pide atención.
- **Marca:** chapa ⚔ temporal / 🏛 permanente en Miembros; un marcado no sale para el trono, la embajada ni los cargos locales. La convocatoria de un mercenario dice «Solo mercenarios». El héroe a la vista enseña su marca, rango, renombre y medallas.
- **Héroe mercenario:** en su ficha, su contrato, su orden, su ficha entera y «Reclamar» el premio de rango.
- Mensajes para los rechazos `mercenario.*`, `mercenarios.sin_oro` y `faccion.mercenario_ofrecido`, y avisos para los hechos `mercenarios.*` (urgentes: fin de contrato, orden caducada, rango).
- Banco nuevo `pruebas/mercenarios/` para mirar la interfaz sin partida.

## [0.76.0] — 2026-11-01 · Cantera solo por pueblo, aldeas por anillos, Facciones de bots · sync con `VRhino/BronzeAge@abdebf43`

- **Contrato regenerado** (`es_bot` en `Faccion` y `FaccionDelDirectorio`).
- **Cantera fuera de la plaza** (motor 5907aa6): ya no sale entre los edificios que se pueden construir (como las minas y el Corral); la piedra solo llega de un pueblo de cantera. Rechazo `obra.solo_por_pueblo` con su mensaje. La ayuda del extractor lo explica, y que en el nivel 1 caben dos pueblos (cupo 2/3/4/5/6, leído de los datos). Los requisitos del nivel 2 (200 pesants, Leñera, Granja a nivel 2 y un pueblo activo) salen de `NIVEL_ASENTAMIENTO` como antes.
- **Aldeas por anillos:** Territorio dice en qué anillo va la siguiente aldea (las dos primeras hasta 10 u, la tercera de 10 a 15 u…, con los techos de `reglas.territorio.techos` y el cupo de los datos) y los sitios verdes del mapa solo salen dentro de él. Rechazo `pueblo.fuera_de_su_anillo` con su mensaje.
- **Facciones de bots:** la ficha de Diplomacia dice si la Facción es de bots (su Rey es un bot) y la lista lo marca con 🤖; «Pedir ingreso» no se ofrece en una de bots. Rechazos `faccion.de_bots` y `faccion.no_es_de_bots`.
- `ascenso.falta_aldea` dice ahora «un pueblo activo: una aldea agrícola o un extractor».
- La Leñera a 8 de madera, las costas, el bosque y los metales nuevos del generador no piden cambios: salen de los datos y del mundo.

## [0.75.0] — 2026-11-01 · zonas de una misma Facción fusionadas · sync con `VRhino/BronzeAge@2c4bca63`, sin cambios en el contrato

- Las zonas de influencia de una misma Facción que chocan o se solapan se pintan como una sola: la frontera segmentada solo por fuera y, donde se tocan dos plazas suyas, una línea fina y tenue que separa las provincias del mismo reino. Vale para todas las Facciones (también las recordadas) y para la tuya, cuya frontera exterior sigue siendo la de la zona fusionada. En el mundo 3D y en el modo mapa (`mundo/fronteras.ts`, `partirFronteras`).

## [0.74.0] — 2026-11-01 · fronteras segmentadas, barra del mundo con iconos, maquetas por nivel · sync con `VRhino/BronzeAge@2c4bca63`, sin cambios en el contrato

- **Fronteras** (mundo 3D y modo mapa): raya segmentada y el doble de gruesa, corrida hacia dentro de su zona, de modo que donde chocan dos zonas se ven las dos rayas, cada una de su lado. La zona propia fusionada, igual; la frontera de cada plaza tuya ya no se pinta debajo de ella. La de una plaza que solo se recuerda, en trazos cortos.
- **Barra superior en el mundo:** transparente sobre el terreno; los botones son solo iconos (yelmo, lanzas, rueda, estandarte, tablilla, diana, campana, mapa) en oro sobre un fondo oscuro casi opaco, con el nombre en el `title`. En las demás pantallas, icono y nombre.
- **Maquetas de plaza por nivel:** 1, caserío (casa del jefe, chozas y corral); 2, poblado (casa grande con patio, granero), ambos sin muralla; 3, muralla de piedra con puerta, palacio y templo; 4, muralla con torres, palacio de dos plantas y templo con columnas; 5, doble muralla con torres, ciudadela interior y zigurat.
- **Maquetas de avanzada por etapa:** atalaya (torre de vigía de madera con plataforma y cerca), fuerte (recinto cuadrado de piedra con torres en las esquinas y torre del homenaje) y ciudadela (recinto redondo alto con torres, torre mayor, cuartel y almacén).

## [0.73.0] — 2026-11-01 · encargos de caravana (rutas y envíos automáticos) · sync con `VRhino/BronzeAge@2c4bca63`

- **Contrato regenerado** (órdenes `encargarCaravana`, `cambiarEncargo`, `cancelarEncargo`; `Caravana.encargo`; estado `esperando`; cargo `maestroCaravanas`).
- **Mercado › Caravanas:** cada caravana de la flota tiene su sección «Encargo». Parada en su origen y con algún carro con animal, «Dar encargo» abre el formulario: ruta permanente (solo a plazas tuyas) o envío (también a una plaza ajena, ya o dentro de N minutos), y por parada qué deja (con tope) y qué recoge, con «esperar a que haya todo» y «tirar lo que no quepa». Hacia una plaza ajena cada línea lleva su precio (mínimo al vender, máximo al comprar). Con encargo se ve el modo, el destino, las vueltas, dónde está y qué hace (espera, descarga o carga, con lo que falta), y los botones «Cambiar» y «Cancelar encargo». Solo los usan el Gobernador, el Tesorero o el Maestro de Caravanas de la plaza, residentes y dentro; el resto lo ve con el motivo.
- La escolta se puede ceder o retirar también con la caravana esperando en su origen.
- **Cargo nuevo** «Maestro de Caravanas» en Cargos, la Residencia, el tablón y las misiones.
- **Avisos** (Economía) de los hechos `comercio.encargo_dado`, `caravana_espera`, `caravana_carga`, `caravana_descarga` y `encargo_terminado` (con su motivo, lo volcado y lo perdido).
- **Rechazos** `encargo.*` y `caravana.salida_invalida`, `no_es_comercial`, `no_disponible`, `sin_capacidad` y `sin_ruta` con su mensaje.
- Las órdenes mandan los instantes `sint64` acabados en `Ms` (`salirEnMs`) como instante del contrato, no en milésimas.

## [0.72.0] — 2026-10-31 · tiempo hasta allí en las fichas del mapa · sync con `VRhino/BronzeAge@26a49c8`, sin cambios en el contrato

- **Tiempo hasta allí.** Junto a la distancia, las fichas de plaza, campamento de bandidos, campamento de mercenarios y columna o caravana ajena dicen cuánto tardaría tu columna en llegar, en tiempo de jugador (`mundo/tiempoDeMarcha.ts`). Lo estima el cliente como el motor: el camino más barato por el grafo de navegación del artefacto, con el coste de cada arista, a la velocidad de la columna (el mínimo de su tropa y sus caravanas, el héroe solo a `MOVIMIENTO.velocidadJugador`, ×1,5 con marcha forzada). No cuenta los caminos construidos, que aceleran, así que el motor llega antes o igual. Sin camino por tierra lo dice.

## [0.71.1] — 2026-10-31 · cartel de plaza con el escudo por fuera · sync con `VRhino/BronzeAge@26a49c8`, sin cambios en el contrato

- El escudo de la Facción en el cartel de plaza es más grande que el cartel (40 px de ancho), sobresale por arriba y por abajo y va montado sobre su borde izquierdo, como si el cartel saliera de él.

## [0.71.0] — 2026-10-31 · Diplomacia con las Facciones, Edificios en uno, extractores desde nivel 1, carteles de plaza · sync con `VRhino/BronzeAge@26a49c8`, sin cambios en el contrato

- **Diplomacia y Facciones, en una pestaña.** La lista de Facciones va a la derecha: la tuya, las conocidas y las demás. Al pulsar una, el centro enseña lo que se sabe de ella (escudo, nivel, miembros, plazas conocidas, reputación, Rey, Embajador, capital, Liga, relación con la tuya) y lo que tu Facción puede hacer con ella: proponer alianza, vasallaje o guerra, contestar o retirar sus propuestas, romper, ofrecer la paz o rebelarse. Con la tuya elegida salen todas tus relaciones, la anexión, la fusión y la Liga. Si es de bots no se puede decir: el motor no lo publica.
- **Centro urbano › Edificios** junta Edificios, Producción y Cola, cada una plegable. La **Residencia** (dejar tu casa y designar la capital) pasa al pie de Resumen.
- **Pueblos extractores desde el nivel 1** (motor 057eb7b): el valor por defecto de `nivelMadreMinimo.extractor` es 1, y los requisitos del nivel 2 entienden `pueblosActivos` (un pueblo activo, aldea o extractor). La **Cantera** ya no sale entre los edificios de la plaza.
- **Carteles de plaza en el mundo 3D:** texto en blanco, el escudo completo de la Facción dueña a la izquierda y, bajo el nombre, «Nivel n». Todas las etiquetas van en blanco; el color de la Facción o del campamento queda en el filete de la izquierda.
- **Fundar según la pendiente** (motor 26a49c8): sale el rechazo `fundacion.sobre_cima` y entra `fundacion.pendiente`. La vista previa de fundación avisa cuando la pendiente pasa de `FUNDACION.pendienteMaximaParaFundar` (0,3).

## [0.70.0] — 2026-10-31 · mundo 3D: alijos, ruta punteada, copas y formación del ejército · sync con `VRhino/BronzeAge@ebadcafe`, sin cambios en el contrato

- **Alijos al doble** (`MUNDO3D.alijo = 2`), con su aro de selección y su zona de clic.
- **La ruta de tu columna, punteada**, más marcada que el rastro de las demás; el aro del destino sigue entero.
- **Copas de los árboles de 0,5 u** (antes 0,3). La densidad del bosque va por la copa, así que hay menos árboles para tapar lo mismo.
- **Formación del ejército.** Una columna personal sigue igual: dos filas de tres por escuadra, con un hueco entre escuadras. Un ejército pone una fila de cuatro por escuadra y agrupa por héroe: cada héroe es un bloque con sus filas y el hueco va entre héroes (2 héroes con 3 tropas = 3 filas de 4, hueco, 3 filas de 4). La tropa de cada héroe sale de sus escuadrones (los tuyos) o de `escuadrasQueLleva` (los demás); lo que no se sabe de quién es va con el último. Como mucho 12 escuadras en un ejército y 6 en una columna personal.

## [0.69.0] — 2026-10-31 · columnas ajenas con su tropa y sus caravanas · sync con `VRhino/BronzeAge@ebadcafe`

- **Columnas ajenas con tropa.** En el mundo 3D, una columna ajena que se ve lleva detrás las figuras de las escuadras de sus héroes públicos (`heroesVisibles[].escuadrasQueLleva`), en filas de tres como las propias. Sirve igual para una columna personal que para un ejército de varios héroes.
- **Caravanas enganchadas.** `EjercitoAvistado.caravanasAdjuntasIds` (campo 15 de `Ejercito`, que el motor manda ahora también en lo ajeno). Se pintan como carros detrás de la columna, en el 3D y en el mapa 2D, y ya no salen además como caravanas sueltas. La ficha de la columna ajena dice cuántas lleva y qué recursos (sin cantidades), y una caravana enganchada se reconoce como adjunta por su id y no solo por la posición.
- **Radio de encuentro.** El motor lo baja a 1 u para todo. El cliente ya lo leía de `/v1/datos` (`LOGISTICA.radioEncuentro`); ahora también el valor por defecto mientras no llega es 1 (antes 15), y el aviso de perseguir ya no dice «a 15».
- Contrato regenerado desde `ebadcafe` (solo cambia un comentario).

## [0.68.1] — 2026-10-31 · tarifas de la taberna · sync con `VRhino/BronzeAge@fb64d5b7`, sin cambios en el contrato

- **Intel de la taberna.** Las tarifas iban fijas a cero, así que en la taberna de un campamento salía «Taberna al límite de Miradas» (0 / 0) y los precios y enfriamientos eran falsos. Ahora salen de `/v1/datos`: el bloque `INTEL` (Mirada, Informe y `campamento.cupoMiradas`) y el `cupoMiradas` de cada nivel de la Taberna (`apiCliente.tarifasDeIntel`).

## [0.68.0] — 2026-10-31 · mundo 3D: rejilla, formación, etiquetas y clic · sync con `VRhino/BronzeAge@fb64d5b7`, sin cambios en el contrato

- **Rejilla de movimiento.** Nueva opción «Rejilla de movimiento» en el menú de la esquina (se recuerda en `localStorage`). Pinta sobre el relieve, alrededor del héroe (40 u), las aristas del grafo de navegación del artefacto del mundo: verde el llano, hacia rojo lo caro, azul los vados (`src/mundo3d/rejilla.ts`).
- **Formación de las columnas.** Cada tropa se ve como 2 filas de 3 soldados (6 figuras), con el mismo paso dentro de la tropa y un hueco algo mayor entre tropas. Los carros van detrás de la última fila.
- **Etiquetas flotantes** en un cuadro oscuro con el texto dentro. Las de plazas y campamentos se pueden pulsar: cuentan como clic sobre el elemento.
- **Zona de clic mayor.** Un clic cerca de una plaza, pueblo, avanzada, obra, campamento, alijo, batalla, columna ajena o caravana se lleva a ese elemento (al menos 26 px de pantalla alrededor).

## [0.67.0] — 2026-10-31 · mejoras anotadas por Víctor · sync con `VRhino/BronzeAge@fb64d5b7`

Sin cambios en el contrato.

### Cambiado
- **Subida de nivel de la plaza** (Centro urbano): mientras sube, una barra que se va llenando con lo que falta (`barraDeTiempo` en
  `ui/estadoCliente.ts`), en vez de la línea de texto.
- **Muralla**: cada recinto en obra o en mejora enseña la celda en curso como barra de tiempo y cuánto tarda el anillo entero y cuánto le
  queda (`MURALLA.minutosPorCelda` × `factorTiempoMuralla` de las políticas activas). Si la celda está parada por falta de material o por la
  reserva, lo dice.
- **3D**: los campamentos de mercenarios y de bandidos van al doble de tamaño (`MUNDO3D.campamento`) y llevan cartel flotante como las plazas
  («⛺ Mercenarios», «☠ Bandidos · nivel N»).

### Corregido
- **Títulos del servidor**: la Facción que tiene cada título salía con su id cuando no era una de las que llegan completas; ahora sale con su
  nombre y su escudo, tomados del directorio de Facciones.
- **Avisos de alianza**: decían «acepta el vasallaje» (y «te propone un vasallaje») también en una alianza. El tipo llega del motor como
  número en la propuesta y no viene al resolverla: se traduce, y si no viene se busca en la relación que nace o en la propuesta.
- **Rechazo de cambio de residencia**: «puede volver a hacerlo desde 582300140» pasa a «dentro de 3 h» (lo que falta, en tu tiempo).

## [0.66.0] — 2026-10-31 · el carro frente al almacén de la plaza · sync con `VRhino/BronzeAge@1dad4abf`

Contrato regenerado (`src/contrato/REVISION` = 1dad4abf; cambio aditivo, no hace falta mundo ni partida nueva).

### Añadido
- **Carro ↔ almacén de la plaza** (regla de Víctor), en el panel del carro con el héroe dentro de una plaza:
  - cada recurso del carro tiene «A la plaza» (`dejarEnPlaza`): la Facción dueña y sus aliadas o vasallas;
  - el almacén de la plaza, si es de tu Facción, tiene «Al carro» (`cargarDePlaza`), resida o no; el trigo no baja de la reserva;
  - el Gobernador de la plaza tiene la casilla «Cerrar el almacén a los ciudadanos» (`cerrarAlmacenACiudadanos`;
    `Asentamiento.almacenCerradoACiudadanos`). Cerrado, los demás no sacan al carro, pero dejar sigue abierto.
- **Del carro al almacén personal por recurso**: en tu residencia, cada recurso del carro tiene «Al almacén personal»
  (`guardarEnAlmacenPersonal`); «Todo al almacén personal» sigue vaciándolo entero.
- Textos de los rechazos nuevos: `almacen.solo_ciudadanos`, `almacen.cerrado`, `almacen.ni_faccion_ni_aliada` y `almacen.sin_sitio`.

### Corregido
- En el panel del carro, el mismo recurso en el carro y en el almacén personal compartía el campo de cantidad: cada montón tiene ya el suyo.

## [0.65.0] — 2026-10-31 · mundo 3D, fase 5: cierre · sync con `VRhino/BronzeAge@bfb9eb9`

Termina el paso del modo mundo a 3D (plan en [`docs/Mundo_3D.md`](docs/Mundo_3D.md)). El modo mapa y la plaza siguen en 2D.

### Quitado
- **El pintor 2D del modo mundo**:
  - `controlMapaActivo` y las llamadas a `dibujarPantallaSegunModo` desde la pantalla Mapa;
  - los zooms fijos y `seguir` de la cámara 2D (ahora solo la usa el modo mapa);
  - el parámetro `modoMundo` de `pintarTerreno`;
  - las baldosas del suelo de `pintarArtefacto.ts`.

  `render.ts` sigue para el modo mapa y `#/legacy`.

### Cambiado
- **Rendimiento**: la vista 3D ya no rehace la proyección en cada fotograma. Reutiliza el estado mientras no llega otra proyección o cambia
  la selección o la vista previa de fundar. Mientras algo tuyo marcha, recalcula la proyección del instante como mucho cada 33 ms. En vacío,
  de 1,07 ms a 0,002 ms por fotograma.
- La densidad de píxeles del 3D llega como mucho a 1,5 (antes 2).

### Añadido
- `VistaMundo3D.rendimiento()`: lo que tarda cada parte del fotograma, para medir.

## [0.64.0] — 2026-10-31 · mundo 3D, fase 4: lo ajeno, los nombres y la selección · sync con `VRhino/BronzeAge@bfb9eb9`

El modo mundo en 3D ya pinta todo lo que pintaba el 2D (plan en [`docs/Mundo_3D.md`](docs/Mundo_3D.md)).

### Añadido
- **Columnas.** Las de tu Facción, con su rastro discontinuo, y las avistadas, que no traen ruta ni tropa: se ven sus héroes. Cada una va con
  su color, con un carro por caravana enganchada detrás de la tropa y el de fundación con lona, y un anillo discontinuo si está en formación.
- **Caravanas sueltas**, las tuyas con su ruta y también las avistadas (el 2D no las pintaba aunque se podían seleccionar).
- **Campamentos de bandidos** (más tiendas cuanto más nivel), **alijos** y **batallas** (espadas cruzadas, en verde la tuya), encima de la
  niebla (`src/mundo3d/maquetas.ts`).
- **Miradas**: su círculo, azul abierta y gris discontinuo caducada, con los minutos que quedan (`src/mundo3d/marcas.ts`).
- **Selección**: lo seleccionado lleva un aro que late, a su medida.
- **Vista previa de fundar** (panel ⚑): la zona con que nacería la plaza, los sitios de aldea, las parcelas de bosque y el nombre de cada
  nodo de dentro.
- **Nombres** sobre el mundo (`src/mundo3d/etiquetas.ts`): plazas (tenue la recordada), nodos cercanos ya explorados, minutos de las Miradas
  y «⚑ Facción» bajo tu columna en tierra ajena.
- El banco de pruebas trae lo ajeno de mentira, selecciona con un clic y tiene «Fundar aquí».

## [0.63.0] — 2026-10-31 · mundo 3D, fase 3: el mundo · sync con `VRhino/BronzeAge@bfb9eb9`

El modo mundo en 3D ya pinta lo que hay en el mundo (plan en [`docs/Mundo_3D.md`](docs/Mundo_3D.md)). Cada capa conserva su lado de la
niebla, como en el 2D.

### Añadido
- **Árboles** uno a uno donde el artefacto tiene bosque, con copas de 0,3 u (`src/mundo3d/arboles.ts`). Lejos van menos y más grandes, y solo
  hay donde ya exploraste. Quedan fuera del agua, de los cauces, de los caminos, de las laderas muy empinadas y de los claros de las plazas.
- **Ríos** con su anchura (1,5 u, 3 los navegables), **vados** de orilla a orilla y los **nodos** de piedra y metal como rocas
  (`src/mundo3d/paisaje.ts`).
- **Maquetas** a la escala del juego (`src/mundo3d/maquetas.ts`), con una bandera del color de su Facción:
  - plazas: la ciudad al 10 % del radio de su zona, con su muralla y sus casas;
  - pueblos: la aldea con sus campos, el extractor con su bocamina;
  - avanzadas por etapa y en ruinas;
  - obras, y campamentos de mercenarios.

  Las plazas que solo recuerdas van oscurecidas bajo la niebla.
- **Caminos** (sendero, camino, calzada) y **fronteras** bajo la niebla. Encima van la **zona propia** y el **anillo de protección** de los
  campamentos de mercenarios (`src/mundo3d/trazos.ts`).
- **La mira de tu columna**: un aro en el suelo bajo ella, para no perderla entre los árboles.
- El banco de pruebas (`npm run mundo3d`) trae los campamentos del artefacto y maquetas de mentira junto al héroe (`?sinMaquetas` las quita).

### Cambiado
- La vista 3D construye lo que falta alrededor del héroe con un presupuesto de 8 ms por fotograma: primero el suelo, luego el paisaje y los
  árboles.

### Pendiente (fase 4)
- Columnas ajenas, caravanas, bandidos, alijos, batallas y formaciones; los nombres sobre las maquetas; la vista previa de fundación.

## [0.62.0] — 2026-10-30 · mundo 3D, fase 2: se juega en 3D · sync con `VRhino/BronzeAge@bfb9eb9`

El modo mundo pasa a 3D con three.js (plan en [`docs/Mundo_3D.md`](docs/Mundo_3D.md)). El modo mapa y la plaza siguen en 2D.

### Añadido
- **El modo mundo en 3D** (`src/mundo3d/`): el suelo por teselas de 64 u alrededor del héroe con el relieve fino (0,5 u cerca, 1 y 2 u más
  lejos), color por clase de terreno, roca en las laderas, sotobosque y agua; la niebla de guerra en el sombreado con sus tres estados (la
  rejilla de `proyeccion.exploracion`); tu columna (jinetes al frente y la tropa detrás, a ×2) con su ruta pegada al suelo y el aro del destino.
- **Cámara de juego**: sigue al héroe con 35° de apertura; en pantalla cabe lo que dice la visión de la columna (`VISION` del servidor): 15 u
  (alejada 22) el héroe solo y 30 u (alejada 45) con soldados, con cualquier inclinación. Arrastrar gira e inclina (de 10° a 90°), la rueda y
  los botones ＋/－ cambian entre normal y alejada, y las flechas o WASD giran e inclinan.
- **Clic en 3D**: un rayo toca el relieve y el punto del mapa sigue el camino de siempre (`objetoBajoElClic` y `marcharA`); el radio de agarre
  se ajusta a los píxeles por unidad de la cámara.
- **Banco de pruebas** `npm run mundo3d` (`pruebas/mundo3d/`): la vista con el artefacto y el relieve que haya generado el motor en el
  checkout hermano (o `MOTOR`), sin servidor ni cuenta; una columna que va adonde haces clic y una niebla de mentira.
- Sin paquete de relieve (un servidor viejo) se pinta con el raster de 4 u del artefacto; sin WebGL lo dice en el lienzo.

### Cambiado
- **Cuánto cabe en pantalla sigue a la visión de la columna**, no a la del héroe solo: con soldados se ve el doble.
- Dependencia nueva: `three` 0.170.0.

### Pendiente (fases 3 y 4)
- Aún no se pintan en 3D árboles, ríos, plazas, pueblos, avanzadas, campamentos, caminos, fronteras ni lo ajeno (columnas avistadas,
  caravanas, bandidos…); se ven en el modo mapa. La vista previa de fundación en el modo mundo vuelve en la fase 4.

## [0.61.0] — 2026-10-30 · mundo 3D, fase 1: el relieve fino · sync con `VRhino/BronzeAge@bfb9eb9`

Empieza el paso del modo mundo a 3D (plan y decisiones en [`docs/Mundo_3D.md`](docs/Mundo_3D.md)). Esta fase solo trae los datos: no
cambia nada de lo que se ve.

### Añadido
- **Relieve fino del mundo** (`src/mundo/relieve.ts`, contrato 06 §8): el paquete con la altura cada 0,5 u, el que dibujará el 3D. Se baja
  una vez por mundo por la ruta que anuncia la `Bienvenida` (`InfoMundo.url_relieve`), se comprueba que es el anunciado
  (`hash_relieve`) y se guarda en IndexedDB. Se abre por teselas de 64 u, solo las que se piden: `alturaEn` y `aguaEn` en cualquier punto.
  `obtenerRelieve()` lo da a quien lo pida (aún nadie: lo usará la fase 2).

### Cambiado
- **Contrato** regenerado desde `VRhino/BronzeAge@bfb9eb9`: `InfoMundo.url_relieve` y `hash_relieve`, el mensaje `PaqueteRelieve` y la capa
  `coste` del artefacto.
- La caché del artefacto en IndexedDB pasa a `src/mundo/cacheDeUno.ts`, que comparte con el relieve; guarda lo mismo y en el mismo sitio.

## [0.60.0] — 2026-10-29 · Mercado › Caravanas: arreglos y nueva tarjeta · sync con `VRhino/BronzeAge@bcc90a01`

### Corregido
- **Comprar animal y mover carro** fallaban en cualquier carro que no fuera el primero: el índice del carro (`carroIndice`, `sint64`) se
  mandaba en milésimas (el segundo carro llegaba como 1000). Ahora va como entero, igual que lo lee el motor; `salirEn` va como instante.
- **Barra de Liderazgo de la escolta**: no se movía al ceder escuadras porque el motor no publica lo usado. Ahora suma el coste (por
  escalón) de tus escuadras cedidas; si van escuadras de otros residentes, se dice cuántas (su coste solo lo conoce el servidor).

### Cambiado
- **Tarjeta de caravana compacta**: cabecera con estado y «Reservada» (con aviso de que sin reservar puede salir sola en el reparto),
  cifras en una fila (capacidad, velocidad, preparación, carros con animal), carros en filas cortas con su animal o «Comprar» en línea y
  «Mover…» en un desplegable, «＋ Básico / ＋ Reforzado» con su coste junto al título (el reforzado dice si falta la Carpintería).
- **Viaje**: destino junto al título y la carga en rejilla de dos columnas con una barra de carga contra la capacidad, que no deja lanzar
  si te pasas. El botón dice cuánto tarda en prepararse.
- **Crear caravana** dice cuánto falta para poder crear otra (`CARAVANA_COOLDOWN`) o por qué no se puede.

## [0.59.0] — 2026-10-29 · colocar avanzadas desde el mapa · sync con `VRhino/BronzeAge@bcc90a01`

### Añadido
- **Colocar avanzada** (Víctor: desde el mapa, con la columna): en «Lo que llevas», el Gobernador o el Maestro de Obras de su plaza de
  residencia tiene «Colocar avanzada aquí» (`colocarAvanzada` con la posición de su columna). Si no se puede ahí, dice por qué: fuera de la
  zona, la plaza sin el nivel que pide la atalaya, el cupo lleno o no ser el Líder de la columna. El motor comprueba el resto (la ciudad y
  los otros elementos del mapa).
- **Territorio** enseña las avanzadas de la plaza (etapa, distancia, en ruinas, atacada) y sus obras, el cupo (`AVANZADAS.cupoPorNivelDeLaMadre`)
  y cómo se coloca una, con lo que pide la atalaya.

## [0.58.3] — 2026-10-29 · ids de nodo del motor · sync con `VRhino/BronzeAge@bcc90a01`

### Arreglado
- **Marcar un pueblo extractor** fallaba siempre con el nodo (`piedra-727`): el cliente mandaba el id del artefacto del mundo y el motor
  espera el suyo, `nodo-N` (N = posición del nodo entre los de piedra, ganado y minerales del artefacto). Ahora los nodos del mapa llevan el
  id del motor, así que también cuadra qué nodos están ocupados por un pueblo, una obra o un edificio.

## [0.58.2] — 2026-10-29 · trazado y órdenes de la plaza ajena · sync con `VRhino/BronzeAge@bcc90a01`

### Cambiado
- **De visita dentro de una plaza de otra Facción** el motor (bcc90a0) manda en VISTA su trazado y sus órdenes de mercado abiertas. El
  trazado ya se pintaba desde esa ficha; las órdenes se leían solo de FACCION y ahora se leen de cualquier ámbito, así que la pestaña
  Mercado las enseña y se pueden tomar.

## [0.58.1] — 2026-10-29 · Mercado de una plaza ajena · sync con `VRhino/BronzeAge@3cfd61e5`

### Cambiado
- **De visita en una plaza de otra Facción** vuelve la pestaña Mercado (con su candado si la plaza no tiene Mercado): las órdenes abiertas
  de compra y venta de la plaza, que se toman con el carro de tu columna como desde su ficha en el mapa. Hoy el motor aún no manda las
  órdenes de una plaza ajena, así que sale vacía hasta que lo haga.

## [0.58.0] — 2026-10-29 · plaza de otra Facción, de visita · sync con `VRhino/BronzeAge@3cfd61e5`

### Cambiado
- **De visita en una plaza de otra Facción** solo queda lo que se ve o se usa desde fuera (Víctor): Centro urbano con Resumen (nombre de
  la plaza, su Rey y la Facción dueña con su escudo completo) y Territorio. Fuera la subida de nivel y sus requisitos, la auto-construcción,
  Edificios, Producción, Cola, Cargos, Puerta (su estado no llega a quien no es de la Facción), Residencia, Tesorería, Fundación,
  Misiones, Reclutamiento y Taberna (el motor solo deja reclutar y comprar intel en las plazas de tu Facción). El Mercado tampoco, por
  ahora: el motor no manda las órdenes de una plaza ajena.

## [0.57.2] — 2026-10-29 · de visita en una plaza aliada · sync con `VRhino/BronzeAge@3cfd61e5`

### Arreglado
- **Entrar en una plaza de otra Facción** (aliada): el héroe desaparecía del mapa pero no salía la pantalla de la plaza, así que no había
  cómo salir. El motor solo da el interior de una plaza (ámbito ASENTAMIENTO) a los de su Facción; ahora, si estás dentro de una ajena, el
  cliente monta la pantalla de visitante con su ficha del mapa (VISTA o FACCION) y se sale por la ventana «Salir al mundo» como siempre.

## [0.57.1] — 2026-10-29 · Liderazgo de las escuadras por escalón · sync con `VRhino/BronzeAge@3cfd61e5`

### Arreglado
- **Liderazgo de una escuadra**: el cliente ponía como coste sus hombres (30 lanceros = 30) y sumaba de más (115 / 100 con cuatro escuadras
  que cuestan 35). Ahora va por el escalón de su tropa (`LIDERAZGO.costePorEscalon` y `TROPAS_RECLUTABLES` de `/v1/datos`), como el motor:
  la corona de cada escuadra, el total y el tope ya cuadran.
- **Pasarse del tope**: en la ventana «Salir al mundo» no se sale, ni se convoca, ni se une a un ejército, ni se guarda el loadout si la
  tropa elegida pasa del Liderazgo del héroe; avisa en rojo. En el ejército en preparación no se guardan cambios que se pasen y el Líder no
  parte si su tropa guardada se pasa.

## [0.57.0] — 2026-10-29 · tropa de los demás en el ejército en preparación y almacén del pueblo al día · sync con `VRhino/BronzeAge@3cfd61e5`

### Cambiado
- **Contrato regenerado** contra el motor 3cfd61e5: `SeleccionDeSalida.tropa_ids` (la tropa de cada escuadra elegida, en el orden de
  `escuadron_ids`).
- **Integrantes del ejército en preparación**: las escuadras de los otros héroes se ven con el icono de su tropa (el nombre sale del catálogo
  de `/v1/datos`), en vez de huecos vacíos.
- **Almacén del pueblo por dentro**: el motor ya lo refresca cada minuto a quien está dentro y es de la Facción de la plaza madre; el cliente
  lo pinta sin cambios.

## [0.56.1] — 2026-10-29 · escuadras ajenas del ejército en preparación · sync con `VRhino/BronzeAge@db80cb87`

### Cambiado
- **Integrantes del ejército en preparación**: de las escuadras de otro héroe el motor solo manda el id, no la tropa. En vez de «Sin tropa»
  sale un hueco sin icono por cada escuadra suya, hasta que el motor mande de qué tropa es.

## [0.56.0] — 2026-10-29 · ejército en preparación con el reparto de la ventana de salida · sync con `VRhino/BronzeAge@db80cb87`

### Cambiado
- **Salir como ejército**: con un ejército en preparación, la ventana «Salir al mundo» se reparte como la normal. A la izquierda, donde va
  «Cómo sales», los integrantes con su nombre y debajo los iconos de la tropa que lleva cada uno (más las peticiones y la Caravana); a la
  derecha, la carga de tu carro; abajo, tu tropa en espacios con ✕, «+» y ‹ › para el orden de combate, «Guardar cambios» y los botones
  del Líder (Salir con el ejército, Cancelar) o de Separarme.

## [0.55.1] — 2026-10-29 · ficha del pueblo en el mapa sin almacén · sync con `VRhino/BronzeAge@db80cb87`

### Cambiado
- **Ficha del pueblo en el mapa**: ya no enseña el almacén ni el rebaño. Fuera del pueblo el motor no los refresca cada minuto y se veían
  congelados (Víctor: se quitan de la ventana de interacción). Siguen en la pantalla de dentro del pueblo y en la plaza madre.

## [0.55.0] — 2026-10-29 · tecnología conectada al motor · sync con `VRhino/BronzeAge@db80cb87`

### Arreglado
- **Tecnología**: el panel salía vacío porque el cliente no leía lo que manda el motor. Ahora mapea `EstadoTecnologia` (era y logros, ámbito
  HEROE), `TecnologiasFaccion` (aparecidas, adoptadas, reveladas con su descubridora y épicas posibles, ámbito FACCION), los Aedas residentes
  de tu Facción con su épica (FACCION) y los itinerantes a la vista (VISTA). El hito de cada revelada sale del catálogo y las plazas de tu
  Facción vistas en el mapa cuentan para elegir dónde.

## [0.54.0] — 2026-10-29 · iconos de tropa en todas las listas y escolta de la aldea · sync con `VRhino/BronzeAge@db80cb87`

### Cambiado
- **Icono de la tropa** en toda lista de escuadras: Héroe (escuadras y editor de loadout), columna, ejército en preparación y su lista de
  integrantes, unirse desde la plaza, campamento (toda tu tropa, reclutar y préstamo), escolta del Mercado, guarnición y escolta del pueblo,
  héroes ajenos y tropa inspeccionada, informe de combate y guarnición del informe de Intel (que ahora dice el nombre de la tropa, no su id).
- **Aldea → Acarreo y escolta**: se ve el cupo de escolta (usado / cupo, con su barra). Dentro del pueblo no se está en la madre, así que el
  Mercado se lee de su ficha; «Escoltar» se apaga si la escuadra no cabe.
- **Trazado de la aldea**: el carro de acarreo solo se dibuja cuando está parado en el pueblo.

## [0.53.0] — 2026-10-29 · todas las Facciones en la lista · sync con `VRhino/BronzeAge@db80cb87`

### Cambiado
- Contrato regenerado desde el motor db80cb87: llega en `VISTA` el **directorio ligero de Facciones** (`DirectorioFacciones`), con todas las
  del mundo, también para quien ya tiene Facción.
- **Facción → Facciones**: la parte «Sin contacto» sale ahora del directorio, con todas las Facciones (sin las derrotadas), su escudo, su nivel y
  sus miembros. Las conocidas siguen con su ficha completa; sus miembros salen del directorio si la ficha no los trae.

## [0.52.0] — 2026-10-29 · ventana «Salir al mundo» común y aldea por dentro · sync con `VRhino/BronzeAge@fd9cd58`

### Cambiado
- **Salir al mundo**: una sola ventana, centrada como el diario de misiones, para tu residencia, una plaza ajena, el campamento de mercenarios y
  un pueblo (`src/ui/ventanaSalida.ts`). A la izquierda cómo sales (columna personal o ejército, con las convocatorias abiertas), a la derecha
  la carga del carro y abajo la tropa: 5 espacios (más si el Liderazgo da para ello) con su icono, ✕ para quitar y un «+» que abre la lista de
  escuadras que caben. Sale cargado el loadout activo (todo, si no tiene escuadras); se puede elegir otro loadout y, con **Guardar loadout**,
  dejar en él el cambio. Sin guardar vale solo para esa salida. De visita (plaza ajena, pueblo, campamento donde no resides) los espacios
  enseñan la columna con la que entraste, sin cambios. Con un ejército en preparación, la ventana enseña ese panel. Desaparecen el panel
  «Salir» de la plaza, la pestaña «Salir» del campamento y el botón «Salir al mapa» del pueblo.
- **Dentro de una aldea o un pueblo**: la pantalla toma la forma de la de la plaza. Al centro su trazado, con los huecos de todas las granjas y
  corrales de la aldea (vacíos y con el nivel que los trae los que aún no tiene), el almacén y el carro de acarreo; en un extractor, su
  edificio. Debajo, el almacén como la tira de la plaza. A la derecha, pestañas: Resumen, Guarnición, Acarreo y escolta, y Carga.

## [0.51.1] — 2026-10-29 · Reclutamiento solo con lo desbloqueado · sync con `VRhino/BronzeAge@fd9cd58`

### Cambiado
- **Plaza → Reclutamiento**: vuelven a esconderse las tropas que la Facción aún no puede formar (tecnología, edificio o su nivel), en vez de
  salir apagadas. Los edificios sin ninguna tropa disponible no salen.

## [0.51.0] — 2026-10-29 · fichas de tropa en Reclutamiento · sync con `VRhino/BronzeAge@fd9cd58`

### Cambiado
- **Plaza → Reclutamiento**: la lista de filas pasa a una rejilla de botones por edificio militar, uno por tropa, con un icono dibujado para
  cada una de las 27 (provisional, `src/ui/iconosTropa.ts`). Encendidas las que la Facción puede formar ya; apagadas, con el motivo al pasar el
  ratón, las que piden tecnología, el edificio o más nivel (antes se escondían). Un número en la esquina dice cuántos hombres tienes ya de esa tropa.
- Al elegir una tropa se abre su **ficha** encima de la rejilla: icono grande, escalón, edificio y nivel que pide, hombres, poder, velocidad,
  coste de Liderazgo (bloque `LIDERAZGO.costePorEscalon`), de qué población salen y cuántos libres hay, el coste de lo que falta con lo que no
  alcanza en rojo, y un botón **Reclutar / Reponer** más pequeño que antes.

## [0.50.0] — 2026-10-29 · edificios con iconos y arreglos · sync con `VRhino/BronzeAge@fd9cd58`

### Cambiado
- **Plaza → Edificios**: el desplegable de «Añadir a la cola» pasa a una rejilla de botones, uno por edificio, con un icono dibujado para el
  cliente (provisional). Encendidos los que se pueden construir ahora; apagados, con el motivo al pasar el ratón (nivel de la plaza,
  tecnología, único, cantera ya hecha, Gran Fundición fuera de la capital o sin nivel de Facción). La lista sale del catálogo del motor, así que
  ya aparecen la **Cantera** (una por plaza), las Caballerizas y la Sala del Consejo. Los edificios construidos y la cola llevan también su icono.
- **Pedir ingreso** (sin Facción): todas las Facciones con su escudo, lo público, miembros y plazas.

### Arreglado
- Una columna que entró en una plaza, un campamento, un pueblo o una avanzada ya no se pinta en el mapa encima del lugar (`dentroDe`).
- **Inspeccionar** una plaza (o una columna o una caravana) enseña el informe en su ficha: el cliente no leía los informes del motor.

## [0.49.0] — 2026-10-29 · mapa, territorio, avisos y experiencia de Facción · sync con `VRhino/BronzeAge@fd9cd58`

### Añadido
- **Modo mapa**: en el mundo, un clic sobre una plaza, un campamento (de mercenarios o de bandidos), un pueblo, una avanzada, un alijo, una
  batalla o un ejército lo selecciona y marcha hacia él, como en el modo mundo, y vuelve al mundo. Un clic en el suelo no mueve a nadie, y desde
  dentro de una plaza el mapa sigue siendo solo para mirar.
- **Avanzadas en el mapa** (atalaya, fuerte y ciudadela, propias y ajenas a la vista), con su ficha. En el mundo, un clic en un pueblo o una
  avanzada también lleva tu columna hacia él.
- **Círculo de fundar**: las parcelas de bosque de la zona inicial, en verde las libres (una Leñera cada una) y en rojo las ocupadas o en la
  zona de otra plaza conocida, y en el panel cuántas Leñeras cabrían.
- **Plaza → «Territorio»** (antes «Pueblos»): arriba, lo que hay ahora en su zona de influencia, nodos por tipo y parcelas de bosque, libres y
  ocupados; debajo, sus pueblos como antes.
- **Barra de experiencia** de la Facción en el panel de la izquierda, con los umbrales de nivel de los datos del motor.

### Cambiado
- **Confirmaciones con un cuadro del juego** en vez del `confirm` del navegador: hacer de una plaza tu base, residir en un campamento, dejar la
  residencia o la Facción, traspasar el trono, replegar el ejército, borrar un loadout, destruir un pueblo, desarmar la Caravana de Fundación y
  la diplomacia (guerra, vasallaje, romper, rebelarse). Escape cancela e Intro acepta.

## [0.48.0] — 2026-10-29 · Facción sin Resumen y con Plazas · sync con `VRhino/BronzeAge@fd9cd58`

### Añadido
- **Facción → pestaña «Plazas»**: las plazas de tu Facción, la capital primero, con su nivel, dónde están, cuántos ciudadanos residen en cada
  una y «Ver en el mapa» (cierra la ventana y centra el mapa en ella).

### Cambiado
- **Fuera la pestaña Resumen**: lo suyo (nivel, reputación, ciudadanos, Rey, Embajador, aviso de solicitudes, Liga y títulos del servidor) pasa
  al panel fijo de la izquierda. La ventana abre en Miembros.

## [0.47.0] — 2026-10-29 · lista híbrida de Facciones · sync con `VRhino/BronzeAge@fd9cd58`

### Cambiado
- **Lista de Facciones híbrida**, en la pestaña Facciones y en «Pedir ingreso» (sin Facción): las **conocidas** (la tuya, las de tu Liga, con
  las que tienes relación activa o de las que conoces alguna plaza en el mapa) salen con escudo, lo público, miembros y plazas; las **sin
  contacto**, solo con el nombre (y el botón «Pedir ingreso» si no tienes Facción). Es presentación del cliente: el motor sigue mandando la
  forma pública de todas.

## [0.46.0] — 2026-10-29 · misiones sin leer y ventana de Facción · sync con `VRhino/BronzeAge@fd9cd58`

### Añadido
- **Facción → pestaña «Facciones»**: la lista pública de todas las Facciones, con su escudo completo a la izquierda, el nombre y lo público
  (nivel, reputación, Rey, Embajador, capital, Liga, si admite a otras en sus ataques, si fue derrotada y qué es para la tuya) y, a la derecha
  del todo, sus miembros y sus plazas. Las plazas son las que conoces (vistas o recordadas en el mapa): el motor no publica el total.

### Cambiado
- **Misiones**: las nuevas o sin leer se marcan en color (borde y texto terracota) hasta que las abres, también en las tarjetas de la plaza y
  la Facción; cada grupo (Mías, Mi plaza, Mi Facción) se pliega y lleva cuántas tiene sin leer.
- **Ventana de Facción**: un panel fijo a la izquierda (un cuarto de la pantalla) con el escudo grande y centrado, el nombre debajo y, abajo,
  el número de plazas, los títulos de tu Facción y «Dejar la Facción»; las pestañas, a la derecha. Resumen ya no repite el escudo ni el
  nombre, y «Dejar la Facción» sale de Ajustes del Rey.

## [0.45.0] — 2026-10-29 · ventana de misiones · sync con `VRhino/BronzeAge@fd9cd58`

### Cambiado
- **Misiones** en una ventana centrada, como el diario de misiones de WoW pero en bronce y arcilla: a la izquierda los nombres por grupo
  (Mías, Mi plaza, Mi Facción) con su estado (cumplida, seguida, nueva) y las hechas plegadas; a la derecha, más ancha, la misión abierta con
  su descripción, objetivos, detalles y recompensas, y abajo los botones «Seguir» / «Dejar de seguir» y «Reclamar». Pulsar una misión del
  rastreador abre la ventana en esa misión. La subpestaña de la plaza y la pestaña de la Facción siguen con sus tarjetas.

## [0.44.0] — 2026-10-29 · gestionar pueblos y aldeas desde dentro · sync con `VRhino/BronzeAge@fd9cd58`

Contrato regenerado (`src/contrato/REVISION` = fd9cd584; cambio aditivo, no hace falta mundo ni partida nueva).

### Añadido
- **Dentro de un pueblo o una aldea**, para los ciudadanos de la Facción de la plaza madre y con la columna con la que entraste:
  - **Guarnición**: dejar escuadras de tu columna («Dejar») y recogerlas («Retirar») dentro de tu cupo de Liderazgo (30 en nivel 1 y 15 más
    por nivel de la aldea), con su barra; se ve también lo que han dejado otros héroes (`guarnecerPueblo`, `retirarDePueblo`).
  - **Carga**: del almacén del pueblo al carro de tu columna y dejarle lo que produce, con la barra del carro (`cargarDePueblo`, `dejarEnPueblo`).
  - **Escolta del carro de acarreo** con escuadras de tu columna, con el carro parado en el pueblo (`asignarEscolta` / `quitarEscolta`).
  - **Mejorar la aldea** desde dentro (el Gobernador o el Maestro de Obras de la madre).
- Las escuadras en la guarnición de un pueblo aparecen como «Guarneciendo un pueblo» en Héroe y en el campamento.
- Mensajes de los rechazos nuevos (`pueblo.escuadra_fuera_de_tu_columna`, `pueblo.recurso_ajeno`, `pueblo.almacen_sin_sitio`…).

## [0.43.0] — 2026-10-28 · pueblos por dentro, tablón y mapa · sync con `VRhino/BronzeAge@14e49ae`

Sin cambios en el contrato.

### Añadido
- **Entrar en pueblos y aldeas** (`entrarEnPueblo` / `salirDePueblo`): botón «Entrar» en la ficha del pueblo con tu columna a su puerta (un
  ejército entra por orden de su Líder). Dentro, una pantalla con su almacén, el rebaño y su tope, la guarnición de serie, el carro de acarreo y
  quién hay dentro, y «Salir al mapa». Por ahora dentro solo se mira: el motor aún no tiene órdenes que se den desde el pueblo (pedidas).
- **Escolta del carro de acarreo** desde la plaza madre (pestaña Pueblos), con el carro parado en el pueblo, como la de las caravanas comerciales.

### Cambiado
- **Modo mapa**: vuelve el detalle de antes de cerca; solo con mucho mundo a la vista (más de 600 u de ancho, `ANCHO_VISTA_GENERAL` en
  `render.ts`) ríos, vados y nodos van en una capa hecha una vez.
- **Tablón**: tarjetas que no se desbordan: título con su estado, descripción, etiquetas, avance y al pie la recompensa en etiquetas y un
  botón corto («Aceptar» / «Reclamar»); la explicación y quién aporta, plegados.

## [0.42.0] — 2026-10-28 · mejoras del cliente de jugador · sync con `VRhino/BronzeAge@14e49ae`

Sin cambios en el motor ni en el contrato.

### Añadido
- **Aldea agrícola: dónde hay tierra fértil.** Al elegir el sitio en el mapa se pintan en verde los puntos donde cabe (tierra firme, dentro de la
  zona, fertilidad mínima y separación de plazas y pueblos) y en gris los fértiles demasiado cerca de algo. La pestaña Pueblos dice si la zona
  tiene sitio y su mejor fertilidad, y el panel de Fundar avisa antes de fundar si la plaza nueva tendrá tierra para una aldea. El camino
  hasta la plaza no se puede comprobar aquí: un punto verde aún puede salir rechazado por eso.
- **Vados** en el mapa del mundo: una franja de piedras atravesando el río.
- **Carro con barra de llenado**: capacidad, lo que llevas y el porcentaje (verde, ámbar desde el 80 %, rojo lleno), también en el almacén personal.
- **Carga del carro al preparar un ejército**: dentro del panel de preparación eliges qué cargas del almacén de la plaza (o de tu almacén
  personal en un campamento) y lo guardas con «Guardar carga» (`cambiarSeleccionDeConvocatoria.carga`).
- **Facción a pantalla completa** con pestañas: Resumen, Miembros, Tablón, Misiones, Diplomacia y Ajustes del Rey. Sustituye al panel lateral.

### Cambiado
- **Producción**: lo producido en verde, lo consumido en rojo y el neto con su color.
- **Almacén personal**: solo aparece dentro de tu residencia o con tu columna a su puerta, que es donde lo deja usar el motor. Dentro de la
  residencia ya se puede sacar al carro.
- **Tesorería**: tabla con solo los recursos que la plaza produce o guarda (hay, producción por minuto y reserva), «+ Añadir recurso» para
  otros, un único «Guardar reserva» y las políticas de cargo en una sección plegable.
- **Modo mapa más ligero**: ya no se repinta 5 veces por segundo si nada se mueve, junta los repintados del arrastre y el zoom en uno por
  fotograma y, de cerca, usa la imagen del mundo ya hecha en vez de árboles sueltos y nombres de nodo.

## [0.41.1] — 2026-10-28 · elegir en el tablón · sync con `VRhino/BronzeAge@14e49ae`

### Corregido
- **Tablón**: «Elegir las de la semana que viene» se cerraba al marcar una casilla en el panel de la Facción y no dejaba guardar.
  Probado contra el motor con el mundo nuevo: aceptar una individual y guardar la elección funcionan, y el aviso de bosque cerrado al
  fundar coincide con lo que rechaza el motor.

## [0.41.0] — 2026-10-28 · tablón de misiones, participación y cambios del motor del 28-10 · sync con `VRhino/BronzeAge@14e49ae`

Contrato regenerado (`src/contrato/REVISION` = 14e49ae4). Hace falta el mundo nuevo y partida nueva (lo pide el motor).

### Añadido
- **Tablón de misiones recurrentes** (mecánica 55): pestaña «Tablón» en el Centro urbano y sección en la Facción. Diarias y semanales con lo
  que falta para renovarse; aceptar las individuales (con su tope semanal y el cargo que piden), avance, quién aporta a las grupales y
  reclamar. El Gobernador y el Rey eligen hasta 7 diarias y 7 semanales para la semana que viene (`aceptarMision`, `elegirTablon`,
  `reclamarRecompensa`). Los avisos de una recurrente cumplida llevan su título y mandan al Tablón.
- **Participación** (mecánica 54): en «Cargos», los residentes de la plaza con su cargo y sus puntos (y quien sumó sin residir); en la
  Facción, los miembros con cargos, residencia y su suma.
- **Producción**: por recurso, lo producido y lo consumido en el último minuto además del neto (mecánica 60).
- **Misiones**: «Más» con la explicación de cada misión que publica el motor.
- **Fundar**: aviso en rojo si el punto está en bosque cerrado (`FUNDACION.densidadBosqueMaximaParaFundar`) y mensaje para
  `fundacion.bosque_denso`.
- Mensajes para los rechazos nuevos `mision.*` y `tablon.*`.

### Cambiado
- **Alijos**: traen una sola cosa (oro, madera, piedra o trigo); la ficha dice qué y cuánto.
- **Subida a nivel 2**: los requisitos enseñan la Granja a nivel 2 (`edificiosConNivel`).
- El radio de la zona inicial (vista previa de Fundar) se lee de `reglas.territorio` de `/v1/datos`.
- F1 «Una capital»: «Funda la primera plaza de tu Facción».
- Los plazos largos se dicen en horas o días («3 h», «2 d»), no en cientos de minutos.

## [0.40.2] — 2026-10-28 · cifras de producción · sync con `VRhino/BronzeAge@f4585ac`

### Corregido
- **Producción**: las cifras enteras salen sin decimales («0/min», no «0.0/min»), y los negativos pequeños con un decimal.
- El neto de un recurso con el almacén lleno lo dice («almacén lleno»): lo que se produce de más se pierde y el neto sale 0.

## [0.40.1] — 2026-10-28 · suelo de la plaza, error de reclutar en unidades y borrar avisos · sync con `VRhino/BronzeAge@f4585ac`

### Cambiado
- **Vista de asentamiento** sin rejilla: el fondo toma el color del terreno donde está la plaza en el mapa (llano, colina, costa…),
  moteado, con bosquecillos en los bordes.
- **Reclutar sin trigo de reserva**: el mensaje da unidades («la reserva de 70 y hay 21»), no milésimas.

### Añadido
- **Avisos urgentes**: cada tarjeta lleva a su derecha una × para borrarla.

## [0.40.0] — 2026-10-28 · Centro urbano reordenado · sync con `VRhino/BronzeAge@f4585ac`

### Cambiado
- **Subida de nivel** fuera de las subpestañas, entre las pestañas de edificio y las del Centro urbano: el botón arriba (apagado si no se
  cumple o no eres Gobernador) y los requisitos debajo en un panel plegable.
- **Producción** y **Recetas** en una sola pestaña, cada elemento plegable. La producción enseña ahora los extractores y granjas activos
  por tipo (el motor no publicaba la producción por edificio y salía vacía), con el neto real de cada recurso (la tendencia del almacén),
  la base del catálogo y la mano de obra.
- **Cargos**: cada cargo con quien lo ocupa (o «vacante») y un botón «Cambiar» al lado; el combo ocupa el sitio del nombre y el botón pasa
  a «Asignar». Se ven aunque no puedas nombrar.
- **Muralla** oculta hasta que la plaza llega a nivel 2; cada anillo dice el nivel que pide (empalizada 2, piedra 3, adarve 4; antes ponía 3).
- **Aliados** deja de ser pestaña: va al final de «Puerta». **Información**, la última pestaña.
- **Fundación**: los requisitos en verde si se cumplen y en rojo si no.

## [0.39.3] — 2026-10-28 · carro al salir, víveres al entrar, carro del ejército y círculo de Fundar · sync con `VRhino/BronzeAge@f4585ac`

### Arreglado
- **Carga del carro al salir**: el oro del almacén no salía en la lista (se excluía desde que había oro de botín aparte); si solo tenías
  oro decía que no había nada que cargar. Ahora se carga como cualquier recurso.
- **Círculo de Fundar**: pintaba la zona inicial con 30 u (el radio del TypeScript) y contaba los nodos y bosques de ese círculo. El motor
  funda con 6 u (`ReglasTerritorio.radio_inicial`); el círculo y la lista de recursos usan ahora 6, con los nombres de los recursos.

### Añadido
- **Víveres al entrar en tu residencia**: al entrar en tu campamento, el cliente pide `repostarEnCampamento` (gratis) si no los tienes al
  máximo, así la siguiente salida sale llena aunque la ración de salida aún no toque.
- **Carro en el panel Ejército** del mapa (⚑): el mismo bloque de carro y almacén que en «Lo que llevas», cuando vas en un ejército.

## [0.39.2] — 2026-10-28 · nodos de hierro en el mapa · sync con `VRhino/BronzeAge@f4585ac`

### Arreglado
- Los **nodos de hierro** salían como un círculo blanco enorme: el mapa no conocía el hierro (ni icono ni color). Ahora se pintan como
  el cobre y el estaño, con el icono de mena en gris acero y la palabra «Hierro». Añadidos también los nombres, colores e iconos de
  hierro, lingote, armas de hierro, armadura de bronce de calidad, carro de guerra y chatarras.

## [0.39.1] — 2026-10-28 · fuera el «oro de botín» · sync con `VRhino/BronzeAge@f4585ac`

### Quitado
- El **oro de botín** como bolsa aparte (ya no existe en el motor): el oro de los bandidos y de los alijos es oro normal y va al carro de
  la columna (lo que no cabe se pierde). Fuera la línea del panel Carro, la casilla del Resumen del campamento y los textos de ayuda.
  En el mercado y la taberna del campamento se paga con el oro del almacén (si resides) o del carro (si no).

## [0.39.0] — 2026-10-27 · pueblos y aldea agrícola · sync con `VRhino/BronzeAge@7086ebc`

### Añadido
- **Pestaña «Pueblos»** del Centro urbano: cupo por nivel de la plaza, lista de pueblos (almacén, rebaño, fertilidad, carro) y de obras
  (pendiente de materiales, levantándose), con **Mejorar** la aldea, **Reponer carro**, **Destruir** y **Cancelar** obra. Con cupo libre,
  el Gobernador o el Maestro de Obras residentes marcan una **aldea agrícola** (eligiendo el sitio en el mapa, con la zona de la plaza
  resaltada) o un **extractor** sobre un nodo libre de piedra o mineral de la zona (desde el nivel 2). El coste que se enseña incluye el
  carro de acarreo con su buey.
- **Obras y pueblos en el mapa**: icono de aldea, de pueblo y de obra. La ficha de una obra dice qué pide, qué falta y cuándo termina, y
  trae **«Entregar materiales»**, que entrega lo que lleve la columna (primero el carro, luego las caravanas) si está a la puerta; si no,
  «Ir» la lleva hasta ella.
- **Subida de nivel** en el Resumen: requisitos del nivel siguiente (pesants, edificios activos, aldea activa, coste en el almacén) con
  ✓/✗ y el botón para pedirla.

## [0.38.5] — 2026-10-27 · contrato de la aldea agrícola y la cría · sync con `VRhino/BronzeAge@7086ebc`

### Cambiado
- Contrato regenerado de 7086ebc (foto BAN47: hace falta partida nueva y el artefacto de mundo nuevo, sin nodos de ganado). Mensajes para
  los rechazos nuevos: `ascenso.falta_aldea` (el nivel 2 pide una aldea agrícola activa), `obra.solo_en_aldea` (el Corral va en la aldea) y
  los de marcar y mejorar la aldea (`pueblo.*`). La interfaz de pueblos y de la aldea aún no está en el cliente.

## [0.38.4] — 2026-10-27 · fundar con la Caravana de Fundación enganchada · sync con `VRhino/BronzeAge@52fb7d4`

### Arreglado
- **Fundar** (panel ⌂ del mundo): con la Caravana de Fundación enganchada no salía «Fundar aquí», porque se buscaba en
  `caravanasAdjuntasIds` (las comerciales) y la de fundación viene ahora en `Ejercito.caravanaFundacionId`. Funda el Líder de la columna;
  a los demás se les dice quién. Si el sitio no vale, se explica por qué (cerca de un campamento o de otra plaza, agua, cima…) en vez de
  enseñar solo las coordenadas.

## [0.38.3] — 2026-10-27 · rastreador de misiones arriba a la derecha · sync con `VRhino/BronzeAge@52fb7d4`

### Cambiado
- En el mundo, el **rastreador de misiones** pasa de arriba a la izquierda a arriba a la derecha, para no chocar con los menús de ese lado.
  La ficha de Selección, que abre en la misma esquina, queda por encima. En la plaza y el campamento sigue al principio de la columna izquierda.

## [0.38.2] — 2026-10-27 · marcha forzada junto a los víveres · sync con `VRhino/BronzeAge@52fb7d4`

### Cambiado
- **Marcha forzada** también en la barra de víveres del mundo, a su izquierda: botón «» Marcha forzada», encendido (terracota) cuando está
  puesta y apagado cuando no. Solo el Líder lo pulsa; los demás ven el estado. Sigue también en el panel ⚑.

## [0.38.1] — 2026-10-27 · la Caravana de Fundación espera dentro y se la lleva el ejército · sync con `VRhino/BronzeAge@52fb7d4`

### Cambiado
- **Caravana de Fundación** (motor d8ef09c): ya no sale al mapa al lanzarla o comprarla; espera dentro de su plaza o campamento. Al preparar
  un ejército allí, el Líder ve «¿Os lleváis la Caravana de Fundación?» (No / Sí, llevar car-N con lo que lleva) y, al pulsar «Salir con el
  ejército», se manda con `partirConvocatoria.caravanaFundacionId`. La que espera dentro no se pinta en el mapa; la enganchada va detrás de
  su ejército por `Ejercito.caravanaFundacionId`, también en los ejércitos ajenos avistados. Textos del Fondo del campamento y de la pestaña
  Fundación de la plaza al día; mensajes para `fundacion.no_esta_aqui`, `caravana.desconocida`, `caravana.faccion_ajena` y
  `columna.personal_sin_caravanas`.
- **Textos de las misiones** del catálogo del motor (`GET /v1/datos`, `Misiones_Textos.TEXTOS_MISIONES`): títulos, textos y nombres de las
  barras. Los del cliente quedan de reserva.

## [0.38.0] — 2026-10-27 · misiones · sync con `VRhino/BronzeAge@7b949f7`

### Añadido
- **Misiones** (mecánica 49 del motor; hace falta partida nueva, foto BAN46). Botón **Misiones** en la barra con pestañas Mías, Mi plaza y
  Mi Facción: cada misión con su texto, su recompensa y una barra por condición. Las siguientes son sorpresa: solo se ven al activarse, con
  un aviso «Nueva misión» y la marca «nueva». **Reclamar** (`reclamarRecompensa { duenoId, misionId }`) cuando está cumplida, solo quien
  puede: las tuyas tú, las de la plaza su Gobernador (o un residente si no hay), las de la Facción el Rey; a los demás se les dice quién.
- **Rastreador** de hasta 3 misiones seguidas (Seguir / Dejar de seguir, guardado en este navegador): flota arriba a la izquierda en el
  mundo y va al principio de la columna izquierda en la plaza y el campamento; se pliega, y al pulsar una abre el panel en su pestaña. Las
  tuyas nuevas entran solas mientras haya hueco; las reclamadas salen.
- Contador de cumplidas por reclamar en el botón Misiones; avisos `mision.cumplida` (urgente) y `mision.reclamada`.
- Subpestaña **Misiones** en el Centro urbano de la plaza y lista de misiones al final de la pestaña Facción.
- Textos: los publicará el motor en un catálogo de `GET /v1/datos` (se usa en cuanto llegue); mientras, el cliente lleva los del diseño.

## [0.37.1] — 2026-10-27 · el ejército con la Caravana de Fundación la lleva pegada detrás · sync con `VRhino/BronzeAge@6bf35ee`

### Añadido
- **Caravana enganchada, pegada detrás de su columna en el mapa**: un carromato (`delapouite/caravan`, icono `caravanaFundacion`) si es la
  Caravana de Fundación, un triángulo pequeño si son comerciales; va al lado contrario de hacia donde marcha y se mueve con ella. Ya no se
  pinta encima de la columna como una caravana suelta. La de fundación no viene en `caravanasAdjuntasIds`: se reconoce por estar `adjunta`
  con su titular en la columna. La de fundación suelta también se pinta con el carromato.

## [0.37.0] — 2026-10-27 · marcha forzada · sync con `VRhino/BronzeAge@6bf35ee`

### Añadido
- **Marcha forzada** en el panel Ejército (⚑) del mundo: el Líder de la columna (también la personal) la pone o la quita con un botón
  (`marchaForzada { ejercitoId, activa }`). Va ×1,5 de rápido y, solo mientras marcha, come ×2 de víveres; se queda puesta hasta que se quita.
  Los demás integrantes ven si está puesta. El plan y el ritmo de víveres ya llegan recalculados del motor.

### Contrato
- Regenerado desde `6bf35ee` (`Orden.marcha_forzada`, `Ejercito.marcha_forzada`).

## [0.36.2] — 2026-10-27 · solo se ve la tropa desbloqueada · sync con `VRhino/BronzeAge@3edba48`

### Cambiado
- **Campamento de mercenarios**: la pestaña Tropa ya no enseña las tropas que el campamento no ha desbloqueado (antes salían apagadas).
  Si no tiene ninguna, lo dice.
- **Asentamiento**: el reclutamiento escondía lo no adoptado solo si el servidor mandaba la tecnología, y el motor la manda en otra entidad
  (`TecnologiasFaccion` del ámbito FACCION), así que salía todo. Ahora la proyección lleva `tecnologiasAdoptadas` y se esconde lo que tu
  Facción no ha adoptado.

## [0.36.1] — 2026-10-27 · nombres de héroes en vez de ids · sync con `VRhino/BronzeAge@3edba48`

### Corregido
- **Salían ids de héroe (`heroe-59`) en vez de su nombre** en la Facción (Rey, Embajador, solicitudes), las convocatorias (Líder,
  integrantes, peticiones), las columnas, los cargos y los avisos. Cada mensaje del servidor trae ahora `nombres_heroes` con el nombre de
  los héroes que nombra; el cliente los junta en el almacén (`Almacen.nombresHeroes`, solo se añaden) y `nombreDeHeroe` los usa. Un héroe
  sin nombre (creado antes de c5c6111) sale como «Héroe N», nunca como su id.

### Contrato
- Regenerado desde `3edba48` (`MensajeDeServidor.nombres_heroes`, campo 12).

## [0.36.0] — 2026-10-27 · árboles y bosques como el admin · sync con `VRhino/BronzeAge@f3b8226`

### Cambiado
- **Árboles y bosques pintados como el admin web**: de cerca, cada árbol es una copa redonda de verde variable con su sombra y un brillo
  (antes, triángulos oscuros), ni en el agua ni en las cimas; el suelo del bosque se oscurece según la densidad y, de lejos, el bosque se
  mezcla con el verde del admin (hasta un 85 %, con la luz de la altura).
- **Nodos como el admin**: de lejos, su icono pequeño (antes, un punto); la piedra en gris piedra. El anillo de protección de los
  campamentos de mercenarios, con la misma opacidad que el admin.

## [0.35.2] — 2026-10-27 · iconos de pueblo y avanzada · sync con `VRhino/BronzeAge@f3b8226`

### Añadido
- `src/mundo/iconosMapa.json` lleva también `pueblo` (`delapouite/hut`) y `avanzada` (`delapouite/watchtower`), para que el admin web use los
  mismos iconos. Este cliente aún no pinta pueblos ni avanzadas.

## [0.35.1] — 2026-10-27 · aviso del mundo abajo a la izquierda y víveres del ejército · sync con `VRhino/BronzeAge@f3b8226`

### Corregido
- **El aviso del mundo quedaba debajo de la barra de víveres** (los dos abajo en el centro). Ahora sale abajo a la izquierda.
- **Víveres de un ejército: «700 / 350» con dos héroes.** El tope es `capacidadViveresPorHeroe` por cada héroe de la columna, como en el
  motor (`racion::capacidad_viveres`): ahora sale «700 / 700» y baja a medida que comen.

## [0.35.0] — 2026-10-27 · convocar ejército funciona, y una cuenta en dos pestañas ya no parpadea · sync con `VRhino/BronzeAge@f3b8226`

### Corregido
- **«Convocar ejército» dejaba el botón apagado y no salía nada.** El motor sí creaba la convocatoria, pero el cliente no leía las
  `Convocatoria` del contrato (salían siempre vacías). Ahora se proyectan: la tuya (`miConvocatoriaId`) y las de tu Facción en el lugar donde
  estás, con sus integrantes, peticiones y política. De las escuadras de otro héroe se dice cuántas son; sus hombres, solo si se conocen.
- **Una cuenta abierta en dos pestañas se echaban una a la otra sin parar.** El motor admite una sola sesión por cuenta y cierra la vieja
  (`sesion.reemplazada`); el cliente reconectaba solo y echaba a la otra, en bucle. En cada vuelta se vaciaban los ámbitos: la pestaña
  Facción saltaba a «sin Facción», las convocatorias aparecían y desaparecían. Ahora la pestaña sustituida se queda quieta y lo dice, con
  un botón «Jugar en esta pestaña».
- La sesión ya no procesa lo que llega por una conexión vieja tras reiniciarla (su secuencia se tomaba por un hueco y volvía a reiniciar).

## [0.34.3] — 2026-10-27 · recargar la página no se queda en «Cargando partida» · sync con `VRhino/BronzeAge@f3b8226`

### Corregido
- **Al recargar con la sesión abierta, «Cargando partida…» para siempre.** Desde la 0.34.2 la primera proyección llega en cuanto está el
  héroe, y el ámbito `CAMPAMENTO` viene justo detrás. Si el héroe estaba en un campamento, se montaba su pantalla sin él: caía en
  «Cargando» pero quedaba marcada como montada y ya no se volvía a montar. Ahora, mientras falte el campamento, la pantalla es «Cargando» y
  se monta el campamento en cuanto llega.

## [0.34.2] — 2026-10-27 · la pantalla de partidas ve tu héroe · sync con `VRhino/BronzeAge@c5c6111`

### Corregido
- **«Eres miembro, aún sin héroe» con héroe.** Nada más iniciar sesión se proyectaba antes de que llegase el ámbito `HEROE` (su foto viene
  justo detrás de la Bienvenida). Si la Bienvenida trae `heroe_id`, ahora se espera a ese ámbito (como mucho 5 s) antes de listar las
  partidas o de proyectar.

## [0.34.1] — 2026-10-27 · la pestaña Facción no salta a «sin Facción» · sync con `VRhino/BronzeAge@c5c6111`

### Corregido
- **La pestaña Facción alternaba entre tu Facción y las opciones de quien no tiene.** No se reprodujo aquí; la causa posible es que el
  ámbito `FACCION` falte un momento (una incoherencia lo tira hasta que vuelve como foto, o una reconexión). Ahora la proyección conserva la
  última ficha de la Facción propia, y si aun así falta, la pestaña dice «Cargando tu Facción…» en vez de ofrecer crear una o pedir
  ingreso. Si vuelve a pasar, la consola dirá `[sesion] incoherencia` con el motivo.

## [0.34.0] — 2026-10-27 · nombre del héroe, Facciones para quien no tiene y precios del campamento · sync con `VRhino/BronzeAge@c5c6111`

### Corregido (con el motor c5c6111)
- **El héroe sale con su nombre**, no «Héroe N». El campo admite de 1 a 24 caracteres (`heroe.nombre_invalido` si no). Los héroes creados
  antes de c5c6111 no tienen nombre en el motor y siguen saliendo «Héroe N».
- **«Pedir ingreso» lista todas las Facciones** a quien no tiene Facción: el motor las manda en la VISTA, con sigilo, integrantes y nivel.
  El Rey solo se nombra si se conoce su nombre (el id no dice nada).
- **Mercado del campamento con precio**: «Pagas», «Te queda» y el precio por unidad salen de `precios_mercado` (millonésimas de oro; n
  unidades cuestan ⌈n·p⌉), con la reputación ya aplicada.
- **Reclutar ya no se queda en «Cargando las tropas…»**: las tropas, su precio por soldado y si están desbloqueadas salen de `reclutables`;
  los reclutas, de `poblacion` (tope = `maximo`).

## [0.33.1] — 2026-10-27 · la lista de Facciones enseña el sigilo y los integrantes · sync con `VRhino/BronzeAge@79a754b`

### Cambiado
- **«Pedir ingreso»**: cada Facción de la lista lleva su sigilo y cuántos integrantes tiene, además del nivel y el Rey.
  La lista seguirá vacía para un héroe recién creado hasta que el motor mande todas las Facciones (pedido al motor);
  tampoco el nombre del héroe sale aún (el motor lo descarta y proyecta «Héroe N»; pedido también).

## [0.33.0] — 2026-10-27 · iconos en el mapa del mundo · sync con `VRhino/BronzeAge@79a754b`

### Cambiado
- **El mapa del mundo pinta iconos de game-icons.net** (la misma librería y licencia CC BY 3.0 que los emblemas del sigilo; trazados en
  `src/mundo/iconosMapa.json`, se pintan con `mundo/iconosMapa.ts`):
  - campamento de bandidos: una capucha oscura con halo rojo (`lorc/hood`), en lugar del rombo rojo;
  - campamento de mercenarios: una tienda de campaña azul (`delapouite/barracks-tent`), con su anillo de protección;
  - columnas propias y avistadas: un casco con cresta en el color de su Facción (`lorc/crested-helmet`) y, si marchan varios, cuántos son;
    la mira de tu columna rodea el casco sin taparlo;
  - nodos de recurso de cerca: mena para cobre, estaño y oro (`faithtoken/ore`), vaca para el ganado y montón de piedras para la piedra,
    con su nombre en castellano;
  - alijos: un cofre dorado (`skoll/open-treasure-chest`).
- Los autores nuevos (Faithtoken) están en `src/sigilo/CREDITOS.md`.

## [0.32.5] — 2026-10-27 · mercado del campamento sin «—» · sync con `VRhino/BronzeAge@79a754b`

### Corregido
- **«Pagas» y «Te queda» salían con «—» en el Mercado del campamento.** El motor no manda el precio por unidad de lo que vende el campamento:
  lo calcula al comprar con el stock de todas las plazas del mundo (precio de referencia × `margen`), que el cliente no ve. Mientras no lo
  publique, esas dos casillas no se pintan y una nota explica que el precio se cobra al comprar. La compra ya funcionaba.
- **El cupo de hoy no salía.** Se calcula del contrato: `cupo_diario` del campamento menos lo que el héroe compró hoy (`Heroe.cupo_campamento`,
  que vuelve a cero al cambiar el día de mundo), solo para el residente.

## [0.32.4] — 2026-10-27 · el fondo de refundación cuenta lo aportado · sync con `VRhino/BronzeAge@2150620`

### Corregido
- **Aportar al fondo no movía la barra.** El motor manda el fondo ya sumado por Facción (`fondos` por `f-N`), y el cliente lo buscaba por héroe,
  así que siempre lo veía vacío. Como lo de cada héroe no viaja, se quita el «tú: N».
- **El Fondo no veía el carro.**
  - Se aporta del almacén si resides aquí, o del carro de tu columna si la tienes (de visita). Cada opción dice de dónde sale y el `lado`
    de la orden va con ella.
  - El carro que traes dentro de tu residencia el motor no lo deja aportar directamente. El Fondo lo enseña con el botón «Pasar al almacén».

## [0.32.3] — 2026-10-27 · el carro dentro de tu campamento · sync con `VRhino/BronzeAge@2150620`

### Corregido
- **Dentro del campamento el carro salía vacío, aunque fuera llevaba el oro del botín.** En el motor, al entrar en tu residencia el carro sigue
  contigo (`Heroe.fuera_carro`) y no pasa solo al almacén. El cliente no leía ese campo.
  - El panel Carro enseña ahora «Tu carro» con lo que traes y un botón «Pasar al almacén» (orden `vaciarCarro`). Lo que no cabe en el
    almacén se queda en el carro.
  - La carga de salida, del campamento o de una plaza, cuenta lo que ya llevas en el carro: «132 / 500» y «Ya llevas en el carro, y sale
    contigo: 132 Oro».

## [0.32.2] — 2026-10-27 · vuelven los avisos y el informe de combate · sync con `VRhino/BronzeAge@2150620`

### Corregido
- **No salía ningún aviso ni el informe al atacar un campamento de bandidos.** Los avisos leían los eventos con el cursor del REST
  (`consultarEventos`), y en el paso al motor esa función se quedó devolviendo siempre una lista vacía. Ahora los eventos que llegan en las
  `Delta` de la sesión se guardan al llegar, se cuentan una sola vez aunque lleguen por dos ámbitos, y los avisos los recogen en cada refresco.
- El informe contra bandidos usa la forma del motor:
  - El poder y el oro llegan en milésimas.
  - Las bajas llegan en total, no por escuadra.
  - Los héroes que iban salen del `heroes_ids` del evento.

## [0.32.1] — 2026-10-27 · sin parpadeos y el mundo con niebla · sync con `VRhino/BronzeAge@2150620`

### Corregido
- **Los campamentos titilaban en el modo mundo.** Al seguir a la columna, la cámara movía el mundo fracciones de píxel en cada fotograma.
  El borde suavizado de lo pequeño (campamentos, nodos) cambiaba de uno a otro. Ahora el desplazamiento va a píxel entero.
- **La planta del campamento de mercenarios desaparecía y volvía.**
  - Si en un refresco la planta no está, se deja la que hay en vez de vaciar el lienzo.
  - Se elige la del campamento donde estás, por su id.
  - Si un ámbito llega incoherente, la sesión tira solo ese ámbito y lo pide de nuevo. Antes vaciaba el almacén entero hasta reconectar,
    y por un momento no había nada que pintar.
  - Al reconectar, la `VISTA` anterior se conserva hasta que llega la nueva.

### Cambiado
- **Modo mundo:** se pinta todo lo que cabe en pantalla y la niebla de guerra tapa lo que no ves, como en el resto del juego. Se quita el
  recorte en círculo de 1,5 veces la visión. El suelo sigue por baldosas.
- Contrato regenerado desde el motor 2150620. Los cambios son aditivos: escuadras en avanzadas, almacén de la avanzada por recurso,
  héroes de campo en `HEROE` y `TAMANOS_MAPA` en los datos de juego.

## [0.32.0] — 2026-10-27 · modo mundo y modo mapa, ruta discontinua · sync con `VRhino/BronzeAge@e11979e`

### Cambiado
- **Modo mundo** (la pantalla donde está tu columna, la de mover con clic e interactuar):
  - Tiene dos zooms: tu visión llenando la pantalla y 1,5 veces tu visión. La rueda y los botones +/− saltan de uno a otro.
  - La vista va siempre pegada a tu columna y no se arrastra.
  - Solo se pinta el círculo de 1,5 veces tu visión a tu alrededor. De lo que cae fuera no se recorre nada: terreno, ríos ni nodos.
  - El suelo se hace por baldosas fijas de 8 u, con los árboles dentro, y se guardan. Al marchar solo se calculan las que entran por
    delante. Antes se volvía a muestrear la vista entera y se trazaban los árboles uno a uno en cada fotograma.
- **Modo mapa**: el botón «Mapa» de la barra sale ahora en todas las pantallas, también en el mundo. Abre el mapa grande con zoom libre
  (desde el mundo entero hasta tu visión) y arrastre, solo para mirar: un clic no manda marchar. Mientras está abierto, el mundo de debajo
  no se pinta. «Mis cosas» y el panel de ejército abren el modo mapa en el sitio elegido, en vez de mover la vista del mundo.
- **La ruta de las columnas y las caravanas es discontinua.** Su grosor, el trazo y el glifo de la columna (racimo, mira, aspa del destino)
  se escalan con el zoom entre un mínimo y un máximo (`factorDeGlifo`). Antes iban en px fijos, y la columna quedaba enorme al lado de su
  ruta.

## [0.31.2] — 2026-10-27 · atacar a los bandidos y la marcha fluida · sync con `VRhino/BronzeAge@e11979e`

### Corregido
- **No se podía atacar un campamento de bandidos.** Había cuatro causas:
  - La orden llegaba al motor sin objetivo. El `oneof` de los objetivos se llama `tipo`, igual que el `{ tipo, id }` del REST, y el
    traductor no lo reconocía. Por lo mismo, tampoco funcionaba marchar a una plaza por su id. Lo cubre `pruebas/ordenes.test.ts`.
  - La protección de los campamentos de mercenarios era de 60, la del backend TypeScript. El motor usa 10 (`MERCENARIOS.radioProteccion`).
    Los bandidos están a 30-50 de su campamento, así que el botón salía siempre desactivado.
  - El radio de ataque era 15. El motor exige `LOGISTICA.radioEncuentro`, que hoy vale 3.
  - Se pedían soldados en la columna. Contra bandidos y columnas el héroe suma su poder y puede atacar solo. Solo el asedio pide soldados.
- **La columna avanzaba a saltos.** El motor manda el plan de marcha y nada más mientras se anda, y el mapa solo se repintaba con un cambio o
  con el sondeo de 3 s. Ahora, mientras algo tuyo marcha, se repinta a ~30 fps con la posición del plan en ese instante
  (`proyeccionAlInstante`). Si no has movido la vista, la cámara sigue a tu columna.
- La ruta de una columna empieza en su posición actual. Antes, en el último tramo no se dibujaban la ruta ni el aspa del destino.

### Cambiado
- El «balance» del cliente sale ahora de los datos de juego del motor (`GET /v1/datos`): niveles de bandidos, logística, catálogos y demás.
  Antes iba vacío y se usaban cifras copiadas del backend TypeScript.

## [0.31.1] — 2026-10-27 · el clic del mapa mueve, víveres de la columna y contrato al día · sync con `VRhino/BronzeAge@e11979e`

### Corregido
- Con el mapa a escala de visión, un clic no movía al héroe: los radios de agarre (20 a 45 unidades) cubrían media pantalla y el clic caía
  sobre tu propia columna o el campamento, así que la orden iba a donde ya estabas. Ahora el radio se mantiene en los px que medía antes
  (`ui/agarre.ts`). Un destino al otro lado del río sigue saliendo como «no hay ruta por tierra hasta el destino», como lo decide el motor.
- Los víveres salían 0/350 al salir al mundo: el motor los lleva en la columna (`Ejercito.viveres`) y la interfaz los leía del héroe.

### Contrato (paridad P7 del motor)
- Regenerado desde `e11979e`, sin cambios que rompan nada.
- La planta del campamento llega del motor (`CampamentoMercenarios.planta`, `trazado` y `empalizada`) y se dibuja con el plano de siempre.
- Los caminos del mapa usan los tramos ya fundidos (`RedCaminos.tramos`).
- La muralla en mejora cuenta las celdas ya mejoradas (`Recinto.mejoradas`).

## [0.31.0] — 2026-10-26 · el mapa a la escala de visión del jugador · sync con `VRhino/BronzeAge@49e285f`

El mapa del mundo pasa de escalar por CSS una imagen del mundo entero (zoom 1 a 4) a una cámara que repinta la vista. Mismo modelo que
el cliente de administración (pedido por el autor el 2026-10-26).

### Cambiado
- Cámara `{ escala, cx, cy }` en unidades (`ui/geometriaVista.ts`, `ui/pantallaMapa.ts`). El zoom va del mundo entero llenando la pantalla
  a la **escala de visión**: el diámetro de lo que ve el héroe ocupa el lado corto. El mapa arranca ahí, centrado en tu columna. El radio
  sale de los datos de juego del motor (`GET /v1/datos`, `Movimiento_Ejercitos.VISION.jugadorSolo`, 15 hoy). Rueda: zoom hacia el cursor.
- Terreno del artefacto (`mundo/pintarArtefacto.ts`). De lejos, una celda por píxel con relieve, bosque y ríos. De cerca (10 px por celda o
  más), la vista muestreada a media resolución: relieve continuo, bordes de clase orgánicos, árboles sueltos a escala real, ríos con su
  anchura (1,5 u, 3 navegables) y orilla, parcelas como círculo de 4 u, piedra como roca, y metales y ganado como rombo con nombre.
- Los marcadores (columnas, plazas, caravanas...) siguen en px fijos. La niebla se compone una vez por proyección.
- La vista guardada del mapa pasa a `bronze.vistaMapa.v2.<partida>`. La vieja (zoom y pan en px) se ignora.

## [0.30.2] — 2026-10-26 · dependencias sin vulnerabilidades conocidas

### Seguridad
- `npm audit` daba 7 avisos (2 críticos en `vitest` 2 por `tinypool`, 2 altos en `vite` 5 y `source-map-js`), todos de herramientas de
  desarrollo. Ahora van `vite` 6.4.4 y `vitest` 4.1.12, fijados sin `^`, y `npm audit` da 0 vulnerabilidades. Las dependencias que llegan
  al navegador (`@bufbuild/protobuf` 2.16.0, `fzstd` 0.1.1) no tenían avisos y no cambian.
- El lock se regeneró con `npm install --before=2026-10-19`: ninguna versión tiene menos de una semana publicada, para no instalar una
  versión recién publicada que pudiera estar comprometida.
- `.npmrc`: `ignore-scripts=true` (ninguna dependencia ejecuta scripts al instalarse), `save-exact=true` y `legacy-peer-deps=true`
  (npm 10 se cuelga con los peers opcionales de `vitest` 4).

## [0.30.1] — 2026-10-26 · alta de cuenta con las reglas del motor · sync con `VRhino/BronzeAge@49e285f`

### Corregido
- El formulario pedía una contraseña de 6 caracteres, pero el servicio de acceso del motor exige de 8 a 128 (y un nick de 3 a 32: letras,
  cifras, «_», «-» o «.»); con menos, el registro fallaba con `datos_invalidos`. Ahora el campo pide 8 (`minlength`), al marcar «crear
  una» se ven los requisitos, y si el motor devuelve solo el código, la interfaz lo explica (`datos_invalidos`, `nick_repetido`,
  `credenciales_invalidas`, `codigo_incorrecto`).

## [0.30.0] — 2026-10-26 · fase 7, tanda C3: la interfaz juega contra el motor en Rust · sync con `VRhino/BronzeAge@164235d`

La interfaz de siempre ya no habla con el REST del backend TypeScript: `apiCliente.ts` conserva su superficie y por debajo va por la
sesión del contrato 05, con un adaptador (decisión del autor del 2026-10-26). Probado en el navegador contra `bronzeage-servidor`:
registro, entrar, crear el héroe, el campamento, salir al mundo con la columna y el mapa del artefacto.

### Añadido
- **Adaptador de lectura** (`src/motor/proyeccion.ts`): el almacén por ámbito a la `ProyeccionJugador` de siempre (Facciones, la plaza
  donde estás con su interior y su trazado, plazas avistadas y recordadas, columnas propias y ajenas con su posición evaluada del plan
  con el reloj sincronizado, caravanas, héroe con escuadras, campamentos, bandidos, alijos, niebla, zonas, caminos, relaciones, títulos,
  órdenes de mercado y trueques). Pasa unidades (milésimas → unidades) e instantes (desde 2026-01-01 → época Unix).
- **Adaptador de escritura** (`src/motor/ordenes.ts`): `ejecutarComando(tipo, params)` → `Orden` del contrato por el descriptor
  generado: el `tipo` es el caso del `oneof` (`marcharA` ↔ `marchar_a`), cantidades y coordenadas a milésimas, instantes al cero del
  contrato y los objetivos `{ tipo, id }` al caso de su `oneof`. Un comando que el contrato no tiene responde `comando_desconocido`.
- La VISTA se pide sola (el mundo entero; el servidor filtra por la niebla) en cuanto hay héroe.
- Mapa con la proporción del mundo (2.667 × 2.000): el lienzo y el zoom ya no suponen un mundo cuadrado.
- En `npm run dev`: `?sinNiebla` quita la niebla del mapa y `sesionBronzeAge` en la consola es la sesión.

### Cambiado
- `apiCliente.ts`: login y registro contra el servicio de acceso del motor; una sola partida («Mundo»); la proyección se calcula del
  almacén sin viaje de red; el «tick» del tiempo real es cada cambio que llega por la sesión. El servidor se busca en el mismo host,
  puerto 7878 (`VITE_API_BASE` lo cambia); sin proxy de Vite.

### Pendiente (C4+)
- El motor no publica el balance (`/v1/balance`): los paneles usan sus valores por defecto.
- Sin traducir aún: batallas, convocatorias, informes de inspección y de plaza, propuestas diplomáticas, Aedas, tecnología propia,
  pueblos, avanzadas y obras de mapa. La planta del campamento no viaja en el motor.
- Revisar panel a panel los parámetros de cada comando contra `Comandos_Parametros.md` del motor.

## [0.29.1] — 2026-10-26 · fase 7, tanda C2: el mapa desde el artefacto de mundo · sync con `VRhino/BronzeAge@164235d`

### Añadido
- **Artefacto de mundo** (`src/mundo/artefacto.ts`): lo baja por hash de `InfoMundo.url_artefacto`, lo guarda en IndexedDB (solo el vigente) y lo convierte al `MapaGenerado` de siempre en unidades estratégicas, con sus rasters (`terreno`, `altura`, `densidad_bosque`), bosques, nodos y ríos.
- **Render**: con rasters, `pintarBiomas` pinta la clase de terreno del artefacto (una celda por píxel) y el sombreado sale de la altura del artefacto con interpolación bilineal; sin ellos sigue el camino viejo del ruido (`src/terreno/`), que se irá con el REST.
- Prueba con el artefacto real del motor (`generador/salida/mundo/`, si se ha generado).
- Contrato regenerado desde `164235d` (el proto no cambia; el almacén de este cliente ya guardaba `NodoRecurso` y `MemoriaFaccion`, el hueco que el motor cerró en el suyo).

## [0.29.0] — 2026-10-26 · fase 7, tanda C1: la sesión del contrato 05 · sync con `VRhino/BronzeAge@c7f4e60` (`main`, tras la 7B)

El cliente vuelve como cliente del motor en Rust (fase 7). Esta tanda pone solo la capa de transporte nueva, `src/contrato/`, al lado de
`apiCliente.ts`; la interfaz todavía habla con el REST viejo y pasará a la sesión nueva por un adaptador (decisión del autor del 2026-10-26).

### Añadido
- **Contrato generado** con `buf generate` desde `proto/` del motor (`src/contrato/gen/`, `npm run contrato`; la revisión usada queda en `src/contrato/REVISION`).
- **Acceso** (`src/contrato/acceso.ts`): `POST /v1/registro`, `POST /v1/sesiones` y la descarga del artefacto de mundo por hash.
- **Sesión** (`src/contrato/sesion.ts`): WebSocket binario con `Hola`/`Bienvenida`, zstd, secuencia sin huecos, `ordenar()` con respuesta causal, crónica por páginas, `VISTA`, reloj de mundo sincronizado por `Ping`/`Pong` y reconexión con reanudación por versión. Abre como `CLIENTE_UNITY` hasta que el contrato tenga un tipo para el cliente web de jugador.
- **Almacén por ámbito** (`src/contrato/almacen.ts`, `plaza.ts`, `niebla.ts`): puerto del almacén de referencia del motor (`crates/contrato`), con la plaza parcial por máscara y la niebla parcial por tramos.
- **Pruebas** (`npm test`, vitest): los 88 dorados del contrato, el almacén y, con `BRONZEAGE_URL`, una partida contra un `bronzeage-servidor` real (registro, login, `crear_heroe`, artefacto de mundo, `VISTA` con niebla y reanudación sin novedad).

### Notas
- El motor ignora por ahora el nombre de `crear_heroe`: el héroe nace como «Héroe N» (valores por defecto hasta el catálogo de Conquest).

## [0.28.2] — 2026-10-09 · sigilo completo en la lista de partidas (cuando el backend lo mande)

### Cambiado
- **Partidas:** la tarjeta de tu héroe dibuja el sigilo completo de su Facción si `GET /jugador/partidas` trae `heroe.faccion.sigilo` (pedido al backend: solo el de tu propia Facción, ~100 bytes por partida); mientras no llegue, sigue el símbolo suelto.

## [0.28.1] — 2026-10-09 · sigilo completo en la etiqueta de ciudad de los trueques

### Cambiado
- **Trueques:** la etiqueta de cada ciudad (`ui/etiquetaCiudad.ts`) dibuja el **sigilo completo** de su Facción —escudo, campo, orla y emblema, como en la pestaña Facción y en el mapa— y no solo el símbolo.

## [0.28.0] — 2026-10-09 · lo que entregó el backend (aceptación de relaciones, balance, tecnología, comodidades de la proyección y tick por WebSocket), avisos agrupados y barra de materiales abajo · sync con `BronzeAgeFase0@4e037c4` (`main`, sin push)

Tercera tanda de bloques en paralelo (detalle en `docs/bloques/`). El backend contestó a la petición de `docs/Peticion_Backend.md` (A0 a A5): el cliente deja de copiar constantes a mano y usa lo publicado.

### Bloque J1 — Aceptación de alianza y vasallaje
- **Alianza y vasallaje ya no se imponen: son propuestas** (backend 2026-10-09, como la anexión). En la pestaña Facción, sección Diplomacia: al proponer sale «Propuesta enviada: caduca en X si su Rey no responde» y la propuesta aparece en **Propuestas enviadas** con Retirar (Rey o Embajador de quien propone). En **Propuestas recibidas** el Rey de la Facción destino ve Aceptar y Rechazar (los demás lo leen, con «solo tu Rey responde»); aceptar un vasallaje pide confirmación explicando tributo y consecuencias. La caducidad se muestra en tiempo real (`textoEnTiempoReal`) cuando el mundo va acelerado y en horas o días de mundo si no.
- Corregidos los textos que decían que se pacta «al instante»/«se impone sin consentimiento» (ayuda ⓘ de Diplomacia y confirmación de proponer vasallaje).
- Avisos de `diplomacia.relacion_propuesta` (aviso que pide decisión, solo a la Facción destino), `relacion_aceptada` (a las dos), `relacion_rechazada` (a quien proponía) y `relacion_retirada` (a la destino). Los eventos llegan a todos los jugadores, así que se filtran por Facción.
- Errores `relacion.propuesta_no_existe` y `relacion.propuesta_caducada` traducidos; las reglas rotas (`diplomacia.invalida`) enseñan el `detalleError` del servidor.
- `Rebelarse` sigue siendo lo único que ve la vasalla y `Liberar vasallo` lo único que ve la señora (coherente con `romperRelacion` solo para la señora).

### Bloque J2 — usar lo nuevo del balance y la proyección, y quitar copias a mano
- **Reclutar en el campamento** usa `mercadoCampamento.reclutamiento`: precio real por soldado (ya con recargo, reputación y descuento), oro del escuadrón = `ceil(precio × lo que falta)`, reclutas del campamento `N/tope`, y las tropas sin desbloquear salen marcadas y apagadas con su motivo. «Reclutar»/«Reponer» se apaga con motivo si faltan reclutas o no te llega el oro del origen elegido (almacén personal o carro). Al cambiar el origen se repinta. Se quitaron `tropasDeCampamento` y el filtro por edificios del cliente.
- **Reclutar en una plaza** muestra el oro por soldado como el motor: `RECLUTAMIENTO_ORO_POR_ESCALON[escalón] + caballos × ORO_POR_CABALLO`; la tropa del Centro Urbano no paga oro (accesor `oroPorSoldado`).
- **Caravanas**: precio en «＋ Carro básico/reforzado» y en las opciones de «Comprar animal» (carga y velocidad del animal), apagados con motivo si no llega el almacén o falta la Carpintería; capacidad, velocidad y tiempo de preparación de cada caravana derivados de sus carros con animal (con `carga_ampliada` y `rutas_rapidas` si la plaza los tiene activos); cupo de escolta por caravana según el nivel del Mercado (también como respaldo si la caravana no trae `escoltaLiderazgo`).
- **Copias a mano eliminadas** (ahora del balance, con el mismo valor por defecto mientras no llega): `MOVIMIENTO.radioPuerta` (panelIntel, panelFundacionDePlaza, mercadoDePlaza), `MOVIMIENTO.radioInspeccion` (interaccionAjena), `CAPITAL.cooldownDias` (panelResidencia), `PUERTA.cerradaAPorDefecto` (panelPuerta), `CIUDADANIA.cooldownCreacionFaccionDias` (panelCargos).

### Bloque J3 — Panel «Tecnología» con el catálogo del balance
- **Panel «Tecnología» sobre el catálogo del servidor.** Lee `tecnologia.{TECNOLOGIAS, ERAS, TARIFA_ADOPCION, AEDAS, EPICAS, TITULO_CAPITULO}` de `GET /v1/balance` (accesor `catalogoDeTecnologia` en `apiCliente.ts`; con `null` mientras no llega el balance, y entonces se muestra el id legible como antes). Desaparecen las tarifas, el precio de los Aedas y las 6 h de enfriamiento copiadas a mano.
  - Nombres reales y acentuados de tecnologías y Eras, la Era de cada aparecida/adoptada/revelada (`eraDe`) y el coste real de adoptar cada una (`TARIFA_ADOPCION` de su Era). Bonus de producción y Era en el ⓘ de cada tecnología.
  - «Adoptar» explica el motivo exacto: sin Facción, no eres el Rey, la Facción no tiene capital (`capitalId` nulo) o no estás en la capital (se nombra la plaza).
  - Reveladas con su progreso real: cada condición del hito con ✓/✗ según `cumplidas[]` (se quita la comprobación a mano de edificios y tecnologías).
  - Épicas: «Empezar épica» ofrece solo `epicasPosibles` (con el nombre del canto), el capítulo en curso usa `TITULO_CAPITULO` y el enfriamiento sale de `AEDAS.epica.enfriamientoMinutos`.
  - Aedas itinerantes: cada tecnología revelada se lista con lo que cobraría el Aeda (oro de la tarifa de su Era × `AEDAS.venta.factorOro`); no se ofrecen las de Eras por encima de `ordenEraMaximo`.
- Tipos nuevos en `tiposDominio.ts`: `eraDe`, `capitalId`, `epicasPosibles` y `cumplidas` en `reveladas[]`.

### Bloque J4 — Avisos agrupados
- **Avisos agrupados:** los avisos repetidos del mismo tipo y origen (te observaron, pidieron tu plano, movimientos de ejército…) se funden en una línea con contador y rango de horas; los de baja urgencia no hacen toast y solo suman a la insignia de «Avisos» (que ahora cuenta grupos sin leer); los urgentes (ataques, combates, deserción, peticiones de unirse a tu ejército) siguen con toast propio —varios a la vez se funden en un toast con «+N más»— y salen arriba y destacados. El panel «Avisos» tiene grupos plegables por categoría (Combate, Diplomacia, Movimientos, Inteligencia, Economía y tropas) con «Marcar leído» por grupo y ayuda ⓘ.

### Bloque J5 — Tira de recursos otra vez abajo
- La tira de recursos del almacén (`.asent-recursos`) vuelve a la parte inferior de la pantalla de la plaza: barra horizontal centrada bajo el mapa, con salto de línea ordenado si hay muchos recursos. La columna izquierda queda solo para «Ejércitos»/«Salir al mundo» y la ficha de edificio, y se oculta sola si no tiene nada. En pantallas estrechas (≤ 900 px) la barra queda tras el mapa.

### Bloque J6 — Comodidades de la proyección (backend 2026-10-09)
- **Informes de inspección que sobreviven**: la ficha de una columna o caravana ajena y la de una plaza ajena leen siempre `informesDeInspeccion` de la proyección (vigentes por `expiraEn`, «visto hace X»), así que el resultado de Inspeccionar no se pierde al recargar ni al cerrar la ficha. La ficha de plaza ajena del mapa gana el botón «Inspeccionar» (a 40, avisa a su Facción) y muestra la defensa (guarnición y héroes dentro).
- **`escoltada` con su significado nuevo**: «lleva escolta» (adjunta a un ejército o con escuadras cedidas). Ya no se apaga Perseguir/Interceptar por estar «escoltada»: solo cuando va adjunta, que se deduce de ir pegada a un ejército avistado.
- **Almacén a la puerta**: en «Lo que llevas › Caravanas», al cargar se ve el stock del almacén de la plaza propia a cuya puerta está la columna (`asentamientosAvistados[].almacen`).
- **Partidas con nombre**: la tarjeta de la pantalla de partidas y la cabecera usan el `nombre` de la partida (con el `gameId` pequeño debajo en la tarjeta).

### Tiempo real: el tick del reloj de mundo avisa (backend `4e037c4`)
- Por el WebSocket llega a todos los conectados un mensaje `{ tipo: 'tick', gameId, version, instante }` en cada tick del reloj de mundo, sin datos: es la señal para pedir la proyección. El cliente (`alTickDeMundo`, `tiempoRealVivo` en `apiCliente.ts`) pide la proyección al recibirlo y el sondeo de 3 s de mapa, plaza y campamento pasa a ser solo de reserva (a los 30 s sin noticias, o en cuanto se cae el socket). Comprobado en vivo: con el reloj a 8 s, 4 peticiones en 27 s en vez de unas 9.

## [0.27.0] — 2026-10-09 · paneles más grandes, Mercado unificado, trueques con emblema y interfaces limpias (texto tras «ⓘ»)

Segunda tanda de bloques en paralelo (detalle y mediciones en `docs/bloques/`). **Infraestructura:** `ui/ayuda.ts`: el texto explicativo vive tras un botón ⓘ que lo muestra y lo oculta; el estado abierto o cerrado sobrevive a los repintados y a las recargas (`localStorage`).

### Bloque G1 — emblema de la Facción en el mapa
- **Mapa**: cada asentamiento (propio, avistado y recordado) se dibuja con el **emblema de su Facción** (relleno con el color de emblema del sigilo, halo que contrasta) sobre un disco de su **color primario**; el recordado va con el disco tenue y el aro del color. Sin sigilo (Facción neutral o sin datos) sigue el punto de siempre. El tamaño es de lienzo, así que escala con el zoom como el punto; el radio de agarre de `asentamientoCercaDe` (unidades de mundo) no cambia.
- Los marcadores de jugadores (columnas, ejércitos, caravanas) y las zonas de influencia usan siempre `faccionColor` (primario del sigilo); las caravanas y columnas propias sin plaza de origen ya no caen en un ocre/color de reserva sino en el de TU Facción.
- `sigilo/emblemas.ts`: `pathDeEmblema(id)` devuelve el `Path2D` del emblema, cacheado.

### Bloque G2 — aprovechar el espacio de pantalla (plaza y campamento)
- Plaza y campamento en tres columnas: columna izquierda nueva (`.asent-izq`) con lo que antes flotaba sobre el mapa (tira de recursos, «Ejércitos»/«Salir al mundo», ficha del edificio elegido, leyenda del campamento), mapa cuadrado centrado (el mayor cuadrado que cabe, sin deformarse) y columna derecha más ancha (`clamp(360px, 27vw, 560px)`, texto +15 % desde 1700 px). La columna izquierda se oculta sola si no tiene nada visible. En ≤ 900 px se apila: mapa arriba, luego izquierda y derecha, con scroll de la pantalla (antes la columna derecha desaparecía a ≤ 820 px).
- Panel del jugador (`.jugador-panel`) más ancho (hasta 560 px); scrollbars oscuros; sin hueco vacío en la barra de la plaza.

### Bloque G3 — Mercado: una sola pestaña «Caravanas»
Mercado queda en **Órdenes · Caravanas · Trueques**. «Caravanas» reúne en UNA tarjeta por caravana lo que antes estaba en tres pestañas: estado como etiqueta (parada, preparándose, en camino, de vuelta, enganchada, aparcada), carros y animales, reservar, preparar viaje y cancelar, y la **escolta integrada** (cupo de Liderazgo con barra, escuadras cedidas con «Retirar» y botón «Añadir escolta» que despliega en la tarjeta las escuadras que se pueden ceder con «Ceder»; apagado con el motivo si no se puede). Las caravanas **aparcadas** en la plaza salen en la misma lista tras las de la flota («Aparcada en esta plaza · origen: X»), con su carga, cargar/descargar y «Enviar al origen». Los párrafos explicativos de Órdenes y Caravanas pasan detrás de un botón ⓘ (`mercado:ordenes`, `mercado:caravanas`). Se eliminan `ui/panelEscolta.ts`, `ui/panelAparcadas.ts`, la subpestaña Aparcadas de `ganchos.ts` y la entrada fija Escolta de `main.ts`.

### Bloque G4 — Trueques: etiqueta de ciudad y ayuda ⓘ
- Pestaña Trueques del Mercado: junto al nombre de cada ciudad va el emblema (con el color) de la Facción dueña y, debajo, más pequeño y tenue, «Facción · Nivel N». Se ve en los dos lados de cada trueque y en la elección de destino del formulario, que pasa de `<select>` a una lista de botones de radio con la etiqueta. Módulo reutilizable `ui/etiquetaCiudad.ts` (`etiquetaCiudad(p, asentamientoId, escapar)`, `datosCiudad`).
- Regla «ⓘ»: las reglas del canon (caducidad, plazo, reputación) y la nota de líneas por lado pasan tras botones de información (`mercado:trueques`, `mercado:trueques-proponer`).

### Bloque H1 — Interfaz limpia en la plaza (texto tras «ⓘ»)
- Plaza más limpia: el texto explicativo de Tesorería, Fundación, Recetas y ficha de edificio, Residencia, Puerta, Aliados, Muralla, Reclutamiento, Taberna e intel, y de las secciones Producción, Subida de nivel, Nombre de la ciudad, Cargos y pestañas bloqueadas de Centro urbano vive ahora detrás de un botón «ⓘ» (`ui/ayuda.ts`) junto al título de cada sección. Datos, estados, errores y motivos cortos de botones apagados siguen visibles. Texto visible de las 15 subpestañas medidas (proyección fabricada): 10 776 → 8 296 caracteres (-23 %); sin contar Tesorería (casi todo datos) e Información (no tocada): 6 405 → 4 252 (-34 %).
- La muralla comparte HTML con `#/legacy`: la ayuda se añadió en `pestanaMuralla.ts` y `panelMuralla.ts` ya no deshabilita el botón ⓘ al apagar los de acción.

### Bloque H2 — Interfaz limpia: mapa, ejércitos y salida al mundo
- Los paneles del mapa, de los ejércitos y de la salida al mundo muestran sobre todo datos y controles: las explicaciones, reglas y avisos largos viven tras un botón «ⓘ» (`ui/ayuda.ts`) que se abre y se cierra y sobrevive al sondeo. Claves: `mapa:ficha-plaza`, `mapa:ficha-bandidos`, `mapa:ficha-mercenarios`, `mapa:ficha-alijo`, `mapa:fundar`, `mapa:mercado-plaza`, `ejercito:dentro|formacion|lider|integrante|personal|otros|ficha`, `caravanas:columna`, `columna:tropa`, `ajeno:persecucion|motivos`, `plaza:unirse`, `plaza:salir-ajena`, `salida:modo`, `salida:carga`, `convocatoria:espera|visita|tropa`, `batalla:formacion`.
- Los motivos de botón apagado de una línea (≤ 70 caracteres) siguen visibles; los largos van en el `title` del botón y en la ayuda. El motivo general del Mercado de la plaza sale una vez, no en cada orden.

### Bloque H3 — Interfaz limpia: campamento y paneles del jugador
- Interfaz limpia en el campamento de mercenarios y en los paneles del jugador: el texto explicativo (introducciones, reglas, avisos largos, notas al pie) vive ahora detrás de un botón «ⓘ» (`ui/ayuda.ts`) junto al título de cada sección; datos, estados, errores y motivos cortos de botón apagado siguen visibles.
  - Campamento: Resumen (`camp:resumen`), Salir (`camp:salir`), Tropa (`camp:reclutar`, `camp:prestamo`), Mercado (`camp:mercado`), Fondo (`camp:fondo`), Taberna (`intel:taberna`, `intel:mirada`, `intel:informe`, `intel:foto`). El Resumen gana un dato «Resides aquí: Sí/No».
  - Paneles: Tecnología (`jugador:tec-era`, `jugador:tec-adoptar` con la tarifa de adopción, `jugador:tec-residentes`, `jugador:tec-itinerantes`), Carro (`jugador:carro`, `jugador:botin`), Héroe (`jugador:heroe-escuadras`, `jugador:heroe-loadouts`), Avisos (`jugador:avisos`), Asentamientos (`jugador:fundar`, `jugador:asent-produccion`, `jugador:asent-militar`).
  - Facción: `faccion:elegir`, `faccion:crear`, `faccion:creditos`, `faccion:cargos`, `faccion:diplomacia` (con los costes de romper alianza / liberar vasallo, que además van en el `title` de su botón), `faccion:anexion`, `faccion:fusion`, `faccion:admision`, `faccion:abandonar`.
  - Pantalla «Tu héroe» (crear héroe): `heroe:crear`.

## [0.26.2] — 2026-10-09 · el sigilo completo en el mapa

### Cambiado
- **Mapa del mundo:** cada asentamiento se dibuja con el **sigilo completo** de su Facción (escudo, campo, orla y emblema), como lo muestra el cliente de administración, y no solo con el símbolo sobre un disco. El sigilo se rasteriza una vez desde su SVG (`sigilo/lienzo.ts`, `imagenDeSigilo`) y el mapa se repinta al cargar; mientras tanto, y sin sigilo, queda el punto de siempre. El asentamiento recordado va tenue.

## [0.26.1] — 2026-10-09 · tope de la flota, enfriamiento de residencia y filtro por partida

### Añadido
- **Tope de la flota del Mercado** (backend `1e5351c`, Doc 3.13.2): Mercado › Caravanas dice cuántas caravanas y cuántos carros tiene la plaza frente al tope de su nivel de Mercado (`cupoCaravanas` 2/4/6, `cupoCarros` 3/9/18, leídos del balance) y apaga «Crear caravana» y «＋ Carro» con el motivo cuando la flota está llena. Mover un carro no gasta cupo.
- **Ficha de orden ajena:** si la plaza a la vista no tiene Mercado activo (las avistadas traen sus edificios activos), lo dice en vez de ofrecer tomar la orden.

### Cambiado
- **Residencia:** el aviso de «dejar la residencia» dice cuántos días de mundo hay que esperar para volver a mudarse, leídos del balance (`CIUDADANIA.cooldownCambioResidenciaDias`), en vez del aviso genérico.
- **Tiempo real:** se ignora un evento cuyo `gameId` no es el del socket (el servidor ya lo manda, backend `9ab4e62`).

## [0.26.0] — 2026-10-09 · pendientes del cliente construidos por bloques · sync con `BronzeAgeFase0@02bd153` (`main`, sin push)

Once bloques en paralelo sobre los ganchos de `ui/ganchos.ts` (subpestañas de la plaza, fichas y selectores del mapa). El detalle de cada uno, con sus comandos y lo que quedó sin verificar en vivo, está en `docs/bloques/`.

### Bloque A1 — Plaza › Centro urbano: Muralla, Puerta y Residencia
- Plaza › Centro urbano: tres subpestañas nuevas.
  - **Muralla**: trazar/ampliar (`comprometerRecinto`), mejorar (`mejorarRecinto`) y abandonar (`abandonarRecinto`) recintos desde la plaza, con el mismo HTML que `#/legacy`. Los botones se desactivan con el motivo cuando no resides o la plaza no llega al nivel mínimo.
  - **Puerta**: cerrar la plaza por grupos (neutrales, aliados, enemigos, aedas) con `fijarPuerta` (Gobernador o Rey de la Facción) y vetar / levantar el veto a jugadores concretos con `vetarJugador` (solo Gobernador; no se ofrece vetar a residentes).
  - **Residencia**: `dejarResidencia` con confirmación (dice qué se pierde) y `designarCapital` (solo al Rey; explica Palacio activo y enfriamiento de 14 días de mundo).
- Tipos: `Asentamiento.puertaCerradaA / vetadosIds / capitalDeFaccionId`, `Faccion.capitalDesignadaEn`.

### Bloque A2 — Tesorería y Caravana de Fundación desde la plaza
- Plaza › Centro urbano › **Tesorería**: el Tesorero calibra la reserva de recursos de la plaza (0–999 por recurso, `calibrarReservaManual`); y cada cargo (Gobernador, Tesorero, Maestro de Obras, General, Sacerdote) activa las políticas de su pool (`activarPolitica`), con su efecto, los slots usados/máximos, lo que expira cada una en vigor y el motivo cuando no se puede (cargo vacante, otro titular, sin slots, ya activa, no estás presente). El catálogo, los slots y la duración salen de `GET /v1/balance`.
- Plaza › Centro urbano › **Fundación**: lanzar la Caravana de Fundación desde la plaza (`lanzarCaravanaFundacion`) y desarmarla (`desarmarCaravanaFundacion`). Enseña el coste completo con lo que falta en rojo, los cinco requisitos con su motivo (residente presente, nivel 2, enfriamiento compartido con las comerciales, cupo del Cap de Fundación, coste en el almacén) y las caravanas de fundación de esa plaza con su estado, caducidad y botón de desarmar.
- Riel «Fundar» del mapa: el texto y la detección de la caravana valen también para la lanzada desde una plaza (antes asumía siempre un campamento).
- `apiCliente.ts`: accesores del balance `costoCompletoDeCaravanaDeFundacion`, `cooldownDeCaravanaMinutos`, `capDeFundacion`, `catalogoDePoliticas` (`costoDeRefundacion` ahora parte del primero).

### Bloque B — Reclutar y reponer tropa en un campamento de mercenarios
- Campamento › Tropa: nueva sección «Reclutar». Lista las tropas de los edificios militares del campamento (barracón, galería de tiro, caballerizas, al nivel `MERCENARIOS.nivelEdificios`; no la leva del Centro Urbano) con su edificio, hombres, escalón, equipo que se cobra en oro y lo que ya tienes de cada una. Botón «Reclutar» o «Reponer N» (deshabilitado si la escuadra está completa) y selector «Pagar con» (almacén personal o carro de tu columna, con el oro de cada uno). El rechazo del servidor sale tal cual (sin oro, sin reclutas, tropa no desbloqueada por el campamento, columna lejos…). Si no resides en el campamento, la pestaña explica que hay que residir.
- `apiCliente.ts`: accesor `tropasReclutables()` (catálogo `TROPAS_RECLUTABLES` + `MERCENARIOS.nivelEdificios` del balance).

### Bloque C1 — columnas, caravanas y héroes ajenos en el mapa
- **Interacción con lo ajeno en el mapa (Doc 5.12.3).** Un clic cerca de una columna (ejército o columna personal) o de una caravana avistada abre su ficha, sin mandar marchar a tu columna. La ficha enseña la facción, la distancia a tu columna, los héroes que van con su ficha pública (clase, nivel, herida, escuadras y equipo) y los botones del canon: **Inspeccionar** (desde 40; lo que se ve —composición de una columna, carga de una caravana— queda en la ficha con su antigüedad), **Perseguir** / **Dejar de perseguir**, **Atacar** (a una caravana suelta, **Interceptar**). Los botones se apagan con su motivo: lejos, herido, sin columna, ejército contra columna personal, aliado, solo héroes heridos, caravana adjunta a un ejército, un ejército no persigue caravanas, formación que no se mueve, sin soldados, junto a un campamento de mercenarios.
- **«Te persiguen» con respuesta.** El aviso rojo de la barra abre (en el mapa) la ficha de quien te persigue, con las dos respuestas del canon: huir (marchar a otro sitio o entrar en una plaza/campamento) o **Plantar cara** (atacar al perseguidor a 15).
- Tipos de la proyección: `CaravanaAvistada`, `ProyeccionJugador.caravanasAvistadas`, `Ejercito.persiguiendo`.

### Bloque C2 — persistir la vista del mapa (Features_Pendientes 2.1.6)
- El mapa recuerda su vista: zoom, desplazamiento, panel del riel abierto (Lo que llevas / Mis cosas) y la selección. Se conserva al ir a la plaza o al campamento y volver, y al recargar la página. Se guarda en `localStorage` con una clave por partida, así que no se mezcla entre partidas ni al cerrar sesión; sin `localStorage` el mapa funciona igual, sin memoria.
- La selección guardada solo se restaura si lo seleccionado sigue existiendo (si no, se descarta en silencio) y restaurarla no manda ninguna orden. El zoom y el desplazamiento guardados se vuelven a acotar al tamaño del mapa. La previsualización de Fundar no se restaura.
- Regla del centrado: con vista guardada manda ella; la primera vez (sin vista), el mapa se centra en tu columna.

### Bloque C3: salir de una plaza ajena y reabastecer a los aliados
- Plaza donde NO resides: el botón de la barra pasa a «Salir» y abre un panel que explica que tu columna quedó aparcada a la puerta y que salir la retoma tal cual (tropa y carro), sin pantalla de equipamiento (`salirDeAsentamiento`). En tu residencia sigue siendo «Salir al mundo» (`salirAlMundo`, con tropa y carga). Antes, en una plaza ajena el panel ofrecía `salirAlMundo`, que el servidor rechaza («Solo se sale al mundo desde la propia residencia»).
- Centro urbano › subpestaña «Aliados»: interruptor para abrir o cerrar el almacén de la plaza a los ejércitos aliados que pasan (`alternarReabastecerAliados`). Muestra el estado actual y avisa de quién puede cambiarlo (Gobernador o Tesorero residente y presente); el rechazo del servidor se enseña tal cual.

### Bloque D1 — Trueques y caravanas aparcadas (plaza › Mercado)
- **Mercado › Trueques** (plaza): lista los acuerdos de trueque de la plaza (en curso y cerrados) con sus líneas (varias por lado, con progreso entregado/pactado cuando está en vigor), estado, plazo y a quién le toca contestar. Los recibidos sin contestar se aceptan o rechazan (`aceptarTrueque`/`rechazarTrueque`, solo residentes del lado que contesta). Formulario para proponer un trueque a otra plaza conocida (hasta 3 líneas por lado, recurso + cantidad). Texto breve con la regla del canon: una propuesta sin contestar caduca sin castigo; el plazo corre desde el sí; vencer sin cumplir resta reputación en proporción a lo no entregado (Doc 2.7).
- **Mercado › Aparcadas** (plaza): las caravanas `aparcada` de tu Facción que hay en esta plaza, con su carga; cargar/descargar un recurso entre su carro y el almacén de la plaza anfitriona, y enviarla a su origen. Se apagan, con el motivo, si no eres residente del origen de la caravana.
- Tipos: `AcuerdoTrueque` con `lineasA`/`lineasB` (`LineaTrueque`) como el servidor (antes tenía la forma antigua de un solo recurso); `Caravana.contenido`.
- `.asent-subtabs` ahora hace salto de línea (con cinco subpestañas en Mercado se cortaba).

### Bloque D2 — Caravanas adjuntas a la columna
- **Caravanas de tu columna** en el panel «Lo que llevas» (riel del mapa, ⚔): lista de las caravanas enganchadas con su estado y lo que cargan, y botón **Soltar**; lista «Para enganchar» con tus caravanas sueltas o aparcadas, ordenadas por cercanía, y el motivo cuando no se pueden enganchar (otra Facción, ya va con otro ejército, la lleva su titular, ya despachada, demasiado lejos); **Cargar** desde una plaza de tu Facción a tu alcance (plaza, recurso y cantidad); **Entregar** por cada trueque activo en que tu Facción debe algo, con lo que falta y el aviso de por qué no (caravana vacía, lejos de la plaza que recibe). Los rechazos del servidor se ven bajo el bloque.
- Panel «Ejército»: avisa cuántas caravanas lleva la columna y dónde se gestionan.
- Tipos: `Caravana` gana `contenido` y `caducaEn`; `AcuerdoTrueque` pasa a `lineasA`/`lineasB` (`LineaTrueque`), que es lo que manda el servidor.

### Bloque D3: tomar una orden de mercado ajena en persona
- **Mercado de la plaza** en la ficha del mapa de un asentamiento: lista las órdenes activas de esa plaza que trae la proyección (compra/venta, recurso, pendiente, precio, caducidad) y, por cada una, un campo de cantidad y el botón «Comprar» (orden de venta de la plaza) o «Vender» (orden de compra). Se avisa con el motivo cuando no se puede: sin columna en el mundo, a más de 10 de la puerta, no eres el Líder de la columna u orden caducada. Al servirse, el aviso del mapa dice cuánto se sirvió, por cuánto oro y la comisión; si el servidor rechaza, el mensaje sale en la ficha.

### Bloque E1 — Pestaña Facción: cargos, abandono y diplomacia
- Pestaña **Facción**: el Rey puede **traspasar el trono** y **designar al Embajador** (selectores entre los ciudadanos, con confirmación al traspasar), y cualquier ciudadano puede **dejar la Facción** (confirmación que explica la sucesión del trono, la embajada libre, la pérdida de casa y cargos locales y el enfriamiento de 7 días para crear otra Facción).
- Nueva sección **Diplomacia** en la pestaña Facción: lista las relaciones activas de tu Facción (alianza, vasallaje como señora o como vasalla con su tributo, guerra con el estado de la paz) y ofrece a Rey y Embajador solo lo que cada relación permite: romper la alianza (avisa de −12 de reputación), liberar a un vasallo (+6), rebelarse siendo vasalla (confirmación explícita: guerra al señor y a sus vasallos, trueques cancelados, −10 de reputación al señor), ofrecer o aceptar la paz. Formulario para proponer alianza, imponer vasallaje (recurso y cantidad de tributo por minuto) o declarar guerra (confirmación: se arrastra a señor y vasallos del rival).

### Bloque E2 — Tecnología y Aedas
- Nuevo panel **Tecnología** en la barra del jugador (junto a Héroe, Carro, Facción, Avisos): Era del mundo y logros cumplidos; tus tecnologías (aparecidas, con botón *Adoptar*; adoptadas; reveladas por un Aeda con su hito y qué parte ya cumples); quién adopta y cuánto cuesta según la Era; Aedas residentes de tus plazas con su épica (capítulo, hechos, enfriamiento), *Empezar épica* para una tecnología revelada y *Abandonar*; y *Comprar* una tecnología revelada a un Aeda itinerante detenido en una plaza tuya. Los botones se deshabilitan con el motivo (no eres Rey/Gobernador/Sacerdote, no estás en la plaza); el rechazo del servidor se muestra tal cual.

### Bloque F — Vista de la ciudad
- **Plaza › lienzo de la ciudad:** clic en un edificio abre una ficha flotante (tipo, nivel, estado, producción por minuto, recetas del nivel con sus insumos por unidad) con las acciones que el backend permite de verdad: **Mejorar** (con su coste, requisitos y obra, sacados de `EDIFICIO_CATALOGO`) y **Quitar de la cola** (si está en cola), solo para Gobernador / Maestro de Obras. No hay pausa ni prioridad por edificio en el backend, así que no se ofrecen.
- **Resaltado cruzado:** elegir una fila de Centro urbano › Edificios resalta en el lienzo todos los edificios de ese tipo (el elegido con trazo fuerte; repetir el clic recorre los de un tipo); elegir uno en el lienzo marca su fila.
- **Tooltip:** ahora lleva la producción por minuto del edificio (la proyección la da por tipo: se reparte entre los activos, «≈» si hay varios) y avisa de que el consumo por edificio no lo publica el servidor.
- **Centro urbano › Recetas:** lista las recetas de los talleres activos (una por recurso) con taller, ritmo máximo, insumos por unidad y bloqueo por tecnología; `alternarReceta` para parar/reanudar.
- **Centro urbano › Información:** el glosario de `#/legacy`, ahora dentro de la plaza.
- **Escala del lienzo:** el radio de la vista se deriva del extremo real de edificios y murallas (pasos de 20, mínimo 60, sin tope en 220), así una plaza pequeña no se ve diminuta y una grande no se recorta.

## [0.25.0] — 2026-10-08 · la plaza por edificio, reclutar, mercado y caravanas, y pantalla de partidas · sync con `BronzeAgeFase0@02bd153` (`main`, sin push)

### Añadido
- **Pantalla de partidas** (`ui/pantallaPartidas.ts`): el login ya no pide el ID de partida. Tras entrar con la cuenta se ve la lista de partidas abiertas (`GET /v1/jugador/partidas`), y en cada una el héroe del jugador —nombre, Facción con su emblema y nivel— o «aún no has entrado»; se elige una y el botón de abajo entra (si aún no eres miembro, antes te une). «Cambiar de partida» en el menú de la esquina vuelve a la lista sin cerrar sesión.
- **Reclutamiento** (`ui/reclutamiento.ts`, `reclutarTropa`): una pestaña con todas las tropas militares juntas por edificio. Solo salen las que la Facción puede formar ya (tecnología adoptada y edificio activo del nivel pedido); cada fila dice cuántos hombres, de qué población salen, el coste de equipo (en rojo lo que falta) y por qué no se puede ahora (escuadra al completo, fuera del campamento, no resides). Reclutar o reponer.
- **Mercado** (`ui/panelMercado.ts`): *Órdenes* (colocar compra/venta con precio opcional y ver las de la plaza, `colocarOrdenMercado`), *Caravanas* (crear casco, añadir carros, comprar animales, mover carros, reservar, preparar viaje con destino y carga, cancelar la preparación) y *Escolta* (el panel que ya existía).

- **Cambiar el nombre de la ciudad** (`renombrarAsentamiento`): en Centro urbano › Resumen, para los residentes; el nombre de la barra se actualiza al momento.

### Cambiado
- **La plaza se organiza por edificio** en la columna derecha: *Centro urbano* (resumen, edificios, producción, cola, cargos y «Hacer de esta plaza mi base»), *Reclutamiento*, *Taberna* (intel) y *Mercado*. Taberna y Mercado salen desactivadas con «necesitas construir …» hasta tener el edificio activo. La barra superior queda con «Ejércitos» y «Salir al mundo».

### Pendiente (backend)
- El balance no publica el coste de carros/animales ni el oro por soldado del reclutamiento: se enseña lo que el servidor rechaza, no el precio de antemano.

## [0.24.0] — 2026-10-08 · repintado mínimo de los paneles y cambiar tu base a una plaza

### Añadido
- **«Hacer de esta plaza mi base»** en la barra de la plaza (`cambiarResidencia`, que el backend ya tenía y el cliente no usaba): solo en una plaza de tu Facción donde no resides. Pide confirmación diciendo qué pierdes (la tropa prestada del campamento anterior, la guarnición) y el backend valida puerta y enfriamiento. En un campamento ya estaba «Residir aquí» (pestaña Resumen).

### Cambiado
- **Repintado mínimo de todos los paneles** (`ui/repintado.ts`, `pintar`): cada panel que se rehacía con el sondeo de 3 s pasa por una sola función que (1) **no toca el DOM si el HTML no cambió** —los botones siguen siendo los mismos nodos— y (2) si cambió, devuelve al jugador lo suyo: el valor de los controles que **tocó** (casillas, cantidades, listas, texto), el foco con su cursor y el scroll; lo que no tocó toma el valor nuevo del servidor. Cada pestaña o panel es un «ámbito» y empieza limpio. Cubre fichas de selección del mapa, panel del jugador (héroe, carro, avisos, Facción), riel del mapa (lo que llevas, ejército, mis cosas, fundar), barra de víveres, las pestañas del campamento, los paneles flotantes de la plaza (cargos, intel, salida, escolta, ejércitos), la columna de edificios, los recursos de la ciudad y la lista de ejércitos en preparación. Se retiran los parches `dataset.pintado*` y las reglas «no repintes mientras hay un campo con foco».

## [0.23.0] — 2026-10-08 · un ejército entra entero en un campamento o plaza, y tu tropa en la preparación · sync con `BronzeAgeFase0@e26f167` (`main`, sin push)

### Añadido
- **Entrar con el ejército**: en la ficha de un campamento de mercenarios o de una plaza de tu Facción, el Líder pulsa «Entrar con el ejército» (`entrarEnCampamento` / `guarnecer`): el ejército se desarma en la puerta, los que residen entran con su tropa y su carro y los demás, de visita. Un no Líder lo ve desactivado con el motivo; la ficha avisa de que las caravanas adjuntas tienen que ser del lugar. Aviso a todos los del ejército.
- **Ejército en preparación**: se ve la tropa de **cada integrante** (nombre, nivel, moral, hombres) y la tuya es editable: casillas para elegir qué escuadras salen y flechas para su orden de combate, con «Guardar cambios» / «Descartar» (`cambiarSeleccionDeConvocatoria`). Las de los demás, solo lectura. Aviso a los demás cuando alguien cambia su tropa.

### Corregido
- El rechazo de una acción de la ficha de selección (entrar en un campamento o plaza, etc.) se borraba al siguiente sondeo y el botón parecía no hacer nada: ahora el mensaje se conserva mientras la ficha siga abierta.

## [0.22.0] — 2026-10-08 · ejército en preparación y sin destino fijo · sync con `BronzeAgeFase0@468c47b` (`main`, sin push)

### Añadido
- **Ejército en preparación dentro de un campamento o una plaza** (`ui/convocatoria.ts`): en «Salir» / «Salir al mundo», «Ejército» → convocas (abierto o decide el Líder) y los héroes de tu Facción que estén en ese lugar ven «Ejércitos que se están preparando aquí» y se unen con la tropa y la carga que marquen. Espera sin límite de tiempo: el Líder ve a los integrantes y las peticiones (Aceptar/Rechazar) y pulsa **«Salir con el ejército»** (salen todos juntos) o **«Cancelar la salida»** (nadie se mueve); un integrante puede **separarse** sin salir. Avisos por evento a todos los implicados.

### Cambiado
- **Sin destino fijo**: el ejército sale quieto en la puerta y su **Líder lo dirige con clics en el mapa**, las veces que quiera. Quitado el selector de destino de las pantallas de salida y el mapa de elegir destino. Un miembro que no es Líder recibe «Solo el Líder decide a dónde va el ejército» al hacer clic; una formación sin 3 héroes avisa de que no se mueve. Textos de «destino que no podrás cambiar» corregidos.
- «Unirse desde la plaza» respeta la política del ejército: con «cerrado» sale desactivado con el motivo.
- El HTML de la pestaña Salir ya no depende de lo elegido (modo, política): el sondeo no la repinta ni borra la tropa y la carga marcadas.

## [0.21.1] — 2026-10-08 · los plazos de ejército en tiempo real y el aviso de la formación

### Corregido
- Reproducido con dos cuentas en la partida viva: «el ejército se destruye» porque una **formación** (con menos de 3 héroes) se deshace a los 10 min de MUNDO, y ese mundo corre a ~114×: dura unos 6 s reales. Es un plazo del backend (pedida su corrección); desde el cliente, los plazos (formación, petición de unión) se enseñan ahora en **segundos reales**, midiendo el ritmo del mundo entre sondeos (`medirRitmoDeMundo`).
- Al unirte a una formación el aviso decía «ahora sigues su destino»; ahora dice que aún no es un ejército, que hacen falta 3 héroes y cuánto queda.
- El panel ⚑ de una formación avisa de que con menos de 3 héroes no se mueve.

## [0.21.0] — 2026-10-08 · formar y unirse a ejércitos · sync con `BronzeAgeFase0@74413b0` (`main`, sin push)

### Añadido
- **Panel ⚑ «Ejército»** en el riel del mapa (`ui/ejercitos.ts`), con lo que toca según tu columna: personal (organizar un ejército o unirte), formación (cancelar / separarme), ejército (Líder: responder peticiones, acampar, replegar, ceder el mando; el resto: separarme). Lista los ejércitos y formaciones de tu Facción con Líder, héroes, estado, política de unión y distancia; «Unirme» se desactiva con el motivo (lejos, columna no personal, cerrado, sin Facción, petición ya enviada).
- **Unirse a un ejército ya formado** (antes solo se podía a las formaciones): desde el panel o seleccionándolo en el mapa (ficha). Con política «decide el Líder» el solicitante ve «Petición enviada» y el **Líder recibe el aviso al momento** (evento `columna.union_pedida` con `liderId`, y sondeo de respaldo) con Aceptar/Rechazar y cuenta atrás. Avisos de aceptada/rechazada al solicitante.
- **Salir como ejército** desde un campamento (`salirDelCampamento` con política y destino) y desde tu plaza (`movilizarEjercito`, con `carga` del carro): «Columna personal / Ejército», política (abierto, decide el Líder; cerrado solo desde la plaza) y destino elegido con un clic en el mapa del mundo (`ui/salidaComoEjercito.ts`).
- **Unirse desde tu plaza** (`unirseAEjercito`): botón «Ejércitos» en la plaza, con la tropa que aportas y los ejércitos de tu Facción a ≤ 60 de ella (`ui/unirseDesdePlaza.ts`). El backend aún no aplica la política de unión desde la plaza, y el cliente tampoco la oculta.

### Cambiado
- «Mi columna» sale de «Mis cosas» y vive en el panel ⚑.

## [0.20.0] — 2026-10-08 · víveres · sync con `BronzeAgeFase0@b7c097a` (`main`, sin push; BALANCE_VERSION 13)

### Cambiado
- **La barra de comida es ahora la de VÍVERES**: `heroe.viveres` frente a lo que cabe a un héroe (`LOGISTICA.capacidadViveresPorHeroe`, 350, del balance público). Los víveres son el trigo que come la columna (en marcha, media ración; acampada, una décima parte de eso: `factorConsumoEstacionado`), van siempre contigo y no se descargan. En un ejército el backend suma los de todos, pero la proyección solo trae los tuyos: se enseñan los tuyos.
- **«＋ desde el carro»** al final de la barra: abre un selector (barra y número, hasta el menor entre el trigo del carro y el hueco de tus víveres) y envía `pasarAViveres { cantidad }`. Se desactiva, con el motivo en el tooltip, si no eres el Líder, el carro no lleva trigo o los víveres están llenos.
- El carro ya no se come: es solo carga, y todo su trigo se puede guardar (desaparece la «ración gratis» no guardable, `Ejercito.racion`). Textos de moral, deserción y salida de campamento hablan de víveres.
- Las escuadras prestadas salen completas: el tamaño sale de `unidadesPorDefecto` del balance, no del «15 hombres» fijo.

## [0.19.1] — 2026-10-08 · «Aceptar» una solicitud no hacía nada

### Corregido
- Los avisos de error de los botones de Facción (aceptar/denegar solicitudes, anexión, fusión, admisión…) solo se pintaban en el mapa: en campamento y plaza se perdían en silencio y el botón parecía muerto. Ahora salen en un aviso flotante en cualquier pantalla.
- El escudo de la Facción generaba un id nuevo en cada pintado, así que el panel se reconstruía en cada sondeo (3 s) y se llevaba por delante clics y mensajes. El id depende ahora de la forma.
- Backend (causa): al hacerse ciudadano de una Facción por cualquier vía (crearla, fundar una plaza, ser aceptado) se cancelan todas sus solicitudes de ingreso vivas en las demás, y el tick borra las que ya estuvieran caducadas en partidas guardadas; antes quedaban en la lista del Rey y aceptarlas daba `faccion.invalida`. **Hace falta reiniciar el servidor.**

## [0.19.0] — 2026-10-08 · escolta de caravanas · sync con `BronzeAgeFase0@3d884fd` (`main`, sin push)

### Añadido
- **Panel «Escolta»** en la plaza (`ui/panelEscolta.ts`): por cada caravana comercial de tu plaza, una barra de Liderazgo de la escolta («64/100 pts · quedan 36»; `escoltaLiderazgo { usado, cupo }` lo da el backend, no se calcula aquí), tus escuadras cedidas con «Retirar» y las que puedes ceder con «Ceder» (desactivada, con el motivo, si su coste no cabe). Solo con la caravana parada en su origen y siendo residente; el resto, en solo lectura. Ceder no gasta tu Liderazgo (regla del backend). Comandos `asignarEscolta` y `quitarEscolta`.
- **Coste de Liderazgo** (♛ N) como marca pequeña junto al nombre de cada escuadra en «Lo que llevas», las listas del campamento (resumen, Tropa, Salir) y la salida de la plaza.

## [0.18.1] — 2026-10-07 · el fondo de refundación enseña el precio y lo que falta

### Cambiado
- **Fondo del campamento**: muestra el precio de la Caravana de Fundación (derivado del balance público: materiales iniciales + granja + viviendas + madera extra, por el porcentaje de refundación), una barra total y una por material con lo reunido por tu Facción, «faltan N» y lo que has puesto tú. «Aportar» enseña lo que tienes y lo que falta de cada material, y tiene «Lo que falta». «Comprar caravana» solo se activa con el precio completo y dice qué falta.

## [0.18.0] — 2026-10-07 · carga del carro al salir (campamento y plaza) y oro de botín separado

### Añadido
- **Salir al mundo desde tu plaza** ya no sale «en seco»: el botón abre un panel donde eliges la tropa que sacas y lo que cargas en el carro del almacén de la plaza (`salirAlMundo.carga`; el backend reserva el trigo que necesita la tropa que se queda).
- Cargar el carro al salir de un campamento y de una plaza comparte módulo (`ui/cargaDeSalida.ts`): cada recurso con lo que hay, cantidad, botón «Todo» y el total contra la capacidad del carro (500). Explica que al volver a entrar a un campamento el carro regresa a tu almacén personal.

### Cambiado
- El **oro de botín** va en su propio recuadro, fuera del carro y del almacén, con la explicación de para qué sirve y que nunca se pierde.

## [0.17.1] — 2026-10-07 · el oro de botín y el carro, explicados

### Cambiado
- Los textos de bandidos decían que su botín iba al carro: es falso. El oro va a `oroDeBotin`, aparte del carro y del almacén, y el backend nunca lo quita al perder (solo se pierde la mitad del carro). El panel del carro lo dice.

## [0.17.0] — 2026-10-07 · barra de comida en el mundo abierto

### Añadido
- **Barra de comida** abajo en el mapa: el trigo que queda en el carro de tu columna, que baja con la marcha (se vacía respecto al máximo que has llevado en el viaje y se pone roja por debajo del 25 %). Con el cursor encima explica qué pasa si se acaba.

## [0.16.2] — 2026-10-07 · «sin membresía» con salida · sync con `BronzeAgeFase0@501459d` (`main`, sin push)

### Cambiado
- Entrar a una partida donde tu cuenta no tiene membresía vigente ya no deja un callejón: el mensaje explica el motivo y hay un botón «Unirme a esta partida».
- Backend: unirse reabre una membresía terminada (p. ej. la cerró el borrado de una partida que luego se recreó con el mismo id) en vez de dar 409; antes el cliente ignoraba ese 409 y el 403 siguiente no tenía salida. **Hace falta reiniciar el servidor** para que lo aplique.

## [0.16.1] — 2026-10-07 · campamentos de mercenarios como en el cliente admin

### Cambiado
- Los campamentos de mercenarios se dibujan como en el cliente admin: cuadrado azul con el anillo de la zona de protección (radio 60, donde nadie inicia un combate).

## [0.16.0] — 2026-10-07 · lo que llevas, errores con motivo, botín en el informe y mercado nuevo · sync con `BronzeAgeFase0@a0945dd` (`main`, sin push)

### Añadido
- **«Lo que llevas»** (⚔ en el riel del mapa, `ui/panelColumna.ts`): la tropa de tu columna en su orden de combate, con hombres, moral y si es prestada,
  flechas para cambiar el orden (comando nuevo del backend `ordenarEscuadras`: la primera entra primero, en la batalla de Unity y en el combate con
  números) y debajo el carro y el almacén personal.
- **Mercado del campamento rediseñado**: lista de bienes en venta (con su precio por unidad) y, del elegido, en venta, lo que ya tienes (almacén o carro),
  el cupo de hoy, tu oro, la cantidad (número y barra) y, en vivo, cuánto pagas, cuánto te queda y cuánto tendrás; después, «Comprar N por T de oro». Tras
  comprar dice lo que se sirvió de verdad. Precio y cupo los manda el backend (`mercadoCampamento`).
- **Botín y pérdida en el informe contra bandidos**: si cae, el oro de botín que ganas; si aguanta, lo que pierdes del carro (backend `oroPorHeroe` /
  `carroPerdido`).
- **Aviso de deserción por hambre**: agrupado por tanda («Desertan por hambre: Milicia −2…»). El backend no le mandaba ese evento a nadie en una columna
  salida de un campamento; ahora lleva el `heroeId`.

### Cambiado
- **Los errores dicen el motivo real**: el backend manda `detalleError` (p. ej. «La columna no lleva soldados con los que atacar.») y es lo que se enseña;
  el texto genérico de `combate.invalido` ya no sugiere distancia o herida.
- «Atacar» avisa antes de enviar si tu columna no lleva soldados vivos o estás a menos de 60 de un campamento de mercenarios.

### Investigado: «no me deja atacar a menos de 15 y sin estar herido»
Reproducido el mismo recorrido (crear Facción, préstamo, salir, ir a 6 del campamento, atacar) contra el backend actual: el ataque se acepta. Tu partida ya no
existía para leer su rechazo, y el backend solo devolvía el código, así que no se puede saber cuál de sus causas fue (columna sin soldados vivos —p. ej.
por deserción—, escuadras de un héroe herido…). Desde ahora el mensaje dice el motivo exacto. Encontrado de paso: una columna sin ración deserta hasta 0
sin avisar (corregido arriba), y tras reiniciar el servidor la recuperación de ticks puede dejarla así.

## [0.15.0] — 2026-10-07 · tiempo real, estados activos y Facción estable · sync con `BronzeAgeFase0@4bf2ac6` (`main`, sin push)

### Añadido
- **Tiempo real**: el WebSocket, que antes solo servía para la presencia, se suscribe a `mapa/general`, a `heroe/<tuId>` (canal personal nuevo del
  backend) y a `asentamiento/<id>` de cada plaza de tu Facción que conoces; las suscripciones se rehacen al reconectar y se ajustan con cada
  proyección. Un evento solo avisa: el cliente pide al momento la proyección y el cursor de eventos (agrupando ráfagas en 250 ms). Verificado: el
  briefing de un ataque llega en ~0,5 s en vez de hasta 3 s. El sondeo de 3 s se mantiene, porque el avance de las columnas no genera eventos.
- **Estados activos** («debuffs») en la barra superior, en el mapa, el campamento y el asentamiento (`ui/estados.ts`): icono pequeño y nombre, con la
  descripción en un tooltip al pasar el cursor (o con el foco). Herido, Saliendo del mundo, Moral baja / Deserción de tu columna, Plaza ocupada y
  Hambre / Hambruna de la plaza donde estás. Todo sale de la proyección.

### Cambiado
- **El menú de sesión (avatar) vuelve a verse y a pulsarse**: desde 0.14.0 la barra superior se pintaba encima del avatar (z-index), así que «Cerrar sesión»,
  «Refrescar» y el resto del menú quedaban tapados en todas las pantallas.
- **Sin atajo de teclado para el mapa**: se quita la tecla `M` (y `Esc`); el mapa desde dentro se abre y se cierra solo con el botón «Mapa» y «Volver».
- **El panel de Facción ya no cambia solo**: el selector de escudo generaba un sigilo al azar en cada pintado, así que el HTML cambiaba en cada
  refresco y el panel se repintaba entero, llevándose el nombre y el escudo elegidos. Ahora el sigilo propuesto es fijo y, mientras creas una
  Facción o buscas a cuál pedir ingreso, el panel no se repinta salvo al cambiar de modo.

## [0.14.1] — 2026-10-07 · con los arreglos del backend · sync con `BronzeAgeFase0@60b0939` (`main`, sin push)

### Cambiado
- **El briefing de combate ya llega**: el backend entrega por `GET /eventos` los eventos que nombran a tu héroe (hallazgo 1 de 0.14.0). Verificado en vivo: un
  ataque fallido a un campamento de bandidos de nivel 3 abre su briefing, el toast y el contador de Avisos.
- **Tropa prestada retirada**: se avisa con el evento del backend `mercenarios.prestamo_retirado` (hallazgo 2b). Se quita la detección por diff de proyecciones
  (`vigilarProyeccion`), que con los eventos ya solo duplicaba avisos.
- **Carro**: enseña la ocupación del carro y del almacén personal contra su capacidad (`ejercitos[].capacidadCarga`, `heroe.capacidadAlmacenPersonal`; hallazgo 3).
- Los solicitantes de ingreso salen por nombre (el backend los añade a `nombresDeCompaneros`).
- Revisión de 0.14.0: el panel Carro ya no se repinta mientras escribes una cantidad (en marcha la ración cambia cada tick); Crear Facción no enseña los motivos
  hasta que se toca algo (solo apaga «Crear»); el resumen del combate pone tu poder primero.

### Sigue pendiente en el backend
- El canal `mapa/general` no lleva los eventos de «ninguna plaza» (`asentamientoId: ''`): solo el cursor. Hace falta un canal por héroe cuando el cliente use el tiempo real.
- Trazado de los campamentos de bandidos (el plano de la ficha sigue siendo esquemático).

## [0.14.0] — 2026-10-07 · barra del jugador, campamento por subpestañas, avisos de combate y carro · sync con `BronzeAgeFase0@main` (`d1ae802`, `7680bd3`, `90c0caf`)

### Añadido
- **Barra superior del jugador** común al mapa, al campamento y al asentamiento (`src/ui/barraJugador.ts`): Héroe, Escuadras, Carro, Facción y Avisos. Antes el héroe y la Facción
  vivían en el riel del mapa y en la barra del asentamiento, y el campamento no tenía ni héroe. El riel del mapa conserva solo lo del mapa (Mis cosas, Fundar); la barra del
  asentamiento, lo de la plaza (Cargos, Taberna e intel, Salir al mundo).
- **Campamento de mercenarios por subpestañas**, como el asentamiento (`pantallaCampamento.ts`): planta a la izquierda y, a la derecha, Resumen · Salir · Tropa · Mercado · Fondo (solo sin
  plaza) · Taberna. Ya no hay una columna infinita ni el flujo de Facción metido dentro. Sondeo de 3 s con diff del DOM.
- **Mapa desde dentro**: tecla `M` o botón «Mapa» de la barra superponen el mapa del mundo (zoom y arrastre, la visión que se tiene dentro, solo para mirar) sobre el campamento o la plaza;
  `M` o `Esc` vuelven. No se sale de donde se está.
- **Planta del campamento como la del admin** (`planoCampamento.ts`): suelo, calles, empalizada y rótulos con la paleta de `drawCampamento`, encuadrada sobre la empalizada.
- **Ficha del campamento de bandidos**: nivel (1-3) bien visible, poder, defensores y botín por héroe (de `GET /v1/balance`, `internas.CAMPAMENTOS_BANDIDOS.niveles`), a quién acosa, y un plano
  esquemático (`planoBandidos.ts`). Tipo `CampamentoBandido` con `nivel`, `bosqueId`, `asentamientoId`, `campamentoMercenariosId`.
- **Briefing de combate** (`informeCombate.ts`): ganador, poder de cada bando y bajas por escuadra para `combate.resuelto`, `combate.campamento_destruido` y `combate.ataque_campamento_fallido`,
  filtrado por `heroesIds`. Avisos de eventos (`avisos.ts`) con **historial consultable** (panel Avisos, localStorage por partida y héroe) y contador de no leídos.
- **«Te persiguen»**: banda roja en la barra con la Facción y los héroes de cada columna con `teSigue`.
- **Carro personal** (`panelCarro.ts`): contenido del carro de la columna (la ración gratis de trigo aparte), almacén personal y oro de botín, con *Guardar* (`guardarEnAlmacenPersonal`) y
  *Al carro* (`sacarDelAlmacenPersonal`) para el Líder. Tipos `Ejercito.suministro/racion`.
- **Crear Facción**: valida antes de enviar y enseña **todos** los motivos detectables (nombre vacío o repetido, colores del fondo iguales, sigilo repetido, ya perteneces) con su remedio, y
  apaga el botón. Cada `codigoError` del backend se traduce (`erroresServidor.ts`), en toda la interfaz.
- **Nombres de dirigentes**: Rey, Embajador, solicitantes de ingreso, Rey de cada Facción en «Pedir ingreso» y Gran Rey de la Liga salen por nombre (`nombresDeCompaneros` +
  `nombresDeDirigentes`, `ui/nombres.ts`).
- **Presencia**: el cliente abre el WebSocket de tiempo real y lo cierra al cerrar sesión (cualquier camino: `cerrarSesion` lo hace) o la pestaña (`pagehide`). El servidor desconecta al héroe
  cuando cierra el último socket; hasta ahora este cliente no abría ninguno, así que nunca figuraba conectado. Verificado: tras cerrar sesión el héroe queda con `desconectaEn`.
- **Bajas vistas en la proyección** (`vigilarProyeccion`): una escuadra que mengua, que desaparece o un héroe que pasa a Herido generan aviso aunque el backend no mande el evento (ver abajo).

### Cambiado
- **Se quita «Taberna e intel» del mapa**: la intel solo se compra dentro de una taberna (plaza propia con taberna o campamento de mercenarios), como ya exigía el backend. El panel de intel
  ya no tiene «elegir punto en el mapa».
- Residir en otro campamento con tropa prestada pide confirmación: el backend retira esa tropa al dejar de residir en el campamento que la prestó (D45), sin ningún evento.
- El campamento enseña TODA la tropa del héroe con su sitio real («en el campamento», «en tu columna, aparcada en la puerta»…): quien entra en un campamento donde no reside deja su columna
  aparcada y sus escuadras NO pasan a `contenedor: campamento`, y la pantalla anterior filtraba solo esas.
- La ficha de Selección del mapa se desplaza si no cabe.

### Hallazgos del backend (no se edita el repo del servidor)
1. **Los eventos de combate no llegan a ningún jugador.** `combate.*`, `ejercito.llega` y otros salen con `asentamientoId: ''` (cadena vacía); `eventosVisiblesParaJugador`
   (`session/proyecciones/jugador.ts`) y `canalDeEvento` (`session/canales.ts`) solo tratan `undefined` como «global», así que `GET .../eventos` los descarta para todos y el canal `mapa/general` no los
   lleva. Reproducido: `combate.campamento_destruido` (v386) y `combate.ataque_campamento_fallido` aparecen en el log de admin y no en `GET /eventos` de ninguna cuenta. El doc 02 §4.1b dice que sí
   viajan. Arreglo propuesto: tratar `''` como `undefined` en esos dos sitios (o no emitir `''` desde el contexto del evento). El cliente ya filtra por `heroesIds`, así que no hace falta más.
2. **Caso del usuario (0/0/0 tras volver a casa)** — reproducido contra el servidor; no es una emboscada ni un bug de bajas: (a) `entrarEnCampamento` en un campamento donde NO resides deja la columna
   aparcada y las escuadras con `contenedor: ejercito`, y la pantalla las enseñaba como «sin tropa» (corregido aquí); (b) `residirEnCampamento` no exige estar allí y el tick **borra** (`sinPrestamosAjenos`)
   la tropa prestada por el campamento anterior, sin evento ni aviso: 3 escuadras de 14 pasan a 0 en un tick. Si el usuario pulsó «Residir aquí» (o se mudó por conquista/ruina), es eso. El backend
   podría emitir un evento al retirarla. (c) Si su cliente no mantenía el WebSocket y otro sí, un cierre desconecta al héroe y a los 2:30 sale del mundo con la columna (`contenedor: fuera`).
3. **El tope del almacén personal y la capacidad del carro no viajan** en la proyección ni en `/v1/balance` (`ALMACEN_PERSONAL.capacidad`, `capacidadCargaDe`): el panel Carro muestra existencias y deja
   que el backend rechace («el almacén personal está lleno»).
4. **Los campamentos de bandidos no tienen trazado publicado** (solo plazas y campamentos de mercenarios): el plano de la ficha es esquemático. Propuesta: un `layoutBandidos(id, nivel)` en el motor.
5. `/v1/balance` no publica `MERCENARIOS.prestamo.unidades` (15): el cliente lo repite en el texto de la pestaña Tropa.

### Pendiente
- Sin verificar en vivo la vista de asentamiento con la barra nueva (no hay plaza en la partida de prueba): comprobada solo por tipos y por el campamento y el mapa, que comparten estructura.
- «Fuiste atacado» y el briefing solo funcionan con el arreglo 1 del backend; mientras tanto avisan las bajas vistas en la proyección (sin saber quién).
- Los solicitantes de ingreso que no son de tu Facción salen por id: `nombresDeDirigentes` solo trae Rey y Embajador.

## [0.13.0] — 2026-10-07 · batallas con héroes y ejércitos en campo · sync con `BronzeAgeFase0@101c035` (rama `claude/elegant-shirley-2ce6d7`, sin push)

### Añadido
- **Batallas en el mapa** (backend Doc 5.15.1b, doc 02 §4.1): las batallas de Unity a la vista salen como un círculo con espadas cruzadas (verde la tuya).
  Al pulsarla se abre su ficha en el panel de Selección (`src/ui/panelBatalla.ts`): qué es (asedio, batalla campal, persecución, asalto a una caravana o
  evento contra bandidos), los bandos con su Facción y sus héroes sobre la capacidad, y **Unirse**. En una **persecución** el bando se elige («Con quien
  persigue» / «Con el perseguido»), porque es libre; en las demás lo deduce el backend; una batalla campal no admite a nadie de fuera. El botón avisa
  de la distancia (a 15) y la herida; el rechazo del backend sale en la propia ficha. Comando `unirseABatalla` con `lado` opcional.
- **Formar un ejército en campo** (backend Doc 5.14.4): «Mi columna» en «Mis cosas» ofrece *Organizar ejército* (unión abierta o «decido yo») a una columna
  personal que va sola; en una formación, el progreso (n/3 y los minutos que quedan) y *Cancelar la formación* (Líder) o *Separarme*; y con tres, «haz clic en el
  mapa para fijar el destino», que es el clic de siempre (`marcharA`) y vale una sola vez. Las formaciones se dibujan con un anillo discontinuo y se pulsan para
  **unirse** a ellas (`unirseEnCampo`). Comandos `organizarEjercito`, `cancelarFormacion`, `separarseDelEjercito`.
- **Ajuste del Rey** «Ataques abiertos a otras Facciones» en la pestaña Facción (`src/ui/panelAdmision.ts`): activa que en vuestros asedios y asaltos de caravana se
  unan al ataque héroes de Facciones neutrales o enemigas del defensor. Comando `admitirOtrasFacciones`.
- Tipos: `Faccion.admiteOtrasEnAtaques`, `Ejercito.tipo/liderId/formacion/destinoPendiente`, `EjercitoAvistado.tipo/enFormacion` y `columnas` en el contexto de una batalla.

### Cambiado
- **Solo un ejército abre un asedio**: *Atacar* una plaza queda deshabilitado para una columna personal, con el motivo.
- El panel lateral del mapa ya no aplasta sus bloques cuando hay mucho contenido: se desplaza. Las secciones de Anexión y Fusión de la pestaña Facción salían a altura
  cero cuando había más de una.

### Verificado
- Contra el backend real (`npm run server` con `SERVIDORES_BATALLA`), con tres cuentas: formar un ejército entre tres, fijar su destino siendo Líder, el rechazo de
  un integrante que no lo es; abrir una persecución entre dos Facciones y unirse a ella desde la ficha como un tercero sin Facción; y activar el ajuste del Rey.

### Pendiente
- No hay aviso en pantalla de que una batalla se abre, termina o cambia: el cliente no usa todavía el canal `batalla/<id>` (WebSocket); la ficha se actualiza con el sondeo.
- Tampoco hay menú para atacar o perseguir a otra columna, ni la ficha de una columna ajena: solo se atacan plazas y campamentos.

## [0.12.0] — 2026-10-06 · fusión con aceptación · sync con `BronzeAgeFase0@6aced64` (rama `claude/keen-chandrasekhar-c37099`, sin push)

### Añadido
- **Fusión entre Facciones** (backend Doc 2.6 opción 2, modelo en `Docs/Coordinacion/01` §26): sección «Fusión» en la pestaña Facción (`src/ui/panelFusion.ts`).
  El Rey de la Facción que propone elige la otra, el **nombre** de la Facción nueva y quién será su **Rey** (él o el de la otra) y puede retirar la propuesta; solo el
  Rey de la otra **acepta o rechaza**, con la caducidad a la vista. Comandos `proponerFusion`, `responderFusion` y `retirarFusion`; `fusionar` ya no existe.
- Tipo `PropuestaFusion` y el campo opcional `propuestasFusion` de `ProyeccionJugador`.

### Cambiado
- `ui/panelAnexion.ts` exporta `caduca` y `crearEnvio` (envío de comando con el rechazo del backend en el propio panel), que comparten anexión y fusión.

### Pendiente
- Como en la anexión: no hay aviso al Rey cuando le llega una propuesta (los eventos `diplomacia.fusion_*` son públicos y sin plaza). Tras aceptarse, **las dos** Facciones
  desaparecen y nace una con id nuevo (`diplomacia.fusion`, payload `faccionNuevaId`): el cliente se limita a refrescar la proyección.

## [0.11.0] — 2026-10-06 · anexión con aceptación · sync con `BronzeAgeFase0@8a4eae5` (`main`)

### Añadido
- **Anexión entre Facciones** (backend Doc 2.6, modelo en `Docs/Coordinacion/01` §25): sección «Anexión» en la pestaña Facción
  (`src/ui/panelAnexion.ts`). El Rey o el Embajador proponen anexionar a otra Facción (selector) y pueden retirar la propuesta; solo el Rey
  de la absorbida **acepta o rechaza** las que recibe, con la caducidad a la vista. Quien valida es el backend: su rechazo (`anexion.invalida`,
  `anexion.caducada`…) sale en el propio panel. Comandos `proponerAnexion`, `responderAnexion` y `retirarAnexion`; `anexionar` ya no existe.
- Tipo `PropuestaAnexion` y el campo opcional `propuestasAnexion` de `ProyeccionJugador`.

### Pendiente
- Aviso al Rey cuando le llega una propuesta: los eventos `diplomacia.anexion_*` son públicos (sin plaza) y no dicen a quién tocan; hoy solo se ve
  abriendo la pestaña Facción. Tras aceptarse una anexión la Facción absorbida desaparece: el cliente se limita a refrescar la proyección.
- El desarme del señor (sus vasallos quedan libres) no necesita cliente: llega por `relaciones`.

## [0.10.1] — 2026-10-05 · planta del campamento, avisos y cupo de la proyección · sync con `BronzeAgeFase0@cbe7ffa` (rama `claude/gracious-sinoussi-5b2ee7`)

### Añadido
- **Planta del campamento** en su pantalla (backend D73, `escenaCampamento`): calles, empalizada con su puerta y los edificios con la taberna
  en el centro, con leyenda. `src/ui/planoCampamento.ts`. La planta solo viaja estando dentro del campamento.
- **Avisos de «alguien te ha mirado»** (`src/ui/avisos.ts`): el cliente pide `GET .../eventos?desde=<version>` tras cada proyección y muestra
  un aviso global con el mensaje de `asentamiento.informe_pedido` (el plano de tu plaza, sin decir quién) y de las inspecciones
  (`asentamiento.observado`, `columna.observada`, `caravana.observada`). El primer refresco solo fija el cursor: no avisa de lo viejo.

### Cambiado
- El **cupo de Miradas** de una taberna ya no se deduce en el cliente: viaja en `tarifasIntel.cupoMiradas` (por nivel de la de plaza y fijo en
  campamento). `docs/COMANDOS.md` apunta los dos comandos de intel.

## [0.10.0] — 2026-10-05 · taberna e intel · sync con `BronzeAgeFase0@c6dda58` (rama `claude/gracious-sinoussi-5b2ee7`, sin fusionar a `main`)

### Añadido
- **Panel Intel** (backend Doc 5.12.10, modelo en `Docs/Coordinacion/01` §24, comandos en `02` §4.2c): la taberna vende **Miradas** (un ojo de
  150 de radio durante 2 h sobre cualquier punto, en vivo y sin interiores) e **Informes de plaza** (foto con fecha del layout y la defensa
  de una plaza ajena que conoces). Está en tres sitios: el riel del mapa (🔭), la barra de la plaza (**Intel**) y la pantalla Campamento.
  `src/ui/panelIntel.ts`.
  - Se compra en la taberna de una plaza propia (estando dentro; Rey, Embajador o Gobernador) o en la de un campamento de mercenarios
    (dentro, o con la columna a la puerta; cualquier héroe con Facción, con su oro de botín). El selector ofrece las que tengas a mano.
  - **Cotiza antes de comprar** con `tarifasIntel` (la misma cuenta que el backend: base más un tanto por la distancia a tus ojos propios
    más cercanos para la Mirada; por nivel de la plaza para el Informe). Quien valida es el backend: su rechazo (`intel.invalida`) sale tal cual.
  - **Punto de la Mirada**: «Elegir punto en el mapa» (un clic lo fija, sin mandar marchar a la columna), una lista de plazas conocidas y
    campamentos, o coordenadas a mano. La previsualización sale discontinua sobre el mapa.
  - **Mapa**: las Miradas abiertas se pintan como círculo con su cuenta atrás y, tras caducar, un anillo tenue mientras la zona sigue vedada
    (`pintarMiradas`, `render.ts`). Lo que dejan ver llega por las listas de avistados de siempre, así que no hay otra capa.
  - **Informes**: lista con su antigüedad y detalle con mini plano del layout, edificios por tipo, guarnición, héroes y murallas. Es una foto:
    no se actualiza.
- La **Taberna** en el catálogo de edificios (nombre, color) y en el selector «Añadir a la cola» del Gobernador.
- Tipos `MiradaIntel`, `InformePlaza`, `EdificioInforme`, `TarifasIntel`, `OrigenDeIntel` y los campos `miradasIntel`, `informesPlaza` y
  `tarifasIntel` de `ProyeccionJugador`.

### Pendiente
- **Aviso al espiado**: el backend emite `asentamiento.informe_pedido` a la Facción espiada, sin decir quién. Este cliente no consume el canal
  de eventos todavía, así que no se ve.
- El cupo de Miradas de una taberna de plaza se lee del `nivelInterno` (1/2/3, `cupoMiradas` del backend): si cambia el catálogo, hay que
  ajustarlo en `tabernasDisponibles`.
- Verificado a mano contra un servidor local (comprar Mirada e Informe desde el campamento y desde la plaza, elegir punto con clic); falta
  probarlo con dos jugadores reales y con la Mirada de un aliado.

## [0.9.0] — 2026-10-05 · sigilo de Facción · sync con la rama `claude/gracious-sinoussi-5b2ee7` de `BronzeAgeFase0` (sin fusionar a `main`)

### Añadido
- **Sigilo de Facción** (backend Doc 2.8.1): al crear la Facción se elige forma del escudo, fondo (18), dos colores, emblema (56)
  y su color, y orla opcional con su color, con vista previa (`crearFaccion` manda `sigilo`; se elige una vez y no se cambia
  nunca). El halo del emblema cambia a claro u oscuro según su color. La ficha de la Facción lo dibuja.
- `src/sigilo/`: copia del catálogo (`catalogoSigilos.json`, recopiar del backend cuando crezca), el dibujo SVG del
  escudo (`svgSigilo`) y los 56 emblemas de época (micénicos, minoicos, hititas, mesopotámicos, fenicios, egipcios y helénicos)
  con iconos de **game-icons.net** (CC BY 3.0; `emblemas.json`, autores en `src/sigilo/CREDITOS.md` y citados bajo el
  selector), con halo oscuro y relleno crema para leerse sobre cualquier campo. `galeria-sigilos.html` (solo en `npm run dev`) los muestra todos a 96 y a 24 px:
  es la herramienta del paso 0 del backend (probar el catálogo a tamaño de mapa).
- Tipos `Sigilo` y `Faccion.sigilo`.

- **Imperios y títulos** (backend Doc 2.8.1), todo derivado de la proyección (`relaciones` y `titulos`), sin dato nuevo:
  la **corona dorada del Gran Rey** sobre su estandarte, la **Liga** de tu Facción en su ficha (sigilo de la señora si es
  por vasallaje, fila con los de sus miembros si es una alianza) y la lista de **títulos del servidor** con su insignia por
  `tituloId` (castillo, oro, cuartel, corona y lira) y quién los tiene. `src/sigilo/imperio.ts`, `insignias.json`.

### Cambiado
- El territorio y los marcadores de cada Facción en el mapa usan el **color principal de su sigilo** (antes, un color de una
  paleta fija por orden).

### Pendiente
- La crónica de los Aedas no tiene pantalla en este cliente, así que sus insignias de título no se ven ahí.
- Probar el catálogo a ~24 px sobre el mapa (`galeria-sigilos.html`). Faltan iconos de escudo en ocho, Puerta de los Leones,
  águila bicéfala, toro alado, árbol sagrado, casco de colmillos y sol de Vergina: no hay en game-icons.net y hay que
  encargarlos (por eso no están en el catálogo).

## [0.8.0] — 2026-10-04 · campamentos de mercenarios · sync con `BronzeAgeFase0@cb7f343` (`main`)

### Añadido
- **Nacer en un campamento** (Doc 1.3, 1.9b): la pantalla Héroe lista los campamentos de `sinHeroe.campamentos`
  (con cuántos lo eligieron y cuántos residen) y `crearHeroe` manda `campamentoId`.
- **Pantalla Campamento**, cuando `heroe.ubicacion.tipo === 'mercenarios'`: salir al mundo eligiendo tropa y carga
  (`salirDelCampamento`), almacén personal y oro de botín, tropa prestada gratis (`pedirPrestamo`,
  `reponerPrestamo`), mercado (`comprarEnCampamento`), residir (`residirEnCampamento`), crear Facción o pedir ingreso
  y, para una Facción sin asentamiento, el fondo de refundación (`aportarARefundacion`, `retirarDeRefundacion`,
  `comprarCaravanaDeRefundacion`).
- **Mapa**: campamentos de mercenarios (tienda parda) con ficha y «Entrar» (`entrarEnCampamento`), y alijos (punto
  dorado) con «Abrir» (`abrirAlijo`). El panel de Facción del riel ya crea y pide ingreso.
- **Rey**: la ficha de su Facción lista las solicitudes y las acepta o deniega (`responderSolicitud`).
- Tipos `CampamentoMercenarios`, `CampamentoParaElegir`, `Alijo`; `heroe.almacenPersonal`, `heroe.oroDeBotin`,
  `Escuadron.prestada`, contenedor `fuera`, `Faccion.solicitudesIds`, `Caravana.titularId`/`origenCampamentoId`,
  `Ejercito.caravanasAdjuntasIds`.

### Cambiado
- **Fundar** (panel ⌂): solo con la Caravana de Fundación de la que eres titular, enganchada a tu columna
  (`adjuntarCaravana`), y con `fundar` donde estás. `fundarAsentamiento` ya no existe.
- `unirseAFaccion` → `solicitarIngreso`: decide el Rey. Ya no hay pantalla Facción obligatoria: sin Facción se juega
  desde el campamento o el mapa.

### Pendiente
- Los rechazos del campamento llegan solo con el código (`mercenarios.invalido`): el backend no manda el motivo.

## [0.7.1] — 2026-10-02 · red de caminos · sync con `BronzeAgeFase0` `main` (red de caminos, aún sin commit)

### Cambiado
- **Caminos** (Doc 1.6): `proyeccion.caminos` son ahora tramos fusionados de la red de caminos,
  `CaminoProyectado { id, escalon, puntos }` (sustituye a `CaminoComercial`). Se pintan con grosor por escalón:
  sendero, camino, calzada. Contra un servidor anterior, sin `escalon`, se pintan como antes.

## [0.7.0] — 2026-09-26 · subida de nivel y asedio · sync con `BronzeAgeFase0@8091638` (rama `ritmo-crecimiento`)

### Añadido
- **Subida de nivel** (Doc 4.5): la pestaña Resumen enseña la evaluación del servidor (`ascensoDeAsentamiento`:
  coste, obra, déficit de mantenimiento y bloqueos) y el Gobernador la pide con «Subir a nivel N»
  (`solicitarAscenso`). Con una obra en curso (`Asentamiento.ascenso`), su cuenta atrás.
- **Asediar una plaza** (Doc 5.12.4): la ficha de una plaza de otra Facción ofrece «Atacar» (`atacar` con
  `objetivo: asentamiento`), apagado si estás herido o a más de 15. El aviso dice si cae, aguanta o empieza una
  batalla, mirando la proyección.
- **Mejoras con duración**: `Edificio.mejora`; la pestaña Edificios no ofrece mejorar lo que ya se mejora y la Cola
  lista las mejoras en curso. Las cuentas atrás salen en horas.
- Tipos `EvaluacionAscenso`, `BatallaVisible` (`proyeccion.batallas`, sin interfaz) y `Recinto.siguienteCeldaEn`.

### Cambiado
- Los botones del panel de Selección pasan a la línea siguiente si no caben.

### Backend que lo habilita
- El nivel ya no sube solo; `atacar` asedia plazas (llegar solo acampa); +`unirseABatalla`, +`cancelarBatalla`
  (opt-in `SERVIDORES_BATALLA`): 77 comandos, 76 de jugador.

### Documentación
- `COMANDOS.md` (23 de 76), `API_CONTRACT.md`, `Analisis_Brecha_Backend.md`, `Features_Pendientes.md` §1.4 y §1.5,
  README.

## [0.6.0] — 2026-09-15 · Herido y bandidos con columna · sync con `BronzeAgeFase0@3602f71` (rama `heroe-dominio`)

### Añadido
- **Atacar campamentos de bandidos** (Doc 1.9): clic en un campamento abre su ficha en el panel de Selección
  (poder, distancia a tu columna) y marcha hacia él; «Atacar» manda `atacar` con `objetivo: campamento`. Se apaga
  si estás herido o a más de 15 (`RADIO_ATAQUE`, copia de `LOGISTICA.radioEncuentro`), y al terminar avisa de si
  cayó o aguantó.
- **Herido** (Doc 5.16.4): `heridoHasta` en `HeroeProyectado` y `HeroePublico`. La Ficha del panel Héroe enseña los
  minutos que quedan, y el loadout de un herido deja de marcarse como que defiende.
- `CampamentoBandido.poder`.

### Backend que lo habilita
- La Tregua de columna se sustituye por el Herido del héroe; sale `atacarCampamentoBandidos` (desde una plaza):
  74 comandos, 73 de jugador. Al caer una plaza, quien estaba dentro queda fuera en una columna (el router ya
  lleva a Mapa).

### Documentación
- `COMANDOS.md` (22 de 73, `atacar` cableado para campamentos), `API_CONTRACT.md`, `Analisis_Brecha_Backend.md`,
  `Features_Pendientes.md` §0.2 y §1.4, README.

## [0.5.0] — 2026-09-14 · panel del héroe · sync con `BronzeAgeFase0@52498a2` (rama `heroe-dominio`)

### Añadido
- **Panel Héroe** (`src/ui/panelHeroe.ts`), en el riel del Mapa (🛡) y en la barra del Asentamiento, con tres
  pestañas:
  - **Ficha**: clase, dónde está, nivel, experiencia, Liderazgo, monedas y atributos; con puntos sin gastar,
    reparte (`repartirPuntos`).
  - **Escuadras**: cada una con hombres, nivel, moral, coste de Liderazgo, dónde está y si defiende; guarnición
    ocupada frente al cupo, y `asignarGuarnicion`/`retirarGuarnicion` (el botón se apaga si no cabe).
  - **Loadouts**: lista con su Liderazgo; activar, editar, borrar y crear (`guardarLoadout`, `borrarLoadout`),
    con la suma de Liderazgo en vivo y Guardar apagado si no cabe o no tiene nombre.
- El sondeo de 3 s no repinta el panel si nada cambió, ni mientras hay un loadout a medio editar.
- `aplicarYRefrescar` en `src/main.ts`: lo mismo que `ejecutarYRefrescar` para una petición ya lanzada.

### Documentación
- `COMANDOS.md`: los cinco comandos del héroe cableados (21 de 74). `Features_Pendientes.md` §0.2 queda en lo
  que falta (equipo, perks, héroes ajenos). README, `API_CONTRACT.md`, `Analisis_Brecha_Backend.md`.

## [0.4.0] — 2026-09-14 · escuadras en el héroe · sync con `BronzeAgeFase0@6d43688` (rama `heroe-dominio`)

Fases 2 y 3 del modelo de Héroe en el backend: las escuadras viven en el héroe, y tu héroe viaja completo en la
proyección. Sigue necesitando el backend de esa rama.

### Cambiado
- `Ejercito.escuadrones` → `escuadronIds` (solo ids), y `participantes` pasa a obligatorio: los rombos de una
  columna y "tu columna" se leen solo de `participantes`. Fuera `EscuadronEnCampana` y `Asentamiento.escuadrones`
  (la guarnición son ahora escuadras del héroe marcadas `enGuarnicion`).
- Las iniciales del menú de esquina y la cabecera del panel de Facción usan el nombre del héroe, no el nick. El
  selector de cargos enseña el nombre de cada compañero de Facción (`nombreDeHeroe`).

### Añadido
- `ProyeccionJugador.heroe` (`HeroeProyectado`, con `costeLiderazgo` en cada escuadra y `guarnicionOcupada`),
  `heroesVisibles` (`HeroePublico`), `nombresDeCompaneros` y `EjercitoAvistado.heroeIds`, y los tipos `Escuadron`,
  `Loadout`, `ItemInstancia`, `AtributoHeroe` y `SlotEquipo`.
- Wrappers tipados de `repartirPuntos`, `guardarLoadout`, `borrarLoadout`, `asignarGuarnicion` y
  `retirarGuarnicion` en `apiCliente.ts`, sin pantalla todavía.

### Backend que lo habilita
- Catálogo 70 → 75 (74 de jugador). Guarnición con cupo por residente; una plaza la defienden su guarnición y el
  loadout activo de los residentes que están dentro.

### Documentación
- `docs/Features_Pendientes.md` §0.2: la pantalla del héroe (ficha, atributos, escuadras, loadouts, guarnición,
  equipo y héroes ajenos).
- `docs/COMANDOS.md`, `docs/API_CONTRACT.md`, `docs/Analisis_Brecha_Backend.md`, `docs/Panel_Asentamiento.md` y
  README.

## [0.3.0] — 2026-09-14 · héroe · sync con `BronzeAgeFase0@6281527` (rama `heroe-dominio`)

El backend pasa a jugar con un **Héroe** (fase 1 del modelo: doc 01 §12 y doc 02 §4 de `Docs/Coordinacion/`).
**Necesita el backend de esa rama**: contra `main`, la proyección todavía trae `jugadorId`.

### Cambiado
- `jugadorId` → `heroeId` en `ProyeccionJugador`, en los tipos locales (dueño de escuadrón, `participantes` de
  columna, `jugadoresFundadoresIds` → `heroesFundadoresIds`) y en los `params` que se mandan (`marcharA`,
  `entrarEnAsentamiento`, `salirAlMundo`, `asignarCargoLocal`). Cargos, Rey y columna propia se comparan contra
  `proyeccion.heroeId`.
- `ejecutarAccionMuralla` → `ejecutarYRefrescar`: la usan la muralla y el héroe.

### Añadido
- La respuesta `sinHeroe` de la proyección (`PartidaSinHeroe` en `apiCliente.ts`, `estadoCliente.sinHeroe`) y la
  pantalla **Héroe** en el router, que con `sinHeroe` es la única. `crearHeroe(params: ParamsCrearHeroe)` manda
  el comando y refresca.
- Pantalla **provisional**: solo el nombre; clase `Spear`, género y avatar van fijos (`HEROE_PROVISIONAL`). La
  definitiva está descrita en `docs/Features_Pendientes.md` §0.

### Backend que lo habilita
- `crearHeroe`: el héroe aparece en el mundo con su columna. Sin héroe, la proyección es
  `{ gameId, instante, version, mapaId, sinHeroe: true }` y cualquier comando salvo `crearHeroe` es `403`.
- Catálogo 69 → 70: entran `crearHeroe` y `crearFaccionNpc` (solo admin: una Facción de jugador ya no se cede a
  la IA) y sale `alternarFaccionNpc`.

### Documentación
- `docs/COMANDOS.md`: params `heroeId`, sección Héroe, y los cableados al día (16 de 69, con los 9 que
  trajeron las pantallas nuevas y no se habían marcado).
- `docs/API_CONTRACT.md`, `docs/Analisis_Brecha_Backend.md`, `docs/Panel_Asentamiento.md` y
  `docs/Features_Pendientes.md` §0.

## [0.2.0] — 2026-09-09 · login con cuenta local (nick + contraseña)

Playtest: los jugadores se registran ellos mismos. Antes el login era `dev <nick>` sin contraseña, con
chips `ana / bruno / carla / jefa` como atajo.

### Cambiado
- Pantalla de login: nick + **contraseña** + casilla "No tengo cuenta — crear una" (revela el campo de
  **código de invitación**, si el backend lo exige). Fuera los chips de usuario.
- `apiCliente.ts`: `loginConUsuario(nick)` → `loginConClave(nick, clave)` (manda `Authorization: clave
  <nick>:<contraseña>`); nueva `registrarCuenta(nick, clave, codigo?)` contra `POST /v1/registro`.
- En un 401 la sesión se cierra y la UI vuelve al login — ya no hay re-autenticación en silencio (no
  guardamos la contraseña).
- `style.css`: `.user-chips` / `.chip-btn` (sin uso) → `.form-check`.

### Backend que lo habilita — `BronzeAgeFase0`
- Proveedor de identidad `clave` (nick + contraseña, hash scrypt en `partidas/identidad.json`) y endpoint
  `POST /v1/registro` (`{nick, clave, codigo?}` → 201 / 400 / 403 / 409). Variable `CODIGO_REGISTRO` opcional.
- El proveedor `dev` sigue vivo solo para el cliente de administración (local).

## [0.1.1] — 2026-09-09 · sync con `BronzeAgeFase0@1b52862` (main)

Alineación de contrato con los cambios del backend del 2026-09-08 → 09-09. **No se cablearon comandos nuevos**
— sigue en 6 de 69; esto es contrato, no funcionalidad.

### Backend nuevo, reflejado en los docs
- **+3 comandos (66 → 69):** `guarnecer` (Doc 5.12.4 — un ejército vuelca su tropa en una plaza propia y se
  consume; sus caravanas adjuntas pasan a `'aparcada'`), `moverCargaCaravanaAparcada` y `enviarCaravanaAlOrigen`
  (operar esas caravanas aparcadas, Doc 3.13.7). `adjuntarCaravana` acepta ahora una caravana `'aparcada'`.
- **Niebla Paso 4 (`f20d64e`):** la visión se comparte EN VIVO con aliados / señor / vasallo. Se suma a las
  capas "viéndolo ahora" (`asentamientosAvistados`, `ejercitosAvistados`, `caravanasAvistadas`,
  `campamentosBandidos`, la máscara `visibles` de la niebla), nunca a lo explorado ni a la memoria. **Sin
  campos ni tipos nuevos** — el cliente ya pinta esas capas, solo que ahora traen también lo que ven tus
  aliados. Al romperse la relación, desaparece en la proyección siguiente.

### Añadido
- `Caravana.estado?` en el tipo local (`src/tiposDominio.ts`), con el enum completo incl. `'aparcada'`. El
  tipo ni siquiera modelaba `estado` antes.

### Documentación
- `docs/COMANDOS.md`, `docs/Analisis_Brecha_Backend.md`, `docs/API_CONTRACT.md`: 66 → 69 comandos, medido
  contra `1b52862` (main), niebla Paso 4 anotada en §3.

## [0.1.0] — 2026-09-08 · sync con `BronzeAgeFase0@4fe611b`

Sincronización con los cambios del backend del 2026-09-05 → 09-08 (jugador situado ya estaba, economía del
oro, comando `cambiarResidencia`, revamp de caravanas, ocupación post-conquista). **No se cablearon comandos
nuevos** — el bloque grande (60 de 66 sin interfaz) sigue igual; esto es alineación de contrato, no
funcionalidad.

### Corregido
- **`fundarAsentamiento` ya no manda `posicion`** (backend `76d7e9b`/`4fe611b`, "se funda DONDE SE ESTÁ",
  Doc 1.3). El comando pasó a `{ faccionId }`; el backend deriva la posición de la columna del fundador.
  `confirmarFundacion` (`src/main.ts`) dejó de enviarla. El punto que se elige en el mapa es ahora **solo la
  vista previa de recursos** — el flujo real de fundación necesita `salirAlMundo`, aún sin cablear.
- **Typo `Asentamiento.mantenimiento` → `medidorMantenimiento`** (`src/tiposDominio.ts`). El campo local no
  correspondía a ningún campo del dominio, así que la pestaña "General" mostraba "No disponible" en silencio.
  `pestanaAsentamientos.ts` lee ya el nombre correcto.

### Añadido
- Tipos locales de la **ocupación post-conquista** (backend Doc 5.12.9): `Edificio.danado` y
  `Asentamiento.ocupacionHasta`. La pestaña Asentamientos muestra "· dañado" en los edificios afectados y un
  aviso de ocupación con los minutos restantes en el detalle "General".

### Documentación
- `docs/COMANDOS.md`: 59 → 66 comandos (`cambiarResidencia` + 6 del revamp de caravanas), `fundarAsentamiento`
  sin `posicion`, medido contra `4fe611b`.
- `docs/Analisis_Brecha_Backend.md` y `docs/API_CONTRACT.md`: cifras y fecha de medición al día.

## [0.1] — 2026-09-04

Estado del `git log` antes de este changelog: mapa del mundo (terreno, niebla de guerra, fronteras propias y
ajenas, ejércitos, caravanas, campamentos), vista de asentamiento, panel de interacción con Facción,
Asentamientos, Información y Muralla. 6 de los comandos del backend cableados.
