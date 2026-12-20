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
    # Fase 2: il carrello C01 urta il pallet di TR-ALTA il 13/01 → controllo con esito «non idoneo» e difetto scritto
    return [_k(x.get("id"), x.get("oggetto"), x.get("data")) for x in _sicurezza(s, "checklist")
            if x.get("esito") == "non_idoneo" and _l(x.get("difetti"))]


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


# Fase 2: i quattro passi «fefo» sono il richiamo della colata di Dicembre (gli ID restano per compatibilità
# con il pannello docente e l'esame; l'allieva non li vede mai).
def _richiami(s):
    return [c for c in _l(_d(s.get("tracciabilita")).get("richiami")) if isinstance(c, dict) and c.get("id")]


def p_fefo01(s):
    return [_k(c.get("id")) for c in _richiami(s)
            if c.get("motivo") and _l(c.get("radici")) and str(c.get("stato", "")).startswith(("aperto", "chiuso"))]


def p_fefo02(s):
    return [_k(c.get("id"), k) for c in _richiami(s) for k in _d(c.get("risposte"))]


def p_fefo03(s):
    return [_k(c.get("id"), "tutti") for c in _richiami(s) if len(_d(c.get("risposte"))) >= 2]


def p_fefo04(s):
    return [_k(c.get("id"), "confermati") for c in _richiami(s)
            if len(_d(c.get("risposte"))) >= 2
            and all(_d(r).get("esito") == "confermato" for r in _d(c.get("risposte")).values())]


def p_sub01(s):
    return [_k(o.get("numero")) for o in _ordini_l(s) if o.get("numero") and o.get("fornitore") and o.get("materiale")]


def p_sub02(s):
    return [_k(o.get("numero"), "541") for o in _ordini_l(s)
            if any(_n(m.get("qtaTerzi") or abs(_n(m.get("qta")))) > 0
                   for m in _movimenti(s, "541", lambda m, o=o: _eq(m.get("rif"), o.get("numero"))))]


def p_sub03(s):
    # la prova resta anche dopo il 543 (che riporta a zero lo stock presso il terzista): il documento d'invio
    return [_k(x.get("doc"), x.get("fornitore")) for x in _l(_d(s.get("contoLavoro")).get("invii"))
            if isinstance(x, dict) and _n(x.get("qta")) > 0]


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
    # le persone si leggono sulle righe: il motore riscrive l'intestazione con l'ultimo contatore
    return [_k(i.get("numero")) for i in _inv_rotazione(s) if i.get("stato") in ("contato", "chiuso")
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
    # Fase 2: il reclamo è il reso cliente (ordine RE) di una consegna che ha la prova di consegna registrata
    con_pod = {str(p.get("consegna")) for p in _pod(s)}
    fatture = {str(f.get("numero")): str(f.get("consegna")) for f in _l(s.get("fatture")) if isinstance(f, dict)}
    return [_k(o.get("numero")) for o in _l(s.get("ordini"))
            if isinstance(o, dict) and o.get("tipo") == "RE" and fatture.get(str(o.get("fattura"))) in con_pod]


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
# (livello 3 = soluzione spiegata). Ordine = calendario di Gennaio V2 (Fase 2).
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
    # ── 04/01 e 13/01 · Sicurezza ──
    _p("safe01", "Sicurezza", "Controlla i DPI prima della prima missione", "WMS → Monitor del magazzino · Sicurezza operativa 5.0",
       "Il controllo dei dispositivi di protezione va fatto prima della prima missione RF del turno.",
       "tipo DPI, data 04/01, turno 1, la zona (corsie 01–03), che cosa hai controllato, esito idoneo.",
       "registra una checklist DPI con esito «idoneo» per il turno del 04/01: senza scarpe, guanti e gilet "
       "nessuno sale sul carrello, quindi il controllo viene prima del lavoro.",
       "Non trovo una nuova checklist DPI con esito idoneo.", _p_check("DPI")),
    _p("safe02", "Sicurezza", "Controllo preuso del carrello C01", "WMS → Monitor del magazzino · Sicurezza operativa 5.0",
       "Il carrello si controlla prima di usarlo e il controllo va registrato, non solo fatto a voce.",
       "tipo Carrello, carrello C01, forche, catene, freni, clacson, luci, batteria, esito.",
       "registra il preuso del carrello C01 con esito «idoneo»; se trovi un difetto l'esito è «non idoneo» e "
       "il carrello resta fermo.",
       "Non trovo un nuovo controllo preuso carrello idoneo.", _p_check("CARRELLO")),
    _p("safe03", "Sicurezza", "Verifica la portata della cella dei kit", "WMS → Monitor del magazzino · Sicurezza operativa 5.0",
       "Una cella caricata oltre la portata è un rischio di crollo: va verificata prima di stoccare.",
       "tipo Portata, la cella dei kit SL-TAGLIO, portata 1.000 kg dal cartello, carico più pesante 775 kg.",
       "775 kg stanno sotto i 1.000 kg della cella: l'esito è «idoneo». Il programma rifiuta l'idoneità se il "
       "carico supera la portata, proprio come farebbe un responsabile.",
       "Non trovo una nuova verifica di portata idonea.", _p_check("PORTATA")),
    _p("safe04", "Sicurezza", "Ferma il carrello che ha urtato il pallet", "WMS → Monitor del magazzino · Sicurezza operativa 5.0",
       "Dopo un urto il carrello si ricontrolla: con un difetto l'esito è «non idoneo» e il carrello si ferma.",
       "tipo Carrello, carrello C01, data 13/01, esito non idoneo, difetto «punta della forca sinistra piegata».",
       "registra il controllo del C01 dopo l'urto con esito «non idoneo» e il difetto trovato: un carrello con la "
       "forca piegata può far cadere il prossimo pallet, quindi resta fermo finché non lo ripara la manutenzione.",
       "Non trovo un nuovo controllo con esito non idoneo e il difetto scritto.", p_safe04),
    _p("safe05", "Sicurezza", "Verifica i percorsi pedonali", "WMS → Monitor del magazzino · Sicurezza operativa 5.0",
       "Pedoni e carrelli non devono incrociarsi: la separazione delle corsie viene prima della velocità.",
       "tipo Pedoni, corsia pedonale lungo la parete est, strisce e specchio all'incrocio, esito.",
       "registra il controllo delle corsie pedonali con esito «idoneo» se la segnaletica è integra.",
       "Non trovo una nuova verifica dei percorsi pedonali.", _p_check("PEDONI")),
    _p("safe06", "Sicurezza", "Passa le consegne al turno 2", "WMS → Monitor del magazzino · Passaggio consegne",
       "A fine turno le anomalie aperte passano a chi arriva, per iscritto.",
       "data 13/01, turno 1, il tuo nome, un ricevente diverso da te, carrello fermo e pallet in quarantena.",
       "scrivi il passaggio di consegne: chi arriva deve sapere che il C01 è fermo e che il pallet di TR-ALTA è "
       "in quarantena senza doverlo scoprire da solo.",
       "Non trovo un nuovo passaggio di consegne con ricevente e note.", p_safe06),

    # ── 05/01–08/01 · Qualità e reso fornitore ──
    _p("qm01", "Qualità", "Attiva il piano qualità all’accettazione", "QM → Piani di controllo",
       "Solo i ricevimenti fatti DOPO l'attivazione generano il lotto di controllo.",
       "materiale FERRO, origine 01 (ricevimento), 5 prelievi con Ac 0, data 05/01.",
       "attiva il controllo operativo sul FERRO prima che arrivi il camion del 7 gennaio: se lo attivi dopo, "
       "quel ricevimento finisce subito in stock libero senza controllo.",
       "Il piano qualità all'accettazione non risulta attivato in questo esercizio.", p_qm01),
    _p("qm02", "Qualità", "Registra ricevimento 101 e lotto QM", "MM → Entrate merci",
       "Il lotto di controllo nasce dall'entrata merci, non si crea a mano.",
       "l'ordine dei 3.000 kg di Gennaio, DDT-AU-0107, colata COL-0107, 100 kg danneggiati, data 07/01.",
       "registra la MIGO 101 dell'ordine di Gennaio: il sistema mette i 3.000 kg in controllo qualità e crea il "
       "lotto QM collegato al documento di entrata.",
       "Non trovo una nuova entrata 101 collegata a un lotto di controllo.", p_qm02),
    _p("qm03", "Qualità", "Inserisci risultati del campionamento", "QM → Risultati controllo",
       "La decisione vale solo se prima hai misurato e scritto che cosa hai trovato.",
       "lotto appena creato, 5 misure di diametro e spessore, certificato, pieghe (una su cinque è piegata), addetto.",
       "apri il lotto QM e registra le 5 osservazioni: una piegata su cinque con Ac 0 vuol dire che il lotto "
       "così com'è non si accetta.",
       "Non trovo risultati registrati su un nuovo lotto di controllo.", p_qm03),
    _p("qm04", "Qualità", "Decidi impiego o rifiuto QA11", "QM → Decisione d'impiego",
       "Accettare o rifiutare non significa buttare: la parte rifiutata andrà resa al fornitore.",
       "codice RP (rifiuto parziale), 100 kg rifiutati, motivo, verbale della cernita.",
       "registra la decisione d'impiego: accetti 2.900 kg e rifiuti i 100 kg piegati con motivazione. La merce "
       "buona diventa disponibile, quella rifiutata resta bloccata per il reso.",
       "Non trovo una decisione d'impiego con codice sul lotto di controllo.", p_qm04),
    _p("qm05", "Qualità", "Verifica quarantena e rilascio WMS", "WMS → Merce bloccata / RF",
       "La merce rifiutata non deve mai finire nello stock libero.",
       "i 3 compiti RF del ferro accettato e i 100 kg rifiutati che restano in Q-ZONE.",
       "conferma con la pistola RF le 3 missioni della parte accettata verso F-01 e F-03 e controlla che i "
       "100 kg rifiutati siano ancora in Q-ZONE.",
       "Non vedo la parte rifiutata in quarantena né le missioni di rilascio confermate.", p_qm05),
    _p("ret01", "Reso fornitore", "Apri pratica di reso da entrata originale", "QM → Decisione d'impiego · Supplier Quality",
       "Puoi rendere solo merce che hai davvero ricevuto, collegandola all'entrata di origine.",
       "il lotto QM rifiutato, 100 kg, movimento 122, rimborso con RMA AU-0107, data 08/01.",
       "apri il reso partendo dal lotto rifiutato del ferro di Gennaio, colata COL-0107, 100 kg: così il reso "
       "non può superare quanto ricevuto.",
       "Non trovo una nuova pratica di reso 122 con ordine, documento, lotto e motivo.", p_ret01),
    _p("ret02", "Reso fornitore", "Conferma RF del materiale da restituire", "WMS → Pistola RF",
       "La merce da rendere va fisicamente portata in zona spedizione: il prelievo va confermato.",
       "il compito RESO da Q-ZONE a GI-ZONE, 100 kg di COL-0107.",
       "conferma con la pistola RF il compito del reso: finché è aperto il materiale non è pronto e il DDT "
       "non si può emettere.",
       "Ci sono compiti di prelievo del reso non ancora confermati.", p_ret02),
    _p("ret03", "Reso fornitore", "Emetti DDT di reso al fornitore", "QM → Supplier Quality · DDT",
       "Il DDT accompagna la merce che esce: senza DDT il camion non parte.",
       "pratica di Gennaio, numero DDT DR-2027-001, data 08/01.",
       "emetti il DDT di reso: documenta la merce ma non la scarica ancora, lo scarico lo fa il 122.",
       "Non trovo un DDT emesso su un nuovo reso.", p_ret03),
    _p("ret04", "Reso fornitore", "Registra movimento 122 e quadratura", "QM → Supplier Quality · Uscita 122",
       "Il 122 scarica la merce resa una sola volta e riduce il debito verso il fornitore.",
       "pratica con DDT, data 08/01, pulsante dell'uscita 122.",
       "registra l'uscita 122 del reso: la giacenza di FERRO scende esattamente di 100 kg, sullo stesso lotto, "
       "e la fattura del fornitore riguarderà solo 2.900 kg.",
       "Non trovo un nuovo 122 che scarichi la stessa quantità e lo stesso lotto del reso spedito.", p_ret04),

    # ── 11/01 e 21/01 · Conto lavoro con l'Officina Tosi ──
    _p("sub01", "Conto lavoro", "Bau Alpen ordina 19 TR-STD: ordine di conto lavoro a Tosi", "MM → Conto lavoro",
       "L'ordine al terzista paga la lavorazione, non il materiale: il ferro lo mettiamo noi.",
       "prima l'ordine cliente di Bau Alpen (C510, 19 TR-STD, consegna 22/01); poi terzista Officina Tosi, "
       "TR-STD, 19 pezzi, 9,50 €/pz di sola lavorazione, data 11/01.",
       "crea l'ordine di conto lavoro all'Officina Tosi: compri 19 × 9,50 € di lavoro, il ferro resta nostro. "
       "La linea è piena fino al 13 e Bau Alpen vuole la merce il 22.",
       "Non trovo un nuovo ordine di conto lavoro.", p_sub01),
    _p("sub02", "Conto lavoro", "Manda a Tosi il ferro con il 541", "MM → Conto lavoro · Invia i componenti",
       "Il ferro esce verso il terzista ma resta di proprietà dell'azienda.",
       "l'ordine di conto lavoro di Tosi, quantità vuota (= 19 × 8 kg = 152 kg), data 11/01.",
       "registra il 541: 152 kg lasciano le cataste e passano nello stock presso Tosi. Nessuna scrittura "
       "contabile, perché il ferro è ancora nostro.",
       "Non trovo un nuovo 541 collegato a un ordine di conto lavoro.", p_sub02),
    _p("sub03", "Conto lavoro", "Controlla il ferro presso Tosi", "MM → Conto lavoro · Stock presso i terzisti",
       "Lo stock dal terzista è nostro ma non è disponibile per i prelievi.",
       "tabella dello stock presso i terzisti: Officina Tosi, FERRO, 152 kg.",
       "leggi lo stock presso Tosi: 152 kg ancora nostri e valorizzati in contabilità, ma fuori dallo stabilimento. "
       "Se a fine mese fossero ancora lì andrebbero dichiarati come merce presso terzi.",
       "Non vedo stock presso un terzista.", p_sub03),
    _p("sub04", "Conto lavoro", "Tosi consegna le 19 transenne (101)", "MM → Conto lavoro · Ricevi il prodotto",
       "Il lavorato rientra sullo stesso ordine con cui avevi mandato il ferro.",
       "l'ordine di Tosi, pezzi arrivati vuoto (= tutti i 19), data 21/01.",
       "registra l'entrata: entrano 19 TR-STD a costo standard e, nello stesso momento, il 543 consuma i 152 kg "
       "che erano presso Tosi.",
       "Non trovo una nuova entrata su un ordine di conto lavoro.", p_sub04),
    _p("sub05", "Conto lavoro", "Verifica il consumo 543 del ferro presso Tosi", "MM → Conto lavoro · Ordini di conto lavoro",
       "Il 543 consuma i componenti che stavano dal terzista: lo stock presso di lui torna a zero.",
       "riga dell'ordine di Tosi: mandato 152 kg, consumato 152 kg, ricevuti 19.",
       "controlla che il consumato sia uguale al mandato: se Tosi avesse avanzato ferro dovrebbe rimandarlo, "
       "se ne avesse usato di più ci dovrebbe una spiegazione.",
       "Non trovo un 543 collegato all'ordine di conto lavoro.", p_sub05),

    # ── 13/01 · Reintegro del posto di picking ──
    _p("rep01", "Reintegro picking", "Rendi 01-04-1 posto di picking delle TR-STD", "WMS → Monitor del magazzino · Reintegro picking",
       "La regola di reintegro si salva prima che l'ubicazione resti vuota.",
       "ubicazione 01-04-1 (vicina alla baia), materiale TR-STD, minimo 0, massimo 50.",
       "salva minimo e massimo su 01-04-1: quando la scorta prevista scende al minimo il sistema propone un "
       "pallet intero dalla riserva.",
       "Non trovo una regola di reintegro salvata.", p_rep01),
    _p("rep02", "Reintegro picking", "Crea la missione di reintegro", "WMS → Monitor del magazzino · Reintegro picking",
       "La missione deve dire da dove, verso dove e quanto.",
       "ubicazione da reintegrare 01-04-1, data 13/01.",
       "crea il compito proposto: un pallet da 50 TR-STD dalla riserva a 01-04-1. È uno spostamento interno, "
       "non un'entrata.",
       "Non trovo una nuova missione di reintegro.", p_rep02),
    _p("rep03", "Reintegro picking", "RF: porta il pallet al posto di picking", "WMS → Pistola RF",
       "Lo spostamento interno cambia l'ubicazione ma non la giacenza totale.",
       "il compito di reintegro verso 01-04-1, data 13/01.",
       "conferma il reintegro con la pistola RF: le TR-STD restano 280, cambia solo dove si trova un pallet.",
       "Non trovo una missione di reintegro confermata.", p_rep03),

    # ── 15/01–18/01 · Viaggio di Beta e Delta ──
    _p("pod01", "Trasporti", "TMS: pianifica il giro del camion di Beta e Delta", "WMS → Monitor del magazzino · Transportation Management",
       "Il giro si pianifica prima del carico: dopo, il camion è già impegnato.",
       "il trasporto di Beta e Delta, partenza 15/01 ore 14:30, sequenza Beta poi Delta, km delle tratte, targa.",
       "salva il giro con le due fermate nell'ordine di consegna: il sistema calcola orari previsti e "
       "preventivo del vettore.",
       "Non trovo un nuovo viaggio pianificato con vettore e fermate.", p_pod01),
    _p("pod02", "Trasporti", "Registra l'arrivo da Beta", "WMS → Monitor del magazzino · Transportation Management",
       "Le ore effettive servono per misurare la puntualità.",
       "evento Arrivo, fermata Beta, 15/01 ore 16:30.",
       "segna l'arrivo effettivo alla prima fermata: senza ore reali il servizio non si misura.",
       "Non trovo un nuovo arrivo effettivo registrato.", p_pod02),
    _p("pod03", "Trasporti", "Registra le prove di consegna (POD)", "WMS → Monitor del magazzino · Transportation Management",
       "La firma del cliente dimostra che la merce è arrivata, ed eventuali riserve.",
       "consegna di Beta, esito consegnata 200, ricevente, DDT firmato, riserva sulle 10 saldature; poi Delta.",
       "registra il POD di Beta con la riserva scritta: sarà la prova del reclamo del 18/01. Poi completa il giro: "
       "ripartenza, arrivo e POD di Delta, rientro.",
       "Non trovo una nuova prova di consegna con DDT ed esito.", p_pod03),
    _p("pod04", "Trasporti", "Collega il reso di Beta alla sua prova di consegna", "WMS → Monitor del magazzino · Transportation Management",
       "Il reclamo parte da una consegna con prova firmata, non da una telefonata.",
       "il reso di Beta del 18/01 (10 TR-STD) e la riserva scritta sul POD del 15/01.",
       "apri il reso dalla fattura di Beta: il sistema lo collega a quella consegna, che ha il POD firmato con la "
       "riserva sulle saldature. Senza la riserva scritta il cliente avrebbe più difficoltà a contestare.",
       "Non trovo un reso cliente su una consegna con prova di consegna.", p_pod04),
    _p("pod05", "Trasporti", "Chiudi il viaggio a consuntivo", "WMS → Monitor del magazzino · Transportation Management",
       "Costo e puntualità si misurano solo a viaggio rientrato.",
       "trasporto del 15/01, costo del vettore, pedaggi, data 18/01.",
       "registra il consuntivo: il sistema confronta il costo con il preventivo e la puntualità con le ore "
       "previste.",
       "Non trovo un viaggio chiuso a consuntivo con POD.", p_pod05),

    # ── 15/01–28/01 · Pallet EPAL con il vettore V10 ──
    _p("epal01", "EPAL", "Registra i 6 EPAL usciti con V10", "Spedizioni → Imballi, regole e veicoli · Interscambio bancali EPAL",
       "I bancali EPAL a rendere sono un credito verso il vettore.",
       "vettore V10, il trasporto del 15/01, una riga per DDT: Beta 4 EPAL, Delta 2 EPAL.",
       "registra gli EPAL usciti collegandoli al trasporto e al DDT: da ora V10 ce ne deve 6.",
       "Non trovo una nuova uscita EPAL con vettore e DDT.", p_epal01),
    _p("epal02", "EPAL", "Registra i 4 EPAL rientrati", "Spedizioni → Imballi, regole e veicoli · Interscambio bancali EPAL",
       "Solo un rientro documentato riduce il credito.",
       "vettore V10, 4 EPAL, buono pallet del 22/01.",
       "registra i pallet rientrati: il programma non ti fa registrare più pallet di quelli dovuti.",
       "Non trovo un nuovo rientro EPAL.", p_epal02),
    _p("epal03", "EPAL", "Conferma il saldo pallet di V10", "Spedizioni → Imballi, regole e veicoli · Conferma saldo",
       "Usciti meno rientrati = pallet ancora da recuperare.",
       "vettore V10, data 22/01, verificato da te.",
       "conferma il saldo: 6 usciti − 4 rientrati = 2 EPAL ancora da recuperare.",
       "Non trovo un nuovo saldo EPAL confermato e quadrato.", p_epal03),
    _p("epal04", "EPAL", "Contesta i 2 EPAL mancanti", "Spedizioni → Imballi, regole e veicoli · Contesta una differenza",
       "Una differenza si contesta con una pratica e un interlocutore.",
       "vettore V10, 2 EPAL, numero pratica, motivo, data 28/01.",
       "apri la contestazione per i 2 pallet: a un mese dall'uscita o rientrano o si addebitano al vettore.",
       "Non trovo una nuova contestazione EPAL.", p_epal04),

    # ── 21/01 · Inventario a rotazione dei kit ──
    _p("cyc01", "Inventario ciclico", "Inventario a rotazione: pianifica la classe C", "Inventario → Documenti d'inventario · Inventario ciclico 5.0",
       "Si conta a rotazione una classe ABC senza fermare il magazzino.",
       "classe C, data 21/01, addetto alla pianificazione, tolleranza 10.",
       "crea il documento della classe C: oggi l'unico articolo di classe C a scaffale sono i kit SL-TAGLIO.",
       "Non trovo un nuovo documento di inventario a rotazione.", p_cyc01),
    _p("cyc02", "Inventario ciclico", "Conta cieca dei kit e riconta di un collega", "Inventario → Documenti d'inventario · Inventario ciclico 5.0",
       "Chi riconta deve essere una persona diversa da chi ha contato.",
       "attiva il documento; prima conta (il tuo nome) e riconta (un collega) dei kit nella loro cella.",
       "conti un kit in meno del libro, il sistema chiede la riconta e un collega conferma: due persone diverse "
       "riducono errori e favori.",
       "Non trovo una conta con riconta di un secondo operatore.", p_cyc02),
    _p("cyc03", "Inventario ciclico", "Fai approvare e registra la differenza (711)", "Inventario → Documenti d'inventario · Inventario ciclico 5.0",
       "La rettifica si registra solo dopo l'approvazione di qualcuno diverso dai contatori.",
       "approvatore diverso da chi ha pianificato e contato, motivo, chiusura LI20, registrazione LI21.",
       "fai approvare con il motivo (kit usato a Dicembre per una riparazione senza registrarlo), chiudi e "
       "registra: il 711 scarica il kit e la differenza va in contabilità.",
       "Non trovo un inventario a rotazione chiuso, approvato e registrato.", p_cyc03),

    # ── 21/01–22/01 · Cross-docking e spedizione in Austria ──
    _p("cross01", "Cross docking", "Cross-docking: consegna per Bau Alpen dalla zona ricevimento", "Innovazione → Prelievo a ondate e cross-docking · poi Vendite → Consegne",
       "La merce in arrivo per una consegna già venduta non passa dallo scaffale.",
       "cross-docking sì (ondate no); poi la consegna dell'ordine di Bau Alpen, data 21/01.",
       "attiva il cross-docking e crea la consegna: il sistema prende le 19 transenne appena arrivate in "
       "GR-ZONE e prepara un prelievo diretto verso la GI-ZONE.",
       "Non trovo un nuovo prelievo cross-dock.", p_cross01),
    _p("cross02", "Cross docking", "RF: dalla GR-ZONE alla GI-ZONE", "WMS → Pistola RF",
       "La conferma RF prova lo spostamento fisico.",
       "il compito cross-dock da GR-ZONE a GI-ZONE, 19 TR-STD, data 21/01.",
       "conferma con la pistola RF il passaggio diretto dalla zona ricevimento alla zona spedizione: nessuna "
       "messa a scaffale e nessun secondo prelievo.",
       "Non trovo una missione cross-dock GR-ZONE→GI-ZONE confermata.", p_cross02),
    _p("cross03", "Cross docking", "Imballa, carica e fai partire il camion per l'Austria", "Spedizioni → Imballo e Trasporti",
       "La merce passata in cross-dock esce con il suo DDT e il 601.",
       "1 collo EUR; trasporto con V20 il 22/01; carico del collo; partenza.",
       "imballa le 19 transenne, crea il trasporto, carica e registra la partenza: uscita merci 601 e DDT della "
       "consegna di Bau Alpen.",
       "Non trovo una consegna con DDT e uscita merci collegata a un cross-dock.", p_cross03),
    _p("int01", "Estero", "Compila la lettera di vettura CMR", "Spedizioni → Documento di trasporto (DDT) · CMR e ADR",
       "Per i trasporti internazionali su strada serve la CMR.",
       "CMR-2027-001, trasporto e DDT di Bau Alpen, mittente, destinatario a Innsbruck, vettore V20, IT → AT, "
       "1 collo, 253 kg, descrizione della merce.",
       "compila la CMR collegata al DDT: ogni campo vuoto la rende contestabile alla frontiera o alla consegna.",
       "Non trovo una nuova CMR completa.", p_int01),
    _p("int02", "Estero", "Verifica ADR del carico", "Spedizioni → Documento di trasporto (DDT) · CMR e ADR",
       "La verifica ADR si fa e si scrive sempre; riconoscere un obbligo non abilita al trasporto.",
       "trasporto di Bau Alpen, data 22/01, responsabile, esito «non applicabile», merce ordinaria, motivo.",
       "registra che nel carico ci sono solo transenne in acciaio, merce ordinaria: se ci fosse merce "
       "pericolosa l'esito sarebbe «richiede specialista» e decide il consulente ADR.",
       "Non trovo una nuova verifica ADR.", p_int02),

    # ── 22/01–25/01 · Richiamo della colata di Dicembre (ID storici fefo01–04) ──
    _p("fefo01", "Richiamo lotto", "Apri il richiamo della colata di Dicembre", "QM → Cruscotto e fornitori · Tracciabilità e richiami",
       "Prima si guarda dove è finita la colata, poi si apre il richiamo che blocca tutti i lotti collegati.",
       "materiale FERRO, la colata indicata dalla guida, data 22/01, motivo dell'avviso del fornitore.",
       "analizza la tracciabilità (la colata è diventata transenne di Beta e del Comune di Gamma) e apri il "
       "richiamo con il motivo scritto: il blocco vale per tutti i lotti a valle.",
       "Non trovo un nuovo richiamo con motivo.", p_fefo01),
    _p("fefo02", "Richiamo lotto", "Avvisa Beta del richiamo", "QM → Cruscotto e fornitori · Tracciabilità e richiami",
       "Ogni cliente coinvolto va avvisato e l'avviso va scritto nella pratica.",
       "il richiamo appena aperto, la consegna di Beta, esito «contattato», nota della telefonata, data 22/01.",
       "registra il contatto con Beta: chi, come e che cosa ti ha risposto. Una telefonata non scritta non "
       "esiste per un controllo.",
       "Non trovo un nuovo riscontro su un richiamo.", p_fefo02),
    _p("fefo03", "Richiamo lotto", "Avvisa il Comune di Gamma", "QM → Cruscotto e fornitori · Tracciabilità e richiami",
       "Il richiamo è completo solo quando tutti i clienti della tracciabilità sono avvisati.",
       "lo stesso richiamo, la consegna del Comune di Gamma, esito «contattato», nota, data 22/01.",
       "registra il contatto con il Comune: ora tutte e due le consegne della tracciabilità hanno un riscontro.",
       "Non trovo i riscontri di tutti i clienti del richiamo.", p_fefo03),
    _p("fefo04", "Richiamo lotto", "Registra le conferme scritte dei clienti", "QM → Cruscotto e fornitori · Tracciabilità e richiami",
       "Il cliente deve confermare per scritto che ha isolato la merce.",
       "per Beta e per il Comune: esito «confermato», nota con dove sono isolate le transenne, data 25/01.",
       "registra le due conferme: il richiamo resta aperto finché le transenne non rientrano con un reso "
       "autorizzato; chiuderlo prima vorrebbe dire perderne le tracce.",
       "Non trovo le conferme scritte di tutti i clienti del richiamo.", p_fefo04),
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
