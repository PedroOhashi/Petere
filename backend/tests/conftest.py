import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from main import app

# Banco de TESTE: fica só na memória e some no final (o petere.db real não é tocado)
engine_teste = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
SessaoTeste = sessionmaker(bind=engine_teste, autoflush=False, autocommit=False)


@pytest.fixture
def client():
    """Entrega para cada teste um 'cliente' que conversa com a API usando o banco de teste."""
    Base.metadata.create_all(bind=engine_teste)  # cria as tabelas vazias

    def get_db_teste():
        db = SessaoTeste()
        try:
            yield db
        finally:
            db.close()

    # Troca o banco real pelo banco de teste
    app.dependency_overrides[get_db] = get_db_teste

    with TestClient(app) as c:
        yield c

    # Limpeza: desfaz a troca e apaga tudo, para o próximo teste começar do zero
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine_teste)