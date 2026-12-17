"""Frais de scolarité publiés par l'Onisep, gardés tels quels : le texte est lu par la transformation."""
import csv
import io
import re

from outils import BRUTES, NETTOYEES, base, noter, remplacer


def lire(texte: str) -> list[tuple]:
    lignes = csv.DictReader(io.StringIO(texte.removeprefix("\ufeff")), delimiter=";")
    return [
        (l["ENS code UAI"], l["Lieu d'enseignement (ENS) libellé"].strip(), l["ENS statut"], l["FOR type"], l["Formation (FOR) libellé"].strip(),
         int(d[1]), " ".join(l["AF coût scolarité"].replace("\u200e", "").split()))
        for l in lignes if l["AF coût scolarité"].strip() and (d := re.match(r"(\d+) ans?", l["AF durée cycle standard"]))
    ]


def main() -> None:
    fichier = BRUTES / "onisep.csv"
    lignes = lire(fichier.read_text("utf8"))
    with base(NETTOYEES) as cx:
        remplacer(cx, "onisep", "uai TEXT, etablissement TEXT, statut TEXT, type TEXT, formation TEXT, duree INTEGER, cout TEXT", lignes)
        noter(cx, "onisep", fichier, len(lignes))


if __name__ == "__main__":
    main()
