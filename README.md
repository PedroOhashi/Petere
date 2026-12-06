# 🪨 Petere

> **Candidaturas firmes como pedra.**
> *Petere*, do latim: buscar, candidatar-se.

O **Petere** é um site para estudantes acompanharem todas as suas candidaturas a vagas e estágios num só lugar, saberem quais empresas os deixaram "no vácuo" e se prepararem para cada entrevista com a ajuda de uma IA que analisa a vaga e a empresa.

![Página inicial do Petere](docs/inicio.png)

---

## 🧩 O problema

Quem procura estágio se candidata a dezenas de vagas e perde o controle:

- As candidaturas ficam espalhadas entre LinkedIn, Gupy, e-mails e sites de empresas.
- Ninguém lembra **onde** aplicou, **em que etapa** está nem **quem nunca respondeu**.
- Quando a entrevista chega, a preparação é genérica, e não específica para aquela empresa.

## 💡 A solução

O recurso principal é a **Candidatura**: cada vaga a que você se candidatou vira um registro com empresa, vaga, link, data, status e os textos da vaga e da empresa. Em volta dela, o Petere:

1. **Organiza:** lista todas as candidaturas, com filtros, busca e há quantos dias cada uma foi enviada.
2. **Avisa:** destaca as candidaturas "no vácuo" (marcadas como *Sem resposta* ou *Inscrito* há mais de 15 dias).
3. **Acompanha:** cada candidatura tem uma linha do tempo com as etapas do processo (teste, dinâmica, entrevista...).
4. **Prepara:** uma IA lê a descrição da vaga e o texto da empresa e monta um guia de entrevista: quem é a empresa, o que a vaga pede, perguntas prováveis e o que destacar.

![Lista de candidaturas](docs/candidaturas.png)
![Nova candidatura com validação](docs/nova-candidatura.png)
![Linha do processo de uma candidatura](docs/etapas.png)

## ✨ Funcionalidades

- CRUD completo de candidaturas (listar, buscar por id, criar, editar e apagar)
- Mudança de status com um clique, direto no cartão
- Botão "segure para apagar", para evitar exclusões acidentais
- Filtros por status, filtro "No vácuo" e busca por empresa ou vaga
- Etapas do processo ligadas à candidatura (chave estrangeira)
- Preparação para entrevista com IA (Google Gemini), salva no banco
- **Recomendações:** você preenche seu perfil e o Petere sugere cargos que combinam com você, com links de busca prontos no LinkedIn, Gupy, Indeed e Google
- **Meu Petere:** escolha a cor do tema, que muda o site inteiro
- Petere, o mascote de pedra, que muda de humor conforme o que acontece

![Preparação com IA](docs/preparacao.png)
![Meu Petere](docs/meu-petere.png)

---

## 🛠️ Tecnologias

| Parte | Tecnologias |
|---|---|
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, SQLite, pytest |
| Frontend | React, Vite, CSS |
| IA | Google Gemini (biblioteca `google-genai`) |

## 📁 Estrutura

```
Petere/
├── backend/
│   ├── main.py          # rotas da API
│   ├── models.py        # tabelas do banco (SQLAlchemy)
│   ├── schemas.py       # validação (Pydantic)
│   ├── database.py      # conexão com o SQLite
│   ├── ia.py            # integração com o Gemini
│   ├── tests/           # testes automáticos (pytest)
│   ├── pytest.ini
│   ├── requirements.txt
│   └── .env.example     # modelo das variáveis de ambiente
└── frontend/
    └── src/
        ├── App.jsx      # telas
        ├── api.js       # chamadas à API
        ├── Petere.jsx   # o mascote
        ├── tema.js      # temas de cores
        └── index.css    # visual
```

### Banco de dados

```
candidaturas (1) ──< (N) etapas
candidaturas (1) ──< (N) preparacoes
configuracao  (tema escolhido em "Meu Petere")
perfil        (perfil do usuário, para as recomendações)
recomendacoes (sugestões geradas pela IA)
```

---

## ▶️ Como rodar

### Pré-requisitos
- Python 3.10+
- Node.js 18+
- Uma chave gratuita da API do Gemini, criada em [Google AI Studio](https://aistudio.google.com)

### 1. Clonar

```bash
git clone https://github.com/PedroOhashi/Petere.git
cd Petere
```

### 2. Backend (API)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # no Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # depois, coloque sua chave no arquivo .env
uvicorn main:app --reload
```

A API roda em **http://127.0.0.1:8000**, e a documentação interativa fica em **http://127.0.0.1:8000/docs**.

### 3. Frontend (tela)

Em outro terminal:

```bash
cd frontend
npm install
npm run dev
```

Abra **http://localhost:5173**.

### 4. Testes

Com o ambiente virtual ativo, dentro de `backend`:

```bash
pytest -v
```

São 36 testes que verificam o CRUD, os status 201/404/422, as etapas (chave estrangeira e cascade), o tema e a preparação com IA. A IA é simulada nos testes, então eles não gastam a cota nem precisam de internet, e usam um banco temporário em memória, sem tocar no `petere.db`.

> A IA é opcional para testar o resto: sem a chave, todo o site funciona, e só a preparação mostra um aviso de erro.

---

## 🔌 Endpoints da API

| Método | Rota | O que faz | Status |
|---|---|---|---|
| GET | `/candidaturas` | Lista todas | 200 |
| GET | `/candidaturas/{id}` | Busca uma | 200 · 404 |
| POST | `/candidaturas` | Cria | 201 · 422 |
| PATCH | `/candidaturas/{id}` | Edita os campos enviados | 200 · 404 · 422 |
| DELETE | `/candidaturas/{id}` | Apaga (e suas etapas) | 204 · 404 |
| GET | `/candidaturas/{id}/etapas` | Lista as etapas | 200 · 404 |
| POST | `/candidaturas/{id}/etapas` | Cria uma etapa | 201 · 404 · 422 |
| PATCH | `/etapas/{id}` | Edita uma etapa | 200 · 404 · 422 |
| DELETE | `/etapas/{id}` | Apaga uma etapa | 204 · 404 |
| GET | `/candidaturas/{id}/preparacao` | Última preparação | 200 · 404 |
| POST | `/candidaturas/{id}/preparacao` | Gera preparação com IA | 201 · 404 · 422 · 502 |
| GET | `/perfil` | Ver o perfil | 200 · 404 |
| PUT | `/perfil` | Salvar o perfil | 200 · 422 |
| GET | `/recomendacoes` | Últimas recomendações | 200 · 404 |
| POST | `/recomendacoes` | Gerar recomendações com IA | 201 · 422 · 502 |
| GET | `/configuracao` | Tema atual | 200 |
| PUT | `/configuracao` | Salva o tema | 200 · 422 |

### Validação (Pydantic)
- `empresa` e `vaga` são obrigatórias, com 1 a 100 caracteres. Vazio retorna **422**.
- `status` aceita só: `Inscrito`, `Em processo`, `Aprovado`, `Reprovado`, `Sem resposta`. Outro valor retorna **422**.
- Id inexistente retorna **404** com `"Candidatura não encontrada"`.
- Gerar a preparação sem nenhum texto da vaga ou da empresa retorna **422**.

---

## ✅ Requisitos do mini-projeto

- [x] README com o problema e o recurso principal
- [x] API FastAPI com CRUD do recurso (listar, buscar por id, criar, editar com PATCH, apagar)
- [x] Validação com Pydantic e status 201, 404 e 422
- [x] Banco SQLite com SQLAlchemy
- [x] Tela em React que lista, cria e apaga, consumindo a API
- [x] README com como rodar e como usei IA
- [x] **Bônus:** segundo recurso ligado por chave estrangeira (Etapas, e também Preparações)
- [x] **Bônus:** editar pela tela (status, etapas, textos e tema)
- [ ] Bônus: deploy
- [x] **Bônus:** testes automáticos (36 testes com pytest)

---

## 🤖 Como usei IA

A IA entrou no projeto de dois jeitos.

### 1. Para construir o projeto
Usei o **Claude** para me ajudar a desenvolver os códigos:

- **Design:** criei protótipos das telas e a identidade visual com o claude, tentei da melhor maneira possivel não deixar o site com cara de IA.
- **Código:** Durante o projeto fui pedindo para que o claude me ajudasse com o código, então pedi para que ele gerasse códigos mais complexos em javascript e pedi para que ele fizesse comigo o frontend, ja que mexia com html, mas fui sempre entendendo o que estava sendo feito, e aprendendo bastante, conferi tudo manualmente, e pude aprender bastante enquanto desenvolvia.

### 2. Como funcionalidade do produto
A **preparação para entrevista** usa o **Google Gemini**:

- A API monta um *prompt* com a descrição da vaga e o texto da empresa colados pelo usuário.
- O modelo deve usar **apenas esses textos** e não inventar fatos. Nos testes, quando colei um texto de outra empresa, a IA percebeu e avisou, em vez de inventar.
- A resposta vem em JSON (resumo, requisitos, perguntas e o que destacar), é validada e salva no banco, para não gastar a cota da IA à toa.
- Se a IA estiver sobrecarregada, a API tenta de novo automaticamente. Outros erros (chave inválida, cota) viram mensagens claras na tela.
- As **recomendações** usam o mesmo Gemini: a IA lê o perfil e sugere títulos de cargo (sem inventar empresas nem vagas), e o próprio código transforma cada cargo em links de busca reais. Assim, nenhum link é inventado pela IA.

---

## 🚀 Próximos passos

- Login, para cada pessoa ter as suas candidaturas
- Lembretes de follow-up por e-mail
- Listar vagas reais dentro do Petere usando uma API de vagas (como Jooble ou Adzuna)
- Agente que pesquisa a empresa sozinho na internet
- Simulador de entrevista por voz
- Deploy e testes automáticos

---

Feito por **Pedro Ohashi Ramos** · Mini-projeto FullStack · 2026