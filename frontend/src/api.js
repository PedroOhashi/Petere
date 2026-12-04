const API_URL = "http://127.0.0.1:8000";

async function pedir(caminho, opcoes = {}) {
  const resposta = await fetch(`${API_URL}${caminho}`, {
    headers: { "Content-Type": "application/json" },
    ...opcoes,
  });

  // 204 = deu certo, mas não tem conteúdo (usado no DELETE)
  if (resposta.status === 204) return null;

  const dados = await resposta.json();
  if (!resposta.ok) {
    const erro = new Error("Erro na API");
    erro.status = resposta.status; // ex.: 404 ou 422
    erro.dados = dados;
    throw erro;
  }
  return dados;
}

export const listarCandidaturas = () => pedir("/candidaturas");

export const criarCandidatura = (dados) =>
  pedir("/candidaturas", { method: "POST", body: JSON.stringify(dados) });

export const editarCandidatura = (id, dados) =>
  pedir(`/candidaturas/${id}`, { method: "PATCH", body: JSON.stringify(dados) });

export const apagarCandidatura = (id) =>
  pedir(`/candidaturas/${id}`, { method: "DELETE" });