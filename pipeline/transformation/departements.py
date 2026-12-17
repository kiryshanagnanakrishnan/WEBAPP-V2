"""Niveau de loyer et de salaire de chaque département, et les 40 plus grandes villes."""
from outils import TRANSFORMEES, arrondi, base, remplacer
from transformation.loyers import MOYENNE

VILLES = 40


def indice(local: float | None, national: float) -> float | None:
    """On ne garde que la moitié de l'écart entre le département et la France. L'écart brut mélange le niveau
    des salaires avec l'ancienneté et les sièges sociaux, qui ne concernent pas un jeune diplômé."""
    return arrondi(1 + (local / national - 1) / 2, 3) if local else None


def main() -> None:
    with base(TRANSFORMEES, nettoyees=True) as cx:
        france = cx.execute("SELECT cadres, intermediaires FROM net.salaires WHERE zone = 'FRANCE'").fetchone()
        loyers = {(l["logement"], l["departement"]): l["loyer"] for l in cx.execute(
            f"SELECT logement, departement, {MOYENNE} AS loyer FROM net.loyers GROUP BY logement, departement")}
        departements = [
            (d["code"], d["nom"], d["region"], arrondi(loyers.get(("t1t2", d["code"])), 1), arrondi(loyers.get(("t3", d["code"])), 1),
             indice(d["cadres"], france["cadres"]), indice(d["intermediaires"], france["intermediaires"]))
            for d in cx.execute("SELECT d.*, s.cadres, s.intermediaires FROM net.departements d LEFT JOIN net.salaires s ON s.zone = d.code ORDER BY d.code")
        ]
        remplacer(cx, "departements", "code TEXT PRIMARY KEY, nom TEXT, region TEXT, loyer_t1t2 REAL, loyer_t3 REAL, indice_cadres REAL, indice_intermediaires REAL", departements)
        villes = [
            (rang, v["insee"], v["nom"], v["departement"], v["code_postal"], arrondi(v["lon"], 4), arrondi(v["lat"], 4), v["population"], v["t1t2"], v["t3"])
            for rang, v in enumerate(cx.execute(
                "SELECT c.*, l.t1t2, l.t3 FROM net.communes c LEFT JOIN loyers_communes l USING (insee) ORDER BY population DESC LIMIT ?", (VILLES,)), 1)
        ]
        remplacer(cx, "villes", "rang INTEGER PRIMARY KEY, insee TEXT, nom TEXT, departement TEXT, code_postal TEXT, lon REAL, lat REAL, population INTEGER, loyer_t1t2 REAL, loyer_t3 REAL", villes)
    print(f"  departements        {len(departements):>6}\n  villes              {len(villes):>6}")


if __name__ == "__main__":
    main()
