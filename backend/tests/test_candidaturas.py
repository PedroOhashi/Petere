def criar(client, **extra):
    """Atalho: cria uma candidatura válida (dá para trocar campos com 'extra')."""
    dados = {"empresa": "Porto Digital Labs", "vaga": "Estágio em Desenvolvimento"}
    dados.update(extra)
    return client.post("/candidaturas", json=dados)


# ---------- CRIAR ----------

def test_criar_retorna_201(client):
    resposta = criar(client)
    assert resposta.status_code == 201
    corpo = resposta.json()
    assert corpo["id"] == 1
    assert corpo["empresa"] == "Porto Digital Labs"
    assert corpo["status"] == "Inscrito"  # valor padrão


def test_criar_sem_empresa_retorna_422(client):
    resposta = criar(client, empresa="")
    assert resposta.status_code == 422


def test_criar_sem_vaga_retorna_422(client):
    resposta = client.post("/candidaturas", json={"empresa": "Google"})
    assert resposta.status_code == 422


def test_criar_com_status_invalido_retorna_422(client):
    resposta = criar(client, status="Talvez")
    assert resposta.status_code == 422


# ---------- LISTAR E BUSCAR ----------

def test_listar_candidaturas(client):
    criar(client)
    criar(client, empresa="Google")
    resposta = client.get("/candidaturas")
    assert resposta.status_code == 200
    assert len(resposta.json()) == 2


def test_buscar_por_id(client):
    criar(client)
    resposta = client.get("/candidaturas/1")
    assert resposta.status_code == 200
    assert resposta.json()["empresa"] == "Porto Digital Labs"


def test_buscar_inexistente_retorna_404(client):
    resposta = client.get("/candidaturas/999")
    assert resposta.status_code == 404
    assert resposta.json()["detail"] == "Candidatura não encontrada"


# ---------- EDITAR ----------

def test_editar_status(client):
    criar(client)
    resposta = client.patch("/candidaturas/1", json={"status": "Em processo"})
    assert resposta.status_code == 200
    assert resposta.json()["status"] == "Em processo"
    assert resposta.json()["empresa"] == "Porto Digital Labs"  # o resto não mudou


def test_editar_com_status_invalido_retorna_422(client):
    criar(client)
    resposta = client.patch("/candidaturas/1", json={"status": "Talvez"})
    assert resposta.status_code == 422


def test_editar_inexistente_retorna_404(client):
    resposta = client.patch("/candidaturas/999", json={"status": "Aprovado"})
    assert resposta.status_code == 404


# ---------- APAGAR ----------

def test_apagar_retorna_204_e_some(client):
    criar(client)
    resposta = client.delete("/candidaturas/1")
    assert resposta.status_code == 204
    assert client.get("/candidaturas/1").status_code == 404  # sumiu mesmo


def test_apagar_inexistente_retorna_404(client):
    resposta = client.delete("/candidaturas/999")
    assert resposta.status_code == 404