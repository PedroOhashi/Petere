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

export const listarEtapas = (candidaturaId) =>
  pedir(`/candidaturas/${candidaturaId}/etapas`);

export const criarEtapa = (candidaturaId, dados) =>
  pedir(`/candidaturas/${candidaturaId}/etapas`, { method: "POST", body: JSON.stringify(dados) });

export const editarEtapa = (etapaId, dados) =>
  pedir(`/etapas/${etapaId}`, { method: "PATCH", body: JSON.stringify(dados) });

export const apagarEtapa = (etapaId) =>
  pedir(`/etapas/${etapaId}`, { method: "DELETE" });

export const verPreparacao = (candidaturaId) =>
  pedir(`/candidaturas/${candidaturaId}/preparacao`);

export const gerarPreparacao = (candidaturaId) =>
  pedir(`/candidaturas/${candidaturaId}/preparacao`, { method: "POST" });

export const verConfiguracao = () => pedir("/configuracao");

export const salvarConfiguracao = (dados) =>
  pedir("/configuracao", { method: "PUT", body: JSON.stringify(dados) });

export const verPerfil = () => pedir("/perfil");

export const salvarPerfil = (dados) =>
  pedir("/perfil", { method: "PUT", body: JSON.stringify(dados) });

export const verRecomendacoes = () => pedir("/recomendacoes");

export const gerarRecomendacoes = () => pedir("/recomendacoes", { method: "POST" });

// ---------- Contatos e follow-up ----------
export const listarContatos = (candidaturaId) =>
  pedir(`/candidaturas/${candidaturaId}/contatos`);

export const buscarContatos = (candidaturaId, dominio) =>
  pedir(`/candidaturas/${candidaturaId}/contatos`, { method: "POST", body: JSON.stringify({ dominio: dominio || null }) });

export const escreverFollowup = (candidaturaId, contatoId, formato) =>
  pedir(`/candidaturas/${candidaturaId}/followup`, { method: "POST", body: JSON.stringify({ contato_id: contatoId, formato }) });

export const marcarFollowupEnviado = (candidaturaId, contatoId) =>
  pedir(`/candidaturas/${candidaturaId}/followup/enviado`, { method: "POST", body: JSON.stringify({ contato_id: contatoId }) });

// ---------- Colar vaga ----------
export const lerVaga = (texto, link) =>
  pedir("/ler-vaga", { method: "POST", body: JSON.stringify({ texto, link: link || null }) });