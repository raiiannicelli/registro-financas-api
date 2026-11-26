require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function resetarBancoLimpo() {
  const args = process.argv.slice(2);
  const limparTabelas = args.includes('--clean');

  console.log('Conectando ao MySQL...');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
    dateStrings: true,
  });

  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSQL = fs.readFileSync(schemaPath, 'utf8');

    console.log('Executando schema.sql...');
    await connection.query(schemaSQL);

    if (limparTabelas) {
      console.log('Limpando todas as tabelas...');
      await connection.query(`
        USE ${process.env.DB_NAME};
        SET FOREIGN_KEY_CHECKS = 0;
        TRUNCATE TABLE lancamentos;
        TRUNCATE TABLE fontes_destinos;
        TRUNCATE TABLE categorias;
        TRUNCATE TABLE usuarios;
        SET FOREIGN_KEY_CHECKS = 1;
      `);
      console.log('Tabelas zeradas.');
    }

    console.log('Banco de dados pronto.');
  } finally {
    await connection.end();
  }
}

resetarBancoLimpo().catch((err) => {
  console.error('Erro ao configurar banco de dados:', err.message);
  process.exit(1);
});
