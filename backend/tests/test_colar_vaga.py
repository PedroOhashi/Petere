import main
from ia import ErroIA

TEXTO = "Caju Digital — Estágio em Desenvolvimento Back-end. Recife, híbrido. Requisitos: Python, SQL e Git."


def ia_falsa(texto):
    return {
        "empresa": "Caju Digital",
        "vaga": "Estágio em Desenvolvimento Back-end",
        "link": None,
        "descricao_vaga": "Requisitos: Python, SQL e Git.",
        "sobre_empresa": None,
    }


def test_ler_vaga_devolve_os_campos(client, monkeypatch):
    monkeypatch.setattr(main, "ler_vaga", ia_falsa)
    resposta = client.post("/ler-vaga", json={"texto": TEXTO})
    assert resposta.status_code == 200
    assert resposta.json()["empresa"] == "Caju Digital"
    assert resposta.json()["sobre_empresa"] is None


def test_ler_vaga_nao_salva_nada(client, monkeypatch):
    monkeypatch.setattr(main, "ler_vaga", ia_falsa)
    client.post("/ler-vaga", json={"texto": TEXTO})
    assert client.get("/candidaturas").json() == []  # só lê; quem salva é o POST /candidaturas


def test_link_digitado_vale_mais(client, monkeypatch):
    monkeypatch.setattr(main, "ler_vaga", ia_falsa)
    resposta = client.post("/ler-vaga", json={"texto": TEXTO, "link": "https://vaga.com/1"})
    assert resposta.json()["link"] == "https://vaga.com/1"


def test_texto_curto_demais_retorna_422(client):
    assert client.post("/ler-vaga", json={"texto": "oi"}).status_code == 422


def test_texto_sem_vaga_retorna_422(client, monkeypatch):
    monkeypatch.setattr(main, "ler_vaga", lambda texto: {
        "empresa": None, "vaga": None, "link": None, "descricao_vaga": None, "sobre_empresa": None,
    })
    resposta = client.post("/ler-vaga", json={"texto": "Receita de bolo de cenoura com cobertura de chocolate."})
    assert resposta.status_code == 422
    assert "Não achei uma vaga" in resposta.json()["detail"]


def test_erro_da_ia_retorna_502(client, monkeypatch):
    def ia_quebrada(texto):
        raise ErroIA("A IA do Google está sobrecarregada agora.")

    monkeypatch.setattr(main, "ler_vaga", ia_quebrada)
    assert client.post("/ler-vaga", json={"texto": TEXTO}).status_code == 502