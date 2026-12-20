"""Foto di inizio Gennaio V2, mai aggiornata dopo la creazione.

La chiamante inserisce nella stessa transazione dell'assegnazione; questa
funzione NON esegue commit e non crea una nuova azienda didattica.
"""
import json

from ...db import StatoLavoro, W5GennaioBase, db


def fotografia_o_crea(utente_id, stato=None):
    """Conserva i bytes JSON dello stato esistente, una sola volta per allieva."""
    row = db.session.get(W5GennaioBase, utente_id)
    if row is not None:
        return row
    if stato is None:
        stato = StatoLavoro.query.filter_by(utente_id=utente_id, versione="erp-ft").first()
    if stato is None:
        raise ValueError("Non esiste lo stato aziendale di Dicembre.")
    dati = json.loads(stato.dati)
    if not isinstance(dati, dict) or not isinstance(dati.get("giacenze"), dict):
        raise ValueError("La fotografia ERP non contiene giacenze valide.")
    if not (dati.get("wm") or {}).get("attivo"):
        raise ValueError("Il magazzino WMS non è ancora attivo.")
    row = W5GennaioBase(utente_id=utente_id, base=stato.dati)
    db.session.add(row)
    db.session.flush()
    return row
