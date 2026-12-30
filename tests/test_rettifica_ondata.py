"""Reproduce the observed pre-transport incident on synthetic state only."""
import copy
import unittest

try:
    from app.blueprints.docente.rettifica_ondata import (
        CASI, DATA_CORRETTA, DATA_ERRATA, RettificaRifiutata, prepara_rettifica,
    )
except ModuleNotFoundError:
    from rettifica_ondata import (
        CASI, DATA_CORRETTA, DATA_ERRATA, RettificaRifiutata, prepara_rettifica,
    )


def stato():
    s = dict(lab="erp", percorso="logistica", consegne=[], ordini=[], fatture=[],
             registrazioni=[dict(data="2027-01-13", importo=9420)],
             numeri={"sscc": 7}, wm=dict(compiti=[], quant=[], inventari=[]),
             sped=dict(colli=[], trasporti=[]))
    for k, (rif, mat, qta, n) in CASI.items():
        ordine = str(10000000 + len(s["ordini"]) + 1)
        s["ordini"].append(dict(numero=ordine, rif=rif))
        s["consegne"].append(dict(numero=k, ordine=ordine, materiale=mat, qta=qta,
                                  tipo="LF", wm=True, ondata="ONDA-1", pgi=False,
                                  fatturata=False, data=DATA_CORRETTA))
        for i in range(n):
            numero = str(100025 + len(s["wm"]["compiti"]))
            s["wm"]["compiti"].append(dict(numero=numero, tipo="PICK", mat=mat,
                    qta=50, qtaEff=50, diff=0, stato="confermato", a="GI-ZONE",
                    rif=k, consegna=k, ondata="ONDA-1", creato=DATA_CORRETTA,
                    confermato=DATA_ERRATA, percorrenza={"tariffe": {"data": "base"}}))
            s["wm"]["quant"].append(dict(id=numero, rif=k, ubic="GI-ZONE",
                                        mat=mat, qta=50, data="2027-01-04"))
            if k == "80000001":
                s["sped"]["colli"].append(dict(sscc=str(380123450000000013 + i),
                    consegna=k, materiale=mat, qta=50, imballo="EUR",
                    data=DATA_ERRATA, caricato=False))
    s["wm"]["ondateRilasciate"] = [dict(nome="ONDA-1", data=DATA_CORRETTA,
                 consegne=list(CASI), compiti=[t["numero"] for t in s["wm"]["compiti"]])]
    return s


class RettificaTest(unittest.TestCase):
    def test_incidente(self):
        s = stato()
        originale = copy.deepcopy(s)
        nuovo, modifiche = prepara_rettifica(s)
        self.assertEqual(len(modifiche), 17)
        self.assertEqual(s, originale)
        self.assertEqual(nuovo["wm"]["quant"], s["wm"]["quant"])
        self.assertEqual(nuovo["registrazioni"], s["registrazioni"])
        self.assertEqual(nuovo["numeri"], s["numeri"])
        self.assertEqual(nuovo["consegne"], s["consegne"])
        for t in nuovo["wm"]["compiti"]:
            self.assertEqual(t["confermato"], DATA_CORRETTA)
        for x, y in zip(nuovo["sped"]["colli"], s["sped"]["colli"]):
            self.assertEqual(x["data"], DATA_CORRETTA)
            self.assertEqual(x["sscc"], y["sscc"])
        self.assertEqual(prepara_rettifica(nuovo)[1], [])

    def test_date_miste(self):
        s = stato()
        s["wm"]["compiti"][0]["confermato"] = DATA_CORRETTA
        self.assertEqual(len(prepara_rettifica(s)[1]), 16)

    def test_rifiuta_trasporto(self):
        s = stato()
        s["sped"]["trasporti"].append({"numero": "1001"})
        with self.assertRaises(RettificaRifiutata):
            prepara_rettifica(s)

    def test_rifiuta_prelievo_parziale(self):
        s = stato()
        s["wm"]["compiti"][0]["qtaEff"] = 49
        with self.assertRaises(RettificaRifiutata):
            prepara_rettifica(s)

    def test_rifiuta_data_diversa(self):
        s = stato()
        s["wm"]["compiti"][0]["confermato"] = "2027-02-15"
        with self.assertRaises(RettificaRifiutata):
            prepara_rettifica(s)

    def test_rifiuta_caricato(self):
        s = stato()
        s["sped"]["colli"][0]["caricato"] = DATA_ERRATA
        with self.assertRaises(RettificaRifiutata):
            prepara_rettifica(s)

    def test_rifiuta_tariffa_intermedia(self):
        s = stato()
        s["wm"]["tariffeLogistica"] = [{"data": "2027-02-01"}]
        with self.assertRaises(RettificaRifiutata):
            prepara_rettifica(s)

    def test_rifiuta_consegna_spedita(self):
        s = stato()
        s["consegne"][0]["pgi"] = DATA_ERRATA
        with self.assertRaises(RettificaRifiutata):
            prepara_rettifica(s)

    def test_rifiuta_giacenza_incoerente(self):
        s = stato()
        s["wm"]["quant"][0]["qta"] = 49
        with self.assertRaises(RettificaRifiutata):
            prepara_rettifica(s)


if __name__ == "__main__":
    unittest.main()
