# TASKS & DIVISÃO OPERACIONAL — Finanças API

Este documento organiza a execução prática do projeto em **6 Fases Sequenciais** distribuídas entre até 3 desenvolvedores, garantindo código limpo, zero bloqueios de integração e produto pronto para uso imediato.


## Checklist de Execução por Fase

### Fase 1: Fundação, Banco de Dados e Ambiente 
- [x] **T1.1:** Estruturar pastas (`database/`, `middleware/`, `models/`, `routes/`, `utils/`, `docs/`).
- [x] **T1.2:** Configurar `package.json`, `.gitignore` e `.env.example`.
- [x] **T1.3:** Criar `database/schema.sql` com tabelas `usuarios`, `categorias`, `fontes_destinos` e `lancamentos` (MySQL 8.0.16+).
- [x] **T1.4:** Implementar `database/connection.js` com `mysql2/promise`, pool de conexões e `dateStrings: true`.

### Fase 2: Autenticação, Segurança e Isolamento 
- [x] **T2.1:** Implementar `utils/cpf.js` para validação algorítmica dos dígitos verificadores.
- [x] **T2.2:** Implementar `models/Usuario.js` com transação (`beginTransaction`) inserindo usuário + 9 categorias padrão + fonte `"Conta corrente"`.
- [x] **T2.3:** Configurar `middleware/auth.js` com `express-jwt` (HS256) injetando `req.auth.id`.
- [x] **T2.4:** Criar `routes/auth.js` (`POST /auth/cadastro`, `POST /auth/login`, `GET /auth/me`) com tratamento de `ER_DUP_ENTRY` (`409`).

### Fase 3: Cadastros Base — Categorias e Fontes/Destinos 
- [x] **T3.1:** Implementar `models/Categoria.js` e `routes/categorias.js` (`GET`, `POST`, `PUT`, `DELETE`) com filtro `?tipo=` e captura de `ER_ROW_IS_REFERENCED_2` (`409`).
- [x] **T3.2:** Implementar `models/FonteDestino.js` e `routes/fontesDestinos.js` exigindo `dia_fechamento`, `dia_vencimento` e `limite` quando `tipo === 'cartao_credito'`.

### Fase 4: Core Financeiro — Lançamentos e Parcelamento 
- [x] **T4.1:** Validar ownership de `categoriaId` e `fonteDestinoId` (`404` se não pertencer ao usuário) e compatibilidade de `tipo` (`400`).
- [x] **T4.2:** Implementar divisão de parcelas em centavos (resto na 1ª parcela), validação exclusiva para `cartao_credito` e gravação transacional com `crypto.randomUUID()` em `grupo_parcelamento`.
- [x] **T4.3:** Implementar `GET /lancamentos` paginado (`LIMIT 20`) com filtro padrão do mês atual e cálculo do objeto `resumo` (`entradas`, `saidas`, `saldo`).
- [x] **T4.4:** Implementar `DELETE /lancamentos/:id` com suporte a `?todasParcelas=true`.

### Fase 5: Relatórios e Motor de Faturas 
- [x] **T5.1:** Implementar `GET /relatorios/por-categoria` (RF7) com comparativo contra o período anterior equivalente e conversão `Number()`.
- [x] **T5.2:** Implementar `GET /relatorios/por-fonte-destino` (RF8) consolidando entradas, saídas e saldo de contas.
- [x] **T5.3:** Implementar `utils/faturas.js` e `GET /relatorios/faturas` (RF9) operando em UTC para projetar faturas vigentes/futuras, `limiteUtilizado` e `limiteDisponivel`.

### Fase 6: Saúde Financeira & Seed de Produto 
- [x] **T6.1:** Implementar `GET /saude-financeira` (RF10) com indicadores de Taxa de Poupança, Comprometimento de Faturas e Regra 50/30/20 + alertas práticos.
- [x] **T6.2:** Criar `database/seed.sql` com 2 usuários, 3 meses de histórico, cartão de crédito e compra parcelada em 10x pronta para uso.

### Fase 7: Separação Backend/Frontend, Interface Web, Prisma, Swagger e Testes
- [x] **T7.1:** Separar logicamente o projeto em `backend/` (API Express) e `frontend/` (Next.js 14 App Router + CLI).
- [x] **T7.2:** Construir frontend em Next.js 14, TypeScript Strict, Tailwind CSS, Zod e Atomic Design seguindo o style guide Waka Waka (`#edeae4` / `#28282a`).
- [x] **T7.3:** Conectar todas as telas (`login`, `cadastro`, `dashboard`, `lancamentos`, `faturas`, `categorias`, `fontes-destinos`, `saude-financeira`) com CRUD completo (`GET`, `POST`, `DELETE`) e relatórios analíticos.
- [x] **T7.4:** Configurar Prisma (`prisma/schema.prisma`, `prisma.config.ts`) e `prisma/seed.js` com 2 perfis de acesso rápido (`demo@financas.com` e `admin@financas.com`).
- [x] **T7.5:** Implementar documentação OpenAPI 3.0 via Swagger (`/api-docs`) e handler `404` no backend.
- [x] **T7.6:** Criar bateria de testes automatizados (`tests/api.test.js` com Jest + Supertest) e `README.md` simplificado por fases.
