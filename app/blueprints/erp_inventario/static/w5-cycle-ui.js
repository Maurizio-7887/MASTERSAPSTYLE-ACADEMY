/* Warehouse 5.0 — inventory supervisor panel, intentionally opt-in.
 * Only uses IV4 for real inventory operations, never changes stock directly.
 */
(function(){
'use strict';
const host=document.getElementById('w5-cycle');
if(!host)return;
function node(tag,text){const e=document.createElement(tag);if(text!=null)e.textContent=String(text);return e;}
function field(name,title,type,required){
 const label=node('label');label.className='w5-cycle-field';
 label.appendChild(node('span',title));
 const x=type==='textarea'?node('textarea'):type==='select'?node('select'):node('input');
 x.name=name;if(type!=='textarea'&&type!=='select')x.type=type||'text';
 x.required=required!==false;
 if(x.type==='date')x.value='2027-01-15';
 label.appendChild(x);return label;
}
function form(title,config,action){
 const sec=node('section');sec.className='w5-cycle-card';
 sec.appendChild(node('h3',title));const f=node('form');f.dataset.action=action;f.className='w5-cycle-grid';
 config.forEach(c=>f.appendChild(field(...c)));
 const btn=node('button','Registra e verifica');btn.type='submit';f.appendChild(btn);sec.appendChild(f);
 return sec;
}
function select(label,choices){
 const w=field('classe',label,'select');const sel=w.querySelector('select');
 choices.forEach(([v,t])=>{let op=node('option',t);op.value=v;sel.appendChild(op);});
 return w;
}
const head=node('h2','Inventario ciclico 5.0 · supervisione e autorizzazioni');
host.appendChild(head);
host.appendChild(node('p','Gli articoli A, B e C vengono programmati in base alla rotazione. La conta è cieca; il motore IV4 registra fisicamente le differenze solo dopo approvazione.'));
const message=node('p','Inizia pianificando una classe ABC.');message.className='w5-cycle-msg';message.setAttribute('role','status');message.setAttribute('aria-live','polite');host.appendChild(message);
const panel=node('div');host.appendChild(panel);
const schedule=form('1 · Pianifica il conteggio',[
 ['classe','Classe ABC','select'],['data','Data pianificazione','date'],['addetto','Responsabile pianificazione','text'],
 ['tolleranza','Tolleranza di riconta (€)','number',false]],'create');
let options=schedule.querySelector('select[name="classe"]');
['A','B','C'].forEach(c=>{let o=node('option','Classe '+c);o.value=c;options.appendChild(o);});
panel.appendChild(schedule);
const latest=node('section');latest.className='w5-cycle-card';panel.appendChild(latest);
const docs=node('select');docs.id='w5-doc-select';latest.appendChild(node('h3','Seleziona documento per il lavoro'));latest.appendChild(docs);
const actions=node('div');panel.appendChild(actions);
const configs=[
 ['2 · Attiva e congela le ubicazioni','activate',[
  ['data','Data attivazione','date'],['operatore','Operatore responsabile','text']]],
 ['4 · Approvazione indipendente','approve',[
  ['data','Data approvazione','date'],['approvatore','Approvatore diverso dai contatori','text'],
  ['motivo','Motivazione ed evidenze','textarea']]],
 ['5 · Chiudi WMS LI20','close',[
  ['data','Data chiusura','date'],['operatore','Operatore autorizzato','text']]],
 ['6 · Contabilizza differenza LI21 / 711–712','post',[
  ['data','Data contabilizzazione','date'],['operatore','Operatore registrante','text']]]
];
configs.forEach(([title,action,inputs])=>{
 const f=form(title,inputs,action);actions.appendChild(f);
});
const countHolder=node('section');countHolder.className='w5-cycle-card';actions.insertBefore(countHolder,actions.children[1]);
function current(){return docs.value;}
function refresh(){
 let items=[];try{items=window.W5_CYCLE.list();}catch(e){message.textContent=e.message;return;}
 const old=docs.value;docs.replaceChildren();
 items.forEach(item=>{const o=node('option',item.numero+' · '+item.stato);o.value=item.numero;docs.appendChild(o);});
 if(items.some(x=>x.numero===old))docs.value=old;
 const d=items.find(x=>x.numero===docs.value);
 countHolder.replaceChildren();countHolder.appendChild(node('h3','3 · Conta cieca / riconta indipendente'));
 if(!d){countHolder.appendChild(node('p','Prima crea un documento di classe A, B o C.'));return;}
 const f=node('form');f.className='w5-cycle-grid';f.dataset.action='count';
 f.appendChild(field('data','Data conta','date'));f.appendChild(field('contatore','Nome dell’operatore che conta','text'));
 const raw=window.SD4&&window.SD4.N&&window.SD4.N.S||{};
 const original=(raw.wm&&raw.wm.inventari||[]).find(x=>x.numero===d.numero);
 const inProgress=['attivo','riconta'].includes(d.stato);
 const second=d.stato==='riconta';
 if(original&&inProgress){
   original.righe.forEach((r,k)=>{
     if(second&&!r.riconta)return;
     // Do not display book quantities: this is a blind count.
     f.appendChild(field('r'+k,'Ubicazione '+r.ubic+' · UdC '+(r.udc||'vuota')+' · '+(r.mat||'posizione vuota'),'number'));
     if(!r.mat)f.appendChild(field('m'+k,'Materiale trovato (solo se quantità maggiore di 0)','text',false));
   });
   const b=node('button',second?'Registra la riconta':'Registra la conta cieca');b.type='submit';f.appendChild(b);
 }else{
   f.appendChild(node('p','Il documento deve essere attivo. Se è già contato, procedi all’approvazione.'));
 }
 countHolder.appendChild(f);
 let summary=node('p','Stato: '+d.stato+' · Posizioni: '+d.righe+
  ' · Prima conta: '+(d.contatore||'non effettuata')+
  ' · Riconta: '+(d.contatore2||'non necessaria')+
  ' · Approvazione: '+(d.approved?d.approved.approvatore:'assente')+
  ' · LI21: '+(d.posted?'registrato':'non registrato'));
 countHolder.appendChild(summary);
 const audit=node('details');audit.appendChild(node('summary','Visualizza cronologia delle responsabilità'));
 (d.eventi||[]).forEach(e=>audit.appendChild(node('p',e.data+' · '+e.evento+' · '+e.attore)));
 countHolder.appendChild(audit);
}
docs.addEventListener('change',refresh);
host.addEventListener('submit',e=>{
 const form=e.target;if(!(form instanceof HTMLFormElement)||!form.dataset.action)return;
 e.preventDefault();
 const action=form.dataset.action;
 const v=Object.fromEntries(new FormData(form).entries());
 try{
  if(action!=='create'){
   if(!current())throw Error('Seleziona prima un documento');
   v.numero=current();
  }
  const x=window.W5_CYCLE[action](v);
  message.textContent='Operazione verificata e salvata. Documento '+(x.numero||v.numero)+'.';
  message.className='w5-cycle-msg w5-cycle-ok';
  refresh();
 }catch(err){
  message.textContent='Nessun avanzamento: '+err.message;
  message.className='w5-cycle-msg w5-cycle-error';
 }
});
refresh();
})();
