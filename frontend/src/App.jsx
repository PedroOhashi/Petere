import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Petere from "./Petere";
import { PetereContexto, TEMAS, aplicarTema } from "./tema";
import {
  apagarCandidatura,
  apagarEtapa,
  criarCandidatura,
  criarEtapa,
  editarCandidatura,
  editarEtapa,
  gerarPreparacao,
  gerarRecomendacoes,
  listarCandidaturas,
  listarEtapas,
  verPerfil,
  buscarContatos,
  escreverFollowup,
  listarContatos,
  marcarFollowupEnviado,
  verPreparacao,
  verRecomendacoes,
  salvarConfiguracao,
  salvarPerfil,
  lerVaga,
  verConfiguracao
} from "./api";

const STATUS = ["Inscrito", "Em processo", "Aprovado", "Reprovado", "Sem resposta"];
const FILTROS = ["Todas", "Inscrito", "Em processo", "No vácuo", "Aprovado", "Reprovado"];
const DICAS = [
  "Mandou currículo há mais de 15 dias e nada? Um follow-up educado costuma destravar a conversa.",
  "Antes de cada entrevista, releia a vaga e anote 3 exemplos seus que combinam com ela.",
  "Candidaturas reprovadas também ensinam: anote em que etapa parou para ver o padrão.",
];

// ---------- Funções de apoio ----------
function diasDesde(data) {
  const [ano, mes, dia] = data.split("-").map(Number);
  const inicio = new Date(ano, mes - 1, dia);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((hoje - inicio) / 86400000));
}

function noVacuo(c) {
  // Mandou follow-up nos últimos 7 dias: dá um tempo para a empresa responder
  if (c.ultimo_followup && diasDesde(c.ultimo_followup) <= 7) return false;
  // Você mesmo marcou que a empresa não respondeu
  if (c.status === "Sem resposta") return true;
  // Ou o Petere percebeu: inscrito há mais de 15 dias sem novidade
  return c.status === "Inscrito" && diasDesde(c.data_candidatura) > 15;
}

function textoDias(data) {
  const d = diasDesde(data);
  if (d === 0) return "enviada hoje";
  return `enviada há ${d} ${d === 1 ? "dia" : "dias"}`;
}

function classeStatus(status) {
  return "status status-" + status.toLowerCase().replace(" ", "-");
}

function passaNoFiltro(c, filtro) {
  if (filtro === "Todas") return true;
  if (filtro === "No vácuo") return noVacuo(c);
  return c.status === filtro;
}

// ---------- App principal ----------
export default function App() {
  const [tela, setTela] = useState("inicio");
  const [candidaturas, setCandidaturas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erroApi, setErroApi] = useState("");
  const [filtro, setFiltro] = useState("Todas");
  const [busca, setBusca] = useState("");
  const [aviso, setAviso] = useState("");
  const [dica, setDica] = useState(0);
  const [selecionadaId, setSelecionadaId] = useState(null);
  const [rascunho, setRascunho] = useState(null); // candidatura pré-preenchida vinda das recomendações

  function cadastrarDaRecomendacao(cargo) {
    setRascunho({ vaga: cargo });
    setTela("nova");
  }

  const [config, setConfig] = useState({ cor: "musgo" });

  // Busca o tema salvo na API
  useEffect(() => {
    verConfiguracao().then(setConfig).catch(() => {}); // se falhar, fica o padrão
  }, []);

  // Sempre que a cor salva muda, pinta o site inteiro
  useEffect(() => {
    aplicarTema(config.cor);
  }, [config.cor]);

  // Cores do mascote para o tema atual
  const tema = (TEMAS[config.cor] || TEMAS.musgo).mascote;

  async function salvarConfig(dados) {
    const nova = await salvarConfiguracao(dados); // PUT
    setConfig(nova);
    mostrarAviso("Tema do Petere atualizado!");
  }

  useEffect(() => {
    listarCandidaturas()
      .then((dados) => setCandidaturas(dados))
      .catch(() => setErroApi("Não consegui falar com a API. Ela está rodando?"))
      .finally(() => setCarregando(false));
  }, []);

  function mostrarAviso(texto) {
    setAviso(texto);
    setTimeout(() => setAviso(""), 2600);
  }

  async function salvar(dados) {
    const nova = await criarCandidatura(dados); // POST → 201
    setCandidaturas((lista) => [nova, ...lista]);
    setRascunho(null);
    setFiltro("Todas");
    setTela("lista");
    mostrarAviso("Candidatura salva!");
  }

  async function mudarStatus(c, novoStatus) {
  try {
    const atualizada = await editarCandidatura(c.id, { status: novoStatus }); // PATCH
    setCandidaturas((lista) => lista.map((x) => (x.id === c.id ? atualizada : x)));
    if (novoStatus === "Aprovado") mostrarAviso("Aprovado! O Petere tá orgulhoso.");
  } catch {
    mostrarAviso("Não consegui mudar o status.");
  }
}

function trocarStatus(c) {
  const proximo = STATUS[(STATUS.indexOf(c.status) + 1) % STATUS.length];
  mudarStatus(c, proximo);
}

function abrir(c) {
  setSelecionadaId(c.id);
  setTela("detalhe");
}

async function atualizarCandidatura(c, dados) {
  const atualizada = await editarCandidatura(c.id, dados); // PATCH
  setCandidaturas((lista) => lista.map((x) => (x.id === c.id ? atualizada : x)));
  return atualizada;
}

  async function apagar(c) {
    try {
      await apagarCandidatura(c.id); // DELETE → 204
      setCandidaturas((lista) => lista.filter((x) => x.id !== c.id));
      mostrarAviso("Candidatura apagada");
    } catch {
      mostrarAviso("Não consegui apagar.");
    }
  }

  const total = candidaturas.length;
  const vacuo = candidaturas.filter(noVacuo).length;
  const emProcesso = candidaturas.filter((c) => c.status === "Em processo").length;
  const aprovadas = candidaturas.filter((c) => c.status === "Aprovado").length;
  const selecionada = candidaturas.find((c) => c.id === selecionadaId);

  const termo = busca.trim().toLowerCase();
  const visiveis = candidaturas
    .filter((c) => passaNoFiltro(c, filtro))
    .filter((c) => !termo || `${c.empresa} ${c.vaga}`.toLowerCase().includes(termo));

  return (
    <PetereContexto.Provider value={tema}>
    <div className="container">
      {/* ---------- Menu ---------- */}
      <nav className="nav" aria-label="Principal">
        <button className="logo" onClick={() => setTela("inicio")}>
          <Petere tamanho={36} />
          <span>petere</span>
        </button>
        <div className="nav-links">
          <button className={tela === "inicio" ? "ativo" : ""} onClick={() => setTela("inicio")}>Início</button>
          <button className={tela === "lista" ? "ativo" : ""} onClick={() => setTela("lista")}>Candidaturas</button>
          <button className={tela === "recomendacoes" ? "ativo" : ""} onClick={() => setTela("recomendacoes")}>Recomendações</button>
          <button className={tela === "meu-petere" ? "ativo" : ""} onClick={() => setTela("meu-petere")}>Meu Petere</button>
          <button className="btn-escuro" onClick={() => { setRascunho(null); setTela("nova"); }}>+ Nova</button>
        </div>
      </nav>

      {erroApi && <div className="alerta">{erroApi}</div>}

      {/* ---------- Tela: Início ---------- */}
      {tela === "inicio" && (
        <main className="entrar">
          <section className="hero">
            <div className="hero-texto">
              <span className="selo">petere · do latim, “candidatar-se”</span>
              <h1>
                Sua busca por emprego, firme como <span className="marca">pedra.</span>
              </h1>
              <p>
                Organize todas as candidaturas, saiba quem te deixou no vácuo e chegue em cada
                entrevista preparado. O Petere segura as pontas com você.
              </p>
              <div className="linha">
                <button className="btn-escuro grande" onClick={() => setTela("lista")}>Ver minhas candidaturas →</button>
                <button className="btn-borda grande" onClick={() => setTela("nova")}>Adicionar a primeira</button>
              </div>
            </div>
            <div className="hero-mascote pontilhado">
              <div className="balao">
                <small>DICA DO PETERE</small>
                <p>{DICAS[dica % DICAS.length]}</p>
                <button className="btn-claro" onClick={() => setDica(dica + 1)}>Outra dica</button>
              </div>
              <Petere tamanho={240} humor={["normal", "feliz", "pensando"][dica % 3]} />
            </div>
          </section>

          <section className="bento">
            <button className="bento-card" onClick={() => setTela("lista")}>
              <span className="num">01</span>
              <strong>Organize</strong>
              <span>Todas as vagas num lugar só: empresa, etapa e há quantos dias você aplicou.</span>
              <b>{total} candidaturas →</b>
            </button>
            <button className="bento-card escuro" onClick={() => { setFiltro("No vácuo"); setTela("lista"); }}>
              <span className="num">02</span>
              <strong>Saia do vácuo</strong>
              <span>O Petere avisa quando uma empresa passa de 15 dias sem responder.</span>
              <b>{vacuo} no vácuo agora →</b>
            </button>
            <div className="bento-card destaque">
              <span className="num">03</span>
              <strong>Prepare com IA</strong>
              <span>Cole a vaga e o texto da empresa. O Petere monta perguntas e o que destacar.</span>
              <b>Abra uma candidatura e clique em “Preparar” →</b>
            </div>
          </section>
        </main>
      )}

      {/* ---------- Tela: Lista ---------- */}
      {tela === "lista" && (
        <main className="entrar">
          <div className="topo">
            <h1>Suas candidaturas</h1>
            <button className="btn-destaque" onClick={() => setTela("nova")}>+ Nova candidatura</button>
          </div>

          <div className="painel-petere">
            <Petere tamanho={84} humor={vacuo > 0 ? "preocupado" : "feliz"} />
            <div className="painel-texto">
              <strong>
                {vacuo > 0
                  ? `${vacuo} ${vacuo === 1 ? "empresa te deixou" : "empresas te deixaram"} no vácuo`
                  : "Tudo em dia por aqui!"}
              </strong>
              <span>
                {vacuo > 0
                  ? "Bora mandar um follow-up? Clique no status para atualizar."
                  : "Nenhuma candidatura parada há mais de 15 dias."}
              </span>
            </div>
            <div className="numeros">
              <div><small>Total</small><b>{total}</b></div>
              <div><small>Em processo</small><b>{emProcesso}</b></div>
              <div className="barro"><small>No vácuo</small><b>{vacuo}</b></div>
              <div className="musgo"><small>Aprovadas</small><b>{aprovadas}</b></div>
            </div>
          </div>

          <div className="ferramentas">
            <div className="filtros" role="group" aria-label="Filtrar por status">
              {FILTROS.map((f) => (
                <button key={f} className={filtro === f ? "chip ativo" : "chip"} onClick={() => setFiltro(f)}>
                  {f}
                </button>
              ))}
            </div>
            <input
              className="busca"
              type="search"
              placeholder="Buscar empresa ou vaga"
              aria-label="Buscar empresa ou vaga"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>

          {carregando && <p>Carregando…</p>}

          {!carregando && visiveis.length === 0 && (
            <div className="vazio">
              <Petere tamanho={110} humor="pensando" />
              <strong>Nada por aqui</strong>
              <span>Nenhuma candidatura com esse filtro. Que tal adicionar uma nova?</span>
            </div>
          )}

          <div className="grade">
            {visiveis.map((c) => (
              <Cartao key={c.id} c={c} onStatus={() => trocarStatus(c)} onApagar={() => apagar(c)} onAbrir={() => abrir(c)} />
            ))}
          </div>
        </main>
      )}
      {/* ---------- Tela: Detalhe ---------- */}
      {tela === "detalhe" && selecionada && (
        <Detalhe
          c={selecionada}
          onVoltar={() => setTela("lista")}
          onMudarStatus={(novo) => mudarStatus(selecionada, novo)}
          onSalvarTextos={(dados) => atualizarCandidatura(selecionada, dados)}
          onPreparar={() => setTela("prep")}
          onAviso={mostrarAviso}
          onAtualizada={(atualizada) => setCandidaturas((lista) => lista.map((x) => (x.id === atualizada.id ? atualizada : x)))}
        />
      )}
      {/* ---------- Tela: Preparação com IA ---------- */}
      {tela === "prep" && selecionada && (
        <Preparacao c={selecionada} onVoltar={() => setTela("detalhe")} />
      )}

      {/* ---------- Tela: Meu Petere ---------- */}
      {tela === "meu-petere" && (
        <MeuPetere key={config.cor} config={config} onSalvar={salvarConfig} />
      )}

      {/* ---------- Tela: Recomendações ---------- */}
      {tela === "recomendacoes" && (
        <Recomendacoes onCadastrar={cadastrarDaRecomendacao} onAviso={mostrarAviso} />
      )}
      
      {/* ---------- Tela: Nova ---------- */}
      {tela === "nova" && (
        <NovaCandidatura
          key={rascunho ? rascunho.vaga : "nova"}
          inicial={rascunho}
          onSalvar={salvar}
          onCancelar={() => { setRascunho(null); setTela("lista"); }}
        />
      )}

      {/* ---------- Aviso flutuante ---------- */}
      {aviso && (
        <div className="aviso" role="status">
          <Petere tamanho={40} humor="uau" fundoEscuro />
          {aviso}
        </div>
      )}
    </div>
    </PetereContexto.Provider>
  );
}

// ---------- Cartão de uma candidatura ----------
function Cartao({ c, onStatus, onApagar, onAbrir }) {
  return (
    <article className="cartao">
      <div className="cartao-topo">
        <div className="avatar">{c.empresa.charAt(0).toUpperCase()}</div>
        <div>
          <strong>{c.empresa}</strong>
          <span>{c.vaga}</span>
        </div>
      </div>
      <div className="cartao-meta">
        <span>{textoDias(c.data_candidatura)}</span>
        {noVacuo(c) && <span className="tag-vacuo">no vácuo</span>}
      </div>
      <button className={classeStatus(c.status)} onClick={onStatus} title="Clique para mudar o status">
        ● {c.status}
      </button>
      <div className="cartao-acoes">
        <button className="btn-abrir" onClick={onAbrir}>Abrir processo</button>
        <BotaoSegurar onConfirmar={onApagar} nome={c.empresa} />
      </div>
    </article>
  );
}

// ---------- Botão "segure para apagar" ----------
function BotaoSegurar({ onConfirmar, nome }) {
  const [progresso, setProgresso] = useState(0);
  const timer = useRef(null);
  const valor = useRef(0);

  function comecar() {
    clearInterval(timer.current);
    valor.current = 0;
    timer.current = setInterval(() => {
      valor.current += 7;
      if (valor.current >= 100) {
        clearInterval(timer.current);
        setProgresso(0);
        onConfirmar();
      } else {
        setProgresso(valor.current);
      }
    }, 60);
  }

  function parar() {
    clearInterval(timer.current);
    setProgresso(0);
  }

  useEffect(() => () => clearInterval(timer.current), []);

  return (
    <button
      className="segurar"
      aria-label={`Segure para apagar ${nome}`}
      onPointerDown={comecar}
      onPointerUp={parar}
      onPointerLeave={parar}
      onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && comecar()}
      onKeyUp={parar}
    >
      <span className="segurar-barra" style={{ width: `${progresso}%` }} />
      <span className="segurar-texto">{progresso > 0 ? "Segurando…" : "Segure para apagar"}</span>
    </button>
  );
}

// ---------- Formulário de nova candidatura ----------
const FORM_VAZIO = { empresa: "", vaga: "", link: "", status: "Inscrito", descricao_vaga: "", sobre_empresa: "" };
const PASSOS_LEITURA = ["Separando a vaga do resto da página…", "Encontrando empresa e cargo…", "Organizando a descrição…"];

function NovaCandidatura({ onSalvar, onCancelar, inicial }) {
  const [form, setForm] = useState({ ...FORM_VAZIO, ...inicial });
  const [erros, setErros] = useState({});
  // Vindo das recomendações (já com o cargo), abre direto no formulário
  const [modo, setModo] = useState(inicial ? "manual" : "colar");
  const [textoColado, setTextoColado] = useState("");
  const [linkColado, setLinkColado] = useState("");
  const [lendo, setLendo] = useState(false);
  const [passo, setPasso] = useState(0);
  const [erroColar, setErroColar] = useState("");
  const [doPetere, setDoPetere] = useState([]); // campos que a IA preencheu

  // Enquanto o Petere lê, troca a frase a cada 1,5 segundo
  useEffect(() => {
    if (!lendo) return;
    setPasso(0);
    const t = setInterval(() => setPasso((p) => Math.min(p + 1, PASSOS_LEITURA.length - 1)), 1500);
    return () => clearInterval(t);
  }, [lendo]);

  function mudar(campo) {
    return (e) => {
      setForm({ ...form, [campo]: e.target.value });
      setErros({ ...erros, [campo]: "" });
    };
  }

  async function lerColado() {
    if (textoColado.trim().length < 30) {
      setErroColar("Cole a página da vaga inteira. O texto está curto demais.");
      return;
    }
    setLendo(true);
    setErroColar("");
    try {
      const campos = await lerVaga(textoColado, linkColado.trim()); // POST /ler-vaga
      // Só entram os campos que o Petere achou; o resto fica como estava
      const achados = Object.keys(campos).filter((k) => campos[k]);
      const novo = { ...form };
      achados.forEach((k) => { novo[k] = campos[k]; });
      setForm(novo);
      setDoPetere(achados);
      setErros({});
      setModo("manual"); // mostra o formulário preenchido para conferir
    } catch (er) {
      setErroColar(er.dados?.detail && typeof er.dados.detail === "string"
        ? er.dados.detail
        : "Não consegui ler a vaga. Tente de novo ou preencha à mão.");
    } finally {
      setLendo(false);
    }
  }

  async function enviar(e) {
    e.preventDefault();

    // Validação rápida na tela (a API valida de novo com o Pydantic)
    const novos = {};
    if (!form.empresa.trim()) novos.empresa = "Campo obrigatório";
    if (!form.vaga.trim()) novos.vaga = "Campo obrigatório";
    if (Object.keys(novos).length > 0) {
      setErros(novos);
      return;
    }

    const dados = {
      ...form,
      link: form.link || null,
      descricao_vaga: form.descricao_vaga || null,
      sobre_empresa: form.sobre_empresa || null,
    };

    try {
      await onSalvar(dados);
    } catch (erro) {
      if (erro.status === 422) {
        // A API recusou algum campo: mostramos onde
        const doServidor = {};
        erro.dados.detail.forEach((d) => {
          doServidor[d.loc[d.loc.length - 1]] = "Valor inválido";
        });
        setErros(doServidor);
      } else {
        setErros({ geral: "Não consegui salvar. A API está rodando?" });
      }
    }
  }

  // Selinho "✨ do Petere" ao lado dos campos que a IA preencheu
  const selo = (campo) => doPetere.includes(campo) && <span className="selo-ia">✨ do Petere</span>;
  const temErro = Object.values(erros).some(Boolean);
  const humor = lendo ? "pensando" : erroColar || temErro ? "preocupado" : doPetere.length > 0 || form.empresa ? "feliz" : "normal";

  return (
    <main className="entrar form-layout">
      <form className="form" onSubmit={enviar} noValidate>
        <div className="nova-topo">
          <h1>Nova candidatura</h1>
          <div className="abas" role="group" aria-label="Como cadastrar">
            <button type="button" className={modo === "colar" ? "ativo" : ""} onClick={() => setModo("colar")}>✨ Colar vaga</button>
            <button type="button" className={modo === "manual" ? "ativo" : ""} onClick={() => setModo("manual")}>Preencher à mão</button>
          </div>
        </div>

        {/* ----- Modo "Colar vaga" ----- */}
        {modo === "colar" && (
          <>
            <label>
              Cole aqui a página da vaga
              <small>Abra a vaga no LinkedIn, Gupy ou Indeed, aperte ⌘A e ⌘C (no Windows, Ctrl+A e Ctrl+C) e cole aqui. Pode vir com menu e tudo: o Petere separa o que importa.</small>
              <textarea rows={10} value={textoColado} onChange={(e) => { setTextoColado(e.target.value); setErroColar(""); }} disabled={lendo} />
            </label>
            <label>
              Link da vaga (opcional)
              <input type="url" value={linkColado} onChange={(e) => setLinkColado(e.target.value)} placeholder="https://" disabled={lendo} />
            </label>

            {erroColar && <div className="alerta" role="alert">{erroColar}</div>}

            {lendo && (
              <div className="lendo-vaga">
                <Petere tamanho={56} humor="pensando" />
                <strong>{PASSOS_LEITURA[passo]}</strong>
              </div>
            )}

            <div className="linha fim">
              <button type="button" className="btn-borda" onClick={onCancelar}>Cancelar</button>
              <button type="button" className="btn-escuro" onClick={lerColado} disabled={lendo}>
                {lendo ? "Lendo…" : "Preencher com o Petere"}
              </button>
            </div>
          </>
        )}

        {/* ----- Formulário (preenchido à mão ou pelo Petere) ----- */}
        {modo === "manual" && (
          <>
            {doPetere.length > 0 && (
              <div className="preenchido-ia">
                <Petere tamanho={44} humor="feliz" />
                <div>
                  <strong>Pronto! Preenchi {doPetere.length} {doPetere.length === 1 ? "campo" : "campos"} com o texto que você colou.</strong>
                  <span>Confira antes de salvar. Os campos com ✨ vieram do Petere e você pode mudar qualquer um.</span>
                </div>
              </div>
            )}

            {temErro && (
              <div className="alerta" role="alert">
                {erros.geral || "Faltou preencher ou corrigir os campos marcados."}
              </div>
            )}

            <div className="campos">
              <label>
                <span>Empresa * {selo("empresa")}</span>
                <input className={erros.empresa ? "invalido" : ""} value={form.empresa} onChange={mudar("empresa")} placeholder="Ex.: Porto Digital Labs" />
                <small className="erro">{erros.empresa}</small>
              </label>
              <label>
                <span>Vaga * {selo("vaga")}</span>
                <input className={erros.vaga ? "invalido" : ""} value={form.vaga} onChange={mudar("vaga")} placeholder="Ex.: Estágio em Desenvolvimento" />
                <small className="erro">{erros.vaga}</small>
              </label>
              <label>
                <span>Link da vaga {selo("link")}</span>
                <input type="url" value={form.link} onChange={mudar("link")} placeholder="https://" />
              </label>
              <label>
                Status
                <select value={form.status} onChange={mudar("status")}>
                  {STATUS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
            </div>

            <label>
              <span>Descrição da vaga {selo("descricao_vaga")}</span>
              <small>Cole o texto do anúncio. O Petere usa isso na preparação.</small>
              <textarea rows={doPetere.includes("descricao_vaga") ? 6 : 3} value={form.descricao_vaga} onChange={mudar("descricao_vaga")} />
            </label>
            <label>
              <span>Sobre a empresa {selo("sobre_empresa")}</span>
              <small>Cole o “Sobre nós” ou a página de carreiras.</small>
              <textarea rows={3} value={form.sobre_empresa} onChange={mudar("sobre_empresa")} />
            </label>

            <div className="linha fim">
              <button type="button" className="btn-borda" onClick={onCancelar}>Cancelar</button>
              <button type="submit" className="btn-escuro">Salvar candidatura</button>
            </div>
          </>
        )}
      </form>

      <aside className="form-lado pontilhado">
        <div className="balao">
          <p>
            {modo === "colar"
              ? "Em vez de digitar campo por campo, cole a vaga inteira. Eu encontro a empresa, o cargo e a descrição para você."
              : temErro
                ? "Opa, faltou o nome da empresa ou da vaga. Sem isso eu não consigo guardar!"
                : "Quanto mais texto você colar sobre a vaga e a empresa, melhor fica a sua preparação."}
          </p>
        </div>
        <Petere tamanho={190} humor={humor} />
      </aside>
    </main>
  );
}

// ---------- Tela de detalhe: linha do processo ----------
const RESULTADOS = ["Agendada", "Concluída", "Aprovado", "Reprovado"];
const CLASSE_RESULTADO = {
  Agendada: "agendada",
  Concluída: "concluida",
  Aprovado: "aprovado",
  Reprovado: "reprovado",
};

function formatarData(data) {
  if (!data) return "sem data";
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

function Detalhe({ c, onVoltar, onMudarStatus, onSalvarTextos, onPreparar, onAviso, onAtualizada }) {
  const [etapas, setEtapas] = useState([]);
  const [nome, setNome] = useState("");
  const [data, setData] = useState("");
  const [erro, setErro] = useState("");
  const [descricao, setDescricao] = useState(c.descricao_vaga || "");
  const [sobre, setSobre] = useState(c.sobre_empresa || "");
  const [salvando, setSalvando] = useState(false);

  // Busca as etapas desta candidatura quando a tela abre
  useEffect(() => {
    listarEtapas(c.id)
      .then(setEtapas)
      .catch(() => onAviso("Não consegui carregar as etapas."));
  }, [c.id]);

  async function adicionar(e) {
    e.preventDefault();
    if (!nome.trim()) {
      setErro("Dê um nome para a etapa");
      return;
    }
    try {
      const nova = await criarEtapa(c.id, { nome: nome.trim(), data: data || null }); // POST → 201
      setEtapas([...etapas, nova]);
      setNome("");
      setData("");
      setErro("");
    } catch {
      setErro("Não consegui salvar a etapa.");
    }
  }

  async function trocarResultado(etapa) {
    const proximo = RESULTADOS[(RESULTADOS.indexOf(etapa.resultado) + 1) % RESULTADOS.length];
    try {
      const atualizada = await editarEtapa(etapa.id, { resultado: proximo }); // PATCH
      setEtapas(etapas.map((x) => (x.id === etapa.id ? atualizada : x)));
    } catch {
      onAviso("Não consegui atualizar a etapa.");
    }
  }

  async function remover(etapa) {
    try {
      await apagarEtapa(etapa.id); // DELETE → 204
      setEtapas(etapas.filter((x) => x.id !== etapa.id));
    } catch {
      onAviso("Não consegui remover a etapa.");
    }
  }

  async function salvarTextos() {
    setSalvando(true);
    try {
      await onSalvarTextos({ descricao_vaga: descricao, sobre_empresa: sobre });
      onAviso("Textos salvos!");
    } catch {
      onAviso("Não consegui salvar os textos.");
    } finally {
      setSalvando(false);
    }
  }

  const temTexto = Boolean(c.descricao_vaga || c.sobre_empresa); // textos já salvos no banco

  const proxima = etapas.find((e) => e.resultado === "Agendada");
  const humor = c.status === "Aprovado" ? "uau" : c.status === "Reprovado" ? "preocupado" : "feliz";

  return (
    <main className="entrar">
      <button className="voltar" onClick={onVoltar}>← Suas candidaturas</button>

      <div className="detalhe">
        <section className="detalhe-principal">
          <div className="detalhe-topo">
            <div className="cartao-topo">
              <div className="avatar avatar-grande">{c.empresa.charAt(0).toUpperCase()}</div>
              <div>
                <h1>{c.empresa}</h1>
                <span>{c.vaga} · {textoDias(c.data_candidatura)}</span>
              </div>
            </div>
            <label className="campo-status">
              Status
              <select value={c.status} onChange={(e) => onMudarStatus(e.target.value)}>
                {STATUS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>
          <FollowUp
            c={c}
            onAviso={onAviso}
            onEnviado={(atualizada) => {
              onAtualizada(atualizada);
              listarEtapas(c.id).then(setEtapas); // recarrega para mostrar a etapa nova
            }}
          />
          <h2 className="subtitulo">Linha do processo</h2>
          {etapas.length === 0 && <p className="suave">Nenhuma etapa ainda. Adicione a primeira abaixo.</p>}

          <ol className="linha-tempo">
            {etapas.map((etapa) => (
              <li key={etapa.id}>
                <span className={etapa.resultado === "Agendada" ? "ponto pendente" : "ponto"} />
                <div className="etapa-info">
                  <strong>{etapa.nome}</strong>
                  <span>{formatarData(etapa.data)}</span>
                </div>
                <button
                  className={"resultado resultado-" + CLASSE_RESULTADO[etapa.resultado]}
                  onClick={() => trocarResultado(etapa)}
                  title="Clique para mudar o resultado"
                >
                  {etapa.resultado}
                </button>
                <button className="remover" aria-label={`Remover etapa ${etapa.nome}`} onClick={() => remover(etapa)}>
                  ×
                </button>
              </li>
            ))}
          </ol>

          <form className="form-etapa" onSubmit={adicionar} noValidate>
            <input
              aria-label="Nome da nova etapa"
              placeholder="Nova etapa, ex.: Entrevista técnica"
              value={nome}
              onChange={(e) => { setNome(e.target.value); setErro(""); }}
            />
            <input aria-label="Data da etapa" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            <button type="submit" className="btn-escuro">Adicionar etapa</button>
          </form>
          {erro && <small className="erro-etapa">{erro}</small>}

          <h2 className="subtitulo">Textos para o Petere</h2>
          <p className="suave">A IA analisa só o que você colar aqui. Quanto mais completo, melhor o guia.</p>
          <label className="campo-texto">
            Descrição da vaga
            <textarea rows={4} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Cole o texto do anúncio da vaga" />
          </label>
          <label className="campo-texto">
            Sobre a empresa
            <textarea rows={4} value={sobre} onChange={(e) => setSobre(e.target.value)} placeholder="Cole o “Sobre nós” ou a página de carreiras" />
          </label>
          <button className="btn-escuro alinhar-fim" onClick={salvarTextos} disabled={salvando}>
            {salvando ? "Salvando…" : "Salvar textos"}
          </button>

        </section>

        <aside className="lado-escuro">
          <small>PRÓXIMA ETAPA</small>
          <strong>{proxima ? `${proxima.nome} · ${formatarData(proxima.data)}` : "Nenhuma etapa agendada"}</strong>
          <p>O Petere vai ler a vaga e o texto da {c.empresa} e montar um guia de entrevista só seu.</p>
          <button
            className="btn-destaque"
            onClick={onPreparar}
            disabled={!temTexto}
            title={temTexto ? "Gerar guia de entrevista" : "Salve os textos da vaga primeiro"}
          >
            Preparar com o Petere
          </button>
          {!temTexto && <small className="dica-lado">Cole e salve os textos da vaga ao lado para liberar.</small>}

          <div className="lado-mascote">
            <Petere tamanho={150} humor={humor} fundoEscuro />
          </div>
        </aside>
      </div>
    </main>
  );
}

// ---------- Follow-up: achar alguém do RH e escrever para essa pessoa ----------
function iniciais(nome) {
  return nome.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

function linkLinkedin(contato, empresa) {
  // Se o Hunter não trouxe o perfil, o código monta uma busca pela pessoa no LinkedIn
  return contato.linkedin || `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(contato.nome + " " + empresa)}`;
}

function FollowUp({ c, onAviso, onEnviado }) {
  const [contatos, setContatos] = useState([]);
  const [dominio, setDominio] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [buscouVazio, setBuscouVazio] = useState(false);
  const [erro, setErro] = useState("");
  const [escolhido, setEscolhido] = useState(null);
  const [formato, setFormato] = useState("linkedin");
  const [texto, setTexto] = useState(null); // { assunto, mensagem }
  const [escrevendo, setEscrevendo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  // Ao abrir: mostra os contatos que já foram buscados antes (não gasta crédito)
  useEffect(() => {
    listarContatos(c.id).then(setContatos).catch(() => {});
  }, [c.id]);

  // Com o pop-up aberto, a tecla Esc fecha
  useEffect(() => {
    if (!escolhido) return;
    function teclou(e) {
      if (e.key === "Escape") {
        setEscolhido(null);
        setTexto(null);
        setErro("");
      }
    }
    window.addEventListener("keydown", teclou);
    document.body.style.overflow = "hidden"; // trava a rolagem da página atrás do pop-up
    return () => {
      window.removeEventListener("keydown", teclou);
      document.body.style.overflow = "";
    };
  }, [escolhido]);

  const recente = c.ultimo_followup && diasDesde(c.ultimo_followup) <= 7;
  if (!noVacuo(c) && !recente) return null; // fora do vácuo, nada a fazer aqui

  // Já mandou follow-up nos últimos 7 dias: só mostra o aviso
  if (recente) {
    return (
      <div className="fu-feito pontilhado">
        <Petere tamanho={80} humor="feliz" />
        <div className="fu-texto">
          <strong>Follow-up enviado em {formatarData(c.ultimo_followup)}</strong>
          <span>Se não tiver resposta em 7 dias, o Petere te avisa de novo.</span>
        </div>
      </div>
    );
  }

  async function buscar(e) {
    e.preventDefault();
    setBuscando(true);
    setErro("");
    setBuscouVazio(false);
    setEscolhido(null);
    setTexto(null);
    try {
      const lista = await buscarContatos(c.id, dominio.trim()); // POST → 201
      setContatos(lista);
      setBuscouVazio(lista.length === 0);
      if (lista.length > 0) onAviso(`Achei ${lista.length} ${lista.length === 1 ? "pessoa" : "pessoas"} de RH!`);
    } catch (er) {
      setErro(er.status === 422 ? "Digite só o site da empresa, ex.: empresa.com.br" : er.dados?.detail || "Não consegui buscar os contatos.");
    } finally {
      setBuscando(false);
    }
  }

  async function escrever(contato, fmt) {
    setEscolhido(contato);
    setFormato(fmt);
    setEscrevendo(true);
    setErro("");
    try {
      setTexto(await escreverFollowup(c.id, contato.id, fmt)); // POST
    } catch (er) {
      setTexto(null);
      setErro(er.dados?.detail || "Não consegui escrever a mensagem.");
    } finally {
      setEscrevendo(false);
    }
  }

  function fechar() {
    setEscolhido(null);
    setTexto(null);
    setErro("");
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto.mensagem);
      onAviso("Mensagem copiada!");
    } catch {
      onAviso("Não consegui copiar. Selecione o texto e copie manualmente.");
    }
  }

  async function marcarEnviado() {
    setEnviando(true);
    try {
      const atualizada = await marcarFollowupEnviado(c.id, escolhido.id); // POST
      onEnviado(atualizada);
      onAviso("Etapa registrada: Follow-up enviado");
    } catch {
      onAviso("Não consegui registrar o follow-up.");
    } finally {
      setEnviando(false);
    }
  }

  const linkAbrir = escolhido && texto && (formato === "email"
    ? `mailto:${escolhido.email}?subject=${encodeURIComponent(texto.assunto)}&body=${encodeURIComponent(texto.mensagem)}`
    : linkLinkedin(escolhido, c.empresa));
  const buscaLinkedin = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent("recrutador " + c.empresa)}`;
  const humor = buscando || escrevendo ? "pensando" : erro ? "preocupado" : texto ? "feliz" : "preocupado";

  return (
    <section className="fu">
      <div className="fu-alerta">
        <Petere tamanho={76} humor={humor} />
        <div className="fu-texto">
          <strong>No vácuo há {diasDesde(c.data_candidatura)} dias</strong>
          <span>O Petere pode achar quem trabalha com recrutamento na {c.empresa} para você falar direto.</span>
        </div>
      </div>

      {erro && !escolhido && <div className="alerta" role="alert">{erro}</div>}

      {/* ----- Buscar contatos ----- */}
      {contatos.length === 0 && !buscouVazio && (
        <form className="fu-busca" onSubmit={buscar} noValidate>
          <label>
            Site da empresa
            <input value={dominio} onChange={(e) => setDominio(e.target.value)} placeholder="Ex.: empresa.com.br" />
            <small>Com o site a busca fica mais certeira. Sem ele, o Petere tenta pelo nome da empresa.</small>
          </label>
          <button type="submit" className="btn-escuro" disabled={buscando}>
            {buscando ? "Procurando…" : "Encontrar contatos"}
          </button>
        </form>
      )}

      {/* ----- Ninguém encontrado ----- */}
      {buscouVazio && (
        <div className="fu-vazio">
          <strong>Não achei ninguém de RH nessa empresa.</strong>
          <span>Isso acontece com empresas pequenas. Tente pelo LinkedIn: a busca já vem pronta.</span>
          <div className="linha">
            <a className="btn-link" href={buscaLinkedin} target="_blank" rel="noreferrer">Buscar recrutadores no LinkedIn ↗</a>
            <button className="btn-claro" onClick={() => setBuscouVazio(false)}>Tentar outro site</button>
          </div>
        </div>
      )}

      {/* ----- Quem contatar ----- */}
      {contatos.length > 0 && (
        <>
          <div className="fu-titulo">
            <h2 className="subtitulo">Quem contatar</h2>
            <span>{contatos.length} {contatos.length === 1 ? "pessoa" : "pessoas"} de RH · fonte: Hunter.io</span>
          </div>
          <div className="fu-grade">
            {contatos.map((p) => (
              <article key={p.id} className={escolhido?.id === p.id ? "fu-card ativo" : "fu-card"}>
                <div className="cartao-topo">
                  <div className={p.indicado ? "avatar fu-avatar-forte" : "avatar"}>{iniciais(p.nome)}</div>
                  <div>
                    <strong>{p.nome}</strong>
                    <span>{p.cargo}</span>
                  </div>
                </div>
                {p.indicado && <span className="fu-indicado">★ Mais indicado: trabalha com recrutamento</span>}
                <div className="fu-confianca">
                  <div className="fu-linha"><span>{p.email}</span><b>{p.confianca}%</b></div>
                  <div className="fu-barra"><div style={{ width: `${p.confianca}%` }} /></div>
                  <small>confiança de que o e-mail está certo</small>
                </div>
                <div className="cartao-acoes">
                  <button className="btn-abrir" onClick={() => escrever(p, formato)} disabled={escrevendo}>
                    Escrever para {p.nome.split(" ")[0]}
                  </button>
                  <a className="btn-link fu-in" href={linkLinkedin(p, c.empresa)} target="_blank" rel="noreferrer" aria-label={`LinkedIn de ${p.nome}`}>in ↗</a>
                </div>
              </article>
            ))}
          </div>
          <button className="fu-rebuscar" onClick={() => { setContatos([]); setEscolhido(null); setTexto(null); }}>
            Buscar de novo com outro site
          </button>
        </>
      )}

      {/* ----- Pop-up da mensagem ----- */}
      {escolhido && createPortal(
        <div className="fu-fundo" onClick={fechar}>
          <div className="fu-modal" role="dialog" aria-modal="true" aria-labelledby="fu-modal-titulo" onClick={(e) => e.stopPropagation()}>
            <div className="fu-modal-topo">
              <div className="cartao-topo">
                <div className={escolhido.indicado ? "avatar fu-avatar-forte" : "avatar"}>{iniciais(escolhido.nome)}</div>
                <div>
                  <h2 id="fu-modal-titulo" className="subtitulo">Mensagem para {escolhido.nome.split(" ")[0]}</h2>
                  <span>{escolhido.cargo} · {c.empresa}</span>
                </div>
              </div>
              <button className="remover" onClick={fechar} aria-label="Fechar">×</button>
            </div>

            <div className="filtros" role="group" aria-label="Onde você vai enviar">
              <button className={formato === "linkedin" ? "chip ativo" : "chip"} onClick={() => escrever(escolhido, "linkedin")} disabled={escrevendo}>LinkedIn (curta)</button>
              <button className={formato === "email" ? "chip ativo" : "chip"} onClick={() => escrever(escolhido, "email")} disabled={escrevendo}>E-mail (completa)</button>
            </div>

            {erro && <div className="alerta" role="alert">{erro}</div>}

            {escrevendo && (
              <div className="fu-escrevendo">
                <Petere tamanho={60} humor="pensando" />
                <span>O Petere está juntando o seu perfil com os dados da vaga…</span>
              </div>
            )}

            {!escrevendo && texto && (
              <>
                {formato === "email" && <small className="suave">Para: {escolhido.email} · Assunto: {texto.assunto}</small>}
                <label className="campo-texto">
                  Você pode ajustar o texto antes de enviar
                  <textarea rows={formato === "email" ? 10 : 4} value={texto.mensagem} onChange={(e) => setTexto({ ...texto, mensagem: e.target.value })} />
                </label>
                <small className="suave">{texto.mensagem.length} caracteres</small>
                <div className="linha">
                  <button className="btn-destaque" onClick={copiar}>Copiar mensagem</button>
                  <button className="btn-borda" onClick={() => escrever(escolhido, formato)}>Gerar outra</button>
                  <a className="btn-borda fu-abrir" href={linkAbrir} target="_blank" rel="noreferrer">
                    {formato === "email" ? "Abrir no meu e-mail ↗" : "Abrir perfil no LinkedIn ↗"}
                  </a>
                </div>
                <div className="fu-enviado">
                  <span>Já mandou? Avise o Petere para ele registrar.</span>
                  <button className="btn-escuro" onClick={marcarEnviado} disabled={enviando}>
                    {enviando ? "Registrando…" : "Marquei como enviado ✓"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}

// ---------- Tela de preparação com IA ----------
const PASSOS_IA = ["Lendo a descrição da vaga", "Entendendo a empresa", "Montando perguntas prováveis"];

function Preparacao({ c, onVoltar }) {
  const [prep, setPrep] = useState(null);
  const [estado, setEstado] = useState("carregando"); // carregando | vazio | gerando | pronto | erro
  const [erro, setErro] = useState("");
  const [passo, setPasso] = useState(0);

  // Ao abrir: busca a última preparação salva (GET). 404 = ainda não tem.
  useEffect(() => {
    verPreparacao(c.id)
      .then((dados) => {
        setPrep(dados);
        setEstado("pronto");
      })
      .catch((e) => {
        if (e.status === 404) {
          setEstado("vazio");
        } else {
          setErro("Não consegui falar com a API.");
          setEstado("erro");
        }
      });
  }, [c.id]);

  // Enquanto a IA trabalha, os passos vão avançando na tela
  useEffect(() => {
    if (estado !== "gerando") return;
    setPasso(0);
    const timer = setInterval(() => setPasso((p) => Math.min(p + 1, PASSOS_IA.length - 1)), 1500);
    return () => clearInterval(timer);
  }, [estado]);

  async function gerar() {
    setEstado("gerando");
    setErro("");
    try {
      const dados = await gerarPreparacao(c.id); // POST → 201
      setPrep(dados);
      setEstado("pronto");
    } catch (e) {
      // 422 = sem textos; 502 = problema na IA. A mensagem vem da própria API.
      setErro(e.dados?.detail || "Algo deu errado ao gerar a preparação.");
      setEstado(prep ? "pronto" : "erro");
    }
  }

  const humor =
    estado === "gerando" ? "pensando" : erro ? "preocupado" : estado === "pronto" ? "feliz" : "normal";

  return (
    <main className="entrar">
      <button className="voltar" onClick={onVoltar}>← {c.empresa}</button>

      <section className="prep-topo pontilhado">
        <Petere tamanho={150} humor={humor} />
        <div className="prep-titulo">
          <small>PREPARAÇÃO · {c.empresa.toUpperCase()}</small>
          <h1>Bora chegar pronto na entrevista.</h1>
          <p>{c.vaga}: análise feita a partir dos textos da vaga e da empresa que você colou.</p>
        </div>
        <button className="btn-escuro grande" onClick={gerar} disabled={estado === "gerando" || estado === "carregando"}>
          {estado === "gerando" ? "Analisando…" : prep ? "Gerar novamente" : "Gerar preparação"}
        </button>
      </section>

      {erro && <div className="alerta" role="alert">{erro}</div>}

      {estado === "vazio" && (
        <div className="vazio">
          <strong>Nenhuma preparação ainda</strong>
          <span>Clique em “Gerar preparação” e o Petere analisa a vaga para você.</span>
        </div>
      )}

      {estado === "gerando" && (
        <div className="progresso-ia" aria-live="polite">
          <div className="barra-ia">
            <div style={{ width: `${((passo + 1) / PASSOS_IA.length) * 100}%` }} />
          </div>
          {PASSOS_IA.map((texto, i) => (
            <div key={texto} className={i <= passo ? "passo-ia ativo" : "passo-ia"}>
              {i < passo ? "✓" : i === passo ? "…" : "○"} {texto}
            </div>
          ))}
        </div>
      )}

      {estado === "pronto" && prep && (
        <>
          <div className="prep-grade entrar">
            <section className="prep-card">
              <h2>Quem é a empresa</h2>
              <p>{prep.resumo_empresa}</p>
            </section>
            <section className="prep-card escuro">
              <h2>O que a vaga pede de verdade</h2>
              <ul>{prep.o_que_a_vaga_pede.map((x) => <li key={x}>{x}</li>)}</ul>
            </section>
            <section className="prep-card destaque">
              <h2>Perguntas prováveis</h2>
              <ol>{prep.perguntas_provaveis.map((x) => <li key={x}>{x}</li>)}</ol>
            </section>
            <section className="prep-card">
              <h2>O que destacar sobre você</h2>
              <ul>{prep.o_que_destacar.map((x) => <li key={x}>{x}</li>)}</ul>
            </section>
          </div>
          <p className="aviso-ia">
            Gerado por IA em {new Date(prep.criado_em).toLocaleString("pt-BR")}, a partir dos textos que você forneceu.
            Confira as informações antes da entrevista.
          </p>
        </>
      )}
    </main>
  );
}

// ---------- Aba "Meu Petere": escolher a cor do tema ----------
const HUMORES_PREVIA = ["feliz", "normal", "uau", "pensando"];

function MeuPetere({ config, onSalvar }) {
  const [cor, setCor] = useState(config.cor);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [humorIdx, setHumorIdx] = useState(0);

  // Prévia ao vivo do SITE: ao clicar numa cor, a página toda muda na hora.
  // Se sair da aba sem salvar, volta para a cor salva.
  useEffect(() => {
    aplicarTema(cor);
    return () => aplicarTema(config.cor);
  }, [cor, config.cor]);

  const mudou = cor !== config.cor;

  async function salvar(e) {
    e.preventDefault();
    setSalvando(true);
    try {
      await onSalvar({ cor }); // PUT
      setErro("");
    } catch (er) {
      setErro(er.status === 422 ? "Cor inválida." : "Não consegui salvar. A API está rodando?");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <main className="entrar meu-petere">
      {/* Prévia do mascote com a cor que está sendo escolhida */}
      <PetereContexto.Provider value={TEMAS[cor].mascote}>
        <section className="previa pontilhado">
          <div className="balao">
            <p>Oi! Eu sou o Petere. Escolha a cor que mais combina com você.</p>
          </div>
          <button className="previa-botao" onClick={() => setHumorIdx(humorIdx + 1)} aria-label="Ver outro humor">
            <Petere tamanho={220} humor={HUMORES_PREVIA[humorIdx % HUMORES_PREVIA.length]} />
          </button>
          <small>Clique em mim para ver outro humor</small>
        </section>
      </PetereContexto.Provider>

      <form className="form" onSubmit={salvar} noValidate>
        <h1>Meu Petere</h1>
        <p className="suave">
          Escolha a cor do seu Petere. Ela muda o site inteiro. Clique numa cor para ver ao vivo e depois em Salvar.
        </p>

        <fieldset className="temas">
          <legend>Cor do tema</legend>
          <div className="temas-grade">
            {Object.entries(TEMAS).map(([chave, t]) => (
              <button
                type="button"
                key={chave}
                className={cor === chave ? "tema-opcao ativo" : "tema-opcao"}
                aria-pressed={cor === chave}
                onClick={() => setCor(chave)}
              >
                <span className="amostra" style={{ background: t.mascote.corpo, boxShadow: `inset 0 -10px 0 ${t.site.destaque}` }} />
                {t.rotulo}
              </button>
            ))}
          </div>
        </fieldset>

        {erro && <div className="alerta" role="alert">{erro}</div>}

        <div className="linha fim">
          {mudou && <span className="suave">Você tem mudanças não salvas</span>}
          <button
            type="submit"
            className="btn-escuro"
            disabled={salvando || !mudou}
            title={mudou ? "Salvar a nova cor" : "Escolha uma cor diferente para salvar"}
          >
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </main>
  );
}

// ---------- Aba "Recomendações": perfil + sugestões de vagas ----------
const NIVEIS = ["Estágio", "Trainee", "Júnior", "Pleno", "Sênior"];
const MODALIDADES = ["Qualquer", "Presencial", "Híbrido", "Remoto"];
const PERFIL_VAZIO = {
  nome: "", area: "", cargo_desejado: "", nivel: "Estágio", cidade: "",
  modalidade: "Qualquer", habilidades: "", sobre: "",
};

// A API devolve null nos campos vazios; o formulário precisa de "" (texto vazio)
function semNulos(objeto) {
  return Object.fromEntries(Object.entries(objeto).map(([k, v]) => [k, v ?? ""]));
}

function Recomendacoes({ onCadastrar, onAviso }) {
  const [form, setForm] = useState(PERFIL_VAZIO);
  const [temPerfil, setTemPerfil] = useState(false);
  const [editando, setEditando] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erros, setErros] = useState({});
  const [salvando, setSalvando] = useState(false);
  const [recs, setRecs] = useState(null);
  const [gerando, setGerando] = useState(false);
  const [erroRec, setErroRec] = useState("");

  // Ao abrir: busca o perfil (404 = ainda não tem → abre o formulário) e as últimas recomendações
  useEffect(() => {
    verPerfil()
      .then((p) => {
        setForm({ ...PERFIL_VAZIO, ...semNulos(p) });
        setTemPerfil(true);
      })
      .catch(() => setEditando(true))
      .finally(() => setCarregando(false));
    verRecomendacoes().then(setRecs).catch(() => {});
  }, []);

  function mudar(campo) {
    return (e) => {
      setForm({ ...form, [campo]: e.target.value });
      setErros({ ...erros, [campo]: "" });
    };
  }

  async function salvar(e) {
    e.preventDefault();
    const novos = {};
    if (!form.area.trim()) novos.area = "Campo obrigatório";
    if (!form.cargo_desejado.trim()) novos.cargo_desejado = "Campo obrigatório";
    if (Object.keys(novos).length > 0) {
      setErros(novos);
      return;
    }
    setSalvando(true);
    try {
      await salvarPerfil({
        ...form,
        nome: form.nome.trim() || null,
        area: form.area.trim(),
        cargo_desejado: form.cargo_desejado.trim(),
        cidade: form.cidade.trim() || null,
        habilidades: form.habilidades.trim() || null,
        sobre: form.sobre.trim() || null,
      }); // PUT
      setTemPerfil(true);
      setEditando(false);
      setErros({});
      onAviso("Perfil salvo!");
    } catch (er) {
      setErros({ geral: er.status === 422 ? "Algum campo está inválido." : "Não consegui salvar. A API está rodando?" });
    } finally {
      setSalvando(false);
    }
  }

  async function gerar() {
    setGerando(true);
    setErroRec("");
    try {
      setRecs(await gerarRecomendacoes()); // POST → 201
    } catch (er) {
      setErroRec(er.dados?.detail || "Algo deu errado ao buscar recomendações.");
    } finally {
      setGerando(false);
    }
  }

  const humor = gerando ? "pensando" : erroRec ? "preocupado" : recs ? "feliz" : "normal";

  return (
    <main className="entrar">
      <section className="prep-topo pontilhado">
        <Petere tamanho={140} humor={humor} />
        <div className="prep-titulo">
          <small>RECOMENDAÇÕES</small>
          <h1>Vagas que combinam com você.</h1>
          <p>Conte um pouco sobre você e o Petere sugere cargos para procurar, com links prontos para as vagas reais.</p>
        </div>
        {temPerfil && !editando && (
          <button className="btn-escuro grande" onClick={gerar} disabled={gerando}>
            {gerando ? "Procurando…" : recs ? "Gerar de novo" : "Ver recomendações"}
          </button>
        )}
      </section>

      {carregando && <p>Carregando…</p>}

      {/* ----- Formulário do perfil ----- */}
      {!carregando && editando && (
        <form className="form" onSubmit={salvar} noValidate>
          <h1>Seu perfil</h1>
          <p className="suave">Quanto mais completo, melhores as recomendações.</p>
          {erros.geral && <div className="alerta" role="alert">{erros.geral}</div>}

          <div className="campos">
            <label>
              Seu nome
              <input value={form.nome} onChange={mudar("nome")} placeholder="Ex.: Pedro" />
              <small>Usado nas mensagens de follow-up.</small>
            </label>
            <label>
              Área *
              <input className={erros.area ? "invalido" : ""} value={form.area} onChange={mudar("area")} placeholder="Ex.: Tecnologia, Marketing, Design" />
              <small className="erro">{erros.area}</small>
            </label>
            <label>
              Cargo desejado *
              <input className={erros.cargo_desejado ? "invalido" : ""} value={form.cargo_desejado} onChange={mudar("cargo_desejado")} placeholder="Ex.: Desenvolvedor Back-end" />
              <small className="erro">{erros.cargo_desejado}</small>
            </label>
            <label>
              Nível
              <select value={form.nivel} onChange={mudar("nivel")}>
                {NIVEIS.map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label>
              Modalidade
              <select value={form.modalidade} onChange={mudar("modalidade")}>
                {MODALIDADES.map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
            <label>
              Cidade
              <input value={form.cidade} onChange={mudar("cidade")} placeholder="Ex.: Recife" />
            </label>
          </div>

          <label>
            Habilidades
            <small>Separe por vírgula. Ex.: Python, SQL, Excel, comunicação</small>
            <textarea rows={2} value={form.habilidades} onChange={mudar("habilidades")} />
          </label>
          <label>
            Sobre você
            <small>O que você estuda ou faz, projetos, o que te interessa.</small>
            <textarea rows={3} value={form.sobre} onChange={mudar("sobre")} />
          </label>

          <div className="linha fim">
            {temPerfil && (
              <button type="button" className="btn-borda" onClick={() => setEditando(false)}>Cancelar</button>
            )}
            <button type="submit" className="btn-escuro" disabled={salvando}>
              {salvando ? "Salvando…" : "Salvar perfil"}
            </button>
          </div>
        </form>
      )}

      {/* ----- Resumo do perfil salvo ----- */}
      {!carregando && temPerfil && !editando && (
        <div className="perfil-resumo">
          <div className="tags">
            <span className="tag forte">{form.cargo_desejado}</span>
            <span className="tag">{form.area}</span>
            <span className="tag">{form.nivel}</span>
            <span className="tag">{form.modalidade}</span>
            {form.cidade && <span className="tag">{form.cidade}</span>}
          </div>
          <button className="btn-borda" onClick={() => setEditando(true)}>Editar perfil</button>
        </div>
      )}

      {erroRec && <div className="alerta" role="alert">{erroRec}</div>}

      {gerando && (
        <div className="progresso-ia" aria-live="polite">
          <div className="passo-ia ativo">… O Petere está analisando o seu perfil e pensando nos melhores cargos para você.</div>
        </div>
      )}

      {/* ----- Sugestões ----- */}
      {recs && !gerando && !editando && (
        <>
          <p className="rec-resumo">{recs.resumo}</p>
          <div className="rec-grade entrar">
            {recs.sugestoes.map((s) => (
              <article key={s.cargo} className="rec-card">
                <h2>{s.cargo}</h2>
                <p>{s.motivo}</p>
                <div className="tags">
                  {s.palavras_chave.map((p) => <span key={p} className="tag">{p}</span>)}
                </div>
                <div className="links-vaga">
                  {Object.entries(s.links).map(([site, url]) => (
                    <a key={site} className="btn-link" href={url} target="_blank" rel="noopener noreferrer">
                      {site} ↗
                    </a>
                  ))}
                </div>
                <button className="btn-cadastrar" onClick={() => onCadastrar(s.cargo)}>
                  Achei uma vaga → cadastrar
                </button>
              </article>
            ))}
          </div>
          <p className="aviso-ia">
            Sugestões geradas por IA em {new Date(recs.criado_em).toLocaleString("pt-BR")}, a partir do seu perfil.
            Os links abrem buscas reais nos sites de vagas.
          </p>
        </>
      )}
    </main>
  );
}