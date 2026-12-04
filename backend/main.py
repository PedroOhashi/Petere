from fastapi import Depends, FastAPI, HTTPException, status
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware

import models
import schemas
from database import Base, engine, get_db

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