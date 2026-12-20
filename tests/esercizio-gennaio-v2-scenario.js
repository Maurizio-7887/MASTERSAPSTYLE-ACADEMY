// Gennaio V2 dal 04/01 al 31/01/2027 sullo stato reale di fine Dicembre: tutti gli 82 passi storici riscritti
// più i 9 passi nuovi di qualità e reso 122 che stanno nel flusso d'acquisto. Lanciato da tests/esercizio-gennaio-v2.js
const fs = require('fs'), path = require('path');
const T = require('./esercizio-gennaio-v2.js');
const {apri, fai, bene, motore, rfTutti, ok, S, lab, salva} = T;
const PF = T.PROFILO.p;
ok(T.PROFILO.r.length === 0, 'variante ' + T.VARIANTE + ' ammessa a Gennaio V2: ' + T.PROFILO.r.join(' | '));
const W = () => T.w();
const fatto = (id, m) => { const p = T.passi().find(x => x.id === id || x.titolo.indexOf(id) >= 0); ok(!!p, 'passo «' + id + '»'); if (p && p.fatto) ok(p.fatto({S: S()}), 'guida spuntata: ' + (m || p.titolo)); };
const nonAncora = (id) => { const p = T.passi().find(x => x.id === id || x.titolo.indexOf(id) >= 0); if (p && p.fatto) ok(!p.fatto({S: S()}), 'non ancora spuntato: ' + p.titolo); };
const invio = (id, v) => { const el = lab().querySelector('#' + id); el.value = v; el.dispatchEvent(new (W().KeyboardEvent)('keydown', {key: 'Enter', bubbles: true})); };
const vc = c => { let t = 0; S().registrazioni.forEach(r => r.righe.forEach(x => { if (x.conto === c) t += x.dareAvere === 'DARE' ? x.importo : -x.importo; })); return Math.round(t * 100) / 100; };

// ── composizione: 82 + 44 = 126 passi, numeri di Gennaio V2 ──
apri('erp_dati', 'avvio');
ok(W().MSA_ESERCIZIO.codice === 'magazziniere-5-v2' && T.passi().length === 126, 'guida V2 di 126 passi');
ok(!/BETA-350|DELTA-150|GAMMA-150|300 TR-PED/.test(JSON.stringify(T.passi().map(p => [p.titolo, p.campi, p.attesa]))), 'nessun numero del vecchio Gennaio nella guida V2');
const prima = JSON.parse(JSON.stringify(S()));
ok(S().giacenze.FERRO === PF.ferro && S().giacenze['TR-STD'] === 0 && S().wm.attivo, 'si parte dai saldi reali di Dicembre (' + PF.ferro + ' kg)');
const vc12 = vc('12');
// tutti i passi automatici del mese NON risultano fatti sullo stato di Dicembre
T.passi().filter(p => p.gennaioV2 && p.fatto).forEach(p => ok(!p.fatto({S: S()}), 'Dicembre da solo non spunta: ' + p.titolo));


// ── i testi della guida devono dire quello che il gestionale fa davvero ──
const it = (n, dec) => { const [i, d] = Number(n).toFixed(dec || 0).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d ? ',' + d : ''); };
const passo = q => T.passi().find(x => x.id === q || x.titolo.indexOf(q) >= 0);
const testoDi = p => [p.titolo, JSON.stringify(p.campi || ''), p.attesa || '', p.nota || ''].join(' ');
function dice(q, ...pezzi) { const p = passo(q); ok(!!p, 'passo «' + q + '»'); if (!p) return; pezzi.forEach(x => ok(testoDi(p).indexOf(x) >= 0, 'il testo di «' + p.titolo + '» deve dire «' + x + '» come il gestionale')); }
const regJan = tipo => S().registrazioni.filter(r => r.tipo === tipo && r.data >= '2027-01-01');
const dare = (r, c) => r.righe.filter(x => x.conto === c && x.dareAvere === 'DARE').reduce((a, x) => a + x.importo, 0);
{ // controlli statici su tutti i 126 passi
  const VIETATI = [/TR-PED/, /\b438\b/, /\b450 kg/, /\b350\b/, /150 transenne/, /\b7 colli/, /\b3 colli/, /\b10 compiti/, /10\/10 colli/, /BLOCCATO/, /W5_/, /S\[/, /4500000001/, /8000000[12]\b/, /60000001/, /UB001/, /01-05-1/, /2\.562/, /22\.785/, /Gennaio V1/, /\b500 pezzi/];
  const festivi = ['2027-01-01', '2027-01-06'];
  T.passi().forEach((p, i) => {
    const t = testoDi(p) + ' ' + (p.percorso || '');
    VIETATI.forEach(re => { if (re.test(t)) ok(false, 'passo ' + i + ' «' + p.titolo + '» contiene ancora «' + t.match(re)[0] + '»'); });
    if (i < 2) return;   // continuità e WMS: verifiche del server senza data operativa
    ok(/^\d\d\/01\/2027$/.test(p.data || ''), 'passo ' + i + ' «' + p.titolo + '» ha una data di Gennaio');
    if (p.data) { const [g, m, a] = p.data.split('/'), d = new Date(Date.UTC(+a, +m - 1, +g)), iso = d.toISOString().slice(0, 10);
      ok(d.getUTCDay() !== 0 && d.getUTCDay() !== 6 && !festivi.includes(iso), 'passo ' + i + ' «' + p.titolo + '» cade in un giorno lavorativo (' + p.data + ')');
      ok(iso < '2027-01-29', 'passo ' + i + ' «' + p.titolo + '» non usa il giorno dell’esame'); }
  });
}

// ── ordini clienti ──
apri('erp_vendite', 'ordini');
bene(fai('va', {cliente: 'C100', materiale: 'TR-STD', qta: '200', rif: 'BETA-GEN', data: '2027-01-05', consegna: '2027-01-15'}), 'VA01 Beta'); fatto('Beta ordina 200');
bene(fai('va', {cliente: 'C200', materiale: 'TR-ALTA', qta: '100', rif: 'DELTA-GEN', data: '2027-01-05', consegna: '2027-01-15'}), 'VA01 Delta'); fatto('Delta ordina 100');
bene(fai('va', {cliente: 'C300', materiale: 'TR-STD', qta: '80', rif: 'GAMMA-GEN', data: '2027-01-05', consegna: '2027-01-22'}), 'VA01 Gamma'); fatto('Gamma ordina 80');
// ── acquisto, qualità, reso 122, fattura ──
apri('erp_magazzino', 'scorte'); bene(fai('sm', {materiale: 'FERRO', minimo: '500', massimo: '3000'}), 'scorta minima'); fatto('Scorta minima del ferro');
apri('erp_acquisti', 'ordini'); nonAncora('ordina 3.000');
bene(fai('me', {fornitore: 'F100', materiale: 'FERRO', qta: '3000', prezzo: '1', data: '2027-01-05', consegna: '2027-01-07'}), 'ME21N'); fatto('ordina 3.000');
const oa = S().acquisti.slice(-1)[0].numero;
apri('erp_qualita', 'piani'); bene(fai('qcfg', {materiale: 'FERRO', attivo: 'si', modo: 'fisso', n: '5', ac: '0', giorni: '2', data: '2027-01-05'}, 'cfg'), 'QP01 piano operativo'); fatto('w5v2-qm01');
apri('erp_acquisti', 'entrate'); bene(fai('mi', {ordine: oa, ddt: 'DDT-AU-0107', lotto: 'COL-0107', danneggiati: '100', danno: 'tubi piegati nel trasporto', data: '2027-01-07'}), 'MIGO 101 con lotto QM'); fatto('w5v2-qm02');
const lq = S().qm.lotti.slice(-1)[0].numero;
apri('erp_qualita', 'lotti'); bene(fai('rs', {lotto: lq, data: '2027-01-07', esaminati: '5', c_DIAM: '20;20,1;19,9;20;20', c_SPES: '2;2;2,1;2;2', c_CERT: 'si;si;si;si;si', c_VIS: 'si;si;si;no;si', operatore: 'Laura (qualità)', costo: '0'}, 'rs'), 'risultati'); fatto('w5v2-qm03');
apri('erp_qualita', 'decisione'); bene(fai('ud', {lotto: lq, data: '2027-01-07', codice: 'RP', rifiutata: '100', motivo: 'tubi piegati nel trasporto', cernita: 'cernita integrale dei fasci: 100 kg piegati, resto conforme'}, 'ud'), 'QA11 rifiuto parziale'); fatto('w5v2-qm04');
rfTutti('2027-01-07', 'PUTAWAY', 3); fatto('w5v2-qm05');
apri('erp_qualita', 'decisione');
motore(() => W().QM4.sqApri({lotto: lq, qta: '100', movimento: '122', esito: 'rimborso', data: '2027-01-08', scadenza: '2027-01-15', motivo: 'tubi piegati: reso al fornitore', autorizzazione: 'RMA AU-0107'}), 'pratica di reso 122'); fatto('w5v2-ret01');
rfTutti('2027-01-08', 'RESO', 1); fatto('w5v2-ret02');
apri('erp_qualita', 'decisione'); const sq = W().QM4.sqCasi().slice(-1)[0].id;
motore(() => W().QM4.sqDDT({pratica: sq, data: '2027-01-08', ddt: 'DR-2027-001'}), 'DDT di reso'); fatto('w5v2-ret03');
motore(() => W().QM4.sqSpedisci({pratica: sq, data: '2027-01-08'}), 'uscita 122'); fatto('w5v2-ret04');
dice('MIRO', '3.608,76'); ok(S().giacenze.FERRO === PF.dopoReso, 'ferro dopo il reso: ' + PF.dopoReso + ' kg');
fatto('il ricevimento è vuoto'); fatto('Avviso qualità Q2');
apri('erp_acquisti', 'fatture'); bene(fai('mr', {ordine: oa, rif: 'FR-2027-014', qta: '2900', prezzo: '1,02', accetta: true, data: '2027-01-08'}), 'MIRO 2.900 kg'); fatto('MIRO');
// ── produzione ──
apri('erp_produzione', 'ordini');
bene(fai('co', {materiale: 'TR-STD', qta: '280', data: '2027-01-08', fine: '2027-01-13'}), 'CO01 TR-STD'); nonAncora('CO01: ordini di produzione');
bene(fai('co', {materiale: 'TR-ALTA', qta: '100', data: '2027-01-08', fine: '2027-01-13'}), 'CO01 TR-ALTA'); fatto('CO01: ordini di produzione');
const [os, oal] = S().produzione.slice(-2).map(o => o.numero);
apri('erp_magazzino', 'compiti'); bene(fai('sg', {ordine: os, data: '2027-01-08'}), 'staging TR-STD'); bene(fai('sg', {ordine: oal, data: '2027-01-08'}), 'staging TR-ALTA'); fatto('approvvigiona la linea');
ok(W().WM4.aperti()[0].da === PF.ubic, 'lo staging parte dalla catasta delle colate più vecchie');
{ const st = S().wm.compiti.filter(t => t.tipo === 'STAGING' && t.creato >= '2027'); dice('porta il ferro a bordo linea', it(st.reduce((a, t) => a + t.qta, 0)) + ' kg', ...st.map(t => t.da + ' ').filter((v, i, a) => a.indexOf(v) === i)); }
rfTutti('2027-01-08', 'STAGING'); fatto('porta il ferro a bordo linea');
apri('erp_produzione', 'avanzamento'); bene(fai('pr', {ordine: os, kg: '2240', data: '2027-01-08'}), '261 TR-STD'); bene(fai('pr', {ordine: oal, kg: '1000', data: '2027-01-08'}), '261 TR-ALTA'); fatto('preleva 2.240'); regJan('PRELIEVO_261').forEach(r => dice('preleva 2.240', it(dare(r, '70'))));
for (const [nome, d, ore] of [['Taglio', '2027-01-11', 70], ['Piegatura', '2027-01-12', 56], ['Saldatura', '2027-01-12', 112]]) {
  apri('erp_produzione', 'avanzamento');
  bene(fai('cf', {ordine: os, fase: nome, attrezzaggio: '0', ore: String(ore), qta: '280', data: d}), 'CO11N ' + nome + ' TR-STD');
  if (nome === 'Saldatura') { nonAncora('Saldatura delle TR-STD'); bene(fai('cf', {ordine: oal, attrezzaggio: '3', ore: '95', data: d}), 'CO11N unica TR-ALTA'); fatto('Saldatura delle TR-STD'); }
  else fatto('fase ' + nome + ' delle TR-STD');
}
apri('erp_produzione', 'avanzamento'); bene(fai('en', {ordine: os, data: '2027-01-13'}), '101 TR-STD'); bene(fai('en', {ordine: oal, data: '2027-01-13'}), '101 TR-ALTA'); fatto('versa a magazzino 280'); regJan('ENTRATA_PRODUZIONE').forEach(r => dice('versa a magazzino 280', it(dare(r, '13'))));
regJan('CONFERMA').forEach(r => { const f = (r.descrizione.match(/fase (\w+)/) || [])[1]; dice(f && !/Saldatura/.test(f) ? 'fase ' + f + ' delle TR-STD' : 'Saldatura delle TR-STD', it(dare(r, '72'))); });
rfTutti('2027-01-13', 'PUTAWAY', 8); fatto('8 pallet');
dice('8 pallet', String(S().giacenze.FERRO) + ' kg'); ok(S().giacenze['TR-STD'] === 280 && S().giacenze['TR-ALTA'] === 100 && S().giacenze.FERRO === PF.dopoProd, 'dopo la produzione: 280 TR-STD, 100 TR-ALTA, ' + PF.dopoProd + ' kg di ferro');
ok(!S().wm.quant.some(q => q.qta > 0 && PF.lotti.map(l => l.lotto).includes(q.lotto)), 'le colate di Dicembre sono state consumate per prime');
// ── movimenti interni ──
apri('erp_magazzino', 'bloccato'); const alta = S().wm.quant.find(q => q.mat === 'TR-ALTA' && q.qta > 0).udc;
bene(fai('bl', {udc: alta, qta: '', motivo: 'pallet urtato dal carrello, da controllare', data: '2027-01-13'}), 'blocco 344'); fatto('Blocca un pallet di TR-ALTA');
rfTutti('2027-01-13', 'BLOCCO', 1); fatto('porta il pallet in quarantena');
apri('erp_magazzino', 'bloccato'); bene(fai('dq', {udc: alta, motivo: 'imballo integro, merce buona', data: '2027-01-13'}, 'sb'), 'sblocco 343'); fatto('sblocca il pallet');
rfTutti('2027-01-13', 'PUTAWAY', 1); fatto('rimetti a scaffale il pallet sbloccato');
apri('erp_magazzino', 'compiti'); const u30 = S().wm.quant.find(q => q.mat === 'TR-STD' && q.qta === 30).udc;
bene(fai('tr', {udc: u30, a: '03-04-1', motivo: 'riordino della corsia 01', data: '2027-01-13'}), 'LT10'); fatto('sposta il pallet da 30');
rfTutti('2027-01-13', 'TRASF', 1); fatto('conferma lo spostamento');
apri('erp_innovazione', 'slotting'); bene(fai('sl', {data: '2027-01-13'}), 'slotting'); fatto('Slotting');
S().wm.compiti.filter(t => t.tipo === 'TRASF' && /slotting/.test(t.motivo || '') && t.creato >= '2027').forEach(t => dice('Slotting', t.a));
rfTutti('2027-01-13', 'TRASF'); fatto('trasferimenti dello slotting');
// ── ondate: Beta e Delta ──
apri('erp_innovazione', 'ondate'); bene(fai('mo', {ondate: 'si', crossDock: 'no'}), 'ondate attive'); fatto('Attiva il prelievo a ondate');
const og = r => S().ordini.find(o => o.rif === r).numero;
apri('erp_vendite', 'consegne'); bene(fai('vl', {ordine: og('BETA-GEN'), data: '2027-01-14'}), 'VL Beta'); fatto('consegna per Beta');
bene(fai('vl', {ordine: og('DELTA-GEN'), data: '2027-01-14'}), 'VL Delta'); fatto('consegna per Delta');
apri('erp_innovazione', 'ondate'); bene(fai('on', {data: '2027-01-14'}), 'ondata'); fatto('Rilascia l’ondata');
dice('Rilascia l’ondata', S().wm.ondateRilasciate.slice(-1)[0].compiti.length + ' compiti PICK'); rfTutti('2027-01-14', 'PICK', 6); fatto('preleva i 6 pallet');
const cons = r => S().consegne.find(c => c.ordine === og(r)).numero;
apri('erp_spedizione', 'imballi');
bene(fai('ib', {imballo: 'EUR', lung: '120', larg: '80', alt: '15', tara: '25', portata: '1000', impilabile: 'si', sopra: '700'}), 'misure EUR');
bene(fai('rc', {materiale: 'TR-STD', imballo: 'EUR', pezzi: '50', alt: '125'}), 'regola TR-STD'); bene(fai('rc', {materiale: 'TR-ALTA', imballo: 'EUR', pezzi: '50', alt: '140'}), 'regola TR-ALTA'); fatto('quante transenne per collo');
apri('erp_spedizione', 'imballo'); bene(fai('im', {consegna: cons('BETA-GEN'), imballo: 'EUR', perCollo: '50', data: '2027-01-14'}), 'imballo Beta'); fatto('Imballa Beta');
bene(fai('im', {consegna: cons('DELTA-GEN'), imballo: 'EUR', perCollo: '50', data: '2027-01-14'}), 'imballo Delta'); fatto('Imballa Delta'); dice('Imballa Beta', S().sped.colli.filter(c => c.consegna === cons('BETA-GEN')).length + ' colli'); dice('Imballa Delta', S().sped.colli.filter(c => c.consegna === cons('DELTA-GEN')).length + ' colli');
apri('erp_spedizione', 'trasporti'); bene(fai('vt', {consegne: cons('BETA-GEN') + ', ' + cons('DELTA-GEN'), vettore: 'V10', targa: 'AB123CD', autista: 'Mario Esempio', porto: 'franco', data: '2027-01-15'}), 'VT01N'); fatto('un camion per le due consegne');
const tr = S().sped.trasporti.slice(-1)[0].numero;
apri('erp_spedizione', 'piano'); { const m = W().SP4.calcolaPiano({trasporto: tr, veicolo: 'MOTRICE', criterio: 'fermate'}), f = W().SP4.calcolaPiano({trasporto: tr, veicolo: 'FURGONE', criterio: 'fermate'});
  ok(m.kpi.caricati === 6 && m.kpi.posti === 4 && m.kpi.pile === 2 && f.kpi.caricati === 1, 'piano: motrice 6 colli in 4 posti, furgone 1 collo'); }
bene(fai('ps', {trasporto: tr, veicolo: 'MOTRICE', criterio: 'fermate'}), 'piano di carico'); fatto('quale camion');
for (const x of S().sped.colli.filter(c => c.consegna === cons('BETA-GEN'))) { apri('erp_magazzino', 'rf'); lab().querySelector('.rf-schede button[data-s="carico"]').click(); lab().querySelector('#rf-data').value = '2027-01-15'; invio('rf-sscc', x.sscc); salva(); }
fatto('RF Carico');
apri('erp_innovazione', 'rfid'); bene(fai('rf', {trasporto: tr, data: '2027-01-15'}), 'varco RFID'); fatto('Varco RFID');
apri('erp_spedizione', 'trasporti'); bene(fai('pt', {trasporto: tr, data: '2027-01-15'}), 'partenza 601'); fatto('Partenza: uscita merci'); regJan('USCITA_MERCI').forEach(r => dice('Partenza: uscita merci', it(dare(r, '41'))));
apri('erp_vendite', 'fatture'); bene(fai('vf', {consegna: cons('BETA-GEN'), data: '2027-01-15'}), 'VF01 Beta'); fatto('fattura Beta');
// ── resi ──
apri('erp_vendite', 'resi'); bene(fai('re', {fattura: S().fatture.slice(-1)[0].numero, qta: '10', motivo: 'transenne con saldatura difettosa', data: '2027-01-18'}), 'reso cliente'); fatto('rende 10 transenne');
apri('erp_vendite', 'resi'); bene(fai('er', {reso: S().ordini.filter(o => o.tipo === 'RE').slice(-1)[0].numero, data: '2027-01-19'}), 'entrata 651'); fatto('Entrata del reso');
rfTutti('2027-01-19', 'PUTAWAY', 1); fatto('metti a posto il reso');
apri('erp_magazzino', 'bloccato'); const ur = S().wm.quant.find(q => q.mat === 'TR-STD' && q.qta === 10).udc;
bene(fai('bl', {udc: ur, qta: '', motivo: 'reso cliente: saldature difettose', data: '2027-01-19'}), 'blocco reso'); fatto('Blocca il reso');
rfTutti('2027-01-19', 'BLOCCO', 1); fatto('porta il reso in quarantena');
apri('erp_magazzino', 'bloccato'); bene(fai('dq', {udc: ur, motivo: 'saldature non riparabili', data: '2027-01-19'}, 'ro'), 'rottamazione 555'); fatto('Rottama il reso'); dice('Rottama il reso', it(dare(regJan('ROTTAMAZIONE')[0], '69')) + ' €');
// ── Gamma ──
apri('erp_innovazione', 'ondate'); bene(fai('mo', {ondate: 'no', crossDock: 'no'}), 'ondate spente');
apri('erp_vendite', 'consegne'); bene(fai('vl', {ordine: og('GAMMA-GEN'), data: '2027-01-20'}), 'VL Gamma'); fatto('Spegni le ondate');
rfTutti('2027-01-20', 'PICK', 2); fatto('preleva i 2 pallet di Gamma');
apri('erp_spedizione', 'imballo'); bene(fai('im', {consegna: cons('GAMMA-GEN'), imballo: 'EUR', perCollo: '50', data: '2027-01-20'}), 'imballo Gamma'); fatto('Imballa Gamma');
apri('erp_spedizione', 'trasporti'); bene(fai('vt', {consegne: cons('GAMMA-GEN'), vettore: 'V20', targa: 'CD456EF', autista: 'Luca Esempio', porto: 'assegnato', data: '2027-01-21'}), 'VT Gamma');
const tg = S().sped.trasporti.slice(-1)[0].numero;
for (const x of S().sped.colli.filter(c => c.consegna === cons('GAMMA-GEN'))) { apri('erp_spedizione', 'trasporti'); bene(fai('ca', {sscc: x.sscc, data: '2027-01-21'}), 'carico da scrivania'); }
fatto('carico da scrivania');
apri('erp_spedizione', 'trasporti'); bene(fai('pt', {trasporto: tg, data: '2027-01-21'}), 'partenza Gamma'); fatto('Partenza di Gamma'); dice('Partenza di Gamma', it(dare(regJan('USCITA_MERCI').slice(-1)[0], '41'))); dice('Imballa Gamma', S().sped.colli.filter(c => c.consegna === cons('GAMMA-GEN')).length + ' colli');
ok(S().giacenze['TR-STD'] === 0 && S().giacenze['TR-ALTA'] === 0, 'tutte le transenne spedite');
// ── deposito esterno ──
apri('erp_magazzino', 'depositi'); bene(fai('ub', {da: 'W100', materiale: 'SL-TAGLIO', qta: String(PF.kitW100), data: '2027-01-25', consegna: '2027-01-26'}), 'UB kit SL-TAGLIO'); fatto(PF.kitW100 + ' kit SL-TAGLIO');
rfTutti('2027-01-25', 'DEPOSITO', 1); fatto('preleva il pallet per il deposito');
const ubn = S().wm.trasferimenti.slice(-1)[0].numero;
apri('erp_magazzino', 'depositi'); bene(fai('us', {trasferimento: ubn, data: '2027-01-25'}), 'uscita 351'); fatto('il camion parte');
{ const v = W().WM4.perLuogo().find(x => x.mat === 'SL-TAGLIO'); ok(v.w100 === 0 && v.viaggio === PF.kitW100 && v.d200 === PF.kitD200, 'SL-TAGLIO: kit a D200 + kit sul camion'); }
apri('erp_magazzino', 'depositi'); bene(fai('er', {trasferimento: ubn, qta: '', data: '2027-01-26'}), 'entrata 101 al deposito'); fatto('Entrata 101 al deposito');
// ── inventario ──
apri('erp_inventario', 'documenti'); bene(fai('in', {tipo: 'ubicazioni', selezione: 'F-01, F-03, ' + PF.ubicKit, tolleranza: '10', data: '2027-01-27'}), 'LI01N'); fatto('LI01N'); ok(S().wm.inventari[S().wm.inventari.length - 1].righe.map(r => r.ubic + ':' + r.libro).join(' ') === 'F-01:0 F-03:' + PF.dopoProd + ' ' + PF.ubicKit + ':0', 'documento d’inventario come dice la guida');
const di = S().wm.inventari.length - 1;
apri('erp_inventario', 'documenti'); fai('ia', {data: '2027-01-27'}); fatto('Attiva l’inventario');
apri('erp_magazzino', 'rf'); lab().querySelector('.rf-schede button[data-s="inventario"]').click(); invio('rf-inv', 'F-01');
{ const d = S().wm.inventari[di]; d.righe.forEach((r, k) => { const c = lab().querySelector('#rf-c' + k); if (c) c.value = String(r.libro); }); lab().querySelector('#rf-conta').click(); salva(); }
fatto('RF Inventario');
apri('erp_inventario', 'documenti'); { const d = S().wm.inventari[di], v = {contatore: 'Allievo'}; d.righe.forEach((r, k) => { if (r.conta1 == null) v['r' + k] = r.ubic === 'F-03' ? String(PF.conta) : '0'; }); bene(fai('ic', v), 'LI11N'); }
fatto('mancano 12 kg');
apri('erp_inventario', 'documenti'); { const d = S().wm.inventari[di], v = {contatore: 'Secondo operatore'}; d.righe.forEach((r, k) => { if (r.riconta) v['r' + k] = String(PF.conta); }); bene(fai('ic', v), 'LI14'); }
fatto('LI14');
apri('erp_inventario', 'documenti'); fai('ix', {data: '2027-01-27'}); fatto('LI20');
const d65 = vc('65'); apri('erp_inventario', 'differenze'); bene(fai('rg', {data: '2027-01-27'}), 'LI21'); fatto('LI21'); dice('LI21', it(dare(regJan('DIFFERENZA_INVENTARIO')[0], '65'), 2) + ' €');
ok(Math.abs(vc('65') - d65 - 11.4) < 0.006, 'differenza inventariale di Gennaio 11,40 €');
// ── fine mese ──
ok(S().giacenze.FERRO === PF.conta && Math.abs((vc('12') - vc12) - (PF.conta - PF.ferro) * 0.95) < 0.006, 'ferro ' + PF.conta + ' kg a costo standard');
{ const f = W().WM4.scorte().find(x => x.mat === 'FERRO'); ok(f.stato === 'riordina' && f.proposta === PF.proposta, 'ferro sotto scorta: proposta ' + PF.proposta + ' kg'); dice('il ferro è sotto il minimo', it(f.proposta) + ' kg'); dice('quadratura scorte', 'FERRO ' + S().giacenze.FERRO); }
ok(W().WM4.quadratura().every(x => x.ok), 'IM = WMS a fine mese');
{ const t = S().registrazioni.reduce((v, r) => { r.righe.forEach(x => v[x.dareAvere] += x.importo); return v; }, {DARE: 0, AVERE: 0}); ok(Math.abs(t.DARE - t.AVERE) < 0.006, 'libro giornale in quadratura'); }
apri('erp_dati', 'avvio');
T.passi().filter(p => p.gennaioV2 && p.fatto).forEach(p => ok(p.fatto({S: S()}), 'a fine mese è spuntato: ' + p.titolo));
const out = process.env.MSA_GENNAIO_V2_FINALE;
if (out) fs.writeFileSync(out, JSON.stringify({prima, dopo: S()}));
const {controlli, errori} = T.fine();
console.log((errori ? '✗ ' : '✓ ') + 'Gennaio V2 dai saldi reali di Dicembre [' + T.VARIANTE + ']: ' + controlli + ' controlli, ' + errori + ' errori');
process.exit(errori ? 1 : 0);
