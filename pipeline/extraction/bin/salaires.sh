#!/bin/bash
# Salaires moyens par catégorie, France et départements (INSEE).
source "$(dirname "$0")/../../bin/commun.sh"
source "$PIPELINE/extraction/conf/sources.conf"
telecharger() { bash "$PIPELINE/extraction/bin/telecharger.sh" "$@"; }

export SILENCE=1
telecharger insee/FRANCE.csv "$INSEE/FRANCE/1/dossier_complet_bts.csv"
for dep in $DEPARTEMENTS; do
  telecharger "insee/$dep.csv" "$INSEE/DEP/$dep/dossier_complet_bts.csv"
done
MODULE=extraction journal "insee/ : $(find "$BRUTES/insee" -name '*.csv' | wc -l | tr -d ' ') fichiers"
