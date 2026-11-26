module.exports = {
  openapi: '3.0.0',
  info: {
    title: 'Financas API',
    version: '1.0.0',
    description: 'API de Gestao Financeira Pessoal, Motor de Faturas e Saude Financeira',
  },
  servers: [{ url: 'http://localhost:3333' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'Healthcheck da API',
        responses: { 200: { description: 'Servico online' } },
      },
    },
    '/auth/cadastro': {
      post: {
        summary: 'Cadastrar novo usuario',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nome', 'email', 'cpf', 'senha'],
                properties: {
                  nome: { type: 'string' },
                  email: { type: 'string' },
                  cpf: { type: 'string' },
                  senha: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Usuario criado' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Autenticar usuario',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'senha'],
                properties: {
                  email: { type: 'string', example: 'demo@financas.com' },
                  senha: { type: 'string', example: '123456' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Token JWT gerado' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Perfil do usuario autenticado',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Dados do usuario' } },
      },
    },
    '/categorias': {
      get: {
        summary: 'Listar categorias',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Lista de categorias' } },
      },
      post: {
        summary: 'Criar categoria',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Categoria criada' } },
      },
    },
    '/fontes-destinos': {
      get: {
        summary: 'Listar contas e cartoes',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Lista de fontes e destinos' } },
      },
      post: {
        summary: 'Criar conta ou cartao',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Fonte/destino criado' } },
      },
    },
    '/lancamentos': {
      get: {
        summary: 'Listar lancamentos',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Lista de lancamentos' } },
      },
      post: {
        summary: 'Criar lancamento',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Lancamento criado' } },
      },
    },
    '/relatorios/faturas': {
      get: {
        summary: 'Previsao de faturas de cartao',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'meses', in: 'query', schema: { type: 'integer', default: 3 } },
        ],
        responses: { 200: { description: 'Previsao de faturas' } },
      },
    },
    '/saude-financeira': {
      get: {
        summary: 'Diagnostico de saude financeira mensal',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'mes', in: 'query', schema: { type: 'string', example: '2026-11' } },
        ],
        responses: { 200: { description: 'Indicadores do mes' } },
      },
    },
  },
};

