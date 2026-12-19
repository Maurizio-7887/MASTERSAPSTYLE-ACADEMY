/* MASTER CAMPUS WMS 5.0 — EPAL ledger (stand-alone ERP adapter).
 * Intended for the January V2 guided route once UI and permissions are wired.
 * Uses the SAME saved ERP state, not an invented second stock of merchandise.
 * All mutations validate a live transport & DDT before creating an EPAL debit.
 */
(function(root){
  'use strict';
  function N(){if(!root.SD4||!root.SD4.N)throw Error('Apri il gestionale integrato');return root.SD4.N;}
  function S(){return N().S;}
  function sp(){var s=S();if(!s.sped)s.sped={colli:[],trasporti:[]};return s.sped;}
  function list(){return sp().scambioPallet||[];}
  function serial(v){return String(v==null?'':v).trim();}
  function bounded(v,name,max){
    var s=serial(v).replace(',','.');
    if(!/^[1-9]\d*$/.test(s)||Number(s)>max)throw Error(name+': intero positivo massimo '+max);
    return Number(s);
  }
  function text(v,name,max){var s=serial(v);if(!s||s.length>(max||120))throw Error(name+': campo obbligatorio');return s;}
  function date(v){var s=serial(v);if(!/^\d{4}-\d\d-\d\d$/.test(s)||!Number.isFinite(Date.parse(s+'T00:00:00Z')))throw Error('Data YYYY-MM-DD obbligatoria');if(new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('Data non valida');return s;}
  function vettore(id){
    var v=text(id,'Vettore');
    var records=root.SP4&&root.SP4.VETTORI||{};
    if(!Object.prototype.hasOwnProperty.call(records,v))throw Error('Vettore non censito');
    return v;
  }
  function saldo(v){
    var rows=list().filter(x=>x.vettore===v);
    var out=rows.filter(x=>x.tipo==='uscita').reduce((n,r)=>n+r.qta,0);
    var back=rows.filter(x=>x.tipo==='rientro').reduce((n,r)=>n+r.qta,0);
    return {vettore:v,usciti:out,rientrati:back,daRientrare:out-back,movimenti:rows.length};
  }
  function commit(mutator){
    var s=S(),snapshot=JSON.parse(JSON.stringify(s));
    try{
      var result=mutator();
      N().salva();
      return result;
    }catch(error){
      Object.keys(s).forEach(k=>delete s[k]);
      Object.assign(s,snapshot);
      throw error;
    }
  }
  function duplicate(rif){return list().some(x=>x.rif===rif);}
  function uscita(i){
    var v=vettore(i.vettore),q=bounded(i.qta,'Numero EPAL',500),d=date(i.data),rif=text(i.rif,'Riferimento interscambio');
    if(duplicate(rif))throw Error('Riferimento EPAL già utilizzato');
    var trip=(sp().trasporti||[]).find(t=>String(t.numero)===serial(i.trasporto));
    if(!trip||trip.vettore!==v)throw Error('Seleziona un trasporto di questo vettore');
    var delivery=(S().consegne||[]).find(c=>c.ddt===serial(i.ddt)&&
      (trip.consegne||[]).some(id=>String(id)===String(c.numero)));
    if(!delivery)throw Error('Il DDT deve appartenere a una consegna caricata su questo trasporto');
    if(trip.data&&d<trip.data)throw Error('Data interscambio precedente al viaggio');
    return commit(function(){
      var r={id:'EPAL-'+String(list().length+1).padStart(5,'0'),tipo:'uscita',
        vettore:v,trasporto:String(trip.numero),ddt:delivery.ddt,consegna:delivery.numero,
        qta:q,data:d,rif:rif};
      sp().scambioPallet=(sp().scambioPallet||[]);sp().scambioPallet.push(r);
      return {movimento:r,saldo:saldo(v)};
    });
  }
  function rientro(i){
    var v=vettore(i.vettore),q=bounded(i.qta,'EPAL restituiti',500),d=date(i.data),rif=text(i.rif,'Documento di rientro');
    if(duplicate(rif))throw Error('Rientro già registrato');
    if(q>saldo(v).daRientrare)throw Error('EPAL restituiti superiori al saldo aperto del vettore');
    return commit(function(){
      var r={id:'EPAL-'+String(list().length+1).padStart(5,'0'),tipo:'rientro',vettore:v,
        qta:q,data:d,rif:rif};
      sp().scambioPallet=(sp().scambioPallet||[]);sp().scambioPallet.push(r);
      return {movimento:r,saldo:saldo(v)};
    });
  }
  function conferma(i){
    var v=vettore(i.vettore),d=date(i.data),by=text(i.verificatore,'Operatore responsabile',120),
        view=saldo(v);
    if(!view.movimenti)throw Error('Nessun movimento EPAL del vettore');
    return commit(function(){
      var registry=sp().saldoPallet=sp().saldoPallet||[];
      var rec={vettore:v,data:d,verificatore:by,usciti:view.usciti,rientrati:view.rientrati,
        daRientrare:view.daRientrare,confermato:true};
      if(registry.some(x=>x.vettore===v&&x.data===d))throw Error('Saldo vettore già confermato per questa data');
      registry.push(rec);
      return rec;
    });
  }
  function contestazione(i){
    var v=vettore(i.vettore),d=date(i.data),q=bounded(i.qta,'EPAL contestati',500),
        rif=text(i.rif,'Numero pratica'),motivo=text(i.motivo,'Motivo contestazione',400);
    if(q>saldo(v).daRientrare)throw Error('Non puoi contestare più EPAL del saldo dovuto');
    if((sp().contestazioniPallet||[]).some(x=>x.rif===rif))throw Error('Pratica già presente');
    return commit(function(){
      var registry=sp().contestazioniPallet=sp().contestazioniPallet||[];
      var rec={rif:rif,vettore:v,qta:q,data:d,motivo:motivo,stato:'aperta'};
      registry.push(rec);return rec;
    });
  }
  root.W5_EPAL=Object.freeze({saldo:saldo,uscita:uscita,rientro:rientro,
                              confermaSaldo:conferma,contestazione:contestazione});
})(typeof window==='undefined'?globalThis:window);
