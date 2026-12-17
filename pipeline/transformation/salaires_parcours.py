"""Salaire de sortie par type de parcours : médiane des formations InserSup du même niveau.
Sous 3 formations, pas de médiane : le site affiche alors une estimation."""
import re
from statistics import median

from outils import TRANSFORMEES, arrondi, base, remplacer
from transformation.catalogue import METIERS

MINIMUM = 3
# Le parcours type en alternance est un diplôme public : les écoles privées ont leur propre ligne.
PARCOURS = {"public": ("ensemble", "public"), "alternance": ("apprentissage", "public"), "prive": ("ensemble", "prive")}


def niveau(type_diplome: str | None) -> int:
    return 5 if re.search(r"Master|ingénieurs|bac \+ 5", type_diplome or "") else 3


def main() -> None:
    lignes = []
    with base(TRANSFORMEES) as cx:
        for m in METIERS:
            vise = niveau((m.get("reference") or [None])[0])
            for parcours, (regime, secteur) in PARCOURS.items():
                salaires = [f["salaire_median"] for f in cx.execute(
                    "SELECT type_diplome, salaire_median FROM formations WHERE metier = ? AND regime = ? AND secteur = ? AND salaire_median IS NOT NULL",
                    (m["id"], regime, secteur)) if niveau(f["type_diplome"]) == vise]
                if len(salaires) >= MINIMUM:
                    lignes.append((m["id"], parcours, int(arrondi(median(salaires) / 10) * 10), len(salaires)))
        remplacer(cx, "salaires_parcours", "metier TEXT, parcours TEXT, salaire INTEGER, formations INTEGER, PRIMARY KEY (metier, parcours)", lignes)
    print(f"  salaires_parcours   {len(lignes):>6} médianes")


if __name__ == "__main__":
    main()
