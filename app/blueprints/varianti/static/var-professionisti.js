/* Laboratorio 1: riconoscimento del profilo, calcoli in centesimi e partite.
   I casi hanno documenti distinti e lo stesso compenso; tutte le posizioni sono fittizie.
   Percentuali e soglie solo in VAR_PARAMETRI. */
(function(){
  'use strict';
  var V=window.VAR_PARAMETRI.valore, L=window.LabMotore, r=L.r2, eur=L.eur;
  function perc(n,k){return r(n*V(k)/100);}
  var importo=2000, apertura=10000;
  var profili=[
    ['CASSA','Professionista ordinario con cassa professionale'],
    ['GS-R','Professionista ordinario Gestione separata con rivalsa'],
    ['GS-0','Professionista ordinario Gestione separata senza rivalsa'],
    ['FORF-0','Forfettario senza rivalsa'],['FORF-R','Forfettario con rivalsa INPS'],
    ['FORF-C','Forfettario con cassa'],['OCC','Lavoratore autonomo occasionale'],
    ['AG','Agente ordinario'],['AG-C','Agente ordinario con collaboratori'],
    ['AG-F','Agente forfettario'],['SRL','Società di consulenza'],
    ['AMM','Amministratore assimilato']
  ];
  var documenti=[
    ['CASSA','Avvocata Arno','cassa4'],['CASSA','Consulente Olmo','cassa2'],['CASSA','Professionista Cedro','cassa5'],
    ['GS-R','Grafico Iris'],['GS-0','Traduttrice Giglio'],['FORF-0','Grafica Ginestra'],
    ['FORF-R','Consulente Viola'],['FORF-C','Professionista Edera','cassa4'],
    ['OCC','Prestatore occasionale Quercia',null,0],['OCC','Prestatore occasionale Faggio',null,4500],
    ['AG','Agente Acero'],['AG-C','Agente Pioppo'],['AG-F','Agente Salice'],
    ['SRL','Studio Loto S.r.l.'],['CASSA','Avvocata Rugiada','cassa4',0,98],
    ['CASSA','Avvocato Abete','cassa4',0,0,true],['AMM','Amministratrice Tiglio'],
    ['FORF-0','Grafico Melo (bollo a suo carico)',null,0,0,false,true]
  ];
  function calcola(d) {
    var p=d[0], forf=p.indexOf('FORF')===0||p==='AG-F', occ=p==='OCC', agente=p.indexOf('AG')===0, amm=p==='AMM', srl=p==='SRL';
    var generali=d[5]?perc(importo,'speseGenerali'):0, compenso=r(importo+generali), cassa=d[2]?perc(compenso,d[2]):0;
    var rivalsa=p==='GS-R'||p==='FORF-R'?perc(compenso,'rivalsa'):0, anticipate=d[4]||0;
    var baseIVA=forf||occ||amm?0:r(compenso+cassa+rivalsa), iva=perc(baseIVA,'ivaOrdinaria');
    var obbligoBollo=(forf||occ)&&r(compenso+cassa+rivalsa+anticipate)>V('sogliaBollo'), bollo=obbligoBollo&&!occ&&!d[6]?V('bollo'):0;
    var baseRit=forf||srl?0:agente?perc(compenso,p==='AG-C'?'agenteBaseRidotta':'agenteBase'):r(compenso+rivalsa);
    var rit=forf||srl?0:agente?perc(baseRit,'agenteAliquota'):amm?V('pagaAmministratoreRitenuta'):perc(baseRit,'ritenuta');
    var eccedenza=occ?Math.min(importo,Math.max(0,importo+(d[3]||0)-V('sogliaOccasionale'))):0;
    var inps=amm?perc(importo,'inpsAmministratore'):perc(eccedenza,'inpsOccasionale');
    var quotaINPS=r(inps/3), enasarco=agente?perc(importo,'enasarco'):0, quotaENA=r(enasarco/2);
    var firr=agente?r(Math.min(importo,V('firrSogliaPrima'))*V('firrPrima')/100+Math.max(0,Math.min(importo,V('firrSogliaSeconda'))-V('firrSogliaPrima'))*V('firrSeconda')/100+Math.max(0,importo-V('firrSogliaSeconda'))*V('firrTerza')/100):0;
    if(amm)baseRit=r(compenso-quotaINPS);
    var costo=r(compenso+cassa+rivalsa+anticipate+bollo), totale=r(costo+iva);
    var netto=r(totale-rit-quotaINPS-quotaENA), costoAzienda=r(costo+inps-quotaINPS+enasarco-quotaENA+firr);
    return {profilo:p,compenso:compenso,generali:generali,cassa:cassa,rivalsa:rivalsa,anticipate:anticipate,baseIVA:baseIVA,iva:iva,bollo:bollo,obbligoBollo:obbligoBollo,baseRit:baseRit,ritenuta:rit,eccedenza:eccedenza,inps:inps,quotaINPS:quotaINPS,enasarco:enasarco,quotaENA:quotaENA,firr:firr,totale:totale,netto:netto,costo:costo,costoAzienda:costoAzienda,amm:amm,agente:agente,forf:forf,occ:occ};
  }
  function caso(d,i) {
    var n=i+1, c=calcola(d), kod='pr'+n, nome=d[1], rif='DID-PR-'+String(n).padStart(2,'0')+'/2027';
    var descr=profili.find(function(p){return p[0]===d[0];})[1], conto=c.amm?'27.10':c.agente?'26':'20', costo=c.amm?'80.40':c.agente?'57':'54', ritConto=c.amm?'29':'29.10', costoINPS=c.amm?'81.40':'81';
    var doc=c.amm?'Prospetto compenso':c.occ?'Ricevuta incarico occasionale':'Fattura sintetica';
    var data='2027-01-15', pagamento='2027-01-29', f24='2027-02-'+V('versamentoRitenutaGiorno'), enadata='2027-05-'+V('versamentoEnasarcoGiorno'), firrdata='2028-03-'+V('versamentoFirrGiorno');
    var dati=[['Documento e data',doc+' '+rif+' · 15/01/2027'],['Fornitore didattico',nome+' (identità inventata)'],['Compenso',eur(importo)+' €'],['Partita IVA',c.occ||c.amm?'No per questa prestazione':'DIDATTICA – non valida'],['Forma',d[0]==='SRL'?'Società a responsabilità limitata':'Persona fisica'],['Regime in documento',c.forf?'RF19 – forfettario; dichiarazione di non assoggettamento a ritenuta':c.occ?'Occasionale senza partita IVA':c.amm?'Compenso da delibera, reddito assimilato':'Ordinario'],['Previdenza',d[2]?'Cassa integrativa '+V(d[2])+'%':c.agente?'Mandato plurimandatario, AEC commercio; nel caso entro limiti.':c.amm||c.occ?'Gestione separata se dovuta':d[0].startsWith('GS')||d[0].startsWith('FORF')?'Gestione separata':'Nessuna a carico del committente'],['Rivalsa esposta',c.rivalsa?V('rivalsa')+'%':'Assente'],['Bollo',c.obbligoBollo?(c.bollo?'Riaddebitato al committente':'A carico del prestatore'):'Non dovuto nel caso']];
    dati.push(['Trattamento IVA',c.forf?'N2.2 – altre operazioni non soggette, regime forfettario':c.occ||c.amm?'Fuori campo IVA; non è una fattura elettronica':'IVA ordinaria; anticipazioni documentate N1 se presenti']);
    if(c.occ)dati.push(['Dichiarazione del prestatore','Compensi già percepiti da tutti i committenti '+eur(d[3]||0)+' €. Lettera di incarico e comunicazione preventiva ove dovuta: simulate.']);
    if(c.agente)dati.push(['Estratto provvigioni','Provvigioni '+eur(importo)+' €, '+(d[0]==='AG-C'?'dichiarazione collaboratori continuativi presente':'nessuna dichiarazione collaboratori')+'. Nei trimestri seguenti l’agente matura altre provvigioni, fuori da questo caso: il minimale annuo Enasarco è coperto. Il conguaglio al minimale si esercita nel caso 65.']);
    if(c.anticipate)dati.push(['Giustificativo','Spesa '+eur(c.anticipate)+' € documentata in nome e per conto di Ferro & Transenne.']);
    if(c.generali)dati.push(['Spese generali',V('speseGenerali')+'% del compenso, voce forfettaria, non anticipazione documentata.']);
    if(c.amm)dati.push(['Delibera e prospetto','Profilo come guida Dicembre: ritenuta da cedolino '+eur(c.ritenuta)+' €, nessuna fattura.']);
    var spiegaRit=c.rivalsa&&!c.forf?'La rivalsa INPS è compenso, non cassa: base '+eur(c.baseRit)+' × '+V('ritenuta')+'% = '+eur(c.ritenuta)+'. Con cassa professionale la ritenuta sarebbe sul solo compenso.':c.forf||d[0]==='SRL'?'Nel documento nazionale di questo profilo, nel 2027, la ritenuta è zero.':c.agente?'La base provvigioni è '+eur(c.baseRit)+': applica il primo scaglione del caso, non il 20% degli autonomi.':c.amm?'Il prospetto paghe indica la ritenuta già calcolata per questo mese.':'La ritenuta si applica al compenso; escludi cassa e anticipazioni documentate.';
    function f(id,label,val,perche){return [id,label,val,perche];}
    function righe(arr){return arr.filter(function(a){return a[2]>0;});}
    function op(id,titolo,dt,tcode,cosa,campi,rows,documento,stato){return {id:kod+'-'+id,data:dt,titolo:'Caso '+n+' · '+titolo,tcode:tcode,cosa:cosa,campi:campi,righe:function(){return righe(rows);},doc:documento,stato:stato};}
    // al pagamento si chiedono solo le voci che per quel profilo esistono: niente Enasarco all'avvocato, niente INPS alla S.r.l.
    function pertinente(id){return ['data','base','ritenuta','netto'].indexOf(id)>=0||(c.occ&&['eccedenza','inps','quotaINPS'].indexOf(id)>=0)||(c.amm&&['inps','quotaINPS'].indexOf(id)>=0)||(c.agente&&['ena','quotaENA'].indexOf(id)>=0);}
    var ops=[op('doc','Riconosci il profilo e registra il documento',data,c.amm?'FB50 · compenso': 'FB60 · documento passivo',
      'Leggi nell’ordine partita IVA, forma del fornitore, regime, cassa o Gestione separata, rivalsa e mandato di agenzia. Calcola solo le voci previste. '+spiegaRit,
      [f('profilo','Chi ho davanti? Codice del profilo',c.profilo,'Usa le caratteristiche riportate sul documento: '+descr+'.'),f('data','Data documento',data,'Copia la data del documento in formato AAAA-MM-GG.'),
       f('compenso','Compenso incluse spese generali',c.compenso,'Compenso + eventuali spese generali, non anticipazioni.'),f('cassa','Cassa professionale',c.cassa,'Applicala solo se il documento espone una cassa.'),f('rivalsa','Rivalsa INPS',c.rivalsa,'È distinta dalla cassa, non è un debito verso INPS.'),
       f('baseiva','Base IVA',c.baseIVA,'Somma compenso e cassa/rivalsa quando l’IVA è dovuta; per i profili senza IVA scrivi zero.'),f('iva','IVA',c.iva,'Base IVA × aliquota del documento; profili senza IVA: zero.'),
       f('bollo','Bollo riaddebitato',c.bollo,'Se è dovuto e addebitato alla nostra azienda, aggiungilo; altrimenti zero.'),f('anticipate','Spese anticipate documentate',c.anticipate,'Non entrano in IVA, cassa e ritenuta.'),f('totale','Totale documento',c.totale,'Somma costo, IVA ed eventuale bollo/anticipazioni.')],
      [[costo,'DARE',r(c.costo-c.bollo),'Compenso e accessori'],['87','DARE',c.bollo,'Bollo riaddebitato'],['14','DARE',c.iva,'IVA detraibile'],[conto,'AVERE',c.totale,'Debito lordo']],rif,['—','Ricevuto, da pagare']),
      op('paga','Calcola trattenute e paga il netto',pagamento,'F-53 · pagamento',
        spiegaRit+' Il netto è il totale documento meno le trattenute. I contributi dell’azienda sono costi ulteriori.',
        [f('data','Data pagamento',pagamento,'Contabile bancaria del 29 gennaio.'),f('base','Base ritenuta',c.baseRit,spiegaRit),f('ritenuta','Ritenuta',c.ritenuta,spiegaRit),f('eccedenza','Eccedenza occasionale soggetta INPS',c.eccedenza,'Sottrai la franchigia annua ai compensi cumulati; prendi soltanto la parte del compenso corrente.'),f('inps','INPS totale',c.inps,'Solo nei casi occasionale oltre soglia o amministratore.'),f('quotaINPS','Quota INPS trattenuta',c.quotaINPS,'Un terzo del contributo complessivo.'),f('ena','Enasarco totale',c.enasarco,'Solo per l’agente, nel caso entro massimale.'),f('quotaENA','Quota Enasarco trattenuta',c.quotaENA,'Metà del contributo è a carico dell’agente.'),f('netto','Bonifico netto',c.netto,'Totale meno ritenuta e quote previdenziali a carico del percettore.')].filter(function(x){return pertinente(x[0]);}),
        [[conto,'DARE',c.totale,'Chiudi il debito lordo'],[costoINPS,'DARE',r(c.inps-c.quotaINPS),'Quota contributiva azienda'],['81.10','DARE',r(c.enasarco-c.quotaENA),'Quota Enasarco azienda'],[ritConto,'AVERE',c.ritenuta,'Debito ritenuta'],['28','AVERE',c.inps,'Debito INPS complessivo'],['28.10','AVERE',c.enasarco,'Debito Enasarco complessivo'],['10','AVERE',c.netto,'Bonifico netto']],rif,['Ricevuto, da pagare','Pagato al netto'])];
    if(c.ritenuta||c.inps)ops.push(op('f24','Versa ritenute e contributi con F24 simulato',f24,'FB50 · F24', 'Chiudi soltanto debiti sorti al pagamento: '+(c.amm?'Erario 1001 e INPS, causale CXX (persona senza altra copertura previdenziale: è il motivo dell’aliquota piena del 35,03%).':'Erario 1040'+(c.inps?'; INPS Gestione separata, causale CXX.':'.')),
      [f('data','Data versamento',f24,'Data del modello F24 didattico.'),f('ritenuta','Ritenuta da versare',c.ritenuta,'Riprendi il debito Erario registrato.'),f('inps','Contributi INPS da versare',c.inps,'Riprendi il debito INPS complessivo.'),f('bonifico','Totale F24',r(c.ritenuta+c.inps),'Somma i debiti effettivi.')],
      [[ritConto,'DARE',c.ritenuta,'Estinzione Erario'],['28','DARE',c.inps,'Estinzione INPS'],['10','AVERE',r(c.ritenuta+c.inps),'F24 pagato']], 'F24-'+rif,['Da versare','Versato']));
    if(c.enasarco)ops.push(op('ena','Versa Enasarco trimestrale simulato',enadata,'FB50 · versamento ente','La ditta versa entrambe le quote; non trattiene una seconda volta la quota agente.',
      [f('data','Data versamento',enadata,'Data della distinta del caso.'),f('importo','Totale Enasarco',c.enasarco,'Somma delle due quote.')],[['28.10','DARE',c.enasarco,'Chiudi Enasarco'],['10','AVERE',c.enasarco,'Distinta versata']],'ENA-'+rif,['Da versare','Versato']));
    if(c.firr){
      ops.push(op('firr','Accantona FIRR annuale','2027-12-31','FB50 · competenza','Quota FIRR sulle provvigioni di questa fattura ('+eur(importo)+' €): prima fascia dell’accordo commercio, agente plurimandatario. Il FIRR è un costo solo dell’azienda, separato da Enasarco.',
        [f('data','Data assestamento','2027-12-31','Fine esercizio.'),f('importo','FIRR da accantonare',c.firr,'Prima fascia '+V('firrPrima')+'% sulle provvigioni annue del caso.')],[['81.20','DARE',c.firr,'Costo FIRR'],['28.20','AVERE',c.firr,'Debito FIRR']],'FIRR-'+rif,['—','Da versare']));
      ops.push(op('firr-paga','Versa FIRR annuale simulato',firrdata,'FB50 · versamento','Estingui il debito FIRR senza ripetere il costo.',
        [f('data','Data versamento',firrdata,'Scadenza annuale del caso.'),f('importo','FIRR da versare',c.firr,'Saldo del debito FIRR.')],[['28.20','DARE',c.firr,'Chiudi FIRR'],['10','AVERE',c.firr,'Distinta FIRR']],'FIRR-'+rif,['Da versare','Versato']));
    }
    var verifiche=[[conto,null,0,'Debito verso percettore','Il pagamento ha estinto la partita.'],[ritConto,null,0,'Debito Erario','F24 se dovuto, altrimenti nessun debito.'],['28',null,0,'Debito INPS','Chiuso o non sorto.'],['28.10',null,0,'Debito Enasarco','Chiuso o non sorto.'],['28.20',null,0,'Debito FIRR','Chiuso o non sorto.'],['14','DARE',c.iva,'IVA a credito','Solo IVA dovuta nel documento.'],['10','DARE',r(apertura-c.costoAzienda-c.iva),'Banca residua','Apertura meno compenso, IVA e veri oneri aziendali.']];
    return {n:n,codice:kod,titolo:nome,profilo:descr,cliente:'Documento '+rif,icona:'🧾',livello:[2,3,11,12,13,16,18].includes(n)?'APPROFONDIMENTO':'BASE',briefing:'Sei nell’ufficio di Ferro & Transenne, caso indipendente. '+nome+' presenta il documento. Riconosci il profilo e fai tornare documento, bonifico e debiti. A fine caso leggi il promemoria sulla Certificazione Unica.',partenza:dati,apertura:apertura,operazioni:ops,verifiche:verifiche,risultato:c};
  }
  window.VAR_PROFESSIONISTI={CASI:documenti.map(caso), PROFILI:profili, calcola:calcola, documenti:documenti};
})();
