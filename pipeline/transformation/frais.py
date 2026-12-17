"""Frais de scolarité de chaque formation, lus dans le texte publié par l'Onisep.

Le texte est libre : « 37900 euros en 2027 (10500 euros en 1re année, 13700 euros par an en 2e et 3e années) ».
On en tire le prix des dernières années d'études, celles que le duel compare. Ordre de lecture :
  1. une fourchette selon les revenus : on retient son milieu et on garde les deux bornes ;
  2. un prix par année, s'il couvre tout le cursus ;
  3. le premier « par an », qui est le tarif de l'admission principale ;
  4. le total divisé par la durée.
Un texte ambigu est écarté : mieux vaut une estimation affichée comme telle qu'un faux prix officiel.
"""
import json
import re
from statistics import median

from outils import TRANSFORMEES, arrondi, base, remplacer
from transformation.catalogue import CONF, METIERS
from transformation.intitules import sans_accent
from transformation.salaires_parcours import MINIMUM, niveau

ECOLES = json.loads((CONF / "frais-ecoles.json").read_text("utf8"))
INGENIEUR, VISE = "Diplôme d'ingénieurs", "Diplôme visé niveau bac + 5 grade master"
TYPES = {
    INGENIEUR: "diplôme d'ingénieur", VISE: "diplôme d'école de commerce visé de niveau bac + 4 ou 5", "Master LMD": "master", "Master MEEF": "master",
    "Licence professionnelle": "licence pro", "Licence générale": "licence",
}
ORDINAL = r"\d(?:re|ère|ere|e|è|ème|eme)"
AMBIGU = re.compile(r"uniquement|semestre|pour le M1|puis formation gratuite|\(par an en fonction|lauréats au concours\)$")
ANNEES = 3  # années gardées : le duel remonte au plus à bac + 2


def lire_cout(texte: str, duree: int) -> dict | None:
    """{annees : prix de chaque année, bas et haut : bornes annuelles quand le prix suit les revenus, rentree}. None si le texte est ambigu."""
    t = re.sub(r"(?<=\d) (?=\d{3}\b)", "", texte)
    rentree, total = re.search(r"en (20\d\d)", t), re.match(r"(?:de )?(\d+) euros(?: jusqu'à (\d+))?", t)
    if not rentree or not total or AMBIGU.search(t) or int(total[1]) == 0:
        return None
    resultat = lambda annees, bas=None, haut=None: {"annees": annees, "bas": bas, "haut": haut, "rentree": int(rentree[1])}

    milieu = lambda bas, haut: resultat([(bas + haut) / 2] * duree, bas, haut)
    fourchettes = [(float(m[1]), float(m[2])) for m in re.finditer(r"de (\d+) (?:euros )?à (\d+) euros(?![^,.)]*boursiers)", t)]
    if len(fourchettes) == 1:
        return milieu(*fourchettes[0])
    if fourchettes or re.search(r"revenu|quotient", t):
        return milieu(int(total[1]) / duree, int(total[2]) / duree) if total[2] else None

    par_annee: dict[int, float] = {}
    for prix, suite in re.findall(rf"(\d+)(?: euros)?(?: par an)?,? (?:en |la |pour la |pour les )((?:{ORDINAL}\b|\d premières|[ ,]|et\b|années?\b)+)", t):
        rangs = range(1, int(m[1]) + 1) if (m := re.search(r"(\d) premières", suite)) else map(int, re.findall(r"\d", suite))
        for rang in rangs:
            par_annee.setdefault(rang, float(prix))
    if set(par_annee) == set(range(1, duree + 1)):
        return resultat([par_annee[r] for r in sorted(par_annee)])

    if m := re.search(r"(\d+) (?:euros )?par an", t):
        return resultat([float(m[1])] * duree)
    if total[2]:  # deux totaux : le second ne nous concerne que s'il vise les étudiants hors Union européenne
        return resultat([int(total[1]) / duree] * duree) if "hors Union" in t else None
    return resultat([int(total[1]) / duree] * duree)


def reunir(couts: list[tuple[int, dict]]) -> dict | None:
    """Plusieurs campus ou plusieurs voies : le cursus complet, la rentrée la plus récente, puis la médiane."""
    if not couts:
        return None
    longue = max(d for d, _ in couts)
    recente = max(c["rentree"] for d, c in couts if d == longue)
    gardes = [c for d, c in couts if d == longue and c["rentree"] == recente]
    annees = [arrondi(median(v)) for v in zip(*(c["annees"] for c in gardes))]
    modulees = [c for c in gardes if c["bas"] is not None]
    bornes = {b: arrondi(median(c[b] for c in modulees)) if modulees else None for b in ("bas", "haut")}
    return {"annees": annees[-ANNEES:], **bornes, "rentree": recente}


def moyen(annees: list[float], duree: int) -> float:
    """Prix annuel moyen des `duree` dernières années. Une année antérieure au cursus compte au prix de la première."""
    retenues = ([annees[0]] * duree + annees)[-duree:]
    return sum(retenues) / duree


def mention(libelle: str) -> str:
    """« master mention marketing, vente » et « Marketing, vente » deviennent comparables."""
    l = sans_accent(libelle.lower()).replace("’", "'")
    l = re.sub(r"^(master|licence pro|licence) mention ", "", l)
    if re.search(r"meef\), 1er degre", l):
        return "enseignement et education professorat des ecoles"
    return " ".join(re.findall(r"[a-z0-9]+", l))


def trouver(f: dict, fiches: list[dict]) -> dict | None:
    """La fiche du diplôme, sinon la médiane de l'école pour ce niveau."""
    du_type = [x for x in fiches if x["type"] == TYPES.get(f["type_diplome"])]
    texte = {VISE: ECOLES["programmes"], INGENIEUR: ECOLES["ingenieurs"]}.get(f["type_diplome"], {}).get(f["etablissement"])
    if texte:
        choisies = [x for x in du_type if texte.lower() in x["formation"].lower()]
    elif f["type_diplome"] == VISE:
        return None
    else:
        codes = {f["code"], *ECOLES["campus"].get(f["etablissement"], [])}
        choisies = [x for x in du_type if x["uai"] in codes]
    exactes = [x for x in choisies if mention(x["formation"]) == mention(f["diplome"])]
    for groupe, portee in ((exactes, "formation"), (choisies, "formation" if texte else "ecole")):
        if r := reunir([(x["duree"], c) for x in groupe if (c := lire_cout(x["cout"], x["duree"]))]):
            return {**r, "portee": portee, "source": "Onisep"}
    return None


def complement(f: dict) -> dict | None:
    for c in ECOLES["complements"]:
        if (c["etablissement"], c["type"]) == (f["etablissement"], f["type_diplome"]):
            annees = c.get("annees") or [(c["bas"] + c["haut"]) / 2] * c["duree"]
            return {"annees": annees, "bas": c.get("bas"), "haut": c.get("haut"), "rentree": c["rentree"], "portee": "formation", "source": c["source"]}
    return None


def main() -> None:
    with base(TRANSFORMEES, nettoyees=True) as cx:
        fiches = [dict(l) for l in cx.execute("SELECT * FROM net.onisep")]
        formations = [dict(l) for l in cx.execute("SELECT etablissement, code, type_diplome, diplome, secteur FROM formations GROUP BY code, type_diplome, diplome")]
        # Une université suit le tarif national : seules ses écoles d'ingénieurs et ses grandes écoles ont leur propre prix.
        concernees = [f for f in formations if f["secteur"] != "public" or f["type_diplome"] in (INGENIEUR, VISE)]
        trouves = [(f, r) for f in concernees if (r := complement(f) or trouver(f, fiches))]
        # Les écoles d'ingénieurs publiques absentes de l'Onisep paient le tarif national, celui de la majorité.
        publics = [r for f, r in trouves if f["type_diplome"] == INGENIEUR and f["secteur"] == "public"]
        national = {**reunir([(ANNEES, r) for r in publics if len(r["annees"]) == ANNEES]), "portee": "national", "source": "Onisep"}
        connus = {(f["code"], f["type_diplome"], f["diplome"]) for f, _ in trouves}
        trouves += [(f, national) for f in concernees if f["type_diplome"] == INGENIEUR and f["secteur"] == "public" and (f["code"], f["type_diplome"], f["diplome"]) not in connus]
        remplacer(cx, "frais", "code TEXT, type_diplome TEXT, diplome TEXT, annees TEXT, bas REAL, haut REAL, rentree INTEGER, portee TEXT, source TEXT, PRIMARY KEY (code, type_diplome, diplome)",
                  [(f["code"], f["type_diplome"], f["diplome"], "-".join(str(int(a)) for a in r["annees"]), r["bas"], r["haut"], r["rentree"], r["portee"], r["source"]) for f, r in trouves])

        # Prix du parcours privé type : la médiane des écoles qui mènent au métier, à partir de trois écoles.
        types = []
        for m in METIERS:
            vise, ecoles = niveau((m.get("reference") or [None])[0]), {}
            for l in cx.execute("SELECT DISTINCT f.etablissement, f.type_diplome, x.annees FROM formations f JOIN frais x USING (code, type_diplome, diplome) WHERE f.metier = ? AND f.secteur = 'prive'", (m["id"],)):
                if niveau(l["type_diplome"]) == vise:
                    ecoles.setdefault(l["etablissement"], []).append(moyen([float(a) for a in l["annees"].split("-")], m["parcours"]["prive"]["duree"]))
            if len(ecoles) >= MINIMUM:
                types.append((m["id"], int(arrondi(median(median(v) for v in ecoles.values()) / 100) * 100), len(ecoles)))
        remplacer(cx, "frais_prives", "metier TEXT PRIMARY KEY, frais INTEGER, ecoles INTEGER", types)
    prives = [f for f in concernees if f["secteur"] == "prive"]
    print(f"  frais               {sum(f['secteur'] == 'prive' for f, _ in trouves):>6} formations privées sur {len(prives)}, {len(types)} métiers avec un prix type")


if __name__ == "__main__":
    main()
