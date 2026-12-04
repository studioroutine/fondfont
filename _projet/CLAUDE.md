# FondFont — contexte du projet

Rangement : le site est à la racine (index.html, css, js, fonts) ; tout le reste (tools, tests, licences, archives, worker en pause, notes) est dans _projet/. Le dossier du projet s'appelle `fondfont` (ancien nom : `ma-typo`).

Site statique (HTML, CSS, JS sans framework ni outil de build) pour dessiner sa propre police : on dessine chaque caractère (3 variantes), on règle nom, espacements et graisses, puis un script Python fabrique les `.otf` / `.ttf`. Interface en français et en anglais. Déployé sur Netlify (glisser le dossier).

## Lancer
- Site : `python3 -m http.server 8000` dans ce dossier, puis http://localhost:8000
- Police : `pip install -r _projet/tools/requirements.txt` puis `python _projet/tools/build_font.py <projet>.json` (le projet vient du bouton Exporter du site)

## Fichiers
- `index.html` structure ; `css/style.css` tout le style (variables dans `:root`)
- `js/app.js` application ordinateur (dessin, casse, panneau police, aperçu, aide, jumelage téléphone, sons)
- `js/i18n.js` TOUS les textes FR/EN + contenu de l'aide : ne jamais écrire de texte en dur dans le JS ou le HTML sans clé i18n
- `js/phone.js` page « tablette » qui s'ouvre sur le téléphone (`#pad=…` dans l'URL) ; `js/sound.js` sons Web Audio (aucun fichier audio)
- `js/vendor/` PeerJS + qrcode-generator (copiés, pas de CDN)
- `_projet/tools/build_font.py` fabrique les polices

## Décisions de design à respecter
- Typo : PX Garamond Bold (`fonts/PXGaramond-Bold.ttf`, OFL) pour le logo, les titres, les boutons et la casse, en tailles multiples de 8 px ; EB Garamond pour les textes. Les anciennes polices (Garamondt, DotGothic16, VT323, APL386) sont retirées.
- **Angles droits partout** (aucun `border-radius`). Relief façon neumorphisme : en relief = actionnable, enfoncé = actif/sélectionné, en creux = contient/saisie.
- **Aucun bleu**, aucun noir pur, **pas de grain** sauf sur la surface de dessin (effet papier, variable `--grain`, voulu par l'utilisatrice), fond quasi blanc `#F7F6F3`. Accents : rouge/vert/ocre seulement pour repérer les groupes et états. Pas de dégradé de couleur.
- Tout tient dans la hauteur de l'écran (100vh/100dvh) ; seuls la casse et le panneau de droite défilent. La zone de dessin doit occuper un maximum de place.
- Pas de « repères rouges » d'approche dans le dessin (supprimés à la demande). Réglages d'espacement = globaux uniquement.
- Options partagées ordinateur ↔ téléphone : épaisseur finale (`thick`) et tracé brut (`raw`) (message `opt`).

## Données
- Enregistrement local : `localStorage['fondfont-v1']` = `{settings, font, data}`. Elle s'appelait `typoperso-v1` (ancien nom du projet) : `migrateKey()` copie automatiquement l'ancienne vers la nouvelle au démarrage et **ne supprime jamais l'ancienne**. Ne plus renommer la clé sans migration : les dessins des visiteurs y sont.
- Coordonnées de dessin : canvas logique 560×640, ligne de base y=460, hauteur de capitale 320 (haut à y=140), hauteur des minuscules y=300 (50 % de la capitale, `XH` dans app.js et phone.js), accents y=70, queues y=550. Les minuscules (a–z, accentuées, œ æ) ne sont pas remises à l'échelle : elles gardent la taille dessinée ; non dessinées, elles reprennent la capitale.
- **Minuscules remises dans le site (04/12/2026)**, avec le guide (lettre en transparence, case « Guides ») étiré par tranches pour les minuscules. L'ancienne copie (bouton Guides à 3 états serif/sans/off) est rangée dans `_projet/_archives/ancienne-version-minuscules-2026-11-18/`.
- Projet exporté : `format: 'fondfont-projet/1'` (le script accepte aussi l'ancien préfixe `ma-typo-projet`).

## État
- Testé avec des pages simulées (jsdom) : démarrage, dessin, filtres, aperçu, aide, export, langues, jumelage et partage d'options. Le script de police a été vérifié sur 3 graisses.
- **Jamais vérifié dans un vrai navigateur ni sur un vrai téléphone** : aspect exact, sons, fluidité, jumelage entre deux appareils.

## À faire (par priorité)
1. Vérifier le rendu dans un vrai navigateur (hauteur 100vh, centre qui prend de la place, relief) et corriger.
2. **Version mobile** : redessiner la page téléphone (`js/phone.js`) dans le même style (relief, EB Garamond, angles droits, sans bleu) . Décision : le téléphone ne sert que de surface de dessin pour l'ordinateur, pas d'interface principale sur petit écran. Page téléphone redessinée (fait).
3. Accessibilité : contrastes du relief, focus clavier, lecteurs d'écran.
4. Plus tard : fabriquer les polices directement dans le navigateur (aujourd'hui : script Python).

## Conventions
- Réponses et commentaires en français. Code simple, sans dépendance nouvelle sans nécessité.
- Après chaque changement visuel, redonner une capture à l'utilisatrice pour validation.

## Polices du site
Toutes les polices sont hébergées dans fonts/ (EB Garamond incluse) : ne jamais remettre de lien Google Fonts ni de CDN (RGPD, fonctionnement hors ligne).
