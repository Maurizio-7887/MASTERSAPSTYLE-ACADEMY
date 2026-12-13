/* Esercitazione «Maggio 2027: qualità, manutenzione e un investimento» — continua l'azienda di «Dicembre: dalla costituzione
   alla riapertura». L'allievo usa i SUOI dati: i lotti di controllo nascono dalle entrate di ferro e dai versamenti di transenne
   che ha registrato (compresi i 200 kg schiacciati del 04/12 e le 50 transenne bloccate e ripassate del 13/12), le macchine
   sono i cespiti che ha comprato, il contatore ore sono le ore confermate in produzione. Poi un investimento con WBS,
   immobilizzazioni in corso e lavori interni capitalizzati. Numeri verificati da tests/esercizio-qualita-manutenzione-progetti.js. */
(function () {
  'use strict';
  var QM = 'erp_qualita.', PM = 'erp_manutenzione.', PS = 'erp_progetti.';
  var campo = function (sel, etichetta, valore) { return {auto: true, t: 'campo', sel: sel, etichetta: etichetta, nome: etichetta, valore: String(valore), serve: 'Scrivi nel campo «' + etichetta + '».'}; };
  var scegli = function (sel, etichetta, valore, testo) { return {auto: true, t: 'campo', sel: sel, etichetta: etichetta, nome: etichetta, valore: valore, testo: testo || valore, serve: 'Scegli «' + (testo || valore) + '».'}; };
  var premi = function (sel, nome, serve) { return {auto: true, t: 'pulsante', sel: sel, bottone: nome, nome: nome, serve: serve || 'Premi il pulsante una volta sola.'}; };
  var leggi = function (testo) { return {auto: true, t: 'leggi', nome: testo, dove: '', serve: testo}; };
  var btn = function (pref, az) { return '[data-prefisso="' + pref + '"] [data-azione="' + (az || pref) + '"]'; };
  var circa = function (a, b) { return Math.abs(Number(a || 0) - b) < 0.006; };
  var q = function (h) { return h.S.qm || {lotti: [], avvisi: [], piani: {}}; };
  var pm = function (h) { return h.S.pm || {piani: [], ordini: [], avvisi: [], impianti: {}}; };
  var ps = function (h) { return (h.S.ps || {progetti: []}).progetti[0]; };
  var lotto = function (h, mat, data) { return q(h).lotti.find(function (l) { return l.mat === mat && l.data === data; }); };
  var cespite = function (h, re) { return (h.S.cespiti || []).find(function (c) { return re.test(c.descrizione || ''); }); };
  var ordineDi = function (h, re, tipo) { var c = cespite(h, re); return c && pm(h).ordini.find(function (o) { return o.cespite === c.codice && o.tipo === tipo; }); };
  var saldo = function (h, conto) { var t = 0; (h.S.registrazioni || []).forEach(function (r) { (r.righe || []).forEach(function (x) { if (x.conto === conto) t += x.dareAvere === 'DARE' ? x.importo : -x.importo; }); }); return Math.round(t * 100) / 100; };
  var wbs = function (h, k) { var p = ps(h); return p && p.wbs[k - 1]; };
  var costoWbs = function (w) { return w ? w.costi.reduce(function (t, c) { return t + c.importo; }, 0) : 0; };
  var G0 = '0 · Prima di cominciare', G1 = '1 · Qualità', G2 = '2 · Manutenzione', G3 = '3 · L’investimento';

  var passi = [
    // ══════════ 0 ══════════
    {id: 'qmp-ruolo', g: G0, titolo: 'Che cosa farai: qualità, manutenzione e un investimento sui tuoi dati di Dicembre', dove: {ep: QM + 'piani'}, percorso: 'Launchpad → Qualità → Piani di controllo',
     punti: [leggi('Qualità: giudichi il ferro e le transenne che hai ricevuto e prodotto a Dicembre.'), leggi('Manutenzione: le tue macchine, con il contatore delle ore che hai confermato in produzione.'), leggi('Investimento: una cabina di verniciatura che nasce come immobilizzazione in corso e finisce fra i cespiti.')],
     campi: [['Azienda', 'la tua di «Dicembre: dalla costituzione alla riapertura», completata fino ad aprile 2027'], ['Date', 'maggio 2027'], ['Moduli', 'Qualità (QM), Manutenzione (PM), Progetti (PS)']],
     attesa: 'Sai che lavori sui movimenti e sui cespiti che hai già registrato: nessuna azienda nuova.', nota: 'Il controllo qualità non scrive in contabilità; la manutenzione ordinaria e l’investimento sì.'},
    {id: 'qmp-pronto', g: G0, titolo: 'Verifica che la tua azienda di Dicembre sia completa', dove: {ep: QM + 'piani'}, percorso: 'Qualità → Piani di controllo (la pagina si apre solo se l’azienda c’è)',
     campi: [['Entrate di ferro', '04/12/2026 3.000 kg · 06/12/2026 500 kg · 02/02/2027 1.000 kg'], ['Transenne versate', '12/12/2026 300 pz · 05/02/2027 100 pz'], ['Macchine', 'taglierina, piegatubi, saldatrice, sega circolare (cespiti di dicembre)']],
     attesa: 'Se manca qualcosa, prima finisci «Dicembre: dalla costituzione alla riapertura»: questa guida usa quei dati.',
     fatto: function (h) { var m = (h.S.movimenti || []).filter(function (x) { return x.tipo === '101'; }); return m.some(function (x) { return x.mat === 'FERRO' && x.qta === 3000; }) && m.some(function (x) { return x.mat === 'TR-STD' && x.qta === 300; }) && !!cespite(h, /Piegatubi/); }},

    // ══════════ 1 · Qualità ══════════
    {id: 'qmp-piani', g: G1, data: '03/05/2027', titolo: 'Leggi i piani di controllo del ferro e della transenna', dove: {ep: QM + 'piani'}, percorso: 'Qualità → Piani di controllo',
     punti: [leggi('FERRO all’entrata merci (origine 01): diametro 19,6–20,4 mm, spessore 1,9–2,3 mm, certificato 3.1, niente schiacciature.'), leggi('TR-STD al versamento (origine 04): altezza 1.095–1.105, larghezza 1.995–2.005, zincatura almeno 70 µm, saldature continue.')],
     campi: [['Campionamento', 'ISO 2859-1 livello II per i pezzi (300 transenne → 50); 3 prelievi per il ferro a peso']],
     attesa: 'Sai che cosa si controlla, con quali limiti e su quanti pezzi.'},
    {id: 'qmp-plan', g: G1, data: '03/05/2027', titolo: 'Aggiungi al piano della transenna la planarità della base', dove: {ep: QM + 'piani'}, percorso: 'Qualità → Piani di controllo → «Aggiungi una caratteristica»',
     punti: [scegli('#pc-materiale', 'Materiale', 'TR-STD'), campo('#pc-codice', 'Codice breve', 'PLAN'), campo('#pc-nome', 'Che cosa si controlla', 'Planarità della base'), scegli('#pc-tipo', 'Tipo', 'Q', 'misura con limiti'), campo('#pc-um', 'Unità di misura', 'mm'), campo('#pc-max', 'Limite superiore', '2'), premi(btn('pc'), 'Aggiungi al piano')],
     campi: [['Materiale', 'TR-STD'], ['Codice', 'PLAN'], ['Caratteristica', 'Planarità della base'], ['Tipo', 'misura'], ['Limite superiore', '2 mm (nessun limite inferiore)']],
     attesa: 'Il piano TR-STD ha 5 caratteristiche. Vale per i lotti creati da adesso.', nota: 'Un cliente ha segnalato transenne che «ballano» a terra: il controllo nuovo nasce da un reclamo.',
     fatto: function (h) { var p = q(h).piani['TR-STD']; return !!p && p.caratteristiche.some(function (c) { return c.cod === 'PLAN' && c.max === 2; }); }},
    {id: 'qmp-genera', g: G1, data: '03/05/2027', titolo: 'Genera i lotti di controllo dai tuoi movimenti', dove: {ep: QM + 'lotti'}, percorso: 'Qualità → Lotti di controllo e risultati → «Genera i lotti di controllo dai movimenti»',
     punti: [premi(btn('gl'), 'Genera lotti')],
     campi: [['Fino alla data', 'lascia vuoto (tutti)'], ['Lotti attesi', '5: tre di FERRO (origine 01) e due di TR-STD (origine 04)']],
     attesa: 'Cinque lotti: FERRO 3.000 kg (04/12), 500 kg (06/12), 1.000 kg (02/02); TR-STD 300 pz (12/12, campione 50) e 100 pz (05/02, campione 20). Il semilavorato SL-TAGLIO non ha piano: niente lotto.',
     fatto: function (h) { return q(h).lotti.length >= 5 && !!lotto(h, 'FERRO', '2026-12-04') && !!lotto(h, 'TR-STD', '2027-02-05'); }},
    {id: 'qmp-ris-ferro', g: G1, data: '04/12/2026', titolo: 'Risultati del ferro del 4 dicembre: due fasci schiacciati', dove: {ep: QM + 'lotti'}, percorso: 'Qualità → Lotti → «Registra i risultati» → lotto FERRO 3.000 del 04/12/2026',
     punti: [leggi('Scegli il lotto di FERRO da 3.000 kg del 04/12/2026.'), campo('#rs-data', 'Data del controllo', '2026-12-04'), campo('#rs-esaminati', 'Prelievi esaminati', '3'), campo('#rs-c_DIAM', 'Diametro', '20,1'), campo('#rs-c_SPES', 'Spessore', '2,05'),
       scegli('#rs-c_CERT', 'Certificato 3.1', 'si', 'conforme'), scegli('#rs-c_VIS', 'Schiacciature', 'no', 'non conforme'), campo('#rs-difettosi', 'Difettosi', '1'), premi(btn('rs'), 'Registra i risultati')],
     campi: [['Data del controllo', '04/12/2026: è il giorno dell’arrivo, registri ciò che il magazziniere annotò'], ['Diametro / spessore', '20,1 mm / 2,05 mm (in tolleranza)'], ['Certificato 3.1', 'conforme'], ['Schiacciature', 'NON conforme: i due fasci messi in quarantena'], ['Difettosi', '1 prelievo su 3']],
     attesa: 'Una caratteristica fuori specifica (VIS): ora la decisione.',
     fatto: function (h) { var l = lotto(h, 'FERRO', '2026-12-04'); return !!(l && l.risultati && l.risultati.valori.some(function (r) { return r.cod === 'VIS' && !r.ok; })); }},
    {id: 'qmp-ud-ferro', g: G1, data: '04/12/2026', titolo: 'Decisione d’impiego del ferro: rifiuto parziale di 200 kg', dove: {ep: QM + 'decisione'}, percorso: 'Qualità → Decisione d’impiego → lotto FERRO 3.000',
     punti: [campo('#ud-data', 'Data', '2026-12-04'), scegli('#ud-codice', 'Decisione', 'RP', 'RP · rifiuto parziale'), campo('#ud-rifiutata', 'Quantità rifiutata', '200'), campo('#ud-motivo', 'Motivo', 'due fasci schiacciati allo scarico, non utilizzabili'), premi(btn('ud'), 'Registra la decisione')],
     campi: [['Decisione', 'RP · rifiuto parziale'], ['Quantità rifiutata', '200 kg'], ['Motivo', 'due fasci schiacciati allo scarico']],
     attesa: 'Accettati 2.800, rifiutati 200, indice del lotto 93/100. Si apre l’avviso Q2 al fornitore. Il lotto si CHIUDE SUBITO: il 04/12 hai già messo i 200 kg in stock bloccato (101 in bloccato) e il 05/12 li hai rottamati (555).',
     nota: 'Il controllo qualità non sposta merce: riconosce il blocco che hai già fatto nel magazzino. Se non l’avessi fatto, il lotto resterebbe «attesa blocco nel WMS».',
     fatto: function (h) { var l = lotto(h, 'FERRO', '2026-12-04'); return !!(l && l.decisione && l.decisione.codice === 'RP' && circa(l.decisione.rifiutata, 200) && l.stato === 'chiuso'); }},
    {id: 'qmp-ferro-500', g: G1, data: '06/12/2026', titolo: 'Ferro del 6 dicembre: tutto conforme, accettato', dove: {ep: QM + 'lotti'}, percorso: 'Qualità → Lotti (risultati) e poi Decisione d’impiego → lotto FERRO 500',
     punti: [leggi('Lotti → scegli FERRO 500 kg del 06/12: data 06/12/2026, 3 prelievi, diametro 20, spessore 2, certificato e schiacciature conformi, difettosi 0.'), leggi('Decisione d’impiego → A · accettato, data 06/12/2026.')],
     campi: [['Risultati', 'diametro 20 · spessore 2 · certificato conforme · nessuna schiacciatura · 0 difettosi'], ['Decisione', 'A · accettato']],
     attesa: 'Lotto chiuso con indice 100.', fatto: function (h) { var l = lotto(h, 'FERRO', '2026-12-06'); return !!(l && l.decisione && l.decisione.codice === 'A'); }},
    {id: 'qmp-ris-tr', g: G1, data: '12/12/2026', titolo: 'Transenne del 12 dicembre: saldature porose su una parte del lotto', dove: {ep: QM + 'lotti'}, percorso: 'Qualità → Lotti → «Registra i risultati» → lotto TR-STD 300 del 12/12/2026',
     punti: [leggi('Scegli il lotto di TR-STD da 300 pz del 12/12/2026 (campione 50).'), campo('#rs-data', 'Data del controllo', '2026-12-12'), campo('#rs-esaminati', 'Pezzi esaminati', '50'), campo('#rs-c_ALT', 'Altezza', '1101'), campo('#rs-c_LARG', 'Larghezza', '1999'), campo('#rs-c_ZINC', 'Zincatura', '86'),
       scegli('#rs-c_SALD', 'Saldature', 'no', 'non conforme'), campo('#rs-c_PLAN', 'Planarità', '1,2'), campo('#rs-difettosi', 'Difettosi', '8'), premi(btn('rs'), 'Registra i risultati')],
     campi: [['Misure', 'altezza 1.101 · larghezza 1.999 · zincatura 86 µm · planarità 1,2 mm'], ['Saldature', 'NON conformi: porosità'], ['Difettosi', '8 su 50 (16%)']],
     attesa: 'Saldature fuori specifica: nel lotto si stimano 50 transenne da ripassare.', nota: 'Hai aggiunto la planarità prima di generare i lotti: per questo anche il lotto di dicembre la misura.',
     fatto: function (h) { var l = lotto(h, 'TR-STD', '2026-12-12'); return !!(l && l.risultati && l.risultati.valori.some(function (r) { return r.cod === 'SALD' && !r.ok; })); }},
    {id: 'qmp-ud-tr', g: G1, data: '13/12/2026', titolo: 'Decisione sulle transenne: 50 da ripassare in saldatura', dove: {ep: QM + 'decisione'}, percorso: 'Qualità → Decisione d’impiego → lotto TR-STD 300',
     punti: [campo('#ud-data', 'Data', '2026-12-13'), scegli('#ud-codice', 'Decisione', 'RP', 'RP · rifiuto parziale'), campo('#ud-rifiutata', 'Quantità rifiutata', '50'), campo('#ud-motivo', 'Motivo', 'saldature porose: 50 transenne da ripassare'), premi(btn('ud'), 'Registra la decisione')],
     campi: [['Decisione', 'RP'], ['Quantità rifiutata', '50 pz'], ['Motivo', 'saldature porose, da ripassare']],
     attesa: 'Lotto chiuso: il 13/12 hai bloccato 50 TR-STD (344) e, ripassate, le hai liberate (343). Si apre l’avviso Q3 (non conformità interna).',
     fatto: function (h) { var l = lotto(h, 'TR-STD', '2026-12-12'); return !!(l && l.decisione && l.decisione.codice === 'RP' && circa(l.decisione.rifiutata, 50) && l.stato === 'chiuso'); }},
    {id: 'qmp-8d', g: G1, data: '20/12/2026', titolo: 'Avviso Q3: contenimento, causa radice e azioni (8D)', dove: {ep: QM + 'avvisi'}, percorso: 'Qualità → Avvisi qualità (8D) → avviso Q3 delle saldature',
     punti: [leggi('Scegli l’avviso Q3 (TR-STD, 50 pz).'), campo('#ad-data', 'Data', '2026-12-20'), campo('#ad-d3', 'D3 Contenimento', '50 transenne bloccate in Q-ZONE e ripassate in saldatura'),
       campo('#ad-d4', 'D4 Causa radice', 'filo di saldatura umido: la bobina restava aperta fuori dall’armadio durante la notte'), campo('#ad-d5', 'D5 Azione correttiva', 'bobine nell’armadio chiuso e controllo dell’umidità a inizio turno'),
       campo('#ad-d7', 'D7 Azione preventiva', 'istruzione scritta per lo stoccaggio dei consumabili di saldatura'), premi(btn('ad'), 'Salva le fasi')],
     campi: [['D3', 'bloccate e ripassate'], ['D4', 'filo umido: bobina aperta fuori dall’armadio'], ['D5', 'armadio chiuso + controllo umidità'], ['D7', 'istruzione di stoccaggio']],
     attesa: 'Avviso «in verifica»: manca solo la prova che l’azione funziona.', nota: '«Errore del saldatore» non sarebbe una causa radice: il programma lo rifiuta. Chiediti perché il filo era umido.',
     fatto: function (h) { var a = q(h).avvisi.find(function (x) { return x.tipo === 'Q3'; }); return !!(a && a.d4 && a.d5); }},
    {id: 'qmp-feb', g: G1, data: '05/02/2027', titolo: 'Lotti di febbraio: ferro e transenne conformi', dove: {ep: QM + 'lotti'}, percorso: 'Qualità → Lotti e Decisione d’impiego → FERRO 1.000 del 02/02 e TR-STD 100 del 05/02',
     punti: [leggi('FERRO 1.000: data 02/02/2027, 3 prelievi, 20 / 2, certificato e schiacciature conformi, 0 difettosi → A.'), leggi('TR-STD 100: data 05/02/2027, 20 pezzi, 1.100 / 2.000 / 90 µm, saldature conformi, planarità 0,8, 0 difettosi → A.')],
     campi: [['FERRO 02/02', 'accettato (A)'], ['TR-STD 05/02 (campione 20)', 'accettato (A): le saldature ora sono a posto']],
     attesa: 'Tutti i cinque lotti chiusi.', fatto: function (h) { var a = lotto(h, 'FERRO', '2027-02-02'), b = lotto(h, 'TR-STD', '2027-02-05'); return !!(a && a.decisione && b && b.decisione && b.decisione.codice === 'A'); }},
    {id: 'qmp-chiudi-8d', g: G1, data: '10/02/2027', titolo: 'Chiudi l’avviso Q3 con la verifica di efficacia (D8)', dove: {ep: QM + 'avvisi'}, percorso: 'Qualità → Avvisi qualità (8D) → avviso Q3 → «Chiudi l’avviso»',
     punti: [campo('#ad-data', 'Data', '2027-02-10'), campo('#ad-efficacia', 'D8 Verifica di efficacia', 'lotto di febbraio, 100 transenne: nessuna porosità nel campione di 20'), premi(btn('ad', 'ch'), 'Chiudi l’avviso')],
     campi: [['D8', 'il lotto di febbraio è conforme: l’azione ha funzionato']], attesa: 'Avviso Q3 chiuso. Resta aperto il Q2 al fornitore: è il reclamo per i fasci schiacciati.',
     fatto: function (h) { var a = q(h).avvisi.find(function (x) { return x.tipo === 'Q3'; }); return !!(a && a.stato === 'chiuso'); }},
    {id: 'qmp-fornitori', g: G1, data: '03/05/2027', titolo: 'Leggi la valutazione del fornitore del ferro', dove: {ep: QM + 'report'}, percorso: 'Qualità → Cruscotto e fornitori',
     punti: [leggi('Acciaierie Umbre: 3 lotti, ricevuti 4.500 kg, rifiutati 200 → 44.444 PPM.'), leggi('Indice (93 + 100 + 100) ÷ 3 = 98 → classe A · affidabile.'), leggi('Resa al primo passaggio della produzione: (400 − 50) ÷ 400 = 87,5%.')],
     campi: [['PPM', '200 ÷ 4.500 × 1.000.000 = 44.444'], ['Indice', '98 · classe A'], ['Resa al primo passaggio', '87,5%']],
     attesa: 'Sai leggere un fornitore con i numeri: tanti PPM in un solo episodio, ma la media dei lotti resta alta.',
     fatto: function (h) { var a = q(h).lotti.filter(function (l) { return l.decisione; }); return a.length >= 5; }},

    // ══════════ 2 · Manutenzione ══════════
    {id: 'qmp-impianti', g: G2, data: '03/05/2027', titolo: 'Impianti e contatori: le ore vere delle tue macchine', dove: {ep: PM + 'impianti'}, percorso: 'Manutenzione → Impianti e contatori',
     punti: [leggi('Taglierina e sega circolare sul Taglio: 75 + 5 (dicembre) + 25 (febbraio) = 105 h.'), leggi('Piegatubi: 60 + 20 = 80 h. Saldatrice: 120 + 40 = 160 h.'), scegli('#im-cespite', 'Impianto', 'CE-0001', 'CE-0001 Taglierina a nastro'), scegli('#im-centro', 'Centro di lavoro', 'Taglio'), scegli('#im-critico', 'Criticità', 'A', 'A · se si ferma, si ferma la produzione'), premi(btn('im'), 'Salva')],
     campi: [['Taglierina a nastro', 'centro Taglio, criticità A (è la prima fase: senza di lei si ferma tutto)'], ['Contatore', 'non si scrive: sono le ore confermate in produzione']],
     attesa: 'La taglierina è critica A.', fatto: function (h) { var c = cespite(h, /Taglierina/); return !!(c && (pm(h).impianti[c.codice] || {}).critico === 'A'); }},
    {id: 'qmp-mp-taglio', g: G2, data: '03/05/2027', titolo: 'Piano preventivo a ore: lama della taglierina ogni 100 ore', dove: {ep: PM + 'piani'}, percorso: 'Manutenzione → Piani preventivi e scadenze → «Nuovo piano»',
     punti: [scegli('#mp-cespite', 'Impianto', 'CE-0001', 'CE-0001 Taglierina a nastro'), campo('#mp-descrizione', 'Che cosa si fa', 'cambio della lama a nastro e controllo della tensione'), scegli('#mp-ciclo', 'Ciclo', 'ore', 'a ore macchina'), campo('#mp-ogni', 'Ogni', '100'), premi(btn('mp'), 'Crea il piano')],
     campi: [['Impianto', 'Taglierina a nastro'], ['Intervento', 'cambio lama e tensione'], ['Ciclo', 'ogni 100 ore macchina'], ['Ultima esecuzione', 'vuoto: dalla messa in funzione (01/12/2026, 0 h)']],
     attesa: 'Piano MP0001: con 105 h lavorate è già scaduto.', fatto: function (h) { return pm(h).piani.some(function (p) { return p.ciclo === 'ore' && p.ogni === 100; }); }},
    {id: 'qmp-mp-sald', g: G2, data: '03/05/2027', titolo: 'Piano preventivo a calendario: saldatrice ogni 90 giorni', dove: {ep: PM + 'piani'}, percorso: 'Manutenzione → Piani preventivi e scadenze → «Nuovo piano»',
     punti: [scegli('#mp-cespite', 'Impianto', 'CE-0003', 'CE-0003 Saldatrice a filo'), campo('#mp-descrizione', 'Che cosa si fa', 'pulizia della torcia, dei rulli trainafilo e del cavo di massa'), scegli('#mp-ciclo', 'Ciclo', 'giorni', 'a calendario (giorni)'), campo('#mp-ogni', 'Ogni', '90'), premi(btn('mp'), 'Crea il piano')],
     campi: [['Impianto', 'Saldatrice a filo'], ['Ciclo', 'ogni 90 giorni dal 01/12/2026 → scadenza 01/03/2027']],
     attesa: 'Piano MP0002 scaduto dal 1° marzo.', fatto: function (h) { return pm(h).piani.some(function (p) { return p.ciclo === 'giorni' && p.ogni === 90; }); }},
    {id: 'qmp-schedula', g: G2, data: '03/05/2027', titolo: 'Schedulazione: nascono gli ordini preventivi', dove: {ep: PM + 'piani'}, percorso: 'Manutenzione → Piani preventivi e scadenze → «Schedulazione»',
     punti: [campo('#sc-data', 'Data di oggi', '2027-05-03'), premi(btn('sc'), 'Crea gli ordini dei piani scaduti')],
     campi: [['Data', '03/05/2027'], ['Ordini attesi', 'due ordini PM02, uno per piano']], attesa: 'Due ordini preventivi aperti; una seconda schedulazione non li duplica.',
     fatto: function (h) { return pm(h).ordini.filter(function (o) { return o.tipo === 'PM02'; }).length >= 2; }},
    {id: 'qmp-guasto', g: G2, data: '10/05/2027', titolo: 'Guasto alla piegatubi: avviso e ordine correttivo', dove: {ep: PM + 'ordini'}, percorso: 'Manutenzione → Guasti, ordini e conferme → «Avviso di guasto»',
     punti: [scegli('#gu-cespite', 'Impianto', 'CE-0002', 'CE-0002 Piegatubi idraulica'), campo('#gu-descrizione', 'Sintomo', 'perdita d’olio dal cilindro: la pressione cala e il tubo non piega'), scegli('#gu-fermo', 'Macchina ferma?', 'si', 'sì'), campo('#gu-data', 'Data', '2027-05-10'), premi(btn('gu'), 'Apri avviso e ordine')],
     campi: [['Impianto', 'Piegatubi idraulica'], ['Sintomo', 'perdita d’olio, pressione bassa'], ['Macchina ferma', 'sì']], attesa: 'Avviso M2 e ordine correttivo PM01.',
     fatto: function (h) { return !!ordineDi(h, /Piegatubi/, 'PM01'); }},
    {id: 'qmp-conferma-pieg', g: G2, data: '11/05/2027', titolo: 'Conferma la riparazione della piegatubi con la fattura dell’officina', dove: {ep: PM + 'ordini'}, percorso: 'Manutenzione → Guasti, ordini e conferme → «Conferma del lavoro» → ordine PM01',
     punti: [leggi('Scegli l’ordine PM01 della piegatubi.'), campo('#cf-data', 'Data', '2027-05-11'), campo('#cf-ore', 'Ore del tecnico', '4'), campo('#cf-fermo', 'Ore di fermo', '8'), scegli('#cf-natura', 'Natura', 'ordinaria'), scegli('#cf-fornitore', 'Manutentore esterno', 'F498', 'F498 Officina Meccanica Tosi'),
       campo('#cf-rif', 'Numero fattura', 'OT-112'), campo('#cf-imponibile', 'Imponibile', '380'), campo('#cf-iva', 'IVA %', '22'), premi(btn('cf'), 'Conferma')],
     campi: [['Ore tecnico / fermo', '4 h / 8 h'], ['Natura', 'ordinaria: guarnizioni del cilindro, la macchina torna com’era'], ['Fattura', 'F498 · OT-112 · 380 € + IVA 22%']],
     attesa: 'D 54.20 Manutenzioni 380,00 + D 14 IVA 83,60 / A 20 Fornitori 463,60.', nota: 'Se l’officina avesse montato un cilindro più grande per piegare tubi più spessi sarebbe straordinaria: valore aggiunto al cespite (OIC 16), non costo.',
     fatto: function (h) { var o = ordineDi(h, /Piegatubi/, 'PM01'); return !!(o && o.conferme.some(function (x) { return x.contabile && circa(x.imponibile, 380); })); }},
    {id: 'qmp-teco', g: G2, data: '12/05/2027', titolo: 'Chiudi tecnicamente i tre ordini (le preventive con le ore interne)', dove: {ep: PM + 'ordini'}, percorso: 'Manutenzione → Guasti, ordini e conferme → «Conferma» e «Chiusura tecnica (TECO)»',
     punti: [leggi('Piegatubi PM01: Chiusura tecnica (TECO) con data 11/05/2027.'), leggi('Taglierina PM02: conferma 12/05/2027, 2 h di tecnico, natura ordinaria, nessuna fattura; poi TECO.'), leggi('Saldatrice PM02: conferma 12/05/2027, 1,5 h, ordinaria; poi TECO.')],
     campi: [['Preventive', 'solo ore interne: nessuna scrittura (il tecnico è già nelle paghe)'], ['TECO', 'i piani ripartono da qui: taglierina a 105 h, saldatrice dal 12/05']],
     attesa: 'Nessun ordine aperto; i due piani sono «in regola».', fatto: function (h) { return pm(h).ordini.length >= 3 && pm(h).ordini.every(function (o) { return o.stato === 'chiuso'; }); }},
    {id: 'qmp-mtbf', g: G2, data: '12/05/2027', titolo: 'Leggi MTBF, MTTR e disponibilità della piegatubi', dove: {ep: PM + 'indicatori'}, percorso: 'Manutenzione → MTBF, MTTR e disponibilità',
     punti: [leggi('Piegatubi: 80 h lavorate, 1 guasto, 8 h di fermo.'), leggi('MTBF 80 h · MTTR 8 h · disponibilità 80 ÷ 88 = 90,91%.')],
     campi: [['MTBF', 'ore lavorate ÷ guasti = 80'], ['MTTR', 'fermo ÷ guasti = 8'], ['Disponibilità', '90,91%']], attesa: 'Sai dire alla direzione quanto è affidabile una macchina.'},

    // ══════════ 3 · L'investimento ══════════
    {id: 'qmp-progetto', g: G3, data: '03/05/2027', titolo: 'Crea il progetto d’investimento: cabina di verniciatura a polveri', dove: {ep: PS + 'struttura'}, percorso: 'Progetti → Struttura WBS e budget → «Nuovo progetto»',
     punti: [campo('#np-descrizione', 'Nome del progetto', 'Cabina di verniciatura a polveri'), scegli('#np-tipo', 'Tipo', 'investimento', 'investimento · diventa un cespite'), campo('#np-data', 'Inizio', '2027-05-03'), campo('#np-fine', 'Fine prevista', '2027-09-30'), premi(btn('np'), 'Crea il progetto')],
     campi: [['Progetto', 'Cabina di verniciatura a polveri'], ['Tipo', 'investimento'], ['Dal / al', '03/05/2027 → 30/09/2027']], attesa: 'Progetto P-0001 creato (CRTD).',
     fatto: function (h) { var p = ps(h); return !!(p && p.tipo === 'investimento'); }},
    {id: 'qmp-wbs', g: G3, data: '03/05/2027', titolo: 'Tre elementi WBS con il loro budget', dove: {ep: PS + 'struttura'}, percorso: 'Progetti → Struttura WBS e budget → «Elemento WBS e budget» (tre volte)',
     punti: [leggi('P-0001.1 «Cabina e forno di polimerizzazione» 24.000 €'), leggi('P-0001.2 «Impianto elettrico e aspirazione» 6.000 €'), leggi('P-0001.3 «Montaggio interno» 1.500 €')],
     campi: [['WBS 1', 'Cabina e forno · 24.000 €'], ['WBS 2', 'Impianto elettrico e aspirazione · 6.000 €'], ['WBS 3', 'Montaggio interno · 1.500 €'], ['Totale', '31.500 €']], attesa: 'Budget del progetto 31.500 €.',
     fatto: function (h) { var p = ps(h); return !!(p && p.wbs.length >= 3 && circa(p.wbs[0].budgetIniziale, 24000) && circa(p.wbs[1].budgetIniziale, 6000) && circa(p.wbs[2].budgetIniziale, 1500)); }},
    {id: 'qmp-rilascio', g: G3, data: '05/05/2027', titolo: 'Rilascia il progetto', dove: {ep: PS + 'struttura'}, percorso: 'Progetti → Struttura WBS e budget → «Rilascia il progetto (REL)»',
     punti: [campo('#rl-data', 'Data di rilascio', '2027-05-05'), premi(btn('rl'), 'Rilascia il progetto (REL)')], campi: [['Data', '05/05/2027']],
     attesa: 'Stato REL: da ora si possono imputare costi, mai oltre il budget di ogni WBS.', fatto: function (h) { var p = ps(h); return !!(p && p.rilascio); }},
    {id: 'qmp-ft1', g: G3, data: '10/05/2027', titolo: 'Fattura della cabina sulla WBS 1: immobilizzazione in corso', dove: {ep: PS + 'costi'}, percorso: 'Progetti → Fatture e ore sulle WBS → «Fattura del fornitore sulla WBS»',
     punti: [scegli('#ft-wbs', 'Elemento WBS', 'P-0001.1'), scegli('#ft-fornitore', 'Fornitore', 'F300', 'F300 Macchine Alfa'), campo('#ft-rif', 'Numero fattura', 'CV-501'), campo('#ft-imponibile', 'Imponibile', '22000'), campo('#ft-iva', 'IVA %', '22'), campo('#ft-data', 'Data', '2027-05-10'), premi(btn('ft'), 'Registra la fattura')],
     campi: [['WBS', 'P-0001.1'], ['Fattura', 'F300 · CV-501 · 22.000 € + IVA 22%']],
     attesa: 'D 01.90 Immobilizzazioni in corso 22.000 + D 14 IVA 4.840 / A 20 Fornitori 26.840. Non è un costo: è l’opera che sta nascendo.',
     fatto: function (h) { return circa(costoWbs(wbs(h, 1)), 22000); }},
    {id: 'qmp-sforo', g: G3, data: '14/05/2027', titolo: 'La fattura dell’impianto elettrico supera il budget: supplemento motivato', dove: {ep: PS + 'costi'}, percorso: 'Progetti → Fatture e ore → prima prova la fattura, poi «Aumenta il budget»',
     punti: [leggi('Prova a registrare F300 · CV-502 · 6.400 € sulla WBS P-0001.2: il controllo di disponibilità la blocca (restano 6.000).'), scegli('#sp-wbs', 'Elemento WBS', 'P-0001.2'), campo('#sp-importo', 'Supplemento', '400'),
       campo('#sp-motivo', 'Motivo', 'aspirazione potenziata richiesta dal consulente per la sicurezza delle polveri'), campo('#sp-data', 'Data', '2027-05-14'), premi(btn('sp'), 'Aumenta il budget')],
     campi: [['Blocco', 'costo 6.400 > residuo 6.000'], ['Supplemento', '+400 € motivato'], ['Budget WBS 2', '6.400 (iniziale 6.000)']], attesa: 'Budget WBS 2 a 6.400 €: ora la fattura passa.',
     fatto: function (h) { var w = wbs(h, 2); return !!(w && circa(w.budget, 6400) && w.supplementi.length); }},
    {id: 'qmp-ft2', g: G3, data: '14/05/2027', titolo: 'Registra la fattura dell’impianto elettrico', dove: {ep: PS + 'costi'}, percorso: 'Progetti → Fatture e ore sulle WBS → «Fattura del fornitore sulla WBS»',
     punti: [scegli('#ft-wbs', 'Elemento WBS', 'P-0001.2'), scegli('#ft-fornitore', 'Fornitore', 'F300'), campo('#ft-rif', 'Numero fattura', 'CV-502'), campo('#ft-imponibile', 'Imponibile', '6400'), campo('#ft-iva', 'IVA %', '22'), campo('#ft-data', 'Data', '2027-05-14'), premi(btn('ft'), 'Registra la fattura')],
     campi: [['Fattura', 'F300 · CV-502 · 6.400 € + IVA'], ['Residuo WBS 2', '0']], attesa: 'Immobilizzazione in corso 28.400 €.', fatto: function (h) { return circa(costoWbs(wbs(h, 2)), 6400); }},
    {id: 'qmp-ore', g: G3, data: '21/05/2027', titolo: 'Ore interne sul montaggio: saldatori e tecnico', dove: {ep: PS + 'costi'}, percorso: 'Progetti → Fatture e ore sulle WBS → «Ore interne sulla WBS» (due volte)',
     punti: [leggi('WBS P-0001.3, Saldatura, 30 ore, 20/05/2027 → 840 €.'), leggi('WBS P-0001.3, Tecnico, 12 ore, 21/05/2027 → 384 €.')],
     campi: [['Saldatura', '30 h × 28 €/h = 840'], ['Tecnico', '12 h × 32 €/h = 384'], ['Totale WBS 3', '1.224 su 1.500']], attesa: 'Nessuna scrittura adesso: il personale è già nelle paghe. Le ore aspettano la liquidazione.',
     fatto: function (h) { return circa(costoWbs(wbs(h, 3)), 1224); }},
    {id: 'qmp-avanz', g: G3, data: '28/05/2027', titolo: 'Avanzamento: le tre WBS sono finite', dove: {ep: PS + 'avanzamento'}, percorso: 'Progetti → Avanzamento, liquidazione e chiusura → «Avanzamento fisico» (tre volte)',
     punti: [leggi('P-0001.1, P-0001.2 e P-0001.3: 100%.'), leggi('Valore guadagnato: WBS 1 EV 24.000 su 22.000 spesi → CPI 1,09 (hai speso meno del budget).')],
     campi: [['Avanzamento', '100% su tutte le WBS'], ['CPI WBS 1', '24.000 ÷ 22.000 = 1,09']], attesa: 'Progetto pronto per la liquidazione.',
     fatto: function (h) { var p = ps(h); return !!(p && p.wbs.length >= 3 && p.wbs.every(function (w) { return w.avanzamento === 100; })); }},
    {id: 'qmp-liquida', g: G3, data: '31/05/2027', titolo: 'Liquidazione: i lavori interni diventano immobilizzazione', dove: {ep: PS + 'avanzamento'}, percorso: 'Progetti → Avanzamento, liquidazione e chiusura → «Liquida le ore interne»',
     punti: [campo('#lq-data', 'Data', '2027-05-31'), premi(btn('lq'), 'Liquida le ore interne (CJ88)')], campi: [['Scrittura', 'D 01.90 1.224 / A 43 Incrementi di immobilizzazioni per lavori interni 1.224']],
     attesa: 'Conto 43 (voce A4 del conto economico) a 1.224: il costo dei saldatori resta nelle paghe, ma l’opera costruita in casa è un valore.',
     fatto: function (h) { return circa(-saldo(h, '43'), 1224); }},
    {id: 'qmp-chiudi', g: G3, data: '31/05/2027', titolo: 'Chiudi il progetto: nasce il cespite', dove: {ep: PS + 'avanzamento'}, percorso: 'Progetti → Avanzamento, liquidazione e chiusura → «Chiudi il progetto»',
     punti: [campo('#lq-data', 'Data', '2027-05-31'), scegli('#lq-classe', 'Classe del cespite', 'IMP', 'Impianti e macchinari (10%)'), premi(btn('lq', 'ch'), 'Chiudi il progetto')],
     campi: [['Valore del cespite', '22.000 + 6.400 + 1.224 = 29.624 €'], ['Scrittura', 'D 01 Impianti 29.624 / A 01.90 29.624']],
     attesa: 'Immobilizzazioni in corso a zero; nei Cespiti c’è la «Cabina di verniciatura a polveri» da 29.624 € in funzione dal 31/05/2027, ammortamento 10%.',
     fatto: function (h) { var p = ps(h); return !!(p && p.stato === 'TECO' && p.cespite && circa(saldo(h, '01.90'), 0)); }},
    {id: 'qmp-fine', g: G3, data: '31/05/2027', titolo: 'Che cosa hai imparato', dove: {ep: PS + 'avanzamento'}, percorso: 'Progetti → Avanzamento, liquidazione e chiusura',
     punti: [leggi('Qualità: giudichi la merce, non la sposti; il magazzino blocca, la contabilità vede solo la rottamazione.'), leggi('Manutenzione: ordinaria a costo (54.20), straordinaria al cespite; le ore dei tecnici non si registrano due volte.'), leggi('Investimento: 01.90 durante i lavori, A4 per i lavori interni, cespite alla chiusura.')],
     campi: [['Per la direzione', 'cabina pronta a 29.624 €, 1.876 € sotto il budget di 31.500']], attesa: 'Hai collegato qualità, manutenzione e investimenti alla contabilità dell’azienda.'}
  ];

  window.MSA_ESERCIZIO = {codice: 'qualita-manutenzione-progetti', titolo: 'Maggio 2027: qualità, manutenzione e un investimento (continua Dicembre)', versione: 'erp-ft', pannelloAutomatico: true, verificaRagioneria: false, passi: passi};
})();
