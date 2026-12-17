"""Rend lisibles les intitulés InserSup, publiés en capitales et sans accents."""
import re
import unicodedata

PETITS_MOTS = {"de", "du", "des", "d", "l", "la", "le", "les", "et", "en", "a", "au", "aux", "par"}
SIGLES = {"miage", "miashs", "pge", "btp", "meef", "dea"}
MOTS_ACCENTUES = (
    "métiers génie contrôle comptabilité réseaux clientèle appliquées numérique systèmes électrique "
    "éducation degré mécanique bâtiment sécurité énergie électronique énergétique santé mathématiques "
    "qualité hygiène diplôme état méthodes automatisés télécommunications télécommunication rédaction "
    "réalisation développement activités économétrie électricité mécatronique création société chargé"
).split()


def sans_accent(mot: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", mot) if not unicodedata.combining(c))


ACCENTS = {sans_accent(m): m for m in MOTS_ACCENTUES}


def accentuer(texte: str) -> str:
    return re.sub(r"[a-z]+", lambda m: ACCENTS.get(m[0], m[0]), texte)


def est_grande_ecole(brut: str) -> bool:
    return re.search(r"\bPGE\b|PROGRAMME GRANDE ECOLE", brut) is not None


def specialite_ingenieur(brut: str) -> str | None:
    morceaux = re.split(r"SPECIALITE\s+", brut)
    return morceaux[1].strip() if len(morceaux) > 1 else None


def intitule_lisible(brut: str) -> str:
    if m := re.match(r"INGENIEUR DIPLOME.*SPECIALITE\s+(.+)$", brut):
        return f"Ingénieur, {accentuer(m[1].lower())}"
    if est_grande_ecole(brut):
        return "Programme grande école"
    brut = brut.removeprefix("DIPLOME DE PARIS-DAUPHINE, MENTION ")
    mots = re.split(r"([^a-zà-ÿ0-9]+)", accentuer(brut.lower()))
    lisible = "".join(
        m.upper() if m in SIGLES else m[:1].upper() + m[1:] if i == 0 and m not in PETITS_MOTS else m
        for i, m in enumerate(mots))
    return re.sub(r" -(\w)", r" - \1", lisible, count=1)
