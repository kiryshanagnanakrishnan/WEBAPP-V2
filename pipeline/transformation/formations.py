"""Rattache chaque formation InserSup aux métiers qu'elle prépare, avec son statut public ou privé.
Salaire et emploi viennent de la même promotion. Le taux d'emploi de la dernière promotion est gardé à part : on ne mélange pas les années."""
import re
from collections import defaultdict

from outils import TRANSFORMEES, base, remplacer
from transformation.catalogue import METIERS, SECTEURS_MANUELS
from transformation.intitules import est_grande_ecole, intitule_lisible, specialite_ingenieur

INGENIEUR = "Diplôme d'ingénieurs"
MANUELS = {nom: secteur for secteur in ("public", "prive") for nom in SECTEURS_MANUELS[secteur]}


def correspond(metier: dict, type_diplome: str, libelle: str) -> bool:
    if libelle in metier["libelles"]:
        return True
    if type_diplome == INGENIEUR:
        return specialite_ingenieur(libelle) in metier.get("specialites", [])
    return metier.get("privees") == "commerce" and est_grande_ecole(libelle)


def secteur(f, referentiel: dict[str, str]) -> str:
    for cle in (f["id_paysage"], f["id_paysage_actuel"], f["etablissement"]):
        if cle in referentiel:
            return referentiel[cle]
    if re.match(r"École (nationale|normale) supérieure", f["nom"], re.IGNORECASE):
        return "public"
    return MANUELS.get(f["nom"], "inconnu")


def annees(f) -> list[int]:
    return [int(p) for p in f["promos"].split("-")]


def meilleure(lignes: list, rang) -> dict | None:
    """À rang égal (doublons d'InserSup), on garde la ligne qui porte sur le plus de sortants."""
    return max(lignes, key=lambda f: (*rang(f), f["sortants"] or 0), default=None)


def assembler(lignes: list, reference: int, derniere: int) -> list[tuple]:
    """Réunit les promotions d'une même formation : [(salaire, emploi de la même promotion, emploi le plus récent)], chacun pouvant manquer.
    Sous 20 sortants, InserSup cumule deux promotions (2021-2022) : on préfère une promotion seule."""
    groupes: dict[tuple, list] = defaultdict(list)
    for f in lignes:
        groupes[f["regime"], f["etablissement"], f["diplome"], f["type_diplome"]].append(f)
    paires = []
    for g in groupes.values():
        seule = lambda f: (-len(annees(f)), max(annees(f)))
        salaire = meilleure([f for f in g if f["salaire_median"] is not None and reference in annees(f)], seule)
        emploi, recent = (meilleure([f for f in g if f["taux_emploi"] is not None and promo in annees(f)], seule) for promo in (reference, derniere))
        if salaire or emploi or recent:
            paires.append((salaire, emploi, recent))
    return paires


def main() -> None:
    with base(TRANSFORMEES, nettoyees=True) as cx:
        referentiel = dict(cx.execute("SELECT identifiant, secteur FROM net.etablissements").fetchall())
        reference, derniere = cx.execute("SELECT salaires, emploi FROM promotions").fetchone()
        # Sans taux d'emploi ni salaire, une formation n'apporte rien au classement.
        publiees = [dict(f) for f in cx.execute("SELECT * FROM net.insersup WHERE taux_emploi IS NOT NULL OR salaire_median IS NOT NULL")]
        candidates = [(s or e or d, s or {}, e or {}, d or {}) for s, e, d in assembler(publiees, reference, derniere)]
        lignes = [
            (m["id"], f["regime"], f"{f['etablissement']}-{f['diplome']}-{f['type_diplome']}", f["nom"], intitule_lisible(f["libelle"]),
             f["type_diplome"], f["etablissement"], f["region"], secteur(f, referentiel), e.get("taux_emploi"), s.get("salaire_q1"), s.get("salaire_median"), s.get("salaire_q3"), s.get("sortants", e.get("sortants")),
             s.get("promos"), e.get("promos"), d.get("taux_emploi"), d.get("promos"), d.get("sortants"))
            for m in METIERS for f, s, e, d in candidates if correspond(m, f["type_diplome"], f["libelle"])
        ]
        remplacer(cx, "formations", "metier TEXT, regime TEXT, id TEXT, etablissement TEXT, diplome TEXT, type_diplome TEXT, code TEXT, region TEXT, secteur TEXT, taux_emploi REAL, salaire_q1 REAL, salaire_median REAL, salaire_q3 REAL, sortants INTEGER, promos_salaire TEXT, promos_emploi TEXT, taux_recent REAL, promos_recent TEXT, sortants_recent INTEGER, PRIMARY KEY (metier, regime, id)", lignes)
    print(f"  formations          {len(lignes):>6} métier x formation")


if __name__ == "__main__":
    main()
