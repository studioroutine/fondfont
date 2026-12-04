# FondFont

Un atelier pour dessiner sa propre police : on dessine chaque caractère (trois variantes chacun), on règle l'espacement et les graisses, puis un script fabrique les fichiers `.otf` / `.ttf` à installer.

## Contenu du dossier

```
index.html            la page (structure)
css/style.css         tout le style (couleurs et relief : bloc :root en haut)
js/app.js             l'application : dessin, casse, police, aperçu, aide, téléphone
js/i18n.js            tous les textes, en français et en anglais (+ le contenu de l'aide)
js/sound.js           les sons (fabriqués dans le navigateur, aucun fichier audio)
js/phone.js           la page « tablette » qui s'ouvre sur le téléphone
js/vendor/            PeerJS et qrcode-generator (liaison téléphone ↔ ordinateur)
js/fontbuild.js              fabrique les polices (.otf/.ttf) dans le navigateur (bouton « Télécharger les polices »)
_projet/tools/build_font.py   version Python équivalente, facultative (usage avancé)
_projet/tools/requirements.txt
_projet/_archives/    anciennes sauvegardes et serveur Cloudflare (en pause ; hors du dépôt git)
_projet/tests/        tests automatiques (voir _projet/tests/LISEZMOI.md)
_projet/LICENSE.txt  licence : code libre (GNU GPL v3+), nom et identité visuelle réservés
_projet/COPYING      texte complet de la licence GNU GPL v3
fonts/                les polices du site (avec leurs licences) : plus aucun appel à Google
```

## Ouvrir le site

- **Sur l'ordinateur** : ouvrez `index.html` dans le navigateur, ou, depuis VS Code, lancez un petit serveur :
  `python3 -m http.server 8000` puis allez sur `http://localhost:8000`.
- **En ligne** : lancez `sh _projet/tools/publier.sh`, puis glissez le dossier **`dist/`** sur https://app.netlify.com/drop (Netlify). Le jumelage téléphone passe par le service PeerJS (`js/config.js` vide). Le serveur de jumelage Cloudflare (dossier `_projet/_archives/worker/`) reste disponible en option.
- Vos dessins sont gardés dans le navigateur (clé `fondfont-v1`, anciennement `typoperso-v1`, reprise automatiquement). Ils se retrouvent tant que l'adresse du site ne change pas. Avant de changer d'ordinateur : bouton **Sauvegarder .json**, puis **Importer un projet** sur l'autre ordinateur.
- Une copie miroir est aussi gardée dans IndexedDB : si le navigateur vide sa sauvegarde habituelle, tes dessins reviennent au rechargement. Le bouton **Historique** liste les 20 dernières versions, gardées automatiquement (au plus une toutes les 10 minutes de travail, dans le navigateur) : un clic pour revenir à l'une d'elles (une copie de secours de l'état actuel est faite avant). Si une sauvegarde du navigateur est abîmée, le site démarre quand même et garde une copie de secours : bouton **Rétablir la copie de secours** (visible seulement s'il y en a une). Un import garde aussi l'ancienne version en secours.

Le mode « téléphone comme tablette » ne marche que sur le site en ligne (https), pas depuis un fichier ouvert sur le disque.

## Mettre en ligne en protégeant le code

`LICENSE.txt` (code libre GNU GPL v3+, nom et identité visuelle réservés au Studio Routine) et une mention de droits d'auteur sont dans chaque fichier et dans la page. Pour mettre en ligne une version brouillée et compressée (le code n'est plus lisible, le site fait pareil) :

1. Une seule fois : `npm install --no-save terser`
2. `sh _projet/tools/publier.sh` crée le dossier `dist/`.
   Raccourci : `sh _projet/tools/mettre-en-ligne.sh` fait tout (préparation + envoi sur Netlify) en une commande.
3. Mets en ligne **`dist/`** (pas le dossier de travail). Tu gardes le dossier de travail lisible chez toi.

Important : rien ne peut empêcher qu'un site soit copié, car le navigateur reçoit tout. Le brouillage décourage la copie rapide et la mention de droits te permet de prouver que c'est à toi. Ne publie jamais `_projet/` (outils, tests, notes) : `publier.sh` n'en copie que la licence.

## Fabriquer la police

1. Dans le site, section **Police** : donnez un nom, réglez les espacements, cochez les graisses, cliquez **Exporter**, puis **Télécharger les polices (.zip)**. Le navigateur fabrique un `.otf` et un `.ttf` par graisse (comptez une vingtaine de secondes pour 5 graisses). Double-cliquez un `.otf` pour l'installer.
2. Usage avancé (facultatif) : télécharger le projet `.json`, puis `pip install -r _projet/tools/requirements.txt` et `python _projet/tools/build_font.py ma-police-projet.json`. Pour inscrire ton nom et une licence : `--auteur "Ton Nom" --licence "SIL Open Font License 1.1" --licence-url "https://openfontlicense.org"`. Le dossier `polices/` contient alors les fichiers et un `.zip`.

Ce que le script gère : le nom de la police (chaque graisse s'ajoute au nom), les graisses (une épaisseur de trait chacune), l'approche générale et l'espace entre les mots, l'alternance automatique des variantes, les lettres accentuées composées à partir de vos accents, et les minuscules non dessinées qui reprennent les capitales.

## Modifier

- **Couleurs, ombres** : variables en haut de `css/style.css`.
- **Textes** : `js/i18n.js`.
- **Ajouter un caractère à dessiner** : ajoutez-le dans `GROUPS` (`js/app.js`) et dans `NAMES` / `NATIVE` (`_projet/tools/build_font.py`).
- **Graisses** : tableau `WEIGHTS` dans `js/app.js` (la graisse « Normale » suit le curseur « Épaisseur finale », les autres en dérivent par un coefficient).

## État des tests

Des tests automatiques sont rangés dans `tests/` (`sh _projet/tests/lancer.sh`). Testé automatiquement avec des pages simulées : démarrage, dessin, annulation, filtres, recherche, aperçu, aide, export, langues, sons (activation), enregistrement, jumelage du téléphone, partage des options. Le script de police a été testé sur trois graisses (rendu vérifié).

Pas encore vérifié dans un vrai navigateur ni sur un vrai téléphone : l'aspect visuel exact, les sons, la fluidité du trait, le jumelage entre deux appareils. À regarder en premier.

## Limites connues

- Le navigateur ne fabrique pas encore les fichiers de police : il exporte le projet, le script Python s'en charge.
- Le jumelage téléphone passe par le service gratuit de PeerJS tant que `js/config.js` est vide ; avec ton serveur Cloudflare (dossier `_projet/_archives/worker/`), il passe par chez toi (seul le jumelage y passe, pas les dessins). S'il disparaît, le reste du site continue de fonctionner.
- Le téléphone sert uniquement de tablette pour dessiner sur l'ordinateur. Son identifiant de jumelage est aléatoire (cryptographique) et les messages reçus sont vérifiés ; un seul téléphone à la fois (le dernier connecté remplace l'ancien).
- Les textes de la page du téléphone sont encore écrits en français seulement.
- Polices du site : PX Garamond (© Tristan Dannenberg, d'après EB Garamond) et EB Garamond (© Georg Duffner), toutes deux SIL OFL, dans `fonts/` avec leurs licences.
- Le script de police utilise `potracer` (GPL) : tout le code de FondFont est donc publié sous GNU GPL v3+ (fichier COPYING). Les polices fabriquées sont tes dessins.
