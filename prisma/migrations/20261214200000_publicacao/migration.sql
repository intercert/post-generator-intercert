-- Publicações no Instagram: uma linha por tentativa de publicar um post, com o JPEG enviado à Meta.
-- Tabela nova: nada que já existe muda. Gerada com "prisma migrate diff", sem acessar nenhum banco.


-- CreateTable
CREATE TABLE `Publication` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `date` CHAR(10) NOT NULL,
    `slot` INTEGER NOT NULL DEFAULT 1,
    `igUserId` VARCHAR(40) NOT NULL,
    `legenda` TEXT NOT NULL,
    `jpeg` LONGBLOB NOT NULL,
    `estado` ENUM('rascunho', 'aprovada', 'agendada', 'publicando', 'publicada', 'falhou') NOT NULL DEFAULT 'aprovada',
    `creationId` VARCHAR(100) NULL,
    `mediaId` VARCHAR(100) NULL,
    `motivo` TEXT NULL,
    `approvedAt` DATETIME(3) NOT NULL,
    `agendadaPara` DATETIME(3) NULL,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Publication_workspaceId_date_slot_idx`(`workspaceId`, `date`, `slot`),
    INDEX `Publication_workspaceId_estado_idx`(`workspaceId`, `estado`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Publication` ADD CONSTRAINT `Publication_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

