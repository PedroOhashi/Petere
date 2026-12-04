from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# O banco vai ser um arquivo chamado petere.db dentro da pasta backend
URL_BANCO = "sqlite:///./petere.db"

engine = create_engine(URL_BANCO, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()


def get_db():
    """Abre uma conexão com o banco para cada requisição e fecha no final."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()