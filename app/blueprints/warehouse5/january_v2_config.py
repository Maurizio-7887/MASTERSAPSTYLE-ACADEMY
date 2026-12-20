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
     "materiale": "TR-ALTA", "qta": 100, "consegna": "2027-01-15"},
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

# Ordine estero dell'11/01: la linea è piena, le 19 transenne le fa l'Officina Tosi in conto lavoro
# con il nostro ferro (8 kg × 19 = 152 kg mandati con il 541) e il 21/01 vanno dritte in spedizione (cross-docking).
ORDINE_ESTERO = {"rif": "BAU-ALPEN-GEN", "cliente": "C510", "nome": "Bau Alpen GmbH", "materiale": "TR-STD",
                 "qta": 19, "ordine": "2027-01-11", "consegna": "2027-01-22", "resa": "DAP Innsbruck",
                 "vettore": "V20", "cmr": "CMR-2027-001"}
CONTO_LAVORO = {"fornitore": "F498", "nome": "Officina Meccanica Tosi Snc", "materiale": "TR-STD", "qta": 19,
                "prezzo_lavorazione": 9.5, "componente": "FERRO", "kg": 19 * DISTINTA_FERRO_KG["TR-STD"],
                "invio": "2027-01-11", "rientro": "2027-01-21"}
# Inventario a rotazione della classe C (kit SL-TAGLIO) del 21/01: ne manca 1
INVENTARIO_CICLICO = {"classe": "C", "data": "2027-01-21", "differenza_kit": -1}
# Richiamo del fornitore sulla colata di Dicembre più recente (22/01): le transenne sono da Beta e Gamma
RICHIAMO = {"materiale": "FERRO", "data": "2027-01-22", "clienti": ["C100", "C300"]}
# Interscambio EPAL con il vettore V10 del 15/01: 6 usciti, 4 rientrati il 22/01, 2 contestati il 28/01
EPAL = {"vettore": "V10", "usciti": 6, "rientrati": 4, "contestati": 2}
# Differenza dell'inventario di fine mese sul ferro (27/01)
DIFFERENZA_FERRO_KG = 12

# Soglia minima di ferro che deve restare a fine mese (scorta di sicurezza didattica)
SCORTA_MINIMA_FERRO = 0
# A fine Gennaio, dopo il conto lavoro (−152 kg) e l'inventario (−12 kg), il ferro è sotto la minima di 500 kg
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
    "Richiamo lotto": ("Il fornitore avvisa che una colata di Dicembre ha il certificato sbagliato. Il ferro è "
                       "già diventato transenne e le transenne sono dai clienti: la tracciabilità ti dice "
                       "dove sono finite, il richiamo le blocca e tu avvisi i clienti uno per uno."),
    "Conto lavoro": ("Bau Alpen, in Austria, ordina 19 transenne ma la linea è piena fino al 13. Le fa "
                     "l'Officina Tosi con il nostro ferro: il ferro esce con il 541 ma resta nostro, lo vedi "
                     "nello stock presso il fornitore finché le transenne non rientrano con il 101 e il 543."),
    "Reintegro picking": ("Le transenne sono a scaffale. Domani partono le ondate: prepari vicino alla baia "
                          "un posto di picking che il sistema riempie dalla riserva quando scende al minimo."),
    "Inventario ciclico": ("A metà mese non si chiude il magazzino: si conta a rotazione una classe ABC, "
                           "con riconta di un secondo operatore e approvazione di un terzo."),
    "Trasporti": ("La merce è pronta: pianifichi il viaggio con il vettore, registri partenza, arrivo "
                  "e la prova di consegna firmata. Se il cliente contesta, il reclamo parte dal POD."),
    "EPAL": ("Con la merce escono anche i bancali EPAL a rendere: sono soldi. Registri quanti escono e "
             "quanti rientrano per vettore e riconcili il saldo."),
    "Cross docking": ("Le 19 transenne di Tosi sono già vendute a Bau Alpen: dalla zona ricevimento vanno "
                      "direttamente alla zona spedizione, senza passare dallo scaffale."),
    "Estero": ("Il camion per l'Austria parte: servono la lettera di vettura CMR e la verifica ADR del "
               "carico, che si fa e si scrive anche quando la merce non è pericolosa."),
}
