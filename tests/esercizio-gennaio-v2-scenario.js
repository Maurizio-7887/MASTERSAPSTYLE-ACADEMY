// Gennaio V2 dal 04/01 al 31/01/2027 sullo stato reale di fine Dicembre: tutti gli 82 passi storici riscritti
// più i 9 passi nuovi di qualità e reso 122 che stanno nel flusso d'acquisto. Lanciato da tests/esercizio-gennaio-v2.js
const fs = require('fs'), path = require('path');
const T = require('./esercizio-gennaio-v2.js');
const {apri, fai, bene, motore, rfTutti, ok, S, lab, salva} = T;
const PF = T.PROFILO.p;
// Fase 3: fotografie di sola lettura, immediatamente PRIMA dell'operazione
// che il consulente deve preparare; le transazioni e gli assert restano identici.
const consulenze = [];
function foto(nome,data) { consulenze.push({nome,data,stato:JSON.parse(JSON.stringify(S()))}); }

ok(T.PROFILO.r.length === 0, 'variante ' + T.VARIANTE + ' ammessa a Gennaio V2: ' + T.PROFILO.r.join(' | '));
const W = () => T.w();
// Fase 2: l'ordine in cui il collaudo spunta i passi deve essere l'ordine della guida (calendario): si registra e si controlla alla fine
const sequenza = [], scrittiPerPasso = {};
const fatto = (id, m) => { const ps = T.passi(), i = ps.findIndex(x => x.id === id || x.titolo.indexOf(id) >= 0), p = ps[i]; ok(!!p, 'passo «' + id + '»'); if (p) { sequenza.push(i); (scrittiPerPasso[i] = scrittiPerPasso[i] || []).push(...T.SCRITTI.splice(0)); } if (p && p.fatto) ok(p.fatto({S: S()}), 'guida spuntata: ' + (m || p.titolo)); };
// MSA_FOTO_DIR: fotografia dello stato ERP subito prima di un passo nuovo (per la prova nel browser vero)
const nonAncora = (id) => { if (process.env.MSA_FOTO_DIR && /^w5v2-/.test(id)) fs.writeFileSync(path.join(process.env.MSA_FOTO_DIR, id + '.json'), JSON.stringify(S())); const p = T.passi().find(x => x.id === id || x.titolo.indexOf(id) >= 0); if (p && p.fatto) ok(!p.fatto({S: S()}), 'non ancora spuntato: ' + p.titolo); };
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
T.passi().slice(2).filter(p => p.fatto).forEach(p => ok(!p.fatto({S: S()}), 'Dicembre da solo non spunta: ' + p.titolo));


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


// Fase 4 (Claude): i passi nuovi si fanno dalle SCHERMATE vere, non chiamando il motore. Così un modulo rotto
// (come il reso fornitore e il POD, il cui campo «esito» non veniva letto) fa fallire il collaudo.
const schermata = (host, kind, file, action, vals) => {
  const w = W(), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const d = w.document.createElement('div'); d.id = host; if (kind) d.dataset.kind = kind; w.document.body.append(d);
  w.eval(R(file));
  const f = d.querySelector('form[data-action="' + action + '"]'); ok(!!f, 'modulo ' + host + '/' + action);
  if (!f) { d.remove(); return ''; }
  for (const [k, v] of Object.entries(vals)) { const el = f.elements.namedItem(k); ok(!!el, 'campo ' + action + '.' + k); if (el) { el.value = String(v); el.dispatchEvent(new w.Event('change', {bubbles: true})); } }
  f.dispatchEvent(new w.Event('submit', {bubbles: true, cancelable: true})); salva();
  const t = (d.querySelector('[role="status"]') || d).textContent; d.remove(); return t;
};
const ops = (kind, action, vals) => { const t = schermata('w5-ops', kind, 'app/blueprints/erp_magazzino/static/w5-operations-ui.js', action, vals); ok(/^REGISTRATO/.test(t), kind + '/' + action + ' dalla schermata: ' + t.slice(0, 300)); };
const ciclo = (action, vals) => { const t = schermata('w5-cycle', null, 'app/blueprints/erp_inventario/static/w5-cycle-ui.js', action, vals); ok(/verificata e salvata/.test(t), 'inventario ciclico/' + action + ' dalla schermata: ' + t.slice(0, 300)); };
// ── 04/01 · sicurezza del turno (Monitor WMS) ──
apri('erp_magazzino', 'monitor'); const SF = () => W().W5_SAFETY;
ops('safety', 'check', {tipo: 'DPI', data: '2027-01-04', turno: '1', oggetto: 'corsie 01-03', operatore: 'Allieva', esito: 'idoneo', dettagli: 'scarpe S3, guanti, gilet ad alta visibilità'}); fatto('w5v2-safe01');
ops('safety', 'check', {tipo: 'CARRELLO', data: '2027-01-04', turno: '1', oggetto: 'C01', operatore: 'Allieva', esito: 'idoneo', dettagli: 'forche, catene, freni, clacson, luci, batteria all’80%'}); fatto('w5v2-safe02');
ops('safety', 'check', {tipo: 'PORTATA', data: '2027-01-04', turno: '1', oggetto: PF.ubicKit, operatore: 'Allieva', esito: 'idoneo', dettagli: 'cartello di portata leggibile, montanti integri', caricoKg: 775, portataKg: 1000}); fatto('w5v2-safe03');
ops('safety', 'check', {tipo: 'PEDONI', data: '2027-01-04', turno: '1', oggetto: 'corsia pedonale parete est', operatore: 'Allieva', esito: 'idoneo', dettagli: 'strisce gialle integre, specchio all’incrocio'}); fatto('w5v2-safe05');
nonAncora('w5v2-safe04'); nonAncora('w5v2-safe06');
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
rfTutti('2027-01-07', 'PUTAWAY', 3); fatto('w5v2-qm05'); fatto('il ricevimento è vuoto');
apri('erp_qualita', 'decisione');
bene(fai('sqap', {lotto: lq, qta: '100', movimento: '122', accordo: 'rimborso', data: '2027-01-08', scadenza: '2027-01-15', motivo: 'tubi piegati: reso al fornitore', autorizzazione: 'RMA AU-0107'}, 'ap'), 'pratica di reso 122 dal modulo'); fatto('w5v2-ret01');
rfTutti('2027-01-08', 'RESO', 1); fatto('w5v2-ret02');
apri('erp_qualita', 'decisione'); const sq = W().QM4.sqCasi().slice(-1)[0].id;
apri('erp_qualita', 'decisione'); bene(fai('sqdd', {ddt: 'DR-2027-001'}, 'dd'), 'DDT di reso dalla schermata'); fatto('w5v2-ret03');
apri('erp_qualita', 'decisione'); bene(fai('sqsp', {}, 'sp'), 'uscita 122 dalla schermata'); fatto('w5v2-ret04');
dice('MIRO', '3.608,76'); ok(S().giacenze.FERRO === PF.dopoReso, 'ferro dopo il reso: ' + PF.dopoReso + ' kg');
fatto('Avviso qualità Q2');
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
let ol = null;
const contoLavoro = () => {
// ── 11/01 · Bau Alpen ordina 19 TR-STD, la linea è piena: le fa l'Officina Tosi in conto lavoro con il nostro ferro ──
apri('erp_vendite', 'ordini'); bene(fai('va', {cliente: 'C510', materiale: 'TR-STD', qta: '19', rif: 'BAU-ALPEN-GEN', data: '2027-01-11', consegna: '2027-01-22'}), 'VA01 Bau Alpen');
apri('erp_acquisti', 'contolavoro'); nonAncora('w5v2-sub01');
bene(fai('cl', {fornitore: 'F498', materiale: 'TR-STD', qta: '19', prezzo: '9,50', data: '2027-01-11', consegna: '2027-01-21'}), 'ME21N tipo L a Tosi'); fatto('w5v2-sub01');
ol = S().acquisti.slice(-1)[0].numero; { const o = S().acquisti.slice(-1)[0]; dice('w5v2-sub01', it(o.qta * o.prezzo, 2) + ' €', it(o.componente.q * o.qta) + ' kg'); } ok(S().acquisti.slice(-1)[0].categoria === 'L', 'ordine di conto lavoro');
bene(fai('ci', {ordine: ol, qta: '', data: '2027-01-11'}), 'MIGO 541'); fatto('w5v2-sub02'); fatto('w5v2-sub03');
ok(S().contoLavoro.stock.F498.FERRO === 152 && S().giacenze.FERRO === PF.dopoProd, '152 kg presso Tosi, ancora nostri: giacenza invariata ' + PF.dopoProd);
dice('w5v2-sub03', it(S().giacenze.FERRO) + ' kg', it(S().giacenze.FERRO - S().contoLavoro.stock.F498.FERRO) + ' kg');
};
for (const [nome, d, ore] of [['Taglio', '2027-01-11', 70], ['Piegatura', '2027-01-12', 56], ['Saldatura', '2027-01-12', 112]]) {
  apri('erp_produzione', 'avanzamento');
  bene(fai('cf', {ordine: os, fase: nome, attrezzaggio: '0', ore: String(ore), qta: '280', data: d}), 'CO11N ' + nome + ' TR-STD');
  if (nome === 'Saldatura') { nonAncora('Saldatura delle TR-STD'); bene(fai('cf', {ordine: oal, attrezzaggio: '3', ore: '95', data: d}), 'CO11N unica TR-ALTA'); fatto('Saldatura delle TR-STD'); }
  else fatto('fase ' + nome + ' delle TR-STD');
  if (nome === 'Taglio') contoLavoro();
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
apri('erp_magazzino', 'monitor');
ops('safety', 'check', {tipo: 'CARRELLO', data: '2027-01-13', turno: '1', oggetto: 'C01', operatore: 'Allieva', esito: 'non_idoneo', dettagli: 'controllo dopo l’urto contro il pallet di TR-ALTA', difetti: 'punta della forca sinistra piegata'}); fatto('w5v2-safe04');
ops('safety', 'handover', {data: '2027-01-13', turno: '1', autore: 'Allieva', ricevente: 'Responsabile turno 2', note: 'Carrello C01 fermo: forca sinistra piegata, usare C02. Pallet TR-ALTA ' + alta + ' in quarantena in attesa del controllo.'}); fatto('w5v2-safe06');
apri('erp_magazzino', 'bloccato'); bene(fai('dq', {udc: alta, motivo: 'imballo integro, merce buona', data: '2027-01-13'}, 'sb'), 'sblocco 343'); fatto('sblocca il pallet');
rfTutti('2027-01-13', 'PUTAWAY', 1); fatto('rimetti a scaffale il pallet sbloccato');
apri('erp_magazzino', 'compiti'); const u30 = S().wm.quant.find(q => q.mat === 'TR-STD' && q.qta === 30).udc;
bene(fai('tr', {udc: u30, a: '03-04-1', motivo: 'riordino della corsia 01', data: '2027-01-13'}), 'LT10'); fatto('sposta il pallet da 30');
rfTutti('2027-01-13', 'TRASF', 1); fatto('conferma lo spostamento');
apri('erp_innovazione', 'slotting'); bene(fai('sl', {data: '2027-01-13'}), 'slotting'); fatto('Slotting');
S().wm.compiti.filter(t => t.tipo === 'TRASF' && /slotting/.test(t.motivo || '') && t.creato >= '2027').forEach(t => dice('Slotting', t.a));
foto('asrs','2027-01-13'); rfTutti('2027-01-13', 'TRASF'); fatto('trasferimenti dello slotting');
// ── 13/01 · reintegro: 01-04-1, vicino alla baia, diventa il posto di picking delle TR-STD ──
apri('erp_magazzino', 'monitor'); nonAncora('w5v2-rep01');
apri('erp_magazzino', 'monitor', 'vista=reintegro'); bene(fai('wpr', {ubic: '01-04-1', mat: 'TR-STD', minimo: '0', massimo: '50'}), 'regola min/max dalla schermata'); fatto('w5v2-rep01');
{ const pr = W().WM4.proposteReintegro('2027-01-13').find(x => x.ubic === '01-04-1'); ok(pr && pr.proposta.length === 1 && pr.quantita === 50, 'proposta: 1 pallet intero da 50 TR-STD'); }
apri('erp_magazzino', 'monitor', 'vista=reintegro'); bene(fai('wpc', {ubic: '01-04-1', data: '2027-01-13'}), 'missione di reintegro dalla schermata'); fatto('w5v2-rep02');
foto('robot','2027-01-13'); rfTutti('2027-01-13', 'TRASF', 1); fatto('w5v2-rep03');
ok(S().giacenze['TR-STD'] === 280, 'il reintegro non cambia la giacenza: 280 TR-STD');
// ── ondate: Beta e Delta ──
apri('erp_innovazione', 'ondate'); bene(fai('mo', {ondate: 'si', crossDock: 'no'}), 'ondate attive'); fatto('Attiva il prelievo a ondate');
const og = r => S().ordini.find(o => o.rif === r).numero;
apri('erp_vendite', 'consegne'); bene(fai('vl', {ordine: og('BETA-GEN'), data: '2027-01-14'}), 'VL Beta'); fatto('consegna per Beta');
bene(fai('vl', {ordine: og('DELTA-GEN'), data: '2027-01-14'}), 'VL Delta'); fatto('consegna per Delta');
apri('erp_innovazione', 'ondate'); bene(fai('on', {data: '2027-01-14'}), 'ondata'); fatto('Rilascia l’ondata');
dice('Rilascia l’ondata', S().wm.ondateRilasciate.slice(-1)[0].compiti.length + ' compiti PICK'); foto('picking','2027-01-14'); rfTutti('2027-01-14', 'PICK', 6); fatto('preleva i 6 pallet');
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
// ── 15/01 · TMS: il giro del camion prima del carico ──
// dal modulo vero: WMS → Monitor · Transportation Management (prima «Calcola / aggiorna giro», poi «Salva piano TMS»)
apri('erp_magazzino', 'monitor', 'vista=tms'); nonAncora('w5v2-pod01');
{ const giro = {vettore: 'V10', veicolo: 'MOTRICE', data: '2027-01-15', ora: '14:30', sequenza: 'C100, C200', kmTratte: '38; 52; 61'};
  fai('tpl', giro, 'sim'); // «Calcola» ridisegna la pagina con il giro: nessun messaggio, si legge la tabella
  bene(fai('tpl', giro, 'save'), 'giro TMS salvato dal modulo'); }
fatto('w5v2-pod01'); foto('yard','2027-01-15');
for (const x of S().sped.colli.filter(c => c.consegna === cons('BETA-GEN'))) { apri('erp_magazzino', 'rf'); lab().querySelector('.rf-schede button[data-s="carico"]').click(); lab().querySelector('#rf-data').value = '2027-01-15'; invio('rf-sscc', x.sscc); salva(); }
fatto('RF Carico');
apri('erp_innovazione', 'rfid'); bene(fai('rf', {trasporto: tr, data: '2027-01-15'}), 'varco RFID'); fatto('Varco RFID');
apri('erp_spedizione', 'trasporti'); bene(fai('pt', {trasporto: tr, data: '2027-01-15'}), 'partenza 601'); fatto('Partenza: uscita merci'); regJan('USCITA_MERCI').forEach(r => dice('Partenza: uscita merci', it(dare(r, '41'))));
// ── 15/01 · viaggio, POD e pallet EPAL ──
const SP = () => W().SP4, ddt = r => S().consegne.find(c => c.numero === cons(r)).ddt;
const tms = () => apri('erp_magazzino', 'monitor', 'vista=tms');
tms(); bene(fai('tevt', {tipo: 'ARRIVO', fermata: 'C100', data: '2027-01-15', ora: '16:30'}, 'add'), 'arrivo da Beta'); fatto('w5v2-pod02');
tms(); fai('tpod', {consegna: cons('BETA-GEN'), riscontro: 'consegnata', qta: '200', ricevente: 'Paolo, capocantiere Beta', riferimento: 'DDT ' + ddt('BETA-GEN') + ' firmato', motivo: 'firmato con riserva: 10 transenne con saldatura da verificare', data: '2027-01-15', ora: '16:50'}, 'pod');
const podDi = r => S().sped.trasporti.find(t => t.numero === tr).tms.fermate.flatMap(f => f.pod || []).find(p => p.consegna === cons(r));
ok(podDi('BETA-GEN') && podDi('BETA-GEN').esito === 'consegnata', 'POD Beta registrato dal modulo'); fatto('w5v2-pod03');
tms(); bene(fai('tevt', {tipo: 'RIPARTENZA', fermata: 'C100', data: '2027-01-15', ora: '17:00'}, 'add'), 'ripartenza');
tms(); bene(fai('tevt', {tipo: 'ARRIVO', fermata: 'C200', data: '2027-01-15', ora: '18:10'}, 'add'), 'arrivo da Delta');
tms(); fai('tpod', {consegna: cons('DELTA-GEN'), riscontro: 'consegnata', qta: '100', ricevente: 'magazzino Delta', riferimento: 'DDT ' + ddt('DELTA-GEN') + ' firmato', data: '2027-01-15', ora: '18:30'}, 'pod'); ok(podDi('DELTA-GEN'), 'POD Delta registrato dal modulo');
tms(); bene(fai('tevt', {tipo: 'RIPARTENZA', fermata: 'C200', data: '2027-01-15', ora: '18:40'}, 'add'), 'ripartenza');
tms(); fai('tevt', {tipo: 'RIENTRO', data: '2027-01-15', ora: '19:50', km: '151'}, 'add'); ok(S().sped.trasporti.find(t => t.numero === tr).tms.stato === 'rientrato', 'rientro registrato dal modulo');
apri('erp_spedizione', 'imballi'); const EP = () => W().W5_EPAL;
ops('epal', 'uscita', {vettore: 'V10', trasporto: tr, ddt: ddt('BETA-GEN'), qta: 4, data: '2027-01-15', rif: 'EPAL-BETA-0115'});
ops('epal', 'uscita', {vettore: 'V10', trasporto: tr, ddt: ddt('DELTA-GEN'), qta: 2, data: '2027-01-15', rif: 'EPAL-DELTA-0115'}); fatto('w5v2-epal01'); dice('w5v2-epal01', S().sped.scambioPallet.filter(x => x.tipo === 'uscita').reduce((a, x) => a + x.qta, 0) + ' EPAL');
apri('erp_vendite', 'fatture'); bene(fai('vf', {consegna: cons('BETA-GEN'), data: '2027-01-15'}), 'VF01 Beta'); fatto('fattura Beta');
// ── resi ──
apri('erp_vendite', 'resi'); bene(fai('re', {fattura: S().fatture.slice(-1)[0].numero, qta: '10', motivo: 'transenne con saldatura difettosa', data: '2027-01-18'}), 'reso cliente'); fatto('rende 10 transenne');
fatto('w5v2-pod04');
tms(); nonAncora('w5v2-pod05');
bene(fai('tcost', {vettore: '380', carburante: '0', pedaggi: '24,60', accessori: '0', data: '2027-01-18', ora: '09:00'}, 'close'), 'consuntivo del viaggio dal modulo'); fatto('w5v2-pod05'); dice('w5v2-pod05', it(S().sped.trasporti.find(t => t.numero === tr).tms.consuntivo.totale, 2) + ' €');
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
// ── 21/01 · inventario a rotazione della classe C: i kit SL-TAGLIO ──
apri('erp_inventario', 'documenti'); const CY = () => W().W5_CYCLE; nonAncora('w5v2-cyc01');
ciclo('create', {classe: 'C', data: '2027-01-21', addetto: 'Responsabile magazzino', tolleranza: '10'});
fatto('w5v2-cyc01');
{ const d = S().wm.inventari.slice(-1)[0]; ok(d.righe.length === 1 && d.righe[0].ubic === PF.ubicKit && d.righe[0].libro === PF.kitW100, 'una riga: ' + PF.kitW100 + ' kit in ' + PF.ubicKit + ' → ' + JSON.stringify(d.righe.map(r => [r.ubic, r.mat, r.libro]))); }
const ncy = S().wm.inventari.slice(-1)[0].numero;
ciclo('activate', {operatore: 'Responsabile magazzino', data: '2027-01-21'});
foto('drone','2027-01-21'); ciclo('count', {data: '2027-01-21', contatore: 'Allieva', r0: String(PF.kitW100 - 1)});
ok(S().wm.inventari.slice(-1)[0].stato === 'riconta', 'manca un kit: riconta obbligatoria');
ciclo('count', {data: '2027-01-21', contatore: 'Secondo operatore', r0: String(PF.kitW100 - 1)}); fatto('w5v2-cyc02');
ciclo('approve', {approvatore: 'Capo reparto', data: '2027-01-21', motivo: 'kit usato a Dicembre per riparare una transenna senza registrare il prelievo'});
ciclo('close', {operatore: 'Responsabile magazzino', data: '2027-01-21'});
ciclo('post', {operatore: 'Responsabile magazzino', data: '2027-01-21'}); fatto('w5v2-cyc03');
ok(S().giacenze['SL-TAGLIO'] === PF.kitW100 - 1 + PF.kitD200, 'kit dopo la conta: ' + (PF.kitW100 - 1) + ' in W100');
dice('w5v2-cyc01', S().wm.inventari.find(d => d.numero === ncy).righe[0].libro + ' kit'); dice('w5v2-cyc03', it(dare(regJan('DIFFERENZA_INVENTARIO')[0], '65'), 2) + ' €', 'a ' + S().giacenze['SL-TAGLIO'] + '.');
// ── 21/01 · l'Officina Tosi consegna le 19 transenne: vanno dritte in spedizione (cross-docking) ──
apri('erp_acquisti', 'contolavoro'); bene(fai('cr', {ordine: ol, qta: '', data: '2027-01-21'}), 'entrata 101 dal terzista'); fatto('w5v2-sub04'); fatto('w5v2-sub05');
ok(S().giacenze.FERRO === PF.dopoProd - 152 && !S().contoLavoro.stock.F498.FERRO, '543: i 152 kg presso Tosi sono consumati');
dice('w5v2-sub05', it(S().giacenze.FERRO) + ' kg'); dice('Valorizza la rimanenza', it(Math.abs(regJan('ENTRATA_ACQUISTO').slice(-1)[0].righe.find(x => x.conto === '63').importo), 2));
apri('erp_innovazione', 'ondate'); bene(fai('mo', {ondate: 'no', crossDock: 'si'}), 'cross-docking attivo');
apri('erp_vendite', 'consegne'); nonAncora('w5v2-cross01'); bene(fai('vl', {ordine: og('BAU-ALPEN-GEN'), data: '2027-01-21'}), 'VL Bau Alpen'); fatto('w5v2-cross01'); ok(S().wm.compiti.filter(t => t.crossDock && t.consegna === cons('BAU-ALPEN-GEN')).length === 1, 'un solo PICK cross-dock');
rfTutti('2027-01-21', 'PICK', 1); fatto('w5v2-cross02');
ok(!W().WM4.aperti().length, 'nessuna messa a scaffale: le 19 transenne non hanno mai toccato uno scaffale');
apri('erp_innovazione', 'ondate'); bene(fai('mo', {ondate: 'no', crossDock: 'no'}), 'cross-docking spento');
apri('erp_spedizione', 'imballo'); bene(fai('im', {consegna: cons('BAU-ALPEN-GEN'), imballo: 'EUR', perCollo: '50', data: '2027-01-21'}), 'imballo Bau Alpen'); foto('vision','2027-01-21');
apri('erp_spedizione', 'trasporti'); bene(fai('vt', {consegne: cons('BAU-ALPEN-GEN'), vettore: 'V20', targa: 'EF789GH', autista: 'Karl Beispiel', porto: 'franco', data: '2027-01-22'}), 'VT Bau Alpen');
const tb = S().sped.trasporti.slice(-1)[0].numero; foto('yard','2027-01-22');
for (const x of S().sped.colli.filter(c => c.consegna === cons('BAU-ALPEN-GEN'))) { apri('erp_spedizione', 'trasporti'); bene(fai('ca', {sscc: x.sscc, data: '2027-01-22'}), 'carico Bau Alpen'); }
apri('erp_spedizione', 'trasporti'); bene(fai('pt', {trasporto: tb, data: '2027-01-22'}), 'partenza Bau Alpen'); fatto('w5v2-cross03');
apri('erp_spedizione', 'ddt'); const IN = () => W().W5_INTERNATIONAL;
ops('international', 'cmr', {numero: 'CMR-2027-001', data: '2027-01-22', trasporto: tb, ddt: ddt('BAU-ALPEN-GEN'), mittente: 'Ferro & Transenne Srl', destinatario: 'Bau Alpen GmbH, Innsbruck', vettore: 'V20', paeseOrigine: 'IT', paeseDestinazione: 'AT', colli: 1, massaKg: 253, descrizioneMerce: '19 transenne standard in acciaio su 1 pallet EUR'}); fatto('w5v2-int01'); dice('w5v2-int01', S().sped.colli.filter(c => c.consegna === cons('BAU-ALPEN-GEN')).reduce((a, c) => a + c.pesoLordo, 0) + ' kg');
ops('international', 'adr', {rif: tb, data: '2027-01-22', responsabile: 'Allieva', esito: 'non_applicabile', categoria: 'MERCE_ORDINARIA', motivo: 'solo transenne in acciaio verniciato: nessuna merce pericolosa nel carico'}); fatto('w5v2-int02');
ok(S().giacenze['TR-STD'] === 0, 'anche le 19 di Bau Alpen sono partite');
// ── 22/01 · il fornitore richiama una colata di Dicembre ──
apri('erp_qualita', 'report'); const QM = () => W().QM4, COLATA = PF.lotti[PF.lotti.length - 1].lotto; nonAncora('w5v2-fefo01');
{ const r = QM().trPreview({materiale: 'FERRO', lotto: COLATA}); ok(r.clienti.map(c => c.cliente).sort().join() === 'C100,C300' && !r.stock.length, 'la colata ' + COLATA + ' è finita nelle transenne di Beta e Gamma: ' + JSON.stringify(r.clienti.map(c => [c.cliente, c.qta]))); }
bene(fai('trp', {materiale: 'FERRO', lotto: COLATA, data: '2027-01-22', motivo: 'avviso del fornitore F100: certificato 3.1 della colata con carbonio fuori tolleranza'}, 'open'), 'richiamo aperto dalla schermata'); fatto('w5v2-fefo01');
const rec = S().tracciabilita.richiami.slice(-1)[0].id, cl = r => QM().trMonitor('2027-01-22').richiami.find(c => c.id === rec).report.clienti.find(c => c.cliente === r).consegna;
apri('erp_qualita', 'report'); bene(fai('trcontact', {pratica: rec, consegna: cl('C100'), data: '2027-01-22', riscontro: 'contattato', nota: 'telefonato a Paolo (Beta): transenne in uso in un cantiere stradale, le segnano'}, 'contact'), 'riscontro dalla schermata'); fatto('w5v2-fefo02');
apri('erp_qualita', 'report'); bene(fai('trcontact', {pratica: rec, consegna: cl('C300'), data: '2027-01-22', riscontro: 'contattato', nota: 'mail all’ufficio tecnico del Comune di Gamma'}, 'contact'), 'riscontro dalla schermata'); fatto('w5v2-fefo03');
apri('erp_spedizione', 'imballi');
ops('epal', 'rientro', {vettore: 'V10', qta: 4, data: '2027-01-22', rif: 'BUONO-V10-0122'}); fatto('w5v2-epal02');
ops('epal', 'confermaSaldo', {vettore: 'V10', data: '2027-01-22', verificatore: 'Allieva'}); fatto('w5v2-epal03'); { const x = S().sped.saldoPallet.slice(-1)[0]; dice('w5v2-epal03', x.usciti + ' usciti − ' + x.rientrati + ' rientrati = ' + x.daRientrare); }
// ── 25/01 · i clienti confermano ──
apri('erp_qualita', 'report');
apri('erp_qualita', 'report'); bene(fai('trcontact', {pratica: rec, consegna: cl('C100'), data: '2027-01-25', riscontro: 'confermato', nota: 'Beta conferma per scritto: 190 transenne isolate in cantiere in attesa del ritiro'}, 'contact'), 'riscontro dalla schermata');
apri('erp_qualita', 'report'); bene(fai('trcontact', {pratica: rec, consegna: cl('C300'), data: '2027-01-25', riscontro: 'confermato', nota: 'il Comune conferma: 80 transenne in deposito comunale, non usate'}, 'contact'), 'riscontro dalla schermata'); fatto('w5v2-fefo04');
ok(S().tracciabilita.richiami.slice(-1)[0].stato === 'aperto', 'il richiamo resta aperto finché le transenne non rientrano');
// ── deposito esterno ──
apri('erp_magazzino', 'depositi'); bene(fai('ub', {da: 'W100', materiale: 'SL-TAGLIO', qta: String(PF.kitDep), data: '2027-01-25', consegna: '2027-01-26'}), 'UB kit SL-TAGLIO'); fatto(PF.kitDep + ' kit SL-TAGLIO');
rfTutti('2027-01-25', 'DEPOSITO', 1); fatto('preleva il pallet per il deposito');
const ubn = S().wm.trasferimenti.slice(-1)[0].numero;
apri('erp_magazzino', 'depositi'); bene(fai('us', {trasferimento: ubn, data: '2027-01-25'}), 'uscita 351'); fatto('il camion parte');
{ const v = W().WM4.perLuogo().find(x => x.mat === 'SL-TAGLIO'); ok(v.w100 === 0 && v.viaggio === PF.kitDep && v.d200 === PF.kitD200, 'SL-TAGLIO: kit a D200 + kit sul camion'); }
apri('erp_magazzino', 'depositi'); bene(fai('er', {trasferimento: ubn, qta: '', data: '2027-01-26'}), 'entrata 101 al deposito'); fatto('Entrata 101 al deposito');
// ── inventario ──
apri('erp_inventario', 'documenti'); bene(fai('in', {tipo: 'ubicazioni', selezione: 'F-01, F-03, ' + PF.ubicKit, tolleranza: '10', data: '2027-01-27'}), 'LI01N'); fatto('LI01N'); ok(S().wm.inventari[S().wm.inventari.length - 1].righe.map(r => r.ubic + ':' + r.libro).join(' ') === 'F-01:0 F-03:' + PF.dopoTerzista + ' ' + PF.ubicKit + ':0', 'documento d’inventario come dice la guida');
const di = S().wm.inventari.length - 1;
apri('erp_inventario', 'documenti'); fai('ia', {data: '2027-01-27'}); fatto('Attiva l’inventario'); foto('drone','2027-01-27');
apri('erp_magazzino', 'rf'); lab().querySelector('.rf-schede button[data-s="inventario"]').click(); invio('rf-inv', 'F-01');
{ const d = S().wm.inventari[di]; d.righe.forEach((r, k) => { const c = lab().querySelector('#rf-c' + k); if (c) c.value = String(r.libro); }); lab().querySelector('#rf-conta').click(); salva(); }
fatto('RF Inventario');
apri('erp_inventario', 'documenti'); { const d = S().wm.inventari[di], v = {contatore: 'Allievo'}; d.righe.forEach((r, k) => { if (r.conta1 == null) v['r' + k] = r.ubic === 'F-03' ? String(PF.conta) : '0'; }); bene(fai('ic', v), 'LI11N'); }
fatto('mancano 12 kg');
apri('erp_inventario', 'documenti'); { const d = S().wm.inventari[di], v = {contatore: 'Secondo operatore'}; d.righe.forEach((r, k) => { if (r.riconta) v['r' + k] = String(PF.conta); }); bene(fai('ic', v), 'LI14'); }
fatto('LI14');
apri('erp_inventario', 'documenti'); fai('ix', {data: '2027-01-27'}); fatto('LI20');
const d65 = vc('65'); apri('erp_inventario', 'differenze'); bene(fai('rg', {data: '2027-01-27'}), 'LI21'); fatto('LI21'); dice('LI21', it(dare(regJan('DIFFERENZA_INVENTARIO').slice(-1)[0], '65'), 2) + ' €');
ok(Math.abs(vc('65') - d65 - 11.4) < 0.006, 'differenza inventariale di Gennaio 11,40 €');
// ── fine mese ──
ok(S().giacenze.FERRO === PF.conta && Math.abs((vc('12') - vc12) - (PF.conta - PF.ferro) * 0.95) < 0.006, 'ferro ' + PF.conta + ' kg a costo standard');
{ const f = W().WM4.scorte().find(x => x.mat === 'FERRO'); ok(f.stato === 'riordina' && f.proposta === PF.proposta, 'ferro sotto scorta: proposta ' + PF.proposta + ' kg'); dice('il ferro è sotto il minimo', it(f.proposta) + ' kg'); dice('quadratura scorte', 'FERRO ' + S().giacenze.FERRO); }
ok(W().WM4.quadratura().every(x => x.ok), 'IM = WMS a fine mese');
// ── 28/01 · i 2 EPAL non rientrati si contestano ──
apri('erp_spedizione', 'imballi'); nonAncora('w5v2-epal04');
ops('epal', 'contestazione', {vettore: 'V10', data: '2027-01-28', qta: 2, rif: 'EPAL-DIFF-V10-01', motivo: 'EPAL usciti il 15/01 e non rientrati dopo il saldo del 22/01'}); fatto('w5v2-epal04');
{ const t = S().registrazioni.reduce((v, r) => { r.righe.forEach(x => v[x.dareAvere] += x.importo); return v; }, {DARE: 0, AVERE: 0}); ok(Math.abs(t.DARE - t.AVERE) < 0.006, 'libro giornale in quadratura'); }
apri('erp_dati', 'avvio');
T.passi().slice(2).filter(p => p.fatto).forEach(p => ok(p.fatto({S: S()}), 'a fine mese è spuntato: ' + p.titolo));
ok(T.passi().slice(2).filter(p => p.pannelloAutomatico && p.gennaioV2 === undefined).length === 44, 'i 44 passi nuovi sono tutti nel percorso');
const out = process.env.MSA_GENNAIO_V2_FINALE;
if (out) fs.writeFileSync(out, JSON.stringify({prima, dopo: S()}));
{ const ps = T.passi(); for (let k = 1; k < sequenza.length; k++) if (sequenza[k] < sequenza[k - 1]) ok(false, 'ordine: «' + ps[sequenza[k]].titolo + '» (' + ps[sequenza[k]].data + ') viene fatto dopo «' + ps[sequenza[k - 1]].titolo + '» (' + ps[sequenza[k - 1]].data + ') ma nella guida viene prima'); }
const verify = require('child_process').spawnSync(process.env.PYTHON || 'python3', ['-m','tests.w5_consulente_scenario'], {input:JSON.stringify(consulenze),encoding:'utf8',maxBuffer:10*1024*1024});
ok(verify.status===0, 'consulenti sulle fotografie reali: ' + verify.stdout + verify.stderr);
if(verify.status===0)console.log(verify.stdout.trim());
// Guida luminosa: ogni casella che la guida dice di compilare con un valore deve avere il valore che il gestionale
// accetta in Gennaio V2 (quello usato qui sopra). Le indicazioni ereditate dal vecchio Gennaio non devono contraddire i testi.
{ const norm = v => { v = String(v).trim().replace(/\s/g, ''); const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v); if (d) return d[3] + '-' + d[2] + '-' + d[1];
    return /^-?[\d.]+,\d+$/.test(v) ? v.replace(/\./g, '').replace(',', '.') : /^-?\d{1,3}(\.\d{3})+$/.test(v) ? v.replace(/\./g, '') : v.toLowerCase(); };
  const num = v => isNaN(+norm(v)) ? norm(v) : String(+norm(v));
  const diverse = [];
  T.passi().forEach((p, i) => { const sc = scrittiPerPasso[i]; if (!sc || !Array.isArray(p.punti)) return;
    p.punti.filter(d => (d.t === 'campo' || d.t === 'scelta') && d.sel && d.valore !== undefined && !d.descrittivo).forEach(d => {
      const usati = sc.filter(x => x.sel === d.sel); if (!usati.length) return;
      const primo = String(d.valore).trim().split(/\s+/)[0];   // nei menu la guida accetta il codice seguito dal nome (C100 Beta)
      if (!usati.some(x => num(x.valore) === num(d.valore) || (/[A-Za-z]/.test(primo) && /\d/.test(primo) && x.valore === primo))) diverse.push(i + ' «' + p.titolo + '» ' + d.sel + ': guida «' + d.valore + '», gestionale «' + usati.map(x => x.valore).join(' / ') + '»'); }); });
  // e nessuna nuvoletta dei passi storici cita un numero che il testo V2 del passo non contiene
  const numeri = t => (String(t).match(/\d[\d.,:\/]*\d|\d/g) || []).map(x => num(x.replace(/[.,:\/]$/, '')));
  T.passi().forEach((p, i) => { if (!Array.isArray(p.punti) || /^w5v2-/.test(p.id || '')) return;
    const ammessi = new Set(numeri([p.titolo, p.attesa, p.nota, p.percorso].concat((p.campi || []).map(r => r.join(' '))).join(' ')));
    p.punti.forEach(d => { const fuori = numeri((d.serve || '') + ' ' + (d.valore === undefined ? '' : String(d.valore).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1'))).filter(n => !ammessi.has(n));
      if (fuori.length) diverse.push(i + ' «' + p.titolo + '» nuvoletta con numeri del vecchio Gennaio: ' + fuori.join(', ')); }); });
  if (process.env.MSA_AUDIT_PUNTI) console.log(diverse.join('\n'));
  ok(!diverse.length, 'la guida luminosa indica valori diversi da quelli di Gennaio V2 in ' + diverse.length + ' caselle:\n' + diverse.slice(0, 40).join('\n'));
}
const {controlli, errori} = T.fine();
console.log((errori ? '✗ ' : '✓ ') + 'Gennaio V2 dai saldi reali di Dicembre [' + T.VARIANTE + ']: ' + controlli + ' controlli, ' + errori + ' errori');
process.exit(errori ? 1 : 0);
