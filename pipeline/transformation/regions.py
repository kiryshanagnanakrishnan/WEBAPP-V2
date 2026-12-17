"""Niveau des salaires de sortie par région, mesuré dans InserSup.

Chaque salaire publié est rapporté à celui du même diplôme en France. La médiane de ces rapports dit combien une région paie
en plus ou en moins, à diplôme égal. Elle sert à mettre un parcours type sur la même base que la formation réelle d'en face.
Les grandes écoles sont écartées : leurs diplômés partent travailler partout en France.
"""
from collections import defaultdict
from statistics import median

from outils import TRANSFORMEES, arrondi, base, remplacer
from transformation.salaires_parcours import niveau

MESURES_MINIMUM = 10
TYPES = ("Master LMD", "Licence professionnelle", "Licence générale")


def main() -> None:
    with base(TRANSFORMEES, nettoyees=True) as cx:
        promo = str(cx.execute("SELECT salaires FROM promotions").fetchone()[0])
        rapports: dict[tuple, list] = defaultdict(list)
        for l in cx.execute(
            f"""SELECT i.region, i.type_diplome, i.salaire_median / n.salaire_median AS rapport
                FROM net.insersup i JOIN net.insersup_national n ON n.promo = i.promos AND n.type_diplome = i.type_diplome AND n.libelle = i.libelle
                WHERE i.regime = 'ensemble' AND i.promos = ? AND i.libelle NOT LIKE 'Tout%' AND i.salaire_median > 0 AND n.salaire_median > 0
                AND i.type_diplome IN ({','.join('?' * len(TYPES))})""", (promo, *TYPES)):
            rapports[l["region"], niveau(l["type_diplome"])].append(l["rapport"])
        lignes = [(region, n, arrondi(median(v), 3), len(v)) for (region, n), v in sorted(rapports.items()) if region and len(v) >= MESURES_MINIMUM]
        remplacer(cx, "regions", "region TEXT, niveau INTEGER, effet REAL, mesures INTEGER, PRIMARY KEY (region, niveau)", lignes)
    print(f"  regions             {len(lignes):>6} mesures, de {min(l[2] for l in lignes) - 1:+.1%} à {max(l[2] for l in lignes) - 1:+.1%}")


if __name__ == "__main__":
    main()
