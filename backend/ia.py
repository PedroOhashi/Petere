import json
import os
import time

from google.genai import errors
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()  # lê o arquivo .env

MODELO = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")


class ErroIA(Exception):
    """Erro ao falar com a IA (chave faltando, cota estourada, resposta estranha...)."""


def montar_prompt(c) -> str:
    return f"""Você é o Petere, um assistente que ajuda estudantes brasileiros a se prepararem
para entrevistas de emprego e estágio. Analise APENAS os textos abaixo, fornecidos pelo candidato.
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

# Tradução dos erros do Google para mensagens que o usuário entende
MENSAGENS = {
    400: "A IA recusou o pedido. Confira o nome do modelo no arquivo .env (GEMINI_MODEL).",
    401: "A chave da IA é inválida. Confira a GEMINI_API_KEY no arquivo .env.",
    403: "A chave da IA não tem permissão para usar este modelo.",
    404: "O modelo configurado não existe mais. Troque o GEMINI_MODEL no arquivo .env.",
    429: "A cota gratuita da IA acabou por agora. Espere alguns minutos e tente de novo.",
    503: "A IA do Google está sobrecarregada agora. Tente de novo em alguns segundos.",
}


def gerar_preparacao(c) -> dict:
    chave = os.getenv("GEMINI_API_KEY")
    if not chave:
        raise ErroIA("A chave GEMINI_API_KEY não está configurada no arquivo backend/.env")

    cliente = genai.Client(api_key=chave)

    for tentativa in range(3):  # até 3 tentativas
        try:
            resposta = cliente.models.generate_content(
                model=MODELO,
                contents=montar_prompt(c),
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.4,
                ),
            )
            dados = json.loads(resposta.text)
            break  # deu certo, sai do loop

        except errors.APIError as erro:
            print(f"Erro da IA (tentativa {tentativa + 1}): {erro}")  # detalhe técnico fica no terminal
            # Sobrecarga é temporária: espera e tenta de novo (2s, depois 4s)
            if erro.code in (500, 503) and tentativa < 2:
                time.sleep(2 * (tentativa + 1))
                continue
            raise ErroIA(MENSAGENS.get(erro.code, f"A IA respondeu com um erro ({erro.code}). Tente de novo.")) from erro

        except json.JSONDecodeError as erro:
            raise ErroIA("A IA respondeu num formato inesperado. Tente gerar de novo.") from erro

        except Exception as erro:
            print(f"Erro inesperado ao falar com a IA: {erro}")
            raise ErroIA("Não consegui falar com a IA. Verifique sua conexão com a internet.") from erro

    # Garante o formato certo mesmo se a IA variar um pouco
    return {
        "resumo_empresa": str(dados.get("resumo_empresa", "")),
        "o_que_a_vaga_pede": [str(x) for x in dados.get("o_que_a_vaga_pede", [])][:5],
        "perguntas_provaveis": [str(x) for x in dados.get("perguntas_provaveis", [])][:5],
        "o_que_destacar": [str(x) for x in dados.get("o_que_destacar", [])][:4],
    }