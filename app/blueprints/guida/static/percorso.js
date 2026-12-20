/* MASTERSAPSTYLE Academy — «Il mio percorso» (corso Amministrazione, Firenze: richieste 2 e 3 del questionario del 19/12/2026).
   Si aggiunge a pannello.js, cosa-successo.js e cronologia.js SENZA cambiarne la logica e senza toccare i motori ERP:
     1. scheda «📒 Che cosa hai registrato» sotto ogni passo completato: documento, scrittura effettiva, una frase per riga,
        saldi prima → dopo, equilibrio Attivo = Passivo + Patrimonio netto + Risultato, spiegazione del passo e link al giornale;
     2. ripasso della partita doppia: i tuoi tentativi (anche quelli sbagliati) accanto alla scrittura corretta;
     3. riquadro «Hai appena fatto» (ultima scrittura registrata) che resta visibile anche al passo successivo;
     4. nel libro giornale: per ogni documento, il passo dell'esercizio che l'ha prodotto (clic = rivedi in sola lettura);
     5. per la relazione professionale (pannello.js): la scrittura effettivamente registrata in ogni passo.
   Legge soltanto: lo stato (MSA_STATO_CORRENTE), il collegamento passo → scrittura che cronologia.js salva in S.msaCronologia
   e gli esiti del laboratorio di ragioneria (S.msaRagioneria.esiti). Non scrive nulla nello stato dell'allievo.
   Le frasi sono generate con regole fisse dal piano dei conti: nessuna intelligenza artificiale esterna. */
(function () {
  'use strict';
  var E = window.MSA_ESERCIZIO;
  if (!E || !E.passi || window.MSA_PERCORSO_API) return;
  var PASSI = E.passi;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var testo = function (h) { var d = document.createElement('div'); d.innerHTML = String(h == null ? '' : h); return d.textContent || ''; };
  var eur = function (x) { return (Number(x) || 0).toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
  var r2 = function (x) { return Math.round((Number(x) || 0) * 100) / 100; };
  var fd = function (d) { return String(d || '').split('-').reverse().join('/'); };
  var ss = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

  function stato() {
    try { if (typeof window.MSA_STATO_CORRENTE === 'function') { var s = window.MSA_STATO_CORRENTE(); if (s) return s; } } catch (e) { /* non pronto */ }
    try { if (typeof STATO !== 'undefined' && STATO) return STATO; } catch (e) { /* nessun simulatore */ }
    return null;
  }
  var API = function () { return window.MSA_GUIDA_API || null; };
  var stati = function () { try { return (API() && API().stati()) || []; } catch (e) { return []; } };
  var corrente = function () { try { return API() ? API().passo() : -1; } catch (e) { return -1; } };

  // ── piano dei conti: natura del conto ──
  function infoConto(S, cod) { var c = ((S && S.pianoDeiConti) || []).filter(function (x) { return String(x.codice) === String(cod); })[0]; return c || {codice: cod, nome: String(cod), tipo: ''}; }
  // Il patrimonio netto è nel piano dei conti tra i PASSIVO: lo si riconosce dal nome (capitale, riserve, utile o perdita d'esercizio)
  var PN_NOME = /capitale e riserve|capitale sociale|riserv|utile \(perdita\)|utile.*esercizio|perdita.*esercizio|patrimonio netto/i;
  function natura(c) {
    if (c.tipo === 'PASSIVO' && PN_NOME.test(c.nome || '')) return 'PN';
    return c.tipo || '';
  }
  var NOME_NATURA = {ATTIVO: 'Attività', PASSIVO: 'Passività', PN: 'Patrimonio netto', COSTO: 'Costo · conto economico', RICAVO: 'Ricavo · conto economico', CHIUSURA: 'Conto di chiusura'};

  // ── «che cosa è successo»: una frase per ogni riga della scrittura ──
  var SIGNIFICATO = [
    [/fondo ammortamento/i, {AVERE: 'il bene perde valore a bilancio con la quota di ammortamento', DARE: 'il fondo si chiude insieme al bene (vendita o eliminazione)'}],
    [/impianti|macchinari|mezzi di movimentazione|attrezzature|fabbricati|automezzi|arredi/i, {DARE: 'l\'azienda possiede un bene durevole in più (cespite), che userà per più anni', AVERE: 'il bene durevole esce dal patrimonio (vendita o eliminazione)'}],
    [/crediti verso clienti|clienti/i, {DARE: 'il cliente ci deve dei soldi', AVERE: 'il cliente ha pagato o il credito si chiude'}],
    [/crediti verso soci/i, {DARE: 'i soci si sono impegnati a versare il capitale', AVERE: 'i soci hanno versato quanto promesso'}],
    [/banca|cassa|assegni ricevuti/i, {DARE: 'entrano soldi sul conto', AVERE: 'escono soldi dal conto'}],
    [/iva a credito/i, {DARE: 'l\'IVA pagata sugli acquisti si potrà recuperare dall\'Erario', AVERE: 'l\'IVA a credito si usa nella liquidazione'}],
    [/magazzino|merci|rimanenze/i, {DARE: 'in magazzino c\'è più valore', AVERE: 'esce valore dal magazzino'}],
    [/risconti attivi|ratei attivi/i, {DARE: 'una parte del costo o del ricavo appartiene a un altro esercizio', AVERE: 'la quota rinviata torna nell\'esercizio giusto'}],
    [/iva a debito/i, {AVERE: 'dobbiamo versare all\'Erario l\'IVA incassata dai clienti', DARE: 'l\'IVA a debito si chiude nella liquidazione'}],
    [/fornitori|fatture da ricevere/i, {AVERE: 'dobbiamo pagare il fornitore', DARE: 'il debito verso il fornitore si riduce o si paga'}],
    [/acconti da clienti/i, {AVERE: 'il cliente ha anticipato soldi per un lavoro non ancora fatto', DARE: 'l\'acconto si chiude con la fattura finale'}],
    [/erario|inps|inail|ritenute/i, {AVERE: 'dobbiamo versare all\'ente o all\'Erario', DARE: 'il debito verso l\'ente si paga (F24)'}],
    [/dipendenti|amministratori|tfr/i, {AVERE: 'dobbiamo pagare le persone che lavorano per l\'azienda', DARE: 'il debito verso le persone si paga'}],
    [/mutui|banca c\/anticipi|factor|leasing/i, {AVERE: 'la banca o la società finanziaria ci ha prestato soldi', DARE: 'il debito finanziario si riduce'}],
    [/ratei passivi|risconti passivi/i, {AVERE: 'una parte del costo o del ricavo appartiene a un altro esercizio', DARE: 'la quota rinviata torna nell\'esercizio giusto'}]
  ];
  function significato(c, lato) {
    for (var i = 0; i < SIGNIFICATO.length; i++) if (SIGNIFICATO[i][0].test(c.nome || '') && SIGNIFICATO[i][1][lato]) return SIGNIFICATO[i][1][lato];
    var n = natura(c);
    if (n === 'ATTIVO') return lato === 'DARE' ? 'l\'azienda ha di più (soldi, crediti, beni)' : 'l\'azienda ha di meno';
    if (n === 'PASSIVO') return lato === 'AVERE' ? 'l\'azienda deve qualcosa a qualcuno' : 'il debito si riduce o si paga';
    if (n === 'PN') return lato === 'AVERE' ? 'i mezzi propri dell\'azienda crescono' : 'i mezzi propri dell\'azienda si riducono';
    if (n === 'COSTO') return lato === 'DARE' ? 'nasce un costo: il risultato dell\'esercizio scende' : 'il costo si riduce: il risultato sale';
    if (n === 'RICAVO') return lato === 'AVERE' ? 'nasce un ricavo: il risultato dell\'esercizio sale' : 'il ricavo si riduce: il risultato scende';
    if (n === 'CHIUSURA') return 'serve a chiudere o riaprire i conti a fine esercizio';
    return 'movimento in ' + (lato === 'DARE' ? 'Dare' : 'Avere');
  }
  // aumenta o diminuisce? Dipende dalla natura: attività e costi crescono in Dare; passività, PN e ricavi in Avere.
  // Il fondo ammortamento è un'attività che cresce in Avere (riduce il valore del bene).
  function verbo(c, lato) {
    var n = natura(c);
    if (/fondo ammortamento|fondo svalutazione/i.test(c.nome || '')) return lato === 'AVERE' ? 'aumenta' : 'diminuisce';
    if (n === 'ATTIVO' || n === 'COSTO') return lato === 'DARE' ? 'aumenta' : 'diminuisce';
    if (n === 'PASSIVO' || n === 'PN' || n === 'RICAVO') return lato === 'AVERE' ? 'aumenta' : 'diminuisce';
    return lato === 'DARE' ? 'si muove in Dare' : 'si muove in Avere';
  }
  function frase(S, riga) {
    var c = infoConto(S, riga.conto);
    return c.codice + ' ' + c.nome + ' (' + (NOME_NATURA[natura(c)] || 'conto') + ') ' + verbo(c, riga.dareAvere) + ' di ' + eur(riga.importo) + ' €: ' + significato(c, riga.dareAvere) + '.';
  }

  // ── saldi ed equilibrio ──
  function saldo(regs, cod) {
    return r2(regs.reduce(function (t, r) { return t + (r.righe || []).filter(function (x) { return String(x.conto) === String(cod); }).reduce(function (u, x) { return u + (x.dareAvere === 'DARE' ? Number(x.importo) : -Number(x.importo)); }, 0); }, 0));
  }
  var conSegno = function (v) { return Math.abs(v) < 0.005 ? '0,00' : eur(Math.abs(v)) + (v > 0 ? ' D' : ' A'); };
  function equilibrio(S, regs) {
    var t = {ATTIVO: 0, PASSIVO: 0, PN: 0, COSTO: 0, RICAVO: 0, CHIUSURA: 0, ALTRO: 0};
    regs.forEach(function (r) { (r.righe || []).forEach(function (x) {
      var n = natura(infoConto(S, x.conto)), v = x.dareAvere === 'DARE' ? Number(x.importo) : -Number(x.importo);
      t[t[n] === undefined ? 'ALTRO' : n] += v;
    }); });
    var attivo = r2(t.ATTIVO), passivo = r2(-t.PASSIVO), pn = r2(-t.PN), risultato = r2(-(t.COSTO + t.RICAVO)), chiusura = r2(t.CHIUSURA), altro = r2(t.ALTRO);
    return {attivo: attivo, passivo: passivo, pn: pn, risultato: risultato, chiusura: chiusura, altro: altro,
      quadra: Math.abs(attivo + chiusura + altro - passivo - pn - risultato) < 0.005};
  }
  var quadrata = function (r) { return Math.abs((r.righe || []).reduce(function (t, x) { return t + (x.dareAvere === 'DARE' ? Number(x.importo) : -Number(x.importo)); }, 0)) < 0.005; };

  // ── collegamento passo → scritture (lo salva cronologia.js) ──
  function mappa(S) { return ((S && S.msaCronologia) || {})[E.codice] || {}; }
  function scrittureDel(i, S) {
    S = S || stato(); if (!S) return [];
    var m = mappa(S);
    return (S.registrazioni || []).filter(function (r) { return m[r.id] === i; });
  }
  function passoDi(r, S) { var v = mappa(S || stato())[r.id]; return v == null ? -1 : v; }
  // registrazioni presenti prima della prima scrittura del passo (per i saldi «prima»)
  function primaDi(S, regs) {
    var tutte = S.registrazioni || [], ids = regs.map(function (r) { return r.id; });
    var k = tutte.findIndex(function (r) { return ids.indexOf(r.id) >= 0; });
    return k < 0 ? tutte.slice() : tutte.slice(0, k);
  }
  function esitoQuiz(S, r) {
    return (((S.msaRagioneria || {}).esiti) || []).filter(function (e) { return String(e.documento) === String(r.numero) || String(e.documento) === String(r.id); })[0] || null;
  }
  function inQuiz(S, regs) {
    var Q = window.MSA_RAGIONERIA; if (!Q || typeof Q.bloccati !== 'function') return false;
    try {
      var b = Q.bloccati(S) || [];
      return regs.some(function (r) { return b.some(function (q) { var d = q.documento || {}; return d.id != null && r.id != null ? String(d.id) === String(r.id) : String(d.numero) === String(r.numero); }); });
    } catch (e) { return false; }
  }
  function prefisso() { var m = location.pathname.match(/^\/[^\/]+\/s4\//); return m ? m[0] : ''; }
  function linkGiornale(r) { var p = prefisso(); return p && r.numero ? p + 'contabilita-s4/#fi-doc-' + encodeURIComponent(r.numero) : ''; }
  var tipoDoc = function (t) { t = String(t || 'Documento').replace(/_/g, ' ').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
  function controparte(r) { var x = (r.righe || []).filter(function (y) { return y.partner; })[0]; return x ? x.partner : ''; }

  // ── HTML della scheda (riusato da scheda nel pannello, cronologia e relazione) ──
  function tabellaScrittura(S, r) {
    var td = 0, ta = 0;
    var righe = (r.righe || []).map(function (x) {
      var c = infoConto(S, x.conto);
      if (x.dareAvere === 'DARE') td += Number(x.importo); else ta += Number(x.importo);
      return '<tr><td>' + esc(c.codice) + ' ' + esc(c.nome) + (x.testo ? ' <small>· ' + esc(x.testo) + '</small>' : '') + '</td><td class="n">' + (x.dareAvere === 'DARE' ? eur(x.importo) : '') + '</td><td class="n">' + (x.dareAvere === 'AVERE' ? eur(x.importo) : '') + '</td></tr>';
    }).join('');
    return '<table class="msa-pc-tab"><tr><th>Conto</th><th class="n">Dare €</th><th class="n">Avere €</th></tr>' + righe +
      '<tr class="tot"><th>Totale</th><td class="n">' + eur(td) + '</td><td class="n">' + eur(ta) + '</td></tr></table>' +
      '<p class="msa-pc-check">' + (quadrata(r) ? '✓ Dare = Avere: la scrittura è in pareggio.' : '⚠ Dare e Avere non coincidono: segnala la scrittura al docente.') + '</p>';
  }
  function htmlSaldi(S, regs) {
    var vecchie = primaDi(S, regs), tutte = vecchie.concat(regs), conti = [];
    regs.forEach(function (r) { (r.righe || []).forEach(function (x) { if (conti.indexOf(String(x.conto)) < 0) conti.push(String(x.conto)); }); });
    var rs = conti.map(function (cod) {
      var c = infoConto(S, cod), p = saldo(vecchie, cod), d = saldo(tutte, cod);
      return '<tr><td>' + esc(cod) + ' ' + esc(c.nome) + '</td><td>' + esc(NOME_NATURA[natura(c)] || '') + '</td><td class="n">' + conSegno(p) + '</td><td class="n"><b>' + conSegno(d) + '</b></td></tr>';
    }).join('');
    var a = equilibrio(S, vecchie), b = equilibrio(S, tutte);
    var riga = function (nome, x, y) { return '<tr><td>' + nome + '</td><td class="n">' + eur(x) + '</td><td class="n"><b>' + eur(y) + '</b></td></tr>'; };
    var conChiusura = Math.abs(a.chiusura) >= 0.005 || Math.abs(b.chiusura) >= 0.005;
    return '<h5>Saldi dei conti toccati: prima → dopo</h5><table class="msa-pc-tab"><tr><th>Conto</th><th>Natura</th><th class="n">Prima</th><th class="n">Dopo</th></tr>' + rs + '</table>' +
      '<h5>L\'equilibrio dell\'azienda: prima → dopo</h5><table class="msa-pc-tab"><tr><th>Voce</th><th class="n">Prima €</th><th class="n">Dopo €</th></tr>' +
      riga('Attività (ciò che l\'azienda ha)', a.attivo, b.attivo) + riga('Passività (ciò che l\'azienda deve)', a.passivo, b.passivo) +
      riga('Patrimonio netto (mezzi dei soci)', a.pn, b.pn) + riga('Risultato dell\'esercizio (ricavi − costi)', a.risultato, b.risultato) +
      (conChiusura ? riga('Conti di chiusura e riapertura', a.chiusura, b.chiusura) : '') + '</table>' +
      '<p class="msa-pc-check">' + (b.quadra ? '✓ Attivo' + (conChiusura ? ' + conti di chiusura' : '') + ' = Passivo + Patrimonio netto + Risultato: ' + eur(b.attivo + b.chiusura + b.altro) + ' = ' + eur(b.passivo + b.pn + b.risultato) + ' €.' : '⚠ L\'equilibrio non torna: segnala al docente.') + '</p>';
  }
  function htmlRipasso(S, r) {
    var e = esitoQuiz(S, r); if (!e) return '';
    var tent = (e.cronologiaTentativi || []).filter(function (t) { return t && t.risposte; });
    if (!tent.length && e.risposte) tent = [{risposte: e.risposte, errori: [], corretto: e.corretto}];
    if (!tent.length) return '';
    var nomeC = function (cod) { var c = infoConto(S, cod); return c.codice + ' ' + c.nome; };
    var blocchi = tent.map(function (t, k) {
      var righe = (t.risposte || []).map(function (a, j) { return {a: a, err: (t.errori || [])[j]}; }).filter(function (v) { return v.a && (v.a.conto || v.a.importo); }).map(function (v) {
        var a = v.a, err = v.err;
        return '<tr' + (err ? ' class="ko"' : '') + '><td>' + esc(nomeC(a.conto)) + '</td><td>' + esc(a.sezione === 'DARE' ? 'Dare' : a.sezione === 'AVERE' ? 'Avere' : '—') + '</td><td class="n">' + esc(a.importo) + '</td><td>' + (err ? '✗ ' + esc(err) : '✓') + '</td></tr>';
      }).join('');
      return '<p><b>Tentativo ' + (k + 1) + '</b> · ' + (t.corretto ? '✓ giusto' : '✗ da correggere') + '</p><table class="msa-pc-tab"><tr><th>Conto</th><th>Lato</th><th class="n">Importo</th><th>Esito</th></tr>' + righe + '</table>';
    }).join('');
    return '<details class="msa-pc-ripasso"><summary>✍️ Ripasso della partita doppia: i tuoi tentativi e la scrittura giusta</summary>' + blocchi +
      '<p><b>Scrittura corretta</b>' + (e.conAiuto ? ' <small>(hai usato «Mostra soluzione»)</small>' : '') + '</p>' + tabellaScrittura(S, r) + '</details>';
  }
  function htmlScritture(S, i, regs, opz) {
    opz = opz || {};
    var p = PASSI[i] || {};
    var h = regs.map(function (r) {
      var dati = ['<b>' + esc(tipoDoc(r.tipo)) + '</b>', 'n. ' + esc(r.numero || r.id), 'del ' + esc(fd(r.data))];
      var cp = controparte(r); if (cp) dati.push('controparte ' + esc(cp));
      if (r.rif) dati.push('rif. ' + esc(r.rif));
      var g = opz.link === false ? '' : linkGiornale(r);
      return '<div class="msa-pc-doc"><p>' + dati.join(' · ') + '</p><p class="msa-pc-desc">' + esc(r.descrizione || '') + '</p>' + tabellaScrittura(S, r) +
        '<h5>Che cosa è successo</h5><ul class="msa-pc-frasi">' + (r.righe || []).map(function (x) { return '<li>' + esc(frase(S, x)) + '</li>'; }).join('') + '</ul>' +
        (opz.ripasso === false ? '' : htmlRipasso(S, r)) +
        (g ? '<p><a class="msa-pc-giornale" href="' + esc(g) + '">📚 Apri nel libro giornale</a></p>' : '') + '</div>';
    }).join('');
    h += htmlSaldi(S, regs);
    var spiega = [p.perche, p.dopo, p.attesa].filter(Boolean).map(function (x) { return '<p>' + esc(testo(x)) + '</p>'; }).join('');
    if (spiega && opz.spiega !== false) h += '<h5>Perché lo hai fatto</h5>' + spiega;
    return h;
  }
  var MSG_NON_COLLEGATO = 'Registrazione non collegabile automaticamente: consultala nel libro giornale.';
  function siAspettaScrittura(p) { return !!(p && (p.contabile || /scrittura|registr|dare|avere|fattura|incass|pagament/i.test(testo([p.attesa, p.dopo].join(' '))))); }
  function htmlScheda(i) {
    var S = stato(); if (!S) return '';
    var regs = scrittureDel(i, S), p = PASSI[i];
    // finché l'allievo deve ricostruire la scrittura nel laboratorio di ragioneria, la soluzione non si mostra
    if (regs.length && inQuiz(S, regs)) return '<details class="msa-pc" open><summary>📒 <b>Che cosa hai registrato</b></summary><div class="msa-pc-corpo"><p>✍️ Prima ricostruisci tu la scrittura in partita doppia nel riquadro della guida: poi qui vedrai che cosa hai registrato e che cosa è successo nei conti.</p></div></details>';
    if (!regs.length) {
      if (!siAspettaScrittura(p)) return '<details class="msa-pc"><summary>📒 <b>Che cosa hai registrato</b> <small>passo di lettura o di controllo</small></summary><div class="msa-pc-corpo"><p>Questo passo non crea scritture: serve a leggere, controllare o preparare i dati.</p></div></details>';
      var g = prefisso() ? prefisso() + 'contabilita-s4/' : '';
      return '<details class="msa-pc" open><summary>📒 <b>Che cosa hai registrato</b></summary><div class="msa-pc-corpo"><p>' + esc(MSG_NON_COLLEGATO) + '</p>' +
        '<p><small>Succede per i passi completati prima che il programma collegasse ogni scrittura al suo passo.</small></p>' + (g ? '<p><a class="msa-pc-giornale" href="' + esc(g) + '">📚 Apri il libro giornale</a></p>' : '') + '</div></details>';
    }
    return '<details class="msa-pc" open><summary>📒 <b>Che cosa hai registrato</b> <small>' + (regs.length === 1 ? 'scrittura n. ' + esc(regs[0].numero || regs[0].id) : regs.length + ' scritture') + '</small></summary>' +
      '<div class="msa-pc-corpo">' + htmlScritture(S, i, regs) + '</div></details>';
  }

  // ── relazione professionale: parte consuntiva di un passo (usata da pannello.js) ──
  function relazione(i) {
    var S = stato(); if (!S) return '';
    var regs = scrittureDel(i, S);
    if (regs.length && inQuiz(S, regs)) return '<p><b>Scrittura effettivamente registrata:</b> in attesa della tua ricostruzione in partita doppia.</p>';
    if (!regs.length) return siAspettaScrittura(PASSI[i]) && stati()[i] ? '<p><b>Scrittura effettivamente registrata:</b> ' + esc(MSG_NON_COLLEGATO) + '</p>' : '';
    return '<p><b>Scrittura effettivamente registrata:</b></p>' + htmlScritture(S, i, regs, {link: false, ripasso: false, spiega: false});
  }

  // ── stile ──
  var CSS = '.msa-pc{margin:10px 0;border:2px solid #23794d;border-radius:10px;background:#f2faf5;color:#153b2b;font-size:.93rem;line-height:1.45}' +
    '.msa-pc>summary{cursor:pointer;padding:9px 12px}.msa-pc>summary small{color:#3d6b54;font-weight:400}.msa-pc-corpo{padding:0 12px 12px}' +
    '.msa-pc h5{margin:10px 0 4px;font-size:.95rem;color:#1d5c3c}.msa-pc-doc{border-bottom:1px dashed #a9cdb8;padding:6px 0}.msa-pc-desc{color:#36584a}' +
    '.msa-pc-tab{border-collapse:collapse;width:100%;table-layout:fixed;background:#fff;margin:4px 0;font-size:.86rem}.msa-pc-tab th,.msa-pc-tab td{border:1px solid #c5ddcf;padding:3px 5px;text-align:left;vertical-align:top;overflow-wrap:anywhere}' +
    '.msa-pc-tab th{background:#e3f2e9}.msa-pc-tab .n{text-align:right;width:28%}.msa-pc-tab tr.tot td,.msa-pc-tab tr.tot th{font-weight:700}.msa-pc-tab tr.ko td{background:#fdecec}' +
    '.msa-pc-check{margin:4px 0;font-weight:600}.msa-pc-frasi li{margin:2px 0}.msa-pc-ripasso{margin:6px 0;background:#fff;border:1px solid #c5ddcf;border-radius:8px;padding:4px 8px}' +
    '.msa-pc-ripasso>summary{cursor:pointer;font-weight:600}.msa-pc-giornale{font-weight:700}' +
    '.msa-pc-ultima{margin:6px 8px;padding:8px 10px;border:1px solid #2d6a9f;border-left:5px solid #2d6a9f;border-radius:6px;background:#f3f8fc;color:#17324d;font-size:.9rem}' +
    '.msa-pc-ultima b{display:block}.msa-pc-ultima button{margin-top:4px}' +
    '.msa-pc-passo{margin:4px 0;padding:4px 8px;background:#f4f0fb;border:1px solid #6d5a96;border-radius:6px;color:#3b2a63;font-size:.9rem}' +
    '.msa-pc-passo button{margin-left:6px;cursor:pointer}@media print{.msa-pc-ultima,.msa-pc-passo button{display:none}}';
  function stile() { if (document.getElementById('msa-pc-stile')) return; var s = document.createElement('style'); s.id = 'msa-pc-stile'; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }

  // ── 1) scheda sotto il passo completato ──
  function decoraPasso() {
    var guida = document.getElementById('msa-guida'); if (!guida) return;
    var corpo = guida.querySelector('.msa-g-corpo'); if (!corpo) return;
    var i = corrente(), st = stati()[i];
    var vecchia = corpo.querySelector('.msa-pc');
    if (!st || i < 0) { if (vecchia) vecchia.remove(); return; }
    if (vecchia && vecchia.getAttribute('data-i') === String(i)) return;
    if (vecchia) vecchia.remove();
    var h = htmlScheda(i); if (!h) return;
    stile();
    var box = document.createElement('div'); box.innerHTML = h; var el = box.firstChild; el.setAttribute('data-i', String(i));
    var esito = corpo.querySelector('.msa-g-esito.ok');
    if (esito && esito.parentNode) esito.parentNode.insertBefore(el, esito.nextSibling); else corpo.appendChild(el);
  }

  // ── 2) «Hai appena fatto»: l'ultima scrittura resta visibile anche passando al passo successivo ──
  var ULTIMA = 'msa-pc-ultima-' + E.codice;
  function decoraUltima() {
    var guida = document.getElementById('msa-guida'); if (!guida) return;
    var S = stato(), id = ss(ULTIMA); if (!S || id == null) return;
    var r = (S.registrazioni || []).filter(function (x) { return String(x.id) === String(id); })[0];
    var box = guida.querySelector('.msa-pc-ultima');
    if (!r) { if (box) box.remove(); return; }
    if (box && box.getAttribute('data-id') === String(r.id)) return;
    if (box) box.remove();
    stile();
    var righe = r.righe || [], prima = righe[0];
    var el = document.createElement('div'); el.className = 'msa-pc-ultima'; el.setAttribute('role', 'status'); el.setAttribute('data-id', String(r.id));
    var i = passoDi(r, S);
    el.innerHTML = '<b>🕓 Hai appena fatto</b>' + esc(tipoDoc(r.tipo)) + ' n. ' + esc(r.numero || r.id) + ' del ' + esc(fd(r.data)) + (i >= 0 ? ' · passo ' + (i + 1) : '') +
      '<br><small>' + esc(prima ? frase(S, prima) : (r.descrizione || '')) + (righe.length > 1 ? ' (+' + (righe.length - 1) + ' righe)' : '') + '</small>' +
      (i >= 0 && window.MSA_CRONOLOGIA_API ? '<br><button type="button" class="msa-pc-rivedi">Rivedi la scrittura</button>' : '') +
      ' <button type="button" class="msa-pc-nascondi">✕</button>';
    var corpo = guida.querySelector('.msa-g-corpo');
    if (corpo && corpo.parentNode) corpo.parentNode.insertBefore(el, corpo); else guida.appendChild(el);
    var rv = el.querySelector('.msa-pc-rivedi'); if (rv) rv.addEventListener('click', function () { window.MSA_CRONOLOGIA_API.dettaglio(i); });
    el.querySelector('.msa-pc-nascondi').addEventListener('click', function () { ss(ULTIMA, ''); el.remove(); });
  }
  window.addEventListener('msa:nuove-scritture', function (ev) {
    var sc = ((ev.detail || {}).scritture || []); if (!sc.length) return;
    ss(ULTIMA, String(sc[sc.length - 1].id));
    // cronologia.js collega le scritture al passo con un ritardo di un giro: si aspetta prima di ridisegnare
    setTimeout(function () { var g = document.getElementById('msa-guida'), b = g && g.querySelector('.msa-pc-ultima'); if (b) b.remove(); decoraUltima(); decoraPasso(); }, 30);
  });

  // ── 3) libro giornale: il passo che ha prodotto ogni documento; dal link della scheda il documento viene filtrato ──
  function decoraGiornale() {
    var items = document.querySelectorAll('.fi-j-item'); if (!items.length) return;
    var S = stato(); if (!S) return;
    var perNumero = {}; (S.registrazioni || []).forEach(function (r) { perNumero[String(r.numero)] = r; });
    stile();
    Array.prototype.forEach.call(items, function (art) {
      if (art.querySelector('.msa-pc-passo')) return;
      var num = decodeURIComponent(String(art.id || '').replace(/^fi-doc-/, '')), r = perNumero[num]; if (!r) return;
      var i = passoDi(r, S); if (i < 0 || !PASSI[i]) return;
      var p = document.createElement('p'); p.className = 'msa-pc-passo';
      p.innerHTML = '🧭 Passo dell\'esercizio: <b>' + (i + 1) + '. ' + esc(testo(PASSI[i].titolo)) + '</b>' + (window.MSA_CRONOLOGIA_API ? '<button type="button">rivedi il passo</button>' : '');
      var h3 = art.querySelector('h3'); if (h3 && h3.parentNode) h3.parentNode.insertBefore(p, h3.nextSibling); else art.insertBefore(p, art.firstChild);
      var b = p.querySelector('button'); if (b) b.addEventListener('click', function () { window.MSA_CRONOLOGIA_API.dettaglio(i); });
    });
    var h = location.hash || '';
    if (/^#fi-doc-/.test(h) && !document.documentElement.getAttribute('data-msa-pc-filtrato')) {
      var cerca = document.getElementById('fi-j-search');
      if (cerca) {
        document.documentElement.setAttribute('data-msa-pc-filtrato', '1');
        cerca.value = decodeURIComponent(h.replace(/^#fi-doc-/, ''));
        cerca.dispatchEvent(new Event('input', {bubbles: true}));
        var art = document.getElementById(h.slice(1)); if (art && art.scrollIntoView) art.scrollIntoView({block: 'start'});
      }
    }
  }

  function aggiorna() { try { decoraPasso(); decoraUltima(); decoraGiornale(); } catch (e) { /* non deve mai bloccare il simulatore */ } }
  window.MSA_PERCORSO_API = {scheda: htmlScheda, relazione: relazione, frase: frase, equilibrio: equilibrio, scrittureDel: scrittureDel,
    aggiorna: aggiorna, MSG_NON_COLLEGATO: MSG_NON_COLLEGATO};
  var inCorso = false;
  if (typeof MutationObserver === 'function') {
    new MutationObserver(function () { if (inCorso) return; inCorso = true; setTimeout(function () { inCorso = false; aggiorna(); }, 0); })
      .observe(document.body || document.documentElement, {childList: true, subtree: true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aggiorna); else aggiorna();
  setTimeout(aggiorna, 600);
})();
