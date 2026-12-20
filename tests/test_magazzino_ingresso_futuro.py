"""La pagina d'ingresso non è né il gestionale né il catalogo dei laboratori."""
from tests._client import docente

URL = "/vuoto/magazziniere"


def test_home_con_quattro_accessi_senza_doppioni():
    c = docente()
    html = c.get(URL).get_data(as_text=True)
    assert html.count('data-tappa=') == 4
    assert 'Torna al Launchpad' not in html
    assert 'Tutti i corsi' in html
    assert '<h1>Magazziniere 5.0</h1>' in html
    assert 'id="mappa"' not in html and 'data-simulatore=' not in html
    assert 'id="magazzino-avanzato"' not in html and 'mc-base-summary' not in html
    assert '?tappa=3' in html and '?tappa=4' in html
    assert html.count('id="apri-simulatore-erp"') == 1


def test_catalogo_e_avanzato_in_pagine_distinte():
    c = docente()
    catalogo = c.get(URL + "?tappa=3").get_data(as_text=True)
    avanzato = c.get(URL + "?tappa=4").get_data(as_text=True)
    assert catalogo.count('data-simulatore=') == 6
    assert catalogo.count('data-laboratorio-integrativo=') == 4
    assert 'id="laboratorio-inventario"' in catalogo and 'id="laboratorio-decisioni"' in catalogo
    assert 'id="magazzino-avanzato"' not in catalogo
    assert 'data-tappa=' not in catalogo and 'id="torna-alle-tappe"' in catalogo
    assert 'id="apri-avanzato"' in avanzato and 'id="apri-esame-finale"' in avanzato
    assert 'data-tappa=' not in avanzato and 'data-simulatore=' not in avanzato
    assert 'id="torna-alle-tappe"' in avanzato
    assert c.get(URL + "?tappa=9").status_code == 404
