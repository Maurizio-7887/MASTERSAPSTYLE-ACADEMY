"""Tabella nuova (si crea da sola all'avvio): quale account di un altro programma appartiene a quale allievo del portale."""
from ...db import adesso, db


class MonitorCollegamento(db.Model):
    __tablename__ = "monitor_collegamento"
    __table_args__ = (db.UniqueConstraint("programma", "chiave", name="uq_monitor_collegamento"),)
    id = db.Column(db.Integer, primary_key=True)
    programma = db.Column(db.String(30), nullable=False)
    chiave = db.Column(db.String(60), nullable=False)                 # identificativo dell'account nell'altro programma
    utente_id = db.Column(db.Integer, db.ForeignKey("utente.id", ondelete="CASCADE"), nullable=True, index=True)   # vuoto = tenere separato
    creato = db.Column(db.DateTime, default=adesso, nullable=False)
