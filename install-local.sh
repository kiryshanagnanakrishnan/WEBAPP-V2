#!/bin/bash
# Installe tout ce qu'il faut sur un poste neuf : environnement Python, puis dépendances du site.
set -euo pipefail
cd "$(dirname "$0")"
for outil in curl python3 node npm; do
  command -v "$outil" >/dev/null || { echo "Il manque $outil. Installez-le puis relancez." >&2; exit 1; }
done
python3 -c 'import sys; sys.exit(sys.version_info < (3, 10))' || { echo "Python 3.10 ou plus récent est nécessaire." >&2; exit 1; }
mkdir -p pipeline/donnees/brutes pipeline/journaux
[ -d .venv ] || python3 -m venv .venv
.venv/bin/python -m pip install --quiet --requirement pipeline/requirements.txt
npm ci
echo "Prêt. Lancez : bash bin/run-local.sh"
