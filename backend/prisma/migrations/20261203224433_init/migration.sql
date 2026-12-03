-- CreateTable
CREATE TABLE `usuarios` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(120) NOT NULL,
    `email` VARCHAR(150) NOT NULL,
    `cpf` CHAR(11) NOT NULL,
    `senha_hash` VARCHAR(255) NOT NULL,
    `criado_em` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_usuarios_email`(`email`),
    UNIQUE INDEX `uq_usuarios_cpf`(`cpf`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `categorias` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `usuario_id` INTEGER UNSIGNED NOT NULL,
    `nome` VARCHAR(80) NOT NULL,
    `tipo` ENUM('entrada', 'saida') NOT NULL,
    `criado_em` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_categorias_usuario_nome_tipo`(`usuario_id`, `nome`, `tipo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fontes_destinos` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `usuario_id` INTEGER UNSIGNED NOT NULL,
    `nome` VARCHAR(80) NOT NULL,
    `tipo` ENUM('conta', 'cartao_credito', 'dinheiro', 'outros') NOT NULL,
    `dia_fechamento` TINYINT UNSIGNED NULL,
    `dia_vencimento` TINYINT UNSIGNED NULL,
    `limite` DECIMAL(12, 2) NULL,
    `criado_em` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_fontes_usuario_nome`(`usuario_id`, `nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lancamentos` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `usuario_id` INTEGER UNSIGNED NOT NULL,
    `categoria_id` INTEGER UNSIGNED NOT NULL,
    `fonte_destino_id` INTEGER UNSIGNED NOT NULL,
    `tipo` ENUM('entrada', 'saida') NOT NULL,
    `descricao` VARCHAR(200) NOT NULL,
    `valor` DECIMAL(12, 2) NOT NULL,
    `data` DATE NOT NULL,
    `parcela_atual` TINYINT UNSIGNED NOT NULL DEFAULT 1,
    `total_parcelas` TINYINT UNSIGNED NOT NULL DEFAULT 1,
    `grupo_parcelamento` CHAR(36) NULL,
    `criado_em` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_lancamentos_usuario_data`(`usuario_id`, `data`),
    INDEX `idx_lancamentos_grupo_parcelamento`(`usuario_id`, `grupo_parcelamento`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `categorias` ADD CONSTRAINT `categorias_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fontes_destinos` ADD CONSTRAINT `fontes_destinos_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_usuario_id_fkey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_categoria_id_fkey` FOREIGN KEY (`categoria_id`) REFERENCES `categorias`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lancamentos` ADD CONSTRAINT `lancamentos_fonte_destino_id_fkey` FOREIGN KEY (`fonte_destino_id`) REFERENCES `fontes_destinos`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
