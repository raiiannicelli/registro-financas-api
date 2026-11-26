const crypto = require('crypto');
const pool = require('../database/connection');

/**
 * Divide um valor total em N parcelas utilizando aritmética de centavos inteiros (ADR-003).
 * O resto de centavos (quando não divisível exato) é alocado na 1ª parcela.
 *
 * @param {number} valorTotal
 * @param {number} totalParcelas
 * @returns {number[]} Array com o valor em reais (2 casas) de cada parcela
 */
function dividirEmParcelasCentavos(valorTotal, totalParcelas) {
  const totalCentavos = Math.round(Number(valorTotal) * 100);
  const valorBaseCentavos = Math.floor(totalCentavos / totalParcelas);
  const restoCentavos = totalCentavos - valorBaseCentavos * totalParcelas;

  const valores = [];
  for (let i = 0; i < totalParcelas; i++) {
    const centavosParcela = i === 0 ? valorBaseCentavos + restoCentavos : valorBaseCentavos;
    valores.push(centavosParcela / 100);
  }
  return valores;
}

/**
 * Adiciona `meses` a uma data base `YYYY-MM-DD` operando estritamente em UTC.
 * Ajusta automaticamente para o último dia do mês caso o dia original exceda (ex: 31 de jan + 1 mês -> 28/29 de fev).
 *
 * @param {string} dataBaseStr - formato YYYY-MM-DD
 * @param {number} mesesAdicionais
 * @returns {string} YYYY-MM-DD
 */
function adicionarMesesUTC(dataBaseStr, mesesAdicionais) {
  const [ano, mes, dia] = dataBaseStr.split('-').map(Number);

  const anoAlvo = ano + Math.floor((mes - 1 + mesesAdicionais) / 12);
  const mesAlvoZeroBased = (mes - 1 + mesesAdicionais) % 12;

  // Último dia do mês alvo em UTC
  const ultimoDiaMesAlvo = new Date(Date.UTC(anoAlvo, mesAlvoZeroBased + 1, 0)).getUTCDate();
  const diaFinal = Math.min(dia, ultimoDiaMesAlvo);

  const yyyy = String(anoAlvo);
  const mm = String(mesAlvoZeroBased + 1).padStart(2, '0');
  const dd = String(diaFinal).padStart(2, '0');

  return `${yyyy}-${mm}-${dd}`;
}

class Lancamento {
  /**
   * Cria um lançamento único ou uma compra parcelada (N parcelas) em transação SQL (RF6).
   *
   * @param {{
   *   usuarioId: number,
   *   categoriaId: number,
   *   fonteDestinoId: number,
   *   tipo: 'entrada' | 'saida',
   *   descricao: string,
   *   valor: number,
   *   data: string,
   *   parcelas: number
   * }} dados
   * @returns {Promise<Array>} Lista de lançamentos criados
   */
  static async criar({
    usuarioId,
    categoriaId,
    fonteDestinoId,
    tipo,
    descricao,
    valor,
    data,
    parcelas = 1,
  }) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const totalParcelas = Number(parcelas) || 1;
      const grupoParcelamento = totalParcelas > 1 ? crypto.randomUUID() : null;
      const valoresParcelas = dividirEmParcelasCentavos(valor, totalParcelas);

      const criados = [];

      for (let i = 0; i < totalParcelas; i++) {
        const parcelaAtual = i + 1;
        const dataParcela = i === 0 ? data : adicionarMesesUTC(data, i);
        const valorParcela = valoresParcelas[i];

        const [result] = await connection.execute(
          `INSERT INTO lancamentos
            (usuario_id, categoria_id, fonte_destino_id, tipo, descricao, valor, data, parcela_atual, total_parcelas, grupo_parcelamento)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            usuarioId,
            categoriaId,
            fonteDestinoId,
            tipo,
            descricao,
            valorParcela,
            dataParcela,
            parcelaAtual,
            totalParcelas,
            grupoParcelamento,
          ]
        );

        criados.push({
          id: result.insertId,
          categoria_id: categoriaId,
          fonte_destino_id: fonteDestinoId,
          tipo,
          descricao,
          valor: Number(valorParcela),
          data: dataParcela,
          parcela_atual: parcelaAtual,
          total_parcelas: totalParcelas,
          grupo_parcelamento: grupoParcelamento,
        });
      }

      await connection.commit();
      return criados;
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  /**
   * Busca um lançamento específico pertencente ao usuário autenticado.
   *
   * @param {number} id
   * @param {number} usuarioId
   * @returns {Promise<object|null>}
   */
  static async buscarPorIdEUsuario(id, usuarioId) {
    const [rows] = await pool.execute(
      `SELECT
         l.id,
         l.categoria_id,
         c.nome AS categoria_nome,
         l.fonte_destino_id,
         f.nome AS fonte_destino_nome,
         f.tipo AS fonte_destino_tipo,
         l.tipo,
         l.descricao,
         l.valor,
         l.data,
         l.parcela_atual,
         l.total_parcelas,
         l.grupo_parcelamento,
         l.criado_em
       FROM lancamentos l
       INNER JOIN categorias c ON c.id = l.categoria_id
       INNER JOIN fontes_destinos f ON f.id = l.fonte_destino_id
       WHERE l.id = ? AND l.usuario_id = ?
       LIMIT 1`,
      [id, usuarioId]
    );

    if (!rows[0]) return null;
    return Lancamento.formatarLinha(rows[0]);
  }

  /**
   * Lista lançamentos do usuário autenticado com filtros dinâmicos, paginação (LIMIT 20)
   * e retorna também o resumo consolidado (entradas, saidas, saldo) do período filtrado.
   *
   * @param {number} usuarioId
   * @param {{
   *   inicio: string,
   *   fim: string,
   *   tipo?: string,
   *   categoriaId?: number,
   *   fonteDestinoId?: number,
   *   pagina?: number,
   *   limite?: number
   * }} filtros
   */
  static async listarPaginadoComResumo(usuarioId, filtros) {
    const {
      inicio,
      fim,
      tipo,
      categoriaId,
      fonteDestinoId,
      pagina = 1,
      limite = 20,
    } = filtros;

    const conditions = ['l.usuario_id = ?', 'l.data >= ?', 'l.data <= ?'];
    const params = [usuarioId, inicio, fim];

    if (tipo) {
      conditions.push('l.tipo = ?');
      params.push(tipo);
    }

    if (categoriaId) {
      conditions.push('l.categoria_id = ?');
      params.push(categoriaId);
    }

    if (fonteDestinoId) {
      conditions.push('l.fonte_destino_id = ?');
      params.push(fonteDestinoId);
    }

    const whereClause = conditions.join(' AND ');
    const offset = (pagina - 1) * limite;

    // 1. Consulta os lançamentos paginados
    const [rows] = await pool.query(
      `SELECT
         l.id,
         l.categoria_id,
         c.nome AS categoria_nome,
         l.fonte_destino_id,
         f.nome AS fonte_destino_nome,
         f.tipo AS fonte_destino_tipo,
         l.tipo,
         l.descricao,
         l.valor,
         l.data,
         l.parcela_atual,
         l.total_parcelas,
         l.grupo_parcelamento,
         l.criado_em
       FROM lancamentos l
       INNER JOIN categorias c ON c.id = l.categoria_id
       INNER JOIN fontes_destinos f ON f.id = l.fonte_destino_id
       WHERE ${whereClause}
       ORDER BY l.data DESC, l.id DESC
       LIMIT ? OFFSET ?`,
      [...params, Number(limite), Number(offset)]
    );

    // 2. Consulta contagem total e agregação de entradas e saídas do período filtrado
    const [resumoRows] = await pool.execute(
      `SELECT
         COUNT(*) AS total_registros,
         COALESCE(SUM(CASE WHEN l.tipo = 'entrada' THEN l.valor ELSE 0 END), 0) AS total_entradas,
         COALESCE(SUM(CASE WHEN l.tipo = 'saida' THEN l.valor ELSE 0 END), 0) AS total_saidas
       FROM lancamentos l
       WHERE ${whereClause}`,
      params
    );

    const agg = resumoRows[0] || {
      total_registros: 0,
      total_entradas: 0,
      total_saidas: 0,
    };

    const totalRegistros = Number(agg.total_registros) || 0;
    const entradas = Math.round(Number(agg.total_entradas) * 100) / 100;
    const saidas = Math.round(Number(agg.total_saidas) * 100) / 100;
    const saldo = Math.round((entradas - saidas) * 100) / 100;

    return {
      lancamentos: rows.map(Lancamento.formatarLinha),
      paginacao: {
        pagina: Number(pagina),
        limite: Number(limite),
        totalRegistros,
        totalPaginas: Math.ceil(totalRegistros / limite) || 1,
      },
      periodo: {
        inicio,
        fim,
      },
      resumo: {
        entradas,
        saidas,
        saldo,
      },
    };
  }

  /**
   * Atualiza um lançamento individual pertencente ao usuário autenticado.
   *
   * @param {number} id
   * @param {number} usuarioId
   * @param {{
   *   categoriaId: number,
   *   fonteDestinoId: number,
   *   tipo: string,
   *   descricao: string,
   *   valor: number,
   *   data: string
   * }} dados
   * @returns {Promise<boolean>}
   */
  static async atualizar(
    id,
    usuarioId,
    { categoriaId, fonteDestinoId, tipo, descricao, valor, data }
  ) {
    const [result] = await pool.execute(
      `UPDATE lancamentos
       SET categoria_id = ?,
           fonte_destino_id = ?,
           tipo = ?,
           descricao = ?,
           valor = ?,
           data = ?
       WHERE id = ? AND usuario_id = ?`,
      [categoriaId, fonteDestinoId, tipo, descricao, valor, data, id, usuarioId]
    );

    return result.affectedRows > 0;
  }

  /**
   * Exclui um lançamento único ou todas as parcelas do mesmo grupo_parcelamento (RF6).
   *
   * @param {number} id
   * @param {number} usuarioId
   * @param {boolean} todasParcelas
   * @returns {Promise<{ encontrado: boolean, excluidos: number }>}
   */
  static async excluir(id, usuarioId, todasParcelas = false) {
    const lancamento = await Lancamento.buscarPorIdEUsuario(id, usuarioId);
    if (!lancamento) {
      return { encontrado: false, excluidos: 0 };
    }

    if (todasParcelas && lancamento.grupo_parcelamento) {
      const [result] = await pool.execute(
        `DELETE FROM lancamentos
         WHERE grupo_parcelamento = ? AND usuario_id = ?`,
        [lancamento.grupo_parcelamento, usuarioId]
      );
      return { encontrado: true, excluidos: result.affectedRows };
    }

    const [result] = await pool.execute(
      `DELETE FROM lancamentos
       WHERE id = ? AND usuario_id = ?`,
      [id, usuarioId]
    );

    return { encontrado: true, excluidos: result.affectedRows };
  }

  static formatarLinha(row) {
    return {
      ...row,
      valor: Number(row.valor),
    };
  }
}

module.exports = Lancamento;
module.exports.dividirEmParcelasCentavos = dividirEmParcelasCentavos;
module.exports.adicionarMesesUTC = adicionarMesesUTC;

