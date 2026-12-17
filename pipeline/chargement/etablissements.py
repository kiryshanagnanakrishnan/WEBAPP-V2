"""Statut public ou privé de chaque établissement, sous ses deux identifiants (Paysage et UAI)."""
import json

from outils import BRUTES, NETTOYEES, base, noter, remplacer


def main() -> None:
    fichier = BRUTES / "etablissements.json"
    secteurs = {
        cle: "prive" if e["secteur_d_etablissement"] == "privé" else "public"
        for e in json.loads(fichier.read_text("utf8")) for cle in (e["etablissement_id_paysage"], e["uai"]) if cle
    }
    with base(NETTOYEES) as cx:
        remplacer(cx, "etablissements", "identifiant TEXT PRIMARY KEY, secteur TEXT", list(secteurs.items()))
        noter(cx, "etablissements", fichier, len(secteurs))


if __name__ == "__main__":
    main()
