"""Accesso al laboratorio, progressi e salvataggio su slot separato (database locale di test)."""
import json
from tests._client import app, docente, entra
from app.db import db, Utente, Impostazione, StatoLavoro, AvanzamentoGuida
from app.pagine import LAB_SLOTS
from app.esercizi import ESERCIZI

def test_varianti_firenze():
    with app.app_context():
        ids={}
        for nome, corso in (("var.ragione","ragioneria"),("var.altro","ragioneria"),("var.mag","magazzino-unico")):
            u=Utente(username=nome,nome=nome,ruolo="allievo",deve_cambiare_password=False)
            u.imposta_password("password-test-var"); db.session.add(u); db.session.flush()
            ids[nome]=u.id
            db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}",valore=corso))
        for slot in ("erp-ft","lab-srv"):
            db.session.add(StatoLavoro(utente_id=ids["var.ragione"],versione=slot,dati='{"registrazioni":[]}',rev=7))
        db.session.commit()
    assert LAB_SLOTS["lab-var"].startswith("Ragioneria avanzata")
    assert ESERCIZI["varianti-amministrazione"]["versione"]=="lab-var"
    c=entra("var.ragione","password-test-var")
    for url in ("/vuoto/varianti/","/vuoto/varianti/giornale"):
        r=c.get(url); assert r.status_code==200
        h=r.get_data(as_text=True)
        for t in ("var-professionisti.js","var-parametri.js","var-conti.js","var-motore.js","var-pagine.js","varianti-amministrazione.js","lab-var-civilistico","cosa-successo.js","cronologia.js","fasi-virgilio.js"):
            assert t in h,t
        assert '"/api/stato/lab-var"' in h and '"progress_version": "lab-var"' in h
    with c.session_transaction() as s:
        token=s.get("csrf") or s.get("csrf_token")
    if not token:
        import re
        h=c.get("/vuoto/varianti/").get_data(as_text=True)
        token=re.search(r'"csrf": "([^"]+)"',h).group(1)
    assert c.get("/api/stato/lab-var").json["stato"] is None
    stato=json.dumps({"lab":"var","registrazioni":[],"var":{"fatte":{},"verificati":{}}})
    r=c.post("/api/stato/lab-var",json={"csrf":token,"stato":stato}); assert r.status_code==200,r.get_data(as_text=True)
    progress=c.post("/api/guida/progresso/varianti-amministrazione",json={"csrf":token,"versione":"erp-ft","posizione":0,"totale":1,"passi":[{"titolo":"Caso di prova","stato":""}]})
    assert progress.status_code==200,progress.get_data(as_text=True)
    with app.app_context():
        assert AvanzamentoGuida.query.filter_by(utente_id=ids["var.ragione"],esercizio="varianti-amministrazione").one().versione=="lab-var"
    altro=entra("var.altro","password-test-var")
    assert altro.get("/api/stato/lab-var").json["stato"] is None
    ripresa=entra("var.ragione","password-test-var")
    assert ripresa.get("/api/stato/lab-var").json["stato"]==stato
    with app.app_context():
        assert {x.versione:(x.rev,x.dati) for x in StatoLavoro.query.filter_by(utente_id=ids["var.ragione"]) if x.versione!="lab-var"}=={"erp-ft":(7,'{"registrazioni":[]}'),"lab-srv":(7,'{"registrazioni":[]}')}
    mag=entra("var.mag","password-test-var")
    assert mag.get("/vuoto/varianti/").status_code==403
    assert mag.get("/api/stato/lab-var").status_code==403
    assert docente().get("/vuoto/varianti/").status_code==200
