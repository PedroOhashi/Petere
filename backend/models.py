from datetime import date
from datetime import datetime
from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, String, Text

from sqlalchemy import Column, Date, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from database import Base


class Candidatura(Base):
    __tablename__ = "candidaturas"

    id = Column(Integer, primary_key=True, index=True)
    empresa = Column(String(100), nullable=False)
    vaga = Column(String(100), nullable=False)
    link = Column(String(500), nullable=True)
    data_candidatura = Column(Date, nullable=False, default=date.today)
    status = Column(String(20), nullable=False, default="Inscrito")
    descricao_vaga = Column(Text, nullable=True)
    sobre_empresa = Column(Text, nullable=True)
    observacoes = Column(Text, nullable=True)

    # Uma candidatura tem várias etapas.
    # cascade: se apagar a candidatura, as etapas dela são apagadas junto.
    etapas = relationship(
        "Etapa",
        back_populates="candidatura",
        cascade="all, delete-orphan",
        order_by="Etapa.id",
    )

    preparacoes = relationship("Preparacao", cascade="all, delete-orphan")


class Etapa(Base):
    __tablename__ = "etapas"

    id = Column(Integer, primary_key=True, index=True)
    candidatura_id = Column(Integer, ForeignKey("candidaturas.id"), nullable=False)  # ← chave estrangeira
    nome = Column(String(100), nullable=False)
    data = Column(Date, nullable=True)
    resultado = Column(String(20), nullable=False, default="Agendada")

    candidatura = relationship("Candidatura", back_populates="etapas")

class Preparacao(Base):
    __tablename__ = "preparacoes"

    id = Column(Integer, primary_key=True, index=True)
    candidatura_id = Column(Integer, ForeignKey("candidaturas.id"), nullable=False)  # ← chave estrangeira
    conteudo = Column(Text, nullable=False)  # o guia gerado pela IA, guardado como JSON
    criado_em = Column(DateTime, nullable=False, default=datetime.now)

class Configuracao(Base):
    __tablename__ = "configuracao"

    id = Column(Integer, primary_key=True)
    cor = Column(String(20), nullable=False, default="musgo")

class Perfil(Base):
    __tablename__ = "perfil"

    id = Column(Integer, primary_key=True)
    area = Column(String(60), nullable=False)
    cargo_desejado = Column(String(80), nullable=False)
    nivel = Column(String(20), nullable=False, default="Estágio")
    cidade = Column(String(60), nullable=True)
    modalidade = Column(String(20), nullable=False, default="Qualquer")
    habilidades = Column(Text, nullable=True)
    sobre = Column(Text, nullable=True)


class Recomendacao(Base):
    __tablename__ = "recomendacoes"

    id = Column(Integer, primary_key=True, index=True)
    conteudo = Column(Text, nullable=False)  # as sugestões da IA, guardadas como JSON
    criado_em = Column(DateTime, nullable=False, default=datetime.now)