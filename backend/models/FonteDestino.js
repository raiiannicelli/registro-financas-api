const pool = require('../database/connection');

class FonteDestino {
  /**
   * Lista todas as fontes/destinos do usuário autenticado, com filtro opcional por tipo.
   *
   * @param {number} usuarioId
   * @param {string} [tipo] - 'conta' | 'cartao_credito' | 'dinheiro' | 'outros'
   * @returns {Promise<Array>}
   */
  static async listarPorUsuario(usuarioId, tipo) {
    let query = `
      SELECT id, nome, tipo, dia_fechamento, dia_vencimento, limite, criado_em
      FROM fontes_destinos
      WHERE usuario_id = ?
    `;
    const params = [usuarioId];

    if (tipo) {
      query += ` AND tipo = ?`;
      params.push(tipo);
    }

    query += ` ORDER BY tipo ASC, nome ASC`;

    const [rows] = await pool.execute(query, params);
    return rows.map(FonteDestino.formatarLinha);
  }

  /**
   * Busca uma fonte/destino pelo ID garantindo ownership do usuário autenticado.
   *
   * @param {number} id
   * @param {number} usuarioId
   * @returns {Promise<object|null>}
   */
  static async buscarPorIdEUsuario(id, usuarioId) {
    const [rows] = await pool.execute(
      `SELECT id, nome, tipo, dia_fechamento, dia_vencimento, limite, criado_em
       FROM fontes_destinos
       WHERE id = ? AND usuario_id = ?
       LIMIT 1`,
      [id, usuarioId]
    );

    if (!rows[0]) return null;
    return FonteDestino.formatarLinha(rows[0]);
  }

  /**
   * Cria uma nova fonte/destino para o usuário autenticado.
   *
   * @param {{
   *   usuarioId: number,
   *   nome: string,
   *   tipo: string,
   *   diaFechamento: number|null,
   *   diaVencimento: number|null,
   *   limite: number|null
   * }} dados
   * @returns {Promise<object>}
   */
  static async criar({
    usuarioId,
    nome,
    tipo,
    diaFechamento = null,
    diaVencimento = null,
    limite = null,
  }) {
    const [result] = await pool.execute(
      `INSERT INTO fontes_destinos (usuario_id, nome, tipo, dia_fechamento, dia_vencimento, limite)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [usuarioId, nome, tipo, diaFechamento, diaVencimento, limite]
    );

    return {
      id: result.insertId,
      nome,
      tipo,
      dia_fechamento: diaFechamento,
      dia_vencimento: diaVencimento,
      limite: limite !== null ? Number(limite) : null,
    };
  }

  /**
   * Atualiza uma fonte/destino existente do usuário autenticado.
   *
   * @param {number} id
   * @param {number} usuarioId
   * @param {{
   *   nome: string,
   *   tipo: string,
   *   diaFechamento: number|null,
   *   diaVencimento: number|null,
   *   limite: number|null
   * }} dados
   * @returns {Promise<boolean>}
   */
  static async atualizar(
    id,
    usuarioId,
    { nome, tipo, diaFechamento = null, diaVencimento = null, limite = null }
  ) {
    const [result] = await pool.execute(
      `UPDATE fontes_destinos
       SET nome = ?, tipo = ?, dia_fechamento = ?, dia_vencimento = ?, limite = ?
       WHERE id = ? AND usuario_id = ?`,
      [nome, tipo, diaFechamento, diaVencimento, limite, id, usuarioId]
    );

    return result.affectedRows > 0;
  }

  /**
   * Exclui uma fonte/destino pertencente ao usuário autenticado.
   *
   * @param {number} id
   * @param {number} usuarioId
   * @returns {Promise<boolean>}
   */
  static async excluir(id, usuarioId) {
    const [result] = await pool.execute(
      `DELETE FROM fontes_destinos
       WHERE id = ? AND usuario_id = ?`,
      [id, usuarioId]
    );

    return result.affectedRows > 0;
  }

  /**
   * Converte o campo DECIMAL `limite` retornado como string pelo mysql2 em Number.
   */
  static formatarLinha(row) {
    return {
      ...row,
      limite: row.limite !== null && row.limite !== undefined ? Number(row.limite) : null,
    };
  }
}

module.exports = FonteDestino;

