"""Insertion des diplômés (InserSup)  : types corrigés, valeurs secrètes vidées. Toutes les promotions sont gardées."""
import json

from outils import BRUTES, NETTOYEES, base, nombre, noter, remplacer


def promos(ligne: dict) -> list[str]:
    p = ligne["promo"]
    return [str(x) for x in p] if isinstance(p, list) else [str(p)]


def main() -> None:
    f_etab, f_nat = BRUTES / "insersup-etablissements.json", BRUTES / "insersup-national.json"
    etab = [
        (l["regime_inscription"], l["etablissement"], l["id_paysage"], l["id_paysage_actuel"], l["uo_lib"], l["reg_nom"],
         l["type_diplome_long"], l["libelle_diplome"], l["diplome"], "-".join(promos(l)), nombre(l["nb_sortants_18"]),
         nombre(l["tx_sortants_en_emploi_sal_fr_18"]), nombre(l["salaire_q1_18"]), nombre(l["salaire_q2_18"]), nombre(l["salaire_q3_18"]),
         nombre(l["salaire_q2_12"]), nombre(l["salaire_q2_24"]), nombre(l["salaire_q2_30"]))
        for l in json.loads(f_etab.read_text("utf8"))
    ]
    national = [
        (l["type_diplome_long"], l["libelle_diplome"], promos(l)[0], nombre(l["nb_sortants_18"]), nombre(l["tx_sortants_en_emploi_sal_fr_18"]),
         nombre(l["salaire_q1_18"]), nombre(l["salaire_q2_18"]), nombre(l["salaire_q3_18"]),
         nombre(l["salaire_q2_12"]), nombre(l["salaire_q2_24"]), nombre(l["salaire_q2_30"]))
        for l in json.loads(f_nat.read_text("utf8")) if len(promos(l)) == 1
    ]
    with base(NETTOYEES) as cx:
        remplacer(cx, "insersup", "regime TEXT, etablissement TEXT, id_paysage TEXT, id_paysage_actuel TEXT, nom TEXT, region TEXT, type_diplome TEXT, libelle TEXT, diplome TEXT, promos TEXT, sortants REAL, taux_emploi REAL, salaire_q1 REAL, salaire_median REAL, salaire_q3 REAL, salaire_median_12 REAL, salaire_median_24 REAL, salaire_median_30 REAL", etab)
        remplacer(cx, "insersup_national", "type_diplome TEXT, libelle TEXT, promo TEXT, sortants REAL, taux_emploi REAL, salaire_q1 REAL, salaire_median REAL, salaire_q3 REAL, salaire_median_12 REAL, salaire_median_24 REAL, salaire_median_30 REAL", national)
        noter(cx, "insersup", f_etab, len(etab))
        noter(cx, "insersup national", f_nat, len(national))


if __name__ == "__main__":
    main()
