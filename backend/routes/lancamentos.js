const express = require('express');
const Lancamento = require('../models/Lancamento');
const Categoria = require('../models/Categoria');
const FonteDestino = require('../models/FonteDestino');
const autenticar = require('../middleware/auth');

const router = express.Router();

const TIPOS_VALIDOS = ['entrada', 'saida'];
const DATA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// Protege todas as rotas de lançamentos com JWT (RF3)
router.use(autenticar);

/**
 * Valida se uma string YYYY-MM-DD representa uma data real do calendário.
 */
function dataValida(dataStr) {
  if (!DATA_REGEX.test(String(dataStr || ''))) return false;
  const [ano, mes, dia] = dataStr.split('-').map(Number);
  const dt = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    dt.getUTCFullYear() === ano &&
    dt.getUTCMonth() === mes - 1 &&
    dt.getUTCDate() === dia
  );
}

/**
 * Retorna o intervalo padrão (primeiro e último dia do mês atual em UTC).
 */
function obterIntervaloMesAtualUTC() {
  const agora = new Date();
  const ano = agora.getUTCFullYear();
  const mesZeroBased = agora.getUTCMonth();

  const ultimoDia = new Date(Date.UTC(ano, mesZeroBased + 1, 0)).getUTCDate();
  const mm = String(mesZeroBased + 1).padStart(2, '0');
  const ddFim = String(ultimoDia).padStart(2, '0');

  return {
    inicio: `${ano}-${mm}-01`,
    fim: `${ano}-${mm}-${ddFim}`,
  };
}

/**
 * RF6 — GET /lancamentos
 * Lista lançamentos paginados (LIMIT 20) com filtros opcionais e objeto `resumo` (entradas, saidas, saldo).
 */
router.get('/', async (req, res, next) => {
  try {
    const padrao = obterIntervaloMesAtualUTC();
    const inicio = req.query.inicio ? String(req.query.inicio) : padrao.inicio;
    const fim = req.query.fim ? String(req.query.fim) : padrao.fim;

    if (!dataValida(inicio) || !dataValida(fim)) {
      return res.status(400).json({
        erro: 'Os parâmetros inicio e fim devem ser datas válidas no formato YYYY-MM-DD.',
      });
    }

    if (inicio > fim) {
      return res.status(400).json({
        erro: 'A data de início não pode ser posterior à data de fim.',
      });
    }

    const { tipo } = req.query;
    if (tipo !== undefined && !TIPOS_VALIDOS.includes(String(tipo))) {
      return res.status(400).json({
        erro: "O filtro 'tipo' deve ser 'entrada' ou 'saida'.",
      });
    }

    const categoriaIdRaw = req.query.categoriaId ?? req.query.categoria_id;
    let categoriaId;
    if (categoriaIdRaw !== undefined) {
      categoriaId = Number(categoriaIdRaw);
      if (!Number.isInteger(categoriaId) || categoriaId <= 0) {
        return res.status(400).json({ erro: 'Filtro categoriaId inválido.' });
      }
    }

    const fonteDestinoIdRaw = req.query.fonteDestinoId ?? req.query.fonte_destino_id;
    let fonteDestinoId;
    if (fonteDestinoIdRaw !== undefined) {
      fonteDestinoId = Number(fonteDestinoIdRaw);
      if (!Number.isInteger(fonteDestinoId) || fonteDestinoId <= 0) {
        return res.status(400).json({ erro: 'Filtro fonteDestinoId inválido.' });
      }
    }

    const pagina = req.query.pagina !== undefined ? Number(req.query.pagina) : 1;
    if (!Number.isInteger(pagina) || pagina < 1) {
      return res.status(400).json({
        erro: 'O parâmetro pagina deve ser um inteiro maior ou igual a 1.',
      });
    }

    const resultado = await Lancamento.listarPaginadoComResumo(req.auth.id, {
      inicio,
      fim,
      tipo: tipo ? String(tipo) : undefined,
      categoriaId,
      fonteDestinoId,
      pagina,
      limite: 20,
    });

    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
});

/**
 * RF6 — GET /lancamentos/:id
 * Busca os detalhes de um lançamento pertencente ao usuário autenticado.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de lançamento inválido.' });
    }

    const lancamento = await Lancamento.buscarPorIdEUsuario(id, req.auth.id);
    if (!lancamento) {
      return res.status(404).json({ erro: 'Lançamento não encontrado.' });
    }

    return res.status(200).json({ lancamento });
  } catch (err) {
    return next(err);
  }
});

/**
 * RF6 — POST /lancamentos
 * Cria um lançamento único ou parcelado (restrito a cartão de crédito),
 * validando ownership de categoria e fonte/destino e coerência de tipo.
 */
router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const categoriaId = Number(body.categoriaId ?? body.categoria_id);
    const fonteDestinoId = Number(body.fonteDestinoId ?? body.fonte_destino_id);
    const tipo = body.tipo ? String(body.tipo).trim() : '';
    const descricao = body.descricao ? String(body.descricao).trim() : '';
    const valor = Number(body.valor);
    const data = body.data ? String(body.data).trim() : '';
    const parcelas = body.parcelas !== undefined ? Number(body.parcelas) : 1;

    if (!categoriaId || !fonteDestinoId || !tipo || !descricao || !body.valor || !data) {
      return res.status(400).json({
        erro: 'Os campos categoriaId, fonteDestinoId, tipo, descricao, valor e data são obrigatórios.',
      });
    }

    if (!Number.isInteger(categoriaId) || categoriaId <= 0) {
      return res.status(400).json({ erro: 'categoriaId inválido.' });
    }

    if (!Number.isInteger(fonteDestinoId) || fonteDestinoId <= 0) {
      return res.status(400).json({ erro: 'fonteDestinoId inválido.' });
    }

    if (!TIPOS_VALIDOS.includes(tipo)) {
      return res.status(400).json({
        erro: "O campo 'tipo' deve ser 'entrada' ou 'saida'.",
      });
    }

    if (descricao.length < 2 || descricao.length > 200) {
      return res.status(400).json({
        erro: 'A descrição deve ter entre 2 e 200 caracteres.',
      });
    }

    if (!Number.isFinite(valor) || valor <= 0) {
      return res.status(400).json({
        erro: 'O valor do lançamento deve ser maior que zero.',
      });
    }

    if (!dataValida(data)) {
      return res.status(400).json({
        erro: 'Data inválida. Utilize o formato YYYY-MM-DD.',
      });
    }

    if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > 120) {
      return res.status(400).json({
        erro: 'O número de parcelas deve ser um inteiro entre 1 e 120.',
      });
    }

    // 1. Validação cruzada de Ownership (RF6): Categoria e Fonte/Destino devem pertencer ao req.auth.id
    const [categoria, fonteDestino] = await Promise.all([
      Categoria.buscarPorIdEUsuario(categoriaId, req.auth.id),
      FonteDestino.buscarPorIdEUsuario(fonteDestinoId, req.auth.id),
    ]);

    if (!categoria) {
      return res.status(404).json({
        erro: 'Categoria não encontrada para o seu usuário.',
      });
    }

    if (!fonteDestino) {
      return res.status(404).json({
        erro: 'Fonte/destino não encontrada para o seu usuário.',
      });
    }

    // 2. Validação de coerência entre categoria.tipo e lancamento.tipo
    if (categoria.tipo !== tipo) {
      return res.status(400).json({
        erro: `Incompatibilidade de tipo: a categoria '${categoria.nome}' é do tipo '${categoria.tipo}', mas o lançamento informado é '${tipo}'.`,
      });
    }

    // 3. Regras de parcelamento (parcelas > 1 apenas para saída em cartao_credito)
    if (parcelas > 1) {
      if (fonteDestino.tipo !== 'cartao_credito') {
        return res.status(400).json({
          erro: "Compras parceladas (parcelas > 1) são permitidas apenas em fontes/destinos do tipo 'cartao_credito'.",
        });
      }

      if (tipo !== 'saida') {
        return res.status(400).json({
          erro: "Parcelamento é permitido apenas para lançamentos do tipo 'saida'.",
        });
      }
    }

    const criados = await Lancamento.criar({
      usuarioId: req.auth.id,
      categoriaId,
      fonteDestinoId,
      tipo,
      descricao,
      valor,
      data,
      parcelas,
    });

    return res.status(201).json({
      mensagem:
        parcelas > 1
          ? `Compra parcelada em ${parcelas}x registrada com sucesso.`
          : 'Lançamento registrado com sucesso.',
      lancamentos: criados,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * RF6 — PUT /lancamentos/:id
 * Atualiza um lançamento existente do usuário autenticado, revalidando ownership e tipo.
 */
router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de lançamento inválido.' });
    }

    const lancamentoAtual = await Lancamento.buscarPorIdEUsuario(id, req.auth.id);
    if (!lancamentoAtual) {
      return res.status(404).json({ erro: 'Lançamento não encontrado.' });
    }

    const body = req.body || {};
    const categoriaId = Number(body.categoriaId ?? body.categoria_id ?? lancamentoAtual.categoria_id);
    const fonteDestinoId = Number(
      body.fonteDestinoId ?? body.fonte_destino_id ?? lancamentoAtual.fonte_destino_id
    );
    const tipo = body.tipo ? String(body.tipo).trim() : lancamentoAtual.tipo;
    const descricao = body.descricao ? String(body.descricao).trim() : lancamentoAtual.descricao;
    const valor = body.valor !== undefined ? Number(body.valor) : lancamentoAtual.valor;
    const data = body.data ? String(body.data).trim() : lancamentoAtual.data;

    if (!Number.isInteger(categoriaId) || categoriaId <= 0) {
      return res.status(400).json({ erro: 'categoriaId inválido.' });
    }

    if (!Number.isInteger(fonteDestinoId) || fonteDestinoId <= 0) {
      return res.status(400).json({ erro: 'fonteDestinoId inválido.' });
    }

    if (!TIPOS_VALIDOS.includes(tipo)) {
      return res.status(400).json({
        erro: "O campo 'tipo' deve ser 'entrada' ou 'saida'.",
      });
    }

    if (descricao.length < 2 || descricao.length > 200) {
      return res.status(400).json({
        erro: 'A descrição deve ter entre 2 e 200 caracteres.',
      });
    }

    if (!Number.isFinite(valor) || valor <= 0) {
      return res.status(400).json({
        erro: 'O valor do lançamento deve ser maior que zero.',
      });
    }

    if (!dataValida(data)) {
      return res.status(400).json({
        erro: 'Data inválida. Utilize o formato YYYY-MM-DD.',
      });
    }

    const [categoria, fonteDestino] = await Promise.all([
      Categoria.buscarPorIdEUsuario(categoriaId, req.auth.id),
      FonteDestino.buscarPorIdEUsuario(fonteDestinoId, req.auth.id),
    ]);

    if (!categoria) {
      return res.status(404).json({
        erro: 'Categoria não encontrada para o seu usuário.',
      });
    }

    if (!fonteDestino) {
      return res.status(404).json({
        erro: 'Fonte/destino não encontrada para o seu usuário.',
      });
    }

    if (categoria.tipo !== tipo) {
      return res.status(400).json({
        erro: `Incompatibilidade de tipo: a categoria '${categoria.nome}' é do tipo '${categoria.tipo}', mas o lançamento é '${tipo}'.`,
      });
    }

    if (lancamentoAtual.total_parcelas > 1 && fonteDestino.tipo !== 'cartao_credito') {
      return res.status(400).json({
        erro: "Lançamentos parcelados devem permanecer vinculados a uma fonte/destino do tipo 'cartao_credito'.",
      });
    }

    await Lancamento.atualizar(id, req.auth.id, {
      categoriaId,
      fonteDestinoId,
      tipo,
      descricao,
      valor: Math.round(valor * 100) / 100,
      data,
    });

    const atualizado = await Lancamento.buscarPorIdEUsuario(id, req.auth.id);

    return res.status(200).json({
      mensagem: 'Lançamento atualizado com sucesso.',
      lancamento: atualizado,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * RF6 — DELETE /lancamentos/:id
 * Exclui um lançamento único ou todas as parcelas do grupo quando ?todasParcelas=true.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de lançamento inválido.' });
    }

    const todasParcelas = String(req.query.todasParcelas).toLowerCase() === 'true';

    const resultado = await Lancamento.excluir(id, req.auth.id, todasParcelas);
    if (!resultado.encontrado) {
      return res.status(404).json({ erro: 'Lançamento não encontrado.' });
    }

    return res.status(200).json({
      mensagem:
        todasParcelas && resultado.excluidos > 1
          ? `Todas as ${resultado.excluidos} parcelas do grupo foram excluídas com sucesso.`
          : 'Lançamento excluído com sucesso.',
      excluidos: resultado.excluidos,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

