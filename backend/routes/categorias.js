const express = require('express');
const Categoria = require('../models/Categoria');
const autenticar = require('../middleware/auth');

const router = express.Router();

const TIPOS_VALIDOS = ['entrada', 'saida'];

// Todas as rotas de categorias exigem autenticação JWT (RF3)
router.use(autenticar);

/**
 * RF4 — GET /categorias
 * Lista as categorias do usuário autenticado (com filtro opcional ?tipo=entrada|saida).
 */
router.get('/', async (req, res, next) => {
  try {
    const { tipo } = req.query;

    if (tipo !== undefined && !TIPOS_VALIDOS.includes(String(tipo))) {
      return res.status(400).json({
        erro: "O filtro 'tipo' deve ser 'entrada' ou 'saida'.",
      });
    }

    const categorias = await Categoria.listarPorUsuario(
      req.auth.id,
      tipo ? String(tipo) : undefined
    );

    return res.status(200).json({ categorias });
  } catch (err) {
    return next(err);
  }
});

/**
 * RF4 — GET /categorias/:id
 * Busca uma categoria específica do usuário autenticado.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de categoria inválido.' });
    }

    const categoria = await Categoria.buscarPorIdEUsuario(id, req.auth.id);
    if (!categoria) {
      return res.status(404).json({ erro: 'Categoria não encontrada.' });
    }

    return res.status(200).json({ categoria });
  } catch (err) {
    return next(err);
  }
});

/**
 * RF4 — POST /categorias
 * Cria uma nova categoria para o usuário autenticado.
 */
router.post('/', async (req, res, next) => {
  try {
    const { nome, tipo } = req.body || {};

    if (!nome || !tipo) {
      return res.status(400).json({
        erro: 'Os campos nome e tipo são obrigatórios.',
      });
    }

    const nomeLimpo = String(nome).trim();
    const tipoLimpo = String(tipo).trim();

    if (nomeLimpo.length < 2 || nomeLimpo.length > 80) {
      return res.status(400).json({
        erro: 'O nome da categoria deve ter entre 2 e 80 caracteres.',
      });
    }

    if (!TIPOS_VALIDOS.includes(tipoLimpo)) {
      return res.status(400).json({
        erro: "O campo 'tipo' deve ser 'entrada' ou 'saida'.",
      });
    }

    const novaCategoria = await Categoria.criar({
      usuarioId: req.auth.id,
      nome: nomeLimpo,
      tipo: tipoLimpo,
    });

    return res.status(201).json({
      mensagem: 'Categoria criada com sucesso.',
      categoria: novaCategoria,
    });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        erro: 'Já existe uma categoria com este nome e tipo para o seu usuário.',
      });
    }
    return next(err);
  }
});

/**
 * RF4 — PUT /categorias/:id
 * Atualiza uma categoria pertencente ao usuário autenticado.
 */
router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de categoria inválido.' });
    }

    const { nome, tipo } = req.body || {};

    if (!nome || !tipo) {
      return res.status(400).json({
        erro: 'Os campos nome e tipo são obrigatórios.',
      });
    }

    const nomeLimpo = String(nome).trim();
    const tipoLimpo = String(tipo).trim();

    if (nomeLimpo.length < 2 || nomeLimpo.length > 80) {
      return res.status(400).json({
        erro: 'O nome da categoria deve ter entre 2 e 80 caracteres.',
      });
    }

    if (!TIPOS_VALIDOS.includes(tipoLimpo)) {
      return res.status(400).json({
        erro: "O campo 'tipo' deve ser 'entrada' ou 'saida'.",
      });
    }

    const atualizado = await Categoria.atualizar(id, req.auth.id, {
      nome: nomeLimpo,
      tipo: tipoLimpo,
    });

    if (!atualizado) {
      return res.status(404).json({ erro: 'Categoria não encontrada.' });
    }

    return res.status(200).json({
      mensagem: 'Categoria atualizada com sucesso.',
      categoria: {
        id,
        nome: nomeLimpo,
        tipo: tipoLimpo,
      },
    });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        erro: 'Já existe outra categoria com este nome e tipo para o seu usuário.',
      });
    }
    return next(err);
  }
});

/**
 * RF4 — DELETE /categorias/:id
 * Exclui uma categoria pertencente ao usuário autenticado.
 * Bloqueia com HTTP 409 caso existam lançamentos vinculados (ER_ROW_IS_REFERENCED_2).
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de categoria inválido.' });
    }

    const excluido = await Categoria.excluir(id, req.auth.id);
    if (!excluido) {
      return res.status(404).json({ erro: 'Categoria não encontrada.' });
    }

    return res.status(200).json({
      mensagem: 'Categoria excluída com sucesso.',
    });
  } catch (err) {
    if (err && (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451)) {
      return res.status(409).json({
        erro: 'Não é possível excluir esta categoria pois existem lançamentos financeiros vinculados a ela.',
      });
    }
    return next(err);
  }
});

module.exports = router;

