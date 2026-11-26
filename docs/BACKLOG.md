# 📋 BACKLOG DO PRODUTO — Finanças Pessoais & Motor de Faturas API

## Visão do Produto
API RESTful multi-usuário para gestão financeira pessoal, controle rigoroso de fluxo de caixa (contas e cartões de crédito), motor de parcelamento em centavos sem erro de arredondamento, previsão de faturas futuras e diagnóstico de saúde financeira.

---

## Épicos & Requisitos Funcionais (Backlog Priorizado)

### ÉPICO 1: Identidade, Segurança & Onboarding Automático
| ID | Requisito | Prioridade | Critério de Pronto (DoD) |
|---|---|---|---|
| **RF1** | **Cadastro de Usuário com Onboarding Transacional** (`POST /auth/cadastro`) | P0 | Valida CPF (dígitos verificadores), normaliza e-mail e CPF, aplica hash bcrypt (custo 10). Cria em transação única: o usuário, as 9 categorias padrão (entradas/saídas) e a fonte `"Conta corrente"`. Retorna `409` para CPF ou e-mail duplicado. |
| **RF2** | **Autenticação JWT & Perfil** (`POST /auth/login`, `GET /auth/me`) | P0 | Autentica via e-mail/senha, emite JWT com `{ id, nome, email }` válido por `1h`. Rota `/auth/me` retorna os dados cadastrais sem `senha_hash`. |
| **RF3** | **Isolamento Multi-Tenant Estrito** | P0 | Middleware `express-jwt` injeta `req.auth.id`. Nenhuma rota aceita `usuario_id` via body/query/params. Acesso a recursos de terceiros retorna `404`. |

---

### ÉPICO 2: Cadastros Base (Categorias & Fontes/Destinos)
| ID | Requisito | Prioridade | Critério de Pronto (DoD) |
|---|---|---|---|
| **RF4** | **Gestão de Categorias** (`/categorias`) | P0 | CRUD completo isolado por usuário. Suporta filtro `?tipo=entrada\|saida`. Impede nomes duplicados no mesmo tipo (`409`) e bloqueia exclusão caso existam lançamentos vinculados (`409` amigável via FK). |
| **RF5** | **Gestão de Fontes e Destinos** (`/fontes-destinos`) | P0 | CRUD completo para tipos `conta`, `cartao_credito`, `dinheiro`, `outros`. Se `tipo === 'cartao_credito'`, exige `dia_fechamento` (1–31), `dia_vencimento` (1–31) e `limite` (> 0). Bloqueia exclusão com lançamentos vinculados (`409`). |

---

### ÉPICO 3: Core Transacional & Motor de Parcelamento
| ID | Requisito | Prioridade | Critério de Pronto (DoD) |
|---|---|---|---|
| **RF6.1** | **Criação de Lançamentos e Parcelamento** (`POST /lancamentos`) | P0 | Valida ownership de categoria e fonte/destino (`404`) e compatibilidade de tipo (`400`). Compras parceladas (`parcelas > 1`) só são permitidas em `cartao_credito`. Divide valor em centavos jogando eventual diferença na 1ª parcela, agrupa via UUID (`grupo_parcelamento`) e grava em transação SQL. |
| **RF6.2** | **Listagem Paginada com Resumo** (`GET /lancamentos`) | P0 | Filtro padrão para o mês vigente, filtros por data, tipo, categoria e fonte/destino. Paginação (`LIMIT 20`) + objeto `resumo` (`entradas`, `saidas`, `saldo`) do período filtrado. |
| **RF6.3** | **Edição e Exclusão Individual ou em Lote** (`PUT`, `DELETE /lancamentos/:id`) | P1 | Permite excluir parcela única ou todas as parcelas do mesmo `grupo_parcelamento` quando `?todasParcelas=true`. |

---

### ÉPICO 4: Inteligência Analítica & Previsão de Faturas
| ID | Requisito | Prioridade | Critério de Pronto (DoD) |
|---|---|---|---|
| **RF7** | **Relatório por Categoria com Comparativo** (`GET /relatorios/por-categoria`) | P1 | Soma valores agrupados por categoria no intervalo `inicio..fim`, calcula percentual de participação e variação percentual contra o período anterior equivalente. |
| **RF8** | **Relatório por Fonte/Destino** (`GET /relatorios/por-fonte-destino`) | P1 | Consolida entradas, saídas e saldo líquido das contas e cartões no período. |
| **RF9** | **Motor de Faturas de Cartão** (`GET /relatorios/faturas`) | P1 | Calcula a competência (`AAAA-MM`) de cada lançamento com base no `dia_fechamento` em UTC, projeta faturas vigentes/futuras (padrão 3 meses) e informa `limiteUtilizado` e `limiteDisponivel`. |
| **RF10** | **Diagnóstico de Saúde Financeira** (`GET /saude-financeira`) | P2 | Calcula taxa de poupança, comprometimento de renda com faturas futuras, distribuição 50/30/20 e emite recomendações acionáveis em JSON. |


