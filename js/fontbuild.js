/* © 2026 Margaux Minodier — Studio Routine. Logiciel libre sous licence GNU GPL v3 ou plus récente (voir COPYING).
   FondFont — fabrique les fichiers de police (.otf, .ttf) directement dans le navigateur, à partir du projet.
   Même démarche que tools/build_font.py : lissage des tracés, épaississement à la brosse ronde, contours en courbes,
   espacement optique, variantes alternées (calt). Aucune bibliothèque externe. */
(function (root) {
'use strict';

/* ------------------------------------------------------------------ petits outils */
function pyRound(x) { var r = Math.round(x); if (Math.abs(x % 1) === 0.5 && r % 2 !== 0) r -= 1; return r; } // arrondi « Python » (au pair)
function hyp(x, y) { return Math.sqrt(x * x + y * y); }
function median(a) { var s = a.slice().sort(function (p, q) { return p - q; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }

/* ------------------------------------------------------------------ géométrie des tracés */
function douglasPeucker(pts, eps) {
  var n = pts.length; if (n < 3) return pts;
  var keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  var stack = [[0, n - 1]];
  while (stack.length) {
    var ab = stack.pop(), a = ab[0], b = ab[1]; if (b <= a + 1) continue;
    var dx = pts[b][0] - pts[a][0], dy = pts[b][1] - pts[a][1], L = hyp(dx, dy), best = -1, bi = 0;
    for (var i = a + 1; i < b; i++) {
      var d = L ? Math.abs(dy * (pts[i][0] - pts[a][0]) - dx * (pts[i][1] - pts[a][1])) / L : hyp(pts[i][0] - pts[a][0], pts[i][1] - pts[a][1]);
      if (d > best) { best = d; bi = i; }
    }
    if (best > eps) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  var out = []; for (var j = 0; j < n; j++) if (keep[j]) out.push(pts[j]); return out;
}

function catmull(pts, step) {
  step = step || 3.0;
  var P = pts.map(function (p) { return [p[0], p[1]]; });
  if (P.length < 3) return P;
  P.unshift([2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]]);
  var n0 = P.length; P.push([2 * P[n0 - 1][0] - P[n0 - 2][0], 2 * P[n0 - 1][1] - P[n0 - 2][1]]);
  var out = [];
  function tj(ti, a, b) { return ti + Math.pow(Math.max(hyp(b[0] - a[0], b[1] - a[1]), 1e-6), 0.5); }
  for (var i = 1; i < P.length - 2; i++) {
    var p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    var t0 = 0, t1 = tj(t0, p0, p1), t2 = tj(t1, p1, p2), t3 = tj(t2, p2, p3);
    var n = Math.max(2, Math.floor(hyp(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (var k = 0; k < n; k++) {
      var t = t1 + (t2 - t1) * k / n, pt = [0, 0];
      for (var c = 0; c < 2; c++) {
        var A1 = (t1 - t) / (t1 - t0) * p0[c] + (t - t0) / (t1 - t0) * p1[c];
        var A2 = (t2 - t) / (t2 - t1) * p1[c] + (t - t1) / (t2 - t1) * p2[c];
        var A3 = (t3 - t) / (t3 - t2) * p2[c] + (t - t2) / (t3 - t2) * p3[c];
        var B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2;
        var B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3;
        pt[c] = (t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2;
      }
      out.push(pt);
    }
  }
  out.push(P[P.length - 2].slice());
  return out;
}

function resample(p, step) {
  if (p.length < 2) return p.map(function (q) { return [q[0], q[1]]; });
  var out = [[p[0][0], p[0][1]]], acc = 0;
  for (var i = 1; i < p.length; i++) {
    var a = p[i - 1], b = p[i], d = hyp(b[0] - a[0], b[1] - a[1]); if (d === 0) continue;
    var t = step - acc;
    while (t <= d) { out.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]); t += step; }
    acc = d - (t - step);
  }
  var l = out[out.length - 1], e = p[p.length - 1];
  if (hyp(l[0] - e[0], l[1] - e[1]) > 0.5) out.push([e[0], e[1]]);
  return out;
}

function smoothPath(p, level) {
  if (p.length < 3 || level <= 0) return p;
  var q = resample(p, 3.0), r = Math.max(1, pyRound(level * 1.3));
  for (var pass = 0; pass < 3; pass++) {
    var n = q.length, o = new Array(n);
    for (var i = 0; i < n; i++) {
      var a = Math.min(r, i, n - 1 - i), sx = 0, sy = 0;
      for (var j = i - a; j <= i + a; j++) { sx += q[j][0]; sy += q[j][1]; }
      o[i] = [sx / (2 * a + 1), sy / (2 * a + 1)];
    }
    q = o;
  }
  return q;
}

function strokePoly(pts, SM) {
  if (pts.length < 2 || (pts.length === 2 && pts[0][0] === pts[1][0] && pts[0][1] === pts[1][1])) return [[pts[0][0], pts[0][1]], [pts[0][0], pts[0][1]]];
  return smoothPath(catmull(douglasPeucker(pts, 1.5)), SM);
}

function bbox(polys) {
  var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (var i = 0; i < polys.length; i++) for (var j = 0; j < polys[i].length; j++) {
    var p = polys[i][j]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
  }
  return [x0, y0, x1, y1];
}

/* ------------------------------------------------------------------ tracé : champ de couverture → contours */
function boxBlurH(src, dst, w, h, r) {
  var iarr = 1 / (r + r + 1);
  for (var y = 0; y < h; y++) {
    var ti = y * w, li = ti, ri = ti + r, fv = src[ti], lv = src[ti + w - 1], val = (r + 1) * fv;
    for (var j = 0; j < r; j++) val += src[ti + Math.min(j, w - 1)];
    for (var j2 = 0; j2 <= r; j2++) { val += src[ri++] - fv; dst[ti++] = val * iarr; }
    for (var j3 = r + 1; j3 < w - r; j3++) { val += src[ri++] - src[li++]; dst[ti++] = val * iarr; }
    for (var j4 = w - r; j4 < w; j4++) { val += lv - src[li++]; dst[ti++] = val * iarr; }
  }
}
function boxBlurT(src, dst, w, h, r) {
  var iarr = 1 / (r + r + 1);
  for (var x = 0; x < w; x++) {
    var ti = x, li = ti, ri = ti + r * w, fv = src[ti], lv = src[ti + w * (h - 1)], val = (r + 1) * fv;
    for (var j = 0; j < r; j++) val += src[ti + Math.min(j, h - 1) * w];
    for (var j2 = 0; j2 <= r; j2++) { val += src[ri] - fv; ri += w; dst[ti] = val * iarr; ti += w; }
    for (var j3 = r + 1; j3 < h - r; j3++) { val += src[ri] - src[li]; ri += w; li += w; dst[ti] = val * iarr; ti += w; }
    for (var j4 = h - r; j4 < h; j4++) { val += lv - src[li]; li += w; dst[ti] = val * iarr; ti += w; }
  }
}
function gaussBlur(buf, tmp, w, h, sigma) {
  var n = 3, wI = Math.sqrt(12 * sigma * sigma / n + 1), wl = Math.floor(wI); if (wl % 2 === 0) wl--;
  var wu = wl + 2, m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4)), sizes = [];
  for (var i = 0; i < n; i++) sizes.push(i < m ? wl : wu);
  for (var k = 0; k < n; k++) { var r = (sizes[k] - 1) / 2; boxBlurH(buf, tmp, w, h, r); boxBlurT(tmp, buf, w, h, r); }
}

/* Remplit, dans le champ f (couverture 0..1, w × h), l'union de « capsules » (segment épaissi de R) pour chaque tracé. */
function paintCapsules(f, w, h, strokes, R) {
  function seg(ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, L = hyp(dx, dy);
    var ymin = Math.max(0, Math.ceil(Math.min(ay, by) - R - 2)), ymax = Math.min(h - 1, Math.floor(Math.max(ay, by) + R + 2));
    var ux = L ? dx / L : 1, uy = L ? dy / L : 0, nx = -uy, ny = ux;
    function cover(px, py) {
      var t = L ? ((px - ax) * ux + (py - ay) * uy) : 0; t = t < 0 ? 0 : t > L ? L : t;
      var cx = ax + ux * t, cy = ay + uy * t, d = hyp(px - cx, py - cy), c = R - d + 0.5;
      return c <= 0 ? 0 : c >= 1 ? 1 : c;
    }
    for (var y = ymin; y <= ymax; y++) {
      var lo = Infinity, hi = -Infinity, hh;
      // disque en a, disque en b
      hh = R * R - (y - ay) * (y - ay); if (hh >= 0) { hh = Math.sqrt(hh); lo = Math.min(lo, ax - hh); hi = Math.max(hi, ax + hh); }
      hh = R * R - (y - by) * (y - by); if (hh >= 0) { hh = Math.sqrt(hh); lo = Math.min(lo, bx - hh); hi = Math.max(hi, bx + hh); }
      // rectangle |n·(p-a)| ≤ R et 0 ≤ u·(p-a) ≤ L
      if (L) {
        var xl = -Infinity, xr = Infinity, ok = true;
        // n·(p-a) = nx*(x-ax) + ny*(y-ay)
        function clip(c0, c1, lo2, hi2) { // c0 + c1*x dans [lo2,hi2]
          if (Math.abs(c1) < 1e-12) { if (c0 < lo2 || c0 > hi2) ok = false; return; }
          var xa = (lo2 - c0) / c1, xb = (hi2 - c0) / c1; if (xa > xb) { var tt = xa; xa = xb; xb = tt; }
          if (xa > xl) xl = xa; if (xb < xr) xr = xb;
        }
        clip(-nx * ax + ny * (y - ay), nx, -R, R);
        clip(-ux * ax + uy * (y - ay), ux, 0, L);
        if (ok && xl <= xr) { lo = Math.min(lo, xl); hi = Math.max(hi, xr); }
      }
      if (lo > hi) continue;
      var i0 = Math.max(0, Math.ceil(lo)), i1 = Math.min(w - 1, Math.floor(hi)), row = y * w;
      // intérieur franc
      if (i1 - 1 >= i0 + 1) f.fill(1, row + i0 + 1, row + i1);
      // bords : calcul exact de la couverture
      var e0 = Math.max(0, Math.floor(lo) - 1), e1 = Math.min(w - 1, i0 + 1);
      for (var x = e0; x <= e1; x++) { var c = cover(x, y); if (c > f[row + x]) f[row + x] = c; }
      var e2 = Math.max(e1 + 1, i1 - 1), e3 = Math.min(w - 1, Math.ceil(hi) + 1);
      for (var x2 = e2; x2 <= e3; x2++) { var c2 = cover(x2, y); if (c2 > f[row + x2]) f[row + x2] = c2; }
    }
  }
  for (var s = 0; s < strokes.length; s++) {
    var st = strokes[s];
    if (st.length === 1) seg(st[0][0], st[0][1], st[0][0], st[0][1]);
    for (var i = 1; i < st.length; i++) seg(st[i - 1][0], st[i - 1][1], st[i][0], st[i][1]);
  }
}

/* Bruit déterministe 0..1 (pour la texture du bord). */
function texHash(n) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

/* (inutilisé) Pose un disque plein de rayon r dans le champ f. */
function paintDisc(f, w, h, cx, cy, r) {
  var y0 = Math.max(0, Math.floor(cy - r - 1)), y1 = Math.min(h - 1, Math.ceil(cy + r + 1)), x0 = Math.max(0, Math.floor(cx - r - 1)), x1 = Math.min(w - 1, Math.ceil(cx + r + 1));
  for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
    var c = r - hyp(x - cx, y - cy) + 0.5; if (c <= 0) continue; if (c > 1) c = 1;
    if (c > f[y * w + x]) f[y * w + x] = c;
  }
}

/* Contours de niveau 0.5 du champ f (marching squares, dedans à gauche à l'écran). Renvoie des boucles [[x,y],…] en pixels. */
function contours(f, w, h, L) {
  var next = new Map(), pos = new Map();
  function crossing(id, v0, v1, x0, y0, x1, y1) {
    var t = (L - v0) / (v1 - v0); pos.set(id, [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
  }
  for (var j = 0; j < h - 1; j++) for (var i = 0; i < w - 1; i++) {
    var a = f[j * w + i], b = f[j * w + i + 1], c = f[(j + 1) * w + i + 1], d = f[(j + 1) * w + i];
    var tl = a >= L ? 1 : 0, tr = b >= L ? 1 : 0, br = c >= L ? 1 : 0, bl = d >= L ? 1 : 0, n = tl + tr + br + bl;
    if (n === 0 || n === 4) continue;
    var T = 2 * (j * w + i), Bo = 2 * ((j + 1) * w + i), Le = 2 * (j * w + i) + 1, Ri = 2 * (j * w + i + 1) + 1;
    var segs = [];
    var key = tl * 8 + tr * 4 + br * 2 + bl;
    switch (key) {
      case 8: segs = [[Le, T]]; break;
      case 4: segs = [[T, Ri]]; break;
      case 2: segs = [[Ri, Bo]]; break;
      case 1: segs = [[Bo, Le]]; break;
      case 12: segs = [[Le, Ri]]; break;
      case 6: segs = [[T, Bo]]; break;
      case 3: segs = [[Ri, Le]]; break;
      case 9: segs = [[Bo, T]]; break;
      case 7: segs = [[T, Le]]; break;      // tl dehors
      case 11: segs = [[Ri, T]]; break;     // tr dehors
      case 13: segs = [[Bo, Ri]]; break;    // br dehors
      case 14: segs = [[Le, Bo]]; break;    // bl dehors
      case 10: { var cen = (a + b + c + d) / 4 >= L; segs = cen ? [[Ri, T], [Le, Bo]] : [[Le, T], [Ri, Bo]]; break; } // tl + br
      case 5: { var cen2 = (a + b + c + d) / 4 >= L; segs = cen2 ? [[T, Le], [Bo, Ri]] : [[T, Ri], [Bo, Le]]; break; } // tr + bl
    }
    for (var s = 0; s < segs.length; s++) next.set(segs[s][0], segs[s][1]);
    if (tl !== tr && !pos.has(T)) crossing(T, a, b, i, j, i + 1, j);
    if (bl !== br && !pos.has(Bo)) crossing(Bo, d, c, i, j + 1, i + 1, j + 1);
    if (tl !== bl && !pos.has(Le)) crossing(Le, a, d, i, j, i, j + 1);
    if (tr !== br && !pos.has(Ri)) crossing(Ri, b, c, i + 1, j, i + 1, j + 1);
  }
  var loops = [], seen = new Set();
  next.forEach(function (_, start) {
    if (seen.has(start)) return;
    var loop = [], cur = start;
    while (!seen.has(cur)) { seen.add(cur); loop.push(pos.get(cur)); var nx = next.get(cur); if (nx === undefined) break; cur = nx; }
    if (loop.length > 8) loops.push(loop);
  });
  return loops;
}

function signedArea(p) { var a = 0; for (var i = 0, n = p.length; i < n; i++) { var q = p[(i + 1) % n]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }

/* ------------------------------------------------------------------ ajustement de courbes de Bézier (Schneider) */
function vsub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
function vadd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
function vmul(a, s) { return [a[0] * s, a[1] * s]; }
function vdot(a, b) { return a[0] * b[0] + a[1] * b[1]; }
function vnorm(a) { var l = hyp(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; }
function bez(c, t) {
  var m = 1 - t, a = m * m * m, b = 3 * m * m * t, d = 3 * m * t * t, e = t * t * t;
  return [a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0], a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1]];
}
function genBezier(d, first, last, u, t1, t2) {
  var p0 = d[first], p3 = d[last], n = last - first + 1;
  var C00 = 0, C01 = 0, C11 = 0, X0 = 0, X1 = 0;
  for (var i = 0; i < n; i++) {
    var t = u[i], m = 1 - t, b1 = 3 * t * m * m, b2 = 3 * t * t * m, b0 = m * m * m, b3 = t * t * t;
    var A1 = vmul(t1, b1), A2 = vmul(t2, b2);
    C00 += vdot(A1, A1); C01 += vdot(A1, A2); C11 += vdot(A2, A2);
    var tmp = vsub(d[first + i], vadd(vmul(p0, b0 + b1), vadd(vmul(p3, b2 + b3), [0, 0])));
    X0 += vdot(A1, tmp); X1 += vdot(A2, tmp);
  }
  var det = C00 * C11 - C01 * C01, a1, a2;
  if (Math.abs(det) > 1e-12) { a1 = (X0 * C11 - X1 * C01) / det; a2 = (C00 * X1 - C01 * X0) / det; } else { a1 = a2 = 0; }
  var seg = hyp(p3[0] - p0[0], p3[1] - p0[1]), eps = 1e-6 * seg;
  if (a1 < eps || a2 < eps) { var dist = seg / 3; a1 = a2 = dist; }
  return [p0, vadd(p0, vmul(t1, a1)), vadd(p3, vmul(t2, a2)), p3];
}
function reparam(d, first, last, u, c) {
  var out = new Array(u.length);
  for (var i = 0; i < u.length; i++) {
    var t = u[i], m = 1 - t, P = bez(c, t);
    var d1 = [3 * (m * m * (c[1][0] - c[0][0]) + 2 * m * t * (c[2][0] - c[1][0]) + t * t * (c[3][0] - c[2][0])), 3 * (m * m * (c[1][1] - c[0][1]) + 2 * m * t * (c[2][1] - c[1][1]) + t * t * (c[3][1] - c[2][1]))];
    var d2 = [6 * (m * (c[2][0] - 2 * c[1][0] + c[0][0]) + t * (c[3][0] - 2 * c[2][0] + c[1][0])), 6 * (m * (c[2][1] - 2 * c[1][1] + c[0][1]) + t * (c[3][1] - 2 * c[2][1] + c[1][1]))];
    var diff = vsub(P, d[first + i]), num = vdot(diff, d1), den = vdot(d1, d1) + vdot(diff, d2);
    out[i] = Math.abs(den) > 1e-12 ? Math.min(1, Math.max(0, t - num / den)) : t;
  }
  return out;
}
function maxErr(d, first, last, c, u) {
  var best = 0, split = Math.floor((last - first + 1) / 2);
  for (var i = first + 1; i < last; i++) {
    var P = bez(c, u[i - first]), v = vsub(P, d[i]), dd = v[0] * v[0] + v[1] * v[1];
    if (dd >= best) { best = dd; split = i; }
  }
  return [best, split];
}
function fitCubic(d, first, last, t1, t2, err, out, depth) {
  var n = last - first + 1;
  if (n === 2) { var dist = hyp(d[last][0] - d[first][0], d[last][1] - d[first][1]) / 3; out.push([d[first], vadd(d[first], vmul(t1, dist)), vadd(d[last], vmul(t2, dist)), d[last]]); return; }
  var u = [0]; for (var i = first + 1; i <= last; i++) u.push(u[u.length - 1] + hyp(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
  var tot = u[u.length - 1] || 1; for (var k = 0; k < u.length; k++) u[k] /= tot;
  var c = genBezier(d, first, last, u, t1, t2), me = maxErr(d, first, last, c, u);
  if (me[0] < err) { out.push(c); return; }
  if (me[0] < err * 16) {
    for (var it = 0; it < 4; it++) {
      u = reparam(d, first, last, u, c); c = genBezier(d, first, last, u, t1, t2); me = maxErr(d, first, last, c, u);
      if (me[0] < err) { out.push(c); return; }
    }
  }
  var sp = me[1]; if (sp <= first) sp = first + 1; if (sp >= last) sp = last - 1;
  var tc = vnorm(vsub(d[sp - 1], d[sp + 1])); if (depth > 40) { out.push(c); return; }
  fitCubic(d, first, sp, t1, tc, err, out, depth + 1);
  fitCubic(d, sp, last, [-tc[0], -tc[1]], t2, err, out, depth + 1);
}

/* Boucle fermée de points → contour : liste de courbes cubiques [p0,c1,c2,p3] (la dernière revient au départ).
   Les vrais angles (virages brusques) restent des angles ; le reste est lissé. */
function fitLoop(pts, err) {
  var n = pts.length, K = 3;
  if (n < 6) return null;
  var ang = new Float64Array(n);
  for (var i = 0; i < n; i++) {
    var a = vsub(pts[i], pts[(i - K + n * 4) % n]), b = vsub(pts[(i + K) % n], pts[i]);
    var la = hyp(a[0], a[1]) || 1, lb = hyp(b[0], b[1]) || 1;
    ang[i] = Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / (la * lb))));
  }
  var corners = [];
  for (var i2 = 0; i2 < n; i2++) {
    if (ang[i2] < 1.15) continue;           // ~65°
    var isMax = true;
    for (var k = 1; k <= K && isMax; k++) { if (ang[(i2 + k) % n] > ang[i2] || ang[(i2 - k + n) % n] >= ang[i2]) isMax = false; }
    if (isMax) corners.push(i2);
  }
  var out = [];
  if (corners.length === 0) {
    var best = -1, bi = 0;
    for (var i3 = 0; i3 < n; i3++) if (ang[i3] > best) { best = ang[i3]; bi = i3; }
    var d = []; for (var j = 0; j <= n; j++) d.push(pts[(bi + j) % n]);
    var t1 = vnorm(vsub(d[3], d[n - 3]));
    fitCubic(d, 0, n, t1, [-t1[0], -t1[1]], err * err, out, 0);
    return out;
  }
  for (var c = 0; c < corners.length; c++) {
    var s0 = corners[c], s1 = corners[(c + 1) % corners.length], len = ((s1 - s0 + n) % n) || n;
    var dd = []; for (var q = 0; q <= len; q++) dd.push(pts[(s0 + q) % n]);
    if (len < 2) continue;
    var m = dd.length - 1, ta = vnorm(vsub(dd[Math.min(2, m)], dd[0])), tb = vnorm(vsub(dd[Math.max(0, m - 2)], dd[m]));
    fitCubic(dd, 0, m, ta, tb, err * err, out, 0);
  }
  return out;
}

/* cubique → suite de quadratiques (TrueType) */
function cubicToQuads(c, tol) {
  for (var N = 1; N <= 8; N++) {
    var quads = [], ok = true, rest = c;
    for (var k = 0; k < N && ok; k++) {
      var t0 = k / N, t1 = (k + 1) / N, sub = subCubic(c, t0, t1);
      var q = vmul(vsub(vmul(vadd(sub[1], sub[2]), 3), vadd(sub[0], sub[3])), 0.25);
      for (var s = 1; s < 8; s++) {
        var t = s / 8, m = 1 - t, qp = [m * m * sub[0][0] + 2 * m * t * q[0] + t * t * sub[3][0], m * m * sub[0][1] + 2 * m * t * q[1] + t * t * sub[3][1]], cp = bez(sub, t);
        if (hyp(qp[0] - cp[0], qp[1] - cp[1]) > tol) { ok = false; break; }
      }
      quads.push([q, sub[3]]);
    }
    if (ok || N === 8) return quads;
  }
}
function subCubic(c, t0, t1) { // sous-courbe entre t0 et t1
  function split(cc, t) {
    var p01 = lerp(cc[0], cc[1], t), p12 = lerp(cc[1], cc[2], t), p23 = lerp(cc[2], cc[3], t), a = lerp(p01, p12, t), b = lerp(p12, p23, t), m = lerp(a, b, t);
    return [[cc[0], p01, a, m], [m, b, p23, cc[3]]];
  }
  var right = t0 > 0 ? split(c, t0)[1] : c;
  if (t1 >= 1) return right;
  var tt = (t1 - t0) / (1 - t0); return split(right, tt)[0];
}
function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }


/* ------------------------------------------------------------------ du champ de pixels au contour en courbes */
var CACHE = { f: null, t: null };
function getBuf(n) {
  if (!CACHE.f || CACHE.f.length < n) { CACHE.f = new Float32Array(n); CACHE.t = new Float32Array(n); }
  CACHE.f.fill(0, 0, n); CACHE.t.fill(0, 0, n);
  return [CACHE.f.subarray(0, n), CACHE.t.subarray(0, n)];
}

function cubicBounds(contours) {
  var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  contours.forEach(function (ct) { ct.forEach(function (c) {
    for (var s = 0; s <= 12; s++) { var p = bez(c, s / 12); if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  }); });
  return [x0, y0, x1, y1];
}
function contourArea(ct) { var pts = ct.map(function (c) { return c[0]; }); return signedArea(pts); }
function reverseContour(ct) {
  var out = []; for (var i = ct.length - 1; i >= 0; i--) { var c = ct[i]; out.push([c[3], c[2], c[1], c[0]]); } return out;
}
function mapContours(cts, fn) { return cts.map(function (ct) { return ct.map(function (c) { return c.map(fn); }); }); }

/* Un dessin (tracés en unités de police, y vers le haut) → contours + marges optiques. */
function rasterGlyph(units, W, T, delta, S, tex, texf) {
  var R = W / 2, pad = Math.floor(R) + 30, bb = bbox(units);
  var x0 = Math.floor(bb[0]) - pad, x1 = Math.ceil(bb[2]) + pad, y0 = Math.floor(bb[1]) - pad, y1 = Math.ceil(bb[3]) + pad;
  var Wd = x1 - x0, Hd = y1 - y0, bufs = getBuf(Wd * Hd), f = bufs[0], tmp = bufs[1];
  var img = units.map(function (st) { return st.map(function (p) { return [p[0] - x0, y1 - p[1]]; }); });
  paintCapsules(f, Wd, Hd, img, R);
  gaussBlur(f, tmp, Wd, Hd, 2.2);
  var loops = contours(f, Wd, Hd, 0.5), cts = [];
  for (var li = 0; li < loops.length; li++) {
    var lp = loops[li];
    if (Math.abs(signedArea(lp)) < 20) continue;               // poussières
    var fp = lp.map(function (p) { return [x0 + p[0], y1 - p[1]]; });
    var fit = fitLoop(fp, 0.55);
    if (fit && fit.length) cts.push(fit);
  }
  if (!cts.length) return { contours: [], adv: 0, empty: true };
  var b = cubicBounds(cts), bx0 = b[0], bx1 = b[2];
  var r0 = Math.max(0, Math.floor(y1 - 950)), r1 = Math.min(Hd, Math.floor(y1 + 250)), gl = [], gr = [];
  for (var r = r0; r < r1; r++) {
    var row = r * Wd, a = -1, z = -1;
    for (var x = 0; x < Wd; x++) if (f[row + x] > 0.5) { a = x; break; }
    if (a < 0) continue;
    for (var x2 = Wd - 1; x2 >= 0; x2--) if (f[row + x2] > 0.5) { z = x2; break; }
    gl.push(Math.min(150, x0 + a - bx0)); gr.push(Math.min(150, bx1 - (x0 + z)));
  }
  function mean(a) { if (!a.length) return 0; var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }
  var gL = mean(gl), gR = mean(gr);
  var sbL = Math.max(28, Math.min(120, T - gL)) + delta[0] * S, sbR = Math.max(28, Math.min(120, T - gR)) + delta[1] * S;
  sbL = Math.max(0, sbL); sbR = Math.max(0, sbR);
  var dx = sbL - bx0;
  if (tex > 0 && root.FondFontTex && typeof document !== 'undefined') {   // pinceau (mesures d'approche faites avant, sans lui)
    var bc = root.FondFontTex.brush(Wd, Hd, img, W, tex, [0, 0, 0], (function (o) { return { cellMul: 3.2, scMul: o.scMul ? 2.3 : 1.8, mix: 0.85, strength: o.strength, vary: o.vary }; })(root.FondFontTex.opts(texf || 0)));
    if (bc) {
      var bd = bc.getContext('2d').getImageData(0, 0, Wd, Hd).data;
      for (var bi = 0, bn = Wd * Hd; bi < bn; bi++) f[bi] = bd[bi * 4 + 3] / 255;
      gaussBlur(f, tmp, Wd, Hd, 0.6);                             // adoucit un peu les bords du grain pour des courbes propres
    }
  }
  if (tex > 0 && root.FondFontTex && typeof document !== 'undefined') {
    var loops2 = contours(f, Wd, Hd, 0.5), cts2 = [];
    for (var l2 = 0; l2 < loops2.length; l2++) {
      var lp2 = loops2[l2];
      if (Math.abs(signedArea(lp2)) < 6) continue;
      var fit2 = fitLoop(lp2.map(function (p) { return [x0 + p[0], y1 - p[1]]; }), 0.55);
      if (fit2 && fit2.length) cts2.push(fit2);
    }
    if (cts2.length) cts = cts2;
  }
  return { contours: mapContours(cts, function (p) { return [p[0] + dx, p[1]]; }), advBase: Math.round(bx1 - bx0 + sbL + sbR) };
}

/* ------------------------------------------------------------------ tables de caractères */
var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), DIGITS = '0123456789'.split(''), LOWER = 'abcdefghijklmnopqrstuvwxyz'.split('');
var ACC5 = { 'É': 'E', 'È': 'E', 'À': 'A', 'Ù': 'U', 'Ç': 'C' };
var COMP = { 'Á': ['A', 'acute'], 'Â': ['A', 'circ'], 'Ä': ['A', 'diaer'], 'Ê': ['E', 'circ'], 'Ë': ['E', 'diaer'],
  'Ì': ['I', 'grave'], 'Í': ['I', 'acute'], 'Î': ['I', 'circ'], 'Ï': ['I', 'diaer'],
  'Ò': ['O', 'grave'], 'Ó': ['O', 'acute'], 'Ô': ['O', 'circ'], 'Ö': ['O', 'diaer'],
  'Ú': ['U', 'acute'], 'Û': ['U', 'circ'], 'Ü': ['U', 'diaer'], 'Ý': ['Y', 'acute'], 'Ÿ': ['Y', 'diaer'] };
var ACCENTS = ['acute', 'grave', 'circ', 'diaer'];
var NATIVE = '.,:;!?()[]«»"’-—=_+−×/*&@€$%#'.split('').concat('ŒÆßÑ¿¡°…~<>|'.split(''));
var NAMES = { '0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine',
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
  '~': 'asciitilde', '<': 'less', '>': 'greater', '|': 'bar' };
LETTERS.concat(LOWER).forEach(function (c) { NAMES[c] = c; });
// minuscules accentuées : dessinées à la main, sinon minuscule + accent, sinon la capitale (cmap)
(function (L) { Object.keys(L).forEach(function (c) { COMP[c] = L[c]; var u = NAMES[c.toUpperCase()]; NAMES[c] = u.charAt(0).toLowerCase() + u.slice(1); }); })({'é':['e','acute'],'è':['e','grave'],'à':['a','grave'],'ù':['u','grave'],'á':['a','acute'],'í':['i','acute'],'ó':['o','acute'],'ú':['u','acute'],'ü':['u','diaer'],
 'â':['a','circ'],'ê':['e','circ'],'î':['i','circ'],'ô':['o','circ'],'û':['u','circ'],'ä':['a','diaer'],'ë':['e','diaer'],'ï':['i','diaer'],'ö':['o','diaer'],
 'ì':['i','grave'],'ò':['o','grave'],'ý':['y','acute'],'ÿ':['y','diaer']});
ACC5['ç'] = 'c'; NAMES['ç'] = 'ccedilla'; NAMES['ñ'] = 'ntilde'; NAMES['œ'] = 'oe'; NAMES['æ'] = 'ae'; NATIVE.push('ñ', 'œ', 'æ');
function dropDot(ps) {   // í ì î ï : on retire le point du i (tout trait entièrement au-dessus du fût)
  var bs = ps.map(function (p) { return bbox([p]); }), m = 0;
  bs.forEach(function (b, k) { if (b[3] - b[1] > bs[m][3] - bs[m][1]) m = k; });
  return ps.filter(function (p, k) { return k === m || bs[k][3] > bs[m][1]; });
}
var UNI = { 'acute': 0xB4, 'grave': 0x60, 'circ': 0x5E, 'diaer': 0xA8 };
var CENTER_Y = { '—': 335.0, '=': 288.0 };
var ROUND = 'CGOSU03689';
function baseId(c) { return COMP[c] ? COMP[c][0] : (ACC5[c] || c); }

/* ------------------------------------------------------------------ construction des glyphes d'une graisse */
function prepareProject(P) {
  var G = {};
  Object.keys(P.glyphs || {}).forEach(function (gid) {
    var vs = (P.glyphs[gid].variants || []).map(function (v) { return (v.strokes || []).filter(function (s) { return s && s.length; }); }).filter(function (v) { return v.length; });
    if (!vs.length) return;
    while (vs.length < 3) vs.push(vs[vs.length < 2 ? 0 : 0]);
    G[gid] = vs.slice(0, 3);
  });
  if (G['I']) G['I'] = G['I'].map(function (v) {            // « I » dessiné avec un point : on garde la tige
    if (v.length > 1) {
      var last = v[v.length - 1], ys = last.map(function (p) { return p[1]; }), mx = Math.max.apply(null, ys), mn = Math.min.apply(null, ys);
      var first = v[0], minFirst = Math.min.apply(null, first.map(function (p) { return p[1]; }));
      if (mx - mn < 25 && mx < minFirst + 40) return v.slice(0, -1);
    }
    return v;
  });
  return G;
}

function Ctx(P, G, pct) {
  this.P = P; this.G = G; this.BASE = +P.canvas.baseline; this.CAPPX = +P.canvas.capHeight; this.SM = +P.settings.smooth;
  this.BEAR = P.bearings || {}; this.TRACK = parseInt((P.font && P.font.tracking) || 0, 10) || 0;
  this.TEX = Math.max(0, Math.min(3, Math.round(+(P.settings && P.settings.tex) || 0))); this.TEXF = Math.max(0, Math.min(2, Math.round(+(P.settings && P.settings.texf) || 0))); this.WPX = pct / 100 * this.CAPPX; this.S = 700 / (this.CAPPX + this.WPX); this.W = this.WPX * this.S;
  this.report = []; this.glyphs = []; this.cycle = [];
}
Ctx.prototype.polys = function (v) { var SM = this.SM; return v.map(function (st) { return strokePoly(st, SM); }); };

Ctx.prototype.process = function (key, baseCh, nbExtra) {
  var self = this, S = this.S, BASE = this.BASE, CAPPX = this.CAPPX, norm = [];
  this.G[key].forEach(function (v) {
    var ps = self.polys(v), nb = ps.length - nbExtra; if (nb < 1) nb = ps.length;
    var base = ps.slice(0, nb), extra = ps.slice(nb), b = bbox(base), y0 = b[1], h = b[3] - b[1], cx = (b[0] + b[2]) / 2, f;
    if (LOWER.indexOf(baseCh) >= 0) f = function (p) { return p; };   // minuscule : taille et position dessinées, par rapport aux repères
    else if (baseCh === 'Q' || baseCh === 'Y') { var dy = (BASE - CAPPX) - y0; f = function (p) { return [p[0], p[1] + dy]; }; }
    else {
      var rd = ROUND.indexOf(baseCh) >= 0, tgt = CAPPX + (rd ? 8 / S : 0);
      var s = Math.min(baseCh === 'I' ? 1.8 : 1.2, Math.max(0.85, h > 0 ? tgt / h : 1)), top = BASE - CAPPX - (rd ? 4 / S : 0);
      f = function (p) { return [(p[0] - cx) * s + cx, (p[1] - y0) * s + top]; };
    }
    norm.push({ a: base.concat(extra).map(function (st) { return st.map(f); }), nb: nb });
  });
  function bw(a, nb) { var b = bbox(a.slice(0, nb)); return b[2] - b[0]; }
  var ws = norm.map(function (n) { return bw(n.a, n.nb); }), med = median(ws), fin = [];
  norm.forEach(function (n, i) {
    var w = ws[i];
    if (med > 0 && (w > 1.4 * med || w < 0.65 * med)) { self.report.push(key + ' : variante ' + (i + 1) + ' trop différente en largeur, remplacée'); fin.push(null); return; }
    var f = w > 0 ? Math.max(0.85, Math.min(1.18, med / w)) : 1, b = bbox(n.a.slice(0, n.nb)), cx = (b[0] + b[2]) / 2;
    fin.push(n.a.map(function (st) { return st.map(function (p) { return [(p[0] - cx) * f + cx, p[1]]; }); }));
  });
  var good = fin.filter(function (p) { return p; });
  fin = fin.map(function (p) { return p || good[0]; });
  var nbs = norm.map(function (n) { return n.nb; }), hs = fin.map(function (p, i) { return bw(p, nbs[i]); }), mh = median(hs);
  var order = hs.map(function (_, i) { return i; }).sort(function (p, q) { return Math.abs(hs[p] - mh) - Math.abs(hs[q] - mh); });
  fin = order.map(function (i) { return fin[i]; });
  while (fin.length < 3) fin.push(fin[fin.length < 2 ? 0 : 0]);
  return fin.slice(0, 3);
};

Ctx.prototype.make = function (name, polys, normalized, delta) {
  var S = this.S, W = this.W, BASE = this.BASE;
  var units = polys.map(function (st) { return st.map(function (p) { return [p[0] * S, (BASE - p[1]) * S + (normalized ? W / 2 : 0)]; }); });
  var g = rasterGlyph(units, W, 78, delta, S, this.TEX, this.TEXF);
  g.name = name; g.adv = (g.empty ? 0 : g.advBase) + this.TRACK; this.glyphs.push(g);
};

Ctx.prototype.build = async function (onStep) {
  var G = this.G, normed = {}, normedKeys = [], accraw = {}, self = this, BEAR = this.BEAR, WPX = this.WPX;
  function put(k, v) { if (!(k in normed)) normedKeys.push(k); normed[k] = v; }
  LETTERS.concat(DIGITS, LOWER).forEach(function (c) { if (G[c]) put(c, self.process(c, c, 0)); });
  Object.keys(ACC5).forEach(function (c) { if (G[c]) put(c, self.process(c, ACC5[c], 1)); });
  ACCENTS.forEach(function (a) { if (G[a]) accraw[a] = G[a].map(function (v) { return self.polys(v); }); });
  var GAP = 10;
  Object.keys(COMP).forEach(function (c) {
    var b = COMP[c][0], a = COMP[c][1];
    if (G[c]) { put(c, self.process(c, b, a === 'diaer' ? 2 : 1)); return; }   // dessinée à la main
    if (!normed[b] || !accraw[a]) return;
    var out = [];
    for (var r = 0; r < 3; r++) {
      var base = b === 'i' ? dropDot(normed[b][r]) : normed[b][r], bb = bbox(base), acc = accraw[a][r % accraw[a].length], ab = bbox(acc);
      var yb = bb[1] - WPX - GAP, dx = (bb[0] + bb[2]) / 2 - (ab[0] + ab[2]) / 2, dy = yb - ab[3];
      out.push(base.concat(acc.map(function (st) { return st.map(function (p) { return [p[0] + dx, p[1] + dy]; }); })));
    }
    put(c, out);
  });
  var jobs = [];
  normedKeys.forEach(function (key) {
    var nm = NAMES[key], b = BEAR[baseId(key)] || {}, delta = [b.l || 0, b.r || 0];
    normed[key].forEach(function (ps, rank) { jobs.push([rank === 0 ? nm : nm + '.alt' + rank, ps, true, delta]); });
    self.cycle.push(nm);
  });
  ACCENTS.forEach(function (a) { if (accraw[a]) { var b = BEAR[a] || {}; jobs.push([NAMES[a], accraw[a][0], false, [b.l || 0, b.r || 0]]); } });
  NATIVE.forEach(function (c) {
    if (!G[c]) return;
    var ps = self.polys(G[c][0]);
    if (CENTER_Y[c] !== undefined) {
      var bb = bbox(ps), mid = (bb[1] + bb[3]) / 2;
      if (mid > self.BASE - 40) ps = ps.map(function (st) { return st.map(function (p) { return [p[0], p[1] + CENTER_Y[c] - mid]; }); });
    }
    var b = BEAR[c] || {}; jobs.push([NAMES[c], ps, false, [b.l || 0, b.r || 0]]);
  });
  for (var i = 0; i < jobs.length; i++) {
    this.make.apply(this, jobs[i]);
    if (onStep) onStep(i + 1, jobs.length);
    await tick();
    if (this.cancelled && this.cancelled()) throw new Error('annule');
  }
};

/* ------------------------------------------------------------------ écriture binaire */
function Buf() { this.b = []; }
Buf.prototype.u8 = function (v) { this.b.push(v & 255); return this; };
Buf.prototype.u16 = function (v) { this.b.push((v >> 8) & 255, v & 255); return this; };
Buf.prototype.u32 = function (v) { this.b.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); return this; };
Buf.prototype.tag = function (s) { for (var i = 0; i < 4; i++) this.b.push(s.charCodeAt(i) & 255); return this; };
Buf.prototype.bytes = function (a) { for (var i = 0; i < a.length; i++) this.b.push(a[i]); return this; };
Buf.prototype.get = function () { return this.b; };
function utf16(s) { var o = []; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); o.push(c >> 8, c & 255); } return o; }
function checksum(bytes) {
  var s = 0, n = bytes.length;
  for (var i = 0; i < n; i += 4) s = (s + (((bytes[i] || 0) << 24) >>> 0) + ((bytes[i + 1] || 0) << 16) + ((bytes[i + 2] || 0) << 8) + (bytes[i + 3] || 0)) % 4294967296;
  return s >>> 0;
}
function pad4(a) { while (a.length % 4) a.push(0); return a; }
function log2f(n) { return Math.floor(Math.log(n) / Math.LN2 + 1e-9); }

function cmapTable(cm) {
  var cps = Object.keys(cm).map(Number).sort(function (a, b) { return a - b; }), segs = [];
  cps.forEach(function (cp) {
    var s = segs[segs.length - 1];
    if (s && cp === s.end + 1) { s.end = cp; s.g.push(cm[cp]); } else segs.push({ start: cp, end: cp, g: [cm[cp]] });
  });
  segs.push({ start: 0xFFFF, end: 0xFFFF, g: null });
  var sc = segs.length, arr = [];
  segs.forEach(function (s, i) { if (s.g) { s.ro = 2 * (sc - i) + 2 * arr.length; s.g.forEach(function (g) { arr.push(g); }); } else s.ro = 0; });
  var p = Math.pow(2, log2f(sc)), t = new Buf();
  t.u16(0).u16(2).u16(0).u16(3).u32(20).u16(3).u16(1).u32(20);
  t.u16(4).u16(16 + 8 * sc + 2 * arr.length).u16(0).u16(sc * 2).u16(p * 2).u16(log2f(sc)).u16(sc * 2 - p * 2);
  segs.forEach(function (s) { t.u16(s.end); }); t.u16(0);
  segs.forEach(function (s) { t.u16(s.start); });
  segs.forEach(function (s) { t.u16(s.g ? 0 : 1); });
  segs.forEach(function (s) { t.u16(s.ro); });
  arr.forEach(function (g) { t.u16(g); });
  return t.get();
}

function nameTable(list) {
  list = list.slice().sort(function (a, b) { return a[0] - b[0]; });
  var t = new Buf(), strs = [], off = 0;
  t.u16(0).u16(list.length).u16(6 + 12 * list.length);
  list.forEach(function (e) { var u = utf16(e[1]); t.u16(3).u16(1).u16(0x409).u16(e[0]).u16(u.length).u16(off); off += u.length; strs.push(u); });
  strs.forEach(function (u) { t.bytes(u); });
  return t.get();
}

function coverage(gids) { var t = new Buf().u16(1).u16(gids.length); gids.forEach(function (g) { t.u16(g); }); return t.get(); }
function singleSubst(pairs) {          // pairs : [[de, vers], …] triées par « de »
  pairs.sort(function (a, b) { return a[0] - b[0]; });
  var t = new Buf().u16(2).u16(6 + 2 * pairs.length).u16(pairs.length);
  pairs.forEach(function (p) { t.u16(p[1]); });
  t.bytes(coverage(pairs.map(function (p) { return p[0]; })));
  return t.get();
}
function chainSub(backGids, inGids, lookupIndex) {
  var bc = coverage(backGids), ic = coverage(inGids);
  var t = new Buf().u16(3).u16(1).u16(18).u16(1).u16(18 + bc.length).u16(0).u16(1).u16(0).u16(lookupIndex);
  t.bytes(bc).bytes(ic); return t.get();
}
function sortNum(a) { return a.slice().sort(function (x, y) { return x - y; }); }
/* calt : H H H H… → H, H.alt1, H.alt2, H, … */
function gsubTable(b0, b1, b2) {
  var l1 = singleSubst(b0.map(function (g, i) { return [g, b2[i]]; })), l2 = singleSubst(b0.map(function (g, i) { return [g, b1[i]]; }));
  var s1 = chainSub(sortNum(b1), sortNum(b0), 1), s2 = chainSub(sortNum(b0), sortNum(b0), 2);
  var lk0 = new Buf().u16(6).u16(0).u16(2).u16(10).u16(10 + s1.length).bytes(s1).bytes(s2).get();
  var lk1 = new Buf().u16(1).u16(0).u16(1).u16(8).bytes(l1).get();
  var lk2 = new Buf().u16(1).u16(0).u16(1).u16(8).bytes(l2).get();
  var ll = new Buf().u16(3); var o = 8; [lk0, lk1, lk2].forEach(function (l) { ll.u16(o); o += l.length; }); [lk0, lk1, lk2].forEach(function (l) { ll.bytes(l); });
  var sl = new Buf().u16(2).tag('DFLT').u16(14).tag('latn').u16(14).u16(4).u16(0).u16(0).u16(0xFFFF).u16(1).u16(0).get();
  var fl = new Buf().u16(1).tag('calt').u16(8).u16(0).u16(1).u16(0).get();
  var t = new Buf().u32(0x00010000).u16(10).u16(10 + sl.length).u16(10 + sl.length + fl.length);
  t.bytes(sl).bytes(fl).bytes(ll.get()); return t.get();
}

/* ---- CFF */
function cffNum(v) {
  v = Math.round(v);
  if (v >= -107 && v <= 107) return [v + 139];
  if (v >= 108 && v <= 1131) { v -= 108; return [247 + (v >> 8), v & 255]; }
  if (v >= -1131 && v <= -108) { v = -v - 108; return [251 + (v >> 8), v & 255]; }
  return [28, (v >> 8) & 255, v & 255];
}
function cffIndex(items) {
  var t = new Buf().u16(items.length); if (!items.length) return t.get();
  t.u8(4); var o = 1; t.u32(o); items.forEach(function (it) { o += it.length; t.u32(o); });
  items.forEach(function (it) { t.bytes(it); }); return t.get();
}
function dictInt(v) { return [29, (v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; }
function charstring(cts, width) {
  var out = cffNum(width), cx = 0, cy = 0, started = false;
  function put(a) { for (var i = 0; i < a.length; i++) out.push(a[i]); }
  if (!cts.length) { out.push(14); return out; }
  cts.forEach(function (ct) {
    var s = ct[0][0], x = Math.round(s[0]), y = Math.round(s[1]);
    if (started) out = out; else started = true;
    put(cffNum(x - cx)); put(cffNum(y - cy)); out.push(21); cx = x; cy = y;
    ct.forEach(function (c) {
      var a = [Math.round(c[1][0]), Math.round(c[1][1]), Math.round(c[2][0]), Math.round(c[2][1]), Math.round(c[3][0]), Math.round(c[3][1])];
      put(cffNum(a[0] - cx)); put(cffNum(a[1] - cy)); put(cffNum(a[2] - a[0])); put(cffNum(a[3] - a[1])); put(cffNum(a[4] - a[2])); put(cffNum(a[5] - a[3])); out.push(8);
      cx = a[4]; cy = a[5];
    });
  });
  out.push(14); return out;
}
function ascii(s) { var o = []; for (var i = 0; i < s.length; i++) o.push(s.charCodeAt(i) & 127); return o; }
function cffTable(psName, glyphNames, charstrings, bbox4) {
  var hdr = [1, 0, 4, 4], nameIdx = cffIndex([ascii(psName)]);
  var strIdx = cffIndex(glyphNames.slice(1).map(ascii)), gsub = cffIndex([]);
  var charset = [0]; for (var i = 1; i < glyphNames.length; i++) { charset.push(((391 + i - 1) >> 8) & 255, (391 + i - 1) & 255); }
  var csIdx = cffIndex(charstrings), priv = [].concat(cffNum(0), [20], cffNum(0), [21]);
  function top(csOff, chOff, prOff) {
    var d = []; bbox4.forEach(function (v) { d = d.concat(dictInt(Math.round(v))); }); d.push(5);
    d = d.concat(dictInt(chOff), [15], dictInt(csOff), [17], dictInt(priv.length), dictInt(prOff), [18]); return d;
  }
  var topLen = cffIndex([top(0, 0, 0)]).length;
  var base = hdr.length + nameIdx.length + topLen + strIdx.length + gsub.length;
  var chOff = base, csOff = chOff + charset.length, prOff = csOff + csIdx.length;
  var topIdx = cffIndex([top(csOff, chOff, prOff)]);
  return [].concat(hdr, nameIdx, topIdx, strIdx, gsub, charset, csIdx, priv);
}

/* ---- TrueType */
function quadContour(ct, tol) {
  var pts = [];                                   // [x, y, surCourbe]
  var s = ct[0][0]; pts.push([Math.round(s[0]), Math.round(s[1]), 1]);
  ct.forEach(function (c) {
    var qs = cubicToQuads(c, tol);
    qs.forEach(function (q) { pts.push([Math.round(q[0][0]), Math.round(q[0][1]), 0]); pts.push([Math.round(q[1][0]), Math.round(q[1][1]), 1]); });
  });
  pts.pop();                                       // le dernier point retombe sur le premier
  return pts;
}
function glyfData(cts, tol) {
  if (!cts.length) return { bytes: [], bbox: [0, 0, 0, 0], np: 0, nc: 0 };
  var all = cts.map(function (ct) { return quadContour(ct, tol); }), t = new Buf();
  var xb = [], yb = [], flags = [], ends = [], px = 0, py = 0, n = 0;
  all.forEach(function (pts) {
    pts.forEach(function (p) {
      var dx = p[0] - px, dy = p[1] - py, fl = p[2];
      if (dx === 0) fl |= 16; else if (Math.abs(dx) < 256) { fl |= 2; if (dx > 0) fl |= 16; xb.push([1, Math.abs(dx)]); } else xb.push([2, dx]);
      if (dy === 0) fl |= 32; else if (Math.abs(dy) < 256) { fl |= 4; if (dy > 0) fl |= 32; yb.push([1, Math.abs(dy)]); } else yb.push([2, dy]);
      flags.push(fl); px = p[0]; py = p[1]; n++;
    });
    ends.push(n - 1);
  });
  var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  all.forEach(function (pts) { pts.forEach(function (p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }); });
  t.u16(all.length).u16(x0).u16(y0).u16(x1).u16(y1);
  ends.forEach(function (e) { t.u16(e); }); t.u16(0);
  flags.forEach(function (f) { t.u8(f); });
  xb.forEach(function (e) { if (e[0] === 1) t.u8(e[1]); else t.u16(e[1]); });
  yb.forEach(function (e) { if (e[0] === 1) t.u8(e[1]); else t.u16(e[1]); });
  return { bytes: t.get(), bbox: [x0, y0, x1, y1], np: n, nc: all.length };
}

/* ------------------------------------------------------------------ assemblage du fichier de police */
function sfnt(isTTF, tables) {
  var tags = Object.keys(tables).sort(), n = tags.length, p = Math.pow(2, log2f(n)) * 16;
  var head = new Buf(); head.u32(isTTF ? 0x00010000 : 0x4F54544F).u16(n).u16(p).u16(log2f(n)).u16(n * 16 - p);
  var off = 12 + n * 16, body = [], recs = [], headPos = -1;
  tags.forEach(function (tg) {
    var d = tables[tg]; var len = d.length; var padded = pad4(d.slice());
    if (tg === 'head') headPos = off;
    recs.push([tg, checksum(padded), off, len]); body.push(padded); off += padded.length;
  });
  recs.forEach(function (r) { head.tag(r[0]).u32(r[1]).u32(r[2]).u32(r[3]); });
  var out = head.get().slice(); body.forEach(function (b) { for (var i = 0; i < b.length; i++) out.push(b[i]); });
  var sum = checksum(out), adj = (0xB1B0AFBA - sum) >>> 0, a = headPos + 8;
  out[a] = adj >>> 24; out[a + 1] = (adj >>> 16) & 255; out[a + 2] = (adj >>> 8) & 255; out[a + 3] = adj & 255;
  return new Uint8Array(out);
}

function fileSafe(s) { var r = String(s).replace(/[\\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim(); return r || 'FondFont'; }
function psname(s) { var r = String(s).normalize('NFKD').replace(/[^A-Za-z0-9]/g, ''); return r || 'FondFont'; }

function makeFont(ctx, wd, isTTF, opts) {
  var style = wd.style || 'Regular', wclass = parseInt(wd.wclass || 400, 10), family = opts.family;
  var order = [{ name: '.notdef', adv: 500, contours: [], box: true }, { name: 'space', adv: 320 + opts.wordSpace, contours: [] }];
  ctx.glyphs.forEach(function (g) { order.push(g); });
  var want = isTTF ? -1 : 1;
  // orientation : le plus grand contour de chaque glyphe sert de référence (extérieur)
  order.forEach(function (g) {
    var cts = g.contours;
    if (g.box) {
      var sq = function (x0, y0, x1, y1, cw) { var a = [x0, y0], b = [x1, y0], c = [x1, y1], d = [x0, y1]; var pts = cw ? [a, d, c, b] : [a, b, c, d];
        return pts.map(function (p, i) { var q = pts[(i + 1) % 4]; return [p, p, q, q]; }); };
      g.oriented = [sq(50, 0, 450, 700, isTTF), sq(100, 50, 400, 650, !isTTF)]; return;
    }
    if (!cts.length) { g.oriented = []; return; }
    var big = 0, ba = 0; cts.forEach(function (ct, i) { var a = Math.abs(contourArea(ct)); if (a > ba) { ba = a; big = i; } });
    var sgn = contourArea(cts[big]) > 0 ? 1 : -1;
    g.oriented = sgn === want ? cts : cts.map(reverseContour);
  });
  var n = order.length, gid = {}; order.forEach(function (g, i) { gid[g.name] = i; });
  // table cmap
  var cm = {}, has = function (nm) { return gid[nm] !== undefined; };
  cm[0x20] = gid.space; cm[0xA0] = gid.space;
  LETTERS.forEach(function (c) { if (has(c)) { cm[c.charCodeAt(0)] = gid[c]; cm[c.toLowerCase().charCodeAt(0)] = gid[c]; } });
  DIGITS.forEach(function (c) { if (has(NAMES[c])) cm[c.charCodeAt(0)] = gid[NAMES[c]]; });
  LOWER.forEach(function (c) { if (has(c)) cm[c.charCodeAt(0)] = gid[c]; });   // minuscule dessinée : remplace la capitale
  Object.keys(ACC5).concat(Object.keys(COMP), ['Œ', 'Æ', 'Ñ']).forEach(function (c) { if (has(NAMES[c])) { cm[c.charCodeAt(0)] = gid[NAMES[c]]; cm[c.toLowerCase().charCodeAt(0)] = gid[NAMES[c]]; } });
  Object.keys(UNI).forEach(function (a) { if (has(NAMES[a])) cm[UNI[a]] = gid[NAMES[a]]; });
  NATIVE.forEach(function (c) { if (has(NAMES[c])) cm[c.charCodeAt(0)] = gid[NAMES[c]]; });
  if (has('quoteright')) { cm[0x27] = gid.quoteright; cm[0x2018] = gid.quoteright; }
  if (has('quotedbl')) { cm[0x201C] = gid.quotedbl; cm[0x201D] = gid.quotedbl; }
  if (has('emdash')) cm[0x2013] = gid.emdash;
  var cps = Object.keys(cm).map(Number);
  // contours et métriques
  var tables = {}, glyfs = [], bb = [Infinity, Infinity, -Infinity, -Infinity], maxPts = 0, maxCts = 0, advMax = 0, lsbs = [], minL = Infinity, minR = Infinity, xMaxE = -Infinity;
  var css = [];
  order.forEach(function (g, i) {
    var xmin = 0, xmax = 0;
    if (isTTF) {
      var d = glyfData(g.oriented, 1.0); glyfs.push(d.bytes);
      if (d.nc) { xmin = d.bbox[0]; xmax = d.bbox[2]; bb[0] = Math.min(bb[0], d.bbox[0]); bb[1] = Math.min(bb[1], d.bbox[1]); bb[2] = Math.max(bb[2], d.bbox[2]); bb[3] = Math.max(bb[3], d.bbox[3]); maxPts = Math.max(maxPts, d.np); maxCts = Math.max(maxCts, d.nc); }
    } else if (g.oriented.length) {
      var b = cubicBounds(g.oriented); xmin = Math.floor(b[0]); xmax = Math.ceil(b[2]);
      bb[0] = Math.min(bb[0], xmin); bb[1] = Math.min(bb[1], Math.floor(b[1])); bb[2] = Math.max(bb[2], xmax); bb[3] = Math.max(bb[3], Math.ceil(b[3]));
    }
    if (!isTTF) css.push(charstring(g.oriented, g.adv));
    g.xmin = xmin; advMax = Math.max(advMax, g.adv);
    if (g.oriented.length) { minL = Math.min(minL, xmin); minR = Math.min(minR, g.adv - xmax); xMaxE = Math.max(xMaxE, xmax); }
  });
  if (!isFinite(bb[0])) bb = [0, 0, 0, 0];
  if (isTTF) {
    var loca = new Buf(), glyf = [], o = 0;
    glyfs.forEach(function (d) { loca.u32(o); var p = pad4(d.slice()); for (var k = 0; k < p.length; k++) glyf.push(p[k]); o += p.length; }); loca.u32(o);
    tables.glyf = glyf; tables.loca = loca.get();
  } else tables['CFF '] = cffTable(psname(family) + '-' + (wd.style || 'Regular'), order.map(function (g) { return g.name; }), css, bb);
  // head
  var now = Math.floor(Date.now() / 1000) + 2082844800;
  var plain = style === 'Regular';   // chaque graisse apparaît sous son propre nom : « Nom », « Nom Light », « Nom Bold »…
  var head = new Buf().u32(0x00010000).u32(0x00010000).u32(0).u32(0x5F0F3CF5).u16(3).u16(1000).u32(0).u32(now).u32(0).u32(now)
    .u16(bb[0]).u16(bb[1]).u16(bb[2]).u16(bb[3]).u16(0).u16(8).u16(2).u16(isTTF ? 1 : 0).u16(0);
  tables.head = head.get();
  tables.hhea = new Buf().u32(0x00010000).u16(950).u16(-320).u16(0).u16(advMax).u16(isFinite(minL) ? minL : 0).u16(isFinite(minR) ? minR : 0).u16(isFinite(xMaxE) ? xMaxE : 0)
    .u16(1).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(n).get();
  var hm = new Buf(); order.forEach(function (g) { hm.u16(g.adv).u16(g.xmin); }); tables.hmtx = hm.get();
  tables.maxp = isTTF ? new Buf().u32(0x00010000).u16(n).u16(maxPts).u16(maxCts).u16(0).u16(0).u16(1).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).get()
    : new Buf().u32(0x00005000).u16(n).get();
  var avg = 0; order.forEach(function (g) { avg += g.adv; }); avg = Math.round(avg / n);
  var minCp = Math.min.apply(null, cps), maxCp = Math.min(0xFFFF, Math.max.apply(null, cps));
  tables['OS/2'] = new Buf().u16(4).u16(avg).u16(wclass).u16(5).u16(0).u16(650).u16(600).u16(0).u16(75).u16(650).u16(600).u16(0).u16(350).u16(50).u16(300).u16(0)
    .bytes([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).u32(0x80000003).u32(0).u32(0).u32(0).tag('NONE').u16(64 | 128).u16(minCp).u16(maxCp)
    .u16(950).u16(-320).u16(0).u16(1050).u16(400).u32(1).u32(0).u16(700).u16(700).u16(0).u16(32).u16(3).get();
  tables.cmap = cmapTable(cm);
  tables.post = new Buf().u32(0x00030000).u32(0).u16(-100).u16(50).u32(0).u32(0).u32(0).u32(0).u32(0).get();
  var fam = plain ? family : family + ' ' + style, sty = plain ? style : 'Regular', full = family + ' ' + style, ps = psname(family) + '-' + style;
  var names = [[1, fam], [2, sty], [3, ps + ';FondFont'], [4, full], [5, 'Version 1.000'], [6, ps]];
  if (opts.copyright) names.push([0, opts.copyright]);
  if (opts.license) names.push([13, opts.license]);
  if (opts.licenseUrl) names.push([14, opts.licenseUrl]);
  if (!plain) names.push([16, family], [17, style]);
  tables.name = nameTable(names);
  var base = ctx.cycle.filter(function (g) { return has(g + '.alt1') && has(g + '.alt2'); });
  if (base.length) tables.GSUB = gsubTable(base.map(function (g) { return gid[g]; }), base.map(function (g) { return gid[g + '.alt1']; }), base.map(function (g) { return gid[g + '.alt2']; }));
  return sfnt(isTTF, tables);
}

/* ------------------------------------------------------------------ zip (sans compression) */
var CRC = null;
function crc32(b) {
  if (!CRC) { CRC = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
  var c2 = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c2 = CRC[(c2 ^ b[i]) & 255] ^ (c2 >>> 8); return (c2 ^ 0xFFFFFFFF) >>> 0;
}
function makeZip(files) {
  var d = new Date(), dt = ((d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate()) & 0xFFFF, tm = (d.getHours() << 11 | d.getMinutes() << 5 | (d.getSeconds() >> 1)) & 0xFFFF;
  var enc = new TextEncoder(), parts = [], central = [], off = 0;
  function le16(v) { return [v & 255, (v >> 8) & 255]; } function le32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
  files.forEach(function (f) {
    var nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
    var lh = [].concat([0x50, 0x4B, 3, 4], le16(20), le16(0x0800), le16(0), le16(tm), le16(dt), le32(crc), le32(sz), le32(sz), le16(nm.length), le16(0));
    parts.push(new Uint8Array(lh), nm, f.data);
    central.push([].concat([0x50, 0x4B, 1, 2], le16(20), le16(20), le16(0x0800), le16(0), le16(tm), le16(dt), le32(crc), le32(sz), le32(sz), le16(nm.length), le16(0), le16(0), le16(0), le16(0), le32(0), le32(off)), Array.from(nm));
    off += lh.length + nm.length + sz;
  });
  var cd = []; central.forEach(function (c) { cd = cd.concat(c); });
  parts.push(new Uint8Array(cd), new Uint8Array([].concat([0x50, 0x4B, 5, 6], le16(0), le16(0), le16(files.length), le16(files.length), le32(cd.length), le32(off), le16(0))));
  var tot = 0; parts.forEach(function (p) { tot += p.length; });
  var out = new Uint8Array(tot), pos = 0; parts.forEach(function (p) { out.set(p, pos); pos += p.length; });
  return out;
}

/* ------------------------------------------------------------------ point d'entrée */
/* project : contenu du fichier .json du projet. opts : {copyright, license, licenseUrl, onProgress(frac, texte)}.
   Renvoie {files:[{name,data}], zip:Uint8Array, report:[…]}. */
async function buildFonts(project, opts) {
  opts = opts || {};
  var P = project, G = prepareProject(P), F = P.font || {};
  var family = String(F.name || 'Ma police').trim() || 'Ma police';
  var weights = F.weights && F.weights.length ? F.weights : [{ key: 'r', style: 'Regular', wclass: 400, pct: P.settings.weightPct }];
  var files = [], report = [], total = weights.length, prog = opts.onProgress || function () {};
  for (var wi = 0; wi < weights.length; wi++) {
    var wd = weights[wi], ctx = new Ctx(P, G, +wd.pct); ctx.cancelled = opts.cancelled;
    await ctx.build(function (i, n) { prog((wi + 0.9 * i / n) / total, (wd.style || 'Regular') + ' — dessin des lettres'); });
    var o = { family: family, wordSpace: parseInt(F.wordSpace || 0, 10) || 0, copyright: opts.copyright, license: opts.license, licenseUrl: opts.licenseUrl };
    [false, true].forEach(function (ttf) {
      files.push({ name: fileSafe(family) + ((wd.style || 'Regular') === 'Regular' ? '' : ' ' + wd.style) + (ttf ? '.ttf' : '.otf'), data: makeFont(ctx, wd, ttf, o) });
    });
    ctx.report.forEach(function (r) { if (report.indexOf(r) < 0) report.push(r); });
    prog((wi + 1) / total, (wd.style || 'Regular') + ' terminé'); await tick();
  }
  return { files: files, zip: makeZip(files), report: report, family: fileSafe(family) };
}

root.FondFontBuild = { build: buildFonts, core: { fitLoop: fitLoop, contours: contours, strokePoly: strokePoly } };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
