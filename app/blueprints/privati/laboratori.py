"""Laboratori brevi INT01–INT09 del corso Magazziniere 5.0: solo online, salvati per allievo, visibili al docente.

Fino al 26/12/2026 salvavano soltanto nel browser: il docente non vedeva nulla e cambiando computer il lavoro spariva.
Ora ogni laboratorio riceve MCSalva al posto di localStorage: lo stato sta in StatoLavoro («w5int-int01»…).
"""
import json
from pathlib import Path

from ...db import Sessione, StatoLavoro, adesso, db

CARTELLA = Path(__file__).resolve().parent.parent / "portale" / "materiali_integrativi"
# nome: (file, titolo, minuti, passi da completare oppure None se il laboratorio conta le risposte)
LAB = {
    "int01": ("INT01_Magazzino_Fisico.html", "Organizzazione del magazzino fisico", 60, 8),
    "int02": ("INT02_Barcode_Lotti_Scadenze.html", "Barcode, lotti e scadenze", 30, 7),
    "int03": ("INT03_Stoccaggio_WMS.html", "Stoccaggio WMS", 60, 8),
    "int04": ("INT04_Picking_Packing.html", "Picking e packing", 60, 8),
    "int05": ("INT05_Caricamento_Trasporti.html", "Caricamento e trasporti", 60, 8),
    "int06": ("INT06_Pianificazione_Scorte.html", "Pianificazione delle scorte", 60, 8),
    "int07": ("INT07_Sicurezza_Magazzino.html", "Sicurezza del magazzino", 60, None),
    "int08": ("INT08_Dashboard_KPI.html", "Dashboard e KPI", 30, None),
    "int09": ("INT09_Prova_Pratica_Finale.html", "Prova pratica finale", 60, None),
}
MAX = 300_000

_SHIM = """<script>(function(){var C=__CFG__,v=C.stato,t=null,b=null;
function dice(x,err){if(!b)return;b.textContent=x;b.style.color=err?'#ffb4a8':'#bdf0c4'}
function manda(){if(!C.attivo||v===null)return;fetch(C.url,{method:'POST',keepalive:v.length<60000,credentials:'same-origin',
headers:{'Content-Type':'application/json','X-CSRF':C.csrf},body:JSON.stringify({stato:v})})
.then(function(r){dice(r.ok?'✓ Lavoro salvato online':'⚠ Non salvato: ricarica la pagina',!r.ok)})
.catch(function(){dice('⚠ Non salvato: controlla la connessione',true)})}
window.MCSalva={getItem:function(k){if(v!==null||!C.attivo)return v;
try{var x=localStorage.getItem(k);if(x&&confirm('In questo browser c’è un lavoro di questo laboratorio mai salvato online.\\n\\nÈ tuo? OK = lo salvo nel tuo account. Annulla = parti da zero.')){v=x;localStorage.removeItem(k);manda()}}catch(e){}return v},
setItem:function(k,x){v=String(x);if(!C.attivo)return;dice('Salvataggio…');clearTimeout(t);t=setTimeout(function(){t=null;manda()},1200)},
removeItem:function(){clearTimeout(t);t=null;v='{}';if(!C.attivo)return;var r=new XMLHttpRequest();r.open('POST',C.url,false);r.setRequestHeader('Content-Type','application/json');r.setRequestHeader('X-CSRF',C.csrf);try{r.send(JSON.stringify({stato:v}))}catch(e){}}};
window.addEventListener('pagehide',function(){if(t){clearTimeout(t);t=null;manda()}});
document.addEventListener('DOMContentLoaded',function(){var d=document.createElement('div');
d.style.cssText='display:flex;gap:18px;flex-wrap:wrap;justify-content:space-between;background:#10273d;color:#fff;padding:10px 16px;font:600 14px system-ui,sans-serif';
var a=document.createElement('a');a.href=C.torna;a.textContent='← Torna al corso';a.style.color='#ffd277';b=document.createElement('span');b.setAttribute('role','status');
d.appendChild(a);d.appendChild(b);document.body.insertBefore(d,document.body.firstChild);
dice(C.attivo?'Il lavoro si salva online da solo':'Vista docente: le prove non vengono salvate')});
if(C.attivo){var u=Date.now();['click','keydown','mousemove','touchstart'].forEach(function(e){document.addEventListener(e,function(){u=Date.now()},{passive:true})});
var batti=function(){if(document.visibilityState==='hidden'||Date.now()-u>600000)return;fetch('/api/battito',{method:'POST',
headers:{'Content-Type':'application/json','X-CSRF':C.csrf},body:JSON.stringify({pagina:C.pagina})}).catch(function(){})};batti();setInterval(batti,60000)}
})();</script>
"""


def slot(nome):
    return "w5int-" + nome


def pagina(nome, u, csrf, url, torna):
    """HTML del laboratorio collegato al salvataggio online. Al docente si apre vuoto e non salva."""
    html = (CARTELLA / LAB[nome][0]).read_text(encoding="utf-8")
    riga = None if u.docente else StatoLavoro.query.filter_by(utente_id=u.id, versione=slot(nome)).first()
    cfg = {"attivo": not u.docente, "stato": riga.dati if riga else None, "csrf": csrf, "url": url, "torna": torna, "pagina": slot(nome)}
    # «</» non può chiudere lo script: lo stato è scritto dall'allievo
    cj = json.dumps(cfg).replace("</", "<\\/")
    html = html.replace("localStorage.", "MCSalva.").replace("Tutor operativo", "Virgilio · il tuo tutor")
    return html.replace("<script", _SHIM.replace("__CFG__", cj) + "<script", 1)


def salva(nome, u, testo):
    """(ok, http). Accetta solo un oggetto JSON entro il limite."""
    if not isinstance(testo, str) or len(testo) > MAX:
        return False, 400
    try:
        if not isinstance(json.loads(testo), dict):
            return False, 400
    except ValueError:
        return False, 400
    r = StatoLavoro.query.filter_by(utente_id=u.id, versione=slot(nome)).first()
    if r is None:
        db.session.add(StatoLavoro(utente_id=u.id, versione=slot(nome), dati=testo))
    else:
        r.dati, r.rev, r.aggiornato = testo, (r.rev or 0) + 1, adesso()
    db.session.commit()
    return True, 200


def riepilogo(nome, dati):
    """Che cosa ha fatto l'allievo: passi, tentativi, relazione scritta e risposte date."""
    try:
        s = json.loads(dati)
    except (TypeError, ValueError):
        return None
    if not isinstance(s, dict):
        return None
    fatti = s.get("done")
    risposte = s.get("answers") or s.get("a") or s.get("values") or {}
    risposte = risposte if isinstance(risposte, dict) else {}
    tentativi = s.get("attempts") or s.get("attempt") or {}
    tentativi = sum(x for x in tentativi.values() if isinstance(x, int)) if isinstance(tentativi, dict) else 0
    n, tot = (sum(1 for x in fatti.values() if x) if isinstance(fatti, dict) else 0), LAB[nome][3]
    if tot:
        stato = f"{min(n, tot)}/{tot} passi"
    elif nome == "int08":
        stato = f"{n} risposte corrette"
    elif nome == "int09":
        stato = ("Consegnata" if fatti is True else "In corso") + f" · {len(risposte)} risposte" + (f" · {s.get('mode')}" if s.get("mode") else "")
    else:
        stato = f"{len(risposte)} risposte date"
    return {"stato": stato, "completo": bool(tot and n >= tot) or fatti is True, "tentativi": tentativi, "relazione": str(s.get("relation") or "")[:6000],
            "risposte": [(str(k), str(v)[:300]) for k, v in sorted(risposte.items(), key=lambda x: str(x[0]))][:120],
            "registro": [str(x)[:300] for x in (s.get("log") or [])][-60:] if isinstance(s.get("log"), list) else []}


def secondi(uid, nome):
    return sum(x.secondi_attivi or 0 for x in Sessione.query.filter_by(utente_id=uid, ultima_pagina=slot(nome)).all())
