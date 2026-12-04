# FondFont

**Draw your own handwritten typeface, free, in your browser.** · **Dessinez votre propre police d'écriture, gratuitement, dans votre navigateur.**

👉 **https://fondfont.studioroutinestudio.com**

[English](#english) · [Français](#français)

<p align="center"><img src="_projet/captures/draw.png" alt="FondFont: drawing a letter with the guides · dessiner une lettre avec les guides" width="820"></p>
<p align="center"><img src="_projet/captures/preview.png" alt="Live text preview of your own font · aperçu en direct de votre police" width="400"> <img src="_projet/captures/welcome.png" alt="Welcome screen · écran de bienvenue" width="400"></p>


---

## English

FondFont is a small workshop for turning your handwriting into a real font. You draw each character with a mouse, a trackpad, a stylus or your phone, tune the spacing and the weights, then download `.otf` and `.ttf` files to install on your computer.

- **156 characters to draw**: capitals, lowercase, accented letters (French, Spanish, German…), digits, symbols, extras. Up to 8 variants per character that alternate automatically in the final font.
- **Guides**: a faint model letter behind your drawing, with markers for cap height, lowercase height, baseline, accents and descenders.
- **5 weights** and **10 brush styles** (smooth, airbrush, chalk, charcoal…), kerning-style spacing controls.
- **Phone as a graphics tablet**: pair your phone with your computer (same Wi-Fi) through PeerJS.
- **Offline**: everything runs in the browser, no account, no server-side processing. An [offline version (.zip)](https://fondfont.studioroutinestudio.com/fondfont-offline.zip) is available.
- Interface in **French and English**.

### Run it locally

No build step, no framework: plain HTML, CSS and JavaScript.

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Or simply open `index.html` in a recent browser (phone pairing needs the online version).

### Build the site for publishing

```bash
npm install --no-save terser   # once
sh _projet/tools/publier.sh    # creates dist/ (minified) and dist/fondfont-offline.zip
```

`_projet/tools/mettre-en-ligne.sh` also deploys `dist/` to Netlify; you will need to link it to **your own** Netlify site first.

### Tests

```bash
npm install playwright && npx playwright install chromium   # once
sh _projet/tests/lancer.sh
```

See `_projet/tests/LISEZMOI.md`.

### Where things are

| | |
|---|---|
| `index.html`, `css/style.css` | page and all the styling |
| `js/app.js` | the app (drawing, case, font panel, preview, help, phone pairing) |
| `js/i18n.js` | **all** texts, French and English, plus the help content |
| `js/fontbuild.js` | builds the fonts (`.otf` / `.ttf`) in the browser |
| `js/phone.js` | the page that opens on the phone (`#pad=…`) |
| `_projet/tools/build_font.py` | optional Python version of the font builder |
| `fonts/`, `js/vendor/` | bundled fonts and third-party libraries (no CDN) |

### Contributing

Issues and pull requests are welcome. Please keep the project simple (no framework, no build step, no new dependency without a good reason) and add every user-facing text to `js/i18n.js` in both languages.

### Licence

The code is free software under the **GNU GPL v3 or later** (see [`LICENSE`](LICENSE) and [`_projet/LICENSE.txt`](_projet/LICENSE.txt)). The name "FondFont", the drawn title, the visual identity and the presentation texts remain the property of Studio Routine: a modified version must not carry the FondFont name. **The fonts you create belong to you**, including for commercial use. Third-party items keep their own licences (EB Garamond / PX Garamond: SIL OFL 1.1; PeerJS, qrcode-generator, fontTools: MIT).

---

## Français

FondFont est un petit atelier pour transformer votre écriture en vraie police. Vous dessinez chaque caractère à la souris, au trackpad, au stylet ou avec votre téléphone, vous réglez l'espacement et les graisses, puis vous téléchargez des fichiers `.otf` et `.ttf` à installer sur votre ordinateur.

- **156 caractères à dessiner** : capitales, minuscules, lettres accentuées (français, espagnol, allemand…), chiffres, signes, extras. Jusqu'à 8 variantes par caractère, qui alternent automatiquement dans la police finale.
- **Guides** : une lettre modèle en transparence derrière le dessin, avec des repères pour la hauteur des capitales, des minuscules, la ligne de base, les accents et les queues.
- **5 graisses** et **10 pinceaux** (net, aérographe, craie, fusain…), réglages d'espacement.
- **Le téléphone comme tablette graphique** : jumelage ordinateur ↔ téléphone (même Wi-Fi) via PeerJS.
- **Hors ligne** : tout se passe dans le navigateur, sans compte. Une [version hors ligne (.zip)](https://fondfont.studioroutinestudio.com/fondfont-offline.zip) est disponible.
- Interface en **français et en anglais**.

### Lancer en local

Pas d'outil de build, pas de framework : HTML, CSS et JavaScript.

```bash
python3 -m http.server 8000
# puis http://localhost:8000
```

Ou ouvrez simplement `index.html` dans un navigateur récent (le jumelage téléphone demande la version en ligne).

### Préparer la mise en ligne

```bash
npm install --no-save terser   # une seule fois
sh _projet/tools/publier.sh    # crée dist/ (compressé) et dist/fondfont-offline.zip
```

`_projet/tools/mettre-en-ligne.sh` envoie aussi `dist/` sur Netlify ; il faut d'abord le relier à **votre propre** site Netlify.

Plus de détails en français : [`LISEZMOI.md`](LISEZMOI.md).

### Contribuer

Les issues et pull requests sont les bienvenues. Gardez le projet simple (pas de framework, pas d'outil de build, pas de nouvelle dépendance sans bonne raison) et mettez chaque texte visible dans `js/i18n.js`, dans les deux langues.

### Licence

Le code est un logiciel libre sous **GNU GPL v3 ou plus récente** (voir [`LICENSE`](LICENSE) et [`_projet/LICENSE.txt`](_projet/LICENSE.txt)). Le nom « FondFont », le titre dessiné, l'identité visuelle et les textes de présentation restent la propriété du Studio Routine : une version modifiée ne peut pas porter le nom FondFont. **Les polices que vous créez vous appartiennent**, y compris pour un usage commercial.

---

© 2026 Margaux Minodier — [Studio Routine](https://studioroutinestudio.com)
