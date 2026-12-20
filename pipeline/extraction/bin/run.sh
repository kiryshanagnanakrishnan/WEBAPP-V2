#!/bin/bash
# EXTRACTION : sources ouvertes -> fichiers bruts (donnees/brutes). Uniquement du curl, un script par source.
source "$(dirname "$0")/../../bin/commun.sh"
for source in communes loyers salaires recrutements formations progressions frais etablissements; do
  bash "$PIPELINE/extraction/bin/$source.sh"
done
