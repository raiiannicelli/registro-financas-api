require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

async function main() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root123',
    database: process.env.DB_NAME || 'financas_db',
  });

  const senhaHash = await bcrypt.hash('123456', 10);

  const perfis = [
    { nome: 'Usuario Demo', email: 'demo@financas.com', cpf: '11111111111' },
    { nome: 'Admin Financeiro', email: 'admin@financas.com', cpf: '22222222222' },
  ];

  const categoriasPadrao = [
    ['Salario', 'entrada'],
    ['Freelance', 'entrada'],
    ['Alimentacao', 'saida'],
    ['Moradia', 'saida'],
    ['Transporte', 'saida'],
    ['Lazer', 'saida'],
    ['Assinaturas', 'saida'],
    ['Saude', 'saida'],
  ];

  for (const perfil of perfis) {
    await pool.execute(
      `INSERT INTO usuarios (nome, email, cpf, senha_hash)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE senha_hash = VALUES(senha_hash)`,
      [perfil.nome, perfil.email, perfil.cpf, senhaHash]
    );

    const [rows] = await pool.execute('SELECT id FROM usuarios WHERE email = ?', [perfil.email]);
    const usuarioId = rows[0].id;

    for (const [nome, tipo] of categoriasPadrao) {
      await pool.execute(
        `INSERT IGNORE INTO categorias (usuario_id, nome, tipo) VALUES (?, ?, ?)`,
        [usuarioId, nome, tipo]
      );
    }

    await pool.execute(
      `INSERT IGNORE INTO fontes_destinos (usuario_id, nome, tipo) VALUES (?, 'Conta Principal', 'conta')`,
      [usuarioId]
    );
  }

  await pool.end();
  console.log('Seed concluido: perfis, categorias e Conta Principal.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
