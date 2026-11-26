const pool = require('../database/connection');

/**
 * As 9 categorias padrão criadas automaticamente no onboarding do usuário (RF1).
 */
const CATEGORIAS_PADRAO = [
  { nome: 'Salário', tipo: 'entrada' },
  { nome: 'Freelance', tipo: 'entrada' },
  { nome: 'Investimentos', tipo: 'entrada' },
  { nome: 'Alimentação', tipo: 'saida' },
  { nome: 'Moradia', tipo: 'saida' },
  { nome: 'Transporte', tipo: 'saida' },
  { nome: 'Saúde', tipo: 'saida' },
  { nome: 'Educação', tipo: 'saida' },
  { nome: 'Lazer', tipo: 'saida' },
];

class Usuario {
  /**
   * Cria o usuário e executa o onboarding transacional (9 categorias + "Conta corrente").
   * Caso qualquer etapa falhe, executa rollback completo.
   *
   * @param {{ nome: string, email: string, cpf: string, senhaHash: string }} dados
   * @returns {Promise<{ id: number, nome: string, email: string, cpf: string }>}
   */
  static async criarComOnboarding({ nome, email, cpf, senhaHash }) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      // 1. Insere o usuário
      const [resultUsuario] = await connection.execute(
        `INSERT INTO usuarios (nome, email, cpf, senha_hash)
         VALUES (?, ?, ?, ?)`,
        [nome, email, cpf, senhaHash]
      );

      const usuarioId = resultUsuario.insertId;

      // 2. Insere as 9 categorias padrão em lote
      const valoresCategorias = CATEGORIAS_PADRAO.map((cat) => [
        usuarioId,
        cat.nome,
        cat.tipo,
      ]);

      await connection.query(
        `INSERT INTO categorias (usuario_id, nome, tipo) VALUES ?`,
        [valoresCategorias]
      );

      // 3. Insere a fonte/destino padrão "Conta corrente"
      await connection.execute(
        `INSERT INTO fontes_destinos (usuario_id, nome, tipo)
         VALUES (?, 'Conta corrente', 'conta')`,
        [usuarioId]
      );

      await connection.commit();

      return {
        id: usuarioId,
        nome,
        email,
        cpf,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * Busca um usuário pelo e-mail normalizado (usado no login - RF2).
   *
   * @param {string} email
   * @returns {Promise<object|null>}
   */
  static async buscarPorEmail(email) {
    const [rows] = await pool.execute(
      `SELECT id, nome, email, cpf, senha_hash, criado_em
       FROM usuarios
       WHERE email = ?
       LIMIT 1`,
      [email]
    );
    return rows[0] || null;
  }

  /**
   * Busca os dados públicos do perfil do usuário autenticado pelo ID (RF2 - GET /auth/me).
   * Jamais seleciona ou retorna a coluna senha_hash.
   *
   * @param {number} id
   * @returns {Promise<object|null>}
   */
  static async buscarPorId(id) {
    const [rows] = await pool.execute(
      `SELECT id, nome, email, cpf, criado_em
       FROM usuarios
       WHERE id = ?
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }
}

module.exports = Usuario;

