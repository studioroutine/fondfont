#!/bin/sh
# Lance les tests automatiques de FondFont. Une seule fois : npm install playwright && npx playwright install chromium
cd "$(dirname "$0")/../.." || exit 1
python3 -m http.server 8765 >/dev/null 2>&1 & S=$!
sleep 1; R=0
for t in miroir historique stockage-import export-polices telephone-messages telephone-page; do echo "== $t"; node _projet/tests/$t.js || R=1; done
kill $S; exit $R
