import asyncio, json, os
from playwright.async_api import async_playwright
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','collaudo'); os.makedirs(OUT,exist_ok=True)
URL='file://'+os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','master_drone_wms.html'))
async def S(pg,expr): return await pg.evaluate("(()=>{const S=MDW.S;return "+expr+"})()")
async def wait(pg,expr,ms=240000):
    await pg.wait_for_function("(()=>{const S=MDW.S;return "+expr+"})()",timeout=ms)
async def click(pg,sel):
    try: await pg.click(sel,timeout=8000)
    except Exception as e:
        await pg.screenshot(path="/tmp/fail.png"); print("FAIL",sel, await pg.evaluate("[MDW.S.phase,MDW.S.drone.state,document.querySelector(\"main\").innerText.slice(0,300)]")); raise
async def sel(pg,css,val): await pg.select_option(css,val)
async def scenario(pg, n, errori):
    await pg.evaluate(f"MDW.S=MDW.nuovo({n});MDW.renderAll()")
    await sel(pg,'#sel-vel','8')
    await click(pg,'#menu-plan')
    sc=await pg.evaluate(f"MDW.SCEN[{n}].corsie")
    for c in sc: await pg.check('#cor-'+c)
    await sel(pg,'#sel-prio','A' if (errori and n==2) else await pg.evaluate(f"MDW.SCEN[{n}].priorita"))
    await pg.check('#chk-geo')
    await click(pg,'#btn-conferma-piano')
    await click(pg,'#menu-pre')
    if errori:
        await click(pg,'#btn-avvia')   # decollo senza controlli -> bloccato
    await click(pg,'#btn-ricarica'); 
    for k in ['aree','operatori','link','stazione','luce']: await click(pg,'#chk-btn-'+k)
    await wait(pg,"S.drone.state==='FERMO'")
    await click(pg,'#chk-btn-batteria')
    await click(pg,'#btn-avvia')
    await pg.screenshot(path=f'{OUT}/es{n}_{"err" if errori else "ok"}_decollo.png')
    shot=False
    while True:
        await wait(pg,"S.phase==='review' || (S.pending && !S.hold)")
        ph=await S(pg,"S.phase")
        if ph=='review': break
        tipo=await S(pg,"S.pending.tipo")
        if not shot: await pg.screenshot(path=f'{OUT}/es{n}_evento_{tipo}.png'); shot=True
        if errori and tipo=='operatore': await click(pg,'#ev-opt-forza')
        if errori and tipo=='link': await click(pg,'#ev-opt-ripeti')
        best={'operatore':'attendi','ostacolo':'salta' if errori else 'sorvolo','link':'avvisa','batteria':'richiama'}[tipo]
        await click(pg,'#ev-opt-'+best)
    await click(pg,'#menu-reg'); await pg.screenshot(path=f'{OUT}/es{n}_registro.png',full_page=True)
    await click(pg,'#menu-ric')
    rows=await pg.evaluate("((()=>{const S=MDW.S;return Object.keys(S.wms).filter(l=>MDW.SCEN[S.scen].corsie.includes(l[0]))})())")
    # riletture
    for l in rows:
        if await pg.evaluate(f"MDW.esito(MDW.S,'{l}').k")=='NONATT' and await S(pg,f"S.letture['{l}'].img")=='riflesso':
            await sel(pg,'#az-'+l,'rileggi')
    if errori:
        await sel(pg,'#az-B-04-2','conferma') if 'B-04-2' in rows else None   # conferma non ammessa
    if await S(pg,"(function(){return S.rescan.length>0 || Object.keys(S.letture).length < MDW.SCEN[S.scen].corsie.length*12 - S.interdette.length})()"):
        await click(pg,'#menu-cc')
        await click(pg,'#btn-ricarica'); await wait(pg,"S.drone.state==='FERMO'")
        await click(pg,'#btn-riprog')
        await wait(pg,"S.phase==='review' && S.drone.state==='FERMO'")
        await click(pg,'#menu-ric')
    await click(pg,'#btn-conf-tutte')
    for l in rows:
        if not await S(pg,f"!!S.dec['{l}']"): await sel(pg,'#az-'+l,'verifica')
    await wait(pg,"Object.values(S.verifiche).every(v=>v.stato==='eseguita')")
    for l in rows:
        if await S(pg,f"S.dec['{l}'].azione")=='verifica':
            a=await pg.evaluate(f"MDW.atteso(MDW.S,'{l}')")
            p='nessuna' if 'nessuna' in a else a[0]
            if errori and l=='A-03-2': p='trasferimento'
            await sel(pg,'#pr-'+l,p)
            if p=='rettifica': await sel(pg,'#bs-'+l,'stima' if errori else 'conteggio')
    await pg.screenshot(path=f'{OUT}/es{n}_riconciliazione.png',full_page=True)
    await click(pg,'#menu-app'); await click(pg,'#btn-approva')
    if errori:
        await pg.screenshot(path=f'{OUT}/es{n}_approvazione_respinta.png',full_page=True)
        await click(pg,'#menu-ric')
        await sel(pg,'#pr-A-03-2','rettifica'); await sel(pg,'#bs-A-03-2','conteggio')
        await sel(pg,'#bs-B-04-2','conteggio')
        await click(pg,'#menu-app'); await click(pg,'#btn-approva')
    await pg.screenshot(path=f'{OUT}/es{n}_{"err" if errori else "ok"}_approvazione.png',full_page=True)
    await click(pg,'#menu-rep'); await click(pg,'#btn-report')
    await pg.screenshot(path=f'{OUT}/es{n}_{"err" if errori else "ok"}_report.png',full_page=True)
    v=await pg.evaluate("MDW.valuta(MDW.S)")
    return v, await S(pg,"S.errori.map(e=>e.msg)"), await S(pg,"S.registrazioni")
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1600,'height':1000},accept_downloads=True)
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:(errs.append(str(e)),print('Errore JS',e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        res={}
        for n,e in [(1,False),(2,False),(2,True)]:
            v,er,reg=await scenario(pg,n,e)
            res[f'es{n}_{"errori" if e else "pulito"}']={'punteggio':v['tot'],'voci_perse':[x for x in v['voci'] if x['punti']<x['max']],'errori':er,'proposte':len(reg),'valore':round(sum(r['valore'] for r in reg),2)}
            print(n,e,v['tot'],er)
        # pulsanti barra
        btn={}
        await pg.evaluate("()=>{window.print=()=>{window.__stampe=(window.__stampe||0)+1}}")
        await click(pg,'#tb-salva'); btn['Salva']=await pg.evaluate("!!localStorage.getItem('MASTER_DRONE_WMS_v1')")
        await click(pg,'#tb-controlla'); btn['Controlla']=await pg.is_visible('#modal.on'); await pg.click('#modal [data-act=chiudi]')
        await click(pg,'#tb-test'); await pg.wait_for_timeout(300); btn['Test']=await pg.evaluate("window.__ultimoTest.every(t=>t.ok)"); await pg.click('#modal [data-act=chiudi]')
        h0=await S(pg,"S.hint"); await click(pg,'#tb-sugg'); btn['Suggerimento']=(await S(pg,"S.hint"))==h0+1; await pg.click('#modal [data-act=chiudi]')
        async with pg.expect_download() as d: await click(pg,'#tb-relazione')
        dl=await d.value; await dl.save_as(f'{OUT}/relazione_esempio.html'); btn['Scarica relazione']=os.path.getsize(f'{OUT}/relazione_esempio.html')>5000
        async with pg.expect_download() as d: await click(pg,'#tb-json')
        dl=await d.value; await dl.save_as(f'{OUT}/risultati_esempio.json'); j=json.load(open(f'{OUT}/risultati_esempio.json')); btn['Esporta JSON']=j['interfaccia_erp']['registrazione_automatica'] is False
        await click(pg,'#tb-stampa'); st=await pg.evaluate("[window.__stampe, document.querySelector('#print-area').innerText.length]"); print('STAMPA',st); btn['Stampa report']=st[0]==1 and st[1]>500
        # salvataggio e ripresa
        before=await S(pg,"S.seq"); await pg.reload(); await pg.wait_for_timeout(400); btn['Ripresa dopo ricarica pagina']=(await S(pg,"S.seq"))>=before
        await click(pg,'#tb-azzera'); await pg.click('[data-act="azzera-ok"]'); btn['Azzera e rifai']=(await S(pg,"S.phase"))=='plan' and (await S(pg,"S.log.length"))==0
        # duplicati
        await click(pg,'#menu-plan'); await pg.check('#cor-A'); await sel(pg,'#sel-prio','A'); await pg.check('#chk-geo'); await click(pg,'#btn-conferma-piano')
        await click(pg,'#menu-pre'); await click(pg,'#chk-btn-link'); await click(pg,'#chk-btn-link')
        btn['Controllo duplicato ignorato']=(await S(pg,"S.log.filter(x=>x.esito==='duplicato').length"))==1
        # tutor dorato
        btn['Contorno dorato presente']=await pg.evaluate("document.querySelectorAll('.vg-target').length===1")
        res['pulsanti']=btn; res['errori_javascript']=errs
        print(json.dumps(btn,indent=1)); print('JS errors',errs)
        json.dump(res,open(f'{OUT}/risultati_collaudo.json','w'),indent=2,ensure_ascii=False)
        await b.close()
asyncio.run(main())
