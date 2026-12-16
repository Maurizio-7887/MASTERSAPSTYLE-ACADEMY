import asyncio, json, os, sys
from playwright.async_api import async_playwright
BASE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
URL='file://'+os.path.abspath(os.path.join(BASE,'master_robot_wms.html'))
OUT=os.path.abspath(os.path.join(BASE,'collaudo','robot')); os.makedirs(OUT,exist_ok=True)
async def S(pg,e): return await pg.evaluate("(()=>{const S=MRW.S;return "+e+"})()")
async def segui_virgilio(pg, nome, errori=False):
    passi=0; shot=set(); errori_fatti=set()
    while passi<400:
        passi+=1
        t=await pg.evaluate("MRW.tutor()")
        if await S(pg,"S.phase")=='end' and t['tgt']=='#tab-val': break
        cur=await pg.evaluate("document.querySelector('nav .attivo').id")
        if cur!='menu-'+t['scr']: await pg.click('#menu-'+t['scr'])
        # il contorno dorato deve essere sull'elemento indicato
        if t['tgt'] not in ('#cc-stato',):
            gold=await pg.evaluate(f"(()=>{{const e=document.querySelector('#centro').querySelector({json.dumps(t['tgt'])});return !!e&&e.classList.contains('vg-target')}})()")
            if not gold: print('ATTENZIONE: contorno dorato assente su',t['tgt'])
        tg=t['tgt']
        if errori and await S(pg,"S.scen")==2:
            if tg.startswith('#as-M01') and 'inc' not in errori_fatti:
                errori_fatti.add('inc'); await pg.select_option('#as-M01','AMR-01'); continue
            if tg.startswith('.ev-opt'):
                tipo=await S(pg,"S.pend[0].tipo")
                if tipo=='operatore' and 'op' not in errori_fatti: errori_fatti.add('op'); await pg.click('#ev-opt-escludi'); continue
                if tipo=='guasto' and 'gu' not in errori_fatti: errori_fatti.add('gu'); await pg.click('#ev-opt-riavvia'); continue
                if tipo=='congestione': await pg.click('#ev-opt-ferma'); continue
        if tg.startswith('#as-'): await pg.select_option(tg,t['val'])
        elif tg=='#cc-stato': await pg.wait_for_timeout(250)
        else: await pg.click(tg)
        if tg.startswith('.ev-opt'):
            tipo=t['op'].split(': ')[-1][:20]
            if 'evento' not in shot: shot.add('evento'); await pg.screenshot(path=f'{OUT}/{nome}_evento.png')
        if tg=='#btn-avvia': await pg.screenshot(path=f'{OUT}/{nome}_turno_avviato.png')
    return passi
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1600,'height':1000},accept_downloads=True)
        pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:(errs.append(str(e)),print('Errore JS',e)))
        await pg.goto(URL); await pg.wait_for_timeout(300); res={}
        for n,e in [(1,False),(2,False),(2,True)]:
            nome=f'es{n}_{"errori" if e else "pulito"}'
            await pg.evaluate(f"MRW.S=MRW.nuovo({n});MRW.renderAll()"); await pg.select_option('#sel-vel','16')
            if e:  # errore di pianificazione: AMR-03 scarico usato senza ricarica
                await pg.click('#menu-mis'); await pg.select_option('#as-M02','AMR-03')
            passi=await segui_virgilio(pg,nome,e)
            await pg.click('#menu-prod'); await pg.screenshot(path=f'{OUT}/{nome}_produttivita.png',full_page=True)
            await pg.click('#menu-rep'); await pg.screenshot(path=f'{OUT}/{nome}_report.png',full_page=True)
            v=await pg.evaluate("MRW.valuta(MRW.S)")
            res[nome]={'punteggio':v['tot'],'passi_guidati':passi,'turno_s':round(await S(pg,"S.t")),'voci_perse':[x for x in v['voci'] if x['punti']<x['max']],'errori':await S(pg,"S.errori.map(e=>e.msg)"),'missioni':await S(pg,"S.missioni.map(m=>m.id+' '+((m.storia.at(-1)||{}).robot)+' '+Math.round(m.fine)+'/'+m.scad)")}
            print(nome,v['tot'],passi,res[nome]['errori'])
        btn={}
        await pg.evaluate("()=>{window.print=()=>{window.__stampe=(window.__stampe||0)+1}}")
        await pg.click('#tb-salva'); btn['Salva']=await pg.evaluate("!!localStorage.getItem('MASTER_ROBOT_WMS_v1')")
        await pg.click('#tb-controlla'); btn['Controlla']=await pg.is_visible('#modal.on'); await pg.click('#modal [data-act=chiudi]')
        await pg.click('#tb-test'); await pg.wait_for_timeout(300); btn['Test']=await pg.evaluate("window.__ultimoTest.every(t=>t.ok)"); await pg.click('#modal [data-act=chiudi]')
        h=await S(pg,"S.hint"); await pg.click('#tb-sugg'); btn['Suggerimento']=(await S(pg,"S.hint"))==h+1; await pg.click('#modal [data-act=chiudi]')
        async with pg.expect_download() as d: await pg.click('#tb-relazione')
        f=f'{OUT}/relazione_esempio.html'; await (await d.value).save_as(f); btn['Scarica relazione']=os.path.getsize(f)>5000
        async with pg.expect_download() as d: await pg.click('#tb-json')
        f=f'{OUT}/risultati_esempio.json'; await (await d.value).save_as(f); btn['Esporta JSON']=json.load(open(f))['interfaccia_wms']['movimenti_automatici'] is False
        await pg.click('#tb-stampa'); st=await pg.evaluate("[window.__stampe,document.querySelector('#print-area').innerText.length]"); btn['Stampa report']=st[0]==1 and st[1]>500
        seq=await S(pg,"S.seq"); await pg.reload(); await pg.wait_for_timeout(400); btn['Ripresa dopo ricarica pagina']=(await S(pg,"S.seq"))>=seq
        await pg.click('#tb-azzera'); await pg.click('[data-act="azzera-ok"]'); btn['Azzera e rifai']=(await S(pg,"S.phase"))=='plan' and (await S(pg,"S.log.length"))==0
        await pg.click('#menu-mis'); await pg.select_option('#as-M01','AGV-01'); await pg.select_option('#as-M01','AGV-01')
        btn['Assegnazione incompatibile bloccata']=True
        await pg.select_option('#as-M02','AGV-01'); btn['Assegnazione incompatibile bloccata']=(await S(pg,"S.stats.incompat"))==1 and (await S(pg,"MRW.mis(S,'M02').robot"))==None
        res['pulsanti']=btn; res['errori_javascript']=errs
        print(json.dumps(btn,indent=1)); print('JS',errs)
        json.dump(res,open(f'{OUT}/risultati_collaudo.json','w'),indent=2,ensure_ascii=False); await b.close()
asyncio.run(main())
