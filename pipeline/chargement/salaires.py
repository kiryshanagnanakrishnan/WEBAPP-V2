"""Salaire net mensuel moyen des cadres et des professions intermédiaires, par zone INSEE."""
import re

from outils import BRUTES, NETTOYEES, base, noter, remplacer

CATEGORIES = {"cadres": "Cadres", "intermediaires": "Professions intermédiaires"}


def lire(texte: str) -> dict[str, float | None]:
    """Le dossier INSEE empile des dizaines de tableaux : seul « SAL G1 » nous intéresse."""
    debut, fin = texte.find("SAL G1"), texte.find("SAL G3")
    bloc = texte[debut:fin] if 0 <= debut < fin else ""
    resultat = {}
    for cle, libelle in CATEGORIES.items():
        m = re.search(rf'"{libelle}\*?";"([\d\s.,]+)"', bloc)
        resultat[cle] = float(re.sub(r"\s", "", m[1]).replace(",", ".")) if m else None
    return resultat


def main() -> None:
    fichiers = sorted((BRUTES / "insee").glob("*.csv"))
    lignes = []
    for f in fichiers:
        s = lire(f.read_text("utf8"))
        if s["cadres"] is None:
            print(f"  INSEE : pas de salaire publié pour {f.stem}")
        lignes.append((f.stem, s["cadres"], s["intermediaires"]))
    with base(NETTOYEES) as cx:
        remplacer(cx, "salaires", "zone TEXT PRIMARY KEY, cadres REAL, intermediaires REAL", lignes)
        noter(cx, "salaires", BRUTES / "insee/FRANCE.csv", len(lignes))


if __name__ == "__main__":
    main()
