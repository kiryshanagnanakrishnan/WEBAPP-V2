"""Fiche de chaque métier : salaire national de référence et niveau de tension."""
from outils import TRANSFORMEES, arrondi, base, remplacer
from transformation.catalogue import METIERS
from transformation.intitules import intitule_lisible

def niveau_tension(pct: int) -> int:
    """1 à 5, selon la part des recrutements jugés difficiles."""
    return 1 + sum(pct >= seuil for seuil in (30, 40, 50, 60))


def main() -> None:
    lignes = []
    with base(TRANSFORMEES, nettoyees=True) as cx:
        nationales = {(l["type_diplome"], l["libelle"], l["promo"]): l for l in cx.execute("SELECT * FROM net.insersup_national")}
        tension = dict(cx.execute("SELECT metier, difficiles_pct FROM tension WHERE zone = 'france'").fetchall())
        reference = cx.execute("SELECT salaires FROM promotions").fetchone()[0]
        for m in METIERS:
            if m.get("reference"):
                type_diplome, libelle = m["reference"]
                a = nationales.get((type_diplome, libelle, str(reference)))
                if not a or not a["salaire_median"]:
                    raise ValueError(f"InserSup : pas de salaire national pour {m['id']}")
                salaires = (a["salaire_median"], a["salaire_q1"], a["salaire_q3"], a["taux_emploi"], "insersup", libelle, intitule_lisible(libelle), type_diplome)
            else:
                e = m["estimation"]
                salaires = (e["debut"], None, None, None, "estimation", None, None, None)
            lignes.append((m["id"], *salaires, niveau_tension(tension[m["id"]])))
        remplacer(cx, "metiers", "id TEXT PRIMARY KEY, salaire_debut REAL, salaire_q1 REAL, salaire_q3 REAL, taux_emploi REAL, source TEXT, diplome_reference TEXT, diplome_lisible TEXT, type_reference TEXT, tension INTEGER", lignes)
    print(f"  metiers             {len(lignes):>6}")


if __name__ == "__main__":
    main()
