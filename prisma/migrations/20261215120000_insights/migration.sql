-- Insights dos posts publicados: uma linha por coleta (com sucesso ou falha), nunca atualizada.
-- Tabela nova: nada que já existe muda. Gerada com "prisma migrate diff", sem acessar nenhum banco.

-- CreateTable
CREATE TABLE `PostInsight` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `publicationId` VARCHAR(191) NOT NULL,
    `collectedAt` DATETIME(3) NOT NULL,
    `ok` BOOLEAN NOT NULL,
    `motivo` TEXT NULL,
    `reach` INTEGER NULL,
    `saved` INTEGER NULL,
    `shares` INTEGER NULL,
    `likes` INTEGER NULL,
    `comments` INTEGER NULL,
    `totalInteractions` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `PostInsight_workspaceId_publicationId_collectedAt_idx`(`workspaceId`, `publicationId`, `collectedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `PostInsight` ADD CONSTRAINT `PostInsight_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PostInsight` ADD CONSTRAINT `PostInsight_publicationId_fkey` FOREIGN KEY (`publicationId`) REFERENCES `Publication`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

