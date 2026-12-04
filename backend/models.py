from datetime import date

from sqlalchemy import Column, Date, Integer, String, Text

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