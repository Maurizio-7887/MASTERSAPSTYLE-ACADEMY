import asyncio, json, os, sys
from playwright.async_api import async_playwright
BASE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); URL='file://'+os.path.abspath(os.path.join(BASE,'master_smart_picking.html')); OUT=os.path.abspath(os.path.join(BASE,'collaudo','picking')); os.makedirs(OUT,exist_ok=True)
NOMI={'Pick-to-Light':'ptl','Put-to-Light':'put','Voice Picking':'voice','Lista cartacea':'carta'}
async def S(pg,e): return await pg.evaluate("(()=>{const S=MSP.S;return "+e+"})()")
async def segui(pg,nome,errori):
    passi=0; oro=[]; fatti=set(); foto=0
    while passi<300:
        passi+=1; t=await pg.evaluate("MSP.tutor()")
        if t['tgt']=='#btn-stampa-rep': break
        if await pg.evaluate("document.querySelector('nav .attivo').id")!='menu-'+t['scr']: await pg.click('#menu-'+t['scr']); t=await pg.evaluate("MSP.tutor()")
        tg=t['tgt']
        if not await pg.evaluate(f"(()=>{{const e=document.querySelector('#centro').querySelector({json.dumps(tg)});return !!e&&e.classList.contains('vg-target')}})()"): oro.append(tg)
        if foto<8 and (tg.startswith('#ptl-') or tg.startswith('#put-btn') or tg in ('#v-cd','#v-manca') or tg.startswith('#r-')) and tg[:6] not in fatti:
            fatti.add(tg[:6]); foto+=1; await pg.screenshot(path=f'{OUT}/{nome}_{foto}.png')
        if errori:   # errori voluti, una volta ciascuno
            if tg.startswith('#cel-') and 'cel' not in fatti: fatti.add('cel'); await pg.click('#cel-P-03-1'); continue
            if tg=='#ptl-conf' and 'q' not in fatti: fatti.add('q'); await pg.fill('#ptl-q','99'); await pg.click('#ptl-conf'); continue
            if tg=='#v-cd' and 'cd' not in fatti: fatti.add('cd'); await pg.fill('#v-cd-in','00'); await pg.click('#v-cd'); continue
            if tg.startswith('#put-btn') and 'pb' not in fatti: fatti.add('pb'); await pg.click('#put-ch-C4'); continue
            if tg.startswith('#r-q2') and 'r' not in fatti: fatti.add('r'); await pg.select_option(tg,'voice'); continue
        if tg=='#ptl-q': await pg.fill('#ptl-q',t['val'].split()[0]); await pg.check('#ptl-m'); await pg.click('#ptl-conf')
        elif tg=='#ptl-conf': await pg.fill('#ptl-q',t['val']); await pg.click('#ptl-conf')
        elif tg.startswith('#put-btn-'): await pg.fill('#put-q-'+tg[9:],t['val']); await pg.click(tg)
        elif tg=='#v-cd': await pg.fill('#v-cd-in',t['val']); await pg.click(tg)
        elif tg=='#v-q': await pg.fill('#v-q-in',t['val']); await pg.click(tg)
        elif tg.startswith('#r-'): await pg.select_option(tg,NOMI[t['val']])
        else: await pg.click(tg)
    return passi,oro
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1600,'height':1000},accept_downloads=True); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e))); await pg.goto(URL); await pg.wait_for_timeout(300); res={}
        for n,e in [(1,False),(2,False),(2,True)]:
            nome=f'es{n}_{"errori" if e else "pulito"}'; await pg.evaluate(f"MSP.S=MSP.nuovo({n});MSP.renderAll()")
            passi,oro=await segui(pg,nome,e); await pg.click('#menu-conf'); await pg.screenshot(path=f'{OUT}/{nome}_confronto.png',full_page=True)
            await pg.click('#menu-rep'); v=await pg.evaluate("MSP.valuta(MSP.S)")
            res[nome]={'punteggio':v['tot'],'passi':passi,'contorno_dorato_mancante':oro,'voci_perse':[x for x in v['voci'] if x['punti']<x['max']],'errori':await S(pg,"S.errori.map(e=>e.msg)")}
            print(nome,v['tot'],passi,oro,len(res[nome]['errori']))
        btn={}; await pg.evaluate("()=>{window.print=()=>{window.__stampe=(window.__stampe||0)+1}}")
        await pg.click('#tb-salva'); btn['Salva']=await pg.evaluate("!!localStorage.getItem('MASTER_SMART_PICKING_v1')")
        await pg.click('#tb-controlla'); btn['Controlla']=await pg.is_visible('#modal.on'); await pg.click('#modal [data-act=chiudimodal]')
        await pg.click('#tb-test'); await pg.wait_for_timeout(300); btn['Test']=await pg.evaluate("window.__ultimoTest.every(t=>t.ok)"); await pg.click('#modal [data-act=chiudimodal]')
        h=await S(pg,"S.hint"); await pg.click('#tb-sugg'); btn['Suggerimento']=(await S(pg,"S.hint"))==h+1; await pg.click('#modal [data-act=chiudimodal]')
        async with pg.expect_download() as d: await pg.click('#tb-relazione')
        f=f'{OUT}/relazione_esempio.html'; await (await d.value).save_as(f); btn['Scarica relazione']=os.path.getsize(f)>4000
        async with pg.expect_download() as d: await pg.click('#tb-json')
        f=f'{OUT}/risultati_esempio.json'; await (await d.value).save_as(f); btn['Esporta JSON']=json.load(open(f))['interfaccia_wms']['movimenti_automatici'] is False
        await pg.click('#tb-stampa'); st=await pg.evaluate("[window.__stampe,document.querySelector('#print-area').innerText.length]"); btn['Stampa report']=st[0]==1 and st[1]>400
        seq=await S(pg,"S.seq"); await pg.reload(); await pg.wait_for_timeout(400); btn['Ripresa dopo ricarica pagina']=(await S(pg,"S.seq"))>=seq
        await pg.click('#tb-azzera'); await pg.click('[data-act="azzera-ok"]'); btn['Azzera e rifai']=(await S(pg,"S.ptl.avviato"))==False and (await S(pg,"S.log.length"))==0
        await pg.click('#menu-voice'); await pg.uncheck('#v-testo'); a=await S(pg,"S.voice.testo"); await pg.check('#v-testo'); b2=await S(pg,"S.voice.testo")
        btn['Modalità vocale/testuale']=(a is False and b2 is True)
        res['pulsanti']=btn; res['errori_javascript']=errs; print(json.dumps(btn)); print('JS',errs)
        json.dump(res,open(f'{OUT}/risultati_collaudo.json','w'),indent=2,ensure_ascii=False); await b.close()
asyncio.run(main())
