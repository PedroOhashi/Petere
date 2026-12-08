from fastapi import Depends, FastAPI, HTTPException, status
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware

import models
import schemas
from database import Base, engine, get_db

import json
from datetime import date
from urllib.parse import quote_plus

from contatos import ErroContatos, buscar_contatos
from ia import ErroIA, gerar_followup, gerar_preparacao, gerar_recomendacoes, ler_vaga

# Cria as tabelas no banco (se ainda não existirem)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Petere API",
    description="Acompanhe suas candidaturas a vagas e estágios.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def raiz():
    return {"mensagem": "Olá! A API do Petere está funcionando."}


def buscar_ou_404(db: Session, candidatura_id: int) -> models.Candidatura:
    candidatura = db.get(models.Candidatura, candidatura_id)
    if candidatura is None:
        raise HTTPException(status_code=404, detail="Candidatura não encontrada")
    return candidatura


# LISTAR
@app.get("/candidaturas", response_model=list[schemas.CandidaturaResposta])
def listar_candidaturas(db: Session = Depends(get_db)):
    return (
        db.query(models.Candidatura)
        .order_by(models.Candidatura.data_candidatura.desc())
        .all()
    )


# BUSCAR POR ID
@app.get("/candidaturas/{candidatura_id}", response_model=schemas.CandidaturaResposta)
def buscar_candidatura(candidatura_id: int, db: Session = Depends(get_db)):
    return buscar_ou_404(db, candidatura_id)


# CRIAR
@app.post(
    "/candidaturas",
    response_model=schemas.CandidaturaResposta,
    status_code=status.HTTP_201_CREATED,
)
def criar_candidatura(dados: schemas.CandidaturaCriar, db: Session = Depends(get_db)):
    candidatura = models.Candidatura(**dados.model_dump())
    # Toda candidatura começa com a etapa de inscrição concluída
    candidatura.etapas.append(
        models.Etapa(nome="Inscrição", data=candidatura.data_candidatura, resultado="Concluída")
    )
    db.add(candidatura)
    db.commit()
    db.refresh(candidatura)
    return candidatura


# EDITAR (PATCH = muda só os campos enviados)
@app.patch("/candidaturas/{candidatura_id}", response_model=schemas.CandidaturaResposta)
def editar_candidatura(
    candidatura_id: int,
    alteracoes: schemas.CandidaturaAtualizar,
    db: Session = Depends(get_db),
):
    candidatura = buscar_ou_404(db, candidatura_id)
    for campo, valor in alteracoes.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(candidatura, campo, valor)
    db.commit()
    db.refresh(candidatura)
    return candidatura


# APAGAR
@app.delete("/candidaturas/{candidatura_id}", status_code=status.HTTP_204_NO_CONTENT)
def apagar_candidatura(candidatura_id: int, db: Session = Depends(get_db)):
    candidatura = buscar_ou_404(db, candidatura_id)
    db.delete(candidatura)
    db.commit()

# ---------------- ETAPAS (ligadas a uma candidatura) ----------------

def buscar_etapa_ou_404(db: Session, etapa_id: int) -> models.Etapa:
    etapa = db.get(models.Etapa, etapa_id)
    if etapa is None:
        raise HTTPException(status_code=404, detail="Etapa não encontrada")
    return etapa


# LISTAR as etapas de uma candidatura
@app.get(
    "/candidaturas/{candidatura_id}/etapas",
    response_model=list[schemas.EtapaResposta],
)
def listar_etapas(candidatura_id: int, db: Session = Depends(get_db)):
    candidatura = buscar_ou_404(db, candidatura_id)  # 404 se a candidatura não existe
    return candidatura.etapas


# CRIAR uma etapa dentro de uma candidatura
@app.post(
    "/candidaturas/{candidatura_id}/etapas",
    response_model=schemas.EtapaResposta,
    status_code=status.HTTP_201_CREATED,
)
def criar_etapa(candidatura_id: int, dados: schemas.EtapaCriar, db: Session = Depends(get_db)):
    buscar_ou_404(db, candidatura_id)
    etapa = models.Etapa(candidatura_id=candidatura_id, **dados.model_dump())
    db.add(etapa)
    db.commit()
    db.refresh(etapa)
    return etapa


# EDITAR uma etapa
@app.patch("/etapas/{etapa_id}", response_model=schemas.EtapaResposta)
def editar_etapa(etapa_id: int, alteracoes: schemas.EtapaAtualizar, db: Session = Depends(get_db)):
    etapa = buscar_etapa_ou_404(db, etapa_id)
    for campo, valor in alteracoes.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(etapa, campo, valor)
    db.commit()
    db.refresh(etapa)
    return etapa


# APAGAR uma etapa
@app.delete("/etapas/{etapa_id}", status_code=status.HTTP_204_NO_CONTENT)
def apagar_etapa(etapa_id: int, db: Session = Depends(get_db)):
    etapa = buscar_etapa_ou_404(db, etapa_id)
    db.delete(etapa)
    db.commit()


# ---------------- MEU PETERE (configuração do assistente) ----------------

def obter_configuracao(db: Session) -> models.Configuracao:
    """Busca a configuração (linha id=1). Se ainda não existe, cria a padrão."""
    config = db.get(models.Configuracao, 1)
    if config is None:
        config = models.Configuracao(id=1, cor="musgo")
        db.add(config)
        db.commit()
        db.refresh(config)
    return config


@app.get("/configuracao", response_model=schemas.ConfiguracaoResposta)
def ver_configuracao(db: Session = Depends(get_db)):
    return obter_configuracao(db)


# PUT = substitui a configuração inteira (nome + cor)
@app.put("/configuracao", response_model=schemas.ConfiguracaoResposta)
def salvar_configuracao(dados: schemas.ConfiguracaoBase, db: Session = Depends(get_db)):
    config = obter_configuracao(db)
    config.cor = dados.cor
    db.commit()
    db.refresh(config)
    return config


# ---------------- PREPARAÇÃO COM IA ----------------

def preparacao_para_resposta(p: models.Preparacao) -> schemas.PreparacaoResposta:
    return schemas.PreparacaoResposta(
        id=p.id,
        candidatura_id=p.candidatura_id,
        criado_em=p.criado_em,
        **json.loads(p.conteudo),
    )


# GERAR uma preparação nova
@app.post(
    "/candidaturas/{candidatura_id}/preparacao",
    response_model=schemas.PreparacaoResposta,
    status_code=status.HTTP_201_CREATED,
)
def gerar_preparacao_rota(candidatura_id: int, db: Session = Depends(get_db)):
    candidatura = buscar_ou_404(db, candidatura_id)

    # Sem texto nenhum, a IA não tem o que analisar
    if not (candidatura.descricao_vaga or candidatura.sobre_empresa):
        raise HTTPException(
            status_code=422,
            detail="Cole a descrição da vaga ou o texto sobre a empresa antes de preparar.",
        )

    try:
        conteudo = gerar_preparacao(candidatura)
    except ErroIA as erro:
        raise HTTPException(status_code=502, detail=str(erro))

    preparacao = models.Preparacao(
        candidatura_id=candidatura.id,
        conteudo=json.dumps(conteudo, ensure_ascii=False),
    )
    db.add(preparacao)
    db.commit()
    db.refresh(preparacao)
    return preparacao_para_resposta(preparacao)


# VER a última preparação gerada
@app.get(
    "/candidaturas/{candidatura_id}/preparacao",
    response_model=schemas.PreparacaoResposta,
)
def ver_preparacao(candidatura_id: int, db: Session = Depends(get_db)):
    buscar_ou_404(db, candidatura_id)
    preparacao = (
        db.query(models.Preparacao)
        .filter(models.Preparacao.candidatura_id == candidatura_id)
        .order_by(models.Preparacao.id.desc())
        .first()
    )
    if preparacao is None:
        raise HTTPException(status_code=404, detail="Nenhuma preparação gerada ainda")
    return preparacao_para_resposta(preparacao)

# ---------------- PERFIL ----------------

@app.get("/perfil", response_model=schemas.PerfilResposta)
def ver_perfil(db: Session = Depends(get_db)):
    perfil = db.get(models.Perfil, 1)
    if perfil is None:
        raise HTTPException(status_code=404, detail="Perfil ainda não preenchido")
    return perfil


# PUT = substitui o perfil inteiro (cria na primeira vez)
@app.put("/perfil", response_model=schemas.PerfilResposta)
def salvar_perfil(dados: schemas.PerfilBase, db: Session = Depends(get_db)):
    perfil = db.get(models.Perfil, 1)
    if perfil is None:
        perfil = models.Perfil(id=1, **dados.model_dump())
        db.add(perfil)
    else:
        for campo, valor in dados.model_dump().items():
            setattr(perfil, campo, valor)
    db.commit()
    db.refresh(perfil)
    return perfil


# ---------------- RECOMENDAÇÕES ----------------

def montar_links(cargo: str, cidade: str | None, modalidade: str) -> dict[str, str]:
    """Transforma um cargo em links de busca prontos nos sites de vagas.
    Quem monta os links é o código (não a IA), então eles sempre funcionam."""
    remoto = modalidade == "Remoto"
    local = "Brasil" if remoto or not cidade else cidade
    termo = f"{cargo} remoto" if remoto else cargo

    q = quote_plus(termo)
    l = quote_plus(local)

    linkedin = f"https://www.linkedin.com/jobs/search/?keywords={quote_plus(cargo)}&location={l}"
    if remoto:
        linkedin += "&f_WT=2"  # filtro de vagas remotas do LinkedIn

    return {
        "LinkedIn": linkedin,
        "Gupy": f"https://portal.gupy.io/job-search/term={quote_plus(cargo)}",
        "Indeed": f"https://br.indeed.com/empregos?q={q}&l={'' if remoto else l}",
        "Google": f"https://www.google.com/search?q={quote_plus('vagas ' + termo + ' ' + local)}",
    }


def recomendacao_para_resposta(r: models.Recomendacao) -> schemas.RecomendacaoResposta:
    return schemas.RecomendacaoResposta(id=r.id, criado_em=r.criado_em, **json.loads(r.conteudo))


# GERAR recomendações novas a partir do perfil
@app.post(
    "/recomendacoes",
    response_model=schemas.RecomendacaoResposta,
    status_code=status.HTTP_201_CREATED,
)
def gerar_recomendacoes_rota(db: Session = Depends(get_db)):
    perfil = db.get(models.Perfil, 1)
    if perfil is None:
        raise HTTPException(status_code=422, detail="Preencha seu perfil antes de pedir recomendações.")

    try:
        dados = gerar_recomendacoes(perfil)
    except ErroIA as erro:
        raise HTTPException(status_code=502, detail=str(erro))

    # Para cada cargo sugerido pela IA, o código monta os links de busca
    for sugestao in dados["sugestoes"]:
        sugestao["links"] = montar_links(sugestao["cargo"], perfil.cidade, perfil.modalidade)

    recomendacao = models.Recomendacao(conteudo=json.dumps(dados, ensure_ascii=False))
    db.add(recomendacao)
    db.commit()
    db.refresh(recomendacao)
    return recomendacao_para_resposta(recomendacao)


# VER as últimas recomendações geradas
@app.get("/recomendacoes", response_model=schemas.RecomendacaoResposta)
def ver_recomendacoes(db: Session = Depends(get_db)):
    recomendacao = db.query(models.Recomendacao).order_by(models.Recomendacao.id.desc()).first()
    if recomendacao is None:
        raise HTTPException(status_code=404, detail="Nenhuma recomendação gerada ainda")
    return recomendacao_para_resposta(recomendacao)

# ---------------- CONTATOS (quem trabalha no RH da empresa) ----------------

# BUSCAR contatos no Hunter e salvar nesta candidatura
@app.post(
    "/candidaturas/{candidatura_id}/contatos",
    response_model=list[schemas.ContatoResposta],
    status_code=status.HTTP_201_CREATED,
)
def buscar_contatos_rota(candidatura_id: int, dados: schemas.ContatosBuscar, db: Session = Depends(get_db)):
    candidatura = buscar_ou_404(db, candidatura_id)

    try:
        pessoas = buscar_contatos(candidatura.empresa, dados.dominio)
    except ErroContatos as erro:
        raise HTTPException(status_code=502, detail=str(erro))

    # Uma busca nova substitui a anterior
    candidatura.contatos.clear()
    for pessoa in pessoas:
        candidatura.contatos.append(models.Contato(**pessoa))
    db.commit()
    db.refresh(candidatura)
    return candidatura.contatos


# VER os contatos já encontrados (não gasta crédito do Hunter)
@app.get("/candidaturas/{candidatura_id}/contatos", response_model=list[schemas.ContatoResposta])
def listar_contatos(candidatura_id: int, db: Session = Depends(get_db)):
    candidatura = buscar_ou_404(db, candidatura_id)
    return candidatura.contatos


def buscar_contato_ou_404(db: Session, candidatura_id: int, contato_id: int) -> models.Contato:
    contato = db.get(models.Contato, contato_id)
    # O contato precisa existir E ser desta candidatura
    if contato is None or contato.candidatura_id != candidatura_id:
        raise HTTPException(status_code=404, detail="Contato não encontrado")
    return contato


# ---------------- FOLLOW-UP ----------------

# ESCREVER a mensagem com a IA (não fica salva: cada clique gera uma nova)
@app.post("/candidaturas/{candidatura_id}/followup", response_model=schemas.FollowupResposta)
def escrever_followup(candidatura_id: int, dados: schemas.FollowupPedir, db: Session = Depends(get_db)):
    candidatura = buscar_ou_404(db, candidatura_id)
    contato = buscar_contato_ou_404(db, candidatura_id, dados.contato_id)

    perfil = db.get(models.Perfil, 1)
    if perfil is None:
        raise HTTPException(
            status_code=422,
            detail="Preencha seu perfil na aba Recomendações para o Petere escrever por você.",
        )

    try:
        return gerar_followup(candidatura, contato, perfil, dados.formato)
    except ErroIA as erro:
        raise HTTPException(status_code=502, detail=str(erro))


# MARCAR que o follow-up foi enviado: cria uma etapa e tira a vaga do vácuo
@app.post("/candidaturas/{candidatura_id}/followup/enviado", response_model=schemas.CandidaturaResposta)
def marcar_followup_enviado(candidatura_id: int, dados: schemas.FollowupEnviado, db: Session = Depends(get_db)):
    candidatura = buscar_ou_404(db, candidatura_id)
    contato = buscar_contato_ou_404(db, candidatura_id, dados.contato_id)

    hoje = date.today()
    candidatura.ultimo_followup = hoje
    candidatura.etapas.append(
        models.Etapa(nome=f"Follow-up para {contato.nome}", data=hoje, resultado="Concluída")
    )
    db.commit()
    db.refresh(candidatura)
    return candidatura

# ---------------- COLAR VAGA ----------------

# LER o texto colado e devolver os campos do formulário (não salva nada!)
@app.post("/ler-vaga", response_model=schemas.LerVagaResposta)
def ler_vaga_rota(dados: schemas.LerVagaPedir):
    try:
        campos = ler_vaga(dados.texto)
    except ErroIA as erro:
        raise HTTPException(status_code=502, detail=str(erro))

    # Sem empresa e sem vaga, o texto não era de uma vaga
    if not campos["empresa"] and not campos["vaga"]:
        raise HTTPException(
            status_code=422,
            detail="Não achei uma vaga nesse texto. Confira se copiou a página certa ou preencha à mão.",
        )

    # O link que o usuário digitou vale mais que o que a IA achou no texto
    if dados.link and dados.link.strip():
        campos["link"] = dados.link.strip()
    return campos