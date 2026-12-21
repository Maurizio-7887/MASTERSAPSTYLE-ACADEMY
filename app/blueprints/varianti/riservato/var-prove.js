/* Prove finali: testo E SOLUZIONI. Questo file NON è servito al browser (sta fuori da static).
   tests/genera-varianti-attesi.js ne ricava attesi.json (soluzioni, lette solo dal server) e
   static/var-prove.js (documenti e caselle, senza risultati). Dopo una modifica rilanciare il generatore. */
(function(){
'use strict';var C=window.VAR_CATALOGO,D=C.D,A=C.A,f=C.f,I=C.iva,pc=C.percento,p=C.p,r=C.r;
function op(id,t,data,tc,cosa,dati,campi,rows,extra){return Object.assign({id:id,titolo:t,data:data,tcode:tc,cosa:cosa,dati:dati,campi:campi,righe:rows},extra||{});}
// Prove distinte: documenti inediti, nessun campo precompilato, soluzioni nascoste fino a chiusura.
function prova(n,gruppo,t,brief,partenza,ops,controlli,extra){return C.aggiungi(Object.assign({n:n,gruppo:gruppo,prova:true,titolo:'Prova · '+t,briefing:brief,partenza:partenza,ops:ops,controlli:controlli,livello:'PROVA IN AUTONOMIA'},extra||{}));}
var base=1500,riv=pc(base,'rivalsa'),iv=pc(base+riv,'ivaOrdinaria'),tot=base+riv+iv,rit1=pc(base+riv,'ritenuta'),forf=900+p('bollo');
prova(57,'casi','Due professionisti, profili diversi','Riconosci le due fatture, registra e paga, poi versa le ritenute dovute.',
 [['F-EX57A','Grafico ordinario gestione separata, compenso 1.500, rivalsa facoltativa 4% esposta, IVA ordinaria.'],['F-EX57B','Grafica RF19 forfettaria 900, bollo 2 riaddebitato; nessuna cassa.']],
 [op('a','Registra fattura A','2027-09-01','FB60','Riconosci profilo e basi.',[['F-EX57A','1.500; rivalsa INPS 4%; IVA 22%.']],[f('profilo','Profilo','GS-R','Gestione separata con rivalsa.'),f('base','Base IVA',base+riv,'Compenso e rivalsa.'),f('iva','IVA',iv,'Base IVA.'),f('totale','Totale',tot,'Base+IVA.')],[D('54',base+riv),D('14',iv),A('20',tot)]),
 op('b','Registra fattura B','2027-09-02','FB60','Profilo diverso.',[['F-EX57B','RF19; 900; bollo 2.']],[f('profilo','Profilo','FORF-0','Forfettario senza rivalsa.'),f('natura','Natura','N2.2','Forfettario.'),f('totale','Totale',forf,'Bollo riaddebitato.')],[D('54',900),D('87',p('bollo')),A('20',forf)]),
 op('pag','Paga entrambe le distinte','2027-09-20','F-53','Trattenute corrette nei due regimi.',[['Distinta','Pagamenti A e B']], [f('ritA','Ritenuta A',rit1,'Base compenso+rivalsa.'),f('ritB','Ritenuta B',0,'RF19.'),f('netA','Netto A',tot-rit1,'Lordo−ritenuta.'),f('netB','Netto B',forf,'Intero totale.')],[D('20',tot+forf),A('29.10',rit1),A('10',tot-rit1+forf)]),
 op('f24','Versa la ritenuta dovuta','2027-10-18','F24','Saldo dei debiti.',[['F24','Solo ritenute realmente dovute']],[f('importo','F24',rit1,'Ritenuta fattura A.')],[D('29.10',rit1),A('10',rit1)])],[['20',0,'Debiti','Chiusi'],['29.10',0,'Erario','Chiuso']]);
var v58=pc(1800,'ivaOrdinaria'),a58=pc(500,'ivaOrdinaria');
prova(58,'iva','Vendita, acquisto e liquidazione','Classifica i documenti del mese e riconcilia la liquidazione senza guida.',
 [['V-58','Vendita 1.800 + IVA ordinaria, incasso immediato.'],['A-58','Acquisto 500 + IVA interamente detraibile, pagamento immediato.']],
 [op('v','Registra vendita','2027-09-01','VF01','Leggi documento.',[['Vendita','1.800 + IVA 22%']],[f('iva','IVA vendite',v58,'Base × aliquota.'),f('totale','Incasso',1800+v58,'Base+IVA.')],[D('10',1800+v58),A('40',1800),A('21',v58)],{iva:[I('vendite','TD01','',1800,v58,0,p('ivaOrdinaria'))]}),
 op('a','Registra acquisto','2027-09-10','FB60','Leggi documento.',[['Acquisto','500 + IVA 22%']],[f('iva','IVA acquisti',a58,'Base × aliquota.'),f('pagamento','Pagamento',500+a58,'Base+IVA.')],[D('54',500),D('14',a58),A('10',500+a58)],{iva:[I('acquisti','TD01','',500,a58,a58,p('ivaOrdinaria'))]}),
 op('liq','Liquida il mese','2027-10-18','F24','Riconcilia saldi.',[['Registri','Documento V-58 e A-58']],[f('saldo','Versamento netto',v58-a58,'Debito−credito.')],[D('21',v58),A('14',a58),A('10',v58-a58)])],[['14',0,'IVA credito','Chiusa'],['21',0,'IVA debito','Chiusa']]);
var pos=980,com=pc(pos,'commissionePOS');
prova(59,'banca','Estratto gestore e rimborso socio','Concilia incasso POS già registrato e rimborso di finanziamento infruttifero preesistente.',
 [['Saldo apertura','Credito acquirer 980, debito soci 2.000.'],['Estratto','Accredito POS al netto di 1%; bonifico socio 2.000.']],
 [op('pos','Riconcilia accredito POS','2027-11-02','F-28','Concilia contabile.',[['Estratto','980 lordo, commissione 1%']],[f('commissione','Oneri',com,'980 × 1%.'),f('netto','Accredito',pos-com,'Lordo−commissione.')],[D('10',pos-com),D('58',com),A('11.40',pos)]),
 op('socio','Rimborsa finanziamento','2027-11-15','F-53','Chiudi debito finanziario.',[['Distinta','2.000']],[f('importo','Rimborso',2000,'Saldo debito.')],[D('37.20',2000),A('10',2000)])],[['37.20',0,'Debito socio','Chiuso'],['11.40',0,'Credito acquirer','Chiuso']],{aperturaRighe:[D('11.40',980),D('30',1020),A('37.20',2000)]});
prova(60,'personale','Nota spese e saldo TFR','Registra due documenti diversi del personale.',
 [['Nota spese','Spese 280, anticipo da apertura 100.'],['Prospetto TFR','Fondo 2.000; liquidazione integrale, ritenuta determinata 400.']],
 [op('nota','Registra nota e paga residuo','2027-10-03','FB50','Concilia anticipo.',[['Nota','Spese 280, anticipo 100.']],[f('residuo','Netto nota',180,'280−100.')],[D('54.40',280),A('09.40',100),A('10',180)]),
 op('tfr','Rileva e paga netto TFR','2027-10-15','FB50 · F-53','Leggi prospetto.',[['Prospetto','Lordo 2.000, ritenuta 400.']],[f('netto','Netto TFR',1600,'2.000−400.')],[D('31',2000),A('10',1600),A('29',400)]),
 op('f24','Versa saldo Erario','2027-11-16','F24','Chiudi debito.',[['F24','Ritenuta da prospetto']],[f('vers','Importo',400,'Ritenuta stabilita.')],[D('29',400),A('10',400)])],[['31',0,'Fondo','Chiuso'],['09.40',0,'Anticipo','Chiuso'],['29',0,'Erario','Chiuso']],{aperturaRighe:[D('09.40',100),D('30',1900),A('31',2000)]});
prova(61,'cespiti','Intervento e quota ammortamento','Leggi fattura di miglioramento e piano rivisto.',
 [['Scheda','Costo 12.000, fondo 3.000; intervento incrementativo 3.000 + IVA, vita residua 3 anni.']],
 [op('cap','Capitalizza il lavoro','2027-01-02','F-90','Aggiorna costo.',[['Fattura','3.000 + IVA 22%']],[f('costo','Nuovo costo storico',15000,'12.000+3.000.'),f('iva','IVA detraibile',660,'3.000 × 22%.')],[D('01',3000),D('14',660),A('20',3660)],{cespite:{bene:'EX-61',costo:15000,fondo:3000,svalutazione:0,residuo:12000},iva:[I('acquisti','TD01','',3000,660,660,p('ivaOrdinaria'))]}),
 op('pag','Paga fattura','2027-02-01','F-53','Chiudi debito.',[['Contabile','Fattura intervento']],[f('pag','Pagamento',3660,'Lordo fattura.')],[D('20',3660),A('10',3660)]),
 op('amm','Registra nuova quota','2027-12-31','AFAB','Valore netto e vita residua.',[['Perizia','3 anni residui']],[f('quota','Quota annua',4000,'12.000/3.')],[D('50',4000),A('02',4000)],{cespite:{bene:'EX-61',costo:15000,fondo:7000,svalutazione:0,residuo:8000}})],
 [['01',15000,'Costo','Aggiornato'],['02',-7000,'Fondo','Aggiornato']],{aperturaRighe:[D('01',12000),A('02',3000),A('30',9000)]});
prova(62,'bilancio','Fondo rischi e fattura da ricevere','Registra due assestamenti e riconcilia i saldi.',
 [['Parere legale','Rischio probabile stimato 2.500.'],['Verbale servizio','Servizio ricevuto 1.800, fattura non ancora pervenuta.']],
 [op('fondo','Registra fondo rischi','2027-12-31','FB50','Leggi parere.',[['Parere','Stima 2.500']],[f('fondo','Accantonamento',2500,'Stima.')],[D('89.40',2500),A('39.60',2500)]),
 op('ass','Registra servizio maturato','2027-12-31','FB50','Leggi verbale.',[['Verbale','1.800']] ,[f('costo','Competenza',1800,'Servizio ricevuto.')],[D('54',1800),A('22',1800)]),
 op('fatt','Registra fattura di gennaio','2028-01-08','FB60','Collega il documento.',[['Fattura','1.800 + IVA 22%']],[f('iva','IVA',396,'1.800 × 22%.'),f('totale','Debito fornitore',2196,'Base+IVA.'),f('nuovo','Nuovo costo',0,'Competenza già contabilizzata.')],[D('22',1800),D('14',396),A('20',2196)],{iva:[I('acquisti','TD01','',1800,396,396,p('ivaOrdinaria'))]})],
 [['39.60',-2500,'Fondo rischi','Rischio ancora aperto'],['22',0,'Fatture da ricevere','Stornate'],['54',1800,'Costo','Una volta sola']]);
})();
