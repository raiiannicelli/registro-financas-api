const express = require('express');
const pool = require('../database/connection');
const autenticar = require('../middleware/auth');
const {
  calcularFatura,
  gerarReferenciasSubsequentes,
  obterDatasDaReferencia,
} = require('../utils/faturas');

const router = express.Router();

const DATA_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIPOS_VALIDOS = ['entrada', 'saida'];

// Todas as rotas de relatórios exigem autenticação JWT (RF3)
router.use(autenticar);

/**
 * Valida se uma string YYYY-MM-DD é uma data real.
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
 * Retorna o intervalo padrão (mês atual em UTC).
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
 * Calcula o período anterior equivalente com exatamente a mesma duração em dias (em UTC).
 * Exemplo: 2026-11-01 a 2026-11-30 (30 dias) -> anterior: 2026-10-02 a 2026-10-31 (30 dias).
 * Se o intervalo corresponder exatamente a um mês fechado (dia 01 ao último dia do mês),
 * retorna o mês calendário anterior completo (dia 01 ao último dia do mês anterior).
 *
 * @param {string} inicioStr - YYYY-MM-DD
 * @param {string} fimStr - YYYY-MM-DD
 * @returns {{ inicioAnterior: string, fimAnterior: string, diasPeriodo: number }}
 */
function calcularPeriodoAnteriorEquivalente(inicioStr, fimStr) {
  const [anoI, mesI, diaI] = inicioStr.split('-').map(Number);
  const [anoF, mesF, diaF] = fimStr.split('-').map(Number);

  const dtInicio = new Date(Date.UTC(anoI, mesI - 1, diaI));
  const dtFim = new Date(Date.UTC(anoF, mesF - 1, diaF));

  const MS_POR_DIA = 24 * 60 * 60 * 1000;
  const diasPeriodo = Math.round((dtFim.getTime() - dtInicio.getTime()) / MS_POR_DIA) + 1;

  // Caso especial: mês calendário completo (ex: 01 a 30/31 do mesmo mês)
  const ultimoDiaMesInicio = new Date(Date.UTC(anoI, mesI, 0)).getUTCDate();
  if (anoI === anoF && mesI === mesF && diaI === 1 && diaF === ultimoDiaMesInicio) {
    const dtMesAnteriorFim = new Date(Date.UTC(anoI, mesI - 1, 0));
    const anoAnt = dtMesAnteriorFim.getUTCFullYear();
    const mesAnt = String(dtMesAnteriorFim.getUTCMonth() + 1).padStart(2, '0');
    const ultimoDiaAnt = String(dtMesAnteriorFim.getUTCDate()).padStart(2, '0');

    return {
      inicioAnterior: `${anoAnt}-${mesAnt}-01`,
      fimAnterior: `${anoAnt}-${mesAnt}-${ultimoDiaAnt}`,
      diasPeriodo,
    };
  }

  const dtFimAnterior = new Date(dtInicio.getTime() - MS_POR_DIA);
  const dtInicioAnterior = new Date(dtFimAnterior.getTime() - (diasPeriodo - 1) * MS_POR_DIA);

  const formatar = (dt) => {
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  return {
    inicioAnterior: formatar(dtInicioAnterior),
    fimAnterior: formatar(dtFimAnterior),
    diasPeriodo,
  };
}

/**
 * RF7 — GET /relatorios/por-categoria
 * Agrupa lançamentos por categoria no intervalo [inicio, fim], calcula percentual de participação
 * e compara com o período anterior equivalente.
 */
router.get('/por-categoria', async (req, res, next) => {
  try {
    const padrao = obterIntervaloMesAtualUTC();
    const inicio = req.query.inicio ? String(req.query.inicio) : padrao.inicio;
    const fim = req.query.fim ? String(req.query.fim) : padrao.fim;
    const { tipo } = req.query;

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

    if (tipo !== undefined && !TIPOS_VALIDOS.includes(String(tipo))) {
      return res.status(400).json({
        erro: "O filtro 'tipo' deve ser 'entrada' ou 'saida'.",
      });
    }

    const { inicioAnterior, fimAnterior, diasPeriodo } = calcularPeriodoAnteriorEquivalente(
      inicio,
      fim
    );

    const filtroTipoSQL = tipo ? 'AND c.tipo = ?' : '';
    const paramsAtual = tipo
      ? [inicio, fim, req.auth.id, String(tipo)]
      : [inicio, fim, req.auth.id];
    const paramsAnterior = tipo
      ? [inicioAnterior, fimAnterior, req.auth.id, String(tipo)]
      : [inicioAnterior, fimAnterior, req.auth.id];

    // Agregação no período atual e período anterior em paralelo
    const [[rowsAtual], [rowsAnterior]] = await Promise.all([
      pool.execute(
        `SELECT
           c.id AS categoria_id,
           c.nome AS categoria_nome,
           c.tipo,
           COUNT(l.id) AS quantidade_lancamentos,
           COALESCE(SUM(l.valor), 0) AS total
         FROM categorias c
         LEFT JOIN lancamentos l
           ON l.categoria_id = c.id
           AND l.usuario_id = c.usuario_id
           AND l.data >= ? AND l.data <= ?
         WHERE c.usuario_id = ? ${filtroTipoSQL}
         GROUP BY c.id, c.nome, c.tipo
         HAVING total > 0
         ORDER BY c.tipo ASC, total DESC`,
        paramsAtual
      ),
      pool.execute(
        `SELECT
           c.id AS categoria_id,
           COALESCE(SUM(l.valor), 0) AS total_anterior
         FROM categorias c
         LEFT JOIN lancamentos l
           ON l.categoria_id = c.id
           AND l.usuario_id = c.usuario_id
           AND l.data >= ? AND l.data <= ?
         WHERE c.usuario_id = ? ${filtroTipoSQL}
         GROUP BY c.id`,
        paramsAnterior
      ),
    ]);

    const mapaAnterior = new Map();
    for (const r of rowsAnterior) {
      mapaAnterior.set(Number(r.categoria_id), Number(r.total_anterior) || 0);
    }

    // Totais gerais por tipo no período atual para cálculo do percentual de participação
    let totalEntradasPeriodo = 0;
    let totalSaidasPeriodo = 0;

    for (const r of rowsAtual) {
      const valorNum = Number(r.total) || 0;
      if (r.tipo === 'entrada') totalEntradasPeriodo += valorNum;
      else totalSaidasPeriodo += valorNum;
    }

    const categorias = rowsAtual.map((row) => {
      const catId = Number(row.categoria_id);
      const totalAtual = Math.round(Number(row.total) * 100) / 100;
      const totalAnterior = Math.round((mapaAnterior.get(catId) || 0) * 100) / 100;
      const baseTipo = row.tipo === 'entrada' ? totalEntradasPeriodo : totalSaidasPeriodo;

      const percentualParticipacao =
        baseTipo > 0 ? Math.round((totalAtual / baseTipo) * 10000) / 100 : 0;

      let variacaoPercentual = null;
      if (totalAnterior > 0) {
        variacaoPercentual =
          Math.round(((totalAtual - totalAnterior) / totalAnterior) * 10000) / 100;
      } else if (totalAtual > 0) {
        variacaoPercentual = 100;
      } else {
        variacaoPercentual = 0;
      }

      return {
        categoria_id: catId,
        categoria_nome: row.categoria_nome,
        tipo: row.tipo,
        quantidade_lancamentos: Number(row.quantidade_lancamentos),
        total: totalAtual,
        percentual_do_tipo: percentualParticipacao,
        periodo_anterior: {
          total: totalAnterior,
          diferenca: Math.round((totalAtual - totalAnterior) * 100) / 100,
          variacao_percentual: variacaoPercentual,
        },
      };
    });

    return res.status(200).json({
      periodo: {
        inicio,
        fim,
        dias: diasPeriodo,
      },
      periodo_anterior_comparado: {
        inicio: inicioAnterior,
        fim: fimAnterior,
      },
      totais: {
        entradas: Math.round(totalEntradasPeriodo * 100) / 100,
        saidas: Math.round(totalSaidasPeriodo * 100) / 100,
        saldo: Math.round((totalEntradasPeriodo - totalSaidasPeriodo) * 100) / 100,
      },
      categorias,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * RF8 — GET /relatorios/por-fonte-destino
 * Agrega entradas por fonte, saídas por destino e calcula saldo (entradas - saídas) para contas.
 */
router.get('/por-fonte-destino', async (req, res, next) => {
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

    const [rows] = await pool.execute(
      `SELECT
         f.id AS fonte_destino_id,
         f.nome,
         f.tipo,
         f.limite,
         COUNT(l.id) AS quantidade_lancamentos,
         COALESCE(SUM(CASE WHEN l.tipo = 'entrada' THEN l.valor ELSE 0 END), 0) AS entradas,
         COALESCE(SUM(CASE WHEN l.tipo = 'saida' THEN l.valor ELSE 0 END), 0) AS saidas
       FROM fontes_destinos f
       LEFT JOIN lancamentos l
         ON l.fonte_destino_id = f.id
         AND l.usuario_id = f.usuario_id
         AND l.data >= ? AND l.data <= ?
       WHERE f.usuario_id = ?
       GROUP BY f.id, f.nome, f.tipo, f.limite
       ORDER BY f.tipo ASC, f.nome ASC`,
      [inicio, fim, req.auth.id]
    );

    const fontesDestinos = rows.map((row) => {
      const entradas = Math.round(Number(row.entradas) * 100) / 100;
      const saidas = Math.round(Number(row.saidas) * 100) / 100;
      const saldo = Math.round((entradas - saidas) * 100) / 100;

      return {
        fonte_destino_id: Number(row.fonte_destino_id),
        nome: row.nome,
        tipo: row.tipo,
        quantidade_lancamentos: Number(row.quantidade_lancamentos),
        entradas,
        saidas,
        saldo,
        limite: row.limite !== null ? Number(row.limite) : null,
      };
    });

    return res.status(200).json({
      periodo: { inicio, fim },
      fontesDestinos,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * RF9 — GET /relatorios/faturas
 * Projeta as faturas vigentes e futuras de todos os cartões de crédito do usuário (padrão: 3 meses),
 * calculando limiteUtilizado (soma de parcelas em faturas ainda não vencidas) e limiteDisponivel.
 */
router.get('/faturas', async (req, res, next) => {
  try {
    const mesesParam = req.query.meses !== undefined ? Number(req.query.meses) : 3;
    if (!Number.isInteger(mesesParam) || mesesParam < 1 || mesesParam > 24) {
      return res.status(400).json({
        erro: 'O parâmetro meses deve ser um número inteiro entre 1 e 24.',
      });
    }

    // 1. Busca todos os cartões de crédito do usuário autenticado
    const [cartoes] = await pool.execute(
      `SELECT id, nome, dia_fechamento, dia_vencimento, limite
       FROM fontes_destinos
       WHERE usuario_id = ? AND tipo = 'cartao_credito'
       ORDER BY nome ASC`,
      [req.auth.id]
    );

    if (cartoes.length === 0) {
      return res.status(200).json({
        mesesProjetados: mesesParam,
        cartoes: [],
      });
    }

    // 2. Busca todas as saídas lançadas nos cartões de crédito do usuário
    const [lancamentosCartao] = await pool.execute(
      `SELECT
         l.id,
         l.fonte_destino_id,
         l.categoria_id,
         c.nome AS categoria_nome,
         l.descricao,
         l.valor,
         l.data,
         l.parcela_atual,
         l.total_parcelas,
         l.grupo_parcelamento
       FROM lancamentos l
       INNER JOIN categorias c ON c.id = l.categoria_id
       INNER JOIN fontes_destinos f ON f.id = l.fonte_destino_id
       WHERE l.usuario_id = ?
         AND l.tipo = 'saida'
         AND f.tipo = 'cartao_credito'
       ORDER BY l.data ASC, l.id ASC`,
      [req.auth.id]
    );

    // Data de hoje em UTC no formato YYYY-MM-DD para determinar faturas vigentes/não vencidas
    const hojeStr = new Date().toISOString().slice(0, 10);

    const resultadoCartoes = cartoes.map((cartao) => {
      const cartaoId = Number(cartao.id);
      const diaFechamento = Number(cartao.dia_fechamento);
      const diaVencimento = Number(cartao.dia_vencimento);
      const limiteTotal = Math.round(Number(cartao.limite) * 100) / 100;

      // Descobre qual é a fatura vigente para uma compra feita hoje
      const faturaHoje = calcularFatura(hojeStr, diaFechamento, diaVencimento);
      const referenciasAlvo = gerarReferenciasSubsequentes(
        faturaHoje.referencia,
        mesesParam
      );

      // Inicializa o mapa de faturas para os N meses solicitados
      const mapaFaturas = new Map();
      for (const ref of referenciasAlvo) {
        const datasRef = obterDatasDaReferencia(ref, diaFechamento, diaVencimento);
        mapaFaturas.set(ref, {
          referencia: ref,
          dataFechamento: datasRef.dataFechamento,
          dataVencimento: datasRef.dataVencimento,
          status:
            hojeStr > datasRef.dataVencimento
              ? 'vencida'
              : hojeStr >= datasRef.dataFechamento
              ? 'fechada'
              : 'aberta',
          total: 0,
          itens: [],
        });
      }

      let limiteUtilizadoCentavos = 0;

      // Filtra lançamentos deste cartão e aloca na respectiva fatura
      const lancamentosDesteCartao = lancamentosCartao.filter(
        (l) => Number(l.fonte_destino_id) === cartaoId
      );

      for (const lanc of lancamentosDesteCartao) {
        const infoFatura = calcularFatura(lanc.data, diaFechamento, diaVencimento);
        const valorNum = Number(lanc.valor);
        const valorCentavos = Math.round(valorNum * 100);

        // Toda parcela cuja fatura ainda não venceu compromete o limite do cartão (RF9)
        if (infoFatura.dataVencimento >= hojeStr) {
          limiteUtilizadoCentavos += valorCentavos;
        }

        if (mapaFaturas.has(infoFatura.referencia)) {
          const fatura = mapaFaturas.get(infoFatura.referencia);
          fatura.total = Math.round((fatura.total + valorNum) * 100) / 100;
          fatura.itens.push({
            id: Number(lanc.id),
            descricao: lanc.descricao,
            categoria_id: Number(lanc.categoria_id),
            categoria_nome: lanc.categoria_nome,
            valor: valorNum,
            data: lanc.data,
            parcela_atual: Number(lanc.parcela_atual),
            total_parcelas: Number(lanc.total_parcelas),
            grupo_parcelamento: lanc.grupo_parcelamento,
          });
        }
      }

      const limiteUtilizado = limiteUtilizadoCentavos / 100;
      const limiteDisponivel = Math.round((limiteTotal - limiteUtilizado) * 100) / 100;

      return {
        cartao_id: cartaoId,
        nome: cartao.nome,
        dia_fechamento: diaFechamento,
        dia_vencimento: diaVencimento,
        limite: limiteTotal,
        limiteUtilizado,
        limiteDisponivel,
        faturas: Array.from(mapaFaturas.values()),
      };
    });

    return res.status(200).json({
      dataReferenciaCalculo: hojeStr,
      mesesProjetados: mesesParam,
      cartoes: resultadoCartoes,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

