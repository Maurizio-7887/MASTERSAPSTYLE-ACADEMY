"""Report del lavoro di un allievo, calcolato dallo stato salvato del simulatore (lo stesso del backup JSON).

Il report non ricalcola la contabilità: legge le scritture del Libro Giornale dell'allievo e ne trae
saldi, bilancio di verifica, controlli formali e il confronto con i numeri attesi dell'esercizio.
"""
import json
from datetime import date
from collections import defaultdict, Counter

from .esercizi import ESERCIZI, attesi_esercizio
from .varianti_attesi import CASI_NUOVI

TECNICHE = {"CHIUSURA_CE", "CHIUSURA_SP", "APERTURA_SP", "EPILOGO", "RISULTATO", "RIAPERTURA"}


def _c(x):
    try:
        return round(float(x) * 100)
    except (TypeError, ValueError):
        return 0


def carica(dati):
    if isinstance(dati, dict):
        return dati.get("stato", dati)
    s = json.loads(dati or "{}")
    return s.get("stato", s) if isinstance(s, dict) else {}


class Lavoro:
    def __init__(self, stato):
        self.s = stato or {}
        self.regs = sorted(self.s.get("registrazioni") or [], key=lambda r: (r.get("data") or "", r.get("id") or 0))
        self.conti = {c["codice"]: c for c in self.s.get("pianoDeiConti") or []}
        self.stornate = {r["fi"]["stornoDi"] for r in self.regs if isinstance(r.get("fi"), dict) and r["fi"].get("stornoDi")}
        anni = ((self.s.get("fi") or {}).get("annual") or {}).get("years") or []
        self.anni_chiusi = {a.get("year"): a for a in anni}
        self.anno = (self.s.get("fi") or {}).get("annual", {}).get("activeYear") or 2026
        if self.anni_chiusi:
            self.anno = max(self.anni_chiusi)

    # ── saldi ──
    def apertura(self):
        """Saldi iniziali dell'azienda preesistente (versione completa), come FI.opening() del simulatore."""
        sp = self.s.get("statoPatrimonialeIniziale") or {}
        db_ = self.s.get("distintaBase") or {}
        valori = {"10": _c(sp.get("cassa0")), "11": _c(sp.get("clienti0")),
                  "12": _c((sp.get("magazzinoMP_kg0") or 0) * (db_.get("costoFerro") or 0)),
                  "13": _c((sp.get("magazzinoPF_unita0") or 0) * (sp.get("costoUnitarioPF0") or self.costo_std())),
                  "20": -_c(sp.get("fornitori0"))}
        netto = sum(valori.values())
        if netto:
            valori["32"] = -netto
        return {k: v for k, v in valori.items() if v}

    def saldi(self, fino=None, dal=None, tecniche=False, apertura=True):
        b = defaultdict(int)
        if apertura and not dal:
            for k, v in self.apertura().items():
                b[k] += v
        for r in self.regs:
            d = r.get("data") or ""
            if (fino and d > fino) or (dal and d < dal) or (not tecniche and r.get("tipo") in TECNICHE):
                continue
            for x in r.get("righe") or []:
                b[str(x.get("conto"))] += (1 if x.get("dareAvere") == "DARE" else -1) * _c(x.get("importo"))
        return b

    def saldo(self, conto, **kw):
        return self.saldi(**kw).get(conto, 0) / 100

    def tipo(self, conto):
        return (self.conti.get(conto) or {}).get("tipo", "")

    def nome(self, conto):
        return (self.conti.get(conto) or {}).get("nome", conto)

    # ── indicatori ──
    def costo_std(self):
        db_ = self.s.get("distintaBase") or {}
        centri = {str(c["id"]): c for c in self.s.get("centriDiCosto") or []}
        tot = (db_.get("kgFerro") or 0) * (db_.get("costoFerro") or 0)
        for op in db_.get("ciclo") or []:
            c = centri.get(str(op.get("centroCostoId"))) or {}
            ore = c.get("oreAnnuePreviste") or 0
            if ore:
                tot += (op.get("oreStandard") or 0) * ((c.get("costoPersonaleAnnuo") or 0) + (c.get("costoGeneraleAnnuo") or 0)) / ore
        return round(tot, 4)

    def economico(self, anno):
        b = self.saldi(dal=f"{anno}-01-01", fino=f"{anno}-12-31")
        return {k: v for k, v in b.items() if self.tipo(k) in ("COSTO", "RICAVO") and v}

    def risultato(self, anno, senza_imposte=False):
        e = self.economico(anno)
        return -sum(v for k, v in e.items() if not (senza_imposte and k == "56")) / 100

    def contratti(self):
        eventi = list((self.s.get("fiQuattro") or {}).get("events") or [])
        for r in self.regs:
            q = (r.get("fi") or {}).get("quattro") if isinstance(r.get("fi"), dict) else None
            if q and r.get("id") not in self.stornate:
                eventi.append(q)
        out = []
        for e in eventi:
            if e.get("kind") in ("FACTOR_START", "RIBA_PRESENT"):
                ref = (e.get("input") or {}).get("ref")
                chiuso = any(x.get("kind") in ("CONTRACT_CLOSE", "RIBA_UNPAID") and (x.get("input") or {}).get("contract") == ref for x in eventi)
                out.append({"ref": ref, "tipo": "RiBa" if e["kind"] == "RIBA_PRESENT" else "Factoring", "chiuso": chiuso,
                            "importo": float((e.get("input") or {}).get("amount") or 0)})
        return out

    def indicatori_lab(self):
        """Laboratori di produzione: numeri propri, più i campi generici del report."""
        s, lab = self.s, self.s.get("lab")
        periodo = lambda p: next((x for x in s.get("periodi") or [] if x.get("periodo") == p and not x.get("annullato")), None)
        somma = lambda p, k: round(sum((r.get(k) or 0) for r in (periodo(p) or {}).get("righe", [])), 2) if periodo(p) else None
        base = {"costituzione": "", "scritture": len(self.regs), "ultima_data": self.regs[-1]["data"] if self.regs else "", "anno": "",
                "utile": 0, "ires": 0, "banca_fine_anno": 0, "banca_finale": 0, "chiusura": "—",
                "varianze_61": self.saldo("61"), "ferro_finale": (s.get("giacenze") or {}).get("FERRO", 0)}
        if lab == "hmlv":
            st = s.get("strategie") or {}
            oc = s.get("ordiniCliente") or []
            lt = [(date.fromisoformat(c["consegne"][-1]["data"]) - date.fromisoformat(c["data"])).days for c in oc if c.get("consegne")]
            base.update({"strategie": "sì" if st.get("SL-PIEGA") == "70" and all(st.get(m) == "50" for m in ("TR-STD", "TR-ALTA", "TR-PED")) else "no",
                         "wip_novembre": somma("2026-11", "wip"), "costo_venduto": self.saldo("41"), "lead_time": max(lt) if lt else None,
                         "telai_scaffale": (s.get("giacenze") or {}).get("SL-PIEGA", 0), "wip_finale": self.saldo("15"),
                         "buffer_rifornito": "sì" if len([o for o in s.get("ordini") or [] if o.get("mat") == "SL-PIEGA"]) >= 2 else "no"})
        elif lab == "rem":
            b = s.get("budget") or {}
            piano = b.get("pianoMensile") or {}
            base.update({"budget_totale": b.get("totale", 0), "piano": "/".join(str(piano.get(m, "")) for m in ("TR-STD", "TR-ALTA", "TR-PED")),
                         "collettori": len(s.get("collettori") or {}), "wip_gennaio": somma("2027-01", "wip"), "varianze_gennaio": somma("2027-01", "varianza"),
                         "output_gennaio": somma("2027-01", "output"), "varianze_febbraio": somma("2027-02", "varianza"), "wip_finale": self.saldo("15")})
        elif lab == "ric":
            ric = s.get("ric") or {}
            quad, abb = ric.get("quadrati") or {}, ric.get("abbinati") or {}
            base.update({"ric_normalizza": "sì" if ric.get("normalizzato") else "no", "ric_scaricati": len(ric.get("scaricati") or {}),
                         "ric_quadrati": len(quad), "ric_abbinati": len(abb),
                         "ric_scostamento": (quad.get("06") or {}).get("scost"), "ric_azioni": "sì" if ric.get("azioni") else "no",
                         "ric_pratica": "chiusa" if ric.get("pratica") else "aperta"})
        elif lab == "mag":
            mag = s.get("mag") or {}
            ver = mag.get("verificati") or {}
            g, b = s.get("giacenze") or {}, s.get("bloccato") or {}
            base.update({"mag_caso1": "sì" if ver.get("1") or ver.get(1) else "no", "mag_tubo_libero": g.get("TUBO-30", 0), "mag_tubo_bloccato": b.get("TUBO-30", 0),
                         "mag_caso2": "sì" if ver.get("2") or ver.get(2) else "no", "mag_trstd": g.get("TR-STD", 0), "mag_cogs": self.saldo("41"),
                         "mag_caso3": "sì" if ver.get("3") or ver.get(3) else "no", "mag_ferro": g.get("FERRO", 0), "mag_wip": self.saldo("15")})
        elif lab == "var":
            ver = (s.get("var") or {}).get("verificati") or {}
            for n in range(1, 19):
                regs = [r for r in self.regs if r.get("caso") == n and r.get("operazione")]
                def saldo_caso(conto):
                    return round(sum((1 if x.get("dareAvere") == "DARE" else -1) * (x.get("importo") or 0)
                                     for r in regs for x in r.get("righe") or [] if x.get("conto") == conto), 2)
                chiusi = all(saldo_caso(c) == 0 for c in ("20","26","27.10","28","28.10","28.20","29","29.10"))
                base[f"var_caso{n}"] = "sì" if (ver.get(str(n)) or ver.get(n)) and len(regs) >= 2 and chiusi else "no"
                base[f"var_banca{n}"] = -saldo_caso("10") if regs else None
            # Verifica indipendente delle scritture, degli eventi e dei saldi dei nuovi casi.
            v = s.get("var") or {}
            fatte, eventi = v.get("fatte") or {}, v.get("eventi") or {}
            for c in CASI_NUOVI:
                n = c["n"]
                regs = [r for r in self.regs if r.get("caso") == n]
                saldi = defaultdict(int)
                for r in regs:
                    for x in r.get("righe") or []:
                        saldi[x.get("conto")] += (1 if x.get("dareAvere") == "DARE" else -1) * _c(x.get("importo"))
                def righe(r):
                    return Counter((x.get("conto"), x.get("dareAvere"), _c(x.get("importo"))) for x in r.get("righe") or [])
                def attese(rows):
                    return Counter((k, segno, _c(imp)) for k, segno, imp in rows)
                apertura = [r for r in regs if r.get("tipo") == "VAR_APERTURA"]
                ok = bool(ver.get(str(n)) or ver.get(n)) and len(apertura) == 1 and righe(apertura[0]) == attese(c["apertura"])
                ok = ok and len(regs) == 1 + sum(not o["evento"] for o in c["operazioni"])
                for o in c["operazioni"]:
                    ident = o["id"]
                    if o["evento"]:
                        e = eventi.get(ident) or {}
                        ok = ok and fatte.get(ident) == e.get("id") == "ev:" + ident and e.get("caso") == n and e.get("data") == o["data"] and e.get("documento") == o["doc"] and e.get("valori") == o["valori"]
                    else:
                        rr = [r for r in regs if r.get("operazione") == ident]
                        ok = ok and len(rr) == 1 and fatte.get(ident) == rr[0].get("id") and rr[0].get("data") == o["data"] and rr[0].get("documento") == o["doc"] and righe(rr[0]) == attese(o["righe"]) and rr[0].get("valori") == o["valori"] and (rr[0].get("iva") or []) == o["iva"] and (rr[0].get("cespite") or None) == o["cespite"]
                ok = ok and all(saldi[k] == _c(imp) for k, imp in c["saldi"].items()) and all(k in c["saldi"] or imp == 0 for k, imp in saldi.items())
                base[f"var_caso{n}"] = "sì" if ok else "no"
                base[f"var_saldo{n}"] = saldi[c["principale"]] / 100 if regs else None
                if c["prova"]:
                    base[f"var_tentativi{n}"] = (v.get("tentativi") or {}).get(str(n), 0)
        elif lab == "srv":
            # laboratorio Aziende di servizi: saldi per caso (le scritture portano il numero del caso)
            srv = s.get("srv") or {}
            ver = srv.get("verificati") or {}
            def sc_caso(n, conto):
                t = 0.0
                for r in self.regs:
                    if r.get("caso") == n:
                        for x in r.get("righe") or []:
                            if x.get("conto") == conto:
                                t += x["importo"] if x.get("dareAvere") == "DARE" else -x["importo"]
                return round(t, 2)
            base.update({"srv_caso1": "sì" if ver.get("1") or ver.get(1) else "no", "srv_ricavi_sal": -sc_caso(1, "44"),
                         "srv_acconti": -sc_caso(1, "19"), "srv_crediti": sc_caso(1, "11"),
                         "srv_caso2": "sì" if ver.get("2") or ver.get(2) else "no", "srv_risconto": sc_caso(2, "06"),
                         "srv_rateo": sc_caso(2, "05"), "srv_costo_canone": sc_caso(2, "54.70"),
                         "srv_caso3": "sì" if ver.get("3") or ver.get(3) else "no", "srv_ritenute": -sc_caso(3, "29.10"),
                         "srv_uscite_parcella": -sc_caso(3, "10"),
                         "srv_caso4": "sì" if ver.get("4") or ver.get(4) else "no", "srv_ricavi_noleggio": -sc_caso(4, "44.20"),
                         "srv_risconto_passivo": -sc_caso(4, "34"), "srv_fondo_amm": -sc_caso(4, "02.50"),
                         "srv_iva_noleggio": -sc_caso(4, "21")})
        elif lab == "erp":
            gen = "2027-01-31"   # gennaio: vendite e redditività · febbraio: costi del prodotto e Material Ledger
            cp = s.get("copa") or []
            def margini(dal, al):
                tot = lambda k: sum((r.get(k) or 0) for r in cp if dal <= (r.get("data") or "") <= al)
                netti = tot("ricaviLordi") - tot("scontiQuantita") - tot("scontiCliente") + tot("trasporti") + tot("abbuoni")
                mdc1 = round(netti - tot("costoVenduto") - tot("diffPrezzo"), 2)
                return round(netti, 2), mdc1, round(mdc1 - tot("provvigioni"), 2)
            netti, mdc1, mdc2 = margini("", gen)
            ordini = s.get("ordini") or []
            costing = s.get("costing") or {}
            prod = s.get("produzione") or []
            ml = next((c for c in costing.get("ml") or [] if c.get("periodo") == "2027-02"), None)
            lotto = next((c.get("v") for o in prod if o.get("materiale") == "TR-ALTA" for c in (o.get("liquidazione") or {}).get("categorie") or []
                          if str(c.get("cat", "")).startswith("Varianza di LOTTO")), None)
            base.update({"ordini_or": sum(1 for o in ordini if o.get("tipo") == "OR" and (o.get("data") or "") <= gen),
                         "acconti_chiusi": self.saldo("19", fino=gen), "ricavi_netti_copa": netti, "mdc1": mdc1, "mdc2": mdc2,
                         "crediti_clienti": self.saldo("11", fino=gen), "banca_finale": self.saldo("10", fino=gen),
                         "note_credito": sum(1 for f in s.get("fatture") or [] if f.get("tipo") in ("RE", "G2") and (f.get("data") or "") <= gen),
                         "std_tr_std": (s.get("materiali") or {}).get("TR-STD", {}).get("std"),
                         "rivalutazione": round(-self.saldo("64"), 2),
                         "pd_acquisti": round(sum(p.get("pd", 0) for p in s.get("mlPD") or [] if p.get("mat") == "FERRO" and (p.get("data") or "")[:7] == "2027-02"), 2),
                         "varianza_lotto": lotto,
                         "varianze_ordini": round(sum((o.get("liquidazione") or {}).get("varianza", 0) for o in prod), 2),
                         "ml_venduto": self.saldo("42"),
                         "prezzo_effettivo_ped": ((ml or {}).get("materiali") or {}).get("TR-PED", {}).get("prezzoEffettivo"),
                         "mdc1_febbraio": margini("2027-02-01", "2027-02-28")[1]})
            wm = s.get("wm") or {}
            quanti = [q for q in wm.get("quant") or [] if abs(q.get("qta") or 0) > 1e-9]
            tot_wm = {}
            for q in quanti:
                tot_wm[q["mat"]] = round(tot_wm.get(q["mat"], 0) + q["qta"], 3)
            giac = s.get("giacenze") or {}
            invs = wm.get("inventari") or []
            ubic = wm.get("ubicazioni") or {}
            base.update({"wm_attivo": "sì" if wm.get("attivo") else "no",
                         "compiti_confermati": sum(1 for t in wm.get("compiti") or [] if t.get("stato") == "confermato" and (t.get("confermato") or "") <= "2027-03-31"),
                         "udc_ferro": len({q.get("udc") or q.get("id") for q in quanti if q.get("mat") == "FERRO" and (ubic.get(q.get("ubic")) or {}).get("tipo") == "002"}),
                         "inventari_chiusi": sum(1 for d in invs if d.get("stato") == "chiuso"),
                         "riconte": sum(1 for d in invs for r in d.get("righe") or [] if r.get("riconta")),
                         "differenze_65_marzo": self.saldo("65", fino="2027-03-31"),
                         "differenze_65": self.saldo("65", fino="2027-04-30"),
                         "giacenza_tr_std": round(sum(m.get("qta") or 0 for m in s.get("movimenti") or [] if m.get("mat") == "TR-STD" and (m.get("data") or "") <= "2027-03-31"), 3),
                         "consegne_wm_uscite": sum(1 for c in s.get("consegne") or [] if c.get("wm") and c.get("pgi") and c["pgi"] <= "2027-04-30"),
                         "compiti_prelievo": sum(1 for t in wm.get("compiti") or [] if t.get("tipo") == "PICK" and t.get("stato") == "confermato" and (t.get("confermato") or "") <= "2027-04-30"),
                         "colli": sum(1 for x in (s.get("sped") or {}).get("colli") or [] if (x.get("data") or "") <= "2027-04-30"),
                         "peso_lordo": round(sum(x.get("pesoLordo") or 0 for x in (s.get("sped") or {}).get("colli") or [] if (x.get("data") or "") <= "2027-04-30"), 2),
                         "colli_maggio": sum(1 for x in (s.get("sped") or {}).get("colli") or [] if (x.get("data") or "") >= "2027-05-01"),
                         "trasporti_partiti": sum(1 for t in (s.get("sped") or {}).get("trasporti") or [] if t.get("partenza") and t["partenza"] <= "2027-04-30"),
                         "ddt": sum(1 for c in s.get("consegne") or [] if c.get("ddt") and (c.get("pgi") or "") <= "2027-04-30"),
                         "giacenza_tr_ped": round(sum(m.get("qta") or 0 for m in s.get("movimenti") or [] if m.get("mat") == "TR-PED" and (m.get("data") or "") <= "2027-04-30"), 3),
                         "giacenza_tr_ped_maggio": giac.get("TR-PED"),
                         "slotting": sum(1 for t in wm.get("compiti") or [] if t.get("tipo") == "TRASF" and "slotting" in (t.get("motivo") or "") and t.get("stato") == "confermato"),
                         "ondata_compiti": sum(len(o.get("compiti") or []) for o in wm.get("ondateRilasciate") or []),
                         "ondata_metri": sum(o.get("metriOnda") or 0 for o in wm.get("ondateRilasciate") or []),
                         "ondata_metri_ordine": sum(o.get("metriOrdine") or 0 for o in wm.get("ondateRilasciate") or []),
                         "rfid_letture": sum(1 for x in (s.get("sped") or {}).get("colli") or [] if x.get("rfid")),
                         "consegne_maggio": sum(1 for c in s.get("consegne") or [] if c.get("wm") and c.get("pgi") and (c.get("data") or "") >= "2027-05-01"),
                         "f110_totale": round(sum(r.get("totale") or 0 for r in (s.get("tes") or {}).get("pagamenti") or []), 2),
                         "righe_automatiche": sum(1 for e in (s.get("tes") or {}).get("estratti") or [] for r in e.get("righe") or [] if r.get("stato") == "abbinata in automatico"),
                         "estratto_completo": "sì" if (s.get("tes") or {}).get("estratti") and all(r.get("contabile") for e in s["tes"]["estratti"] for r in e.get("righe") or []) else "no",
                         "banca_15_06": self.saldo("10", fino="2027-06-15"),
                         "crediti_30_06": self.saldo("11", fino="2027-06-30"),
                         "netti_giugno": round(sum(c.get("netto") or 0 for c in (s.get("hr") or {}).get("cedolini") or [] if c.get("periodo") == "2027-06"), 2),
                         "costo_personale_giugno": round(self.saldo("80", fino="2027-06-30") + self.saldo("81", fino="2027-06-30") + self.saldo("82", fino="2027-06-30"), 2),
                         "irpef_giugno": round(sum(c.get("irpef") or 0 for c in (s.get("hr") or {}).get("cedolini") or [] if c.get("periodo") == "2027-06"), 2),
                         "fatture_valuta": len((s.get("fx") or {}).get("documenti") or []),
                         "utili_cambi": -self.saldo("66", fino="2027-07-31"),
                         "perdite_cambi": self.saldo("67", fino="2027-07-31"),
                         "perdita_valutazione": self.saldo("68", fino="2027-07-31"),
                         "iva_reverse_charge": round(sum(x.get("importo") or 0 for r in s.get("registrazioni") or [] if r.get("tipo") == "FATTURA_VALUTA" for x in r.get("righe") or [] if x.get("conto") == "14"), 2),
                         "f24_versato": round(sum(r["righe"][-1]["importo"] for r in s.get("registrazioni") or [] if r.get("tipo") == "F24"), 2),
                         "ricavi_servizi": -self.saldo("44", fino="2027-07-31"),
                         "fatture_stornate_ago": sum(1 for f in s.get("fatture") or [] if f.get("tipo") == "F2" and f.get("stornata") and (f.get("data") or "") >= "2027-08-01"),
                         "documenti_sdi": sum(1 for f in s.get("fatture") or [] if f.get("sdi")),
                         "nota_credito_td04": round(sum(f.get("totale") or 0 for f in s.get("fatture") or [] if f.get("tipo") == "G2" and f.get("sdi") and (f.get("data") or "") >= "2027-08-01"), 2),
                         "ordini_rilasciati_vkm1": sum(1 for o in s.get("ordini") or [] if (o.get("credito") or {}).get("stato") == "D"),
                         "rda_ordinate": sum(1 for r in s.get("rda") or [] if r.get("stato") == "ordinata"),
                         "seriali_presso_clienti": sum(1 for m in (s.get("seriali") or {}).values() for x in m.values() if x.get("stato") == "cliente"),
                         "ferro_colata_0816": round((((s.get("lotti") or {}).get("FERRO") or {}).get("COL-0816") or {}).get("qta") or 0, 2),
                         "tredicesima_dicembre": round(sum(c.get("tredicesima") or 0 for c in (s.get("hr") or {}).get("cedolini") or [] if c.get("periodo") == "2027-12"), 2),
                         "credito_usd_aperto": round(sum(d.get("importo") or 0 for d in (s.get("fx") or {}).get("documenti") or [] if d.get("lato") == "cliente" and not d.get("chiuso")), 2),
                         "quadratura_im_wm": ("sì" if wm.get("attivo") and all(abs(giac.get(m, 0) - tot_wm.get(m, 0)) < 1e-6 for m in giac) else "no")})
        if lab == "erp":
            wm = s.get("wm") or {}
            compiti = wm.get("compiti") or []
            g = s.get("giacenze") or {}
            base.update({
                "rw_compiti_aperti": sum(t.get("stato") == "aperto" for t in compiti),
                "rw_compiti_confermati": sum(t.get("stato") == "confermato" for t in compiti),
                "rw_ferro": g.get("FERRO", 0), "rw_std": g.get("TR-STD", 0),
                "rw_alta": g.get("TR-ALTA", 0), "rw_ped": g.get("TR-PED", 0),
                # prima parte: valori al 30/04/2027, così restano giusti anche dopo la seconda parte e la chiusura
                "rw_ferro_valore": self.saldo("12", fino="2027-04-30"), "rw_pf_valore": self.saldo("13", fino="2027-04-30"),
                "rw_cogs": round(self.saldo("41", fino="2027-04-30") + self.saldo("42", fino="2027-04-30"), 2),
                "rw_banca": self.saldo("10", fino="2027-04-30"), "rw_clienti": self.saldo("11", fino="2027-04-30"),
                "rw_fornitori": self.saldo("20", fino="2027-04-30"), "rw_were": self.saldo("22", fino="2027-04-30"),
                "rw_transito": self.saldo("18", fino="2027-04-30"),
                "rw_colli": len((s.get("sped") or {}).get("colli") or []),
                "rw_ddt": sum(bool(c.get("ddt")) for c in s.get("consegne") or []),
            })
            # seconda parte: saldi del 2027 senza i documenti di chiusura (che azzerano tutto al 31/12)
            def sc(conto, fino="2027-12-31"):
                t = 0
                for r in s.get("registrazioni") or []:
                    if (r.get("data") or "") > fino or r.get("chiusura") in ("epilogo", "stato patrimoniale", "riapertura"):
                        continue
                    for x in r.get("righe") or []:
                        if str(x.get("conto")) == conto:
                            t += (1 if x.get("dareAvere") == "DARE" else -1) * (x.get("importo") or 0)
                return round(t, 2)
            ch = s.get("chiusura") or {}
            iva = {x.get("periodo"): x for x in ch.get("iva") or []}
            chiuso = (s.get("chiusure") or {}).get("2027") or {}
            base.update({
                "rc_cespiti_netto": round(sc("01") + sc("02") + sc("03") + sc("04"), 2),
                "rc_ammortamenti": sc("50"),
                "rc_minusvalenza": sc("46"),
                "rc_ricavi_servizi": -sc("44"),
                "rc_oneri_factoring": sc("55"),
                "rc_iva_t1_versata": round((iva.get("2027-T1") or {}).get("saldo") or 0, 2) if (iva.get("2027-T1") or {}).get("versato") else 0,
                "rc_credito_iva": sc("14") + max(sc("25"), 0),
                "rc_ires": -sc("23"), "rc_irap": -sc("35"), "rc_anticipate": sc("17"),
                "rc_utile": round(chiuso.get("utile") or 0, 2),
                "rc_chiuso": "sì" if chiuso.get("risultato") and chiuso.get("chiusuraSP") else "no",
                "rc_riaperto": "sì" if chiuso.get("riapertura") else "no",
                "rc_banca_2028": round(sum((1 if x.get("dareAvere") == "DARE" else -1) * (x.get("importo") or 0) for r in s.get("registrazioni") or [] for x in r.get("righe") or [] if str(x.get("conto")) == "10"), 2),
            })
            # «Dicembre: dalla costituzione alla riapertura»: saldi del 2026 senza epilogo, chiusura e riapertura
            def s26(conto):
                return sc(conto, fino="2026-12-31")
            ch26 = (s.get("chiusure") or {}).get("2026") or {}
            base.update({
                "dc_costituzione": (s.get("costituzione") or {}).get("data") or "",
                "dc_capitale_versato": round(-s26("30") - s26("08"), 2),
                "dc_ordini_pp": sum(1 for o in s.get("produzione") or [] if (o.get("data") or "").startswith("2026-12")),
                # quantità al 31/12/2026: la guida prosegue nel 2027 (riapertura), quindi si tolgono i movimenti successivi
                "dc_scorte": "/".join(str(round(g.get(m, 0) - sum((x.get("qta") or 0) for x in s.get("movimenti") or []
                                                                  if x.get("mat") == m and (x.get("data") or "") > "2026-12-31")))
                                      for m in (("FERRO", "SL-TAGLIO", "TR-STD") if s.get("produzioneModello") == "wip-fasi-v1" else ("FERRO", "SL-TAGLIO", "SL-PIEGA", "TR-STD"))),
                "dc_rimanenze": round(s26("12") + s26("07") + s26("13"), 2),
                "dc_colli": sum(1 for c in (s.get("sped") or {}).get("colli") or [] if (c.get("data") or "") <= "2026-12-31"),
                "dc_rottamazione": s26("69"), "dc_differenza_inventario": s26("65"),
                # inventario periodico di fine anno: kg di ferro mancanti rettificati (movimento 711)
                "dc_ammanco_ferro": round(-sum((x.get("qta") or 0) for x in ((s.get("wm") or {}).get("registrazioni") or [])
                                               if x.get("mat") == "FERRO" and (x.get("data") or "") <= "2026-12-31"), 2),
                "dc_plusvalenza": -s26("45"), "dc_minusvalenza": s26("46"), "dc_sopravvenienza": -s26("84"),
                "dc_risconto": s26("06"), "dc_rateo": -s26("39"), "dc_ammortamenti": s26("50"),
                "dc_credito_iva": s26("14") + max(s26("25"), 0), "dc_ires": -s26("23"), "dc_irap": -s26("35"),
                "dc_utile": round(ch26.get("utile") or 0, 2),
                "dc_chiuso": "sì" if ch26.get("risultato") and ch26.get("chiusuraSP") else "no",
                "dc_riaperto": "sì" if ch26.get("riapertura") else "no",
                "dc_banca_31_12": s26("10"),
                # finanza (mutuo, ritenuta, cambiale, leasing, svalutazione crediti)
                "dc_mutuo": -s26("37.10"), "dc_interessi_mutuo": s26("74"), "dc_ritenuta": -s26("29.10"),
                "dc_bollo": s26("87"), "dc_leasing": s26("88"), "dc_svalutazione": s26("89"),
                # affitto del capannone: cauzione (09.20) e fitto di competenza 2026
                "dc_cauzione": s26("09.20"), "dc_fitto": s26("86"),
                # spese generali di dicembre (corriere, telefono, hotel, carburante, rappresentanza, manutenzione, registro)
                "dc_spese_generali": round(sum(s26(c) for c in ("57.10", "54.10", "54.40", "54.30", "54.50", "54.20", "87.10")), 2),
                "dc_rappresentanza": s26("54.50"), "dc_carburante": s26("54.30"),
                # operazioni 2027-2028 dopo il bilancio (capitoli 17-19): servono solo ai lavori che le contengono
                "d7_anticipi_sbf": -sc("36", fino="2028-12-31"), "d7_perdita_crediti": sc("62", fino="2028-12-31"),
                "d7_sopravvenienza_passiva": sc("85", fino="2028-12-31"), "d7_capitale_soci": -sc("30.20", fino="2028-12-31"),
                "d7_finanziamento_soci": -sc("37.20", fino="2028-12-31"), "d7_anticipi_dipendenti": sc("09.40", fino="2028-12-31"),
                "d7_carta": -sc("38.20", fino="2028-12-31"), "d7_fondo_garanzia": -sc("39.50", fino="2028-12-31"),
                "d7_acconti_ires": sc("17.10", fino="2028-12-31"), "d7_acconti_irap": sc("17.20", fino="2028-12-31"),
                "d7_erario_ires": -sc("23", fino="2028-12-31"), "d7_erario_irap": -sc("35", fino="2028-12-31"),
                "d7_sostitutiva_tfr": -sc("29.20", fino="2028-12-31"),
            })
            # «Dicembre in magazzino» (magazzinieri, senza ragioneria): solo quantità e documenti, nessun conto
            mov = s.get("movimenti") or []
            base.update({
                "dm_corso": "sì" if s.get("corsoMagazzino") == "dicembre-magazzino" and s.get("quizContabile") is False else "no",
                "dm_ferro_ricevuto": round(sum(o.get("entrato") or 0 for o in s.get("acquisti") or [] if o.get("materiale") == "FERRO"), 3),
                "dm_rottamato_kg": round(-sum(m.get("qta") or 0 for m in mov if m.get("tipo") == "555" and m.get("mat") == "FERRO"), 3),
                "dm_consegne_spedite": sum(1 for c in s.get("consegne") or [] if c.get("pgi")),
                "dm_differenza_kit": round(sum(m.get("qta") or 0 for m in mov if m.get("tipo") == "711" and m.get("mat") == "SL-TAGLIO"), 3),
                "dm_kit_deposito": round(sum(t.get("ricevuto") or 0 for t in wm.get("trasferimenti") or [] if t.get("a") == "D200" and t.get("arrivato")), 3),
            })
            # «Magazziniere 5.0: un mese di magazzino» (percorso logistico, gennaio 2027)
            def sg(conto):
                return sc(conto, fino="2027-01-31")
            base.update({
                "mg_percorso": s.get("percorso") or "",
                "mg_scorte": "/".join(str(round(g.get(m, 0))) for m in ("FERRO", "TR-STD", "TR-ALTA", "TR-PED")),
                "mg_valore_magazzino": round(sg("12") + sg("13"), 2),
                "mg_differenze_prezzo": sg("63"),
                "mg_rottamazioni": sg("69"),
                "mg_differenza_inventario": sg("65"),
                "mg_costo_venduto": sg("41"),
                "mg_colli": len((s.get("sped") or {}).get("colli") or []),
                "mg_ondate": len(wm.get("ondateRilasciate") or []),
                "mg_inventari_chiusi": sum(1 for d in wm.get("inventari") or [] if d.get("stato") == "chiuso"),
            })
            # «Pianificazione e forecast 2027»: il controller (KP06, BPC con V1 approvato e forecast F3, F6, F9)
            bpc = (s.get("costing") or {}).get("bpc") or {}
            def versione(cat, ver):
                return round(sum(sum(v or 0 for v in righe) for k, righe in (bpc.get("dati") or {}).items() if k.startswith(f"{cat}|{ver}|")), 2)
            cdc6 = ("4100", "4200", "4210", "4220", "4230", "4300")
            base.update({
                "pf_mesi_chiusi": (s.get("pianificazione") or {}).get("chiusi", 0),
                "pf_v1": versione("BUDGET", "V1"),
                "pf_v1_approvato": "sì" if bpc and all(((bpc.get("stato") or {}).get(f"BUDGET|V1|{c}") or {}).get("stato") == "approvato" for c in cdc6) and bpc.get("retract") else "no",
                "pf_energia_v1": "/".join(str(round(x)) for x in ((bpc.get("dati") or {}).get("BUDGET|V1|4200|54") or [])),
                "pf_actual_fino": bpc.get("actualFino") or 0,
                "pf_f3": versione("FORECAST", "F3"), "pf_f6": versione("FORECAST", "F6"), "pf_f9": versione("FORECAST", "F9"),
            })
            # «Dal piano alle varianze» (Executive Master COO): budget dei centri, LTP, tariffe, standard, varianze dell'ordine da 80 pezzi
            cpm, ocs = costing.get("cpm") or {}, next((o for o in s.get("produzione") or [] if o.get("materiale") == "TR-STD" and o.get("qta") == 80), {})
            var = {str(x.get("cat", "")): x.get("v") or 0 for x in (ocs.get("liquidazione") or {}).get("categorie") or []}
            per_causa = lambda *nomi: round(sum(v for k, v in var.items() if k.startswith(nomi)), 2)   # noqa: E731
            base.update({
                "cs_avvio": "sì" if s.get("corsoStandard") else "no",
                "cs_budget": round(sum(sum(x or 0 for x in r.values()) for r in ((cpm.get("piano") or {}).get("0") or {}).values()), 2),
                "cs_ltp": (cpm.get("volumi") or {}).get("TR-STD") or 0,
                "cs_tariffa": "/".join(f"{x:.2f}" for x in ((cpm.get("kspi") or {}).get("tariffe") or {}).values()),
                "cs_std": ((costing.get("stime") or {}).get("TR-STD") or {}).get("unitario") or 0,
                "cs_prezzo": round(sum(x.get("pd") or 0 for x in s.get("mlPD") or [] if x.get("mat") == "FERRO"), 2),
                "cs_quantita": per_causa("Quantità materiale"), "cs_ore": per_causa("Quantità attività — lavorazione"), "cs_lotto": per_causa("Varianza di LOTTO"),
                "cs_totale": round((ocs.get("liquidazione") or {}).get("varianza") or 0, 2),
                "cs_ml": "sì" if any(c.get("periodo") == "2027-02" for c in costing.get("ml") or []) else "no",
            })
            # «Executive Assistant»: il negozio di informatica Pixel & Bit, settembre-dicembre 2026 con chiusura e riapertura
            def se(conto):
                return sc(conto, fino="2026-12-31")
            ch26 = (s.get("chiusure") or {}).get("2026") or {}
            base.update({
                "ea_negozio": "sì" if s.get("negozio") else "no",
                "ea_costituzione": (s.get("costituzione") or {}).get("data") or "",
                "ea_capitale_versato": round(-se("30") - se("08"), 2),
                "ea_scorte": "/".join(str(round(g.get(m, 0))) for m in ("PC-UFF", "STAMP-LAS", "MON-24", "MOUSE", "CAVO-HDMI")),
                "ea_magazzino": se("13"),
                "ea_ricavi": -se("40"),
                "ea_costo_venduto": se("41"),
                "ea_fatture_sdi": sum(1 for f in s.get("fatture") or [] if f.get("sdi")),
                "ea_iva_liquidazioni": sum(1 for x in (s.get("chiusura") or {}).get("iva") or [] if str(x.get("periodo", "")).startswith("2026-")),
                "ea_costo_personale": round(se("80") + se("81") + se("82"), 2),
                "ea_ammortamenti": se("50"),
                "ea_risconto": se("06"),
                "ea_rateo": -se("39"),
                "ea_ires": -se("23"), "ea_irap": -se("35"),
                "ea_utile": round(ch26.get("utile") or 0, 2),
                "ea_banca_31_12": se("10"),
                "ea_riapertura": "sì" if ch26.get("riapertura") else "no",
                "ea_banca_finale": sc("10"),
            })
        return base

    def indicatori(self):
        if self.s.get("lab"):
            return self.indicatori_lab()
        a = self.anno
        fine = f"{a}-12-31"
        chiuso = self.anni_chiusi.get(a)
        utile = chiuso["snapshot"]["profit"] / 100 if chiuso and chiuso.get("snapshot") else self.risultato(a)
        e = self.economico(a)
        iva = sum((r.get("fi") or {}).get("fiscal", {}).get("net", 0) for r in self.regs
                  if r.get("tipo") == "LIQUIDAZIONE_IVA" and (r.get("data") or "").startswith(str(a)) and r.get("id") not in self.stornate) / 100
        ultima = self.regs[-1]["data"] if self.regs else ""
        return {
            "costituzione": (self.s.get("fi") or {}).get("costituzione") or "",
            "costo_std": round(self.costo_std(), 2),
            "capitale": -self.saldi().get("30", 0) / 100,
            "ordini_pp": len((self.s.get("pp") or {}).get("ordini") or []),
            "varianze_61": e.get("61", 0) / 100,
            "plusvalenze": -e.get("45", 0) / 100,
            "minusvalenze": e.get("46", 0) / 100,
            "iva_liquidata": iva,
            "ante_imposte": round(utile + e.get("56", 0) / 100, 2),
            "ires": e.get("56", 0) / 100,
            "utile": round(utile, 2),
            "banca_fine_anno": self.saldo("10", fino=fine),
            "chiusura": "sì" if chiuso and chiuso.get("reopened") else ("chiuso, non riaperto" if chiuso else "no"),
            "banca_finale": self.saldo("10"),
            "contratti_aperti": sum(1 for c in self.contratti() if not c["chiuso"]),
            "ultima_data": ultima,
            "anno": a,
            "scritture": len(self.regs),
        }

    def confronto(self, esercizio):
        es = ESERCIZI.get(esercizio) or ESERCIZI["libero"]
        ind = self.indicatori()
        righe = []
        for chiave, etichetta, atteso, tol in attesi_esercizio(esercizio, self.s):
            reale = ind.get(chiave)
            if tol is None:
                ok = str(reale) == str(atteso)
            else:
                try:
                    ok = abs(float(reale) - float(atteso)) <= tol + 1e-9
                except (TypeError, ValueError):
                    ok = False
            righe.append({"chiave": chiave, "etichetta": etichetta, "atteso": atteso, "reale": reale, "ok": ok,
                          "numero": tol is not None, "diff": (float(reale) - float(atteso)) if tol is not None and isinstance(reale, (int, float)) else None})
        return righe

    def controlli_formali(self):
        non_quadrate = []
        for r in self.regs:
            d = sum(_c(x.get("importo")) for x in r.get("righe") or [] if x.get("dareAvere") == "DARE")
            a = sum(_c(x.get("importo")) for x in r.get("righe") or [] if x.get("dareAvere") == "AVERE")
            if d != a:
                non_quadrate.append(r.get("id"))
        tot = self.saldi(tecniche=True)
        per_tipo = defaultdict(int)
        for r in self.regs:
            per_tipo[r.get("tipo") or "—"] += 1
        return {"non_quadrate": non_quadrate, "quadra": sum(tot.values()) == 0, "per_tipo": sorted(per_tipo.items()),
                "storni": len(self.stornate), "contratti": self.contratti()}

    def bilancio_verifica(self, fino=None):
        b = self.saldi(fino=fino)
        righe = []
        for k in sorted(b, key=lambda c: (len(c) > 2, c)):
            v = b[k]
            if v:
                righe.append({"conto": k, "nome": self.nome(k), "tipo": self.tipo(k), "dare": v / 100 if v > 0 else 0, "avere": -v / 100 if v < 0 else 0})
        return righe

    def giornale(self):
        out = []
        for r in self.regs:
            out.append({"id": r.get("id"), "data": r.get("data"), "descrizione": r.get("descrizione"), "tipo": r.get("tipo"),
                        "stornata": r.get("id") in self.stornate,
                        "righe": [{"conto": str(x.get("conto")), "nome": self.nome(str(x.get("conto"))), "segno": x.get("dareAvere"),
                                   "importo": float(x.get("importo") or 0)} for x in r.get("righe") or []]})
        return out


def report(dati, esercizio="libero"):
    w = Lavoro(carica(dati))
    ind = w.indicatori()
    confronto = w.confronto(esercizio)
    return {"indicatori": ind, "anno": w.anno, "confronto": confronto, "esatti": sum(1 for r in confronto if r["ok"]),
            "controlli": w.controlli_formali(), "verifica": w.bilancio_verifica(fino=f"{w.anno}-12-31"),
            "giornale": w.giornale(), "esercizio": ESERCIZI.get(esercizio, ESERCIZI["libero"])["titolo"]}


def _fmt(v, come=None):
    """Numeri all'italiana (1.234,50). Se il valore atteso (come) è un importo con decimali, anche l'altro si scrive con i decimali."""
    if isinstance(v, bool) or v is None:
        return "—" if v is None else ("sì" if v else "no")
    if isinstance(v, (int, float)):
        if not isinstance(come, float) and not isinstance(v, float):
            return str(int(v))
        return f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return str(v)


def esito_automatico(r, nome=""):
    """Correttore digitale: dal report di una consegna ricava un testo di correzione e una proposta di voto.
    Il testo è una BOZZA per il docente: non invia niente e non decide da solo. Il voto parte dai numeri esatti e si
    abbassa di un punto se le scritture non quadrano."""
    conf = r.get("confronto") or []
    tot, ok = len(conf), int(r.get("esatti") or 0)
    ctr = r.get("controlli") or {}
    non_quadrate = ctr.get("non_quadrate") or []
    quadra = bool(ctr.get("quadra", True)) and not non_quadrate
    righe = ["CORREZIONE AUTOMATICA — " + (r.get("esercizio") or "esercizio"), ""]
    if tot:
        righe.append(f"Numeri esatti: {ok} su {tot} ({round(100 * ok / tot)}%).")
    else:
        righe.append("Questo esercizio è libero: non ci sono numeri di controllo da confrontare.")
    righe.append("Scritture in partita doppia: " + ("tutte quadrate (Dare = Avere)." if quadra else
                 "ATTENZIONE, ci sono scritture che non quadrano" + (f" (documenti {', '.join(str(x) for x in non_quadrate)})" if non_quadrate else "") + "."))
    if ctr.get("storni"):
        righe.append(f"Storni effettuati: {ctr['storni']}.")
    giusti = [x for x in conf if x["ok"]]
    sbagliati = [x for x in conf if not x["ok"]]
    if giusti:
        righe += ["", "✓ GIUSTO"] + [f"  • {x['etichetta']}: {_fmt(x['reale'])}" for x in giusti]
    if sbagliati:
        righe += ["", "✗ DA RIVEDERE"]
        for x in sbagliati:
            riga = f"  • {x['etichetta']}: atteso {_fmt(x['atteso'])}, nel tuo lavoro {_fmt(x['reale'], x['atteso'])}"
            if x.get("numero") and x.get("diff") is not None:
                riga += f" (differenza {_fmt(x['diff'], x['atteso'])})"
            righe.append(riga)
        righe += ["", "Come rivedere: apri il mastrino del conto interessato, controlla il Dare/Avere dell'ultima scrittura e, se hai registrato male, "
                      "stornala da «Storni e annullamenti» (non si cancella) e rifai l'operazione."]
    voto = ""
    if tot:
        v = 10 * ok / tot - (0 if quadra else 1)
        v = max(0.0, min(10.0, round(v * 2) / 2))
        voto = (f"{v:g}".replace(".", ",")) + "/10"
        righe += ["", f"Valutazione proposta: {voto} (numeri esatti" + ("" if quadra else ", meno 1 punto per le scritture non quadrate") + ")."]
    righe += ["", "— Correzione generata dal correttore digitale e rivista dal docente. Commento del docente:", ""]
    return "\n".join(righe), voto

# ---------------------------------------------------------------------------
# Report Warehouse 5.0 — docente; usa soltanto fotografie e stati già salvati.
# ---------------------------------------------------------------------------

def report_w5_gennaio(uid):
    """44 passi verificati più tentativi, aiuti, tempo e riaperture docente."""
    from .db import (StatoLavoro, W5GennaioBase, W5GennaioTentativo,
                     W5GennaioRiapertura, Sessione, db)
    from .blueprints.warehouse5.january_v2_validators import stato_gennaio, passo
    from .blueprints.warehouse5.january_v2_step_routes import _riferimento_passo
    base = db.session.get(W5GennaioBase, uid)
    current = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
    if base is None or current is None:
        return {"errore": "Fotografia iniziale o gestionale non ancora disponibile",
                "totale": 44, "superati": 0, "passi": [], "tentativi": 0,
                "aiuti": 0, "tempo_collegamento_secondi": 0}
    try:
        prima, dopo = json.loads(base.base), json.loads(current.dati)
        if not isinstance(prima, dict) or not isinstance(dopo, dict):
            raise ValueError("invalid state")
    except (TypeError, ValueError):
        return {"errore": "I dati ERP non sono leggibili", "totale": 44,
                "superati": 0, "passi": []}
    quadro = stato_gennaio(prima, dopo)
    rows = (W5GennaioTentativo.query.filter_by(utente_id=uid)
            .order_by(W5GennaioTentativo.id).all())
    logs = {}
    for item in rows:
        rec = logs.setdefault(item.passo, {"tentativi": 0, "aiuti": 0,
                                           "ultimo": None})
        rec["tentativi"] += 1
        rec["aiuti"] += int(item.livello_aiuto > 0)
        rec["ultimo"] = item.data
    reopened = (W5GennaioRiapertura.query.filter_by(utente_id=uid)
                .order_by(W5GennaioRiapertura.id).all())
    count_reopens = {}
    for item in reopened:
        count_reopens[item.passo] = count_reopens.get(item.passo, 0) + 1
    for row in quadro["passi"]:
        p = passo(row["id"])
        before = _riferimento_passo(uid, p.id, prima)
        try:
            row["superato"] = bool(set(p.prova(dopo)) - set(p.prova(before)))
        except Exception:
            row["superato"] = False
        row.update(logs.get(p.id, {"tentativi": 0, "aiuti": 0, "ultimo": None}))
        row["riaperture"] = count_reopens.get(p.id, 0)
    quadro["superati"] = sum(int(x["superato"]) for x in quadro["passi"])
    quadro["tentativi"] = len(rows)
    quadro["aiuti"] = sum(int(x.livello_aiuto > 0) for x in rows)
    # Tempo realmente collegato all'Academy (può includere altri corsi).
    quadro["tempo_collegamento_secondi"] = int(
        db.session.query(db.func.coalesce(db.func.sum(Sessione.secondi_attivi), 0))
        .filter(Sessione.utente_id == uid).scalar() or 0
    )
    quadro["riaperture"] = len(reopened)
    return quadro
