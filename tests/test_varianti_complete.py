"""Riferimenti lato docente e accessi: nessun database esterno."""
from copy import deepcopy
from app.report import report
from app.varianti_attesi import CASI_NUOVI

def stato_completo():
    s = {"lab": "var", "registrazioni": [], "var": {"fatte": {}, "verificati": {}, "eventi": {}, "tentativi": {}}}
    def reg(n, data, righe, **kw):
        r = {"id": len(s["registrazioni"])+1, "caso": n, "data": data, "righe": [{"conto": k, "dareAvere": segno, "importo": imp} for k, segno, imp in righe], **kw}
        s["registrazioni"].append(r)
        return r["id"]
    for c in CASI_NUOVI:
        n = c["n"]
        reg(n, "2027-01-01", c["apertura"], tipo="VAR_APERTURA")
        for o in c["operazioni"]:
            if o["evento"]:
                ident = "ev:"+o["id"]
                s["var"]["eventi"][o["id"]] = dict(id=ident, caso=n, data=o["data"], documento=o["doc"], valori=o["valori"])
            else:
                ident = reg(n,o["data"],o["righe"],operazione=o["id"],documento=o["doc"],valori=o["valori"],iva=o["iva"],cespite=o["cespite"])
            s["var"]["fatte"][o["id"]] = ident
        s["var"]["verificati"][str(n)] = "2027-12-31"
    return s

def test_report_varianti_nuove():
    s = stato_completo()
    r = report(s, "varianti-amministrazione")
    assert len(r["confronto"]) == 132 and r["esatti"] == 96
    assert r["controlli"]["quadra"]
    assert report({"lab":"var"}, "varianti-amministrazione")["esatti"] == 0
    alterato = deepcopy(s)
    riga = next(r for r in alterato["registrazioni"] if r.get("operazione") == "v30-accredito")
    riga["righe"][0]["importo"] += 1
    assert report(alterato, "varianti-amministrazione")["indicatori"]["var_caso30"] == "no"
    alterato = deepcopy(s)
    del alterato["var"]["eventi"]["v20-blocco"]
    assert report(alterato, "varianti-amministrazione")["indicatori"]["var_caso20"] == "no"
    alterato = deepcopy(s)
    riga = next(r for r in alterato["registrazioni"] if r.get("operazione") == "v22-int")
    riga["iva"] = []
    assert report(alterato, "varianti-amministrazione")["indicatori"]["var_caso22"] == "no"
