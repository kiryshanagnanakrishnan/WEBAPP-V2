#!/bin/bash
# Insertion des diplômés (InserSup), par établissement et au niveau national. Toutes les promotions :
# la transformation choisit ensuite la bonne.
source "$(dirname "$0")/../../bin/commun.sh"
source "$PIPELINE/extraction/conf/sources.conf"
telecharger() { bash "$PIPELINE/extraction/bin/telecharger.sh" "$@"; }

COMMUN='source="insersup" and genre="ensemble" and nationalite="ensemble" and obtention_diplome="diplômé"'

telecharger insersup-etablissements.json "$MESR/fr-esr-insersup/exports/json" --get \
  --data-urlencode "where=$COMMUN and etablissement!=\"all\" and regime_inscription in (\"ensemble\",\"apprentissage\")" \
  --data-urlencode "select=uo_lib,etablissement,id_paysage,id_paysage_actuel,reg_nom,type_diplome_long,libelle_diplome,diplome,regime_inscription,promo,nb_sortants_18,tx_sortants_en_emploi_sal_fr_18,salaire_q1_18,salaire_q2_18,salaire_q3_18,salaire_q2_12,salaire_q2_24,salaire_q2_30"

telecharger insersup-national.json "$MESR/fr-esr-insersup/exports/json" --get \
  --data-urlencode "where=$COMMUN and etablissement=\"all\" and regime_inscription=\"ensemble\"" \
  --data-urlencode "select=type_diplome_long,libelle_diplome,promo,nb_sortants_18,tx_sortants_en_emploi_sal_fr_18,salaire_q1_18,salaire_q2_18,salaire_q3_18,salaire_q2_12,salaire_q2_24,salaire_q2_30"
