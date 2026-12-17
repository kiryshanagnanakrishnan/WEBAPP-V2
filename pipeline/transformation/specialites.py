"""Effet de la spécialité sur le salaire, en gestion.

InserSup donne un seul salaire pour tout un programme grande école, alors qu'un master porte sur une spécialité.
Les comparer tels quels oppose un marketeur à un financier. On mesure donc, dans chaque université qui publie au moins
trois masters de gestion, le salaire d'une spécialité rapporté à la moyenne de ces masters. Comparer à l'intérieur d'une
même université évite de confondre la spécialité avec le niveau de l'établissement. On retient la médiane.
Vérifié sur les écoles qui publient la finance à part : Dauphine 1,14 et l'ESSEC 1,12, pour 1,10 mesuré ici.
"""
from collections import defaultdict
from statistics import median

from outils import TRANSFORMEES, arrondi, base, remplacer

SPECIALITES = {
    "Finance": "FINANCE",
    "Comptabilité et audit": "COMPTABILITE-CONTROLE-AUDIT",
    "Contrôle de gestion": "CONTROLE DE GESTION ET AUDIT ORGANISATIONNEL",
    "Marketing": "MARKETING, VENTE",
}
GESTION = {
    *SPECIALITES.values(), "GESTION DES RESSOURCES HUMAINES", "MANAGEMENT ET COMMERCE INTERNATIONAL", "MANAGEMENT",
    "GESTION DE PRODUCTION, LOGISTIQUE, ACHATS", "MONNAIE, BANQUE, FINANCE, ASSURANCE", "MANAGEMENT STRATEGIQUE",
    "MANAGEMENT ET ADMINISTRATION DES ENTREPRISES", "ENTREPRENEURIAT ET MANAGEMENT DE PROJETS", "MANAGEMENT DE L'INNOVATION",
    "GESTION DE PATRIMOINE", "MANAGEMENT SECTORIEL",
}
MASTERS_MINIMUM = 3


def effet(universites: list[dict[str, tuple[float, float]]], specialite: str) -> tuple[float, int]:
    """universites : {intitulé: (salaire, sortants)} par université et par promotion. Renvoie (effet médian, nombre de mesures)."""
    rapports = []
    for masters in universites:
        if specialite in masters and len(masters) >= MASTERS_MINIMUM:
            moyenne = sum(s * n for s, n in masters.values()) / sum(n for _, n in masters.values())
            rapports.append(masters[specialite][0] / moyenne)
    return median(rapports), len(rapports)


def main() -> None:
    with base(TRANSFORMEES, nettoyees=True) as cx:
        universites: dict[tuple, dict] = defaultdict(dict)
        for l in cx.execute("SELECT * FROM net.insersup WHERE regime = 'ensemble' AND type_diplome = 'Master LMD' AND promos NOT LIKE '%-%' AND salaire_median > 0 AND sortants > 0 ORDER BY sortants"):
            if l["libelle"] in GESTION:
                universites[l["etablissement"], l["promos"]][l["libelle"]] = (l["salaire_median"], l["sortants"])
        lignes = [(nom, *effet(list(universites.values()), libelle)) for nom, libelle in SPECIALITES.items()]
        remplacer(cx, "specialites", "nom TEXT PRIMARY KEY, effet REAL, mesures INTEGER", [(nom, arrondi(e, 3), n) for nom, e, n in lignes])
    print("  specialites         " + ", ".join(f"{nom} {e - 1:+.1%} ({n})" for nom, e, n in lignes))


if __name__ == "__main__":
    main()
