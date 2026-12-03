/* Collega le frasi «perché lo facciamo» ai passi e ai singoli punti dell'esercizio.
   - dicembre-magazzino(-30): dicembre-magazzino-perche.js (passi, campi, pulsanti)
   - magazziniere-5 / firenze-30: magazziniere-perche.js (cosa stiamo facendo, perché, risultato) + stesse spiegazioni di campi e pulsanti
   Va dopo luce-automatica.js (che crea i punti dai campi) e prima di pannello.js. */
(function () {
  var E = window.MSA_ESERCIZIO, M = window.MSA_PERCHE || {}, PP = window.MSA_PERCHE_PASSI || {};
  if (!E || !E.passi) return;
  var base = M[E.codice] || M['dicembre-magazzino'];          // campi/pulsanti: le stesse maschere del magazzino
  var S = base ? {passi: (M[E.codice] || {}).passi || {}, campi: base.campi || {}, bottoni: base.bottoni || {}, leggi: base.leggi || {}} : {passi: {}, campi: {}, bottoni: {}, leggi: {}};
  var Q = PP[E.codice] || {};
  if (!M[E.codice] && !Q) return;
  var GEN = /^COSA IMPARI:|^INNOVAZIONE DIGITALE:|^ESEGUI: .*Apri la schermata indicata/, ATT_GEN = /^Verifica nel modulo operativo il documento registrato/, np = 0, nd = 0;
  var leggiDi = function (nome) {
    nome = String(nome || '');
    if (S.leggi[nome]) return S.leggi[nome];
    var k = Object.keys(S.leggi).filter(function (x) { return nome.indexOf(x) === 0; })[0];
    return k ? S.leggi[k] : '';
  };
  E.passi.forEach(function (p) {
    var r = S.passi[p.titolo] || (Q[p.titolo] && Q[p.titolo].r);
    if (r) { p.reale = r; np++; }
    var q = Q[p.titolo];
    if (q) {
      if (q.g && (!p.grande || GEN.test(p.grande))) p.grande = q.g;
      if (q.a && (!p.attesa || ATT_GEN.test(p.attesa))) p.attesa = q.a;
    }
    (p.punti || []).forEach(function (d) {
      var t = d.t === 'campo' ? S.campi[d.etichetta || d.nome] : d.t === 'pulsante' ? S.bottoni[d.bottone || d.nome] : leggiDi(d.nome);
      if (t) { d.perche = t; nd++; }
    });
  });
  E.perchePassi = np; E.perchePunti = nd;
})();
