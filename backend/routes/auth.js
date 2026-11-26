const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const { validarCPF, limparCPF } = require('../utils/cpf');
const autenticar = require('../middleware/auth');

const router = express.Router();

if (!process.env.JWT_SECRET) {
  throw new Error('Variável obrigatória JWT_SECRET não configurada no arquivo .env.');
}

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * RF1 — POST /auth/cadastro
 * Cadastra um novo usuário com validação de CPF, hash bcrypt (custo 10)
 * e criação transacional das 9 categorias padrão e fonte "Conta corrente".
 */
router.post('/cadastro', async (req, res, next) => {
  try {
    const { nome, email, cpf, senha } = req.body || {};

    if (!nome || !email || !cpf || !senha) {
      return res.status(400).json({
        erro: 'Os campos nome, email, cpf e senha são obrigatórios.',
      });
    }

    const nomeLimpo = String(nome).trim();
    const emailNormalizado = String(email).trim().toLowerCase();
    const cpfNormalizado = limparCPF(cpf);

    if (nomeLimpo.length < 2) {
      return res.status(400).json({
        erro: 'O nome deve ter pelo menos 2 caracteres.',
      });
    }

    if (!EMAIL_REGEX.test(emailNormalizado)) {
      return res.status(400).json({
        erro: 'Formato de e-mail inválido.',
      });
    }

    if (!validarCPF(cpfNormalizado)) {
      return res.status(400).json({
        erro: 'CPF inválido. Verifique os dígitos informados.',
      });
    }

    if (typeof senha !== 'string' || senha.length < 6) {
      return res.status(400).json({
        erro: 'A senha deve ter pelo menos 6 caracteres.',
      });
    }

    const senhaHash = await bcrypt.hash(senha, 10);

    const novoUsuario = await Usuario.criarComOnboarding({
      nome: nomeLimpo,
      email: emailNormalizado,
      cpf: cpfNormalizado,
      senhaHash,
    });

    return res.status(201).json({
      mensagem: 'Usuário cadastrado com sucesso.',
      usuario: novoUsuario,
    });
  } catch (err) {
    // Tratamento semântico de violação de constraint UNIQUE no MySQL (ADR-005)
    if (err && err.code === 'ER_DUP_ENTRY') {
      const msg = String(err.sqlMessage || '');
      if (msg.includes('uq_usuarios_cpf') || msg.includes('cpf')) {
        return res.status(409).json({
          erro: 'Já existe um usuário cadastrado com este CPF.',
        });
      }
      if (msg.includes('uq_usuarios_email') || msg.includes('email')) {
        return res.status(409).json({
          erro: 'Já existe um usuário cadastrado com este e-mail.',
        });
      }
      return res.status(409).json({
        erro: 'E-mail ou CPF já cadastrado.',
      });
    }

    return next(err);
  }
});

/**
 * RF2 — POST /auth/login
 * Autentica o usuário via e-mail e senha e emite um token JWT válido por 1h.
 */
router.post('/login', async (req, res, next) => {
  try {
    const { email, senha } = req.body || {};

    if (!email || !senha) {
      return res.status(400).json({
        erro: 'E-mail e senha são obrigatórios.',
      });
    }

    const emailNormalizado = String(email).trim().toLowerCase();
    const usuario = await Usuario.buscarPorEmail(emailNormalizado);

    if (!usuario) {
      return res.status(401).json({
        erro: 'Credenciais inválidas.',
      });
    }

    const senhaCorreta = await bcrypt.compare(String(senha), usuario.senha_hash);
    if (!senhaCorreta) {
      return res.status(401).json({
        erro: 'Credenciais inválidas.',
      });
    }

    const payload = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
    };

    const token = jwt.sign(payload, JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: JWT_EXPIRES_IN,
    });

    return res.status(200).json({
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        cpf: usuario.cpf,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * RF2 & RF3 — GET /auth/me
 * Retorna os dados do usuário autenticado extraindo o ID exclusivamente de req.auth.id.
 */
router.get('/me', autenticar, async (req, res, next) => {
  try {
    const usuario = await Usuario.buscarPorId(req.auth.id);

    if (!usuario) {
      return res.status(404).json({
        erro: 'Usuário não encontrado.',
      });
    }

    return res.status(200).json({
      usuario,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

