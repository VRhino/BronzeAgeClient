// Banco TEMPORAL: la ficha de un campamento de bandidos del mapa, copia de renderSeleccionCampamento (main.ts) con sus piezas reales.
// ?caso=nuevo|tres|lleno|anillo ; ?viejo=1 sin la fila nueva.
import { alListo, caso, escapar } from './comun';
import { nivelesBandidos } from '../../src/apiCliente';
import { svgPlanoBandidos } from '../../src/ui/planoBandidos';
import { htmlCupoBandidos } from '../../src/ui/cupoBandidos';
import { textoDeBotin } from '../../src/ui/informeCombate';
import { htmlAccionesPuerta } from '../../src/ui/accionesPuerta';
import { ayuda } from '../../src/ui/ayuda';
import type { CampamentoBandido } from '../../src/tiposDominio';

const H = 3_600_000;
const ahora = Date.UTC(2026, 11, 19, 18);
const destruidos = caso === 'tres' ? [ahora - 19 * H, ahora - 6 * H, ahora - 2 * H]
  : caso === 'lleno' ? Array.from({ length: 9 }, (_, i) => ahora - (21 - 2 * i) * H) : [];
const viejo = new URLSearchParams(location.search).has('viejo');
const campamento = { id: 'band-7', nivel: 2, poder: 60, posicion: { x: 0, y: 0 }, campamentoMercenariosId: caso === 'anillo' ? 'camp-1' : undefined } as unknown as CampamentoBandido;

alListo(() => {
  const nivel = nivelesBandidos()?.[String(campamento.nivel)];
  document.querySelector('.mapa-seleccion')!.innerHTML = `
    <button class="mapa-seleccion-cerrar" type="button" aria-label="Cerrar selección">×</button>
    <span class="faction-kicker">Campamento de bandidos${ayuda('mapa:ficha-bandidos', 'x')}</span>
    <h3>Bandidos · nivel ${campamento.nivel}</h3>
    <div class="bandidos-nivel" title="Nivel ${campamento.nivel} de 3">${[1, 2, 3].map((n) => `<i${n <= campamento.nivel ? ' class="on"' : ''}></i>`).join('')}<span>Nivel ${campamento.nivel} de 3</span></div>
    ${svgPlanoBandidos(campamento)}
    <div class="mapa-seleccion-datos">
      <div><span>Nivel</span><strong>${campamento.nivel}</strong></div>
      <div><span>Poder</span><strong>${campamento.poder}</strong></div>
      ${nivel ? `<div><span>Defensores</span><strong>${nivel.unidades}</strong></div><div class="dato-largo"><span>Botín por héroe</span><strong>${escapar(textoDeBotin({ madera: nivel.botinPorHeroe ?? 0, piedra: nivel.botinPorHeroe ?? 0, trigo: nivel.botinPorHeroe ?? 0 }, nivel.monedasPorHeroe ?? 0, 1, '') ?? 'nada')}</strong></div>` : ''}
      ${viejo ? '' : htmlCupoBandidos(destruidos, ahora, caso === 'anillo')}
      <div><span>Distancia</span><strong>14</strong></div>
      <div class="dato-largo"><span>Tiempo hasta allí</span><strong>1 min</strong></div>
      ${caso === 'anillo' ? '<div class="dato-largo"><span>Acosa</span><strong>al campamento Los Pozos</strong></div>' : ''}
    </div>
    ${htmlAccionesPuerta([{ id: 'marchar', etiqueta: 'Marchar aquí', icono: '➜' }, { id: 'atacar', etiqueta: 'Atacar', icono: '⚔', principal: true }], escapar)}`;
  document.body.dataset.listo = '1';
});
