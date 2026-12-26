// Ciudades de la evaluación del trazado (24-12), sacadas del crate `trazado` del motor (contrato 0.89.0): para verlas en la mesa y en el banco de la visita.
/** El fichero de `pruebas/ciudad3d/ciudades/` de una de ellas. */
export const ficheroDe = (ciudad: string): string => (ciudad.startsWith('relieve-') ? ciudad : `nueva-${ciudad}`);
export const CIUDADES_NUEVAS: Record<string, { titulo: string; mundo: [number, number]; lado: 1000 | 1200 | 1300 }> = {
  'rio-3': { titulo: 'Ciudad de río, nivel 3 (río de 93 m)', mundo: [2334,1558], lado: 1000 },
  'rio-5': { titulo: 'Ciudad de río, nivel 5 (río de 93 m)', mundo: [2334,1558], lado: 1300 },
  'rio-estrecho': { titulo: 'Ciudad de río, nivel 5, Gremial (río de 30 m)', mundo: [2022,598], lado: 1300 },
  'rio-meandro': { titulo: 'Ciudad en un meandro, nivel 5, Plazas mayores (río de 94 m)', mundo: [162,1810], lado: 1300 },
  'rio-ancho': { titulo: 'Ciudad en una orilla, nivel 5, Compacta (río de 270 m, sin puente)', mundo: [1450,1482], lado: 1300 },
  'costa': { titulo: 'Ciudad costera, nivel 5, Compacta', mundo: [1202,1262], lado: 1300 },
  'costa-cerca': { titulo: 'Ciudad costera, nivel 5, Gremial (el mar a 136 m del centro)', mundo: [838,1170], lado: 1300 },
  'seco-redonda': { titulo: 'Ciudad en seco, nivel 5, Compacta', mundo: [300,200], lado: 1300 },
  'seco-larga': { titulo: 'Ciudad en seco, nivel 5, Caminera', mundo: [300,200], lado: 1300 },
  // la prueba de la ciudad adaptada al relieve (26-12): seis sitios con cuesta, con el trazado de hoy y con el nuevo; `&suelo=hoy` pone además el
  // terreno aplanado de main
  'relieve-14-hoy': { titulo: 'Ciudad en un valle entre lomas, trazado de hoy', mundo: [1048.75,1834.25], lado: 1300 },
  'relieve-14-llano': { titulo: 'Ciudad en un valle entre lomas, anclas en lo llano (paso 2)', mundo: [1048.75,1834.25], lado: 1300 },
  'relieve-14-ladera': { titulo: 'Ciudad en un valle entre lomas, anclas en lo llano y calles por la ladera (pasos 2 y 3)', mundo: [1048.75,1834.25], lado: 1300 },
  'relieve-41-hoy': { titulo: 'Ciudad en una loma, trazado de hoy', mundo: [1947,1477.75], lado: 1300 },
  'relieve-41-llano': { titulo: 'Ciudad en una loma, anclas en lo llano (paso 2)', mundo: [1947,1477.75], lado: 1300 },
  'relieve-41-ladera': { titulo: 'Ciudad en una loma, anclas en lo llano y calles por la ladera (pasos 2 y 3)', mundo: [1947,1477.75], lado: 1300 },
  'relieve-46-hoy': { titulo: 'Ciudad en una loma con cresta, trazado de hoy', mundo: [2614.75,1441], lado: 1300 },
  'relieve-46-llano': { titulo: 'Ciudad en una loma con cresta, anclas en lo llano (paso 2)', mundo: [2614.75,1441], lado: 1300 },
  'relieve-46-ladera': { titulo: 'Ciudad en una loma con cresta, anclas en lo llano y calles por la ladera (pasos 2 y 3)', mundo: [2614.75,1441], lado: 1300 },
  'relieve-77-hoy': { titulo: 'Ciudad en una ladera, trazado de hoy', mundo: [1735.5,1696.5], lado: 1300 },
  'relieve-77-llano': { titulo: 'Ciudad en una ladera, anclas en lo llano (paso 2)', mundo: [1735.5,1696.5], lado: 1300 },
  'relieve-77-ladera': { titulo: 'Ciudad en una ladera, anclas en lo llano y calles por la ladera (pasos 2 y 3)', mundo: [1735.5,1696.5], lado: 1300 },
  'relieve-79-hoy': { titulo: 'Ciudad en cuesta fuerte, trazado de hoy', mundo: [1813.75,619.75], lado: 1300 },
  'relieve-79-llano': { titulo: 'Ciudad en cuesta fuerte, anclas en lo llano (paso 2)', mundo: [1813.75,619.75], lado: 1300 },
  'relieve-79-ladera': { titulo: 'Ciudad en cuesta fuerte, anclas en lo llano y calles por la ladera (pasos 2 y 3)', mundo: [1813.75,619.75], lado: 1300 },
  'relieve-93-hoy': { titulo: 'Ciudad en cuesta fuerte, junto a la montaña, trazado de hoy', mundo: [1447.5,67.25], lado: 1300 },
  'relieve-93-llano': { titulo: 'Ciudad en cuesta fuerte, junto a la montaña, anclas en lo llano (paso 2)', mundo: [1447.5,67.25], lado: 1300 },
  'relieve-93-ladera': { titulo: 'Ciudad en cuesta fuerte, junto a la montaña, anclas en lo llano y calles por la ladera (pasos 2 y 3)', mundo: [1447.5,67.25], lado: 1300 },
};
