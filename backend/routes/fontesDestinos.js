const express = require('express');
const FonteDestino = require('../models/FonteDestino');
const autenticar = require('../middleware/auth');

const router = express.Router();

const TIPOS_VALIDOS = ['conta', 'cartao_credito', 'dinheiro', 'outros'];

// Protege todas as rotas de fontes e destinos com JWT (RF3)
router.use(autenticar);

/**
 * Valida os dados de entrada de Fonte/Destino conforme as regras de negócio (RF5).
 * Se tipo === 'cartao_credito', exige dia_fechamento (1..31), dia_vencimento (1..31) e limite (> 0).
 * Para os demais tipos, normaliza esses campos como null.
 */
function validarDadosFonteDestino(body) {
  const { nome, tipo } = body || {};
  const diaFechamentoRaw = body?.dia_fechamento ?? body?.diaFechamento;
  const diaVencimentoRaw = body?.dia_vencimento ?? body?.diaVencimento;
  const limiteRaw = body?.limite;

  if (!nome || !tipo) {
    return { erro: 'Os campos nome e tipo são obrigatórios.' };
  }

  const nomeLimpo = String(nome).trim();
  const tipoLimpo = String(tipo).trim();

  if (nomeLimpo.length < 2 || nomeLimpo.length > 80) {
    return { erro: 'O nome da fonte/destino deve ter entre 2 e 80 caracteres.' };
  }

  if (!TIPOS_VALIDOS.includes(tipoLimpo)) {
    return {
      erro: "O campo 'tipo' deve ser 'conta', 'cartao_credito', 'dinheiro' ou 'outros'.",
    };
  }

  if (tipoLimpo === 'cartao_credito') {
    if (
      diaFechamentoRaw === undefined ||
      diaFechamentoRaw === null ||
      diaVencimentoRaw === undefined ||
      diaVencimentoRaw === null ||
      limiteRaw === undefined ||
      limiteRaw === null
    ) {
      return {
        erro: "Para 'cartao_credito', os campos dia_fechamento, dia_vencimento e limite são obrigatórios.",
      };
    }

    const diaFechamento = Number(diaFechamentoRaw);
    const diaVencimento = Number(diaVencimentoRaw);
    const limite = Number(limiteRaw);

    if (!Number.isInteger(diaFechamento) || diaFechamento < 1 || diaFechamento > 31) {
      return {
        erro: 'O campo dia_fechamento deve ser um número inteiro entre 1 e 31.',
      };
    }

    if (!Number.isInteger(diaVencimento) || diaVencimento < 1 || diaVencimento > 31) {
      return {
        erro: 'O campo dia_vencimento deve ser um número inteiro entre 1 e 31.',
      };
    }

    if (!Number.isFinite(limite) || limite <= 0) {
      return {
        erro: 'O campo limite deve ser um valor numérico maior que zero.',
      };
    }

    return {
      dados: {
        nome: nomeLimpo,
        tipo: tipoLimpo,
        diaFechamento,
        diaVencimento,
        limite: Math.round(limite * 100) / 100,
      },
    };
  }

  // Para conta, dinheiro ou outros, campos de cartão ficam nulos
  return {
    dados: {
      nome: nomeLimpo,
      tipo: tipoLimpo,
      diaFechamento: null,
      diaVencimento: null,
      limite: null,
    },
  };
}

/**
 * RF5 — GET /fontes-destinos
 * Lista todas as fontes/destinos do usuário autenticado (com filtro opcional ?tipo=).
 */
router.get('/', async (req, res, next) => {
  try {
    const { tipo } = req.query;

    if (tipo !== undefined && !TIPOS_VALIDOS.includes(String(tipo))) {
      return res.status(400).json({
        erro: "O filtro 'tipo' deve ser 'conta', 'cartao_credito', 'dinheiro' ou 'outros'.",
      });
    }

    const fontesDestinos = await FonteDestino.listarPorUsuario(
      req.auth.id,
      tipo ? String(tipo) : undefined
    );

    return res.status(200).json({ fontesDestinos });
  } catch (err) {
    return next(err);
  }
});

/**
 * RF5 — GET /fontes-destinos/:id
 * Busca uma fonte/destino específica pertencente ao usuário autenticado.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de fonte/destino inválido.' });
    }

    const fonteDestino = await FonteDestino.buscarPorIdEUsuario(id, req.auth.id);
    if (!fonteDestino) {
      return res.status(404).json({ erro: 'Fonte/destino não encontrada.' });
    }

    return res.status(200).json({ fonteDestino });
  } catch (err) {
    return next(err);
  }
});

/**
 * RF5 — POST /fontes-destinos
 * Cria uma nova fonte/destino vinculada ao usuário autenticado.
 */
router.post('/', async (req, res, next) => {
  try {
    const validacao = validarDadosFonteDestino(req.body);
    if (validacao.erro) {
      return res.status(400).json({ erro: validacao.erro });
    }

    const novaFonte = await FonteDestino.criar({
      usuarioId: req.auth.id,
      ...validacao.dados,
    });

    return res.status(201).json({
      mensagem: 'Fonte/destino criada com sucesso.',
      fonteDestino: novaFonte,
    });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        erro: 'Já existe uma fonte/destino com este nome para o seu usuário.',
      });
    }
    return next(err);
  }
});

/**
 * RF5 — PUT /fontes-destinos/:id
 * Atualiza uma fonte/destino pertencente ao usuário autenticado.
 */
router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de fonte/destino inválido.' });
    }

    const validacao = validarDadosFonteDestino(req.body);
    if (validacao.erro) {
      return res.status(400).json({ erro: validacao.erro });
    }

    const atualizado = await FonteDestino.atualizar(id, req.auth.id, validacao.dados);
    if (!atualizado) {
      return res.status(404).json({ erro: 'Fonte/destino não encontrada.' });
    }

    return res.status(200).json({
      mensagem: 'Fonte/destino atualizada com sucesso.',
      fonteDestino: {
        id,
        nome: validacao.dados.nome,
        tipo: validacao.dados.tipo,
        dia_fechamento: validacao.dados.diaFechamento,
        dia_vencimento: validacao.dados.diaVencimento,
        limite: validacao.dados.limite,
      },
    });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        erro: 'Já existe outra fonte/destino com este nome para o seu usuário.',
      });
    }
    return next(err);
  }
});

/**
 * RF5 — DELETE /fontes-destinos/:id
 * Exclui uma fonte/destino pertencente ao usuário autenticado.
 * Captura ER_ROW_IS_REFERENCED_2 (HTTP 409) quando existem lançamentos vinculados.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de fonte/destino inválido.' });
    }

    const excluido = await FonteDestino.excluir(id, req.auth.id);
    if (!excluido) {
      return res.status(404).json({ erro: 'Fonte/destino não encontrada.' });
    }

    return res.status(200).json({
      mensagem: 'Fonte/destino excluída com sucesso.',
    });
  } catch (err) {
    if (err && (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451)) {
      return res.status(409).json({
        erro: 'Não é possível excluir esta fonte/destino pois existem lançamentos financeiros vinculados a ela.',
      });
    }
    return next(err);
  }
});

module.exports = router;

