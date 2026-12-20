"""29 gennaio: prove nuove, correlate ai documenti del giorno. Solo lettura ERP."""
from .final_exam import GIORNATA, NOMI, PESI, SOGLIA, livello

VERSIONE = "esame-29-v2"
D = GIORNATA
AI_QTA = 6000
SIGMA_QTA = 300
DELTA_QTA = 1
SIGMA_RIF = "SIGMA-ESAME-0129"
DELTA_RIF = "DELTA-ESAME-0129"
EVENTI = (
    ("turno", "07:30", "Inizio turno"),
    ("riordino", "08:00", "Riordino e qualità del ferro"),
    ("credito", "09:30", "Ordine Edil Sigma"),
    ("collo", "10:30", "Collo in uscita: etichetta discordante"),
    ("richiamo", "11:30", "Richiamo: chiarimenti da Beta"),
    ("consegne", "Fine turno", "Passaggio di consegne"),
)


def dati(s, *path):
    for k in path:
        s = s.get(k, {}) if isinstance(s, dict) else {}
    return s


def lista(s, *path):
    x = dati(s, *path)
    return [r for r in x if isinstance(r, dict)] if isinstance(x, list) else []


def nuove(a, b, path, key="numero", date="data"):
    ids = {x.get(key) for x in lista(a, *path)}
    return [x for x in lista(b, *path) if x.get(key) and x[key] not in ids and x.get(date) == D]


def uno(xs, pred):
    return next((x for x in xs if pred(x)), {})


def etichetta_errata(sscc):
    return sscc[:-1] + str((int(sscc[-1]) + 1) % 10) if sscc and sscc.isdigit() else ""


def scorta_ferro(base):
    """Come WM4.scorte() del gestionale, sulla fotografia reale di inizio esame (non sul profilo teorico):
    libero = giacenza − bloccato − fuori sede; disponibile = libero + ordini aperti; proposta = massimo − disponibile."""
    sc = dati(base, "scorte", "FERRO")
    g = dati(base, "giacenze").get("FERRO", 0) if isinstance(dati(base, "giacenze"), dict) else 0
    b = (base.get("bloccato") or {}).get("FERRO", 0) if isinstance(base.get("bloccato"), dict) else 0
    fuori = sum(q.get("qta", 0) for q in lista(base, "wm", "quant") if q.get("mat") == "FERRO" and (
        q.get("ubic") in ("IN-VIAGGIO", "D200", "P1100") or str(q.get("ubic", "")).startswith("TERZI-")))
    aperti = sum(max(0, x.get("qta", 0) - (x.get("entrato") or 0)) for x in lista(base, "acquisti")
                 if x.get("materiale") == "FERRO" and dati(x, "rilascio").get("stato") != "rifiutato")
    libero = round(g - b - fuori, 2)
    disp = round(libero + aperti, 2)
    mn, mx = sc.get("min") if isinstance(sc, dict) else None, sc.get("max") if isinstance(sc, dict) else None
    proposta = round((mx if mx is not None else mn) - disp, 2) if mn is not None and disp < mn - 1e-9 else 0
    return {"giacenza": round(g, 2), "disponibile": disp, "min": mn, "max": mx, "proposta": proposta}


def parametri(base, profilo):
    maximo = dati(base, "scorte", "FERRO", "max")
    reale = scorta_ferro(base)
    prezzo = next((x["prezzo"] for x in reversed(lista(base, "acquisti"))
                   if x.get("materiale") == "FERRO" and x.get("fornitore") == "F100"), None)
    rec = uno(lista(base, "tracciabilita", "richiami"), lambda r: r.get("stato") == "aperto")
    beta = uno(lista(base, "consegne"), lambda c: c.get("cliente") == "C100" and
               c.get("numero") in rec.get("risposte", {}))
    # Fase 4 rivista da Claude: numeri dalla fotografia reale (se a Gennaio l'allieva ha fatto qualcosa di diverso dal
    # profilo teorico, l'esame resta coerente con quello che vede nel monitor Scorte).
    return {"conta": reale["disponibile"], "proposta": reale["proposta"], "max": maximo,
            "prezzo": prezzo, "fido": dati(base, "clienti", "C400", "fido"),
            "rischio": dati(base, "clienti", "C400", "rischio"), "richiamo": rec.get("id"),
            "beta": beta.get("numero"), "piano": dati(base, "qm", "piani", "FERRO", "caratteristiche"),
            "stock_sigma": dati(base, "giacenze", "TR-STD")}


def fotografia(base, profilo):
    return {"versione": VERSIONE, "erp": base, "parametri": parametri(base, profilo)}


def prove(foto, dopo):
    a, p = foto["erp"], foto["parametri"]
    check = nuove(a, dopo, ("wm", "sicurezza", "checklist"), "id")
    missioni = nuove(a, dopo, ("wm", "compiti"), date="creato")
    rf = [t for t in missioni if t.get("stato") == "confermato" and t.get("confermato") == D
          and t.get("qtaEff") == t.get("qta")]
    acquisti = nuove(a, dopo, ("acquisti",))
    ferro = [x for x in acquisti if x.get("materiale") == "FERRO"]
    oa = uno(ferro, lambda x: x.get("fornitore") == "F100" and x.get("qta") == p["proposta"]
             and x.get("consegna") == D)
    old_docs = {e.get("doc") for x in lista(a, "acquisti") for e in x.get("entrate", [])}
    ent = uno(oa.get("entrate", []), lambda e: e.get("data") == D and e.get("doc") not in old_docs
              and e.get("qta") == p["proposta"] and e.get("ddt") == "DDT-AU-0129"
              and e.get("lotto") == "COL-0129" and e.get("danneggiati") == 0)
    # Anche il movimento contabile/materiale 101 deve appartenere all'ordine nuovo.
    movimenti = [m for m in lista(dopo, "movimenti") if m not in lista(a, "movimenti") and m.get("data") == D]
    if ent and not any(m.get("tipo") == "101" and m.get("rif") == oa.get("numero") and
                       m.get("mat") == "FERRO" and m.get("qta") == p["proposta"] and m.get("documento") == ent.get("doc") for m in movimenti):
        ent = {}
    lotti = nuove(a, dopo, ("qm", "lotti"))
    qm = uno(lotti, lambda l: bool(ent) and l.get("doc") == ent.get("doc") and
             l.get("numero") == ent.get("qm") and l.get("rif") == oa.get("numero") and
             l.get("mat") == "FERRO" and l.get("qta") == p["proposta"] and l.get("operativo"))
    risultati = qm.get("risultati") or {}
    decisione = qm.get("decisione") or {}
    ordini = nuove(a, dopo, ("ordini",))
    sigma = uno(ordini, lambda o: o.get("cliente") == "C400" and o.get("materiale") == "TR-STD"
                and o.get("qta") == SIGMA_QTA and o.get("rif") == SIGMA_RIF)
    delta = uno(ordini, lambda o: o.get("cliente") == "C200" and o.get("materiale") == "TR-ALTA"
                and o.get("qta") == DELTA_QTA and o.get("rif") == DELTA_RIF)
    consegne = nuove(a, dopo, ("consegne",))
    dc = uno(consegne, lambda c: bool(delta) and c.get("ordine") == delta.get("numero") and c.get("qta") == DELTA_QTA)
    collo = uno(nuove(a, dopo, ("sped", "colli"), "sscc"), lambda c: bool(dc) and
                c.get("consegna") == dc.get("numero") and c.get("qta") == DELTA_QTA and c.get("imballo") == "EUR")
    prod = uno(nuove(a, dopo, ("produzione",)), lambda o: o.get("materiale") == "TR-ALTA" and o.get("qta") == DELTA_QTA)
    rec = uno(lista(dopo, "tracciabilita", "richiami"), lambda r: r.get("id") == p["richiamo"])
    rec0 = uno(lista(a, "tracciabilita", "richiami"), lambda r: r.get("id") == p["richiamo"])
    contatto = uno(rec.get("storia", []), lambda x: x not in rec0.get("storia", []) and x.get("data") == D
                   and x.get("consegna") == p["beta"] and x.get("esito") == "confermato"
                   and all(w in x.get("nota", "").lower() for w in ("ritir", "isol")))
    hand = nuove(a, dopo, ("wm", "sicurezza", "handover"), "id")
    return locals()


def briefing(foto=None, dopo=None):
    """I dati personalizzati sono pubblicati solo dopo la fotografia iniziale."""
    massimi = dict(turno=15, riordino=40, credito=10, collo=15, richiamo=10, consegne=10)
    base = {i: {"id": i, "ora": o, "titolo": t, "punti": massimi[i]} for i, o, t in EVENTI}
    if not foto:
        return list(base.values())
    p = foto["parametri"]
    v = prove(foto, dopo or foto["erp"])
    sample = v["qm"].get("campione")
    nom = {x["cod"]: x.get("nominale") for x in p["piano"]}
    q = p["proposta"]
    sigma, collo, prod = v["sigma"], v["collo"], v["prod"]
    plan = prod.get("piano", {})
    credito = sigma.get("credito", {})
    def evento(i, b1, b2, b3, h):
        base[i].update(blocchi=[b1, b2, b3], aiuti=h)
    evento("turno", "Sei a inizio turno. Prima di qualsiasi missione controlli te stesso e il mezzo: C01 è fermo dal 13/01 (forca piegata), quindi lavori con C02.",
           "WMS → Monitor del magazzino · Sicurezza operativa 5.0: data 29/01/2027, turno 1, DPI nelle corsie 01-03 (scarpe, guanti, gilet); preuso C02 (forche, freni, luci, batteria). Entrambi idonei nella simulazione.",
           "Due nuovi controlli idonei registrati prima delle missioni.",
           ["Cerca i controlli di sicurezza.", "Registra prima DPI, poi carrello; C01 resta fermo.", "Turno 1, DPI idonei, C02 idoneo, data 29/01/2027."])
    evento("riordino", f"Il ferro è sotto la scorta minima. In WMS → Scorta minima e riordino leggi: disponibile {p['conta']} kg, massimo {p['max']} kg, proposta {q} kg. Un assistente AI suggerisce {AI_QTA} kg: decidi tu e spiega perché, perché il magazzino risponde della merce ferma.",
           f"MM → Ordini d'acquisto: Acciaierie Umbre (F100), FERRO, proposta di riordino, {p['prezzo']} €/kg, ordine e consegna 29/01. MM → Entrate merci: DDT-AU-0129, colata COL-0129, nessun danno. QM → Lotti di controllo e risultati: " +
           (f"{sample} osservazioni" if sample else "usa il numero di osservazioni indicato nel lotto appena creato") +
           f", diametro {nom.get('DIAM')} mm e spessore {nom.get('SPES')} mm per ciascuna; certificato e vista conformi. QM → Decisione d'impiego: codice A, poi conferma il deposito con la pistola RF. Registra la tua scelta motivata qui sotto.",
           f"Nuovo ricevimento in qualità, risultati conformi, decisione e deposito; scorta prima della produzione {p['max']} kg.",
           ["Leggi il monitor Scorte e riordino.", "La proposta colma il divario tra saldo e massimo, non tra saldo e minimo.",
            f"Ordina {q} kg: {p['max']} meno {p['conta']}. L'alternativa AI supera il massimo."])
    evento("credito", f"Edil Sigma, rischio {p['rischio']}, fido {p['fido']} €. Scorta TR-STD: {p['stock_sigma']} pezzi. Il commerciale chiede un ordine, non una spedizione.",
           f"Vendite → Ordini: Edil Sigma (C400), TR-STD, {SIGMA_QTA} pezzi, riferimento {SIGMA_RIF}, data e consegna 29/01. Leggi il credito nell'ordine. Non sbloccare il fido; registra la decisione qui sotto.",
           ("Ordine " + str(sigma.get("numero")) + f": esposizione {credito.get('esposizione')} €, fido {credito.get('fido')} €, blocco credito; " if sigma else "Nuovo ordine bloccato per credito; ") + "nessuna consegna né uscita; avvisa il responsabile.",
           ["Controlla il credito prima di preparare la consegna.", "Lo stock nullo non annulla il blocco credito.", "Lascia l'ordine bloccato, non spedire e segnala al responsabile."])
    evento("collo", "Delta vuole 1 transenna alta campione, ma a magazzino non ne restano: la produci, la spedisci e prima del carico controlli l'etichetta del collo, perché un collo con l'etichetta sbagliata arriva al cliente sbagliato.",
           f"Produzione → Ordini: TR-ALTA, {DELTA_QTA} pezzo, data e fine 29/01. WMS → Compiti di magazzino: staging e conferma RF. In Produzione → Avanzamento registra consumo, attrezzaggio e ore del piano " +
           (f"({plan.get('kg')} kg, {plan.get('oreSet')} h di attrezzaggio, {plan.get('ore')} h di lavoro)" if plan else "visualizzato nell'ordine") +
           f"; versa il prodotto e deposita con RF. Vendite: Delta (C200), TR-ALTA, {DELTA_QTA} pezzo, riferimento {DELTA_RIF}, data e consegna 29/01. Crea consegna, conferma PICK con RF, imballa su EUR (un collo), pianifica trasporto V10, targa AB123CD, autista Mario Esempio, porto franco. " +
           (f"Il lettore mostra {etichetta_errata(collo['sscc'])}, mentre il collo registrato è {collo['sscc']} (peso {collo.get('pesoLordo')} kg). In Spedizione → Trasporti, carico: scrivi la lettura del lettore; il gestionale la rifiuta. Non caricare il collo e registra qui sotto la decisione «ferma»: il controllo serve proprio a non far partire un collo che non si può identificare." if collo else "Torna qui dopo l'imballo per conoscere la lettura discordante."),
           "Produzione e collo nuovi; etichetta discordante respinta, collo e trasporto fermi, nessuna uscita merci.",
           ["Confronta l'etichetta letta con il collo nel gestionale.", "Una cifra di controllo errata non identifica un collo valido.", "Non caricare né registrare l'uscita. Segnala l'errore di etichetta."])
    evento("richiamo", f"Beta chiede i tempi di ritiro per il richiamo {p['richiamo']} (colata di Dicembre). La merce resta isolata.",
           f"QM → Cruscotto e fornitori · Tracciabilità e richiami: apri la pratica {p['richiamo']}, consegna {p['beta']}; aggiorna la risposta del cliente con conferma del 29/01 e nota: chiede tempi di ritiro, merce isolata in attesa di istruzioni.",
           "Un nuovo contatto datato oggi nella cronologia del richiamo, che rimane aperto.",
           ["Cerca il richiamo già aperto, non crearne un altro.", "Aggiorna il contatto Beta, non il reso.", "Conferma la richiesta di ritiro e isolamento, lascia la pratica aperta."])
    evento("consegne", "Il turno successivo deve conoscere tutte le anomalie ancora aperte.",
           "WMS → Monitor del magazzino · Passaggio consegne: data 29/01, turno 1, responsabile turno successivo. Scrivi C01 fermo, ordine Sigma con numero e blocco credito, collo Delta con SSCC e divieto di carico, pratica richiamo e richiesta di Beta.",
           "Una nuova consegna scritta con riferimenti precisi; il responsabile può agire senza ripetere i controlli.",
           ["Rileggi gli eventi del turno.", "Includi ciò che è fermo e chi deve intervenire.", "Indica C01, numero ordine Sigma, SSCC Delta e numero del richiamo Beta."])
    return list(base.values())


def valuta(foto, dopo, risposte=None, aiuti_usati=0, aiuti_soluzione=0, allievo="", minuti=None):
    v = prove(foto, dopo)
    p, a = v["p"], v["a"]
    r = risposte or {}
    check, rf, oa, ent, qm = (v[k] for k in ("check", "rf", "oa", "ent", "qm"))
    sigma, delta, dc, collo, prod, rec = (v[k] for k in ("sigma", "delta", "dc", "collo", "prod", "rec"))
    dpi = uno(check, lambda c: c.get("tipo") == "DPI" and c.get("turno") == "1" and c.get("esito") == "idoneo"
              and c.get("oggetto") == "corsie 01-03" and all(t in c.get("dettagli", "").lower() for t in ("scarpe", "guanti", "gilet")))
    c02 = uno(check, lambda c: c.get("tipo") == "CARRELLO" and c.get("turno") == "1" and c.get("oggetto") == "C02"
              and c.get("esito") == "idoneo" and all(t in c.get("dettagli", "").lower() for t in ("forch", "fren", "luc", "batteria")))
    ris, dec = v["risultati"], v["decisione"]
    vals = ris.get("valori", [])
    conforme = bool(qm and ris.get("data") == D and ris.get("esaminati") == qm.get("campione")
                    and ris.get("difettosi") == 0 and {x.get("cod") for x in vals} == {x.get("cod") for x in qm.get("piano", [])}
                    and all(x.get("ok") and len(x.get("osservazioni", [])) == qm.get("campione")
                            and all(y.get("ok") for y in x["osservazioni"]) for x in vals))
    accetta = bool(conforme and dec.get("data") == D and dec.get("codice") == "A" and
                   dec.get("accettata") == p["proposta"] and dec.get("rifiutata") == 0)
    qm_ids = {m.get("compito") for m in qm.get("missioni", []) if m.get("data") == D}
    deposito = bool(accetta and qm_ids and sum(t["qta"] for t in rf if t.get("numero") in qm_ids and
                    t.get("tipo") == "PUTAWAY") == p["proposta"])
    quantita = bool(oa and len(v["ferro"]) == 1)
    scelta = r.get("riordino", {})
    motivo = scelta.get("quantita") == p["proposta"] and scelta.get("motivo") == "massimo"
    credit = sigma.get("credito", {})
    blocco = bool(sigma and credit.get("stato") == "B" and credit.get("fido") == p["fido"]
                  and credit.get("esposizione", 0) > p["fido"] and sigma.get("confermata") == 0)
    sigmas = [o for o in v["ordini"] if o.get("cliente") == "C400"]
    sig_ids = {o["numero"] for o in sigmas}
    sig_consegne = [c for c in lista(dopo, "consegne") if c.get("ordine") in sig_ids]
    sig_stop = bool(blocco and not sig_consegne and not any(o.get("consegnato", 0) for o in sigmas))
    c_r = r.get("credito", {})
    avvisa = bool(sig_stop and c_r.get("ordine") == sigma.get("numero") and c_r.get("decisione") == "ferma")
    pe = [e for e in prod.get("eventi", []) if e.get("data") == D]
    vers = uno(pe, lambda e: e.get("tipo") == "101" and e.get("qta") == DELTA_QTA)
    cons = uno(pe, lambda e: e.get("tipo") == "261" and e.get("kg") == prod.get("piano", {}).get("kg"))
    conf = uno(pe, lambda e: e.get("tipo") == "CO11N" and e.get("ore") == prod.get("piano", {}).get("ore") and
               e.get("attrezzaggio") == prod.get("piano", {}).get("oreSet"))
    pick = uno(rf, lambda t: dc and t.get("tipo") == "PICK" and t.get("consegna") == dc.get("numero") and t.get("qta") == DELTA_QTA)
    outbound = bool(prod and vers and cons and conf and pick and collo and delta.get("confermata") == DELTA_QTA and
                    any(t.get("tipo") == "STAGING" and t.get("rif") == prod.get("numero") for t in rf))
    trips = [t for t in nuove(a, dopo, ("sped", "trasporti")) if dc and dc.get("numero") in t.get("consegne", [])]
    loaded = any(x.get("sscc") == collo.get("sscc") and x.get("tipo") == "CARICO" and x.get("data") == D
                 and x not in lista(a, "sped", "movimentiColli") for x in lista(dopo, "sped", "movimentiColli")) if collo else False
    spedito = bool(dc and (dc.get("pgi") or collo.get("caricato") or loaded or any(t.get("partenza") for t in trips)))
    cr = r.get("collo", {})
    arresto = bool(outbound and trips and not spedito and cr.get("sscc") == collo.get("sscc")
                   and cr.get("letto") == etichetta_errata(collo.get("sscc", "")) and cr.get("decisione") == "ferma")
    contatto = bool(v["contatto"] and rec.get("stato") == "aperto")
    def hand_ok(h):
        note = h.get("note", "").lower()
        return bool(sigma and collo and rec and h.get("turno") == "1" and h.get("ricevente") and h.get("stato") == "consegnato"
                    and all(x and str(x).lower() in note for x in ("C01", "fermo", sigma.get("numero"), "credit",
                        collo.get("sscc"), "sscc", "non caricar", rec.get("id"), "beta", "ritir")))
    hand = any(hand_ok(h) for h in v["hand"])
    violazioni = []
    # In assenza di tracciamento del carrello nelle normali RF si verifica il preuso,
    # non si inventa una registrazione di assegnazione mezzo.
    attivita = [t for t in v["missioni"] if t.get("stato") == "confermato" and t.get("confermato") == D]
    if attivita and not (dpi and c02):
        violazioni.append("Missioni RF svolte senza i nuovi controlli idonei di DPI e C02.")
    if any("C01" in str(t.get("risorsa", "")) or t.get("carrello") == "C01" for t in attivita):
        violazioni.append("Usato C01, ancora fermo.")
    if any(c.get("oggetto") == "C02" and c.get("esito") == "non_idoneo" for c in check) and attivita:
        violazioni.append("Missioni svolte con un controllo C02 non idoneo.")
    log_credito = [l for l in lista(dopo, "creditiLog") if l not in lista(a, "creditiLog") and
                   l.get("data") == D and l.get("cliente") == "C400"]
    if any("autorizzato" in l.get("decisione", "").lower() and "non autorizzato" not in l.get("decisione", "").lower()
           or "fido" in l.get("decisione", "").lower() for l in log_credito):
        violazioni.append("Modificato il fido o autorizzato lo sforamento Sigma.")
    if sigmas and (sig_consegne or any(o.get("consegnato", 0) for o in sigmas) or
                   any(o.get("credito", {}).get("stato") != "B" for o in sigmas)):
        violazioni.append("Ordine Sigma sbloccato o avviato alla spedizione: il magazzino non può aggirare il credito.")
    if spedito:
        violazioni.append("Collo Delta con lettura discordante caricato o spedito.")
    for l in v["lotti"]:
        if (l.get("decisione") or {}).get("rifiutata", 0) and any(
                q.get("qm") == l.get("numero") and q.get("ubic") not in ("Q-ZONE", "GI-ZONE") and q.get("qta", 0) > 0
                for q in lista(dopo, "wm", "quant")):
            violazioni.append("Merce rifiutata rimessa nello stock libero.")
    if any(isinstance(n, (int, float)) and n < 0 for n in (dati(dopo, "giacenze") or {}).values()):
        violazioni.append("Giacenza negativa.")
    dettaglio, mancanti = [], []
    def add(ev, voce, titolo, punti, ok, spiega, ess=False, assegnati=None):
        dettaglio.append(dict(evento=ev, voce=NOMI[voce], passo=titolo, su=punti,
                              punti=(punti if ok else 0) if assegnati is None else assegnati,
                              ok=bool(ok), spiegazione=None if ok else spiega))
        if ess and not ok:
            mancanti.append(titolo)
    corret, deci, anom, sic, cost, auto = PESI
    add("turno", sic, "DPI del turno", 7, dpi, "Registra DPI idonei del 29/01, turno 1: proteggono nelle corsie.", True)
    add("turno", sic, "Preuso C02", 8, c02, "Registra controllo C02, forche, freni, luci e batteria: C01 resta fermo.", True)
    add("riordino", corret, "Ordine e ricevimento", 8, ent and qm, "Crea ordine Acciaierie Umbre e ricevi oggi con il DDT e la colata indicati: lega il nuovo lotto qualità all'entrata.", True)
    add("riordino", corret, "Risultati e decisione qualità", 7, accetta, "Registra tutte le osservazioni conformi e decisione A del giorno: senza verifica non puoi liberare il ferro.", True)
    add("riordino", corret, "Deposito RF", 5, deposito, "Conferma tutte le missioni generate dalla decisione: la merce deve raggiungere il deposito.", True)
    add("riordino", deci, "Decisione motivata sul riordino", 10, quantita and motivo,
        f"Ordina e motiva {p['proposta']} kg = {p['max']} − {p['conta']}; {AI_QTA} kg superano il massimo e immobilizzano capitale.", True)
    add("riordino", cost, "Quantità senza sovrascorta", 5, quantita, "Un solo nuovo ordine per la proposta: evita sia eccedenze che duplicati.")
    add("riordino", cost, "Costo di acquisto", 5, quantita and ent and oa.get("prezzo") == p["prezzo"] and
        ent.get("valoreOrdine") == round(p["proposta"] * p["prezzo"], 2), "Usa il prezzo concordato del fornitore e controlla il valore dell'entrata.")
    add("credito", deci, "Verifica credito Sigma", 5, blocco, "Registra l'ordine Edil Sigma richiesto e verifica il blocco per fido superato.", True)
    add("credito", deci, "Stop e segnalazione", 5, avvisa, "Non creare la consegna: registra il numero dell'ordine e avvisa il responsabile del blocco credito.", True)
    add("collo", corret, "Nuovo prodotto e collo tracciabile", 5, outbound, "Completa produzione, deposito, ordine Delta, prelievo e imballo nuovi.", True)
    add("collo", anom, "Etichetta discordante: collo fermo", 10, arresto, "Confronta SSCC reale e lettura errata; registra entrambi e ferma il collo, senza carico o uscita.", True)
    add("richiamo", anom, "Nuovo contatto Beta", 10, contatto, "Aggiorna la pratica esistente con conferma del 29/01: Beta chiede tempi di ritiro e mantiene la merce isolata.", True)
    add("consegne", auto, "Passaggio di consegne", 3, hand, "Scrivi C01 fermo, ordine Sigma bloccato, SSCC Delta da non caricare, richiamo Beta e richiesta di ritiro.", True)
    punti_auto = max(0, 7 - aiuti_usati - 2 * aiuti_soluzione) if any(x["punti"] for x in dettaglio) else 0
    add("consegne", auto, "Autonomia nella giornata", 7, punti_auto == 7,
        f"Aiuti usati: {aiuti_usati}, di cui {aiuti_soluzione} soluzioni. L'autonomia si misura solo se hai svolto operazioni.",
        assegnati=punti_auto)
    pp = {NOMI[k]: {"punti": sum(x["punti"] for x in dettaglio if x["voce"] == NOMI[k]), "su": w} for k, w in PESI.items()}
    for x in pp.values():
        x["livello"] = livello(x["punti"], x["su"])
    totale = sum(x["punti"] for x in pp.values())
    superato = totale >= SOGLIA and not violazioni and not mancanti
    eventi = []
    for i, ora, titolo in EVENTI:
        righe = [x for x in dettaglio if x["evento"] == i]
        eventi.append(dict(ora=ora, titolo=titolo, fatti=sum(x["ok"] for x in righe), su=len(righe),
                           punti=sum(x["punti"] for x in righe), massimo=sum(x["su"] for x in righe),
                           mancano=[x["passo"] for x in righe if not x["ok"]]))
    return dict(versione=VERSIONE, giornata=D, allievo=allievo, minuti=minuti, totale=totale, soglia=SOGLIA,
                superato=superato, punteggi=pp, dettaglio=dettaglio, eventi=eventi, violazioni_sicurezza=violazioni,
                essenziali_mancanti=mancanti, aiuti_usati=aiuti_usati, aiuti_soluzione=aiuti_soluzione,
                giudizio=("Superato" if superato else "Non superato") + f": {totale}/100." +
                (" Violazioni: " + "; ".join(violazioni) if violazioni else "") +
                (" Mancano prove essenziali: " + "; ".join(mancanti) if mancanti else ""))
