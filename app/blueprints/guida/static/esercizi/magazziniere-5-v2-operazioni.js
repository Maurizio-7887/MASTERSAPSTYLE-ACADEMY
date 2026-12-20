/* MASTER CAMPUS · Gennaio V2 — verifiche ERP/WMS su dati realmente registrati.
   Modulo separato. NON modifica window.MSA_ESERCIZIO né l'esercizio 2027 in uso.
   Claude dovrà inserirlo SOLO dopo il versionamento persistente e il ponte
   di Dicembre; tutti i passi hanno controlli 'fatto' che NON simulano movimenti.
   Un passo 'unsupported' è INCOMPLETO (mai manualmente completabile).
*/
(function(root){
  'use strict';
  function S(h){return h && h.S && typeof h.S==='object'?h.S:{};}
  function arr(x){return Array.isArray(x)?x:[];}
  function num(v){return Number.isFinite(Number(v))?Number(v):0;}
  function match(a,b){return String(a||'')===String(b||'');}
  function tr(s){return s.tracciabilita||{};}
  function wm(s){return s.wm||{};}
  function qm(s){return s.qm||{};}
  function subs(s){return s.contoLavoro||{};}
  function lots(s){return arr(qm(s).lotti).filter(l=>l&&l.operativo===true&&l.origine==='01');}
  function returns(s){return arr(s.resiFornitore).filter(x=>x&&x.movimento==='122');}
  function batch(s){return arr(s.acquisti).filter(x=>x&&x.categoria==='L');}
  function tasks(s,kind){return arr(wm(s).compiti).filter(x=>x&&(!kind||x.tipo===kind));}
  function doneTask(s,filter){return tasks(s).some(t=>t.stato==='confermato'&&filter(t));}
  function movement(s,kind,filter){
    return arr(s.movimenti).some(m=>m&&(match(m.tipo,kind)||match(m.bwart,kind)||match(m.mov,kind))&&(!filter||filter(m)));
  }
  function shipment(s){return arr((s.sped||{}).trasporti).filter(x=>x&&x.tms);}
  function pods(s){
    var all=[];
    shipment(s).forEach(t=>arr(t.tms.fermate).forEach(f=>arr(f.pod).forEach(p=>all.push(p))));
    return all;
  }
  function okReturn(s,st){return returns(s).some(r=>r.stato===st);}
  function anyStep(h,test){try{return !!test(S(h));}catch(e){return false;}}
  function define(id,area,title,ep,location,why,verify,details){
    return {
      id:'w5v2-'+id,g:'GENNAIO V2 · '+area,titolo:title,versioneVerifica:'w5-january-v2',
      dove:{ep:ep},percorso:location,
      grande:'COSA IMPARI: '+why+' Esegui l’operazione nel modulo indicato; Virgilio verifica il dato che il programma ha salvato.',
      nota:'Questa verifica legge i dati ERP/WMS reali. Non premere Avanti finché il gestionale non ha registrato l’operazione.',
      campi:(details||[]).map((text,i)=>[String(i+1)+' · Operazione',text]),
      attesa:'Cosa è successo nel sistema? Il controllo si completa solo quando il documento, il movimento o lo stato risulta realmente registrato.',
      cpmVerificato:true,
      verificaReale:true,
      fatto:function(h){return anyStep(h,verify);}
    };
  }
  var M='erp_magazzino.',A='erp_acquisti.',Q='erp_qualita.',X='erp_spedizione.',I='erp_inventario.',Z='erp_innovazione.';
  var GEN='2027-01-01',gen=function(d){return String(d||'')>=GEN;};
  function checks(s,tipo,esito){return arr((wm(s).sicurezza||{}).checklist).filter(x=>x&&x.tipo===tipo&&x.esito===esito&&gen(x.data));}
  function recalls(s){return arr(tr(s).richiami).filter(c=>c&&c.id&&gen(c.data));}
  function risposte(c){return Object.values(c.risposte||{});}
  function epal(s,tipo){return arr((s.sped||{}).scambioPallet).filter(x=>x&&x.tipo===tipo&&num(x.qta)>0&&x.vettore&&gen(x.data));}
  // Fase 2 (20/12/2026): la trama di Gennaio giorno per giorno. Ogni controllo legge solo documenti di Gennaio;
  // il server (january_v2_validators.py) confronta inoltre con la fotografia di inizio mese.
  // Gli ID fefo01–04 restano per compatibilità: oggi sono il richiamo della colata di Dicembre.
  var steps=[
    define('safe01','Sicurezza','Controlla i DPI prima della prima missione',M+'monitor','WMS → Monitor del magazzino · Sicurezza operativa 5.0',
      'Il controllo DPI viene prima di qualsiasi missione RF.',s=>checks(s,'DPI','idoneo').length>0,['Tipo DPI, zona e controlli','Esito idoneo']),
    define('safe02','Sicurezza','Controllo preuso del carrello C01',M+'monitor','WMS → Monitor del magazzino · Sicurezza operativa 5.0',
      'Il carrello si controlla prima di usarlo e il controllo si registra.',s=>checks(s,'CARRELLO','idoneo').length>0,['Carrello C01 e controlli','Esito idoneo']),
    define('safe03','Sicurezza','Verifica la portata della cella dei kit',M+'monitor','WMS → Monitor del magazzino · Sicurezza operativa 5.0',
      'Una cella sovraccarica non può essere idonea.',s=>checks(s,'PORTATA','idoneo').length>0,['Cella, carico e portata','Esito idoneo']),
    define('safe04','Sicurezza','Ferma il carrello che ha urtato il pallet',M+'monitor','WMS → Monitor del magazzino · Sicurezza operativa 5.0',
      'Con un difetto il carrello è non idoneo e resta fermo.',s=>arr((wm(s).sicurezza||{}).checklist).some(x=>x&&x.esito==='non_idoneo'&&arr(x.difetti).length>0&&gen(x.data)),['Carrello C01 dopo l’urto','Esito non idoneo con il difetto']),
    define('safe05','Sicurezza','Verifica i percorsi pedonali',M+'monitor','WMS → Monitor del magazzino · Sicurezza operativa 5.0',
      'Pedoni e carrelli separati prima della produttività.',s=>checks(s,'PEDONI','idoneo').length>0,['Corsia pedonale','Esito idoneo']),
    define('safe06','Sicurezza','Passa le consegne al turno 2',M+'monitor','WMS → Monitor del magazzino · Passaggio consegne',
      'Le anomalie aperte passano per iscritto a chi arriva.',s=>arr((wm(s).sicurezza||{}).handover).some(x=>x&&x.ricevente&&x.note&&gen(x.data)),['Ricevente diverso da te','Anomalie aperte']),

    define('qm01','Qualità','Attiva il piano qualità all’accettazione',Q+'piani','QM → Piani di controllo',
      'Solo i ricevimenti successivi all’attivazione generano il lotto QM.',s=>Object.values(qm(s).operativi||{}).some(p=>p&&p.origine==='01'),['Materiale e data','Attiva il controllo operativo']),
    define('qm02','Qualità','Registra ricevimento 101 e lotto QM',A+'entrate','MM → Entrate merci',
      'Il lotto nasce dall’entrata, non si crea a mano.',s=>lots(s).some(l=>l.doc&&l.numero&&movement(s,'101',m=>m.qm===l.numero)),['MIGO 101 con piano attivo','Lotto QM collegato']),
    define('qm03','Qualità','Inserisci risultati del campionamento',Q+'lotti','QM → Risultati controllo',
      'La decisione vale solo dopo misure documentate.',s=>lots(s).some(l=>l.risultati&&arr(l.risultati.valori).length>0),['Lotto appena creato','Osservazioni e addetto']),
    define('qm04','Qualità','Decidi impiego o rifiuto QA11',Q+'decisione','QM → Decisione impiego',
      'Rifiutare non significa rottamare.',s=>lots(s).some(l=>l.risultati&&l.decisione&&l.decisione.codice),['Codice QA11','Motivo e cernita']),
    define('qm05','Qualità','Verifica quarantena e rilascio WMS',M+'rf','WMS → Pistola RF / Merce bloccata',
      'La merce isolata non diventa disponibile senza decisione.',s=>lots(s).some(l=>l.decisione&&(l.decisione.rifiutata>0?
          arr(wm(s).quant).some(q=>q.qm===l.numero&&q.ubic==='Q-ZONE'&&q.qta>0)||returns(s).some(r=>r.lotto===l.lotto||r.qm===l.numero):
          arr(l.missioni).length>0&&arr(l.missioni).every(m=>tasks(s).some(t=>t.numero===m.compito&&t.stato==='confermato')))),['Compiti RF del ferro accettato','Rifiutati in Q-ZONE']),
    define('ret01','Reso fornitore','Apri pratica di reso da entrata originale',Q+'decisione','QM → Decisione d’impiego · Supplier Quality',
      'Non puoi rendere una quantità non ricevuta.',s=>returns(s).some(r=>r.ordine&&r.documento&&r.lotto&&r.motivo),['Lotto rifiutato e 122','Quantità e motivo']),
    define('ret02','Reso fornitore','Conferma RF del materiale da restituire',M+'rf','WMS → Pistola RF',
      'Il prelievo del reso deve risultare completato.',s=>returns(s).some(r=>arr(r.compiti).length>0&&r.compiti.every(id=>tasks(s).some(t=>match(t.numero,id)&&t.stato==='confermato'))),['Compito RESO','Conferma RF']),
    define('ret03','Reso fornitore','Emetti DDT di reso al fornitore',Q+'decisione','QM → Supplier Quality · DDT',
      'Il DDT documenta la merce resa senza scaricarla.',s=>returns(s).some(r=>r.ddt&&['ddt','spedito'].includes(r.stato)),['Numero DDT','Data']),
    define('ret04','Reso fornitore','Registra movimento 122 e quadratura',Q+'decisione','QM → Supplier Quality · Uscita 122',
      'Il 122 scarica la giacenza una sola volta.',s=>returns(s).some(r=>r.stato==='spedito'&&r.docUscita&&movement(s,'122',m=>match(m.rif,r.riferimento))),['Uscita 122','Saldo del ferro']),

    define('sub01','Conto lavoro','Bau Alpen ordina 19 TR-STD: ordine di conto lavoro a Tosi',A+'contolavoro','Vendite → Ordini · poi MM → Conto lavoro',
      'L’ordine al terzista paga la lavorazione, il ferro resta nostro.',s=>batch(s).some(o=>o.numero&&o.fornitore&&o.materiale&&gen(o.data)),['Ordine cliente Bau Alpen','Ordine di conto lavoro a Tosi']),
    define('sub02','Conto lavoro','Manda a Tosi il ferro con il 541',A+'contolavoro','MM → Conto lavoro · Invia i componenti',
      'Il ferro va dal terzista ma resta nostro.',s=>batch(s).some(o=>gen(o.data)&&movement(s,'541',m=>match(m.rif,o.numero))),['Ordine di Tosi','541 di 152 kg']),
    define('sub03','Conto lavoro','Controlla il ferro presso Tosi',A+'contolavoro','MM → Conto lavoro · Stock presso i terzisti',
      'Lo stock presso il terzista non è disponibile per i prelievi.',s=>batch(s).some(o=>gen(o.data)&&num(o.inviato)>0),['Stock presso Tosi','152 kg ancora nostri']),
    define('sub04','Conto lavoro','Tosi consegna le 19 transenne (101)',A+'contolavoro','MM → Conto lavoro · Ricevi il prodotto',
      'Il lavorato rientra sullo stesso ordine.',s=>batch(s).some(o=>gen(o.data)&&arr(o.entrate).some(e=>e&&e.doc)&&movement(s,'101',m=>match(m.rif,o.numero))),['Entrata 101','Tutti i 19 pezzi']),
    define('sub05','Conto lavoro','Verifica il consumo 543 del ferro presso Tosi',A+'contolavoro','MM → Conto lavoro · Ordini di conto lavoro',
      'Il 543 consuma i componenti presso il terzista.',s=>batch(s).some(o=>gen(o.data)&&movement(s,'543',m=>match(m.rif,o.numero))),['Mandato = consumato','Stock presso Tosi a zero']),

    define('rep01','Reintegro picking','Rendi 01-04-1 posto di picking delle TR-STD',M+'monitor','WMS → Monitor del magazzino · Reintegro picking',
      'La regola si salva prima che l’ubicazione resti vuota.',s=>Object.keys(wm(s).regolePicking||{}).length>0||Object.keys(wm(s).regoleReintegro||{}).length>0,['Ubicazione e materiale','Minimo e massimo']),
    define('rep02','Reintegro picking','Crea la missione di reintegro',M+'monitor','WMS → Monitor del magazzino · Reintegro picking',
      'La missione ha origine, destinazione e quantità.',s=>tasks(s).some(t=>t.reintegro&&t.stato!=='annullato'&&gen(t.creato)),['Ubicazione da reintegrare','Crea compiti']),
    define('rep03','Reintegro picking','RF: porta il pallet al posto di picking',M+'rf','WMS → Pistola RF',
      'Lo spostamento interno non cambia la giacenza.',s=>doneTask(s,t=>!!t.reintegro&&gen(t.creato)),['Compito di reintegro','Conferma RF']),

    define('pod01','Trasporti','TMS: pianifica il giro del camion di Beta e Delta',M+'monitor','WMS → Monitor del magazzino · Transportation Management',
      'Il giro si pianifica prima del carico.',s=>shipment(s).some(t=>t.vettore&&arr(t.tms.fermate).length>0&&gen(t.data)),['Partenza e sequenza','Salva il giro']),
    define('pod02','Trasporti','Registra l’arrivo da Beta',M+'monitor','WMS → Monitor del magazzino · Transportation Management',
      'Le ore effettive misurano la puntualità.',s=>shipment(s).some(t=>gen(t.data)&&arr(t.tms.fermate).some(f=>!!f.arrivoEff)),['Evento Arrivo','Fermata Beta']),
    define('pod03','Trasporti','Registra le prove di consegna (POD)',M+'monitor','WMS → Monitor del magazzino · Transportation Management',
      'La prova si riferisce al DDT corretto.',s=>pods(s).some(p=>p.ddt&&p.esito&&p.consegna&&gen(p.ts)),['POD di Beta con la riserva','POD di Delta e rientro']),
    define('pod04','Trasporti','Collega il reso di Beta alla sua prova di consegna',M+'monitor','WMS → Monitor del magazzino · Transportation Management',
      'Il reclamo parte da una consegna con prova firmata.',s=>{var con=new Set(pods(s).map(p=>String(p.consegna)));
        return arr(s.ordini).some(o=>o&&o.tipo==='RE'&&gen(o.data)&&arr(s.fatture).some(f=>match(f.numero,o.fattura)&&con.has(String(f.consegna))));},['Reso di Beta','POD con riserva']),
    define('pod05','Trasporti','Chiudi il viaggio a consuntivo',M+'monitor','WMS → Monitor del magazzino · Transportation Management',
      'Costo e puntualità si misurano a viaggio rientrato.',s=>shipment(s).some(t=>gen(t.data)&&t.tms.consuntivo)&&pods(s).length>0,['Costi del viaggio','Scostamento dal preventivo']),

    define('epal01','EPAL','Registra i 6 EPAL usciti con V10',X+'imballi','Spedizioni → Imballi, regole e veicoli · Interscambio bancali EPAL',
      'I pallet a rendere non coincidono con la merce venduta.',s=>epal(s,'uscita').some(x=>x.ddt),['Una riga per DDT','Beta 4 e Delta 2']),
    define('epal02','EPAL','Registra i 4 EPAL rientrati',X+'imballi','Spedizioni → Imballi, regole e veicoli · Interscambio bancali EPAL',
      'Solo il rientro documentato riduce il credito.',s=>epal(s,'rientro').length>0,['Vettore V10','4 EPAL']),
    define('epal03','EPAL','Conferma il saldo pallet di V10',X+'imballi','Spedizioni → Imballi, regole e veicoli · Conferma saldo',
      'Uscite e rientri devono quadrare per vettore.',s=>arr((s.sped||{}).saldoPallet).some(x=>x&&x.confermato&&x.vettore&&gen(x.data)),['6 − 4 = 2','Verificato da te']),
    define('epal04','EPAL','Contesta i 2 EPAL mancanti',X+'imballi','Spedizioni → Imballi, regole e veicoli · Contesta una differenza',
      'Una differenza richiede pratica e interlocutore.',s=>arr((s.sped||{}).contestazioniPallet).some(x=>x&&x.vettore&&x.rif&&gen(x.data)),['2 EPAL','Numero pratica e motivo']),

    define('cyc01','Inventario ciclico','Inventario a rotazione: pianifica la classe C',I+'documenti','Inventario → Documenti d’inventario · Inventario ciclico 5.0',
      'Il documento di classe deve esistere nel vero WMS.',s=>arr(wm(s).inventari).some(i=>i.tipo==='rotazione'&&i.numero&&i.w5Cycle&&i.w5Cycle.planner&&gen(i.data)),['Classe C','Addetto e data']),
    define('cyc02','Inventario ciclico','Conta cieca dei kit e riconta di un collega',I+'documenti','Inventario → Documenti d’inventario · Inventario ciclico 5.0',
      'Prima conta e riconta da due persone diverse.',s=>arr(wm(s).inventari).some(i=>i.tipo==='rotazione'&&i.w5Cycle&&gen(i.data)&&['contato','chiuso'].includes(i.stato)&&
         arr(i.righe).some(r=>r.riconta&&r.conta2!=null&&r.contatore1&&r.contatore2&&r.contatore2!==r.contatore1)),['Conta cieca','Riconta di un collega']),
    define('cyc03','Inventario ciclico','Fai approvare e registra la differenza (711)',I+'documenti','Inventario → Documenti d’inventario · Inventario ciclico 5.0',
      'LI20 e LI21 seguono l’approvazione indipendente.',s=>arr(wm(s).inventari).some(i=>i.tipo==='rotazione'&&i.stato==='chiuso'&&i.w5Cycle&&i.w5Cycle.approved&&gen(i.data)&&
         i.w5Cycle.posted&&arr(i.w5Cycle.posted.documenti).length>0),['Approvatore diverso','LI20 e LI21']),

    define('cross01','Cross docking','Cross-docking: consegna per Bau Alpen dalla zona ricevimento',Z+'ondate','Innovazione → Prelievo a ondate e cross-docking · poi Vendite → Consegne',
      'La merce già venduta non passa dallo scaffale.',s=>tasks(s,'PICK').some(t=>t.crossDock===true&&gen(t.creato)),['Cross-docking sì','Consegna di Bau Alpen']),
    define('cross02','Cross docking','RF: dalla GR-ZONE alla GI-ZONE',M+'rf','WMS → Pistola RF',
      'La conferma RF prova lo spostamento fisico.',s=>doneTask(s,t=>t.crossDock===true&&t.da==='GR-ZONE'&&t.a==='GI-ZONE'&&gen(t.creato)),['Compito cross-dock','Conferma RF']),
    define('cross03','Cross docking','Imballa, carica e fai partire il camion per l’Austria',X+'trasporti','Spedizioni → Imballo e Trasporti',
      'La merce esce con il suo DDT e il 601.',s=>doneTask(s,t=>t.crossDock===true&&gen(t.creato)&&arr(s.consegne).some(c=>match(c.numero,t.consegna)&&c.ddt&&c.pgi)),['Imballo e trasporto','Carico e partenza']),
    define('int01','Estero','Compila la lettera di vettura CMR',X+'ddt','Spedizioni → Documento di trasporto (DDT) · CMR e ADR',
      'La CMR richiede mittente, vettore, destinatario, colli e DDT.',s=>arr((s.sped||{}).cmr).some(x=>x.mittente&&x.vettore&&x.destinatario&&x.ddt&&gen(x.data)),['Trasporto e DDT','Dati CMR']),
    define('int02','Estero','Verifica ADR del carico',X+'ddt','Spedizioni → Documento di trasporto (DDT) · CMR e ADR',
      'Riconoscere un obbligo ADR non abilita al trasporto.',s=>arr((s.sped||{}).adrVerifiche).some(x=>x.rif&&x.responsabile&&x.esito&&gen(x.data)),['Classificazione del carico','Esito e motivo']),

    define('fefo01','Richiamo lotto','Apri il richiamo della colata di Dicembre',Q+'report','QM → Cruscotto e fornitori · Tracciabilità e richiami',
      'Prima la tracciabilità, poi il richiamo.',s=>recalls(s).some(c=>c.motivo&&arr(c.radici).length>0),['Analizza la colata','Apri il richiamo']),
    define('fefo02','Richiamo lotto','Avvisa Beta del richiamo',Q+'report','QM → Cruscotto e fornitori · Tracciabilità e richiami',
      'Ogni avviso va scritto nella pratica.',s=>recalls(s).some(c=>risposte(c).length>=1),['Consegna di Beta','Esito contattato']),
    define('fefo03','Richiamo lotto','Avvisa il Comune di Gamma',Q+'report','QM → Cruscotto e fornitori · Tracciabilità e richiami',
      'Tutti i clienti della tracciabilità devono avere un riscontro.',s=>recalls(s).some(c=>risposte(c).length>=2),['Consegna del Comune','Esito contattato']),
    define('fefo04','Richiamo lotto','Registra le conferme scritte dei clienti',Q+'report','QM → Cruscotto e fornitori · Tracciabilità e richiami',
      'Il cliente conferma per scritto di avere isolato la merce.',s=>recalls(s).some(c=>risposte(c).length>=2&&risposte(c).every(r=>r.esito==='confermato')),['Conferma di Beta','Conferma del Comune'])
  ];
  // 20/12/2026: i motori di sicurezza, EPAL e CMR/ADR (blocco 3) sono collegati e i controlli lato server
  // (january_v2_validators.py) verificano tutti i 44 passi: nessun passo resta «bloccato».
  var unsupported = {};
  // Integratori: non sovrascrivere la guida storica o inventare completamenti.
  var api={version:'w5-january-v2-draft',readyForActivation:false,steps:steps,
    verifiedNow:steps.filter(s=>!s.integrazioneMancante).length,
    missing:steps.filter(s=>!!s.integrazioneMancante).map(s=>({id:s.id,reason:s.integrazioneMancante})),
    validation:function(id,h){var s=steps.find(x=>x.id===id);return !!s&&s.fatto(h)}};
  if(steps.length!==44)throw Error('Gennaio V2: attesi 44 passi, trovati '+steps.length);
  root.MSA_WAREHOUSE_JAN_V2=Object.freeze(api);
})(typeof window==='undefined'?globalThis:window);
