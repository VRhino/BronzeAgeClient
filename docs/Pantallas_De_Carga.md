# Pantallas de carga

Petición de Víctor (2026-11-02): al pasar de la vista del mundo a las de dentro (plaza, campamento, pueblo) y al revés, y al entrar en la partida,
sale una pantalla de carga con una imagen y un consejo del juego. **Es todo del cliente**: el motor no guarda ni sirve nada de esto.

## Cómo se ve

Maqueta aprobada por Víctor (2026-12-23):

- La **imagen** del consejo, a pantalla completa, con un acercamiento lento (sin él si el sistema pide menos movimiento).
- Abajo, **adónde vas** («Entrando en Pesinunte», «Saliendo al mundo», «Entrando en la atalaya», «Cargando la partida») y el **consejo** en un rollo.
- Al pie, la **barra de carga** es un camino: tu héroe lo recorre hasta un dibujo del sitio al que vas.
- Dura lo que tarde la vista nueva en pintarse (el mundo en 3D baja el relieve y arma el terreno; las de dentro esperan a tener puesto el suyo de alrededor, `asentada` de `ciudad3d/vista.ts`), y **como poco 2,2 s**, para que dé tiempo a
  leer el consejo. Como mucho 30 s, por si una vista no avisa. El héroe avanza solo hacia el 90 % mientras espera y llega al terminar.
- Al **entrar en una batalla**, en el sitio de la imagen van los dos bandos frente a frente (`batalla/entrar.ts`, tercer dato de `abrirCarga`), con el mismo consejo debajo.
- No repite el mismo consejo dos veces seguidas, tampoco al recargar la página.

Código: `src/ui/pantallaCarga.ts`. La abre y la cierra el router de pantallas (`enrutar` en `src/main.ts`) al cambiar entre `mapa`,
`asentamiento`, `campamento`, `pueblo` y `avanzada`, y al entrar desde la lista de partidas, la espera de «cargando» o al nacer. Estilos: `.pantalla-carga` en
`src/estilos/entrada.css`.

## El archivo de consejos

Los consejos y sus imágenes están en **`public/carga/`**:

- `public/carga/consejos.json`: el catálogo.
- `public/carga/img/`: las imágenes (WebP de 1920 × 1080).

El cliente lee `consejos.json` en tiempo de ejecución (`<base>/carga/consejos.json`, sin caché), así que **se cambia sin recompilar**. Si no
llega o no vale, la pantalla sale igual, con la barra y sin consejo.

```jsonc
{
  "version": 1,
  "imagenes": {
    // id de la imagen → su archivo, relativo a carga/ (o una URL completa), y una descripción para lectores de pantalla
    "muralla-puertas": { "archivo": "img/muralla-puertas.webp", "descripcion": "Una muralla de piedra con tres puertas" }
  },
  "consejos": [
    {
      "id": "muralla-puertas",              // único
      "texto": "Cada puerta es una abertura en la muralla…",
      "imagen": "muralla-puertas",          // un id de `imagenes`; sin él, fondo liso
      "vistas": ["asentamiento", "mundo"],  // dónde sale: mundo | asentamiento | campamento | pueblo; vacío o sin él, en todas
      "activo": true                        // false lo aparta sin borrarlo
    }
  ]
}
```

Las vistas son **adónde se entra**: `mundo` al salir de una plaza, un campamento o un pueblo (y al entrar en la partida en el mundo),
`asentamiento` al entrar en una plaza, `campamento` en un campamento de mercenarios y `pueblo` en un pueblo, una aldea o una avanzada. Al entrar en
la partida sale cualquiera.

## Las imágenes de ahora

Una por consejo, con su mismo id: **escenas dibujadas** con las figuras, las tropas y los edificios de la interfaz (2026-12-24). Lo importante va en la
mitad de arriba y en el tercio del centro: abajo están el título, el consejo y la barra, y en un móvil de pie solo se ve el centro.

El programa que las dibuja está en los ficheros del proyecto, `interfaz-cliente/cargas/fuente/`: `node hacer.js <carpeta de la maqueta> <salida> [id…]`
deja cada escena en PNG y, en `<salida>/webp/`, como va aquí. Un consejo nuevo pide su escena en `escenas.js`.

Quedan tres fotos de la vista 3D de la plaza, que son el fondo de las pantallas de entrada (`src/estilos/entrada.css`): `plaza-muralla.jpg`,
`plaza-ciudad.jpg` y `plaza-campamento.jpg`.

## Editarlos desde el cliente de administración

El cliente de administración tendrá una página «Consejos de carga», como la de misiones, para añadir, cambiar, apartar y borrar consejos,
elegir en qué vistas sale cada uno, y subir o cambiar sus imágenes. Lee y escribe este mismo archivo y la carpeta `img/`. Cómo llega a la
carpeta del cliente lo decide el admin; el contrato es solo la forma de arriba.
