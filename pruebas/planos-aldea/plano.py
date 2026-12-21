# Los planos de la aldea de batalla, en imagen: lectura táctica, solo modelos y parcelas; y sus parcelas, en src/batalla/campo/aldea-N-parcelas.json
# (o ganadera-N-). Uso: python pruebas/planos-aldea/plano.py <nivel> <carpeta de las imágenes> [ganado]
import json, re, math, random, hashlib, heapq, sys, subprocess, tempfile, os
from PIL import Image, ImageDraw, ImageFont
NIVEL = sys.argv[1] if len(sys.argv) > 1 else '3'
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
GANADO = len(sys.argv) > 3 and sys.argv[3] == 'ganado'
PRE = 'ganadera' if GANADO else 'aldea'
LIMPIO = NIVEL == '2'  # el nivel 2, sin barricadas en las bocas
_tmp = os.path.join(tempfile.gettempdir(), f'{PRE}-{NIVEL}.json')
subprocess.run(f'npx tsx pruebas/planos-aldea/exportar.ts {NIVEL} "{_tmp}" {'ganado' if GANADO else 'trigo'}', shell=True, check=True, cwd=RAIZ)
D = json.load(open(_tmp))
s = open(os.path.join(RAIZ, 'src', 'batalla', 'campo', 'aldea.ts'), encoding='utf8').read()
m = s[s.index('const MAPAS_GANADERA' if GANADO else 'const MAPAS'):s.index('function plantaDeMapa')]
b = m[m.index(f"  {NIVEL}: ["):]
F = [list(r) for r in re.findall(r"'([^']+)'", b[:b.index('],')])]

T = 3
at = lambda c, f: F[f + 7][c + 8] if 0 <= f + 7 < len(F) and 0 <= c + 8 < len(F[0]) else '.'
cells = [(c, f) for f in range(-7, len(F) - 7) for c in range(-8, len(F[0]) - 8)]
CALLE = set('=-|')
h = lambda *a: int(hashlib.md5(repr(a).encode()).hexdigest()[:8], 16) / 0xffffffff
DIR4 = ((0, -1), (0, 1), (-1, 0), (1, 0))

# ── parcelas: cada casa una; el hueco de detrás (con la calle al otro lado) va con ella de huerto
casa = [(c, f) for (c, f) in cells if at(c, f) == 'H']
nucleo = lambda c, f: abs(c + 0.5) <= 6 and abs(f + 0.5) <= 6
dueno = {q: i for i, q in enumerate(casa)}
for (c, f) in cells:
    if at(c, f) == '.' and nucleo(c, f):
        for dc, df in DIR4:
            q = (c + dc, f + df)
            if q in casa and at(q[0] + dc, q[1] + df) in CALLE: dueno[(c, f)] = dueno[q]; break
grupos = {}
for q, i in dueno.items(): grupos.setdefault(i, []).append(q)
def vert(x, y):
    alr = [(x - 1, y - 1), (x, y - 1), (x - 1, y), (x, y)]
    if all(q in dueno for q in alr) and len({dueno[q] for q in alr}) > 1:
        return (x * T + (h('vx', x, y) - .5) * 1.8, y * T + (h('vy', x, y) - .5) * 1.8)
    return (x * T, y * T)
# qué lleva cada parcela
plan = {}
for i, qs in grupos.items():
    c, f = casa[i]
    lados = [(dc, df) for dc, df in DIR4 if at(c + dc, f + df) in CALLE]
    junto_x = any(at(c + dc, f + df) == '=' and abs(c + dc + .5) <= 2 and abs(f + df + .5) <= 2 for dc, df in DIR4)
    tipo = 'fachada' if junto_x else ['fachada', 'fachada', 'patio', 'paso', 'paso', 'choza'][int(h('t', c, f) * 6)]
    if not lados: tipo = 'patio' if h('i', c, f) < .7 else 'choza'
    plan[i] = (tipo, lados[0] if lados else (0, 1))
paso_parcela = {casa[i] for i, (t, _) in plan.items() if t in ('paso', 'choza')}

# ── colores
C = dict(campo=(122, 140, 84), calle=(214, 196, 156), calle_b=(190, 170, 128), camino=(178, 156, 112), tejA=(92, 74, 58), tejB=(66, 52, 42),
         borde=(40, 31, 25), choza=(110, 88, 60), chozaB=(84, 66, 46), madera=(96, 70, 44), heno=(206, 176, 86), henoB=(160, 130, 60),
         trigo=(198, 172, 84), surco=(176, 150, 70), plaza=(96, 150, 70), copa=(54, 88, 46), copaB=(38, 64, 34), empal=(64, 44, 28))

class Lienzo:
    def __init__(s, escala, centro=(0, 0), lado=900):
        s.SS = 2; s.S = escala * s.SS; s.W = lado * s.SS; s.ox = s.W / 2 - centro[0] * s.S; s.oy = s.W / 2 - centro[1] * s.S; s.lado = lado
        s.im = Image.new('RGB', (s.W, s.W), C['campo']); s.d = ImageDraw.Draw(s.im)
        random.seed(3)
        for _ in range(2500):
            x, y = random.uniform(0, s.W), random.uniform(0, s.W); r = random.uniform(2, 6) * s.SS
            s.d.ellipse([x - r, y - r, x + r, y + r], fill=random.choice([(116, 134, 80), (128, 146, 88), (118, 138, 84)]))
    def P(s, x, y): return (s.ox + x * s.S, s.oy + y * s.S)
    def poly(s, pts, fill, outline=None, w=1): s.d.polygon([s.P(*p) for p in pts], fill=fill, outline=outline, width=int(w * s.SS) if outline else 0)
    def circ(s, x, y, r, fill, outline=None, w=1):
        a, bb = s.P(x - r, y - r), s.P(x + r, y + r); s.d.ellipse([a[0], a[1], bb[0], bb[1]], fill=fill, outline=outline, width=int(w * s.SS))
    def line(s, pts, col, w): s.d.line([s.P(*p) for p in pts], fill=col, width=max(1, int(w * s.S)), joint='curve')
    def linepx(s, pts, col, px): s.d.line([s.P(*p) for p in pts], fill=col, width=max(1, int(px * s.SS)), joint='curve')
    def guardar(s, out): s.im.resize((s.lado, s.lado), Image.LANCZOS).save(out)

def rot(cx, cy, a):
    ca, sa = math.cos(a), math.sin(a)
    return lambda u, v: (cx + u * ca - v * sa, cy + u * sa + v * ca)

# ── modelos vistos desde arriba (u a lo largo, v de fondo)
def tejado(L, cx, cy, a, l, f):
    p = rot(cx, cy, a)
    L.poly([p(-l / 2, -f / 2), p(l / 2, -f / 2), p(l / 2, 0), p(-l / 2, 0)], C['tejA'])
    L.poly([p(-l / 2, 0), p(l / 2, 0), p(l / 2, f / 2), p(-l / 2, f / 2)], C['tejB'])
    L.poly([p(-l / 2, -f / 2), p(l / 2, -f / 2), p(l / 2, f / 2), p(-l / 2, f / 2)], None, C['borde'], 1)
    L.linepx([p(-l / 2, 0), p(l / 2, 0)], (120, 98, 76), 1)
def choza(L, x, y, r=0.95):
    L.circ(x, y, r, C['choza'], C['borde'], 1)
    for k in range(8):
        a = k * math.pi / 4; L.linepx([(x, y), (x + r * math.cos(a), y + r * math.sin(a))], C['chozaB'], 1)
    L.circ(x, y, r * .18, C['chozaB'])
def cobertizo(L, cx, cy, a, l, f):
    p = rot(cx, cy, a)
    L.poly([p(-l / 2, -f / 2), p(l / 2, -f / 2), p(l / 2, f / 2), p(-l / 2, f / 2)], (128, 100, 68), C['borde'], 1)
    for k in range(1, 4): L.linepx([p(-l / 2 + k * l / 4, -f / 2), p(-l / 2 + k * l / 4, f / 2)], (100, 76, 50), 1)
def almiar(L, x, y, r=.42): L.circ(x, y, r, C['heno'], C['henoB'], 1); L.circ(x, y, r * .25, C['henoB'])
def lena(L, cx, cy, a, l=1.2):
    p = rot(cx, cy, a)
    for v in (-.22, 0, .22):
        L.line([p(-l / 2, v), p(l / 2, v)], C['madera'], .17); L.circ(*p(l / 2, v), .09, (150, 118, 80))
def carro(L, cx, cy, a):
    p = rot(cx, cy, a)
    L.poly([p(-.35, -.3), p(.9, -.3), p(.9, .3), p(-.35, .3)], (120, 88, 56), C['borde'], 1)
    for v in (-.42, .42): L.poly([p(.05, v - .07), p(.45, v - .07), p(.45, v + .07), p(.05, v + .07)], C['borde'])
    L.line([p(.9, 0), p(1.7, 0)], C['madera'], .07)
def cerca(L, x0, y0, x1, y1):
    L.line([(x0, y0), (x1, y1)], C['madera'], .09)
    n = max(1, int(math.dist((x0, y0), (x1, y1)) / .9))
    for k in range(n + 1): L.circ(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, .1, C['borde'])
def arbol(L, x, y, k):
    L.circ(x + .15, y + .15, .95, (90, 110, 66)); L.circ(x, y, .9, C['copa'], C['copaB'], 1); L.circ(x - .25, y - .25, .35, (74, 112, 60))

# ── calles: cada celda, un nudo; las tiras entre nudos con esquinas redondas, y los nudos de fuera del anillo de la X, algo movidos
anillo = lambda c, f: -2 <= c <= 1 and -2 <= f <= 1
def nudo(c, f):
    if anillo(c, f) or at(c, f) not in CALLE: return (c * T + 1.5, c and f * T + 1.5 or f * T + 1.5)
    return (c * T + 1.5 + (h('nx', c, f) - .5) * 1.1, f * T + 1.5 + (h('ny', c, f) - .5) * 1.1)
def nudo(c, f):
    base = (c * T + 1.5, f * T + 1.5)
    if anillo(c, f): return base
    return (base[0] + (h('nx', c, f) - .5) * 1.1, base[1] + (h('ny', c, f) - .5) * 1.1)
calles = {q for q in cells if at(*q) in CALLE}
anchas = {q for q in calles if at(*q) == '='}
caminos = {(int(r['x'] // T), int(r['y'] // T)) for r in D['caminos']} - calles
def red(L, cs, ancho, col, borde=None):
    for (c, f) in cs:
        x, y = nudo(c, f)
        for dc, df in ((1, 0), (0, 1)):
            q = (c + dc, f + df)
            if q in cs: L.line([(x, y), nudo(*q)], col, ancho)
        L.circ(x, y, ancho / 2, col)
def calles_y_caminos(L):
    une = lambda cs, otros: cs | {q for q in otros if any((q[0] + a, q[1] + bb) in cs for a, bb in DIR4)}
    red(L, une(caminos, calles), 1.1, C['camino'])
    red(L, une(calles - anchas, anchas), 3.0, C['calle'])  # todas las calles, al menos el frente de una escuadra
    red(L, anchas, 3.0, C['calle'])

# ── lo que bloquea fuera del núcleo: cercas D de los campos, cercas de los complejos y del centro (del trazado de la batalla)
def fuera_del_nucleo(x0, y0, x1, y1):
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    return not (abs(mx) < 19 and abs(my) < 19) or (abs(mx) < 3.6 and abs(my) < 3.6)
at_ = D['atrezo']
for k in (range(0, len(at_) - 1) if NIVEL == '3' else []):
    if at_[k][0] == 'carro' and at_[k + 1][0] == 'lena':
        (_, x0, y0, a), (_, x1, y1, _) = at_[k], at_[k + 1]
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; ux, uy = math.cos(a), math.sin(a)
        sg = 1 if (x1 - x0) * ux + (y1 - y0) * uy > 0 else -1
        at_[k] = ['carro', cx - sg * ux * 2.2, cy - sg * uy * 2.2, a]; at_[k + 1] = ['lena', cx + sg * ux * 2.1, cy + sg * uy * 2.1, a]
campos = [e for e in D['edificios'] if e['tipo'] == 'granja' and not (e['posicion']['x'] == 0 and e['posicion']['y'] == 0)]
def en_campo(x, y): return any(abs(x - e['posicion']['x']) <= e['ancho'] / 2 + .3 and abs(y - e['posicion']['y']) <= e['alto'] / 2 + .3 for e in campos)
cercas_fuera = [q for q in D['cerca'] if fuera_del_nucleo(*q) or en_campo((q[0] + q[2]) / 2, (q[1] + q[3]) / 2)]
# las cercas de huerto de las parcelas que dan al campo de fuera, a trozos (como las D)
cercas_huerto = []
for i, qs in grupos.items():
    for (c, f) in qs:
        for (dc, df), (a, bb) in (((0, -1), ((c, f), (c + 1, f))), ((0, 1), ((c, f + 1), (c + 1, f + 1))), ((-1, 0), ((c, f), (c, f + 1))), ((1, 0), ((c + 1, f), (c + 1, f + 1)))):
            q = (c + dc, f + df)
            if q in dueno or at(*q) != '.' or nucleo(*q) and False: continue
            if h('ch', c, f, dc, df) < .55:
                p0, p1 = vert(*a), vert(*bb); t0 = h('t0', c, f, dc) * .4; t1 = t0 + .45 + h('t1', c, f, df) * .15
                cercas_huerto.append((p0[0] + (p1[0] - p0[0]) * t0, p0[1] + (p1[1] - p0[1]) * t0, p0[0] + (p1[0] - p0[0]) * t1, p0[1] + (p1[1] - p0[1]) * t1))

def escena(L, parcelas=False):
    calles_y_caminos(L)
    for e in D['edificios']:
        x, y, w, hh, t = e['posicion']['x'], e['posicion']['y'], e['ancho'], e['alto'], e['tipo']
        x0, y0 = x - w / 2, y - hh / 2
        if t == 'granja':
            if x == 0 and y == 0:
                L.poly([(x0 + .2, y0 + .2), (x0 + w - .2, y0 + .2), (x0 + w - .2, y0 + hh - .2), (x0 + .2, y0 + hh - .2)], C['plaza'])
                for k in range(1, 12): L.linepx([(x0 + .3, y0 + k * hh / 12), (x0 + w - .3, y0 + k * hh / 12)], (84, 136, 60), 1)
                choza(L, x0 + w - 1.0, y0 + 1.0, .8)  # la choza de la granja del centro, en su esquina
            else:
                if GANADO:  # el pasto, con su rebaño
                    L.poly([(x0 + .15, y0 + .15), (x0 + w - .15, y0 + .15), (x0 + w - .15, y0 + hh - .15), (x0 + .15, y0 + hh - .15)], (126, 158, 84))
                    rnd = random.Random(int(x * 100 + y))
                    for _ in range(int(w * hh / 6)):
                        ox, oy = x0 + 1 + rnd.random() * (w - 2), y0 + 1 + rnd.random() * (hh - 2)
                        for _ in range(5): L.circ(ox + rnd.uniform(-.8, .8), oy + rnd.uniform(-.8, .8), .22, (236, 232, 220), C['borde'])
                    continue
                L.poly([(x0 + .15, y0 + .15), (x0 + w - .15, y0 + .15), (x0 + w - .15, y0 + hh - .15), (x0 + .15, y0 + hh - .15)], C['trigo'])
                vert_ = w < hh
                for k in range(1, int((w if vert_ else hh) * 2)):
                    if vert_: L.linepx([(x0 + k * .5, y0 + .3), (x0 + k * .5, y0 + hh - .3)], C['surco'], 1)
                    else: L.linepx([(x0 + .3, y0 + k * .5), (x0 + w - .3, y0 + k * .5)], C['surco'], 1)
        elif t == 'corral':
            r = min(w, hh) / 2 * .95
            L.circ(x, y, r, (150, 132, 96))
            n = 40
            for k in range(n): a0, a1 = k / n * 2 * math.pi, (k + 1) / n * 2 * math.pi; L.line([(x + r * math.cos(a0), y + r * math.sin(a0)), (x + r * math.cos(a1), y + r * math.sin(a1))], C['madera'], .09)
            choza(L, x - r * .3, y - r * .2, 1.1); almiar(L, x + r * .45, y + r * .3)
        elif t == 'granero':
            for k in (-1, 0, 1): L.circ(x + (k * hh / 3 if hh > w else 0), y + (k * hh / 3 if hh <= w else 0) if False else y + k * max(w, hh) / 3 * (hh > w), .9, C['tejA'], C['borde'])
        elif t == 'lenera': cobertizo(L, x, y, 0 if w > hh else math.pi / 2, max(w, hh) - .8, min(w, hh) - .6)
        elif t in ('vivienda',): continue
        elif t == 'almacen' and abs(x) < 25 and abs(y) < 25: tejado(L, x, y, 0 if w > hh else math.pi / 2, max(w, hh) - .5, min(w, hh) - .7)
        elif t == 'almacen': tejado(L, x, y, 0 if w > hh else math.pi / 2, max(w, hh) - .5, min(w, hh) - .7)
        else: tejado(L, x, y, 0, w - .5, hh - .5)
    for (c, f) in cells:  # el almacén del mapa (A), nave larga
        if at(c, f) == 'A' and at(c, f - 1) != 'A': tejado(L, c * T + 1.5, f * T + 3, math.pi / 2, 2 * T - .5, T - .8)
    for i, (tipo, (dc, df)) in plan.items():
        c, f = casa[i]; cx, cy = c * T + 1.5, f * T + 1.5
        a = math.atan2(df, dc) + math.pi / 2  # u a lo largo de la calle
        # v hacia dentro: desde la calle (v = -1.5) hacia atrás (+1.5)
        p = lambda u, v: (cx + u * math.cos(a) - (-v) * math.sin(a) * 1 if False else cx + u * math.cos(a) + v * (-dc), cy + u * math.sin(a) + v * (-df))
        q = lambda u, v: p(u, v - 1.5)  # v desde el borde de la calle
        if tipo == 'fachada':
            tejado(L, *q(0, .75), a, 2.9, 1.2); cobertizo(L, *q(.75, 2.3), a, 1.0, .7)
        elif tipo == 'patio':
            tejado(L, *q(0, .6), a, 2.7, 1.0); tejado(L, *q(-.95, 1.75), a + math.pi / 2, 1.5, .8); tejado(L, *q(.95, 1.75), a + math.pi / 2, 1.5, .8)
        elif tipo == 'paso':
            tejado(L, *q(-1.05, 1.1), a + math.pi / 2, 2.0, .8); tejado(L, *q(1.05, .8), a + math.pi / 2, 1.4, .8); almiar(L, *q(1.0, 2.4))
        else:
            choza(L, *q(-.2, 1.4)); lena(L, *q(1.1, 1.0), a + math.pi / 2, 1.0)
        for (gc, gf) in grupos[i]:
            if (gc, gf) == (c, f): continue
            x, y = gc * T + 1.5, gf * T + 1.5
            if h('g', gc, gf) < .5: almiar(L, x - .5, y); almiar(L, x + .6, y + .4, .35)
            else: lena(L, x, y, h('ga', gc, gf) * 3)
    for q in cercas_fuera + cercas_huerto: cerca(L, *q)
    for (que, x, y, a) in ([] if LIMPIO else D['atrezo']):
        if que == 'carro': carro(L, x, y, a)
        elif que == 'lena': lena(L, x, y, a)
    for r in D['recintos']:
        cel = {(q['x'], q['y']) for q in r['celdas'] if q['clase'] != 'puerta'}
        for (x, y) in cel:
            for dx, dy in ((3, 0), (0, 3)):
                if (x + dx, y + dy) in cel: L.line([(x, y), (x + dx, y + dy)], C['empal'], .55)
            L.circ(x, y, .3, C['empal'])
    for x, y, k in D['arboles']: arbol(L, x, y, k)
    if parcelas:
        for i, qs in grupos.items():
            qs = set(qs)
            for (c, f) in qs:
                for (dc, df), (a, bb) in (((0, -1), ((c, f), (c + 1, f))), ((0, 1), ((c, f + 1), (c + 1, f + 1))), ((-1, 0), ((c, f), (c, f + 1))), ((1, 0), ((c + 1, f), (c + 1, f + 1)))):
                    if (c + dc, f + df) not in qs: L.linepx([vert(*a), vert(*bb)], (255, 230, 0), 2)

def iconos(L, suministros=True):
    f = ImageFont.truetype('arialbd.ttf', 22 * L.SS); d = L.d; SS = L.SS
    def disco(x, y, col):
        cx, cy = L.P(x, y); r = 15 * SS; d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col, outline=(250, 246, 230), width=2 * SS); return cx, cy
    def badge(x, y, col, txt):
        cx, cy = disco(x, y, col); w = d.textlength(txt, font=f); d.text((cx - w / 2, cy - 13 * SS), txt, fill=(255, 255, 255), font=f)
    def tienda(x, y, col):
        cx, cy = disco(x, y, col); d.polygon([(cx, cy - 9 * SS), (cx - 9 * SS, cy + 7 * SS), (cx + 9 * SS, cy + 7 * SS)], fill=(250, 246, 230))
    badge(0, 0, (40, 40, 40), 'X')
    tienda(*D['banderas']['atacante'], ROJO); tienda(*D['banderas']['defensor'], AZUL)
    for i, (x, y) in enumerate(D['suministros']): badge(x, y, ROJO if i == 0 else AZUL if i == 1 else (120, 120, 120), '+')
ROJO, AZUL = (176, 48, 40), (44, 84, 160)

# ── lectura táctica: rutas por la rejilla (calles y campo; las parcelas, solo las de paso; campos, más lentos)
bloq = set()
for e in D['edificios']:
    t = e['tipo']; x, y, w, hh = e['posicion']['x'], e['posicion']['y'], e['ancho'], e['alto']
    if t in ('corral', 'granero', 'almacen', 'lenera'):
        for c in range(math.floor((x - w / 2) / T), math.ceil((x + w / 2) / T)):
            for f in range(math.floor((y - hh / 2) / T), math.ceil((y + hh / 2) / T)): bloq.add((c, f))
for (c, f) in cells:
    if at(c, f) == 'A': bloq.add((c, f))
for i, qs in grupos.items():
    for q in qs:
        if casa[i] not in paso_parcela: bloq.add(q)
for r in D['recintos']:
    for q in r['celdas']:
        if q['clase'] != 'puerta': bloq.add((math.floor(q['x'] / T), math.floor(q['y'] / T)))
arb = {(math.floor(x / T), math.floor(y / T)) for x, y, _ in D['arboles']}
def coste(q):
    if q in bloq: return None
    if q in calles or q in caminos: return 1
    if en_campo(q[0] * T + 1.5, q[1] * T + 1.5): return 2.5
    if q in arb: return 2
    return 1.4
meta = {q for q in cells if anillo(*q) and at(*q) == '='}
def ruta(desde, prohibido=frozenset()):
    dist = {desde: 0}; prev = {}; pq = [(0, desde)]
    while pq:
        dd, q = heapq.heappop(pq)
        if dd > dist[q]: continue
        if q in meta: break
        for dc, df in DIR4:
            n = (q[0] + dc, q[1] + df)
            if abs(n[0]) > 20 or abs(n[1]) > 20 or n in prohibido: continue
            k = coste(n)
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
    (x0, y0), (x1, y1) = pts[-4], pts[-1]; a = math.atan2(y1 - y0, x1 - x0); r = 12 * L.SS
    L.d.polygon([(x1 + r * math.cos(a), y1 + r * math.sin(a)), (x1 + r * math.cos(a + 2.5), y1 + r * math.sin(a + 2.5)), (x1 + r * math.cos(a - 2.5), y1 + r * math.sin(a - 2.5))], fill=col)

def tactica(L):
    escena(L)
    velo = Image.new('RGB', L.im.size, (245, 240, 228)); L.im = Image.blend(L.im, velo, .35); L.d = ImageDraw.Draw(L.im, 'RGBA')
    fn = ImageFont.truetype('arialbd.ttf', 13 * L.SS)
    # cobertura: los bosquecillos
    grupos_arb = []
    for x, y, _ in D['arboles']:
        for g in grupos_arb:
            if math.dist(g[0], (x, y)) < 8: g[1].append((x, y)); break
        else: grupos_arb.append(((x, y), [(x, y)]))
    for _, ps in grupos_arb:
        cx = sum(p[0] for p in ps) / len(ps); cy = sum(p[1] for p in ps) / len(ps); r = max(math.dist((cx, cy), p) for p in ps) + 1.6
        a, bb = L.P(cx - r, cy - r), L.P(cx + r, cy + r); L.d.ellipse([a[0], a[1], bb[0], bb[1]], fill=(40, 120, 40, 70), outline=(30, 100, 30, 255), width=2 * L.SS)
    # rutas de cada bando: la más corta y un rodeo que entra al anillo por otra esquina
    for lado, col in (('atacante', ROJO), ('defensor', AZUL)):
        x, y = D['banderas'][lado]; q0 = (math.floor(x / T), math.floor(y / T))
        r1 = ruta(q0)
        r2 = ruta(q0, frozenset(r1[-6:-1]))
        for rr, disc in ((r1, False), (r2, True)):
            pts = suave([(c * T + 1.5, f * T + 1.5) for c, f in rr])
            flecha(L, pts, col, disc)
    # accesos al anillo de la X: flechas blancas cortas
    for q in meta:
        for dc, df in DIR4:
            n = (q[0] + dc, q[1] + df)
            if anillo(*n) or coste(n) is None: continue
            if n in calles or n in paso_parcela:
                a = (n[0] * T + 1.5 + dc * .6, n[1] * T + 1.5 + df * .6); bb = (q[0] * T + 1.5 + dc * .9, q[1] * T + 1.5 + df * .9)
                flecha(L, [a, ((a[0] + bb[0]) / 2, (a[1] + bb[1]) / 2), bb, bb], (255, 255, 255), False, 4)
    # chokepoints: barricadas, bocas de calle estrecha, parcelas de paso
    puntos = []
    for (que, x, y, a) in D['atrezo']:
        pass
    for q in paso_parcela:
        if plan[dueno[q]][0] == 'paso': puntos.append((q[0] * T + 1.5, q[1] * T + 1.5, '6 m'))
    vistos = []
    for x, y, t in puntos:
        if any(math.dist((x, y), v) < 3.5 for v in vistos): continue
        col = (210, 30, 30)
        vistos.append((x, y)); L.circ(x, y, 1.6, None, col, 3)
        px, py = L.P(x + 1.7, y - 2.4); L.d.text((px, py), t, fill=col, font=fn, stroke_width=2 * L.SS, stroke_fill=(255, 255, 255))
    iconos(L)
    # leyenda
    fl = ImageFont.truetype('arial.ttf', 14 * L.SS)
    x0, y0 = 10 * L.SS, L.W - 120 * L.SS
    L.d.rectangle([x0, y0, x0 + 360 * L.SS, L.W - 10 * L.SS], fill=(250, 246, 236), outline=(80, 70, 60), width=L.SS)
    for k, (t, col) in enumerate([('Rojo / azul: camino más corto de cada bando a la X', ROJO), ('Discontinuo: el rodeo, que entra por otra esquina', AZUL),
                                  ('Flechas blancas: entradas al anillo de la X', (90, 90, 90)), ('Círculo rojo: paso de 6 m entre edificios (atajo)', (210, 30, 30)),
                                  ('Verde: bosquecillo, cobertura', (30, 110, 30))]):
        L.d.text((x0 + 10 * L.SS, y0 + (8 + k * 21) * L.SS), t, fill=col, font=fl)

out = os.path.join(sys.argv[2] if len(sys.argv) > 2 else '.', '')
L = Lienzo(19); escena(L, True); iconos(L); L.guardar(out + f'{PRE[0]}{NIVEL}-parcelas-cerca.png')
L = Lienzo(19); escena(L); iconos(L); L.guardar(out + f'{PRE[0]}{NIVEL}-modelos-cerca.png')
L = Lienzo(8.4); escena(L); iconos(L); L.guardar(out + f'{PRE[0]}{NIVEL}-modelos.png')
L = Lienzo(8.4); tactica(L); L.guardar(out + f'{PRE[0]}{NIVEL}-tactica.png')
print('ok')

# ── para la escena: los cuerpos de cada parcela y las cercas de huerto, en ul del plano
cuerpos = []
for i, (tipo, (dc, df)) in plan.items():
    c, f = casa[i]; cx, cy = c * T + 1.5, f * T + 1.5
    a = math.atan2(df, dc) + math.pi / 2
    q = lambda u, v: (cx + u * math.cos(a) + (v - 1.5) * (-dc), cy + u * math.sin(a) + (v - 1.5) * (-df))
    if tipo == 'fachada': cuerpos += [['casa', *q(0, .75), 2.9, 1.2, a], ['cobertizo', *q(.75, 2.3), 1.0, .7, a]]
    elif tipo == 'patio': cuerpos += [['casa', *q(0, .6), 2.7, 1.0, a], ['casa', *q(-.95, 1.75), 1.5, .8, a + math.pi / 2], ['casa', *q(.95, 1.75), 1.5, .8, a + math.pi / 2]]
    elif tipo == 'paso': cuerpos += [['casa', *q(-1.05, 1.1), 2.0, .8, a + math.pi / 2], ['casa', *q(1.05, .8), 1.4, .8, a + math.pi / 2], ['almiar', *q(1.0, 2.4), .84, .84, 0]]
    else: cuerpos += [['choza', *q(-.2, 1.4), 1.9, 1.9, a], ['lena', *q(1.1, 1.0), 1.0, .5, a + math.pi / 2]]
    for (gc, gf) in grupos[i]:
        if (gc, gf) == (c, f): continue
        x, y = gc * T + 1.5, gf * T + 1.5
        if h('g', gc, gf) < .5: cuerpos += [['almiar', x - .5, y, .84, .84, 0], ['almiar', x + .6, y + .4, .7, .7, 0]]
        else: cuerpos += [['lena', x, y, 1.2, .6, h('ga', gc, gf) * 3]]
r3 = lambda v: round(v, 3)
json.dump({'cuerpos': [[k, *map(r3, rest)] for k, *rest in cuerpos], 'cercas': [list(map(r3, q)) for q in cercas_huerto], **({'sinBarricadas': True} if LIMPIO else {})},
          open(os.path.join(RAIZ, 'src', 'batalla', 'campo', f'{PRE}-{NIVEL}-parcelas.json'), 'w'))
print(len(cuerpos), len(cercas_huerto))
