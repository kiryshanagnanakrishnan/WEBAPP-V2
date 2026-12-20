#!/bin/bash
# Carte des loyers par commune (ministère du Logement).
source "$(dirname "$0")/../../bin/commun.sh"
source "$PIPELINE/extraction/conf/sources.conf"
telecharger() { bash "$PIPELINE/extraction/bin/telecharger.sh" "$@"; }

telecharger loyers-t1t2.csv "$LOYERS_T1T2"
telecharger loyers-t3.csv "$LOYERS_T3"
