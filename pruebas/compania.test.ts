// «Compañía»: colores de las pestañas, pendientes, quién puede qué y el HTML de la ventana, la tira y los avisos (`ui/compania.ts`).
import { describe, expect, it } from 'vitest';
import type { MiembroDeGrupo, Social } from '../src/contrato/social';
import { coloresDePestanas, htmlAvisosSociales, htmlCompania, htmlTiraDelGrupo, pendientesDeCompania } from '../src/ui/compania';

const e = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const miembro = (id: string, extra: Partial<MiembroDeGrupo> = {}): MiembroDeGrupo => ({ id, nombre: id.toUpperCase(), nivel: 5, faccionNombre: null, plazaId: null, batallaId: null, mercenarios: [], ...extra });
const vacio: Social = { grupo: null, invitaciones: [], amigos: [], solicitudesRecibidas: [], solicitudesEnviadas: [], bloqueados: [] };
const conGrupo = (liderId: string, n = 3, solicitudes: Social['grupo'] extends infer G ? NonNullable<G>['solicitudes'] : never = []): Social =>
  ({ ...vacio, grupo: { id: 'g', liderId, miembros: ['yo', 'ana', 'bea', 'cai', 'dan'].slice(0, n).map((id) => miembro(id)), solicitudes } });
const ninguno = new Set<string>();
const pestana = (s: Social, yoId: string, p: 'grupo' | 'amigos' | 'bloqueados', conectados: ReadonlySet<string> = ninguno): string => htmlCompania(s, { pestana: p, yoId, conectados }, e);

describe('colores de las pestañas', () => {
  it('Grupo: azul con grupo, gris sin él', () => {
    expect(coloresDePestanas(conGrupo('yo'), ninguno).grupo).toBe('#5a9bc2');
    expect(coloresDePestanas(vacio, ninguno).grupo).toBe('#6f6350');
  });
  it('Amigos: verde solo si algún amigo está conectado; Bloqueados, siempre rojo', () => {
    const s = { ...vacio, amigos: [{ id: 'a', nombre: 'A' }, { id: 'b', nombre: 'B' }] };
    expect(coloresDePestanas(s, new Set(['b'])).amigos).toBe('#7fc25a');
    expect(coloresDePestanas(s, new Set(['z'])).amigos).toBe('#6f6350');
    expect(coloresDePestanas(vacio, ninguno).amigos).toBe('#6f6350');
    expect(coloresDePestanas(vacio, ninguno).bloqueados).toBe('#cf5330');
  });
});

describe('pendientes', () => {
  it('suma invitaciones, solicitudes de entrada y peticiones de amistad', () => {
    const s: Social = { ...conGrupo('yo', 2, [{ id: 'x', nombre: 'X', nivel: 1, faltaMs: 5 }]), invitaciones: [{ grupoId: 'g2', deId: 'k', deNombre: 'K', faltaMs: 5 }], solicitudesRecibidas: [{ id: 'p', nombre: 'P' }, { id: 'q', nombre: 'Q' }] };
    expect(pendientesDeCompania(s)).toBe(4);
    expect(pendientesDeCompania(vacio)).toBe(0);
  });
});

describe('ventana: pestaña Grupo', () => {
  it('lleva la cabecera, las tres pestañas con su punto y la cinta «3 de 5»', () => {
    const h = pestana(conGrupo('yo'), 'yo', 'grupo');
    expect(h).toContain('data-cerrar-compania');
    expect(h).toMatch(/data-compania-pestana="grupo"[^>]*--c:#5a9bc2/);
    expect(h).toMatch(/data-compania-pestana="bloqueados"[^>]*--c:#cf5330/);
    expect(h).toContain('3 de 5');
    expect(h).toContain('+10 %</span><span class="compania-nota">de experiencia por estar en grupo (héroe y tropas)');
  });
  it('el líder ve ♛ y ✕ en los demás, no sobre sí mismo; un miembro no los ve', () => {
    const lider = pestana(conGrupo('yo'), 'yo', 'grupo');
    expect(lider).toContain('data-compania-mando="ana"');
    expect(lider).toContain('data-compania-expulsar="bea"');
    expect(lider).not.toContain('data-compania-mando="yo"');
    expect(lider).not.toContain('data-compania-expulsar="yo"');
    const miembroRaso = pestana(conGrupo('ana'), 'yo', 'grupo');
    expect(miembroRaso).not.toContain('data-compania-mando');
    expect(miembroRaso).not.toContain('data-compania-expulsar');
  });
  it('solo el líder invita (y mientras haya sitio); el miembro, no', () => {
    expect(pestana(conGrupo('yo', 3), 'yo', 'grupo')).toContain('data-compania-enviar="invitar"');
    expect(pestana(conGrupo('yo', 5), 'yo', 'grupo')).not.toContain('data-compania-enviar="invitar"');
    expect(pestana(conGrupo('ana', 3), 'yo', 'grupo')).not.toContain('data-compania-enviar="invitar"');
  });
  it('las solicitudes de entrada solo las ve el líder', () => {
    const solicitud = [{ id: 'tero', nombre: 'Tero', nivel: 6, faltaMs: 30_000 }];
    expect(pestana(conGrupo('yo', 3, solicitud), 'yo', 'grupo')).toContain('data-compania-solicitud="tero"');
    expect(pestana(conGrupo('ana', 3, solicitud), 'yo', 'grupo')).not.toContain('data-compania-solicitud');
  });
  it('sin grupo: invitar y pedir entrar por nombre, sin ♛ ni «Salir del grupo»; los amigos conectados, de atajo', () => {
    const s = { ...vacio, amigos: [{ id: 'a', nombre: 'Aro' }, { id: 'b', nombre: 'Bia' }] };
    const h = pestana(s, 'yo', 'grupo', new Set(['a']));
    expect(h).toContain('data-compania-enviar="invitar"');
    expect(h).toContain('data-compania-enviar="entrar"');
    expect(h).toContain('data-compania-atajo="Aro"');
    expect(h).not.toContain('data-compania-atajo="Bia"');
    expect(h).not.toContain('data-compania-salir');
  });
  it('dónde está cada uno: batalla, plaza (con su nombre si se sabe) o mapa', () => {
    const s: Social = { ...vacio, grupo: { id: 'g', liderId: 'yo', solicitudes: [], miembros: [miembro('yo'), miembro('ana', { batallaId: 'b' }), miembro('bea', { plazaId: 'as-1' }), miembro('cai', { plazaId: 'as-2' })] } };
    const h = htmlCompania(s, { pestana: 'grupo', yoId: 'yo', conectados: ninguno, nombreDePlaza: (id) => (id === 'as-1' ? 'Tirinto' : '') }, e);
    expect(h).toContain('⚔ En batalla');
    expect(h).toContain('En Tirinto');
    expect(h).toContain('En una plaza');
    expect(h).toContain('En el mapa');
    expect(h).toContain('medallon-nivel en-batalla');
  });
  it('el aviso del servidor sale escapado en la propia ventana', () => {
    const h = htmlCompania(vacio, { pestana: 'grupo', yoId: 'yo', conectados: ninguno, aviso: 'ese héroe <no> está conectado' }, e);
    expect(h).toContain('ese héroe &#60;no&#62; está conectado');
  });
});

describe('ventana: Amigos y Bloqueados', () => {
  const amigos = [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Bea' }, { id: 'c', nombre: 'Cai' }];
  it('los conectados van primero, con Susurrar e Invitar; los demás, solo Quitar amistad', () => {
    const h = pestana({ ...vacio, amigos }, 'yo', 'amigos', new Set(['c']));
    expect(h.indexOf('>Cai<')).toBeLessThan(h.indexOf('>Ana<'));
    expect(h).toContain('data-compania-susurrar="Cai"');
    expect(h).toContain('data-compania-invitar="Cai"');
    expect(h).not.toContain('data-compania-susurrar="Ana"');
    expect(h).toContain('data-compania-quitar="a"');
    expect(h).toContain('3 de 100');
  });
  it('un miembro raso no ofrece «Invitar al grupo»; el que ya está en el grupo, tampoco', () => {
    const miembroRaso = { ...conGrupo('ana'), amigos };
    expect(pestana(miembroRaso, 'yo', 'amigos', new Set(['c']))).not.toContain('data-compania-invitar');
    const lider = { ...conGrupo('yo'), amigos: [{ id: 'ana', nombre: 'ANA' }, ...amigos] };
    const h = pestana(lider, 'yo', 'amigos', new Set(['ana', 'c']));
    expect(h).toContain('data-compania-invitar="Cai"');
    expect(h).not.toContain('data-compania-invitar="ANA"');
  });
  it('las peticiones de amistad van arriba con Aceptar y Rechazar; el sello las cuenta', () => {
    const h = pestana({ ...vacio, amigos, solicitudesRecibidas: [{ id: 'p', nombre: 'Pol' }] }, 'yo', 'amigos');
    expect(h.indexOf('Piden tu amistad')).toBeLessThan(h.indexOf('Tus amigos'));
    expect(h).toContain('data-compania-amistad="p" data-si="0"');
    expect(h).toMatch(/data-compania-pestana="amigos"[^>]*>Amigos <span class="faccion-aviso">1<\/span>/);
  });
  it('Bloqueados solo ofrece Desbloquear (nada de bloquear desde aquí)', () => {
    const h = pestana({ ...vacio, bloqueados: [{ id: 'x', nombre: 'Xan' }] }, 'yo', 'bloqueados');
    expect(h).toContain('data-compania-desbloquear="x"');
    expect(h).toContain('1 de 100');
    expect(h).not.toContain('data-compania-enviar');
  });
});

describe('tira del grupo', () => {
  it('sin grupo no sale nada', () => {
    expect(htmlTiraDelGrupo(vacio, e)).toBe('');
  });
  it('una ficha por integrante, yo incluido (Víctor 16-12), con la corona en el líder y el aro rojo de quien está en batalla', () => {
    const s: Social = { ...vacio, grupo: { id: 'g', liderId: 'ana', solicitudes: [], miembros: [miembro('yo'), miembro('ana'), miembro('bea', { batallaId: 'b' })] } };
    const h = htmlTiraDelGrupo(s, e);
    expect(h.match(/class="compania-ficha/g)).toHaveLength(3);
    expect(h.match(/compania-corona/g)).toHaveLength(1);
    expect(h).toContain('medallon-nivel en-batalla');
    // solo se dice dónde está quien combate: ni «En el mapa» ni la plaza (Víctor 16-12)
    expect(h.match(/compania-sub/g)).toHaveLength(1);
    expect(h).toContain('En batalla');
    expect(h).not.toContain('En el mapa');
  });
});

describe('tira del grupo: mercenarios', () => {
  it('bajo cada integrante, sangrados, los mercenarios que manda con el escudo de su rango, nombre y nivel (Víctor 16-12)', () => {
    const s: Social = { ...vacio, grupo: { id: 'g', liderId: 'yo', solicitudes: [], miembros: [miembro('yo', { mercenarios: [{ id: 'm1', nombre: 'Lykos', nivel: 7, rango: 3 }] }), miembro('ana')] } };
    const h = htmlTiraDelGrupo(s, e);
    expect(h.match(/class="compania-merc"/g)).toHaveLength(1);
    // va justo detrás de la ficha de su comandante, antes de la siguiente
    expect(h.indexOf('Lykos')).toBeGreaterThan(h.indexOf('>YO'));
    expect(h.indexOf('Lykos')).toBeLessThan(h.indexOf('>ANA'));
    expect(h).toContain('merc-insignia');
    expect(h).toContain('Nv 7');
  });
});

describe('avisos sociales', () => {
  it('sin nada pendiente, vacío', () => {
    expect(htmlAvisosSociales(vacio, e)).toBe('');
  });
  it('una placa por invitación y por solicitud de entrada, con anillo y Aceptar/Rechazar', () => {
    const s: Social = { ...conGrupo('yo', 2, [{ id: 'tero', nombre: 'Tero', nivel: 6, faltaMs: 41_000 }]), invitaciones: [{ grupoId: 'g9', deId: 'k', deNombre: 'Kal <b>', faltaMs: 44_000 }] };
    const h = htmlAvisosSociales(s, e);
    expect(h.match(/class="compania-aviso-placa"/g)).toHaveLength(2);
    expect(h).toContain('data-aviso-invitacion="g9" data-si="1"');
    expect(h).toContain('data-aviso-solicitud="tero" data-si="0"');
    expect(h).toContain('data-falta-ms="44000"');
    expect(h).toContain('--dur:44000ms');
    expect(h).toContain('Kal &#60;b&#62;');
  });
});
