# 🏛️ Architecture Decision Records (ADR) — Finanças API

Este documento registra as decisões arquiteturais e técnicas fundamentais do produto para garantir simplicidade operacional, integridade financeira e segurança multi-usuário.

---

## ADR-001: Uso de `mysql2/promise` com Pool de Conexões e `dateStrings: true`
* **Status:** Aceito
* **Contexto:** O driver padrão do MySQL converte colunas `DATE` (`YYYY-MM-DD`) em objetos `Date` do JavaScript aplicando o fuso horário local do servidor, o que frequentemente desloca datas em -1 dia (ex: `2026-05-01` vira `2026-04-30T21:00:00.000Z`).
* **Decisão:** Utilizar `mysql2/promise` configurado com `createPool` e a flag `dateStrings: true`.
* **Consequências:**
  * Todas as colunas `DATE` retornam exatamente como strings `YYYY-MM-DD` do banco.
  * Suporte nativo a `async/await` e aquisição dedicada de conexões (`pool.getConnection()`) para transações ACID (`beginTransaction`, `commit`, `rollback`).

---

## ADR-002: Isolamento Multi-Tenant Determinístico via Token JWT (`req.auth.id`)
* **Status:** Aceito
* **Contexto:** Em APIs financeiras, aceitar `usuario_id` no corpo da requisição (`req.body`) ou parâmetros de rota abre brecha crítica para **IDOR** (Insecure Direct Object Reference - OWASP A01).
* **Decisão:** O middleware `express-jwt` valida o Bearer Token e popula `req.auth.id`. Toda query SQL (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) filtra obrigatoriamente por `usuario_id = req.auth.id`.
* **Consequências:**
  * Quando um usuário tenta acessar, editar ou excluir um registro cujo `id` pertence a outro usuário, a query retorna 0 linhas afetadas/encontradas e a API responde com `HTTP 404 (Não encontrado)` em vez de `403`, evitando enumeração de IDs.

---

## ADR-003: Aritmética de Parcelamento em Centavos Inteiros e Transação Atômica
* **Status:** Aceito
* **Contexto:** Dividir valores monetários em ponto flutuante (ex: `R$ 100,00 / 3 = 33.3333...`) gera perda de centavos na soma total (`33.33 * 3 = 99.99`). Além disso, falhas no meio da inserção de 10 parcelas não podem deixar o banco inconsistente.
* **Decisão:**
  1. Converter o valor total para centavos inteiros: `Math.round(valor * 100)`.
  2. Calcular a parcela base: `Math.floor(totalCentavos / parcelas)`.
  3. Alocar o resto (`totalCentavos - (parcelaBase * parcelas)`) integralmente na **1ª parcela**.
  4. Executar todos os `INSERT`s dentro de uma única transação MySQL vinculada por um `grupo_parcelamento` (`UUID v4`).
* **Consequências:** A soma das parcelas no banco é 100% idêntica ao valor total da compra, e todas as parcelas nascem juntas ou nenhuma é gravada.

---

## ADR-004: Motor de Competência de Faturas em UTC Estrito
* **Status:** Aceito
* **Contexto:** O fechamento de faturas de cartão de crédito depende da comparação entre o dia da compra e o `dia_fechamento` do cartão, além do incremento de meses para parcelas subsequentes.
* **Decisão:** Toda manipulação de datas no motor de faturas (`utils/faturas.js`) utiliza métodos `Date.UTC` (`getUTCFullYear`, `getUTCMonth`, `getUTCDate`).
* **Consequências:** Compras realizadas no dia do fechamento ou posterior são alocadas de forma determinística na fatura correta, independentemente do timezone onde o servidor Node.js esteja hospedado.

---

## ADR-005: Tratamento Semântico de Erros Nativos do MySQL
* **Status:** Aceito
* **Contexto:** Realizar múltiplos `SELECT`s prévios apenas para verificar duplicidade ou vínculos de chave estrangeira adiciona latência desnecessária e sofre de condições de corrida (*race conditions*).
* **Decisão:** Delegar a integridade às constraints do MySQL 8.0+ e interceptar os códigos de erro nativos na camada de rota/model:
  * `ER_DUP_ENTRY` (`errno 1062`) -> Traduzido para `HTTP 409 Conflict` identificando a constraint violada (`uq_usuarios_cpf`, `uq_usuarios_email`, `uq_categorias_usuario_nome_tipo`, etc.).
  * `ER_ROW_IS_REFERENCED_2` (`errno 1451`) -> Traduzido para `HTTP 409 Conflict` ao tentar excluir categorias ou fontes/destinos que já possuem lançamentos financeiros atrelados.

## ADR-004: Separacao Backend/Frontend, Next.js App Router e Style Guide Waka Waka
- **Decisao:** Separar o projeto em `backend/` (Express + MySQL/Prisma + Swagger) e `frontend/` (Next.js 14 App Router + TypeScript Strict + Zod + Tailwind CSS), utilizando proxy `/api/*` no `next.config.js` para a porta `3333` e autenticacao via cookie (sem `localStorage`).
- **Design System:** Aplicado o padrao monocromatico (`#edeae4` Bone Paper, `#28282a` Ink Black, `0px` border-radius, botoes outlined).

## ADR-005: Prisma Schema, Seed e Testes Automatizados
- **Decisao:** Mapeado o schema MySQL em `prisma/schema.prisma` (`prisma.config.ts` no Prisma 7), criado `prisma/seed.js` via `mysql2/promise` com 2 perfis de acesso rapido (`demo@financas.com` e `admin@financas.com`) e bateria de testes Jest + Supertest em `tests/api.test.js`.
