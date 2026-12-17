#!/bin/bash
# Met les données à jour, puis ouvre le site sur http://localhost:3000
#   bash bin/run-local.sh            données puis site
#   bash bin/run-local.sh --site     site seul, avec les données déjà exposées
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "${1:-}" != "--site" ]; then
  bash pipeline/bin/run.sh || echo "Mise à jour impossible : le site démarre avec les données précédentes." >&2
fi
exec npm run dev
