#!/bin/sh
# Prépare dist/ puis l'envoie sur Netlify en une seule commande (plus de glisser-déposer).
# Première fois : une fenêtre de navigateur s'ouvre pour te connecter à Netlify, puis il te demande
# de créer un site (réponds « Create & configure a new project », choisis ton équipe, un nom, ex. fondfont).
# Les fois suivantes : tout est automatique.
cd "$(dirname "$0")/../.." || exit 1
sh _projet/tools/publier.sh || exit 1
npx --yes netlify-cli deploy --prod --dir=dist
