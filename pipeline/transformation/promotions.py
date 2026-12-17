"""Choisit les promotions InserSup à utiliser. Aucune année n'est écrite dans le code.
Les salaires sortent bien après les taux d'emploi : chacun a donc sa propre promotion."""
from outils import TRANSFORMEES, base, remplacer
from transformation.catalogue import METIERS


def derniere_complete(publies: dict[int, set], attendus: set) -> int:
    """Promotion la plus récente dont tous les salaires attendus sont publiés.
    Une publication partielle mélangerait deux années d'un métier à l'autre : on attend qu'elle soit finie."""
    completes = [promo for promo, diplomes in publies.items() if attendus <= diplomes]
    if not completes:
        raise ValueError("InserSup : aucune promotion n'a tous les salaires nationaux attendus")
    return max(completes)


def main() -> None:
    attendus = {tuple(m["reference"]) for m in METIERS if m.get("reference")}
    with base(TRANSFORMEES, nettoyees=True) as cx:
        publies: dict[int, set] = {}
        for l in cx.execute("SELECT promo, type_diplome, libelle FROM net.insersup_national WHERE salaire_median IS NOT NULL"):
            publies.setdefault(int(l["promo"]), set()).add((l["type_diplome"], l["libelle"]))
        salaires = derniere_complete(publies, attendus)
        emploi = int(cx.execute("SELECT MAX(promo) FROM net.insersup_national WHERE taux_emploi IS NOT NULL").fetchone()[0])
        remplacer(cx, "promotions", "salaires INTEGER, emploi INTEGER", [(salaires, emploi)])
    print(f"  promotions          salaires {salaires}, emploi {emploi}")
    for promo in sorted(p for p in publies if p > salaires):
        print(f"  promotion {promo} : {len(attendus & publies[promo])} salaires de référence sur {len(attendus)}, encore incomplète")


if __name__ == "__main__":
    main()
