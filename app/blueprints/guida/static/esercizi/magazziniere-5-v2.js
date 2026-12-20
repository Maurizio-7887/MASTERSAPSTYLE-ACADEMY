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
  // Fase 2: ogni passo nuovo si inserisce dopo un passo storico preciso (ancora = inizio del titolo) e poi tutta la
  // guida si ordina per data, stabile: l'allieva lavora giorno per giorno dal 04/01 al 28/01. A parità di data vale
  // l'ordine delle ancore. Le date e i testi concreti arrivano da MSA_W5V2_DATI (magazziniere-5-v2-gennaio.js).
  var dopo={
    safe01:'Leggi la mappa',safe02:'Leggi la mappa',safe03:'Leggi la mappa',safe05:'Leggi la mappa',
    qm01:'ME21N: ordina',qm02:'ME21N: ordina',qm03:'ME21N: ordina',qm04:'ME21N: ordina',qm05:'ME21N: ordina',
    ret01:'ME21N: ordina',ret02:'ME21N: ordina',ret03:'ME21N: ordina',ret04:'ME21N: ordina',
    sub01:'CO11N: conferma la fase Taglio',sub02:'CO11N: conferma la fase Taglio',sub03:'CO11N: conferma la fase Taglio',
    safe04:'RF: porta il pallet in quarantena',safe06:'RF: porta il pallet in quarantena',
    rep01:'RF: conferma i trasferimenti dello slotting',rep02:'RF: conferma i trasferimenti dello slotting',rep03:'RF: conferma i trasferimenti dello slotting',
    pod01:'Piano di carico',
    pod02:'Partenza: uscita merci',pod03:'Partenza: uscita merci',epal01:'Partenza: uscita merci',
    pod04:'Beta rende 10 transenne',pod05:'Beta rende 10 transenne',
    cyc01:'Classificazione ABC',cyc02:'Classificazione ABC',cyc03:'Classificazione ABC',
    sub04:'Classificazione ABC',sub05:'Classificazione ABC',cross01:'Classificazione ABC',cross02:'Classificazione ABC',
    cross03:'Classificazione ABC',int01:'Classificazione ABC',int02:'Classificazione ABC',
    fefo01:'Classificazione ABC',fefo02:'Classificazione ABC',fefo03:'Classificazione ABC',epal02:'Classificazione ABC',epal03:'Classificazione ABC',
    fefo04:'Classificazione ABC',
    epal04:'Monitor: quadratura'
  };
  var DATI=root.MSA_W5V2_DATI||{},planned=new Map(),num=0;
  extra.steps.forEach(function(s){
    var k=s.id.replace(/^w5v2-/,''),a=dopo[k],d=DATI[s.id]||{};
    if(!a)throw Error('Passo v2 senza ancora: '+s.id);
    var item=clone(s);
    item.pannelloAutomatico=true;
    // dati concreti del mese, mai il controllo
    ['titolo','percorso','campi','attesa','data','nota'].forEach(function(x){if(d[x])item[x]=d[x];});
    if(d.ep)item.dove={ep:d.ep};
    if(!/^\d\d\/01\/2027$/.test(item.data||''))throw Error('Passo v2 senza data di Gennaio: '+s.id);
    item.fatto=s.fatto;
    item.nota=(item.nota?item.nota+' ':'')+'La verifica richiede l’operazione realmente registrata: non basta leggere o premere Avanti.';
    if(!planned.has(a))planned.set(a,[]);
    planned.get(a).push(item);num++;
  });
  if(num!==44)throw Error('Passi aggiuntivi non quadrati');
  // a parità di ancora vale l'ordine delle chiavi di «dopo» (la trama), non quello del manifest
  var ordine=Object.keys(dopo);
  planned.forEach(function(items){items.sort(function(x,y){return ordine.indexOf(x.id.replace(/^w5v2-/,''))-ordine.indexOf(y.id.replace(/^w5v2-/,''));});});
  var inserted=new Set(),merged=[];
  original.forEach(function(p){
    merged.push(p);
    for(const [a,items] of planned){
      if(inserted.has(a)||String(p.titolo).indexOf(a)!==0)continue;
      merged.push.apply(merged,items);inserted.add(a);
    }
  });
  if(inserted.size!==planned.size||merged.length!==126)
    throw Error('Composizione Gennaio V2 incompleta: '+merged.length+'/126 · ancore non trovate: '+
      Array.from(planned.keys()).filter(function(a){return !inserted.has(a);}).join(', '));
  var iso=function(d){var x=String(d||'').split('/');return x.length===3?x[2]+'-'+x[1]+'-'+x[0]:'';};
  var testa=merged.slice(0,2),corpo=merged.slice(2).map(function(p,i){return {p:p,i:i,d:iso(p.data)};});
  corpo.sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:a.i-b.i;});
  merged=testa.concat(corpo.map(function(x){return x.p;}));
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
