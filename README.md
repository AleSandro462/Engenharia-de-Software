# VetCare - Sistema de Gestão para Clínica Veterinária

Projeto da disciplina de Engenharia de Software - Instituto de Computação, Universidade Federal da Bahia (UFBA).

O VetCare é um sistema web para gerenciar o dia a dia de uma clínica veterinária: tutores, animais, profissionais, agenda, atendimentos, prontuários e financeiro.

> Documento de requisitos: versão 01.00, responsável Dra. Larissa Barbosa Leôncio Pinheiro.

---

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Front-end | Angular 22 (componentes standalone, signals) |
| Back-end | Python 3.11 + FastAPI |
| Banco de dados | SQLite, via SQLAlchemy |
| Servidor | Uvicorn |

---

## Estrutura do repositório

```
Engenharia-de-Software/
├── src/                 # Front-end (Angular)
│   └── app/
│       ├── guards/      # Proteção de rotas por perfil
│       ├── layout/      # Layout principal (sidebar e header)
│       ├── pages/       # Login, cadastro, recuperação de senha, dashboard
│       ├── services/    # Comunicação com a API (auth, tutor, veterinário)
│       └── sessoes/     # Telas do sistema (tutores, agenda, veterinários...)
├── backend/             # Back-end (FastAPI)
│   └── app/
│       ├── routers/     # Rotas da API
│       ├── schemas/     # Validação dos dados (Pydantic)
│       ├── models.py    # Tabelas do banco (SQLAlchemy)
│       └── database.py  # Conexão com o banco
├── package.json
└── README.md
```

---

## Como executar

### Pré-requisitos

- [Node.js](https://nodejs.org/) (versão LTS) e npm
- [Angular CLI](https://angular.dev/tools/cli): `npm install -g @angular/cli`
- [Python 3.11+](https://www.python.org/downloads/)
- [Git](https://git-scm.com/)

### 1. Clonar o repositório

```bash
git clone https://github.com/AleSandro462/Engenharia-de-Software.git
cd Engenharia-de-Software
```

### 2. Back-end

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload
```

- A API sobe em `http://localhost:8000`.
- A documentação interativa (Swagger) fica em `http://localhost:8000/docs`.
- O banco `vetcare.db` é criado automaticamente na primeira execução.

> Se o `main.py` estiver dentro de `app/`, use `python -m uvicorn app.main:app --reload`.
> No Linux/macOS, ative o ambiente com `source .venv/bin/activate`.
> Se o PowerShell bloquear a ativação, rode antes: `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`.

### 3. Front-end

Em outro terminal, na raiz do projeto (onde está o `package.json`):

```bash
npm install
ng serve
```

O sistema abre em `http://localhost:4200`.

> O `npm install` e a criação do `.venv` só precisam ser feitos uma vez por clone (e de novo se o `package.json` ou o `requirements.txt` mudarem).

---

## Perfis de acesso

| Perfil | Como é criado | Acesso |
|---|---|---|
| Administrador | Criado automaticamente na primeira execução (`admin@vetcare.com` / `321321`) ou promovido por outro administrador | Todas as telas, inclusive Usuários |
| Recepcionista | Perfil padrão de quem se cadastra | Todas as telas, exceto Usuários |
| Veterinário | Automático quando o e-mail já está cadastrado na tela de Veterinários (ADR 07) | Apenas Agenda, Atendimentos, Prontuários e Vacinação |

- O cadastro nunca cria administrador. Só um administrador pode mudar o perfil de alguém, pela tela Usuários.
- O perfil Veterinário exige um veterinário cadastrado com o mesmo e-mail.
- O sistema não deixa excluir nem rebaixar o único administrador, e a tela não deixa o usuário logado excluir a própria conta.
- As credenciais da conta de administrador ficam definidas no `main.py` do back-end. Altere a senha padrão antes de usar o sistema fora do ambiente de desenvolvimento.
- As senhas são armazenadas com hash e salt (PBKDF2), nunca em texto puro.

### Autenticação e permissões (REQ 02)

- O login devolve um **token de acesso** no formato JWT (HS256), válido por **8 horas**. O front guarda o token e o envia no cabeçalho `Authorization: Bearer <token>` de toda chamada à API.
- Toda rota da API exige token, exceto o login e o cadastro (`POST /usuarios/`). Sem token, ou com token vencido ou adulterado, a API responde **401** e o front volta para a tela de login.
- A cada requisição o back-end confere o usuário no banco. Excluir um usuário ou trocar o perfil dele vale na hora, sem esperar o token vencer.
- A chave que assina os tokens é gerada na primeira execução e fica em `backend/.jwt_secret`, fora do Git. Em produção, defina a variável de ambiente `VETCARE_SECRET_KEY`.
- O back-end aplica as mesmas regras de perfil do menu. Um perfil sem permissão recebe **403**:

| Módulo da API | Leitura | Escrita (criar, alterar, excluir) |
|---|---|---|
| `/usuarios` (gestão) | Administrador | Administrador |
| `/tutores`, `/veterinarios` | Todos | Administrador e Recepcionista |
| `/consultas`, `/prontuarios` | Todos | Todos |
| `/atendimentos`, `/prescricoes` | Todos | Veterinário |
| `/pagamentos` | Administrador e Recepcionista | Administrador e Recepcionista |
| `/vacinas` | Todos | Todos |
| `/relatorios` | Administrador e Recepcionista | Administrador e Recepcionista |

---

## Requisitos funcionais

Levantamento feito a partir do código em 01/12/2026: **15 concluídos, 1 parcial e 1 pendente** de 17 (os REQ 12 e 17 foram implementados depois, ainda sem teste em execução).

| REQ | Requisito | Prioridade | Situação | O que falta |
|---|---|---|---|---|
| 01 | Manter Usuário | Alta | ✅ Concluído | — |
| 02 | Autenticar Usuário | Alta | ✅ Concluído | — |
| 03 | Recuperar Senha | Média | ✅ Concluído | — (o envio do e-mail é simulado no terminal do back-end) |
| 04 | Manter Tutor | Alta | ✅ Concluído | — |
| 05 | Manter Animal | Alta | ✅ Concluído | — |
| 06 | Manter Veterinário | Alta | ✅ Concluído | — |
| 07 | Agendar Consulta | Alta | ✅ Concluído | — |
| 08 | Cancelar Consulta | Alta | ✅ Concluído | — |
| 09 | Consultar Agenda | Alta | ✅ Concluído | — (visões Dia, Semana e Mês, com filtro por veterinário) |
| 10 | Registrar Atendimento | Alta | ✅ Concluído | — (diagnóstico, procedimentos e observações, registrados só pelo veterinário; o registro aparece no prontuário) |
| 11 | Manter Prontuário | Alta | ✅ Concluído | — (histórico com diagnóstico, observações, procedimentos e prescrições) |
| 12 | Registrar Vacinação | Média | ✅ Concluído | — (tela Vacinação com tipo da vacina, data de aplicação e previsão da próxima dose; mostra se a dose está em dia, vence em breve ou atrasada) |
| 13 | Emitir Prescrição | Média | ✅ Concluído | — |
| 14 | Registrar Pagamento | Alta | 🟡 Parcial | O pagamento está preso a uma consulta (um por consulta). Falta registrar pagamento de procedimento avulso |
| 15 | Dashboard Financeiro | Média | ✅ Concluído | — (valores recebidos e atendimentos por período, com dados reais) |
| 16 | Notificar Tutor | Média | ❌ Pendente | Tudo: avisos de consultas agendadas e de vacinas. O sino do cabeçalho mostra um número fixo |
| 17 | Gerar Relatórios Gerenciais | Média | ✅ Concluído | — (atendimentos, animais cadastrados, consultas, vacinas e financeiro, com filtro por período e exportação em CSV) |

Para a entrega final, a meta de 80% exige 14 de 17 requisitos concluídos.

### Recuperação de senha (REQ 03)

1. Na tela de login, o usuário clica em **Esqueci minha senha** e informa o e-mail.
2. O sistema gera um link de recuperação que vale **30 minutos** e só pode ser usado **uma vez**. O banco guarda apenas o hash do token, nunca o token em si.
3. O envio do e-mail é **simulado**: o link aparece no terminal onde o back-end está rodando, por exemplo:
   ```
   [RECUPERAÇÃO DE SENHA] Para: ana@exemplo.com
   Link (vale 30 minutos, uso único): http://localhost:4200/redefinir-senha?token=...
   ```
4. O usuário abre o link, digita e confirma a nova senha, e volta ao login.

- A resposta é a mesma para e-mails cadastrados e não cadastrados, para não revelar quais e-mails existem.
- Um pedido novo invalida os links anteriores do mesmo usuário.
- Para gerar links com outro endereço do front, defina a variável `VETCARE_FRONTEND_URL`.

---

## Principais rotas da API

Todas exigem `Authorization: Bearer <token>`, exceto as marcadas como públicas.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/usuarios/login` | Login, devolve o token (pública) |
| POST | `/usuarios/` | Cadastrar usuário (pública) |
| POST | `/usuarios/recuperar-senha` | Pedir o link de recuperação de senha (pública) |
| POST | `/usuarios/redefinir-senha` | Definir a nova senha com o token do link (pública) |
| GET | `/usuarios/me` | Dados do usuário logado |
| GET | `/usuarios/` | Listar usuários (administrador) |
| GET / PUT / DELETE | `/usuarios/{id}` | Consultar, alterar e excluir usuário (administrador) |
| GET / POST | `/tutores/` | Listar e cadastrar tutores |
| GET / PUT / DELETE | `/tutores/{id}` | Consultar, alterar e excluir tutor |
| POST | `/tutores/{id}/animais` | Adicionar animal a um tutor |
| PUT / DELETE | `/tutores/{id}/animais/{animal_id}` | Alterar e remover animal |
| GET / POST | `/veterinarios/` | Listar e cadastrar veterinários |
| PUT / DELETE | `/veterinarios/{id}` | Alterar e excluir veterinário |
| GET / POST | `/consultas/` | Listar (por período, veterinário e status) e agendar consultas |
| GET | `/consultas/{id}` | Detalhes de uma consulta |
| PATCH | `/consultas/{id}/cancelar` | Cancelar consulta com motivo |
| POST | `/atendimentos/` | Registrar atendimento (veterinário) |
| GET | `/prontuarios/animais` e `/prontuarios/animais/{id}` | Buscar animais e ver o prontuário |
| GET / POST | `/prescricoes/` | Listar e emitir prescrições |
| GET / POST | `/vacinas/` | Listar (por animal ou doses próximas) e registrar vacinas |
| GET / DELETE | `/vacinas/{id}` | Consultar e remover registro de vacina |
| GET | `/relatorios/gerencial` | Relatório gerencial, com `inicio` e `fim` opcionais |
| GET | `/pagamentos/dashboard` | Dados do dashboard financeiro |
| GET / POST | `/pagamentos/` | Listar e registrar pagamentos |
| PATCH | `/pagamentos/{id}/quitar` | Quitar pagamento |

A lista completa e atualizada está no Swagger: `http://localhost:8000/docs`. Para testar por lá, faça o login, copie o `access_token` e cole no botão **Authorize**.

---

## Limitações conhecidas

- O envio de e-mail (recuperação de senha e notificações) ainda não é real.
- Trocar a senha pela recuperação não encerra sessões já abertas em outros navegadores: os tokens emitidos antes continuam valendo até expirar (8 horas).
- Não há limite de pedidos de recuperação por e-mail ou por tempo.
- Para se cadastrar como veterinário, o e-mail precisa estar na tela Veterinários (ADR 07), mas o CRMV não é verificado em nenhum órgão oficial.
- O token não tem renovação automática: depois de 8 horas é preciso entrar de novo. Também não há "sair de todos os dispositivos" nem revogação antes do prazo, além da exclusão do usuário.
- Excluir um tutor apaga os animais dele, mas pode deixar consultas, atendimentos e pagamentos sem vínculo (o SQLite não aplica as chaves estrangeiras por padrão).
- Os status de consulta "confirmada" e "em atendimento" aparecem na agenda, mas nenhuma rota leva a consulta para eles.

---

## Fluxo de trabalho em equipe

Não fazemos commits direto na `main`. Cada tarefa tem uma branch e entra por Pull Request.

```bash
git checkout main
git pull
git checkout -b feature/nome-da-tarefa

# ...trabalhar...

git add .
git commit -m "descrição do que mudou"
git push -u origin feature/nome-da-tarefa
```

Depois, abrir o Pull Request no GitHub (`base: main` <- `compare: feature/nome-da-tarefa`) e pedir revisão a outra pessoa da equipe.

> Os arquivos `.venv/`, `node_modules/`, `__pycache__/` e `vetcare.db` não vão para o repositório (estão no `.gitignore`).

---

## Equipe

| Nomes | 
|Caio porto|Lucas cerqueira|José medina | Alessandro libertador


---

## Licença

Projeto acadêmico, desenvolvido para fins didáticos.
