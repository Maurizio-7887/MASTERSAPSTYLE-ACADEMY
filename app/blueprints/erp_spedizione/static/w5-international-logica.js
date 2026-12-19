/* Warehouse 5.0 — educational international shipping documentation.
 * CMR is a simulated WAYBILL, not a document signed by a real carrier.
 * ADR checks are screening and escalation records, not authorization or license.
 * No 601, no accounting entries, no modification of deliveries or actual trips.
 */
(function(root){
  'use strict';
  function N(){if(!root.SD4||!root.SD4.N)throw Error('Apri il gestionale integrato');return root.SD4.N;}
  function S(){return N().S;}
  function sp(){return S().sped||{};}
  function str(v,n,max){v=String(v==null?'':v).trim();if(!v||v.length>(max||160))throw Error(n+': campo obbligatorio');return v;}
  function date(v){
    v=str(v,'Data');
    if(!/^\d{4}-\d\d-\d\d$/.test(v)||!Number.isFinite(Date.parse(v+'T00:00:00Z'))||
      new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)throw Error('Data non valida');
    return v;
  }
  function qty(v,n){var t=String(v==null?'':v).trim();if(!/^[1-9]\d*$/.test(t)||Number(t)>100000)throw Error(n+': intero positivo');return Number(t);}
  function tripAndDdt(transport,ddt){
    var t=(sp().trasporti||[]).find(x=>String(x.numero)===String(transport));
    if(!t)throw Error('Trasporto non presente');
    var c=(S().consegne||[]).find(x=>x.ddt===ddt&&(t.consegne||[]).some(z=>String(z)===String(x.numero)));
    if(!c)throw Error('DDT non incluso nel trasporto');
    return {t,c};
  }
  function commit(fn){
    var s=S(),snapshot=JSON.parse(JSON.stringify(s));
    try{var out=fn();N().salva();return out;}
    catch(e){Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,snapshot);throw e;}
  }
  function cmr(i){
    var d=date(i.data),numero=str(i.numero,'Numero lettera CMR',70),
      mittente=str(i.mittente,'Mittente'),destinatario=str(i.destinatario,'Destinatario'),
      vettore=str(i.vettore,'Vettore'),origine=str(i.paeseOrigine,'Paese origine',2).toUpperCase(),
      arrivo=str(i.paeseDestinazione,'Paese destinazione',2).toUpperCase(),
      colli=qty(i.colli,'Numero colli'),massa=qty(i.massaKg,'Massa lorda kg'),
      ddt=str(i.ddt,'DDT'),transport=str(i.trasporto,'Trasporto'),
      note=str(i.descrizioneMerce,'Descrizione merce',400);
    if(!/^[A-Z]{2}$/.test(origine)||!/^[A-Z]{2}$/.test(arrivo)||origine===arrivo)
       throw Error('Paesi diversi in formato ISO 2 caratteri obbligatori');
    var match=tripAndDdt(transport,ddt);
    if(String(match.t.vettore)!==vettore)throw Error('Vettore diverso dal trasporto ERP');
    if((sp().cmr||[]).some(x=>x.numero===numero||x.ddt===ddt))throw Error('CMR già esistente per numero o DDT');
    return commit(function(){
      var s=S();s.sped=s.sped||{};
      var record={numero:numero,trasporto:transport,ddt:ddt,consegna:match.c.numero,
        mittente:mittente,destinatario:destinatario,vettore:vettore,data:d,
        paeseOrigine:origine,paeseDestinazione:arrivo,colli:colli,massaKg:massa,
        descrizioneMerce:note,stato:'bozza_didattica',firmato:false};
      (s.sped.cmr=s.sped.cmr||[]).push(record);
      return record;
    });
  }
  function adr(i){
    var d=date(i.data),rif=str(i.rif,'Riferimento trasporto'),
      responsabile=str(i.responsabile,'Responsabile della verifica'),
      esito=str(i.esito,'Esito',40),motivo=str(i.motivo,'Motivo',300),
      categoria=str(i.categoria,'Classificazione',20);
    var t=(sp().trasporti||[]).find(x=>String(x.numero)===rif);
    if(!t)throw Error('Trasporto associato non trovato');
    if(!['non_applicabile','da_valutare','richiede_specialista'].includes(esito))
      throw Error('Esito non valido: serve valutazione di personale qualificato');
    if(esito==='non_applicabile'&&categoria!=='MERCE_ORDINARIA')
      throw Error('La non applicabilità ADR richiede una classificazione ordinaria documentata');
    if(esito!=='non_applicabile'&&categoria==='MERCE_ORDINARIA')
      throw Error('Contraddizione fra rischio speciale e categoria ordinaria');
    if((sp().adrVerifiche||[]).some(x=>x.rif===rif&&x.data===d))
      throw Error('Verifica didattica già registrata per trasporto/data');
    return commit(function(){
      var s=S();s.sped=s.sped||{};
      var rec={rif:rif,data:d,responsabile:responsabile,esito:esito,categoria:categoria,
        motivo:motivo,autorizzazioneTrasporto:false,
        nota:'Valutazione preliminare didattica; richiede verifica normativa e personale abilitato.'};
      (s.sped.adrVerifiche=s.sped.adrVerifiche||[]).push(rec);return rec;
    });
  }
  root.W5_INTERNATIONAL=Object.freeze({cmr:cmr,adr:adr,report:function(){
    return {cmr:(sp().cmr||[]).slice(),adr:(sp().adrVerifiche||[]).slice()};
  }});
})(typeof window==='undefined'?globalThis:window);
