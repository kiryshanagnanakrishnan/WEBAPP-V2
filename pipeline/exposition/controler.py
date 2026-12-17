"""Contrôles avant publication. Une source qui change de format doit bloquer ici, pas apparaître sur le site."""
import sys

from outils import TRANSFORMEES, base

# (règle, requête qui renvoie le nombre d'anomalies)
REGLES = [
    ("40 villes, toutes avec un loyer", "SELECT (SELECT COUNT(*) != 40 FROM villes) + (SELECT COUNT(*) FROM villes WHERE loyer_t1t2 IS NULL)"),
    ("101 départements", "SELECT COUNT(*) != 101 FROM departements"),
    ("au moins 34 000 communes avec un loyer", "SELECT COUNT(*) < 34000 FROM loyers_communes"),
    ("loyers entre 3 et 60 € le m²", "SELECT COUNT(*) FROM loyers_communes WHERE t1t2 NOT BETWEEN 3 AND 60 OR t3 NOT BETWEEN 3 AND 60"),
    ("indices de salaire entre 0,75 et 1,25", "SELECT COUNT(*) FROM departements WHERE indice_cadres NOT BETWEEN 0.75 AND 1.25 OR indice_intermediaires NOT BETWEEN 0.75 AND 1.25"),
    ("salaires de départ entre 1 300 et 4 500 €", "SELECT COUNT(*) FROM metiers WHERE salaire_debut NOT BETWEEN 1300 AND 4500"),
    ("hausses de salaire plausibles", "SELECT COUNT(*) FROM progression WHERE premiere NOT BETWEEN 0 AND 0.12 OR ensuite NOT BETWEEN 0 AND 0.05"),
    ("effet d'une spécialité entre 0,8 et 1,25, sur 20 mesures au moins", "SELECT COUNT(*) FROM specialites WHERE effet NOT BETWEEN 0.8 AND 1.25 OR mesures < 20"),
    ("avance d'une école entre -10 et +10 points, jamais plus forte que la mesure", "SELECT COUNT(*) FROM avances WHERE ABS(avance) > 0.1 OR ABS(avance) > ABS(brute) + 0.0001"),
    ("taux d'emploi entre 0 et 100 %", "SELECT COUNT(*) FROM formations WHERE taux_emploi NOT BETWEEN 0 AND 100"),
    ("quartiles dans l'ordre", "SELECT COUNT(*) FROM formations WHERE salaire_q1 > salaire_median OR salaire_median > salaire_q3"),
    ("au moins 1 000 salaires et 2 000 taux d'emploi", "SELECT COUNT(salaire_median) < 1000 OR COUNT(taux_emploi) < 2000 FROM formations"),
    ("l'emploi au moins aussi récent que les salaires", "SELECT COUNT(*) FROM promotions WHERE emploi < salaires"),
    ("une note pour chaque chiffre publié", "SELECT COUNT(*) FROM formations f LEFT JOIN classement c USING (metier, regime, id) WHERE (f.salaire_median IS NULL) != (c.salaire IS NULL) OR (f.taux_emploi IS NULL) != (c.emploi IS NULL)"),
    ("frais privés entre 2 000 et 30 000 € par an, bornes dans l'ordre", "SELECT COUNT(*) FROM frais x WHERE bas > haut OR EXISTS (SELECT 1 FROM formations f WHERE f.code = x.code AND f.secteur = 'prive') AND CAST(x.annees AS INTEGER) NOT BETWEEN 2000 AND 30000"),
    ("un prix pour 35 grandes écoles et 9 formations privées sur 10", "SELECT (SELECT COUNT(DISTINCT code) < 35 FROM frais WHERE diplome = 'Programme grande école') + (SELECT COUNT(x.code) < 0.9 * COUNT(*) FROM (SELECT DISTINCT code, type_diplome, diplome FROM formations WHERE secteur = 'prive') LEFT JOIN frais x USING (code, type_diplome, diplome))"),
    ("écart de salaire d'une région entre -15 et +15 %", "SELECT COUNT(*) FROM regions WHERE effet NOT BETWEEN 0.85 AND 1.15"),
    ("tension entre 0 et 100 %", "SELECT COUNT(*) FROM tension WHERE difficiles_pct NOT BETWEEN 0 AND 100"),
    ("des formations pour chaque métier relié à InserSup", "SELECT COUNT(*) FROM metiers m WHERE source = 'insersup' AND NOT EXISTS (SELECT 1 FROM formations f WHERE f.metier = m.id)"),
]


def main() -> None:
    echecs = 0
    with base(TRANSFORMEES) as cx:
        for regle, requete in REGLES:
            anomalies = cx.execute(requete).fetchone()[0]
            echecs += bool(anomalies)
            print(f"  {'ÉCHEC' if anomalies else 'ok   '} {regle}{f' : {anomalies} anomalie(s)' if anomalies else ''}")
    if echecs:
        sys.exit(f"{echecs} contrôle(s) en échec, rien n'est publié.")


if __name__ == "__main__":
    main()
