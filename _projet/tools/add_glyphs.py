import sys;sys.path.insert(0,sys.argv[3])
from px import *
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.pens.ttGlyphPen import TTGlyphPen
src,dst=sys.argv[1],sys.argv[2]
f=TTFont(src);cm=f.getBestCmap()
def bm(c):return bitmap(f,cm[ord(c)])
def rows(lines,top):
    S=set()
    for k,l in enumerate(lines):
        for i,ch in enumerate(l):
            if ch=='#':S.add((i,top-k))
    return S
NEW={}
NEW['Ydieresis']=(0x178, bm('Y')|{(2,9),(5,9)}, 8)
NEW['OE']=(0x152, rows(["...##########","..##...##..##",".##....##....",".##....#####.",".##....##.##.",".##....##....","..##...##..##","...##########"],7), 13)
NEW['oe']=(0x153, rows(["..####.###.",".##..###.##",".##..######",".##..##....",".##..##..##","..########."],5), 11)
per=bm('.');NEW['ellipsis']=(0x2026, {(x+dx,y) for (x,y) in per for dx in (0,4,8)}, 12)
NEW['emdash']=(0x2014, {(i,3) for i in range(0,12)}, 12)
NEW['minus']=(0x2212, {(i,3) for i in range(1,7)}, 7)
NEW['quoteright']=(0x2019, {(x,y+6) for (x,y) in bm(',')}, 4)
# orientation des contours d'origine (sens horaire en TrueType)
def area(c):return sum(c[i][0]*c[(i+1)%len(c)][1]-c[(i+1)%len(c)][0]*c[i][1] for i in range(len(c)))
cw=area(contours(f,cm[ord('I')])[0])<0
def trace(S):
    E={}
    for (i,j) in S:
        sq=[(i,j),(i,j+1),(i+1,j+1),(i+1,j)] if cw else [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
        for k in range(4):
            a,b=sq[k],sq[(k+1)%4]
            if (b,a) in E: del E[(b,a)]
            else: E[(a,b)]=1
    out={} 
    for a,b in E: out.setdefault(a,[]).append(b)
    loops=[]
    while out:
        a0=next(iter(out));a=a0;prev=None;loop=[]
        while True:
            nx=out[a]
            if len(nx)>1 and prev:  # coin touchant : tourner du même côté pour garder les pixels séparés
                d=(a[0]-prev[0],a[1]-prev[1])
                def turn(b):
                    e=(b[0]-a[0],b[1]-a[1]);return d[0]*e[1]-d[1]*e[0]
                nx.sort(key=turn,reverse=not cw)
            b=nx.pop(0)
            if not nx:del out[a]
            loop.append(a);prev=a;a=b
            if a==a0 and a0 not in out:break
            if a==a0 and a0 in out: break
        # supprimer les points alignés
        L=[p for k,p in enumerate(loop) if (loop[k-1][0]-p[0])*(loop[(k+1)%len(loop)][1]-p[1])-(loop[k-1][1]-p[1])*(loop[(k+1)%len(loop)][0]-p[0])!=0]
        loops.append(L)
    return loops
order=f.getGlyphOrder()
for name,(cp,S,adv) in NEW.items():
    pen=TTGlyphPen(None)
    for L in trace(S):
        pen.moveTo((L[0][0]*U,L[0][1]*U))
        for p in L[1:]:pen.lineTo((p[0]*U,p[1]*U))
        pen.closePath()
    g=pen.glyph();g.recalcBounds(f['glyf'])
    if name not in order:order.append(name)
    f['glyf'][name]=g
    f['hmtx'][name]=(adv*U,g.xMin)
    for t in f['cmap'].tables:
        if t.isUnicode():t.cmap[cp]=name
f.setGlyphOrder(order);f['glyf'].glyphOrder=order
f['maxp'].numGlyphs=len(order);f['hhea'].numberOfHMetrics=len(order)
f.save(dst)
g=TTFont(dst);cm2=g.getBestCmap()
for name,(cp,S,adv) in NEW.items():
    show(bitmap(g,cm2[cp]),chr(cp)+' '+name)
    assert bitmap(g,cm2[cp])==S, name
print('OK',len(g.getGlyphOrder()))
