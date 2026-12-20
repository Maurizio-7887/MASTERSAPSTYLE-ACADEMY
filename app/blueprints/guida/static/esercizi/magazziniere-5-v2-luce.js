/* Gennaio V2: solo destinazioni e selettori. Il briefing, i dati e i
 * validatori restano quelli del compositore. I nomi interni non sono mostrati. */
(function(root){
 'use strict';
 const E=root.MSA_ESERCIZIO;if(!E||E.codice!=='magazziniere-5-v2')return;
 const byId=id=>E.passi.find(p=>p.id==='w5v2-'+id);
 const form=(action,field)=>'form[data-action="'+action+'"] '+(field?'[name="'+field+'"]':'button[type="submit"]');
 const lab=(pref,field)=>'#'+pref+'-'+field;
 const btn=(pref,act)=>'[data-prefisso="'+pref+'"] [data-azione="'+(act||pref)+'"]';
 function collega(id,query,fields,submit){
  const p=byId(id);if(!p)throw Error('Passo non trovato: '+id);
  p.dove=Object.assign({},p.dove,{query:query});
  p.punti.forEach(d=>{
   if(fields[d.etichetta])d.sel=fields[d.etichetta];
   else if(d.modulo&&submit)d.sel=submit;
   else if(d.t==='pulsante'&&submit)d.sel=submit;
  });
 }
 function ops(id,kind,action,fields){const m={};Object.keys(fields).forEach(k=>m[k]=form(action,fields[k]));collega(id,{w5_lab:kind},m,form(action));}
 const check={Tipo:'tipo',Turno:'turno',Zona:'oggetto',Carrello:'oggetto',Ubicazione:'oggetto',Operatore:'operatore','Controlli osservati':'dettagli',Esito:'esito',Data:'data',Difetto:'difetti','Portata della cella':'portataKg','Carico più pesante previsto':'caricoKg'};
 ['safe01','safe02','safe03','safe04','safe05'].forEach(id=>ops(id,'safety','check',check));
 ops('safe06','safety','handover',{Autore:'autore',Ricevente:'ricevente',Note:'note',Data:'data'});
 ops('epal01','epal','uscita',{'Prima riga':'vettore','Seconda riga':'ddt',Data:'data'});
 ops('epal02','epal','rientro',{Vettore:'vettore','Numero EPAL':'qta',Riferimento:'rif',Data:'data'});
 ops('epal03','epal','confermaSaldo',{Vettore:'vettore','Verificato da':'verificatore',Data:'data'});
 ops('epal04','epal','contestazione',{Vettore:'vettore','EPAL contestati':'qta','Numero pratica':'rif',Motivo:'motivo',Data:'data'});
 ops('int01','international','cmr',{'Numero CMR':'numero','Trasporto e DDT':'trasporto',Mittente:'mittente',Destinatario:'destinatario',Vettore:'vettore',Paesi:'paeseOrigine','Colli e massa':'colli',Merce:'descrizioneMerce',Data:'data'});
 ops('int02','international','adr',{Trasporto:'rif',Responsabile:'responsabile',Esito:'esito',Classificazione:'categoria',Motivo:'motivo',Data:'data'});
 ops('cyc01','cycle','create',{Classe:'classe','Addetto alla pianificazione':'addetto',Tolleranza:'tolleranza',Data:'data'});
 collega('cyc02',{w5_lab:'cycle'},{Attiva:form('activate','operatore'),'Prima conta':form('count','contatore'),Riconta:form('count','contatore')},form('count'));
 collega('cyc03',{w5_lab:'cycle'},{Approvazione:form('approve','approvatore'),'Chiusura LI20':form('close','operatore'),'Registrazione LI21':form('post','operatore')},form('post'));
 collega('rep01',{vista:'reintegro'},{Ubicazione:lab('wpr','ubic'),'Materiale riservato':lab('wpr','mat'),Minimo:lab('wpr','minimo'),Massimo:lab('wpr','massimo')},btn('wpr'));
 collega('rep02',{vista:'reintegro'},{'Ubicazione da reintegrare':lab('wpc','ubic'),'Data operativa':lab('wpc','data')},btn('wpc'));
 collega('pod01',{vista:'tms'},{Trasporto:lab('tpl','vettore'),'Data partenza prevista':lab('tpl','data'),'Ora partenza':lab('tpl','ora'),'Sequenza delle fermate':lab('tpl','sequenza'),'Km delle tratte':lab('tpl','kmTratte'),Pulsanti:btn('tpl','sim')},btn('tpl','save'));
 collega('pod02',{vista:'tms'},{Evento:lab('tevt','tipo'),Fermata:lab('tevt','fermata'),Data:lab('tevt','data'),Ora:lab('tevt','ora')},btn('tevt','add'));
 collega('pod03',{vista:'tms'},{'POD di Beta':lab('tpod','consegna'),Poi:lab('tevt','tipo'),Rientro:lab('tevt','km')},btn('tpod','pod'));
 // Consultazione di una prova già registrata: non indicare un pulsante di scrittura.
 const pod04=byId('pod04');pod04.dove=Object.assign({},pod04.dove,{query:{vista:'tms'}});
 collega('pod05',{vista:'tms'},{Trasporto:lab('tcost','trasporto'),Vettore:lab('tcost','vettore'),Carburante:lab('tcost','carburante'),Pedaggi:lab('tcost','pedaggi'),Accessori:lab('tcost','accessori'),Data:lab('tcost','data'),Ora:lab('tcost','ora')},btn('tcost','close'));
 // I primi due passi sono verifiche di continuità, non ripetizioni dei preset V1.
 E.passi.slice(0,2).forEach(p=>{p.punti=p.campi.map(c=>({auto:true,t:'leggi',nome:c[0]+': '+c[1],serve:c[1]}));});
})(window);
