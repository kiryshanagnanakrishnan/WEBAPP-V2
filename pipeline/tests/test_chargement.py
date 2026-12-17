import tempfile
import unittest
from pathlib import Path

from chargement.communes import lire_communes
from chargement.frais import lire as lire_frais
from chargement.loyers import lire
from chargement.progressions import prix, revenus
from chargement.salaires import lire as lire_salaires
from outils import arrondi, nombre


class Nettoyage(unittest.TestCase):
    def test_nombres_non_diffuses(self):
        self.assertEqual([nombre(v) for v in ("2390", "0.0", "nd", "*", None, "", "nan")], [2390, 0, None, None, None, None, None])

    def test_arrondi_moitie_vers_le_haut(self):
        self.assertEqual([arrondi(2.5), arrondi(0.125, 2), arrondi(None, 1)], [3, 0.13, None])

    def test_commune_sans_habitant_ecartee(self):
        c = {"code": "1", "nom": "X", "codeDepartement": "01", "codesPostaux": ["01000"], "centre": {"coordinates": [1, 2]}}
        self.assertEqual(lire_communes([c, {**c, "population": 5}]), [("1", "X", "01", "01000", 5, 1, 2)])

    def test_loyers_accents_et_virgule(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "l.csv"
            f.write_bytes('"INSEE_C";"LIBGEO";"DEP";"loypredm2";"nbobs_com"\n"01004";"Ambérieu";"01";11,37;4\n'.encode("cp1252"))
            self.assertEqual(lire(f, "t3"), [("t3", "01004", "01", 11.37, 4)])

    def test_prix_et_revenus(self):
        self.assertEqual(prix('<Obs TIME_PERIOD="2023-10" OBS_VALUE="118.43" OBS_STATUS="A"/>'), [("2023-10", 118.43)])
        self.assertEqual(revenus("# note\ndiplome;mois_3ans;revenu_3ans;mois_6ans;revenu_6ans\nMasters;2020-10;2080;2023-10;2500\n"), [("Masters", "2020-10", 2080, "2023-10", 2500)])

    def test_frais_sans_prix_ecartes(self):
        titres = "ENS code UAI;Lieu d'enseignement (ENS) libellé;ENS statut;FOR type;Formation (FOR) libellé;AF durée cycle standard;AF coût scolarité"
        texte = f"\ufeff{titres}\n1;École;privé;master;master mention droit;2 ans;900  euros en 2026\n2;École;public;master;x;2 ans;\n"
        self.assertEqual(lire_frais(texte), [("1", "École", "privé", "master", "master mention droit", 2, "900 euros en 2026")])

    def test_salaires_dans_le_bon_tableau(self):
        texte = '"Cadres";"1"\n"SAL G1 - x"\n"Cadres*";"4 629";"1"\n"Professions intermédiaires";"2633,5"\n"SAL G3"\n"Cadres";"9"'
        self.assertEqual(lire_salaires(texte), {"cadres": 4629, "intermediaires": 2633.5})
        self.assertEqual(lire_salaires("vide"), {"cadres": None, "intermediaires": None})


if __name__ == "__main__":
    unittest.main()
