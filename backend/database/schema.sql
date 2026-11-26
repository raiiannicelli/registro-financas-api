-- ============================================================================
-- SCHEMA RELACIONAL — FINANÇAS PESSOAIS & MOTOR DE FATURAS (MySQL 8.0.16+)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS financas_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE financas_db;

-- 1. Tabela de Usuários
CREATE TABLE IF NOT EXISTS usuarios (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL,
  cpf CHAR(11) NOT NULL,
  senha_hash VARCHAR(255) NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_usuarios_email UNIQUE (email),
  CONSTRAINT uq_usuarios_cpf UNIQUE (cpf)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabela de Categorias
CREATE TABLE IF NOT EXISTS categorias (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT UNSIGNED NOT NULL,
  nome VARCHAR(80) NOT NULL,
  tipo ENUM('entrada', 'saida') NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_categorias_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE,
  CONSTRAINT uq_categorias_usuario_nome_tipo
    UNIQUE (usuario_id, nome, tipo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabela de Fontes e Destinos (Contas, Cartões de Crédito, Dinheiro, Outros)
CREATE TABLE IF NOT EXISTS fontes_destinos (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT UNSIGNED NOT NULL,
  nome VARCHAR(80) NOT NULL,
  tipo ENUM('conta', 'cartao_credito', 'dinheiro', 'outros') NOT NULL,
  dia_fechamento TINYINT UNSIGNED NULL,
  dia_vencimento TINYINT UNSIGNED NULL,
  limite DECIMAL(12, 2) NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_fontes_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE,
  CONSTRAINT uq_fontes_usuario_nome
    UNIQUE (usuario_id, nome),
  CONSTRAINT chk_dia_fechamento
    CHECK (dia_fechamento IS NULL OR (dia_fechamento BETWEEN 1 AND 31)),
  CONSTRAINT chk_dia_vencimento
    CHECK (dia_vencimento IS NULL OR (dia_vencimento BETWEEN 1 AND 31)),
  CONSTRAINT chk_limite_positivo
    CHECK (limite IS NULL OR limite > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabela de Lançamentos Financeiros (com suporte a parcelamento)
CREATE TABLE IF NOT EXISTS lancamentos (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT UNSIGNED NOT NULL,
  categoria_id INT UNSIGNED NOT NULL,
  fonte_destino_id INT UNSIGNED NOT NULL,
  tipo ENUM('entrada', 'saida') NOT NULL,
  descricao VARCHAR(200) NOT NULL,
  valor DECIMAL(12, 2) NOT NULL,
  data DATE NOT NULL,
  parcela_atual TINYINT UNSIGNED NOT NULL DEFAULT 1,
  total_parcelas TINYINT UNSIGNED NOT NULL DEFAULT 1,
  grupo_parcelamento CHAR(36) NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_lancamentos_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_lancamentos_categoria
    FOREIGN KEY (categoria_id) REFERENCES categorias(id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_lancamentos_fonte_destino
    FOREIGN KEY (fonte_destino_id) REFERENCES fontes_destinos(id)
    ON DELETE RESTRICT,
  CONSTRAINT chk_valor_positivo
    CHECK (valor > 0),
  CONSTRAINT chk_parcelas_validas
    CHECK (parcela_atual >= 1 AND total_parcelas >= 1 AND parcela_atual <= total_parcelas),
  INDEX idx_lancamentos_usuario_data (usuario_id, data),
  INDEX idx_lancamentos_grupo_parcelamento (usuario_id, grupo_parcelamento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

