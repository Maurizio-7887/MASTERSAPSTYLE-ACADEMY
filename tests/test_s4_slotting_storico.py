"""I lavori S4 di maggio salvati con lo slotting a 3 trasferimenti restano corretti nel report (nessuna migrazione)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.esercizi import attesi_esercizio


def valori(stato):
    return {k: v for k, _, v, _ in attesi_esercizio("s4-innovazione", stato) if k in ("slotting", "ondata_metri", "ondata_metri_ordine")}


def test_lavoro_storico_confrontato_con_le_regole_di_allora():
    vecchio = {"wm": {"compiti": [{"tipo": "TRASF", "motivo": "slotting ABC", "stato": "confermato"}] * 3}}
    assert valori(vecchio) == {"slotting": 3, "ondata_metri": 22, "ondata_metri_ordine": 34}


def test_lavoro_nuovo_con_orizzonte_90_giorni():
    nuovo = {"wm": {"compiti": [{"tipo": "TRASF", "motivo": "slotting economico", "stato": "confermato"}]}}
    assert valori(nuovo) == {"slotting": 1, "ondata_metri": 52, "ondata_metri_ordine": 64}
    assert valori(None) == valori(nuovo)
