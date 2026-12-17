# Réglages partagés par les modules. À charger avec `source`, jamais à lancer seul.
set -euo pipefail

PIPELINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RACINE="$(cd "$PIPELINE/.." && pwd)"
export PIPELINE RACINE
export BRUTES="${BRUTES:-$PIPELINE/donnees/brutes}"
export NETTOYEES="${NETTOYEES:-$PIPELINE/donnees/nettoyees.db}"
export TRANSFORMEES="${TRANSFORMEES:-$PIPELINE/donnees/transformees.db}"
export SORTIE="${SORTIE:-$RACINE/src/data}"

PYTHON="$RACINE/.venv/bin/python"
[ -x "$PYTHON" ] || PYTHON=python3
export PYTHON

journal() { printf '%s  %-14s %s\n' "$(date '+%H:%M:%S')" "${MODULE:-pipeline}" "$*"; }
lancer_python() { (cd "$PIPELINE" && "$PYTHON" -m "$@"); }
