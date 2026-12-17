"""Note de classement de chaque formation, pour tous les métiers et avec une seule règle :

    note = (dernière promotion + la moitié de la précédente) / 1,5 - marge d'incertitude

La marge diminue quand le nombre de sortants augmente : à chiffres égaux, la plus grande formation passe devant.
Une formation n'est donc jamais derrière une autre qu'elle bat sur les deux promotions et sur l'effectif.
Réglages vérifiés sur le passé : l'ordre obtenu annonce celui de la promotion suivante dans 87,2 % des duels de
formations pour le salaire (85,1 % avec le dernier chiffre seul), et dans 76,3 % pour l'emploi (75,1 %).
Les chiffres affichés restent ceux d'InserSup, seul l'ordre change.
"""
from math import sqrt
from statistics import median

from outils import TRANSFORMEES, arrondi, base, remplacer

POIDS_AVANT = 0.5
MARGE_SALAIRE = 1.0  # en erreurs types
MARGE_EMPLOI = 0.5
SORTANTS_INCONNUS = 20  # seuil de publication d'InserSup


def note(valeur: float, sortants: float, avant: tuple | None, derive: float, dispersion: float) -> float:
    """avant = (valeur, sortants) de la promotion précédente, remise au niveau actuel par `derive`."""
    if avant:
        valeur = (valeur + POIDS_AVANT * derive * avant[0]) / (1 + POIDS_AVANT)
        sortants += POIDS_AVANT * avant[1]
    return valeur - dispersion / sqrt(sortants)


class Mesure:
    """Une colonne d'InserSup pour une promotion, avec la précédente en appui."""

    def __init__(self, cx, colonne: str, promo: int):
        lire = lambda p: {(f["etablissement"], f["diplome"], f["type_diplome"], f["regime"]): (f[colonne], f["sortants"]) for f in cx.execute(
            f"SELECT * FROM net.insersup WHERE promos = ? AND {colonne} > 0 AND sortants > 0 ORDER BY sortants", (str(p),))}
        self.actuels, self.precedents = lire(promo), lire(promo - 1)
        communs = self.actuels.keys() & self.precedents.keys()
        self.derive = median(self.actuels[c][0] / self.precedents[c][0] for c in communs) if communs else 1
        # Variation habituelle d'une même formation d'une année à l'autre.
        self.ecart = median(abs(self.actuels[c][0] - self.derive * self.precedents[c][0]) for c in communs) if communs else 0

    def noter(self, f, valeur: float | None, sortants: float | None, promos: str | None, dispersion: float) -> tuple:
        """(note, valeur de la promotion précédente). Un cumul de deux promotions contient déjà la précédente."""
        if valeur is None:
            return None, None
        avant = self.precedents.get((*f["id"].split("-", 2), f["regime"])) if "-" not in promos else None
        return note(valeur, sortants or SORTANTS_INCONNUS, avant, self.derive, dispersion), avant and avant[0]


def main() -> None:
    with base(TRANSFORMEES, nettoyees=True) as cx:
        reference, derniere = cx.execute("SELECT salaires, emploi FROM promotions").fetchone()
        salaires, emplois, recents = Mesure(cx, "salaire_median", reference), Mesure(cx, "taux_emploi", reference), Mesure(cx, "taux_emploi", derniere)
        # Erreur type d'une médiane : 1,25 x écart type / racine(n), l'écart type venant de l'écart entre quartiles.
        quartiles = median(f[0] for f in cx.execute("SELECT salaire_q3 - salaire_q1 FROM net.insersup WHERE salaire_q1 IS NOT NULL AND salaire_q3 IS NOT NULL AND promos = ?", (str(reference),)))
        dispersion_salaire = MARGE_SALAIRE * 1.2533 * quartiles / 1.349
        taux = median(v for v, _ in emplois.actuels.values()) / 100
        dispersion_emploi = MARGE_EMPLOI * 100 * sqrt(taux * (1 - taux))
        lignes = []
        for f in cx.execute("SELECT * FROM formations").fetchall():
            s, s_avant = salaires.noter(f, f["salaire_median"], f["sortants"], f["promos_salaire"], dispersion_salaire)
            e, e_avant = emplois.noter(f, f["taux_emploi"], f["sortants"], f["promos_emploi"], dispersion_emploi)
            r, r_avant = recents.noter(f, f["taux_recent"], f["sortants_recent"], f["promos_recent"], dispersion_emploi)
            lignes.append((f["metier"], f["regime"], f["id"], arrondi(s, 1), arrondi(e, 2), arrondi(r, 2), s_avant, e_avant, r_avant))
        remplacer(cx, "classement", "metier TEXT, regime TEXT, id TEXT, salaire REAL, emploi REAL, recent REAL, salaire_precedent REAL, taux_precedent REAL, taux_recent_precedent REAL, PRIMARY KEY (metier, regime, id)", lignes)
        remplacer(cx, "reperes", "ecart_salaire INTEGER", [(int(arrondi(salaires.ecart / 10) * 10),)])
    print(f"  classement          {len(lignes):>6} notes, variation habituelle d'un salaire : {salaires.ecart:.0f} €")


if __name__ == "__main__":
    main()
