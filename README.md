# 🪨 Petere

> **Candidaturas firmes como pedra.**
> *Petere*, do latim: buscar, candidatar-se.

O **Petere** é um site para estudantes acompanharem todas as suas candidaturas a vagas e estágios num só lugar. Com ele você cadastra uma vaga só colando a página do anúncio, sabe quais empresas te deixaram "no vácuo", encontra alguém do RH para mandar um follow-up e se prepara para cada entrevista com a ajuda de uma IA que analisa a vaga e a empresa.

![Página inicial do Petere](docs/inicio.png)

---

## 🧩 O problema

Quem procura estágio se candidata a dezenas de vagas e perde o controle:

- As candidaturas ficam espalhadas entre LinkedIn, Gupy, e-mails e sites de empresas, e cadastrar cada uma à mão dá trabalho.
- Ninguém lembra **onde** aplicou, **em que etapa** está nem **quem nunca respondeu**.
- Quando a empresa some, a pessoa não sabe com quem falar lá dentro.
- Quando a entrevista chega, a preparação é genérica, e não específica para aquela empresa.

## 💡 A solução

O recurso principal é a **Candidatura**: cada vaga a que você se candidatou vira um registro com empresa, vaga, link, data, status e os textos da vaga e da empresa. Em volta dela, o Petere:

1. **Cadastra rápido:** você cola a página inteira da vaga e a IA preenche o formulário. Você só confere e salva.
2. **Organiza:** lista todas as candidaturas, com filtros, busca e há quantos dias cada uma foi enviada.
3. **Avisa:** destaca as candidaturas "no vácuo" (marcadas como *Sem resposta* ou *Inscrito* há mais de 15 dias).
4. **Ajuda a sair do vácuo:** encontra pessoas do RH da empresa e a IA escreve uma mensagem de follow-up para você enviar pelo LinkedIn ou por e-mail.
5. **Acompanha:** cada candidatura tem uma linha do tempo com as etapas do processo (teste, dinâmica, entrevista...).
6. **Prepara:** uma IA lê a descrição da vaga e o texto da empresa e monta um guia de entrevista: quem é a empresa, o que a vaga pede, perguntas prováveis e o que destacar.
7. **Recomenda:** pelo seu perfil, sugere cargos para procurar, com links de busca prontos.

![Lista de candidaturas](docs/candidaturas.png)

## ✨ Funcionalidades

### Colar vaga
Em vez de digitar campo por campo, você copia a página da vaga (LinkedIn, Gupy, Indeed...) e cola no Petere. A IA separa a empresa, o cargo, o link, a descrição e o "sobre a empresa", e os campos preenchidos por ela ganham o selo ✨ **do Petere**. Nada é salvo antes de você conferir. Como a descrição já vem junto, a preparação para entrevista fica liberada na hora. O formulário à mão continua disponível na aba "Preencher à mão".

![Colando a página da vaga](docs/colar-vaga.png)
![Formulário preenchido pelo Petere](docs/colar-preenchido.png)

### Follow-up com contatos do RH
Quando uma candidatura está no vácuo, o Petere busca as pessoas de RH da empresa pelo site dela (usando a API do **Hunter.io**). Quem trabalha com recrutamento aparece primeiro, com o e-mail e o quanto ele é confiável. Ao clicar em "Escrever para...", abre um pop-up com a mensagem escrita pela IA a partir do seu perfil: curta, para o convite do LinkedIn, ou completa, para e-mail. Você pode editar o texto, copiar, gerar outra versão ou abrir direto no e-mail. Depois de enviar, o Petere registra uma etapa "Follow-up para..." e a vaga sai do vácuo por 7 dias.

![Quem contatar na empresa](docs/followup-contatos.png)
![Mensagem de follow-up escrita pela IA](docs/followup-mensagem.png)
![Follow-up registrado](docs/followup-enviado.png)

> Nas imagens, os nomes e e-mails das pessoas encontradas foram borrados.

### Preparação para entrevista
A IA monta um guia de entrevista usando só a descrição da vaga e o texto da empresa. A preparação fica salva no banco.

![Preparação com IA](docs/preparacao.png)

### Recomendações
Você preenche seu perfil (nome, área, cargo desejado, nível, cidade, habilidades) e o Petere sugere cargos que combinam com você, com links de busca prontos no LinkedIn, Gupy, Indeed e Google.

![Perfil do usuário](docs/perfil.png)
![Recomendações de cargos](docs/recomendacoes.png)

### Meu Petere
Você escolhe a cor do tema, e o site inteiro muda junto, inclusive o mascote.

![Meu Petere](docs/meu-petere.png)

### E também
- CRUD completo de candidaturas (listar, buscar por id, criar, editar e apagar)
- Mudança de status com um clique, direto no cartão
- Botão "segure para apagar", para evitar exclusões acidentais
- Filtros por status, filtro "No vácuo" e busca por empresa ou vaga
- Etapas do processo ligadas à candidatura (chave estrangeira)
- Petere, o mascote de pedra, que muda de humor conforme o que acontece

![Linha do processo de uma candidatura](docs/etapas.png)

---

## 🛠️ Tecnologias

| Parte | Tecnologias |
|---|---|
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, SQLite, pytest |
| Frontend | React, Vite, CSS |
| IA | Google Gemini (biblioteca `google-genai`) |
| Contatos | API do Hunter.io (com `httpx`) |

## 📁 Estrutura

```
Petere/
├── backend/
│   ├── main.py          # rotas da API
│   ├── models.py        # tabelas do banco (SQLAlchemy)
│   ├── schemas.py       # validação (Pydantic)
│   ├── database.py      # conexão com o SQLite
│   ├── ia.py            # integração com o Gemini
│   ├── contatos.py      # integração com o Hunter.io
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

São 7 tabelas:

```
candidaturas (1) ──< (N) etapas
candidaturas (1) ──< (N) preparacoes
candidaturas (1) ──< (N) contatos      (pessoas do RH encontradas pelo Hunter.io)
configuracao  (tema escolhido em "Meu Petere")
perfil        (perfil do usuário, para as recomendações e o follow-up)
recomendacoes (sugestões geradas pela IA)
```

Ao apagar uma candidatura, as etapas, preparações e contatos dela são apagados junto (cascade).

---

## ▶️ Como rodar

### Pré-requisitos
- Python 3.10+
- Node.js 18+
- Uma chave gratuita da API do Gemini, criada em [Google AI Studio](https://aistudio.google.com)
- Uma chave gratuita da API do Hunter.io, criada em [hunter.io](https://hunter.io) (só para buscar contatos no follow-up)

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
cp .env.example .env             # depois, coloque suas chaves no arquivo .env
uvicorn main:app --reload
```

O arquivo `.env` precisa ter as duas chaves:

```
GEMINI_API_KEY=sua-chave-do-gemini
HUNTER_API_KEY=sua-chave-do-hunter
```

> O `.env` está no `.gitignore`: as chaves ficam só no seu computador e nunca vão para o GitHub.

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

São **56 testes** que verificam o CRUD, os status 201/404/422, as etapas (chave estrangeira e cascade), o tema, a preparação com IA, as recomendações, o colar vaga, a busca de contatos e o follow-up. A IA e o Hunter.io são simulados nos testes, então eles não gastam cota nem créditos, não precisam de internet e usam um banco temporário em memória, sem tocar no `petere.db`.

> As chaves são opcionais para testar o resto: sem elas, o site funciona normalmente, e só as funções de IA e a busca de contatos mostram um aviso de erro.

---

## 🔌 Endpoints da API

| Método | Rota | O que faz | Status |
|---|---|---|---|
| GET | `/candidaturas` | Lista todas | 200 |
| GET | `/candidaturas/{id}` | Busca uma | 200 · 404 |
| POST | `/candidaturas` | Cria | 201 · 422 |
| PATCH | `/candidaturas/{id}` | Edita os campos enviados | 200 · 404 · 422 |
| DELETE | `/candidaturas/{id}` | Apaga (e o que está ligado a ela) | 204 · 404 |
| POST | `/ler-vaga` | A IA lê a página colada e devolve os campos (não salva) | 200 · 422 · 502 |
| GET | `/candidaturas/{id}/etapas` | Lista as etapas | 200 · 404 |
| POST | `/candidaturas/{id}/etapas` | Cria uma etapa | 201 · 404 · 422 |
| PATCH | `/etapas/{id}` | Edita uma etapa | 200 · 404 · 422 |
| DELETE | `/etapas/{id}` | Apaga uma etapa | 204 · 404 |
| GET | `/candidaturas/{id}/preparacao` | Última preparação | 200 · 404 |
| POST | `/candidaturas/{id}/preparacao` | Gera preparação com IA | 201 · 404 · 422 · 502 |
| GET | `/candidaturas/{id}/contatos` | Contatos já encontrados | 200 · 404 |
| POST | `/candidaturas/{id}/contatos` | Busca contatos do RH no Hunter.io | 201 · 404 · 422 · 502 |
| POST | `/candidaturas/{id}/followup` | A IA escreve a mensagem de follow-up | 200 · 404 · 422 · 502 |
| POST | `/candidaturas/{id}/followup/enviado` | Registra o follow-up como etapa | 200 · 404 |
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
- No colar vaga, um texto muito curto ou que não tem uma vaga retorna **422**.
- O site da empresa é limpo automaticamente (`https://www.empresa.com.br/carreiras` vira `empresa.com.br`). Um texto que não é site retorna **422**.
- O formato do follow-up aceita só `linkedin` ou `email`. Escrever o follow-up sem perfil preenchido, ou com um contato de outra candidatura, retorna **422** ou **404**.
- Erros das APIs externas (Gemini e Hunter.io) retornam **502** com uma mensagem clara.

---

## ✅ Requisitos do mini-projeto

- [x] README com o problema e o recurso principal
- [x] API FastAPI com CRUD do recurso (listar, buscar por id, criar, editar com PATCH, apagar)
- [x] Validação com Pydantic e status 201, 404 e 422
- [x] Banco SQLite com SQLAlchemy
- [x] Tela em React que lista, cria e apaga, consumindo a API
- [x] README com como rodar e como usei IA
- [x] **Bônus:** segundo recurso ligado por chave estrangeira (Etapas, e também Preparações e Contatos)
- [x] **Bônus:** editar pela tela (status, etapas, textos, perfil e tema)
- [ ] Bônus: deploy
- [x] **Bônus:** testes automáticos (56 testes com pytest)

---

## 🤖 Como usei IA

A IA entrou no projeto de dois jeitos.

### 1. Para construir o projeto
Usei o **Claude** para me ajudar a desenvolver os códigos:

- **Design:** criei protótipos das telas e a identidade visual com o claude, tentei da melhor maneira possivel não deixar o site com cara de IA.
- **Código:** Durante o projeto fui pedindo para que o claude me ajudasse com o código, então pedi para que ele gerasse códigos mais complexos em javascript e pedi para que ele fizesse comigo o frontend, ja que mexia com html, mas fui sempre entendendo o que estava sendo feito, e aprendendo bastante, conferi tudo manualmente, e pude aprender bastante enquanto desenvolvia.
- **Novas ideias:** as funções de colar vaga e de follow-up com contatos surgiram numa conversa com o meu monitor. Antes de implementar, fiz protótipos das telas com o Claude para testar as ideias.

### 2. Como funcionalidade do produto
O **Google Gemini** é usado em quatro lugares, sempre com a mesma regra: usar só as informações que o usuário deu, sem inventar.

- **Preparação para entrevista:** a API monta um *prompt* com a descrição da vaga e o texto da empresa colados pelo usuário. Nos testes, quando colei um texto de outra empresa, a IA percebeu e avisou, em vez de inventar. A resposta vem em JSON (resumo, requisitos, perguntas e o que destacar), é validada e salva no banco, para não gastar a cota da IA à toa.
- **Recomendações:** a IA lê o perfil e sugere títulos de cargo (sem inventar empresas nem vagas), e o próprio código transforma cada cargo em links de busca reais. Assim, nenhum link é inventado pela IA.
- **Colar vaga:** a IA recebe a página inteira da vaga, com menus e rodapé, e separa só a vaga principal. O que ela não encontra volta vazio, e o texto de cada campo é cortado no tamanho que o banco aceita.
- **Follow-up:** a IA escreve a mensagem para a pessoa escolhida, usando só o perfil do usuário e os dados da vaga. Se a pessoa trabalha com recrutamento, a mensagem pergunta sobre o processo; se não, pede que ela indique quem está conduzindo a vaga.
- Os **contatos nunca vêm da IA**: eles vêm do Hunter.io. A IA no plano grátis não pesquisa na internet e poderia inventar nomes e e-mails.
- Se a IA estiver sobrecarregada, a API tenta de novo automaticamente. Outros erros (chave inválida, cota) viram mensagens claras na tela.

---

## 🚀 Próximos passos

- **Captura automática:** uma extensão do Chrome que salva a vaga sozinha quando você se candidata no LinkedIn
- **Etapas pelos e-mails:** ler as confirmações e respostas das empresas e atualizar o processo sozinho
- Lembrete por e-mail quando o follow-up também ficar sem resposta
- Login, para cada pessoa ter as suas candidaturas, e deploy
- Simulador de entrevista por voz

---

Feito por **Pedro Ohashi Ramos** · Mini-projeto FullStack · 2026
