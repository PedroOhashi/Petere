import json
import os
import time

from dotenv import load_dotenv
from google import genai
from google.genai import errors, types

load_dotenv()  # lê o arquivo .env

MODELO = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")


class ErroIA(Exception):
    """Erro ao falar com a IA (chave faltando, cota estourada, resposta estranha...)."""


# Tradução dos erros do Google para mensagens que o usuário entende
MENSAGENS = {
    400: "A IA recusou o pedido. Confira o nome do modelo no arquivo .env (GEMINI_MODEL).",
    401: "A chave da IA é inválida. Confira a GEMINI_API_KEY no arquivo .env.",
    403: "A chave da IA não tem permissão para usar este modelo.",
    404: "O modelo configurado não existe mais. Troque o GEMINI_MODEL no arquivo .env.",
    429: "A cota gratuita da IA acabou por agora. Espere alguns minutos e tente de novo.",
    503: "A IA do Google está sobrecarregada agora. Tente de novo em alguns segundos.",
}


def chamar_ia(prompt: str) -> dict:
    """Manda o prompt para o Gemini e devolve a resposta já convertida de JSON.
    Usada pela preparação e pelas recomendações."""
    chave = os.getenv("GEMINI_API_KEY")
    if not chave:
        raise ErroIA("A chave GEMINI_API_KEY não está configurada no arquivo backend/.env")

    cliente = genai.Client(api_key=chave)

    for tentativa in range(3):  # até 3 tentativas
        try:
            resposta = cliente.models.generate_content(
                model=MODELO,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.4,
                ),
            )
            return json.loads(resposta.text)

        except errors.APIError as erro:
            print(f"Erro da IA (tentativa {tentativa + 1}): {erro}")
            if erro.code in (500, 503) and tentativa < 2:
                time.sleep(2 * (tentativa + 1))  # espera 2s, depois 4s
                continue
            raise ErroIA(MENSAGENS.get(erro.code, f"A IA respondeu com um erro ({erro.code}). Tente de novo.")) from erro

        except json.JSONDecodeError as erro:
            raise ErroIA("A IA respondeu num formato inesperado. Tente de novo.") from erro

        except Exception as erro:
            print(f"Erro inesperado ao falar com a IA: {erro}")
            raise ErroIA("Não consegui falar com a IA. Verifique sua conexão com a internet.") from erro

    raise ErroIA("Não consegui uma resposta da IA. Tente de novo.")


# ---------------- PREPARAÇÃO PARA ENTREVISTA ----------------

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


def gerar_preparacao(c) -> dict:
    dados = chamar_ia(montar_prompt(c))
    return {
        "resumo_empresa": str(dados.get("resumo_empresa", "")),
        "o_que_a_vaga_pede": [str(x) for x in dados.get("o_que_a_vaga_pede", [])][:5],
        "perguntas_provaveis": [str(x) for x in dados.get("perguntas_provaveis", [])][:5],
        "o_que_destacar": [str(x) for x in dados.get("o_que_destacar", [])][:4],
    }


# ---------------- RECOMENDAÇÕES DE VAGAS ----------------

def montar_prompt_recomendacoes(p) -> str:
    return f"""Você é o Petere, um assistente de carreira para pessoas no Brasil.
Com base no perfil abaixo, sugira de 4 a 6 cargos que essa pessoa deveria procurar nos sites de vagas.

Regras:
- Sugira TÍTULOS DE CARGO como aparecem em anúncios no Brasil (ex.: "Estágio em Desenvolvimento Back-end").
- Respeite o nível da pessoa: para "Estágio", sugira estágios; para "Júnior", vagas júnior; e assim por diante.
- NÃO invente empresas nem vagas específicas. Sugira apenas o que procurar.
- Inclua pelo menos uma sugestão próxima do cargo desejado e outras em áreas vizinhas que combinem com as habilidades.

Responda SOMENTE com um JSON neste formato:
{{
  "resumo": "1 a 2 frases sobre o perfil e a direção sugerida",
  "sugestoes": [
    {{
      "cargo": "título do cargo para buscar",
      "motivo": "1 frase explicando por que combina com o perfil",
      "palavras_chave": ["2 a 4 termos que costumam aparecer nessas vagas"]
    }}
  ]
}}

Escreva em português do Brasil, com linguagem simples e direta.

PERFIL
Área: {p.area}
Cargo desejado: {p.cargo_desejado}
Nível: {p.nivel}
Cidade: {p.cidade or "(não informada)"}
Modalidade: {p.modalidade}
Habilidades: {p.habilidades or "(não informadas)"}
Sobre a pessoa: {p.sobre or "(não informado)"}
"""


def gerar_recomendacoes(p) -> dict:
    dados = chamar_ia(montar_prompt_recomendacoes(p))
    sugestoes = []
    for s in dados.get("sugestoes", [])[:6]:
        cargo = str(s.get("cargo", "")).strip()
        if not cargo:
            continue  # ignora sugestão sem cargo
        sugestoes.append({
            "cargo": cargo,
            "motivo": str(s.get("motivo", "")),
            "palavras_chave": [str(x) for x in s.get("palavras_chave", [])][:4],
        })
    return {"resumo": str(dados.get("resumo", "")), "sugestoes": sugestoes}

# ---------------- FOLLOW-UP (mensagem para alguém da empresa) ----------------

def montar_prompt_followup(c, contato, p, formato: str) -> str:
    primeiro_nome = contato.nome.split()[0]
    if formato == "linkedin":
        tamanho = "No máximo 280 caracteres, porque vai no convite de conexão do LinkedIn. Sem assinatura."
    else:
        tamanho = "Um e-mail curto: saudação, 2 parágrafos pequenos, uma pergunta no final e assinatura com o nome do candidato."

    if contato.indicado:
        pedido = "A pessoa trabalha com recrutamento: pergunte o que ela acha do perfil do candidato para a vaga ou em que etapa está o processo."
    else:
        pedido = "A pessoa é do RH, mas talvez não conduza esta vaga: peça, com educação, que indique quem está conduzindo o processo."

    return f"""Você é o Petere, um assistente que ajuda estudantes brasileiros na busca por emprego.
Escreva uma mensagem de follow-up que o candidato vai mandar para {contato.nome} ({contato.cargo}) da empresa {c.empresa}.
O candidato se candidatou à vaga "{c.vaga}" no dia {c.data_candidatura.strftime('%d/%m/%Y')} e ainda não teve resposta.

Regras:
- Comece com "Oi, {primeiro_nome}!" e escreva em primeira pessoa, como se fosse o candidato.
- Use SOMENTE as informações do perfil abaixo. Não invente experiências, empresas, notas ou projetos.
- Tom educado, confiante e direto. Nada de bajulação nem de cobrança.
- {pedido}
- {tamanho}

Responda SOMENTE com um JSON neste formato:
{{
  "assunto": "assunto curto para e-mail (sempre preencha, mesmo no LinkedIn)",
  "mensagem": "o texto completo da mensagem"
}}

PERFIL DO CANDIDATO
Nome: {p.nome or "(não informado: não assine com nome)"}
Área: {p.area}
Cargo desejado: {p.cargo_desejado}
Nível: {p.nivel}
Habilidades: {p.habilidades or "(não informadas)"}
Sobre: {p.sobre or "(não informado)"}
"""


def gerar_followup(c, contato, p, formato: str) -> dict:
    dados = chamar_ia(montar_prompt_followup(c, contato, p, formato))
    mensagem = str(dados.get("mensagem", "")).strip()
    if not mensagem:
        raise ErroIA("A IA não conseguiu escrever a mensagem. Tente de novo.")
    return {
        "assunto": str(dados.get("assunto", "")).strip() or f"Candidatura – {c.vaga}",
        "mensagem": mensagem,
    }

# ---------------- COLAR VAGA (a IA lê a página e preenche o formulário) ----------------

def montar_prompt_ler_vaga(texto: str) -> str:
    return f"""Você é o Petere, um assistente que ajuda estudantes brasileiros a organizar candidaturas.
O usuário copiou a página inteira de uma vaga (LinkedIn, Gupy, Indeed ou outro site) e colou abaixo.
A página pode ter menus, botões, rodapé e outras vagas misturados. Encontre APENAS a vaga principal.

Regras:
- Use SOMENTE o que está no texto. Não invente nada.
- Se não encontrar um campo, devolva null nele.
- "descricao_vaga": copie o texto da vaga (atividades, requisitos, benefícios), sem menus nem botões.
- "sobre_empresa": copie o trecho que fala da empresa, se existir.
- "link": só se aparecer um link da vaga escrito no texto.
- Se o texto não tiver nenhuma vaga de emprego ou estágio, devolva tudo null.

Responda SOMENTE com um JSON neste formato:
{{
  "empresa": "nome da empresa ou null",
  "vaga": "título da vaga ou null",
  "link": "link da vaga ou null",
  "descricao_vaga": "texto da vaga ou null",
  "sobre_empresa": "texto sobre a empresa ou null"
}}

TEXTO COLADO:
{texto}
"""


def ler_vaga(texto: str) -> dict:
    dados = chamar_ia(montar_prompt_ler_vaga(texto))

    def limpar(campo: str, tamanho: int) -> str | None:
        valor = dados.get(campo)
        if not valor or str(valor).strip().lower() in ("null", "none"):
            return None
        return str(valor).strip()[:tamanho]  # corta no tamanho que o banco aceita

    return {
        "empresa": limpar("empresa", 100),
        "vaga": limpar("vaga", 100),
        "link": limpar("link", 500),
        "descricao_vaga": limpar("descricao_vaga", 10000),
        "sobre_empresa": limpar("sobre_empresa", 5000),
    }