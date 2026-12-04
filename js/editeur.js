/* © 2026 Margaux Minodier — Studio Routine. Logiciel libre sous licence GNU GPL v3 ou plus récente (voir COPYING). Le nom FondFont, son titre et son identité visuelle sont réservés. */
/* FondFont — éditeur de visuels (stories, posts). Fabrique la police dans le navigateur, puis écrit du texte avec sur un canevas exportable en PNG. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };

var D = {
  fr: {
    title: 'Éditeur de visuels', back: '← Retour au dessin', credit: 'FondFont — un projet Studio Routine',
    h_format: 'Format', h_text: 'Texte', h_colors: 'Couleurs',
    story: 'Story', post: 'Post', carre: 'Carré',
    note_story: '1080 × 1920 · story ou reel', note_post: '1080 × 1350 · post (4:5)', note_carre: '1080 × 1080 · post carré',
    text: 'Votre texte', weight: 'Graisse', size: 'Taille', lh: 'Interligne', ls: 'Espace entre les lettres', align: 'Alignement', pos: 'Position',
    left: 'Gauche', center: 'Centre', right: 'Droite', top: 'Haut', middle: 'Milieu', bottom: 'Bas',
    fg: 'Couleur du texte', bg: 'Couleur du fond', custom: 'Autre couleur',
    w_xl: 'Ultra légère', w_l: 'Légère', w_r: 'Normale', w_b: 'Grasse', w_k: 'Noire',
    dl: 'Télécharger l’image (PNG)', share: 'Envoyer ou partager…', tip: 'Ensuite, ajoutez l’image à votre story ou votre post depuis Instagram.',
    canvas: 'Aperçu du visuel', loading: 'Fabrication de votre police… {n} %', empty: 'Aucun dessin trouvé. Dessinez quelques lettres dans FondFont, puis cliquez sur « Créer un visuel », ou ouvrez un projet enregistré (.json).', imp: 'Ouvrir un projet (.json)',
    impfail: 'Fichier illisible.', fail: 'La police n’a pas pu être fabriquée.', saved: 'Image enregistrée.', sharefail: 'Le partage n’a pas marché : l’image a été enregistrée à la place.',
    placeholder: 'Écrivez ici', def: 'Bonjour\nle monde'
  },
  en: {
    title: 'Visual editor', back: '← Back to drawing', credit: 'FondFont — a Studio Routine project',
    h_format: 'Format', h_text: 'Text', h_colors: 'Colours',
    story: 'Story', post: 'Post', carre: 'Square',
    note_story: '1080 × 1920 · story or reel', note_post: '1080 × 1350 · post (4:5)', note_carre: '1080 × 1080 · square post',
    text: 'Your text', weight: 'Weight', size: 'Size', lh: 'Line height', ls: 'Letter spacing', align: 'Alignment', pos: 'Position',
    left: 'Left', center: 'Centre', right: 'Right', top: 'Top', middle: 'Middle', bottom: 'Bottom',
    fg: 'Text colour', bg: 'Background colour', custom: 'Other colour',
    w_xl: 'Ultra light', w_l: 'Light', w_r: 'Regular', w_b: 'Bold', w_k: 'Black',
    dl: 'Download the image (PNG)', share: 'Send or share…', tip: 'Then add the image to your story or post from Instagram.',
    canvas: 'Visual preview', loading: 'Making your font… {n} %', empty: 'No drawing found. Draw a few letters in FondFont, then click “Make a visual”, or open a saved project (.json).', imp: 'Open a project (.json)',
    impfail: 'Unreadable file.', fail: 'The font could not be made.', saved: 'Image saved.', sharefail: 'Sharing did not work: the image was saved instead.',
    placeholder: 'Write here', def: 'Hello\nworld'
  }
};
var lang = 'fr';
function L(k, o) { var s = (D[lang] && D[lang][k]); if (s === undefined) s = D.fr[k]; if (s === undefined) return k; if (o) Object.keys(o).forEach(function (n) { s = s.replace('{' + n + '}', o[n]); }); return s; }

var HK = 'fondfont-editeur-projet', SK = 'fondfont-editeur-v1';
var FORMATS = { story: [1080, 1920], post: [1080, 1350], carre: [1080, 1080] };
var COLORS = ['#2A2A2D', '#F7F6F3', '#FFFFFF', '#D9A441', '#C8402A', '#2E7D5B'];
var st = { fmt: 'story', text: '', wk: 'r', size: 220, lh: 110, ls: 0, al: 'center', pos: 'middle', fg: '#2A2A2D', bg: '#F7F6F3' };
var proj = null, fams = {}, avail = [], ready = false, building = false, lastBlob = null;

/* ---------- textes de la page ---------- */
function applyLang() {
  document.documentElement.lang = lang;
  Array.prototype.forEach.call(document.querySelectorAll('[data-k]'), function (el) { el.textContent = L(el.getAttribute('data-k')); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-k-aria]'), function (el) { el.setAttribute('aria-label', L(el.getAttribute('data-k-aria'))); });
  $('langFr').setAttribute('aria-pressed', lang === 'fr'); $('langEn').setAttribute('aria-pressed', lang === 'en');
  $('txt').placeholder = L('placeholder');
  buildSegs(); buildSwatches(); $('fmtNote').textContent = L('note_' + st.fmt);
}

/* ---------- état mémorisé (confort, pas vital) ---------- */
function loadState() {
  try {
    var o = JSON.parse(localStorage.getItem(SK)); if (!o || typeof o !== 'object') return;
    if (FORMATS[o.fmt]) st.fmt = o.fmt;
    if (typeof o.text === 'string') st.text = o.text.slice(0, 400);
    if (/^[a-z]{1,2}$/.test(o.wk || '')) st.wk = o.wk;
    ['size', 'lh', 'ls'].forEach(function (k) { if (isFinite(+o[k])) st[k] = +o[k]; });
    if (['left', 'center', 'right'].indexOf(o.al) >= 0) st.al = o.al;
    if (['top', 'middle', 'bottom'].indexOf(o.pos) >= 0) st.pos = o.pos;
    ['fg', 'bg'].forEach(function (k) { if (/^#[0-9a-fA-F]{6}$/.test(o[k] || '')) st[k] = o[k]; });
  } catch (e) {}
}
var saveT = 0;
function saveState() { clearTimeout(saveT); saveT = setTimeout(function () { try { localStorage.setItem(SK, JSON.stringify(st)); } catch (e) {} }, 300); }

/* ---------- dessin du visuel ---------- */
function wrap(x, text, maxW) {
  var out = [];
  text.split('\n').forEach(function (par) {
    var words = par.split(' '), line = '';
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (line && x.measureText(t).width > maxW) { out.push(line); line = w; } else line = t;
    });
    out.push(line);
  });
  return out;
}
function fit() {
  var box = $('stage'), cv = $('cv'), f = FORMATS[st.fmt];
  var aw = box.clientWidth - 28, ah = box.clientHeight - 28, s = Math.min(aw / f[0], ah / f[1]);
  if (!(s > 0)) return;
  cv.style.width = Math.floor(f[0] * s) + 'px'; cv.style.height = Math.floor(f[1] * s) + 'px';
}
function render() {
  var f = FORMATS[st.fmt], W = f[0], H = f[1], cv = $('cv');
  if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
  var x = cv.getContext('2d');
  x.clearRect(0, 0, W, H); x.fillStyle = st.bg; x.fillRect(0, 0, W, H);
  var fam = fams[st.wk] || fams.r || fams[Object.keys(fams)[0]];
  if (fam && st.text.trim()) {
    var S = st.size, M = Math.round(W * 0.085), maxW = W - 2 * M;
    x.font = S + 'px "' + fam + '"'; x.fillStyle = st.fg; x.textBaseline = 'middle'; x.textAlign = 'left';
    if ('letterSpacing' in x) x.letterSpacing = (st.ls / 100 * S) + 'px';
    var lines = wrap(x, st.text, maxW), widest = 0;
    lines.forEach(function (l) { widest = Math.max(widest, x.measureText(l).width); });
    if (widest > maxW) { /* un mot trop large : on réduit juste assez pour qu'il rentre */
      S = Math.floor(S * maxW / widest * 0.98); x.font = S + 'px "' + fam + '"';
      if ('letterSpacing' in x) x.letterSpacing = (st.ls / 100 * S) + 'px';
      lines = wrap(x, st.text, maxW);
    }
    var lhp = S * st.lh / 100, bh = lines.length * lhp;
    var y0 = st.pos === 'top' ? M : st.pos === 'bottom' ? H - M - bh : (H - bh) / 2;
    lines.forEach(function (l, i) {
      var w = x.measureText(l).width, ax = st.al === 'left' ? M : st.al === 'right' ? W - M - w : (W - w) / 2;
      x.fillText(l, ax, y0 + (i + 0.5) * lhp);
    });
  }
  fit();
}

/* ---------- panneau de réglages ---------- */
function seg(id, items, get, set) {
  var el = $(id); el.textContent = '';
  items.forEach(function (it) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn s'; b.textContent = it[1];
    b.setAttribute('aria-pressed', String(get() === it[0]));
    b.onclick = function () { set(it[0]); Array.prototype.forEach.call(el.children, function (c, k) { c.setAttribute('aria-pressed', String(items[k][0] === get())); }); };
    el.appendChild(b);
  });
}
function buildSegs() {
  seg('fmtSeg', [['story', L('story')], ['post', L('post')], ['carre', L('carre')]], function () { return st.fmt; }, function (v) { st.fmt = v; $('fmtNote').textContent = L('note_' + v); render(); saveState(); });
  seg('alSeg', [['left', L('left')], ['center', L('center')], ['right', L('right')]], function () { return st.al; }, function (v) { st.al = v; render(); saveState(); });
  seg('posSeg', [['top', L('top')], ['middle', L('middle')], ['bottom', L('bottom')]], function () { return st.pos; }, function (v) { st.pos = v; render(); saveState(); });
  seg('wkSeg', avail.map(function (w) { return [w.key, L('w_' + w.key)]; }), function () { return st.wk; }, function (v) { st.wk = v; render(); saveState(); });
}
function swatches(id, key) {
  var row = $(id); row.textContent = '';
  COLORS.forEach(function (c) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'swc'; b.style.background = c; b.setAttribute('aria-label', c);
    b.setAttribute('aria-pressed', String(st[key].toLowerCase() === c.toLowerCase()));
    b.onclick = function () { st[key] = c; refreshSwatches(); render(); saveState(); };
    row.appendChild(b);
  });
  var i = document.createElement('input'); i.type = 'color'; i.className = 'swc'; i.value = st[key]; i.setAttribute('aria-label', L('custom'));
  i.oninput = function () { st[key] = i.value; refreshSwatches(true); render(); saveState(); };
  row.appendChild(i);
}
function buildSwatches() { swatches('fgRow', 'fg'); swatches('bgRow', 'bg'); }
function refreshSwatches(keepInputs) {
  [['fgRow', 'fg'], ['bgRow', 'bg']].forEach(function (p) {
    Array.prototype.forEach.call($(p[0]).querySelectorAll('button.swc'), function (b, k) { b.setAttribute('aria-pressed', String(st[p[1]].toLowerCase() === COLORS[k].toLowerCase())); });
    if (!keepInputs) { var i = $(p[0]).querySelector('input'); if (i) i.value = st[p[1]]; }
  });
}
function syncControls() {
  $('txt').value = st.text;
  $('size').value = st.size; $('lh').value = st.lh; $('ls').value = st.ls;
  $('sizeV').textContent = st.size; $('lhV').textContent = (st.lh / 100).toFixed(2).replace(/0$/, ''); $('lsV').textContent = (st.ls > 0 ? '+' : '') + st.ls;
}
$('txt').oninput = function (e) { st.text = e.target.value; render(); saveState(); };
$('size').oninput = function (e) { st.size = +e.target.value; $('sizeV').textContent = st.size; render(); saveState(); };
$('lh').oninput = function (e) { st.lh = +e.target.value; $('lhV').textContent = (st.lh / 100).toFixed(2).replace(/0$/, ''); render(); saveState(); };
$('ls').oninput = function (e) { st.ls = +e.target.value; $('lsV').textContent = (st.ls > 0 ? '+' : '') + st.ls; render(); saveState(); };
$('langFr').onclick = function () { lang = 'fr'; applyLang(); };
$('langEn').onclick = function () { lang = 'en'; applyLang(); };
window.addEventListener('resize', fit);

/* ---------- export ---------- */
function toBlob(cb) { $('cv').toBlob(function (b) { cb(b); }, 'image/png'); }
function fileName() { return 'fondfont-' + st.fmt + '.png'; }
function saveBlob(b) {
  var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName(); document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}
$('dl').onclick = function () { if (!ready) return; toBlob(function (b) { if (!b) return; saveBlob(b); $('stat').textContent = L('saved'); }); };
$('share').onclick = function () {
  if (!ready) return;
  toBlob(function (b) {
    if (!b) return;
    var f = new File([b], fileName(), { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(function (e) { if (e && e.name === 'AbortError') return; saveBlob(b); $('stat').textContent = L('sharefail'); });
    else { saveBlob(b); $('stat').textContent = L('saved'); }
  });
};
try { var probe = new File([new Blob(['x'])], 'a.png', { type: 'image/png' }); if (navigator.canShare && navigator.share && navigator.canShare({ files: [probe] })) $('share').hidden = false; } catch (e) {}

/* ---------- fabrication de la police dans le navigateur ---------- */
function showLoad(on, txt) { $('load').hidden = !on; if (txt) $('loadt').textContent = txt; }
async function buildAll() {
  if (building || !window.FondFontBuild) return; building = true;
  var ws = (proj.font && proj.font.weights && proj.font.weights.length) ? proj.font.weights.slice() : [{ key: 'r', style: 'Regular', wclass: 400, pct: (proj.settings && proj.settings.weightPct) || 15 }];
  ws.sort(function (a, b) { return (a.key === 'r' ? 0 : 1) - (b.key === 'r' ? 0 : 1); }); /* la normale d'abord : on peut écrire dès qu'elle est prête */
  fams = {}; avail = []; ready = false; $('empty').hidden = true; showLoad(true, L('loading', { n: 0 }));
  try {
    for (var wi = 0; wi < ws.length; wi++) {
      var w = ws[wi], p2 = Object.assign({}, proj, { font: Object.assign({}, proj.font, { weights: [w] }) });
      var r = await window.FondFontBuild.build(p2, { onProgress: function (f) { if (wi === 0) { var n = Math.round(f * 100); $('pbar').style.width = n + '%'; $('loadt').textContent = L('loading', { n: n }); } } });
      var file = r.files.filter(function (q) { return /\.otf$/.test(q.name); })[0] || r.files[0];
      var buf = file.data.buffer.slice(file.data.byteOffset, file.data.byteOffset + file.data.byteLength);
      var fam = 'FondFont-' + w.key, face = new FontFace(fam, buf); await face.load(); document.fonts.add(face);
      fams[w.key] = fam; avail.push(w);
      if (wi === 0) { ready = true; showLoad(false); if (!fams[st.wk]) st.wk = w.key; }
      avail.sort(function (a, b) { return (a.wclass || 400) - (b.wclass || 400); });
      buildSegs(); render();
    }
  } catch (e) { console.error(e); if (!ready) showLoad(true, L('fail')); }
  building = false;
}
function useProject(p) {
  if (!p || typeof p !== 'object' || !/^fondfont-projet/.test(String(p.format || '')) || !p.glyphs || !Object.keys(p.glyphs).length || !p.canvas || !p.font) return false;
  proj = p; if (!st.text) st.text = L('def'); syncControls(); buildAll(); return true;
}

/* ---------- ouverture d'un projet .json ---------- */
$('impBtn').onclick = function () { $('impFile').click(); };
$('impFile').onchange = function (e) {
  var f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > 20 * 1024 * 1024) { $('stat').textContent = L('impfail'); return; }
  var r = new FileReader(); r.onerror = function () { $('stat').textContent = L('impfail'); };
  r.onload = function () { var p; try { p = JSON.parse(r.result); } catch (x) { $('stat').textContent = L('impfail'); return; } if (!useProject(p)) $('stat').textContent = L('impfail'); };
  r.readAsText(f);
};

/* ---------- démarrage ---------- */
(function init() {
  var p = null;
  try { var o = JSON.parse(localStorage.getItem(HK)); if (o && o.proj) { p = o.proj; if (o.lang === 'en') lang = 'en'; } } catch (e) {}
  loadState(); syncControls(); applyLang(); render();
  if (!p || !useProject(p)) $('empty').hidden = false;
})();
})();
