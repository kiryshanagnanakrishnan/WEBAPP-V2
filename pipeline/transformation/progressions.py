"""Progression du salaire après le diplôme, hors inflation.

1re hausse  : mesurée par InserSup, salaires à 24 et 30 mois comparés à ceux de 12 et 18 mois. Toutes formations réunies.
Avance      : ce qu'une école ajoute (ou retire) par rapport aux écoles du même type, sur toutes ses promotions publiées.
Ensuite     : rythme annuel commun, tiré du Céreq (mêmes jeunes, 3 puis 6 ans après leurs études).

L'avance brute contient du hasard. Elle est multipliée par sortants / (sortants + K). K est choisi par famille de
diplômes : c'est celui qui prévoit le mieux la hausse d'une promotion à partir des autres. Si aucun K ne fait mieux
que « la même hausse pour tous », la famille n'a pas d'avance. Le type de diplôme lui-même ne donne aucune avance :
les écarts entre types ne se répètent pas d'une promotion à l'autre, et le Céreq les trouve presque égaux.
Aucune source publique ne suit les salaires par école au-delà de 30 mois : l'avance est donc gardée, jamais prolongée.
"""
from collections import defaultdict
from math import exp, log
from statistics import median

from outils import TRANSFORMEES, arrondi, base, remplacer

K_POSSIBLES = (200, 400, 800, 1600, 3200, 6400, 12800)
GAIN_MINIMUM = 0.01  # part des écarts prévue en plus, sous laquelle on ne retient rien
SORTANTS_MINIMUM = 20


def famille(type_diplome: str) -> str | None:
    if type_diplome == "Diplôme d'ingénieurs" or type_diplome.startswith("Diplôme visé niveau bac + 5"):
        return "grande école"
    return {"Master LMD": "master", "Licence professionnelle": "licence", "Licence générale": "licence"}.get(type_diplome)


def hausse(l) -> float:
    """En logarithme. Quatre relevés au lieu de deux : un salaire à 18 mois bas par hasard ne fabrique plus une fausse hausse."""
    return log((l["salaire_median_24"] + l["salaire_median_30"]) / (l["salaire_median_12"] + l["salaire_median"]))


def moyenne(paires: list[tuple[float, float]]) -> float:
    return sum(v * n for v, n in paires) / sum(n for _, n in paires)


def temperer(ecarts: list[tuple[float, float]], k: float) -> float:
    """Moyenne pondérée par les sortants, ramenée vers zéro quand ils sont peu nombreux."""
    sortants = sum(n for _, n in ecarts)
    return moyenne(ecarts) * sortants / (sortants + k) if sortants else 0.0


def choisir_k(ecoles: list[dict[int, tuple[float, float]]]) -> tuple[float | None, float]:
    """Cache chaque promotion à son tour et la prévoit avec les autres : (meilleur K, gain sur « aucune avance »)."""
    essais = [([v for q, v in e.items() if q != p], *e[p]) for e in ecoles if len(e) > 1 for p in e]
    reference = sum(n * y * y for _, y, n in essais)
    if not reference:
        return None, 0.0
    gains = {k: 1 - sum(n * (y - temperer(autres, k)) ** 2 for autres, y, n in essais) / reference for k in K_POSSIBLES}
    k = max(gains, key=gains.get)
    return (k, gains[k]) if gains[k] >= GAIN_MINIMUM else (None, gains[k])


def inflation(prix: dict[str, float], promo: int) -> float | None:
    """Prix entre 12-18 mois et 24-30 mois après le diplôme, None si l'indice n'est pas encore publié."""
    avant, apres = ([prix.get(f"{promo + a}-07"), prix.get(f"{promo + a + 1}-01")] for a in (1, 2))
    return sum(apres) / sum(avant) if all(avant) and all(apres) else None


def rythme(revenus: list, prix: dict[str, float]) -> float:
    """Hausse annuelle hors inflation entre 3 et 6 ans, médiane des diplômes."""
    return median((r["revenu_6ans"] / r["revenu_3ans"] * prix[r["mois_3ans"]] / prix[r["mois_6ans"]]) ** (1 / 3) - 1 for r in revenus)


def main() -> None:
    complets = "libelle LIKE 'Tout%' AND sortants >= ? AND salaire_median_12 > 0 AND salaire_median > 0 AND salaire_median_24 > 0 AND salaire_median_30 > 0"
    with base(TRANSFORMEES, nettoyees=True) as cx:
        prix = dict(cx.execute("SELECT mois, indice FROM net.prix").fetchall())
        national: dict[int, dict] = defaultdict(dict)
        for l in cx.execute(f"SELECT * FROM net.insersup_national WHERE {complets}", (SORTANTS_MINIMUM,)):
            if famille(l["type_diplome"]):
                national[int(l["promo"])][l["type_diplome"]] = (hausse(l), l["sortants"])
        commune = {p: moyenne(list(v.values())) for p, v in national.items()}

        ecoles: dict[tuple, dict] = defaultdict(dict)
        for l in cx.execute(f"SELECT * FROM net.insersup WHERE regime = 'ensemble' AND promos NOT LIKE '%-%' AND {complets} ORDER BY sortants", (SORTANTS_MINIMUM,)):
            promo, type_diplome = int(l["promos"]), l["type_diplome"]
            if type_diplome in national[promo]:
                ecoles[l["etablissement"], type_diplome][promo] = (hausse(l) - national[promo][type_diplome][0], l["sortants"])

        avances = []
        for nom in ("grande école", "master", "licence"):
            membres = {c: e for c, e in ecoles.items() if famille(c[1]) == nom}
            k, gain = choisir_k(list(membres.values()))
            print(f"  progressions        {nom} : {len(membres)} mesures, " + (f"K = {k}, {gain:.0%} des écarts prévus" if k else "aucune avance ne se répète"))
            for (etablissement, type_diplome), e in membres.items():
                brute, retenue = moyenne(list(e.values())), temperer(list(e.values()), k) if k else 0.0
                avances.append((etablissement, type_diplome, arrondi(exp(retenue) - 1, 4), arrondi(exp(brute) - 1, 4), int(sum(n for _, n in e.values())), "-".join(map(str, sorted(e)))))

        reelles = [(exp(commune[p]) / i - 1, sum(n for _, n in national[p].values())) for p in commune if (i := inflation(prix, p))]
        premiere, ensuite = moyenne(reelles), rythme(cx.execute("SELECT * FROM net.cereq").fetchall(), prix)
        remplacer(cx, "avances", "etablissement TEXT, type_diplome TEXT, avance REAL, brute REAL, sortants INTEGER, promos TEXT, PRIMARY KEY (etablissement, type_diplome)", avances)
        remplacer(cx, "progression", "premiere REAL, ensuite REAL, promos TEXT", [(arrondi(premiere, 4), arrondi(ensuite, 4), "-".join(map(str, sorted(commune))))])
    print(f"  progressions        +{premiere:.1%} la première année puis +{ensuite:.1%} par an, hors inflation")


if __name__ == "__main__":
    main()
