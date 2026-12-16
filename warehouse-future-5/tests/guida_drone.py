"""Percorre MASTER DRONE WMS seguendo SOLO le indicazioni di Virgilio (clic reali) e verifica il contorno dorato a ogni passo."""
import asyncio, json, os
from playwright.async_api import async_playwright
BASE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
URL='file://'+os.path.abspath(os.path.join(BASE,'master_drone_wms.html')); OUT=os.path.abspath(os.path.join(BASE,'collaudo','drone_guida')); os.makedirs(OUT,exist_ok=True)
AZ={'Rileggi con drone':'rileggi','Richiedi verifica fisica':'verifica'}
PR={'Nessuna rettifica':'nessuna','Rettifica inventariale + base «Conteggio fisico»':'rettifica','Trasferimento di ubicazione':'trasferimento','Ristampa etichetta':'etichetta'}
async def segui(pg,nome):
    passi=0; oro_mancante=[]; foto=0
    while passi<500:
        passi+=1
        for _ in range(3):   # lo stato può cambiare mentre si legge: rileggi finché schermata e contorno coincidono
            t=await pg.evaluate("MDW.tutor()")
            if await pg.evaluate("document.querySelector('nav .attivo').id")!='menu-'+t['scr']: await pg.click('#menu-'+t['scr'])
            r=await pg.evaluate("(()=>{const t=MDW.tutor();const e=document.querySelector('#centro').querySelector(t.tgt);return [t.tgt,!!e&&e.classList.contains('vg-target')]})()")
            if r[1] or r[0]=='#btn-stampa-rep': break
            await pg.wait_for_timeout(150)
        else: oro_mancante.append(r[0])
        t=await pg.evaluate("MDW.tutor()"); tg=t['tgt']
        if tg=='#btn-stampa-rep': break
        if await pg.evaluate("document.querySelector('nav .attivo').id")!='menu-'+t['scr']: continue
        if foto<6 and passi in (1,3,8,20,40,60): foto+=1; await pg.screenshot(path=f'{OUT}/{nome}_passo{passi}.png')
        if tg.startswith('#cor-') or tg=='#chk-geo':
            await (pg.uncheck(tg) if 'Nessuna' in t['val'] else pg.check(tg))
        elif tg=='#sel-prio': await pg.select_option(tg,t['val'].split()[-1])
        elif tg.startswith('#az-'): await pg.select_option(tg,AZ[t['val']])
        elif tg.startswith('#pr-'): await pg.select_option(tg,PR[t['val']])
        elif tg.startswith('#bs-'): await pg.select_option(tg,'conteggio')
        elif tg in ('#bat-box','#tm-stato','#tm-bat') or tg.startswith('#vf-'): await pg.wait_for_timeout(250)
        else: await pg.click(tg)
    return passi,oro_mancante
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1600,'height':1000}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300); res={}
        for n in (1,2):
            await pg.evaluate(f"MDW.S=MDW.nuovo({n});MDW.renderAll()"); await pg.select_option('#sel-vel','8')
            passi,oro=await segui(pg,f'es{n}'); v=await pg.evaluate("MDW.valuta(MDW.S)")
            res[f'es{n}']={'punteggio':v['tot'],'passi':passi,'contorno_dorato_mancante':oro,'errori':await pg.evaluate("MDW.S.errori.length")}
            print(n,v['tot'],passi,oro)
        res['errori_javascript']=errs; print('JS',errs); json.dump(res,open(f'{OUT}/risultati_guida.json','w'),indent=2,ensure_ascii=False); await b.close()
asyncio.run(main())
