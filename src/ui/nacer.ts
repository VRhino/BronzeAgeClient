// Crear el héroe, en dos pasos: quién eres (`nacerQuien.ts`) y dónde naces (`nacerDonde.ts`, con su mapa en `nacerMapa.ts`). Lo que rodea a cada campamento sale del
// artefacto de mundo; «Recomendado», «Elegir por mí» y comparar son ayudas del cliente. El nombre de cada campamento es el de su región.
import type { TropaReclutable } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { analizarCampamentos, edificioMilitarDe, nombresDeCampamentosDelMapa, numeroDe, RADIO_FOCO, RADIO_FRONTERA, valorarCampamentos, type AnalisisCampamento } from '../mundo/analisisCampamento';
import type { MapaGenerado } from '../terreno';
import type { CampamentoParaElegir } from '../tiposDominio';
import type { ClaseHeroe, FichaObjeto } from './clasesHeroe';
import { cercaDe, htmlFichaCamp, htmlFrente, htmlMarca, htmlTira, type Campamento } from './nacerDonde';
import { montarMapaDeNacer, type MapaDeNacer } from './nacerMapa';
import { htmlQuien } from './nacerQuien';
import { acto, escapar } from './piezas';

export interface OpcionesNacer {
  partida: string;
  campamentos: readonly CampamentoParaElegir[];
  mapa: Promise<MapaGenerado>;
  /** Los edificios militares de `MERCENARIOS` y el nivel de los del campamento; `null` mientras no lleguen los datos. */
  edificiosMilitares: () => { lista: string[]; nivel: number } | null;
  tropas: () => TropaReclutable[] | null;
  /** ¿Es de arranque esa tecnología? (lo que todo campamento ofrece desde el primer día). */
  deArranque: (tecnologia: string) => boolean;
  clases: () => ClaseHeroe[] | null;
  objetos: () => FichaObjeto[] | null;
  /** Crea el héroe; devuelve el mensaje de error o `null` si fue bien. */
  crear: (nombre: string, campamentoId: string, clase: string) => Promise<string | null>;
  otraPartida: () => void;
  /** Para repintar cuando lleguen los datos de juego. */
  alCargarDatos: (f: () => void) => void;
}

/** Playtest (Víctor, 2026-11-25): con pocos jugadores solo se nace en uno; en los demás solo se mira. Si el mundo no lo trae, valen todos. */
const ABIERTOS: readonly string[] = ['camp-3'];
const COLORES = ['#c0392b', '#2f6fd1', '#d4a017', '#27ae60', '#8e44ad', '#d35400', '#16a085', '#b03a6f', '#5d6d7e', '#7f8c3a', '#a0522d', '#1f618d'];

/** Todo lo que se sabe de cada campamento con el mapa y los datos que hayan llegado. */
export function campamentosDe(o: Pick<OpcionesNacer, 'campamentos' | 'edificiosMilitares' | 'tropas' | 'deArranque'>, mapa: MapaGenerado | null): Campamento[] {
  const edificios = o.edificiosMilitares(), alguno = o.campamentos.some((c) => ABIERTOS.includes(c.id));
  // la Bienvenida y el artefacto se cruzan por el índice: `camp-N` es el N-ésimo del artefacto
  const todos = mapa ? analizarCampamentos(mapa) : [], analisis = o.campamentos.map((c, i): AnalisisCampamento | null => todos[numeroDe(c.id, i)] ?? null);
  const nombres = nombresDeCampamentosDelMapa(mapa, o.campamentos);
  const conAnalisis = analisis.flatMap((a, i) => (a ? [{ a, i }] : [])), notas = valorarCampamentos(conAnalisis.map(({ a }) => a), conAnalisis.map(({ i }) => o.campamentos[i]!.residentes + o.campamentos[i]!.eligieronComoInicial));
  const lista = o.campamentos.map((c, i): Campamento => {
    const edificio = edificios ? edificioMilitarDe(c.posicion, numeroDe(c.id, i), edificios.lista) : undefined, v = analisis[i]?.vecino;
    const suyas = (o.tropas() ?? []).filter((t) => t.edificio === edificio && t.nivelRequerido <= edificios!.nivel).sort((a, b) => a.escalon - b.escalon || a.nivelRequerido - b.nivelRequerido);
    const j = v ? o.campamentos.findIndex((x, k) => numeroDe(x.id, k) === v.indice) : -1;
    return {
      c, nombre: nombres[i]!, color: COLORES[i % COLORES.length]!, abierto: !alguno || ABIERTOS.includes(c.id), recomendado: false, edificio,
      ya: suyas.filter((t) => o.deArranque(t.tecnologia)), luego: suyas.filter((t) => !o.deArranque(t.tecnologia)), analisis: analisis[i]!,
      valoracion: notas[conAnalisis.findIndex((x) => x.i === i)] ?? null, vecino: v && j >= 0 ? { i: j, nombre: nombres[j]!, distancia: v.distancia } : null,
    };
  });
  const mejor = lista.filter((x) => x.abierto).sort((a, b) => (b.valoracion?.nota ?? -1) - (a.valoracion?.nota ?? -1))[0];
  if (mejor) mejor.recomendado = true;
  return lista;
}

/** Monta la pantalla en `raiz`. Devuelve con qué limpiarla. */
export function montarNacer(raiz: HTMLElement, o: OpcionesNacer): () => void {
  let mapa: MapaGenerado | null = null, vista: MapaDeNacer | null = null, vivo = true, naciendo = false;
  let camps = campamentosDe(o, null), elegido = camps.findIndex((x) => x.recomendado);
  let paso: 1 | 2 = 1, clase = '', nombre = '', falla = '';
  /** Vacío; el primero de los dos, mientras se busca el otro; o los dos. */
  let comparados: number[] = [];
  const varios = camps.filter((x) => x.abierto).length > 1;

  raiz.innerHTML = `<div class="ent ent-nacer"><header class="ent-cab"><h1>${escapar(o.partida)}</h1><nav>${['Quién eres', 'Dónde naces'].map((t, i) => `<button type="button" data-paso="${i + 1}"><i>${i + 1}</i>${t}</button>`).join('')}</nav>${acto('Cambiar de partida', 'data-volver')}</header>
    <div class="ent-paso"></div></div>`;
  const pantalla = raiz.querySelector<HTMLElement>('.ent-nacer')!, sala = raiz.querySelector<HTMLElement>('.ent-paso')!;

  function pintarQuien(): void {
    const clases = o.clases();
    if (!clases?.length) { sala.innerHTML = `<div class="ent-vacio">${dibujo('casco')}<i class="ent-gira"></i></div>`; return; }
    clase ||= clases[0]!.id;
    sala.innerHTML = htmlQuien(clases, clase, o.objetos() ?? [], (o.tropas() ?? []).filter((t) => t.escalon === 1), nombre, falla);
  }

  function pintarDonde(): void {
    const dos = comparados.length === 2, x = camps[elegido], ficha = sala.querySelector<HTMLElement>('.ent-ficha')!, tira = sala.querySelector<HTMLElement>('.ent-tira')!, corrida = tira.scrollLeft;
    pantalla.classList.toggle('ent-frente', dos);
    ficha.innerHTML = dos ? htmlFrente(comparados.map((i) => [camps[i]!, i])) : x ? htmlFichaCamp(x, { varios, hayMapa: !!mapa, naciendo }) : '<p class="ent-peq">Esta partida no tiene campamentos.</p>';
    tira.innerHTML = varios ? htmlTira(camps, comparados.length ? comparados : [elegido]) : '';
    tira.scrollLeft = corrida;
    sala.querySelector<HTMLElement>('.ent-pista')!.hidden = comparados.length !== 1;
    sala.style.setProperty('--zona', dos ? '#fff6de' : x?.color ?? '');
    const mirados = dos ? comparados : x ? [elegido] : [];
    vista?.fijar(camps.map((y, i) => ({ punto: y.analisis?.posicion ?? y.c.posicion, color: y.color, html: htmlMarca(y, i === elegido, comparados.includes(i)) })), mirados, mirados.flatMap((i) => cercaDe(camps[i]!)));
  }

  function montarDonde(): void {
    sala.innerHTML = `<section class="ent-mapa" aria-label="El mapa del mundo"></section><aside class="losa ent-ficha"></aside><section class="ent-tira" aria-label="Los campamentos"></section>
      <div class="ent-mandos">${[['1.4', '+', 'Acercar'], ['0.714', '−', 'Alejar']].map(([k, t, n]) => `<button type="button" data-acercar="${k}" aria-label="${n}">${t}</button>`).join('')}<button type="button" data-mundo aria-label="Ver el mundo entero">${dibujo('mapa')}</button></div>
      <p class="ent-ley"><span><i></i>Tu zona, ${RADIO_FOCO} u</span><span><i class="ent-gui"></i>La frontera, ${RADIO_FRONTERA} u</span></p><p class="ent-pista" hidden>Toca el campamento con el que quieres compararlo</p>`;
    vista = montarMapaDeNacer(sala.querySelector<HTMLElement>('.ent-mapa')!, { ficha: sala.querySelector<HTMLElement>('.ent-ficha')!, tira: sala.querySelector<HTMLElement>('.ent-tira')! }, elegir);
    pintarDonde();
    if (mapa) abrirMapa(mapa);
  }
  /** Se abre con el mundo entero y la cámara baja hasta el elegido. */
  function abrirMapa(m: MapaGenerado): void {
    vista?.fijarMundo(m);
    vista?.volar('marcados', 1400);
  }

  function irA(p: 1 | 2): void {
    if (p === 2 && !nombre.trim()) falla = 'Tu héroe necesita un nombre.';
    paso = falla ? 1 : p;
    vista?.destruir();
    vista = null;
    comparados = [];
    pantalla.classList.remove('ent-frente');
    pantalla.classList.toggle('ent-paso2', paso === 2);
    pantalla.querySelectorAll<HTMLElement>('header [data-paso]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.paso) === paso)));
    if (paso === 2) { montarDonde(); return; }
    pintarQuien();
    if (falla) sala.querySelector<HTMLInputElement>('#input-nombre-heroe')?.select();
  }

  /** De pie, el mapa queda por encima de la ficha. */
  const arriba = (): void => pantalla.scrollTo({ top: 0, behavior: 'smooth' });

  function elegir(i: number): void {
    if (comparados.length === 1 && i !== comparados[0]) comparados = [comparados[0]!, i];
    else { elegido = i; comparados = []; }
    pintarDonde();
    vista?.volar('marcados');
    arriba();
    sala.querySelector('.ent-tira [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  /** Uno de los tres mejores, con más peso cuanto mejor. */
  function alAzar(): void {
    const mejores = camps.map((x, i) => ({ i, peso: (x.valoracion?.nota ?? 0.5) + 0.05 })).filter(({ i }) => camps[i]!.abierto).sort((a, b) => b.peso - a.peso).slice(0, 3);
    let r = Math.random() * mejores.reduce((s, m) => s + m.peso, 0);
    elegir((mejores.find((m) => (r -= m.peso) <= 0) ?? mejores[0]!).i);
  }

  async function nacer(): Promise<void> {
    naciendo = true;
    pintarDonde();
    const mensaje = await o.crear(nombre.trim(), camps[elegido]!.c.id, clase);
    if (!mensaje || !vivo) return;
    naciendo = false;
    // lo que falla es siempre del nombre o de la clase, que se eligen en el primer paso
    falla = /ya hay un héroe con ese nombre/i.test(mensaje) ? 'Ya hay un héroe con ese nombre. Elige otro.' : mensaje;
    irA(1);
  }

  raiz.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('button');
    if (!b || naciendo) return;
    const d = b.dataset;
    if ('volver' in d) o.otraPartida();
    else if (d.paso) { if (Number(d.paso) !== paso || falla) irA(Number(d.paso) as 1 | 2); }
    else if (d.clase) { clase = d.clase; pintarQuien(); sala.querySelector<HTMLElement>('.ent-uno[aria-pressed="true"]')?.focus(); }
    else if (d.camp) elegir(Number(d.camp));
    else if ('comparar' in d) { comparados = [elegido]; pintarDonde(); vista?.volar('mundo'); arriba(); }
    else if ('solo' in d) elegir(elegido);
    else if ('azar' in d) { comparados = []; alAzar(); }
    else if (d.acercar) vista?.acercar(Number(d.acercar));
    else if ('mundo' in d) vista?.volar('mundo');
    else if ('nacer' in d) void nacer();
  });
  raiz.addEventListener('input', (ev) => {
    const i = ev.target as HTMLInputElement;
    nombre = i.value;
    if (!falla) return;
    falla = '';
    const campo = i.closest('.ent-campo')!;
    campo.classList.remove('ent-mal');
    campo.querySelector('.ent-fallo')?.remove();
  });
  raiz.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.target as HTMLElement).id === 'input-nombre-heroe') irA(2); });

  const alDia = (): void => {
    if (!vivo) return;
    camps = campamentosDe(o, mapa);
    if (paso === 2) pintarDonde();
    else pintarQuien();
  };
  irA(1);
  o.alCargarDatos(alDia);
  void o.mapa.then((m) => {
    if (!vivo) return;
    mapa = m;
    camps = campamentosDe(o, m);
    elegido = camps.findIndex((x) => x.recomendado);
    if (paso === 2) { pintarDonde(); abrirMapa(m); }
  }).catch(() => {}); // sin mapa se elige igual, por la ficha y las cartas
  return () => { vivo = false; vista?.destruir(); };
}
