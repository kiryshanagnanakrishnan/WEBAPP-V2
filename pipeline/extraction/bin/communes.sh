#!/bin/bash
# Communes et départements (geo.api.gouv.fr).
source "$(dirname "$0")/../../bin/commun.sh"
source "$PIPELINE/extraction/conf/sources.conf"
telecharger() { bash "$PIPELINE/extraction/bin/telecharger.sh" "$@"; }

telecharger communes.json "$GEO/communes?fields=nom,code,codeDepartement,population,centre,codesPostaux&format=json"
telecharger departements.json "$GEO/departements?fields=nom,code,region"
