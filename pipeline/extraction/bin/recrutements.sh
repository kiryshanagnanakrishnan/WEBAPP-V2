#!/bin/bash
# Enquête Besoins en main-d'œuvre (France Travail).
source "$(dirname "$0")/../../bin/commun.sh"
source "$PIPELINE/extraction/conf/sources.conf"
telecharger() { bash "$PIPELINE/extraction/bin/telecharger.sh" "$@"; }

telecharger bmo.xlsx "$BMO"
