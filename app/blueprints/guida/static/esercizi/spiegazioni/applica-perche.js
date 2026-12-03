/* Collega le frasi «perché lo facciamo» (dicembre-magazzino-perche.js) ai passi e ai singoli punti dell'esercizio.
   Va dopo luce-automatica.js (che crea i punti dai campi) e prima di pannello.js. */
(function () {
  var E = window.MSA_ESERCIZIO, M = window.MSA_PERCHE;
  if (!E || !E.passi || !M || !M[E.codice]) return;
  var S = M[E.codice], np = 0, nd = 0;
  var leggiDi = function (nome) {
    nome = String(nome || '');
    if (S.leggi[nome]) return S.leggi[nome];
    var k = Object.keys(S.leggi).filter(function (x) { return nome.indexOf(x) === 0; })[0];
    return k ? S.leggi[k] : '';
  };
  E.passi.forEach(function (p) {
    var r = S.passi[p.titolo];
    if (r) { p.reale = r; np++; }
    (p.punti || []).forEach(function (d) {
      var t = d.t === 'campo' ? S.campi[d.etichetta || d.nome] : d.t === 'pulsante' ? S.bottoni[d.bottone || d.nome] : leggiDi(d.nome);
      if (t) { d.perche = t; nd++; }
    });
  });
  E.perchePassi = np; E.perchePunti = nd;
})();
