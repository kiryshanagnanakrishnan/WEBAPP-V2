#!/bin/bash
# Progression des salaires dans le temps : indice des prix (INSEE) et enquête Génération 2017 (Céreq).
source "$(dirname "$0")/../../bin/commun.sh"
source "$PIPELINE/extraction/conf/sources.conf"

bash "$PIPELINE/extraction/bin/telecharger.sh" prix.xml "$PRIX" --get --data-urlencode "startPeriod=2019-01"
# Le Céreq ne publie ces revenus que dans une page interactive : ils sont relevés à la main dans conf/.
cp "$PIPELINE/extraction/conf/cereq-generation-2017.csv" "$BRUTES/cereq-generation-2017.csv"
