// La carta de tu base y de la capital, junto al blasón: la abren su casa y su corona. Vivir aquí o dejarlo (`cambiarResidencia`, `dejarResidencia`) y, el Rey, la capital (`designarCapital`).
import { bloqueDeDatos, diasDeEnfriamientoDeCapital, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { nombreDeCampamento } from '../mundo/analisisCampamento';
import type { Asentamiento } from '../tiposDominio';
import { nombrePlaza } from './baseComun';
import { confirmar } from './dialogo';
import { estadoCliente } from './estadoCliente';
import type { ContextoPlaza } from './ganchos';
import { ahora, cuentaAtras, duracion } from './juegoVisual';
import { cargosDe, CARGOS, emblema } from './panelGobierno';
import { acto, cabecera, escapar } from './piezas';
import { alTocar, mandar, persona, requisito } from './ventanaPlaza';

const DIA_MS = 86_400_000;
/** Lo que hay que esperar para volver a mudarse. */
export const esperaParaMudarse = (alCargar?: () => void): string => {
  const minutos = bloqueDeDatos<{ cooldownCambioResidenciaMinutos?: number }>('CIUDADANIA', alCargar)?.cooldownCambioResidenciaMinutos;
  return minutos ? ` Después hay que esperar ${duracion(minutos)} para volver a mudarte.` : '';
};
export const dondeVives = (p: ProyeccionJugador): string => {
  const id = p.heroe.residenciaId;
  return !id ? 'otra parte' : id.startsWith('camp-') ? `el campamento ${nombreDeCampamento(estadoCliente.mapaCache?.mapa, p.campamentosMercenarios, id)}` : nombrePlaza(p, id);
};
/** Lo que pide hacerla la capital, y si se cumple. */
const requisitosDeCapital = (a: Asentamiento, designadaEn: number | undefined): [boolean, string][] => {
  const libreEn = (designadaEn ?? 0) + diasDeEnfriamientoDeCapital() * DIA_MS, espera = designadaEn !== undefined && ahora() < libreEn, palacio = a.edificios.some((e) => e.tipo === 'palacio' && e.estado === 'activo');
  return [[palacio, palacio ? 'Tiene un Palacio en pie' : 'Falta un Palacio en pie'], ...(espera ? [[false, `Se movió hace poco: faltan ${cuentaAtras(libreEn)}`] as [boolean, string]] : [])];
};

export function htmlBase(c: ContextoPlaza): string {
  const { proyeccion: p, asentamiento: a, resideAqui } = c, nombre = escapar(a.nombre ?? a.id), faccion = p.facciones.find((f) => f.id === a.faccionId), capital = a.capitalDeFaccionId === a.faccionId, rey = faccion?.reyId === p.heroeId;
  const cargos = cargosDe(a, p.heroeId), pide = !capital && rey && !a.tomada ? requisitosDeCapital(a, faccion?.capitalDesignadaEn) : [];
  const vives = resideAqui
    ? `<p><b>Vives en ${nombre}.</b> Aquí se guardan tu tropa y tus cosas.</p>${cargos.length ? `<div class="vp-cargos">${cargos.map((x) => `<span>${emblema(x, 26)}<b>${CARGOS[x].nombre}</b></span>`).join('')}</div>` : ''}
      <div class="vp-linea2 vp-pega">${!a.tomada && cargos.includes('gobernador') ? '<button type="button" class="vp-liso" data-base-nombre>Cambiar el nombre</button>' : ''}<button type="button" class="vp-liso mal" data-base-dejar>Dejar la plaza</button></div>`
    : `<p><b>Tu base está en ${escapar(dondeVives(p))}.</b> ${a.tomada ? 'Aquí no puedes mudarte hasta que la recuperéis.</p>' : `Si la traes aquí, tu campamento se muda contigo.</p>${acto('Hacerla mi base', 'data-base-mudar', { id: 'hogar', clase: 'fuerte' })}`}`;
  return `${cabecera(resideAqui ? 'Tu base' : a.nombre ?? a.id, 'data-base-cerrar')}
    <div class="escena vp-vives">${dibujoA('e-vivienda', 112)}${resideAqui ? `<span>${persona(p, p.heroeId, 84)}</span>` : ''}</div>
    <div class="losa-cuerpo vp-fi vp-edi">${vives}
      <div class="vp-mejo vp-capi">${dibujoA('corona', 40)}<span><b>${capital ? 'Es la capital' : 'No es la capital'}</b>${capital ? 'Aquí se adoptan las tecnologías. Las plazas pagan más cuanto más lejos están de ella.' : faccion?.capitalId ? `La capital de tu Facción es ${escapar(nombrePlaza(p, faccion.capitalId))}.` : 'Tu Facción no tiene capital. La elige el Rey, entre las plazas con Palacio.'}</span></div>
      ${pide.length ? `<p>Moverla no cuesta nada, pero después hay que esperar ${diasDeEnfriamientoDeCapital()} días para cambiarla otra vez.</p>${pide.map(([si, texto]) => requisito(si, texto)).join('')}` : ''}</div>
    ${pide.length ? `<div class="losa-pie">${acto('Hacerla la capital', 'data-base-capital', { id: 'corona', clase: 'fuerte', apagado: pide.some(([si]) => !si) })}</div>` : ''}`;
}

/** `renombrar`: abre el campo del nombre en el blasón. */
export function cablearBase(c: ContextoPlaza, renombrar: () => void): void {
  const { cuerpo, proyeccion: p, asentamiento: a } = c, plaza = a.nombre ?? a.id, guarnicion = p.heroe.escuadrones.some((s) => s.enGuarnicion);
  alTocar(cuerpo, 'data-base-cerrar', () => c.ir(null));
  alTocar(cuerpo, 'data-base-nombre', () => { c.ir(null); renombrar(); });
  alTocar(cuerpo, 'data-base-capital', (_v, b) => void mandar(c, b, 'designarCapital', { faccionId: a.faccionId, asentamientoId: a.id }));
  alTocar(cuerpo, 'data-base-mudar', async (_v, b) => {
    if (await confirmar(`Dejas de vivir donde vives ahora y tu campamento se muda contigo.${guarnicion ? ' Tu guarnición se suelta.' : ''}${esperaParaMudarse()}`, { titulo: `¿Hacer de ${plaza} tu base?`, aceptar: 'Hacerla mi base' })) await mandar(c, b, 'cambiarResidencia', { destinoId: a.id, heroeId: p.heroeId });
  });
  alTocar(cuerpo, 'data-base-dejar', async (_v, b) => {
    if (await confirmar(`Pierdes tu casa en ${plaza}, tus cargos y tu guarnición aquí, y pasas al campamento de mercenarios más cercano. Sigues en tu Facción.${esperaParaMudarse()}`, { titulo: '¿Dejar la plaza?', aceptar: 'Dejarla', peligro: true })) await mandar(c, b, 'dejarResidencia', { heroeId: p.heroeId });
  });
}
