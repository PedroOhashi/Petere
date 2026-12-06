import main
from ia import ErroIA

PERFIL = {
    "area": "Tecnologia",
    "cargo_desejado": "Desenvolvedor Back-end",
    "nivel": "Estágio",
    "cidade": "Recife",
    "modalidade": "Híbrido",
    "habilidades": "Python, SQL",
}


def ia_falsa(perfil):
    return {
        "resumo": "Perfil de back-end em início de carreira.",
        "sugestoes": [
            {"cargo": "Estágio em Desenvolvimento Back-end", "motivo": "Combina com Python.", "palavras_chave": ["Python", "API"]},
        ],
    }


# ---------- PERFIL ----------

def test_perfil_vazio_retorna_404(client):
    assert client.get("/perfil").status_code == 404


def test_salvar_perfil(client):
    resposta = client.put("/perfil", json=PERFIL)
    assert resposta.status_code == 200
    assert client.get("/perfil").json()["cidade"] == "Recife"


def test_perfil_sem_area_retorna_422(client):
    assert client.put("/perfil", json={**PERFIL, "area": ""}).status_code == 422


def test_perfil_com_nivel_invalido_retorna_422(client):
    assert client.put("/perfil", json={**PERFIL, "nivel": "Chefe"}).status_code == 422


# ---------- RECOMENDAÇÕES ----------

def test_recomendacoes_sem_perfil_retorna_422(client):
    assert client.post("/recomendacoes").status_code == 422


def test_gerar_recomendacoes_com_links(client, monkeypatch):
    monkeypatch.setattr(main, "gerar_recomendacoes", ia_falsa)
    client.put("/perfil", json=PERFIL)

    resposta = client.post("/recomendacoes")
    assert resposta.status_code == 201
    sugestao = resposta.json()["sugestoes"][0]
    assert "linkedin.com" in sugestao["links"]["LinkedIn"]
    assert "Recife" in sugestao["links"]["LinkedIn"]  # usou a cidade do perfil
    assert set(sugestao["links"]) == {"LinkedIn", "Gupy", "Indeed", "Google"}


def test_links_remotos_usam_filtro_de_remoto(client, monkeypatch):
    monkeypatch.setattr(main, "gerar_recomendacoes", ia_falsa)
    client.put("/perfil", json={**PERFIL, "modalidade": "Remoto"})

    sugestao = client.post("/recomendacoes").json()["sugestoes"][0]
    assert "f_WT=2" in sugestao["links"]["LinkedIn"]


def test_recomendacao_fica_salva(client, monkeypatch):
    monkeypatch.setattr(main, "gerar_recomendacoes", ia_falsa)
    client.put("/perfil", json=PERFIL)
    client.post("/recomendacoes")

    resposta = client.get("/recomendacoes")
    assert resposta.status_code == 200
    assert resposta.json()["resumo"].startswith("Perfil de back-end")


def test_ver_recomendacoes_sem_nenhuma_retorna_404(client):
    assert client.get("/recomendacoes").status_code == 404


def test_erro_na_ia_nas_recomendacoes_retorna_502(client, monkeypatch):
    def ia_com_erro(perfil):
        raise ErroIA("A IA do Google está sobrecarregada agora.")

    monkeypatch.setattr(main, "gerar_recomendacoes", ia_com_erro)
    client.put("/perfil", json=PERFIL)
    resposta = client.post("/recomendacoes")
    assert resposta.status_code == 502