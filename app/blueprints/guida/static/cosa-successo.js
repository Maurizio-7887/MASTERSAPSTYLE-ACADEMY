/* MASTERSAPSTYLE Academy — riquadro «Cosa è successo nel sistema?» (richiesta degli allievi di Amministrazione, Firenze).
   Dopo OGNI salvataggio che crea scritture nel libro giornale mostra, in un riquadro apribile/chiudibile:
     1. i saldi dei conti toccati PRIMA → DOPO (banca, crediti/debiti, IVA, costi/ricavi…), con la natura del conto;
     2. lo stato del documento (es. Emessa → Incasso parziale → Saldata), dichiarato dal laboratorio o ricavato dai conti 11/20;
     3. la scrittura in partita doppia, riga per riga;
     4. la spiegazione di Virgilio: la frase del laboratorio (se c'è) e la regola Dare/Avere di ogni riga.
   Non modifica nulla: legge lo stato (MSA_STATO_CORRENTE o STATO) e confronta le scritture con quelle che c'erano prima.
   Si posiziona subito sotto l'esito verde del modulo appena salvato; se la pagina non ne ha uno, in basso a sinistra,
   lontano dal tutor (a destra) e dai suoi messaggi. Emette l'evento «msa:nuove-scritture» (lo usa cronologia.js). */
(function () {
  'use strict';
  if (window.MSA_COSA_SUCCESSO) return;   // caricato sia dal laboratorio sia dal pannello guida: una sola istanza
  window.MSA_COSA_SUCCESSO = true;
  var APERTO = 'msa-cs-aperto';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var eur = function (x) { return (Number(x) || 0).toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
  var r2 = function (x) { return Math.round((Number(x) || 0) * 100) / 100; };
  var fd = function (d) { return String(d || '').split('-').reverse().join('/'); };
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

  function stato() {
    try { if (typeof window.MSA_STATO_CORRENTE === 'function') { var s = window.MSA_STATO_CORRENTE(); if (s) return s; } } catch (e) { /* non pronto */ }
    try { if (typeof STATO !== 'undefined' && STATO) return STATO; } catch (e) { /* nessun simulatore */ }
    return null;
  }
  var chiaveReg = function (r) { return String(r && r.id); };
  function saldo(regs, conto) {
    return r2(regs.reduce(function (t, r) { return t + (r.righe || []).filter(function (x) { return x.conto === conto; }).reduce(function (u, x) { return u + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }, 0); }, 0));
  }
  var conSegno = function (v) { return Math.abs(v) < 0.005 ? '0,00' : eur(Math.abs(v)) + (v > 0 ? ' D' : ' A'); };
  var NATURA = {ATTIVO: 'attività', PASSIVO: 'passività', COSTO: 'costo', RICAVO: 'ricavo', CHIUSURA: 'conto di chiusura'};
  function infoConto(S, cod) { var c = (S.pianoDeiConti || []).filter(function (x) { return x.codice === cod; })[0]; return c || {codice: cod, nome: cod, tipo: ''}; }
  // la regola della partita doppia, detta in italiano per ogni riga
  function regola(c, lato, prima, dopo) {
    var nome = c.codice + ' ' + c.nome, chiuso = Math.abs(dopo) < 0.005 && Math.abs(prima) >= 0.005 ? ' Il saldo torna a zero: la partita è chiusa.' : '';
    var t = {
      ATTIVO: {DARE: nome + ' è un\'attività: in Dare AUMENTA (l\'azienda ha di più: soldi, crediti, IVA da recuperare, costi rinviati).', AVERE: nome + ' è un\'attività: in Avere DIMINUISCE (il credito si incassa, i soldi escono).'},
      PASSIVO: {AVERE: nome + ' è una passività: in Avere AUMENTA (l\'azienda deve qualcosa a qualcuno: fornitore, cliente che ha anticipato, Erario).', DARE: nome + ' è una passività: in Dare DIMINUISCE (il debito si paga o si chiude).'},
      COSTO: {DARE: nome + ' è un costo: in Dare nasce il costo dell\'esercizio.', AVERE: nome + ' è un costo: in Avere il costo si riduce (rettifica o rinvio a un altro esercizio).'},
      RICAVO: {AVERE: nome + ' è un ricavo: in Avere nasce il ricavo dell\'esercizio.', DARE: nome + ' è un ricavo: in Dare il ricavo si riduce (rettifica, storno o chiusura).'}
    }[c.tipo];
    return (t ? t[lato] : nome + ': movimento in ' + (lato === 'DARE' ? 'Dare' : 'Avere') + '.') + chiuso;
  }
  // stato del documento: quello dichiarato dal laboratorio, altrimenti dai conti 11 (clienti) e 20 (fornitori) con lo stesso riferimento
  function statiDocumento(S, nuove, vecchie) {
    var out = [];
    nuove.forEach(function (r) {
      if (r.statoDoc) { out.push({doc: r.documento || r.rif || 'Documento', prima: r.statoDoc.prima, dopo: r.statoDoc.dopo}); return; }
      (r.righe || []).forEach(function (x) {
        if (x.conto !== '11' && x.conto !== '20') return;
        var rif = x.pareggio || r.rif; if (!rif) return;
        var stessa = function (y) { return y.rif === rif || (y.righe || []).some(function (z) { return z.pareggio === rif; }); };
        var prima = Math.abs(saldo(vecchie.filter(stessa), x.conto)), dopo = Math.abs(saldo(vecchie.concat(nuove).filter(stessa), x.conto));
        var cliente = x.conto === '11', aperta = function (v) { return (cliente ? 'Emessa · da incassare ' : 'Registrata · da pagare ') + eur(v); };
        var s0 = prima < 0.005 ? '—' : aperta(prima);
        var s1 = dopo < 0.005 ? (cliente ? 'Saldata (incassata)' : 'Pagata') : dopo < prima - 0.004 ? (cliente ? 'Incasso parziale · residuo ' : 'Pagamento parziale · residuo ') + eur(dopo) : aperta(dopo);
        if (s0 !== s1 && !out.some(function (o) { return o.doc === rif; })) out.push({doc: (cliente ? 'Fattura cliente ' : 'Fattura fornitore ') + rif, prima: s0, dopo: s1});
      });
    });
    return out;
  }
  // ── MAGAZZINO (corsi Magazzino 5.0): giacenza fisica / bloccata / impegnata / disponibile, ubicazioni, movimenti, documenti ──
  var MOV = {'101': 'entrata merci da acquisto o da produzione: la giacenza fisica AUMENTA', '102': 'storno di un\'entrata: la giacenza torna come prima',
    '261': 'prelievo per l\'ordine di produzione: il materiale lascia il magazzino e va sulla linea (diventa WIP)', '262': 'storno del prelievo: il materiale torna a magazzino',
    '601': 'uscita merci per la consegna al cliente: la merce lascia l\'azienda con il DDT, giacenza e impegno scendono insieme',
    '311': 'trasferimento interno: cambia il posto, non la quantità totale', '351': 'trasferimento verso un altro deposito: la merce è in viaggio',
    '344': 'blocco in quarantena: la merce resta fisicamente in magazzino ma NON è più disponibile', '343': 'sblocco dopo il controllo: la merce torna disponibile',
    '555': 'rottamazione della merce bloccata: esce dalla giacenza fisica', '551': 'rottamazione: esce dalla giacenza fisica', '561': 'carico iniziale delle giacenze',
    '651': 'entrata di un reso del cliente: arriva bloccata, da controllare', '711': 'differenza inventariale: la giacenza contabile si allinea a quella contata',
    '712': 'differenza inventariale in più: la giacenza contabile si allinea a quella contata'};
  var COMPITO = {PUTAWAY: 'messa a dimora: dalla zona di ricevimento allo scaffale', PICK: 'prelievo: dallo scaffale alla zona di spedizione', STAGING: 'approvvigionamento della linea di produzione',
    TRASF: 'spostamento interno tra ubicazioni', BLOCCO: 'spostamento in quarantena'};
  function impegnata(S) {
    var out = {};
    (S.ordini || []).forEach(function (o) { if (o.tipo === 'OR' && !o.rifiutato && o.materiale) out[o.materiale] = (out[o.materiale] || 0) + (Number(o.qta) || 0); });
    (S.consegne || []).forEach(function (c) { if (c.pgi && c.materiale && (!c.tipo || c.tipo === 'LF')) out[c.materiale] = (out[c.materiale] || 0) - (Number(c.qta) || 0); });
    Object.keys(out).forEach(function (k) { if (out[k] < 0) out[k] = 0; });
    return out;
  }
  function statoConsegna(S, c) {
    if (c.pgi) return 'Spedito (uscita 601' + (c.ddt ? ', DDT ' + c.ddt : '') + ')' + (c.fatturata ? ' · fatturato' : '');
    var pk = (((S.wm || {}).compiti) || []).filter(function (t) { return t.tipo === 'PICK' && String(t.rif) === String(c.numero); });
    if (pk.length && pk.every(function (t) { return t.stato === 'confermato'; })) return 'Prelevato (pronto a partire)';
    if (pk.length) return 'In prelievo (' + pk.filter(function (t) { return t.stato === 'confermato'; }).length + '/' + pk.length + ' prelievi)';
    return 'Bozza (da prelevare)';
  }
  function statoProduzione(o) {
    var ev = (o.eventi || []).filter(function (e) { return !e.stornato; }), t = ev.map(function (e) { return e.tipo; });
    if (o.teco || o.chiuso) return 'Chiuso';
    if (t.indexOf('101') >= 0) return 'Prodotto e versato a magazzino';
    if (t.indexOf('CO11N') >= 0) return 'In lavorazione (' + t.filter(function (x) { return x === 'CO11N'; }).length + ' fasi confermate)';
    if (t.indexOf('261') >= 0) return 'Materiale prelevato, in attesa delle fasi';
    return 'Aperto (da lavorare)';
  }
  function statoAcquisto(a) { var e = Number(a.entrato) || 0, q = Number(a.qta) || 0; return e <= 0 ? 'Ordinato (merce non arrivata)' : e < q ? 'Entrato in parte (' + e + ' su ' + q + ')' : (a.fatturato >= q ? 'Entrato e fatturato' : 'Entrato tutto (fattura da registrare)'); }
  function fotoMag(S) {
    if (!S.giacenze) return null;
    var ub = {};
    ((((S.wm || {}).quant) || [])).forEach(function (q) { if (Number(q.qta) > 0) { var k = q.ubic + '|' + q.mat; ub[k] = (ub[k] || 0) + Number(q.qta); } });
    var doc = {};
    (S.consegne || []).forEach(function (c) { doc['Consegna ' + c.numero + ' (' + (c.materiale || '') + ' ' + (c.qta || '') + ')'] = statoConsegna(S, c); });
    (S.produzione || []).forEach(function (o) { doc['Ordine di produzione ' + o.numero + ' (' + (o.materiale || '') + ' ' + (o.qta || '') + ')'] = statoProduzione(o); });
    (S.acquisti || []).forEach(function (a) { doc['Ordine d\'acquisto ' + a.numero + ' (' + (a.materiale || '') + ' ' + (a.qta || '') + ')'] = statoAcquisto(a); });
    Object.keys(S.statoDocumenti || {}).forEach(function (k) { doc[k] = S.statoDocumenti[k]; });   // documenti dichiarati dai laboratori (non conformità, proposte di riordino…)
    return {giac: JSON.parse(JSON.stringify(S.giacenze || {})), blocc: JSON.parse(JSON.stringify(S.bloccato || {})), imp: impegnata(S), ub: ub, doc: doc,
      nMov: (S.movimenti || []).length, compiti: ((((S.wm || {}).compiti) || [])).filter(function (t) { return t.stato === 'confermato'; }).map(function (t) { return t.numero; })};
  }
  var firmaMag = function (f) { return f ? JSON.stringify([f.giac, f.blocc, f.imp, f.ub, f.doc, f.nMov, f.compiti.length]) : ''; };
  function htmlMag(S, prima, dopo) {
    if (!prima || !dopo || firmaMag(prima) === firmaMag(dopo)) return '';
    var n0 = function (x) { return (Number(x) || 0).toLocaleString('it-IT', {maximumFractionDigits: 2}); };
    var um = function (m) { var x = (S.materiali || {})[m]; return (x && x.um) || (m === 'FERRO' ? 'kg' : 'pz'); };
    var mats = Object.keys(Object.assign({}, prima.giac, dopo.giac, prima.blocc, dopo.blocc, prima.imp, dopo.imp)).filter(function (m) {
      return (prima.giac[m] || 0) !== (dopo.giac[m] || 0) || (prima.blocc[m] || 0) !== (dopo.blocc[m] || 0) || (prima.imp[m] || 0) !== (dopo.imp[m] || 0);
    });
    var riga = function (f, m) { var lib = Number(f.giac[m]) || 0, bl = Number(f.blocc[m]) || 0, im = Number(f.imp[m]) || 0; return {fis: lib + bl, bl: bl, im: im, disp: lib - im}; };
    var h = '';
    if (mats.length) {
      h += '<h4>📦 Giacenze: prima → dopo</h4><table class="msa-cs-tab"><tr><th>Materiale</th><th class="n">Fisica</th><th class="n">Bloccata / quarantena</th><th class="n">Impegnata per i clienti</th><th class="n">Disponibile</th></tr>' +
        mats.map(function (m) { var a = riga(prima, m), b = riga(dopo, m), c = function (x, y) { return x === y ? n0(y) : n0(x) + ' → <b>' + n0(y) + '</b>'; };
          return '<tr><td><b>' + esc(m) + '</b> <small>(' + esc(um(m)) + ')</small></td><td class="n">' + c(a.fis, b.fis) + '</td><td class="n">' + c(a.bl, b.bl) + '</td><td class="n">' + c(a.im, b.im) + '</td><td class="n">' + c(a.disp, b.disp) + (b.disp < 0 ? ' ⚠️' : '') + '</td></tr>'; }).join('') +
        '</table><p class="msa-cs-nota"><small><b>Fisica</b> = ciò che c\'è in magazzino · <b>Impegnata</b> = già promessa agli ordini dei clienti non ancora spediti · <b>Disponibile</b> = fisica libera − impegnata: è quanto puoi ancora promettere. Se è negativa (⚠️) devi produrre o comprare.</small></p>';
    }
    var ubi = Object.keys(Object.assign({}, prima.ub, dopo.ub)).filter(function (k) { return (prima.ub[k] || 0) !== (dopo.ub[k] || 0); });
    if (ubi.length) h += '<h4>🗺️ Dove si trova la merce (ubicazioni)</h4><table class="msa-cs-tab"><tr><th>Ubicazione</th><th>Materiale</th><th class="n">Prima</th><th class="n">Dopo</th></tr>' +
      ubi.slice(0, 12).map(function (k) { var x = k.split('|'); return '<tr><td>' + esc(x[0]) + '</td><td>' + esc(x[1]) + '</td><td class="n">' + n0(prima.ub[k] || 0) + '</td><td class="n"><b>' + n0(dopo.ub[k] || 0) + '</b></td></tr>'; }).join('') + '</table>';
    var mov = (S.movimenti || []).slice(prima.nMov, dopo.nMov);
    var nuoviCompiti = (((S.wm || {}).compiti) || []).filter(function (t) { return t.stato === 'confermato' && prima.compiti.indexOf(t.numero) < 0; });
    if (mov.length || nuoviCompiti.length) h += '<h4>⚙️ Movimenti generati</h4><ul class="msa-cs-doc">' +
      mov.map(function (m) { return '<li><b>Movimento ' + esc(m.tipo) + '</b> · ' + esc(m.mat) + ' ' + (m.qta > 0 ? '+' : '') + n0(m.qta) + ' ' + esc(um(m.mat)) + (m.rif ? ' · rif. ' + esc(m.rif) : '') + ((m.lotti || []).length ? ' · lotti ' + esc(m.lotti.map(function (l) { return l.lotto + ' (' + n0(l.qta) + ')'; }).join(', ')) : '') + '</li>'; }).join('') +
      nuoviCompiti.slice(0, 8).map(function (t) { return '<li><b>Compito ' + esc(t.numero) + '</b> ' + esc(t.tipo) + ' confermato · ' + esc(t.mat) + ' ' + n0(t.qtaEff != null ? t.qtaEff : t.qta) + ' da ' + esc(t.da || '—') + ' a ' + esc(t.a || '—') + (t.risorsa ? ' · ' + esc(t.risorsa) : '') + '</li>'; }).join('') + '</ul>';
    var docs = Object.keys(dopo.doc).filter(function (k) { return prima.doc[k] !== dopo.doc[k]; });
    if (docs.length) h += '<h4>📄 Stato dei documenti</h4><ul class="msa-cs-doc">' + docs.map(function (k) { return '<li><b>' + esc(k) + ':</b> ' + esc(prima.doc[k] || '— (nuovo)') + ' → <b>' + esc(dopo.doc[k]) + '</b></li>'; }).join('') + '</ul>';
    var sp = [];
    mov.forEach(function (m) { if (MOV[m.tipo] && sp.indexOf(m.tipo) < 0) sp.push(m.tipo); });
    var tc = []; nuoviCompiti.forEach(function (t) { if (COMPITO[t.tipo] && tc.indexOf(t.tipo) < 0) tc.push(t.tipo); });
    if (sp.length || tc.length) h += '<h4>🧭 Virgilio spiega il magazzino</h4><ul class="msa-cs-spiega">' + sp.map(function (t) { return '<li><b>' + esc(t) + '</b>: ' + esc(MOV[t]) + '.</li>'; }).join('') +
      tc.map(function (t) { return '<li><b>' + esc(t) + '</b>: ' + esc(COMPITO[t]) + '. Il compito confermato con la pistola è la prova che la merce si è mossa davvero.</li>'; }).join('') + '</ul>';
    return h;
  }

  function html(S, nuove, vecchie, magPrima, magDopo) {
    var parteMag = htmlMag(S, magPrima, magDopo);
    if (!nuove.length) return htmlSoloMag(parteMag);
    var conti = [];
    nuove.forEach(function (r) { (r.righe || []).forEach(function (x) { if (conti.indexOf(x.conto) < 0) conti.push(x.conto); }); });
    var tutte = vecchie.concat(nuove);
    var righeSaldi = conti.map(function (cod) {
      var c = infoConto(S, cod), p = saldo(vecchie, cod), d = saldo(tutte, cod), v = r2(d - p);
      return '<tr><td><b>' + esc(cod) + '</b> ' + esc(c.nome) + '</td><td>' + esc(NATURA[c.tipo] || '') + '</td><td class="n">' + conSegno(p) + '</td><td class="n"><b>' + conSegno(d) + '</b></td><td class="n">' + (v > 0 ? '+' : v < 0 ? '−' : '') + eur(Math.abs(v)) + (v > 0 ? ' D' : v < 0 ? ' A' : '') + '</td></tr>';
    }).join('');
    var docs = statiDocumento(S, nuove, vecchie);
    var scritture = nuove.map(function (r) {
      return '<p class="msa-cs-reg"><b>Scrittura n. ' + esc(r.id) + '</b> del ' + esc(fd(r.data)) + ' — ' + esc(r.descrizione || '') + '</p><table class="msa-cs-tab"><tr><th>Conto</th><th class="n">Dare</th><th class="n">Avere</th></tr>' +
        (r.righe || []).map(function (x) { var c = infoConto(S, x.conto); return '<tr><td>' + esc(x.conto) + ' ' + esc(c.nome) + (x.testo ? ' <small>· ' + esc(x.testo) + '</small>' : '') + '</td><td class="n">' + (x.dareAvere === 'DARE' ? eur(x.importo) : '') + '</td><td class="n">' + (x.dareAvere === 'AVERE' ? eur(x.importo) : '') + '</td></tr>'; }).join('') + '</table>';
    }).join('');
    var spiega = [];
    nuove.forEach(function (r) { if (r.spiega) spiega.push('<li class="msa-cs-virgilio">' + esc(r.spiega) + '</li>'); });
    var visti = {};
    nuove.forEach(function (r) { (r.righe || []).forEach(function (x) {
      var k = x.conto + x.dareAvere; if (visti[k]) return; visti[k] = 1;
      spiega.push('<li>' + esc(regola(infoConto(S, x.conto), x.dareAvere, saldo(vecchie, x.conto), saldo(tutte, x.conto))) + '</li>');
    }); });
    var aperto = ls(APERTO) !== 'no';
    return '<details class="msa-cs"' + (aperto ? ' open' : '') + '><summary>🔎 <b>Cosa è successo nel sistema?</b> <small>' + nuove.length + (nuove.length === 1 ? ' scrittura registrata' : ' scritture registrate') + ' · clicca per ' + (aperto ? 'chiudere' : 'aprire') + '</small></summary>' +
      '<div class="msa-cs-corpo">' + (parteMag ? parteMag + '<h4>💶 Impatto sull\'amministrazione (contabilità)</h4>' : '') +
      '<h4>1 · Saldi dei conti toccati: prima → dopo</h4><table class="msa-cs-tab"><tr><th>Conto</th><th>Natura</th><th class="n">Prima</th><th class="n">Dopo</th><th class="n">Variazione</th></tr>' + righeSaldi + '</table>' +
      (docs.length ? '<h4>2 · Stato del documento</h4><ul class="msa-cs-doc">' + docs.map(function (d) { return '<li><b>' + esc(d.doc) + ':</b> ' + esc(d.prima) + ' <span aria-hidden="true">→</span><span class="vis"> diventa </span> <b>' + esc(d.dopo) + '</b></li>'; }).join('') + '</ul>' : '') +
      '<h4>' + (docs.length ? '3' : '2') + ' · La scrittura in partita doppia</h4>' + scritture +
      '<h4>' + (docs.length ? '4' : '3') + ' · Virgilio spiega</h4><ul class="msa-cs-spiega">' + spiega.join('') + '</ul>' +
      '<div class="msa-cs-azioni"><button type="button" class="lab-btn sec msa-cs-nascondi">Nascondi dettagli</button> <button type="button" class="lab-btn sec msa-cs-chiudi">✕ Chiudi il riquadro</button></div>' +
      '</div></details>';
  }
  function htmlSoloMag(parteMag) {
    var aperto = ls(APERTO) !== 'no';
    return '<details class="msa-cs"' + (aperto ? ' open' : '') + '><summary>🔎 <b>Cosa è successo nel sistema?</b> <small>magazzino aggiornato · clicca per ' + (aperto ? 'chiudere' : 'aprire') + '</small></summary>' +
      '<div class="msa-cs-corpo">' + parteMag + '<p class="msa-cs-nota"><small>💶 Nessuna scrittura contabile: è un movimento solo fisico o logistico (cambia il posto o lo stato della merce, non il suo valore).</small></p>' +
      '<div class="msa-cs-azioni"><button type="button" class="lab-btn sec msa-cs-nascondi">Nascondi dettagli</button> <button type="button" class="lab-btn sec msa-cs-chiudi">✕ Chiudi il riquadro</button></div></div></details>';
  }
  var CSS = '.msa-cs{margin:10px 0;border:2px solid #2d6a9f;border-radius:10px;background:#f3f8fc;color:#17324d;font-size:.95rem;line-height:1.45}' +
    '.msa-cs>summary{cursor:pointer;padding:10px 12px;list-style:revert}.msa-cs>summary small{color:#4c6a85;font-weight:400}' +
    '.msa-cs-corpo{padding:0 12px 12px}.msa-cs h4{margin:12px 0 6px;font-size:.98rem;color:#1d4d78}' +
    '.msa-cs-tab{border-collapse:collapse;width:100%;background:#fff;margin:4px 0}.msa-cs-tab th,.msa-cs-tab td{border:1px solid #c8d9e8;padding:5px 7px;text-align:left;vertical-align:top}' +
    '.msa-cs-tab th{background:#e2eef8}.msa-cs-tab .n{text-align:right;white-space:nowrap}.msa-cs-reg{margin:6px 0 2px}' +
    '.msa-cs-doc li,.msa-cs-spiega li{margin:3px 0}.msa-cs-virgilio{list-style:"🧭 ";font-weight:600}.msa-cs-nota{margin:4px 0;color:#36536e}.msa-cs-azioni{margin-top:10px}' +
    '.msa-cs .vis{position:absolute;left:-9999px}' +
    '#msa-cs-flottante{position:fixed;left:20px;bottom:70px;z-index:9990;width:min(460px,calc(100vw - 40px));max-height:55vh;overflow:auto;box-shadow:0 6px 24px #0003;border-radius:10px}' +
    '#msa-cs-flottante .msa-cs{margin:0}@media print{.msa-cs{display:none}}';
  function stile() { if (document.getElementById('msa-cs-stile')) return; var s = document.createElement('style'); s.id = 'msa-cs-stile'; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }
  function mostra(S, nuove, vecchie, magPrima, magDopo) {
    stile();
    document.querySelectorAll('.msa-cs-box').forEach(function (b) { b.remove(); });
    var fl = document.getElementById('msa-cs-flottante'); if (fl) fl.remove();
    var box = document.createElement('div'); box.className = 'msa-cs-box'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Cosa è successo nel sistema');
    box.innerHTML = html(S, nuove, vecchie, magPrima, magDopo);
    // sotto l'esito verde del modulo appena salvato (resta nel flusso della pagina, non copre niente); altrimenti flottante a sinistra
    // una pagina può indicare il punto preciso con [data-msa-cs-qui] (laboratorio servizi: sotto la scrittura appena registrata)
    var qui = document.querySelectorAll('[data-msa-cs-qui]'), posto = qui[qui.length - 1];
    var esiti = Array.prototype.filter.call(document.querySelectorAll('.lab-esito.ok, #fi-free-msg'), function (el) { return el.offsetParent !== null && !el.closest('#msa-guida') && el.textContent.trim(); });
    var dopo = esiti[esiti.length - 1];
    if (posto) posto.appendChild(box);
    else if (dopo && dopo.parentNode) dopo.parentNode.insertBefore(box, dopo.nextSibling);
    else { box.id = 'msa-cs-flottante'; document.body.appendChild(box); }
    var det = box.querySelector('details');
    det.addEventListener('toggle', function () { ls(APERTO, det.open ? 'si' : 'no'); var sm = det.querySelector('summary small'); if (sm) sm.textContent = sm.textContent.replace(/clicca per \w+/, 'clicca per ' + (det.open ? 'chiudere' : 'aprire')); });
    box.querySelector('.msa-cs-nascondi').addEventListener('click', function () { det.open = false; });
    box.querySelector('.msa-cs-chiudi').addEventListener('click', function () { box.remove(); });
    try { window.dispatchEvent(new CustomEvent('msa:nuove-scritture', {detail: {scritture: nuove}})); } catch (e) { /* browser vecchio */ }
  }

  // Laboratorio di ragioneria (ragioneria.js): finché l'allievo deve RICOSTRUIRE la scrittura appena fatta, il riquadro
  // non compare (svelerebbe la soluzione). Le scritture restano in attesa e il riquadro si apre a quiz risolto.
  function quizInCorso(S) {
    var E = window.MSA_ESERCIZIO, Q = window.MSA_RAGIONERIA;
    try { return !!(Q && typeof Q.pendente === 'function' && (!E || E.verificaRagioneria !== false) && Q.pendente(S)); } catch (e) { return false; }
  }
  var inAttesa = null;   // {nuove, vecchie} trattenute durante il quiz
  var noto = null, statoNoto = null, fotoNota = null;
  function base(S) { noto = {}; (S.registrazioni || []).forEach(function (r) { noto[chiaveReg(r)] = 1; }); statoNoto = S; fotoNota = fotoMag(S); }
  function controlla() {
    var S = stato(); if (!S || !Array.isArray(S.registrazioni)) return;
    if (noto === null || S !== statoNoto) { base(S); return; }   // primo giro o stato sostituito (sincronia, ricarica): nessun riquadro
    var regs = S.registrazioni, nuove = regs.filter(function (r) { return !noto[chiaveReg(r)]; });
    var fotoOra = fotoMag(S), magCambiato = fotoOra && fotoNota && firmaMag(fotoOra) !== firmaMag(fotoNota), fotoPrima = fotoNota;
    if (inAttesa && !nuove.length && !quizInCorso(S)) { var t = inAttesa; inAttesa = null; try { mostra(S, t.nuove, t.vecchie); } catch (e) { /* mai bloccare */ } return; }
    if (!nuove.length) {
      if (regs.length < Object.keys(noto).length || (fotoOra && fotoPrima && fotoOra.nMov < fotoPrima.nMov)) { base(S); return; }
      if (magCambiato) { fotoNota = fotoOra; try { mostra(S, [], regs, fotoPrima, fotoOra); } catch (e) { /* mai bloccare */ } }   // movimento solo logistico (RF, blocco, prelievo)
      return;
    }
    fotoNota = fotoOra;
    if (nuove.length > 6) { base(S); return; }   // lavoro caricato in blocco, non un salvataggio
    var vecchie = regs.filter(function (r) { return noto[chiaveReg(r)]; });
    nuove.forEach(function (r) { noto[chiaveReg(r)] = 1; });
    // con il laboratorio di ragioneria attivo si aspetta un giro: la domanda si accoda al salvataggio del simulatore
    if (quizInCorso(S) || (window.MSA_RAGIONERIA && S.msaRagioneria)) { inAttesa = inAttesa ? {nuove: inAttesa.nuove.concat(nuove), vecchie: inAttesa.vecchie} : {nuove: nuove, vecchie: vecchie}; return; }
    if (inAttesa) { nuove = inAttesa.nuove.concat(nuove); vecchie = inAttesa.vecchie; inAttesa = null; }
    try { mostra(S, nuove, vecchie, fotoPrima, fotoOra); } catch (e) { /* il riquadro non deve mai bloccare il simulatore */ }
  }
  window.MSA_COSA_SUCCESSO_CONTROLLA = controlla;   // per i test
  setInterval(controlla, 400);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', controlla); else controlla();
})();
