#!/bin/bash
# Enchaîne les quatre modules. Aucun calcul ici : chaque module sait faire une seule chose.
#   bash pipeline/bin/run.sh                        tout, en réutilisant les fichiers récents
#   bash pipeline/bin/run.sh --forcer               retélécharge toutes les sources
#   bash pipeline/bin/run.sh --depuis chargement    reprend à une étape
source "$(dirname "$0")/commun.sh"

ETAPES=(extraction chargement transformation exposition)
depart=extraction
while [ $# -gt 0 ]; do
  case "$1" in
    --forcer) export FORCER=1; shift ;;
    --depuis) depart="${2:?Étape attendue : ${ETAPES[*]}}"; shift 2 ;;
    *) echo "Option inconnue : $1" >&2; exit 2 ;;
  esac
done
case " ${ETAPES[*]} " in *" $depart "*) ;; *) echo "Étape inconnue : $depart (choix : ${ETAPES[*]})" >&2; exit 2 ;; esac

# Un seul passage à la fois : deux écritures simultanées abîmeraient les bases.
VERROU="$PIPELINE/donnees/.verrou"
mkdir -p "$BRUTES" "$PIPELINE/journaux"
if ! mkdir "$VERROU" 2>/dev/null; then
  echo "Un passage est déjà en cours. S'il a été interrompu, supprimez $VERROU." >&2; exit 1
fi
trap 'rmdir "$VERROU"' EXIT

fichier="$PIPELINE/journaux/$(date '+%Y-%m-%d_%H%M%S').log"
enchainer() {
  local actif=0 etape debut
  for etape in "${ETAPES[@]}"; do
    [ "$etape" = "$depart" ] && actif=1
    [ "$actif" = 1 ] || continue
    debut=$SECONDS
    journal "début : $etape"
    bash "$PIPELINE/$etape/bin/run.sh" || { journal "ÉCHEC : $etape. Le site garde ses données précédentes."; return 1; }
    journal "fin : $etape ($((SECONDS - debut)) s)"
  done
}
enchainer 2>&1 | tee "$fichier"
