from fontTools.ttLib import TTFont
U=64
def contours(f,n):
    gs=f['glyf'];gl=gs[n]
    if not gl.numberOfContours: return []
    co,ends,_=gl.getCoordinates(gs);out=[];s=0
    for e in ends: out.append(list(co[s:e+1]));s=e+1
    return out
def wind(cts,x,y):
    w=0
    for c in cts:
        for i in range(len(c)):
            (x1,y1),(x2,y2)=c[i],c[(i+1)%len(c)]
            if y1<=y<y2 and (x2-x1)*(y-y1)-(x-x1)*(y2-y1)>0: w+=1
            elif y2<=y<y1 and (x2-x1)*(y-y1)-(x-x1)*(y2-y1)<0: w-=1
    return w
def bitmap(f,n):
    cts=contours(f,n);S=set()
    for i in range(-2,20):
        for j in range(-3,14):
            if wind(cts,i*U+U/2,j*U+U/2)!=0: S.add((i,j))
    return S
def show(S,title=''):
    print(title)
    if not S: print(' (vide)');return
    xs=[p[0] for p in S];ys=[p[1] for p in S]
    for j in range(max(ys),min(ys)-1,-1):
        print('%3d '%j+''.join('#' if (i,j) in S else '.' for i in range(min(min(xs),0),max(xs)+1)))
