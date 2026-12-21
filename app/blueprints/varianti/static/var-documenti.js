/* Ragioneria avanzata — i documenti del fascicolo, disegnati come carte vere (fattura, F24, contabile, cedolino…).
   Riceve caso e operazione e restituisce HTML. Gli importi da calcolare restano «da calcolare»: il documento non dà la soluzione.
   Tutto è inventato: intestazioni, partite IVA e protocolli non corrispondono a soggetti reali. */
window.VAR_DOCUMENTI = (function () {
  'use strict';
  var L = window.LabMotore, e = L.esc, eur = L.eur, fd = L.fd;
  var NOI = ['Ferro & Transenne S.r.l.', 'Via dell’Officina 12, Firenze (sede didattica)', 'P.IVA didattica 00000000001'];
  // controparte dei casi 19 e seguenti (nei primi 18 è il titolo del caso)
  var CONTROPARTI = {19: 'Aurora S.r.l.', 20: 'Delta Export S.p.A.', 21: 'Società Beta S.r.l.', 22: 'Recuperi Arno S.r.l.', 23: 'Impresa Edile Beta S.r.l.', 24: 'Cliente Gamma S.r.l.', 25: 'Cartoleria Vela', 26: 'Fornitore Sigma S.r.l.', 27: 'Ponte Servizi S.r.l.', 28: 'Concessionaria Valdarno S.r.l.',
    29: 'Clienti e fornitori di dicembre', 30: 'Cliente al banco · Gestore POS Alfa', 31: 'Banca Didattica S.p.A.', 32: 'Agenzia delle Entrate (simulazione)', 33: 'Agenzia delle Entrate (simulazione)', 34: 'Socio Rossi', 35: 'Ufficio paghe', 36: 'INAIL (simulazione)', 37: 'Dipendente Neri', 38: 'Dipendente Verdi', 39: 'Dipendente Bianchi',
    40: 'Operaia Viola', 41: 'Lavoratrice Rosa', 42: 'Dipendente Celeste', 43: 'Studio Loire (Francia)', 44: 'Overseas Steel Ltd · Spedizioni Porto S.r.l.', 45: 'Assicurazioni Omega', 46: 'Macchine Utensili S.r.l.', 47: 'Ente pubblico (simulazione)', 48: 'Officina Meccanica Tosi', 49: 'Perito Bruni', 50: 'Cliente Lambda S.r.l.', 51: 'Consulenze Kappa S.r.l.',
    52: 'Studio legale Abete', 53: 'Assemblea dei soci', 54: 'Consulente fiscale', 55: 'Assemblea dei soci', 56: 'Clienti e fornitori del periodo', 57: 'Professionisti diversi', 58: 'Clienti e fornitori diversi', 59: 'Gestore POS · Socio Rossi', 60: 'Ufficio del personale', 61: 'Officina Meccanica Tosi', 62: 'Studio legale · Fornitore Kappa', 63: 'Marco (prestatore occasionale)', 64: 'Agente Bruno', 65: 'Agente Nardi', 66: 'Agenzia delle Entrate (simulazione)'};
  var TIPI = {
    'v24-out': 'ddt', 'v25-omaggio': 'ddt', 'v26-ricev': 'ddt', 'v26-usa': 'interno', 'v24-iva': 'fatturaAttiva', 'v28-gest': 'fattura', 'v28-rca': 'ricevuta', 'v28-fisco': 'prospetto', 'v28-amm': 'piano', 'v20-di': 'dichiarazione', 'v20-blocco': 'ordine',
    'v29-vend': 'fatturaAttiva', 'v30-vend': 'ricevutaPos', 'v30-accredito': 'estratto', 'v31-uso': 'contabile', 'v31-comm': 'estratto', 'v31-int': 'estratto', 'v32-dest': 'dichiarazione', 'v32-blocco': 'interno', 'v33-rich': 'dichiarazione', 'v34-fin': 'contabile', 'v35-acc': 'prospetto', 'v35-ced': 'cedolino', 'v36-reg': 'prospetto', 'v36-fine': 'prospetto',
    'v37-liq': 'cedolino', 'v38-liq': 'cedolino', 'v39-antic': 'contabile', 'v39-nota': 'nota', 'v39-buoni': 'ricevuta', 'v40-ced': 'cedolino', 'v41-ced': 'cedolino', 'v42-ced': 'cedolino', 'v43-integra': 'integrazione', 'v22-int': 'integrazione', 'v44-dogana': 'dogana', 'v45-quota': 'piano', 'v45-rad': 'verbale', 'v45-ric': 'lettera',
    'v46-cred': 'prospetto', 'v46-compet': 'piano', 'v47-del': 'delibera', 'v47-amm': 'piano', 'v48-amm': 'piano', 'v49-amm': 'piano', 'v49-sval': 'perizia', 'v49-fut': 'piano', 'v50-ass': 'verbale', 'v51-ass': 'verbale', 'v52-acc': 'parere', 'v52-uso': 'lettera', 'v52-ril': 'lettera', 'v53-del': 'delibera', 'v54-fon': 'prospetto', 'v54-riv1': 'prospetto', 'v54-riv2': 'prospetto',
    'v55-del': 'delibera', 'v55-vers': 'contabile', 'v55-copri': 'delibera', 'v56-mar': 'registro', 'v56-giu': 'registro', 'v56-lipe1': 'lipe', 'v56-lipe2': 'lipe', 'v56-liq2': 'registro', 'v63-com': 'lettera', 'v64-firr': 'prospetto', 'v65-cong': 'prospetto', 'v66-quadro': 'dichiarazione', 'v66-giro': 'dichiarazione', 'v66-soglia': 'dichiarazione',
    'v60-nota': 'nota', 'v60-tfr': 'cedolino', 'v61-amm': 'piano', 'v62-fondo': 'parere', 'v62-ass': 'verbale', 'v59-pos': 'estratto', 'v22-liq': 'registro', 'v43-liq': 'registro', 'v64-ena': 'distinta', 'v64-versafirr': 'distinta', 'v65-ena': 'distinta', 'v65-vers': 'distinta'
  };
  var TITOLI = {fattura: 'FATTURA RICEVUTA', fatturaAttiva: 'FATTURA DA EMETTERE', ricevuta: 'RICEVUTA', f24: 'MODELLO F24 · da compilare', contabile: 'CONTABILE BANCARIA', estratto: 'ESTRATTO CONTO', cedolino: 'PROSPETTO PAGA', prospetto: 'PROSPETTO DI CALCOLO', piano: 'SCHEDA CESPITE · piano di ammortamento', ddt: 'DOCUMENTO DI TRASPORTO', interno: 'NOTA INTERNA',
    nota: 'NOTA SPESE', dogana: 'PROSPETTO DOGANALE', verbale: 'VERBALE', delibera: 'VERBALE DI DELIBERA', perizia: 'PERIZIA', parere: 'PARERE DEL LEGALE', lettera: 'LETTERA', dichiarazione: 'RICEVUTA TELEMATICA', ordine: 'ORDINE DEL CLIENTE', ricevutaPos: 'RICEVUTA POS', integrazione: 'DOCUMENTO DI INTEGRAZIONE · da compilare', registro: 'REGISTRI IVA DEL PERIODO', lipe: 'COMUNICAZIONE LIQUIDAZIONI IVA · quadro VP', distinta: 'DISTINTA DI VERSAMENTO', compenso: 'PROSPETTO COMPENSO', verifica: 'FASCICOLO DI VERIFICA'};
  function tipo(op) {
    if (TIPI[op.id]) return TIPI[op.id];
    if (/-riconcilia$/.test(op.id)) return 'verifica';
    if (/-(ena|firr-paga)$/.test(op.id)) return 'distinta';
    if (/-firr$/.test(op.id)) return 'prospetto';
    var t = op.tcode || '';
    if (/F24/.test(t)) return 'f24';
    if (/^F-53|^F-28/.test(t)) return 'contabile';
    if (/^VF01|^FB70/.test(t)) return 'fatturaAttiva';
    if (/^FB60|^F-90/.test(t)) return 'fattura';
    if (/^AFAB/.test(t)) return 'piano';
    return 'prospetto';
  }
  // F24: conto del debito → sezione e codice. I codici sono quelli usati davvero, gli importi li calcola l'allieva.
  var CODICI = {'29.10': ['Erario', '1040', 'ritenute su compensi di lavoro autonomo e provvigioni'], '29': ['Erario', '1001', 'ritenute su retribuzioni e compensi assimilati'], '29.30': ['Erario', '1035', 'ritenute su dividendi'], '28': ['INPS', '', 'contributi previdenziali'], '24': ['INAIL', '', 'premi assicurativi'], '24.10': ['INAIL', '', 'rata anticipata'], '23': ['Erario', '2003', 'IRES a saldo'], '21': ['Erario', '60' , 'IVA del periodo'], '25.10': ['Erario', '6013', 'acconto IVA contribuenti mensili'], '87': ['Erario', '', 'bollo su fatture elettroniche']};
  function rigaF24(op, c) {
    var viste = {}, out = [], comp = [];
    (op.righe ? op.righe({}) : []).forEach(function (r) {
      if (r[1] === 'AVERE' && r[0] !== '10' && /^(14\.10|17\.30|25\.20)$/.test(r[0])) comp.push(['Erario', r[0] === '17.30' ? 'credito ipotetico' : '6099', r[0] === '17.30' ? 'credito d’imposta del caso' : 'credito IVA annuale', 'a credito']);
      if (r[1] !== 'DARE' || !CODICI[r[0]] || viste[r[0]]) return; viste[r[0]] = 1;
      var k = CODICI[r[0]].slice();
      if (r[0] === '21') k[1] = (/60\d\d/.exec(op.tcode) || ['60' + String(new Date(op.data + 'T00:00:00Z').getUTCMonth() || 12).padStart(2, '0')])[0];
      if (r[0] === '87') k[1] = (/252\d/.exec(op.tcode) || [''])[0];
      if (r[0] === '28') k[1] = c.risultato || c.n === 63 ? 'CXX' : 'DM10';
      if (r[0] === '29' && (c.n === 37 || c.n === 38 || c.n === 60)) { k[1] = '1012'; k[2] = 'ritenute su TFR'; }
      out.push(k.concat('a debito'));
    });
    return out.concat(comp);
  }
  function tab(testa, righe) {
    return '<table class="var-doc-tab"><thead><tr>' + testa.map(function (h) { return '<th>' + e(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + righe.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + (x === null ? '<i class="var-doc-calc">da calcolare</i>' : e(x)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  function parcella(c) {   // casi 1-18: voci della fattura senza i calcoli
    var r = c.risultato, dati = {}; c.partenza.forEach(function (d) { dati[d[0]] = d[1]; });
    var righe = [[r.agente ? 'Provvigioni del periodo' : 'Compenso per la prestazione', eur(2000)]];
    if (r.generali) righe.push(['Spese generali forfettarie 15%', null]);
    if (r.cassa) righe.push(['Contributo integrativo alla cassa · ' + (/(\d+)%/.exec(dati['Previdenza']) || ['', ''])[1] + '%', null]);
    if (r.rivalsa) righe.push(['Rivalsa INPS 4% (L. 662/1996)', null]);
    if (r.occ || r.amm) righe.push(['IVA', 'non prevista']); else righe.push([r.forf ? 'IVA · operazione N2.2, regime forfettario' : 'IVA 22%', r.forf ? '0,00' : null]);
    if (r.anticipate) righe.push(['Spese anticipate in nome e per conto (N1)', eur(r.anticipate)]);
    if (r.obbligoBollo) righe.push([r.bollo ? 'Imposta di bollo riaddebitata' : 'Imposta di bollo · a carico di chi emette', r.bollo ? eur(r.bollo) : 'non addebitata']);
    righe.push(['TOTALE', null]);
    return tab(['Descrizione', 'Importo €'], righe) + '<dl class="var-doc-dati">' + ['Partita IVA', 'Forma', 'Regime in documento', 'Previdenza', 'Dichiarazione del prestatore', 'Estratto provvigioni', 'Giustificativo', 'Delibera e prospetto'].filter(function (k) { return dati[k]; }).map(function (k) { return '<div><dt>' + e(k) + '</dt><dd>' + e(dati[k]) + '</dd></div>'; }).join('') + '</dl>';
  }
  function corpo(t, c, op) {
    var dati = op.dati || [];
    if (c.risultato && /-doc$/.test(op.id)) return parcella(c);
    if (t === 'f24') {
      var rr = rigaF24(op, c), r = rr.length ? tab(['Sezione', 'Codice', 'Che cosa si versa', 'Colonna', 'Importo €'], rr.map(function (x) { return [x[0], x[1] || 'vedi distinta', x[2], x[3], null]; })) : '';
      return r + (dati.length ? tab(['Dal fascicolo', ''], dati) : '');
    }
    if ((t === 'fattura' || t === 'fatturaAttiva' || t === 'integrazione') && op.iva && op.iva.length) {
      // le righe del documento; per quelli che compiliamo noi la Natura la decide l'allieva
      return tab(['Voce', 'Dettaglio'], dati) + tab(['Imponibile €', 'Aliquota', 'Natura', 'Imposta €'], op.iva.map(function (y) { return [eur(y.base), y.aliquota ? y.aliquota + '%' : '—', y.natura ? (t === 'fattura' ? y.natura : 'da indicare') : '—', y.aliquota ? null : '0,00']; }));
    }
    if (!dati.length) return tab(['Causale', 'Importo €'], [[op.titolo.replace(/^Caso \d+ · /, ''), null]]);
    return tab(t === 'contabile' ? ['Causale', 'Dettaglio'] : t === 'cedolino' ? ['Voce', 'Dettaglio'] : ['Dato', 'Valore'], dati);
  }
  function html(c, op) {
    var t = c.risultato && /-doc$/.test(op.id) ? (c.risultato.occ ? 'ricevuta' : c.risultato.amm ? 'compenso' : 'fattura') : tipo(op);
    var altro = [c.risultato ? c.titolo : CONTROPARTI[c.n] || 'Controparte del caso', 'Soggetto inventato', c.risultato && !(c.risultato.occ || c.risultato.amm) ? 'P.IVA didattica' : ''];
    var nostra = /^(fatturaAttiva|f24|integrazione|registro|lipe|interno|piano|prospetto|ddt|compenso|distinta|delibera|verifica)$/.test(t) && op.id !== 'v26-ricev';
    var da = nostra ? NOI : altro, a = nostra ? altro : NOI;
    return '<article class="var-doc" aria-label="Documento: ' + e(TITOLI[t]) + '"><header><div><b class="var-doc-tipo">' + e(TITOLI[t]) + '</b><small>N. ' + e(op.doc) + ' · data ' + fd(op.data) + '</small></div><span class="var-doc-timbro">FAC-SIMILE DIDATTICO</span></header>' +
      '<div class="var-doc-parti"><p><small>Da</small><b>' + e(da[0]) + '</b><br>' + e(da[1]) + (da[2] ? '<br>' + e(da[2]) : '') + '</p><p><small>A</small><b>' + e(a[0]) + '</b><br>' + e(a[1]) + (a[2] ? '<br>' + e(a[2]) : '') + '</p></div>' + corpo(t, c, op) + '</article>';
  }
  return {html: html, tipo: tipo, TITOLI: TITOLI};
})();
