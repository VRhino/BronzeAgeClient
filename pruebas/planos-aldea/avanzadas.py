# Los planos de las avanzadas en batalla (v1, solo imagen): cómo sale hoy y la atalaya, el fuerte y la ciudadela, con los modelos y la
# lectura táctica, en la rejilla de los planos de aldea (celdas de 3 ul, 13,65 m). Uso: python avanzadas.py <carpeta>
import math, random, heapq, sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'plano.py'), encoding='utf8').read()
exec(SRC[SRC.index('# ── colores'):SRC.index('# ── calles: cada celda')])
OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else '.', '')
T, M = 3, 4.55
CEL = T * M
ROJO, AZUL, GRIS, VERDE = (176, 48, 40), (44, 84, 160), (120, 120, 120), (20, 120, 40)
DIR4 = ((0, -1), (0, 1), (-1, 0), (1, 0))
R20 = 20 / M  # el radio de toma de banderas y suministros, en ul
BLOQ = set('PWQBf')
PIEDRA, PIEDRA_B = (156, 148, 134), (84, 78, 70)

# ── el estado de una etapa
def nueva(titulo, nota):
    global G, ED, CAMPS, SUMS, MED, MONTE, TXT, TRK
    global RONDA; RONDA = 0
    G, ED, CAMPS, SUMS, MED, MONTE, TXT, TRK = {}, [], {}, [], [], (0, 0, 0), {'t': titulo, 'd': nota}, []
def put(c, f, g, sobre=None):
    if sobre is None or G.get((c, f), '.') in sobre: G[(c, f)] = g
def rect(c0, f0, c1, f1, g, sobre=None):
    for c in range(c0, c1 + 1):
        for f in range(f0, f1 + 1): put(c, f, g, sobre)
def muro_cuadrado(c0, f0, c1, f1, g, torres):
    for c in range(c0, c1 + 1):
        for f in range(f0, f1 + 1):
            if c in (c0, c1) or f in (f0, f1): G[(c, f)] = 'Q' if torres and c in (c0, c1) and f in (f0, f1) else g
def muro_redondo(r, cada=6):
    """Un anillo de radio r celdas, de 4-vecinas (sin pasos en diagonal), con una torre cada `cada`; devuelve las celdas en orden."""
    cel = []
    for i in range(int(2 * math.pi * r * 6)):
        a = i / (2 * math.pi * r * 6) * 2 * math.pi
        q = (round(math.cos(a) * r - .5), round(math.sin(a) * r - .5))
        if cel and q == cel[-1]: continue
        if cel and q[0] != cel[-1][0] and q[1] != cel[-1][1]: cel.append((q[0], cel[-1][1]))
        if q not in cel: cel.append(q)
    for k, q in enumerate(cel): G[q] = 'Q' if k % cada == 3 else 'W'
    return cel
def linea(pts, g='~', sobre='.uT'):
    TRK.append((g, []))
    for (c0, f0), (c1, f1) in zip(pts, pts[1:]):
        n = max(abs(c1 - c0), abs(f1 - f0)) * 2 + 1; prev = None
        for k in range(n + 1):
            c = round(c0 + (c1 - c0) * k / n); f = round(f0 + (f1 - f0) * k / n)
            if prev and prev[0] != c and prev[1] != f: put(c, prev[1], g, sobre)
            put(c, f, g, sobre)
            if (c, f) != prev: TRK[-1][1].append((c, f))
            prev = (c, f)
def edificio(tipo, c, f, w, h, paso=False):
    ED.append((tipo, c, f, w, h))
    for a in range(w):
        for b in range(h):
            assert G.get((c + a, f + b), '.') in '.iuT', (tipo, c + a, f + b, G.get((c + a, f + b)))
            if not paso: G[(c + a, f + b)] = 'B'
def campamento(lado, c, f, puerta, fuera=True):
    CAMPS[lado] = ((c, f), puerta, fuera)
def altura(x, y):
    """La altura del cerro en (x, y) ul, en ul: llano en lo alto y en el pie, ladera suave entre medias."""
    rx, ry, h = MONTE
    if not h: return 0.0
    d = math.hypot(x / (rx * T), y / (ry * T))
    t = min(1, max(0, (1 - d) / .3))
    return h * t * t * (3 - 2 * t)

# ── las etapas
def atalaya():
    nueva('Atalaya · el cerro, la torre y dos puertas', 'La atalaya corona un cerro bajo, con una empalizada de dos puertas que no miran a ningún campamento. Los dos bandos vienen de lados distintos (este y sur) y se la disputan como la X de una aldea: quien sube primero tiene la altura; quien rodea por el norte entra por la puerta de atrás.')
    global MONTE; MONTE = (9.5, 8.5, 2.0)
    rect(-4, -4, 3, 3, 'i'); muro_cuadrado(-5, -5, 4, 4, 'P', False)
    G[(2, 4)] = 'G'; G[(-5, -4)] = 'G'
    edificio('torreVigia', 1, -4, 2, 2); edificio('pozo', -4, 1, 1, 1); edificio('lenera', 1, 3, 1, 1)
    rect(-12, -2, -10, 0, 'T'); rect(6, 3, 8, 5, 'T'); rect(9, -14, 12, -12, 'T'); rect(-7, 9, -5, 11, 'T')
    linea([(2, 5), (3, 8), (9, 9), (13, 5), (15, 1)]); linea([(15, 0), (12, -7), (6, -10), (-3, -11), (-8, -7), (-8, -4), (-6, -4)])
    linea([(-3, 15), (-2, 11), (1, 8), (3, 8)]); linea([(-3, 15), (-10, 10), (-11, 3), (-8, -4)])
    campamento('atacante', 16, 0, (-1, 0)); campamento('defensor', -3, 16, (0, -1))
    SUMS.extend([(9.5, 11.5), (-11.5, -8.5)])
    MED.extend([((2, 4.5), (3, 4.5)), ((-4.5, -4), (-4.5, -3))])
def fuerte(solo_dentro=False):
    if not solo_dentro:
        nueva('Fuerte · el muro de piedra, el foso y la poterna', 'El fuerte se levanta sobre el cerro de la atalaya: la torre de vigía pasa a torre del homenaje. La guarnición está dentro. Al sur, la puerta grande, tras un puente sobre el foso: corta pero estrecha, y la leñera tapa la X. Al oeste, una poterna de una unidad de ancho, sin foso: un rodeo largo bajo el muro. Los suministros de fuera obligan al defensor a salir.')
    global MONTE; MONTE = (10.5, 9.5, 2.0)
    rect(-5, -5, 4, 4, 'i'); muro_cuadrado(-6, -6, 5, 5, 'W', True); G[(-1, -6)] = 'Q'; G[(-6, -2)] = 'Q'; G[(5, -1)] = 'Q'
    G[(2, 5)] = G[(3, 5)] = 'G'; G[(-6, 2)] = 'G'
    edificio('torreHomenaje', 1, -5, 3, 3); edificio('barracon', -5, -5, 3, 2); edificio('almacen', 3, 0, 2, 2); edificio('lenera', 0, 2, 2, 2); edificio('pozo', -3, 3, 1, 1)
    rect(-4, 7, 8, 7, 'f'); rect(7, -5, 7, 7, 'f'); G[(2, 7)] = G[(3, 7)] = 'b'
    rect(2, 6, 3, 6, '='); rect(2, 8, 3, 9, '=', '.uT')
    campamento('defensor', -3, -2, (1, 0), False)
    if solo_dentro: return
    rect(14, 11, 16, 13, 'T'); rect(-15, -6, -12, -3, 'T'); rect(9, -12, 12, -9, 'T'); rect(-5, 12, -3, 14, 'T')
    linea([(3, 9), (4, 12), (8, 15), (9, 16)]); linea([(2, 9), (-3, 12), (-9, 9), (-9, 2), (-7, 2)]); linea([(9, 16), (13, 9), (12, 0), (12, -1)])
    linea([(-7, 2), (-12, 3)])
    campamento('atacante', 9, 17, (0, -1))
    SUMS.extend([(12.5, -2.5), (-12.5, 4.5)])
    MED.extend([((2, 5.5), (4, 5.5)), ((-5.5, 2), (-5.5, 3)), ((2, 7.5), (4, 7.5))])
def ciudadela():
    nueva('Ciudadela · el fuerte, ya recinto de dentro, y un muro redondo con tres puertas', 'La ciudadela abraza el fuerte con un muro redondo: el fuerte queda de recinto de dentro, con su foso y su puerta del sur. Entre los dos muros, el barrio: casas, granero, cuartel y plaza de armas, y los dos suministros neutrales. El atacante llega del noreste; ninguna puerta de fuera mira a la de dentro: hay que cruzar el barrio, por el este (corto, de frente a la puerta) o por el norte (largo, por detrás del cuartel).')
    global MONTE
    for c in range(-14, 14):
        for f in range(-14, 14):
            if math.hypot(c + .5, f + .5) < 13.6: G[(c, f)] = 'u'
    anillo = muro_redondo(14.0)
    fuerte(True); MONTE = (10.5, 9.5, 2.0)
    puertas = lambda k: [anillo[k % len(anillo)], anillo[(k + 1) % len(anillo)]]
    angulo = lambda q: math.atan2(q[1] + .5, q[0] + .5)
    for a in (0.0, -math.pi / 2, 3 * math.pi / 4):
        rectos = [i for i in range(len(anillo)) if all(anillo[(i + j) % len(anillo)][0] == anillo[i][0] for j in (-1, 0, 1, 2)) or all(anillo[(i + j) % len(anillo)][1] == anillo[i][1] for j in (-1, 0, 1, 2))]
        k = min(rectos, key=lambda i: abs(math.remainder(angulo(anillo[i]) - a, 2 * math.pi)))
        for q in puertas(k): G[q] = 'G'
    for k in range(len(anillo) // 4):  # la calle de ronda del barrio
        a = k / (len(anillo) // 4) * 2 * math.pi
    ronda = [(round(math.cos(i / 120 * 2 * math.pi) * 10.5 - .5), round(math.sin(i / 120 * 2 * math.pi) * 10.5 - .5)) for i in range(121)]
    linea(ronda, '=', 'u'); TRK.pop()
    global RONDA; RONDA = 10.5
    edificio('granero', -9, 2, 2, 2); edificio('barracon', -3, -9, 4, 2); edificio('plaza', -9, -3, 2, 3, True)
    SUMS.extend([(10.5, -4.5), (-9.0, 6.5)])
    rnd = random.Random(5)
    for q in sorted(set(ronda)):
        if G.get(q) != '=': continue
        for dc, df in DIR4:
            n = (q[0] + dc, q[1] + df)
            if G.get(n) == 'u' and math.hypot(n[0] + .5, n[1] + .5) > 11 and rnd.random() < .45 and all(math.hypot(n[0] + .5 - x, n[1] + .5 - y) > 2.3 for x, y in SUMS) and all(G.get((n[0] + a, n[1] + b)) != 'G' for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2)):
                edificio('casa', *n, 1, 1); break
    linea([(17, -13), (16, -6), (15, -1), (14, -1)], '~', '.uT'); linea([(16, -15), (8, -18), (0, -17), (0, -15)], '~', '.uT')
    rect(-21, 10, -18, 13, 'T'); rect(18, 4, 21, 7, 'T'); rect(-17, -19, -14, -17, 'T')
    campamento('atacante', 17, -14, (-1, 0))
    ge = [q for q in G if G[q] == 'G' and q[0] > 10]; gn = [q for q in G if G[q] == 'G' and q[1] < -10]
    MED.extend([((min(q[0] for q in ge) + .5, min(q[1] for q in ge)), (min(q[0] for q in ge) + .5, max(q[1] for q in ge) + 1)),
                ((min(q[0] for q in gn), min(q[1] for q in gn) + .5), (max(q[0] for q in gn) + 1, min(q[1] for q in gn) + .5)), ((2, 5.5), (4, 5.5))])

# ── dibujo
def relieve(L):
    rx, ry, h = MONTE
    if not h: return
    n = L.W // 3
    ys, xs = np.mgrid[0:n, 0:n].astype(float)
    X = (xs * 3 - L.ox) / L.S; Y = (ys * 3 - L.oy) / L.S
    d = np.hypot(X / (rx * T), Y / (ry * T)); t = np.clip((1 - d) / .3, 0, 1); H = h * t * t * (3 - 2 * t)
    gy, gx = np.gradient(H, 3 / L.S)
    sh = 1 + 0.22 * np.tanh(-(gx + gy) * 2.2) * (H > 0.01)
    curva = np.zeros((n, n), bool); nv = np.floor(H * 2.2)
    curva[:, :-1] |= nv[:, :-1] != nv[:, 1:]; curva[:-1, :] |= nv[:-1, :] != nv[1:, :]
    a = np.asarray(L.im.resize((n, n))).astype(float) * sh[..., None]
    a[curva] *= .82
    img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((L.W, L.W), Image.BILINEAR)
    mask = Image.fromarray(((H > 0.01) * 255).astype(np.uint8)).resize((L.W, L.W), Image.BILINEAR)
    L.im.paste(img, (0, 0), mask); L.d = ImageDraw.Draw(L.im, 'RGBA')
def red(L, celdas, ancho, col):
    for (c, f) in celdas:
        x, y = c * T + 1.5, f * T + 1.5
        for dc, df in ((1, 0), (0, 1)):
            if (c + dc, f + df) in celdas: L.line([(x, y), (x + dc * T, y + df * T)], col, ancho)
        L.circ(x, y, ancho / 2, col)
def suelo(L, g, col):
    for (c, f), v in G.items():
        if v == g: L.poly([(c * T, f * T), (c * T + T, f * T), (c * T + T, f * T + T), (c * T, f * T + T)], col)
def muros(L):
    es = lambda q: G.get(q) in ('W', 'Q', 'P')
    for (c, f), g in G.items():
        if g not in 'WQP': continue
        x, y = c * T + 1.5, f * T + 1.5
        for dc, df in ((1, 0), (0, 1), (1, 1), (1, -1)):
            q = (c + dc, f + df)
            if not es(q): continue
            if dc and df and (es((c + dc, f)) or es((c, f + df))): continue
            if g == 'P' or G[q] == 'P': L.line([(x, y), (x + dc * T, y + df * T)], C['empal'], .55)
            else: L.line([(x, y), (x + dc * T, y + df * T)], PIEDRA_B, 1.7); L.line([(x, y), (x + dc * T, y + df * T)], PIEDRA, 1.2)
    for (c, f), g in G.items():
        x, y = c * T + 1.5, f * T + 1.5
        junto_puerta = g in 'WP' and any(G.get((c + a, f + b)) == 'G' for a, b in DIR4)
        if g == 'Q' or junto_puerta and g == 'W':
            r = 1.3 if g == 'Q' else 1.05
            L.poly([(x - r, y - r), (x + r, y - r), (x + r, y + r), (x - r, y + r)], PIEDRA, PIEDRA_B, 1)
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)): L.poly([(x + a * r * .7 - .25, y + b * r * .7 - .25), (x + a * r * .7 + .25, y + b * r * .7 - .25), (x + a * r * .7 + .25, y + b * r * .7 + .25), (x + a * r * .7 - .25, y + b * r * .7 + .25)], PIEDRA_B)
        elif g == 'P':
            L.circ(x, y, .32, C['empal'])
            if junto_puerta: L.circ(x, y, .6, C['madera'], C['borde'], 1)
def foso(L):
    for (c, f), g in G.items():
        if g == 'f' and False:
            L.poly([(c * T, f * T + .3), (c * T + T, f * T + .3), (c * T + T, f * T + T - .3), (c * T, f * T + T - .3)] if G.get((c + 1, f)) == 'f' or G.get((c - 1, f)) == 'f' or G.get((c + 1, f)) == 'b' or G.get((c - 1, f)) == 'b'
                   else [(c * T + .3, f * T), (c * T + T - .3, f * T), (c * T + T - .3, f * T + T), (c * T + .3, f * T + T)], (92, 74, 54), (58, 44, 34), 1)
            L.circ(c * T + 1.5, f * T + 1.5, .5, (70, 56, 42))
        elif g == 'f':
            L.poly([(c * T, f * T), (c * T + T, f * T), (c * T + T, f * T + T), (c * T, f * T + T)], (96, 80, 60))
        elif g == 'b':
            L.poly([(c * T, f * T - .3), (c * T + T, f * T - .3), (c * T + T, f * T + T + .3), (c * T, f * T + T + .3)], (150, 116, 76), C['borde'], 1)
            for k in range(1, 6): L.linepx([(c * T + k * T / 6, f * T - .3), (c * T + k * T / 6, f * T + T + .3)], (110, 82, 52), 1)
def edificios(L):
    for tipo, c, f, w, h in ED:
        x0, y0, x1, y1 = c * T + .3, f * T + .3, (c + w) * T - .3, (f + h) * T - .3; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        if tipo == 'torreVigia':
            L.poly([(x0 + .6, y0 + .6), (x1 - .6, y0 + .6), (x1 - .6, y1 - .6), (x0 + .6, y1 - .6)], (132, 100, 64), C['borde'], 1)
            for a in (x0 + 1.1, x1 - 1.1):
                for b in (y0 + 1.1, y1 - 1.1): L.circ(a, b, .45, C['madera'], C['borde'], 1)
            L.line([(x0 + 1.1, y0 + 1.1), (x1 - 1.1, y1 - 1.1)], C['madera'], .2); L.line([(x1 - 1.1, y0 + 1.1), (x0 + 1.1, y1 - 1.1)], C['madera'], .2)
            tejado(L, cx, cy, 0, 2.4, 2.4)
        elif tipo == 'torreHomenaje':
            L.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], PIEDRA, PIEDRA_B, 2)
            L.poly([(x0 + 1.2, y0 + 1.2), (x1 - 1.2, y0 + 1.2), (x1 - 1.2, y1 - 1.2), (x0 + 1.2, y1 - 1.2)], (128, 120, 108), PIEDRA_B, 1)
            k = 0; u = x0
            while u < x1 - .5:
                for v in (y0, y1 - .6): L.poly([(u, v), (u + .6, v), (u + .6, v + .6), (u, v + .6)], PIEDRA_B)
                u += 1.2
        elif tipo in ('barracon', 'almacen'): tejado(L, cx, cy, 0 if x1 - x0 >= y1 - y0 else math.pi / 2, max(x1 - x0, y1 - y0) - .4, min(x1 - x0, y1 - y0) - .6)
        elif tipo == 'casa':
            tejado(L, cx, cy, 0 if (c + f) % 2 else math.pi / 2, 2.4, 1.4); cobertizo(L, cx + .6, cy + 1.0, 0, 1.0, .5)
        elif tipo == 'lenera':
            cobertizo(L, cx, cy, 0, x1 - x0 - .8, y1 - y0 - 1.2)
            for k in range(int(w)): lena(L, x0 + .9 + k * T, y1 - .5, 0, 1.0)
        elif tipo == 'pozo':
            L.circ(cx, cy, .95, PIEDRA, PIEDRA_B, 1); L.circ(cx, cy, .55, (40, 56, 70))
        elif tipo == 'granero':
            for a in (-.7, .7):
                for b in (-.7, .7): L.circ(cx + a * T * .55, cy + b * T * .55, 1.3, C['tejA'], C['borde'], 1); L.circ(cx + a * T * .55, cy + b * T * .55, .3, C['tejB'])
        elif tipo == 'plaza':
            L.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], (204, 186, 140), (150, 130, 90), 1)
            for u in np.arange(x0 + 1, x1, 1.5): L.circ(u, y0 + 1, .25, C['madera']); L.circ(u, y1 - 1, .25, C['madera'])
def recinto_campamento(L, lado):
    (c, f), (dc, df), fuera = CAMPS[lado]
    if not fuera: return
    bx, by = (c + .5) * T, (f + .5) * T; cx, cy = bx - dc * 9, by - df * 9
    pts = {}
    for a in range(-2, 3):
        for b in range(-2, 3):
            if max(abs(a), abs(b)) == 2: pts[(a, b)] = (a * dc + b * df == 2 and abs(a * df - b * dc) == 0)
    for (a, b), puerta in pts.items():
        if puerta: continue
        for da, db in ((1, 0), (0, 1)):
            q = (a + da, b + db)
            if q in pts and not pts[q]: L.line([(cx + a * 3, cy + b * 3), (cx + q[0] * 3, cy + q[1] * 3)], C['empal'], .55)
        L.circ(cx + a * 3, cy + b * 3, .3, C['empal'])
    for k in range(3): L.circ(cx + (k - 1) * 2.6, cy + (k % 2) * 1.6 - .8, .9, (220, 210, 186), C['borde'], 1)
def escena(L):
    relieve(L)
    suelo(L, 'u', (172, 160, 118)); suelo(L, 'i', (200, 186, 152)); suelo(L, 'X', (200, 186, 152))
    en_trazo = set()
    for g, cs in TRK:
        en_trazo |= set(cs)
        if len(cs) > 1: L.line(suave([(c * T + 1.5, f * T + 1.5) for c, f in cs]), C['camino'] if g == '~' else C['calle'], 1.1 if g == '~' else 3.0)
    red(L, {q for q, g in G.items() if g == '=' and q not in en_trazo and not RONDA}, 3.0, C['calle'])
    if RONDA: red(L, {q for q, g in G.items() if g == '=' and abs(math.hypot(q[0] + .5, q[1] + .5) - RONDA) > 1.2}, 3.0, C['calle'])
    if RONDA: L.line([(math.cos(a / 90 * math.pi) * RONDA * T, math.sin(a / 90 * math.pi) * RONDA * T) for a in range(181)], C['calle'], 2.6)
    foso(L); red(L, {q for q, g in G.items() if g == 'f'}, 1.4, (70, 56, 42))
    rnd = random.Random(7)
    for (c, f), g in G.items():
        if g == 'T':
            for _ in range(2): arbol(L, (c + rnd.random()) * T, (f + rnd.random()) * T, 1)
    edificios(L); muros(L)
    for lado in CAMPS: recinto_campamento(L, lado)
def bandera_de(lado):
    (c, f), _, _ = CAMPS[lado]; return ((c + .5) * T, (f + .5) * T)
def suministros():
    s = []
    for lado in ('atacante', 'defensor'):
        (c, f), (dc, df), fuera = CAMPS[lado]
        s.append(((c + .5) * T - dc * 9 + df * 4, (f + .5) * T - df * 9 + dc * 4) if fuera else ((c + .5) * T, (f + 2.5) * T))
    return s + [(x * T, y * T) for x, y in SUMS]
def iconos(L):
    fb = ImageFont.truetype('arialbd.ttf', 22 * L.SS); d = L.d; SS = L.SS
    def disco(x, y, col):
        cx, cy = L.P(x, y); r = 15 * SS; d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col, outline=(250, 246, 230), width=2 * SS); return cx, cy
    def badge(x, y, col, txt):
        cx, cy = disco(x, y, col); w = d.textlength(txt, font=fb); d.text((cx - w / 2, cy - 13 * SS), txt, fill=(255, 255, 255), font=fb)
    def tienda(x, y, col):
        cx, cy = disco(x, y, col); d.polygon([(cx, cy - 9 * SS), (cx - 9 * SS, cy + 7 * SS), (cx + 9 * SS, cy + 7 * SS)], fill=(250, 246, 230))
    badge(0, 0, (40, 40, 40), 'X')
    tienda(*bandera_de('atacante'), ROJO); tienda(*bandera_de('defensor'), AZUL)
    for i, (x, y) in enumerate(suministros()): badge(x, y, ROJO if i == 0 else AZUL if i == 1 else GRIS, '+')
def titulo(L, t):
    f = ImageFont.truetype('arialbd.ttf', 20 * L.SS); L.d.rectangle([0, 0, L.W, 34 * L.SS], fill=(250, 246, 236)); L.d.text((12 * L.SS, 6 * L.SS), t, fill=(30, 30, 30), font=f)

# ── lectura táctica
def coste(q, p=None):
    g = G.get(q, '.')
    if g in BLOQ: return None
    k = {'.': 1.4, 'T': 2.0, 'u': 1.2}.get(g, 1.0)
    if p is not None: k += 3 * abs(altura(q[0] * T + 1.5, q[1] * T + 1.5) - altura(p[0] * T + 1.5, p[1] * T + 1.5))
    return k
def ruta(desde, meta, prohibido=frozenset()):
    dist = {desde: 0}; prev = {}; pq = [(0, desde)]; q = desde
    while pq:
        dd, q = heapq.heappop(pq)
        if dd > dist[q]: continue
        if q in meta: break
        for dc, df in DIR4:
            n = (q[0] + dc, q[1] + df)
            if max(abs(n[0]), abs(n[1])) > 24 or n in prohibido: continue
            k = coste(n, q)
            if k is None: continue
            if dd + k < dist.get(n, 1e9): dist[n] = dd + k; prev[n] = q; heapq.heappush(pq, (dd + k, n))
    camino = [q]
    while camino[-1] in prev: camino.append(prev[camino[-1]])
    return camino[::-1]
def suave(pts, n=3):
    for _ in range(n):
        nv = [pts[0]]
        for a, bb in zip(pts, pts[1:]): nv += [(a[0] * .75 + bb[0] * .25, a[1] * .75 + bb[1] * .25), (a[0] * .25 + bb[0] * .75, a[1] * .25 + bb[1] * .75)]
        pts = nv + [pts[-1]]
    return pts
def flecha(L, pts, col, discont=False, px=5):
    pts = [L.P(*p) for p in pts]
    if discont:
        acc = 0
        for a, bb in zip(pts, pts[1:]):
            if int(acc / (14 * L.SS)) % 2 == 0: L.d.line([a, bb], fill=col, width=px * L.SS)
            acc += math.dist(a, bb)
    else: L.d.line(pts, fill=col, width=px * L.SS, joint='curve')
    (x0, y0), (x1, y1) = pts[max(0, len(pts) - 4)], pts[-1]; a = math.atan2(y1 - y0, x1 - x0); r = 12 * L.SS
    L.d.polygon([(x1 + r * math.cos(a), y1 + r * math.sin(a)), (x1 + r * math.cos(a + 2.5), y1 + r * math.sin(a + 2.5)), (x1 + r * math.cos(a - 2.5), y1 + r * math.sin(a - 2.5))], fill=col)
celda = lambda x, y: (math.floor(x / T), math.floor(y / T))
largo = lambda r: (len(r) - 1) * CEL
def tactica(L, nombre):
    escena(L)
    velo = Image.new('RGB', L.im.size, (245, 240, 228)); L.im = Image.blend(L.im, velo, .35); L.d = ImageDraw.Draw(L.im, 'RGBA')
    fn = ImageFont.truetype('arialbd.ttf', 13 * L.SS)
    X = {(-1, -1), (0, -1), (-1, 0), (0, 0)}
    for q in X: G[q] = 'X'
    info = {}
    for lado, col in (('atacante', ROJO), ('defensor', AZUL)):
        q0 = celda(*bandera_de(lado)); r1 = ruta(q0, X)
        r2 = ruta(q0, X, frozenset(q for q in r1[-8:] if q not in X))
        info[lado] = [largo(r1), largo(r2)]
        for rr, disc in ((r1, False), (r2, True)):
            if len(rr) > 2: flecha(L, suave([(c * T + 1.5, f * T + 1.5) for c, f in rr]), col + (230,), disc)
        for k, s in enumerate(suministros()[2:]):
            qs = celda(*s); m = {(qs[0] + a, qs[1] + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if coste((qs[0] + a, qs[1] + b)) is not None}
            rr = ruta(q0, m); info[lado].append(largo(rr))
            flecha(L, suave([(c * T + 1.5, f * T + 1.5) for c, f in rr] + [s]), col + (150,), True, 3)
    # los círculos de toma (20 m) de las banderas y los suministros, y las medidas de las puertas
    for (x, y), col in [((0, 0), (40, 40, 40))] + [(bandera_de(l), c) for l, c in (('atacante', ROJO), ('defensor', AZUL))] + [(s, GRIS) for s in suministros()]:
        a, b = L.P(x - R20, y - R20), L.P(x + R20, y + R20); L.d.ellipse([a[0], a[1], b[0], b[1]], outline=col + (200,), width=2 * L.SS)
    for a, b in MED:
        a = (a[0] * T, a[1] * T); b = (b[0] * T, b[1] * T); L.line([a, b], VERDE, .3)
        for p in (a, b): L.circ(*p, .4, VERDE)
        m = math.dist(a, b) * M; px, py = L.P((a[0] + b[0]) / 2 + 1.2, (a[1] + b[1]) / 2 - 1.2)
        L.d.text((px, py), f'{m:.2f} m'.replace('.', ','), fill=VERDE, font=fn, stroke_width=2 * L.SS, stroke_fill=(255, 255, 255))
    iconos(L)
    fl = ImageFont.truetype('arial.ttf', 14 * L.SS)
    filas = [('Rojo / azul: camino más corto de cada bando a la X', ROJO), ('Discontinuo grueso: el rodeo, por otra puerta', AZUL),
             ('Fino discontinuo: a cada suministro neutral (+ gris)', (110, 80, 60)), ('Círculo fino: 20 m de toma de bandera o suministro', (60, 60, 60)),
             ('Raya verde: ancho de puerta o puente', VERDE), ('Gris grueso: muro de piedra; marrón: empalizada; no se cruzan', PIEDRA_B),
             (f'A la X: rojo {info["atacante"][0]:.0f} m (rodeo {info["atacante"][1]:.0f}), azul {info["defensor"][0]:.0f} m', (40, 40, 40)),
             ('Neutrales: ' + ', '.join(f'rojo {a:.0f} / azul {b:.0f} m' for a, b in zip(info['atacante'][2:], info['defensor'][2:])), (40, 40, 40))]
    x0, y0 = esquina(L, len(filas))
    L.d.rectangle([x0, y0, x0 + 470 * L.SS, y0 + (14 + 21 * len(filas)) * L.SS], fill=(250, 246, 236), outline=(80, 70, 60), width=L.SS)
    for k, (t, col) in enumerate(filas): L.d.text((x0 + 10 * L.SS, y0 + (8 + k * 21) * L.SS), t, fill=col, font=fl)
    for q in X: G.pop(q)
    return info
def esquina(L, n):
    pts = [L.P(*bandera_de(l)) for l in CAMPS] + [L.P(*p) for p in suministros()] + [L.P(*p) for p in ((x * T, y * T) for (x, y), g in G.items() if g in 'WPQG')]
    h = (14 + 21 * n) * L.SS
    op = [(10 * L.SS, L.W - h - 10 * L.SS), (L.W - 480 * L.SS, L.W - h - 10 * L.SS), (L.W - 480 * L.SS, 44 * L.SS), (10 * L.SS, 44 * L.SS)]
    return max(op, key=lambda o: min(math.dist((o[0] + 235 * L.SS, o[1] + h / 2), p) for p in pts))

def comprobar(nombre):
    """Las reglas que se miran solas: ningún círculo de toma toca muro, foso ni edificio y queda al mismo nivel (menos de 1 m)."""
    avisos = []
    for que, (x, y) in [('X', (0, 0))] + [(l, bandera_de(l)) for l in CAMPS] + [(f'sum{i}', s) for i, s in enumerate(suministros())]:
        hs = [altura(x + R20 * math.cos(k * math.pi / 12), y + R20 * math.sin(k * math.pi / 12)) for k in range(24)] + [altura(x, y)]
        if (max(hs) - min(hs)) * M > 1: avisos.append(f'{que}: desnivel {(max(hs) - min(hs)) * M:.1f} m')
        for k in range(48):
            for rr in (R20 * .5, R20):
                g = G.get(celda(x + rr * math.cos(k * math.pi / 24), y + rr * math.sin(k * math.pi / 24)), '.')
                if g in BLOQ: avisos.append(f'{que}: toca {g}'); break
            else: continue
            break
    print(nombre, avisos or 'ok')

def hoy():
    """Cómo sale hoy: el llano grande, las placas a 150 m del punto, la bandera A del defensor a 70 m delante de su placa y su base en ella."""
    L = Lienzo(6.2)
    m = lambda v: v / M
    for lado, sx, col in (('atacante', 1, ROJO), ('defensor', -1, AZUL)):
        px = sx * m(150)
        a, b = L.P(px - m(50), -m(100)), L.P(px + m(50), m(100)); L.d.rectangle([a[0], a[1], b[0], b[1]], outline=col, width=3 * L.SS)
    L.d = ImageDraw.Draw(L.im, 'RGBA')
    for r in (m(41), m(68), m(123)):
        a, b = L.P(-r, -r), L.P(r, r); L.d.ellipse([a[0], a[1], b[0], b[1]], outline=(90, 90, 90, 160), width=2 * L.SS)
    fn = ImageFont.truetype('arialbd.ttf', 13 * L.SS); d = L.d; SS = L.SS; fb = ImageFont.truetype('arialbd.ttf', 22 * SS)
    def disco(x, y, col, txt):
        cx, cy = L.P(x, y); r = 15 * SS; d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col, outline=(250, 246, 230), width=2 * SS)
        w = d.textlength(txt, font=fb); d.text((cx - w / 2, cy - 13 * SS), txt, fill=(255, 255, 255), font=fb)
    for x, y in ((m(150), 0), (-m(150), 0), (-m(80), 0)):
        a, b = L.P(x - R20, y - R20), L.P(x + R20, y + R20); d.ellipse([a[0], a[1], b[0], b[1]], outline=(40, 40, 40, 200), width=2 * SS)
    disco(m(150), 0, ROJO, 'B'); disco(-m(150), 0, AZUL, 'B'); disco(-m(80), 0, AZUL, 'A')
    disco(m(150), m(25), ROJO, '+'); disco(-m(150), -m(25), AZUL, '+'); disco(-m(105), 0, AZUL, '+')
    for t, (x, y) in (('atalaya, 82 m', (0, -m(41) - 2)), ('fuerte, 136 m', (0, -m(68) - 2)), ('ciudadela, 246 m', (0, -m(123) - 2))):
        px, py = L.P(x, y); w = d.textlength(t, font=fn); d.text((px - w / 2, py - 16 * SS), t, fill=(60, 60, 60), font=fn, stroke_width=2 * SS, stroke_fill=(255, 255, 255))
    px, py = L.P(0, 0); d.text((px - 60 * SS, py - 8 * SS), 'el punto (vacío)', fill=(40, 40, 40), font=fn, stroke_width=2 * SS, stroke_fill=(255, 255, 255))
    titulo(L, 'Hoy · asalto a una avanzada: el llano, sin la avanzada')
    fl = ImageFont.truetype('arial.ttf', 14 * SS)
    filas = [('Llano de 1000 m, sin relieve ni muros: la avanzada no se dibuja', (40, 40, 40)), ('Rectángulos: zona de despliegue (200 × 100 m) en cada placa, a 150 m del punto', (40, 40, 40)),
             ('B: base de cada bando, en su placa. A: bandera del defensor, 70 m delante', AZUL), ('La base azul no se toma mientras el defensor tenga A', AZUL),
             ('+: suministros (uno por placa, 25 m al lado; el azul A, 45 m delante)', (40, 40, 40)), ('Círculos grises: lo que ocupa la maqueta de cada etapa', (90, 90, 90)),
             ('Gana quien aniquila o toma la base; con el tiempo, el defensor (30 min)', (40, 40, 40))]
    x0, y0 = 10 * SS, L.W - (24 + 21 * len(filas)) * SS
    d.rectangle([x0, y0, x0 + 560 * SS, y0 + (14 + 21 * len(filas)) * SS], fill=(250, 246, 236), outline=(80, 70, 60), width=SS)
    for k, (t, col) in enumerate(filas): d.text((x0 + 10 * SS, y0 + (8 + k * 21) * SS), t, fill=col, font=fl)
    L.guardar(OUT + 'avanzada-hoy.png')

def exportar_atalaya(ruta):
    """Lo que lee la escena (`src/batalla/campo/fuerte.ts`), en metros: el mismo formato que `avanzadas2.py --escena`. Uso: --escena <json>."""
    atalaya()
    r2 = lambda v: round(v, 2)
    alt = lambda x, y: r2(altura(x / M, y / M) * M)
    X0, Y0, NX, NY = -190, -210, 251, 261
    xs, ys = np.meshgrid(X0 + 2 * np.arange(NX), Y0 + 2 * np.arange(NY))
    m_de = lambda c: (c + .5) * CEL
    borde = 4.5 * CEL  # la empalizada, por el centro de sus celdas
    letras = lambda a: [''.join(chr(48 + int(v)) for v in fila) for fila in a]
    dist = np.full(xs.shape, 1e9)
    for _, cs in TRK:
        pts = suave([(m_de(c), m_de(f)) for c, f in cs[::3] + cs[-1:]])  # una de cada tres celdas: sin dientes de sierra
        # el que acaba junto a una puerta, hasta su boca y 6 m dentro del patio
        for (gx, gy), (nx, ny) in (((2.5 * CEL, borde), (0, -1)), ((-borde, -3.5 * CEL), (1, 0))):
            if math.dist(pts[0], (gx, gy)) < math.dist(pts[-1], (gx, gy)): pts = pts[::-1]
            if math.dist(pts[-1], (gx, gy)) < 30: pts = pts + [(gx - 6 * nx, gy - 6 * ny), (gx + 6 * nx, gy + 6 * ny)]
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            dx, dy = bx - ax, by - ay; t = np.clip(((xs - ax) * dx + (ys - ay) * dy) / (dx * dx + dy * dy or 1), 0, 1)
            dist = np.minimum(dist, np.hypot(xs - ax - t * dx, ys - ay - t * dy))
    cero = letras(np.zeros(xs.shape))
    piezas = []
    def pieza(tipo, x, y, l, f, a, alto): piezas.append([tipo, r2(x), r2(y), r2(l), r2(f), round(a, 4), alt(x, y), r2(alt(x, y) + alto)])
    # los cuatro lados, cortados por las puertas (una celda entera); a cada lado de la puerta, un poste más grueso y alto
    for fijo, eje, celdas in (('y', -borde, ()), ('y', borde, (2,)), ('x', -borde, (-4,)), ('x', borde, ())):
        cortes = [-borde] + [v for c in celdas for v in (c * CEL, (c + 1) * CEL)] + [borde]
        for a, b in zip(cortes[::2], cortes[1::2]):
            n = math.ceil((b - a) / 6)
            for i in range(n):
                v = a + (i + .5) * (b - a) / n
                x, y, g = (v, eje, 0) if fijo == 'y' else (eje, v, math.pi / 2)
                pieza('estaca', x, y, (b - a) / n + .2, 1.2, g, 3.2)
        for c in celdas:
            for v in (c * CEL - .7, (c + 1) * CEL + .7):
                pieza('estaca', *((v, eje) if fijo == 'y' else (eje, v)), 1.4, 1.4, 0, 4.5)
    edificios = [[t, r2((c + w / 2) * CEL), r2((f + h / 2) * CEL), r2(w * CEL - .6 * M), r2(h * CEL - .6 * M), 0, alt((c + w / 2) * CEL, (f + h / 2) * CEL)] for t, c, f, w, h in ED]
    rnd = random.Random(7)
    arboles = [['arbol', r2((c + .2 + .6 * rnd.random()) * CEL), r2((f + .2 + .6 * rnd.random()) * CEL), round(rnd.uniform(0, math.pi), 4)] for (c, f), g in G.items() if g == 'T']
    # los campamentos, detrás de su bandera y abiertos hacia la X (6 ul de medio lado, la entrada de 6 ul)
    empalizada, campos, sitios = [], {}, {}
    sums = dict(zip(('atacante', 'alta'), [(x * M, y * M) for x, y in suministros()[:2]]), este=(SUMS[0][0] * CEL, SUMS[0][1] * CEL), oeste=(SUMS[1][0] * CEL, SUMS[1][1] * CEL))
    for lado, ((c, f), (dc, df), _) in CAMPS.items():
        bx, by = m_de(c), m_de(f); campos[lado] = [r2(bx), r2(by)]
        p = lambda u, v: (r2(bx + dc * u - df * v), r2(by + df * u + dc * v))
        atras, medio = 9 * M, 6 * M
        for (u0, v0), (u1, v1) in (((medio, -medio), (medio, -3 * M)), ((medio, 3 * M), (medio, medio)), ((medio, medio), (-medio, medio)), ((-medio, medio), (-medio, -medio)), ((-medio, -medio), (medio, -medio))):
            empalizada.append([*p(u0 - atras, v0), *p(u1 - atras, v1)])
        q = sorted((p(u, v) for u in range(6, 150, 6) for v in range(-90, 91, 6)), key=lambda q: math.dist(q, p(6, 0)))
        sitios['atacante' if lado == 'atacante' else 'defensor'] = [[*xy, dc, df] for xy in q if max(abs(xy[0]), abs(xy[1])) > borde + 8]
    datos = dict(
        suelo=dict(x0=X0, y0=Y0, paso=2, alturas=letras([[min(70, round(alt(x, y) / .2)) for x, y in zip(fx, fy)] for fx, fy in zip(xs, ys)]),
                   dentro=[''.join(str(int(v)) for v in fila) for fila in (np.abs(xs) <= borde) & (np.abs(ys) <= borde)],
                   calle=letras(np.round(np.clip((5 - dist) / 2, 0, 1) * 40)), manzana=cero, roca=cero),
        piezas=piezas, pretiles=[], cercas=[], edificios=edificios, cobertura=[[*a, alt(a[1], a[2])] for a in arboles], empalizada=empalizada,
        puertas=[[n, r2(a), r2(b), r2(c), r2(d)] for n, a, b, c, d in (('puerta sur', 2 * CEL, borde, 3 * CEL, borde), ('puerta oeste', -borde, -4 * CEL, -borde, -3 * CEL))],
        banderas=dict(x=[0, 0], base=campos['defensor'], atacante=campos['atacante']),
        suministros={k: [r2(x), r2(y)] for k, (x, y) in sums.items()},
        placas=campos, sitios=sitios)
    with open(ruta, 'w', encoding='utf8') as f: json.dump(datos, f, ensure_ascii=False, separators=(',', ':'))
if '--escena' in sys.argv: exportar_atalaya(sys.argv[sys.argv.index('--escena') + 1]); sys.exit(0)

hoy()
notas = {}
for nombre, hacer in (('atalaya', atalaya), ('fuerte', fuerte), ('ciudadela', ciudadela)):
    hacer()
    L = Lienzo(6.2); escena(L); iconos(L); titulo(L, TXT['t']); L.guardar(OUT + f'{nombre}-modelos.png')
    L = Lienzo(6.2); info = tactica(L, nombre); titulo(L, TXT['t']); L.guardar(OUT + f'{nombre}-tactica.png')
    comprobar(nombre); notas[nombre] = {**TXT, 'largos': {k: [round(v) for v in vs] for k, vs in info.items()}}
    print(nombre, notas[nombre]['largos'])
json.dump(notas, open(OUT + 'avanzadas.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
