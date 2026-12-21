/* Contratto dei nuovi scenari autonomi. I registri fiscali sono attributi delle
   scritture, non un secondo archivio. I dati dei documenti sono tutti fittizi. */
(function () {
  'use strict';
  var L=window.LabMotore, P=window.VAR_PARAMETRI.valore, catalogo=[];
  var gruppi={casi:'Professionisti e collaboratori',iva:'IVA, registri ed estero',banca:'Banca e crediti fiscali',personale:'Personale e paghe',cespiti:'Cespiti e investimenti',bilancio:'Bilancio e adempimenti'};
  function campo(id,nome,atteso,perche) { return [id,nome,atteso,perche]; }
  function D(conto,imp,nota){return [conto,'DARE',L.r2(imp),nota||''];}
  function A(conto,imp,nota){return [conto,'AVERE',L.r2(imp),nota||''];}
  function iva(registro,td,natura,base,imposta,detraibile,aliquota){
    return {registro:registro,td:td,natura:natura||'',base:L.r2(base),imposta:L.r2(imposta),detraibile:L.r2(detraibile||0),aliquota:aliquota||0};
  }
  function op(s) {
    return Object.assign({},s,{stato:s.stato||['Da registrare','Registrato'],campi:[campo('data','Data',s.data,'Copia la data scritta sul documento: decide il mese dell’IVA, dei versamenti e l’esercizio di competenza.')].concat(s.campi||[]),
      righe:function(){return (s.righe||[]).filter(function(y){return y[2]!==0;});}});
  }
  // Nei fascicoli brevi una terza attività autentica riconcilia la documentazione.
  // Non si crea una scrittura artificiosa per raggiungere il numero di operazioni.
  function controlloFinaleDocumento(n){
    var schede={
      21:['2027-06-15','Verifica imposta esposta nel registro','Registro vendite: cessione rottami, N6.1, incassati 2.400.','natura','Natura del documento','N6.1'],
      23:['2027-06-15','Verifica qualificazione del contratto','Contratto in fascicolo: rapporto subappalto edile tra soggetti IVA, fattura senza IVA.','natura','Natura registrata','N6.3'],
      26:['2027-07-20','Riconcilia materiale gratuito','DDT omaggio interamente consumato; confronta il residuo in magazzino locale.','residuo','Valore materiale residuo',0],
      27:['2027-08-16','Riconcilia gli importi fuori IVA','Spesa anticipata in nome e per conto 100 e bollo riaddebitato 2: verifica quanto è rimasto fuori dalla base IVA.','esclusa','Importo totale fuori base IVA',102],
      30:['2027-03-07','Verifica il credito residuo verso il gestore','Estratto gestore: tutti i movimenti POS del caso sono stati accreditati.','residuo','Credito acquirer residuo',0],
      33:['2027-09-10','Riconcilia il credito IVA ancora disponibile','Dichiarazione 8.000; accredito rimborso 6.000.','residuo','Credito libero residuo',2000],
      59:['2027-11-15','Riconcilia il credito acquirer e il debito socio','Confronta contabili e mastrini dopo i due movimenti.','residuo','Somma dei due residui',0]
    }, x=schede[n];
    if(!x)return null;
    return {id:'riconcilia',titolo:x[1],data:x[0],tcode:'FB03 · verifica documento',cosa:'Confronta documento e mastrino: un controllo non genera una seconda registrazione.',dati:[['Fascicolo di verifica',x[2]]],campi:[campo(x[3],x[4],x[5],'Leggi i documenti e riconcilia il saldo o la natura del caso.')],righe:[],evento:true,doc:'RIC-DID-'+n,stato:['Da riconciliare','Controllato']};
  }
  function aggiungi(s) {
    var codice='v'+s.n, apertura=s.apertura===undefined?50000:s.apertura;
    var righeApertura=[D('10',apertura,'Disponibilità iniziale'),A('30',apertura,'Capitale iniziale')].concat(s.aperturaRighe||[]).filter(function(r){return r[2]!==0;});
    var ultimo=controlloFinaleDocumento(s.n), source=ultimo?s.ops.concat([ultimo]):s.ops;
    var ops=source.map(function(o,i){
      var doc=o.doc||'DID-'+codice.toUpperCase()+'-'+(i+1)+'/2027';
      return op(Object.assign({},o,{id:codice+'-'+o.id,doc:doc,titolo:'Caso '+s.n+' · '+o.titolo}));
    });
    // Attesi completi da scritture di riferimento; controlli specifici aggiuntivi
    // con valori dichiarati nel caso e test indipendenti in tests/varianti-complete.js.
    var saldi={}; righeApertura.concat(ops.flatMap(function(o){return o.righe();})).forEach(function(y){
      saldi[y[0]]=L.r2((saldi[y[0]]||0)+(y[1]==='DARE'?y[2]:-y[2]));
    });
    (s.controlli||[]).forEach(function(x){
      if(Math.abs((saldi[x[0]]||0)-x[1])>=0.005)throw Error('Atteso indipendente non coerente: caso '+s.n+' conto '+x[0]);
    });
    var verifiche=Object.keys(saldi).map(function(c){
      var extra=(s.controlli||[]).find(function(x){return x[0]===c;});
      var nome=(window.VAR_CONTI.find(function(x){return x[0]===c;})||[c,c])[1];
      return [c,saldi[c]>0?'DARE':saldi[c]<0?'AVERE':null,Math.abs(saldi[c]),extra?extra[2]:nome,extra?extra[3]:'Confronta le scritture del caso con il saldo contabile.'];
    });
    var c=Object.assign({},s,{codice:codice,cliente:s.cliente||'Ferro & Transenne · documenti DID',icona:s.icona||'🧾',livello:s.livello||'BASE',briefing:s.briefing,
      apertura:apertura,aperturaRighe:righeApertura,partenza:s.partenza||[],operazioni:ops,verifiche:verifiche});
    if(catalogo.some(function(x){return x.n===c.n;}))throw Error('Caso duplicato '+c.n);
    catalogo.push(c);return c;
  }
  window.VAR_CATALOGO={CASI:catalogo,GRUPPI:gruppi,aggiungi:aggiungi,f:campo,D:D,A:A,iva:iva,r:L.r2,eur:L.eur,p:P,percento:function(n,k){return L.r2(n*P(k)/100);}};
})();
