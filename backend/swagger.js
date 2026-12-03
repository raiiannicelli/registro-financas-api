const auth = [{ bearerAuth: [] }];

const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'integer', example: 1 },
};

const periodoParams = [
  { name: 'inicio', in: 'query', schema: { type: 'string', example: '2026-11-01' } },
  { name: 'fim', in: 'query', schema: { type: 'string', example: '2026-11-30' } },
];

const tipoEntradaSaida = {
  name: 'tipo',
  in: 'query',
  schema: { type: 'string', enum: ['entrada', 'saida'] },
};

const jsonBody = (ref) => ({
  required: true,
  content: { 'application/json': { schema: { $ref: `#/components/schemas/${ref}` } } },
});

const r = (code, description) => ({ [code]: { description } });

const crudResponses = {
  ...r(400, 'Dados invalidos'),
  ...r(401, 'Token ausente ou invalido'),
  ...r(404, 'Nao encontrado'),
};

module.exports = {
  openapi: '3.0.0',
  info: {
    title: 'Financas API',
    version: '1.1.0',
    description:
      'API de Gestao Financeira Pessoal, Motor de Faturas e Saude Financeira.\n\n' +
      '**Como testar:** 1) POST /auth/login → copie o `token`; 2) clique em **Authorize** e cole o token; 3) use as demais rotas.',
  },
  servers: [{ url: 'http://localhost:3333' }],
  tags: [
    { name: 'Infra' },
    { name: 'Auth' },
    { name: 'Categorias' },
    { name: 'Fontes/Destinos' },
    { name: 'Lancamentos' },
    { name: 'Relatorios' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Cadastro: {
        type: 'object',
        required: ['nome', 'email', 'cpf', 'senha'],
        properties: {
          nome: { type: 'string', example: 'Novo Usuario' },
          email: { type: 'string', example: 'novo@financas.com' },
          cpf: { type: 'string', example: '33333333333' },
          senha: { type: 'string', example: '123456' },
        },
      },
      Login: {
        type: 'object',
        required: ['email', 'senha'],
        properties: {
          email: { type: 'string', example: 'demo@financas.com' },
          senha: { type: 'string', example: '123456' },
        },
      },
      Categoria: {
        type: 'object',
        required: ['nome', 'tipo'],
        properties: {
          nome: { type: 'string', example: 'Mercado' },
          tipo: { type: 'string', enum: ['entrada', 'saida'], example: 'saida' },
        },
      },
      FonteDestino: {
        type: 'object',
        required: ['nome', 'tipo'],
        description:
          "Para tipo 'cartao_credito' os campos dia_fechamento, dia_vencimento e limite sao obrigatorios.",
        properties: {
          nome: { type: 'string', example: 'Cartao Nubank' },
          tipo: {
            type: 'string',
            enum: ['conta', 'cartao_credito', 'dinheiro', 'outros'],
            example: 'cartao_credito',
          },
          dia_fechamento: { type: 'integer', minimum: 1, maximum: 31, example: 6 },
          dia_vencimento: { type: 'integer', minimum: 1, maximum: 31, example: 10 },
          limite: { type: 'number', example: 5000 },
        },
      },
      Lancamento: {
        type: 'object',
        required: ['categoria_id', 'fonte_destino_id', 'tipo', 'descricao', 'valor', 'data'],
        properties: {
          categoria_id: { type: 'integer', example: 1 },
          fonte_destino_id: { type: 'integer', example: 2 },
          tipo: { type: 'string', enum: ['entrada', 'saida'], example: 'saida' },
          descricao: { type: 'string', example: 'Compra parcelada' },
          valor: { type: 'number', example: 300 },
          data: { type: 'string', example: '2026-11-26' },
          parcelas: { type: 'integer', example: 3, description: 'Padrao 1' },
        },
      },
      LancamentoUpdate: {
        type: 'object',
        description: 'Envie apenas os campos que deseja alterar.',
        properties: {
          categoria_id: { type: 'integer' },
          fonte_destino_id: { type: 'integer' },
          tipo: { type: 'string', enum: ['entrada', 'saida'] },
          descricao: { type: 'string', example: 'Compra editada' },
          valor: { type: 'number', example: 350 },
          data: { type: 'string', example: '2026-11-27' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: { tags: ['Infra'], summary: 'Healthcheck da API', responses: r(200, 'Servico online') },
    },

    '/auth/cadastro': {
      post: {
        tags: ['Auth'],
        summary: 'Cadastrar novo usuario',
        requestBody: jsonBody('Cadastro'),
        responses: { ...r(201, 'Usuario criado'), ...r(400, 'Dados invalidos'), ...r(409, 'E-mail/CPF ja cadastrado') },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Autenticar usuario (gera token JWT 1h)',
        requestBody: jsonBody('Login'),
        responses: { ...r(200, 'Token JWT gerado'), ...r(401, 'Credenciais invalidas') },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Perfil do usuario autenticado',
        security: auth,
        responses: { ...r(200, 'Dados do usuario'), ...r(401, 'Token ausente ou invalido') },
      },
    },

    '/categorias': {
      get: {
        tags: ['Categorias'],
        summary: 'Listar categorias',
        security: auth,
        parameters: [tipoEntradaSaida],
        responses: { ...r(200, 'Lista de categorias'), ...crudResponses },
      },
      post: {
        tags: ['Categorias'],
        summary: 'Criar categoria',
        security: auth,
        requestBody: jsonBody('Categoria'),
        responses: { ...r(201, 'Categoria criada'), ...r(409, 'Duplicada'), ...crudResponses },
      },
    },
    '/categorias/{id}': {
      get: {
        tags: ['Categorias'],
        summary: 'Buscar categoria',
        security: auth,
        parameters: [idParam],
        responses: { ...r(200, 'Categoria'), ...crudResponses },
      },
      put: {
        tags: ['Categorias'],
        summary: 'Atualizar categoria',
        security: auth,
        parameters: [idParam],
        requestBody: jsonBody('Categoria'),
        responses: { ...r(200, 'Categoria atualizada'), ...crudResponses },
      },
      delete: {
        tags: ['Categorias'],
        summary: 'Remover categoria',
        security: auth,
        parameters: [idParam],
        responses: { ...r(200, 'Removida'), ...r(204, 'Removida'), ...crudResponses },
      },
    },

    '/fontes-destinos': {
      get: {
        tags: ['Fontes/Destinos'],
        summary: 'Listar contas e cartoes',
        security: auth,
        parameters: [
          {
            name: 'tipo',
            in: 'query',
            schema: { type: 'string', enum: ['conta', 'cartao_credito', 'dinheiro', 'outros'] },
          },
        ],
        responses: { ...r(200, 'Lista de fontes/destinos'), ...crudResponses },
      },
      post: {
        tags: ['Fontes/Destinos'],
        summary: 'Criar conta ou cartao',
        security: auth,
        requestBody: jsonBody('FonteDestino'),
        responses: { ...r(201, 'Criado'), ...crudResponses },
      },
    },
    '/fontes-destinos/{id}': {
      get: {
        tags: ['Fontes/Destinos'],
        summary: 'Buscar conta ou cartao',
        security: auth,
        parameters: [idParam],
        responses: { ...r(200, 'Fonte/destino'), ...crudResponses },
      },
      put: {
        tags: ['Fontes/Destinos'],
        summary: 'Atualizar conta ou cartao',
        security: auth,
        parameters: [idParam],
        requestBody: jsonBody('FonteDestino'),
        responses: { ...r(200, 'Atualizado'), ...crudResponses },
      },
      delete: {
        tags: ['Fontes/Destinos'],
        summary: 'Remover conta ou cartao',
        security: auth,
        parameters: [idParam],
        responses: { ...r(200, 'Removido'), ...r(204, 'Removido'), ...crudResponses },
      },
    },

    '/lancamentos': {
      get: {
        tags: ['Lancamentos'],
        summary: 'Listar lancamentos (padrao: mes atual)',
        security: auth,
        parameters: [...periodoParams, tipoEntradaSaida],
        responses: { ...r(200, 'Lista de lancamentos'), ...crudResponses },
      },
      post: {
        tags: ['Lancamentos'],
        summary: 'Criar lancamento (com parcelamento opcional)',
        security: auth,
        requestBody: jsonBody('Lancamento'),
        responses: { ...r(201, 'Lancamento criado'), ...crudResponses },
      },
    },
    '/lancamentos/{id}': {
      get: {
        tags: ['Lancamentos'],
        summary: 'Buscar lancamento',
        security: auth,
        parameters: [idParam],
        responses: { ...r(200, 'Lancamento'), ...crudResponses },
      },
      put: {
        tags: ['Lancamentos'],
        summary: 'Atualizar lancamento',
        security: auth,
        parameters: [idParam],
        requestBody: jsonBody('LancamentoUpdate'),
        responses: { ...r(200, 'Lancamento atualizado'), ...crudResponses },
      },
      delete: {
        tags: ['Lancamentos'],
        summary: 'Remover lancamento',
        security: auth,
        parameters: [idParam],
        responses: { ...r(200, 'Removido'), ...r(204, 'Removido'), ...crudResponses },
      },
    },

    '/relatorios/por-categoria': {
      get: {
        tags: ['Relatorios'],
        summary: 'Totais por categoria (com comparativo do periodo anterior)',
        security: auth,
        parameters: [...periodoParams, tipoEntradaSaida],
        responses: { ...r(200, 'Totais por categoria'), ...crudResponses },
      },
    },
    '/relatorios/por-fonte-destino': {
      get: {
        tags: ['Relatorios'],
        summary: 'Totais por conta/cartao',
        security: auth,
        parameters: [...periodoParams, tipoEntradaSaida],
        responses: { ...r(200, 'Totais por fonte/destino'), ...crudResponses },
      },
    },
    '/relatorios/faturas': {
      get: {
        tags: ['Relatorios'],
        summary: 'Previsao de faturas de cartao',
        security: auth,
        parameters: [
          { name: 'meses', in: 'query', schema: { type: 'integer', default: 3, minimum: 1, maximum: 24 } },
        ],
        responses: { ...r(200, 'Previsao de faturas'), ...crudResponses },
      },
    },
    '/saude-financeira': {
      get: {
        tags: ['Relatorios'],
        summary: 'Diagnostico de saude financeira mensal',
        security: auth,
        parameters: [{ name: 'mes', in: 'query', schema: { type: 'string', example: '2026-11' } }],
        responses: { ...r(200, 'Indicadores do mes'), ...crudResponses },
      },
    },
  },
};
