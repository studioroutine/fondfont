# Audit avant bêta — 1er novembre 2026

## Ce qui a été vérifié (tout est bon)
- 6 tests automatiques (copie miroir, historique, import/export du projet, export des polices, messages du téléphone, page téléphone) : 0 échec, 0 erreur JavaScript.
- Accessibilité (axe, règles WCAG A/AA) sur la page, l'aide, l'aperçu et l'export : 0 problème après correction des onglets de variantes.
- Fabrication des polices : 11 cas limites (3 lettres seulement, 1 variante, nom avec accents ou émoji, nom vide, aucun glyphe, point minuscule, graisses extrêmes, lissage 0 et 12, variante vide) : aucun plantage. Les 42 fichiers produits sont acceptés par le validateur OTS (celui de Chrome) et lus par fontTools.
- Résultat identique au script Python sur des lettres dessinées de façon réaliste (largeurs à 2 unités près).
- Parcours complet sur la version publiée (dist, code compressé) : import d'un projet → Exporter → .zip valide avec 3 graisses × .otf/.ttf.
- Pas de défilement du cadre central de 1280×720 à 1920×1080 (y compris 1430×675).
- Clavier : Échap ferme les fenêtres et rend le focus.
- Sécurité : tout texte affiché dans des fenêtres est échappé, aucun eval, aucun traceur.

## Corrigé pendant l'audit
- Onglets de variantes mal déclarés pour les lecteurs d'écran.
- Export : message clair si rien n'est dessiné, avertissement si des lettres A–Z manquent, message simple quand des variantes ont été ajustées.
- Licences MIT de PeerJS et qrcode ajoutées dans js/vendor/.
- Nouveau test automatique « export-polices ».

## À savoir / à surveiller pendant la bêta
1. Safari et Firefox n'ont pas pu être testés ici (seulement Chromium). À tester en priorité : le téléchargement du .zip (Safari bloque parfois un téléchargement lancé après un long calcul), les sons, le jumelage du téléphone.
2. Version téléphone : pas encore restylée ni sonorisée, boutons épaisseur/brut masqués mais présents, ancienne police APL supprimée (un repli s'affiche), mention « x variantes dessinées » et bouton « ? » à faire (voir A-FAIRE.md). Jumelage réel sur un vrai téléphone non vérifié ; il passe par le service public PeerJS (même Wi‑Fi conseillé, la 4G n'est pas garantie).
3. Le site n'est pas conçu pour un petit écran (défilement horizontal à 390 px). Prévoir un message « ouvrez sur ordinateur ».
4. Clavier : les 86 tuiles de la casse sont toutes accessibles par Tab (long à parcourir) ; à remplacer par une navigation aux flèches.
5. Fabrication : environ 25 s pour 5 graisses sur un ordinateur récent, l'interface reste un peu moins réactive pendant ce temps, pas de bouton Annuler. Plus lent sur un vieil appareil.
6. Polices produites : majuscules seulement (les minuscules tapées affichent les majuscules), pas de crénage, pas d'optimisation d'affichage (hinting), aucun nom d'auteur ni licence inscrits dans le fichier. Une lettre non dessinée est absente de la police.
7. Les utilisateurs retrouvent leur police sous le NOM DE LA FAMILLE (ex. « Mahhh »), pas sous le nom du fichier : à écrire dans la fenêtre d'export.
8. _headers : pas de politique CSP ni HSTS (à ajouter une fois le jumelage stabilisé).
9. Données : tout reste dans le navigateur (copie de sécurité + historique). Vider les données du site efface les dessins : conseiller « Enregistrer » régulièrement.
