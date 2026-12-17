"""Écrit les fichiers JSON que lit le site. Aucun calcul : une table devient un fichier."""
import hashlib
import json

from outils import NETTOYEES, SORTIE, TRANSFORMEES, base
from transformation.catalogue import METIERS


# Champs du catalogue qui servent au calcul, ou que la fiche publie sous un autre nom.
INTERNES = {"reference", "estimation", "bmo", "libelles", "specialites", "privees", "competences", "parcours"}


def propre(v):
    """34.0 devient 34, comme l'attend le site."""
    return int(v) if isinstance(v, float) and v.is_integer() else v


def annees(promos: str | None) -> list[str]:
    return promos.split("-") if promos else []


def ligne(r, sauf: tuple = ()) -> dict:
    return {c: propre(r[c]) for c in r.keys() if c not in sauf}


def ecrire(nom: str, contenu, lisible: bool = True) -> None:
    texte = json.dumps(contenu, ensure_ascii=False, indent=1) if lisible else json.dumps(contenu, ensure_ascii=False, separators=(",", ":"))
    provisoire = SORTIE / f".{nom}.tmp"
    provisoire.write_text(texte + "\n", "utf8")
    provisoire.replace(SORTIE / nom)
    print(f"  {nom:<24} {len(texte.encode()) // 1024:>5} Ko")


def main() -> None:
    with base(TRANSFORMEES) as cx:
        ecrire("loyers-communes.json", {r["insee"]: [propre(r["t1t2"]), propre(r["t3"])] for r in cx.execute("SELECT * FROM loyers_communes")}, False)
        ecrire("loyers.json", {
            "villes": [ligne(r, ("rang",)) for r in cx.execute("SELECT * FROM villes ORDER BY rang")],
            "departements": {r["code"]: ligne(r, ("code",)) for r in cx.execute("SELECT * FROM departements ORDER BY code")},
        })

        tension: dict = {m["id"]: {"france": None, "departements": {}} for m in METIERS}
        for r in cx.execute("SELECT * FROM tension ORDER BY metier, zone"):
            valeur = [r["projets"], r["difficiles_pct"]]
            if r["zone"] == "france":
                tension[r["metier"]]["france"] = valeur
            else:
                tension[r["metier"]]["departements"][r["zone"]] = valeur
        ecrire("tension.json", tension, False)

        salaires: dict = {m["id"]: {"public": None, "alternance": None, "prive": None} for m in METIERS}
        for r in cx.execute("SELECT * FROM salaires_parcours"):
            salaires[r["metier"]][r["parcours"]] = {"salaire": r["salaire"], "formations": r["formations"]}
        ecrire("salaires-parcours.json", salaires)

        promotions = ligne(cx.execute("SELECT * FROM promotions, reperes").fetchone())
        ecrire("progression.json", {**(p := ligne(cx.execute("SELECT * FROM progression").fetchone())), "promos": annees(p["promos"])})

        ecrire("specialites.json", {r["nom"]: r["effet"] for r in cx.execute("SELECT * FROM specialites")})

        regions: dict = {}
        for r in cx.execute("SELECT * FROM regions"):
            regions.setdefault(r["region"], {})[r["niveau"]] = r["effet"]
        ecrire("regions.json", regions)

        fiches = {r["id"]: r for r in cx.execute("SELECT * FROM metiers")}
        prix = {r["metier"]: r for r in cx.execute("SELECT * FROM frais_prives")}
        ecrire("metiers.json", [fiche(m, fiches[m["id"]], prix.get(m["id"])) for m in METIERS])

        formations: dict = {m["id"]: {"ensemble": [], "apprentissage": []} for m in METIERS}
        for r in cx.execute("SELECT f.*, c.salaire AS note_salaire, c.emploi AS note_emploi, c.recent AS note_recent, c.salaire_precedent, c.taux_precedent, c.taux_recent_precedent, a.avance, a.brute AS avance_brute, a.sortants AS avance_sortants, x.annees AS frais_annees, x.bas, x.haut, x.rentree, x.portee, x.source AS frais_source FROM formations f JOIN classement c USING (metier, regime, id) LEFT JOIN avances a ON a.type_diplome = f.type_diplome AND a.etablissement = f.code LEFT JOIN frais x USING (code, type_diplome, diplome) ORDER BY metier, regime, id"):
            formations[r["metier"]][r["regime"]].append({
                "id": r["id"], "etablissement": r["etablissement"], "diplome": r["diplome"], "typeDiplome": r["type_diplome"],
                "region": r["region"], "secteur": r["secteur"], "tauxEmploi": propre(r["taux_emploi"]), "salaireQ1": propre(r["salaire_q1"]),
                "salaireMedian": propre(r["salaire_median"]), "salaireQ3": propre(r["salaire_q3"]), "sortants": propre(r["sortants"]),
                "promosSalaire": annees(r["promos_salaire"]), "promosEmploi": annees(r["promos_emploi"]),
                "tauxRecent": propre(r["taux_recent"]), "promosRecent": annees(r["promos_recent"]), "sortantsRecent": propre(r["sortants_recent"]),
                "salairePrecedent": propre(r["salaire_precedent"]), "tauxPrecedent": propre(r["taux_precedent"]), "tauxRecentPrecedent": propre(r["taux_recent_precedent"]),
                "noteSalaire": propre(r["note_salaire"]), "noteEmploi": propre(r["note_emploi"]), "noteRecent": propre(r["note_recent"]),
                "avance": r["avance"], "avanceBrute": r["avance_brute"], "avanceSortants": r["avance_sortants"],
                **({"frais": frais(r)} if r["frais_annees"] else {}),
            })
        for regimes in formations.values():
            relier(regimes["ensemble"], regimes["apprentissage"])
    with base(NETTOYEES) as cx:
        extrait_le = cx.execute("SELECT extrait_le FROM journal WHERE source = 'insersup'").fetchone()[0]
    contenu = {"extraitLe": extrait_le, "metiers": formations}
    ecrire("formations.json", contenu, False)
    # Change dès que les formations changent : le navigateur sait alors que sa copie est périmée.
    version = hashlib.sha256(json.dumps(contenu, ensure_ascii=False).encode()).hexdigest()[:10]
    ecrire("promotions.json", {**promotions, "version": version})


def frais(r) -> dict:
    revenus = {"bornes": [propre(r["bas"]), propre(r["haut"])]} if r["bas"] is not None else {}
    return {"annees": [int(a) for a in r["frais_annees"].split("-")], **revenus, "rentree": r["rentree"], "portee": r["portee"], "source": r["frais_source"]}


def relier(tous: list, apprentis: list) -> None:
    """Chaque formation porte aussi le salaire publié pour l'autre régime : tous ses diplômés, ou ses seuls apprentis."""
    for lignes, autres in ((tous, apprentis), (apprentis, tous)):
        publies = {a["id"]: [a["salaireQ1"], a["salaireMedian"], a["salaireQ3"]] for a in autres if a["salaireMedian"]}
        for f in lignes:
            f["_autre"] = publies.get(f["id"])
    for f in tous + apprentis:
        if autre := f.pop("_autre"):
            f["autreRegime"] = autre


def fiche(m: dict, r, prix) -> dict:
    """Le prix du parcours privé vient des écoles elles-mêmes dès que trois d'entre elles le publient."""
    parcours = m["parcours"] if prix is None else {**m["parcours"], "prive": {**m["parcours"]["prive"], "frais": prix["frais"], "ecoles": prix["ecoles"]}}
    return {
        **{c: v for c, v in m.items() if c not in INTERNES},
        "salaire_debutant_net_fallback": propre(r["salaire_debut"]), "salaire_q1": propre(r["salaire_q1"]), "salaire_q3": propre(r["salaire_q3"]),
        "taux_emploi": propre(r["taux_emploi"]), "source_salaire": r["source"],
        "diplome_reference": r["diplome_reference"], "diplome_lisible": r["diplome_lisible"], "type_reference": r["type_reference"],
        "tension_marche": r["tension"],
        "mots_cles_insersup": {"libelles": m["libelles"], "specialites_ingenieur": m.get("specialites", []), "ecoles_de_commerce": m.get("privees") == "commerce"},
        "competences_cles": m["competences"], "parcours_types": parcours,
    }


if __name__ == "__main__":
    main()
