#!/bin/bash
# Automatisation : un passage complet chaque lundi à 6 h.
#   bash pipeline/bin/planifier.sh               affiche la ligne cron, ne change rien
#   bash pipeline/bin/planifier.sh --installer   l'ajoute à votre crontab
#   bash pipeline/bin/planifier.sh --retirer     l'enlève
source "$(dirname "$0")/commun.sh"
MARQUE="# bascule-pipeline"
LIGNE="0 6 * * 1 /bin/bash \"$PIPELINE/bin/run.sh\" --forcer >/dev/null 2>&1 $MARQUE"
autres() { crontab -l 2>/dev/null | grep -vF "$MARQUE" || true; }
case "${1:-}" in
  "") echo "$LIGNE" ;;
  --installer) { autres; echo "$LIGNE"; } | crontab -; echo "Passage planifié chaque lundi à 6 h." ;;
  --retirer) autres | crontab -; echo "Planification retirée." ;;
  *) echo "Option inconnue : $1" >&2; exit 2 ;;
esac
