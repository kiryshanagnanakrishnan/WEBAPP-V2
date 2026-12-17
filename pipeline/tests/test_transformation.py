import sqlite3
import unittest

from transformation.catalogue import METIERS
from transformation.classement import note
from transformation.departements import indice
from transformation.frais import lire_cout, mention, moyen, reunir
from transformation.formations import assembler, correspond, secteur
from transformation.intitules import intitule_lisible
from transformation.loyers import MOYENNE
from transformation.progressions import K_POSSIBLES, choisir_k, famille, inflation, temperer
from transformation.metiers import niveau_tension
from transformation.promotions import derniere_complete
from transformation.specialites import effet
from transformation.tension import tension

INGENIEUR = "Diplôme d'ingénieurs"


def ligne(promos: str, salaire=None, emploi=None, sortants=30) -> dict:
    return {"regime": "ensemble", "etablissement": "1", "diplome": "A", "type_diplome": "Master LMD", "promos": promos,
            "salaire_median": salaire, "taux_emploi": emploi, "sortants": sortants}


class Promotions(unittest.TestCase):
    def test_on_attend_une_publication_complete(self):
        publies = {2021: {"a", "b"}, 2022: {"a", "b", "c"}, 2023: {"a"}}
        self.assertEqual(derniere_complete(publies, {"a", "b"}), 2022)
        self.assertEqual(derniere_complete({**publies, 2023: {"a", "b"}}, {"a", "b"}), 2023)
        with self.assertRaises(ValueError):
            derniere_complete(publies, {"z"})

    def choix(self, *lignes):
        return [tuple(f and f["promos"] for f in trio) for trio in assembler(list(lignes), 2022, 2024)]

    def test_annees_jamais_melangees(self):
        self.assertEqual(self.choix(ligne("2022", 2000, 80), ligne("2023", None, 78), ligne("2024", None, 75)), [("2022", "2022", "2024")])
        self.assertEqual(self.choix(ligne("2022", 2000, 80), ligne("2023", None, 78), ligne("2024")), [("2022", "2022", None)])

    def test_promotion_seule_avant_le_cumul(self):
        self.assertEqual(self.choix(ligne("2022-2023", 1, 1), ligne("2021-2022", 1, 1), ligne("2022", 1, 1)), [("2022", "2022", None)])
        self.assertEqual(self.choix(ligne("2023-2024", None, 1), ligne("2024", None, 1)), [(None, None, "2024")])

    def test_hors_des_promotions_retenues(self):
        self.assertEqual(self.choix(ligne("2021", 2000, 80)), [])
        self.assertEqual(self.choix(ligne("2023", 2000)), [])

    def test_doublon_le_plus_gros_effectif(self):
        (_, _, e), = assembler([ligne("2024", None, 60, 20), ligne("2024", None, 70, 90)], 2022, 2024)
        self.assertEqual(e["taux_emploi"], 70)


class Frais(unittest.TestCase):
    def annees(self, texte, duree):
        return (c := lire_cout(texte, duree)) and c["annees"]

    def test_un_prix_par_annee(self):
        self.assertEqual(self.annees("37900 euros en 2027 (10500 euros en 1re année, 2500 euros pour les boursiers, 13700 euros par an en 2e et 3e années, gratuit en apprentissage)", 3), [10500, 13700, 13700])
        self.assertEqual(self.annees("62900 euros en 2026 (12300 euros pour les 3 premières années et 13000 euros pour la 4ème et 5ème année)", 5), [12300] * 3 + [13000] * 2)
        self.assertEqual(self.annees("de 53550 euros jusqu'à 55500 euros en 2027 (17100 euros la 1e année, 17850 euros la 2e année, 18600 euros la 3e année, 1950 euros supplémentaires en cas d'année de césure)", 3), [17100, 17850, 18600])

    def test_admission_principale(self):
        self.assertEqual(self.annees("70000 euros en 2026 (14000 euros par an, 15000 euros par an pour une admission en 2e ou 3e année)", 5), [14000] * 5)
        self.assertEqual(self.annees("52500 euros en 2026 (10500 euros par an, frais de scolarité modulables de 3500 euros à 8400 euros par an pour les élèves boursiers)", 5), [10500] * 5)

    def test_total_seul(self):
        self.assertEqual(self.annees("62100 euros en 2027", 5), [12420] * 5)
        self.assertEqual(self.annees("19 900 euros en 2027 (9 950 euros par an : cursus sur 2 ans)", 2), [9950] * 2)

    def test_selon_les_revenus(self):
        c = lire_cout("de 7000 euros jusqu'à 16800 euros en 2025 (de 3500 à 8400 euros par an selon les revenus)", 2)
        self.assertEqual(c, {"annees": [5950, 5950], "bas": 3500, "haut": 8400, "rentree": 2025})
        c = lire_cout("de 7349 euros jusqu'à 23429 euros en 2026 (de 3717 à 11757 euros en 1re année et de 3632 à 11672 euros en 2e année, selon le revenu fiscal)", 2)
        self.assertEqual((c["bas"], c["haut"]), (3674.5, 11714.5))

    def test_texte_ambigu_ecarte(self):
        for t in ("de 3657 euros jusqu'à 11997 euros en 2026 (en 1re année uniquement, selon le revenu fiscal)", "3600 euros en 2026 (correspond au 1er semestre qui n'est pas en apprentissage)",
                  "0 euros en 2026 (gratuit pour les lauréats au concours)", "15000 euros"):
            self.assertIsNone(lire_cout(t, 2), t)

    def test_campus_reunis(self):
        c = lambda prix, rentree: {"annees": [prix] * 3, "bas": None, "haut": None, "rentree": rentree}
        self.assertEqual(reunir([(3, c(100, 2026)), (3, c(200, 2027)), (2, c(900, 2027))]), {"annees": [200] * 3, "bas": None, "haut": None, "rentree": 2027})
        self.assertIsNone(reunir([]))

    def test_dernieres_annees(self):
        self.assertEqual(moyen([10500, 13700, 13700], 2), 13700)
        self.assertEqual(moyen([4000, 5000], 3), (4000 + 4000 + 5000) / 3)

    def test_mentions_comparables(self):
        self.assertEqual(mention("master mention psychologie : psychopathologie clinique psychanalytique"), mention("Psychologie:psychopathologie clinique psychanalytique"))


class Classement(unittest.TestCase):
    def test_plus_de_sortants_passe_devant_a_chiffre_egal(self):
        self.assertGreater(note(3000, 100, None, 1, 400), note(3000, 30, None, 1, 400))
        self.assertGreater(note(1500, 100, None, 1, 400), note(1500, 30, None, 1, 400))

    def test_meilleure_partout_jamais_derriere(self):
        grande, petite = note(2440, 89, (2340, 80), 1.05, 400), note(2420, 33, (2340, 30), 1.05, 400)
        self.assertGreater(grande, petite)

    def test_la_derniere_promotion_compte_double(self):
        self.assertEqual(note(3000, 50, (2000, 50), 1.2, 0), 2800)


class Progressions(unittest.TestCase):
    def test_plus_de_sortants_moins_de_reduction(self):
        self.assertEqual([temperer([(0.06, 800)], 800), temperer([(0.06, 80)], 720), temperer([], 800)], [0.03, 0.006, 0.0])

    def test_un_ecart_qui_se_repete_est_retenu(self):
        stables = [{2020: (e, 500), 2021: (e, 500)} for e in (0.04, -0.04, 0.02)]
        self.assertEqual(choisir_k(stables)[0], K_POSSIBLES[0])

    def test_un_ecart_du_au_hasard_est_ignore(self):
        hasard = [{2020: (e, 500), 2021: (-e, 500)} for e in (0.04, -0.04, 0.02)]
        self.assertIsNone(choisir_k(hasard)[0])
        self.assertEqual(choisir_k([{2020: (0.04, 500)}]), (None, 0.0))

    def test_inflation(self):
        prix = {"2021-07": 100, "2022-01": 100, "2022-07": 105, "2023-01": 105}
        self.assertEqual([inflation(prix, 2020), inflation(prix, 2021)], [1.05, None])

    def test_familles(self):
        self.assertEqual([famille(t) for t in ("Diplôme visé niveau bac + 5 grade master", "Master LMD", "Master MEEF")], ["grande école", "master", None])


class Specialites(unittest.TestCase):
    def test_mesure_dans_la_meme_universite(self):
        riche, modeste = ({"F": (110 * k, 10), "M": (90 * k, 10), "R": (100 * k, 10)} for k in (30, 20))
        e, n = effet([riche, modeste, {"F": (9000, 10)}], "F")
        self.assertEqual((round(e, 6), n), (1.1, 2))


class Indicateurs(unittest.TestCase):
    def test_moitie_de_l_ecart(self):
        self.assertEqual([indice(5000, 4000), indice(None, 4000)], [1.125, None])

    def test_loyer_pondere_par_les_annonces(self):
        cx = sqlite3.connect(":memory:")
        cx.execute("CREATE TABLE l (loyer_m2 REAL, annonces INTEGER)")
        cx.executemany("INSERT INTO l VALUES (?,?)", [(10, 3), (20, 1), (99, 0)])
        self.assertEqual(cx.execute(f"SELECT {MOYENNE} FROM l").fetchone()[0], 12.5)
        cx.execute("UPDATE l SET annonces = 0")
        self.assertEqual(cx.execute(f"SELECT {MOYENNE} FROM l").fetchone()[0], 43)
        cx.close()

    def test_tension(self):
        self.assertEqual([tension(200, 101), tension(29, 10), tension(None, None)], [(200, 51), None, None])
        self.assertEqual([niveau_tension(p) for p in (29, 30, 45, 59, 60)], [1, 2, 3, 4, 5])

    def test_specialite_ingenieur_exacte(self):
        dev = next(m for m in METIERS if m["id"] == "developpeur-full-stack")
        libelle = "INGENIEUR DIPLOME DE X, SPECIALITE "
        self.assertTrue(correspond(dev, INGENIEUR, libelle + "INFORMATIQUE"))
        self.assertFalse(correspond(dev, INGENIEUR, libelle + "INFORMATIQUE ET ELECTRONIQUE"))

    def test_secteur(self):
        f = {"id_paysage": "a", "id_paysage_actuel": None, "etablissement": "z", "nom": "École nationale supérieure de X"}
        self.assertEqual(secteur(f, {"a": "prive"}), "prive")
        self.assertEqual(secteur(f, {}), "public")
        self.assertEqual(secteur({**f, "nom": "EFREI Paris"}, {}), "prive")
        self.assertEqual(secteur({**f, "nom": "Autre"}, {}), "inconnu")

    def test_intitules(self):
        self.assertEqual(intitule_lisible("COMPTABILITE-CONTROLE-AUDIT"), "Comptabilité-contrôle-audit")
        self.assertEqual(intitule_lisible("INGENIEUR DIPLOME DE L'INSA, SPECIALITE GENIE CIVIL"), "Ingénieur, génie civil")
        self.assertEqual(intitule_lisible("DIPLOME DE L'ECOLE X - PGE"), "Programme grande école")
        self.assertEqual(intitule_lisible("PROGRAMME GRANDE ECOLE DE L'ESCP EUROPE"), "Programme grande école")
        self.assertEqual(intitule_lisible("DIPLOME DE PARIS-DAUPHINE, MENTION FINANCE"), "Finance")


if __name__ == "__main__":
    unittest.main()
