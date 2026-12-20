# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`; partenza commit `55835d64eb1fc84a32a43180fdf29e3a6042033c`.
- **Tappa in corso**: 1 — fotografia immutabile iniziale e verifica CI.
- **Tappe completate**: struttura DB e salvataggio senza sovrascrittura (tappa 1 in collaudo).
- **File toccati**: `app/db.py`, `app/blueprints/warehouse5/january_v2_base.py`, `tests/test_warehouse5_block8_base.py`, `.github/workflows/warehouse5-block8.yml`, questo documento.
- **Test eseguiti**: GitHub Actions attivata da questo commit; esito da controllare.
- **Problemi aperti**: le verifiche di tutti i passi non sono ancora esposte come API; attivazione V2 ancora chiusa.
- **Prossima azione esatta**: controllare Actions del commit; correggere eventuali regressioni; creare API di verifica passo con CSRF e registro dei tentativi (tappa 2).
- **Vincoli**: niente merge, niente Railway, nessun accesso ai dati reali delle allieve.
