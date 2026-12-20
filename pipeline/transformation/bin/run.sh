#!/bin/bash
# TRANSFORMATION : nettoyees.db -> transformees.db. Un programme par indicateur.
# L'ordre compte : les promotions retenues servent aux formations et aux métiers, les frais et les salaires de parcours lisent les formations, les métiers lisent la tension.
source "$(dirname "$0")/../../bin/commun.sh"
for indicateur in loyers departements tension promotions formations classement progressions specialites frais regions salaires_parcours metiers; do
  lancer_python "transformation.$indicateur"
done
