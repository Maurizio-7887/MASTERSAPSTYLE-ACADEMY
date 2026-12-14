#!/usr/bin/env python3
"""Genera la versione standalone (un solo file HTML) del sistema integrato e dello studio a memoria.

Uso:  python tools/standalone_erp.py [percorso/uscita.html] [--profilo completo|magazzino]
      --profilo magazzino: solo il lato magazzino (WMS, inventario, spedizione, innovazione, più le pagine di acquisto e
      vendita che servono a far entrare e uscire la merce) per le classi di magazzino; senza lo studio privato.

È lo stesso codice delle pagine online (logica, pagine, stili), messo in un file che si apre senza internet:
- tutte le aree del sistema integrato (Vendite, Acquisti, Produzione, Magazzino, Contabilità, Gruppo…), con un menù a sinistra;
- lo «Studio a memoria» (le stesse domande dello studio privato), con il ripasso salvato nel browser;
- esporta / importa del lavoro in un file JSON, per non perderlo e per spostarlo da un computer all'altro.
Niente guida passo passo, niente pannello docente, niente sincronia con il portale e niente funzioni AI: per quelli resta la versione online.
Uso personale del docente: agli allievi non va dato (per loro vale il lavoro solo online).
Rilanciare lo script dopo ogni modifica del simulatore: il file si rigenera con le correzioni.
"""
import html as _html
import json
import os
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ.setdefault("SECRET_KEY", "standalone")
os.environ.setdefault("ACADEMY_DATI", "/tmp/standalone-academy")
Path(os.environ["ACADEMY_DATI"]).mkdir(parents=True, exist_ok=True)

from app.pagine import LABORATORI, _ERP_GRUPPI, _ERP_JS  # noqa: E402

CHIAVE = "ferro-transenne-fi-2026-erp-ft-civilistico"
ORDINE = ["erp_dati", "erp_vendite", "erp_acquisti", "erp_produzione", "erp_magazzino", "erp_inventario", "erp_spedizione", "erp_innovazione",
          "erp_fi", "erp_cespiti", "erp_chiusura", "erp_controllo", "erp_costi", "erp_copa", "erp_bpc", "erp_tesoreria", "erp_finanza", "erp_valute",
          "erp_paghe", "erp_talenti", "erp_qualita", "erp_manutenzione", "erp_progetti", "erp_gruppo"]
PROFILI = {
    "completo": {"titolo": "MASTERSAPSTYLE · sistema integrato e studio a memoria", "studio": True, "pagine": None},
    "magazzino": {"titolo": "MASTERSAPSTYLE · Magazzino 5.0 (WMS)", "studio": False, "pagine": {
        "erp_dati": ["avvio", "anagrafiche"], "erp_acquisti": ["ordini", "entrate", "fatture"], "erp_vendite": ["ordini", "crediti", "consegne", "fatture", "resi"],
        "erp_produzione": ["ordini", "avanzamento"], "erp_magazzino": None, "erp_inventario": None, "erp_spedizione": None, "erp_innovazione": None}},
}
CSS = ["app/static/css/fiori.css", "app/static/css/laboratori.css", "app/static/css/vista-semplice.css"]


def percorso(f):
    return ROOT / ("app/static/" + f[1] if f[0] == "static" else "app/blueprints/" + f[0].replace(".static", "") + "/static/" + f[1])


def blocco(testo, nome):
    m = re.search(r"{%\s*block " + nome + r"\s*%}(.*?){%\s*endblock\s*%}", testo, re.S)
    return _html.unescape(re.sub(r"{{.*?}}|{%.*?%}", "", m.group(1)).strip()) if m else ""


PORTALE = re.compile(r"\s*(Il lavoro si salva sul portale[^.]*\.|[^.]*si consegna dalla tua area[^.]*\.)")


def nota_standalone(testo):
    """Nella versione standalone il lavoro non va al portale: resta nel browser e si esporta."""
    t = PORTALE.sub("", testo or "").strip()
    return (t + " " if t else "") + "Il lavoro resta in questo browser: salvalo o consegnalo con «Esporta il lavoro» in alto."


def url_pagina(bp, ep):
    """Il pezzo di indirizzo dopo /s4/ (serve a intercettare i collegamenti fra le pagine)."""
    sorgente = (ROOT / "app/blueprints" / bp / "__init__.py").read_text(encoding="utf-8")
    pref = re.search(r'url_prefix="/<versione>/s4/([^"]+)"', sorgente).group(1)
    m = re.search(r'@bp\.route\("([^"]*)"\)\s*\ndef ' + re.escape(ep) + r"\(", sorgente)
    if m:
        return pref + m.group(1)
    if 'add_url_rule("/" + _nome' in sorgente:   # pagine registrate in serie (Finanza): /<nome>
        return pref + "/" + ep
    return pref + "/"


def costruisci(profilo="completo"):
    prof = PROFILI[profilo]
    tutti = [k for k in ORDINE if k in LABORATORI and LABORATORI[k].get("slot") == "erp-ft"]
    erp = tutti if prof["pagine"] is None else [k for k in tutti if k in prof["pagine"]]
    pagine_js = {bp: _ERP_JS[bp] for bp in erp}
    nomi_pagine = set(_ERP_JS.values())
    comuni, visti = [], set()
    for bp in tutti:   # la logica di tutti i moduli serve sempre: il sistema integrato è uno solo
        for f in LABORATORI[bp]["js"]:
            k = f"{f[0]}/{f[1]}"
            if f[1] in nomi_pagine or k in visti:
                continue
            visti.add(k)
            comuni.append(f)
    menu, sezioni, script_pagine, rotte = [], {}, {}, {}
    css = "\n".join((ROOT / c).read_text(encoding="utf-8") for c in CSS)
    for bp in erp:
        lab = LABORATORI[bp]
        script_pagine[bp] = percorso((f"{bp}.static", pagine_js[bp])).read_text(encoding="utf-8")
        voci = []
        for p in lab["pagine"]:
            scelte = prof["pagine"] and prof["pagine"].get(bp)
            if scelte and p["endpoint"] not in scelte:
                continue
            t = (ROOT / "app/blueprints" / bp / "templates" / bp / f"{p['endpoint']}.html")
            testo = t.read_text(encoding="utf-8") if t.exists() else ""
            id_ = f"{bp}.{p['endpoint']}"
            sezioni[id_] = {"bp": bp, "pagina": p["endpoint"], "titolo": p["titolo"], "icona": p.get("icona", ""), "tcode": p.get("tcode", ""),
                            "intro": blocco(testo, "intro"), "nota": nota_standalone(blocco(testo, "nota"))}
            rotte[url_pagina(bp, p["endpoint"]).rstrip("/")] = id_
            voci.append(id_)
        menu.append({"area": _ERP_GRUPPI.get(bp, bp), "voci": voci})
    js_comuni = "\n;\n".join(percorso(f).read_text(encoding="utf-8") for f in [("static", "js/lab-motore.js")] + comuni)
    # le pagine costruiscono alcuni collegamenti dall'indirizzo (location.pathname): nel file si usa l'indirizzo «online» della pagina aperta
    finto = lambda js: re.sub(r"(?<![\w.])(?:window\.)?location\.pathname(?!\s*=[^=])", "(window.SA_PATH || location.pathname)", js)  # noqa: E731
    js_comuni = finto(js_comuni)
    script_pagine = {k: finto(v) for k, v in script_pagine.items()}
    # pagine con script in più (chiusura mensile) e librerie 3D del piano di carico
    extra = {}
    if "erp_costi.mensile" in sezioni:
        extra["erp_costi.mensile"] = [finto((ROOT / "app/static/js/erp/chiusura-mensile.js").read_text(encoding="utf-8")), finto((ROOT / "app/blueprints/erp_costi/static/mensile-pagine.js").read_text(encoding="utf-8"))]
    css += "\n" + (ROOT / "app/static/css/chiusura-mensile.css").read_text(encoding="utf-8")
    js_3d = ""
    if "erp_spedizione" in erp:
        js_3d = "\n;\n".join((ROOT / "app/blueprints/erp_spedizione/static" / x).read_text(encoding="utf-8") for x in ("vendor/three-0.128.0.min.js", "vendor/OrbitControls-0.128.0.js", "piano-3d.js"))
    domande = (ROOT / "app/blueprints/studio/static/studio-domande.js").read_text(encoding="utf-8")
    studio = (ROOT / "app/blueprints/studio/static/studio-app.js").read_text(encoding="utf-8")
    codici = (ROOT / "app/static/js/codici-sap.js").read_text(encoding="utf-8")
    dati = {"chiave": CHIAVE, "menu": menu, "sezioni": sezioni, "rotte": rotte, "generato": date.today().isoformat()}
    sicuro = lambda s: s.replace("</script", "<\\/script")  # noqa: E731
    return f"""<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{prof["titolo"]} (standalone)</title>
<style>{css}
body.sa{{margin:0;display:flex;min-height:100vh;font-family:system-ui,Segoe UI,Roboto,sans-serif;background:#eef1f6}}
#sa-menu{{width:270px;flex:none;background:#1b2f4b;color:#fff;overflow:auto;max-height:100vh;position:sticky;top:0;padding:10px 8px;font-size:.9rem}}
#sa-menu h2{{font-size:1rem;margin:6px 6px 10px}} #sa-menu details{{margin:2px 0}} #sa-menu summary{{cursor:pointer;padding:5px 6px;font-weight:700}}
#sa-menu a{{display:block;color:#dbe7f5;text-decoration:none;padding:4px 10px 4px 18px;border-radius:5px}} #sa-menu a.attivo,#sa-menu a:hover{{background:#2f5d8f;color:#fff}}
#sa-main{{flex:1;min-width:0;padding:14px 22px}} .sa-barra{{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}} .sa-barra button,.sa-barra label{{padding:7px 12px;border-radius:7px;border:1px solid #9bb3cc;background:#fff;cursor:pointer;font-size:.88rem}}
.msa-card{{background:#fff;border:1px solid #d9e2ec;border-radius:10px;padding:14px 16px;margin:0 0 14px}} .msa-btn{{padding:8px 14px;border-radius:7px;border:1px solid #1866b4;background:#1866b4;color:#fff;cursor:pointer}} .msa-btn.sec{{background:#fff;color:#1866b4}}
.msa-tab{{border-collapse:collapse;width:100%}} .msa-tab td,.msa-tab th{{border-bottom:1px solid #e3e8ef;padding:5px 7px;text-align:left;vertical-align:top}} .msa-nota{{color:#456}}
</style></head>
<body class="sa msa-lab">
<nav id="sa-menu"><h2>{prof["titolo"]}</h2>{'<a href="#" data-vai="studio">🎓 Studio a memoria</a>' if prof["studio"] else ""}<div id="sa-voci"></div>
<p style="margin:14px 8px;font-size:.78rem;color:#aac">Generato il {dati['generato']} dalla versione online. Il lavoro resta in questo browser: esportalo per non perderlo.</p></nav>
<div id="sa-main">
<div class="sa-barra"><button type="button" id="sa-esporta">⬇ Esporta il lavoro (JSON)</button><label>⬆ Importa il lavoro <input type="file" id="sa-importa" accept=".json" hidden></label><button type="button" id="sa-azzera">Ricomincia da zero</button></div>
<section id="sa-sim"><div class="msa-lp-intro"><h1 id="sa-titolo"></h1><p id="sa-intro"></p></div><div id="lab" class="lab"></div><p class="msa-lp-nota" id="sa-nota"></p></section>
<section id="sa-studio" hidden><h1>Studio a memoria</h1><div id="studio" data-csrf="" data-api="" data-sim="/vuoto/s4/"></div></section>
</div>
<script>window.SA = {json.dumps(dati, ensure_ascii=False)};
window.SA_PAGINE = {sicuro(json.dumps(script_pagine, ensure_ascii=False))};
window.SA_EXTRA = {sicuro(json.dumps(extra, ensure_ascii=False))};
window.LAB_PAGINA = {{chiave: SA.chiave, pagina: 'avvio', slot: 'erp-ft'}};</script>
<script>{sicuro(js_comuni)}</script>
<script>{sicuro(codici)}</script>
{"<script>" + sicuro(js_3d) + "</script>" if js_3d else ""}
{"<script>" + sicuro(domande) + "</script>" if prof["studio"] else ""}
<script>
(function () {{
  'use strict';
  var esc = function (s) {{ return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {{ return {{'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}}[c]; }}); }};
  var voci = document.getElementById('sa-voci');
  voci.innerHTML = SA.menu.map(function (g) {{ return '<details><summary>' + esc(g.area) + '</summary>' + g.voci.map(function (id) {{ var p = SA.sezioni[id]; return '<a href="#' + id + '" data-vai="' + id + '">' + esc(p.icona + ' ' + p.titolo) + '</a>'; }}).join('') + '</details>'; }}).join('');
  var studioAvviato = false;
  function vai(id) {{
    document.querySelectorAll('#sa-menu a').forEach(function (a) {{ a.classList.toggle('attivo', a.dataset.vai === id); }});
    var sim = document.getElementById('sa-sim'), st = document.getElementById('sa-studio');
    if (id === 'studio') {{
      sim.hidden = true; st.hidden = false;
      if (!studioAvviato) {{ studioAvviato = true; var s = document.createElement('script'); s.text = {json.dumps(sicuro(studio)) if prof['studio'] else json.dumps('')}; document.body.appendChild(s); }}
      return;
    }}
    var p = SA.sezioni[id] || SA.sezioni['erp_dati.avvio']; sim.hidden = false; st.hidden = true;
    var det = document.querySelector('#sa-menu a[data-vai="' + id + '"]'); if (det && det.closest('details')) det.closest('details').open = true;
    document.getElementById('sa-titolo').innerHTML = esc(p.icona + ' ' + p.titolo) + ' <span class="lab-tc">' + esc(p.tcode) + '</span>';
    document.getElementById('sa-intro').textContent = p.intro; document.getElementById('sa-nota').textContent = p.nota;
    var lab = document.getElementById('lab'), nuovo = lab.cloneNode(false); lab.parentNode.replaceChild(nuovo, lab);   // via i vecchi ascoltatori
    window.LAB_PAGINA = {{chiave: SA.chiave, pagina: p.pagina, slot: 'erp-ft'}};
    window.SA_PATH = '/vuoto/s4/' + (Object.keys(SA.rotte).find(function (r) {{ return SA.rotte[r] === id; }}) || '');
    // niente laboratorio di ragioneria nella versione standalone: le pagine non restano sospese in attesa della prova
    try {{ var Nn = SD4.avvia(SA.chiave); if (Nn.S && Nn.S.msaRagioneria && (Nn.S.msaRagioneria.coda || []).length) {{ Nn.S.msaRagioneria.coda = []; Nn.salva(); }} }} catch (e) {{ /* sistema non ancora avviato */ }}
    try {{ (0, eval)(SA_PAGINE[p.bp]); (SA_EXTRA[id] || []).forEach(function (x) {{ (0, eval)(x); }}); }} catch (e) {{ nuovo.innerHTML = '<div class="lab-esito ko">⚠ Questa pagina non si apre nella versione standalone: ' + esc(e.message) + '</div>'; }}
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
    window.scrollTo(0, 0);
  }}
  document.addEventListener('click', function (ev) {{
    var a = ev.target.closest && ev.target.closest('a'); if (!a) return;
    if (a.dataset.vai) {{ ev.preventDefault(); vai(a.dataset.vai); return; }}
    var h = a.getAttribute('href') || '', k = h.indexOf('/s4/');
    if (k >= 0) {{ ev.preventDefault(); var r = h.slice(k + 4).split(/[?#]/)[0].replace(/\\/$/, ''); var id = SA.rotte[r] || SA.rotte[r.split('/')[0]];
      if (id) vai(id); else alert('Questa pagina non è nella versione standalone: ' + r); }}
  }}, true);
  // esporta / importa / azzera (il lavoro del sistema integrato e il ripasso)
  document.getElementById('sa-esporta').addEventListener('click', function () {{
    var dati = {{sistema: localStorage.getItem(SA.chiave), studio: localStorage.getItem('msa-studio-sap'), esportato: new Date().toISOString()}};
    var b = new Blob([JSON.stringify(dati)], {{type: 'application/json'}}), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = 'mastersapstyle-lavoro-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove();
  }});
  document.getElementById('sa-importa').addEventListener('change', function (ev) {{
    var f = ev.target.files[0]; if (!f) return; var r = new FileReader();
    r.onload = function () {{ try {{ var d = JSON.parse(r.result); if (d.sistema) localStorage.setItem(SA.chiave, d.sistema); if (d.studio) localStorage.setItem('msa-studio-sap', d.studio); location.reload(); }} catch (e) {{ alert('File non valido: ' + e.message); }} }};
    r.readAsText(f);
  }});
  document.getElementById('sa-azzera').addEventListener('click', function () {{ if (confirm('Cancellare il lavoro del sistema integrato in questo browser? Esporta prima, se vuoi tenerlo.')) {{ localStorage.removeItem(SA.chiave); location.hash = ''; location.reload(); }} }});
  vai((location.hash || '').slice(1) || 'erp_dati.avvio');
}})();
</script>
</body></html>
"""


if __name__ == "__main__":
    argomenti = [a for a in sys.argv[1:] if not a.startswith("--")]
    profilo = sys.argv[sys.argv.index("--profilo") + 1] if "--profilo" in sys.argv else "completo"
    argomenti = [a for a in argomenti if a != profilo]
    uscita = Path(argomenti[0]) if argomenti else ROOT / "dist" / ("MASTERSAPSTYLE_standalone.html" if profilo == "completo" else f"MASTERSAPSTYLE_{profilo}_standalone.html")
    uscita.parent.mkdir(parents=True, exist_ok=True)
    html = costruisci(profilo)
    uscita.write_text(html, encoding="utf-8")
    print(f"{uscita} · {len(html) // 1024} KB")
