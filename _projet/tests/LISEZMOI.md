# Tests automatiques

Ils ouvrent le site dans un navigateur invisible et vérifient :
- `miroir` : copie de sécurité IndexedDB qui rend les dessins si le navigateur vide sa sauvegarde ;
- `historique` : versions automatiques et retour à une version précédente ;
- `stockage-import` : sauvegarde abîmée, copie de secours, import d'un projet .json, fichiers invalides refusés ;
- `telephone-messages` : le site ignore les messages malformés envoyés par le téléphone ;
- `telephone-page` : la page téléphone en français et en anglais.

Une seule fois, dans le dossier du projet : `npm install playwright` puis `npx playwright install chromium`.
Ensuite : `sh _projet/tests/lancer.sh`. Chaque ligne « OK » est bonne ; « ECHEC » signale un problème.
Les tests ne touchent pas à tes vrais dessins (navigateur de test vierge).

## Tests du jumelage Cloudflare (facultatifs)

Ils demandent le serveur local : dans `worker/`, `npm install` puis `npx wrangler dev --local` (laisser ouvert), et le site servi sur le port 8765 (`sh _projet/tests/lancer.sh` le fait, ou `python3 -m http.server 8765` à la racine).
- `node tests/serveur-jumelage.js` : le serveur refuse les messages abusifs, limite les invités, relaie bien offre et réponse.
- `node tests/jumelage-cloudflare.js` : deux navigateurs, téléphone et ordinateur, jumelés pour de vrai ; changement de caractère, trait dessiné, coupure, ordinateur absent.
