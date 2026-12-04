def criar_candidatura(client):
    return client.post("/candidaturas", json={"empresa": "Google", "vaga": "Estágio Back-end"}).json()


def test_nova_candidatura_ja_vem_com_inscricao(client):
    c = criar_candidatura(client)
    etapas = client.get(f"/candidaturas/{c['id']}/etapas").json()
    assert len(etapas) == 1
    assert etapas[0]["nome"] == "Inscrição"
    assert etapas[0]["resultado"] == "Concluída"


def test_criar_etapa_retorna_201(client):
    c = criar_candidatura(client)
    resposta = client.post(
        f"/candidaturas/{c['id']}/etapas",
        json={"nome": "Teste online", "data": "2026-12-10"},
    )
    assert resposta.status_code == 201
    assert resposta.json()["candidatura_id"] == c["id"]  # ligada à candidatura certa
    assert resposta.json()["resultado"] == "Agendada"


def test_criar_etapa_em_candidatura_inexistente_retorna_404(client):
    resposta = client.post("/candidaturas/999/etapas", json={"nome": "Entrevista"})
    assert resposta.status_code == 404


def test_criar_etapa_sem_nome_retorna_422(client):
    c = criar_candidatura(client)
    resposta = client.post(f"/candidaturas/{c['id']}/etapas", json={"nome": ""})
    assert resposta.status_code == 422


def test_editar_resultado_da_etapa(client):
    c = criar_candidatura(client)
    etapa = client.post(f"/candidaturas/{c['id']}/etapas", json={"nome": "Entrevista"}).json()
    resposta = client.patch(f"/etapas/{etapa['id']}", json={"resultado": "Aprovado"})
    assert resposta.status_code == 200
    assert resposta.json()["resultado"] == "Aprovado"


def test_apagar_candidatura_apaga_as_etapas(client):
    c = criar_candidatura(client)
    etapa = client.post(f"/candidaturas/{c['id']}/etapas", json={"nome": "Entrevista"}).json()

    client.delete(f"/candidaturas/{c['id']}")

    # A etapa foi junto (cascade): tentar editá-la dá 404
    resposta = client.patch(f"/etapas/{etapa['id']}", json={"resultado": "Aprovado"})
    assert resposta.status_code == 404