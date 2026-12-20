#!/bin/bash
# EXPOSITION : transformees.db -> fichiers JSON lus par le site (src/data).
# Les contrôles passent d'abord : au moindre échec, rien n'est publié.
source "$(dirname "$0")/../../bin/commun.sh"
lancer_python exposition.controler
lancer_python exposition.exporter
