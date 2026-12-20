"""Gennaio V2 — numeri dello scenario in UN SOLO posto.

Gennaio riparte dai saldi REALI di fine Dicembre di ogni allieva: qui ci sono
solo le richieste del mese (ordini, acquisti, reso, produzione). Il docente può
cambiare questi numeri senza toccare validatori, guida o esame: la funzione
`piano_continuita` ricalcola subito se il mese resta fattibile.

Saldi di riferimento della guida di Dicembre completata (fixture
tests/fixtures/dicembre-magazzino-finale.json):
TR-STD 0 · TR-ALTA 0 · TR-PED 0 · FERRO 728 kg (COL-1204 240, COL-1206 488,
ubicazione F-02) · SL-TAGLIO 19 kit. Ultima data 2026-12-31.
"""

PERIODO = {"inizio": "2027-01-04", "fine": "2027-01-29", "giornata_esame": "2027-01-29"}

# Ordini clienti di Gennaio (codici reali dell'anagrafica clienti)
ORDINI_CLIENTI = [
    {"rif": "BETA-GEN", "cliente": "C100", "nome": "Beta Costruzioni Srl",
     "materiale": "TR-STD", "qta": 200, "consegna": "2027-01-15"},
    {"rif": "DELTA-GEN", "cliente": "C200", "nome": "Delta Noleggi Srl",
     "materiale": "TR-ALTA", "qta": 100, "consegna": "2027-01-20"},
    {"rif": "GAMMA-GEN", "cliente": "C300", "nome": "Comune di Gamma",
     "materiale": "TR-STD", "qta": 80, "consegna": "2027-01-22"},
]

# Acquisto di materia prima con controllo qualità all'accettazione
ACQUISTO_FERRO = {"fornitore": "F100", "nome": "Acciaierie Umbre Spa",
                  "materiale": "FERRO", "qta": 3000, "prezzo": 1.0,
                  "colata": "COL-0107", "arrivo": "2027-01-07"}

# Quantità che il controllo qualità scarta e che torna al fornitore con il 122
RESO_QUALITA = {"materiale": "FERRO", "qta": 100, "motivo": "tubi piegati al ricevimento",
                "movimento": "122"}

# I lotti più vecchi vanno consumati per primi (FIFO di produzione)
ORDINE_CONSUMO_LOTTI = ["COL-1204", "COL-1206", "COL-0107"]

# Prodotti finiti con la loro distinta (kg di ferro per pezzo, da anagrafica)
DISTINTA_FERRO_KG = {"TR-STD": 8, "TR-ALTA": 10, "TR-PED": 9}
# I kit SL-TAGLIO di Dicembre NON entrano nella distinta delle TR-STD (il ciclo parte dal ferro):
# restano a scorta e a fine mese vanno tutti nel deposito esterno D200.
SEMILAVORATI = {}

# Soglia minima di ferro che deve restare a fine mese (scorta di sicurezza didattica)
SCORTA_MINIMA_FERRO = 0
# A fine Gennaio, con l'inventario (−12 kg), restano 376 kg: sotto la nuova minima di 500 kg
SCORTA_RIORDINO_FERRO = {"min": 500, "max": 3000}

# Testi di Virgilio all'inizio di ogni macro-fase di Gennaio V2
FASI_VIRGILIO = {
    "Sicurezza": ("Prima di toccare un pallet si controlla chi lavora e con che cosa: DPI, carrello, "
                  "portata degli scaffali e corsie pedonali. Un magazzino che corre senza questi "
                  "controlli è un magazzino che si ferma per un infortunio."),
    "Qualità": ("Adesso arriva il ferro di Gennaio dalle Acciaierie Umbre. Non va subito a scaffale: "
                "con il piano qualità attivo il ricevimento crea un lotto di controllo, misuri, decidi. "
                "Solo la parte buona diventa disponibile per la produzione."),
    "Reso fornitore": ("Il controllo qualità ha scartato i tubi piegati. Quella merce è ancora nostra "
                       "a magazzino ma non è utilizzabile: si preleva, si prepara il DDT di reso e si "
                       "registra il 122, che la scarica e riduce il debito verso il fornitore."),
    "FEFO": ("Con la merce buona a scaffale imposti come uscire: i lotti con scadenza o più vecchi "
             "escono per primi. Non basta saperlo, la regola va salvata nel gestionale."),
    "Conto lavoro": ("Una parte della lavorazione la fa un terzista. Il ferro esce con il 541 ma resta "
                     "nostro: lo vedi nello stock presso il fornitore finché il lavorato non rientra "
                     "con il 101 e il consumo 543."),
    "Reintegro picking": ("Gli ordini di Beta, Delta e Gamma svuotano le ubicazioni di picking: prima "
                          "che restino vuote le riempi dalla riserva con una missione di reintegro."),
    "Inventario ciclico": ("A metà mese non si chiude il magazzino: si contano a rotazione le "
                           "ubicazioni importanti, con riconta di un secondo operatore e approvazione."),
    "Trasporti": ("La merce è pronta: pianifichi il viaggio con il vettore, registri partenza, arrivo "
                  "e la prova di consegna firmata. Se il cliente contesta, il reclamo parte dal POD."),
    "EPAL": ("Con la merce escono anche i bancali EPAL a rendere: sono soldi. Registri quanti escono e "
             "quanti rientrano per vettore e riconcili il saldo."),
    "Cross docking": ("Una consegna urgente: la merce appena ricevuta va direttamente in spedizione, "
                      "dalla zona ricevimento alla zona uscita, senza passare dallo scaffale."),
    "Estero": ("Ultima spedizione verso l'estero: servono la lettera di vettura CMR e la verifica "
               "delle regole ADR, che si riconoscono e si segnalano al responsabile."),
}
