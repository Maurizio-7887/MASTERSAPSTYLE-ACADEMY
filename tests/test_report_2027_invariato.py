"""Il 2027 dell'ufficio amministrativo (capitoli 17-19 di «Dicembre»): un lavoro salvato SENZA le operazioni nuove
deve avere nel report esattamente gli stessi numeri attesi di prima.

Confronta `attesi_esercizio("dicembre-wms", stato)` di oggi con quello del ramo principale (letto con `git show`,
quindi il vero codice di prima, non una copia) su lavori salvati: finale con CPM, fotografia al 31/12, lavoro legacy,
e le varianti senza finanza, senza affitto, senza spese generali (le stesse che il report distingue).
Poi controlla che le operazioni 2027 aggiungano controlli soltanto in coda, senza toccare quelli del 2026.
Esecuzione: python3 -m tests.test_report_2027_invariato
"""
import copy
import importlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.esercizi import attesi_esercizio  # noqa: E402


def esercizi_di_prima():
    rif = "origin/main" if subprocess.run(["git", "rev-parse", "-q", "--verify", "origin/main"], cwd=ROOT, capture_output=True).returncode == 0 else "main"
    # il modulo di prima con i file che legge, in un pacchetto a sé: gli import relativi restano sulla versione di prima
    radice = Path(tempfile.mkdtemp(prefix="msa-esercizi-prima-"))
    for f in ("app/esercizi.py", "app/varianti_attesi.py", "app/blueprints/varianti/attesi.json"):
        dest = radice / f.replace("app/", "app_prima/", 1)
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(subprocess.run(["git", "show", rif + ":" + f], cwd=ROOT, capture_output=True, check=True).stdout)
    (radice / "app_prima" / "__init__.py").write_text("", encoding="utf-8")
    sys.path.insert(0, str(radice))
    mod = importlib.import_module("app_prima.esercizi")
    assert Path(mod.__file__).is_relative_to(radice), mod.__file__
    return mod.attesi_esercizio


def senza(stato, conti=(), fin=False):
    s = copy.deepcopy(stato)
    if conti:
        s["registrazioni"] = [r for r in s.get("registrazioni") or [] if not any(x.get("conto") in conti for x in r.get("righe") or [])]
    if fin:
        s["fin"] = {}
    return s


def lavori():
    out = {}
    for nome in ("tests/dicembre-wms-finale.json", "tests/dicembre-wms-31-12.json", "tests/fixtures/dicembre-wms-legacy.json"):
        p = ROOT / nome
        if p.exists():
            out[nome] = json.loads(p.read_text(encoding="utf-8"))
    base = dict(out)
    for nome, s in base.items():
        out[nome + " senza finanza"] = senza(s, fin=True)
        out[nome + " senza affitto"] = senza(s, conti=("09.20",))
        out[nome + " senza spese generali"] = senza(s, conti=("54.50", "57.10"))
    return out


def main():
    prima = esercizi_di_prima()
    casi = lavori()
    assert casi, "nessun lavoro salvato da confrontare"
    for nome, s in casi.items():
        a, b = prima("dicembre-wms", s), attesi_esercizio("dicembre-wms", s)
        assert a == b, "%s: numeri attesi cambiati\nprima %s\noggi  %s" % (nome, a, b)
        assert not [x for x in b if x[0].startswith("d7_")], nome
    # con le operazioni 2027 (una cena di rappresentanza 54.50 nel 2027, il fondo garanzia...) i controlli 2026 restano quelli
    s = copy.deepcopy(next(iter(casi.values())))
    s["registrazioni"].append({"data": "2027-10-08", "tipo": "SA", "righe": [
        {"conto": "54.50", "dareAvere": "DARE", "importo": 44}, {"conto": "09.40", "dareAvere": "AVERE", "importo": 44}]})
    a, b = prima("dicembre-wms", next(iter(casi.values()))), attesi_esercizio("dicembre-wms", s)
    assert b[:len(a)] == a, "una spesa del 2027 ha cambiato i numeri attesi del 2026"
    assert [x[0] for x in b[len(a):]] == ["d7_anticipi_dipendenti"], b[len(a):]
    print("OK: %d lavori salvati senza le operazioni 2027 hanno gli stessi numeri attesi di prima; "
          "le operazioni 2027 aggiungono controlli solo in coda" % len(casi))


if __name__ == "__main__":
    main()
