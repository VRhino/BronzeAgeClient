// Banco TEMPORAL (19-12): la pestaña Séquito de la Base personal con datos de ejemplo. ?caso=juntos | sinjuntos ; &abrir=tropas|loadout ; &ayuda=1 abre la ⓘ del renombre.
import { alListo, escapar } from './comun';
import { cablearSequito, htmlSequito } from '../../src/ui/sequito';
import { aplicarAyudas } from '../../src/ui/ayuda';
import type { ProyeccionJugador } from '../../src/apiCliente';

const q = new URLSearchParams(location.search);
const juntos = q.get('caso') !== 'sinjuntos';
const sitio = (x: string) => ({ tipo: 'asentamiento', asentamientoId: x });
const esc = (id: string, tropaId: string, cantidad: number, unidades: number, nivel: number, liderazgo: number, precio: number | undefined, enLoadoutActivo: boolean) =>
  ({ id, tropaId, cantidad, unidades, nivel, liderazgo, precioReponer: juntos ? precio : undefined, enLoadoutActivo });
const p = {
  heroeId: 'h1', faccionId: 'f1', facciones: [], nombresDeCompaneros: { h7: 'Aedas' }, instante: 1_000_000_000,
  heroe: {
    monedas: 5200, ubicacion: sitio('as-1'), inventario: [], mando: { xp: 3400, nivel: 12, plazas: 2 }, cesiones: [], consigna: [], eleccionesPieza: [], lealtades: [{ mercenarioId: 'h7', valor: 62, descuentoPct: 8 }],
    sequito: [{
      mercenarioId: 'h7', trabajo: 'servicio_personal', plazoDias: 3, venceEn: 1_000_000_000 + 2 * 86_400_000, ubicacion: sitio(juntos ? 'as-1' : 'as-2'),
      tarifas: [{ plazoDias: 1, monedas: 300 }, { plazoDias: 3, monedas: 800 }, { plazoDias: 7, monedas: 1600 }],
      equipamiento: {}, liderazgo: 14, precioReponerTodo: juntos ? 960 : undefined, loadoutFijadoId: 'x',
      escuadras: [...(q.get('muchas') ? [esc('e4', 'honderos', 6, 12, 1, 2, 210, false), esc('e5', 'jinetes', 4, 8, 2, 6, 380, true), esc('e6', 'arqueros', 15, 15, 1, 3, undefined, false), esc('e7', 'peltastas', 7, 16, 2, 3, 300, false), esc('e8', 'hoplitas_ciudadanos', 18, 18, 5, 5, undefined, false)] : []), esc('e1', 'hoplitas_ciudadanos', 11, 18, 3, 5, 540, true), esc('e2', 'arqueros', 20, 20, 2, 4, undefined, true), esc('e3', 'lanceros_pesados', 9, 15, 4, 5, 420, false)],
    }],
  },
  heroesVisibles: [{ heroeId: 'h7', nombre: 'Aedas', nivel: 14, classDefinitionId: 'hoplita', fichaMercenario: { rango: 2, rangoId: 'lanza', renombre: 140, renombreSiguienteRango: 300, medallas: [] } }],
} as unknown as ProyeccionJugador;

const raiz = document.getElementById('v')!;
function pintar(): void {
  raiz.innerHTML = htmlSequito(p, escapar);
  aplicarAyudas(raiz);
  cablearSequito(raiz, p, async () => null, pintar);
}
alListo(() => {
  pintar();
  const abrir = q.get('abrir');
  if (abrir) raiz.querySelector<HTMLButtonElement>(`[data-seq-panel="${abrir}"]`)?.click();
  if (q.get('ayuda')) raiz.querySelector<HTMLButtonElement>('[data-ayuda="seq:renombre"] .ayuda-btn, [data-ayuda="merc:renombre"] .ayuda-btn')?.click();
});
