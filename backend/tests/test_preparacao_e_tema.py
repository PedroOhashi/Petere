import main
from ia import ErroIA


# ---------- MEU PETERE (tema) ----------

def test_tema_padrao_e_musgo(client):
    resposta = client.get("/configuracao")
    assert resposta.status_code == 200
    assert resposta.json()["cor"] == "musgo"


def test_salvar_tema(client):
    resposta = client.put("/configuracao", json={"cor": "pitanga"})
    assert resposta.status_code == 200
    assert client.get("/configuracao").json()["cor"] == "pitanga"


def test_tema_invalido_retorna_422(client):
    resposta = client.put("/configuracao", json={"cor": "rosa"})
    assert resposta.status_code == 422


# ---------- PREPARAÇÃO COM IA ----------
# Nesses testes, a IA de verdade é trocada por uma função falsa ("mock"):
# os testes ficam rápidos, não gastam a cota e não dependem de internet.

def ia_falsa(candidatura):
    return {
        "resumo_empresa": "Empresa de teste que valoriza aprendizado.",
        "o_que_a_vaga_pede": ["Python", "Trabalho em equipe"],
        "perguntas_provaveis": ["Por que você quer trabalhar aqui?"],
        "o_que_destacar": ["Seus projetos da faculdade"],
    }


def criar_com_texto(client):
    return client.post(
        "/candidaturas",
        json={"empresa": "Google", "vaga": "Estágio", "descricao_vaga": "Vaga para estagiário de Python."},
    ).json()


def test_gerar_preparacao_retorna_201(client, monkeypatch):
    monkeypatch.setattr(main, "gerar_preparacao", ia_falsa)  # troca a IA real pela falsa
    c = criar_com_texto(client)

    resposta = client.post(f"/candidaturas/{c['id']}/preparacao")
    assert resposta.status_code == 201
    assert resposta.json()["o_que_a_vaga_pede"] == ["Python", "Trabalho em equipe"]


def test_preparacao_fica_salva(client, monkeypatch):
    monkeypatch.setattr(main, "gerar_preparacao", ia_falsa)
    c = criar_com_texto(client)
    client.post(f"/candidaturas/{c['id']}/preparacao")

    resposta = client.get(f"/candidaturas/{c['id']}/preparacao")
    assert resposta.status_code == 200
    assert resposta.json()["resumo_empresa"].startswith("Empresa de teste")


def test_preparacao_sem_textos_retorna_422(client):
    c = client.post("/candidaturas", json={"empresa": "Google", "vaga": "Estágio"}).json()
    resposta = client.post(f"/candidaturas/{c['id']}/preparacao")
    assert resposta.status_code == 422


def test_ver_preparacao_que_nao_existe_retorna_404(client):
    c = criar_com_texto(client)
    resposta = client.get(f"/candidaturas/{c['id']}/preparacao")
    assert resposta.status_code == 404


def test_erro_na_ia_retorna_502(client, monkeypatch):
    def ia_com_erro(candidatura):
        raise ErroIA("A IA do Google está sobrecarregada agora.")

    monkeypatch.setattr(main, "gerar_preparacao", ia_com_erro)
    c = criar_com_texto(client)

    resposta = client.post(f"/candidaturas/{c['id']}/preparacao")
    assert resposta.status_code == 502
    assert "sobrecarregada" in resposta.json()["detail"]