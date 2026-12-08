from typing import Literal, Optional
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Só estes valores são aceitos. Qualquer outro → erro 422
Status = Literal["Inscrito", "Em processo", "Aprovado", "Reprovado", "Sem resposta"]


class CandidaturaBase(BaseModel):
    empresa: str = Field(min_length=1, max_length=100, examples=["Porto Digital Labs"])
    vaga: str = Field(min_length=1, max_length=100, examples=["Estágio em Desenvolvimento"])
    link: Optional[str] = Field(default=None, max_length=500)
    data_candidatura: date = Field(default_factory=date.today)
    status: Status = "Inscrito"
    descricao_vaga: Optional[str] = None
    sobre_empresa: Optional[str] = None
    observacoes: Optional[str] = None


class CandidaturaCriar(CandidaturaBase):
    """O que o usuário envia para CRIAR uma candidatura."""
    pass


class CandidaturaAtualizar(BaseModel):
    """O que o usuário envia para EDITAR. Tudo opcional: manda só o que quer mudar."""
    empresa: Optional[str] = Field(default=None, min_length=1, max_length=100)
    vaga: Optional[str] = Field(default=None, min_length=1, max_length=100)
    link: Optional[str] = Field(default=None, max_length=500)
    data_candidatura: Optional[date] = None
    status: Optional[Status] = None
    descricao_vaga: Optional[str] = None
    sobre_empresa: Optional[str] = None
    observacoes: Optional[str] = None


class CandidaturaResposta(CandidaturaBase):
    """O que a API DEVOLVE (inclui o id)."""
    id: int
    ultimo_followup: Optional[date] = None

    model_config = ConfigDict(from_attributes=True)

ResultadoEtapa = Literal["Agendada", "Concluída", "Aprovado", "Reprovado"]


class EtapaCriar(BaseModel):
    nome: str = Field(min_length=1, max_length=100, examples=["Entrevista técnica"])
    data: Optional[date] = None
    resultado: ResultadoEtapa = "Agendada"


class EtapaAtualizar(BaseModel):
    nome: Optional[str] = Field(default=None, min_length=1, max_length=100)
    data: Optional[date] = None
    resultado: Optional[ResultadoEtapa] = None


class EtapaResposta(EtapaCriar):
    id: int
    candidatura_id: int

    model_config = ConfigDict(from_attributes=True)

class PreparacaoResposta(BaseModel):
    id: int
    candidatura_id: int
    criado_em: datetime
    resumo_empresa: str
    o_que_a_vaga_pede: list[str]
    perguntas_provaveis: list[str]
    o_que_destacar: list[str]

    
CorPetere = Literal["musgo", "pitanga", "oceano", "ametista", "ipe", "grafite"]


class ConfiguracaoBase(BaseModel):
    cor: CorPetere = "musgo"


class ConfiguracaoResposta(ConfiguracaoBase):
    model_config = ConfigDict(from_attributes=True)

Nivel = Literal["Estágio", "Trainee", "Júnior", "Pleno", "Sênior"]
Modalidade = Literal["Qualquer", "Presencial", "Híbrido", "Remoto"]


class PerfilBase(BaseModel):
    nome: Optional[str] = Field(default=None, max_length=80, examples=["Pedro"])
    area: str = Field(min_length=1, max_length=60, examples=["Tecnologia"])
    cargo_desejado: str = Field(min_length=1, max_length=80, examples=["Desenvolvedor Back-end"])
    nivel: Nivel = "Estágio"
    cidade: Optional[str] = Field(default=None, max_length=60, examples=["Recife"])
    modalidade: Modalidade = "Qualquer"
    habilidades: Optional[str] = Field(default=None, max_length=500, examples=["Python, SQL, React"])
    sobre: Optional[str] = Field(default=None, max_length=1000)


class PerfilResposta(PerfilBase):
    model_config = ConfigDict(from_attributes=True)


class Sugestao(BaseModel):
    cargo: str
    motivo: str
    palavras_chave: list[str]
    links: dict[str, str]  # ex.: {"LinkedIn": "https://...", "Gupy": "https://..."}


class RecomendacaoResposta(BaseModel):
    id: int
    criado_em: datetime
    resumo: str
    sugestoes: list[Sugestao]


# ---------------- CONTATOS E FOLLOW-UP ----------------

class ContatosBuscar(BaseModel):
    """O que o usuário envia para buscar contatos: o site da empresa (opcional)."""
    dominio: Optional[str] = Field(default=None, max_length=2000, examples=["mandacarutech.com.br"])

    @field_validator("dominio")
    @classmethod
    def limpar_dominio(cls, valor):
        """Aceita 'https://www.empresa.com.br/carreiras' e transforma em 'empresa.com.br'."""
        if valor is None:
            return None
        valor = valor.strip().lower()
        for inicio in ("https://", "http://"):
            valor = valor.removeprefix(inicio)
        valor = valor.removeprefix("www.").split("/")[0].split("?")[0]
        if not valor:
            return None
        if "." not in valor or " " in valor:
            raise ValueError("Digite só o site da empresa, ex.: empresa.com.br")
        return valor


class ContatoResposta(BaseModel):
    id: int
    candidatura_id: int
    nome: str
    cargo: str
    email: str
    linkedin: Optional[str] = None
    confianca: int
    indicado: bool

    model_config = ConfigDict(from_attributes=True)


Formato = Literal["linkedin", "email"]


class FollowupPedir(BaseModel):
    contato_id: int
    formato: Formato = "linkedin"


class FollowupResposta(BaseModel):
    assunto: str   # usado só no e-mail
    mensagem: str


class FollowupEnviado(BaseModel):
    contato_id: int

# ---------------- COLAR VAGA ----------------

class LerVagaPedir(BaseModel):
    """O texto da página da vaga, colado pelo usuário."""
    texto: str = Field(min_length=30, max_length=30000)
    link: Optional[str] = Field(default=None, max_length=500)


class LerVagaResposta(BaseModel):
    """Os campos que o Petere encontrou. O que não encontrou volta vazio (null)."""
    empresa: Optional[str] = None
    vaga: Optional[str] = None
    link: Optional[str] = None
    descricao_vaga: Optional[str] = None
    sobre_empresa: Optional[str] = None