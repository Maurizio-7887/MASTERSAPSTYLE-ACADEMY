/* Raccordo didattico dal 01/01/2027. Non decide aliquote, non modifica documenti o scritture.
   Fonti: testo unico IVA (GU 30/01/2026), redditi (GU 03/07/2026), riscossione (GU 26/03/2025).
   La conferma dei casi concreti e delle modifiche sopravvenute spetta al docente. */
(function () {
  'use strict';
  var iva = ' D.Lgs. 10/2026', redditi = ' D.Lgs. 117/2026', ritenute = ' D.Lgs. 33/2025';
  var tabella = {
    export: ['art. 8 DPR 633/72', 'art. 45' + iva],
    exportA: ['art. 8 c. 1 lett. a DPR 633/72', 'art. 45 c. 1 lett. a' + iva],
    intento: ['art. 8 c. 1 lett. c DPR 633/72', 'art. 45 c. 1 lett. d e c. 2' + iva],
    cessioneUE: ['art. 41 DL 331/93', 'art. 39' + iva],
    acquistoUE: ['art. 38 DL 331/93', 'art. 8' + iva],
    td18: ['artt. 46-47 DL 331/93', 'artt. 97-98' + iva],
    servizi: ['art. 7-ter DPR 633/72', 'art. 17' + iva],
    esenti: ['art. 10 DPR 633/72', 'art. 37' + iva],
    anticipate: ['art. 15 DPR 633/72', 'art. 29' + iva],
    reverse: ['art. 17 DPR 633/72', 'art. 64' + iva],
    rottami: ['art. 74 cc. 7-8 DPR 633/72', 'art. 139 cc. 7-8' + iva],
    edilizia: ['art. 17 c. 6 lett. a DPR 633/72', 'art. 64 c. 6 lett. a' + iva],
    split: ['art. 17-ter DPR 633/72', 'art. 65' + iva],
    detrazione: ['art. 19 DPR 633/72', 'art. 56' + iva],
    limiti: ['art. 19-bis1 DPR 633/72', 'art. 58' + iva],
    limitiAuto: ['art. 19-bis1 lett. c DPR 633/72', 'art. 58 lett. c' + iva],
    limitiRappresentanza: ['art. 19-bis1 lett. h DPR 633/72', 'art. 58 lett. h' + iva],
    fattura: ['art. 21 DPR 633/72', 'art. 72' + iva],
    registroVendite: ['art. 23 DPR 633/72', 'art. 86' + iva],
    registroAcquisti: ['art. 25 DPR 633/72', 'art. 88' + iva],
    variazione: ['art. 26 DPR 633/72', 'art. 92' + iva],
    variazioneConcorsuale: ['art. 26 c. 3-bis DPR 633/72', 'art. 92' + iva],
    redditoSocieta: ['art. 83 DPR 917/86', 'art. 92' + redditi],
    fondoCrediti: ['art. 106 DPR 917/86', 'art. 115' + redditi],
    forfettari: ['L. 190/2014 cc. 54-89', 'artt. 232-243' + redditi],
    forfettariIVA: ['L. 190/2014 c. 58 lett. a', 'art. 234 c. 1 lett. a' + redditi],
    forfettariRitenuta: ['L. 190/2014 c. 67', 'art. 235 c. 4' + redditi],
    autonomi: ['art. 25 DPR 600/73', 'art. 38' + ritenute],
    agenti: ['art. 25-bis DPR 600/73', 'art. 39' + ritenute],
    rivalsaINPS: ['art. 1 c. 212 L. 662/96', 'art. 1 c. 212 L. 662/96']
  };
  function norma(chiave, data) {
    var v = tabella[chiave];
    if (!v) throw Error('Riferimento normativo sconosciuto: ' + chiave);
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data || '');
    var iso = m ? m[3] + '-' + m[2] + '-' + m[1] : data;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) throw Error('Indica la data del documento per il raccordo normativo.');
    return iso >= '2027-01-01' && v[0] !== v[1] ? v[1] + ' (ex ' + v[0] + ')' : v[0];
  }
  // Solo testi descrittivi del passo: non cambiare campi di input, titoli, id o validatori.
  function aggiornaDicembre(E) {
    if (!E || E.codice !== 'dicembre-wms') return;
    var sostituzioni = [
      ['art. 8 c. 1 lett. a DPR 633/72', 'exportA'],
      ['art. 8 DPR 633/72', 'export'],
      ['art. 41 DL 331/93', 'cessioneUE'],
      ['art. 7-ter', 'servizi'],
      ['art. 26 c. 3-bis DPR 633/72', 'variazioneConcorsuale'],
      ['art. 19-bis1 lett. h DPR 633/72', 'limitiRappresentanza'],
      ['art. 19-bis1 lett. c', 'limitiAuto']
    ];
    E.passi.forEach(function (p) {
      if (!/\/20(27|28)$/.test(p.data || '')) return;
      ['nota', 'perche', 'attesa', 'grande', 'reale'].forEach(function (k) {
        if (typeof p[k] !== 'string') return;
        // La funzione si esegue una sola volta su ciascun passo.
        sostituzioni.forEach(function (x) { p[k] = p[k].split(x[0]).join(norma(x[1], p.data)); });
      });
      if ((p.titolo || '').indexOf('fattura Kraus') >= 0 || (p.titolo || '').indexOf('fattura Liberty') >= 0) {
        // Il titolo storico ha valore di identificatore per il ripristino del cursore.
        p.nota = (p.nota || '') + ' Il titolo storico del passo non cambia; usa il raccordo dal 2027.';
      }
    });
  }
  window.MSA_NORME = {norma: norma, tabella: tabella, aggiornaDicembre: aggiornaDicembre};
})();
