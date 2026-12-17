#!/bin/bash
# Frais de scolarité : formations du supérieur décrites par l'Onisep.
source "$(dirname "$0")/../../bin/commun.sh"
source "$PIPELINE/extraction/conf/sources.conf"

bash "$PIPELINE/extraction/bin/telecharger.sh" onisep.csv "$ONISEP"
