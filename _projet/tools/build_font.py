#!/usr/bin/env python3
# © 2026 Margaux Minodier — Studio Routine. Logiciel libre sous licence GNU GPL v3 ou plus récente (voir COPYING).
# Utilise potracer (GPL), fontTools (MIT), NumPy (BSD), OpenCV (Apache 2.0).
"""
FondFont — fabrique les fichiers de police (.otf et .ttf) à partir d'un projet exporté par le site.

Usage :
    pip install -r tools/requirements.txt
    python tools/build_font.py ma-police-projet.json          # écrit dans le dossier « polices »
    python tools/build_font.py ma-police-projet.json -o sortie # autre dossier

Le projet (.json) contient vos dessins, le nom de la police, les espacements et les graisses cochées.
Un fichier .otf et un fichier .ttf sont produits pour chaque graisse, plus un .zip qui les réunit.
"""
import argparse, json, math, os, re, statistics, sys, unicodedata, zipfile
import numpy as np, cv2, potrace
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

# ------------------------------------------------------------------ lecture du projet
ap = argparse.ArgumentParser(description="Fabrique les polices (.otf / .ttf) d'un projet FondFont.")
ap.add_argument('projet', help="fichier .json exporté par le site")
ap.add_argument('--auteur', default='', help="nom inscrit dans la police (copyright)")
ap.add_argument('--licence', default='', help="texte de licence inscrit dans la police (ex. « SIL Open Font License 1.1 »)")
ap.add_argument('--licence-url', default='', help="adresse web de la licence")
ap.add_argument('-o', '--out', default='polices', help="dossier de sortie (défaut : polices)")
ARGS = ap.parse_args()
P = json.load(open(ARGS.projet, encoding='utf-8'))
if not str(P.get('format', '')).startswith(('fondfont-projet', 'ma-typo-projet')):
    sys.exit("Ce fichier n'est pas un projet FondFont (format inattendu).")

CV = P['canvas']
BASE = float(CV['baseline']); CAPPX = float(CV['capHeight'])
SM = P['settings']['smooth']
FONT = P['font']
FAMILY = (FONT.get('name') or 'Ma police').strip() or 'Ma police'
TRACKING = int(FONT.get('tracking', 0))
WORDSPACE = int(FONT.get('wordSpace', 0))
WEIGHTS = FONT.get('weights') or [{'key': 'r', 'style': 'Regular', 'wclass': 400, 'pct': P['settings']['weightPct']}]
BEAR = P.get('bearings', {})
ROUND = set("CGOSU03689")
report = []

def douglas_peucker(pts, eps):
    """Simplification d'un tracé trop dense (version itérative)."""
    n = len(pts)
    if n < 3: return pts
    pts = np.asarray(pts, float); keep = np.zeros(n, bool); keep[0] = keep[-1] = True
    stack = [(0, n - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1: continue
        d = pts[b] - pts[a]; L = np.hypot(*d)
        seg = pts[a + 1:b]
        dist = (np.abs(d[1] * (seg[:, 0] - pts[a][0]) - d[0] * (seg[:, 1] - pts[a][1])) / L) if L else np.hypot(*(seg - pts[a]).T)
        i = int(np.argmax(dist))
        if dist[i] > eps:
            k = a + 1 + i; keep[k] = True; stack += [(a, k), (k, b)]
    return pts[keep]

# G[id] = liste de variantes ; une variante = liste de tracés ; un tracé = [(x, y), ...]
G = {}
for gid, g in P['glyphs'].items():
    G[gid] = [[[tuple(p) for p in st] for st in v['strokes']] for v in g['variants']]
    while len(G[gid]) < 3: G[gid].append(G[gid][len(G[gid]) - 1 if len(G[gid]) < 2 else 0])

def drop_dot(gid):
    """Un « I » dessiné avec un point (comme un i) : on garde la tige seule."""
    if gid not in G: return
    new = []
    for v in G[gid]:
        if len(v) > 1:
            ys = [p[1] for p in v[-1]]
            if max(ys) - min(ys) < 25 and max(ys) < min(p[1] for p in v[0]) + 40:
                v = v[:-1]
        new.append(v)
    G[gid] = new
drop_dot('I')

# ------------------------------------------------------------------ géométrie
def catmull(pts, step=3.0):
    P_ = [np.array(p, float) for p in pts]
    if len(P_) < 3: return P_
    P_ = [2 * P_[0] - P_[1]] + P_ + [2 * P_[-1] - P_[-2]]
    out = []
    for i in range(1, len(P_) - 2):
        p0, p1, p2, p3 = P_[i - 1], P_[i], P_[i + 1], P_[i + 2]
        def tj(ti, a, b): return ti + max(np.linalg.norm(b - a), 1e-6) ** 0.5
        t0 = 0; t1 = tj(t0, p0, p1); t2 = tj(t1, p1, p2); t3 = tj(t2, p2, p3)
        n = max(2, int(np.linalg.norm(p2 - p1) / step))
        for t in np.linspace(t1, t2, n, endpoint=False):
            A1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            A2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            A3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2
            B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3
            out.append((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2)
    out.append(P_[-2])
    return out

def resample(p, step):
    p = [np.array(q, float) for q in p]
    if len(p) < 2: return p
    out = [p[0]]; acc = 0.0
    for i in range(1, len(p)):
        a, b = p[i - 1], p[i]; d = np.linalg.norm(b - a)
        if d == 0: continue
        t = step - acc
        while t <= d:
            out.append(a + (b - a) * t / d); t += step
        acc = d - (t - step)
    if np.linalg.norm(out[-1] - p[-1]) > 0.5: out.append(p[-1])
    return out

def smooth(p, level):
    if len(p) < 3 or level <= 0: return p
    q = resample(p, 3.0); r = max(1, round(level * 1.3))
    for _ in range(3):
        n = len(q); o = []
        for i in range(n):
            a = min(r, i, n - 1 - i); o.append(sum(q[j] for j in range(i - a, i + a + 1)) / (2 * a + 1))
        q = o
    return q

def stroke_poly(pts):
    pts = [tuple(p) for p in pts]
    if len(pts) < 2 or (len(pts) == 2 and pts[0] == pts[1]): return [np.array(pts[0], float)] * 2
    pts = [tuple(p) for p in douglas_peucker(pts, 1.5)]
    return smooth(catmull(pts), SM)

def bbox(polys):
    a = np.array([p for s in polys for p in s]); return a[:, 0].min(), a[:, 1].min(), a[:, 0].max(), a[:, 1].max()

# ------------------------------------------------------------------ groupes de caractères
LETTERS = list("ABCDEFGHIJKLMNOPQRSTUVWXYZ"); DIGITS = list("0123456789"); LOWER = list("abcdefghijklmnopqrstuvwxyz")
ACC5 = {'É': 'E', 'È': 'E', 'À': 'A', 'Ù': 'U', 'Ç': 'C'}
COMP = {'Á': ('A', 'acute'), 'Â': ('A', 'circ'), 'Ä': ('A', 'diaer'), 'Ê': ('E', 'circ'), 'Ë': ('E', 'diaer'),
        'Ì': ('I', 'grave'), 'Í': ('I', 'acute'), 'Î': ('I', 'circ'), 'Ï': ('I', 'diaer'),
        'Ò': ('O', 'grave'), 'Ó': ('O', 'acute'), 'Ô': ('O', 'circ'), 'Ö': ('O', 'diaer'),
        'Ú': ('U', 'acute'), 'Û': ('U', 'circ'), 'Ü': ('U', 'diaer'), 'Ý': ('Y', 'acute'), 'Ÿ': ('Y', 'diaer')}
ACCENTS = ['acute', 'grave', 'circ', 'diaer']
NATIVE = list('.,:;!?()[]«»"’-—=_+−×/*&@€$%#') + list('ŒÆßÑ¿¡°…~<>|')
NAMES = {'0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine',
 '.': 'period', ',': 'comma', ':': 'colon', ';': 'semicolon', '!': 'exclam', '?': 'question', '(': 'parenleft', ')': 'parenright',
 '[': 'bracketleft', ']': 'bracketright', '«': 'guillemotleft', '»': 'guillemotright', '"': 'quotedbl', '’': 'quoteright',
 '-': 'hyphen', '—': 'emdash', '=': 'equal', '_': 'underscore', '+': 'plus', '−': 'minus', '×': 'multiply', '/': 'slash',
 '*': 'asterisk', '&': 'ampersand', '@': 'at', '€': 'Euro', '$': 'dollar', '%': 'percent', '#': 'numbersign',
 'acute': 'acute', 'grave': 'grave', 'circ': 'asciicircum', 'diaer': 'dieresis',
 'É': 'Eacute', 'È': 'Egrave', 'À': 'Agrave', 'Ù': 'Ugrave', 'Ç': 'Ccedilla',
 'Á': 'Aacute', 'Â': 'Acircumflex', 'Ä': 'Adieresis', 'Ê': 'Ecircumflex', 'Ë': 'Edieresis', 'Ì': 'Igrave', 'Í': 'Iacute',
 'Î': 'Icircumflex', 'Ï': 'Idieresis', 'Ò': 'Ograve', 'Ó': 'Oacute', 'Ô': 'Ocircumflex', 'Ö': 'Odieresis', 'Ú': 'Uacute',
 'Û': 'Ucircumflex', 'Ü': 'Udieresis', 'Ý': 'Yacute', 'Ÿ': 'Ydieresis',
 'Œ': 'OE', 'Æ': 'AE', 'ß': 'germandbls', 'Ñ': 'Ntilde', '¿': 'questiondown', '¡': 'exclamdown', '°': 'degree', '…': 'ellipsis',
 '~': 'asciitilde', '<': 'less', '>': 'greater', '|': 'bar'}
for c in LETTERS + LOWER: NAMES[c] = c
# minuscules accentuées : dessinées à la main, sinon minuscule + accent, sinon la capitale (cmap)
for c, ba in {'é': ('e', 'acute'), 'è': ('e', 'grave'), 'à': ('a', 'grave'), 'ù': ('u', 'grave'), 'á': ('a', 'acute'), 'í': ('i', 'acute'),
 'ó': ('o', 'acute'), 'ú': ('u', 'acute'), 'ü': ('u', 'diaer'), 'â': ('a', 'circ'), 'ê': ('e', 'circ'), 'î': ('i', 'circ'),
 'ô': ('o', 'circ'), 'û': ('u', 'circ'), 'ä': ('a', 'diaer'), 'ë': ('e', 'diaer'), 'ï': ('i', 'diaer'), 'ö': ('o', 'diaer'),
 'ì': ('i', 'grave'), 'ò': ('o', 'grave'), 'ý': ('y', 'acute'), 'ÿ': ('y', 'diaer')}.items():
    COMP[c] = ba; u = NAMES[c.upper()]; NAMES[c] = u[0].lower() + u[1:]
ACC5['ç'] = 'c'; NAMES.update({'ç': 'ccedilla', 'ñ': 'ntilde', 'œ': 'oe', 'æ': 'ae'}); NATIVE += ['ñ', 'œ', 'æ']

def drop_dot(ps):
    """í ì î ï : retire le point du i (tout trait entièrement au-dessus du fût)."""
    bs = [bbox([p]) for p in ps]; m = max(range(len(bs)), key=lambda k: bs[k][3] - bs[k][1])
    return [p for k, p in enumerate(ps) if k == m or bs[k][3] > bs[m][1]]
UNI = {'acute': 0xB4, 'grave': 0x60, 'circ': 0x5E, 'diaer': 0xA8}
CENTER_Y = {'—': 335.0, '=': 288.0}   # un signe dessiné trop bas est recentré à cette hauteur (px)

def base_id(c):
    return COMP[c][0] if c in COMP else ACC5.get(c, c)

# ------------------------------------------------------------------ une graisse = une épaisseur de trait
WPX = S = W = 0.0
normed = {}; accraw = {}; glyph_data = {}; sgn = 1

def set_weight(pct):
    global WPX, S, W
    WPX = pct / 100 * CAPPX; S = 700.0 / (CAPPX + WPX); W = WPX * S

def variant_polys(v): return [stroke_poly(s) for s in v]

def render(polys_units):
    pad = int(W / 2) + 30
    a = np.array([p for s in polys_units for p in s])
    x0 = int(math.floor(a[:, 0].min())) - pad; x1 = int(math.ceil(a[:, 0].max())) + pad
    y0 = int(math.floor(a[:, 1].min())) - pad; y1 = int(math.ceil(a[:, 1].max())) + pad
    Wd, Hd = x1 - x0, y1 - y0
    sk = np.zeros((Hd, Wd), np.uint8)
    for s in polys_units:
        pts = np.array([[(p[0] - x0), (y1 - p[1])] for p in s], np.float32)
        if len(pts) >= 2: cv2.polylines(sk, [np.round(pts * 16).astype(np.int32)], False, 1, 1, shift=4)
        else: cv2.circle(sk, tuple(np.round(pts[0]).astype(int)), 1, 1, -1)
    d = cv2.distanceTransform((1 - sk).astype(np.uint8), cv2.DIST_L2, 5)
    m = (d <= W / 2).astype(np.float32)
    m = cv2.GaussianBlur(m, (0, 0), 2.2) > 0.5
    return m, (x0, y1, Wd, Hd)

def trace(m, frame):
    x0, y1, _, _ = frame
    pl = potrace.Bitmap(~m).trace(turdsize=20, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.3, opticurve=True, opttolerance=0.8)
    out = RecordingPen()
    Pt = lambda pt: (x0 + pt.x, y1 - pt.y)
    for c in pl:
        out.moveTo(Pt(c.start_point))
        for sg in c.segments:
            if sg.is_corner: out.lineTo(Pt(sg.c)); out.lineTo(Pt(sg.end_point))
            else: out.curveTo(Pt(sg.c1), Pt(sg.c2), Pt(sg.end_point))
        out.closePath()
    return out

def process(key, base_ch, nb_extra):
    """Met un caractère dessiné à la bonne taille (hauteur de capitale, formes rondes un peu plus hautes)."""
    norm = []
    for v in G[key]:
        ps = variant_polys(v); nb = len(ps) - nb_extra
        base, extra = ps[:nb], ps[nb:]
        x0, y0, x1, y1 = bbox(base); h = y1 - y0; cx = (x0 + x1) / 2
        if base_ch in LOWER:   # minuscule : taille et position dessinées, par rapport aux repères
            f = lambda p: np.array([p[0], p[1]])
        elif base_ch in ('Q', 'Y'):
            dy = (BASE - CAPPX) - y0
            f = lambda p, dy=dy: np.array([p[0], p[1] + dy])
        else:
            tgt = CAPPX + (8 / S if base_ch in ROUND else 0)
            s = min(1.8 if base_ch == 'I' else 1.2, max(0.85, tgt / h))
            top = BASE - CAPPX - (4 / S if base_ch in ROUND else 0)
            f = lambda p, s=s, cx=cx, y0=y0, top=top: np.array([(p[0] - cx) * s + cx, (p[1] - y0) * s + top])
        allp = [[f(p) for p in st] for st in base + extra]
        norm.append((allp, nb))
    ws = [bbox(a[:nb])[2] - bbox(a[:nb])[0] for a, nb in norm]; med = statistics.median(ws)
    fin = []
    for i, ((a, nb), w) in enumerate(zip(norm, ws)):
        if med > 0 and (w > 1.4 * med or w < 0.65 * med):
            report.append(f"{key}: variante {i + 1} trop différente en largeur ({w:.0f} vs {med:.0f}px), remplacée"); fin.append(None); continue
        f = max(0.85, min(1.18, med / w)) if w > 0 else 1.0
        x0, _, x1, _ = bbox(a[:nb]); cx = (x0 + x1) / 2
        fin.append([[np.array([(p[0] - cx) * f + cx, p[1]]) for p in st] for st in a])
    good = [p for p in fin if p is not None]
    fin = [p if p is not None else good[0] for p in fin]
    nbs = [nb for a, nb in norm]
    hs = [bbox(p[:nb])[2] - bbox(p[:nb])[0] for p, nb in zip(fin, nbs)]
    order = sorted(range(len(fin)), key=lambda i: abs(hs[i] - statistics.median(hs)))
    fin = [fin[i] for i in order]
    while len(fin) < 3: fin.append(fin[len(fin) - 1 if len(fin) < 2 else 0])
    return fin[:3]

def make(name, polys, normalized, delta=(0, 0)):
    if normalized: units = [[(p[0] * S, (BASE - p[1]) * S + W / 2) for p in st] for st in polys]
    else: units = [[(p[0] * S, (BASE - p[1]) * S) for p in st] for st in polys]
    m, frame = render(units); rec = trace(m, frame)
    x0f, y1f, Wd, Hd = frame
    r0 = max(0, int(y1f - 950)); r1 = min(Hd, int(y1f + 250)); band = m[r0:r1]
    rows = np.where(band.any(axis=1))[0]
    bp = BoundsPen(None); rec.replay(bp); bx0, by0, bx1, by1 = bp.bounds
    gl = []; gr = []
    for r in rows:
        xs = np.where(band[r])[0]; gl.append(min(150, x0f + xs.min() - bx0)); gr.append(min(150, bx1 - (x0f + xs.max())))
    gL = float(np.mean(gl)) if gl else 0; gR = float(np.mean(gr)) if gr else 0
    T = 78    # espacement optique : on vise la même « masse blanche » de chaque côté
    sbL = max(28, min(120, T - gL)) + delta[0] * S
    sbR = max(28, min(120, T - gR)) + delta[1] * S
    sbL = max(0, sbL); sbR = max(0, sbR)
    new = RecordingPen(); rec.replay(TransformPen(new, (1, 0, 0, 1, sbL - bx0, 0)))
    glyph_data[name] = (new, int(round(bx1 - bx0 + sbL + sbR)) + TRACKING)

def build_glyphs():
    global normed, accraw, glyph_data, sgn
    normed = {}; accraw = {}; glyph_data = {}; CYCLE.clear()
    for c in LETTERS + DIGITS + LOWER:
        if c in G: normed[c] = process(c, c, 0)
    for c, b in ACC5.items():
        if c in G: normed[c] = process(c, b, 1)
    accraw.update({a: [variant_polys(v) for v in G[a]] for a in ACCENTS if a in G})
    GAP = 10
    for c, (b, a) in COMP.items():
        if c in G: normed[c] = process(c, b, 2 if a == 'diaer' else 1); continue   # dessinée à la main
        if b not in normed or a not in accraw: continue
        out = []
        for r in range(3):
            base = drop_dot(normed[b][r]) if b == 'i' else normed[b][r]; bx0, by0, bx1, by1 = bbox(base)
            acc = accraw[a][r % len(accraw[a])]; ax0, ay0, ax1, ay1 = bbox(acc)
            yb = by0 - WPX - GAP
            dx = (bx0 + bx1) / 2 - (ax0 + ax1) / 2; dy = yb - ay1
            out.append(base + [[p + np.array([dx, dy]) for p in st] for st in acc])
        normed[c] = out
    for key, vs in normed.items():
        nm = NAMES[key]; b = BEAR.get(base_id(key), {}); delta = (b.get('l', 0), b.get('r', 0))
        for rank, ps in enumerate(vs):
            make(nm if rank == 0 else f"{nm}.alt{rank}", ps, True, delta)
        CYCLE.append(nm)
    for a in ACCENTS:
        if a in accraw:
            b = BEAR.get(a, {}); make(NAMES[a], accraw[a][0], False, (b.get('l', 0), b.get('r', 0)))
    for c in NATIVE:
        if c not in G: continue
        ps = variant_polys(G[c][0])
        if c in CENTER_Y:
            x0, y0, x1, y1 = bbox(ps); mid = (y0 + y1) / 2
            if mid > BASE - 40:
                ps = [[p + np.array([0, CENTER_Y[c] - mid]) for p in st] for st in ps]
        b = BEAR.get(c, {}); make(NAMES[c], ps, False, (b.get('l', 0), b.get('r', 0)))
    def area(rec):
        ap_ = AreaPen(); rec.replay(ap_); return ap_.value
    ref = 'H' if 'H' in glyph_data else next(iter(glyph_data))
    sgn = 1 if area(glyph_data[ref][0]) > 0 else -1

CYCLE = []

def cmap_table():
    cm = {0x20: 'space', 0xA0: 'space'}
    have = lambda n: n in glyph_data
    for c in LETTERS:
        if have(c): cm[ord(c)] = c; cm[ord(c.lower())] = c
    for c in DIGITS:
        if have(NAMES[c]): cm[ord(c)] = NAMES[c]
    for c in LOWER:   # minuscule dessinée : remplace la capitale
        if have(c): cm[ord(c)] = c
    for c in list(ACC5) + list(COMP) + ['Œ', 'Æ', 'Ñ']:
        if have(NAMES[c]): cm[ord(c)] = NAMES[c]; cm[ord(c.lower())] = NAMES[c]
    for a, u in UNI.items():
        if have(NAMES[a]): cm[u] = NAMES[a]
    for c in NATIVE:
        if have(NAMES[c]): cm[ord(c)] = NAMES[c]
    if have('quoteright'): cm.update({0x27: 'quoteright', 0x2018: 'quoteright'})
    if have('quotedbl'): cm.update({0x201C: 'quotedbl', 0x201D: 'quotedbl'})
    if have('emdash'): cm[0x2013] = 'emdash'
    return cm

def psname(s): return re.sub(r'[^A-Za-z0-9]', '', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()) or 'FondFont'

def build(ttf, wd):
    style, wclass = wd.get('style', 'Regular'), int(wd.get('wclass', 400))
    order = ['.notdef', 'space']; adv = {'.notdef': 500, 'space': 320 + WORDSPACE}; pens = {}
    want = -1 if ttf else 1
    def mk(fn):
        if ttf:
            p = TTGlyphPen(None); cp = Cu2QuPen(p, 1.0, reverse_direction=False); fn(cp); return p.glyph()
        p = T2CharStringPen(500, None); fn(p); return p.getCharString()
    for g, (rec, w) in glyph_data.items():
        def fn(p, rec=rec):
            if sgn != want: rec.replay(ReverseContourPen(p))
            else: rec.replay(p)
        pens[g] = mk(fn); adv[g] = w; order.append(g)
    def box(p):
        p.moveTo((50, 0)); p.lineTo((50, 700)); p.lineTo((450, 700)); p.lineTo((450, 0)); p.closePath()
        p.moveTo((100, 50)); p.lineTo((400, 50)); p.lineTo((400, 650)); p.lineTo((100, 650)); p.closePath()
    pens['.notdef'] = mk(lambda p: box(Cu2QuPen(p, 1.0) if ttf else p))
    pens['space'] = TTGlyphPen(None).glyph() if ttf else T2CharStringPen(adv['space'], None).getCharString()
    plain = style in ('Regular', 'Bold')
    fam = FAMILY if plain else f"{FAMILY} {style}"
    sty = style if plain else 'Regular'
    full = f"{FAMILY} {style}"; ps = f"{psname(FAMILY)}-{style}"
    fb = FontBuilder(1000, isTTF=ttf); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap_table())
    if ttf: fb.setupGlyf(pens)
    else: fb.setupCFF(ps, {"FullName": full}, pens, {})
    if ttf:
        gl = fb.font['glyf']; met = {g: (adv[g], gl[g].xMin if gl[g].numberOfContours else 0) for g in order}
    else: met = {g: (adv[g], 0) for g in order}
    fb.setupHorizontalMetrics(met); fb.setupHorizontalHeader(ascent=950, descent=-320)
    names = {"familyName": fam, "styleName": sty, "fullName": full, "psName": ps, "uniqueFontIdentifier": f"{ps};FondFont"}
    names["version"] = "Version 1.000"
    if ARGS.auteur: names["copyright"] = f"Copyright © {__import__('datetime').date.today().year} {ARGS.auteur}"
    if ARGS.licence: names["licenseDescription"] = ARGS.licence
    if ARGS.licence_url: names["licenseInfoURL"] = ARGS.licence_url
    if not plain: names.update({"typographicFamily": FAMILY, "typographicSubfamily": style})
    fb.setupNameTable(names)
    fb.setupOS2(version=4, sTypoAscender=950, sTypoDescender=-320, sTypoLineGap=0, usWinAscent=1050, usWinDescent=400, sxHeight=700, sCapHeight=700, usWeightClass=wclass, fsType=0)
    fb.font['OS/2'].fsSelection = (32 if style == 'Bold' else 64) | 128   # gras / normal + métriques typo
    fb.font['head'].macStyle = 1 if style == 'Bold' else 0
    fb.setupPost()
    base = [g for g in CYCLE if f"{g}.alt1" in glyph_data and f"{g}.alt2" in glyph_data]
    if base:
        fea = (f"@B0=[{' '.join(base)}];\n@B1=[{' '.join(g + '.alt1' for g in base)}];\n@B2=[{' '.join(g + '.alt2' for g in base)}];\n"
               "feature calt {\n sub @B1 @B0' by @B2;\n sub @B0 @B0' by @B1;\n} calt;\n")
        fb.addOpenTypeFeatures(fea)
    return fb.font

# ------------------------------------------------------------------ boucle sur les graisses
os.makedirs(ARGS.out, exist_ok=True)
made = []
print(f"Police « {FAMILY} » : {len(G)} caractères dessinés, {len(WEIGHTS)} graisse(s).")
for wd in WEIGHTS:
    set_weight(float(wd['pct']))
    print(f"\n— {wd.get('style', 'Regular')} ({wd['pct']} %)")
    build_glyphs()
    for ttf in (False, True):
        fn = os.path.join(ARGS.out, f"{psname(FAMILY)}-{wd.get('style', 'Regular')}.{'ttf' if ttf else 'otf'}")
        build(ttf, wd).save(fn); made.append(fn); print('  écrit', fn)
for r in sorted(set(report)): print('  attention :', r)
zp = os.path.join(ARGS.out, f"{psname(FAMILY)}.zip")
with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in made: z.write(f, os.path.basename(f))
print(f"\nTerminé : {len(made)} fichiers + {zp}")
print("Double-cliquez un fichier .otf pour l'installer.")
