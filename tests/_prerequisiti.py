"""Lavori finali che alcuni test Python leggono e che sono prodotti dai collaudi JavaScript (non stanno nel repository).

`prepara("stato-finale.json", ...)` esegue il collaudo giusto solo se il file manca: così il test parte anche da solo,
fuori da `npm test`. Se il collaudo fallisce, il test si ferma e mostra il motivo vero.
"""
import subprocess
import sys
from pathlib import Path

TESTS = Path(__file__).resolve().parent
ORIGINE = {
    "stato-finale.json": ["esercizio.js", "sorgenti/simulatore-vuoto.html"],
    "lab-erp-finale.json": ["s4.js"],
    "lab-hmlv-finale.json": ["laboratori.js"],
    "lab-rem-finale.json": ["laboratori.js"],
    "lab-ric-finale.json": ["riconciliazione.js"],
    "lab-srv-finale.json": ["servizi.js"],
    "lab-mag-finale.json": ["casi-magazzino.js"],
}


def prepara(*nomi):
    for nome in nomi:
        if (TESTS / nome).exists():
            continue
        script, *argomenti = ORIGINE[nome]
        print(f"preparo tests/{nome} con tests/{script}…", flush=True)
        try:
            r = subprocess.run(["node", str(TESTS / script), *argomenti], cwd=TESTS.parent, capture_output=True, text=True, timeout=600)
        except FileNotFoundError:
            sys.exit("Serve Node.js per preparare i dati del test.")
        if r.returncode or not (TESTS / nome).exists():
            aiuto = "\nEsegui prima: npm ci" if "Cannot find module 'jsdom'" in r.stderr else ""
            sys.exit(f"tests/{script} non ha prodotto tests/{nome}:\n{(r.stdout + r.stderr)[-1500:]}{aiuto}")
