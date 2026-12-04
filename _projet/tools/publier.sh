#!/bin/sh
# Prépare le dossier « dist/ » à mettre en ligne : code brouillé et compressé, mêmes fonctionnalités.
# Ton dossier de travail (lisible) ne change pas. Une seule fois : npm install --no-save terser
cd "$(dirname "$0")/../.." || exit 1
rm -rf dist && mkdir dist dist/js dist/css || exit 1
cp index.html 404.html robots.txt favicon-32.png apple-touch-icon.png _projet/LICENSE.txt _projet/COPYING dist/ && cp _projet/_headers dist/_headers && cp -r fonts dist/fonts && cp -r js/vendor dist/js/vendor && cp js/config.js dist/js/config.js
for f in app i18n phone sound pair fontbuild tex; do
  npx terser "js/$f.js" --compress --mangle --comments '/©/' -o "dist/js/$f.js" || exit 1
done
# CSS : suppression des espaces et commentaires (sauf la mention de droits)
python3 - <<'PY'
import re
for n in ('style',):
    s=open('css/%s.css'%n).read()
    head=s[:s.index('*/')+2]
    b=re.sub(r'/\*.*?\*/','',s[len(head):],flags=re.S)
    b=re.sub(r'\s+',' ',b); b=re.sub(r'\s*([{};,])\s*',r'\1',b)
    open('dist/css/%s.css'%n,'w').write(head+'\n'+b)
PY
# Version hors ligne : le site complet dans un .zip à télécharger (lien dans le pied de page)
H=$(mktemp -d)/fondfont-hors-ligne && mkdir -p "$H" || exit 1
cp -R dist/. "$H"/ && rm -f "$H/404.html" "$H/robots.txt" "$H/_headers"
sed "s|^window.FONDFONT_PAD_BASE = '';|window.FONDFONT_PAD_BASE = 'https://fondfont.studioroutinestudio.com/';|" js/config.js > "$H/js/config.js"
cp _projet/tools/LISEZ-MOI-hors-ligne.txt "$H/LISEZ-MOI.txt"
(cd "$(dirname "$H")" && zip -qr "$OLDPWD/dist/fondfont-hors-ligne.zip" fondfont-hors-ligne) || exit 1
echo "dist/ est prêt : mets en ligne CE dossier (et pas le dossier de travail)."
