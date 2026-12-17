import asyncio, json, os, sys, re
from playwright.async_api import async_playwright
BASE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); URL='file://'+os.path.abspath(os.path.join(BASE,'master_vision_control.html')); OUT=os.path.abspath(os.path.join(BASE,'collaudo','vision')); os.makedirs(OUT,exist_ok=True)
async def S(pg,e): return await pg.evaluate("(()=>{const S=MVC.S;return "+e+"})()")
async def segui(pg,nome,errori):
    passi=0; oro=[]; fatti=set(); foto=0
    M=await pg.evaluate("MVC.MOTIVI"); A=await pg.evaluate("MVC.AZIONI"); Mi={v:k for k,v in M.items()}; Ai={v:k for k,v in A.items()}
    while passi<200:
        passi+=1; t=await pg.evaluate("MVC.tutor()")
        if t['tgt']=='#btn-stampa-rep': break
        if await pg.evaluate("document.querySelector('nav .attivo').id")!='menu-'+t['scr']: await pg.click('#menu-'+t['scr']); t=await pg.evaluate("MVC.tutor()")
        tg=t['tgt']
        if not await pg.evaluate(f"(()=>{{const e=document.querySelector('#centro').querySelector({json.dumps(tg)});return !!e&&e.classList.contains('vg-target')}})()"): oro.append(tg)
        cid=await S(pg,"S.avviata&&S.i<S.colli.length?S.colli[S.i].id:''")
        if foto<7 and tg in ('#btn-umano','#sel-motivo','#btn-conforme') and cid in ('C02','C07','C08','C09','C12','C11','C06') or (foto<9 and tg.startswith('#az-1') or tg.startswith('#ddt-dec-812')):
            foto+=1; await pg.screenshot(path=f'{OUT}/{nome}_{foto}_{cid or tg[1:8]}.png')
        if errori:
            if cid=='C01' and 'u' not in fatti: fatti.add('u'); await pg.click('#btn-umano'); continue
            if cid=='C02' and 'c' not in fatti: fatti.add('c'); await pg.click('#btn-conforme'); continue
            if cid=='C08' and 'h' not in fatti: fatti.add('h'); await pg.click('#btn-conforme'); continue
            if tg=='#az-1' and 'a' not in fatti: fatti.add('a'); await pg.select_option('#az-1','reimballare'); continue
            if tg=='#ddt-dec-812' and 'd' not in fatti: fatti.add('d'); await pg.select_option(tg,'emetti'); await pg.fill('#ddt-colli-812','8'); await pg.fill('#ddt-peso-812','800'); await pg.click('#ddt-ok-812'); continue
        if tg=='#sel-motivo': await pg.select_option(tg,Mi[t['val']]); await pg.click('#btn-devia')
        elif tg.startswith('#az-'): await pg.select_option(tg,Ai[t['val']])
        elif tg.startswith('#ddt-dec-'):
            k=tg[9:]; v=t['val']
            if v.startswith('Trattieni'): await pg.select_option(tg,'trattieni')
            else:
                n,p=re.findall(r'(\d+) colli, ([\d.]+) kg',v)[0]; await pg.select_option(tg,'parziale' if 'parziale' in v else 'emetti'); await pg.fill('#ddt-colli-'+k,n); await pg.fill('#ddt-peso-'+k,p.replace('.',','))
            await pg.click('#ddt-ok-'+k)
        else: await pg.click(tg)
    return passi,oro
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1600,'height':1000},accept_downloads=True); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e))); await pg.goto(URL); await pg.wait_for_timeout(300); res={}
        for n,e in [(1,False),(2,False),(2,True)]:
            nome=f'es{n}_{"errori" if e else "pulito"}'; await pg.evaluate(f"MVC.S=MVC.nuovo({n});MVC.renderAll()")
            passi,oro=await segui(pg,nome,e); await pg.click('#menu-ddt'); await pg.screenshot(path=f'{OUT}/{nome}_ddt.png',full_page=True)
            await pg.click('#menu-rep'); await pg.screenshot(path=f'{OUT}/{nome}_report.png',full_page=True); v=await pg.evaluate("MVC.valuta(MVC.S)")
            res[nome]={'punteggio':v['tot'],'passi':passi,'contorno_dorato_mancante':oro,'voci_perse':[x for x in v['voci'] if x['punti']<x['max']],'errori':await S(pg,"S.errori.map(e=>e.msg)")}
            print(nome,v['tot'],passi,oro,len(res[nome]['errori']))
        btn={}; await pg.evaluate("()=>{window.print=()=>{window.__stampe=(window.__stampe||0)+1}}")
        await pg.click('#tb-salva'); btn['Salva']=await pg.evaluate("!!localStorage.getItem('MASTER_VISION_CONTROL_v1')")
        await pg.click('#tb-controlla'); btn['Controlla']=await pg.is_visible('#modal.on'); await pg.click('#modal [data-act=chiudimodal]')
        await pg.click('#tb-test'); await pg.wait_for_timeout(300); btn['Test']=await pg.evaluate("window.__ultimoTest.every(t=>t.ok)"); await pg.click('#modal [data-act=chiudimodal]')
        h=await S(pg,"S.hint"); await pg.click('#tb-sugg'); btn['Suggerimento']=(await S(pg,"S.hint"))==h+1; await pg.click('#modal [data-act=chiudimodal]')
        async with pg.expect_download() as d: await pg.click('#tb-relazione')
        f=f'{OUT}/relazione_esempio.html'; await (await d.value).save_as(f); btn['Scarica relazione']=os.path.getsize(f)>4000
        async with pg.expect_download() as d: await pg.click('#tb-json')
        f=f'{OUT}/risultati_esempio.json'; await (await d.value).save_as(f); btn['Esporta JSON']=json.load(open(f))['interfaccia_wms']['movimenti_automatici'] is False
        await pg.click('#tb-stampa'); st=await pg.evaluate("[window.__stampe,document.querySelector('#print-area').innerText.length]"); btn['Stampa report']=st[0]==1 and st[1]>400
        seq=await S(pg,"S.seq"); await pg.reload(); await pg.wait_for_timeout(400); btn['Ripresa dopo ricarica pagina']=(await S(pg,"S.seq"))>=seq
        await pg.click('#tb-azzera'); await pg.click('[data-act="azzera-ok"]'); btn['Azzera e rifai']=(await S(pg,"S.avviata"))==False and (await S(pg,"S.log.length"))==0
        res['pulsanti']=btn; res['errori_javascript']=errs; print(json.dumps(btn)); print('JS',errs)
        json.dump(res,open(f'{OUT}/risultati_collaudo.json','w'),indent=2,ensure_ascii=False); await b.close()
asyncio.run(main())
