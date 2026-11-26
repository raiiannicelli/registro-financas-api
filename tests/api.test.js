const request = require('supertest');
const app = require('../backend/server');

describe('Financas API - Bateria de Testes', () => {
  test('GET /health deve retornar status ok', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('financas-api');
  });

  test('GET / deve retornar catalogo de endpoints', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('online');
    expect(res.body.rotasPublicas).toBeDefined();
  });

  test('GET /api-docs deve servir documentacao Swagger', async () => {
    const res = await request(app).get('/api-docs/');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('Swagger UI');
  });

  test('Rotas protegidas devem retornar 401 sem token JWT', async () => {
    const endpoints = [
      '/auth/me',
      '/categorias',
      '/fontes-destinos',
      '/lancamentos',
      '/relatorios/faturas',
      '/saude-financeira',
    ];

    for (const endpoint of endpoints) {
      const res = await request(app).get(endpoint);
      expect(res.statusCode).toBe(401);
    }
  });

  test('POST /auth/login sem credenciais deve retornar erro 400 ou 401', async () => {
    const res = await request(app).post('/auth/login').send({});
    expect([400, 401]).toContain(res.statusCode);
  });
});

