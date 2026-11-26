require('dotenv').config();
const { expressjwt: jwt } = require('express-jwt');

if (!process.env.JWT_SECRET) {
  throw new Error('Variável obrigatória JWT_SECRET não configurada no arquivo .env.');
}

const autenticar = jwt({
  secret: process.env.JWT_SECRET,
  algorithms: ['HS256'],
  requestProperty: 'auth',
});

module.exports = autenticar;
