"""Verifica proiezioni Fase 3 sulle fotografie generate dai veri motori JS."""
import json
import sys
from app.blueprints.warehouse5.consulente_routes import _contesto, _expected
from app.blueprints.warehouse5.consulente_piano import verifica_piano

def main():
    foto = json.load(sys.stdin)
    assert len(foto) == 8
    for f in foto:
        nome, data, stato = f["nome"], f["data"], f["stato"]
        c = _contesto(nome, data, stato)
        assert c["righe"], (nome, data, "contesto vuoto")
        expected = _expected(c)
        assert verifica_piano(c, expected["piano"]) is None
        if nome == "asrs":
            assert all(r["modalita"] == "Missione di slotting ERP" for r in c["righe"])
            assert len({r["ubicazione_consigliata"] for r in c["righe"]}) == len(c["righe"])
        if nome == "picking":
            assert len(c["righe"]) == 6 and expected["quantita_totale"] == 300
        if nome == "robot":
            assert expected["quantita_totale"] == 50
            assert c["righe"][0]["mezzo"] == "C02"
            assert "C01" in c["righe"][0]["mezzi_fermi"]
        if nome == "vision":
            assert expected["peso_totale"] == 253
        if nome == "drone":
            assert all(set(r) == {"id", "documento", "ubicazione", "materiale", "pallet"} for r in c["righe"])
            if data.endswith("27"):
                assert len(c["righe"]) == 3  # tutte le posizioni, anche quelle vuote
        if nome == "yard" and data.endswith("15"):
            assert c["righe"][0]["ora"] == "14:30"
            assert c["righe"][0]["baia"] in ("B01", "B02", "B03")
            assert expected["consegne_totali"] == 2
        print(f"Consulente {nome} {data}: {len(c['righe'])} elementi ERP verificati")

if __name__ == "__main__":
    main()
