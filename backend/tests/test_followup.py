from datetime import date

import main
from contatos import ErroContatos, montar_linkedin, trabalha_com_recrutamento
from ia import ErroIA

# Pessoas falsas que o "Hunter de mentira" devolve nos testes
PESSOAS = [
    {"nome": "Ana Souza", "cargo": "Tech Recruiter", "email": "ana@empresa.com.br",
     "linkedin": "https://www.linkedin.com/in/ana", "confianca": 94, "indicado": True},
    {"nome": "Carlos Andrade", "cargo": "Coordenador de Pessoas", "email": "carlos@empresa.com.br",
     "linkedin": None, "confianca": 72, "indicado": False},
]

PERFIL = {"nome": "Pedro", "area": "Tecnologia", "cargo_desejado": "Desenvolvedor Back-end"}


def hunter_falso(empresa, dominio):
    return PESSOAS


def ia_falsa(candidatura, contato, perfil, formato):
    return {"assunto": "Candidatura", "mensagem": f"Oi, {contato.nome.split()[0]}! Sou o {perfil.nome}."}


def criar_candidatura(client):
    return client.post("/candidaturas", json={"empresa": "Mandacaru Tech", "vaga": "Estágio"}).json()["id"]


def criar_com_contatos(client, monkeypatch):
    monkeypatch.setattr(main, "buscar_contatos", hunter_falso)
    cid = criar_candidatura(client)
    contatos = client.post(f"/candidaturas/{cid}/contatos", json={"dominio": "empresa.com.br"}).json()
    return cid, contatos


# ---------- CONTATOS ----------

def test_buscar_contatos_salva_na_candidatura(client, monkeypatch):
    cid, contatos = criar_com_contatos(client, monkeypatch)
    assert len(contatos) == 2
    assert contatos[0]["nome"] == "Ana Souza"
    # Depois de buscar, dá para ver de novo sem chamar o Hunter
    assert len(client.get(f"/candidaturas/{cid}/contatos").json()) == 2


def test_nova_busca_substitui_a_anterior(client, monkeypatch):
    cid, _ = criar_com_contatos(client, monkeypatch)
    client.post(f"/candidaturas/{cid}/contatos", json={})
    assert len(client.get(f"/candidaturas/{cid}/contatos").json()) == 2  # e não 4


def test_contatos_de_candidatura_inexistente_retorna_404(client):
    assert client.get("/candidaturas/999/contatos").status_code == 404


def test_site_invalido_retorna_422(client):
    cid = criar_candidatura(client)
    assert client.post(f"/candidaturas/{cid}/contatos", json={"dominio": "não sei"}).status_code == 422


def test_site_com_https_e_limpo(client, monkeypatch):
    recebido = {}

    def hunter_espiao(empresa, dominio):
        recebido["dominio"] = dominio
        return []

    monkeypatch.setattr(main, "buscar_contatos", hunter_espiao)
    cid = criar_candidatura(client)
    client.post(f"/candidaturas/{cid}/contatos", json={"dominio": "https://www.Empresa.com.br/carreiras"})
    assert recebido["dominio"] == "empresa.com.br"


def test_erro_do_hunter_retorna_502(client, monkeypatch):
    def hunter_quebrado(empresa, dominio):
        raise ErroContatos("Os créditos grátis do Hunter acabaram por este mês.")

    monkeypatch.setattr(main, "buscar_contatos", hunter_quebrado)
    cid = criar_candidatura(client)
    resposta = client.post(f"/candidaturas/{cid}/contatos", json={})
    assert resposta.status_code == 502
    assert "créditos" in resposta.json()["detail"]


def test_quem_recruta_e_reconhecido():
    assert trabalha_com_recrutamento("Analista de Recrutamento e Seleção")
    assert trabalha_com_recrutamento("Talent Acquisition")
    assert not trabalha_com_recrutamento("Coordenador de Pessoas")


def test_linkedin_vira_link_completo():
    assert montar_linkedin("ana-souza") == "https://www.linkedin.com/in/ana-souza"
    assert montar_linkedin(None) is None


# ---------- FOLLOW-UP ----------

def test_escrever_followup(client, monkeypatch):
    cid, contatos = criar_com_contatos(client, monkeypatch)
    monkeypatch.setattr(main, "gerar_followup", ia_falsa)
    client.put("/perfil", json=PERFIL)

    resposta = client.post(f"/candidaturas/{cid}/followup", json={"contato_id": contatos[0]["id"], "formato": "email"})
    assert resposta.status_code == 200
    assert resposta.json()["mensagem"] == "Oi, Ana! Sou o Pedro."


def test_followup_sem_perfil_retorna_422(client, monkeypatch):
    cid, contatos = criar_com_contatos(client, monkeypatch)
    resposta = client.post(f"/candidaturas/{cid}/followup", json={"contato_id": contatos[0]["id"]})
    assert resposta.status_code == 422


def test_followup_com_contato_de_outra_candidatura_retorna_404(client, monkeypatch):
    _, contatos = criar_com_contatos(client, monkeypatch)
    outra = criar_candidatura(client)
    client.put("/perfil", json=PERFIL)
    resposta = client.post(f"/candidaturas/{outra}/followup", json={"contato_id": contatos[0]["id"]})
    assert resposta.status_code == 404


def test_formato_invalido_retorna_422(client, monkeypatch):
    cid, contatos = criar_com_contatos(client, monkeypatch)
    resposta = client.post(f"/candidaturas/{cid}/followup", json={"contato_id": contatos[0]["id"], "formato": "carta"})
    assert resposta.status_code == 422


def test_erro_da_ia_no_followup_retorna_502(client, monkeypatch):
    def ia_quebrada(candidatura, contato, perfil, formato):
        raise ErroIA("A IA do Google está sobrecarregada agora.")

    cid, contatos = criar_com_contatos(client, monkeypatch)
    monkeypatch.setattr(main, "gerar_followup", ia_quebrada)
    client.put("/perfil", json=PERFIL)
    resposta = client.post(f"/candidaturas/{cid}/followup", json={"contato_id": contatos[0]["id"]})
    assert resposta.status_code == 502


def test_marcar_enviado_cria_etapa_e_guarda_a_data(client, monkeypatch):
    cid, contatos = criar_com_contatos(client, monkeypatch)

    resposta = client.post(f"/candidaturas/{cid}/followup/enviado", json={"contato_id": contatos[0]["id"]})
    assert resposta.status_code == 200
    assert resposta.json()["ultimo_followup"] == date.today().isoformat()

    etapas = client.get(f"/candidaturas/{cid}/etapas").json()
    assert etapas[-1]["nome"] == "Follow-up para Ana Souza"
    assert etapas[-1]["resultado"] == "Concluída"