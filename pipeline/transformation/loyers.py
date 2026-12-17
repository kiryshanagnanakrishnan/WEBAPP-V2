"""Loyer au m² de chaque commune. Paris, Lyon et Marseille : moyenne des arrondissements, pondérée par les annonces."""
from outils import TRANSFORMEES, arrondi, base, remplacer

# Une commune sans annonce ne pèse rien, sauf si aucune n'en a : on prend alors la moyenne simple.
MOYENNE = "CASE WHEN SUM(annonces) > 0 THEN SUM(loyer_m2 * annonces) / SUM(annonces) ELSE AVG(loyer_m2) END"

ARRONDISSEMENTS = """CASE WHEN insee BETWEEN '75101' AND '75120' THEN '75056'
  WHEN insee BETWEEN '69381' AND '69389' THEN '69123' WHEN insee BETWEEN '13201' AND '13216' THEN '13055' END"""


def main() -> None:
    with base(TRANSFORMEES, nettoyees=True) as cx:
        loyers: dict[str, dict[str, float]] = {"t1t2": {}, "t3": {}}
        for l in cx.execute("SELECT logement, insee, loyer_m2 FROM net.loyers"):
            loyers[l["logement"]][l["insee"]] = l["loyer_m2"]
        for l in cx.execute(f"""SELECT logement, {ARRONDISSEMENTS} AS ville, {MOYENNE} AS loyer FROM net.loyers
                                WHERE {ARRONDISSEMENTS} IS NOT NULL GROUP BY logement, ville"""):
            loyers[l["logement"]][l["ville"]] = l["loyer"]
        petits, grands = loyers["t1t2"], loyers["t3"]
        lignes = [(insee, arrondi(p, 1), arrondi(grands.get(insee, p), 1)) for insee, p in petits.items()]
        remplacer(cx, "loyers_communes", "insee TEXT PRIMARY KEY, t1t2 REAL, t3 REAL", lignes)
    print(f"  loyers_communes     {len(lignes):>6} communes")


if __name__ == "__main__":
    main()
