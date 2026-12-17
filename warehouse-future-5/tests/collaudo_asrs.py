import asyncio, json, os, sys
from playwright.async_api import async_playwright
BASE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); URL='file://'+os.path.abspath(os.path.join(BASE,'master_asrs.html')); OUT=os.path.abspath(os.path.join(BASE,'collaudo','asrs')); os.makedirs(OUT,exist_ok=True)
async def S(pg,e): return await pg.evaluate("(()=>{const S=MAS.S;return "+e+"})()")
async def segui(pg,nome,errori):
    passi=0; oro=[]; fatti=set(); foto=0
    while passi<300:
        passi+=1; t=await pg.evaluate("MAS.tutor()")
        if t['tgt']=='#btn-stampa-rep': break
        if await pg.evaluate("document.querySelector('nav .attivo').id")!='menu-'+t['scr']: await pg.click('#menu-'+t['scr']); t=await pg.evaluate("MAS.tutor()")
        tg=t['tgt']
        if not await pg.evaluate(f"(()=>{{const e=document.querySelector('#centro').querySelector({json.dumps(tg)});return !!e&&e.classList.contains('vg-target')}})()"): oro.append(tg)
        k=tg[:7]
        if foto<8 and any(tg.startswith(x) for x in ('#sg-P1','#sg-P4','#cel-P1','#cel-P2','#gu-','#ps-loto','#pr-O3','#btn-tec','#ps-auto')) and k not in fatti:
            fatti.add(k); foto+=1; await pg.screenshot(path=f'{OUT}/{nome}_{foto}.png')
        if errori:
            if tg.startswith('#sg-P4') and 'a' not in fatti: fatti.add('a'); await pg.click('#sg-P4-accetta'); continue
            if tg=='#cel-P2' and 'c' not in fatti: fatti.add('c'); await pg.select_option(tg,'A-01-3'); await pg.click('#mis-P2'); continue
            if tg.startswith('#gu-') and 'g' not in fatti: fatti.add('g'); await pg.click('#gu-entra'); continue
            if tg=='#ps-manuale' and 'p' not in fatti: fatti.add('p'); await pg.click('#ps-ingresso'); continue
            if tg=='#pr-O3' and 'o' not in fatti: fatti.add('o'); await pg.select_option(tg,'B-05-2'); await pg.click('#prb-O3'); continue
        if tg.startswith('#cel-'): await pg.select_option(tg,t['val']); await pg.click('#mis-'+tg[5:])
        elif tg.startswith('#pr-'): await pg.select_option(tg,t['val']); await pg.click('#prb-'+tg[4:])
        else: await pg.click(tg)
    return passi,oro
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1600,'height':1000},accept_downloads=True); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e))); await pg.goto(URL); await pg.wait_for_timeout(300); res={}
        for n,e in [(1,False),(2,False),(2,True)]:
            nome=f'es{n}_{"errori" if e else "pulito"}'; await pg.evaluate(f"MAS.S=MAS.nuovo({n});MAS.renderAll()")
            passi,oro=await segui(pg,nome,e); await pg.click('#menu-rep'); await pg.screenshot(path=f'{OUT}/{nome}_report.png',full_page=True); v=await pg.evaluate("MAS.valuta(MAS.S)")
            res[nome]={'punteggio':v['tot'],'passi':passi,'contorno_dorato_mancante':oro,'voci_perse':[x for x in v['voci'] if x['punti']<x['max']],'errori':await S(pg,"S.errori.map(e=>e.msg)")}
            print(nome,v['tot'],passi,oro,len(res[nome]['errori']))
        btn={}; await pg.evaluate("()=>{window.print=()=>{window.__stampe=(window.__stampe||0)+1}}")
        await pg.click('#tb-salva'); btn['Salva']=await pg.evaluate("!!localStorage.getItem('MASTER_ASRS_v1')")
        await pg.click('#tb-controlla'); btn['Controlla']=await pg.is_visible('#modal.on'); await pg.click('#modal [data-act=chiudimodal]')
        await pg.click('#tb-test'); await pg.wait_for_timeout(300); btn['Test']=await pg.evaluate("window.__ultimoTest.every(t=>t.ok)"); await pg.click('#modal [data-act=chiudimodal]')
        h=await S(pg,"S.hint"); await pg.click('#tb-sugg'); btn['Suggerimento']=(await S(pg,"S.hint"))==h+1; await pg.click('#modal [data-act=chiudimodal]')
        async with pg.expect_download() as d: await pg.click('#tb-relazione')
        f=f'{OUT}/relazione_esempio.html'; await (await d.value).save_as(f); btn['Scarica relazione']=os.path.getsize(f)>4000
        async with pg.expect_download() as d: await pg.click('#tb-json')
        f=f'{OUT}/risultati_esempio.json'; await (await d.value).save_as(f); btn['Esporta JSON']=json.load(open(f))['interfaccia_wms']['movimenti_automatici'] is False
        await pg.click('#tb-stampa'); st=await pg.evaluate("[window.__stampe,document.querySelector('#print-area').innerText.length]"); btn['Stampa report']=st[0]==1 and st[1]>400
        seq=await S(pg,"S.seq"); await pg.reload(); await pg.wait_for_timeout(400); btn['Ripresa dopo ricarica pagina']=(await S(pg,"S.seq"))>=seq
        await pg.click('#tb-azzera'); await pg.click('[data-act="azzera-ok"]'); btn['Azzera e rifai']=(await S(pg,"S.fase"))=='ingresso' and (await S(pg,"S.log.length"))==0
        res['pulsanti']=btn; res['errori_javascript']=errs; print(json.dumps(btn)); print('JS',errs)
        json.dump(res,open(f'{OUT}/risultati_collaudo.json','w'),indent=2,ensure_ascii=False); await b.close()
asyncio.run(main())
