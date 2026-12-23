"""Mette insieme l'avanzamento di ogni allievo: corsi del portale + altri programmi. Legge soltanto."""
import re
import unicodedata
from datetime import timedelta

from flask import url_for

from ...accesso import CORSI_GUIDE, CORSI_MAGAZZINO, corsi_assegnati
from ...db import GRUPPI, AvanzamentoGuida, GruppoAllievo, Sessione, Utente, adesso, db
from ...esercizi import ESERCIZI
from ...pagine import LABORATORI
from ..docente import CORSI_AULA, tempi
from . import fonti
from .modelli import MonitorCollegamento

ADESSO = timedelta(minutes=5)
FERMO = timedelta(days=7)
STATI = {"adesso": "🟢 Al lavoro adesso", "corso": "In corso", "fermo": "Fermo da più di 7 giorni", "mai": "Mai entrato", "finito": "✅ Finito"}
INTERNI = {"erp": ("Gestionale MASTERSAPSTYLE", "🏭"), "quiz": ("Quiz di ragioneria", "🧮"), "ifrs": ("Ragioneria internazionale IFRS e OIC", "🌍"),
           "rfid": ("Laboratorio RFID", "📡"), "varco": ("Varco RFID operativo", "🚛"), "regex": ("Laboratorio REGEX", "🔎")}
NOMI = {**{k: v[0] for k, v in INTERNI.items()}, **{k: v["nome"] for k, v in fonti.PROGRAMMI.items()}}
ICONE = {**{k: v[1] for k, v in INTERNI.items()}, **{k: v["icona"] for k, v in fonti.PROGRAMMI.items()}}
TITOLI = {"magazziniere-5-v2": "Magazziniere 5.0 — Gennaio (versione 2)", "executive-assistant": "Esercizio Executive Assistant nel gestionale"}
# laboratori del portale con una guida propria: pezzo dell'indirizzo → esercizio
PAGINE_LAB = {"alta-varieta": LABORATORI["alta_varieta"]["esercizio"], "ripetitiva": LABORATORI["ripetitiva"]["esercizio"],
              "riconciliazione": LABORATORI["riconciliazione"]["esercizio"], "casi-magazzino": LABORATORI["casi_magazzino"]["esercizio"],
              "varianti": LABORATORI["varianti"]["esercizio"], "servizi": "servizi-amministrazione"}
AUTONOMI = set(PAGINE_LAB.values())


def titolo(esercizio):
    return TITOLI.get(esercizio) or (ESERCIZI.get(esercizio) or {}).get("titolo") or esercizio


def _percento(fatti, totale):
    return min(100, round(100 * fatti / totale)) if totale else 0


def _voce(prog, tit, posizione, totale, fatti, passo, ultima, percento=None, **altro):
    percento = _percento(fatti, totale) if percento is None else percento
    return {"prog": prog, "nome": NOMI[prog], "icona": ICONE[prog], "titolo": tit, "posizione": posizione, "totale": totale, "fatti": fatti,
            "mancanti": max(0, totale - fatti), "percento": percento, "passo": passo, "ultima": ultima,
            "finito": bool(totale) and fatti >= totale, "iniziato": ultima is not None or fatti > 0, **altro}


# ── corsi del portale ────────────────────────────────────────────────────────────────────────
def voce_guida(g):
    passi = g.passi or {}
    fatti = sum(1 for i in range(g.totale or 0) if (passi.get(str(i)) or {}).get("stato") in ("auto", "mano"))
    if not passi:                                   # guide vecchie senza fotografia dei passi: vale il punto più avanti raggiunto
        fatti = g.posizione_massima or 0
    p = passi.get(str(g.posizione)) or {}
    return _voce("erp", titolo(g.esercizio), g.posizione, g.totale or 0, fatti, p.get("titolo") or f"Passo {g.posizione + 1}", g.aggiornato,
                 esercizio=g.esercizio, fase=p.get("gruppo") or "", check=url_for("docente.check", uid=g.utente_id, esercizio=g.esercizio),
                 avanzamento=url_for("docente.monitoraggio", uid=g.utente_id))


def _quiz(uid=None):
    """{uid: voce} — un'unità è fatta quando la sua verifica è superata."""
    from ..ragioneria_quiz.banca import UNITA
    from ..ragioneria_quiz.modelli import TentativoQuiz
    q = TentativoQuiz.query.with_entities(TentativoQuiz.utente_id, TentativoQuiz.unita, TentativoQuiz.modalita, TentativoQuiz.superato,
                                          TentativoQuiz.iniziato, TentativoQuiz.consegnato).filter(TentativoQuiz.stato != "annullato")
    if uid:
        q = q.filter(TentativoQuiz.utente_id == uid)
    per = {}
    for u, un, mod, ok, ini, fine in q.all():
        x = per.setdefault(u, {"ok": set(), "ultima": None, "unita": None})
        if mod == "verifica" and ok and un in UNITA:
            x["ok"].add(un)
        quando = fine or ini
        if quando and (x["ultima"] is None or quando > x["ultima"]):
            x["ultima"], x["unita"] = quando, un if un in UNITA else x["unita"]
    codici = list(UNITA)
    out = {}
    for u, x in per.items():
        pos = codici.index(x["unita"]) if x["unita"] else next((i for i, c in enumerate(codici) if c not in x["ok"]), len(codici) - 1)
        out[u] = _voce("quiz", "Verifiche per unità", pos, len(codici), len(x["ok"]), f"{codici[pos]} · {_nome_unita(UNITA[codici[pos]])}", x["ultima"],
                       check=url_for("ragioneria_quiz.docente_allievo", uid=u), superate=x["ok"])
    return out


def _nome_unita(v):
    return v if isinstance(v, str) else v.get("titolo", "")


def _ifrs(uid=None):
    """{uid: voce} — un modulo è fatto con laboratorio, scritture e test superati (stessa regola del corso)."""
    from ..ragioneria_internazionale import servizi as sv
    from ..ragioneria_internazionale.modelli import RiEvento, RiModulo, RiScrittura
    ev = db.session.query(RiEvento.utente_id, db.func.max(RiEvento.quando)).group_by(RiEvento.utente_id)
    mod, scr = RiModulo.query, db.session.query(RiScrittura.utente_id, RiScrittura.modulo, RiScrittura.modello).filter(RiScrittura.ok.is_(True))
    if uid:
        ev, mod, scr = ev.filter(RiEvento.utente_id == uid), mod.filter_by(utente_id=uid), scr.filter(RiScrittura.utente_id == uid)
    ultima, fatte, completi, recente = dict(ev.all()), {}, {}, {}
    for u, n, m in scr.distinct().all():
        fatte.setdefault((u, n), set()).add(m)
    for r in mod.all():
        if r.lab_ok and r.quiz_superato and len(fatte.get((r.utente_id, r.modulo), ())) >= len(sv.SCRITTURE.get(r.modulo, [])):
            completi.setdefault(r.utente_id, set()).add(r.modulo)
        if r.utente_id not in recente or r.aggiornato > recente[r.utente_id][0]:
            recente[r.utente_id] = (r.aggiornato, r.modulo)
        ultima.setdefault(r.utente_id, r.aggiornato)
    numeri = sorted(sv.MODULI)
    out = {}
    for u, quando in ultima.items():
        ok = completi.get(u, set())
        n = recente[u][1] if u in recente else next((x for x in numeri if x not in ok), numeri[-1])
        out[u] = _voce("ifrs", "Moduli del corso", numeri.index(n), len(numeri), len(ok), f"Modulo {n} · {sv.MODULI[n]['title']}", quando,
                       check=url_for("ragioneria_internazionale.docente_allievo", uid=u), completi=ok)
    return out


# ── programma in uso ─────────────────────────────────────────────────────────────────────────
def leggi_pagina(pagina):
    """Pagina del battito → (programma, esercizio oppure None = la guida ERP più recente)."""
    p = (pagina or "").split("?")[0]
    fissi = {"int10-rfid": "rfid", "int10-varco": "varco", "int11-regex": "regex"}
    if p in fissi:
        return fissi[p], None
    if p.startswith("virgilio:"):
        return "erp", "magazzino"
    if p.startswith("/ragioneria-quiz"):
        return "quiz", None
    if p.startswith("/ragioneria-internazionale"):
        return "ifrs", None
    pezzi = [x for x in p.split("/") if x]
    if len(pezzi) >= 2:
        if pezzi[1] in PAGINE_LAB:
            return "erp", PAGINE_LAB[pezzi[1]]
        if pezzi[1] == "int10-rfid":
            return ("varco" if pezzi[2:] == ["varco"] else "rfid"), None
        if pezzi[1] == "int11-regex":
            return "regex", None
        if pezzi[1] in ("magazzino-5-0", "magazziniere", "lezioni-magazzino"):
            return "erp", "magazzino"
        if pezzi[0] in ("vuoto", "completo"):
            return "erp", None
    return None, None          # ingresso, area personale…: non dice quale programma sta usando


GUIDE_MAGAZZINO = set().union(*(CORSI_GUIDE[c] for c in CORSI_MAGAZZINO)) | {"magazziniere-5-v2"}


def in_uso(uid, voci, sessione):
    """La voce del programma che l'allievo sta usando adesso (o l'ultimo che ha usato).

    Vince il segnale più recente fra la pagina aperta nel portale, il salvataggio della guida e gli altri programmi."""
    segnali = [(v["ultima"], 1, v) for v in voci if v["ultima"]]
    if sessione:
        prog, es = leggi_pagina(sessione.ultima_pagina)
        voce = None
        if prog == "erp":
            guide = [v for v in voci if v["prog"] == "erp" and v.get("esercizio") and v["ultima"]]
            if es == "magazzino":
                scelte = [v for v in guide if v["esercizio"] in GUIDE_MAGAZZINO]
            elif es:
                scelte = [v for v in guide if v["esercizio"] == es]
            else:
                scelte = [v for v in guide if v["esercizio"] not in AUTONOMI]
            voce = max(scelte, key=lambda v: v["ultima"], default=None)
            if voce is None:
                voce = _voce("erp", titolo(es) if es and es != "magazzino" else "Lavoro libero, senza guida", 0, 0, 0,
                             "Pagina aperta, nessun passo della guida ancora fatto", sessione.ultimo,
                             check=url_for("docente.monitoraggio", uid=uid))
        elif prog:
            voce = next((v for v in voci if v["prog"] == prog), None)
            if voce is None:
                pagina = {"rfid": "docente.rfid_pannello", "varco": "docente.varco_pannello", "regex": "docente.regex_pannello"}.get(prog)
                voce = _voce(prog, NOMI[prog], 0, 0, 0, "Pagina aperta", sessione.ultimo,
                             check=url_for(pagina) if pagina else url_for("ragioneria_%s.docente_allievo" % ("quiz" if prog == "quiz" else "internazionale"), uid=uid))
        if voce is not None:
            segnali.append((sessione.ultimo, 0, voce))
    if not segnali:
        return None
    quando, _, voce = max(segnali, key=lambda s: (s[0], s[1]))
    return {**voce, "quando": quando, "adesso": adesso() - quando <= ADESSO}


# ── altri programmi ──────────────────────────────────────────────────────────────────────────
def voci_esterne(a, uid=None):
    """Percorsi di un account di un altro programma, nello stesso formato dei corsi del portale."""
    out = []
    for p in a.get("percorsi") or [{"titolo": NOMI[a["prog"]], "posizione": 0, "totale": 0, "fatti": 0, "passo": "Corso non ancora iniziato"}]:
        ultimo = p is (a.get("percorsi") or [None])[0]     # il primo è il più recente: solo lui eredita l'ultima attività dell'account
        out.append(_voce(a["prog"], p.get("titolo") or "", p.get("posizione") or 0, p.get("totale") or 0, p.get("fatti") or 0, p.get("passo") or "",
                         a["ultima"] if ultimo else p.get("aggiornato"), percento=p.get("percento"), codice=p.get("codice"), chiave=a["chiave"], fasi=p.get("fasi"),
                         secondi=a.get("secondi") if ultimo else None, account=a.get("username") or a.get("email"),
                         check=url_for("monitoraggio_corsi.programma", prog=a["prog"], chiave=a["chiave"]),
                         apri=fonti.indirizzo(a["prog"]) + (a.get("apri") or "/")))
    return out


def _nome(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return tuple(sorted(re.findall(r"[a-z]+", s)))


def abbina(utenti, dati):
    """({uid: [account]}, [account senza allievo]) — a mano se deciso dal docente, da solo soltanto con la stessa email."""
    decisi = {(c.programma, c.chiave): c.utente_id for c in MonitorCollegamento.query.all()}
    per_email, per_nome, esistono = {}, {}, {u.id: u for u in utenti}
    for u in utenti:
        if u.email:
            per_email.setdefault(u.email.strip().lower(), []).append(u.id)
        per_nome.setdefault(_nome(u.nome), []).append(u.id)
    legati, liberi = {}, []
    for prog, d in dati.items():
        conta = {}
        for a in d["righe"]:
            conta[(a.get("email") or "").lower()] = conta.get((a.get("email") or "").lower(), 0) + 1
        for a in d["righe"]:
            a = dict(a)
            k, email = (prog, a["chiave"]), (a.get("email") or "").strip().lower()
            if k in decisi:
                uid, a["modo"] = decisi[k], "deciso da te"
            else:
                trovati = per_email.get(email, []) if email and conta.get(email) == 1 else []
                uid, a["modo"] = (trovati[0] if len(trovati) == 1 else None), "stessa email"
            if uid in esistono:
                legati.setdefault(uid, []).append(a)
            else:
                simili = per_nome.get(_nome(a.get("nome")), []) if k not in decisi else []
                a["proposta"] = esistono[simili[0]] if len(simili) == 1 else None
                a["separato"] = k in decisi
                liberi.append(a)
    return legati, liberi


# ── righe della pagina ───────────────────────────────────────────────────────────────────────
def _stato(voci, ultima):
    if ultima is None:
        return "mai"
    if adesso() - ultima <= ADESSO:
        return "adesso"
    if voci and all(v["finito"] for v in voci):
        return "finito"
    return "fermo" if adesso() - ultima > FERMO else "corso"


def _corsi_da_iniziare(u, voci):
    """Corsi a cui è abilitato nel portale ma che non ha ancora aperto."""
    corsi, fatti = corsi_assegnati(u), {v.get("esercizio") for v in voci}
    return corsi, [_voce("erp", CORSI_AULA.get(c, c), 0, 0, 0, "Mai aperto", None, check=url_for("docente.allievo", uid=u.id))
                   for c in sorted(corsi or ()) if not CORSI_GUIDE[c] & fatti]


def righe(solo=None):
    """(righe, account senza allievo, stato dei programmi). `solo` = id di un allievo."""
    utenti = Utente.query.filter_by(ruolo="allievo").order_by(Utente.nome).all()
    dati = fonti.tutti()
    legati, liberi = abbina(utenti, dati)
    gruppi = dict(db.session.query(GruppoAllievo.utente_id, GruppoAllievo.gruppo).all())
    ult = db.session.query(Sessione.utente_id, db.func.max(Sessione.ultimo).label("m")).group_by(Sessione.utente_id).subquery()
    sessioni = {s.utente_id: s for s in Sessione.query.join(ult, (ult.c.utente_id == Sessione.utente_id) & (ult.c.m == Sessione.ultimo)).all()}
    guide, q = {}, AvanzamentoGuida.query.order_by(AvanzamentoGuida.aggiornato.desc())
    for g in (q.filter_by(utente_id=solo) if solo else q).all():
        guide.setdefault(g.utente_id, []).append(g)
    quiz, ifrs, tempo = _quiz(solo), _ifrs(solo), tempi()
    out = []
    for u in utenti:
        if solo and u.id != solo:
            continue
        voci = [voce_guida(g) for g in guide.get(u.id, [])] + [x[u.id] for x in (quiz, ifrs) if u.id in x]
        corsi, da_iniziare = _corsi_da_iniziare(u, voci)
        for a in legati.get(u.id, []):
            voci += [{**v, "modo": a["modo"]} for v in voci_esterne(a)]
        uso = in_uso(u.id, voci, sessioni.get(u.id))
        ultima = max([d for d in [uso["quando"] if uso else None, u.ultimo_accesso] + [v["ultima"] for v in voci] if d], default=None)
        secondi = tempo.get(u.id, {}).get("secondi", 0) + sum(a.get("secondi") or 0 for a in legati.get(u.id, []))
        voci = sorted(voci, key=lambda v: (v["ultima"] is not None, v["ultima"] or adesso()), reverse=True) + da_iniziare
        out.append({"uid": u.id, "nome": u.nome, "username": u.username, "email": u.email or "", "attivo": u.attivo, "voci": voci, "uso": uso,
                    "corsi": corsi, "classi": [GRUPPI.get(gruppi.get(u.id, "aula"), "Aula")] + [a["classe"] for a in legati.get(u.id, []) if a.get("classe")],
                    "ultima": ultima, "secondi": secondi, "stato": _stato(voci, ultima), "scheda": url_for("monitoraggio_corsi.scheda", uid=u.id),
                    "check": url_for("docente.check", uid=u.id)})
    if not solo:
        for a in liberi:
            voci = voci_esterne(a)
            uso = in_uso(None, voci, None)
            out.append({"uid": None, "account": a, "nome": a["nome"], "username": a.get("username") or "", "email": a.get("email") or "",
                        "attivo": a.get("attivo", True), "voci": voci, "uso": uso, "corsi": set(), "classi": [a["classe"]] if a.get("classe") else [],
                        "ultima": a["ultima"], "secondi": a.get("secondi") or 0, "stato": _stato(voci, a["ultima"]),
                        "scheda": voci[0]["check"], "check": voci[0]["check"]})
    return out, liberi, dati


def fasi(uid, voce):
    """Elenco delle fasi di una voce, per la scheda dell'allievo: [{n, titolo, gruppo, stato: fatta|qui|manca}]."""
    if voce["prog"] == "erp" and voce.get("esercizio"):
        g = AvanzamentoGuida.query.filter_by(utente_id=uid, esercizio=voce["esercizio"]).order_by(AvanzamentoGuida.aggiornato.desc()).first()
        passi = (g.passi or {}) if g else {}
        grezze = [((passi.get(str(i)) or {}).get("titolo") or f"Passo {i + 1}", (passi.get(str(i)) or {}).get("gruppo") or "",
                   (passi.get(str(i)) or {}).get("stato") in ("auto", "mano") or (not passi and i < voce["fatti"])) for i in range(voce["totale"])]
    elif voce["prog"] == "quiz":
        from ..ragioneria_quiz.banca import UNITA
        grezze = [(f"{c} · {_nome_unita(v)}", "", c in voce["superate"]) for c, v in UNITA.items()]
    elif voce["prog"] == "ifrs":
        from ..ragioneria_internazionale import servizi as sv
        grezze = [(f"Modulo {n} · {sv.MODULI[n]['title']}", "", n in voce["completi"]) for n in sorted(sv.MODULI)]
    else:
        grezze = [(f["titolo"], f.get("gruppo") or "", f.get("stato") in ("auto", "mano")) for f in voce.get("fasi") or []]
    return [{"n": i + 1, "titolo": t, "gruppo": g, "stato": "fatta" if ok else "qui" if i == voce["posizione"] else "manca", "qui": i == voce["posizione"]}
            for i, (t, g, ok) in enumerate(grezze)]
