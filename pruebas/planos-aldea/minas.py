# Los trazados de las aldeas de minerales (Víctor, 2026-12-21: la A y la B2, de nivel 1 a 3, mina y cantera), con los modelos y la lectura
# táctica de plano.py y un relieve por celdas (roca, explanada, rampas). Con --escena, además, lo que lee la escena de la batalla
# (`src/batalla/campo/<mina|cantera>-<a|b>-<nivel>.json`: el mapa de celdas, las rampas, las banderas, los suministros neutrales y lo de las parcelas).
# Uso: python minas.py <mina-a|mina-b> <carpeta> [nivel] [mina|cantera] [--escena]
import json, re, math, random, hashlib, heapq, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
NOMBRE, OUT = sys.argv[1], sys.argv[2]
NV = int(sys.argv[3]) if len(sys.argv) > 3 else 3; TIPO = sys.argv[4] if len(sys.argv) > 4 else 'mina'
SALIDA = f"{TIPO}-{NOMBRE.split('-')[1]}{NV}"
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'plano.py'), encoding='utf8').read()
T = 3
OC, OF, NC, NF = 22, 20, 44, 40  # la rejilla: columnas c = i - OC, filas f = k - OF

# ── herramientas de dibujo del mapa, en celdas
G = {}
def put(c, f, g, sobre='.'):
    if G.get((c, f), '.') in sobre: G[(c, f)] = g
def linea(pts, g='=', sobre='.~'):
    """Una calle por los puntos, de celda en celda (4-vecinas)."""
    for (c0, f0), (c1, f1) in zip(pts, pts[1:]):
        n = max(abs(c1 - c0), abs(f1 - f0)) * 2 + 1
        prev = None
        for k in range(n + 1):
            c = round(c0 + (c1 - c0) * k / n); f = round(f0 + (f1 - f0) * k / n)
            if prev and prev[0] != c and prev[1] != f: put(c, prev[1], g, sobre)
            put(c, f, g, sobre); prev = (c, f)
def dentro(poly, x, y):
    r = False
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if (y0 > y) != (y1 > y) and x < x0 + (y - y0) * (x1 - x0) / (y1 - y0): r = not r
    return r
def mancha(poly, g, sobre='.'):
    for c in range(-OC, NC - OC):
        for f in range(-OF, NF - OF):
            if dentro(poly, c + .5, f + .5): put(c, f, g, sobre)
def casas(pts, lados=(1, -1), cada=(1, 1, 0), desde=0):
    """Casas en hilera a los lados de un tramo de calle: una por celda, con huecos (los 0 de `cada`)."""
    celdas = []
    for (c0, f0), (c1, f1) in zip(pts, pts[1:]):
        n = max(abs(c1 - c0), abs(f1 - f0))
        for k in range(n + 1): celdas.append((round(c0 + (c1 - c0) * k / max(n, 1)), round(f0 + (f1 - f0) * k / max(n, 1))))
    vistos = set()
    for i, (c, f) in enumerate(celdas[desde:]):
        if not cada[i % len(cada)]: continue
        for s in lados:
            for dc, df in ((0, s), (s, 0)):
                q = (c + dc, f + df)
                if G.get(q, '.') == '.' and G.get((c, f)) == '=' and q not in vistos:
                    G[q] = 'H'; vistos.add(q); break
def bloque(c, f, w, h, g):
    for a in range(w):
        for b in range(h): G[(c + a, f + b)] = g
RH = {}
def rampa(celdas, a, b):
    n = len(celdas)
    for k, q in enumerate(celdas): G[q] = 'r'; RH[q] = a + (b - a) * (k + 1) / (n + 1)
CAMPS = {}; SUMS = []; MEDIDAS = []; NOTAS = {}
def explanada_de_suministro(x, y):
    """El suministro de la explanada, en (x, y) celdas: todo su círculo de toma (25 m y 5 de margen) arriba, en explanada (Víctor, 2026-12-21:
    se tomaba desde abajo). Lo que cae dentro (campo, roca, una bocamina) pasa a explanada; cada bocamina que cae, a la pared más cercana de fuera."""
    R = 25 / 13.65 + 0.35
    dentro = lambda c, f: math.hypot(max(c - x, 0, x - c - 1), max(f - y, 0, y - f - 1)) < R
    caen = 0
    for c in range(math.floor(x - R) - 1, math.floor(x + R) + 2):
        for f in range(math.floor(y - R) - 1, math.floor(y + R) + 2):
            if dentro(c, f) and G.get((c, f), '.') in '.#M': caen += G.get((c, f)) == 'M'; G[(c, f)] = 'e'
    for _ in range(caen):
        pared = [q for q, g in G.items() if g == '#' and not dentro(*q) and any(G.get((q[0] + a, q[1] + b)) == 'e' for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0)))]
        G[min(pared, key=lambda q: (q[0] + .5 - x) ** 2 + (q[1] + .5 - y) ** 2)] = 'M'
    SUMS.append((x, y))

def campamento(lado, c, f, puerta):
    """El campamento de un bando: la bandera en (c, f), delante de la puerta; el recinto, 12 ul de lado, detrás, mirando por `puerta` (dc, df)."""
    CAMPS[lado] = ((c, f), puerta)

# ── los trazados
PARAM = dict(roca=6.0, foso=-4.0, tajo=0.0, banco=3.0)
if NOMBRE == 'mina-a':
    NOTAS['t'] = 'Mina A · los campamentos en L, la X en el cruce del borde'
    NOTAS['d'] = 'La cresta se mete entre los dos campamentos: cada bando llega por su pasillo y la explanada, en medio, mira a los dos. Quien la tome ve venir al otro; quien vaya a la X la deja a un lado.'
    mancha([(3, -20), (22, -20), (22, -3), (16, -2), (11, -4), (8, -8), (4, -10), (2, -14)], '#')
    mancha([(8.2, -8.6), (11.4, -5.0), (13.6, -4.4), (12.6, -3.0), (10.4, -3.6), (7.2, -7.6)], 'e', '#')
    for q in ((7, -9), (7, -8), (13, -3), (12, -3)): G[q] = 'e'
    # la explanada, de tres celdas de ancho hacia la roca: de escalón en escalón se pasa por un lado de celda (no por una esquina), y con las
    # bocaminas y los montones aún queda el ancho de una calle
    for (c, f), g in list(G.items()):
        if g == 'e':
            for q in ((c + 1, f), (c, f - 1), (c + 1, f - 1)):
                if G.get(q) == '#': G[q] = 'e'
    rampa([(5, -9), (6, -9)], 0, 2); rampa([(12, -1), (12, -2)], 0, 2); G[(14, -3)] = '#'  # la de la derecha, de cara al campo, lejos de la pared
    G[(10, -9)] = 'M'; G[(12, -7)] = 'M'; G[(14, -5)] = 'M'
    for q in ((9, -7), (11, -5)): G[q] = 'o'
    linea([(0, -19), (0, -14), (1, -10), (1, -2)]); linea([(21, 3), (15, 2), (9, 1), (1, 0)])
    linea([(1, -10), (4, -9), (6, -9)], '='); linea([(12, 1), (12, 0)], '=')
    linea([(-1, 1), (-1, 5), (-5, 8), (-11, 8), (-13, 4), (-11, 0), (-6, -1), (-2, -1)])
    linea([(0, 1), (3, 5), (8, 7), (14, 6), (17, 3)])
    linea([(-2, -1), (-5, -5), (-4, -11), (0, -14)])
    casas([(1, -9), (1, -2)], cada=(1, 1, 0)); casas([(9, 1), (2, 0)], cada=(1, 0, 1)); casas([(-1, 2), (-1, 5), (-5, 8), (-10, 8)], cada=(1, 1, 0))
    casas([(-6, -1), (-2, -1)], lados=(-1,), cada=(1,)); casas([(3, 5), (8, 7)], lados=(1,), cada=(1, 0))
    bloque(2, 2, 1, 2, 'A'); G[(4, -8)] = 'h'
    mancha([(4, 9), (10, 9), (12, 12), (5, 12)], 'T'); mancha([(-9, -9), (-6, -9), (-6, -6), (-9, -6)], 'T')
    bloque(-14, 1, 2, 2, 'C')
    linea([(0, -19), (0, -20)])
    campamento('defensor', 0, -20, (0, 1)); campamento('atacante', 21, 3, (-1, 0))
    # el neutral del corral, en la aldea, al oeste de la X (Víctor, 2026-12-21: junto al corral quedaba «muy apartado»)
    SUMS += [(-4.5, 3.5)]; explanada_de_suministro(12.0, -6.0)
    MEDIDAS += [((5, -9.5), (5, -8.5)), ((11.5, -1.5), (12.5, -1.5))]
elif NOMBRE == 'mina-b':
    NOTAS['t'] = 'Mina B · la roca atravesada parte la aldea; la mina, fuera'
    NOTAS['d'] = 'Una roca larga cruza la aldea y deja dos pasillos que se juntan junto a la X: el del norte, corto y abierto; el del sur, más largo y a cubierto. La mina queda fuera, al pie de su cresta, con una rampa hacia cada pasillo: ir a por el suministro de la mina aparta del camino a la X.'
    mancha([(3, -4), (9, -6), (12, -5), (14, -2), (12, 2), (9, 3), (3, 2)], '#')  # la punta, fuera de la zona de despliegue del atacante
    mancha([(-22, -20), (12, -20), (10, -15), (4, -12), (-4, -12), (-12, -12), (-18, -14), (-22, -13)], '#')
    for c in range(-12, 4):
        for f in (-12, -11): G[(c, f)] = '#'
    for c in range(-8, 1):
        for f in (-11, -10): G[(c, f)] = 'e'
    for q in ((-7, -10), (-3, -11), (0, -11)): G[q] = 'o'
    G[(-7, -12)] = 'M'; G[(-4, -12)] = 'M'; G[(-1, -12)] = 'M'
    # las rampas, de frente al campo desde los extremos de la explanada (no a lo largo de la pared); donde iban antes, roca
    rampa([(-8, -8), (-8, -9)], 0, 2); rampa([(0, -8), (0, -9)], 0, 2)
    for q in ((-10, -10), (-9, -10), (1, -10), (2, -10)): G[q] = '#'
    linea([(1, -1), (3, -6), (9, -8), (15, -7), (19, -3), (19, 0)]); linea([(1, 0), (3, 4), (9, 5), (14, 4), (19, 1)])
    linea([(3, -6), (3, -7), (0, -7)]); linea([(-8, -3), (-11, -6), (-11, -7), (-8, -7)])
    linea([(-1, 1), (-4, 6), (-6, 12), (-10, 15), (-9, 19)]); linea([(-2, -1), (-8, -3), (-14, -2), (-20, 0)])
    linea([(-4, 6), (-9, 7), (-14, 4), (-14, -2)])
    casas([(3, 4), (9, 5), (16, 4)], lados=(1,), cada=(1, 1, 0)); casas([(3, -6), (9, -8)], lados=(-1,), cada=(1, 0, 1))
    casas([(-1, 1), (-4, 6), (-6, 12)], cada=(1, 1, 0)); casas([(-2, -1), (-8, -3), (-12, -2)], cada=(1, 0, 1))
    bloque(-2, 2, 1, 2, 'A'); G[(5, -9)] = 'h'; G[(-12, -8)] = 'h'
    mancha([(-12, 8), (-8, 9), (-8, 12), (-12, 12)], 'T'); mancha([(9, 8), (14, 8), (14, 11), (9, 11)], 'T')
    bloque(-17, 3, 2, 2, 'C')
    campamento('atacante', 20, 0, (-1, 0)); campamento('defensor', *((-9, 19) if NV == 3 else (-10, 16)), (0, -1))
    # el neutral del corral, en la aldea, al sur de la X, a igual camino de los dos campamentos (que en el 3 cambia el del defensor)
    SUMS += [(1.5, 4.5) if NV < 3 else (4.5, 8.5)]; explanada_de_suministro(-3.5, -11.0)
    MEDIDAS += [((-8.5, -8.5), (-7.5, -8.5)), ((-0.5, -8.5), (0.5, -8.5))]
elif NOMBRE == 'cantera-c':
    NOTAS['t'] = 'Cantera C · el tajo, atajo entre los dos campamentos'
    NOTAS['d'] = 'La aldea se estira por el camino que rodea el cerro. El tajo lo corta en diagonal: es el único atajo entre los dos lados, y lleva al suministro neutral, pero no a la X. ¿Rodear por la aldea o meterse en el cañón?'
    mancha([(2, -20), (22, -20), (22, 1), (16, 1), (9, -3), (4, -8), (2, -13)], '#')
    for k in range(0, 14):
        c, f = 6 + k, -16 + k
        for d in (0, 1, 2): G[(c + d, f)] = 't'
    for q in [(2, -16), (3, -16), (4, -16), (5, -16)] + [(c, f) for c in (19, 20, 21) for f in (-2, -1, 0)]: G[q] = 't'
    for q in ((7, -15), (11, -11), (15, -7), (18, -4)): G[q] = 's'
    linea([(0, -19), (0, -16), (5, -16), (6, -16)]); linea([(21, -1), (21, -2), (20, -2)])
    linea([(0, -16), (0, -8), (1, -2)]); linea([(21, -1), (21, 3), (14, 4), (6, 2), (1, 0)])
    linea([(-1, 1), (-3, 6), (-9, 8), (-14, 5), (-13, 0), (-8, -2), (-2, -1)])
    linea([(0, -8), (-5, -9), (-9, -6), (-8, -2)])
    casas([(0, -14), (0, -8), (1, -2)], cada=(1, 1, 0)); casas([(21, 3), (14, 4), (6, 2), (2, 0)], cada=(1, 1, 0))
    casas([(-1, 2), (-3, 6), (-9, 8)], cada=(1, 0, 1)); casas([(-5, -9), (-9, -6)], lados=(1,), cada=(1, 0))
    bloque(2, -6, 1, 2, 'A')
    mancha([(-14, -12), (-10, -12), (-10, -9), (-14, -9)], 'T'); mancha([(8, 8), (14, 8), (14, 11), (8, 11)], 'T')
    bloque(-15, 1, 2, 2, 'C')
    linea([(16, 6), (16, 4)])
    campamento('defensor', 0, -19, (0, 1)); campamento('atacante', 16, 6, (0, -1))
    SUMS += [(-12.5, 3.5), (13.0, -8.5)]
    MEDIDAS += [((3.5, -16), (3.5, -15)), ((10.75, -10.75), (12.25, -12.25)), ((19, -1.5), (22, -1.5))]
elif NOMBRE == 'cantera-d':
    NOTAS['t'] = 'Cantera D · la X en el fondo del tajo'
    NOTAS['d'] = 'La X está abajo, en el fondo de la cantera, 18 m bajo la aldea: solo se baja por tres rampas. Quien está en el borde ve el fondo entero; quien baja no tiene cobertura salvo los sillares. ¿Bajar o cerrar las rampas desde arriba?'
    PARAM['foso'] = -4.0
    mancha([(-6, -5), (4, -6), (8, -2), (7, 5), (-2, 7), (-7, 3)], 't')
    rampa([(8, -1), (7, -1), (6, -1), (5, -1)], 0, -4); rampa([(-2, 8), (-2, 7), (-2, 6), (-2, 5)], 0, -4); rampa([(-4, -7), (-4, -6), (-4, -5), (-4, -4)], 0, -4)
    for q in ((-3, -2), (3, 2), (2, -3), (-3, 3)): G[q] = 's'
    linea([(9, -1), (14, -2), (21, 0)]); linea([(-2, 9), (-3, 14), (-1, 19)]); linea([(-9, -8), (-12, -12), (-11, -18)])
    linea([(9, -1), (9, -8), (2, -9), (-9, -8)]); linea([(-9, -8), (-11, -2), (-8, 6), (-2, 9)]); linea([(-2, 9), (5, 9), (10, 5), (9, -1)])
    casas([(9, -1), (9, -8), (2, -9), (-9, -8)], cada=(1, 1, 0)); casas([(-9, -8), (-11, -2), (-8, 6), (-2, 9)], cada=(1, 0, 1)); casas([(-2, 9), (5, 9), (10, 5)], cada=(1, 1, 0))
    bloque(11, -6, 1, 2, 'A')
    mancha([(13, 6), (18, 6), (18, 10), (13, 10)], 'T'); mancha([(-18, 4), (-14, 4), (-14, 8), (-18, 8)], 'T')
    bloque(-16, -12, 2, 2, 'C')
    campamento('atacante', 20, 0, (-1, 0)); campamento('defensor', -1, 19, (0, -1))
    SUMS += [(-14.5, -9.5), (12.5, 12.5)]
    MEDIDAS += [((6.5, -1.5), (6.5, -0.5)), ((-2.5, 6.5), (-1.5, 6.5)), ((-4, -5.5), (-3, -5.5))]
for q in [(-1, -1), (0, -1), (-1, 0), (0, 0)]: G[q] = 'X'
# por nivel: las casas más cerca de la X (la mitad, tres cuartos, todas), 1-3 bocaminas o frentes de corte, hornos desde el 2 (la cantera, sin horno)
_cas = sorted([q for q, g in G.items() if g == 'H'], key=lambda q: (q[0] + .5) ** 2 + (q[1] + .5) ** 2)
NCASAS = round(len(_cas) * {1: .5, 2: .75, 3: 1}[NV])
for q in _cas[NCASAS:]: G[q] = '.'
_m = sorted([q for q, g in G.items() if g == 'M'])
_keep = {1: [_m[len(_m) // 2]], 2: [_m[0], _m[-1]], 3: _m}[NV]
for q in _m:
    if q not in _keep: G[q] = '#'
_h = sorted([q for q, g in G.items() if g == 'h'])
for k, q in enumerate(_h):
    if TIPO == 'cantera' or k >= NV - 1: G[q] = '.'
if NV < 3:
    # la red de calles, recortada: lejos de la X solo quedan, de camino de carro, las que llevan de cada campamento y de cada suministro a la X
    from collections import deque
    paso_ = lambda q: G.get(q, '.') in '=~reo'
    metaX = {q for q in G if paso_(q) and any(G.get((q[0] + a, q[1] + b)) == 'X' for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0)))}
    prev_ = {q: None for q in metaX}; cola = deque(metaX)
    while cola:
        q = cola.popleft()
        for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            n_ = (q[0] + a, q[1] + b)
            if n_ not in prev_ and paso_(n_): prev_[n_] = q; cola.append(n_)
    hace_falta = set()
    def subir(q):
        while q is not None and q not in hace_falta: hace_falta.add(q); q = prev_.get(q)
    for (c, f), _ in CAMPS.values(): subir((c, f))
    for x, y in SUMS:
        cerca_ = [q for q in prev_ if abs(q[0] + .5 - x) <= 2.5 and abs(q[1] + .5 - y) <= 2.5]
        if cerca_: subir(min(cerca_, key=lambda q: (q[0] + .5 - x) ** 2 + (q[1] + .5 - y) ** 2))
    R_ = {1: 7, 2: 11}[NV]
    for q, g in list(G.items()):
        if g == '=' and (q[0] + .5) ** 2 + (q[1] + .5) ** 2 > R_ ** 2: G[q] = '~' if q in hace_falta else '.'
if NV == 1:
    _o = sorted([q for q, g in G.items() if g == 'o'])
    for q in _o[1:]: G[q] = 'e'
if TIPO == 'cantera':
    NOTAS['t'] = NOTAS['t'].replace('Mina A', 'Cantera A').replace('Mina B', 'Cantera B2').replace('la mina, fuera', 'la cantera, fuera')
    NOTAS['d'] = NOTAS['d'].replace('la explanada, en medio', 'la explanada de la cantera, en medio').replace('La mina queda fuera', 'La cantera queda fuera').replace('suministro de la mina', 'suministro de la cantera')
else:
    NOTAS['t'] = NOTAS['t'].replace('Mina B ·', 'Mina B2 ·')
NOTAS['t'] += f' · nivel {NV}'

# ── el mapa y lo que plano.py espera
F = [[G.get((i - OC, k - OF), '.') for i in range(NC)] for k in range(NF)]
FC = [row[:] for row in F]
TERR = set('#ertsbMoh')
for k in range(NF):
    for i in range(NC):
        if F[k][i] in TERR or F[k][i] in 'TGL': F[k][i] = '.'
rnd = random.Random(7)
arboles = [((c + rnd.random()) * T, (f + rnd.random()) * T, 1) for (c, f), g in G.items() if g == 'T' for _ in range(2)]
edificios = [{'edificioId': 'x', 'tipo': 'granja', 'posicion': {'x': 0, 'y': 0}, 'ancho': 6, 'alto': 6}]
vistoC = set()
for (c, f), g in sorted(G.items()):
    if g == 'C' and (c, f) not in vistoC:
        w = 1; h_ = 1
        while G.get((c + w, f)) == 'C': w += 1
        while G.get((c, f + h_)) == 'C': h_ += 1
        for a in range(w):
            for b in range(h_): vistoC.add((c + a, f + b))
        edificios.append({'edificioId': 'c', 'tipo': 'corral', 'posicion': {'x': (c + w / 2) * T, 'y': (f + h_ / 2) * T}, 'ancho': w * T, 'alto': h_ * T})
recintos = []; banderas = {}
for lado, ((c, f), (dc, df)) in CAMPS.items():
    bx, by = (c + .5) * T, (f + .5) * T; banderas[lado] = (bx, by)
    cx, cy = bx - dc * 9, by - df * 9
    cel = []
    for a in range(-2, 3):
        for b in range(-2, 3):
            if max(abs(a), abs(b)) != 2: continue
            x, y = cx + a * 3, cy + b * 3
            puerta = (a * dc + b * df == 2) and abs(a * df - b * dc) <= 0  # el centro del lado que mira a la aldea
            cel.append({'x': x, 'y': y, 'clase': 'puerta' if puerta else 'muro'})
    recintos.append({'celdas': cel})
suministros = []
for lado in ('atacante', 'defensor'):
    (c, f), (dc, df) = CAMPS[lado]; suministros.append(((c + .5) * T - dc * 9 + df * 4, (f + .5) * T - df * 9 + dc * 4))
suministros += [(x * T, y * T) for x, y in SUMS]
D = {'edificios': edificios, 'calles': [], 'caminos': [{'x': c * T, 'y': f * T} for (c, f), g in G.items() if g == '~'], 'recintos': recintos, 'arboles': arboles, 'vallas': [], 'atrezo': [], 'cerca': [],
     'banderas': {k: list(v) for k, v in banderas.items()}, 'suministros': [list(s) for s in suministros]}

# ── el relieve por celdas: altura y clase de cada una; las rampas, resueltas entre sus vecinas
CL = {'#': 3, 'M': 3, 'e': 1, 'o': 1, 'r': 2, 't': 4, 's': 4, 'b': 5}
Hc = np.zeros((NF, NC)); Lc = np.zeros((NF, NC), dtype=np.int8)
for k in range(NF):
    for i in range(NC):
        g = FC[k][i]; Lc[k, i] = CL.get(g, 0)
        Hc[k, i] = {'#': PARAM['roca'], 'M': PARAM['roca'], 'e': 2, 'o': 2, 't': PARAM['foso'] if NOMBRE == 'cantera-d' else PARAM['tajo'], 's': PARAM['foso'] if NOMBRE == 'cantera-d' else PARAM['tajo'], 'b': PARAM['banco']}.get(g, 0)
for (c, f), v in RH.items(): Hc[f + OF, c + OC] = v
Hb = Hc.copy()
for k in range(NF):
    for i in range(NC):
        if Lc[k, i] == 3:
            v = [Hc[k + a, i + b] for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0)) if 0 <= k + a < NF and 0 <= i + b < NC and Lc[k + a, i + b] in (1, 2)]
            if v: Hb[k, i] = max(v)
def celda_de(x, y): return int(math.floor(y / T)) + OF, int(math.floor(x / T)) + OC
def altura_en(x, y):
    k, i = celda_de(x, y)
    if not (0 <= k < NF and 0 <= i < NC): return 0.0, 0
    return float(Hc[k, i]), int(Lc[k, i])
COL_REL = {1: (196, 188, 168) if TIPO == 'cantera' else (178, 158, 118), 2: (186, 164, 122), 3: (150, 136, 112), 4: (204, 198, 184), 5: (178, 170, 150)}
def relieve(L):
    n = L.W // 3
    ys, xs = np.mgrid[0:n, 0:n].astype(float)
    X = (xs * 3 - L.ox) / L.S; Y = (ys * 3 - L.oy) / L.S
    wx = X + 0.9 * np.sin(Y * .41 + X * .13) + .5 * np.sin(Y * 1.1 - X * .7); wy = Y + 0.9 * np.sin(X * .37 - Y * .17) + .5 * np.sin(X * .9 + Y * .6)
    K = np.clip(np.floor(wy / T).astype(int) + OF, 0, NF - 1); I = np.clip(np.floor(wx / T).astype(int) + OC, 0, NC - 1)
    lab = Lc[K, I]; H = Hc[K, I].copy()
    # en las rampas, la altura de corrido (bilineal entre centros de celda)
    fx = X / T - .5 + OC; fy = Y / T - .5 + OF; i0 = np.clip(np.floor(fx).astype(int), 0, NC - 2); k0 = np.clip(np.floor(fy).astype(int), 0, NF - 2)
    tx = np.clip(fx - i0, 0, 1); ty = np.clip(fy - k0, 0, 1)
    bil = Hb[k0, i0] * (1 - tx) * (1 - ty) + Hb[k0, i0 + 1] * tx * (1 - ty) + Hb[k0 + 1, i0] * (1 - tx) * ty + Hb[k0 + 1, i0 + 1] * tx * ty
    H = np.where(lab == 2, bil, H)
    H = np.where(lab == 3, H + 0.25 * np.sin(X * .31 + Y * .23) + 0.6 * np.clip(np.sin(X * .07 - Y * .05), 0, 1), H)
    paso = 3 / L.S
    gy, gx = np.gradient(H, paso)
    sh = 0.92 + 0.28 * np.tanh(-(gx * 0.6 + gy * 0.6) * 0.9)
    rgb = np.zeros((n, n, 3))
    for k, col in COL_REL.items(): rgb[lab == k] = col
    rgb *= sh[..., None]
    nivel_ = np.floor(H * 1.5)
    borde = np.zeros((n, n), bool); borde[:, :-1] |= nivel_[:, :-1] != nivel_[:, 1:]; borde[:-1, :] |= nivel_[:-1, :] != nivel_[1:, :]
    salto = np.zeros((n, n)); salto[:, :-1] = np.abs(H[:, :-1] - H[:, 1:]); salto[:-1, :] = np.maximum(salto[:-1, :], np.abs(H[:-1, :] - H[1:, :]))
    rgb[borde & (salto < 0.5) & (lab > 0)] *= 0.74
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((L.W, L.W), Image.BILINEAR)
    mask = Image.fromarray(((lab > 0) * 255).astype(np.uint8)).resize((L.W, L.W), Image.BILINEAR)
    L.im.paste(img, (0, 0), mask); L.d = ImageDraw.Draw(L.im, 'RGBA')
    caida = np.zeros((n, n), bool)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        Hn = np.roll(np.roll(H, dy, 0), dx, 1); caida |= (H - Hn) > 0.8
    caida[0, :] = caida[-1, :] = caida[:, 0] = caida[:, -1] = False
    yy, xx = np.nonzero(caida)
    for y, x in zip(yy, xx): L.d.rectangle([x * 3 - 2 * L.SS, y * 3 - 2 * L.SS, x * 3 + 2 * L.SS, y * 3 + 2 * L.SS], fill=(58, 44, 34))
    for j, (y, x) in enumerate(zip(yy, xx)):
        if j % 5: continue
        g = math.hypot(gx[y, x], gy[y, x]) or 1
        L.d.line([(x * 3, y * 3), (x * 3 - gx[y, x] / g * 9 * L.SS, y * 3 - gy[y, x] / g * 9 * L.SS)], fill=(58, 44, 34), width=2 * L.SS)
def montones(L):
    r_ = random.Random(3)
    for (c, f), g in G.items():
        x, y = (c + .5) * T, (f + .5) * T
        if g == 'M' and TIPO == 'cantera':
            # el frente de corte: la pared escalonada, a bancos, en el lado que da a la explanada
            for dc, df in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                if G.get((c + dc, f + df)) in ('e', 'o'):
                    a = math.atan2(df, dc); p = rot(x + dc * 1.5, y + df * 1.5, a - math.pi / 2)
                    for k, (w, d0) in enumerate(((3.4, 0), (2.6, -.7), (1.8, -1.4))):
                        L.poly([p(-w / 2, d0), p(w / 2, d0), p(w / 2, d0 - .7), p(-w / 2, d0 - .7)], (222 - k * 14, 214 - k * 14, 196 - k * 14), C['borde'], 1)
                    break
        elif g == 'M':
            # la bocamina, en el lado de la celda que da a la explanada
            for dc, df in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                if G.get((c + dc, f + df)) in ('e', 'o'):
                    a = math.atan2(df, dc); p = rot(x + dc * 1.5, y + df * 1.5, a - math.pi / 2)
                    L.poly([p(-1.1, 0), p(1.1, 0), p(0.8, -1.3), p(-0.8, -1.3)], (34, 28, 26), C['borde'], 1)
                    for u in (-1.0, 1.0): L.line([p(u, 0), p(u * .75, -1.3)], C['madera'], .22)
                    L.line([p(-1.1, -1.25), p(1.1, -1.25)], C['madera'], .25); break
        elif g == 'o' and TIPO == 'cantera':
            p = rot(x, y, r_.random() * 3)
            for du, dv in ((-.7, -.4), (.6, -.4), (0, .3), (-.1, -.4)):
                L.poly([p(du - .55, dv - .28), p(du + .55, dv - .28), p(du + .55, dv + .28), p(du - .55, dv + .28)], (226, 220, 204), C['borde'], 1)
            cx, cy = x + 1.0, y + .8
            for a in (0.4, 2.0, 3.6): L.line([(cx, cy), (cx + 1.2 * math.cos(a), cy + 1.2 * math.sin(a))], C['madera'], .16)
        elif g == 'o':
            for j, (u, v) in enumerate(((-.6, -.5), (.7, .4))):
                rr = .95 + r_.random() * .3; col, colB = ((70, 66, 64), (40, 38, 36)) if j else ((150, 84, 50), (100, 54, 32))
                L.circ(x + u + .15, y + v + .15, rr, (90, 80, 64)); L.circ(x + u, y + v, rr, col, colB, 1)
                for _ in range(4): L.circ(x + u + r_.uniform(-.5, .5), y + v + r_.uniform(-.5, .5), .16, colB)
        elif g == 'e' and r_.random() < .35: carro(L, x, y, r_.random() * 3)
        elif g == 'h':
            L.circ(x + .6, y, 1.2, (168, 92, 52), C['borde'], 1); L.circ(x + .6, y, .5, (60, 30, 20)); L.circ(x + .6, y, .22, (240, 150, 60))
            tejado(L, x - 1.0, y, math.pi / 2, 2.4, 1.1)
        elif g == 's':
            a = r_.random() * 3; p = rot(x, y, a)
            for du, dv in ((-.6, 0), (.65, 0), (0, .62)):
                L.poly([p(du - .55, dv - .28), p(du + .55, dv - .28), p(du + .55, dv + .28), p(du - .55, dv + .28)], (226, 220, 204), C['borde'], 1)
            carro(L, x + 1.2, y - 1.0, a + 1)

# ── plano.py, con lo de la rejilla grande, la X en un cruce y el relieve
body = SRC[SRC.index('at = lambda c, f'):SRC.index('# ── para la escena')]
rep = [("    for q in paso_parcela:\n        if plan[dueno[q]][0] == 'paso'", "    for q in paso_parcela:\n        if abs(q[0]) + abs(q[1]) <= 9 and plan[dueno[q]][0] == 'paso'"),
       ("F[f + 7][c + 8] if 0 <= f + 7 < len(F) and 0 <= c + 8 < len(F[0])", f"F[f + {OF}][c + {OC}] if 0 <= f + {OF} < len(F) and 0 <= c + {OC} < len(F[0])"),
       ("for f in range(-7, len(F) - 7) for c in range(-8, len(F[0]) - 8)", f"for f in range(-{OF}, len(F) - {OF}) for c in range(-{OC}, len(F[0]) - {OC})"),
       ("nucleo = lambda c, f: abs(c + 0.5) <= 6 and abs(f + 0.5) <= 6", "nucleo = lambda c, f: True"),
       ("def escena(L, parcelas=False):\n    calles_y_caminos(L)", "def escena(L, parcelas=False):\n    relieve(L)\n    calles_y_caminos(L)"),
       ("    for q in cercas_fuera + cercas_huerto: cerca(L, *q)", "    montones(L)\n    for q in cercas_fuera + cercas_huerto: cerca(L, *q)"),
       ("for (c, f) in cells:\n    if at(c, f) == 'A': bloq.add((c, f))", "for (c, f) in cells:\n    if at(c, f) == 'A' or G.get((c, f)) in ('h',): bloq.add((c, f))"),
       ("def coste(q):\n    if q in bloq: return None", "ALT = {}\ndef alt(q):\n    if q not in ALT: ALT[q] = altura_en(q[0] * T + 1.5, q[1] * T + 1.5)\n    return ALT[q]\ndef coste(q):\n    if q in bloq or alt(q)[1] == 3: return None"),
       ("            k = coste(n)\n            if k is None: continue", "            k = coste(n)\n            if k is None or abs(alt(n)[0] - alt(q)[0]) > 1.05: continue"),
       ("meta = {q for q in cells if anillo(*q) and at(*q) == '='}", "META = meta = {q for q in cells if at(*q) != 'X' and any(at(q[0] + a, q[1] + bb) == 'X' for a, bb in DIR4) and coste(q) is not None}"),
       ("if abs(n[0]) > 20 or abs(n[1]) > 20 or n in prohibido", f"if not (-{OC} <= n[0] < {NC - OC} and -{OF} <= n[1] < {NF - OF}) or n in prohibido"),
       ("def ruta(desde, prohibido=frozenset()):", "def ruta(desde, prohibido=frozenset(), meta=None):\n    meta = meta or META"), ("        r1 = ruta(q0)\n", "        r1 = ruta(q0); LARGO[lado] = sum(1 for _ in r1) * T * 4.55\n"),
       ("    # accesos al anillo de la X: flechas blancas cortas", """    sx, sy = D['suministros'][-1]; qs = (math.floor(sx / T), math.floor(sy / T)); mS = {(qs[0] + a, qs[1] + bb) for a in (-1, 0, 1) for bb in (-1, 0, 1) if coste((qs[0] + a, qs[1] + bb)) is not None}
    for lado, col in (('atacante', ROJO), ('defensor', AZUL)):
        x, y = D['banderas'][lado]; rr = ruta((math.floor(x / T), math.floor(y / T)), frozenset(), mS)
        flecha(L, suave([(c * T + 1.5, f * T + 1.5) for c, f in rr] + [(sx, sy)]), col + (170,), True, 3)
    fm = ImageFont.truetype('arialbd.ttf', 13 * L.SS)
    for a, bb in MEDIDAS:
        a = (a[0] * T, a[1] * T); bb = (bb[0] * T, bb[1] * T); L.line([a, bb], (20, 120, 40), .3)
        for p in (a, bb): L.circ(*p, .4, (20, 120, 40))
        m = math.dist(a, bb) * 4.55; px, py = L.P((a[0] + bb[0]) / 2 + 1.2, (a[1] + bb[1]) / 2 - 1.2)
        L.d.text((px, py), (f'{m:.2f} m' if m < 14 else f'{m:.1f} m').replace('.', ','), fill=(20, 120, 40), font=fm, stroke_width=2 * L.SS, stroke_fill=(255, 255, 255))
    # accesos al anillo de la X: flechas blancas cortas"""),
       ("    x0, y0 = 10 * L.SS, L.W - 120 * L.SS\n    L.d.rectangle([x0, y0, x0 + 360 * L.SS, L.W - 10 * L.SS]", "    x0, y0 = esquina(L)\n    L.d.rectangle([x0, y0, x0 + 430 * L.SS, y0 + 194 * L.SS]"),
       ("('Discontinuo: el rodeo, que entra por otra esquina', AZUL)", "('Discontinuo: el rodeo, que llega a la X por otra calle', AZUL)"),
       ("('Flechas blancas: entradas al anillo de la X', (90, 90, 90))", "('Flechas blancas: calles que llegan a la X', (90, 90, 90))"),
       ("                                  ('Verde: bosquecillo, cobertura', (30, 110, 30))]):", "                                  ('Verde: bosquecillo, cobertura', (30, 110, 30)), ('Fino discontinuo: a un suministro neutral', (110, 80, 60)), ('Raya verde: ancho de rampa o boca, de través', (20, 120, 40)),\n                                  ('Línea oscura con dientes: muro de roca, no se cruza', (58, 44, 34)), (f'A la X por camino: rojo {LARGO[\"atacante\"]:.0f} m, azul {LARGO[\"defensor\"]:.0f} m', (40, 40, 40))]):"),
       ]
for a, b in rep:
    assert body.count(a) == 1, a[:70]; body = body.replace(a, b)
out = os.path.join(OUT, '')
body = body.replace("out = os.path.join(sys.argv[2] if len(sys.argv) > 2 else '.', '')\n", '')
body = re.sub(r"L = Lienzo\(19\).*\n", '', body)
body = body.replace("L = Lienzo(8.4); escena(L); iconos(L); L.guardar(out + f'{PRE[0]}{NIVEL}-modelos.png')", "L = Lienzo(6.2); escena(L); iconos(L); titulo(L); L.guardar(out + f'{SALIDA}-modelos.png')")
body = body.replace("L = Lienzo(8.4); tactica(L); L.guardar(out + f'{PRE[0]}{NIVEL}-tactica.png')", "L = Lienzo(6.2); tactica(L); titulo(L); L.guardar(out + f'{SALIDA}-tactica.png')")
LARGO = {}; GANADO = False; LIMPIO = True; NIVEL = '3'; PRE = NOMBRE
def esquina(L):
    # la leyenda, en la esquina más lejos de las banderas y los campamentos
    pts = [L.P(*b) for b in D['banderas'].values()] + [L.P(q['x'], q['y']) for r in D['recintos'] for q in r['celdas']] + [L.P(*p) for p in D['suministros']]
    op = [(10 * L.SS, L.W - 204 * L.SS), (L.W - 440 * L.SS, L.W - 204 * L.SS), (L.W - 440 * L.SS, 44 * L.SS), (10 * L.SS, 44 * L.SS)]
    return max(op, key=lambda o: min(math.dist((o[0] + 215 * L.SS, o[1] + 86 * L.SS), p) for p in pts))
def titulo(L):
    f = ImageFont.truetype('arialbd.ttf', 20 * L.SS); L.d.rectangle([0, 0, L.W, 34 * L.SS], fill=(250, 246, 236)); L.d.text((12 * L.SS, 6 * L.SS), NOTAS['t'], fill=(30, 30, 30), font=f)
exec(SRC[SRC.index('# ── colores'):SRC.index('# ── calles: cada celda')])
exec(body)
NOTAS['largo'] = LARGO; NOTAS['casas'] = NCASAS
print(SALIDA, {k: round(v) for k, v in LARGO.items()})
json.dump(NOTAS, open(out + f'{SALIDA}.json', 'w', encoding='utf8'), ensure_ascii=False)

if '--escena' in sys.argv:
    # lo de la escena: el mapa (una letra por celda; la columna 0 es la celda -OC y la fila 0 la -OF), las rampas con su altura (ul de 3 por
    # celda, como la roca y la explanada), las banderas de los campamentos y los suministros neutrales (ul), y lo de las parcelas
    esc = SRC[SRC.index('# ── para la escena'):]
    esc = esc[:esc.index('r3 = lambda')]
    exec(esc)
    r3 = lambda v: round(v, 3)
    filas = [''.join(G.get((i - OC, k - OF), '.') for i in range(NC)) for k in range(NF)]
    json.dump({'origen': [OC, OF], 'filas': filas, 'rampas': [[c, f, r3(h_)] for (c, f), h_ in sorted(RH.items())],
               'banderas': {l: list(q) for l, (q, _) in CAMPS.items()}, 'suministros': [[r3(x * T), r3(y * T)] for x, y in SUMS],
               'cuerpos': [[k, *map(r3, rest)] for k, *rest in cuerpos], 'cercas': [list(map(r3, q)) for q in cercas_huerto]},
              open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'batalla', 'campo', f"{TIPO}-{NOMBRE.split('-')[1]}-{NV}.json"), 'w'), separators=(',', ':'))
