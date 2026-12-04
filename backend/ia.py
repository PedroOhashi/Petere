import json
import os

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()  # lê o arquivo .env

MODELO = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")


class ErroIA(Exception):
    """Erro ao falar com a IA (chave faltando, cota estourada, resposta estranha...)."""


def montar_prompt(c) -> str:
    return f"""Você é o Petere, um assistente que ajuda estudantes brasileiros a se prepararem
para entrevistas de estágio. Analise APENAS os textos abaixo, fornecidos pelo candidato.
Não invente fatos sobre a empresa que não estejam nos textos. Se faltar informação, diga isso no resumo.

Responda SOMENTE com um JSON neste formato:
{{
  "resumo_empresa": "2 a 3 frases sobre a empresa e o que ela parece valorizar",
  "o_que_a_vaga_pede": ["3 a 5 itens com o que a vaga realmente exige"],
  "perguntas_provaveis": ["4 a 5 perguntas que provavelmente vão aparecer na entrevista"],
  "o_que_destacar": ["3 a 4 dicas do que o candidato deve destacar sobre si"]
}}

Escreva em português do Brasil, com linguagem simples e direta.

EMPRESA: {c.empresa}
VAGA: {c.vaga}

DESCRIÇÃO DA VAGA:
{c.descricao_vaga or "(não informada)"}

SOBRE A EMPRESA:
{c.sobre_empresa or "(não informado)"}
"""


def gerar_preparacao(c) -> dict:
    chave = os.getenv("GEMINI_API_KEY")
    if not chave:
        raise ErroIA("A chave GEMINI_API_KEY não está configurada no arquivo backend/.env")

    try:
        cliente = genai.Client(api_key=chave)
        resposta = cliente.models.generate_content(
            model=MODELO,
            contents=montar_prompt(c),
            config=types.GenerateContentConfig(
                response_mime_type="application/json",  # pede a resposta em JSON
                temperature=0.4,  # mais baixo = respostas mais consistentes
            ),
        )
        dados = json.loads(resposta.text)
    except Exception as erro:
        raise ErroIA(f"Não consegui gerar a preparação: {erro}") from erro

    # Garante o formato certo mesmo se a IA variar um pouco
    return {
        "resumo_empresa": str(dados.get("resumo_empresa", "")),
        "o_que_a_vaga_pede": [str(x) for x in dados.get("o_que_a_vaga_pede", [])][:5],
        "perguntas_provaveis": [str(x) for x in dados.get("perguntas_provaveis", [])][:5],
        "o_que_destacar": [str(x) for x in dados.get("o_que_destacar", [])][:4],
    }