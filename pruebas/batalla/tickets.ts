// Los tickets de muestra de la mesa de batalla (`npm run mesa-batalla`): uno por cada contexto del `BattleTicket` del contrato
// (`proto/bronzeage/v1/battle.proto` del motor), con héroes de las clases del juego y escuadras de `TROPAS_RECLUTABLES` (los datos de
// `pruebas/plaza/datos.json`). El héroe que llevas es siempre `yo`; los demás los lleva la IA del servidor de batallas.
// shortcut: todos en campo llano (sin recorte del mundo); con un recorte de muestra del mundo real (como la mesa `campo3d`), el relieve de verdad
import { create, type MessageInitShape } from '@bufbuild/protobuf';
import { BattleTicketSchema, ClaseCaravana, RecorteDelLugarSchema, FaseDeAsalto, LadoId, ModalidadCaravana, SettlementBattleSnapshotSchema, TipoEstructuraOcupable, type BattleTicket, type SettlementBattleSnapshot } from '../../src/contrato/gen/bronzeage/v1/battle_pb';
import { AmbitoEdificio, ClaseCelda, EstadoEdificio, type Asentamiento } from '../../src/contrato/gen/bronzeage/v1/entities_pb';
import plazas from './plazas.json';
import datos from '../plaza/datos.json';
import { trazadoDeMina } from '../../src/batalla/campo/mina';
import type { TicketDelLugar } from '../../src/batalla/campo/generador';

type Init = MessageInitShape<typeof BattleTicketSchema>;
type Bando = NonNullable<Init['atacante']>;
type Contexto = NonNullable<NonNullable<Init['contextoEstrategico']>['tipo']>;

/** El héroe que llevas en la mesa. */
export const YO = 'yo';
/** Las formaciones de cada tropa, con todas las tecnologías. */
const FORMACIONES = new Map(datos.documentos.Heroe_Y_Tropa.TROPAS_RECLUTABLES.map((t) => [t.id, t.formaciones]));
const punto = { x: 50_000n, y: 50_000n };

export const escuadra = (heroeId: string | undefined, n: number | string, tropaId: string, efectivos: number) => {
  const suyas = FORMACIONES.get(tropaId)!;
  return { squadId: `${heroeId ?? 'guarnicion'}-${n}`, heroeId, tropaId, efectivosAutorizados: efectivos, nivel: 1, moral: 100n, formacion: suyas.includes('linea') ? 'linea' : suyas[0]!, formacionesPermitidas: suyas };
};

/** Un héroe con su columna: `tropas` son [tropa, efectivos] de cada escuadra. */
export const heroe = (heroeId: string, nombre: string, clase: string, tropas: [string, number][], extra: { esBot?: boolean; comandanteId?: string } = {}) => ({
  heroeId, esBot: extra.esBot ?? heroeId !== YO, comandanteId: extra.comandanteId,
  heroe: { displayName: nombre, classDefinitionId: clase, nivel: 5 },
  escuadras: tropas.map(([t, e], i) => escuadra(heroeId, i + 1, t, e)),
});

const INICIALES: [string, number][] = [['granjeros', 30], ['lenadores', 30], ['mineros', 30], ['milicia_lanceros', 25], ['honderos', 20]];
const MODELOS: [string, number][] = [['espadachines_bronce', 30], ['hoplitas_ciudadanos', 30], ['espartiatas', 30], ['companeros', 12]];
const TANDAS: Record<string, [string, number][]> = {
  tanda1: ['milicia_lanceros', 'lanceros_mimbre', 'lanceros_pesados', 'espadachines_cobre', 'hacheros_ligeros', 'hacheros_armados', 'guerreros_filisteos', 'shardana', 'hequetai', 'epilektoi', 'hipaspistas', 'falangitas'].map((t) => [t, 20]),
  tanda2: ['granjeros', 'lenadores', 'mineros', 'honderos', 'honderos_rodios', 'escaramuzadores_jabalina', 'peltastas', 'peltastas_ificrates', 'agrianos', 'arqueros', 'arqueros_compuesto', 'arqueros_escitas', 'inmortales'].map((t) => [t, 20]),
  tanda3: ['exploradores_caballo', 'jinetes_asirios', 'jinetes_escitas', 'prodromos', 'caballeria_asiria', 'caballeria_tesalia', 'caballeria_noble_persa', 'carros_guerra'].map((t) => [t, t === 'carros_guerra' ? 6 : 12]),
};
const tu = () => heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['hoplitas_ciudadanos', 30], ['arqueros', 20], ['exploradores_caballo', 10]]);
const rival = () => heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [['espadachines_bronce', 30], ['honderos', 20], ['lanceros_pesados', 20]]);
/** Sin nadie: los bandidos o los rebeldes que pone el servidor. */
const vacio = (): Bando => ({});
/** La guarnición estándar del motor: una escuadra sin héroe de 30 mineros. */
const guarnicion = () => [escuadra(undefined, 1, 'mineros', 30)];
const carros = (prefijo: string, n: number) => Array.from({ length: n }, (_, i) => ({ carroId: `${prefijo}-${i + 1}` }));

export interface Mesa {
  nombre: string;
  contexto: Contexto;
  /** La foto de la plaza (el asedio). */
  mapa?: () => SettlementBattleSnapshot;
  atacante: () => Bando;
  defensor: () => Bando;
}

export const MESAS: Record<string, Mesa> = {
  // el tutorial de combate (Víctor, 2026-12-23): un héroe nuevo, solo, contra los merodeadores (`campo/bandidos.ts`); `&consejos=1` olvida
  // los consejos ya hechos
  'bandidos-1': {
    nombre: 'Bandidos nivel 1: los merodeadores',
    contexto: { case: 'campamentoBandidos', value: { campamentoId: 'campamento-mesa', punto, nivel: 1 } },
    atacante: () => ({ participantes: [{ ...heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['granjeros', 30], ['lenadores', 30]]), heroe: { displayName: 'Tu héroe', classDefinitionId: 'lanza_escudo_redondo', nivel: 1 } }] }),
    defensor: vacio,
  },
  // las tres escenas del nivel 2 (`campo/bandidos.ts`): la escena sale de la id del campamento
  ...Object.fromEntries(([['emboscada', 'bandidos-2', 'la emboscada del bosque'], ['paso', 'bandidos-1', 'el paso estrecho'], ['carros', 'bandidos-3', 'los carros que huyen']] as const).map(([k, campamentoId, nombre]) => [`bandidos-2-${k}`, {
    nombre: `Bandidos nivel 2: ${nombre}`,
    contexto: { case: 'campamentoBandidos', value: { campamentoId, punto, nivel: 2 } },
    atacante: () => MESAS['bandidos-1']!.atacante(),
    defensor: vacio,
  } satisfies Mesa])),
  // las dos del nivel 3, con un héroe de nivel 5
  ...Object.fromEntries(([['guarida', 'bandidos-2', 'la guarida'], ['rescate', 'bandidos-1', 'el rescate']] as const).map(([k, campamentoId, nombre]) => [`bandidos-3-${k}`, {
    nombre: `Bandidos nivel 3: ${nombre}`,
    contexto: { case: 'campamentoBandidos', value: { campamentoId, punto, nivel: 3 } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['milicia_lanceros', 25], ['milicia_lanceros', 25], ['honderos', 20]])] }),
    defensor: vacio,
  } satisfies Mesa])),
  // las dos del nivel 4, con un héroe de nivel 12
  ...Object.fromEntries(([['caudillo', 'bandidos-2', 'el caudillo te busca'], ['campamento', 'bandidos-1', 'el campamento del caudillo']] as const).map(([k, campamentoId, nombre]) => [`bandidos-4-${k}`, {
    nombre: `Bandidos nivel 4: ${nombre}`,
    contexto: { case: 'campamentoBandidos', value: { campamentoId, punto, nivel: 4 } },
    atacante: () => ({ participantes: [{ ...heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['lanceros_mimbre', 25], ['lanceros_mimbre', 25], ['arqueros', 20]]), heroe: { displayName: 'Tu héroe', classDefinitionId: 'lanza_escudo_redondo', nivel: 12 } }] }),
    defensor: vacio,
  } satisfies Mesa])),
  // las dos del nivel 5, para dos héroes de nivel 12: el tuyo y otro que te deja mandar sus escuadras
  ...Object.fromEntries(([['fortaleza', 'bandidos-2', 'la fortaleza'], ['hogueras', 'bandidos-1', 'las tres hogueras']] as const).map(([k, campamentoId, nombre]) => [`bandidos-5-${k}`, {
    nombre: `Bandidos nivel 5: ${nombre}`,
    contexto: { case: 'campamentoBandidos', value: { campamentoId, punto, nivel: 5 } },
    atacante: () => ({ participantes: [MESAS['bandidos-4-caudillo']!.atacante().participantes![0]!, { ...heroe('aliado', 'Héroe aliado', 'lanza_escudo_redondo', [['lanceros_mimbre', 25], ['lanceros_mimbre', 25], ['arqueros', 20]], { comandanteId: YO }), heroe: { displayName: 'Héroe aliado', classDefinitionId: 'lanza_escudo_redondo', nivel: 12 } }] }),
    defensor: vacio,
  } satisfies Mesa])),
  'campo-abierto': {
    nombre: 'Campo abierto',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [tu(), heroe('mercenario', 'Mercenario', 'hacha_dos_manos', [['hacheros_armados', 20]], { comandanteId: YO })] }),
    defensor: () => ({ participantes: [rival()] }),
  },
  // las cinco tropas iniciales con sus figuras y sus formaciones propias (batalla/formasDeTropa.ts), en los dos bandos
  'tropas-iniciales': {
    nombre: 'Tropas iniciales (figuras y formaciones)',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', INICIALES)] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', INICIALES)] }),
  },
  // la figura nueva junto a la milicia y al muñeco de siempre (los exploradores a caballo, con caballo pero sin señas propias), para compararlas (Víctor,
  // 2026-12-20: las tropas sin figura propia, una a una)
  figuras: {
    nombre: 'Figuras de tropa (la nueva junto a la milicia y al muñeco)',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['milicia_lanceros', 20], ['companeros', 10], ['caballeria_noble_persa', 10], ['caballeria_tesalia', 10]])] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [['hacheros_armados', 20]])] }),
  },
  // muchas escuadras a la vez (15 por bando), para ver lo que cuesta mandarlas todas
  muchas: {
    nombre: 'Muchas tropas (15 por bando)',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [...INICIALES, ...INICIALES, ...INICIALES])] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [...INICIALES, ...INICIALES, ...INICIALES])] }),
  },
  // las figuras nuevas, con el aspecto de los dibujos de la interfaz (Víctor, 2026-12-23): las cuatro de muestra en los dos bandos
  modelos: {
    nombre: 'Figuras nuevas (las cuatro de muestra)',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', MODELOS)] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', MODELOS)] }),
  },
  // las de cada tanda de figuras nuevas (Víctor, 2026-12-23), en los dos bandos
  ...Object.fromEntries(Object.entries(TANDAS).map(([k, tropas]) => [`modelos-${k}`, {
    nombre: `Figuras nuevas (${k})`,
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', tropas)] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', tropas)] }),
  }])),
  // y 15 escuadras por bando de las cuatro, para medir lo que cuestan
  'modelos-muchas': {
    nombre: 'Figuras nuevas (15 escuadras por bando)',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [...MODELOS, ...MODELOS, ...MODELOS, ...MODELOS].slice(0, 15))] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [...MODELOS, ...MODELOS, ...MODELOS, ...MODELOS].slice(0, 15))] }),
  },
  // las de lanza, que se afianzan solas paradas en línea, contra la caballería que carga
  brace: {
    nombre: 'Lanzas contra caballería (afianzarse)',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['falangitas', 30], ['milicia_lanceros', 25], ['lanceros_pesados', 20]])] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [['caballeria_tesalia', 20], ['jinetes_asirios', 20], ['exploradores_caballo', 10]])] }),
  },
  // la carga de la caballería (Víctor, 2026-12-20): todas las caballerías y los carros contra infantería sin lanzas (que no le paran la
  // carga), y granjeros, flojos, para ver la carga contra la que huye; sin arqueros hasta revisar su ritmo de tiro (Víctor, 2026-12-20)
  carga: {
    nombre: 'Carga de caballería',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [
      ['carros_guerra', 6], ['exploradores_caballo', 12], ['jinetes_asirios', 12], ['jinetes_escitas', 12], ['prodromos', 12],
      ['caballeria_asiria', 12], ['caballeria_tesalia', 12], ['caballeria_noble_persa', 12], ['companeros', 12],
    ])] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [['espadachines_bronce', 30], ['hacheros_ligeros', 30], ['granjeros', 30]])] }),
  },
  // el ritmo de tiro y los escudos (Víctor, 2026-12-20): arqueros, honderos y arqueros con arco compuesto contra granjeros (sin escudo),
  // hacheros (rodela), shardana (redondo), hequetai (en ocho) y lanceros pesados (de torre)
  tiro: {
    nombre: 'Ritmo de tiro (arqueros y honderos)',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['arqueros', 20], ['honderos', 20], ['arqueros_compuesto', 20]])] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [['hacheros_ligeros', 30], ['granjeros', 30], ['shardana', 20], ['lanceros_pesados', 20], ['hequetai', 20]])] }),
  },
  // la falange por separado (Víctor, 2026-12-20): los falangitas, con unos hoplitas al lado para comparar, contra granjeros, para ver la
  // sarisa tendida y alzada formados, y avanzando y luchando; y una caballería rival que carga, para ver el erizo del cuadro contra ella
  falange: {
    nombre: 'Falange (falangitas y hoplitas contra granjeros y caballería)',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['falangitas', 40], ['hoplitas_ciudadanos', 30]])] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [['granjeros', 30], ['caballeria_tesalia', 12]])] }),
  },
  // el muro de escudos (Víctor, 2026-12-21): las de escudo grande que lo forman y unos hacheros ligeros (rodela) que no; enfrente, arqueros que
  // les tiran y una caballería que les carga
  // el reposo por tier (Víctor, 2026-12-21): una tropa de cada tier, del 1 al 5, una junto a otra
  reposo: {
    nombre: 'Reposo por tier (1 a 5)',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    // ya en reposo, para que se desplieguen sin pisarse
    atacante: () => {
      const h = heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['granjeros', 30], ['hacheros_ligeros', 30], ['espadachines_cobre', 30], ['hoplitas_ciudadanos', 30], ['espartiatas', 30]]);
      return { participantes: [{ ...h, escuadras: h.escuadras.map((e) => ({ ...e, formacion: 'reposo' })) }] };
    },
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [['granjeros', 10]])] }),
  },
  muro: {
    nombre: 'Muro de escudos (contra arqueros y caballería)',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['lanceros_pesados', 16], ['hoplitas_ciudadanos', 16], ['epilektoi', 16], ['espartiatas', 16], ['hipaspistas', 16], ['hequetai', 16], ['espadachines_bronce', 16], ['shardana', 16], ['guerreros_filisteos', 16], ['lanceros_mimbre', 16], ['inmortales', 16], ['hacheros_ligeros', 16]])] }),
    // y, para el empuje (¡Empujad!, Víctor, 2026-12-21), infantería de cuerpo a cuerpo que se les pegue
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [['arqueros', 30], ['caballeria_tesalia', 12], ['espadachines_bronce', 30], ['hacheros_ligeros', 30]])] }),
  },
  // las jabalinas (Víctor, 2026-12-20): todas como habilidad (L), atraviesan el escudo, lo rompen y quitan moral; contra rivales de varios tiers
  // (granjeros T1, milicia y hacheros ligeros T2, lanceros de mimbre y espadachines T3) y los hoplitas (T4, escudo grande) de referencia
  jabalinas: {
    nombre: 'Jabalinas contra escudos',
    contexto: { case: 'campoAbierto', value: { punto, solitarios: false } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', [['peltastas', 20], ['escaramuzadores_jabalina', 20], ['agrianos', 20]])] }),
    defensor: () => ({ participantes: [heroe('rival', 'Héroe rival', 'espada_escudo_mediano', [['granjeros', 30], ['milicia_lanceros', 20], ['hacheros_ligeros', 20], ['lanceros_mimbre', 20], ['espadachines_bronce', 20], ['hoplitas_ciudadanos', 30]])] }),
  },
  caravana: {
    nombre: 'Caravana (carros de los dos bandos)',
    contexto: { case: 'caravana', value: { caravanaId: 'caravana-d', punto, modalidad: ModalidadCaravana.MODALIDAD_DISPUTA, caravanas: [
      { caravanaId: 'caravana-a', lado: LadoId.ATACANTE, clase: ClaseCaravana.COMERCIAL, carros: carros('carro-a', 2) },
      { caravanaId: 'caravana-d', lado: LadoId.DEFENSOR, clase: ClaseCaravana.COMERCIAL, carros: carros('carro-d', 3) },
    ] } },
    atacante: () => ({ participantes: [tu()] }), defensor: () => ({ participantes: [rival()] }),
  },
  // dos jugadores del mismo bando (el otro, en otra pestaña con `?como=aliado`): los carros se mandan por turnos
  'caravana-dos': {
    nombre: 'Caravana con un aliado (abre otra pestaña con ?como=aliado)',
    contexto: { case: 'caravana', value: { caravanaId: 'caravana-d', punto, modalidad: ModalidadCaravana.MODALIDAD_DISPUTA, caravanas: [
      { caravanaId: 'caravana-a', lado: LadoId.ATACANTE, clase: ClaseCaravana.COMERCIAL, carros: carros('carro-a', 3) },
      { caravanaId: 'caravana-d', lado: LadoId.DEFENSOR, clase: ClaseCaravana.COMERCIAL, carros: carros('carro-d', 3) },
    ] } },
    atacante: () => ({ participantes: [tu(), heroe('aliado', 'Aliado', 'hacha_dos_manos', [['espadachines_bronce', 30], ['hacheros_armados', 20]], { esBot: false })] }),
    defensor: () => ({ participantes: [rival()] }),
  },
  mercenarios: {
    nombre: 'Saqueo de pueblo con mercenarios y un aliado (muchas cartas)',
    contexto: { case: 'saqueoPueblo', value: { puebloId: 'pueblo-mesa', punto, pueblo: { tipo: TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR, nivel: 2, recurso: 'cobre' } } },
    atacante: () => ({ participantes: [heroe(YO, 'Tu héroe', 'lanza_escudo_redondo', INICIALES), ...[['Zakar', 'hacha_dos_manos'], ['Ibal', 'dagas'], ['Hazi', 'arco_lanza']].map(([n, c]) => heroe(n!.toLowerCase(), n!, c!, [['shardana', 20], ['hacheros_armados', 20], ['escaramuzadores_jabalina', 20]], { comandanteId: YO })), heroe('aqhat', 'Aqhat', 'espada_escudo_mediano', [['lanceros_mimbre', 25], ['jinetes_asirios', 15]])] }),
    defensor: () => ({ participantes: [rival(), heroe('rival-2', 'Muwatalli', 'hacha_dos_manos', [['hacheros_ligeros', 30], ['arqueros_compuesto', 20], ['carros_guerra', 6]])], escuadrasSinHeroe: guarnicion() }),
  },
  asedio: {
    nombre: 'Asedio de una plaza (con &plaza=1..5 y &brechas=0..3)',
    contexto: { case: 'asedio', value: { asentamientoId: 'plaza-mesa', cercoId: 'cerco-mesa', fase: FaseDeAsalto.UNICA, conMuralla: true, puertaAbierta: false, armas: { escalas: 4, arietes: 1, torres: 1 } } },
    mapa: () => fotoDePlaza(3),
    atacante: () => ({ capacidadMaxima: 15, participantes: [tu()] }),
    defensor: () => ({ capacidadMaxima: 15, participantes: [rival()], escuadrasSinHeroe: [escuadra(undefined, 1, 'milicia_lanceros', 40)] }),
  },
  'saqueo-pueblo': {
    nombre: 'Saqueo de pueblo',
    contexto: { case: 'saqueoPueblo', value: { puebloId: 'pueblo-mesa', punto, pueblo: { tipo: TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR, nivel: 2, recurso: 'cobre' } } },
    atacante: () => ({ participantes: [tu()] }), defensor: () => ({ escuadrasSinHeroe: guarnicion() }),
  },
  atalaya: {
    nombre: 'Asalto a una atalaya (plano v1)',
    contexto: { case: 'avanzada', value: { avanzadaId: 'avanzada-mesa', etapa: 1, punto } },
    atacante: () => ({ participantes: [tu()] }), defensor: () => ({ participantes: [rival()] }),
  },
  fuerte: {
    nombre: 'Asalto a un fuerte (plano v2)',
    contexto: { case: 'avanzada', value: { avanzadaId: 'fuerte-mesa', etapa: 2, punto } },
    atacante: () => ({ participantes: [tu()] }), defensor: () => ({ participantes: [rival()] }),
  },
  ciudadela: {
    nombre: 'Asalto a una ciudadela (plano v2)',
    contexto: { case: 'avanzada', value: { avanzadaId: 'ciudadela-mesa', etapa: 3, punto } },
    atacante: () => ({ participantes: [tu()] }), defensor: () => ({ participantes: [rival()] }),
  },
  'saqueo-caravana': {
    nombre: 'Saqueo de caravana (bandidos)',
    contexto: { case: 'saqueoCaravana', value: { campamentoId: 'campamento-mesa', nivel: 2, punto, modalidad: ModalidadCaravana.MODALIDAD_DISPUTA, caravanas: [
      { caravanaId: 'caravana-d', lado: LadoId.DEFENSOR, clase: ClaseCaravana.COMERCIAL, carros: carros('carro-d', 3) },
    ] } },
    atacante: vacio, defensor: () => ({ participantes: [tu()] }),
  },
  'intento-ocupacion': {
    nombre: 'Intento de ocupación (atacan los rebeldes)',
    contexto: { case: 'intentoOcupacion', value: { puebloId: 'pueblo-mesa', tipo: TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR, nivel: 2, nivelPlaza: 2, gravedad: 2, punto, pueblo: { tipo: TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR, nivel: 2, recurso: 'cobre' } } },
    atacante: vacio, defensor: () => ({ participantes: [tu()], escuadrasSinHeroe: guarnicion() }),
  },
  'contra-rebeldes': {
    nombre: 'Recuperación (defienden los rebeldes)',
    contexto: { case: 'contraRebeldes', value: { puebloId: 'pueblo-mesa', tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel: 2, nivelPlaza: 2, gravedad: 2, punto, recuperacion: true, pueblo: { tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel: 2, recurso: 'trigo', cultivo: 'trigo' } } },
    atacante: () => ({ participantes: [tu()] }), defensor: vacio,
  },
  levantamiento: {
    nombre: 'Levantamiento (atacan los rebeldes)',
    contexto: { case: 'levantamiento', value: { asentamientoId: 'plaza-mesa', nivelPlaza: 2, gravedad: 3, campamentos: [1, 2], punto } },
    atacante: vacio, defensor: () => ({ participantes: [tu()] }),
  },
  retoma: {
    nombre: 'Retoma (defienden los rebeldes)',
    contexto: { case: 'retoma', value: { asentamientoId: 'plaza-mesa', nivelPlaza: 2, punto } },
    atacante: () => ({ participantes: [tu()] }), defensor: vacio,
  },
};

/** El ticket de la mesa `tipo`, con su `battleId`: 30 minutos, como las de verdad. */
export function ticketDe(tipo: string, battleId = 'mesa'): BattleTicket {
  const m = MESAS[tipo];
  if (!m) throw new Error(`no hay mesa «${tipo}»: ${Object.keys(MESAS).join(', ')}`);
  return create(BattleTicketSchema, {
    battleId, ticketRevision: 1, atacante: m.atacante(), defensor: m.defensor(),
    contextoEstrategico: { tipo: m.contexto }, reglas: { duracionMaximaSegundos: 1800 }, ...(m.mapa && { mapa: { case: 'mapaAsentamiento' as const, value: m.mapa() } }),
  });
}

const CLASE: Record<string, ClaseCelda> = { m: ClaseCelda.CELDA_MURO, p: ClaseCelda.CELDA_PUERTA, t: ClaseCelda.CELDA_TORRE };
/** La foto de la plaza de muestra de nivel `nivel` (1 a 5, `plazas.json`: ciudades de las pruebas del crate `trazado` del motor, con su
 * recinto: ninguno, empalizada, piedra, adarve y adarve), con `brechas` brechas de 4 celdas repartidas por el anillo, en celdas seguidas que
 * se tocan y sin puertas; un edificio de cada once, dañado. */
export function fotoDePlaza(nivel: number, brechas = 0): SettlementBattleSnapshot {
  const p = plazas[String(Math.min(5, Math.max(1, nivel))) as keyof typeof plazas] as { nivelRecinto: number; edificios: [string, number, number, number, number][]; muro: [number, number, string][] };
  const celdas = p.muro.map(([col, fila, c]) => ({ col, fila, clase: CLASE[c]! })), n = celdas.length;
  const sirve = (d: number) => [0, 1, 2, 3].every((i) => celdas[(d + i) % n]!.clase !== ClaseCelda.CELDA_PUERTA && d + i < n)
    && [0, 1, 2].every((i) => Math.max(Math.abs(celdas[d + i]!.col - celdas[d + i + 1]!.col), Math.abs(celdas[d + i]!.fila - celdas[d + i + 1]!.fila)) === 1);
  const tramos: { desde: number; celdas: number }[] = [];
  for (let i = 0; i < brechas && n; i++) {
    let d = Math.floor(((i + 0.5) * n) / brechas);
    while (d < n - 4 && !sirve(d)) d++;
    if (sirve(d)) tramos.push({ desde: d, celdas: 4 });
  }
  const mil = (v: number) => BigInt(Math.round(v * 1000));
  return create(SettlementBattleSnapshotSchema, {
    settlementId: 'plaza-mesa', layoutVersion: 1, unidadesPorCelda: 3,
    edificios: p.edificios.map(([tipo, u, v, ancho, alto], i) => ({ edificioId: `edificio-${i}`, tipo, posicion: { x: mil(u), y: mil(v) }, ancho, alto, nivelInterno: 1, estado: EstadoEdificio.EDIFICIO_ACTIVO, danado: i % 11 === 5 })),
    recintos: p.nivelRecinto ? [{ recintoId: 'recinto-mesa', nivel: p.nivelRecinto, celdas, brechas: tramos }] : [],
  });
}

/** La foto de la plaza `a` (la proyección de su interior, `pb.Asentamiento`) como la hace el motor (`mapa_de_plaza`, contrato 0.84.0): sus
 * edificios en celdas, lo levantado de cada recinto, lo que falta por levantar, su trazado, su nivel, su época y su ascenso (`avance`, en
 * milésimas, el que le dé el motor al abrir). Sin brechas ni recorte. */
export function fotoDeAsentamiento(a: Asentamiento, avance = 0): SettlementBattleSnapshot {
  const T = a.trazado?.unidadesPorCelda || 3;
  return create(SettlementBattleSnapshotSchema, {
    settlementId: a.id, layoutVersion: a.trazado?.layoutVersion ?? 1, unidadesPorCelda: T,
    edificios: a.edificios.filter((e) => e.ancho && e.alto && e.ambito !== AmbitoEdificio.MAPA).map((e) => ({
      edificioId: e.id, tipo: e.tipo, posicion: e.posicion, ancho: e.ancho / T, alto: e.alto / T, nivelInterno: e.nivelInterno, estado: e.estado, danado: e.danado,
      receta: e.receta, buey: e.buey, mejorando: !!e.mejora, frente: e.frente,
    })),
    recintos: a.recintos.filter((r) => r.avance > 0).map((r) => ({ recintoId: r.id, nivel: r.nivel, celdas: r.celdas.slice(0, r.avance) })),
    trazado: a.trazado, nivel: a.nivel, estiloEpoca: a.estiloEpoca, porLevantar: a.recintos.flatMap((r) => r.celdas.slice(r.avance)),
    ...(a.ascenso && { ascenso: { nivelObjetivo: a.ascenso.nivelObjetivo, avance } }),
  });
}

/** El recorte del JSON de la mesa (`crearTicket`) como lo manda el motor en el protobuf del ticket (`RecorteDelLugar`, en milésimas). */
export function recorteDelLugar(t: TicketDelLugar): NonNullable<SettlementBattleSnapshot['recorte']> {
  const r = t.recorte, a = r.alturas, mil = (v: number) => BigInt(Math.round(v * 1000)), punto = (q: { x: number; y: number }) => ({ x: mil(q.x), y: mil(q.y) });
  const alturas = new Uint8Array(a.valores.length * 2);
  a.valores.forEach((v, k) => alturas.set([v & 0xff, v >> 8], 2 * k));
  const agua = new Uint8Array(Math.ceil(r.agua.length / 4));
  [...r.agua].forEach((c, k) => (agua[k >> 2]! |= Number(c) << (2 * (k & 3))));
  const rejilla = (g: TicketDelLugar['recorte']['bosque']) => ({ origen: punto(g.origen), paso: Math.round(g.paso * 1000), columnas: g.columnas, filas: g.filas, valores: Uint8Array.from(g.valores) });
  return create(RecorteDelLugarSchema, {
    lado: Math.round(r.lado_recorte * 1000),
    relieve: { origen: punto(a.origen), paso: Math.round(a.paso * 1000), columnas: a.columnas, filas: a.filas, alturas, agua },
    bosque: rejilla(r.bosque),
    fertilidad: rejilla(r.fertilidad),
    rios: r.rios.map((rio) => ({ puntos: rio.puntos.map(punto), vados: rio.vados.map(punto), navegable: rio.navegable, anchos: (rio.anchos ?? []).map((v) => Math.round(v * 1000)) })),
    procedenciaAtacante: { punto: punto(r.procedencia_atacante.punto), quieto: r.procedencia_atacante.quieto },
    procedenciaDefensor: { punto: punto(r.procedencia_defensor.punto), quieto: r.procedencia_defensor.quieto },
  });
}

/** Una id de pueblo de la mesa que saca el trazado de mina `t` (`trazadoDeMina`): para ver la A o la B2 a voluntad. */
export function idConTrazado(t: 'a' | 'b'): string {
  for (let n = 0; ; n++) if (trazadoDeMina(`pueblo-mesa-${n}`) === t) return `pueblo-mesa-${n}`;
}
