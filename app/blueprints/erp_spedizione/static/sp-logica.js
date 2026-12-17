/* SISTEMA INTEGRATO — Spedizione in logica ERP (LE-SHP + WMS): consegna in uscita → prelievo (compiti FIFO, pistola RF)
   → imballo in colli con SSCC (VL02N Imballaggio / /SCWM/PACK) → trasporto (VT01N: vettore, targa, autista, consegne)
   → carico dei colli letti alla porta di spedizione → uscita merci del trasporto (601) → DDT (D.P.R. 472/1996) → fattura.
   SSCC (GS1, 18 cifre con cifra di controllo) con un prefisso aziendale di fantasia: è un esercizio. */
window.SP4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; }, WM = function () { return window.WM4; };
  // imballi: misure in cm (lunghezza × larghezza × altezza del solo imballo), tara e portata in kg, impilabile e peso massimo che regge sopra
  var IMBALLI = {EUR: {nome: 'Pallet EUR 120×80', tara: 25, max: 50, lung: 120, larg: 80, alt: 15, portata: 1000, impilabile: true, sopra: 700},
    IND: {nome: 'Pallet industriale 120×100', tara: 30, max: 60, lung: 120, larg: 100, alt: 15, portata: 1200, impilabile: true, sopra: 900},
    CASSA: {nome: 'Cassa in legno', tara: 18, max: 20, lung: 100, larg: 60, alt: 60, portata: 400, impilabile: true, sopra: 300}};
  // veicoli: piano di carico interno in cm (lunghezza lungo il camion × larghezza), altezza utile e portata utile in kg
  var VEICOLI = {FURGONE: {nome: 'Furgone 3,5 t', lung: 420, larg: 200, alt: 210, portata: 1200},
    MOTRICE: {nome: 'Motrice 10 t', lung: 750, larg: 245, alt: 260, portata: 8000},
    BILICO: {nome: 'Bilico 13,6 m', lung: 1360, larg: 245, alt: 270, portata: 24000}};
  // regole di confezionamento predefinite: quanti pezzi per collo e altezza del collo carico (imballo compreso)
  var REGOLE = {'TR-STD|EUR': {pezzi: 50, alt: 125}, 'TR-ALTA|EUR': {pezzi: 50, alt: 140}, 'TR-PED|EUR': {pezzi: 50, alt: 115},
    'TR-STD|IND': {pezzi: 60, alt: 135}, 'TR-ALTA|IND': {pezzi: 60, alt: 150}, 'TR-PED|IND': {pezzi: 60, alt: 125},
    'TR-STD|CASSA': {pezzi: 20, alt: 60}, 'TR-ALTA|CASSA': {pezzi: 20, alt: 60}, 'TR-PED|CASSA': {pezzi: 20, alt: 60}, 'SL-TAGLIO|CASSA': {pezzi: 20, alt: 60}};
  var VETTORI = {'V10': 'Trasporti Toscani Srl', 'V20': 'Corriere Centro Italia Spa', 'V00': 'Mezzo proprio del mittente'};
  var PREFISSO = '8012345';   // prefisso aziendale GS1 di fantasia (didattico)
  var SP = function () { var s = S(); if (!s.sped) s.sped = {colli: [], trasporti: []}; return s.sped; };
  // anagrafiche modificabili dall'allievo: i valori salvati nell'azienda prevalgono su quelli predefiniti
  var unisci = function (base, mie) { var o = {}; Object.keys(base).forEach(function (k) { o[k] = Object.assign({}, base[k], (mie || {})[k] || {}); }); return o; };
  var imballi = function () { return unisci(IMBALLI, SP().imballi); };
  var veicoli = function () { return unisci(VEICOLI, SP().veicoli); };
  var regola = function (mat, imb) { var k = mat + '|' + imb, mie = (SP().regole || {})[k]; return mie ? Object.assign({definita: true}, mie) : REGOLE[k] ? Object.assign({}, REGOLE[k]) : null; };
  var cons = function (n) { var c = S().consegne.find(function (x) { return x.numero === String(n); }); if (!c) throw Error('Consegna ' + n + ' inesistente.'); return c; };
  var tr = function (n) { var t = SP().trasporti.find(function (x) { return x.numero === String(n); }); if (!t) throw Error('Trasporto ' + n + ' inesistente.'); return t; };
  function cifraControllo(base) {
    var somma=base.split('').reverse().reduce(function(t,c,i){return t+(+c)*(i%2===0?3:1);},0);
    return String((10-somma%10)%10);
  }
  function sscc(seriale) {
    var n=String(seriale);
    if(!/^\d{1,9}$/.test(n))throw Error('Progressivo SSCC non valido o esaurito (9 cifre).');
    var base='3'+PREFISSO+n.padStart(9,'0');return base+cifraControllo(base);
  }
  function ssccValido(cod){return /^\d{18}$/.test(cod)&&cod.slice(-1)===cifraControllo(cod.slice(0,-1));}
  function leggiSSCC(v) {
    var raw=String(v||'').trim().replace(/^SSCC\s+/i,'').replace(/^\]C1/,'').replace(/\s+/g,'');
    if(/^\(00\)\d{18}$/.test(raw))raw=raw.slice(4);
    else if(/^00\d{18}$/.test(raw))raw=raw.slice(2);
    if(/^\d{6}$/.test(raw))return raw; // compatibilità del suffisso storico, solo se univoco
    if(!/^\d{18}$/.test(raw))throw Error('SSCC non valido: leggi 18 cifre oppure il codice GS1 (00).');
    if(!ssccValido(raw))throw Error('SSCC non valido: cifra di controllo GS1 errata. Rileggi l’etichetta.');
    return raw;
  }
  function colliDi(numero){return SP().colli.filter(function(x){return x.consegna===String(numero);});}
  function stato(c) {
    var p=WM()&&WM().attivo()&&c.wm?WM().statoPrelievo(c):{stato:c.pgi===false?'A':'C',prelevato:c.pgi===false?0:c.qta};
    var colli=colliDi(c.numero),imb=r2(colli.reduce(function(t,x){return t+x.qta;},0));
    var t=SP().trasporti.find(function(x){return x.consegne.indexOf(c.numero)>=0;});
    var completo=p.stato==='C'&&Math.abs(imb-c.qta)<1e-9&&colli.length&&colli.every(function(x){return x.materiale===c.materiale&&x.qta>0&&ssccValido(x.sscc);});
    var caricati=colli.filter(function(x){return x.caricato&&t&&x.trasporto===t.numero;}).length;
    return {prelievo:p.stato||'A',prelevato:p.prelevato,mancante:p.mancante||0,imballo:completo?'C':colli.length?'B':'A',imballato:imb,colli:colli,
      trasporto:t?t.numero:'',carico:!colli.length?'':completo&&caricati===colli.length?'C':caricati?'B':'A',
      uscita:c.pgi===false?'A':'C',fattura:c.fatturata?'C':'A',ddt:c.ddt||''};
  }
  function imballa(i) {
    var n=N(),c=cons(i.consegna),data=n.data(i.data),sp=SP(),st=stato(c);
    if(c.pgi!==false)throw Error('Consegna già uscita: non si imballa più.');
    if(st.prelievo!=='C')throw Error('Prima completa il prelievo: solo allora si può imballare la consegna.');
    if(st.imballo==='C')throw Error('Consegna già imballata in '+st.colli.length+' colli.');
    if(data<c.data)throw Error('Data imballo anteriore alla consegna.');
    if(c.wm)WM().pianoUscitaSpedizione(c,c.qta,data);
    var t=st.trasporto&&tr(st.trasporto);
    if(t&&colliDelTrasporto(t).some(function(x){return x.caricato;}))throw Error('Carico già iniziato: scarica i colli prima di modificare l’imballo.');
    var k=i.imballo||'EUR',im=imballi()[k],m=n.materiale(c.materiale);
    if(!im)throw Error('Imballo sconosciuto.');
    if(String(m.um).toLowerCase()!=='pz'||!Number.isInteger(c.qta))throw Error('Il packing didattico gestisce articoli a pezzi interi.');
    var rg=regola(c.materiale,k),peso=Number(m.peso||1);
    var maxPeso=Math.floor((im.portata-im.tara)/peso+1e-9),massimo=Math.min(rg?rg.pezzi:im.max,maxPeso);
    if(!Number.isFinite(massimo)||massimo<1||!(peso>0))throw Error('Nessun pezzo entra nella portata dell’imballo. Verifica tara, peso e portata.');
    var per=L.num(i.perCollo==null||i.perCollo===''?massimo:i.perCollo,'Pezzi per collo',1);
    if(!Number.isInteger(per)||per>massimo||per<1)throw Error('Pezzi per collo: numero intero da 1 a '+massimo+' (regola e portata dell’imballo).');
    var resto=r2(c.qta-st.imballato),alt=rg&&rg.alt?rg.alt:im.alt+100;
    if(resto<=0||!Number.isInteger(resto)||alt<im.alt||st.colli.some(function(x){return x.materiale!==c.materiale||!ssccValido(x.sscc)||!Number.isInteger(x.qta);}))
      throw Error('Colli esistenti non coerenti con la consegna: annulla l’imballo prima di ricrearlo.');
    var out=[],seq=Number(S().numeri.sscc||0),usati=new Set(sp.colli.concat(sp.colliAnnullati||[]).map(function(x){return x.sscc;}));
    while(resto>0){
      var q=Math.min(per,resto),cod=sscc(++seq);
      if(usati.has(cod))throw Error('Progressivo SSCC già utilizzato: verifica la numerazione prima di creare colli.');
      usati.add(cod);
      var x={sscc:cod,consegna:c.numero,materiale:c.materiale,qta:q,imballo:k,tara:im.tara,lung:im.lung,larg:im.larg,alt:alt,pedana:im.alt,impilabile:im.impilabile,sopra:im.sopra,pesoNetto:r2(q*peso),data:data,caricato:false};
      x.pesoLordo=r2(x.pesoNetto+x.tara);
      if(x.pesoLordo>im.portata+1e-6)throw Error('Peso lordo del collo superiore alla portata.');
      out.push(x);resto-=q;
    }
    out.forEach(function(x){n.numero('sscc');sp.colli.push(x);});n.salva();
    return '<p class="lab-nota">Consegna '+c.numero+' imballata in <b>'+out.length+' colli</b>: '+out.map(function(x){return 'SSCC '+x.sscc+' · '+x.qta+' pz · '+L.n0(x.pesoLordo)+' kg';}).join(' — ')+'. Stampa le etichette: prefisso aziendale simulato.</p>';
  }
  function annullaImballo(i){
    var n=N(),sp=SP(),c=cons(i.consegna),data=n.data(i.data),motivo=String(i.motivo||'').trim(),cs=colliDi(c.numero);
    if(c.pgi!==false||!cs.length||!motivo)throw Error('Scegli una consegna da reimballare non spedita e indica il motivo.');
    var t=sp.trasporti.find(function(t){return t.consegne.indexOf(c.numero)>=0;});
    if(cs.some(function(x){return x.caricato||x.data>data||(sp.movimentiColli||[]).some(function(y){return y.sscc===x.sscc&&y.data>data;});})||(t&&colliDelTrasporto(t).some(function(x){return x.caricato;})))
      throw Error('Date o carico non coerenti: scarica prima tutti i colli del trasporto.');
    sp.colliAnnullati=(sp.colliAnnullati||[]).concat(cs.map(function(x){return Object.assign({},x,{annullato:data,motivo:motivo});}));
    sp.colli=sp.colli.filter(function(x){return x.consegna!==c.numero;});n.salva();
    return '<p class="lab-nota">'+cs.length+' colli annullati. Gli SSCC non saranno riutilizzati. La merce resta in GI-ZONE: crea i nuovi colli e ristampa le etichette.</p>';
  }
  function creaTrasporto(i,opzioni) {
    var n=N(),data=n.data(i.data),v=i.vettore||'V10';
    if(!VETTORI[v])throw Error('Vettore sconosciuto.');
    var lista=(Array.isArray(i.consegne)?i.consegne:String(i.consegne||'').split(/[\s,;]+/)).map(function(k){return String(k).trim();}).filter(Boolean);
    if(!lista.length)throw Error('Indica almeno una consegna.');
    if(new Set(lista).size!==lista.length)throw Error('La stessa consegna è presente due volte: inseriscila una sola volta.');
    lista.forEach(function(k){
      var c=cons(k);
      if(c.tipo&&c.tipo!=='LF'||c.pgi!==false)throw Error('La consegna '+k+' non è una consegna in uscita aperta.');
      if(data<c.data)throw Error('Data trasporto anteriore alla consegna '+k+'.');
      if(SP().trasporti.some(function(t){return t.consegne.indexOf(c.numero)>=0;}))throw Error('La consegna '+k+' è già in un trasporto.');
    });
    if(i.veicolo&&!veicoli()[i.veicolo])throw Error('Veicolo sconosciuto.');
    var t={numero:String(n.numero('trasporto')),data:data,vettore:v,veicolo:i.veicolo||'',targa:String(i.targa||'').trim().toUpperCase(),autista:String(i.autista||'').trim(),porto:i.porto||'franco',porta:'GI-ZONE',consegne:lista,stato:'pianificato',partenza:null};
    SP().trasporti.push(t);if(!opzioni||!opzioni.differisciSalvataggio)n.salva();
    return '<p class="lab-nota">Trasporto <b>'+t.numero+'</b> creato con '+VETTORI[v]+': consegne '+t.consegne.join(', ')+'. Completa prelievo e imballo, poi carica gli SSCC.</p>';
  }
  function cercaCollo(i){
    var raw=String(i.sscc||'').trim();
    if(S().consegne.some(function(c){return String(c.numero)===raw;}))throw Error('Hai scritto il numero della consegna '+raw+', non un SSCC. Il singolo pallet ha un codice di 18 cifre generato durante l’imballaggio. In Carico (da scrivania) apri «Mostra i codici SSCC dei colli del trasporto» e usa il codice del collo non ancora caricato.');
    var cod=leggiSSCC(i.sscc),sp=SP(),candidati=sp.colli.filter(function(k){
      if(cod.length===18)return k.sscc===cod;
      return k.sscc.slice(-6)===cod&&sp.trasporti.some(function(t){return !t.partenza&&(!i.trasporto||String(t.numero)===String(i.trasporto))&&t.consegne.indexOf(k.consegna)>=0;});
    });
    if(candidati.length>1)throw Error('SSCC ambiguo: usa il codice completo e verifica la numerazione.');
    if(!candidati.length)throw Error('SSCC sconosciuto o annullato: leggi l’etichetta oppure la tabella degli SSCC in Imballo e etichette SSCC. Usa tutte le 18 cifre, non il numero di consegna.');
    if(!ssccValido(candidati[0].sscc))throw Error('SSCC archiviato con cifra di controllo non valida.');
    return candidati[0];
  }
  // Dock scheduling didattico W100: 3 baie di uscita, turno 06–22, finestre [inizio,fine).
  // Non rappresentano nuove ubicazioni contabili: la merce resta in GI-ZONE fino alla 601.
  var BAIE={'B01':{nome:'Baia 1 · mezzi fino a motrice',mezzi:['FURGONE','MOTRICE']},
    'B02':{nome:'Baia 2 · tutti i mezzi',mezzi:['FURGONE','MOTRICE','BILICO']},
    'B03':{nome:'Baia 3 · tutti i mezzi',mezzi:['FURGONE','MOTRICE','BILICO']}};
  var TURNO=['06:00','22:00'];
  function minuti(ora){
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(ora||'')))throw Error('Indica un orario valido HH:MM (es. 08:30).');
    return +ora.slice(0,2)*60 + +ora.slice(3);
  }
  function stamp(data,ora){
    L.dataOk(data);var d=new Date(data+'T00:00:00Z');
    if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==data)throw Error('Data di calendario non valida.');
    minuti(ora);return data+'T'+ora;
  }
  function distanzaMin(a,b){return Math.round((Date.parse(b+'Z')-Date.parse(a+'Z'))/60000);}
  function attualeBaia(t){return !!(t.baia&&t.baia.arrivo&&!t.baia.uscita);}
  function prenAttiva(t){return !!(t.baia&&!t.baia.annullata&&!t.baia.rinuncia);}
  function archivioBaie(){return SP().storicoBaie||[];}
  function tutteBaie(){
    return SP().trasporti.concat(SP().trasportiAnnullati||[]).filter(function(t){return t.baia;}).map(function(t){return Object.assign({trasporto:t.numero,targa:t.targa},t.baia);}).concat(archivioBaie());
  }
  function compatibile(baia,veicolo){return !!(BAIE[baia]&&BAIE[baia].mezzi.indexOf(veicolo)>=0);}
  function conflittoFinestra(t,baia,data,da,a){
    return SP().trasporti.find(function(x){var b=x.baia;return x!==t&&prenAttiva(x)&&b.data===data&&da<b.fine&&b.inizio<a&&(b.codice===baia||(t.targa&&x.targa===t.targa));});
  }
  function prenotaBaia(i,opzioni){
    var n=N(),t=tr(i.trasporto),data=n.data(i.data),baia=String(i.baia),da=String(i.inizio||''),a=String(i.fine||'');
    stamp(data,da);stamp(data,a);
    if(!BAIE[baia])throw Error('Baia inesistente.');
    if(t.partenza||attualeBaia(t)||colliDelTrasporto(t).some(function(x){return x.caricato;}))throw Error('Prenotazione modificabile solo prima dell’arrivo e del carico.');
    if(!t.targa)throw Error('Inserisci la targa nel trasporto prima di prenotare la baia.');
    if(!t.veicolo||!compatibile(baia,t.veicolo))throw Error('Scegli un veicolo compatibile con la baia nel trasporto o nel piano di carico.');
    if(data<t.data||da<TURNO[0]||a>TURNO[1]||minuti(a)-minuti(da)<15)throw Error('Finestra non valida: almeno 15 minuti nel turno 06:00–22:00, dalla data del trasporto.');
    if(t.baia&&t.baia.uscita&&stamp(data,da)<t.baia.uscita)throw Error('Nuovo appuntamento anteriore all’ultima uscita dalla baia.');
    if(WM()&&WM().verificaFinestraUscita)WM().verificaFinestraUscita(t,data,da,a);
    var conflitto=conflittoFinestra(t,baia,data,da,a);
    if(conflitto)throw Error('Finestra sovrapposta alla prenotazione del trasporto '+conflitto.numero+' (baia o targa). Nessuna modifica.');
    if(t.baia){(SP().storicoBaie=archivioBaie()).push(Object.assign({trasporto:t.numero,targa:t.targa},t.baia,{sostituita:true}));}
    t.baia={codice:baia,data:data,inizio:da,fine:a,arrivo:null,uscita:null,ultimoMovimento:null,annullata:false,rinuncia:false};
    if(!opzioni||!opzioni.differisciSalvataggio)n.salva();return '<p>Baia '+baia+' prenotata per '+t.numero+' · '+L.fd(data)+' '+da+'–'+a+'. Registra l’arrivo prima del carico.</p>';
  }
  function orario(n){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
  // Suggerimento deterministico, senza effettuare la prenotazione.
  // Durata didattica: 10 min di preparazione + 3 min/collo, arrotondati a 15 min.
  function suggerisciBaie(i){
    var t=tr(i.trasporto),data=i.data,da=String(i.dalle||TURNO[0]);stamp(data,da);
    if(data<t.data||t.partenza||attualeBaia(t)||!t.veicolo||!t.targa||colliDelTrasporto(t).some(function(x){return x.caricato;}))throw Error('Serve un trasporto non ancora in carico, con targa e veicolo, e una data valida.');
    var cs=colliDelTrasporto(t),pronto=t.consegne.every(function(k){return statoConsegna(k).imballo==='C';}),dur;
    if(i.durata!=null&&String(i.durata).trim()!=='')dur=L.num(i.durata,'Durata in minuti',15);
    else {if(!pronto||!cs.length)throw Error('Colli non definitivi: indica manualmente la durata prevista.');dur=Math.ceil((10+3*cs.length)/15)*15;}
    if(!Number.isInteger(dur)||dur>960)throw Error('Durata: intero da 15 a 960 minuti.');
    var risultati=[];
    Object.keys(BAIE).filter(function(k){return compatibile(k,t.veicolo);}).forEach(function(k){
      if(SP().trasporti.some(function(x){return x!==t&&attualeBaia(x)&&(x.baia.codice===k||x.targa===t.targa)&&x.baia.arrivo.slice(0,10)<=data;}))return;
      for(var j=Math.ceil(Math.max(minuti(da),minuti(TURNO[0]))/15)*15;j+dur<=minuti(TURNO[1]);j+=15){
        var a=orario(j),b=orario(j+dur);
        if(t.baia&&t.baia.uscita&&stamp(data,a)<t.baia.uscita)continue;
        if(!conflittoFinestra(t,k,data,a,b)){risultati.push({baia:k,data:data,inizio:a,fine:b,durata:dur,stimata:i.durata==null||String(i.durata).trim()===''});break;}
      }
    });
    return risultati.sort(function(a,b){return a.inizio.localeCompare(b.inizio)||a.baia.localeCompare(b.baia);});
  }
  function riordinaFermate(i){
    var t=tr(i.trasporto),seq=String(i.fermate||'').trim().split(/[ ,;]+/).filter(Boolean);
    if(t.tms)throw Error('Modifica l’ordine delle fermate dal TMS prima del carico.');
    if(t.partenza||colliDelTrasporto(t).some(function(x){return x.caricato;}))throw Error('L’ordine delle fermate si modifica solo prima del carico.');
    if(seq.length!==t.consegne.length||new Set(seq).size!==seq.length||seq.some(function(k){return t.consegne.indexOf(k)<0;}))throw Error('Indica tutte le consegne del camion una sola volta, nell’ordine di consegna.');
    if(t.consolidamento){var clienti=seq.map(k=>cons(k).cliente),visti=new Set();for(var j=0;j<clienti.length;j++){if(j&&clienti[j]===clienti[j-1])continue;if(visti.has(clienti[j]))throw Error('Raggruppa consecutivamente le consegne dello stesso destinatario.');visti.add(clienti[j]);}}
    t.consegne=seq;N().salva();return '<p>Sequenza fermate salvata. Ricalcola il piano di carico (ultimo destinatario vicino alla cabina).</p>';
  }
  function annullaBaia(i){
    var t=tr(i.trasporto),b=t.baia,motivo=String(i.motivo||'').trim();
    if(WM()&&WM().visitaTrasporto&&WM().visitaTrasporto(t))throw Error('Annulla prima la visita Yard prenotata.');
    if(!prenAttiva(t)||b.arrivo||t.partenza||!motivo)throw Error('Annullabile solo una prenotazione non ancora utilizzata, con motivo.');
    b.annullata=true;b.motivo=motivo;N().salva();
    return '<p>Prenotazione annullata. Per caricare il trasporto occorre una nuova prenotazione.</p>';
  }
  function arrivoBaia(i){
    var n=N(),t=tr(i.trasporto),b=t.baia,data=n.data(i.data),ora=String(i.ora||''),ts=stamp(data,ora);
    if(!prenAttiva(t)||t.partenza||b.arrivo)throw Error('Occorre una prenotazione attiva e non ancora utilizzata.');
    if(data!==b.data||ora<TURNO[0]||ora>=TURNO[1])throw Error('Arrivo ammesso nella giornata prenotata, nel turno 06:00–22:00. Riprogramma se necessario.');
    if(ora<b.inizio)throw Error('Arrivo anticipato: attendi l’inizio della finestra prenotata.');
    if(!compatibile(b.codice,t.veicolo))throw Error('Veicolo non compatibile con la baia.');
    var occupata=SP().trasporti.find(function(x){return x!==t&&attualeBaia(x)&&(x.baia.codice===b.codice||x.targa===t.targa);});
    if(occupata)throw Error('Baia o camion ancora occupato dal trasporto '+occupata.numero+'. Attendi il rilascio.');
    // Impedisce anche di retrodatare un arrivo dentro una permanenza già conclusa.
    var precedente=tutteBaie().find(function(x){return x.arrivo&&x.uscita&&x.uscita>ts&&(x.codice===b.codice||x.targa===t.targa);});
    if(precedente)throw Error('Arrivo retrodatato rispetto a una permanenza già registrata.');
    // Controllo puntuale separato per evitare arrotondamenti ai cambi d’ora.
    var altro=SP().trasporti.find(function(x){var z=x.baia;return x!==t&&prenAttiva(x)&&!x.partenza&&z.data===data&&z.inizio<=ora&&ora<z.fine&&(z.codice===b.codice||x.targa===t.targa);});
    if(altro)throw Error('Orario ora riservato al trasporto '+altro.numero+'. Riprogramma.');
    if(WM()&&WM().verificaAttraccoOut)WM().verificaAttraccoOut(t,ts);
    b.arrivo=ts;b.ultimoMovimento=ts;if(WM()&&WM().attraccoOut)WM().attraccoOut(t,ts);n.salva();
    return '<p>Camion in baia '+b.codice+' dalle '+ora+(ora>b.inizio?' (ritardo '+(minuti(ora)-minuti(b.inizio))+' min)':'')+'.</p>';
  }
  function eventoBaia(t,data,ora){
    if(!t.baia)return null; // flusso storico: le esercitazioni senza agenda restano utilizzabili
    if(!attualeBaia(t)||!prenAttiva(t))throw Error('Prima prenota la baia e registra l’arrivo del camion.');
    var b=t.baia,ts=stamp(data,String(ora||''));
    if(ts<b.arrivo||ts<(b.ultimoMovimento||b.arrivo))throw Error('Orario anteriore all’ultimo evento della baia.');
    return ts;
  }
  function liberaBaia(i){
    var n=N(),t=tr(i.trasporto),data=n.data(i.data),motivo=String(i.motivo||'').trim();
    if(!attualeBaia(t)||!motivo||t.partenza||colliDelTrasporto(t).some(function(x){return x.caricato;}))throw Error('Scarica tutti i colli e indica il motivo prima di liberare la baia senza partenza.');
    var ts=eventoBaia(t,data,i.ora);t.baia.uscita=ts;t.baia.rinuncia=true;t.baia.motivo=motivo;if(WM()&&WM().rilascioOut)WM().rilascioOut(t,ts,motivo);n.salva();
    return '<p>Baia liberata senza uscita merci. Riprogramma il camion.</p>';
  }
  function statoConsegna(k){return stato(cons(k));}
  function agendaBaie(data,ora){
    L.dataOk(data);var al=stamp(data,ora||TURNO[1]),turnoDa=stamp(data,TURNO[0]),turnoA=stamp(data,TURNO[1]),durata=minuti(TURNO[1])-minuti(TURNO[0]);
    var tutti=tutteBaie(),ag=[];
    Object.keys(BAIE).forEach(function(k){
      var righe=tutti.filter(function(b){return b.codice===k&&((b.data===data&&!b.sostituita&&!b.annullata&&!b.rinuncia)||(b.arrivo&&b.arrivo<turnoA&&(!b.uscita||b.uscita>turnoDa)));});
      var pian=righe.filter(function(b){return b.data===data&&!b.sostituita&&!b.annullata&&!b.rinuncia;}),minP=pian.reduce(function(s,b){return s+minuti(b.fine)-minuti(b.inizio);},0);
      var minA=0,inUso=[];
      righe.forEach(function(b){
        if(!b.arrivo||b.arrivo>al)return;
        if(!b.uscita||b.uscita>al)inUso.push(b.trasporto);
        var da=b.arrivo>turnoDa?b.arrivo:turnoDa,fine=b.uscita&&b.uscita<al?b.uscita:al;if(fine>turnoA)fine=turnoA;
        if(fine>da)minA+=distanzaMin(da,fine);
      });
      var slot=pian.slice().sort(function(a,b){return a.inizio.localeCompare(b.inizio);}).map(function(b){
        var stato=b.arrivo&&b.arrivo<=al?(b.uscita&&b.uscita<=al?'conclusa':'in baia'):(al>stamp(data,b.fine)?'mancato arrivo':al>stamp(data,b.inizio)?'in ritardo':'prenotata');
        var t=SP().trasporti.find(function(x){return x.numero===b.trasporto;}),pronto=t&&t.consegne.every(function(k){var st=statoConsegna(k);return st.prelievo==='C'&&st.imballo==='C';});
        return Object.assign({},b,{stato:stato,pronto:!!pronto,ritardo:b.arrivo&&b.arrivo<=al?Math.max(0,distanzaMin(stamp(data,b.inizio),b.arrivo)):null,permanenza:b.arrivo&&b.arrivo<=al?distanzaMin(b.arrivo,b.uscita&&b.uscita<al?b.uscita:al):null,sforamento:b.arrivo&&b.arrivo<=al?Math.max(0,distanzaMin(stamp(data,b.fine),b.uscita&&b.uscita<al?b.uscita:al)):null});
      });
      ag.push({baia:k,nome:BAIE[k].nome,minPrenotati:minP,minOccupati:minA,minDisponibili:durata,saturazione:r2(100*minP/durata),utilizzo:r2(100*minA/durata),inUso:inUso,slot:slot,extra:righe.filter(function(b){return pian.indexOf(b)<0&&b.arrivo&&b.arrivo<=al;})});
    });
    var slot=ag.flatMap(function(b){return b.slot;}),concluse=slot.filter(function(x){return x.stato==='conclusa';});
    return {data:data,ora:ora||TURNO[1],turno:TURNO.slice(),baie:ag,kpi:{prenotazioni:slot.length,
      attese:slot.filter(function(x){return x.stato==='in ritardo'||x.stato==='mancato arrivo';}).length,
      arriviTardi:slot.filter(function(x){return x.ritardo>0;}).length,
      sforamenti:slot.filter(function(x){return x.sforamento>0;}).length,concluse:concluse.length,
      permanenzaMedia:concluse.length?r2(concluse.reduce(function(s,x){return s+x.permanenza;},0)/concluse.length):null}};
  }
  // Confronto di mezzi con il medesimo algoritmo di carico: non modifica il trasporto.
  function confrontoVeicoli(i){
    var t=tr(i.trasporto);
    return Object.keys(veicoli()).map(function(k){
      var p=calcolaPiano({trasporto:t.numero,veicolo:k,criterio:i.criterio}),okBaia=!prenAttiva(t)||compatibile(t.baia.codice,k);
      return {veicolo:k,nome:p.v.nome,compatibile:okBaia,adatto:okBaia&&!p.scarti.length,scartati:p.kpi.scartati,peso:p.kpi.peso,area:p.kpi.saturazioneArea,portata:p.kpi.saturazionePeso,volume:p.v.lung*p.v.larg*p.v.alt};
    }).sort(function(a,b){return Number(b.adatto)-Number(a.adatto)||a.scartati-b.scartati||a.volume-b.volume;});
  }
  function verificaVeicolo(t){
    var sp=statoPiano(t);
    if(sp.codice==='vecchio')throw Error(sp.testo+'. Scarica eventuali colli già caricati e ricalcola il piano.');
    if(t.veicolo){
      var p=sp.codice==='ok'?t.piano:calcolaPiano({trasporto:t.numero,veicolo:t.veicolo});
      if(p.scarti.length)throw Error('Carico incompatibile con il veicolo: '+p.scarti.length+' gruppi di colli restano a terra. Scegli un mezzo adeguato o dividi il trasporto prima di caricare.');
    }
    return sp;
  }
  function aggiornaCarico(t){
    var cs=colliDelTrasporto(t);
    t.stato=t.consegne.every(function(k){return stato(cons(k)).carico==='C';})?'caricato':cs.some(function(x){return x.caricato;})?'in carico':'pianificato';
  }
  function carica(i,opzioni) {
    opzioni=opzioni||{};var n=N(),x=cercaCollo(i);
    var t=i.trasporto?tr(i.trasporto):SP().trasporti.find(function(k){return k.consegne.indexOf(x.consegna)>=0;});
    if(!t)throw Error('Collo non assegnato a nessun trasporto.');
    if(t.consegne.indexOf(x.consegna)<0)throw Error('Collo sbagliato: la consegna non viaggia sul trasporto '+t.numero+'.');
    if(t.partenza)throw Error('Il camion è già partito.');
    tmsVerificaFirma(t);tmsVerificaTargaDisponibile(t);
    if(x.caricato)throw Error('Collo '+x.sscc+' già caricato.');
    var data=n.data(i.data||t.data);
    if(data<t.data||data<x.data||(SP().movimentiColli||[]).some(function(y){return y.sscc===x.sscc&&y.data>data;})||colliDelTrasporto(t).some(function(y){return y.caricato&&y.caricato>data;}))throw Error('Data carico precedente a trasporto, imballo o letture già registrate.');
    t.consegne.forEach(function(k){
      var c=cons(k),st=stato(c);
      if(c.pgi!==false||st.prelievo!=='C'||st.imballo!=='C')throw Error('Consegna '+k+': completa prelievo e imballo di tutte le consegne del camion.');
      if(c.wm)WM().pianoUscitaSpedizione(c,c.qta,data);
    });
    var ts=eventoBaia(t,data,i.ora),sp=verificaVeicolo(t);
    if(ts)t.baia.ultimoMovimento=ts;
    x.caricato=data;x.trasporto=t.numero;aggiornaCarico(t);
    var hist=SP().movimentiColli=SP().movimentiColli||[];hist.push({sscc:x.sscc,tipo:'CARICO',trasporto:t.numero,data:data,ora:ts?i.ora:''});
    if(!opzioni.differisciSalvataggio)n.salva();
    var mancano=colliDelTrasporto(t).filter(function(y){return !y.caricato;}).length;
    var pos=sp.codice==='ok'&&t.piano.posti.find(function(p){return p.colli.indexOf(x.sscc)>=0;});
    return '<p class="lab-nota">✓ Collo '+x.sscc+' caricato sul trasporto '+t.numero+(pos?' nel <b>posto '+pos.n+'</b>':'')+'. '+(mancano?'Mancano '+mancano+' colli.':'<b>Carico completo</b>: si può registrare la partenza.')+'</p>';
  }
  function scaricaCollo(i){
    var n=N(),x=cercaCollo(i),t=x.trasporto&&tr(x.trasporto),data=n.data(i.data),motivo=String(i.motivo||'').trim();
    if(!t||!x.caricato||t.partenza||!motivo)throw Error('Scegli un collo caricato su un camion non partito e indica il motivo.');
    if(data<x.caricato||(SP().movimentiColli||[]).some(function(y){return y.sscc===x.sscc&&y.data>data;}))throw Error('Scarico anteriore al carico o all’ultimo movimento del collo.');
    var ts=eventoBaia(t,data,i.ora);if(ts)t.baia.ultimoMovimento=ts;
    (SP().movimentiColli=SP().movimentiColli||[]).push({sscc:x.sscc,tipo:'SCARICO',trasporto:t.numero,data:data,ora:ts?i.ora:'',motivo:motivo});
    x.caricato=false;x.trasporto='';aggiornaCarico(t);n.salva();
    return '<p class="lab-nota">Collo '+x.sscc+' riportato in banchina. Nessuna uscita merci né scrittura.</p>';
  }
  function annullaTrasporto(i){
    var n=N(),sp=SP(),t=tr(i.trasporto),data=n.data(i.data),motivo=String(i.motivo||'').trim();
    if(WM()&&WM().visitaTrasporto&&WM().visitaTrasporto(t))throw Error('Prima chiudi o annulla la visita Yard.');
    if(t.partenza||attualeBaia(t)||!motivo||data<t.data||colliDelTrasporto(t).some(function(x){return x.caricato;})||t.consegne.some(function(k){return cons(k).pgi!==false;}))
      throw Error('Trasporto non annullabile: deve essere non partito, con tutti i colli scaricati e motivo/data validi.');
    if(t.baia&&prenAttiva(t)){t.baia.annullata=true;t.baia.motivo=motivo;}
    (sp.trasportiAnnullati=sp.trasportiAnnullati||[]).push(Object.assign({},t,{annullato:data,motivo:motivo}));
    sp.trasporti=sp.trasporti.filter(function(x){return x!==t;});n.salva();
    return '<p class="lab-nota">Trasporto '+t.numero+' annullato. Consegne nuovamente disponibili per un altro camion; colli e SSCC restano validi.</p>';
  }
  // Tutte le consegne del camion vengono contabilizzate in un unico salvataggio.
  function parti(i) {
    var n=N(),s=S(),t=tr(i.trasporto),data=n.data(i.data);
    if(t.partenza)throw Error('Trasporto già partito il '+L.fd(t.partenza)+'.');
    if(data<t.data||!t.consegne.length||new Set(t.consegne).size!==t.consegne.length)throw Error('Data o elenco consegne del trasporto non valido.');
    t.consegne.forEach(function(k){
      var c=cons(k),st=stato(c);
      if(c.pgi!==false)throw Error('Consegna '+k+': 601 già registrato. Verifica il trasporto.');
      if(st.prelievo!=='C')throw Error('Consegna '+k+': prelievo non completato.');
      if(st.imballo!=='C')throw Error('Consegna '+k+': merce non imballata.');
      if(st.carico!=='C')throw Error('Consegna '+k+': non tutti i colli sono caricati sul camion corretto.');
      if(st.colli.some(function(x){return x.caricato>data||x.data>data;}))throw Error('Partenza anteriore all’imballo o al carico della consegna '+k+'.');
      if(c.wm)WM().pianoUscitaSpedizione(c,c.qta,data);
    });
    var ts=eventoBaia(t,data,i.ora);verificaVeicolo(t);var tsTms=tmsVerificaPartenza(t,data,i.ora,ts);
    var prima=JSON.parse(JSON.stringify(s)),regs=[];
    try{
      t.consegne.forEach(function(k){regs.push(window.SD4.uscitaMerci({consegna:k,data:data},{trasporto:t.numero,differisciSalvataggio:true}));});
      t.consegne.forEach(function(k){var c=cons(k);c.ddt=String(n.numero('ddt'));c.trasporto=t.numero;});
      if(ts){t.baia.uscita=ts;t.baia.ultimoMovimento=ts;if(WM()&&WM().rilascioOut)WM().rilascioOut(t,ts);}
      t.partenza=data;t.stato='partito';if(tsTms)tmsPartenza(t,tsTms);n.salva();
    }catch(err){
      Object.keys(s).forEach(function(k){delete s[k];});Object.assign(s,prima);throw err;
    }
    return regs;
  }
  function ddt(numeroConsegna) {
    var c = cons(numeroConsegna), o = S().ordini.find(function (x) { return x.numero === c.ordine; }), cli = N().cliente(c.cliente), st = stato(c);
    var t = SP().trasporti.find(function (x) { return x.consegne.indexOf(c.numero) >= 0; });
    return {numero: c.ddt, anno: (c.pgi || c.data || '').slice(0, 4), data: c.pgi || '', consegna: c.numero, ordine: c.ordine, rifCliente: o ? o.rif : '', cliente: c.cliente, destinatario: cli,
      materiale: c.materiale, descrizione: N().materiale(c.materiale).nome, qta: c.qta, colli: st.colli, pesoLordo: r2(st.colli.reduce(function (s, x) { return s + x.pesoLordo; }, 0)),
      pesoNetto: r2(st.colli.reduce(function (s, x) { return s + x.pesoNetto; }, 0)), trasporto: t, vettore: t ? VETTORI[t.vettore] : '', porto: t ? t.porto : '', veicolo: t && t.veicolo ? veicoli()[t.veicolo].nome : ''};
  }
  // ── piano di carico del camion (VT01N → pianificazione del carico) ──
  // Stesso metodo del MasterLogistic WMS, adattato: 1) i colli impilabili con la stessa base si mettono uno sopra l'altro se ci stanno
  // in altezza e il collo sotto regge il peso; 2) le pile si dispongono a file dalla CABINA verso le PORTE (best fit decreasing per area,
  // due orientamenti); 3) miglioramento locale: un collo scartato prende il posto di uno già piazzato solo se quello trova un altro posto;
  // 4) controllo della portata. Criterio «fermate»: chi scende per ultimo si carica per primo, vicino alla cabina (LIFO).
  function colliDelTrasporto(t) { return t.consegne.reduce(function (a, k) { return a.concat(colliDi(k)); }, []); }
  function misure(x) {
    var im = imballi()[x.imballo] || IMBALLI.EUR, rg = regola(x.materiale, x.imballo);
    return {lung:x.lung||im.lung,larg:x.larg||im.larg,alt:x.alt||(rg&&rg.alt)||im.alt+100,peso:x.pesoLordo,pedana:x.pedana==null?im.alt:x.pedana,impilabile:x.impilabile==null?im.impilabile!==false&&String(im.impilabile)!=='no':x.impilabile,sopra:x.sopra==null?(+im.sopra||0):+x.sopra};
  }
  function impila(colli, altezza) {
    var pile = [], liberi = colli.slice().sort(function (a, b) { return b.peso - a.peso; });
    while (liberi.length) {
      var base = liberi.shift(), pila = {colli: [base], lung: base.lung, larg: base.larg, alt: base.alt, peso: base.peso, fermata: base.fermata};
      if (base.impilabile) {
        var j = liberi.findIndex(function (y) { return y.fermata === base.fermata && y.lung === base.lung && y.larg === base.larg && y.impilabile && pila.alt + y.alt <= altezza + 1e-6 && y.peso <= base.sopra + 1e-6; });
        if (j >= 0) { var su = liberi.splice(j, 1)[0]; pila.colli.push(su); pila.alt += su.alt; pila.peso += su.peso; }
      }
      pile.push(pila);
    }
    return pile;
  }
  function orient(u) { var o = [[u.lung, u.larg, false]]; if (Math.abs(u.lung - u.larg) > 1e-6) o.push([u.larg, u.lung, true]); return o; }
  // file (shelf) dalla cabina verso le porte: ogni fila ha una profondità lungo il camion e si riempie da sinistra a destra
  function prova(u, file, v, avanti) {
    for (var f = 0; f < file.length; f++) {
      var fila = file[f];
      if (u.fermata !== undefined && fila.fermata !== u.fermata) continue;
      var op = orient(u);
      for (var k = 0; k < op.length; k++) if (op[k][0] <= fila.prof + 1e-6 && fila.x + op[k][1] <= v.larg + 1e-6) {
        var p = {u: u, y: fila.y, x: fila.x, lung: op[k][0], larg: op[k][1], ruotato: op[k][2]}; fila.x += op[k][1]; return {p: p, avanti: avanti};
      }
    }
    var op2 = orient(u);
    for (var h = 0; h < op2.length; h++) if (avanti + op2[h][0] <= v.lung + 1e-6 && op2[h][1] <= v.larg + 1e-6) {
      file.push({y: avanti, prof: op2[h][0], x: op2[h][1], fermata: u.fermata});
      return {p: {u: u, y: avanti, x: 0, lung: op2[h][0], larg: op2[h][1], ruotato: op2[h][2]}, avanti: avanti + op2[h][0]};
    }
    return {p: null, avanti: avanti};
  }
  function calcolaPiano(i) {
    var t = tr(i.trasporto), v = veicoli()[i.veicolo || t.veicolo]; if (!v) throw Error('Scegli il veicolo.');
    var criterio = i.criterio === 'saturazione' ? 'saturazione' : 'fermate';
    var colli = colliDelTrasporto(t); if (!colli.length) throw Error('Il trasporto ' + t.numero + ' non ha ancora colli: prima imballa le consegne.');
    return calcolaPianoColli(t,v,colli,criterio,i.veicolo||t.veicolo);
  }
  function calcolaPianoColli(t,v,colli,criterio,veicolo){
    var scarti = [], unita = [];
    // Per un consolidato le consegne dello stesso cliente condividono la fermata.
    var clienti=t.consolidamento?Array.from(new Set(t.consegne.map(k=>cons(k).cliente))):null;
    function fermata(x){return clienti?clienti.indexOf(cons(x.consegna).cliente):t.consegne.indexOf(x.consegna);}
    colli.forEach(function (x) {
      var m = misure(x), u = {sscc: x.sscc, consegna: x.consegna, materiale: x.materiale, lung: m.lung, larg: m.larg, alt: m.alt, peso: m.peso, impilabile: m.impilabile, sopra: m.sopra, pedana: m.pedana,
        fermata: criterio === 'fermate' ? fermata(x) : 0};
      if (m.alt > v.alt + 1e-6) scarti.push({colli: [x.sscc], motivo: 'troppo alto: ' + m.alt + ' cm, il camion ne ha ' + v.alt, pezzi: [u]}); else unita.push(u);
    });
    var pile = impila(unita, v.alt);
    pile.sort(function (a, b) { return criterio === 'fermate' && a.fermata !== b.fermata ? b.fermata - a.fermata : b.lung * b.larg - a.lung * a.larg || b.peso - a.peso; });
    var file = [], avanti = 0, posti = [];
    pile.forEach(function (pl) {
      var u = {lung: pl.lung, larg: pl.larg, fermata: criterio === 'fermate' ? pl.fermata : undefined, pila: pl}, r = prova(u, file, v, avanti);
      if (r.p) { avanti = r.avanti; posti.push(r.p); } else scarti.push({colli: pl.colli.map(function (c) { return c.sscc; }), motivo: 'non c’è più spazio sul pianale', pila: pl, pezzi: pl.colli});
    });
    // miglioramento locale: uno scartato entra al posto di uno piazzato solo se quest'ultimo trova un altro posto
    var scambi = 0;
    scarti.filter(function (s0) { return s0.pila; }).forEach(function (s0) {
      for (var k = 0; k < posti.length; k++) {
        var p = posti[k], d = s0.pila, ok = orient({lung: d.lung, larg: d.larg}).some(function (o) { return o[0] <= p.lung + 1e-6 && o[1] <= p.larg + 1e-6; });
        if (!ok || (p.u.fermata !== undefined && p.u.fermata !== d.fermata)) continue;
        var r = prova({lung: p.u.pila.lung, larg: p.u.pila.larg, fermata: p.u.fermata, pila: p.u.pila}, file, v, avanti);
        if (!r.p) continue;
        avanti = r.avanti; posti.push(r.p);
        posti[k] = {u: {lung: d.lung, larg: d.larg, fermata: p.u.fermata, pila: d}, y: p.y, x: p.x, lung: p.lung, larg: p.larg, ruotato: p.ruotato, scambio: true};
        scarti.splice(scarti.indexOf(s0), 1); scambi++; break;
      }
    });
    // portata: se si supera, restano a terra le ultime pile caricate (quelle verso le porte)
    posti.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    var peso = 0, tenuti = [];
    posti.forEach(function (p) { if (peso + p.u.pila.peso <= v.portata + 1e-6) { peso += p.u.pila.peso; tenuti.push(p); } else scarti.push({colli: p.u.pila.colli.map(function (c) { return c.sscc; }), motivo: 'portata superata: il camion porta ' + L.n0(v.portata) + ' kg', pezzi: p.u.pila.colli}); });
    var area = tenuti.reduce(function (a, p) { return a + p.lung * p.larg; }, 0), ncolli = tenuti.reduce(function (a, p) { return a + p.u.pila.colli.length; }, 0);
    return {trasporto: t.numero, veicolo: veicolo, criterio: criterio, v: v,
      posti: tenuti.map(function (p, k) { return {n: k + 1, x: p.x, y: p.y, lung: p.lung, larg: p.larg, ruotato: p.ruotato, alt: p.u.pila.alt, peso: r2(p.u.pila.peso), scambio: !!p.scambio,
        colli: p.u.pila.colli.map(function (c) { return c.sscc; }), strati: p.u.pila.colli.map(function (c) { return {sscc: c.sscc, alt: c.alt, pedana: c.pedana, peso: r2(c.peso), materiale: c.materiale, consegna: c.consegna}; }), consegne: p.u.pila.colli.map(function (c) { return c.consegna; }).filter(function (c0, z, a) { return a.indexOf(c0) === z; }), materiali: p.u.pila.colli.map(function (c) { return c.materiale; })}; }),
      scarti: scarti.map(function (s0) { return {colli: s0.colli, motivo: s0.motivo, pezzi: (s0.pezzi || []).map(function (c) { return {sscc: c.sscc, lung: c.lung, larg: c.larg, alt: c.alt, pedana: c.pedana, consegna: c.consegna, materiale: c.materiale}; })}; }),
      kpi: {colli: colli.length, caricati: ncolli, scartati: colli.length - ncolli, posti: tenuti.length, pile: tenuti.filter(function (p) { return p.u.pila.colli.length > 1; }).length, scambi: scambi,
        saturazioneArea: Math.round(area / (v.lung * v.larg) * 1000) / 10, peso: r2(peso), saturazionePeso: Math.round(peso / v.portata * 1000) / 10, metriUsati: Math.round(avanti) / 100}};
  }
  var firmaColli=function(t){return JSON.stringify({consegne:t.consegne,fermateClienti:t.consolidamento?t.consegne.map(k=>cons(k).cliente):undefined,veicolo:t.veicolo,misureVeicolo:veicoli()[t.veicolo]||null,colli:colliDelTrasporto(t).map(function(x){return {sscc:x.sscc,consegna:x.consegna,misure:misure(x)};}).sort(function(a,b){return a.sscc.localeCompare(b.sscc);})});};
  // il piano salvato vale finché i colli del trasporto sono gli stessi e il veicolo non è cambiato
  function statoPiano(t) {
    if (!t.piano) return {codice: 'manca', testo: 'piano di carico non ancora calcolato'};
    if (t.piano.firma !== firmaColli(t)) return {codice: 'vecchio', testo: 'piano da ricalcolare: colli o caratteristiche del veicolo cambiati (oppure piano di una versione precedente)'};
    if (t.veicolo && t.veicolo !== t.piano.veicolo) return {codice: 'vecchio', testo: 'piano da ricalcolare: il veicolo del trasporto è cambiato'};
    return {codice: 'ok', testo: 'piano valido: ' + t.piano.kpi.caricati + '/' + t.piano.kpi.colli + ' colli su ' + veicoli()[t.piano.veicolo].nome};
  }
  function salvaPiano(i) {
    var t = tr(i.trasporto); if (t.partenza) throw Error('Il trasporto è già partito.');
    if(t.tms&&i.veicolo&&i.veicolo!==t.veicolo)throw Error('Per cambiare mezzo modifica prima il piano TMS.');
    if(t.tms&&(i.criterio||'fermate')!=='fermate')throw Error('Il piano TMS richiede il criterio per fermate.');
    if (colliDelTrasporto(t).some(function (x) { return x.caricato; })) throw Error('Il carico è già cominciato: il piano si decide prima di caricare il primo collo.');
    if(attualeBaia(t)&&i.veicolo&&i.veicolo!==t.veicolo)throw Error('Non puoi cambiare il tipo di camion già in baia.');
    if(prenAttiva(t)&&!compatibile(t.baia.codice,i.veicolo||t.veicolo))throw Error('Il mezzo non è compatibile con la baia prenotata. Riprogramma prima la baia.');
    var p = calcolaPiano(i); t.veicolo = p.veicolo; t.piano = {veicolo: p.veicolo, criterio: p.criterio, posti: p.posti, scarti: p.scarti, kpi: p.kpi, data: t.data, firma: firmaColli(t)}; N().salva();
    return '<p class="lab-nota">Piano di carico salvato sul trasporto ' + t.numero + ' (' + p.v.nome + ', criterio ' + (p.criterio === 'fermate' ? 'per fermate: l’ultimo cliente vicino alla cabina' : 'massima saturazione') + '): <b>' + p.kpi.caricati + ' colli su ' + p.kpi.colli + '</b> in ' + p.kpi.posti + ' posti a terra' + (p.kpi.pile ? ' (' + p.kpi.pile + ' pile da due)' : '') + ', pianale occupato ' + L.n0(p.kpi.saturazioneArea) + '%, peso ' + L.n0(p.kpi.peso) + ' kg (' + L.n0(p.kpi.saturazionePeso) + '% della portata).' +
      (p.scarti.length ? ' <b>⚠ Restano a terra ' + p.kpi.scartati + ' colli</b>: ' + p.scarti.map(function (s0) { return s0.motivo; }).filter(function (m, z, a) { return a.indexOf(m) === z; }).join('; ') + '. Scegli un camion più grande o dividi il trasporto.' : ' Tutti i colli ci stanno.') + ' Nessuna scrittura.</p>';
  }
  function salvaImballo(i) {
    var k = i.imballo; if (!IMBALLI[k]) throw Error('Imballo sconosciuto.');
    var x = {lung: L.num(i.lung, 'Lunghezza', 1), larg: L.num(i.larg, 'Larghezza', 1), alt: L.num(i.alt, 'Altezza dell’imballo', 0), tara: L.num(i.tara, 'Tara', 0), portata: L.num(i.portata, 'Portata', 1),
      impilabile: String(i.impilabile || 'si') !== 'no', sopra: L.num(i.sopra == null || i.sopra === '' ? 0 : i.sopra, 'Peso massimo sopra', 0)};
    if (!SP().imballi) SP().imballi = {}; SP().imballi[k] = x; N().salva();
    return '<p class="lab-nota">Imballo <b>' + imballi()[k].nome + '</b>: ' + x.lung + ' × ' + x.larg + ' × ' + x.alt + ' cm, tara ' + x.tara + ' kg, porta ' + L.n0(x.portata) + ' kg, ' + (x.impilabile ? 'impilabile (regge sopra fino a ' + L.n0(x.sopra) + ' kg)' : 'NON impilabile') + '. Nessuna scrittura.</p>';
  }
  function salvaRegola(i) {
    var mat = String(i.materiale || '').trim(), k = i.imballo; N().materiale(mat); if (!IMBALLI[k]) throw Error('Imballo sconosciuto.');
    var x = {pezzi:L.num(i.pezzi,'Pezzi per collo',1),alt:L.num(i.alt,'Altezza del collo carico',1)};if(!Number.isInteger(x.pezzi))throw Error('Pezzi per collo: deve essere un numero intero.');
    var im = imballi()[k], peso = r2(x.pezzi * (N().materiale(mat).peso || 1) + im.tara);
    if (peso > im.portata + 1e-6) throw Error('Troppo pesante: ' + x.pezzi + ' pezzi di ' + mat + ' + tara = ' + L.n0(peso) + ' kg, ma il ' + im.nome + ' porta ' + L.n0(im.portata) + ' kg.');
    if (x.alt < im.alt) throw Error('Il collo carico non può essere più basso dell’imballo vuoto (' + im.alt + ' cm).');
    if (!SP().regole) SP().regole = {}; SP().regole[mat + '|' + k] = x; N().salva();
    return '<p class="lab-nota">Regola di confezionamento <b>' + mat + ' su ' + im.nome + '</b>: ' + x.pezzi + ' pezzi per collo, alto ' + x.alt + ' cm, peso lordo ' + L.n0(peso) + ' kg. Ora l’imballo propone questi pezzi per collo. Nessuna scrittura.</p>';
  }
  function salvaVeicolo(i) {
    var k = i.veicolo; if (!VEICOLI[k]) throw Error('Veicolo sconosciuto.');
    var x = {lung: L.num(i.lung, 'Lunghezza del pianale', 1), larg: L.num(i.larg, 'Larghezza del pianale', 1), alt: L.num(i.alt, 'Altezza utile', 1), portata: L.num(i.portata, 'Portata utile', 1)};
    if (!SP().veicoli) SP().veicoli = {}; SP().veicoli[k] = x; N().salva();
    return '<p class="lab-nota">Veicolo <b>' + VEICOLI[k].nome + '</b>: pianale ' + x.lung + ' × ' + x.larg + ' cm, altezza utile ' + x.alt + ' cm, portata ' + L.n0(x.portata) + ' kg. Nessuna scrittura.</p>';
  }
  // Pianificazione trasporti didattica: solo colli SSCC realmente pronti e consegne intere.
  // La regione in anagrafica identifica un corridoio ipotetico, non un itinerario stradale.
  var REGIONI_IT=['Abruzzo','Basilicata','Calabria','Campania','Emilia-Romagna','Friuli-Venezia Giulia','Lazio','Liguria','Lombardia','Marche','Molise','Piemonte','Puglia','Sardegna','Sicilia','Toscana','Trentino-Alto Adige','Umbria','Valle d’Aosta','Veneto'];
  var TARIFFE_CONS={FURGONE:{fisso:60,km:0.80},MOTRICE:{fisso:100,km:1.15},BILICO:{fisso:160,km:1.55}};
  function dataConsolidamento(d){
    var base=WM()&&WM().attivo()?WM().oggi():S().avviato;
    if(WM()&&WM().attivo()&&S().wm.attivo>base)base=S().wm.attivo;
    var data=d||base;stamp(data,'06:00');
    if(data<base)throw Error('La pianificazione parte dallo stato corrente, non ricostruisce il passato.');
    return data;
  }
  function prioritaSpedizione(c,data){
    var o=(S().ordini||[]).find(x=>String(x.numero)===String(c.ordine)),due=o&&o.consegnaRichiesta||'',manuale=c.prioritaSpedizione&&c.prioritaSpedizione.urgente?c.prioritaSpedizione:c.prioritaPicking&&c.prioritaPicking.urgente?c.prioritaPicking:null;
    return {scadenza:due,classe:due&&due<data?0:manuale?1:due===data?2:due?3:4,urgente:!!manuale||!!(due&&due<=data),motivo:manuale&&manuale.motivo||''};
  }
  function impostaPrioritaSpedizione(i){
    var c=cons(i.consegna),motivo=String(i.motivo||'').trim();
    if(!c.wm||c.tipo!=='LF'||c.pgi!==false)throw Error('Seleziona una consegna WMS in uscita ancora aperta.');
    if(!['urgente','automatica'].includes(i.priorita))throw Error('Scegli priorità urgente o automatica.');
    if(i.priorita==='urgente'&&!motivo||motivo.length>250)throw Error('Indica un motivo valido (massimo 250 caratteri).');
    if(i.priorita==='urgente')c.prioritaSpedizione={urgente:true,motivo:motivo};else delete c.prioritaSpedizione;
    N().salva();return '<p>Priorità spedizione aggiornata. Nessun movimento o prenotazione modificato.</p>';
  }
  function monitorPrioritaSpedizione(d){
    var data=dataConsolidamento(d),s=S(),sp=s.sped||{},tras=sp.trasporti||[],colli=sp.colli||[];
    return (s.consegne||[]).filter(c=>c.wm&&c.tipo==='LF'&&c.pgi===false).map(c=>{
      var cli=s.clienti[c.cliente]||{},p=prioritaSpedizione(c,data),t=tras.find(t=>(t.consegne||[]).includes(c.numero)),cs=colli.filter(x=>x.consegna===c.numero),pre=WM()&&WM().attivo()?WM().statoPrelievo(c):{stato:'A'};
      var imballato=pre.stato==='C'&&cs.length>0&&Math.abs(cs.reduce((a,x)=>a+x.qta,0)-c.qta)<1e-9&&cs.every(x=>x.materiale===c.materiale&&Number.isInteger(x.qta)&&x.qta>0&&ssccValido(x.sscc))&&new Set(cs.map(x=>x.sscc)).size===cs.length;
      var pronta=imballato&&!cs.some(x=>x.caricato)&&c.data<=data&&cs.every(x=>x.data<=data),region=String(cli.regione||'').trim(),baia=t&&prenAttiva(t)&&!t.baia.uscita?t.baia:null;
      var stato=t?'Trasporto assegnato':c.data>data?'Data futura':pre.stato!=='C'?'Picking da completare':!imballato?'Packing da completare':!pronta?'Colli caricati o data non compatibile':'Pronta al carico';
      return {numero:c.numero,cliente:c.cliente,nome:cli.nome||c.cliente,regione:region,domestica:REGIONI_IT.includes(region)&&!cli.ue&&(!cli.paese||cli.paese==='IT'),materiale:c.materiale,qta:c.qta,data:c.data,scadenza:p.scadenza,classe:p.classe,urgente:p.urgente,motivo:p.motivo,stato:stato,pronta:pronta,trasporto:t&&t.numero||'',baia:baia?baia.codice+' '+baia.data+' '+baia.inizio:'',colli:cs.length};
    }).sort((a,b)=>a.classe-b.classe||(a.scadenza||'9999').localeCompare(b.scadenza||'9999')||String(a.numero).localeCompare(String(b.numero)));
  }
  function paramConsolidamento(i){
    i=i||{};var data=dataConsolidamento(i.data),inizio=i.inizio||'06:00',fine=i.fine||'22:00';stamp(data,inizio);stamp(data,fine);
    if(inizio<TURNO[0]||fine>TURNO[1]||minuti(fine)-minuti(inizio)<15)throw Error('Finestra di carico: almeno 15 minuti nel turno 06:00–22:00.');
    function val(k,def,min,max,intero){
      var raw=i[k]==null?def:i[k],str=String(raw).trim(),v=typeof raw==='number'?raw:/^\d+(?:[.,]\d+)?$/.test(str)?Number(str.replace(',','.')):/^\d{1,3}(?:\.\d{3})+,\d+$/.test(str)?Number(str.replace(/\./g,'').replace(',','.')):NaN;
      if(!Number.isFinite(v)||v<min||v>max||(intero&&!Number.isInteger(v)))throw Error(k+': valore '+(intero?'intero ':'')+'da '+min+' a '+max+'.');return v;
    }
    var regione=i.regione||'tutte',modo=i.modo||'regione',vettore=i.vettore||'V10';
    if(regione!=='tutte'&&!REGIONI_IT.includes(regione))throw Error('Scegli un corridoio nazionale.');
    if(!['regione','cliente'].includes(modo)||!Object.hasOwn(VETTORI,vettore))throw Error('Modalità o vettore non valido.');
    var p={data:data,inizio:inizio,fine:fine,regione:regione,modo:modo,vettore:vettore,maxCamion:val('maxCamion',6,1,30,true),maxFermate:val('maxFermate',3,1,10,true),kmBase:val('kmBase',200,1,5000,false),kmExtra:val('kmExtra',20,0,500,false),costoFermata:val('costoFermata',15,0,1000,false)};
    Object.keys(TARIFFE_CONS).forEach(k=>{p['fisso'+k]=val('fisso'+k,TARIFFE_CONS[k].fisso,0,100000,false);p['km'+k]=val('km'+k,TARIFFE_CONS[k].km,0,1000,false);});return p;
  }
  function pianoConsolidamento(i){
    var p=paramConsolidamento(i),data=p.data,s=S(),sp=s.sped||{},rows=monitorPrioritaSpedizione(data),tras=sp.trasporti||[],colli=sp.colli||[],rinvii=[],carichi=[],baseCosto=Object.create(null),baseKm=Object.create(null),csById=new Map(),intervalli=[];
    var candidati=rows.filter(r=>!r.trasporto&&(p.regione==='tutte'||r.regione===p.regione));
    tras.forEach(t=>{
      if(!t.baia)return;var b=t.baia;
      if(attualeBaia(t)&&b.arrivo.slice(0,10)<=data){intervalli.push({baia:b.codice,da:0,a:1440});return;}
      if(prenAttiva(t)&&b.data===data)intervalli.push({baia:b.codice,da:minuti(b.inizio),a:minuti(b.fine)});
    });
    function raggruppa(rs){var out=[];rs.forEach(r=>{if(!out.some(x=>x.cliente===r.cliente))out.push(r);});return out.flatMap(x=>rs.filter(r=>r.cliente===x.cliente));}
    function varianti(rs){
      rs=raggruppa(rs);var ids=rs.map(r=>r.numero),cs=ids.flatMap(k=>csById.get(k)||[]),fermate=new Set(rs.map(r=>r.cliente)).size;
      if(!cs.length||fermate>p.maxFermate)return [];
      var km=r2(p.kmBase+(fermate-1)*p.kmExtra);
      return Object.keys(VEICOLI).map(k=>{
        var t={numero:'PROPOSTA',consegne:ids,veicolo:k,consolidamento:{}};
        var layout=calcolaPianoColli(t,veicoli()[k],cs,'fermate',k);
        if(layout.scarti.length)return null;
        return {consegne:ids,righe:rs,regione:rs[0].regione,fermate:fermate,veicolo:k,colli:cs.length,km:km,costo:r2(p['fisso'+k]+km*p['km'+k]+fermate*p.costoFermata),kpi:layout.kpi,durata:Math.ceil((10+3*cs.length)/15)*15,layout:layout};
      }).filter(Boolean).sort((a,b)=>a.costo-b.costo||b.kpi.saturazionePeso-a.kpi.saturazionePeso||b.kpi.saturazioneArea-a.kpi.saturazioneArea||a.veicolo.localeCompare(b.veicolo));
    }
    // Agenda virtuale: nessuna baia occupata si presume liberata, nessuna proposta si sovrappone.
    function agenda(gruppi){
      var sched=[],busy=intervalli.slice();
      for(var g of gruppi){
        var slot=null;
        for(var j=Math.ceil(minuti(p.inizio)/15)*15;j+g.durata<=minuti(p.fine)&&!slot;j+=15){
          for(var k of Object.keys(BAIE)){
            if(!compatibile(k,g.veicolo)||busy.some(b=>b.baia===k&&j<b.a&&b.da<j+g.durata))continue;
            slot={baia:k,data:data,inizio:orario(j),fine:orario(j+g.durata),da:j,a:j+g.durata};break;
          }
        }
        if(!slot)return null;
        busy.push(slot);sched.push(Object.assign({},g,{finestra:slot}));
      }
      return sched;
    }
    candidati.forEach(r=>{
      function rinvia(motivo){rinvii.push({consegna:r.numero,regione:r.regione,urgente:r.urgente,motivo:motivo});}
      if(!r.domestica){rinvia('Destinazione estera o non definita: pianificazione manuale, non consolidata nel modello nazionale.');return;}
      if(!r.pronta){rinvia(r.stato+'.');return;}
      var c=cons(r.numero),cs=colli.filter(x=>x.consegna===r.numero);
      try{
        WM().pianoUscitaSpedizione(c,c.qta,data);
        if(cs.some(x=>colli.filter(y=>y.sscc===x.sscc).length!==1))throw Error('SSCC duplicato nello stato.');
        cs.forEach(x=>{var m=misure(x);if(![m.lung,m.larg,m.alt,m.peso].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(m.sopra)||m.sopra<0)throw Error('Dati fisici dei colli non validi.');});
      }catch(err){rinvia(err.message);return;}
      csById.set(r.numero,cs);
      var singoli=varianti([r]);if(!singoli.length){rinvia('Nessun veicolo idoneo per l’intera consegna: rivedere imballo o organizzare una soluzione dedicata.');return;}
      baseCosto[r.numero]=singoli[0].costo;baseKm[r.numero]=singoli[0].km;
      var opzioni=[];
      function valuta(gs,delta){var a=agenda(gs);if(a)opzioni.push({gruppi:a,delta:delta});}
      if(carichi.length<p.maxCamion)singoli.forEach(g=>valuta(carichi.concat(g),g.costo));
      carichi.forEach((g,idx)=>{
        if(g.regione!==r.regione||p.modo==='cliente'&&g.righe[0].cliente!==r.cliente)return;
        varianti(g.righe.concat(r)).forEach(n=>valuta(carichi.map((x,j)=>idx===j?n:x),r2(n.costo-g.costo)));
      });
      if(!opzioni.length){rinvia('Nessuna capacità camion/baia disponibile nella finestra o limite fermate. Riprogrammare il carico.');return;}
      opzioni.sort((a,b)=>a.delta-b.delta||a.gruppi.length-b.gruppi.length||a.gruppi.map(g=>g.finestra.inizio).join(',').localeCompare(b.gruppi.map(g=>g.finestra.inizio).join(',')));
      carichi=opzioni[0].gruppi;
    });
    var incluse=carichi.flatMap(g=>g.consegne),costo=r2(carichi.reduce((a,g)=>a+g.costo,0)),km=r2(carichi.reduce((a,g)=>a+g.km,0)),separato=r2(incluse.reduce((a,k)=>a+baseCosto[k],0)),kmSeparati=r2(incluse.reduce((a,k)=>a+baseKm[k],0));
    // Firma comprende layout effettivo, priorità, vincoli e tutte le proposte del giorno.
    var riass=carichi.map((g,j)=>Object.assign({},g,{proposta:j+1,costoSeparato:r2(g.consegne.reduce((a,k)=>a+baseCosto[k],0)),risparmio:r2(g.consegne.reduce((a,k)=>a+baseCosto[k],0)-g.costo)}));
    var firma=riass.length?JSON.stringify([p,intervalli,rows,riass.map(g=>[g.consegne,g.veicolo,g.finestra,g.layout.posti,g.kpi,g.costo])]):'';
    return {parametri:p,consegne:rows,carichi:riass,rinvii:rinvii,kpi:{camion:carichi.length,consegne:incluse.length,colli:carichi.reduce((a,g)=>a+g.colli,0),km:km,kmSeparati:kmSeparati,costo:costo,costoSeparato:separato,risparmio:r2(separato-costo),perc:separato>0?r2(100*(separato-costo)/separato):null},firma:firma};
  }
  function rilasciaConsolidamento(i){
    var m=pianoConsolidamento(i),g=m.carichi[0],n=N(),s=S();
    if(!g)throw Error('Nessun carico fattibile da rilasciare.');
    if(!i.firma||i.firma!==m.firma)throw Error('Proposta cambiata: ricalcola il consolidamento prima di rilasciare.');
    var data=n.data(m.parametri.data),targa=String(i.targa||'').trim().toUpperCase(),autista=String(i.autista||'').trim();
    if(!/^[A-Z0-9 -]{3,15}$/.test(targa)||targa.replace(/[ -]/g,'').length<3)throw Error('Indica la targa del camion da assegnare (3–15 caratteri).');
    if(!['si','no'].includes(i.prenota))throw Error('Scegli se confermare la baia proposta.');
    var snapshot=JSON.parse(JSON.stringify(s));
    try{
      creaTrasporto({consegne:g.consegne,vettore:m.parametri.vettore,veicolo:g.veicolo,targa:targa,autista:autista,data:data,porto:'franco'},{differisciSalvataggio:true});
      var t=SP().trasporti.at(-1);
      t.consolidamento={regione:g.regione,fermate:g.fermate,km:g.km,costo:g.costo,costoSeparato:g.costoSeparato,risparmio:g.risparmio,finestra:g.finestra,parametri:m.parametri};
      var layout=calcolaPiano({trasporto:t.numero,veicolo:t.veicolo,criterio:'fermate'});
      if(layout.scarti.length)throw Error('Il piano del camion non è più fattibile.');
      var firma=firmaColli(t);
      t.piano={veicolo:t.veicolo,criterio:layout.criterio,posti:layout.posti,scarti:layout.scarti,kpi:layout.kpi,data:t.data,firma:firma};t.consolidamento.firma=firma;
      if(i.prenota==='si')prenotaBaia({trasporto:t.numero,baia:g.finestra.baia,data:data,inizio:g.finestra.inizio,fine:g.finestra.fine},{differisciSalvataggio:true});
      n.salva();return '<p>Trasporto <b>'+L.esc(t.numero)+'</b> creato con '+g.consegne.length+' consegne e piano di carico verificato. '+(i.prenota==='si'?'Baia '+g.finestra.baia+' prenotata.':'Baia solo suggerita: prenotala da Spedizione → Trasporti.')+' Nessun collo caricato o 601 registrato.</p>';
    }catch(err){Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,snapshot);throw err;}
  }
  function quadroConsolidamento(data){
    var rows=monitorPrioritaSpedizione(data),ts=((S().sped||{}).trasporti||[]).filter(t=>t.consolidamento&&!t.partenza),pronte=rows.filter(r=>r.pronta&&!r.trasporto&&r.domestica),urgenti=rows.filter(r=>r.urgente&&!r.trasporto),avvisi=[];
    urgenti.forEach(r=>avvisi.push({livello:r.classe===0?'critica':'attenzione',rif:r.numero,testo:'Spedizione prioritaria senza trasporto: '+r.stato+'.',azione:'Verificare priorità e consolidare senza ritardare la consegna'}));
    var valide=ts.filter(t=>t.consolidamento.firma===firmaColli(t));
    ts.forEach(t=>{if(!valide.includes(t))avvisi.push({livello:'attenzione',rif:t.numero,testo:'Piano o merce consolidata modificati: costo del rilascio non più confrontabile.',azione:'Rivedere il piano di carico e le ipotesi economiche'});else if(!prenAttiva(t))avvisi.push({livello:'attenzione',rif:t.numero,testo:'Carico consolidato senza appuntamento baia confermato.',azione:'Prenotare la baia prima del carico'});});
    return {pronte:pronte.length,urgenti:urgenti.length,camion:ts.length,costo:r2(valide.reduce((a,t)=>a+t.consolidamento.costo,0)),risparmio:r2(valide.reduce((a,t)=>a+t.consolidamento.risparmio,0)),daRivalutare:ts.length-valide.length,avvisi:avvisi};
  }
  // TMS didattico: viaggio e POD sono un livello successivo alla 601; nessuna scrittura IM/FI.
  // Distanze e velocità sono parametri di scenario, non dati GPS o tempi di guida legali.
  function tmsTrasporti(){return (S().sped||{}).trasporti||[];}
  function tmsTr(k){var t=tmsTrasporti().find(t=>String(t.numero)===String(k));if(!t)throw Error('Scegli un trasporto esistente.');return t;}
  function tmsNum(raw,lab,min,max,intero){
    var s=String(raw==null?'':raw).trim(),v=typeof raw==='number'?raw:/^\d+(?:[.,]\d+)?$/.test(s)?Number(s.replace(',','.')):/^\d{1,3}(?:\.\d{3})+,\d+$/.test(s)?Number(s.replace(/\./g,'').replace(',','.')):NaN;
    if(!Number.isFinite(v)||v<min||v>max||intero&&!Number.isInteger(v))throw Error(lab+': valore '+(intero?'intero ':'')+'da '+min+' a '+max+'.');return v;
  }
  function tmsTesto(v,lab,obbl,max){var s=String(v||'').trim();if(obbl&&!s||s.length>(max||200))throw Error(lab+': '+(obbl?'campo obbligatorio, ':'')+'massimo '+(max||200)+' caratteri.');return s;}
  function tmsAdd(ts,min){return new Date(Date.parse(ts+'Z')+min*60000).toISOString().slice(0,16);}
  function tmsDelta(a,b){return Math.round((Date.parse(a+'Z')-Date.parse(b+'Z'))/60000);}
  function tmsTarga(v){return String(v||'').trim().toUpperCase().replace(/\s+/g,'');}
  function tmsFirma(t){return JSON.stringify([t.vettore,t.veicolo,tmsTarga(t.targa),t.autista||'',t.consegne.map(k=>{var c=cons(k),cli=S().clienti[c.cliente]||{};return [k,c.cliente,cli.regione||'',c.qta,c.materiale];})]);}
  function tmsTariffa(v,k){
    if(!Object.hasOwn(VETTORI,v)||!Object.hasOwn(VEICOLI,k))throw Error('Seleziona vettore e mezzo validi.');
    var z=((S().sped||{}).tmsTariffe||{})[v+'|'+k],base=TARIFFE_CONS[k],coeff=v==='V20'?1.10:v==='V00'?0.85:1;
    return z?Object.assign({},z):{fisso:r2(base.fisso*coeff),km:r2(base.km*coeff),fermata:r2(15*coeff),origine:'Ipotesi iniziale'};
  }
  function tmsTransazione(fn){var s=S(),snapshot=JSON.parse(JSON.stringify(s));try{var out=fn();N().salva();return out;}catch(err){Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,snapshot);throw err;}}
  function tmsSalvaTariffa(i){
    tmsTariffa(i.vettore,i.veicolo);
    var x={fisso:tmsNum(i.fisso,'Quota fissa',0,100000,false),km:tmsNum(i.km,'Tariffa/km',0,1000,false),fermata:tmsNum(i.fermata,'Tariffa/fermata',0,10000,false),origine:'Tariffa didattica configurata'};
    return tmsTransazione(()=>{var sp=SP();(sp.tmsTariffe=sp.tmsTariffe||{})[i.vettore+'|'+i.veicolo]=x;return '<p>Tariffa salvata. I preventivi dei viaggi già pianificati non vengono modificati.</p>';});
  }
  function tmsDefault(k){
    var t=tmsTr(k),prev=t.tms&&t.tms.parametri||null;
    if(prev)return Object.assign({},prev,{trasporto:t.numero});
    var cl=Array.from(new Set(t.consegne.map(k=>cons(k).cliente))),n=cl.length+1,tot=t.consolidamento&&t.consolidamento.km>0?t.consolidamento.km:n*40;
    var km=Array.from({length:n},(_,j)=>j===n-1?r2(tot-r2(tot/n)*(n-1)):r2(tot/n));
    var base=WM()&&WM().attivo()?WM().oggi():S().avviato,data=t.data>base?t.data:base,ora='08:00';
    if(prenAttiva(t)&&t.baia.data>=data){data=t.baia.data;ora=t.baia.fine;}
    return {trasporto:t.numero,vettore:t.vettore||'V10',veicolo:t.veicolo||'MOTRICE',targa:t.targa||'',autista:t.autista||'',data:data,ora:ora,sequenza:cl.join(', '),kmTratte:km.map(v=>String(v).replace('.',',')).join('; '),velocita:55,sosta:20,extra:0};
  }
  function tmsAnteprima(i){
    var t=tmsTr(i.trasporto),d=tmsDefault(t.numero),p=Object.assign({},d,i),v=p.vettore,k=p.veicolo,tar=tmsTariffa(v,k);
    if(t.partenza||attualeBaia(t)||colliDelTrasporto(t).some(x=>x.caricato))throw Error('Il giro si pianifica o modifica prima dell’arrivo alla baia e del primo carico.');
    var data=p.data,ora=p.ora,partenza=stamp(data,ora),targa=tmsTarga(p.targa),autista=tmsTesto(p.autista,'Autista',false,120);
    if(data<t.data)throw Error('Partenza prevista precedente alla creazione del trasporto.');
    if(targa&&!/^[A-Z0-9-]{3,15}$/.test(targa))throw Error('Targa: inserisci da 3 a 15 caratteri alfanumerici o trattini.');
    if(prenAttiva(t)){
      if(!compatibile(t.baia.codice,k))throw Error('Mezzo incompatibile con la baia prenotata: riprogramma prima l’appuntamento.');
      if(tmsTarga(t.targa)!==targa)throw Error('Targa già associata a una prenotazione: annulla prima la baia per cambiarla.');
      if(partenza<t.baia.data+'T'+t.baia.fine)throw Error('Partenza prevista anteriore alla fine della finestra di carico.');
    }
    var clienti=Array.from(new Set(t.consegne.map(k=>cons(k).cliente))),seq=String(p.sequenza||'').trim().split(/[ ,;]+/).filter(Boolean);
    if(!seq.length||seq.length!==clienti.length||new Set(seq).size!==seq.length||seq.some(k=>!clienti.includes(k)))throw Error('Indica tutti i codici cliente del camion una volta, nell’ordine delle fermate.');
    var km=String(p.kmTratte||'').split(';').map(s=>s.trim());
    if(km.length!==seq.length+1)throw Error('Inserisci '+(seq.length+1)+' distanze separate da punto e virgola, inclusa la tratta di rientro.');
    km=km.map((x,j)=>tmsNum(x,'Km tratta '+(j+1),0,10000,false));if(km.reduce((a,b)=>a+b,0)<=0)throw Error('La distanza totale deve essere positiva.');
    var velocita=tmsNum(p.velocita,'Velocità media ipotizzata',5,100,false),sosta=tmsNum(p.sosta,'Minuti servizio per fermata',1,600,true),extra=tmsNum(p.extra,'Costi extra preventivati',0,100000,false);
    var fermate=[],oraCorr=partenza,lista=[];
    seq.forEach((cli,j)=>{
      var an=S().clienti[cli]||{},ids=t.consegne.filter(k=>cons(k).cliente===cli),arrivo=tmsAdd(oraCorr,Math.ceil(km[j]/velocita*60)),ripartenza=tmsAdd(arrivo,sosta);
      var righe=ids.map(k=>{var c=cons(k),o=(S().ordini||[]).find(o=>String(o.numero)===String(c.ordine));return {numero:k,materiale:c.materiale,qta:c.qta,scadenza:o&&o.consegnaRichiesta||''};});
      fermate.push({cliente:cli,nome:an.nome||cli,regione:an.regione||'',kmTratta:km[j],arrivoPrev:arrivo,partenzaPrev:ripartenza,consegne:righe,pod:[],arrivoEff:'',partenzaEff:''});lista=lista.concat(ids);oraCorr=ripartenza;
    });
    var kmTot=r2(km.reduce((a,b)=>a+b,0)),rientro=tmsAdd(oraCorr,Math.ceil(km.at(-1)/velocita*60)),confronto=Object.keys(VETTORI).map(vettore=>{var x=tmsTariffa(vettore,k);return {vettore:vettore,tariffa:x,costo:r2(x.fisso+x.km*kmTot+x.fermata*fermate.length+extra)};}).sort((a,b)=>a.costo-b.costo);
    var preventivo=confronto.find(x=>x.vettore===v).costo;
    if(targa&&tmsTrasporti().some(x=>x!==t&&x.tms&&x.tms.stato==='pianificato'&&tmsTarga(x.targa)===targa&&partenza<x.tms.rientroPrev&&x.tms.partenzaPrev<rientro))throw Error('Targa già pianificata in un giro sovrapposto.');
    var layout=null,ch=Object.assign({},t,{vettore:v,veicolo:k,targa:targa,autista:autista,consegne:lista});
    if(lista.every(k=>stato(cons(k)).imballo==='C')){
      var cs=colliDelTrasporto(t);layout=calcolaPianoColli(ch,veicoli()[k],cs,'fermate',k);
      if(layout.scarti.length)throw Error('Merce non compatibile con il mezzo scelto: cambia veicolo o piano di carico.');
    }
    var parametri={trasporto:t.numero,vettore:v,veicolo:k,targa:targa,autista:autista,data:data,ora:ora,sequenza:seq.join(', '),kmTratte:km.map(x=>String(x).replace('.',',')).join('; '),velocita:velocita,sosta:sosta,extra:extra};
    var avvisi=fermate.flatMap(f=>f.consegne.filter(c=>c.scadenza&&f.partenzaPrev.slice(0,10)>c.scadenza).map(c=>({rif:c.numero,testo:'Servizio previsto dopo la data richiesta dal cliente ('+c.scadenza+').'})));
    return {parametri:parametri,fermate:fermate,consegne:lista,partenzaPrev:partenza,rientroPrev:rientro,kmPrev:kmTot,kmRientro:km.at(-1),preventivo:preventivo,tariffa:tar,confronto:confronto,layout:layout,avvisi:avvisi,firma:JSON.stringify([parametri,fermate,tar,tmsFirma(t),t.baia||null,layout&&layout.posti||null])};
  }
  function tmsSalvaPiano(i){
    var m=tmsAnteprima(i),t=tmsTr(i.trasporto),p=m.parametri;
    if(i.firma!==m.firma)throw Error('La proposta è cambiata: ricalcola il giro prima di salvarlo.');
    if(!p.targa)throw Error('Indica la targa effettiva del camion prima di salvare il giro.');
    N().data(p.data);
    return tmsTransazione(()=>{
      t.vettore=p.vettore;t.veicolo=p.veicolo;t.targa=prenAttiva(t)?t.targa:p.targa;t.autista=p.autista;t.consegne=m.consegne;
      if(m.layout){var lay=m.layout;t.piano={veicolo:p.veicolo,criterio:'fermate',posti:lay.posti,scarti:lay.scarti,kpi:lay.kpi,data:t.data,firma:firmaColli(t)};}
      else if(t.piano)delete t.piano; // colli non definitivi: il piano fisico si ricalcolerà al packing
      t.tms={stato:'pianificato',parametri:p,fermate:m.fermate,partenzaPrev:m.partenzaPrev,rientroPrev:m.rientroPrev,kmPrev:m.kmPrev,kmRientro:m.kmRientro,preventivo:m.preventivo,tariffa:m.tariffa,firma:tmsFirma(t),eventi:[],ritardoPrev:0,ultimo:'',posizione:'Magazzino W100',kmEff:0,consuntivo:null};
      return '<p>Giro TMS salvato sul trasporto '+L.esc(t.numero)+'. '+(m.layout?'Piano fisico di carico ricalcolato.':'Completa packing e piano fisico prima del carico.')+' Preventivo fissato; partenza e 601 restano in Spedizione → Trasporti.</p>';
    });
  }
  function tmsRimuoviPiano(i){
    var t=tmsTr(i.trasporto);if(!t.tms||t.partenza||attualeBaia(t)||colliDelTrasporto(t).some(x=>x.caricato))throw Error('Piano TMS eliminabile soltanto prima dell’arrivo e del carico.');
    var motivo=tmsTesto(i.motivo,'Motivo',true,250);
    return tmsTransazione(()=>{(t.tmsAnnullati=t.tmsAnnullati||[]).push({piano:t.tms,motivo:motivo});delete t.tms;return '<p>Piano TMS annullato. Trasporto e merce non modificati.</p>';});
  }
  function tmsVerificaFirma(t){if(t.tms&&t.tms.firma!==tmsFirma(t))throw Error('Dati del trasporto/giro TMS cambiati: aggiorna il piano TMS prima del carico o della partenza.');}
  function tmsVerificaTargaDisponibile(t){if(t.tms&&tmsTrasporti().some(x=>x!==t&&x.tms&&x.tms.stato==='in_viaggio'&&tmsTarga(x.targa)===tmsTarga(t.targa)))throw Error('Il camion risulta ancora in viaggio su un altro trasporto TMS.');}
  function tmsVerificaPartenza(t,data,ora,ts){
    if(!t.tms)return null;tmsVerificaFirma(t);
    if(t.tms.stato!=='pianificato')throw Error('Il viaggio TMS non è nello stato pianificato.');
    tmsVerificaTargaDisponibile(t);
    return ts||stamp(data,ora);
  }
  function tmsEvento(t,x){var a=t.tms;a.eventi.push(x);a.ultimo=x.ts;if(x.posizione)a.posizione=x.posizione;if(x.km!=null)a.kmEff=x.km;}
  function tmsPartenza(t,ts){
    if(!t.tms)return;var a=t.tms;a.stato='in_viaggio';a.partenzaEff=ts;a.ritardoPrev=Math.max(0,tmsDelta(ts,a.partenzaPrev));
    tmsEvento(t,{tipo:'PARTENZA',ts:ts,posizione:'Magazzino W100',km:0});
  }
  function tmsInViaggio(i){
    var t=tmsTr(i.trasporto);if(!t.partenza||!t.tms||t.tms.stato!=='in_viaggio')throw Error('Serve un trasporto TMS effettivamente partito e non rientrato.');
    return t; // dopo la partenza vale la fotografia del giro, non le anagrafiche modificate successivamente
  }
  function tmsTimestamp(a,i){var ts=stamp(i.data,i.ora);if(a.ultimo&&ts<a.ultimo)throw Error('Evento anteriore all’ultimo evento registrato.');return ts;}
  function tmsKm(a,i,required){
    if(i.km==null||String(i.km).trim()===''){if(required)throw Error('Indica i km totali realmente percorsi al rientro.');return null;}
    return tmsNum(i.km,'Km progressivi percorsi',Math.max(a.kmEff||0,required?0.01:0),100000,false);
  }
  function tmsProssima(a){return a.fermate.find(f=>!f.partenzaEff)||null;}
  function tmsRegistraEvento(i){
    var t=tmsInViaggio(i),a=t.tms,ts=tmsTimestamp(a,i),tipo=i.tipo,stop=tmsProssima(a),km=tmsKm(a,i,tipo==='RIENTRO'),evento={tipo:tipo,ts:ts};
    if(km!=null)evento.km=km;
    if(tipo==='POSIZIONE'){evento.posizione=tmsTesto(i.posizione,'Località o checkpoint',true,150);}
    else if(tipo==='RITARDO'){evento.motivo=tmsTesto(i.motivo,'Motivo del ritardo',true,250);evento.minuti=tmsNum(i.minuti,'Minuti aggiuntivi stimati',1,1440,true);if(i.posizione)evento.posizione=tmsTesto(i.posizione,'Località',false,150);}
    else if(tipo==='ARRIVO'){
      if(!stop||stop.arrivoEff||String(i.fermata)!==String(stop.cliente))throw Error('Registra l’arrivo alla prossima fermata prevista, una sola volta.');
      var precedenti=a.fermate.filter(f=>f.partenzaEff),da=precedenti.length?precedenti.at(-1).partenzaEff:a.partenzaEff;
      if(stop.kmTratta>0&&ts<=da)throw Error('Arrivo non successivo alla partenza per una tratta con distanza positiva.');
      evento.fermata=stop.cliente;evento.posizione=stop.nome;
    }else if(tipo==='RIPARTENZA'){
      if(!stop||!stop.arrivoEff||String(i.fermata)!==String(stop.cliente)||stop.pod.length!==stop.consegne.length)throw Error('Prima registra arrivo e POD/esito di tutte le consegne della fermata.');
      evento.fermata=stop.cliente;evento.posizione='Ripartito da '+stop.nome;
    }else if(tipo==='RIENTRO'){
      if(stop)throw Error('Prima completa tutte le fermate, inclusi i POD o gli esiti di mancata consegna.');
      if(a.kmRientro>0&&ts<=a.fermate.at(-1).partenzaEff)throw Error('Il rientro deve seguire la ripartenza dall’ultima fermata.');
      evento.posizione='Magazzino W100';
    }else throw Error('Seleziona un evento di viaggio valido.');
    return tmsTransazione(()=>{
      if(tipo==='RITARDO'){var target=stop?(stop.arrivoEff?stop.partenzaPrev:stop.arrivoPrev):a.rientroPrev;a.ritardoPrev=Math.max(a.ritardoPrev,tmsDelta(ts,target),0)+evento.minuti;}
      if(tipo==='ARRIVO'){stop.arrivoEff=ts;a.ritardoPrev=Math.max(0,tmsDelta(ts,stop.arrivoPrev));}
      if(tipo==='RIPARTENZA'){stop.partenzaEff=ts;a.ritardoPrev=Math.max(0,tmsDelta(ts,stop.partenzaPrev));}
      if(tipo==='RIENTRO'){a.rientroEff=ts;a.stato='rientrato';a.ritardoPrev=Math.max(0,tmsDelta(ts,a.rientroPrev));}
      tmsEvento(t,evento);
      return '<p>Evento '+L.esc(tipo)+' registrato. '+(tipo==='RIENTRO'?'Viaggio rientrato: completa il consuntivo.':'Aggiornato il monitor del viaggio e l’ETA stimata.')+'</p>';
    });
  }
  function tmsRegistraPOD(i){
    var t=tmsInViaggio(i),a=t.tms,stop=tmsProssima(a),ts=tmsTimestamp(a,i);
    if(!stop||!stop.arrivoEff)throw Error('Registra prima l’arrivo alla fermata prevista.');
    var r=stop.consegne.find(c=>String(c.numero)===String(i.consegna));
    if(!r||stop.pod.some(x=>x.consegna===r.numero))throw Error('Seleziona una consegna della fermata senza POD già registrato.');
    var c=cons(r.numero);if(c.pgi===false||!c.ddt)throw Error('La consegna non ha un’uscita merci e DDT registrati.');
    var esito=i.esito,qta=tmsNum(i.qta,'Quantità consegnata',0,r.qta,false),motivo=tmsTesto(i.motivo,'Motivo anomalia',esito!=='consegnata',250);
    if(!['consegnata','parziale','rifiutata'].includes(esito)||esito==='consegnata'&&qta!==r.qta||esito==='parziale'&&!(qta>0&&qta<r.qta)||esito==='rifiutata'&&qta!==0)throw Error('Esito e quantità non coerenti con il DDT.');
    var ricevente=tmsTesto(i.ricevente,'Ricevente',esito!=='rifiutata',120),rif=tmsTesto(i.riferimento,'Riferimento prova/DDT firmato',true,150);
    return tmsTransazione(()=>{
      var pod={consegna:r.numero,ddt:c.ddt,esito:esito,qta:qta,richiesta:r.qta,ricevente:ricevente,riferimento:rif,motivo:motivo,ts:ts,scadenza:r.scadenza,inTempo:r.scadenza?ts.slice(0,10)<=r.scadenza:null};
      stop.pod.push(pod);tmsEvento(t,{tipo:'POD',ts:ts,fermata:stop.cliente,consegna:r.numero,esito:esito});
      return '<p>Esito consegna '+L.esc(r.numero)+' registrato ('+L.esc(esito)+'). '+(esito==='consegnata'?'Prova didattica associata al DDT.':'Anomalia da gestire con i documenti di reso o rettifica appropriati.')+' Nessun nuovo movimento di magazzino o scrittura.</p>';
    });
  }
  function tmsConsuntivo(i){
    var t=tmsTr(i.trasporto),a=t.tms;if(!a||!['rientrato','chiuso'].includes(a.stato))throw Error('Il consuntivo si chiude solo dopo il rientro effettivo.');
    var ts=tmsTimestamp(a,i),motivo=tmsTesto(i.motivo,'Motivo rettifica consuntivo',!!a.consuntivo,250),voci={};
    ['vettore','carburante','pedaggi','accessori'].forEach(k=>{voci[k]=tmsNum(i[k],k,0,100000,false);});
    var totale=r2(Object.values(voci).reduce((a,b)=>a+b,0));
    return tmsTransazione(()=>{
      if(a.consuntivo)(a.storicoConsuntivi=a.storicoConsuntivi||[]).push(Object.assign({motivoSostituzione:motivo},a.consuntivo));
      a.consuntivo={ts:ts,voci:voci,totale:totale,scostamento:r2(totale-a.preventivo),motivo:motivo};a.stato='chiuso';tmsEvento(t,{tipo:'CONSUNTIVO',ts:ts,totale:totale,motivo:motivo});
      return '<p>Consuntivo TMS registrato: '+L.eur(totale)+' · scostamento '+L.eur(a.consuntivo.scostamento)+'. Analisi gestionale, nessuna fattura o scrittura automatica.</p>';
    });
  }
  function tmsOrologio(i){
    var base=WM()&&WM().attivo()?WM().oggi():S().avviato,ultimo=(base||'1970-01-01')+'T00:00';
    tmsTrasporti().forEach(t=>{if(t.tms&&t.tms.ultimo>ultimo)ultimo=t.tms.ultimo;});
    var data=i&&i.data||ultimo.slice(0,10),ora=i&&i.ora||ultimo.slice(11),ts=stamp(data,ora);
    if(ts<ultimo)throw Error('L’osservazione non può precedere gli eventi già registrati: non è una ricostruzione storica.');
    return {data:data,ora:ora,ts:ts,ultimo:ultimo};
  }
  function monitorTMS(i){
    var orologio=tmsOrologio(i),avvisi=[],righe=[],tras=tmsTrasporti();
    function avviso(l,rif,testo,azione){avvisi.push({livello:l,rif:String(rif),testo:testo,azione:azione});}
    tras.filter(t=>t.tms).forEach(t=>{
      var a=t.tms,stop=tmsProssima(a),target=a.stato==='pianificato'?a.partenzaPrev:a.stato==='in_viaggio'?(stop?(stop.arrivoEff?stop.partenzaPrev:stop.arrivoPrev):a.rientroPrev):'',eta=target?tmsAdd(target,a.stato==='in_viaggio'?a.ritardoPrev:0):'',ritardo=target?Math.max(0,a.ritardoPrev,tmsDelta(orologio.ts,target)):a.ritardoPrev;
      var pod=a.fermate.flatMap(f=>f.pod),anom=pod.filter(x=>x.esito!=='consegnata'),consegne=a.fermate.flatMap(f=>f.consegne),dovute=pod.filter(x=>x.inTempo!==null),otif=dovute.filter(x=>x.inTempo&&x.esito==='consegnata').length;
      if(a.stato==='pianificato'&&a.firma!==tmsFirma(t))avviso('critica',t.numero,'Piano TMS non allineato al trasporto.','Ricalcolare il giro prima del carico');
      if(eta&&orologio.ts>eta)avviso('critica',t.numero,'Evento previsto '+eta+' ancora non registrato.','Verificare il ritardo o aggiornare la posizione');
      else if(a.stato==='in_viaggio'&&a.ritardoPrev>0)avviso('attenzione',t.numero,'Ritardo stimato di '+a.ritardoPrev+' min.','Verificare le prossime consegne');
      if(a.stato==='in_viaggio'||a.stato==='pianificato')a.fermate.forEach(f=>f.consegne.filter(c=>!f.pod.some(x=>x.consegna===c.numero)&&c.scadenza&&tmsAdd(f.partenzaPrev,a.ritardoPrev).slice(0,10)>c.scadenza).forEach(c=>avviso('attenzione',c.numero,'ETA di consegna oltre la data richiesta del cliente.','Valutare il ritardo e informare il destinatario')));
      anom.forEach(x=>avviso('critica',x.consegna,'POD '+x.esito+': '+x.qta+' / '+x.richiesta+'.','Verificare gestione reso/rettifica: nessun movimento automatico'));
      if(a.stato==='rientrato')avviso('attenzione',t.numero,'Viaggio rientrato senza consuntivo costi.','Completare il consuntivo');
      righe.push({numero:t.numero,targa:t.targa,vettore:t.vettore,veicolo:t.veicolo,stato:a.stato,posizione:a.posizione,fermate:a.fermate.length,fermateChiuse:a.fermate.filter(f=>f.partenzaEff).length,consegne:consegne.length,pod:pod.length,complete:pod.filter(x=>x.esito==='consegnata').length,anomalie:anom.length,otif:otif,otifDen:dovute.length,eta:eta,ritardo:ritardo,partenzaPrev:a.partenzaPrev,partenzaEff:a.partenzaEff||'',rientroPrev:a.rientroPrev,rientroEff:a.rientroEff||'',kmPrev:a.kmPrev,kmEff:a.kmEff,preventivo:a.preventivo,consuntivo:a.consuntivo?a.consuntivo.totale:null,scostamento:a.consuntivo?a.consuntivo.scostamento:null});
    });
    function sum(rs,k){return r2(rs.reduce((a,r)=>a+(Number(r[k])||0),0));}
    var chiusi=righe.filter(r=>r.consuntivo!==null),kpi={pianificati:righe.filter(r=>r.stato==='pianificato').length,inViaggio:righe.filter(r=>r.stato==='in_viaggio').length,rientrati:righe.filter(r=>r.stato==='rientrato').length,chiusi:chiusi.length,ritardi:righe.filter(r=>['pianificato','in_viaggio'].includes(r.stato)&&r.ritardo>0).length,pod:sum(righe,'pod'),consegne:sum(righe,'consegne'),anomalie:sum(righe,'anomalie'),preventivo:sum(chiusi,'preventivo'),consuntivo:sum(chiusi,'consuntivo'),scostamento:sum(chiusi,'scostamento'),otif:sum(righe,'otif'),otifDen:sum(righe,'otifDen')};
    var vettori=Object.keys(VETTORI).map(k=>{var rs=righe.filter(r=>r.vettore===k),cs=rs.filter(r=>r.consuntivo!==null);return {vettore:k,viaggi:rs.length,inViaggio:rs.filter(r=>r.stato==='in_viaggio').length,chiusi:cs.length,pod:sum(rs,'pod'),otif:sum(rs,'otif'),otifDen:sum(rs,'otifDen'),preventivo:sum(cs,'preventivo'),consuntivo:sum(cs,'consuntivo'),scostamento:sum(cs,'scostamento')};});
    return {orologio:orologio,kpi:kpi,trasporti:righe,vettori:vettori,avvisi:avvisi,legacy:tras.filter(t=>!t.tms).length};
  }
  return {tmsDefault:tmsDefault,tmsAnteprima:tmsAnteprima,tmsSalvaPiano:tmsSalvaPiano,tmsRimuoviPiano:tmsRimuoviPiano,tmsTariffa:tmsTariffa,tmsSalvaTariffa:tmsSalvaTariffa,tmsRegistraEvento:tmsRegistraEvento,tmsRegistraPOD:tmsRegistraPOD,tmsConsuntivo:tmsConsuntivo,monitorTMS:monitorTMS,REGIONI_IT:REGIONI_IT,monitorPrioritaSpedizione:monitorPrioritaSpedizione,impostaPrioritaSpedizione:impostaPrioritaSpedizione,pianoConsolidamento:pianoConsolidamento,rilasciaConsolidamento:rilasciaConsolidamento,quadroConsolidamento:quadroConsolidamento,BAIE:BAIE,TURNO:TURNO,suggerisciBaie:suggerisciBaie,riordinaFermate:riordinaFermate,prenotaBaia:prenotaBaia,annullaBaia:annullaBaia,arrivoBaia:arrivoBaia,liberaBaia:liberaBaia,agendaBaie:agendaBaie,attualeBaia:attualeBaia,confrontoVeicoli:confrontoVeicoli,statoPiano: statoPiano, IMBALLI: IMBALLI, VEICOLI: VEICOLI, REGOLE: REGOLE, imballi: imballi, veicoli: veicoli, regola: regola, calcolaPiano: calcolaPiano, salvaPiano: salvaPiano,
    salvaImballo: salvaImballo, salvaRegola: salvaRegola, salvaVeicolo: salvaVeicolo, colliDelTrasporto: colliDelTrasporto, VETTORI: VETTORI, sscc:sscc,ssccValido:ssccValido,leggiSSCC:leggiSSCC,stato:stato,colliDi:colliDi,imballa:imballa,annullaImballo:annullaImballo,creaTrasporto:creaTrasporto,carica:carica,scaricaCollo:scaricaCollo,annullaTrasporto:annullaTrasporto,parti:parti, ddt: ddt, SP: SP};
})();
