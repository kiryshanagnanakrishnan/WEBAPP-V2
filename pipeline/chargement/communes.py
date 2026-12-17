"""Communes et départements : on écarte les communes sans habitant ou sans position."""
import json

from outils import BRUTES, NETTOYEES, base, noter, remplacer


def lire_communes(brutes: list[dict]) -> list[tuple]:
    return [
        (c["code"], c["nom"], c["codeDepartement"], c["codesPostaux"][0], c["population"], *c["centre"]["coordinates"])
        for c in brutes if c.get("population") and c.get("centre") and c.get("codesPostaux")
    ]


def main() -> None:
    f_communes, f_departements = BRUTES / "communes.json", BRUTES / "departements.json"
    communes = lire_communes(json.loads(f_communes.read_text("utf8")))
    departements = [(d["code"], d["nom"], d["region"]["nom"]) for d in json.loads(f_departements.read_text("utf8"))]
    with base(NETTOYEES) as cx:
        remplacer(cx, "communes", "insee TEXT PRIMARY KEY, nom TEXT, departement TEXT, code_postal TEXT, population INTEGER, lon REAL, lat REAL", communes)
        remplacer(cx, "departements", "code TEXT PRIMARY KEY, nom TEXT, region TEXT", departements)
        noter(cx, "communes", f_communes, len(communes))
        noter(cx, "departements", f_departements, len(departements))


if __name__ == "__main__":
    main()
