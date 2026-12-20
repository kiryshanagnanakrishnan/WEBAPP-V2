#!/bin/bash
# Télécharge un fichier brut, sans y toucher.   telecharger.sh <nom> <url> [options curl...]
# Écrit d'abord à côté puis renomme : un téléchargement coupé ne remplace jamais un bon fichier.
source "$(dirname "$0")/../../bin/commun.sh"
source "$PIPELINE/extraction/conf/sources.conf"
MODULE=extraction
nom="$1"; url="$2"; shift 2
cible="$BRUTES/$nom"
mkdir -p "$(dirname "$cible")"

if [ -z "${FORCER:-}" ] && [ -s "$cible" ] && [ -n "$(find "$cible" -mtime -"$AGE_MAX_JOURS")" ]; then
  [ -n "${SILENCE:-}" ] || journal "$nom : copie récente, gardée"
  exit 0
fi
if curl --fail --silent --show-error --location --retry 3 --retry-delay 2 --max-time 180 \
     "$@" --output "$cible.tmp" "$url" && [ -s "$cible.tmp" ]; then
  mv "$cible.tmp" "$cible"
  [ -n "${SILENCE:-}" ] || journal "$nom : $(($(wc -c < "$cible") / 1024)) Ko"
else
  rm -f "$cible.tmp"
  [ -s "$cible" ] || { journal "$nom : échec, et aucune copie précédente" >&2; exit 1; }
  journal "$nom : échec, copie du $(date -r "$cible" '+%d/%m/%Y') gardée" >&2
fi
