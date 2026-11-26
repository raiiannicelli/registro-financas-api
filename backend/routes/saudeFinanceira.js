const express = require('express');
const pool = require('../database/connection');
const autenticar = require('../middleware/auth');
const { calcularFatura } = require('../utils/faturas');

const router = express.Router();

// Protege a rota de saúde financeira com JWT (RF3)
router.use(autenticar);

const CATEGORIAS_ESSENCIAIS = ['moradia', 'alimentação', 'alimentacao', 'saúde', 'saude', 'transporte', 'educação', 'educacao'];
const CATEGORIAS_ESTILO_VIDA = ['lazer', 'compras', 'assinaturas', 'restaurantes', 'viagem'];

/**
 * Normaliza nome de categoria para classificação na regra 50/30/20.
 */
function classificarCategoria503020(nomeCategoria) {
  const norm = String(nomeCategoria || '').trim().toLowerCase();
  if (CATEGORIAS_ESSENCIAIS.some((item) => norm.includes(item))) {
    return 'necessidades'; // Meta: 50%
  }
  if (CATEGORIAS_ESTILO_VIDA.some((item) => norm.includes(item))) {
    return 'desejos'; // Meta: 30%
  }
  return 'necessidades';
}

/**
 * RF10 — GET /saude-financeira
 * Calcula 3 indicadores fundamentais de saúde financeira no mês vigente (ou ?mes=AAAA-MM):
 * 1. Taxa de Poupança do Mês (%)
 * 2. Comprometimento da Renda e do Limite com Faturas Futuras de Cartão (%)
 * 3. Classificação Orçamentária 50/30/20 (Necessidades, Desejos, Poupança/Investimentos)
 * Retorna também um array dinâmico de alertas e dicas acionáveis.
 */
router.get('/', async (req, res, next) => {
  try {
    const hojeStr = new Date().toISOString().slice(0, 10);
    const mesParam = req.query.mes ? String(req.query.mes) : hojeStr.slice(0, 7);

    if (!/^\d{4}-\d{2}$/.test(mesParam)) {
      return res.status(400).json({
        erro: "O parâmetro opcional 'mes' deve estar no formato AAAA-MM.",
      });
    }

    const [anoRef, mesRef] = mesParam.split('-').map(Number);
    const ultimoDiaMes = new Date(Date.UTC(anoRef, mesRef, 0)).getUTCDate();
    const inicioMes = `${mesParam}-01`;
    const fimMes = `${mesParam}-${String(ultimoDiaMes).padStart(2, '0')}`;

    // 1. Consulta lançamentos do mês agrupados por categoria e tipo
    const [[lancamentosMes], [cartoes], [lancamentosCartaoFuturos]] = await Promise.all([
      pool.execute(
        `SELECT
           c.nome AS categoria_nome,
           l.tipo,
           COALESCE(SUM(l.valor), 0) AS total
         FROM lancamentos l
         INNER JOIN categorias c ON c.id = l.categoria_id
         WHERE l.usuario_id = ?
           AND l.data >= ? AND l.data <= ?
         GROUP BY c.id, c.nome, l.tipo`,
        [req.auth.id, inicioMes, fimMes]
      ),
      pool.execute(
        `SELECT id, nome, dia_fechamento, dia_vencimento, limite
         FROM fontes_destinos
         WHERE usuario_id = ? AND tipo = 'cartao_credito'`,
        [req.auth.id]
      ),
      pool.execute(
        `SELECT
           l.fonte_destino_id,
           l.valor,
           l.data,
           l.total_parcelas
         FROM lancamentos l
         INNER JOIN fontes_destinos f ON f.id = l.fonte_destino_id
         WHERE l.usuario_id = ?
           AND l.tipo = 'saida'
           AND f.tipo = 'cartao_credito'`,
        [req.auth.id]
      ),
    ]);

    let rendaTotalMes = 0;
    let despesasTotaisMes = 0;
    let gastosNecessidades = 0;
    let gastosDesejos = 0;

    for (const row of lancamentosMes) {
      const val = Number(row.total) || 0;
      if (row.tipo === 'entrada') {
        rendaTotalMes += val;
      } else {
        despesasTotaisMes += val;
        const bucket = classificarCategoria503020(row.categoria_nome);
        if (bucket === 'necessidades') gastosNecessidades += val;
        else gastosDesejos += val;
      }
    }

    rendaTotalMes = Math.round(rendaTotalMes * 100) / 100;
    despesasTotaisMes = Math.round(despesasTotaisMes * 100) / 100;
    const saldoPoupadoMes = Math.round((rendaTotalMes - despesasTotaisMes) * 100) / 100;

    // INDICADOR 1: Taxa de Poupança do Mês
    const taxaPoupancaPercentual =
      rendaTotalMes > 0
        ? Math.round((saldoPoupadoMes / rendaTotalMes) * 10000) / 100
        : 0;

    let classificacaoPoupanca = 'critica';
    if (taxaPoupancaPercentual >= 20) classificacaoPoupanca = 'excelente';
    else if (taxaPoupancaPercentual >= 10) classificacaoPoupanca = 'moderada';
    else if (taxaPoupancaPercentual >= 0) classificacaoPoupanca = 'baixa';

    // INDICADOR 2: Comprometimento com Faturas de Cartão Vigentes/Futuras
    let limiteTotalCartoes = 0;
    let totalFaturasNaoVencidas = 0;
    let totalParceladoFuturo = 0;

    const mapaCartoes = new Map();
    for (const c of cartoes) {
      limiteTotalCartoes += Number(c.limite) || 0;
      mapaCartoes.set(Number(c.id), {
        diaFechamento: Number(c.dia_fechamento),
        diaVencimento: Number(c.dia_vencimento),
      });
    }

    for (const l of lancamentosCartaoFuturos) {
      const cfg = mapaCartoes.get(Number(l.fonte_destino_id));
      if (!cfg) continue;

      const fatura = calcularFatura(l.data, cfg.diaFechamento, cfg.diaVencimento);
      const val = Number(l.valor) || 0;

      if (fatura.dataVencimento >= hojeStr) {
        totalFaturasNaoVencidas += val;
        if (Number(l.total_parcelas) > 1) {
          totalParceladoFuturo += val;
        }
      }
    }

    limiteTotalCartoes = Math.round(limiteTotalCartoes * 100) / 100;
    totalFaturasNaoVencidas = Math.round(totalFaturasNaoVencidas * 100) / 100;
    totalParceladoFuturo = Math.round(totalParceladoFuturo * 100) / 100;

    const usoLimiteCartaoPercentual =
      limiteTotalCartoes > 0
        ? Math.round((totalFaturasNaoVencidas / limiteTotalCartoes) * 10000) / 100
        : 0;

    const comprometimentoRendaComFaturasPercentual =
      rendaTotalMes > 0
        ? Math.round((totalFaturasNaoVencidas / rendaTotalMes) * 10000) / 100
        : 0;

    // INDICADOR 3: Regra 50/30/20 (sobre a renda do mês)
    const percNecessidades =
      rendaTotalMes > 0 ? Math.round((gastosNecessidades / rendaTotalMes) * 10000) / 100 : 0;
    const percDesejos =
      rendaTotalMes > 0 ? Math.round((gastosDesejos / rendaTotalMes) * 10000) / 100 : 0;
    const percFuturo = Math.max(0, taxaPoupancaPercentual);

    // Geração dinâmica de alertas e recomendações acionáveis
    const alertas = [];

    if (rendaTotalMes === 0 && despesasTotaisMes === 0) {
      alertas.push({
        nivel: 'info',
        indicador: 'movimentacao',
        mensagem: `Nenhum lançamento registrado na competência ${mesParam}. Registre suas entradas e saídas para calibrar o diagnóstico.`,
      });
    } else {
      if (saldoPoupadoMes < 0) {
        alertas.push({
          nivel: 'critico',
          indicador: 'taxa_poupanca',
          mensagem: `Déficit mensal de R$ ${Math.abs(saldoPoupadoMes).toFixed(2)}. Suas saídas superaram suas entradas no mês.`,
        });
      } else if (taxaPoupancaPercentual < 20) {
        alertas.push({
          nivel: 'atencao',
          indicador: 'taxa_poupanca',
          mensagem: `Sua taxa de poupança está em ${taxaPoupancaPercentual}%, abaixo da meta recomendada de 20% da renda.`,
        });
      } else {
        alertas.push({
          nivel: 'positivo',
          indicador: 'taxa_poupanca',
          mensagem: `Parabéns! Você poupou ${taxaPoupancaPercentual}% da sua renda neste mês, atingindo a diretriz de 20%+.`,
        });
      }

      if (percNecessidades > 50) {
        alertas.push({
          nivel: 'atencao',
          indicador: 'regra_50_30_20',
          mensagem: `Despesas essenciais (Moradia, Alimentação, Saúde, Transporte, Educação) consomem ${percNecessidades}% da sua renda (teto ideal: 50%).`,
        });
      }

      if (percDesejos > 30) {
        alertas.push({
          nivel: 'atencao',
          indicador: 'regra_50_30_20',
          mensagem: `Gastos com estilo de vida e lazer atingiram ${percDesejos}% da renda, ultrapassando a margem segura de 30%.`,
        });
      }
    }

    if (limiteTotalCartoes > 0) {
      if (usoLimiteCartaoPercentual >= 70) {
        alertas.push({
          nivel: 'critico',
          indicador: 'comprometimento_cartao',
          mensagem: `Você já comprometeu ${usoLimiteCartaoPercentual}% do limite total dos seus cartões de crédito com faturas e parcelamentos em aberto.`,
        });
      } else if (usoLimiteCartaoPercentual >= 40) {
        alertas.push({
          nivel: 'atencao',
          indicador: 'comprometimento_cartao',
          mensagem: `Uso moderado de crédito: ${usoLimiteCartaoPercentual}% do limite total está tomado por faturas vigentes e parcelas futuras.`,
        });
      } else {
        alertas.push({
          nivel: 'positivo',
          indicador: 'comprometimento_cartao',
          mensagem: `Controle saudável de crédito: apenas ${usoLimiteCartaoPercentual}% do limite total dos cartões está comprometido.`,
        });
      }
    }

    // Cálculo de Score Geral (0 a 100)
    let score = 70;
    if (taxaPoupancaPercentual >= 20) score += 15;
    else if (taxaPoupancaPercentual < 0) score -= 30;
    if (usoLimiteCartaoPercentual > 70) score -= 20;
    else if (usoLimiteCartaoPercentual <= 30) score += 15;
    score = Math.max(0, Math.min(100, score));

    return res.status(200).json({
      competenciaAnalisada: mesParam,
      scoreSaudeFinanceira: score,
      indicadores: {
        taxaPoupanca: {
          rendaTotal: rendaTotalMes,
          despesasTotais: despesasTotaisMes,
          saldoPoupado: saldoPoupadoMes,
          percentual: taxaPoupancaPercentual,
          classificacao: classificacaoPoupanca,
        },
        comprometimentoCartoes: {
          quantidadeCartoes: cartoes.length,
          limiteTotal: limiteTotalCartoes,
          totalFaturasNaoVencidas,
          totalParceladoFuturo,
          percentualLimiteUtilizado: usoLimiteCartaoPercentual,
          percentualSobreRendaMensal: comprometimentoRendaComFaturasPercentual,
        },
        distribuicao503020: {
          necessidades: {
            valor: Math.round(gastosNecessidades * 100) / 100,
            percentualRenda: percNecessidades,
            metaRecomendada: 50,
          },
          desejos: {
            valor: Math.round(gastosDesejos * 100) / 100,
            percentualRenda: percDesejos,
            metaRecomendada: 30,
          },
          poupancaEInvestimentos: {
            valor: Math.max(0, saldoPoupadoMes),
            percentualRenda: percFuturo,
            metaRecomendada: 20,
          },
        },
      },
      alertas,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

