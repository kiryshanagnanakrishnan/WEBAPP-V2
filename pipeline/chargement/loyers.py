"""Loyers d'annonce au m², charges comprises. Fichiers en windows-1252, virgule décimale."""
import csv
from pathlib import Path

from outils import BRUTES, NETTOYEES, base, noter, remplacer

FICHIERS = {"t1t2": "loyers-t1t2.csv", "t3": "loyers-t3.csv"}


def lire(fichier: Path, logement: str) -> list[tuple]:
    with fichier.open(encoding="cp1252", newline="") as f:
        return [
            (logement, l["INSEE_C"], l["DEP"], float(l["loypredm2"].replace(",", ".")), int(l["nbobs_com"]))
            for l in csv.DictReader(f, delimiter=";")
        ]


def main() -> None:
    with base(NETTOYEES) as cx:
        tout = []
        for logement, nom in FICHIERS.items():
            lignes = lire(BRUTES / nom, logement)
            noter(cx, f"loyers {logement}", BRUTES / nom, len(lignes))
            tout += lignes
        remplacer(cx, "loyers", "logement TEXT, insee TEXT, departement TEXT, loyer_m2 REAL, annonces INTEGER, PRIMARY KEY (logement, insee)", tout)


if __name__ == "__main__":
    main()
