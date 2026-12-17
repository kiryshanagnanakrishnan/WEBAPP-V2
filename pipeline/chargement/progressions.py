"""Progression des salaires : indice mensuel des prix (INSEE) et revenus à 3 et 6 ans (Céreq)."""
import csv
import re

from outils import BRUTES, NETTOYEES, base, noter, remplacer


def prix(texte: str) -> list[tuple[str, float]]:
    return [(mois, float(v)) for mois, v in re.findall(r'TIME_PERIOD="(\d{4}-\d{2})" OBS_VALUE="([\d.]+)"', texte)]


def revenus(texte: str) -> list[tuple]:
    lignes = csv.DictReader((l for l in texte.splitlines() if not l.startswith("#")), delimiter=";")
    return [(l["diplome"], l["mois_3ans"], float(l["revenu_3ans"]), l["mois_6ans"], float(l["revenu_6ans"])) for l in lignes]


def main() -> None:
    f_prix, f_cereq = BRUTES / "prix.xml", BRUTES / "cereq-generation-2017.csv"
    indices, cereq = prix(f_prix.read_text("utf8")), revenus(f_cereq.read_text("utf8"))
    with base(NETTOYEES) as cx:
        remplacer(cx, "prix", "mois TEXT PRIMARY KEY, indice REAL", indices)
        remplacer(cx, "cereq", "diplome TEXT PRIMARY KEY, mois_3ans TEXT, revenu_3ans REAL, mois_6ans TEXT, revenu_6ans REAL", cereq)
        noter(cx, "prix", f_prix, len(indices))
        noter(cx, "cereq", f_cereq, len(cereq))


if __name__ == "__main__":
    main()
