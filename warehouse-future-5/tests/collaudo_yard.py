import asyncio, json, os, sys
from playwright.async_api import async_playwright
BASE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); URL='file://'+os.path.abspath(os.path.join(BASE,'master_yard_management.html')); OUT=os.path.abspath(os.path.join(BASE,'collaudo','yard')); os.makedirs(OUT,exist_ok=True)
async def S(pg,e): return await pg.evaluate("(()=>{const S=MYM.S;return "+e+"})()")
async def segui(pg,nome,errori):
    passi=0; oro=[]; fatti=set(); foto=0; B=await pg.evaluate("MYM.BAIE"); Bi={v['n']:k for k,v in B.items()}
    while passi<300:
        passi+=1; t=await pg.evaluate("MYM.tutor()")
        if t['tgt']=='#btn-stampa-rep': break
        if await pg.evaluate("document.querySelector('nav .attivo').id")!='menu-'+t['scr']: await pg.click('#menu-'+t['scr']); t=await pg.evaluate("MYM.tutor()")
        tg=t['tgt']
        if not await pg.evaluate(f"(()=>{{const e=document.querySelector('#centro').querySelector({json.dumps(tg)});return !!e&&e.classList.contains('vg-target')}})()"): oro.append(tg)
        if foto<8 and any(tg.startswith(x) for x in ('#rit-','#gate-T5','#ctl-T3','#rampa-T7','#pb-T1','#btn-avanza')) and tg[:7] not in fatti:
            fatti.add(tg[:7]); foto+=1; await pg.screenshot(path=f'{OUT}/{nome}_{foto}.png')
        if errori:
            if tg=='#pb-T1' and 'p' not in fatti: fatti.add('p'); await pg.select_option(tg,'R5'); continue
            if tg.startswith('#gate-T5') and 'g' not in fatti: fatti.add('g'); await pg.click('#gate-T5-ingresso'); continue
            if tg.startswith('#rit-') and 'r' not in fatti: fatti.add('r'); await pg.click(tg.replace('riprogramma','attendi')); continue
            if tg.startswith('#ctl-T3') and 'c' not in fatti: fatti.add('c'); await pg.click('#ctl-T3-accetta'); continue
        if tg.startswith('#pb-'): await pg.select_option(tg,Bi[t['val']])
        elif tg.startswith('#rampa-'): await pg.select_option(tg,Bi[t['val']]); await pg.click('#rampa-ok-'+tg[7:])
        else: await pg.click(tg)
    return passi,oro
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1600,'height':1000},accept_downloads=True); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e))); await pg.goto(URL); await pg.wait_for_timeout(300); res={}
        for n,e in [(1,False),(2,False),(2,True)]:
            nome=f'es{n}_{"errori" if e else "pulito"}'; await pg.evaluate(f"MYM.S=MYM.nuovo({n});MYM.renderAll()")
            passi,oro=await segui(pg,nome,e); await pg.click('#menu-rep'); await pg.screenshot(path=f'{OUT}/{nome}_report.png',full_page=True); v=await pg.evaluate("MYM.valuta(MYM.S)")
            res[nome]={'punteggio':v['tot'],'passi':passi,'contorno_dorato_mancante':oro,'voci_perse':[x for x in v['voci'] if x['punti']<x['max']],'errori':await S(pg,"S.errori.map(e=>e.msg)")}
            print(nome,v['tot'],passi,oro,len(res[nome]['errori']))
        btn={}; await pg.evaluate("()=>{window.print=()=>{window.__stampe=(window.__stampe||0)+1}}")
        await pg.click('#tb-salva'); btn['Salva']=await pg.evaluate("!!localStorage.getItem('MASTER_YARD_MANAGEMENT_v1')")
        await pg.click('#tb-controlla'); btn['Controlla']=await pg.is_visible('#modal.on'); await pg.click('#modal [data-act=chiudimodal]')
        await pg.click('#tb-test'); await pg.wait_for_timeout(300); btn['Test']=await pg.evaluate("window.__ultimoTest.every(t=>t.ok)"); await pg.click('#modal [data-act=chiudimodal]')
        h=await S(pg,"S.hint"); await pg.click('#tb-sugg'); btn['Suggerimento']=(await S(pg,"S.hint"))==h+1; await pg.click('#modal [data-act=chiudimodal]')
        async with pg.expect_download() as d: await pg.click('#tb-relazione')
        f=f'{OUT}/relazione_esempio.html'; await (await d.value).save_as(f); btn['Scarica relazione']=os.path.getsize(f)>4000
        async with pg.expect_download() as d: await pg.click('#tb-json')
        f=f'{OUT}/risultati_esempio.json'; await (await d.value).save_as(f); btn['Esporta JSON']=json.load(open(f))['interfaccia_wms']['movimenti_automatici'] is False
        await pg.click('#tb-stampa'); st=await pg.evaluate("[window.__stampe,document.querySelector('#print-area').innerText.length]"); btn['Stampa report']=st[0]==1 and st[1]>400
        seq=await S(pg,"S.seq"); await pg.reload(); await pg.wait_for_timeout(400); btn['Ripresa dopo ricarica pagina']=(await S(pg,"S.seq"))>=seq
        await pg.click('#tb-azzera'); await pg.click('[data-act="azzera-ok"]'); btn['Azzera e rifai']=(await S(pg,"S.fase"))=='piano' and (await S(pg,"S.log.length"))==0
        res['pulsanti']=btn; res['errori_javascript']=errs; print(json.dumps(btn)); print('JS',errs)
        json.dump(res,open(f'{OUT}/risultati_collaudo.json','w'),indent=2,ensure_ascii=False); await b.close()
asyncio.run(main())
