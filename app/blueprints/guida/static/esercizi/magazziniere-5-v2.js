/* MASTER CAMPUS · Gennaio V2 — composizione guidata, 82 + 44 = 126.
 * Loads AFTER the historical 83-step guide and the separately validated
 * 44-operations manifest. Does NOT change the old file, title or progress.
 *
 * SAFETY: preview mode only until signed server proof of December completion,
 * scenario-reconciliation (fixed January values vs actual December balances),
 * and strict version pinning are implemented. The original "Avvia il percorso
 * logistico" preset is replaced with a non-mutating readiness check.
 */
(function(root){
  'use strict';
  var old=root.MSA_ESERCIZIO,extra=root.MSA_WAREHOUSE_JAN_V2;
  if(!old||old.codice!=='magazziniere-5'||!extra||!Array.isArray(extra.steps))
    throw Error('Gennaio V2 richiede la guida Magazziniere 5.0 originale e le 44 integrazioni.');
  if(old.passi.length!==82||extra.steps.length!==44)
    throw Error('Composizione non sicura: attesi 82 passi originali e 44 aggiuntivi.');
  function clone(s){return Object.assign({},s);}
  function guard(h){
    var s=h&&h.S||{},wm=s.wm||{};
    var counts=s.giacenze||{};
    return !!(wm.attivo&&Object.keys(counts).length&&
              Array.isArray(wm.quant)&&Array.isArray(wm.inventari)&&
              s.corsoMagazzino==='dicembre-magazzino');
  }
  var original=old.passi.map(clone);
  original[0]=Object.assign({},original[0],{
    id:'w5v2-continuita-dicembre',
    g:'GENNAIO V2 · 0 · Continuità aziendale',
    titolo:'Verifica la continuità con Dicembre senza reinizializzare l’azienda',
    data:'04/01/2027',
    dove:{ep:'erp_magazzino.monitor'},
    percorso:'WMS → Monitor · quadratura delle giacenze e delle ubicazioni',
    campi:[
      ['1 · Prima di entrare','Il docente deve verificare l’esito di Dicembre sul server.'],
      ['2 · Controlla l’azienda','Leggi le giacenze e i lotti che hai davvero lasciato a Dicembre.'],
      ['3 · Non azzerare','NON premere “Avvia percorso logistico” né “Azienda nuova”: sono preset che sostituiscono le scorte.'],
      ['4 · Il blocco','Questa versione resta sperimentale finché la riconciliazione dei saldi non è certificata.']
    ],
    attesa:'Le giacenze ERP, i lotti, le ubicazioni e i movimenti rimangono identici all’ultimo salvataggio di Dicembre.',
    nota:'Il controllo visibile è didattico: il server deve attestare anche l’effettivo completamento di Dicembre e il saldo iniziale.',
    cpmVerificato:true,
    versioneVerifica:'w5-january-v2-bridge',
    fatto:function(h){return false;} // Server must validate the December bridge.
  });
  original[1]=Object.assign({},original[1],{
    id:'w5v2-wms-invariato',
    titolo:'Controlla il WMS già attivato a Dicembre',
    g:'GENNAIO V2 · 0 · Continuità aziendale',
    dove:{ep:'erp_magazzino.struttura'},
    percorso:'WMS → Struttura e attivazione · sola lettura',
    campi:[
      ['1 · Controlla','Verifica che WMS W100 sia già attivo dal mese precedente.'],
      ['2 · Non attivare di nuovo','Non creare altre ubicazioni o altre unità di carico.'],
      ['3 · Riconciliazione','Confronta scorte contabili e stock per ubicazione prima delle missioni di gennaio.']
    ],
    attesa:'Le ubicazioni e i pallet presenti alla fine di Dicembre restano identici e non sono rigenerati.',
    cpmVerificato:true,
    versioneVerifica:'w5-january-v2-bridge',
    fatto:function(h){return false;} // Server controls this, never browser checks.
  });
  // Each added step is inserted in the matching operational area, not dumped
  // after the exam. The original relative order remains unchanged.
  var groups={
    'Sicurezza':'UF 10 · 0 · Avvio',
    'Qualità':'UF 8 · 2 · Acquisto e ricevimento',
    'Reso fornitore':'UF 8 · 2 · Acquisto e ricevimento',
    'FEFO':'UF 10 · 6 · Spedizione a ondate',
    'Conto lavoro':'UF 10 · 3 · Produzione',
    'Reintegro picking':'UF 10 · 4 · Movimenti interni',
    'Inventario ciclico':'UF 9 · 9 · Inventario',
    'Trasporti':'UF 10 · 8 · Spedizione standard',
    'EPAL':'UF 10 · 6 · Spedizione a ondate',
    'Cross docking':'UF 10 · 6 · Spedizione a ondate',
    'Estero':'UF 10 · 8 · Spedizione standard'
  };
  // Alcune aree hanno senso solo dopo un fatto preciso del mese: si inseriscono dopo quel passo storico.
  var ancore={'EPAL':'Partenza: uscita merci','Trasporti':'Partenza: uscita merci'};
  original.forEach(function(p){Object.keys(ancore).forEach(function(a){if(p.titolo.indexOf(ancore[a])===0)groups[a]='@'+p.titolo;});});
  var planned=new Map(),num=0;
  extra.steps.forEach(function(s){
    var area=(s.g||'').replace(/^GENNAIO V2 · /,'');
    var target=groups[area];
    if(!target)throw Error('Area v2 non assegnata: '+area);
    if(!planned.has(target))planned.set(target,[]);
    var item=clone(s);
    item.g='GENNAIO V2 · '+area;
    item.pannelloAutomatico=true;
    item.data=target.includes('0 ·')?'04/01/2027':
              area==='Qualità'||area==='Reso fornitore'?'07/01/2027':
              area==='Conto lavoro'?'11/01/2027':
              area==='Reintegro picking'?'13/01/2027':
              area==='FEFO'||area==='Cross docking'?'14/01/2027':
              area==='Trasporti'||area==='EPAL'?'15/01/2027':
              area==='Estero'?'21/01/2027':
              area==='Inventario ciclico'?'27/01/2027':'14/01/2027';
    item.fatto=s.fatto;
    // dati concreti del mese (magazziniere-5-v2-gennaio.js), mai il controllo
    var dati=(root.MSA_W5V2_DATI||{})[s.id];
    if(dati){['campi','attesa','data'].forEach(function(k){if(dati[k])item[k]=dati[k];});}
    item.nota=(s.nota||'')+' La verifica richiede l’operazione realmente registrata: non basta leggere o premere Avanti.';
    planned.get(target).push(item);num++;
  });
  if(num!==44)throw Error('Passi aggiuntivi non quadrati');
  // Insert at first encounter of area, except introduction (after bridge).
  var inserted=new Set(),merged=[];
  original.forEach(function(p,i){
    merged.push(p);
    for(const [key,items] of planned){
      if(inserted.has(key)||(key.charAt(0)==='@'?p.titolo!==key.slice(1):p.g!==key))continue;
      if(key==='UF 10 · 0 · Avvio'&&i<1)continue;
      // Original stage's first step exists before the additions, to preserve
      // narrative continuity and all internal references.
      merged.push.apply(merged,items);
      inserted.add(key);
    }
  });
  if(inserted.size!==planned.size||merged.length!==126)
    throw Error('Composizione Gennaio V2 incompleta: '+merged.length+'/126');
  var ids=new Set();
  merged.forEach(function(p,i){
    var id=p.id||'original-'+i;
    if(ids.has(id))throw Error('Passo duplicato: '+id);
    ids.add(id);
  });
  root.MSA_W5_V2_COMPOSITION={
    originalSteps:original.length,addedSteps:num,totalSteps:merged.length,
    mode:'TEACHER_PREVIEW_ONLY',
    problems:[
      'Avvio da preset logistico originale sostituito: continuità da Dicembre non ancora attestata server-side.',
      'Missioni storiche riscritte sui saldi reali di Dicembre (magazziniere-5-v2-gennaio.js, collaudo tests/esercizio-gennaio-v2.js).',
      'Alcuni validatori nuovi mancano di transazioni idempotenti o di convalida su PostgreSQL.',
      'L’esame finale resta separato; nessun attestato automatico.'
    ]
  };
  root.MSA_ESERCIZIO={
    codice:'magazziniere-5-v2',
    titolo:'Magazziniere 5.0 · Gennaio avanzato dai saldi di Dicembre (126 passi)',
    versione:'erp-ft',pannelloAutomatico:true,verificaRagioneria:false,
    anteprimaDocente:true,passi:merged
  };
})(typeof window==='undefined'?globalThis:window);
