require('dotenv').config();
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');

const app = express();
app.use(express.json());
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Rota raiz com catálogo de endpoints disponíveis
app.get('/', (req, res) => {
  res.json({
    produto: 'Finanças Pessoais & Motor de Faturas API',
    status: 'online',
    comoUsarMenuTerminal: 'Execute "npm run cli" no terminal para abrir o menu interativo completo.',
    rotasPublicas: {
      health: 'GET /health',
      cadastro: 'POST /auth/cadastro',
      login: 'POST /auth/login',
    },
    rotasProtegidasJWT: {
      perfil: 'GET /auth/me',
      categorias: 'GET | POST | PUT | DELETE /categorias',
      fontesDestinos: 'GET | POST | PUT | DELETE /fontes-destinos',
      lancamentos: 'GET | POST | PUT | DELETE /lancamentos',
      relatorioPorCategoria: 'GET /relatorios/por-categoria?inicio=YYYY-MM-DD&fim=YYYY-MM-DD',
      relatorioPorFonteDestino: 'GET /relatorios/por-fonte-destino?inicio=YYYY-MM-DD&fim=YYYY-MM-DD',
      previsaoFaturasCartao: 'GET /relatorios/faturas?meses=3',
      saudeFinanceira: 'GET /saude-financeira?mes=YYYY-MM',
    },
  });
});

// Healthcheck da API
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'financas-api',
    timestamp: new Date().toISOString(),
  });
});

// Rotas da Aplicação
app.use('/auth', require('./routes/auth'));
app.use('/categorias', require('./routes/categorias'));
app.use('/fontes-destinos', require('./routes/fontesDestinos'));
app.use('/lancamentos', require('./routes/lancamentos'));
app.use('/relatorios', require('./routes/relatorios'));
app.use('/saude-financeira', require('./routes/saudeFinanceira'));

// Rota 404 para endpoints não mapeados
app.use((req, res) => {
  res.status(404).json({ erro: 'Endpoint não encontrado.' });
});

// Middleware global para tratamento de erro de autenticação JWT (express-jwt) e erros inesperados
app.use((err, req, res, next) => {
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      erro: 'Token de autenticação ausente, inválido ou expirado.',
    });
  }

  console.error('[ERRO INTERNO]:', err);
  return res.status(err.status || 500).json({
    erro: err.message || 'Erro interno no servidor.',
  });
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Financas API rodando na porta ${PORT}`);
  });
}

module.exports = app;

