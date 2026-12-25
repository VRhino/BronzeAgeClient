// Ciudades de la evaluación del trazado (24-12), sacadas del crate `trazado` del motor (contrato 0.89.0): para verlas en la mesa y en el banco de la visita.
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
};
