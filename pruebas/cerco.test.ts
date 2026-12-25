// El cerco en el cliente: el orden del turno, cuándo toca asaltar, la siguiente brecha, las fechas dichas en la hora de Madrid, la comida, quién manda, dónde se dibuja el campamento y qué se cuenta de cada hecho.
import { describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { CercoDeMapa, EventoDominio } from '../src/tiposDominio';

const HORA = 3_600_000, DIA = 24 * HORA;
/** Miércoles 23 de diciembre de 2026 a mediodía, en Madrid. */
const AHORA = Date.parse('2026-12-23T11:00:00Z');
vi.useFakeTimers({ now: AHORA });
vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });

const { cercable, colaDe, cuandoToca, enOrden, fechaDe, impideArmar, mandaEn, minutosDeComida, primerAsalto, proximoAsalto, requisitosDeCerco, salenLasArmas, siguienteBrecha, sirvenLasArmas, textoDeArmas, topeDelAlmacen } = await import('../src/ui/cercoReglas');
const { avisoDeCerco, MOTIVO } = await import('../src/ui/cercoAvisos');
const { htmlArmas, htmlAsalto, htmlPlantar } = await import('../src/ui/cerco');
const { sitioDeCerco, RADIO_CERCO } = await import('../src/mundo/cercos');
const { radioDePlaza } = await import('../src/mundo/tamanos');

const R = {
  cierreDeTurnoMinutos: 1440, avisoMinimoMinutos: 2880, descansoMinutos: 2880, duracionConMurallaMinutos: 40, brechasAbiertas: 3, brechaCadaMinutos: 1440,
  horaMinima: 21, costePorNivel: { madera: 750, oro: 300 }, prestigioMinimo: 50, esperaPorDia: 0.25, nivelTrasArrasar: [0, 1, 2, 2, 3], descansoArrasadaMinutos: 10080, plazoReconquistaMinutos: 10080, fraccionCosteReconquista: 0.5,
  almacenInicial: 1500, almacenAmpliaciones: [{ tope: 3000 }, { tope: 4500 }, { tope: 6000 }],
  convocatoriaMinutos: 10, armas: { escalas: { madera: 100, minutos: 15, tecnologia: 'carpinteria_militar' }, ariete: { madera: 400, minutos: 60, tecnologia: 'carpinteria_militar', tope: 2 }, torre: { madera: 1200, minutos: 240, tecnologia: 'trabajos_asedio', tope: 4 } },
} as unknown as import('../src/ui/cercoReglas').ReglasCerco;
const cerco = (id: string, x: Partial<CercoDeMapa> = {}): CercoDeMapa => ({
  id, asentamientoId: 'a-1', atacanteId: `f-${id}`, defensoraId: 'f-9', liderId: `h-${id}`, posicion: { x: 0, y: 0 }, plantadoEn: AHORA - DIA, hora: 21, primeraHora: AHORA + 33 * HORA, peso: 10, pesoDeTurno: 10, lazoRoto: false, reconquista: false, clasificacion: [], clasificacionDefensora: [], faltanEnElCampamento: {}, faltanEnLaCiudad: {}, ...x,
});
const NINGUNA = { escalas: 0, ariete: 0, torre: 0 };
const proy = (x: object = {}): ProyeccionJugador => ({
  heroeId: 'h-1', faccionId: 'f-1', instante: AHORA, heroe: { ubicacion: { tipo: 'columna', ejercitoId: 'e-1' } }, facciones: [{ id: 'f-1', nombre: 'Ugarit', reyId: 'h-rey' }, { id: 'f-9', nombre: 'Hatti', reyId: 'h-9' }], relaciones: [],
  asentamientos: [], asentamientosAvistados: [{ id: 'a-1', nombre: 'Hattusa', faccionId: 'f-9', nivel: 4, posicion: { x: 0, y: 0 }, tieneMuralla: true }], asentamientosConocidos: [], ejercitos: [], heroesVisibles: [], batallas: [], cercos: [], ...x,
} as unknown as ProyeccionJugador);

describe('el turno', () => {
  test('va primero quien ya tiene hora, luego quien perdió la ciudad, el que más pesa y, a igual peso, el que plantó antes; el del lazo roto, el último', () => {
    const lista = [cerco('roto', { pesoDeTurno: 99, lazoRoto: true }), cerco('tarde', { pesoDeTurno: 20, plantadoEn: AHORA }), cerco('pronto', { pesoDeTurno: 20 }), cerco('cita', { pesoDeTurno: 1, cita: { en: AHORA + HORA, fase: 1, fases: 1 } }), cerco('suya', { pesoDeTurno: 1, lazoRoto: true, reconquista: true })];
    expect(enOrden(lista).map((c) => c.id)).toEqual(['cita', 'suya', 'pronto', 'tarde', 'roto']);
  });

  test('compiten todos los cercos de la misma Facción defensora, sea cual sea la ciudad', () => {
    const mio = cerco('1'), p = proy({ cercos: [mio, cerco('2', { asentamientoId: 'a-2', pesoDeTurno: 50 }), cerco('3', { defensoraId: 'f-8' })] });
    expect(colaDe(p, mio).map((c) => c.id)).toEqual(['2', '1']);
  });

  test('sin hora aún, el primer día cuyo turno sigue abierto', () => {
    expect(proximoAsalto(cerco('1'), {}, R, AHORA)).toBe(AHORA + 33 * HORA);
    // el turno se cierra un día antes: a las 21:01 de hoy, el de mañana ya no se puede ganar
    expect(proximoAsalto(cerco('1'), {}, R, AHORA + 10 * HORA)).toBe(AHORA + 57 * HORA);
  });

  test('el descanso de la ciudad frena a quien pesa lo mismo o menos, pero no a quien la perdió', () => {
    const descanso = { hasta: AHORA + 2 * DIA, peso: 10 };
    expect(proximoAsalto(cerco('1'), { descanso }, R, AHORA)).toBe(AHORA + 57 * HORA);
    expect(proximoAsalto(cerco('1', { peso: 11 }), { descanso }, R, AHORA)).toBe(AHORA + 33 * HORA);
    expect(proximoAsalto(cerco('1', { reconquista: true }), { descanso }, R, AHORA)).toBe(AHORA + 33 * HORA);
  });

  test('una ciudad arrasada no la asalta nadie hasta el día en que acaba, tampoco quien la perdió', () => {
    const arrasadaHasta = AHORA + 5 * DIA;
    expect(proximoAsalto(cerco('1', { peso: 99, reconquista: true }), { arrasadaHasta }, R, AHORA)).toBe(AHORA + 129 * HORA);
    expect(primerAsalto(21, undefined, R, AHORA)).toBe(AHORA + 57 * HORA);
    expect(primerAsalto(21, arrasadaHasta, R, AHORA)).toBe(AHORA + 129 * HORA);
  });

  test('con otro por delante con hora, cuenta el descanso que tendrá la ciudad si aguanta', () => {
    const mio = cerco('1'), otro = cerco('2', { peso: 50, cita: { en: AHORA + 9 * HORA, fase: 1, fases: 1 } });
    expect(cuandoToca(proy({ cercos: [mio, otro] }), mio, R)).toBe(AHORA + 57 * HORA);
  });
});

describe('las brechas y el almacén', () => {
  const abierta = (id: number, abiertaEn: number) => ({ id, recintoId: 'r', desde: 0, celdas: 2, abiertaEn });

  test('la siguiente, a un día de plantar, de la última abierta y de la última salida ganada', () => {
    expect(siguienteBrecha([cerco('1', { plantadoEn: AHORA })], [], R)).toBe(AHORA + DIA);
    expect(siguienteBrecha([cerco('1')], [abierta(1, AHORA - HORA)], R)).toBe(AHORA + 23 * HORA);
    expect(siguienteBrecha([cerco('1', { sinSalidasHasta: AHORA + 5 * HORA })], [], R)).toBe(AHORA + 5 * HORA);
    expect(siguienteBrecha([cerco('1')], [1, 2, 3].map((n) => abierta(n, AHORA)), R)).toBeNull();
  });

  test('el tope de cada recurso, por ampliaciones, y lo que dura la comida', () => {
    expect([0, 1, 2, 3].map((n) => topeDelAlmacen(R, n))).toEqual([1500, 3000, 4500, 6000]);
    const x = { almacen: { trigo: 600 }, ampliaciones: 0, trigoPorMinuto: 0.5, guarnicionIds: [], armas: NINGUNA };
    expect(minutosDeComida(x)).toBe(1200);
    expect(minutosDeComida({ ...x, trigoPorMinuto: 0 })).toBe(Infinity);
  });
});

test('las fechas, en la hora de Madrid y contadas por días', () => {
  expect(fechaDe(Date.parse('2026-12-23T20:00:00Z'), AHORA)).toEqual({ dia: 'hoy', hora: '21:00' });
  expect(fechaDe(Date.parse('2026-12-23T23:30:00Z'), AHORA)).toEqual({ dia: 'mañana', hora: '00:30' });
  expect(fechaDe(Date.parse('2026-12-25T20:00:00Z'), AHORA).dia).toBe('el viernes');
  expect(fechaDe(Date.parse('2026-12-30T20:00:00Z'), AHORA).dia).toBe('el miércoles 30');
});

const general = [{ id: 'f-1', nombre: 'Ugarit', reyId: 'h-rey', miembros: [{ heroeId: 'h-1', cargos: ['general@a-5'] }] }];

describe('quién manda', () => {
  test('cercan el Rey y los Generales; ni a una aliada ni a una vasalla', () => {
    expect(cercable(proy(), 'f-9')).toBe(false);
    expect(cercable(proy({ facciones: general }), 'f-9')).toBe(true);
    expect(cercable(proy({ facciones: general, relaciones: [{ tipo: 'alianza', estado: 'activa', faccionAId: 'f-1', faccionBId: 'f-9' }] }), 'f-9')).toBe(false);
  });

  test('lo levantan ellos y quien lo plantó', () => {
    const mio = cerco('1', { atacanteId: 'f-1', liderId: 'h-1' });
    expect(mandaEn(proy(), mio)).toBe(true);
    expect(mandaEn(proy(), { ...mio, liderId: 'h-2' })).toBe(false);
    expect(mandaEn(proy({ facciones: general }), { ...mio, liderId: 'h-2' })).toBe(true);
    expect(mandaEn(proy({ facciones: general }), { ...mio, atacanteId: 'f-2' })).toBe(false);
  });
});

describe('plantar', () => {
  const hattusa = (x: object = {}) => ({ id: 'a-1', nombre: 'Hattusa', faccionId: 'f-9', nivel: 4, posicion: { x: 0, y: 0 }, tieneMuralla: false, ...x });
  const ventana = (x: object = {}): string => { const p = proy({ facciones: [...general, { id: 'f-9', nombre: 'Hatti' }], caravanas: [], campamentosMercenarios: [], asentamientosAvistados: [hattusa(x)] }); return htmlPlantar(p, p.asentamientosAvistados[0]!, R); };

  test('quien perdió la ciudad la reconquista a mitad de precio y sin prestigio', () => {
    const suya = ventana({ reconquista: { faccionId: 'f-1', hasta: AHORA + 5 * DIA } });
    expect(suya).toContain('<s>3000</s> 1500');
    expect(suya).toContain('Vuestra ventaja');
    expect(suya).not.toContain('de prestigio</span>');
    for (const otra of [ventana(), ventana({ reconquista: { faccionId: 'f-3', hasta: AHORA + 5 * DIA } }), ventana({ reconquista: { faccionId: 'f-1', hasta: AHORA } })]) {
      expect(otra).toContain('<b>3000</b>');
      expect(otra).toContain('50 de prestigio</span>');
    }
  });

  test('una arrasada se puede cercar, y se dice desde cuándo se asalta', () => {
    const p = proy({ facciones: general, caravanas: [], campamentosMercenarios: [] }), falta = requisitosDeCerco(p, hattusa({ arrasadaHasta: AHORA + 5 * DIA }) as never, R).filter((x) => x.falta).map((x) => x.nombre);
    expect(falta).not.toContain('Sin protección');
    expect(ventana({ arrasadaHasta: AHORA + 5 * DIA })).toContain('Lunes, 21:00');
  });
});

test('el campamento se dibuja fuera de la muralla, por el lado en que se plantó', () => {
  const p = proy(), fuera = sitioDeCerco(p, cerco('1', { posicion: { x: 0.6, y: 0 } }));
  expect(fuera.x).toBeGreaterThan(radioDePlaza(4, true) + RADIO_CERCO);
  expect(fuera.y).toBe(0);
  expect(sitioDeCerco(p, cerco('1', { posicion: { x: 40, y: 0 } }))).toEqual({ x: 40, y: 0 });
});

describe('los avisos', () => {
  const de = (codigo: string, payload: object): EventoDominio => ({ codigo, payload }) as unknown as EventoDominio;
  const dice = (x: ProyeccionJugador, motivo: number): string | undefined => avisoDeCerco(de('cerco.acabado', { plazaId: 'a-1', faccionAtacanteId: 'f-1', faccionDefensoraId: 'f-9', motivo }), x)?.texto;

  test('cada bando lee lo suyo, y quien no pinta nada no lee nada', () => {
    const defiende = proy({ faccionId: 'f-9' });
    expect(dice(proy(), MOTIVO.quedarsela)).toBe('Hattusa es vuestra.');
    expect(dice(defiende, MOTIVO.quedarsela)).toBe('Ugarit se queda con Hattusa.');
    expect(dice(defiende, MOTIVO.perdido)).toBe('¡Hattusa aguanta el asalto de Ugarit!');
    expect(dice(defiende, MOTIVO.arrasarla)).toBe('Ugarit arrasa Hattusa y se va.');
    expect(dice(proy({ faccionId: 'f-3' }), MOTIVO.perdido)).toBeUndefined();
  });
});

test('el asalto de dos días dice en cuál va', () => {
  const etapas = (fase?: string): string[] => {
    const batalla = { battleId: 'b-1', estado: 'activa', contexto: { tipo: 'asedio', cercoId: '1', asentamientoId: 'a-1', fase }, bandos: { atacante: { heroes: 1, capacidadMaxima: 5 }, defensor: { heroes: 0, capacidadMaxima: 5 } } };
    const html = htmlAsalto(proy({ batallas: [batalla] }), cerco('1', { cita: { en: AHORA, fase: fase === 'interior' ? 1 : 0, fases: fase ? 2 : 1 } }), R);
    return [...html.matchAll(/<b>(La muralla|El interior)<\/b><small>([^<]*)/g)].map((x) => x[2]!);
  };
  expect(etapas('murallas')).toEqual(['Ahora', 'Mañana, si ganáis']);
  expect(etapas('interior')).toEqual(['Ayer, ganada', 'Ahora']);
  expect(etapas()).toEqual([]);
});

describe('las armas de asedio', () => {
  const con = (campamento: Partial<NonNullable<CercoDeMapa['campamento']>> = {}, x: Partial<CercoDeMapa> = {}): CercoDeMapa =>
    cerco('1', { liderId: 'h-1', campamento: { almacen: { madera: 5000 }, ampliaciones: 0, trigoPorMinuto: 0, guarnicionIds: [], armas: NINGUNA, ...campamento }, ...x });
  const p = proy({ tecnologiasAdoptadas: ['carpinteria_militar'] });

  test('dice por qué no se puede armar', () => {
    expect(impideArmar(p, con(), R, 'ariete')).toBeNull();
    expect(impideArmar(p, con(), R, 'torre')).toMatch(/no sabe aún/);
    expect(impideArmar(p, con({ almacen: { madera: 250.5 } }), R, 'ariete')).toBe('Faltan 150 de madera.');
    expect(impideArmar(p, con({ armando: { arma: 'escalas', listaEn: AHORA } }), R, 'ariete')).toBe('Se arma una cada vez.');
    expect(impideArmar(p, con({}, { batallaId: 'b' }), R, 'ariete')).toMatch(/batalla/);
  });

  test('el tope cuenta también la que se está armando; las escalas no tienen', () => {
    expect(impideArmar(p, con({ armas: { ...NINGUNA, ariete: 1 }, armando: { arma: 'ariete', listaEn: AHORA } }), R, 'ariete')).toBe('No caben más.');
    expect(impideArmar(p, con({ armas: { ...NINGUNA, ariete: 2 } }), R, 'ariete')).toBe('No caben más.');
    expect(impideArmar(p, con({ armas: { ...NINGUNA, escalas: 40 } }), R, 'escalas')).toBeNull();
  });

  test('sin muralla, o con ella ya ganada, no hay ventana', () => {
    const plaza = { id: 'a-1', nombre: 'Hattusa', faccionId: 'f-9', nivel: 4, posicion: { x: 0, y: 0 } };
    expect(sirvenLasArmas(p, con())).toBe(true);
    expect(sirvenLasArmas(proy({ asentamientosAvistados: [{ ...plaza, tieneMuralla: false }] }), con())).toBe(false);
    expect(sirvenLasArmas(p, con({}, { cita: { en: AHORA + HORA, fase: 0, fases: 2 } }))).toBe(true);
    expect(sirvenLasArmas(p, con({}, { cita: { en: AHORA + HORA, fase: 1, fases: 2 } }))).toBe(false);
  });

  test('salen diez minutos antes del asalto: la que no llega, avisa', () => {
    const cita = { en: AHORA + HORA, fase: 0, fases: 1 }, sale = AHORA + 50 * 60_000;
    expect(salenLasArmas(p, con({}, { cita }), R)).toBe(sale);
    expect(htmlArmas(p, con({ armando: { arma: 'ariete', listaEn: sale } }, { cita }), R)).toContain('Estará ');
    expect(htmlArmas(p, con({ armando: { arma: 'ariete', listaEn: sale + 1 } }, { cita }), R)).toContain('No llega a tiempo');
  });

  test('solo quien manda ve los botones', () => {
    expect(htmlArmas(p, con(), R).match(/data-cerco="armar:/g)).toHaveLength(3);
    expect(htmlArmas(p, con({}, { liderId: 'h-2' }), R)).not.toContain('data-cerco="armar:');
  });

  test('las cuenta con palabras, y dice cuál está lista y cuál se pierde en una salida', () => {
    expect(textoDeArmas({ escalas: 3, ariete: 1, torre: 2 })).toBe('2 torres, un ariete y 3 juegos de escalas');
    expect(textoDeArmas(NINGUNA)).toBe('');
    const dice = (codigo: string, q: object): string | undefined => avisoDeCerco({ codigo, payload: { plazaId: 'a-1', faccionAtacanteId: 'f-1', faccionDefensoraId: 'f-9', ...q } } as unknown as EventoDominio, p)?.texto;
    expect(dice('cerco.arma_lista', { arma: 'ariete' })).toBe('Ya tenéis un ariete para el asalto a Hattusa.');
    expect(dice('cerco.salida', { faccionSalida: 9, gana: 1, viveres: 5000, armaPerdida: 'torre' })).toBe('Hatti sale a por vuestro cerco de Hattusa y se lleva 5 de trigo, y destruye una torre.');
    expect(dice('cerco.salida', { faccionSalida: 9, gana: 1, viveres: 5000 })).toMatch(/de trigo\.$/);
  });
});
