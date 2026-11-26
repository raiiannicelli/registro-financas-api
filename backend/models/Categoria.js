const pool = require('../database/connection');

class Categoria {
  /**
   * Lista todas as categorias do usuário autenticado, com filtro opcional por tipo.
   *
   * @param {number} usuarioId
   * @param {string} [tipo] - 'entrada' | 'saida'
   * @returns {Promise<Array>}
   */
  static async listarPorUsuario(usuarioId, tipo) {
    if (tipo) {
      const [rows] = await pool.execute(
        `SELECT id, nome, tipo, criado_em
         FROM categorias
         WHERE usuario_id = ? AND tipo = ?
         ORDER BY tipo ASC, nome ASC`,
        [usuarioId, tipo]
      );
      return rows;
    }

    const [rows] = await pool.execute(
      `SELECT id, nome, tipo, criado_em
       FROM categorias
       WHERE usuario_id = ?
       ORDER BY tipo ASC, nome ASC`,
      [usuarioId]
    );
    return rows;
  }

  /**
   * Busca uma categoria específica garantindo que pertença ao usuário autenticado.
   *
   * @param {number} id
   * @param {number} usuarioId
   * @returns {Promise<object|null>}
   */
  static async buscarPorIdEUsuario(id, usuarioId) {
    const [rows] = await pool.execute(
      `SELECT id, nome, tipo, criado_em
       FROM categorias
       WHERE id = ? AND usuario_id = ?
       LIMIT 1`,
      [id, usuarioId]
    );
    return rows[0] || null;
  }

  /**
   * Cria uma nova categoria vinculada ao usuário autenticado.
   *
   * @param {{ usuarioId: number, nome: string, tipo: string }} dados
   * @returns {Promise<object>}
   */
  static async criar({ usuarioId, nome, tipo }) {
    const [result] = await pool.execute(
      `INSERT INTO categorias (usuario_id, nome, tipo)
       VALUES (?, ?, ?)`,
      [usuarioId, nome, tipo]
    );

    return {
      id: result.insertId,
      nome,
      tipo,
    };
  }

  /**
   * Atualiza nome e/ou tipo de uma categoria do usuário autenticado.
   *
   * @param {number} id
   * @param {number} usuarioId
   * @param {{ nome: string, tipo: string }} dados
   * @returns {Promise<boolean>} true se encontrou e atualizou, false caso não pertença ao usuário
   */
  static async atualizar(id, usuarioId, { nome, tipo }) {
    const [result] = await pool.execute(
      `UPDATE categorias
       SET nome = ?, tipo = ?
       WHERE id = ? AND usuario_id = ?`,
      [nome, tipo, id, usuarioId]
    );

    return result.affectedRows > 0;
  }

  /**
   * Exclui uma categoria do usuário autenticado.
   *
   * @param {number} id
   * @param {number} usuarioId
   * @returns {Promise<boolean>}
   */
  static async excluir(id, usuarioId) {
    const [result] = await pool.execute(
      `DELETE FROM categorias
       WHERE id = ? AND usuario_id = ?`,
      [id, usuarioId]
    );

    return result.affectedRows > 0;
  }
}

module.exports = Categoria;

