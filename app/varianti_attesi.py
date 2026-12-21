"""Riferimenti di valutazione dei casi nuovi, generati dal catalogo versionato."""
import json
from pathlib import Path

CASI_NUOVI = json.loads((Path(__file__).parent / "blueprints" / "varianti" / "attesi.json").read_text(encoding="utf-8"))
