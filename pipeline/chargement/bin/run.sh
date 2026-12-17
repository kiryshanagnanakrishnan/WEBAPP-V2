#!/bin/bash
# CHARGEMENT : fichiers bruts -> base nettoyees.db. Un programme Python par source, aucun indicateur calculé.
source "$(dirname "$0")/../../bin/commun.sh"
for source in communes loyers salaires recrutements formations progressions frais etablissements; do
  lancer_python "chargement.$source"
done
