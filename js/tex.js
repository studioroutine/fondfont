/* Pinceaux texturés : des touches douces et semi-transparentes empilées le long du trait (avec dispersion),
   puis un grain qui mange le bord. Partagé par le dessin, l'aperçu, la page téléphone et la fabrication de la police.
   Tout est déterministe : le même trait donne toujours le même rendu. */
(function (root) {
  /* 1 = aérographe, 2 = craie, 3 = fusain (0 = trait lisse) */
  var PRESETS = [null,
    { sp: .05, n: 2, sc: .05,  flow: .22, hard: .35, thr: .45, cell: 2, mix: .3,  seed: 3 },
    { sp: .06, n: 2, sc: .025, flow: .45, hard: .75, thr: .75, cell: 3, mix: .55, seed: 5 },
    { sp: .05, n: 3, sc: .09,  flow: .2,  hard: .5,  thr: .6,  cell: 4, mix: .6,  seed: 9 }];
  function hh(n) {
    n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n = n ^ (n >>> 4);
    n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15);
    return (n >>> 0) / 4294967296;
  }
  function rgb(c) {
    c = String(c || '').trim();
    var m = /^#([0-9a-f]{6})$/i.exec(c);
    if (m) { var v = parseInt(m[1], 16); return [v >> 16, (v >> 8) & 255, v & 255]; }
    m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c);
    if (m) return [parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16), parseInt(m[3] + m[3], 16)];
    m = /rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(c);
    return m ? [+m[1], +m[2], +m[3]] : [42, 42, 45];
  }
  function resample(pts, step) {
    var o = [], i, c = [0], t = 0;
    for (i = 1; i < pts.length; i++) { t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); c.push(t); }
    if (pts.length === 1) return [pts[0]];
    var seg = 1;
    for (var s = 0; s <= t + 1e-6; s += step) {
      while (seg < pts.length - 1 && c[seg] < s) seg++;
      var L = (c[seg] - c[seg - 1]) || 1, u = Math.min(1, Math.max(0, (s - c[seg - 1]) / L));
      o.push([pts[seg - 1][0] + (pts[seg][0] - pts[seg - 1][0]) * u, pts[seg - 1][1] + (pts[seg][1] - pts[seg - 1][1]) * u]);
    }
    return o;
  }
  /* Dessine le pinceau dans un canvas w × h (pixels). strokes : [[ [x,y], … ], …] en pixels du canvas ; lw : épaisseur en pixels ;
     idx : 1..3 ; col : [r,g,b]. Renvoie le canvas (alpha = encre), ou null. */
  function brush(w, h, strokes, lw, idx, col, opt) {
    var P = PRESETS[idx]; if (!P || w < 1 || h < 1) return null;
    opt = opt || {};
    col = col || [42, 42, 45];
    var oc = document.createElement('canvas'); oc.width = w; oc.height = h;
    var o = oc.getContext('2d'), seed = P.seed;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function gauss() { return (rnd() + rnd() + rnd() - 1.5) / 0.5; }
    var vary = opt.vary || 0, stepPx = Math.max(1, lw * P.sp);
    strokes.forEach(function (pts, si) {
      if (!pts.length) return;
      var tot = 0, ti;
      for (ti = 1; ti < pts.length; ti++) tot += Math.hypot(pts[ti][0] - pts[ti - 1][0], pts[ti][1] - pts[ti - 1][1]);
      var rs;
      if (tot < lw) {                                  // clic ou trait très court : assez de touches pour que l'encre prenne (point plein)
        var mm = Math.max(3, Math.ceil(lw / stepPx));
        if (tot < 1e-6) { rs = []; for (ti = 0; ti < mm; ti++) rs.push(pts[0]); }
        else rs = resample(pts, tot / (mm - 1));
      } else rs = resample(pts, stepPx);
      var cnt = rs.length;
      rs.forEach(function (p, ri) {
        var fm = 1;
        if (vary) {                                   // opacité qui varie à la main : zones plus pâles, bout du trait qui s'assèche
          var u = ri * stepPx / (lw * 2.2), ua = Math.floor(u), ut = u - ua; ut = ut * ut * (3 - 2 * ut);
          var lowv = hh(ua * 131 + si * 977 + P.seed) * (1 - ut) + hh((ua + 1) * 131 + si * 977 + P.seed) * ut;
          var e = ri / Math.max(1, cnt - 1), dry = e > 0.7 ? (e - 0.7) / 0.3 : 0;
          fm = Math.max(0.1, 1 - vary * (0.8 * lowv + 0.55 * dry));
        }
        var flow = P.flow * fm;
        for (var k = 0; k < P.n; k++) {
          var x = p[0] + gauss() * lw * P.sc * (opt.scMul || 1), y = p[1] + gauss() * lw * P.sc * (opt.scMul || 1), r = lw / 2 * (0.85 + 0.3 * rnd());
          var g = o.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(0,0,0,' + flow + ')');
          g.addColorStop(P.hard, 'rgba(0,0,0,' + (flow * 0.6) + ')');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          o.fillStyle = g; o.beginPath(); o.arc(x, y, r, 0, 6.2832); o.fill();
        }
      });
    });
    var img = o.getImageData(0, 0, w, h), d = img.data, cell = Math.max(1, P.cell * lw / 44 * (opt.cellMul || 1)), gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2, nz = new Float32Array(gw * gh);
    for (var i = 0; i < nz.length; i++) nz[i] = hh(i * 7919 + P.seed);
    for (var y2 = 0; y2 < h; y2++) for (var x2 = 0; x2 < w; x2++) {
      var q = (y2 * w + x2) * 4, a = d[q + 3] / 255; if (a <= 0) continue;
      var fx = x2 / cell, fy = y2 / cell, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      var co = nz[iy * gw + ix] * (1 - tx) * (1 - ty) + nz[iy * gw + ix + 1] * tx * (1 - ty) + nz[(iy + 1) * gw + ix] * (1 - tx) * ty + nz[(iy + 1) * gw + ix + 1] * tx * ty;
      var mx = opt.mix !== undefined ? opt.mix : P.mix, n = mx * co + (1 - mx) * hh(y2 * 73856093 + x2 * 19349663);
      var thr = Math.min(0.92, P.thr + 0.3 * (opt.strength || 0)), v = (a - thr * n) / (1 - thr); v = v < 0 ? 0 : v > 1 ? 1 : v;
      d[q] = col[0]; d[q + 1] = col[1]; d[q + 2] = col[2]; d[q + 3] = v * 255;
    }
    o.putImageData(img, 0, 0);
    return oc;
  }
  /* Calque prêt à poser : polys en coordonnées logiques, K = densité de pixels. Renvoie {cv, x, y, w, h} (x, y, w, h en unités logiques). */
  function layer(polys, lw, idx, K, col, opt) {
    var minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    polys.forEach(function (s) { s.forEach(function (p) { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1]; }); });
    if (minx === Infinity) return null;
    var m = lw * 0.9 + 4, x0 = Math.floor((minx - m) * K), y0 = Math.floor((miny - m) * K);
    var w = Math.ceil((maxx + m) * K) - x0, h = Math.ceil((maxy + m) * K) - y0;
    var mapped = polys.map(function (s) { return s.map(function (p) { return [p[0] * K - x0, p[1] * K - y0]; }); });
    var cv = brush(w, h, mapped, lw * K, idx, col, opt);
    return cv ? { cv: cv, x: x0 / K, y: y0 / K, w: w / K, h: h / K } : null;
  }
  /* force : 0 douce, 1 forte, 2 main levée (forte + opacité qui varie) */
  function opts(level) { return [{}, { strength: 1, scMul: 1.6 }, { strength: 1, scMul: 1.6, vary: 1 }][level] || {}; }
  root.FondFontTex = { brush: brush, layer: layer, rgb: rgb, opts: opts, presets: PRESETS.length - 1 };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
