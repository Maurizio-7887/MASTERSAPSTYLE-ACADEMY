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
  var M='erp_magazzino.',A='erp_acquisti.',Q='erp_qualita.',X='erp_spedizione.',I='erp_inventario.';
  var steps=[
    // I sei safety checkpoints leggono SOLO una registrazione di checklist se
    // il gestionale ne possiede una; l'assenza del motore resta esplicita.
    define('safe01','Sicurezza','DPI del turno prima del prelievo',M+'rf','WMS → Pistola RF',
      'Il controllo DPI deve precedere una missione RF.',s=>arr((wm(s).sicurezza||{}).checklist).some(x=>x.tipo==='DPI'&&x.esito==='idoneo'),['Verifica DPI realmente disponibili','Registra checklist turno idonea']),
    define('safe02','Sicurezza','Controllo preuso carrello',M+'rf','WMS → RF / risorse',
      'La check di sicurezza deve essere registrata, non solamente letta.',s=>arr((wm(s).sicurezza||{}).checklist).some(x=>x.tipo==='CARRELLO'&&x.esito==='idoneo'),['Seleziona carrello e controlla anomalie','Registra esito di preuso']),
    define('safe03','Sicurezza','Verifica portata scaffale',M+'mappa','WMS → Mappa ubicazioni',
      'Una cella sovraccarica va esclusa.',s=>arr((wm(s).sicurezza||{}).checklist).some(x=>x.tipo==='PORTATA'&&x.esito==='idoneo'),['Controlla ubicazione e carico','Registra verifica portata']),
    define('safe04','Sicurezza','Isola il pallet danneggiato',M+'bloccato','WMS → Merce bloccata',
      'Un pallet non conforme deve essere isolato e motivato.',s=>tasks(s,'BLOCCO').some(x=>x.stato==='confermato'&&x.motivo),['Crea un blocco con motivo','Conferma la missione RF']),
    define('safe05','Sicurezza','Verifica percorso pedonale e carrello',M+'monitor','WMS → Monitor',
      'La gestione dei rischi viene prima della produttività.',s=>arr((wm(s).sicurezza||{}).checklist).some(x=>x.tipo==='PEDONI'&&x.esito==='idoneo'),['Controlla segregazione percorsi','Registra ispezione']),
    define('safe06','Sicurezza','Consegna anomalie aperte al responsabile',M+'monitor','WMS → Monitor',
      'Il passaggio di consegne richiede evidenza.',s=>arr((wm(s).sicurezza||{}).handover).some(x=>x.ricevente&&x.note),['Registra anomalie','Assegna destinatario']),

    // Ricevimento con controllo qualità: campi realmente presenti in S.qm.lotti.
    define('qm01','Qualità','Attiva il piano qualità all’accettazione',Q+'piani','QM → Piani di controllo',
      'Solo i ricevimento successivi all’attivazione generano il lotto QM.',s=>Object.values(qm(s).operativi||{}).some(p=>p&&p.origine==='01'),['Materiale ricevimento e data','Premi attiva controllo operativo']),
    define('qm02','Qualità','Registra ricevimento 101 e lotto QM',A+'entrate','MM → Entrate merci',
      'Il lotto deve essere collegato all’entrata, non creato a mano.',s=>lots(s).some(l=>l.doc&&l.numero&&movement(s,'101',m=>m.qm===l.numero)),['Registra MIGO 101 per materiale con piano attivo','Controlla il lotto QM associato']),
    define('qm03','Qualità','Inserisci risultati del campionamento',Q+'lotti','QM → Risultati controllo',
      'La decisione è valida solo dopo misure documentate.',s=>lots(s).some(l=>l.risultati&&arr(l.risultati.valori).length>0),['Apri lotto appena creato','Immetti osservazioni e addetto']),
    define('qm04','Qualità','Decidi impiego o rifiuto QA11',Q+'decisione','QM → Decisione impiego',
      'Accettare o rifiutare non significa rottamare automaticamente.',s=>lots(s).some(l=>l.risultati&&l.decisione&&l.decisione.codice),['Seleziona codice QA11','Motiva il rifiuto o la decisione']),
    define('qm05','Qualità','Verifica quarantena e rilascio WMS',M+'bloccato','WMS → Bloccato / RF',
      'Merce isolata non deve diventare disponibile senza decisione.',s=>lots(s).some(l=>l.decisione&&(l.decisione.rifiutata>0?
          arr(wm(s).quant).some(q=>q.qm===l.numero&&q.ubic==='Q-ZONE'&&q.qta>0):
          arr(l.missioni).length>0&&arr(l.missioni).every(m=>tasks(s).some(t=>t.numero===m.compito&&t.stato==='confermato')))),['Verifica giacenze libere e bloccate','Conferma compiti RF rilasciati']),

    // Il 122 deve passare per picking RF e DDT e uscita effettiva.
    define('ret01','Reso fornitore','Apri pratica di reso da entrata originale',A+'entrate','MM → Reso fornitore',
      'Non puoi rendere una quantità non ricevuta.',s=>returns(s).some(r=>r.ordine&&r.documento&&r.lotto&&r.motivo),['Indica ordine e 101 di origine','Prepara reso con quantità e motivo']),
    define('ret02','Reso fornitore','Conferma RF del materiale da restituire',M+'rf','WMS → Pistola RF',
      'Il picking del reso deve risultare completato.',s=>returns(s).some(r=>arr(r.compiti).length>0&&r.compiti.every(id=>tasks(s).some(t=>match(t.numero,id)&&t.stato==='confermato'))),['Apri tutti i compiti di reso','Conferma da ubicazione a zona spedizione']),
    define('ret03','Reso fornitore','Emetti DDT di reso al fornitore',A+'entrate','MM → Reso fornitore · DDT',
      'Il DDT documenta la merce resa senza simulare l’uscita.',s=>returns(s).some(r=>r.ddt&&['ddt','spedito'].includes(r.stato)),['Indica numero DDT univoco','Verifica riga e riferimento 101']),
    define('ret04','Reso fornitore','Registra movimento 122 e quadratura',A+'entrate','MM → Uscita reso fornitore',
      'Il 122 scarica la giacenza solo una volta.',s=>returns(s).some(r=>r.stato==='spedito'&&r.docUscita&&movement(s,'122',m=>match(m.rif,r.riferimento))),['Registra uscita 122','Controlla saldo e numero documento']),

    // FEFO: la policy è salvata nella tracciabilità e il WMS ne segue i lotti.
    define('fefo01','FEFO','Registra scadenze su due lotti reali',M+'lotti','WMS → Lotti / tracciabilità',
      'FEFO richiede scadenze documentate su lotti effettivi.',s=>{
        var groups={};Object.keys(tr(s).scadenze||{}).forEach(k=>{var rec=tr(s).scadenze[k];if(rec&&rec.scadenza){var mat=k.split('|')[0];(groups[mat]=groups[mat]||new Set()).add(k);}});
        return Object.keys(groups).some(k=>groups[k].size>=2);
      },['Identifica due lotti del medesimo materiale','Registra scadenze con fonte']),
    define('fefo02','FEFO','Attiva la politica FEFO del materiale',M+'lotti','WMS → Lotti e FEFO',
      'Non basta guardare la data: devi salvare la regola.',s=>Object.values(tr(s).fefo||{}).some(r=>r&&r.attivo===true),['Scegli materiale','Conferma FEFO e data']),
    define('fefo03','FEFO','Esegui picking con priorità di scadenza',M+'rf','WMS → Pistola RF / Prelievo',
      'Il controllo combina FEFO attivo e compito PICK realmente confermato.',s=>Object.entries(tr(s).fefo||{}).some(([mat,r])=>r&&r.attivo&&doneTask(s,t=>t.tipo==='PICK'&&t.mat===mat&&!!t.lotto)),['Crea prelievo','Conferma RF sul lotto proposto']),
    define('fefo04','FEFO','Blocca il lotto scaduto',M+'lotti','WMS → Lotti e richiami',
      'La data scaduta non autorizza un prelievo.',s=>arr(tr(s).richiami).some(x=>x&&x.stato==='attivo')||arr(wm(s).quant).some(x=>x&&x.qta>0&&x.ubic==='Q-ZONE'&&x.scadenza),['Individua lotto scaduto','Registra blocco o richiamo']),

    // Conto lavoro: verifica ordinativo L + conto presso terzista + 541 + 543.
    define('sub01','Conto lavoro','Crea ordine tipo L al terzista',A+'contolavoro','MM → Conto lavoro',
      'L’ordine al terzista è distinto da un ordine di materiale normale.',s=>batch(s).some(o=>o.numero&&o.fornitore&&o.materiale),['Crea ordine tipo L','Indica terzista, materiale e prezzo lavorazione']),
    define('sub02','Conto lavoro','Invia componenti con movimento 541',A+'contolavoro','MM → Conto lavoro · MIGO 541',
      'Il materiale passa presso il terzista ma resta di proprietà aziendale.',s=>batch(s).some(o=>movement(s,'541',m=>match(m.rif,o.numero))),['Seleziona ordine L','Conferma invio componenti 541']),
    define('sub03','Conto lavoro','Verifica stock presso fornitore',A+'contolavoro','MM → Stock presso terzista',
      'Lo stock presso fornitore è distinto da quello disponibile in magazzino.',s=>Object.values(subs(s).stock||{}).some(v=>typeof v==='number'?v>0:!!v&&Object.values(v).some(n=>num(n)>0)),['Apri stock conto lavoro','Controlla quantità non consumata']),
    define('sub04','Conto lavoro','Ricevi prodotto lavorato con 101',A+'contolavoro','MM → Conto lavoro · Entrata',
      'Il lavorato deve essere collegato al medesimo ordine L.',s=>batch(s).some(o=>arr(o.entrate).some(e=>e&&e.doc)&&movement(s,'101',m=>match(m.rif,o.numero))),['Registra 101 del lavorato','Verifica documento e ordine']),
    define('sub05','Conto lavoro','Riconcilia consumo automatico 543',A+'contolavoro','MM → Conto lavoro · Consumo 543',
      'Il 543 consuma componenti dal conto del terzista.',s=>batch(s).some(o=>movement(s,'543',m=>match(m.rif,o.numero))),['Controlla documento 543','Verifica componente e quantità consumata']),

    // Reintegri: compiti WMS, non fittizie scritture stock.
    define('rep01','Reintegro picking','Configura minimo/massimo picking',M+'scorte','WMS → Scorte e prelievo',
      'La regola deve essere salvata prima del task.',s=>Object.keys(wm(s).regolePicking||{}).length>0||Object.keys(wm(s).regoleReintegro||{}).length>0,['Scegli ubicazione picking','Salva minimo/massimo']),
    define('rep02','Reintegro picking','Genera missione di reintegro',M+'compiti','WMS → Compiti operativi',
      'La missione deve avere origine, destinazione e quantità.',s=>tasks(s).some(t=>t.reintegro&&t.stato!=='annullato'),['Genera dalla riserva','Verifica destinazione picking']),
    define('rep03','Reintegro picking','Completa reintegro RF',M+'rf','WMS → Pistola RF',
      'La giacenza globale non deve cambiare con uno spostamento interno.',s=>doneTask(s,t=>!!t.reintegro),['Conferma compito REINTEGRO','Verifica quanti e ubicazioni']),

    // L'inventario ciclico richiede verifica distinta dal fine anno.
    define('cyc01','Inventario ciclico','Pianifica e crea conta a rotazione ABC',I+'documenti','Inventario → Documenti · Inventario ciclico 5.0',
      'Il documento di classe A, B o C deve esistere nel vero WMS.',s=>arr(wm(s).inventari).some(i=>i.tipo==='rotazione'&&i.numero&&i.w5Cycle&&i.w5Cycle.planner),
      ['Seleziona classe ABC e pianificatore','Crea documento ciclico con W5_CYCLE']),
    define('cyc02','Inventario ciclico','Esegui conta cieca e riconta indipendente',I+'documenti','Inventario → Documenti · Inventario ciclico 5.0',
      'La prima conta e la riconta differiscono per operatore.',s=>arr(wm(s).inventari).some(i=>i.tipo==='rotazione'&&i.w5Cycle&&['contato','chiuso'].includes(i.stato)&&
         arr(i.righe).some(r=>r.riconta&&r.conta2!=null&&r.contatore2&&r.contatore2!==r.contatore1)&&i.contatore2&&i.contatore2!==i.contatore),
      ['Registra conta cieca e scostamento','Fai ricontare a un secondo operatore']),
    define('cyc03','Inventario ciclico','Autorizza rettifica e registra 711/712',I+'documenti','Inventario → Documenti · Inventario ciclico 5.0',
      'LI20 e LI21 devono seguire l’approvazione indipendente.',s=>arr(wm(s).inventari).some(i=>i.tipo==='rotazione'&&i.stato==='chiuso'&&i.w5Cycle&&i.w5Cycle.approved&&
         i.w5Cycle.posted&&arr(i.w5Cycle.posted.documenti).length>0),
      ['Approvatore diverso dai contatori','Chiudi LI20 e contabilizza LI21']),

    // Viaggi e reclami su strutture reali.
    define('pod01','Trasporti','Crea piano di viaggio con vettore',X+'trasporti','Spedizione → Trasporti TMS',
      'Il viaggio deve essere collegato a una consegna esistente.',s=>shipment(s).some(t=>t.vettore&&arr(t.tms.fermate).length>0),['Seleziona vettore e mezzo','Genera piano e fermate']),
    define('pod02','Trasporti','Registra partenza e arrivo del viaggio',X+'trasporti','Spedizione → TMS / Eventi',
      'Le date effettive devono essere registrate.',s=>shipment(s).some(t=>arr(t.tms.fermate).some(f=>!!f.arrivoEff)),['Segna partenza','Segna arrivo fermata']),
    define('pod03','Trasporti','Registra prova di consegna POD',X+'trasporti','Spedizione → Trasporti / POD',
      'La firma/esito deve riferirsi al DDT corretto.',s=>pods(s).some(p=>p.ddt&&p.esito&&p.consegna),['Seleziona fermata','Inserisci esito e riferimento POD']),
    define('pod04','Trasporti','Apri reclamo della consegna contestata',X+'trasporti','Spedizione → Reclami',
      'Il reclamo si riferisce a POD anomalo e DDT specifico.',s=>arr(wm(s).resiCliente||s.resiCliente||[]).some(x=>x.origine==='POD'&&x.pod),['Seleziona POD non conforme','Crea pratica di reso/reclamo']),
    define('pod05','Trasporti','Analizza prestazioni OTIF del viaggio',X+'trasporti','Spedizione → Monitor TMS',
      'La prestazione deve derivare da consegne registrate.',s=>shipment(s).some(t=>t.tms.consuntivo&&pods(s).length),['Chiudi viaggio e consuntivo','Verifica OTIF e costi']),

    // Pallet scambiati: servono saldi reali, non inferenza dai colli.
    define('epal01','EPAL','Registra EPAL usciti con vettore',X+'imballi','Spedizioni → Interscambio pallet',
      'I pallet a rendere non coincidono con la merce venduta.',s=>arr((s.sped||{}).scambioPallet).some(x=>x.tipo==='uscita'&&num(x.qta)>0&&x.vettore),['Inserisci vettore e DDT','Registra EPAL consegnati']),
    define('epal02','EPAL','Registra EPAL rientrati',X+'imballi','Spedizioni → Interscambio pallet',
      'Solo il rientro documentato riduce il debito pallet.',s=>arr((s.sped||{}).scambioPallet).some(x=>x.tipo==='rientro'&&num(x.qta)>0&&x.vettore),['Seleziona vettore','Registra EPAL ricevuti']),
    define('epal03','EPAL','Riconcilia saldo vettore',X+'imballi','Spedizioni → Saldo pallet',
      'Uscite e rientri devono quadrare per vettore.',s=>arr((s.sped||{}).saldoPallet).some(x=>x.confermato&&x.vettore),['Calcola usciti meno rientrati','Salva verifica del saldo']),
    define('epal04','EPAL','Apri contestazione pallet',X+'imballi','Spedizioni → Contestazioni EPAL',
      'Una differenza richiede documento e interlocutore.',s=>arr((s.sped||{}).contestazioniPallet).some(x=>x.vettore&&x.rif),['Indica differenza e vettore','Apri pratica contestazione']),

    // Cross-docking ha il campo esplicito crossDock e conferma RF.
    define('cross01','Cross docking','Alloca direttamente da ricevimento',M+'compiti','WMS → Compiti',
      'La merce può uscire senza una messa a scaffale.',s=>tasks(s,'PICK').some(t=>t.crossDock===true),['Ricevi merce con consegna esistente','Genera PICK da GR-ZONE']),
    define('cross02','Cross docking','Conferma missione GR-ZONE→GI-ZONE',M+'rf','WMS → RF · Cross dock',
      'Il sistema deve registrare la conferma RF.',s=>doneTask(s,t=>t.crossDock===true&&t.da==='GR-ZONE'&&t.a==='GI-ZONE'),['Seleziona PICK cross docking','Conferma GR-ZONE → GI-ZONE']),
    define('cross03','Cross docking','Spedisci dopo cross-docking',X+'ddt','Spedizioni → Uscita e DDT',
      'Serve un documento di uscita correlato alla missione.',s=>doneTask(s,t=>t.crossDock===true&&arr(s.consegne).some(c=>match(c.numero,t.consegna)&&c.ddt&&c.pgi)),['Completa imballo','Registra uscita 601 e DDT']),

    // CMR/ADR: non confondere indicazione documentale con una certificazione.
    define('int01','Estero','Compila e conserva lettera di vettura CMR',X+'ddt','Spedizioni → Documenti estero',
      'CMR richiede mittente, vettore, destinatario, colli e riferimenti.',s=>arr((s.sped||{}).cmr).some(x=>x.mittente&&x.vettore&&x.destinatario&&x.ddt),['Apri spedizione internazionale','Registra dati CMR']),
    define('int02','Estero','Verifica regole ADR per merce speciale',X+'trasporti','Spedizione → Controlli trasporto',
      'Riconoscere un obbligo ADR non abilita al trasporto di merci pericolose.',s=>arr((s.sped||{}).adrVerifiche).some(x=>x.rif&&x.responsabile&&x.esito),['Valuta classificazione della merce','Escalation a responsabile qualificato'])
  ];
  var unsupported = {
    safe01:'Da implementare: checklist DPI con firma e data',
    safe02:'Da implementare: checklist preuso carrello e vincoli',
    safe03:'Da implementare: registro portate e ispezioni ubicazione',
    safe05:'Da implementare: controllo segregazione pedoni/carrelli',
    safe06:'Da implementare: handover strutturato',
    epal01:'Da implementare: ledger EPAL',
    epal02:'Da implementare: ledger EPAL',
    epal03:'Da implementare: saldo EPAL per vettore',
    epal04:'Da implementare: contestazioni EPAL',
    int01:'Da implementare: CMR magazzino estero',
    int02:'Da implementare: verifica didattica ADR non abilitante'
  };
  steps.forEach(function(s){
    var key=s.id.slice('w5v2-'.length);
    if(unsupported[key]){
      s.integrazioneMancante=unsupported[key];
      s.attesa='BLOCCATO FINO A INTEGRAZIONE: '+unsupported[key]+'. Nessuna spunta sostitutiva.';
      s.fatto=function(){return false;};
    }
  });
  // Integratori: non sovrascrivere la guida storica o inventare completamenti.
  var api={version:'w5-january-v2-draft',readyForActivation:false,steps:steps,
    verifiedNow:steps.filter(s=>!s.integrazioneMancante).length,
    missing:steps.filter(s=>!!s.integrazioneMancante).map(s=>({id:s.id,reason:s.integrazioneMancante})),
    validation:function(id,h){var s=steps.find(x=>x.id===id);return !!s&&s.fatto(h)}};
  if(steps.length!==44)throw Error('Gennaio V2: attesi 44 passi, trovati '+steps.length);
  root.MSA_WAREHOUSE_JAN_V2=Object.freeze(api);
})(typeof window==='undefined'?globalThis:window);
