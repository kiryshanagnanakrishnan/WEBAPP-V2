"""Tension de recrutement : part des projets d'embauche jugés difficiles par les employeurs."""
from outils import TRANSFORMEES, arrondi, base, remplacer
from transformation.catalogue import METIERS

MINIMUM = 30  # trop peu de projets pour un pourcentage parlant


def tension(projets: float | None, difficiles: float | None) -> tuple[int, int] | None:
    return (int(projets), int(arrondi(100 * difficiles / projets))) if projets and projets >= MINIMUM else None


def main() -> None:
    lignes = []
    with base(TRANSFORMEES, nettoyees=True) as cx:
        for m in METIERS:
            codes = ",".join("?" * len(m["bmo"]))
            # Une valeur sous secret sort du numérateur comme du dénominateur.
            sommes = cx.execute(f"""SELECT departement, SUM(projets) AS p, SUM(difficiles) AS d FROM net.recrutements
                WHERE code_metier IN ({codes}) AND projets IS NOT NULL AND difficiles IS NOT NULL GROUP BY departement""", m["bmo"]).fetchall()
            france = tension(sum(s["p"] for s in sommes), sum(s["d"] for s in sommes))
            if not france:
                raise ValueError(f"BMO : pas assez de projets pour {m['id']}")
            lignes.append((m["id"], "france", *france))
            lignes += [(m["id"], s["departement"], *t) for s in sommes if (t := tension(s["p"], s["d"]))]
        remplacer(cx, "tension", "metier TEXT, zone TEXT, projets INTEGER, difficiles_pct INTEGER, PRIMARY KEY (metier, zone)", lignes)
    print(f"  tension             {len(lignes):>6} métier x zone")


if __name__ == "__main__":
    main()
