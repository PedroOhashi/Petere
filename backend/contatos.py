import os

import httpx
from dotenv import load_dotenv

load_dotenv()  # lê o arquivo .env

URL_HUNTER = "https://api.hunter.io/v2/domain-search"

# Palavras que indicam que a pessoa trabalha com recrutamento (em português e inglês)
PALAVRAS_RECRUTAMENTO = ["recrut", "recruit", "talent", "seleção", "selecao", "aquisição", "acquisition"]


class ErroContatos(Exception):
    """Erro ao buscar contatos (chave faltando, créditos acabaram, empresa não encontrada...)."""


# Tradução dos erros do Hunter para mensagens que o usuário entende
MENSAGENS = {
    400: "O Hunter não entendeu o pedido. Confira o site da empresa (ex.: empresa.com.br).",
    401: "A chave do Hunter é inválida. Confira a HUNTER_API_KEY no arquivo .env.",
    403: "Os créditos grátis do Hunter acabaram por este mês.",
    429: "Muitas buscas seguidas no Hunter. Espere um pouco e tente de novo.",
}


def trabalha_com_recrutamento(cargo: str) -> bool:
    cargo = cargo.lower()
    return any(palavra in cargo for palavra in PALAVRAS_RECRUTAMENTO)


def montar_linkedin(valor: str | None) -> str | None:
    """O Hunter às vezes manda o link completo e às vezes só o 'usuário' do LinkedIn."""
    if not valor:
        return None
    if valor.startswith("http"):
        return valor
    return f"https://www.linkedin.com/in/{valor}"


def buscar_contatos(empresa: str, dominio: str | None) -> list[dict]:
    """Pergunta ao Hunter quem trabalha no RH da empresa.
    Devolve uma lista de pessoas, com quem trabalha com recrutamento primeiro."""
    chave = os.getenv("HUNTER_API_KEY")
    if not chave:
        raise ErroContatos("A chave HUNTER_API_KEY não está configurada no arquivo backend/.env")

    parametros = {
        "department": "hr",   # só pessoas de RH
        "type": "personal",   # só e-mails de pessoas (nada de contato@empresa)
        "limit": 10,          # o plano grátis devolve no máximo 10 por busca
        "api_key": chave,
    }
    # Com o site, a busca é mais certeira. Sem ele, o Hunter tenta pelo nome da empresa.
    if dominio:
        parametros["domain"] = dominio
    else:
        parametros["company"] = empresa

    try:
        resposta = httpx.get(URL_HUNTER, params=parametros, timeout=20)
    except httpx.HTTPError as erro:
        print(f"Erro ao falar com o Hunter: {erro}")
        raise ErroContatos("Não consegui falar com o Hunter. Verifique sua conexão com a internet.") from erro

    if resposta.status_code != 200:
        print(f"Hunter respondeu {resposta.status_code}: {resposta.text}")
        raise ErroContatos(
            MENSAGENS.get(resposta.status_code, f"O Hunter respondeu com um erro ({resposta.status_code}). Tente de novo.")
        )

    emails = resposta.json().get("data", {}).get("emails", [])

    pessoas = []
    for item in emails:
        nome = f"{item.get('first_name') or ''} {item.get('last_name') or ''}".strip()
        if not nome or not item.get("value"):
            continue  # sem nome ou sem e-mail não ajuda o usuário
        cargo = item.get("position") or "RH"
        pessoas.append({
            "nome": nome,
            "cargo": cargo,
            "email": item["value"],
            "linkedin": montar_linkedin(item.get("linkedin")),
            "confianca": int(item.get("confidence") or 0),
            "indicado": trabalha_com_recrutamento(cargo),
        })

    # Quem recruta vem primeiro; depois, quem tem o e-mail mais confiável
    pessoas.sort(key=lambda p: (not p["indicado"], -p["confianca"]))
    return pessoas