"""Catalogue des métiers suivis (conf/metiers.json) : choix éditoriaux, aucun chiffre de marché."""
import json
from pathlib import Path

CONF = Path(__file__).parent / "conf"
METIERS: list[dict] = json.loads((CONF / "metiers.json").read_text("utf8"))
SECTEURS_MANUELS: dict[str, list[str]] = json.loads((CONF / "secteurs-manuels.json").read_text("utf8"))
