#!/bin/bash
# Référentiel des établissements, public ou privé (ministère de l'Enseignement supérieur).
source "$(dirname "$0")/../../bin/commun.sh"
source "$PIPELINE/extraction/conf/sources.conf"
telecharger() { bash "$PIPELINE/extraction/bin/telecharger.sh" "$@"; }

telecharger etablissements.json "$MESR/fr-esr-principaux-etablissements-enseignement-superieur/exports/json?select=etablissement_id_paysage,uai,secteur_d_etablissement"
