/* SISTEMA INTEGRATO — Produzione: CO01 ordini (COOIS), avanzamento 261 · CO11N · 101 · TECO. */
(function () {
  'use strict';
  var L = window.LabMotore, U = window.S4UI, SD = window.SD4, PP = window.PP4, PC = window.PC4, C = window.LAB_PAGINA || {};
  var N = SD.avvia(C.chiave), radice = document.getElementById('lab');
  if (!radice) return;
  var eur = L.eur, n0 = L.n0, fd = L.fd, S = function () { return N.S; };
  var aperti = function () { return S().produzione.filter(function (o) { return !o.liquidazione && !o.teco; }); };
  var etich = function (o) { return o.numero + ' · ' + o.materiale + ' · ' + o.qta + ' pz · ' + PP.stato(o); };
  var elenco = function () {
    return L.scheda('🏭', 'Ordini di produzione', 'COOIS', L.tabella(['Ordine', 'Data', 'Materiale', 'Q.tà›', 'Stato', 'Pianificati›', 'Componente prelevato›', 'Ore›', 'Effettivi›', 'Versati›', 'Accredito›', 'Saldo ordine›', 'WIP analitico›', 'Fasi confermate'], S().produzione.map(function (o) {
      var x = PP.effettivi(o), saldo = o.liquidazione ? 0 : x.totale - x.accredito;
      return [o.numero, fd(o.data), o.materiale, n0(o.qta), '<b>' + PP.stato(o) + '</b>', eur(o.piano.totale), n0(x.kg) + ' ' + (PP.comp(o).mat === 'FERRO' ? 'kg ferro' : 'pz ' + PP.comp(o).mat), n0(x.ore + x.oreSet), eur(x.totale), n0(x.entrati), eur(x.accredito), eur(saldo), eur(PP.wip(o).valore), (o.fasi || []).map(function (f, k) { return '00' + (k + 1) + '0 ' + f + ': ' + n0(PP.faseQta(o, f)) + '/' + n0(o.qta); }).join(' · ') || 'Ciclo aggregato']; }), 'Nessun ordine di produzione.') +
      '<p class="lab-nota">Stati: REL rilasciato · PCNF confermato in parte · CNF tutte le operazioni confermate · DLV consegnato · TECO chiuso tecnicamente · CLSD liquidato. Durante la lavorazione il saldo è un costo in corso (WIP analitico), non una varianza già liquidabile. Solo a ordine DLV/TECO si determina la varianza per KO88. Il WIP qui non genera capitalizzazioni FI automatiche.</p>' +
      L.tabella(['Ordine unico', 'Data dichiarazione', 'Operazione', 'Pezzi›', 'Ore›', 'Costo attività›', 'Stato dichiarazione'], S().produzione.reduce(function (righe, o) {
        return righe.concat(o.eventi.filter(function (e) { return e.tipo === 'CO11N' && e.fase; }).map(function (e) {
          return [o.numero, fd(e.data), '00' + (o.fasi.indexOf(e.fase) + 1) + '0 · ' + e.fase, n0(e.qta), n0(e.ore + e.attrezzaggio), eur(e.valore), e.stornato ? 'Stornata il ' + fd(e.stornato) : 'Confermata'];
        }));
      }, []), 'Le dichiarazioni delle operazioni compaiono qui, separate e riferite allo stesso ordine.'));
  };
  var PAGINE = {
    mrp: function () {
      var R = window.MRP4, M = R.M(), liv = R.livelli(), mats = R.pianificabili().sort(function (a, b) { return liv[a] - liv[b] || (a < b ? -1 : 1); });
      var opz = function (filtro) { return mats.filter(filtro || function () { return true; }).map(function (k) { return [k, k + ' — ' + S().materiali[k].nome]; }); };
      var vendibili = opz(function (k) { return S().materiali[k].tipo === 'FERT' || S().materiali[k].tipo === 'HAWA'; });
      var rdaMrp = (S().rda || []).filter(function (r) { return r.mrp; });
      var ultima = M.esecuzioni[M.esecuzioni.length - 1];
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('📅', '1 · Piano di vendita', 'MD61', L.modulo('pir', [['materiale', 'Prodotto', 'select', 'TR-STD', vendibili], ['data', 'Un giorno del mese da pianificare', 'date'], ['qta', 'Quantità prevista nel mese (pz)', 'num']], [['pir', 'Salva il fabbisogno primario']]) +
          L.tabella(['Mese', 'Prodotto', 'Pianificato›', 'Venduto›', 'Resta da pianificare›'], M.pir.map(function (p) { return [p.mese, p.materiale, n0(p.qta), n0(R.vendutoNelMese(p.materiale, p.mese)), '<b>' + n0(R.pirResiduo(p)) + '</b>']; }), 'Nessun fabbisogno primario: senza piano, l\'MRP pianifica solo gli ordini cliente già presi.') +
          '<p class="lab-nota">Esempio concreto: il commerciale prevede 300 transenne standard a marzo. Se a marzo entrano ordini cliente per 120 pezzi, il piano non si somma: gli ordini lo <b>consumano</b> (strategia 40) e restano da pianificare 180 pezzi. Così la fabbrica non produce due volte la stessa transenna.</p>') +
        L.scheda('⚙️', '2 · Parametri MRP', 'MM02', L.modulo('par', [['materiale', 'Materiale', 'select', 'TR-STD', opz()], ['lotto', 'Dimensione del lotto', 'select', 'EX', Object.keys(R.LOTTI).map(function (k) { return [k, R.LOTTI[k]]; })], ['fisso', 'Lotto fisso (solo FX)', 'num'], ['minimo', 'Lotto minimo', 'num'], ['sicurezza', 'Scorta di sicurezza', 'num'], ['gg', 'Giorni di produzione (E) o di consegna del fornitore (F)', 'num']], [['par', 'Salva la vista MRP']]) +
          L.tabella(['Liv.', 'Materiale', 'Proc. · lotto', 'Sicur.›', 'Gg›'], mats.map(function (k) { var p = R.param(k), c = R.componente(k);
            return [liv[k], k + (c ? '<br><small>usa ' + n0(c.q) + ' ' + (S().materiali[c.mat].um || '') + ' ' + c.mat + '</small>' : ''), p.proc + ' · ' + p.lotto + (p.lotto === 'FX' ? ' ' + n0(p.fisso) : '') + (p.minimo ? ' · min ' + n0(p.minimo) : ''), n0(p.sicurezza), n0(p.gg)]; })) +
          '<p class="lab-nota"><b>Livello</b> (codice di basso livello): 0 i prodotti finiti, poi i semilavorati, in fondo il ferro. <b>E</b> = l\'MRP propone ordini pianificati da trasformare in ordini di produzione; <b>F</b> = propone richieste d\'acquisto per l\'ufficio acquisti. La <b>scorta di sicurezza</b> è il cuscinetto sotto cui l\'MRP non lascia mai scendere la giacenza.</p>') +
        L.scheda('▶️', '3 · Lancia la pianificazione', 'MD01N', L.modulo('run', [['data', 'Data di pianificazione (oggi)', 'date']], [['run', 'Pianifica tutti i materiali']]) +
          (ultima ? '<p class="lab-nota">Ultima pianificazione: <b>' + fd(ultima.data) + '</b> · ' + ultima.pianificati + ' ordini pianificati · ' + ultima.richieste + ' richieste d\'acquisto.</p>' : '') +
          '<p class="lab-nota">Per ogni materiale l\'MRP mette in fila, per data, <b>coperture</b> (giacenza, ordini di produzione, ordini e richieste d\'acquisto) e <b>fabbisogni</b> (ordini cliente, piano di vendita, componenti degli ordini dei padri). Dove la disponibilità scende sotto la scorta di sicurezza propone quanto manca, arrotondato al lotto, anticipato dei giorni di produzione o di consegna. Ogni lancio cancella e rifà le proposte non ancora fissate.</p>') +
        '</div>' +
        L.scheda('🧾', '4 · Proposte dell\'MRP', 'CO40 · ME54N', L.modulo('cv', [['pianificato', 'Ordine pianificato', 'select', '', U.lista(M.proposte, function (x) { return x.numero + ' · ' + x.materiale + ' · ' + n0(x.qta) + ' pz · inizio ' + fd(x.inizio); }, '— nessun ordine pianificato: lancia la pianificazione —')], ['data', 'Data di inizio (vuota = quella proposta)', 'date']], [['cv', 'Converti in ordine di produzione']]) +
          L.tabella(['Ordine pianificato', 'Materiale', 'Q.tà›', 'Inizio', 'Fine', 'Versione', 'Per coprire', 'Eccezione'], M.proposte.map(function (x) { return [x.numero + (x.fissato ? ' 📌 fissato' : ''), x.materiale, n0(x.qta), fd(x.inizio), fd(x.fine), x.versione || '—', x.perche, x.eccezione || '—']; }), 'Nessun ordine pianificato.') +
          L.tabella(['Richiesta d\'acquisto', 'Materiale', 'Q.tà›', 'Consegna', 'Stato', 'Eccezione'], rdaMrp.map(function (r) { return [r.numero, r.materiale, n0(r.qta) + ' ' + (S().materiali[r.materiale].um || ''), fd(r.consegna), r.stato, r.eccezione || '—']; }), 'Nessuna richiesta d\'acquisto creata dall\'MRP.') +
          '<p class="lab-nota">L\'ordine pianificato è una <b>proposta</b>: il pianificatore la trasforma in ordine di produzione (CO40), che poi richiede il costo standard rilasciato come CO01. Le richieste d\'acquisto dell\'MRP vanno in <b>Acquisti → Richieste d\'acquisto</b>: si approvano (ME54N) e diventano ordini al fornitore. Eccezione <b>06</b>: la data di inizio sarebbe già passata, quindi la copertura arriva in ritardo rispetto al fabbisogno.</p>') +
        L.scheda('📋', '5 · Lista fabbisogni/scorte', 'MD04', L.modulo('md', [['materiale', 'Materiale', 'select', 'TR-STD', opz()]], [['md', 'Mostra la situazione', 'sec']]) +
          '<p class="lab-nota">La MD04 è la prima transazione che un pianificatore apre la mattina: una riga per ogni elemento, in ordine di data, con la <b>disponibilità progressiva</b>. Dove diventa rossa manca materiale.</p>');
      L.collega(radice, 'pir', {pir: R.fabbisognoPrimario}, rendi);
      L.collega(radice, 'par', {par: R.impostaParametri}, rendi);
      L.collega(radice, 'run', {run: R.pianifica}, rendi);
      L.collega(radice, 'cv', {cv: R.converti}, rendi);
      L.collega(radice, 'md', {md: function (v) {
        var x = R.lista(v.materiale), um = S().materiali[v.materiale].um || '';
        return '<!--info--><p class="lab-nota"><b>' + v.materiale + '</b> · scorta di sicurezza ' + n0(x.param.sicurezza) + ' ' + um + '</p>' +
          L.tabella(['Data', 'Elemento', 'Dati dell\'elemento', 'Entrata/fabbisogno›', 'Disponibile›'], x.righe.map(function (r) {
            return [r.data ? fd(r.data) : '', r.el, r.testo, (r.qta > 0 ? '+' : '') + n0(r.qta), r.sotto ? '<b style="color:#b00">' + n0(r.saldo) + '</b>' : n0(r.saldo)]; })) +
          '<p class="lab-nota">Legenda: Giac. giacenza · OrdV ordine cliente · FabPr fabbisogno primario pianificato · FbDip fabbisogno dipendente (componente) · OrdPr ordine di produzione · OrdPi ordine pianificato · OrdAc ordine d\'acquisto · RdA richiesta d\'acquisto.</p>'; }}, null);
    },
    versioni: function () {
      var K = window.CAP4, prod = U.materiali(S()).filter(function (x) { var t = S().materiali[x[0]].tipo; return t === 'FERT' || t === 'HALB'; });
      var tutte = []; prod.forEach(function (x) { K.versioni(x[0]).forEach(function (v) { tutte.push([x[0], v]); }); });
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🧩', 'Versione di produzione', 'C223', L.modulo('pv', [['materiale', 'Materiale', 'select', 'TR-STD', prod], ['versione', 'Versione (4 caratteri)', 'text', '0001'], ['testo', 'Descrizione', 'text'], ['da', 'Valida dal', 'date'], ['a', 'Valida fino al (vuoto = sempre)', 'date'], ['min', 'Lotto da (pz)', 'num'], ['max', 'Lotto a (pz, vuoto = senza limite)', 'num']], [['pv', 'Salva la versione']]) +
          '<p class="lab-nota">La versione di produzione dice <b>con quale distinta e con quale ciclo</b> si fa un prodotto, <b>da quando</b> e <b>per quali quantità</b>. Esempio concreto: la transenna standard si fa con il ciclo normale per i lotti fino a 499 pezzi (versione 0001) e, dal 1° marzo, i lotti grandi da 500 in su vanno sulla saldatura a robot con un ciclo diverso (versione 0002). In S/4HANA l\'MRP Live e gli ordini di produzione la richiedono: senza versione valida l\'ordine non parte.</p>') +
        L.scheda('🔒', 'Blocca o sblocca una versione', 'C223 · blocco', L.modulo('pb', [['materiale', 'Materiale', 'select', 'TR-STD', prod], ['versione', 'Versione', 'select', '', [['', '— scegli —']].concat(tutte.map(function (t) { return [t[1].versione, t[0] + ' · ' + t[1].versione + ' · ' + t[1].testo]; }))]], [['pb', 'Blocca / sblocca', 'sec']]) +
          '<p class="lab-nota">Una versione bloccata resta in anagrafica ma non si usa più per i nuovi ordini: si fa quando una linea è ferma o un ciclo è in revisione. Gli ordini già rilasciati non cambiano.</p>') +
        '</div>' +
        L.scheda('📑', 'Versioni di produzione', 'C223 · C252', L.tabella(['Materiale', 'Versione', 'Descrizione', 'Valida dal', 'Al', 'Lotto da›', 'Lotto a›', 'Distinta', 'Ciclo', 'Stato'], tutte.map(function (t) { var v = t[1];
          return [t[0], '<b>' + v.versione + '</b>', L.esc(v.testo), fd(v.da), v.a === '9999-12-31' ? '—' : fd(v.a), n0(v.min), v.max >= 999999 ? '—' : n0(v.max), v.distinta, v.ciclo, v.bloccata ? '<b style="color:#b00">bloccata</b>' : 'utilizzabile']; }), 'Nessuna versione: gli ordini si creano come prima, senza controllo. Appena crei la prima versione di un materiale, per quel materiale diventa obbligatoria.') +
          '<p class="lab-nota">Come sceglie il sistema: CO01 e l\'MRP prendono la <b>prima versione valida</b> per la data di inizio e la quantità del lotto (metodo di selezione 2). In CO01 puoi anche indicarla a mano.</p>');
      L.collega(radice, 'pv', {pv: K.versione}, rendi);
      L.collega(radice, 'pb', {pb: K.blocca}, rendi);
    },
    capacita: function () {
      var K = window.CAP4, cc = K.centri(), righe = K.carico(), prop = ((S().mrp || {}).proposte || []);
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🏗️', 'Capacità del centro di lavoro', 'CR02 · scheda capacità', L.modulo('cr', [['centro', 'Centro di lavoro', 'select', cc[0], cc.map(function (c) { return [c, c]; })], ['turni', 'Turni al giorno', 'num', '1'], ['ore', 'Ore per turno', 'num', '8'], ['giorni', 'Giorni lavorativi a settimana', 'num', '5'], ['utilizzo', 'Grado di utilizzo (%)', 'num', '85']], [['cr', 'Salva la capacità']]) +
          L.tabella(['Centro', 'Turni›', 'Ore/turno›', 'Giorni›', 'Utilizzo›', 'Ore a settimana›'], cc.map(function (c) { var x = K.centro(c); return [c, n0(x.turni), n0(x.ore), n0(x.giorni), n0(x.utilizzo) + '%', '<b>' + n0(K.settimanale(c)) + '</b>']; })) +
          '<p class="lab-nota">Esempio concreto: la saldatura lavora un turno da 8 ore, 5 giorni, ma il saldatore non salda il 100% del tempo (cambi filo, pulizia, controlli): con un utilizzo dell\'85% la capacità vera è 8 × 5 × 0,85 = <b>34 ore a settimana</b>.</p>') +
        L.scheda('↔️', 'Livella: sposta un ordine pianificato', 'MD12 · CM01', L.modulo('sp', [['pianificato', 'Ordine pianificato', 'select', '', U.lista(prop, function (x) { return x.numero + ' · ' + x.materiale + ' · ' + n0(x.qta) + ' pz · inizio ' + fd(x.inizio) + (x.fissato ? ' · fissato' : ''); }, '— nessun ordine pianificato: lancia prima l\'MRP —')], ['inizio', 'Nuova data di inizio', 'date']], [['sp', 'Sposta e fissa']]) +
          '<p class="lab-nota">Quando una settimana è rossa, il pianificatore anticipa o posticipa gli ordini pianificati verso le settimane con capacità libera. L\'ordine spostato diventa <b>fissato</b>: l\'MRP non lo ricalcola più. Se finisce dopo la data in cui serve, compare l\'eccezione 07.</p>') +
        '</div>' +
        L.scheda('📊', 'Carico per settimana', 'CM01', L.tabella(['Settimana dal', 'Centro', 'Capacità h›', 'Ordini di produzione h›', 'Ordini pianificati h›', 'Carico h›', 'Utilizzo›', 'Cosa c\'è dentro'], righe.map(function (r) {
          return [fd(r.settimana), r.centro, n0(r.capacita), n0(r.ordini), n0(r.pianificati), '<b>' + n0(r.totale) + '</b>', r.sovraccarico ? '<b style="color:#b00">' + n0(r.perc) + '% sovraccarico</b>' : n0(r.perc) + '%', r.elementi.map(function (e) { return e.rif + ' ' + e.mat + ' ' + n0(e.ore) + ' h'; }).join(' · ')]; }), 'Nessun carico: non ci sono ordini di produzione aperti né ordini pianificati.') +
          '<p class="lab-nota">Il carico è fatto dalle ore che <b>restano</b> da lavorare: pezzi non ancora confermati × ore al pezzo del ciclo, più l\'attrezzaggio se non è ancora stato fatto. Gli ordini pianificati pesano con tutto il ciclo. L\'MRP pianifica a <b>capacità infinita</b>: propone le date che servono senza guardare se la saldatura ce la fa. Per questo, dopo l\'MRP, il pianificatore apre la CM01 e livella.</p>');
      L.collega(radice, 'cr', {cr: K.impostaCentro}, rendi);
      L.collega(radice, 'sp', {sp: K.sposta}, rendi);
    },
    ordini: function () {
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🆕', 'Crea ordine di produzione', 'CO01 · tipo PP01', L.modulo('co', [['materiale', 'Materiale', 'select', 'TR-STD', U.materiali(S())], ['qta', 'Quantità (pz)', 'num'], ['data', 'Data di inizio', 'date'], ['fine', 'Data di fine pianificata (vuota = inizio + 5 giorni)', 'date'], ['versione', 'Versione di produzione (vuota = la prima valida, C223)', 'text']], [['piano', 'Mostra costi pianificati', 'sec'], ['co', 'Rilascia ordine']])) +
        L.scheda('🧾', 'Distinta e ciclo', 'CS03 · CA03', L.tabella(['Materiale', 'Tipo', 'Componente per pezzo›', 'Taglio h/pz›', 'Piegatura h/pz›', 'Saldatura h/pz›', 'Attrezzaggio h/lotto›', 'Standard›', 'Scorta›'], U.materiali(S()).filter(function (x) { var t = S().materiali[x[0]].tipo; return t === 'FERT' || t === 'HALB'; }).map(function (x) {
          var m = S().materiali[x[0]], standard = PC.cpm.attivo() ? PC.cpm.modello().standard[x[0]] : null, ciclo = standard || m, cp = standard ? standard.componente : m.comp || {mat: 'FERRO', q: m.ferro};
          return [x[0], m.tipo, n0(cp.q) + ' ' + (S().materiali[cp.mat].um || '') + ' ' + cp.mat, n0(ciclo.ore.Taglio || 0), n0(ciclo.ore.Piegatura || 0), n0(ciclo.ore.Saldatura || 0), n0(ciclo.attrezzaggio), eur(m.std), n0(S().giacenze[x[0]] || 0)]; })) +
          (PC.cpm.attivo() ? '<p class="lab-nota"><b>CPM attivo, revisione ' + PC.cpm.modello().revisione + '</b>: distinta/ciclo modificabili nella pagina CO-PC / CO-CCA, budget annuale separato dall’ordine. Nuovi ordini congelano componente, tempi, tariffe dei centri e standard. Per tutti gli ordini CPM, anche semilavorati autonomi, scegli la fase dello snapshot. Le attività addebitate non sono nuovi costi del personale: D72/A75 è un trasferimento secondario.</p>' : '') +
          (S().produzioneModello === 'wip-fasi-v1' ? '<p class="lab-nota"><b>Transenna: un ordine, tre operazioni</b>. Ferro → Taglio → Piegatura → Saldatura: le conferme accumulano costi nello stesso ordine, senza carichi intermedi. Il 101 riguarda soltanto i pezzi finiti. <b>SL-TAGLIO</b> è invece un lotto autonomo di kit tagliati: proprio ordine e versamento a magazzino sul conto 07. I kit di questo esercizio restano a scorta e non vengono consumati dalle transenne.</p>' : S().materiali['SL-TAGLIO'] ? '<p class="lab-nota"><b>Azienda nuova a tre stadi</b>: la TR-STD nasce da tre ordini in sequenza. <b>Taglio</b>: ferro → SL-TAGLIO · <b>Piega</b>: SL-TAGLIO → SL-PIEGA · <b>Saldatura</b>: SL-PIEGA → TR-STD. Ogni semilavorato entra a magazzino (conto 07, scaffali WMS) e si preleva per lo stadio dopo. TR-ALTA e TR-PED restano a un solo ordine, con i semilavorati fantasma.</p>'
            : '<p class="lab-nota">I semilavorati (tubi tagliati, telaio piegato) sono fantasma: l\'ordine del finito preleva direttamente il ferro. L\'attrezzaggio è fisso: lo stesso per 100 o per 300 pezzi.</p>')) + '</div>' + elenco();
      L.collega(radice, 'co', {co: PP.ordine, piano: function (v) { var el = PC.pianifica(v.materiale, L.num(v.qta, 'Quantità', 1));
        return '<!--info--><p class="lab-nota">Costi pianificati per ' + n0(el.q) + ' pz: <b>' + eur(el.totale) + ' €</b> = ' + eur(el.totale / el.q) + ' €/pz (standard ' + eur(S().materiali[v.materiale].std) + ').' + (el.q < el.stima.lotto ? ' Lotto più piccolo del lotto di calcolo (' + el.stima.lotto + '): l\'attrezzaggio pesa di più su ogni pezzo.' : '') + '</p>'; }}, rendi);
    },
    avanzamento: function () {
      var a = aperti();
      var prelevabili = a.filter(function (o) { return PP.stato(o) !== 'DLV'; });
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('📤', 'Prelievo per l\'ordine', 'MIGO · 261', L.modulo('pr', [['ordine', 'Ordine', 'select', prelevabili.length === 1 ? prelevabili[0].numero : '', [['', '— seleziona l’ordine di produzione —']].concat(S().produzione.map(function (o) { return [o.numero, etich(o) + (prelevabili.indexOf(o) < 0 ? ' — prelievo non consentito' : '')]; }))], ['kg', 'Quantità del componente (ferro in kg, semilavorato in pz)', 'num'], ['data', 'Data', 'date']], [['pr', 'Registra prelievo']]) + '<p class="lab-nota">Il menu mostra tutti gli ordini presenti in COOIS, anche quelli chiusi, con il loro stato. Solo gli ordini abilitati consentono il 261. A costo standard. Ferro: D 70 / A 12. Semilavorato (SL-TAGLIO, SL-PIEGA): D 71 / A 07. Con il WMS attivo il componente deve essere già nell\'area PSA-L1 (approvvigionamento confermato con la pistola RF).</p>') +
        L.scheda('⏱️', 'Conferma delle ore', 'CO11N', L.modulo('cf', [['ordine', 'Ordine', 'select', '', U.lista(a, etich, '— nessun ordine aperto —')], ['fase', 'Fase (solo ordini con ciclo a operazioni)', 'select', '', [['', '— ciclo aggregato / scegli fase —'], ['Taglio', 'Taglio'], ['Piegatura', 'Piegatura'], ['Saldatura', 'Saldatura']]], ['qta', 'Pezzi della fase (vuoto = residuo)', 'num'], ['attrezzaggio', 'Ore di attrezzaggio', 'num'], ['ore', 'Ore di lavorazione', 'num'], ['data', 'Data', 'date']], [['cf', 'Conferma']]) + '<p class="lab-nota">D 72 / A 75. Per TR-STD nel nuovo esercizio scegli la fase e conferma i pezzi in sequenza sullo stesso ordine. Nessun movimento di magazzino fra Taglio, Piegatura e Saldatura; i costi restano in lavorazione. Per i vecchi ordini aggregati lascia la fase vuota. Per SL-TAGLIO CPM seleziona Taglio; nel percorso storico resta aggregato. La tariffa dei nuovi ordini è congelata nello snapshot, non quella modificata dopo l’avvio.</p>') +
        L.scheda('📦', 'Entrata del prodotto (finito o semilavorato)', 'MIGO · 101', L.modulo('en', [['ordine', 'Ordine', 'select', '', U.lista(a, etich, '— nessun ordine aperto —')], ['qta', 'Pezzi (vuoto = tutto il residuo)', 'num'], ['data', 'Data', 'date']], [['en', 'Registra entrata']]) + '<p class="lab-nota">A costo standard. Prodotto finito: D 13 / A 73. Semilavorato: D 07 / A 73. Con il WMS attivo i pezzi arrivano in GR-ZONE con i compiti di messa a posto. Nel ciclo a operazioni si versano solo quantità che hanno completato la Saldatura; sono ammessi versamenti parziali di pezzi finiti.</p>') +
        L.scheda('🔒', 'Chiusura tecnica', 'CO02 · TECO', L.modulo('tc', [['ordine', 'Ordine', 'select', '', U.lista(a, etich, '— nessun ordine aperto —')], ['data', 'Data', 'date']], [['tc', 'Chiudi tecnicamente', 'sec']]) + '<p class="lab-nota">Solo se l\'ordine non verserà tutti i pezzi previsti.</p>') +
        '</div>' + elenco();
      L.collega(radice, 'pr', {pr: function (i) { if (!i.ordine) throw Error(prelevabili.length ? 'Seleziona un ordine nel menu Ordine prima di registrare il prelievo.' : 'Nessun ordine disponibile per il 261. Controlla la tabella Ordini di produzione (COOIS) in fondo: se manca l’ordine atteso o risulta chiuso, contatta il docente senza creare duplicati o azzerare il lavoro.'); return PP.prelievo(i); }}, rendi);
      var prEsito = radice.querySelector('#pr-esito');
      if (prEsito) { prEsito.setAttribute('role','status'); prEsito.setAttribute('aria-live','polite'); }
      var prBtn = radice.querySelector('[data-prefisso="pr"] [data-azione="pr"]');
      if (prBtn) {
        prBtn.addEventListener('click', function () {
          var out = radice.querySelector('#pr-esito');
          if (out && out.textContent.trim()) {
            out.style.display = 'block';
            out.style.border = '2px solid currentColor';
            out.style.padding = '12px';
            if (typeof out.scrollIntoView === 'function') out.scrollIntoView({block:'nearest'});
          }
        });
      }
       L.collega(radice, 'cf', {cf: PP.conferma}, rendi); L.collega(radice, 'en', {en: PP.entrata}, rendi); L.collega(radice, 'tc', {tc: PP.teco}, rendi);
    },
  };
  // Tutor «Sono bloccato?» sotto CO01: spiega l'errore «manca un costo standard rilasciato» e dice, per il materiale scelto, a che punto è CK11N/CK24.
  // Non modifica niente: legge soltanto lo stato. I valori scritti in CO01 si ritrovano tornando dalla pagina dei costi.
  function tutorCO01() {
    if (C.pagina !== 'ordini') return;
    var mod = radice.querySelector('[data-prefisso="co"]'); if (!mod || radice.querySelector('#tutor-co01')) return;
    var campi = ['materiale', 'qta', 'data', 'fine'], chiave = 'msa-tutor-co01-' + String(C.chiave || ''), el = function (k) { return radice.querySelector('#co-' + k); };
    try { var salvati = JSON.parse(sessionStorage.getItem(chiave) || 'null'); if (salvati) { campi.forEach(function (k) { if (el(k) && salvati[k] != null) el(k).value = salvati[k]; }); sessionStorage.removeItem(chiave); } } catch (e) { /* niente memoria */ }
    var memorizza = function () { try { var o = {}; campi.forEach(function (k) { if (el(k)) o[k] = el(k).value; }); sessionStorage.setItem(chiave, JSON.stringify(o)); } catch (e) { /* niente memoria */ } };
    var host = document.createElement('div'); host.id = 'tutor-co01'; host.className = 'lab-nota';
    host.style.cssText = 'margin:10px 0;padding:12px;border:1px solid #b6d1e6;border-left:4px solid #1875b8;border-radius:7px;background:#f5faff';
    var pagCosti = window.location.pathname.replace(/\/produzione\/?[^/]*$/, '/costi/calcolo');
    host.innerHTML = '<button type="button" class="lab-btn" id="tutor-co01-ap">🛟 Sono bloccato? Aiutami</button><div id="tutor-co01-c" hidden style="margin-top:10px">' +
      '<b>Perché non riesco a rilasciare l’ordine?</b><p>Se vedi «manca un costo standard rilasciato», non hai sbagliato quantità o date: l’ordine ha bisogno del costo obiettivo del prodotto, e quello nasce in due mosse nei costi.</p>' +
      '<ol><li>Apri <b>CO → Costi del prodotto</b> (pulsante qui sotto).</li><li><b>CK11N</b>: scegli lo stesso materiale dell’ordine e premi <b>Calcola</b> (nasce la stima, stato KA).</li>' +
      '<li><b>CK24</b>: prima <b>Marca</b> la stima calcolata, poi <b>Rilascia</b> con una data nel periodo dell’esercizio (rilascio possibile una sola volta per periodo).</li>' +
      '<li>Torna qui, premi <b>Mostra costi pianificati</b> e poi <b>Rilascia ordine</b>.</li></ol>' +
      '<p id="tutor-co01-st" role="status"><b></b></p><a class="lab-btn sec" id="tutor-co01-go" href="' + pagCosti + '">Vai a CK11N / CK24 →</a> <small>(i dati scritti qui si ritrovano al ritorno)</small></div>';
    mod.insertAdjacentElement('afterend', host);
    var pan = host.querySelector('#tutor-co01-c'), st = host.querySelector('#tutor-co01-st');
    function stato() {
      var m = el('materiale') ? el('materiale').value : '', c = (S().costing || {}), x = (c.stime || {})[m];
      st.innerHTML = !m ? 'Scegli prima il materiale.' : !x ? '❌ <b>' + m + '</b>: nessuna stima. Parti da CK11N.' : x.stato === 'FR' ? '✅ <b>' + m + '</b>: costo standard rilasciato. Qui sei a posto: premi «Mostra costi pianificati» e «Rilascia ordine».' : '⏳ <b>' + m + '</b>: la stima c’è ma non è rilasciata. Vai in CK24: Marca, poi Rilascia.';
    }
    host.querySelector('#tutor-co01-ap').addEventListener('click', function () { pan.hidden = !pan.hidden; if (!pan.hidden) stato(); });
    radice.addEventListener('change', function (ev) { if (ev.target && ev.target.id === 'co-materiale' && !pan.hidden) stato(); });
    host.querySelector('#tutor-co01-go').addEventListener('click', memorizza);
  }
  function rendi() { (PAGINE[C.pagina] || PAGINE.ordini)(); tutorCO01(); }
  rendi();
})();
