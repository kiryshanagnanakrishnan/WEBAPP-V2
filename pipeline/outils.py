"""Chemins, accès aux bases et arrondis partagés par les modules Python."""
import math
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

ICI = Path(__file__).resolve().parent
BRUTES = Path(os.environ.get("BRUTES", ICI / "donnees/brutes"))
NETTOYEES = Path(os.environ.get("NETTOYEES", ICI / "donnees/nettoyees.db"))
TRANSFORMEES = Path(os.environ.get("TRANSFORMEES", ICI / "donnees/transformees.db"))
SORTIE = Path(os.environ.get("SORTIE", ICI.parent / "src/data"))


@contextmanager
def base(chemin: Path, nettoyees: bool = False):
    """Ouvre une base. Tout est validé à la fin, ou annulé si une erreur survient."""
    chemin.parent.mkdir(parents=True, exist_ok=True)
    cx = sqlite3.connect(chemin.resolve().as_uri(), uri=True, isolation_level=None)
    cx.row_factory = sqlite3.Row
    try:
        if nettoyees:  # lecture seule : la transformation ne touche jamais aux données nettoyées
            cx.execute("ATTACH DATABASE ? AS net", (f"{NETTOYEES.as_uri()}?mode=ro",))
        cx.execute("BEGIN")
        yield cx
        cx.execute("COMMIT")
    except BaseException:
        if cx.in_transaction:
            cx.execute("ROLLBACK")
        raise
    finally:
        cx.close()


def remplacer(cx: sqlite3.Connection, table: str, colonnes: str, lignes: list[tuple]) -> None:
    """Recrée une table et la remplit. Une table vide signale une source cassée : on s'arrête."""
    if not lignes:
        raise ValueError(f"{table} : aucune ligne")
    cx.execute(f"DROP TABLE IF EXISTS main.{table}")
    cx.execute(f"CREATE TABLE main.{table} ({colonnes})")
    cx.executemany(f"INSERT INTO main.{table} VALUES ({','.join('?' * len(lignes[0]))})", lignes)


def noter(cx: sqlite3.Connection, source: str, fichier: Path, lignes: int) -> None:
    """Garde la trace de chaque chargement : d'où vient la donnée, de quand, combien de lignes."""
    cx.execute("CREATE TABLE IF NOT EXISTS journal (source TEXT PRIMARY KEY, fichier TEXT, extrait_le TEXT, lignes INTEGER)")
    extrait = datetime.fromtimestamp(fichier.stat().st_mtime, timezone.utc).isoformat(timespec="seconds")
    cx.execute("INSERT OR REPLACE INTO journal VALUES (?,?,?,?)", (source, str(fichier.relative_to(BRUTES)), extrait, lignes))
    print(f"  {source:<26} {lignes:>7} lignes")


def nombre(v) -> float | None:
    """InserSup publie ses nombres en texte, avec « nd » ou rien quand la donnée n'est pas diffusable."""
    if v is None or v in ("", "nd"):
        return None
    try:
        n = float(v)
    except (TypeError, ValueError):
        return None
    return n if math.isfinite(n) else None


def arrondi(v: float | None, decimales: int = 0) -> float | None:
    """Arrondi au plus proche, la moitié vers le haut. round() de Python arrondit 2,5 à 2."""
    if v is None:
        return None
    k = 10 ** decimales
    return math.floor(v * k + 0.5) / k
