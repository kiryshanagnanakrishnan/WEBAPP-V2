"""Projets de recrutement par métier et bassin d'emploi. « * » = secret statistique, gardé vide, jamais zéro."""
from openpyxl import load_workbook

from outils import BRUTES, NETTOYEES, base, nombre, noter, remplacer

FEUILLE = "BMO_2026_open_data"


def main() -> None:
    fichier = BRUTES / "bmo.xlsx"
    classeur = load_workbook(fichier, read_only=True, data_only=True)
    rangs = classeur[FEUILLE].iter_rows(values_only=True)
    entete = [str(c) for c in next(rangs)]
    metier, dep, projets, difficiles = (entete.index(c) for c in ("Code métier BMO", "Dept", "met", "xmet"))
    lignes = [(str(r[metier]), str(r[dep]).zfill(2), nombre(r[projets]), nombre(r[difficiles])) for r in rangs if r[metier]]
    classeur.close()
    with base(NETTOYEES) as cx:
        remplacer(cx, "recrutements", "code_metier TEXT, departement TEXT, projets REAL, difficiles REAL", lignes)
        cx.execute("CREATE INDEX IF NOT EXISTS recrutements_metier ON recrutements (code_metier)")
        noter(cx, "recrutements", fichier, len(lignes))


if __name__ == "__main__":
    main()
