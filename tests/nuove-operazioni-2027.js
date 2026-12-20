// Capitoli 17-19 di «Dicembre: dalla costituzione alla riapertura» (operazioni 2027 dopo la consegna).
// Chiamato da tests/esercizio-dicembre-wms.js a lavoro finito: ogni operazione si fa DALLE PAGINE (moduli veri,
// prima nota compilata riga per riga), poi si controllano scritture, saldi, spunta della guida e report.
const {spawnSync} = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
module.exports = function (c) {
  const {apri, ok, vicino} = c;
  const passi = () => c.p.w.MSA_ESERCIZIO.passi;
  const nuovi = () => passi().filter(x => x.cantiere);
  const prima = JSON.parse(JSON.stringify(c.p.S()));
  // 233 passi con il budget CPM (percorso-cpm-completo.js), 214 senza: in entrambi i casi la consegna resta l'ultimo dei vecchi
  const ic = passi().findIndex(x => x.titolo === 'Consegna il lavoro al docente');
  ok(ic >= 0 && passi().slice(0, ic + 1).every(x => !x.cantiere), 'i passi di prima restano agli stessi indici, fino alla consegna (indice ' + ic + ')');
  ok(nuovi().length === 28 && passi().length === ic + 1 + 28 && (passi().length === 261 || passi().length === 242), '28 passi nuovi in coda: ' + nuovi().length + '/' + passi().length);
  ok(nuovi().every(x => passi().indexOf(x) > ic), 'tutti i passi nuovi sono DOPO la consegna');
  ok(nuovi().every(x => !x.contabile || (x.punti || x.prepara)), 'ogni passo contabile nuovo ha la guida luminosa a punti');
  const saldo = (conto, alla) => { let t = 0; c.p.S().registrazioni.forEach(r => { if (r.stornato || r.stornoDi || (alla && r.data > alla)) return; if (['epilogo', 'stato patrimoniale', 'riapertura'].includes(r.chiusura)) return; r.righe.forEach(x => { if (x.conto === conto) t += x.dareAvere === 'DARE' ? x.importo : -x.importo; }); }); return Math.round(t * 100) / 100; };
  const passo = pezzo => nuovi().find(x => x.titolo.indexOf(pezzo) >= 0);
  const fatto = pezzo => { const x = passo(pezzo); ok(!!x, 'passo «' + pezzo + '» presente'); if (!x) return; if (x.prepara) x.prepara({S: c.p.S()}); ok(!x.fatto || x.fatto({S: c.p.S()}), 'guida spuntata dallo stato: ' + x.titolo); };
  const nonFatto = pezzo => { const x = passo(pezzo); if (x && x.fatto) ok(!x.fatto({S: c.p.S()}), 'non ancora spuntato prima dell’operazione: ' + x.titolo); };
  const bene = (r, m) => ok(/lab-esito ok/.test(r) || / ok /.test(' ' + String(r).split(' ')[1] + ' '), m + ' → ' + String(r).slice(0, 160));
  // prima nota libera compilata come farebbe l'allieva, anche il cliente/fornitore sulle righe 11 e 20
  function pn(data, testo, rif, righe, m) {
    c.p = apri('erp_fi', 'prima_nota'); const p = c.p, f = p.lab.querySelector('#fi-free-form');
    for (let i = 2; i < righe.length; i++) p.lab.querySelector('#fi-free-add').click();
    const rr = p.lab.querySelectorAll('#fi-free-rows tbody tr');
    f.querySelector('[name="dataDoc"]').value = data; f.querySelector('[name="data"]').value = data;
    f.querySelector('[name="descrizione"]').value = testo; f.querySelector('[name="rif"]').value = rif;
    righe.forEach(([conto, da, v, partner], i) => { const s = rr[i].querySelector('.fi-conto'); s.value = conto; s.dispatchEvent(new p.w.Event('change'));
      rr[i].querySelector('.fi-da').value = da; rr[i].querySelector('.fi-val').value = String(v); if (partner) rr[i].querySelector('.fi-partner').value = partner; });
    f.dispatchEvent(new p.w.Event('submit', {cancelable: true}));
    ok(/registrato nel libro giornale/.test(p.lab.querySelector('#fi-free-msg').textContent), m + ': ' + p.lab.querySelector('#fi-free-msg').textContent);
  }
  // il passo calcola gli importi dallo stato: la prima nota usa quelli
  const righeDi = pezzo => { const x = passo(pezzo); x.prepara({S: c.p.S()}); return x.campi.filter(k => /^Posizione /.test(k[0])).map(k => { const [conto, lato, imp, partner] = k[1].split(' · ');
    return [conto, lato === 'Dare' ? 'DARE' : 'AVERE', Number(imp.replace(/\./g, '').replace(',', '.')), partner]; }); };
  const banca0 = saldo('10');

  // ── 17 · Ri.Ba. ──
  nonFatto('fattura a Edil Sigma');
  c.p = apri('erp_fi', 'fatture'); bene(c.p.fai('fs', {cliente: 'C400', testo: 'noleggio 60 transenne cantiere via Pisana maggio 2027', imponibile: '2000', iva: '22', scadenza: '2027-06-30', data: '2027-05-03'}), 'FB70 Edil Sigma'); fatto('fattura a Edil Sigma');
  c.p = apri('erp_fi', 'fatture'); bene(c.p.fai('fs', {cliente: 'C600', testo: 'noleggio 45 transenne fiera dell’usato maggio 2027', imponibile: '1500', iva: '22', scadenza: '2027-06-30', data: '2027-05-03'}), 'FB70 Usato Epsilon'); fatto('fattura a Usato Epsilon');
  const fS = c.p.S().fattureServizi.find(f => f.cliente === 'C400' && f.data === '2027-05-03'), fE = c.p.S().fattureServizi.find(f => f.cliente === 'C600' && f.data === '2027-05-03');
  ok(fS.totale === 2440 && fE.totale === 1830, 'totali 2.440 e 1.830');
  for (const f of [fS, fE]) { c.p = apri('erp_fi', 'sdi'); bene(c.p.fai('sd', {fattura: f.numero, data: '2027-05-03'}), 'SdI ' + f.numero); }
  fatto('Trasmetti allo SdI le due fatture');
  const pr = passo('Ri.Ba. di Edil Sigma salvo'); pr.prepara({S: c.p.S()}); ok(pr.punti[0].valore === fS.numero && pr.punti[0].sel === '#rp-fattura', 'la guida luminosa indica la fattura vera di Edil Sigma');
  c.p = apri('erp_tesoreria', 'riba'); bene(c.p.fai('rp', {fattura: fS.numero, scadenza: '', anticipo: '80', commissione: '4', data: '2027-05-05'}), 'Ri.Ba. Edil Sigma'); fatto('Ri.Ba. di Edil Sigma salvo');
  c.p = apri('erp_tesoreria', 'riba'); bene(c.p.fai('rp', {fattura: fE.numero, scadenza: '', anticipo: '80', commissione: '4', data: '2027-05-05'}), 'Ri.Ba. Usato Epsilon'); fatto('Ri.Ba. di Usato Epsilon salvo');
  vicino(saldo('36'), -3416, 'anticipi SBF 1.952 + 1.464');
  // ── sopravvenienze ──
  c.p = apri('erp_fi', 'passive'); bene(c.p.fai('fp', {fornitore: 'F460', rif: 'TT-2027-0458', conto: '85', testo: 'trasporto del 22/12/2026 non rilevato nel 2026', imponibile: '150', iva: '22', detraibile: '100', dal: '', al: '', scadenza: '2027-06-30', data: '2027-05-20'}), 'FB60 sopravvenienza passiva'); fatto('arriva tardi la fattura');
  vicino(saldo('85'), 150, 'sopravvenienza passiva');
  c.p = apri('erp_fi', 'sopravvenienze'); bene(c.p.fai('sv', {compagnia: 'F400', rif: 'REG-2027-031', testo: 'rimborso per regolazione del premio 2026', importo: '180', data: '2027-05-24'}), 'sopravvenienza attiva'); fatto('l’assicurazione rimborsa');
  pn('2027-05-25', 'versamento dei soci in conto capitale', 'VCC-2027-01', [['10', 'DARE', 10000], ['30.20', 'AVERE', 10000]], 'versamento in conto capitale'); fatto('in conto capitale');
  pn('2027-05-25', 'finanziamento infruttifero dei soci', 'FIN-SOCI-2027', [['10', 'DARE', 15000], ['37.20', 'AVERE', 15000]], 'finanziamento soci'); fatto('finanziamento soci');
  c.p = apri('erp_fi', 'sopravvenienze'); bene(c.p.fai('ii', {sopravvenienza: 'REG-2027-031', data: '2027-05-31'}), 'incasso rimborso'); fatto('Incassa il rimborso');
  vicino(saldo('84', '2026-12-31'), -500, 'la sopravvenienza 2026 (500) non cambia');
  // ── esiti Ri.Ba. ──
  const rS = c.p.S().tes.riba.find(x => x.fattura === fS.numero), rE = c.p.S().tes.riba.find(x => x.fattura === fE.numero);
  c.p = apri('erp_tesoreria', 'riba'); bene(c.p.fai('re', {riba: rS.numero, risultato: 'pagata', spese: '', data: '2027-06-30'}), 'esito Edil Sigma'); fatto('Edil Sigma: esito a buon fine');
  c.p = apri('erp_tesoreria', 'riba'); bene(c.p.fai('re', {riba: rE.numero, risultato: 'insoluta', spese: '7,50', data: '2027-06-30'}), 'insoluto Epsilon'); fatto('Usato Epsilon: insoluta');
  vicino(saldo('36'), 0, 'anticipi SBF chiusi'); vicino(c.p.w.SD4.N.saldo('11', 'C600'), 1830, 'il credito di Usato Epsilon resta aperto');
  // ── F24 di giugno: dalle imposte 2026 del lavoro ──
  const imp = c.p.S().chiusura.imposte.find(x => x.anno === '2026');
  const r24 = righeDi('F24 del 30 giugno'); const pagatoGiugno = r24.find(x => x[0] === '10')[2];
  ok(Math.abs(pagatoGiugno - (imp.ires > 257.52 ? imp.ires * 1.5 : imp.ires)) < 0.011, 'F24 giugno = saldo IRES ' + imp.ires + ' + primo acconto 50% → ' + pagatoGiugno);
  pn('2027-06-30', 'F24 30/06/2027 saldo IRES 2026 e primo acconto IRES 2027', 'F24-2027-06-30', r24, 'F24 giugno'); fatto('F24 del 30 giugno');
  vicino(saldo('23'), 0, 'debito IRES 2026 chiuso'); vicino(saldo('35'), -imp.irap, 'IRAP 2026 dimenticata: ancora aperta');
  const sol = passo('Sollecita Usato Epsilon'); ok(!!sol && !sol.fatto, 'sollecito: passo di lettura');
  const rv = righeDi('Ravvedimento operoso'), R = imp.irap;
  vicino(rv.find(x => x[0] === '85.10')[2], Math.round(R * 0.25 * 0.5 * 10 / 15 / 10 * 100) / 100, 'sanzione 0,833%');
  vicino(rv.find(x => x[0] === '60.20')[2], Math.round(R * 0.034 * 10 / 365 * 100) / 100, 'interessi 3,40% per 10 giorni');
  pn('2027-07-10', 'ravvedimento saldo IRAP 2026', 'F24-2027-07-10', rv, 'ravvedimento'); fatto('Ravvedimento operoso');
  vicino(saldo('35'), 0, 'debito IRAP 2026 chiuso col ravvedimento');
  // ── 18 ──
  const rp = righeDi('liquidazione giudiziale'), fondo = -saldo('11.90', '2027-09-19');
  ok(rp.some(x => x[0] === '11.90' && Math.abs(x[2] - fondo) < 0.005) || fondo < 0.005, 'si usa tutto il fondo svalutazione del lavoro: ' + fondo);
  pn('2027-09-20', 'Usato Epsilon in liquidazione giudiziale: nota di variazione e stralcio', 'NV-2027-01', rp, 'credito perso'); fatto('liquidazione giudiziale');
  vicino(c.p.w.SD4.N.saldo('11', 'C600'), 0, 'credito Epsilon chiuso'); vicino(saldo('11.90'), 0, 'fondo svalutazione usato'); vicino(saldo('62'), 1500 - fondo, 'perdita su crediti = imponibile − fondo');
  const cassa0 = saldo('10.50');
  pn('2027-10-05', 'anticipo di cassa trasferta Bologna', 'ANT-2027-10', [['09.40', 'DARE', 150], ['10.50', 'AVERE', 150]], 'anticipo di cassa'); fatto('Anticipo di cassa');
  vicino(saldo('10.50'), cassa0 - 150, 'la cassa contanti scende di 150');
  pn('2027-10-08', 'nota spese NS-2027-10', 'NS-2027-10', [['54.40', 'DARE', 162], ['54.50', 'DARE', 44], ['54.30', 'DARE', 28.30], ['14', 'DARE', 12.20], ['09.40', 'AVERE', 150], ['10', 'AVERE', 96.50]], 'nota spese'); fatto('Nota spese del magazziniere');
  vicino(saldo('09.40'), 0, 'anticipo giustificato');
  pn('2027-10-20', 'estratto carta 4417 ottobre', 'CC-4417-2027-10', [['54.40', 'DARE', 180], ['54.60', 'DARE', 40], ['14', 'DARE', 26.80], ['38.20', 'AVERE', 246.80]], 'estratto carta'); fatto('registra le spese dell’estratto');
  nonFatto('addebita l’estratto della carta');
  pn('2027-11-15', 'addebito estratto carta', 'CC-4417-2027-10', [['38.20', 'DARE', 246.80], ['10', 'AVERE', 246.80]], 'addebito carta'); fatto('addebita l’estratto della carta');
  vicino(saldo('38.20'), 0, 'carta riconciliata');
  const rn = righeDi('F24 del 30 novembre'), pagatoNov = (rn.find(x => x[0] === '10') || [0, 0, 0])[2];
  pn('2027-11-30', 'F24 30/11/2027 acconti 2027', 'F24-2027-11-30', rn, 'F24 novembre'); fatto('F24 del 30 novembre');
  vicino(saldo('17.10'), imp.ires > 20.66 ? imp.ires : 0, 'acconti IRES 2027 = 100% IRES 2026'); vicino(saldo('17.20'), imp.irap > 20.66 ? imp.irap : 0, 'acconti IRAP 2027 = 100% IRAP 2026');
  const t = righeDi('rivalutazione del fondo'), F = -saldo('31', '2026-12-31'), riv = Math.round(F * 2.311148) / 100;
  vicino(t[0][2], riv, 'rivalutazione TFR = fondo 31/12/2026 ' + F + ' × 2,311148%');
  pn('2027-12-31', 'rivalutazione TFR 2027', 'TFR-RIV-2027', t, 'rivalutazione TFR'); fatto('rivalutazione del fondo');
  const imposta = t.find(x => x[0] === '29.20')[2]; vicino(imposta, Math.round(riv * 17) / 100, 'imposta sostitutiva 17%');
  const g = righeDi('fondo garanzia'); vicino(g[0][2], Math.round(6000 * 0.02 * 100) / 100, 'garanzia 2% delle vendite 2027 (6.000)');
  pn('2027-12-31', 'accantonamento fondo garanzia', 'GAR-2027', g, 'garanzia'); fatto('fondo garanzia');
  pn('2028-02-15', 'riparazione in garanzia', '27/2028', [['39.50', 'DARE', 80], ['14', 'DARE', 17.60], ['20', 'AVERE', 97.60, 'F498']], 'riparazione in garanzia'); fatto('Riparazione in garanzia');
  vicino(saldo('39.50'), -40, 'fondo garanzia residuo');
  pn('2028-02-16', 'F24 saldo imposta sostitutiva TFR', 'F24-2028-02-16', righeDi('saldo dell’imposta sostitutiva'), 'saldo sostitutiva'); fatto('saldo dell’imposta sostitutiva');
  vicino(saldo('29.20'), 0, 'imposta sostitutiva versata');
  const ravvTot = rv.find(x => x[0] === '10')[2];
  vicino(Math.round((saldo('10') - banca0) * 100) / 100, Math.round((1952 + 1464 - 8 + 488 - 1464 - 7.5 + 180 + 25000 - pagatoGiugno - ravvTot - 96.50 - 246.80 - pagatoNov - imposta) * 100) / 100, 'banca dopo le operazioni 2027');
  // tutti i passi nuovi spuntati dallo stato vero; i vecchi ancora spuntati
  const S = c.p.S();
  for (const x of nuovi().filter(y => y.fatto)) { if (x.prepara) x.prepara({S}); ok(x.fatto({S}), 'spunta finale nuova: ' + x.titolo); }
  for (const x of passi().filter(y => y.fatto && !y.cantiere)) ok(x.fatto({S}), 'spunta vecchia conservata: ' + x.titolo);
  // conti 2026 identici: le operazioni nuove sono tutte dopo l'approvazione del bilancio
  ok(prima.registrazioni.every((r, i) => JSON.stringify(r) === JSON.stringify(S.registrazioni[i])), 'nessuna scrittura di prima è cambiata');
  ok(S.registrazioni.slice(prima.registrazioni.length).every(r => r.data >= '2027-05-01'), 'le scritture nuove sono tutte da maggio 2027');
  // report: stesso esito e stessi numeri attesi prima e dopo; i controlli 2027 si aggiungono solo con le operazioni nuove
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'msa-2027-')), a = path.join(dir, 'prima.json'), b = path.join(dir, 'dopo.json');
  fs.writeFileSync(a, JSON.stringify(prima)); fs.writeFileSync(b, JSON.stringify(S));
  const py = spawnSync(process.env.PYTHON || 'python3', ['-c', [
    'import json,sys', 'from app.report import Lavoro', 'from app.esercizi import attesi_esercizio',
    'p=json.load(open(sys.argv[1])); d=json.load(open(sys.argv[2]))',
    'ap=attesi_esercizio("dicembre-wms",p); ad=attesi_esercizio("dicembre-wms",d)',
    'assert ad[:len(ap)]==ap, "attesi cambiati"', 'nuovi=[x[0] for x in ad[len(ap):]]', 'assert not [x for x in ap if x[0].startswith("d7_")], ap',
    'rp=Lavoro(p).confronto("dicembre-wms"); rd=Lavoro(d).confronto("dicembre-wms")',
    'assert all(x["ok"] for x in rp) and all(x["ok"] for x in rd), [x for x in rd if not x["ok"]]',
    'print("OK report 2027: %d controlli di prima invariati, %d nuovi solo con le operazioni 2027 %s" % (len(rp), len(rd)-len(rp), nuovi))'].join('\n'), a, b], {cwd: path.join(__dirname, '..'), encoding: 'utf8'});
  ok(py.status === 0, 'report prima/dopo: ' + py.stdout + py.stderr); process.stdout.write(py.stdout);
  fs.rmSync(dir, {recursive: true, force: true});
};
