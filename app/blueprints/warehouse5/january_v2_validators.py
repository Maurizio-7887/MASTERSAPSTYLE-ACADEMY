"""Gennaio V2 — controlli lato server dei 44 passi operativi.

Base: la bozza DeepSeek (funzioni sui registri reali resiFornitore,
sped.scambioPallet, qm.lotti, tracciabilita.fefo, wm.inventari[].w5Cycle,
compiti crossDock) e i controlli lato browser di ChatGPT
(magazziniere-5-v2-operazioni.js), portati in Python con quattro regole in più:

1. PRIMA/DOPO: un passo è superato solo se nello stato compare una prova NUOVA
   rispetto alla fotografia di partenza. Un reso o un movimento registrato in
   precedenza non basta.
2. QUANTITÀ E LOTTI: dove il passo li prevede si controllano (es. il 122 deve
   scaricare esattamente la quantità del reso, sullo stesso lotto).
3. ID: valgono sia gli ID della guida («w5v2-ret04») sia quelli del manifest
   («w5-ret-04»).
4. AIUTI FORMATIVI su tre livelli, scritti per le allieve: dove andare, che cosa
   compilare, la soluzione con il perché. Niente nomi di campi o codice.

Sola lettura: nessuna funzione modifica lo stato ERP.
"""
from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass, field
from typing import Any, Callable, Dict, List, Optional


# ---------------------------------------------------------------------------
# Accesso sicuro allo stato S
# ---------------------------------------------------------------------------

def _l(x):
    return x if isinstance(x, list) else []


def _d(x):
    return x if isinstance(x, dict) else {}


def _n(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def _eq(a, b):
    return str(a if a is not None else "") == str(b if b is not None else "")


def _wm(s):
    return _d(s.get("wm"))


def _sped(s):
    return _d(s.get("sped"))


def _compiti(s, tipo=None):
    return [t for t in _l(_wm(s).get("compiti")) if isinstance(t, dict) and (not tipo or t.get("tipo") == tipo)]


def _confermati(s, filtro):
    return [t for t in _compiti(s) if t.get("stato") == "confermato" and filtro(t)]


def _movimenti(s, tipo, filtro=None):
    return [m for m in _l(s.get("movimenti")) if isinstance(m, dict)
            and any(_eq(m.get(k), tipo) for k in ("tipo", "bwart", "mov"))
            and (filtro is None or filtro(m))]


def _resi(s):
    return [r for r in _l(s.get("resiFornitore")) if isinstance(r, dict) and r.get("movimento") == "122"]


def _ordini_l(s):
    return [o for o in _l(s.get("acquisti")) if isinstance(o, dict) and o.get("categoria") == "L"]


def _lotti_qm(s):
    return [l for l in _l(_d(s.get("qm")).get("lotti"))
            if isinstance(l, dict) and l.get("operativo") is True and l.get("origine") == "01"]


def _trasporti(s):
    return [t for t in _l(_sped(s).get("trasporti")) if isinstance(t, dict) and isinstance(t.get("tms"), dict)]


def _pod(s):
    return [p for t in _trasporti(s) for f in _l(t["tms"].get("fermate")) if isinstance(f, dict)
            for p in _l(f.get("pod")) if isinstance(p, dict)]


def _sicurezza(s, chiave):
    return [x for x in _l(_d(_wm(s).get("sicurezza")).get(chiave)) if isinstance(x, dict)]


def _inv_rotazione(s):
    return [i for i in _l(_wm(s).get("inventari")) if isinstance(i, dict) and i.get("tipo") == "rotazione"
            and isinstance(i.get("w5Cycle"), dict)]


def _k(*parti):
    """Chiave stabile di una prova, usata per il confronto prima/dopo."""
    return "|".join(str(p) for p in parti)


# ---------------------------------------------------------------------------
# Prove per passo: ogni funzione restituisce l'elenco delle chiavi delle prove
# presenti nello stato. Il passo è superato se il DOPO ha una chiave che il
# PRIMA non aveva. `mancanze(s)` spiega che cosa manca se non ce n'è nessuna.
# ---------------------------------------------------------------------------

def _p_check(tipo):
    def f(s):
        return [_k(x.get("id"), x.get("oggetto"), x.get("data"))
                for x in _sicurezza(s, "checklist") if x.get("tipo") == tipo and x.get("esito") == "idoneo"]
    return f


def p_safe04(s):
    return [_k(t.get("numero")) for t in _compiti(s, "BLOCCO") if t.get("stato") == "confermato" and t.get("motivo")]


def p_safe06(s):
    return [_k(x.get("id")) for x in _sicurezza(s, "handover")
            if x.get("ricevente") and x.get("note") and x.get("ricevente") != x.get("autore")]


def p_qm01(s):
    return [_k(m) for m, p in _d(_d(s.get("qm")).get("operativi")).items()
            if isinstance(p, dict) and p.get("origine") == "01"]


def p_qm02(s):
    return [_k(l.get("numero")) for l in _lotti_qm(s)
            if l.get("doc") and l.get("numero") and _movimenti(s, "101", lambda m, l=l: _eq(m.get("qm"), l.get("numero")))]


def p_qm03(s):
    return [_k(l.get("numero")) for l in _lotti_qm(s) if _l(_d(l.get("risultati")).get("valori"))]


def p_qm04(s):
    return [_k(l.get("numero"), _d(l.get("decisione")).get("codice")) for l in _lotti_qm(s)
            if l.get("risultati") and _d(l.get("decisione")).get("codice")]


def p_qm05(s):
    """La parte accettata è a scaffale (missioni RF confermate) e quella rifiutata
    non è mai nello stock libero: è in Q-ZONE oppure è già uscita con reso o rottamazione."""
    out = []
    quant = [q for q in _l(_wm(s).get("quant")) if isinstance(q, dict)]
    for l in _lotti_qm(s):
        dec = _d(l.get("decisione"))
        if not dec:
            continue
        missioni = _l(l.get("missioni"))
        if _n(dec.get("accettata")) > 0 and not (missioni and all(
                _confermati(s, lambda t, m=m: _eq(t.get("numero"), _d(m).get("compito"))) for m in missioni)):
            continue
        rif = _n(dec.get("rifiutata"))
        if rif > 0:
            in_q = sum(_n(q.get("qta")) for q in quant if _eq(q.get("qm"), l.get("numero"))
                       and q.get("ubic") in ("Q-ZONE", "GI-ZONE") and _n(q.get("qta")) > 0)
            usciti = sum(_n(r.get("qta")) for r in _resi(s) if _eq(r.get("qm"), l.get("numero")) and r.get("stato") == "spedito")
            usciti += sum(_n(x.get("qta")) for x in _l(l.get("disposizioni")) if isinstance(x, dict) and x.get("tipo") == "rottamazione")
            if in_q + usciti + 1e-9 < rif:
                continue
        out.append(_k(l.get("numero"), "rilascio"))
    return out


def p_ret01(s):
    return [_k(r.get("riferimento")) for r in _resi(s)
            if r.get("ordine") and r.get("documento") and r.get("lotto") and r.get("motivo") and _n(r.get("qta")) > 0]


def p_ret02(s):
    return [_k(r.get("riferimento")) for r in _resi(s) if _l(r.get("compiti"))
            and all(_confermati(s, lambda t, c=c: _eq(t.get("numero"), c)) for c in r["compiti"])]


def p_ret03(s):
    return [_k(r.get("riferimento"), r.get("ddt")) for r in _resi(s)
            if r.get("ddt") and r.get("stato") in ("ddt", "spedito")]


def p_ret04(s):
    out = []
    for r in _resi(s):
        if r.get("stato") != "spedito" or not r.get("docUscita"):
            continue
        movs = _movimenti(s, "122", lambda m, r=r: _eq(m.get("rif"), r.get("riferimento")))
        # quantità: il 122 scarica esattamente la quantità del reso, una sola volta
        scaricato = -sum(_n(m.get("qta")) for m in movs)
        lotto_ok = any(any(_eq(x.get("lotto"), r.get("lotto")) for x in _l(m.get("lotti"))) for m in movs) \
            or not r.get("lotto")
        if len(movs) == 1 and abs(scaricato - _n(r.get("qta"))) < 1e-6 and lotto_ok:
            out.append(_k(r.get("riferimento"), r.get("docUscita")))
    return out


def p_fefo01(s):
    gruppi: Dict[str, set] = {}
    for k, rec in _d(_d(s.get("tracciabilita")).get("scadenze")).items():
        if isinstance(rec, dict) and rec.get("scadenza"):
            gruppi.setdefault(str(k).split("|")[0], set()).add(k)
    return [_k(m, *sorted(v)) for m, v in gruppi.items() if len(v) >= 2]


def p_fefo02(s):
    return [_k(m) for m, r in _d(_d(s.get("tracciabilita")).get("fefo")).items()
            if isinstance(r, dict) and r.get("attivo") is True]


def p_fefo03(s):
    fefo = _d(_d(s.get("tracciabilita")).get("fefo"))
    return [_k(t.get("numero")) for t in _confermati(s, lambda t: t.get("tipo") == "PICK" and t.get("lotto"))
            if _d(fefo.get(t.get("mat"))).get("attivo")]


def p_fefo04(s):
    out = [_k("richiamo", x.get("lotto"), x.get("data")) for x in _l(_d(s.get("tracciabilita")).get("richiami"))
           if isinstance(x, dict) and x.get("stato") == "attivo"]
    out += [_k("quarantena", q.get("id")) for q in _l(_wm(s).get("quant"))
            if isinstance(q, dict) and _n(q.get("qta")) > 0 and q.get("ubic") == "Q-ZONE" and q.get("scadenza")]
    return out


def p_sub01(s):
    return [_k(o.get("numero")) for o in _ordini_l(s) if o.get("numero") and o.get("fornitore") and o.get("materiale")]


def p_sub02(s):
    return [_k(o.get("numero"), "541") for o in _ordini_l(s)
            if any(_n(m.get("qtaTerzi") or abs(_n(m.get("qta")))) > 0
                   for m in _movimenti(s, "541", lambda m, o=o: _eq(m.get("rif"), o.get("numero"))))]


def p_sub03(s):
    out = []
    for forn, v in _d(_d(s.get("contoLavoro")).get("stock")).items():
        if (isinstance(v, (int, float)) and v > 0) or (isinstance(v, dict) and any(_n(n) > 0 for n in v.values())):
            out.append(_k(forn))
    return out


def p_sub04(s):
    return [_k(o.get("numero"), "101") for o in _ordini_l(s)
            if any(isinstance(e, dict) and e.get("doc") for e in _l(o.get("entrate")))
            and _movimenti(s, "101", lambda m, o=o: _eq(m.get("rif"), o.get("numero")))]


def p_sub05(s):
    return [_k(o.get("numero"), "543") for o in _ordini_l(s)
            if _movimenti(s, "543", lambda m, o=o: _eq(m.get("rif"), o.get("numero")))]


def p_rep01(s):
    w = _wm(s)
    return [_k("regola", k) for k in list(_d(w.get("regolePicking"))) + list(_d(w.get("regoleReintegro")))]


def p_rep02(s):
    return [_k(t.get("numero")) for t in _compiti(s) if t.get("reintegro") and t.get("stato") != "annullato"]


def p_rep03(s):
    return [_k(t.get("numero")) for t in _confermati(s, lambda t: bool(t.get("reintegro")))]


def p_cyc01(s):
    return [_k(i.get("numero")) for i in _inv_rotazione(s) if i.get("numero") and i["w5Cycle"].get("planner")]


def p_cyc02(s):
    return [_k(i.get("numero")) for i in _inv_rotazione(s) if i.get("stato") in ("contato", "chiuso")
            and i.get("contatore2") and i.get("contatore2") != i.get("contatore")
            and any(isinstance(r, dict) and r.get("riconta") and r.get("conta2") is not None
                    and r.get("contatore2") and r.get("contatore2") != r.get("contatore1")
                    for r in _l(i.get("righe")))]


def p_cyc03(s):
    return [_k(i.get("numero")) for i in _inv_rotazione(s) if i.get("stato") == "chiuso"
            and i["w5Cycle"].get("approved") and _l(_d(i["w5Cycle"].get("posted")).get("documenti"))]


def p_pod01(s):
    return [_k(t.get("numero")) for t in _trasporti(s) if t.get("vettore") and _l(t["tms"].get("fermate"))]


def p_pod02(s):
    return [_k(t.get("numero"), f.get("arrivoEff")) for t in _trasporti(s)
            for f in _l(t["tms"].get("fermate")) if isinstance(f, dict) and f.get("arrivoEff")]


def p_pod03(s):
    return [_k(p.get("ddt"), p.get("consegna"), p.get("esito")) for p in _pod(s)
            if p.get("ddt") and p.get("esito") and p.get("consegna")]


def p_pod04(s):
    reg = _l(_wm(s).get("resiCliente")) or _l(s.get("resiCliente"))
    return [_k(x.get("numero") or x.get("pod")) for x in reg if isinstance(x, dict) and x.get("origine") == "POD" and x.get("pod")]


def p_pod05(s):
    if not _pod(s):
        return []
    return [_k(t.get("numero"), "consuntivo") for t in _trasporti(s) if t["tms"].get("consuntivo")]


def _epal(s):
    return [x for x in _l(_sped(s).get("scambioPallet")) if isinstance(x, dict)]


def p_epal01(s):
    return [_k(x.get("id") or x.get("rif")) for x in _epal(s)
            if x.get("tipo") == "uscita" and _n(x.get("qta")) > 0 and x.get("vettore") and x.get("ddt")]


def p_epal02(s):
    return [_k(x.get("id") or x.get("rif")) for x in _epal(s)
            if x.get("tipo") == "rientro" and _n(x.get("qta")) > 0 and x.get("vettore")]


def p_epal03(s):
    out = []
    for x in _l(_sped(s).get("saldoPallet")):
        if not (isinstance(x, dict) and x.get("confermato") and x.get("vettore")):
            continue
        # il saldo confermato deve quadrare con i movimenti del vettore
        righe = [r for r in _epal(s) if r.get("vettore") == x.get("vettore")]
        usc = sum(_n(r.get("qta")) for r in righe if r.get("tipo") == "uscita")
        rie = sum(_n(r.get("qta")) for r in righe if r.get("tipo") == "rientro")
        if abs(_n(x.get("daRientrare")) - (usc - rie)) < 1e-6 or (x.get("daRientrare") is None):
            out.append(_k(x.get("vettore"), x.get("data")))
    return out


def p_epal04(s):
    return [_k(x.get("rif")) for x in _l(_sped(s).get("contestazioniPallet"))
            if isinstance(x, dict) and x.get("vettore") and x.get("rif")]


def p_cross01(s):
    return [_k(t.get("numero")) for t in _compiti(s, "PICK") if t.get("crossDock") is True]


def p_cross02(s):
    return [_k(t.get("numero")) for t in _confermati(
        s, lambda t: t.get("crossDock") is True and t.get("da") == "GR-ZONE" and t.get("a") == "GI-ZONE")]


def p_cross03(s):
    consegne = [c for c in _l(s.get("consegne")) if isinstance(c, dict) and c.get("ddt") and c.get("pgi")]
    return [_k(t.get("numero"), t.get("consegna")) for t in _confermati(s, lambda t: t.get("crossDock") is True)
            if any(_eq(c.get("numero"), t.get("consegna")) for c in consegne)]


def p_int01(s):
    return [_k(x.get("numero") or x.get("ddt")) for x in _l(_sped(s).get("cmr"))
            if isinstance(x, dict) and x.get("mittente") and x.get("vettore") and x.get("destinatario") and x.get("ddt")]


def p_int02(s):
    return [_k(x.get("rif"), x.get("data")) for x in _l(_sped(s).get("adrVerifiche"))
            if isinstance(x, dict) and x.get("rif") and x.get("responsabile") and x.get("esito")]


# ---------------------------------------------------------------------------
# I 44 passi: prova, dove si fa, perché, e i tre livelli di aiuto
# (livello 3 = soluzione spiegata). Ordine identico a guida e manifest.
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class Passo:
    id: str                    # come nella guida: w5v2-ret04
    fase: str                  # macro-fase per Virgilio
    titolo: str
    dove: str
    perche: str
    cosa_fare: str
    soluzione: str
    manca: str                 # che cosa dire se non c'è prova nuova
    prova: Callable[[Dict[str, Any]], List[str]] = field(compare=False, repr=False)

    @property
    def id_manifest(self) -> str:
        m = re.match(r"w5v2-([a-z]+)(\d+)$", self.id)
        return f"w5-{m.group(1)}-{m.group(2)}" if m else self.id

    def aiuti(self) -> List[str]:
        return [f"Vai in {self.dove}. {self.perche}",
                f"Che cosa compilare: {self.cosa_fare}",
                f"Soluzione: {self.soluzione}"]


def _p(id, fase, titolo, dove, perche, cosa, sol, manca, prova):
    return Passo("w5v2-" + id, fase, titolo, dove, perche, cosa, sol, manca, prova)


PASSI: List[Passo] = [
    _p("safe01", "Sicurezza", "DPI del turno prima del prelievo", "WMS → Monitor · Sicurezza",
       "Il controllo dei dispositivi di protezione va fatto prima della prima missione RF del turno.",
       "tipo DPI, data, turno, operatore, zona, controlli osservati, esito idoneo.",
       "registra una checklist DPI con esito «idoneo» per il turno di oggi: senza scarpe, guanti e gilet "
       "nessuno sale sul carrello, quindi il controllo viene prima del lavoro.",
       "Non trovo una nuova checklist DPI con esito idoneo.", _p_check("DPI")),
    _p("safe02", "Sicurezza", "Controllo preuso carrello", "WMS → Monitor · Sicurezza",
       "Il carrello si controlla prima di usarlo e il controllo va registrato, non solo fatto a voce.",
       "tipo Carrello, codice carrello (C01, C02 o C03), forche, freni, clacson, esito.",
       "registra il preuso del carrello che userai (es. C01) con esito «idoneo»; se trovi un difetto l'esito è "
       "«non idoneo» e il carrello resta fermo.",
       "Non trovo un nuovo controllo preuso carrello idoneo.", _p_check("CARRELLO")),
    _p("safe03", "Sicurezza", "Verifica portata scaffale", "WMS → Monitor · Sicurezza",
       "Una cella caricata oltre la portata è un rischio di crollo: va verificata prima di stoccare.",
       "tipo Portata, ubicazione reale (es. F-02), carico in kg e portata in kg.",
       "verifica un'ubicazione con carico minore della portata e registra «idoneo»: il programma rifiuta "
       "l'idoneità se il carico supera la portata, proprio come farebbe un responsabile.",
       "Non trovo una nuova verifica di portata idonea.", _p_check("PORTATA")),
    _p("safe04", "Sicurezza", "Isola il pallet danneggiato", "WMS → Merce bloccata",
       "Un pallet rotto non si usa: si sposta in blocco con un motivo scritto.",
       "ubicazione del pallet, motivo del blocco, conferma della missione RF.",
       "crea il blocco indicando il motivo (es. «montante rotto») e conferma la missione con la pistola RF: "
       "solo la conferma sposta davvero la merce fuori dal disponibile.",
       "Non trovo una nuova missione di blocco confermata con motivo.", p_safe04),
    _p("safe05", "Sicurezza", "Verifica percorso pedonale e carrello", "WMS → Monitor · Sicurezza",
       "Pedoni e carrelli non devono incrociarsi: la separazione delle corsie viene prima della velocità.",
       "tipo Pedoni, zona controllata, segnaletica e barriere osservate, esito.",
       "registra il controllo delle corsie pedonali con esito «idoneo» se la segnaletica è integra.",
       "Non trovo una nuova verifica dei percorsi pedonali.", _p_check("PEDONI")),
    _p("safe06", "Sicurezza", "Consegna anomalie aperte al responsabile", "WMS → Monitor · Passaggio consegne",
       "A fine turno le anomalie aperte passano a chi arriva, per iscritto.",
       "data, turno, autore, responsabile ricevente (diverso da te), anomalie e attività in corso.",
       "scrivi il passaggio di consegne indicando ricevente e anomalie: chi arriva deve sapere del carrello "
       "fermo o del pallet bloccato senza doverlo scoprire.",
       "Non trovo un nuovo passaggio di consegne con ricevente e note.", p_safe06),

    _p("qm01", "Qualità", "Attiva il piano qualità all’accettazione", "QM → Piani di controllo",
       "Solo i ricevimenti fatti DOPO l'attivazione generano il lotto di controllo.",
       "materiale FERRO, origine 01 (ricevimento), data di attivazione.",
       "attiva il controllo operativo sul FERRO prima che arrivi il camion del 7 gennaio: se lo attivi dopo, "
       "quel ricevimento finisce subito in stock libero senza controllo.",
       "Il piano qualità all'accettazione non risulta attivato in questo esercizio.", p_qm01),
    _p("qm02", "Qualità", "Registra ricevimento 101 e lotto QM", "MM → Entrate merci",
       "Il lotto di controllo nasce dall'entrata merci, non si crea a mano.",
       "ordine di acquisto del ferro, quantità ricevuta 2.500 kg, colata COL-0107, data.",
       "registra la MIGO 101 dell'ordine di Gennaio: il sistema mette la merce in controllo qualità e crea il "
       "lotto QM collegato al documento di entrata.",
       "Non trovo una nuova entrata 101 collegata a un lotto di controllo.", p_qm02),
    _p("qm03", "Qualità", "Inserisci risultati del campionamento", "QM → Risultati controllo",
       "La decisione vale solo se prima hai misurato e scritto che cosa hai trovato.",
       "lotto appena creato, valori misurati, osservazioni, addetto.",
       "apri il lotto QM e registra i valori del campionamento (es. 100 kg di tubi piegati): sono la prova "
       "scritta su cui si basa la decisione.",
       "Non trovo risultati registrati su un nuovo lotto di controllo.", p_qm03),
    _p("qm04", "Qualità", "Decidi impiego o rifiuto QA11", "QM → Decisione d'impiego",
       "Accettare o rifiutare non significa buttare: la parte rifiutata andrà resa al fornitore.",
       "codice di decisione, quantità accettata e rifiutata, motivazione.",
       "registra la decisione d'impiego: accetti la parte buona e rifiuti i 100 kg piegati con motivazione. "
       "La merce buona diventa disponibile, quella rifiutata resta bloccata per il reso.",
       "Non trovo una decisione d'impiego con codice sul lotto di controllo.", p_qm04),
    _p("qm05", "Qualità", "Verifica quarantena e rilascio WMS", "WMS → Merce bloccata / RF",
       "La merce rifiutata non deve mai finire nello stock libero.",
       "controllo delle quantità in Q-ZONE e conferma dei compiti RF di rilascio.",
       "controlla che i kg rifiutati siano in Q-ZONE e conferma con la pistola RF le missioni della parte "
       "accettata verso lo scaffale.",
       "Non vedo la parte rifiutata in quarantena né le missioni di rilascio confermate.", p_qm05),

    _p("ret01", "Reso fornitore", "Apri pratica di reso da entrata originale", "MM → Reso fornitore",
       "Puoi rendere solo merce che hai davvero ricevuto, collegandola all'entrata di origine.",
       "ordine d'acquisto, documento 101 di origine, lotto, quantità da rendere, motivo.",
       "apri il reso partendo dall'entrata 101 del ferro di Gennaio, lotto COL-0107, 100 kg, motivo «tubi "
       "piegati»: così il reso non può superare quanto ricevuto.",
       "Non trovo una nuova pratica di reso 122 con ordine, documento, lotto e motivo.", p_ret01),
    _p("ret02", "Reso fornitore", "Conferma RF del materiale da restituire", "WMS → Pistola RF",
       "La merce da rendere va fisicamente portata in zona spedizione: il prelievo va confermato.",
       "tutti i compiti di prelievo del reso, dall'ubicazione alla GI-ZONE.",
       "conferma con la pistola RF ogni compito del reso: finché un compito è aperto il materiale non è "
       "pronto e il DDT non si può emettere.",
       "Ci sono compiti di prelievo del reso non ancora confermati.", p_ret02),
    _p("ret03", "Reso fornitore", "Emetti DDT di reso al fornitore", "MM → Reso fornitore · DDT",
       "Il DDT accompagna la merce che esce: senza DDT il camion non parte.",
       "numero DDT univoco, riga del reso, riferimento al 101 di origine.",
       "emetti il DDT di reso: documenta la merce ma non la scarica ancora, lo scarico lo fa il 122.",
       "Non trovo un DDT emesso su un nuovo reso.", p_ret03),
    _p("ret04", "Reso fornitore", "Registra movimento 122 e quadratura", "MM → Uscita reso fornitore",
       "Il 122 scarica la merce resa una sola volta e riduce il debito verso il fornitore.",
       "reso con DDT, data di uscita, conferma del movimento 122.",
       "registra l'uscita 122 del reso: la giacenza di FERRO scende esattamente della quantità resa, sullo "
       "stesso lotto, e in contabilità il debito verso le Acciaierie si riduce.",
       "Non trovo un nuovo 122 che scarichi la stessa quantità e lo stesso lotto del reso spedito.", p_ret04),

    _p("fefo01", "FEFO", "Registra scadenze su due lotti reali", "WMS → Lotti / tracciabilità",
       "Per far uscire prima il lotto più vecchio servono date scritte su lotti veri.",
       "due lotti dello stesso materiale, data di scadenza, fonte del dato.",
       "registra le scadenze su almeno due lotti dello stesso materiale: senza date il sistema non può "
       "scegliere quale esce prima.",
       "Non trovo scadenze nuove su almeno due lotti dello stesso materiale.", p_fefo01),
    _p("fefo02", "FEFO", "Attiva la politica FEFO del materiale", "WMS → Lotti e FEFO",
       "Non basta saperlo: la regola «prima scade, prima esce» va salvata nel gestionale.",
       "materiale, attivazione FEFO, data.",
       "attiva il FEFO sul materiale con le scadenze: da ora le proposte di prelievo partono dal lotto più vicino "
       "alla scadenza.",
       "La politica FEFO non risulta attivata in questo esercizio.", p_fefo02),
    _p("fefo03", "FEFO", "Esegui picking con priorità di scadenza", "WMS → Pistola RF / Prelievo",
       "Il prelievo deve seguire il lotto proposto dal FEFO.",
       "ordine di prelievo, lotto proposto, conferma RF.",
       "crea il prelievo e conferma con la pistola RF sul lotto proposto: è la prova che la regola lavora davvero.",
       "Non trovo un nuovo prelievo confermato con lotto su materiale FEFO.", p_fefo03),
    _p("fefo04", "FEFO", "Blocca il lotto scaduto", "WMS → Lotti e richiami",
       "Un lotto scaduto non si spedisce: si blocca o si richiama.",
       "lotto scaduto, motivo, blocco o richiamo.",
       "registra il blocco del lotto scaduto (o il richiamo): esce dal disponibile e nessun prelievo lo può usare.",
       "Non trovo un nuovo blocco o richiamo di un lotto scaduto.", p_fefo04),

    _p("sub01", "Conto lavoro", "Crea ordine tipo L al terzista", "MM → Conto lavoro",
       "L'ordine al terzista paga la lavorazione, non il materiale.",
       "tipo L, terzista, materiale lavorato, prezzo della lavorazione.",
       "crea l'ordine di categoria L al terzista: compri il servizio di lavorazione, il ferro resta nostro.",
       "Non trovo un nuovo ordine di conto lavoro (categoria L).", p_sub01),
    _p("sub02", "Conto lavoro", "Invia componenti con movimento 541", "MM → Conto lavoro · MIGO 541",
       "Il ferro esce verso il terzista ma resta di proprietà dell'azienda.",
       "ordine L, componenti e quantità da inviare.",
       "registra il 541 sull'ordine L: il ferro lascia lo stock libero e passa nello stock presso il terzista, "
       "senza nessuna vendita.",
       "Non trovo un nuovo 541 collegato a un ordine di conto lavoro.", p_sub02),
    _p("sub03", "Conto lavoro", "Verifica stock presso fornitore", "MM → Stock presso terzista",
       "Lo stock dal terzista è nostro ma non è disponibile per i prelievi.",
       "terzista, materiale, quantità non ancora consumata.",
       "apri lo stock conto lavoro e controlla la quantità presso il terzista: è il valore che a fine mese va "
       "comunque inventariato.",
       "Non vedo stock presso un terzista.", p_sub03),
    _p("sub04", "Conto lavoro", "Ricevi prodotto lavorato con 101", "MM → Conto lavoro · Entrata",
       "Il lavorato rientra sullo stesso ordine L con cui l'avevi mandato.",
       "ordine L, quantità di lavorato ricevuta, documento.",
       "registra il 101 del lavorato sull'ordine L: entra il semilavorato e si chiude il giro del conto lavoro.",
       "Non trovo una nuova entrata 101 su un ordine di conto lavoro.", p_sub04),
    _p("sub05", "Conto lavoro", "Riconcilia consumo automatico 543", "MM → Conto lavoro · Consumo 543",
       "Il 543 consuma i componenti che stavano dal terzista.",
       "documento 543, componente e quantità consumata.",
       "verifica il 543 generato col ricevimento: lo stock presso il terzista scende di quanto ha consumato.",
       "Non trovo un 543 collegato all'ordine di conto lavoro.", p_sub05),

    _p("rep01", "Reintegro picking", "Configura minimo/massimo picking", "WMS → Scorte e prelievo",
       "La regola di reintegro si salva prima che l'ubicazione resti vuota.",
       "ubicazione di picking, minimo, massimo.",
       "salva minimo e massimo sull'ubicazione di picking: quando si scende sotto il minimo il sistema propone "
       "il reintegro.",
       "Non trovo una regola di reintegro salvata.", p_rep01),
    _p("rep02", "Reintegro picking", "Genera missione di reintegro", "WMS → Compiti operativi",
       "La missione deve dire da dove, verso dove e quanto.",
       "ubicazione di riserva, ubicazione di picking, quantità.",
       "genera il reintegro dalla riserva verso il picking: è uno spostamento interno, non un'entrata.",
       "Non trovo una nuova missione di reintegro.", p_rep02),
    _p("rep03", "Reintegro picking", "Completa reintegro RF", "WMS → Pistola RF",
       "Lo spostamento interno cambia l'ubicazione ma non la giacenza totale.",
       "compito di reintegro, conferma RF.",
       "conferma il reintegro con la pistola RF e controlla che la giacenza totale del materiale non cambi.",
       "Non trovo una missione di reintegro confermata.", p_rep03),

    _p("cyc01", "Inventario ciclico", "Pianifica e crea conta a rotazione ABC", "Inventario → Documenti · Ciclico 5.0",
       "Si contano a rotazione le ubicazioni più importanti senza fermare il magazzino.",
       "classe ABC, pianificatore, ubicazioni selezionate.",
       "crea il documento di inventario a rotazione di classe A: le ubicazioni di maggior valore si contano più spesso.",
       "Non trovo un nuovo documento di inventario a rotazione.", p_cyc01),
    _p("cyc02", "Inventario ciclico", "Esegui conta cieca e riconta indipendente", "Inventario → Documenti · Ciclico 5.0",
       "Chi riconta deve essere una persona diversa da chi ha contato.",
       "prima conta senza vedere il libro, riconta di un secondo operatore.",
       "registra la conta cieca e fai ricontare a un collega: due persone diverse riducono gli errori e i favori.",
       "Non trovo una conta con riconta di un secondo operatore.", p_cyc02),
    _p("cyc03", "Inventario ciclico", "Autorizza rettifica e registra 711/712", "Inventario → Documenti · Ciclico 5.0",
       "La rettifica si registra solo dopo l'approvazione di qualcuno diverso dai contatori.",
       "approvatore diverso, chiusura documento, registrazione differenze.",
       "fai approvare e chiudi il documento: il sistema registra le differenze con 711/712 e la scrittura contabile.",
       "Non trovo un inventario a rotazione chiuso, approvato e registrato.", p_cyc03),

    _p("pod01", "Trasporti", "Crea piano di viaggio con vettore", "Spedizione → Trasporti TMS",
       "Il viaggio collega vettore, mezzo e consegne reali.",
       "vettore, mezzo, consegne, fermate.",
       "crea il viaggio con il vettore e le consegne di Beta e Gamma: il piano genera le fermate.",
       "Non trovo un nuovo viaggio con vettore e fermate.", p_pod01),
    _p("pod02", "Trasporti", "Registra partenza e arrivo del viaggio", "Spedizione → TMS / Eventi",
       "Le date effettive servono per misurare la puntualità.",
       "partenza, arrivo effettivo alla fermata.",
       "segna la partenza e l'arrivo effettivo alla fermata: senza date reali il servizio non si misura.",
       "Non trovo un nuovo arrivo effettivo registrato.", p_pod02),
    _p("pod03", "Trasporti", "Registra prova di consegna POD", "Spedizione → Trasporti / POD",
       "La firma del cliente dimostra che la merce è arrivata.",
       "fermata, DDT, esito, riferimento della consegna.",
       "registra il POD con esito e DDT: è il documento che chiude la responsabilità del magazzino.",
       "Non trovo una nuova prova di consegna con DDT ed esito.", p_pod03),
    _p("pod04", "Trasporti", "Apri reclamo della consegna contestata", "Spedizione → Reclami",
       "Il reclamo parte da un POD con riserva, non da una telefonata.",
       "POD non conforme, DDT, pratica di reclamo.",
       "apri il reclamo partendo dal POD contestato: resta collegato a quel DDT e a quella consegna.",
       "Non trovo un nuovo reclamo nato da un POD.", p_pod04),
    _p("pod05", "Trasporti", "Analizza prestazioni OTIF del viaggio", "Spedizione → Monitor TMS",
       "Puntualità e completezza si calcolano da consegne registrate.",
       "chiusura viaggio, consuntivo, OTIF e costi.",
       "chiudi il viaggio con il consuntivo: il monitor calcola OTIF dalle consegne e dai POD.",
       "Non trovo un viaggio chiuso a consuntivo con POD.", p_pod05),

    _p("epal01", "EPAL", "Registra EPAL usciti con vettore", "Spedizioni → Interscambio pallet",
       "I bancali EPAL a rendere sono un credito verso il vettore.",
       "vettore, viaggio, DDT, numero EPAL, data, riferimento.",
       "registra gli EPAL usciti collegandoli a viaggio e DDT: da ora il vettore ce li deve.",
       "Non trovo una nuova uscita EPAL con vettore e DDT.", p_epal01),
    _p("epal02", "EPAL", "Registra EPAL rientrati", "Spedizioni → Interscambio pallet",
       "Solo un rientro documentato riduce il credito.",
       "vettore, numero EPAL rientrati, documento di rientro.",
       "registra i pallet rientrati: non puoi registrarne più di quelli ancora dovuti.",
       "Non trovo un nuovo rientro EPAL.", p_epal02),
    _p("epal03", "EPAL", "Riconcilia saldo vettore", "Spedizioni → Saldo pallet",
       "Usciti meno rientrati = pallet ancora da recuperare.",
       "vettore, data, verificatore.",
       "conferma il saldo del vettore: deve essere uguale a usciti meno rientrati.",
       "Non trovo un nuovo saldo EPAL confermato e quadrato.", p_epal03),
    _p("epal04", "EPAL", "Apri contestazione pallet", "Spedizioni → Contestazioni EPAL",
       "Una differenza si contesta con una pratica e un interlocutore.",
       "vettore, quantità contestata, riferimento, motivo.",
       "apri la contestazione per i pallet mancanti: è la base per farli pagare o restituire.",
       "Non trovo una nuova contestazione EPAL.", p_epal04),

    _p("cross01", "Cross docking", "Alloca direttamente da ricevimento", "WMS → Compiti",
       "La merce in arrivo per una consegna urgente non passa dallo scaffale.",
       "consegna esistente, prelievo dalla GR-ZONE.",
       "genera il prelievo cross-dock dalla zona ricevimento per la consegna urgente.",
       "Non trovo un nuovo prelievo cross-dock.", p_cross01),
    _p("cross02", "Cross docking", "Conferma missione GR-ZONE→GI-ZONE", "WMS → RF · Cross dock",
       "La conferma RF prova lo spostamento fisico.",
       "compito cross-dock, conferma da GR-ZONE a GI-ZONE.",
       "conferma con la pistola RF il passaggio diretto dalla zona ricevimento alla zona spedizione.",
       "Non trovo una missione cross-dock GR-ZONE→GI-ZONE confermata.", p_cross02),
    _p("cross03", "Cross docking", "Spedisci dopo cross-docking", "Spedizioni → Uscita e DDT",
       "La merce passata in cross-dock esce con il suo DDT e il 601.",
       "imballo, uscita 601, DDT della consegna.",
       "registra l'uscita merci 601 e il DDT della consegna collegata al cross-dock.",
       "Non trovo una consegna con DDT e uscita merci collegata a un cross-dock.", p_cross03),

    _p("int01", "Estero", "Compila e conserva lettera di vettura CMR", "Spedizioni → Documenti estero",
       "Per i trasporti internazionali su strada serve la CMR.",
       "mittente, vettore, destinatario, colli, DDT collegato.",
       "compila la CMR della spedizione all'estero collegata al DDT: ogni campo vuoto la rende contestabile.",
       "Non trovo una nuova CMR completa.", p_int01),
    _p("int02", "Estero", "Verifica regole ADR per merce speciale", "Spedizione → Controlli trasporto",
       "Riconoscere un obbligo ADR non abilita al trasporto: si segnala al responsabile.",
       "riferimento della spedizione, classificazione, responsabile, esito.",
       "registra la verifica ADR e la segnalazione al responsabile qualificato.",
       "Non trovo una nuova verifica ADR.", p_int02),
]

_INDICE: Dict[str, Passo] = {}
for _ps in PASSI:
    _INDICE[_ps.id] = _ps
    _INDICE[_ps.id_manifest] = _ps
assert len(PASSI) == 44, "Gennaio V2: attesi 44 passi"


def passo(step_id: str) -> Optional[Passo]:
    return _INDICE.get(step_id)


# ---------------------------------------------------------------------------
# Cosa è successo nel sistema (prima → dopo)
# ---------------------------------------------------------------------------

def cosa_e_successo(prima: Dict[str, Any], dopo: Dict[str, Any]) -> Dict[str, Any]:
    gp = {k: _n(v) for k, v in _d(prima.get("giacenze")).items()}
    gd = {k: _n(v) for k, v in _d(dopo.get("giacenze")).items()}
    giac = [{"materiale": m, "prima": gp.get(m, 0.0), "dopo": gd.get(m, 0.0),
             "differenza": gd.get(m, 0.0) - gp.get(m, 0.0)}
            for m in sorted(set(gp) | set(gd)) if gp.get(m, 0.0) != gd.get(m, 0.0)]
    mp = {json.dumps(m, sort_keys=True) for m in _l(prima.get("movimenti"))}
    nuovi = [m for m in _l(dopo.get("movimenti")) if json.dumps(m, sort_keys=True) not in mp]
    return {"giacenze": giac, "movimenti_nuovi": nuovi}


# ---------------------------------------------------------------------------
# Valutazione di un passo
# ---------------------------------------------------------------------------

@dataclass
class Esito:
    step_id: str
    id_manifest: str
    fase: str
    superato: bool
    messaggio: str
    livello_aiuto: int
    aiuto: Optional[str]
    prove_nuove: List[str]
    cosa_e_successo: Dict[str, Any]
    mancanze: List[str] = field(default_factory=list)
    errore_tecnico: bool = False

    def as_dict(self):
        return asdict(self)


def valuta_passo(step_id: str, prima: Dict[str, Any], dopo: Dict[str, Any],
                 tentativo: int = 1, chiede_aiuto: bool = False) -> Esito:
    prima = prima if isinstance(prima, dict) else {}
    dopo = dopo if isinstance(dopo, dict) else {}
    p = passo(step_id)
    diff = cosa_e_successo(prima, dopo)
    if p is None:
        return Esito(step_id, step_id, "", False,
                     "Questo passo non ha ancora un controllo: è un problema del programma, non tuo. Avvisa il docente.",
                     0, None, [], diff, [f"Controllo mancante per {step_id}"], True)
    try:
        nuove = sorted(set(p.prova(dopo)) - set(p.prova(prima)))
    except Exception as e:  # dati non leggibili: mai penalizzare l'allieva
        return Esito(p.id, p.id_manifest, p.fase, False,
                     "Non riesco a leggere i dati di questo passo: segnalalo al docente.",
                     0, None, [], diff, [f"Errore di lettura: {type(e).__name__}"], True)
    if nuove:
        livello = min(max(tentativo, 1), 3) if chiede_aiuto else 0
        return Esito(p.id, p.id_manifest, p.fase, True,
                     f"Bene: «{p.titolo}» risulta registrato nel gestionale. {p.perche}",
                     livello, None, nuove, diff)
    livello = min(max(tentativo, 1), 3)
    return Esito(p.id, p.id_manifest, p.fase, False,
                 f"«{p.titolo}» non risulta ancora registrato. {p.manca}",
                 livello, p.aiuti()[livello - 1], [], diff, [p.manca])


def stato_gennaio(prima: Dict[str, Any], dopo: Dict[str, Any]) -> Dict[str, Any]:
    """Quadro di tutti i 44 passi per il pannello docente (nessun aiuto consumato)."""
    righe = []
    for p in PASSI:
        try:
            ok = bool(set(p.prova(dopo)) - set(p.prova(prima)))
        except Exception:
            ok = False
        righe.append({"id": p.id, "id_manifest": p.id_manifest, "fase": p.fase,
                      "titolo": p.titolo, "superato": ok})
    fatti = sum(r["superato"] for r in righe)
    return {"totale": len(righe), "superati": fatti, "passi": righe}
