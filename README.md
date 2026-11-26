# Financas API

Sistema de gestao financeira pessoal com motor de faturas de cartao de credito, controle de parcelamentos e diagnostico de saude financeira.

## Arquitetura do Projeto

O projeto e dividido em duas camadas independentes:

- **Backend (`backend/`)**: API REST em Node.js com Express, autenticacao JWT (`express-jwt` e `jsonwebtoken`), hashing de senhas com `bcrypt`, conexao MySQL (`mysql2`), schema mapeado em Prisma (`prisma/schema.prisma`) e documentacao OpenAPI 3.0 via Swagger (`/api-docs`).
- **Frontend (`frontend/`)**: Aplicacao web em Next.js 14 (App Router), TypeScript Strict, Tailwind CSS e validacao de formularios com Zod, organizada em Atomic Design (`atoms`, `molecules`, `organisms`, `app`).
- **Testes (`tests/`)**: Bateria de testes automatizados com Jest e Supertest.

## Como Executar

### 1. Banco de Dados e Seed

Configure as variaveis de ambiente no arquivo `.env` na raiz de `projects/financas-api/`.

```bash
cd projects/financas-api
npm run db:setup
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
- `GET /` - Catalogo resumido da API
- `GET /health` - Healthcheck do servico
- `GET /api-docs` - Interface Swagger UI (OpenAPI 3.0)

Exemplo: `curl http://localhost:3333/health`

### Fase 2 - Autenticacao (JWT)
- `POST /auth/cadastro` - Cadastro de novo usuario
- `POST /auth/login` - Autenticacao e emissao de token JWT
- `GET /auth/me` - Dados do usuario autenticado (protegido)

Exemplo: `curl -X POST http://localhost:3333/auth/login -H "Content-Type: application/json" -d '{"email":"demo@financas.com","senha":"123456"}'`

### Fase 3 - Cadastros Base (Protegidos)
- `GET /categorias` - Listar categorias (`entrada` / `saida`)
- `POST /categorias` - Criar categoria
- `PUT /categorias/:id` - Atualizar categoria
- `DELETE /categorias/:id` - Remover categoria
- `GET /fontes-destinos` - Listar contas, cartoes de credito, dinheiro e outros
- `POST /fontes-destinos` - Criar conta ou cartao (para `cartao_credito` exige `dia_fechamento`, `dia_vencimento` e `limite`)
- `PUT /fontes-destinos/:id` - Atualizar conta ou cartao
- `DELETE /fontes-destinos/:id` - Remover conta ou cartao

Exemplo: `curl -X POST http://localhost:3333/categorias -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{"nome":"Mercado","tipo":"saida"}'`

### Fase 4 - Movimentacoes Financeiras (Protegidos)
- `GET /lancamentos` - Listar lancamentos
- `POST /lancamentos` - Registrar entrada ou saida (com suporte a `total_parcelas`)
- `PUT /lancamentos/:id` - Atualizar lancamento
- `DELETE /lancamentos/:id` - Remover lancamento

Exemplo: `curl -X POST http://localhost:3333/lancamentos -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{"descricao":"Compra","valor":300,"tipo":"saida","data":"2026-11-26","categoria_id":1,"fonte_destino_id":2,"total_parcelas":3}'`

### Fase 5 - Inteligencia e Relatorios (Protegidos)
- `GET /relatorios/por-categoria?inicio=YYYY-MM-DD&fim=YYYY-MM-DD` - Totais agrupados por categoria
- `GET /relatorios/por-fonte-destino?inicio=YYYY-MM-DD&fim=YYYY-MM-DD` - Totais agrupados por conta/cartao
- `GET /relatorios/faturas?meses=3` - Projecao de faturas futuras de cartao de credito e limite disponivel
- `GET /saude-financeira?mes=YYYY-MM` - Score de saude financeira, taxa de poupanca, regra 50/30/20 e alertas

Exemplo: `curl -H "Authorization: Bearer <TOKEN>" "http://localhost:3333/relatorios/faturas?meses=3"`

