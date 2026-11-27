# Financas API

Sistema de gestao financeira pessoal com motor de faturas de cartao de credito, controle de parcelamentos e diagnostico de saude financeira.

## Arquitetura do Projeto

O projeto e dividido em duas camadas independentes:

- **Backend (`backend/`)**: API REST em Node.js com Express, autenticacao JWT (`express-jwt` e `jsonwebtoken`), hashing de senhas com `bcrypt`, conexao MySQL (`backend/prisma/connection.js`), schema e seed em Prisma (`backend/prisma/`) e documentacao OpenAPI 3.0 via Swagger (`/api-docs`).
- **Frontend (`frontend/`)**: Aplicacao web em Next.js 14 (App Router), TypeScript Strict, Tailwind CSS e validacao de formularios com Zod, organizada em Atomic Design (`atoms`, `molecules`, `organisms`, `app`).
- **Testes (`tests/`)**: Bateria de testes automatizados com Jest e Supertest.

## Como Executar

### 1. Banco de Dados e Seed

Configure as variaveis de ambiente no arquivo `.env` na raiz de `projects/financas-api/`.

```bash
cd projects/financas-api
npm run prisma:migrate
npm run prisma:seed
```

Perfis criados pelo seed para acesso rapido:
- `demo@financas.com` / `123456`
- `admin@financas.com` / `123456`

### 2. Backend

```bash
cd projects/financas-api
npm run dev
```

- API disponivel em: `http://localhost:3333`
- Documentacao Swagger disponivel em: `http://localhost:3333/api-docs`

### 3. Frontend

```bash
cd projects/financas-api/frontend
npm run dev
```

- Interface web disponivel em: `http://localhost:3001`

### 4. Testes Automatizados e Validacao

```bash
cd projects/financas-api
npm test

cd frontend
npm run type-check
npm run build
```

## Endpoints por Fases

### Fase 1 - Infraestrutura e Documentacao

| Metodo | Endpoint | Descricao | Exemplo |
|---|---|---|---|
| `GET` | `/` | Catalogo resumido da API | `curl http://localhost:3333/` |
| `GET` | `/health` | Healthcheck do servico | `curl http://localhost:3333/health` |
| `GET` | `/api-docs` | Interface Swagger UI | `http://localhost:3333/api-docs` |

### Fase 2 - Autenticacao (JWT)

| Metodo | Endpoint | Descricao | Exemplo |
|---|---|---|---|
| `POST` | `/auth/cadastro` | Cadastro de novo usuario | `curl -X POST http://localhost:3333/auth/cadastro -H "Content-Type: application/json" -d '{"nome":"Novo","email":"novo@financas.com","cpf":"33333333333","senha":"123456"}'` |
| `POST` | `/auth/login` | Autenticacao e emissao de token JWT | `curl -X POST http://localhost:3333/auth/login -H "Content-Type: application/json" -d '{"email":"demo@financas.com","senha":"123456"}'` |
| `GET` | `/auth/me` | Dados do usuario autenticado | `curl -H "Authorization: Bearer <TOKEN>" http://localhost:3333/auth/me` |

### Fase 3 - Cadastros Base (Protegidos)

| Metodo | Endpoint | Descricao | Exemplo |
|---|---|---|---|
| `GET` | `/categorias` | Listar categorias | `curl -H "Authorization: Bearer <TOKEN>" http://localhost:3333/categorias` |
| `POST` | `/categorias` | Criar categoria | `curl -X POST http://localhost:3333/categorias -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{"nome":"Mercado","tipo":"saida"}'` |
| `PUT` | `/categorias/:id` | Atualizar categoria | `curl -X PUT http://localhost:3333/categorias/1 -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{"nome":"Supermercado","tipo":"saida"}'` |
| `DELETE` | `/categorias/:id` | Remover categoria | `curl -X DELETE -H "Authorization: Bearer <TOKEN>" http://localhost:3333/categorias/1` |
| `GET` | `/fontes-destinos` | Listar contas e cartoes | `curl -H "Authorization: Bearer <TOKEN>" http://localhost:3333/fontes-destinos` |
| `POST` | `/fontes-destinos` | Criar conta ou cartao | `curl -X POST http://localhost:3333/fontes-destinos -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{"nome":"Cartao","tipo":"cartao_credito","dia_fechamento":6,"dia_vencimento":10,"limite":5000}'` |
| `PUT` | `/fontes-destinos/:id` | Atualizar conta ou cartao | `curl -X PUT http://localhost:3333/fontes-destinos/1 -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{"nome":"Conta Atualizada","tipo":"conta"}'` |
| `DELETE` | `/fontes-destinos/:id` | Remover conta ou cartao | `curl -X DELETE -H "Authorization: Bearer <TOKEN>" http://localhost:3333/fontes-destinos/1` |

### Fase 4 - Movimentacoes Financeiras (Protegidos)

| Metodo | Endpoint | Descricao | Exemplo |
|---|---|---|---|
| `GET` | `/lancamentos` | Listar lancamentos | `curl -H "Authorization: Bearer <TOKEN>" http://localhost:3333/lancamentos` |
| `POST` | `/lancamentos` | Registrar entrada ou saida | `curl -X POST http://localhost:3333/lancamentos -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{"descricao":"Compra","valor":300,"tipo":"saida","data":"2026-11-26","categoria_id":1,"fonte_destino_id":2,"total_parcelas":3}'` |
| `PUT` | `/lancamentos/:id` | Atualizar lancamento | `curl -X PUT http://localhost:3333/lancamentos/1 -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{"descricao":"Compra Editada","valor":350}'` |
| `DELETE` | `/lancamentos/:id` | Remover lancamento | `curl -X DELETE -H "Authorization: Bearer <TOKEN>" http://localhost:3333/lancamentos/1` |

### Fase 5 - Inteligencia e Relatorios (Protegidos)

| Metodo | Endpoint | Descricao | Exemplo |
|---|---|---|---|
| `GET` | `/relatorios/por-categoria` | Totais por categoria | `curl -H "Authorization: Bearer <TOKEN>" "http://localhost:3333/relatorios/por-categoria?inicio=2026-11-01&fim=2026-11-30"` |
| `GET` | `/relatorios/por-fonte-destino` | Totais por conta/cartao | `curl -H "Authorization: Bearer <TOKEN>" "http://localhost:3333/relatorios/por-fonte-destino?inicio=2026-11-01&fim=2026-11-30"` |
| `GET` | `/relatorios/faturas` | Projecao de faturas de cartao | `curl -H "Authorization: Bearer <TOKEN>" "http://localhost:3333/relatorios/faturas?meses=3"` |
| `GET` | `/saude-financeira` | Score e diagnostico mensal | `curl -H "Authorization: Bearer <TOKEN>" "http://localhost:3333/saude-financeira?mes=2026-11"` |

