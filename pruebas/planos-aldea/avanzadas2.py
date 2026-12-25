# Los planos v2 del fuerte y la ciudadela (solo imagen), en metros: muros irregulares con torres en los quiebros, dos o tres escalones de
# banderas, manzanas llenas, entradas y puntos de escala, con la lectura táctica. Uso: python avanzadas2.py <carpeta>
import math, random, sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'plano.py'), encoding='utf8').read()
exec(SRC[SRC.index('# ── colores'):SRC.index('# ── calles: cada celda')])
OUT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else '.', '')
ROJO, AZUL, GRIS, VERDE, NARANJA = (176, 48, 40), (44, 84, 160), (120, 120, 120), (20, 120, 40), (214, 132, 20)
PIEDRA, PIEDRA_B = (156, 148, 134), (84, 78, 70)
UNIDAD, R20, PASO = 13.65, 20.0, 2.0

def suave(pts, n=3):
    for _ in range(n):
        nv = [pts[0]]
        for a, b in zip(pts, pts[1:]): nv += [(a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75)]
        pts = nv + [pts[-1]]
    return pts
lerp = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
def remuestra(pts, paso=1.0):
    """Puntos cada `paso` m por la polilínea, con su tangente."""
    out = []
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        if L < 1e-6: continue
        t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        k = 0
        while k < L: out.append((a[0] + t[0] * k, a[1] + t[1] * k, t)); k += paso
    out.append((pts[-1][0], pts[-1][1], out[-1][2] if out else (1, 0)))
    return out
largo_de = lambda pts: sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))

class Mapa:
    def __init__(s, nombre, titulo, nota, caja):
        s.nombre, s.titulo, s.nota = nombre, titulo, nota
        s.x0, s.y0, s.x1, s.y1 = caja
        s.nx, s.ny = int(s.x1 - s.x0), int(s.y1 - s.y0)
        s.cadenas = []   # (puntos, grosor): tramos de muro
        s.torres = []    # (x, y, lado, ángulo)
        s.puertas = []   # (p, q, nombre, dentro)
        s.escalas = []   # (x, y, ángulo de la normal, nombre, dentro)
        s.calles = []    # (puntos suaves, ancho, nombre)
        s.rampas = []    # puntos de la rampa (se dibujan encima de la calle)
        s.plazas = []    # (x, y, r)
        s.ed = []        # (tipo, [(cx, cy, a, l, f)], extra)
        s.parcelas = []  # (cx, cy, a, l, f)
        s.huertos = []   # (cx, cy, a, l, f)
        s.banderas = []  # (letra, x, y, color, orden)
        s.sums = []      # (x, y, color, nombre)
        s.camp = None    # (x, y, ángulo hacia el fuerte)
        s.torreones = [] # (p, q, normal de fuera, con torres a los lados)
        s.asedio = []    # (punto del muro, normal de fuera)
        s.roca, s.agua = [], []
        s.recintos = []  # (polígono, altura)
        s.caminos = []   # polilíneas de fuera
        s.cobertura = [] # (x, y, tipo, ángulo)
        s.fuera_altura = 4.0
        s.callejones = []  # (puntos, ancho): de la subida a la calle, 6 m libres
        s.pies = []       # (pie, subida): donde se coge cada subida
    # ── a la rejilla de 1 m
    def g(s, p): return (p[0] - s.x0, p[1] - s.y0)
    def mascara(s, dibuja):
        im = Image.new('L', (s.nx, s.ny), 0); d = ImageDraw.Draw(im); dibuja(d); return np.asarray(im) > 0
    def poligono(s, pts): return s.mascara(lambda d: d.polygon([s.g(p) for p in pts], fill=1))

def normal_fuera(pol, a, b):
    """La normal del tramo a-b que sale del polígono `pol` (lo de dentro del muro)."""
    L = math.dist(a, b); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    return n if not punto_en(pol, (m[0] + n[0] * 2, m[1] + n[1] * 2)) else (-n[0], -n[1])
def anillo(M, pts, abiertos, pol, cerrado=True, dentro=False):
    """El muro de piedra, transitable (13,65 m de grueso), por los vértices; `abiertos` = {tramo: ('todo', nombre) o (fracción, ancho libre,
    nombre)}; `pol`, lo que queda dentro. Torres hacia fuera en los quiebros y en los tramos largos; encima de cada puerta, un torreón."""
    n = len(pts); E = n if cerrado else n - 1; h = UNIDAD / 2
    cadenas, cur = [], [pts[0]]
    for i in range(E):
        a, b = pts[i], pts[(i + 1) % n]; op = abiertos.get(i)
        if op is None: cur.append(b); continue
        nf = normal_fuera(pol, a, b)
        if op[0] == 'todo':  # la boca, entre las caras de los dos muros de al lado
            nombre = op[1]; L = math.dist(a, b); p, q = lerp(a, b, h / L), lerp(a, b, 1 - h / L); flanco = False
        else:
            fr, w, nombre = op; L = math.dist(a, b)
            p, q = lerp(a, b, (fr * L - w / 2 - 1) / L), lerp(a, b, (fr * L + w / 2 + 1) / L); cur.append(p); flanco = True  # 1 m de holgura por la rejilla
        cadenas.append(cur); cur = [q, b] if op[0] != 'todo' else [b]
        pn, qn = (p, q) if op[0] == 'todo' else (lerp(a, b, (fr * L - w / 2) / L), lerp(a, b, (fr * L + w / 2) / L))
        M.puertas.append((pn, qn, nombre, dentro)); M.torreones.append((p, q, nf, flanco))
    if cerrado and cadenas and cadenas[0][0] == pts[0]: cadenas[0] = cur[:-1] + cadenas[0]
    else: cadenas.append(cur)
    for c in cadenas:
        if len(c) > 1: M.cadenas.append((c, UNIDAD, pol))
    abiertas = {i for i, op in abiertos.items() if op[0] == 'todo'}
    for i, v in enumerate(pts):
        if not cerrado and i in (0, n - 1): continue
        a, b = pts[(i - 1) % n], pts[(i + 1) % n]
        g1, g2 = math.atan2(v[1] - a[1], v[0] - a[0]), math.atan2(b[1] - v[1], b[0] - v[0])
        if abs(math.remainder(g2 - g1, 2 * math.pi)) > .25 and (i - 1) % n not in abiertas and i not in abiertas:
            n1, n2 = normal_fuera(pol, a, v), normal_fuera(pol, v, b); nb = (n1[0] + n2[0], n1[1] + n2[1]); k = math.hypot(*nb)
            if k < .3: continue
            nb = (nb[0] / k, nb[1] / k)
            if any(math.dist(v, ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) < 40 for p, q, *_ in M.puertas): continue
            if not punto_en(pol, (v[0] + nb[0] * 20, v[1] + nb[1] * 20)): M.torres.append((v[0] + nb[0] * (h + 4), v[1] + nb[1] * (h + 4), 10.0, math.atan2(nb[1], nb[0])))
    for i in range(E):
        a, b = pts[i], pts[(i + 1) % n]
        if i not in abiertos and math.dist(a, b) > 75:
            nf = normal_fuera(pol, a, b); m = lerp(a, b, .5); M.torres.append((m[0] + nf[0] * (h + 4), m[1] + nf[1] * (h + 4), 10.0, math.atan2(nf[1], nf[0])))

def asedio(M, a, b, fr, pol):
    """Donde puede arrimarse una torre de asedio: una franja llana de 13,65 m desde el campo hasta la cara del muro."""
    p = lerp(a, b, fr); nf = normal_fuera(pol, a, b); M.asedio.append((p, nf))
def escala(M, a, b, fr, nombre, dentro=False):
    p = lerp(a, b, fr); M.escalas.append((p[0], p[1], math.atan2(b[1] - a[1], b[0] - a[0]) + math.pi / 2, nombre, dentro))

# ── el fuerte (también la ciudadela alta)
FUERTE = [(-62, -126), (5, -136), (58, -122), (84, -92), (96, -42), (88, 8), (100, 52), (86, 104), (40, 126), (-30, 124), (-30, 100),
          (-71, 100), (-71, 130), (-78, 146), (-104, 142), (-108, 108), (-100, 48), (-88, -12), (-100, -58), (-82, -104)]
INTERIOR = [lerp(FUERTE[17], FUERTE[18], .55), (-55, -48), (-20, -40), (15, -52), (50, -46), lerp(FUERTE[3], FUERTE[4], .63)]
ALTA = INTERIOR + [FUERTE[3], FUERTE[2], FUERTE[1], FUERTE[0], FUERTE[19], FUERTE[18]]
X_FUERTE, BASE = (12, 62), (-8, -80)

def fuerte(M, ciudadela=False):
    M.recintos += [(FUERTE, 5.0 if ciudadela else 4.0), (ALTA, 11.0 if ciudadela else 10.0)]
    anillo(M, FUERTE, {10: ('todo', 'puerta del fuerte' if ciudadela else 'puerta'), 16: (.5, UNIDAD, 'poterna')}, FUERTE, dentro=ciudadela)
    anillo(M, INTERIOR, {1: (.5, 16.0, 'puerta alta'), 4: (.42, 15.0, 'rampa')}, ALTA, cerrado=False, dentro=True)
    escala(M, FUERTE[8], FUERTE[9], .75, 'E1' if not ciudadela else 'E4', ciudadela)
    escala(M, FUERTE[19], FUERTE[0], .5, 'E2' if not ciudadela else 'E3')
    if not ciudadela: asedio(M, FUERTE[17], FUERTE[18], .22, FUERTE)
    M.roca.append([(60, -146), (88, -104), (101, -44), (93, 8), (105, 52), (91, 106), (112, 124), (140, 108), (136, 52), (146, -4), (134, -64), (120, -120), (92, -152)])
    # la zona baja
    C = lambda pts, w=14.0, n='': M.calles.append((suave(pts), w, n))
    M.plazas += [(*X_FUERTE, 25), (-51, 86, 13)]
    C([(-50, 99), (-52, 80), (-42, 68), (-20, 62), (-4, 62)], n='puerta-X oeste')
    C([(-50, 86), (-30, 95), (0, 98), (30, 92), (44, 82), (30, 70)], n='puerta-X sur')
    C([(-92, 18), (-62, 24), (-30, 28), (5, 30), (40, 24), (74, 22)], n='atravesada')
    C([(34, 60), (58, 56), (72, 40), (74, 22)], n='este')
    C([(-58, 80), (-74, 64), (-77, 42), (-70, 25)], n='oeste')
    C([(-28, 28), (-34, 6), (-38, -18), (-37.5, -44), (-32, -62), (-16, -76)], n='puerta alta')
    C([(28, 27), (32, 6), (42, -16), (56, -32), (66, -48), (62, -68), (38, -80), (12, -84)], n='rampa')
    M.rampas.append(suave([(42, -16), (56, -32), (66, -48), (64, -60)]))
    # la zona alta
    M.plazas.append((*BASE, 25))
    C([(-28, -92), (-48, -100), (-64, -92), (-62, -70), (-50, -58), (-35, -56)], n='alta oeste')
    M.banderas += [('X' if not ciudadela else 'C', *X_FUERTE, (40, 40, 40), 1 if not ciudadela else 2), ('base', *BASE, AZUL, 2 if not ciudadela else 3)]
    M.sums.append((-56, -77, AZUL, 'alta'))
    if not ciudadela: M.sums += [(-62, 42, GRIS, 'oeste'), (58, 8, GRIS, 'este')]
    M.ed += [('torre', [(-8, -113, 0, 18, 18)], None), ('megaron', [(40, -100, 0, 26, 12)], None)]
    if not ciudadela:
        M.camp = (182, 214, math.atan2(100 - 214, -53 - 182))
        M.caminos += [suave([(172, 204), (112, 168), (40, 152), (-20, 152), (-50, 140), (-50, 112)]), suave([(-20, 150), (-92, 166), (-128, 132), (-132, 60), (-116, 22), (-104, 18)])]

# ── la ciudadela: el fuerte arriba y una ciudad baja en media luna
def puerta_en_entrante(a, b, t, hondo, ancho, sale):
    L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (d[1], -d[0])
    p1 = (a[0] + d[0] * t, a[1] + d[1] * t); p2 = (p1[0] + n[0] * hondo, p1[1] + n[1] * hondo); p3 = (p2[0] + d[0] * ancho, p2[1] + d[1] * ancho)
    p4 = (p3[0] - n[0] * (hondo + sale), p3[1] - n[1] * (hondo + sale)); p5 = (p4[0] + d[0] * 22, p4[1] + d[1] * 22)
    return [p1, p2, p3, p4, p5]
CIUDAD = [FUERTE[18], (-140, -96), (-205, -92), (-262, -40), (-282, 40), (-270, 130)] + puerta_en_entrante((-270, 130), (-226, 205), 24, 22, 27 + UNIDAD, 8) + \
         [(-226, 205), (-150, 262), (-60, 284), (30, 270), (92, 226), (104, 160), FUERTE[7]]
A_CIUDAD = (-22, 206)
def ciudadela(M):
    fuerte(M, True)
    POL = CIUDAD + FUERTE[8:18]
    M.recintos.insert(0, (POL, 2.0)); M.fuera_altura = 2.0
    anillo(M, CIUDAD, {7: ('todo', 'puerta grande'), 1: (.5, 16.0, 'puerta norte')}, POL, cerrado=False)
    escala(M, CIUDAD[12], CIUDAD[13], .5, 'E1'); escala(M, CIUDAD[3], CIUDAD[4], .62, 'E2'); escala(M, FUERTE[15], FUERTE[16], .5, 'E5', True)
    asedio(M, CIUDAD[13], CIUDAD[14], .27, POL); asedio(M, CIUDAD[3], CIUDAD[4], .3, POL)
    M.agua.append([(150, -200), (146, -60), (150, 40), (128, 112), (112, 160), (104, 232), (112, 380), (152, 380), (144, 236), (150, 170), (168, 116), (188, 40), (184, -60), (190, -200)])
    M.roca.append([(92, 226), (104, 160), (86, 104), (112, 124), (124, 164), (110, 236), (100, 260)])
    C = lambda pts, w=14.0, n='': M.calles.append((suave(pts), w, n))
    A, B = A_CIUDAD, (-172, -50)
    M.plazas += [(*A, 25), (*B, 25), (-220, 150, 13)]
    C([(-150, -66), (-200, -60), (-238, -20), (-246, 40), (-238, 110), (-222, 150), (-196, 196), (-140, 228), (-60, 244), (20, 234), (62, 206), (70, 172)], n='ronda')
    C([(70, 172), (20, 162), (-30, 166), (-75, 166), (-120, 146), (-140, 104), (-143, 60), (-138, 20), (-140, -20), (-146, -48), (-150, -66)], n='junto al fuerte')
    C([(-172, -92), (-172, -72)], n='puerta norte')
    C([(-53, 164), (-53, 132), (-53, 112)], n='a la puerta del fuerte')
    C([(-138, 19), (-124, 14), (-110, 15.6), (-94, 18)], n='a la poterna')
    C([(-241, 96), (-218, 94), (-174, 94), (-142, 92)], n='atravesada del oeste')
    C([(A_CIUDAD[0] + 4, 168), (A_CIUDAD[0], A_CIUDAD[1]), (A_CIUDAD[0] + 6, 238)], n='de A')
    C([(-246, 30), (-200, 22), (-160, 20), (-138, 20)], n='atravesada oeste')
    C([(-178, -27), (-190, 22), (-193, 94), (-209, 141)], n='media oeste')
    C([(-150, 224), (-150, 190), (-132, 162), (-122, 146)], n='radial sur')
    C([(-60, 244), (-58, 200), (-56, 167)], n='radial sureste')
    M.banderas += [('A', *A, (40, 40, 40), 1), ('B', *B, (40, 40, 40), 1)]
    M.sums += [(A_CIUDAD[0] + 50, A_CIUDAD[1] - 6, GRIS, 'junto a A'), (-128, -36, GRIS, 'junto a B')]
    M.camp = (-404, 300, math.atan2(156 - 300, -229 + 404))
    M.caminos += [suave([(-392, 290), (-330, 250), (-300, 206), (-270, 181), (-252, 170), (-240, 162)]), suave([(-330, 250), (-340, 120), (-326, -10), (-282, -100), (-210, -132), (-172, -112), (-172, -100)])]

# ── edificios: en la calle, luego lo que queda de la manzana
TIPOS = {
    'baja': [('almacen', (18, 26), (11, 14), 3), ('establo', (20, 26), (10, 13), 2), ('taller', (12, 16), (10, 13), 3), ('barracon', (26, 32), (10, 12), 2),
             ('casaL', (15, 20), (13, 17), 2), ('patio', (20, 26), (20, 26), 1)],
    'alta': [('barracon', (24, 32), (10, 12), 3), ('casaL', (16, 22), (14, 17), 2), ('almacen', (16, 24), (11, 14), 2), ('patio', (22, 28), (22, 28), 1)],
    'ciudad': [('parcela', (12.5, 16), (15, 19), 6), ('parcela', (18, 24), (18, 24), 3), ('parcela', (24, 30), (21, 27), 1)],
}
def partes(tipo, cx, cy, a, l, f, rnd):
    """Los cuerpos de un edificio (rectángulos), su forma real: L, U o patio."""
    p = rot(cx, cy, a)
    if tipo == 'casaL':
        lado = rnd.choice((-1, 1)); fr = f * .55
        return [(*p(0, -f / 2 + fr / 2), a, l, fr), (*p(lado * (l / 2 - fr * .5), fr / 2), a, fr, f - fr)]
    if tipo == 'patio':
        g = 6.5
        return [(*p(0, -f / 2 + g / 2), a, l, g), (*p(0, f / 2 - g / 2), a, l, g), (*p(-l / 2 + g / 2, 0), a, g, f - 2 * g), (*p(l / 2 - g / 2, 0), a, g, f - 2 * g)]
    if tipo == 'casaU':
        g = 6.0
        return [(*p(0, -f / 2 + g / 2), a, l, g), (*p(-l / 2 + g / 2, g / 2), a, g, f - g), (*p(l / 2 - g / 2, g / 2), a, g, f - g)]
    return [(cx, cy, a, l, f)]

class Suelo:
    """Lo prohibido para un edificio nuevo, en la rejilla de 1 m."""
    def __init__(s, M):
        s.M = M
        muro = s.muros_mascara(); roca = M.mascara(lambda d: [d.polygon([M.g(p) for p in r], fill=1) for r in M.roca + M.agua])
        dentro = np.zeros((M.ny, M.nx), bool)
        for pol, _ in M.recintos: dentro |= M.poligono(pol)
        calle = M.mascara(lambda d: [s.trazo(d, pts, w + 1.6) for pts, w, _ in M.calles])
        plaza = M.mascara(lambda d: [d.ellipse([M.g((x - r, y - r)), M.g((x + r, y + r))], fill=1) for x, y, r in M.plazas])
        circ = M.mascara(lambda d: [d.ellipse([M.g((x - R20 - 1.6, y - R20 - 1.6)), M.g((x + R20 + 1.6, y + R20 + 1.6))], fill=1)
                                    for x, y in [(b[1], b[2]) for b in M.banderas] + [(u[0], u[1]) for u in M.sums]])
        esc = M.mascara(lambda d: [d.ellipse([M.g((x - 11, y - 11)), M.g((x + 11, y + 11))], fill=1) for x, y, *_ in M.escalas])
        bocas = M.mascara(lambda d: [d.ellipse([M.g((x - 11, y - 11)), M.g((x + 11, y + 11))], fill=1) for p, q, *_ in M.puertas for k in (-14, 14)
                                     for x, y in [puerta_media(M, None, k, (p, q))]])
        s.dentro = ndimage.binary_erosion(dentro, iterations=2)
        s.muro, s.roca = muro, roca
        s.prohibido = ndimage.binary_dilation(muro, iterations=2) | ndimage.binary_dilation(roca, iterations=3) | calle | plaza | circ | esc | bocas | ~s.dentro
        s.edif = np.zeros_like(muro)
    def trazo(s, d, pts, w):
        g = [s.M.g(p) for p in pts]; d.line(g, fill=1, width=int(round(w)), joint='curve')
        for p in (g[0], g[-1]): d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=1)
    def muros_mascara(s):
        M = s.M
        def dib(d):
            for c, w, _ in M.cadenas: d.line([M.g(p) for p in c], fill=1, width=int(round(w)), joint='curve')
            for x, y, l, a in M.torres + flancos(M):
                p = rot(x, y, a); d.polygon([M.g(p(u, v)) for u, v in ((-l / 2, -l / 2), (l / 2, -l / 2), (l / 2, l / 2), (-l / 2, l / 2))], fill=1)
        return M.mascara(dib)
    def cabe(s, rects, margen=0.0):
        for cx, cy, a, l, f in rects:
            r = math.hypot(l, f) / 2 + 1
            i0, i1 = int(cy - s.M.y0 - r), int(cy - s.M.y0 + r) + 1; j0, j1 = int(cx - s.M.x0 - r), int(cx - s.M.x0 + r) + 1
            if i0 < 0 or j0 < 0 or i1 >= s.M.ny or j1 >= s.M.nx: return False
            ys, xs = np.mgrid[i0:i1, j0:j1]; X = xs + s.M.x0 + .5 - cx; Y = ys + s.M.y0 + .5 - cy
            u = X * math.cos(a) + Y * math.sin(a); v = -X * math.sin(a) + Y * math.cos(a)
            m = (abs(u) <= l / 2 + margen) & (abs(v) <= f / 2 + margen)
            if (s.prohibido[i0:i1, j0:j1] & m).any(): return False
        return True
    def pon(s, rects, margen=1.0):
        for cx, cy, a, l, f in rects:
            r = math.hypot(l, f) / 2 + 2
            i0, i1 = int(cy - s.M.y0 - r), int(cy - s.M.y0 + r) + 1; j0, j1 = int(cx - s.M.x0 - r), int(cx - s.M.x0 + r) + 1
            ys, xs = np.mgrid[i0:i1, j0:j1]; X = xs + s.M.x0 + .5 - cx; Y = ys + s.M.y0 + .5 - cy
            u = X * math.cos(a) + Y * math.sin(a); v = -X * math.sin(a) + Y * math.cos(a)
            s.prohibido[i0:i1, j0:j1] |= (abs(u) <= l / 2 + margen) & (abs(v) <= f / 2 + margen)
            s.edif[i0:i1, j0:j1] |= (abs(u) <= l / 2) & (abs(v) <= f / 2)

def flancos(M):
    """Las torres a los lados de una puerta en tramo seguido, hacia fuera."""
    t = []
    for p, q, nf, flanco in M.torreones:
        if not flanco: continue
        w = math.dist(p, q); u = ((q[0] - p[0]) / w, (q[1] - p[1]) / w)
        for c, sg in ((p, -1), (q, 1)): t.append((c[0] + u[0] * sg * 5 + nf[0] * (UNIDAD / 2 + 4), c[1] + u[1] * sg * 5 + nf[1] * (UNIDAD / 2 + 4), 10.0, math.atan2(nf[1], nf[0])))
    return t
def subidas(M, S):
    """Las subidas al paso del muro, por dentro (6 m de ancho, 20 de largo, pegadas al muro): una junto a cada puerta y otra cada unos 90 m de
    muro; nunca sobre una calle, una plaza ni una boca."""
    calle = M.mascara(lambda d: [S.trazo(d, pts, w + 2) for pts, w, _ in M.calles] + [d.ellipse([M.g((x - r, y - r)), M.g((x + r, y + r))], fill=1) for x, y, r in M.plazas])
    bocas = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q, *_ in M.puertas]
    puestas = []
    ptc = [(x, y) for pts, w, _ in M.calles for x, y, _ in remuestra(pts, 2.0)] + [(x + r * math.cos(t / 8), y + r * math.sin(t / 8)) for x, y, r in M.plazas for t in range(50)]
    for c, w, pol in M.cadenas:
        cur = remuestra(c, 2.0); largo = (len(cur) - 1) * 2
        desde_boca = [k for k, (x, y, _) in enumerate(cur) if min(math.dist((x, y), b) for b in bocas) < 30]
        quiero = sorted(set([k for k in (0, len(cur) - 1) if k in desde_boca] + list(range(45, len(cur) - 10, 45))))
        for k0 in quiero:
            for dk in (0, 4, -4, 8, -8, 12, -12, 16, -16):
                k = k0 + dk
                if not 6 <= k < len(cur) - 6: continue
                x, y, (tx, ty) = cur[k]; nf = (ty, -tx)
                if not punto_en(pol, (x - nf[0] * 12, y - nf[1] * 12)): nf = (-nf[0], -nf[1])
                cx, cy = x - nf[0] * (w / 2 + 3.2), y - nf[1] * (w / 2 + 3.2)
                r = (cx, cy, math.atan2(ty, tx), 20, 6)
                if any(math.dist((cx, cy), b) < 26 for b in bocas) or any(math.dist((cx, cy), q[:2]) < 40 for q in puestas): continue
                if not S.cabe([r]) and not cabe_en(M, calle | ~S.dentro, r): continue
                if cabe_en(M, calle, r) and dentro_de(M, S, r):
                    cj = callejon(M, S, r, (-nf[0], -nf[1]), ptc)
                    if cj is None: continue
                    puestas.append(r); M.ed.append(('subida', [r], None)); S.pon([r], 1.0); break
def callejon(M, S, r, dentro, ptc):
    """El paso de 6 m del pie de una subida (el extremo de abajo, hacia dentro) a la calle más cercana a la que se llega en recto sin muro,
    roca ni edificio. Lo aparta para que nada se ponga encima."""
    cx, cy, a, l, f = r; t = (math.cos(a), math.sin(a)); duro = S.muro | S.roca | S.edif
    mejor = None
    for sg in (-1, 1):
        pie = (cx + t[0] * sg * (l / 2 + 4) + dentro[0] * 1.5, cy + t[1] * sg * (l / 2 + 4) + dentro[1] * 1.5)
        for q in sorted(ptc, key=lambda q: math.dist(q, pie))[:60]:
            if math.dist(q, pie) < 4: q = pie
            m = M.mascara(lambda d: (d.line([M.g(pie), M.g(q)], fill=1, width=6), d.ellipse([M.g((pie[0] - 3, pie[1] - 3)), M.g((pie[0] + 3, pie[1] + 3))], fill=1)))
            if not (m & duro).any() and not (m & ~S.dentro).any():
                if mejor is None or math.dist(q, pie) < mejor[0]: mejor = (math.dist(q, pie), pie, q)
                break
    if mejor is None: return None
    _, pie, q = mejor
    S.prohibido |= M.mascara(lambda d: (d.line([M.g(pie), M.g(q)], fill=1, width=9), d.ellipse([M.g((pie[0] - 4.5, pie[1] - 4.5)), M.g((pie[0] + 4.5, pie[1] + 4.5))], fill=1)))
    M.callejones.append(([pie, q], 6.5)); M.pies.append((pie, r)); return pie
def cabe_en(M, mascara, r):
    cx, cy, a, l, f = r; rr = math.hypot(l, f) / 2 + 1
    i0, i1 = int(cy - M.y0 - rr), int(cy - M.y0 + rr) + 1; j0, j1 = int(cx - M.x0 - rr), int(cx - M.x0 + rr) + 1
    ys, xs = np.mgrid[i0:i1, j0:j1]; X = xs + M.x0 + .5 - cx; Y = ys + M.y0 + .5 - cy
    u = X * math.cos(a) + Y * math.sin(a); v = -X * math.sin(a) + Y * math.cos(a)
    return not (mascara[i0:i1, j0:j1] & (abs(u) <= l / 2) & (abs(v) <= f / 2)).any()
def dentro_de(M, S, r):
    m = np.zeros((M.ny, M.nx), bool)
    for pol, _ in M.recintos: m |= M.poligono(pol)
    return cabe_en(M, ~m, r)

def zona_de(M, x, y):
    if M.nombre == 'ciudadela' and not punto_en(FUERTE, (x, y)): return 'ciudad'
    return 'alta' if punto_en(ALTA, (x, y)) else 'baja'
def punto_en(pol, p):
    x, y = p; dentro = False
    for (x0, y0), (x1, y1) in zip(pol, pol[1:] + pol[:1]):
        if (y0 > y) != (y1 > y) and x < x0 + (y - y0) * (x1 - x0) / (y1 - y0): dentro = not dentro
    return dentro

def poblar(M, semilla):
    S = Suelo(M); rnd = random.Random(semilla)
    for tipo, rects, _ in M.ed:
        if not S.cabe(rects, -1.5): print('no cabe', tipo)
        S.pon(rects)
    subidas(M, S)
    fijos = len(M.ed)
    def elige(zona):
        ops = TIPOS[zona]; t = rnd.choices(ops, [o[3] for o in ops])[0]
        return t[0], rnd.uniform(*t[1]), rnd.uniform(*t[2])
    def colocar(zona, tipo, cx, cy, a, l, f):
        if tipo == 'parcela':
            casa = rnd.choice(('casaL', 'casaL', 'patio', 'casaU')); fc = min(f, rnd.uniform(14, 17)) if casa != 'patio' else min(f, l)
            if casa == 'patio': fc = l = min(l, 24);
            p = rot(cx, cy, a)
            hc = p(0, -f / 2 + fc / 2)
            if not S.cabe([(cx, cy, a, l, f)]): return False
            M.parcelas.append((cx, cy, a, l, f)); M.ed.append((casa, partes(casa, *hc, a, l - 1, fc - 1, rnd), None)); S.pon([(cx, cy, a, l, f)], .8)
            return True
        rs = partes(tipo, cx, cy, a, l, f, rnd)
        if not S.cabe(rs): return False
        M.ed.append((tipo, rs, None)); S.pon(rs, .6); return True
    # en la calle: de un lado y del otro, cada pocos un paso de 6 m
    for pts, w, _ in M.calles:
        cur = remuestra(pts)
        for lado in (-1, 1):
            k, desde_paso = 3, 0
            while k < len(cur) - 3:
                x, y, (tx, ty) = cur[k]; zona = zona_de(M, x, y); tipo, l0, f0 = elige(zona); nx, ny = -ty * lado, tx * lado
                for esc, atras in ((1, 0), (.8, 0), (.62, 0), (.8, 2.5), (.55, 2.5)):
                    l, f = l0 * esc, max(8.0, f0 * esc) if tipo != 'parcela' else max(15.0, f0 * esc); sep = w / 2 + 1.6 + atras + f / 2
                    if tipo == 'parcela' and l < 12.5: continue
                    cx, cy = x + tx * l / 2 + nx * sep, y + ty * l / 2 + ny * sep
                    if colocar(zona, tipo if l >= 12 or tipo == 'parcela' else 'taller', cx, cy, math.atan2(ty, tx) + (math.pi if lado < 0 else 0), l, f):
                        desde_paso += 1; paso = 6.5 if desde_paso % 3 == 0 else 1.0
                        k += int(l + paso); break
                else: k += 2
    frente = len(M.ed) - fijos
    # lo de detrás: lo que queda de cada manzana, de mayor a menor, mirando a la calle más cercana
    ptc = np.array([(x, y, tx, ty, w) for pts, w, _ in M.calles for x, y, (tx, ty) in remuestra(pts, 2.0)])
    for intento in range(8):
        libre = ~S.prohibido
        edt = ndimage.distance_transform_edt(libre)
        cand = np.array([(i, j) for i, j in np.argwhere(edt >= 3.0) if i % 3 == 0 and j % 3 == 0])
        if not len(cand): break
        X = cand[:, 1] + M.x0 + .5; Y = cand[:, 0] + M.y0 + .5
        cerca = np.array([int(((ptc[:, 0] - x) ** 2 + (ptc[:, 1] - y) ** 2).argmin()) for x, y in zip(X, Y)])
        dcalle = np.hypot(ptc[cerca, 0] - X, ptc[cerca, 1] - Y) - ptc[cerca, 4] / 2
        orden = np.argsort(dcalle + rnd.random() * 0) if intento % 2 == 0 else np.argsort(-edt[cand[:, 0], cand[:, 1]])
        for k in orden:
            i, j = cand[k]
            if S.prohibido[i, j]: continue
            x, y = X[k], Y[k]; zona = zona_de(M, x, y); qx, qy, tx, ty, w = ptc[cerca[k]]
            d = math.hypot(x - qx, y - qy) or 1; nx, ny = (x - qx) / d, (y - qy) / d; a = math.atan2(ty, tx)
            if tx * ny - ty * nx < 0: a += math.pi
            for _ in range(8):
                tipo, l, f = elige(zona)
                for esc in (1, .8, .62, .45, .32):
                    ll, ff = l * esc, f * esc
                    if min(ll, ff) < 7.5: continue
                    frente_ = dcalle[k] < 1.6 + ff + 6
                    cx, cy = (qx + nx * (w / 2 + 1.6 + ff / 2), qy + ny * (w / 2 + 1.6 + ff / 2)) if frente_ else (x, y)
                    t = tipo
                    if zona == 'ciudad' and (not frente_ or ll < 12.5): t = 'huerto'
                    elif t == 'parcela' and (not frente_ or ll < 12.5): continue
                    elif t not in ('huerto', 'parcela') and min(ll, ff) < 9: t = 'cobertizo'
                    if t == 'huerto':
                        if S.cabe([(cx, cy, a, ll, ff)]): M.huertos.append((cx, cy, a, ll, ff)); S.pon([(cx, cy, a, ll, ff)], .8); break
                    elif colocar(zona, t, cx, cy, a, ll, ff): break
                else: continue
                break
    calle = M.mascara(lambda d: [S.trazo(d, pts, w + 2.4) for pts, w, *_ in M.calles + M.callejones] + [d.ellipse([M.g((x - r - 1, y - r - 1)), M.g((x + r + 1, y + r + 1))], fill=1) for x, y, r in M.plazas])
    circ = M.mascara(lambda d: [d.ellipse([M.g((x - R20 - .8, y - R20 - .8)), M.g((x + R20 + .8, y + R20 + .8))], fill=1) for x, y in [(b[1], b[2]) for b in M.banderas] + [(u[0], u[1]) for u in M.sums]])
    bocas = M.mascara(lambda d: [d.ellipse([M.g((x - 9, y - 9)), M.g((x + 9, y + 9))], fill=1) for p, q, *_ in M.puertas for k in (-11, 11) for x, y in [puerta_media(M, None, k, (p, q))]])
    subs = M.mascara(lambda d: [d.polygon([M.g(q) for q in pa], fill=1) for t, rs, _ in M.ed if t == 'subida' for pa in rects_de([(r[0], r[1], r[2], r[3] + 4, r[4] + 4) for r in rs])])
    m = S.dentro & ~calle & ~circ & ~bocas & ~subs & ~ndimage.binary_dilation(S.muro, iterations=1)
    m = ndimage.binary_opening(m, iterations=2)
    S.manzana_g = ndimage.gaussian_filter(m.astype(float), 1.2); S.manzana = S.manzana_g > .5
    return S, fijos, frente

# ── altura y paso
def alturas(M, S):
    H = np.zeros((M.ny, M.nx))
    fuera = np.ones((M.ny, M.nx), bool)
    for pol, h in M.recintos:
        m = M.poligono(pol); H[m] = h; fuera &= ~m
    d = ndimage.distance_transform_edt(fuera)
    H = np.where(fuera, M.fuera_altura * np.clip(1 - d / 45, 0, 1) ** 1.5, H)
    H = ndimage.gaussian_filter(H, 5)
    for (x, y), (nx, ny) in M.asedio:  # delante de la torre de asedio, llano: el nivel del pie del muro
        h0 = H[int(y + ny * 9 - M.y0), int(x + nx * 9 - M.x0)]
        ys, xs = np.mgrid[0:M.ny, 0:M.nx]; X = xs + M.x0 - x; Y = ys + M.y0 - y; u = X * nx + Y * ny; v = -X * ny + Y * nx
        m = (u > 0) & (u < 62) & (abs(v) < 14); k = np.clip((62 - u) / 12, 0, 1) * np.clip((14 - abs(v)) / 6, 0, 1)
        H = np.where(m, H * (1 - k) + h0 * k, H)
    return H
def rejilla(M, S, H, escalas=(), radio=6.3):
    """El grafo de paso de una unidad (13,65 m de frente) cada 2 m: sin muro, roca, agua, edificio ni parcela, y con 6,3 m libres alrededor."""
    duro = S.muro | S.roca | S.edif | (S.manzana if not escalas else False) | M.mascara(lambda d: [d.polygon([M.g(p) for p in pa], fill=1) for pa in rects_de(M.parcelas + M.huertos)])
    libre = ndimage.distance_transform_edt(~duro)
    ok = libre >= radio
    for x, y, *_ in escalas:
        m = M.mascara(lambda d: d.ellipse([M.g((x - 16, y - 16)), M.g((x + 16, y + 16))], fill=1)); ok |= m & ~(S.edif | S.roca)
    calle = M.mascara(lambda d: [S.trazo(d, pts, w) for pts, w, *_ in M.calles + M.callejones] + [d.ellipse([M.g((x - r, y - r)), M.g((x + r, y + r))], fill=1) for x, y, r in M.plazas])
    dentro = np.zeros_like(ok)
    for pol, _ in M.recintos: dentro |= M.poligono(pol)
    fac = np.where(calle, 1.0, np.where(dentro, 1.15, 1.3))
    sub = (slice(0, None, int(PASO)), slice(0, None, int(PASO)))
    ok2, f2, h2 = ok[sub], fac[sub], H[sub]
    if escalas:
        esc2 = M.mascara(lambda d: [d.ellipse([M.g((x - 16, y - 16)), M.g((x + 16, y + 16))], fill=1) for x, y, *_ in escalas])[sub]; f2 = np.where(esc2, 4.0, f2)
    ny, nx = ok2.shape; idx = -np.ones((ny, nx), int); idx[ok2] = np.arange(ok2.sum())
    filas, cols, pesos = [], [], []
    for di, dj in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a = ok2[max(0, -di):ny - max(0, di), max(0, -dj):nx - max(0, dj)] if False else None
        i0, i1 = 0, ny - di; j0, j1 = max(0, -dj), nx - max(0, dj)
        A = ok2[i0:i1, j0:j1] & ok2[i0 + di:i1 + di, j0 + dj:j1 + dj]
        ia, ib = idx[i0:i1, j0:j1][A], idx[i0 + di:i1 + di, j0 + dj:j1 + dj][A]
        L = PASO * math.hypot(di, dj)
        w = L * (f2[i0:i1, j0:j1][A] + f2[i0 + di:i1 + di, j0 + dj:j1 + dj][A]) / 2 + 3 * np.abs(h2[i0:i1, j0:j1][A] - h2[i0 + di:i1 + di, j0 + dj:j1 + dj][A])
        filas += [ia, ib]; cols += [ib, ia]; pesos += [w, w]
    n = int(ok2.sum())
    G = csr_matrix((np.concatenate(pesos), (np.concatenate(filas), np.concatenate(cols))), shape=(n, n))
    return {'G': G, 'idx': idx, 'ok': ok2, 'nodos': np.argwhere(ok2)}
def nodo(R, M, p):
    i, j = int((p[1] - M.y0) / PASO), int((p[0] - M.x0) / PASO)
    if R['idx'][i, j] >= 0: return R['idx'][i, j]
    d = (R['nodos'][:, 0] - i) ** 2 + (R['nodos'][:, 1] - j) ** 2
    return int(np.argmin(d))
def camino(R, M, *pts):
    """La ruta por los puntos dados, en metros: (puntos, largo)."""
    total, todo = 0.0, []
    for a, b in zip(pts, pts[1:]):
        na, nb = nodo(R, M, a), nodo(R, M, b)
        dist, pred = dijkstra(R['G'], indices=na, return_predecessors=True)
        if not np.isfinite(dist[nb]): return None, None
        c = [nb]
        while c[-1] != na: c.append(pred[c[-1]])
        ps = [(R['nodos'][k][1] * PASO + M.x0 + 1, R['nodos'][k][0] * PASO + M.y0 + 1) for k in c[::-1]]
        total += largo_de(ps); todo += ps
    return todo, total
rects_de = lambda rs: [[rot(cx, cy, a)(u, v) for u, v in ((-l / 2, -f / 2), (l / 2, -f / 2), (l / 2, f / 2), (-l / 2, f / 2))] for cx, cy, a, l, f in rs]

# ── dibujo
def sombra(L, M, H):
    W = L.W; us = (np.arange(W) - L.ox) / L.S - M.x0; vs = (np.arange(W) - L.oy) / L.S - M.y0
    J = np.clip(us.astype(int), 0, M.nx - 1); I = np.clip(vs.astype(int), 0, M.ny - 1)
    gy, gx = np.gradient(H)
    sh = 1 + 0.5 * np.tanh(-(gx + gy) * 1.2)
    nv = np.floor(H / 1.5); curva = np.zeros_like(H, bool); curva[:, :-1] |= nv[:, :-1] != nv[:, 1:]; curva[:-1, :] |= nv[:-1, :] != nv[1:, :]
    curva = ndimage.binary_dilation(curva) & (H > .2)
    k = np.where(curva, .9, 1.0) * sh
    K = k[I][:, J]
    a = np.asarray(L.im).astype(float) * K[..., None]
    L.im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); L.d = ImageDraw.Draw(L.im, 'RGBA')
def rocas(L, pol, rnd):
    L.poly(pol, (128, 118, 104), (88, 80, 70), 2)
    xs = [p[0] for p in pol]; ys = [p[1] for p in pol]
    for _ in range(int((max(xs) - min(xs)) * (max(ys) - min(ys)) / 60)):
        x, y = rnd.uniform(min(xs), max(xs)), rnd.uniform(min(ys), max(ys))
        if punto_en(pol, (x, y)):
            r = rnd.uniform(1.5, 4); L.poly([(x + r * math.cos(k * 1.3 + r), y + r * .7 * math.sin(k * 1.3 + r)) for k in range(5)], (146, 136, 120), (96, 88, 76), 1)
def agua(L, pol, rnd):
    L.poly(pol, (78, 118, 150), (52, 84, 112), 2)
    xs = [p[0] for p in pol]; ys = [p[1] for p in pol]
    for _ in range(160):
        x, y = rnd.uniform(min(xs), max(xs)), rnd.uniform(min(ys), max(ys))
        if punto_en(pol, (x, y)): L.line([(x - 3, y), (x + 3, y - .5)], (110, 150, 176), .6)
def cubierta(L, M, rnd):
    """Fuera, en el lado del atacante: restos, piedras, carros rotos y máquinas."""
    cx, cy, _ = M.camp
    for x, y, t, a in M.cobertura:
        p = rot(x, y, a)
        if t == 'piedra': L.poly([p(2.2 * math.cos(k * 1.25), 1.6 * math.sin(k * 1.25)) for k in range(5)], (150, 142, 128), (96, 88, 76), 1)
        elif t == 'resto': L.poly([p(-5, -1), p(5, -1), p(5, 1), p(-5, 1)], (134, 124, 108), (90, 82, 72), 1); L.poly([p(4, -1), p(6, -1), p(6, 4), p(4, 4)], (134, 124, 108), (90, 82, 72), 1)
        elif t == 'carro': carro(L, x, y, a); carro(L, x + 1.5, y + 1.5, a)
        elif t == 'maquina':
            L.poly([p(-5, -3), p(5, -3), p(5, 3), p(-5, 3)], (124, 92, 58), C['borde'], 1)
            for v in (-2, 0, 2): L.line([p(-5, v), p(5, v)], C['madera'], .4)
            L.line([p(5, 0), p(8, 0)], C['madera'], .8)
        elif t == 'escalas':
            for v in (-1.2, 1.2): L.line([p(-5, v), p(5, v)], C['madera'], .35)
            for u in range(-4, 5, 2): L.line([p(u, -1.2), p(u, 1.2)], C['madera'], .25)
def tejados(L, tipo, rects):
    for cx, cy, a, l, f in rects:
        if l >= f: tejado(L, cx, cy, a, l, f)
        else: tejado(L, cx, cy, a + math.pi / 2, f, l)
def edificio(L, tipo, rects, rnd):
    if tipo == 'torre':
        cx, cy, a, l, f = rects[0]; x0, y0, x1, y1 = cx - l / 2, cy - f / 2, cx + l / 2, cy + f / 2
        L.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], PIEDRA, PIEDRA_B, 2)
        L.poly([(x0 + 3, y0 + 3), (x1 - 3, y0 + 3), (x1 - 3, y1 - 3), (x0 + 3, y1 - 3)], (128, 120, 108), PIEDRA_B, 1)
        u = x0
        while u < x1 - 1:
            for v in (y0, y1 - 1.4): L.poly([(u, v), (u + 1.4, v), (u + 1.4, v + 1.4), (u, v + 1.4)], PIEDRA_B)
            u += 2.8
    elif tipo == 'megaron':
        cx, cy, a, l, f = rects[0]; p = rot(cx, cy, a)
        L.poly([p(-l / 2, -f / 2), p(l / 2, -f / 2), p(l / 2, f / 2), p(-l / 2, f / 2)], (170, 160, 142), PIEDRA_B, 2)
        L.poly([p(-l / 2 + 2, -f / 2 + 2), p(l / 2 - 8, -f / 2 + 2), p(l / 2 - 8, f / 2 - 2), p(-l / 2 + 2, f / 2 - 2)], (120, 96, 70), C['borde'], 1)
        L.circ(*p(-2, 0), 2.2, (190, 120, 60), C['borde'], 1)
        for v in (-2.5, 2.5): L.circ(*p(l / 2 - 3, v), .9, PIEDRA_B)
    elif tipo == 'cisterna':
        cx, cy, *_ = rects[0]; L.circ(cx, cy, 4, PIEDRA, PIEDRA_B, 1); L.circ(cx, cy, 2.4, (40, 56, 70))
    elif tipo == 'granero':
        cx, cy, a, l, f = rects[0]
        for u in (-1, 1):
            for v in (-1, 1): L.circ(cx + u * l / 4, cy + v * f / 4, l / 4 - .4, C['tejA'], C['borde'], 1); L.circ(cx + u * l / 4, cy + v * f / 4, .8, C['tejB'])
    elif tipo == 'patio':
        cx = sum(r[0] for r in rects) / 4; cy = sum(r[1] for r in rects) / 4; a = rects[0][2]; l, g = rects[0][3], rects[0][4]; f = rects[2][4] + 2 * g
        p = rot(cx, cy, a); L.poly([p(-l / 2, -f / 2), p(l / 2, -f / 2), p(l / 2, f / 2), p(-l / 2, f / 2)], (196, 178, 136))
        tejados(L, tipo, rects)
    elif tipo == 'establo':
        cx, cy, a, l, f = rects[0]; tejado(L, cx, cy, a, l, f * .6); p = rot(cx, cy, a)
        for k in range(5): almiar(L, *p(-l / 2 + 2 + k * (l - 4) / 4, f * .36), .9)
    elif tipo == 'taller':
        cx, cy, a, l, f = rects[0]; tejado(L, cx, cy, a, l, f * .7); p = rot(cx, cy, a); cobertizo(L, *p(0, f * .38), a, l * .7, f * .22)
    elif tipo == 'subida': subida_dib(L, rects[0])
    elif tipo == 'cobertizo': cx, cy, a, l, f = rects[0]; cobertizo(L, cx, cy, a, l, f)
    else: tejados(L, tipo, rects)
def muros(L, M):
    """El muro transitable: pretil oscuro a los dos lados y el paso de arriba, claro; almenas en la cara de fuera; torres hacia fuera; y encima
    de cada puerta, el torreón con su explanada y las hojas cerradas."""
    for c, w, _ in M.cadenas: L.line(c, PIEDRA_B, w)
    for x, y, l, a in M.torres + flancos(M):
        p = rot(x, y, a); L.poly([p(-l / 2, -l / 2), p(l / 2, -l / 2), p(l / 2, l / 2), p(-l / 2, l / 2)], PIEDRA, PIEDRA_B, 1.5)
        L.poly([p(-l / 2 + 1.4, -l / 2 + 1.4), p(l / 2 - 1.4, -l / 2 + 1.4), p(l / 2 - 1.4, l / 2 - 1.4), p(-l / 2 + 1.4, l / 2 - 1.4)], (184, 176, 158))
    for c, w, _ in M.cadenas: L.line(c, PIEDRA, w - .5)
    for c, w, _ in M.cadenas: L.line(c, (186, 178, 160), w - 1.05)
    for c, w, pol in M.cadenas:
        for x, y, (tx, ty) in remuestra(c, 3.2)[1:-1]:
            nf = (ty, -tx)
            if punto_en(pol, (x + nf[0] * 9, y + nf[1] * 9)): nf = (-nf[0], -nf[1])
            ox, oy = x + nf[0] * (w / 2 - .4), y + nf[1] * (w / 2 - .4)
            L.poly([(ox - .6, oy - .6), (ox + .6, oy - .6), (ox + .6, oy + .6), (ox - .6, oy + .6)], PIEDRA_B)
    for p, q, nf, flanco in M.torreones:
        w = math.dist(p, q); u = ((q[0] - p[0]) / w, (q[1] - p[1]) / w); m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); a = math.atan2(u[1], u[0])
        r = rot(m[0], m[1], a); hond = UNIDAD + 3
        L.poly([r(-w / 2 - 3, -hond / 2), r(w / 2 + 3, -hond / 2), r(w / 2 + 3, hond / 2), r(-w / 2 - 3, hond / 2)], PIEDRA, PIEDRA_B, 2)
        L.poly([r(-w / 2 + 1, -hond / 2 + 2), r(w / 2 - 1, -hond / 2 + 2), r(w / 2 - 1, hond / 2 - 2), r(-w / 2 + 1, hond / 2 - 2)], (196, 188, 170), PIEDRA_B, 1)
        sg = 1 if (nf[0] * -u[1] + nf[1] * u[0]) > 0 else -1
        for k in (-1, 1):  # las hojas, cerradas, en la cara de fuera
            v0, v1 = sg * (hond / 2 - 3.6), sg * (hond / 2 - .4)
            L.poly([r(k * .4, v0), r(k * (w / 2 + 1), v0), r(k * (w / 2 + 1), v1), r(k * .4, v1)], (132, 86, 46), C['borde'], 1.5)
            for z in (.3, .6): L.linepx([r(k * (w / 2 + 1) * z, v0), r(k * (w / 2 + 1) * z, v1)], (86, 56, 30), 2)
def subida_dib(L, r):
    cx, cy, a, l, f = r; p = rot(cx, cy, a)
    L.poly([p(-l / 2, -f / 2), p(l / 2, -f / 2), p(l / 2, f / 2), p(-l / 2, f / 2)], (176, 168, 150), PIEDRA_B, 1)
    for k in range(1, int(l / 1.4)): L.linepx([p(-l / 2 + k * 1.4, -f / 2), p(-l / 2 + k * 1.4, f / 2)], (120, 112, 98), 1)
def asedio_dib(L, M, rotulo=False):
    fn = ImageFont.truetype('arialbd.ttf', 12 * L.SS)
    for (x, y), (nx, ny) in M.asedio:
        a = math.atan2(ny, nx); p = rot(x, y, a); h = UNIDAD / 2
        cs = [p(h, -h), p(h + 42, -h), p(h + 42, h), p(h, h), p(h, -h)]
        for q0, q1 in zip(cs, cs[1:]):
            for k in range(0, int(math.dist(q0, q1)), 4): L.line([lerp(q0, q1, k / math.dist(q0, q1)), lerp(q0, q1, min(1, (k + 2.2) / math.dist(q0, q1)))], (128, 52, 128), .9)
        L.poly([p(h + 44, -4), p(h + 52, -4), p(h + 52, 4), p(h + 44, 4)], (150, 112, 70), (80, 40, 80), 1.5)
        L.line([p(h + 44, 0), p(h + 36, 0)], (80, 40, 80), .8)
        if rotulo:
            px, py = L.P(*p(h + 60, 0)); L.d.text((px - 30 * L.SS, py - 8 * L.SS), 'torre de asedio', fill=(110, 40, 110), font=fn, stroke_width=2 * L.SS, stroke_fill=(255, 255, 255))
def escalas_dib(L, M, rotulo=False):
    fn = ImageFont.truetype('arialbd.ttf', 12 * L.SS)
    for x, y, a, nombre, _ in M.escalas:
        if nombre not in getattr(M, 'ejemplos', ()): continue
        p = rot(x, y, a)
        for v in (-3, 3): L.line([p(-9, v), p(9, v)], (60, 40, 20), 1.3); L.line([p(-9, v), p(9, v)], NARANJA, .8)
        for u in range(-8, 9, 3): L.line([p(u, -3), p(u, 3)], NARANJA, .6)
        if rotulo:
            px, py = L.P(*p(-15, 0)); L.d.text((px - 9 * L.SS, py - 8 * L.SS), nombre, fill=NARANJA, font=fn, stroke_width=2 * L.SS, stroke_fill=(255, 255, 255))
def escalables(L, M, S):
    """Los tramos donde se puede poner una escala: muro sin torre, puerta, agua ni roca delante; una raya naranja por fuera."""
    tor = [(x, y) for x, y, *_ in M.torres + flancos(M)] + [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q, *_ in M.puertas]
    total = 0.0
    for c, w, pol in M.cadenas:
        tramo = []
        for x, y, (tx, ty) in remuestra(c, 2.0):
            nf = (ty, -tx)
            if punto_en(pol, (x + nf[0] * 12, y + nf[1] * 12)): nf = (-nf[0], -nf[1])
            o = (x + nf[0] * (w / 2 + 3), y + nf[1] * (w / 2 + 3)); f = (x + nf[0] * (w / 2 + 10), y + nf[1] * (w / 2 + 10))
            i, j = int(f[1] - M.y0), int(f[0] - M.x0)
            bien = 0 <= i < M.ny and 0 <= j < M.nx and not S.roca[i, j] and min(math.dist(o, t) for t in tor) > 12
            if bien: tramo.append(o)
            if (not bien or (x, y) == tuple(c[-1])) and len(tramo) > 3: L.line(tramo, NARANJA + (170,), 2.2); total += largo_de(tramo); tramo = []
            elif not bien: tramo = []
        if len(tramo) > 3: L.line(tramo, NARANJA + (170,), 2.2); total += largo_de(tramo)
    M.escalable = total
def campamento(L, M):
    x, y, a = M.camp; p = rot(x, y, a)
    pts = [p(-14, -14), p(14, -14), p(14, 14), p(-14, 14), p(-14, -14)]
    for q0, q1 in zip(pts, pts[1:]):
        if abs(q0[0] - p(14, 0)[0]) < .1 and False: continue
    for (u0, v0), (u1, v1) in (((14, -14), (14, -7)), ((14, 7), (14, 14)), ((14, 14), (-14, 14)), ((-14, 14), (-14, -14)), ((-14, -14), (14, -14))):
        L.line([p(u0, v0), p(u1, v1)], C['empal'], .8)
    for u, v in ((-6, -6), (-6, 6), (2, 0)): L.circ(*p(u, v), 3, (220, 210, 186), C['borde'], 1)
def calles_dib(L, M):
    for pts, w in M.callejones: L.line(pts, C['calle_b'], w + 1.2); L.circ(*pts[0], w / 2 + .6, C['calle_b'])
    for pts, w, _ in M.calles: L.line(pts, C['calle_b'], w + 1.2)
    for x, y, r in M.plazas: L.circ(x, y, r + .6, C['calle_b'])
    for pts, w, _ in M.calles:
        L.line(pts, C['calle'], w)
        for p in (pts[0], pts[-1]): L.circ(*p, w / 2, C['calle'])
    for pts, w in M.callejones: L.line(pts, C['calle'], w); L.circ(*pts[0], w / 2, C['calle'])
    for x, y, r in M.plazas: L.circ(x, y, r, (206, 190, 150))
    for pts in M.rampas:
        L.line(pts, (186, 168, 128), 12)
        for x, y, (tx, ty) in remuestra(pts, 3.0)[1:-1]: L.line([(x - ty * 6, y + tx * 6), (x + ty * 6, y - tx * 6)], (150, 132, 96), .35)
def parcela_dib(L, r, huerto=False):
    cx, cy, a, l, f = r; p = rot(cx, cy, a)
    L.poly([p(-l / 2, -f / 2), p(l / 2, -f / 2), p(l / 2, f / 2), p(-l / 2, f / 2)], (150, 152, 96) if huerto else (164, 152, 110))
    if huerto:
        for k in range(1, int(f / 2.2)): L.linepx([p(-l / 2 + 1, -f / 2 + k * 2.2), p(l / 2 - 1, -f / 2 + k * 2.2)], (112, 126, 70), 1)
    cs = [p(-l / 2, -f / 2), p(l / 2, -f / 2), p(l / 2, f / 2), p(-l / 2, f / 2), p(-l / 2, -f / 2)]
    for q0, q1 in zip(cs, cs[1:]): L.line([q0, q1], C['madera'], .35)
def manzanas_dib(L, M, S):
    W = L.W; us = ((np.arange(W) - L.ox) / L.S - M.x0); vs = ((np.arange(W) - L.oy) / L.S - M.y0)
    J = np.clip(us.astype(int), 0, M.nx - 1); I = np.clip(vs.astype(int), 0, M.ny - 1)
    m = S.manzana; borde = m & ~ndimage.binary_erosion(m)
    a = np.asarray(L.im).astype(float); mm = m[I][:, J]; bb = borde[I][:, J]
    a[mm] = a[mm] * .35 + np.array((140, 128, 90)) * .65; a[bb] = (96, 70, 44)
    L.im = Image.fromarray(a.astype(np.uint8)); L.d = ImageDraw.Draw(L.im, 'RGBA')
def escena(L, M, S, H):
    rnd = random.Random(11)
    dentro_m = None
    for pol, h in M.recintos: L.poly(pol, (156, 144, 108) if h < 8 else (164, 152, 114))
    sombra(L, M, H)
    for r in M.agua: agua(L, r, rnd)
    for r in M.roca: rocas(L, r, rnd)
    for pts in M.caminos: L.line(pts, C['camino'], 9)
    calles_dib(L, M); manzanas_dib(L, M, S)
    for r in M.parcelas: parcela_dib(L, r)
    for r in M.huertos: parcela_dib(L, r, True)
    cubierta(L, M, rnd)
    for tipo, rects, _ in M.ed: edificio(L, tipo, rects, rnd)
    muros(L, M); asedio_dib(L, M); campamento(L, M)
def disco(L, x, y, col, txt, r=15):
    fb = ImageFont.truetype('arialbd.ttf', int(r * 1.4) * L.SS); d = L.d
    cx, cy = L.P(x, y); R = r * L.SS; d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=col, outline=(250, 246, 230), width=2 * L.SS)
    w = d.textlength(txt, font=fb); d.text((cx - w / 2, cy - R * .88), txt, fill=(255, 255, 255), font=fb)
def tienda(L, x, y, col):
    cx, cy = L.P(x, y); R = 15 * L.SS; d = L.d
    d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=col, outline=(250, 246, 230), width=2 * L.SS)
    d.polygon([(cx, cy - 9 * L.SS), (cx - 9 * L.SS, cy + 7 * L.SS), (cx + 9 * L.SS, cy + 7 * L.SS)], fill=(250, 246, 230))
def bandera_atacante(M): x, y, a = M.camp; return (x, y)
def sum_atacante(M): x, y, a = M.camp; p = rot(x, y, a); return p(-6, 48)
def iconos(L, M, orden=False):
    fo = ImageFont.truetype('arialbd.ttf', 12 * L.SS)
    for letra, x, y, col, o in M.banderas:
        if letra == 'base': tienda(L, x, y, AZUL)
        else: disco(L, x, y, col, letra)
        if orden:
            cx, cy = L.P(x, y); R = 8 * L.SS; cx += 16 * L.SS; cy -= 16 * L.SS
            L.d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=(250, 246, 236), outline=(40, 40, 40), width=L.SS)
            w = L.d.textlength(str(o), font=fo); L.d.text((cx - w / 2, cy - 7 * L.SS), str(o), fill=(40, 40, 40), font=fo)
    tienda(L, *bandera_atacante(M), ROJO); disco(L, *sum_atacante(M), ROJO, '+')
    for x, y, col, _ in M.sums: disco(L, x, y, col, '+')
def titulo(L, t):
    f = ImageFont.truetype('arialbd.ttf', 20 * L.SS); L.d.rectangle([0, 0, L.W, 34 * L.SS], fill=(250, 246, 236)); L.d.text((12 * L.SS, 6 * L.SS), t, fill=(30, 30, 30), font=f)
def flecha(L, pts, col, estilo='lleno', px=5):
    pts = [L.P(*p) for p in suave(pts, 2)]
    if estilo == 'lleno': L.d.line(pts, fill=col, width=px * L.SS, joint='curve')
    else:
        acc, tramo = 0, (14 if estilo == 'raya' else 5) * L.SS
        for a, b in zip(pts, pts[1:]):
            if int(acc / tramo) % 2 == 0: L.d.line([a, b], fill=col, width=px * L.SS)
            acc += math.dist(a, b)
    (x0, y0), (x1, y1) = pts[max(0, len(pts) - 6)], pts[-1]; a = math.atan2(y1 - y0, x1 - x0); r = 12 * L.SS
    L.d.polygon([(x1 + r * math.cos(a), y1 + r * math.sin(a)), (x1 + r * math.cos(a + 2.5), y1 + r * math.sin(a + 2.5)), (x1 + r * math.cos(a - 2.5), y1 + r * math.sin(a - 2.5))], fill=col)

# ── comprobaciones
def comprobar(M, S, H, R):
    avisos = []
    duro = S.muro | S.roca | S.edif | M.mascara(lambda d: [d.polygon([M.g(p) for p in pa], fill=1) for pa in rects_de(M.parcelas + M.huertos)])
    dist = ndimage.distance_transform_edt(~duro)
    for nombre, x, y in [(b[0], b[1], b[2]) for b in M.banderas] + [(f'sum {u[3]}', u[0], u[1]) for u in M.sums]:
        i, j = int(y - M.y0), int(x - M.x0)
        if dist[i, j] < R20 + .5: avisos.append(f'{nombre}: el círculo toca algo a {dist[i, j]:.1f} m')
        ys, xs = np.mgrid[-20:21, -20:21]; m = xs ** 2 + ys ** 2 <= 400
        hs = H[i - 20:i + 21, j - 20:j + 21][m]
        if hs.max() - hs.min() > 1: avisos.append(f'{nombre}: desnivel {hs.max() - hs.min():.1f} m')
        if not nombre.startswith('sum') and (S.roca[i - 45:i + 46, j - 45:j + 46]).any(): avisos.append(f'{nombre}: roca a menos de 45 m')
    # edificios contra muros, calles y entre sí
    muro_d = ndimage.binary_dilation(S.muro, iterations=1)
    sin_sub = S.edif.copy()
    for t, rs, _ in M.ed:
        if t == 'subida': sin_sub &= ~ndimage.binary_dilation(M.mascara(lambda d: [d.polygon([M.g(q) for q in pa], fill=1) for pa in rects_de(rs)]), iterations=2)
    if (sin_sub & muro_d).any(): avisos.append(f'edificio pisado por muro: {int((S.edif & muro_d).sum())} m²')
    calle = M.mascara(lambda d: [S.trazo(d, pts, w) for pts, w, _ in M.calles])
    if (S.edif & calle).sum() > 3: avisos.append(f'edificio sobre calle: {int((S.edif & calle).sum())} m²')
    # calles que acaban en nada: cada punta, en otra calle, una plaza, una puerta o un círculo
    destinos = [(x, y, r) for x, y, r in M.plazas] + [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 12) for p, q, *_ in M.puertas] + [(b[1], b[2], R20) for b in M.banderas] + [(u[0], u[1], R20) for u in M.sums]
    for k, (pts, w, nombre) in enumerate(M.calles):
        for p in (pts[0], pts[-1]):
            otra = any(min(math.dist(p, q) for q in o[0]) < o[1] / 2 + 3 for kk, o in enumerate(M.calles) if kk != k)
            if not otra and not any(math.dist(p, (x, y)) < r + 4 for x, y, r in destinos): avisos.append(f'calle «{nombre}» acaba en nada en ({p[0]:.0f}, {p[1]:.0f})')
    # manzanas con hueco: dentro, sin calle ni nada, donde cabe un círculo de 7 m
    libre = S.dentro & ~S.prohibido
    hueco = ndimage.distance_transform_edt(libre) >= 7
    lab, n = ndimage.label(hueco)
    for k in range(1, n + 1):
        ys, xs = np.nonzero(lab == k); avisos.append(f'hueco en una manzana hacia ({xs.mean() + M.x0:.0f}, {ys.mean() + M.y0:.0f})')
    # bocas: libres a los dos lados
    for p, q, nombre, _ in M.puertas:
        w = math.dist(p, q); m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); t = ((q[0] - p[0]) / w, (q[1] - p[1]) / w); n_ = (-t[1], t[0])
        for s_ in (-12, 0, 12):
            x, y = m[0] + n_[0] * s_, m[1] + n_[1] * s_
            if dist[int(y - M.y0), int(x - M.x0)] < UNIDAD / 2 - .6: avisos.append(f'{nombre}: boca estrecha a {s_:+d} m ({2 * dist[int(y - M.y0), int(x - M.x0)]:.1f} m)')
    # el atacante: su base y su suministro, enteros
    if M.camp and math.dist(bandera_atacante(M), sum_atacante(M)) < 2 * R20 + 2: avisos.append('el atacante: base y suministro se pisan')
    # torres de asedio: el pasillo no toca torre del muro y hay una subida cerca por dentro
    for (x, y), (nx, ny) in M.asedio:
        for tx, ty, l, a in M.torres + flancos(M):
            pt = rot(tx, ty, a)
            for u_, v_ in ((-l / 2, -l / 2), (l / 2, -l / 2), (l / 2, l / 2), (-l / 2, l / 2), (0, 0)):
                X, Y = pt(u_, v_); u = (X - x) * nx + (Y - y) * ny; v = -(X - x) * ny + (Y - y) * nx
                if -2 < u < UNIDAD / 2 + 44 and abs(v) < UNIDAD / 2 + 1: avisos.append(f'torre de asedio en ({x:.0f}, {y:.0f}): su pasillo toca una torre'); break
            else: continue
            break
        if min(math.dist((x, y), r[:2]) for _, r in M.pies) > 50: avisos.append(f'torre de asedio en ({x:.0f}, {y:.0f}): sin subida a menos de 50 m')
    # cada subida, al alcance del defensor por 6 m libres
    R6 = rejilla(M, S, H, radio=3.0); n0 = nodo(R6, M, BASE)
    d6 = dijkstra(R6['G'], indices=n0)
    for pie, r in M.pies:
        k = nodo(R6, M, pie); i, j = R6['nodos'][k]
        if not np.isfinite(d6[k]) or math.dist(pie, (j * PASO + M.x0 + 1, i * PASO + M.y0 + 1)) > 3.5: avisos.append(f'subida en ({r[0]:.0f}, {r[1]:.0f}): el defensor no llega')
    M.R6 = R6
    return avisos

def ruta_escala(M, R6, desde, nombre, dest):
    """Por escala: hasta su pie por fuera, arriba, por el paso del muro hasta la subida que mejor deja, abajo y por la calle (6 m libres)."""
    x, y, a, *_ = next(e for e in M.escalas if e[3] == nombre)
    cad = min(M.cadenas, key=lambda c: min(math.dist((x, y), q[:2]) for q in remuestra(c[0], 2.0)))
    c, w, pol = cad; cur = remuestra(c, 2.0); k0 = min(range(len(cur)), key=lambda k: math.dist((x, y), cur[k][:2]))
    pies = [(x + math.cos(a) * 12 * s_, y + math.sin(a) * 12 * s_) for s_ in (-1, 1)]
    fuera = next(q for q in pies if not punto_en(pol, q))
    p1, l1 = camino(R6, M, desde, fuera)
    kf = nodo(R6, M, fuera); i, j = R6['nodos'][kf]
    if p1 is None or math.dist(fuera, (j * PASO + M.x0 + 1, i * PASO + M.y0 + 1)) > 6: return None, None, None
    nd = nodo(R6, M, dest); dd = dijkstra(R6['G'], indices=nd)
    mejor = None
    for pie, r in M.pies:
        ks = min(range(len(cur)), key=lambda k: math.dist(r[:2], cur[k][:2]))
        if math.dist(r[:2], cur[ks][:2]) > w / 2 + 6: continue
        din = dd[nodo(R6, M, pie)]
        if not np.isfinite(din): continue
        tot = abs(ks - k0) * 2.0 + r[3] + din
        if mejor is None or tot < mejor[0]: mejor = (tot, ks, pie, r)
    if mejor is None: return None, None, None
    _, ks, pie, r = mejor
    paso = [cur[k][:2] for k in (range(k0, ks + 1) if ks >= k0 else range(k0, ks - 1, -1))]
    p3, l3 = camino(R6, M, pie, dest)
    return p1 + [(x, y)] + paso + [r[:2], pie] + p3, l1 + 12 + abs(ks - k0) * 2.0 + r[3] + l3, dict(fuera=round(l1), muro=round(abs(ks - k0) * 2.0), dentro=round(l3))

def hacer(M, construir, semilla, escala_px, centro, lado):
    construir(M)
    S, fijos, frente = poblar(M, semilla)
    if M.camp:
        rnd = random.Random(semilla + 1); cx, cy, a = M.camp
        cam = [q for pts in M.caminos for q in pts]
        dentro = np.zeros((M.ny, M.nx), bool)
        for pol, _ in M.recintos: dentro |= M.poligono(pol)
        dd = ndimage.distance_transform_edt(~dentro)
        k = 0
        while len(M.cobertura) < 90 and k < 4000:
            k += 1; x, y = rnd.uniform(M.x0 + 10, M.x1 - 10), rnd.uniform(M.y0 + 10, M.y1 - 10)
            i, j = int(y - M.y0), int(x - M.x0)
            if not (18 < dd[i, j] < 150) or S.roca[max(0, i - 6):i + 7, max(0, j - 6):j + 7].any(): continue
            if min(math.dist((x, y), q) for q in cam) < 12 or math.dist((x, y), (cx, cy)) < 30 or math.dist((x, y), sum_atacante(M)) < 26: continue
            if any(math.dist((x, y), (p[0] + n_[0] * 30, p[1] + n_[1] * 30)) < 34 for p, n_ in M.asedio): continue
            if ((x - cx) * math.cos(a) + (y - cy) * math.sin(a)) < -20: continue
            M.cobertura.append((x, y, rnd.choices(('piedra', 'resto', 'carro', 'maquina', 'escalas'), (6, 3, 1, 1, 1))[0], rnd.uniform(0, math.pi)))
    H = alturas(M, S)
    R = rejilla(M, S, H)
    L = Lienzo(escala_px, centro, lado); escena(L, M, S, H); iconos(L, M); titulo(L, M.titulo); L.guardar(OUT + f'{M.nombre}-v2-modelos.png')
    return S, H, R, fijos, frente

# ── lectura táctica
def tactica(M, S, H, R, rutas, finas, escalas_rutas, filas, escala_px, centro, lado):
    L = Lienzo(escala_px, centro, lado); escena(L, M, S, H)
    L.im = Image.blend(L.im, Image.new('RGB', L.im.size, (245, 240, 228)), .35); L.d = ImageDraw.Draw(L.im, 'RGBA')
    fn = ImageFont.truetype('arialbd.ttf', 13 * L.SS)
    for pts, col, estilo in finas: flecha(L, pts, col + (150,), estilo, 3)
    for pts, col, estilo in escalas_rutas: flecha(L, pts, NARANJA + (220,), 'punto', 4)
    for pts, col, estilo in rutas: flecha(L, pts, col + (230,), estilo)
    for x, y, col in [(b[1], b[2], (40, 40, 40)) for b in M.banderas] + [(u[0], u[1], GRIS) for u in M.sums] + [(*bandera_atacante(M), ROJO), (*sum_atacante(M), ROJO)]:
        a, b = L.P(x - R20, y - R20), L.P(x + R20, y + R20); L.d.ellipse([a[0], a[1], b[0], b[1]], outline=col + (200,), width=2 * L.SS)
    for p, q, nombre, _ in M.puertas:
        L.line([p, q], VERDE, .8)
        for r_ in (p, q): L.circ(*r_, 1.2, VERDE)
        m = math.dist(p, q); px, py = L.P((p[0] + q[0]) / 2 + 6, (p[1] + q[1]) / 2 - 6)
        L.d.text((px, py), f'{m:.2f} m'.replace('.', ','), fill=VERDE, font=fn, stroke_width=2 * L.SS, stroke_fill=(255, 255, 255))
    escalables(L, M, S); escalas_dib(L, M, True); asedio_dib(L, M, True)
    iconos(L, M, True)
    titulo(L, M.titulo + ' · lectura táctica')
    fl = ImageFont.truetype('arial.ttf', 15 * L.SS); h = (16 + 23 * len(filas)) * L.SS
    im = Image.new('RGB', (L.W, L.W + h), (250, 246, 236)); im.paste(L.im, (0, 0)); d = ImageDraw.Draw(im)
    for k, (t, col) in enumerate(filas): d.text((14 * L.SS, L.W + (8 + k * 23) * L.SS), t, fill=col, font=fl)
    im.resize((L.lado, (L.W + h) // L.SS), Image.LANCZOS).save(OUT + f'{M.nombre}-v2-tactica.png')

def puerta_media(M, nombre, hacia=0, pq=None):
    p, q, *_ = pq or next(x for x in M.puertas if x[2] == nombre); m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
    w = math.dist(p, q); n_ = (-(q[1] - p[1]) / w, (q[0] - p[0]) / w)
    return (m[0] + n_[0] * hacia, m[1] + n_[1] * hacia)
def escala_pie(M, nombre, lado):
    x, y, a, *_ = next(e for e in M.escalas if e[3] == nombre); return (x + math.cos(a) * 12 * lado, y + math.sin(a) * 12 * lado)

resumen = {}
# FUERTE
M = Mapa('fuerte', 'Fuerte v2 · dos zonas sobre el cerro, la puerta en un entrante',
         '', (-180, -175, 250, 265))
S, H, R, fijos, frente = hacer(M, fuerte, 4, 1.95, (35, 45), 900)
av = comprobar(M, S, H, R)
A0, Bs = bandera_atacante(M), BASE
G, Po = puerta_media(M, 'puerta'), puerta_media(M, 'poterna')
r_x, l_x = camino(R, M, A0, X_FUERTE)
r_xp, l_xp = camino(R, M, A0, puerta_media(M, 'poterna', -14), puerta_media(M, 'poterna', 14), X_FUERTE)
r_gx, l_gx = camino(R, M, puerta_media(M, 'puerta', -6), X_FUERTE)
r_b, l_b = camino(R, M, X_FUERTE, BASE)
r_dx, l_dx = camino(R, M, BASE, X_FUERTE)
r_dr, l_dr = camino(R, M, BASE, puerta_media(M, 'rampa', 10), puerta_media(M, 'rampa', -10), X_FUERTE)
sums = [(u[0], u[1]) for u in M.sums]
fin = []; neut = []
for u in M.sums:
    if u[2] != GRIS: continue
    a1, la = camino(R, M, A0, (u[0], u[1])); d1, ld = camino(R, M, BASE, (u[0], u[1])); fin += [(a1, ROJO, 'raya'), (d1, AZUL, 'raya')]; neut.append((u[3], la, ld))
esc = []; M.ejemplos = ('E1', 'E2')
for nombre, dest in (('E1', X_FUERTE), ('E2', BASE)):
    pe, le, tr = ruta_escala(M, M.R6, A0, nombre, dest); esc.append((pe, NARANJA, 'punto')); neut.append((nombre, le, None)); print(nombre, tr)
print('fuerte', av or 'ok'); print('rutas', [x is None for x in (l_x, l_xp, l_gx, l_b, l_dx, l_dr)], [n for n, a, b in neut if a is None])
filas = [('Rojo: el atacante, de su campamento a la X; raya, por la poterna', ROJO), ('Azul: el defensor, de su base a la X; raya, por la rampa', AZUL),
         ('Naranja: tramos donde cabe una escala; punteado, dos ejemplos (E1, E2)', NARANJA), ('Fino a rayas: a los suministros neutrales (+ gris)', (110, 80, 60)),
         ('Morado: sitio para arrimar una torre de asedio (13,65 m, llano). Rayado junto al muro: subidas de 6 m', (110, 40, 110)),
         ('Orden: 1 la X; 2 la base (no se toma mientras el azul tenga la X). Las puertas, cerradas', (40, 40, 40)),
         (f'A la X: rojo {l_x:.0f} m (poterna {l_xp:.0f}); de la puerta, {l_gx:.0f} m; azul {l_dx:.0f} m (rampa {l_dr:.0f})', (40, 40, 40)),
         (f'De la X a la base: {l_b:.0f} m · neutrales: ' + ', '.join(f'{n} rojo {a:.0f} / azul {b:.0f}' for n, a, b in neut if b), (40, 40, 40)),
         ('Por escala: ' + ', '.join(f'{n} {a:.0f} m' for n, a, b in neut if b is None) + ' · Verde: ancho de cada boca', (40, 40, 40))]
tactica(M, S, H, R, [(r_x, ROJO, 'lleno'), (r_xp, ROJO, 'raya'), (r_dx, AZUL, 'lleno'), (r_dr, AZUL, 'raya')], fin, esc, filas, 1.95, (35, 45), 900)
resumen['fuerte'] = dict(avisos=av, subidas=len(M.pies), edificios=len([e for e in M.ed if e[0] not in ('subida', 'cobertizo')]), cobertizos=len([e for e in M.ed if e[0] == 'cobertizo']), en_calle=frente, a_la_x=[l_x, l_xp], puerta_x=l_gx, x_base=l_b, azul_x=[l_dx, l_dr], neutrales=neut,
                         puertas=[(n, round(math.dist(p, q), 2)) for p, q, n, _ in M.puertas], dist_x_base=math.dist(X_FUERTE, BASE), dist_x_puerta=math.dist(X_FUERTE, G))
print(json.dumps(resumen['fuerte'], ensure_ascii=False, default=str))

ALTO_MURO, RAMPA, PRETIL, TOPE = 6.0, 30.0, 0.8, 6.0  # el paso de arriba sobre el suelo más alto de su zona; lo que baja la rampa de la alta a la baja; el rellano de una subida (`TOPE_SUBIDA`) (m)
def marching(G, nivel=.5):
    """Los segmentos de la curva de nivel `nivel` de G (rejilla de 1 m), en índices (j, i) + .5."""
    segs = []; ny, nx = G.shape; B = G > nivel
    k = B[:-1, :-1].astype(int) * 1 | B[:-1, 1:].astype(int) * 2 | B[1:, 1:].astype(int) * 4 | B[1:, :-1].astype(int) * 8
    def borde(i, j, e):
        if e == 0: a, b, t = G[i, j], G[i, j + 1], None; return (j + (nivel - a) / (b - a), i)
        if e == 1: a, b = G[i, j + 1], G[i + 1, j + 1]; return (j + 1, i + (nivel - a) / (b - a))
        if e == 2: a, b = G[i + 1, j], G[i + 1, j + 1]; return (j + (nivel - a) / (b - a), i + 1)
        a, b = G[i, j], G[i + 1, j]; return (j, i + (nivel - a) / (b - a))
    TABLA = {1: [(3, 0)], 2: [(0, 1)], 3: [(3, 1)], 4: [(1, 2)], 5: [(3, 0), (1, 2)], 6: [(0, 2)], 7: [(3, 2)], 8: [(2, 3)], 9: [(2, 0)], 10: [(0, 1), (2, 3)],
             11: [(2, 1)], 12: [(1, 3)], 13: [(1, 0)], 14: [(0, 3)]}
    for i, j in np.argwhere((k > 0) & (k < 15)):
        for e0, e1 in TABLA[int(k[i, j])]: segs.append((borde(i, j, e0), borde(i, j, e1)))
    return segs
def exportar_fuerte(M, S, H, ruta):
    """Lo que lee la escena (`src/batalla/campo/fuerte.ts`), en metros del plano."""
    def h(x, y): return float(H[min(M.ny - 1, max(0, int(y - M.y0))), min(M.nx - 1, max(0, int(x - M.x0)))])
    def suelo(x, y, a, l, f):
        p = rot(x, y, a); hs = [h(*p(u, v)) for u in (-l / 2, 0, l / 2) for v in (-f / 2, 0, f / 2)]; return round(min(hs), 2), round(max(hs), 2)
    r2 = lambda v: round(v, 2)
    # fuera las manzanas sin ningún edificio (restos diminutos del suavizado)
    lab, n = ndimage.label(S.manzana_g > .5)
    con = {lab[int(y - M.y0), int(x - M.x0)] for _, rs, _ in M.ed for x, y, _, _, _ in rs if 0 <= y - M.y0 < M.ny and 0 <= x - M.x0 < M.nx}
    vacias = [i for i in range(1, n + 1) if i not in con]
    print('manzanas vacías', [int((lab == i).sum()) for i in vacias])
    S.manzana_g = np.where(np.isin(lab, vacias), 0.0, S.manzana_g)
    piezas, pretiles = [], []
    def pieza(tipo, x, y, l, f, a, arriba):
        lo, _ = suelo(x, y, a, l, f); piezas.append([tipo, r2(x), r2(y), r2(l), r2(f), round(a, 4), lo, r2(arriba)])
    # el paso de arriba: una altura por zona (la alta, la del muro de en medio) y, en la baja, una rampa que sube a la alta junto a donde se juntan
    cad = []
    for c, w, pol in M.cadenas:
        ms, s0 = [], 0.0
        for a, b in zip(c, c[1:]):
            L = math.dist(a, b); nf = normal_fuera(pol, a, b); n = max(1, int(L))
            for i in range(n):
                x, y = lerp(a, b, (i + .5) / n); alta = punto_en(ALTA, (x - nf[0] * 3, y - nf[1] * 3))
                ms.append([x, y, s0 + L * (i + .5) / n, alta, suelo(x, y, math.atan2(b[1] - a[1], b[0] - a[0]), 1, w)[1]])
            s0 += L
        cad.append((c, w, pol, ms))
    ciudad = [k for k in cad if M.nombre == 'ciudadela' and k[2] is not FUERTE and k[2] is not ALTA]
    fuerte_ = [k for k in cad if not any(k is j for j in ciudad)]
    for *_, ms in fuerte_:
        sa = [m[2] for m in ms if m[3]]
        for m in ms: m.append(min((abs(m[2] - s) for s in sa), default=math.inf))
    Z = {True: max(m[4] for *_, ms in fuerte_ for m in ms if m[3]) + ALTO_MURO, False: max(m[4] for *_, ms in fuerte_ for m in ms if m[5] > 9 + RAMPA) + ALTO_MURO}
    for *_, ms in fuerte_:
        for m in ms: m[5] = Z[True] if m[5] <= 9 else max(Z[False], Z[True] - (Z[True] - Z[False]) * (m[5] - 9) / RAMPA, m[4] + 2)
    if ciudad:  # el muro de la ciudad, a su altura; en la punta que toca al fuerte, rampa hasta el paso de este
        arriba = [m for *_, ms in fuerte_ for m in ms]
        puntas = []
        for c, _, _, ms in ciudad:
            for fin, s_ in ((c[0], 0.0), (c[-1], largo_de(c))):
                q = min(arriba, key=lambda m: math.dist(fin, m[:2]))
                if math.dist(fin, q[:2]) < 20: puntas.append((ms, s_, q[5]))
        lejos = lambda ms, m: all(abs(m[2] - s_) > 9 + RAMPA for k, s_, _ in puntas if k is ms)
        z0 = max(m[4] for *_, ms in ciudad for m in ms if lejos(ms, m)) + ALTO_MURO
        for *_, ms in ciudad:
            for m in ms:
                m.append(max([z0, m[4] + 2] + [h_ - (h_ - z0) * max(0, abs(m[2] - s_) - 9) / RAMPA for k, s_, h_ in puntas if k is ms]))
        Z['ciudad'] = z0
    def alto(x, y):  # el paso de arriba del muro más cercano
        return min(((math.dist((x, y), m[:2]), m[5]) for *_, ms in cad for m in ms))[1]
    # el muro: en trozos de 12 m como mucho (en la rampa, de 1,5), con +v hacia fuera; en cada quiebro, un machón a la altura del paso
    for c, w, pol, ms in cad:
        s0 = 0.0
        for k, (a, b) in enumerate(zip(c, c[1:])):
            L = math.dist(a, b); nf = normal_fuera(pol, a, b); g = math.atan2(-nf[0], nf[1]); hs = [m[5] for m in ms if s0 <= m[2] < s0 + L]
            n = max(1, math.ceil(L / (1.5 if max(hs) - min(hs) > .01 else 12)))
            for i in range(n): x, y = lerp(a, b, (i + .5) / n); pieza('muro', x, y, L / n + .3, w, g, alto(x, y))
            if k: pieza('machon', *a, w, w, g, alto(*a))
            s0 += L
    # los pretiles, por los bordes de lo de arriba: a cada lado del muro (con inglete en los quiebros) y en sus extremos; nada de lo que cae
    # dentro de otro muro o de un torreón. Almenas en el de fuera (en el muro de en medio, hacia la baja)
    torreones = []
    for (_, _, nf, _), (p, q, *_) in zip(M.torreones, M.puertas):
        w = math.dist(p, q); m = lerp(p, q, .5); u = ((q[0] - p[0]) / w, (q[1] - p[1]) / w); g = math.atan2(u[1], u[0])
        if -u[1] * nf[0] + u[0] * nf[1] < 0: g += math.pi
        torreones.append((m, w + 6, UNIDAD + 3, g, alto(*m), p, q, u, nf))
    def en_muro(x, y, sin):
        for k_, (c, w, *_) in enumerate(cad):
            if k_ == sin: continue
            for a, b in zip(c, c[1:]):
                L = math.dist(a, b); t = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / L
                if -.05 < t < L + .05 and abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])) / L < w / 2 - .05: return True
        return False
    def en_torreon(x, y, sin=None):
        for k_, (m, l, f, g, *_) in enumerate(torreones):
            if k_ == sin: continue
            u = (x - m[0]) * math.cos(g) + (y - m[1]) * math.sin(g); v = -(x - m[0]) * math.sin(g) + (y - m[1]) * math.cos(g)
            if abs(u) < l / 2 - .05 and abs(v) < f / 2 - .05: return True
        return False
    def pretil(pts, almena, y=None, sin_muro=None, sin_torreon=None):
        rs = remuestra(pts, 1.6)
        for (x0, y0, _), (x1, y1, _) in zip(rs, rs[1:]):
            mx, my = (x0 + x1) / 2, (y0 + y1) / 2
            if math.dist((x0, y0), (x1, y1)) < .2 or en_muro(mx, my, sin_muro) or en_torreon(mx, my, sin_torreon): continue
            pretiles.append([r2(x0), r2(y0), r2(x1), r2(y1), r2(y if y is not None else alto(mx, my)), almena])
    for k_, (c, w, pol, _) in enumerate(cad):
        d = w / 2 - PRETIL / 2
        for lado in (1, -1):
            linea = []
            for i, v in enumerate(c):
                ns = [normal_fuera(pol, a, b) for a, b in zip(c[max(0, i - 1):i + 1], c[i:i + 2]) if a != b]
                if i == 0: ns = [normal_fuera(pol, c[0], c[1])]
                elif i == len(c) - 1: ns = [normal_fuera(pol, c[-2], c[-1])]
                mx, my = sum(n[0] for n in ns), sum(n[1] for n in ns); L = math.hypot(mx, my); mx, my = mx / L, my / L; e = d / max(.3, mx * ns[0][0] + my * ns[0][1])
                linea.append((v[0] + lado * mx * e, v[1] + lado * my * e))
            pretil(linea, int(lado == 1), sin_muro=k_)
        for a, b in ((c[0], c[1]), (c[-1], c[-2])):
            nf = normal_fuera(pol, a, b); pretil([(a[0] - nf[0] * d, a[1] - nf[1] * d), (a[0] + nf[0] * d, a[1] + nf[1] * d)], 0, sin_muro=k_)
    paso = alto
    for x, y, l, a in M.torres + flancos(M): pieza('torre', x, y, l, l, a, paso(x, y) + 3)
    # el torreón de cada boca, a la altura del paso, con su pretil; los pilares, a los lados de la boca del plano. En la boca de un entrante, una
    # torre en la punta de cada muro de al lado
    for k_, (m, l, f, g, y, p, q, u, nf) in enumerate(torreones):
        pieza('torreon', *m, l, f, g, y)
        p_ = rot(m[0], m[1], g); pretil([p_(-l / 2, -f / 2 + PRETIL / 2), p_(l / 2, -f / 2 + PRETIL / 2)], 0, y, sin_torreon=k_)
        pretil([p_(-l / 2, f / 2 - PRETIL / 2), p_(l / 2, f / 2 - PRETIL / 2)], 1, y, sin_torreon=k_)
        for s_ in (-1, 1): pretil([p_(s_ * (l / 2 - PRETIL / 2), -f / 2), p_(s_ * (l / 2 - PRETIL / 2), f / 2)], 0, y, sin_torreon=k_)
        # las dos hojas, abiertas hacia dentro a 75°, con el gozne en la cara de fuera del muro: se ven desde fuera
        largo = math.dist(p, q) / 2 - .3
        for c, s_ in ((p, 1), (q, -1)):
            gz = (c[0] + nf[0] * (UNIDAD / 2) + u[0] * s_ * .3, c[1] + nf[1] * (UNIDAD / 2) + u[1] * s_ * .3)
            dx, dy = u[0] * s_ * math.cos(math.radians(75)) - nf[0] * math.sin(math.radians(75)), u[1] * s_ * math.cos(math.radians(75)) - nf[1] * math.sin(math.radians(75))
            pieza('hoja', gz[0] + dx * largo / 2, gz[1] + dy * largo / 2, largo, .3, math.atan2(dy, dx), h(*m))
        if not M.torreones[k_][3]:
            for pts, _, pol, _ in [c for c in cad if len(c[0]) > 2]:
                for fin, tip, sig in ((pts[0], pts[1], pts[2]), (pts[-1], pts[-2], pts[-3])):
                    if math.dist(fin, m) > 30: continue
                    n_ = normal_fuera(pol, tip, sig); pieza('torre', tip[0] + n_[0] * (UNIDAD / 2 + 4), tip[1] + n_[1] * (UNIDAD / 2 + 4), 10.0, 10.0, math.atan2(n_[1], n_[0]), paso(*tip) + 3)
    for t, rs, _ in M.ed:
        if t != 'subida': continue
        cx, cy, a, l, f = rs[0]; pie = next(p for p, r in M.pies if r is rs[0])
        if (pie[0] - cx) * math.cos(a) + (pie[1] - cy) * math.sin(a) > 0: a += math.pi  # +u, hacia arriba
        # arriba, un rellano (TOPE) a la altura del paso de al lado: sin pretil entre los dos y con el suyo por fuera y al final
        p_ = rot(cx, cy, a); y = paso(*p_(l / 2 - TOPE / 2, 0)); lado = next(s for s in (1, -1) if en_muro(*p_(l / 2 - TOPE / 2, s * (f / 2 + 1.5)), None)); v = -lado * (f / 2 - PRETIL / 2)
        def en_rellano(q):
            dx, dy = (q[0] + q[2]) / 2 - cx, (q[1] + q[3]) / 2 - cy
            return l / 2 - TOPE < dx * math.cos(a) + dy * math.sin(a) < l / 2 and abs(dy * math.cos(a) - dx * math.sin(a)) < f / 2 + 1
        pretiles[:] = [q for q in pretiles if not en_rellano(q)]
        pretil([p_(l / 2 - TOPE, v), p_(l / 2 - PRETIL / 2, v), p_(l / 2 - PRETIL / 2, lado * f / 2)], 0, y)
        pieza('subida', cx, cy, l, f, a, y)
    edificios = [[t, r2(x), r2(y), r2(l), r2(f), round(a, 4), r2(h(x, y))] for t, rs, _ in M.ed if t != 'subida' for x, y, a, l, f in rs]
    # las cercas: el borde de cada manzana y el de las parcelas y los huertos
    # (los segmentos de la curva, unidos en líneas y de 3 m)
    sig, cercas = {}, []
    clave = lambda q: (round(q[0], 3), round(q[1], 3))
    for a, b in marching(S.manzana_g): sig.setdefault(clave(a), []).append(b); sig.setdefault(clave(b), []).append(a)
    hecho = set()
    for a0 in list(sig):
        if a0 in hecho: continue
        linea, q = [a0], a0; hecho.add(a0)
        while True:
            nx_ = [b for b in sig[q] if clave(b) not in hecho]
            if not nx_: break
            q = clave(nx_[0]); hecho.add(q); linea.append(q)
        if len(linea) > 1 and math.dist(linea[0], linea[-1]) < 1.5 and len(linea) > 3: linea.append(linea[0])
        rs, acum = [linea[0]], 0.0
        for q0, q1 in zip(linea, linea[1:]):
            acum += math.dist(q0, q1)
            if acum >= 3.0: rs.append(q1); acum = 0.0
        if rs[-1] != linea[-1]: rs.append(linea[-1])
        rs = [(x + M.x0 + .5, y + M.y0 + .5) for x, y in rs]
        cercas += [[*map(r2, q0), *map(r2, q1)] for q0, q1 in zip(rs, rs[1:]) if math.dist(q0, q1) > .3]
    for cx, cy, a, l, f in M.parcelas + M.huertos:
        p_ = rot(cx, cy, a); cs = [p_(-l / 2, -f / 2), p_(l / 2, -f / 2), p_(l / 2, f / 2), p_(-l / 2, f / 2)]
        cercas += [[*map(r2, q0), *map(r2, q1)] for q0, q1 in zip(cs, cs[1:] + cs[:1])]
    # el suelo cada 2 m: la altura (pasos de 0,2 m desde el '0'), lo de dentro (0/1) y, suaves (de '0' a 'X'), la calle, la manzana y la roca
    sub = (slice(0, None, 2), slice(0, None, 2))
    dentro = np.zeros((M.ny, M.nx), bool)
    for pol, _ in M.recintos: dentro |= M.poligono(pol)
    calle = M.mascara(lambda d: [S.trazo(d, pts, w) for pts, w, *_ in M.calles + M.callejones] + [d.ellipse([M.g((x - r, y - r)), M.g((x + r, y + r))], fill=1) for x, y, r in M.plazas]
                      + [S.trazo(d, pts, 9) for pts in M.caminos])
    suave_ = lambda m: [''.join(chr(48 + v) for v in fila) for fila in np.clip(np.round(ndimage.gaussian_filter(m.astype(float), 1.0)[sub] * 40), 0, 40).astype(int)]
    alto_s = np.clip(np.round(H[sub] / .2), 0, 70).astype(int)
    # dónde nace cada escuadra: el defensor en la plaza de su base, luego por las calles de la alta y de la baja; el atacante delante de su
    # campamento, en filas hacia fuera. [x, y, hacia x, hacia y]
    hacia = lambda x, y, d: (lambda L: [r2(x), r2(y), round(d[0] / L, 3), round(d[1] / L, 3)])(math.hypot(*d) or 1)
    sit_d = [hacia(BASE[0] + r * math.cos(t), BASE[1] + r * math.sin(t), (X_FUERTE[0] - BASE[0], X_FUERTE[1] - BASE[1])) for r in (0, 9, 18) for t in np.arange(0, 2 * math.pi, 8 / max(r, 8))]
    calles_s = sorted(((punto_en(ALTA, (x, y)), x, y, t) for pts, w, _ in M.calles for x, y, t in remuestra(pts, 3.0)), key=lambda c: (not c[0], math.dist(c[1:3], BASE)))
    sit_d += [hacia(x, y, (-t[1], t[0])) for _, x, y, t in calles_s]
    cx, cy, a = M.camp; d = (math.cos(a), math.sin(a)); p = rot(cx, cy, a)
    sit_a = sorted((hacia(*p(u, v), d) for u in range(24, 150, 6) for v in range(-90, 91, 6)), key=lambda q: math.dist(q[:2], p(24, 0)))
    fuera_ = lambda x, y: not (0 <= x - M.x0 < M.nx and 0 <= y - M.y0 < M.ny) or not (S.roca | dentro)[int(y - M.y0), int(x - M.x0)]
    sit_a = [q for q in sit_a if fuera_(*q[:2])]
    datos = dict(
        suelo=dict(x0=M.x0 + .5, y0=M.y0 + .5, paso=2, alturas=[''.join(chr(48 + v) for v in fila) for fila in alto_s], dentro=[''.join(str(int(v)) for v in fila) for fila in dentro[sub]],
                   calle=suave_(calle), manzana=[''.join(chr(48 + v) for v in fila) for fila in np.clip(np.round(S.manzana_g[sub] * 40), 0, 40).astype(int)], roca=suave_(M.mascara(lambda d: [d.polygon([M.g(p) for p in r], fill=1) for r in M.roca])),
                   **({'agua': suave_(M.mascara(lambda d: [d.polygon([M.g(p) for p in r], fill=1) for r in M.agua]))} if M.agua else {})),
        piezas=piezas, pretiles=pretiles, cercas=cercas, edificios=edificios, cobertura=[[t, r2(x), r2(y), round(g, 4), r2(h(x, y))] for x, y, t, g in M.cobertura],
        empalizada=[[*p(u0, v0), *p(u1, v1)] for (u0, v0), (u1, v1) in (((14, -14), (14, -7)), ((14, 7), (14, 14)), ((14, 14), (-14, 14)), ((-14, 14), (-14, -14)), ((-14, -14), (14, -14)))],
        puertas=[[n, *map(r2, p_), *map(r2, q_)] for p_, q_, n, _ in M.puertas],
        banderas=dict(x=list(X_FUERTE), base=list(BASE), atacante=[cx, cy], **{b[0].lower(): [b[1], b[2]] for b in M.banderas if b[0] in 'AB'}),
        suministros=dict(atacante=list(sum_atacante(M)), **{{'junto a B': 'oeste', 'junto a A': 'este'}.get(u[3], u[3]): [u[0], u[1]] for u in M.sums}),
        placas=dict(atacante=[r2(cx + d[0] * 24), r2(cy + d[1] * 24)], defensor=list(BASE)), sitios=dict(defensor=sit_d, atacante=sit_a),
        asedio=[[r2(x), r2(y), round(nx, 4), round(ny, 4)] for (x, y), (nx, ny) in M.asedio])
    print('zonas', Z, 'piezas', len(piezas), 'pretiles', len(pretiles), 'cercas', len(cercas), 'sitios', len(sit_d), len(sit_a))
    with open(ruta, 'w', encoding='utf8') as f: json.dump(datos, f, ensure_ascii=False, separators=(',', ':'))
ETAPA = sys.argv[sys.argv.index('--etapa') + 1] if '--etapa' in sys.argv else '2'
def escena_pedida(etapa):
    if '--escena' in sys.argv and ETAPA == etapa: exportar_fuerte(M, S, H, sys.argv[sys.argv.index('--escena') + 1]); sys.exit(0)
escena_pedida('2')

# CIUDADELA
M = Mapa('ciudadela', 'Ciudadela v2 · el fuerte arriba y la ciudad baja en media luna', '', (-470, -210, 220, 380))
ESC, CEN, LADO = 1.55, (-128, 88), 1000
S, H, R, fijos, frente = hacer(M, ciudadela, 9, ESC, CEN, LADO)
escena_pedida('3')
av = comprobar(M, S, H, R); print('ciudadela', av or 'ok')
A0 = bandera_atacante(M); A, B, Cc = A_CIUDAD, (-172, -50), X_FUERTE
med = {}
for nombre, desde, hasta in (('rojo A', A0, A), ('rojo B', A0, B), ('rojo C', A0, Cc), ('rojo base', A0, BASE), ('azul C', BASE, Cc), ('azul A', BASE, A), ('azul B', BASE, B),
                             ('puerta-A', puerta_media(M, 'puerta grande', -8), A)):
    med[nombre] = camino(R, M, desde, hasta)
med['rojo B norte'] = camino(R, M, A0, puerta_media(M, 'puerta norte', -14), puerta_media(M, 'puerta norte', 14), B)
fin, neut = [], []
for u in M.sums:
    if u[2] != GRIS: continue
    a1, la = camino(R, M, A0, (u[0], u[1])); d1, ld = camino(R, M, BASE, (u[0], u[1])); fin += [(a1, ROJO, 'raya'), (d1, AZUL, 'raya')]; neut.append((u[3], la, ld))
esc = []; M.ejemplos = ('E2', 'E5')
# E5: el mejor sitio del muro del fuerte que da a la ciudad, para ir de A a C
mejor = None
tor = [(x, y) for x, y, *_ in M.torres + flancos(M)] + [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q, *_ in M.puertas]
for i_ in range(8, 17):
    for fr in (.15, .3, .45, .6, .75, .9):
        q = lerp(FUERTE[i_], FUERTE[i_ + 1], fr)
        if min(math.dist(q, t) for t in tor) < 20: continue
        M.escalas = [e for e in M.escalas if e[3] != 'E5']; escala(M, FUERTE[i_], FUERTE[i_ + 1], fr, 'E5', True)
        _, le, _ = ruta_escala(M, M.R6, A, 'E5', Cc)
        if le and (mejor is None or le < mejor[0]): mejor = (le, i_, fr)
M.escalas = [e for e in M.escalas if e[3] != 'E5']; escala(M, FUERTE[mejor[1]], FUERTE[mejor[1] + 1], mejor[2], 'E5', True); print('E5', mejor)
for nombre, desde, dest in (('E2', A0, B), ('E5', A, Cc)):
    pe, le, tr = ruta_escala(M, M.R6, desde, nombre, dest); esc.append((pe, NARANJA, 'punto')); neut.append((nombre, le, None)); print(nombre, tr)
print({k: (None if v[1] is None else round(v[1])) for k, v in med.items()}, neut)
L_ = lambda k: f'{med[k][1]:.0f}' if med[k][1] else '—'
filas = [('Rojo: el atacante, de su campamento a A (lleno) y a B (raya), por la puerta grande y por la norte', ROJO), ('Azul: el defensor, de su base a A (lleno) y a B (raya)', AZUL),
         ('Naranja: tramos donde cabe una escala; punteado, dos ejemplos (E2, de fuera a B; E5, de A a C)', NARANJA),
         ('Morado: sitios para arrimar una torre de asedio (13,65 m, llano). Rayado junto al muro: subidas de 6 m', (110, 40, 110)),
         ('Orden: 1 A y B (cualquiera); 2 C, en la puerta del fuerte; 3 la base. Las puertas, cerradas', (40, 40, 40)),
         (f'Rojo: a A {L_("rojo A")} m, a B {L_("rojo B")} m (por la puerta norte {L_("rojo B norte")}), a C {L_("rojo C")}, a la base {L_("rojo base")}', (40, 40, 40)),
         (f'Azul: a C {L_("azul C")} m, a A {L_("azul A")}, a B {L_("azul B")} · de la puerta grande a A, {L_("puerta-A")} m', (40, 40, 40)),
         ('Suministros: ' + ', '.join(f'{n} rojo {a:.0f} / azul {b:.0f}' for n, a, b in neut if b) + ' · por escala: E2 ' + f'{neut[-2][1]:.0f} m, E5 (de A) {neut[-1][1]:.0f} m', (40, 40, 40))]
tactica(M, S, H, R, [(med['rojo A'][0], ROJO, 'lleno'), (med['rojo B'][0], ROJO, 'raya'), (med['rojo B norte'][0], ROJO, 'raya'), (med['azul A'][0], AZUL, 'lleno'), (med['azul B'][0], AZUL, 'raya')], fin, esc, filas, ESC, CEN, LADO)
resumen['ciudadela'] = dict(avisos=av, edificios=len([e for e in M.ed if e[0] not in ('subida',)]), ciudad=len([e for e in M.ed if e[0] not in ('subida', 'cobertizo') and zona_de(M, e[1][0][0], e[1][0][1]) == 'ciudad']),
                            parcelas=len(M.parcelas), huertos=len(M.huertos), medidas={k: (None if v[1] is None else round(v[1])) for k, v in med.items()}, neutrales=neut,
                            puertas=[(n, round(math.dist(p, q), 2)) for p, q, n, _ in M.puertas], subidas=len([e for e in M.ed if e[0] == 'subida']))
json.dump(resumen, open(OUT + 'avanzadas-v2.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1, default=str)
