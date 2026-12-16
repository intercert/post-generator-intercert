-- Posts reais: as mídias da conta do Instagram (inclusive as de fora do painel) e uma linha de números por coleta.
-- Tabelas novas: nada que já existe muda. Gerada com "prisma migrate diff", sem acessar nenhum banco.

-- CreateTable
CREATE TABLE `InstagramMedia` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `igUserId` VARCHAR(40) NOT NULL,
    `mediaId` VARCHAR(100) NOT NULL,
    `mediaType` VARCHAR(30) NOT NULL,
    `tipo` VARCHAR(20) NOT NULL,
    `permalink` VARCHAR(500) NULL,
    `thumbnailUrl` TEXT NULL,
    `legenda` TEXT NULL,
    `publishedAt` DATETIME(3) NOT NULL,
    `publicationId` VARCHAR(191) NULL,
    `lastSeenAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `InstagramMedia_workspaceId_publishedAt_idx`(`workspaceId`, `publishedAt`),
    INDEX `InstagramMedia_workspaceId_publicationId_idx`(`workspaceId`, `publicationId`),
    UNIQUE INDEX `InstagramMedia_workspaceId_mediaId_key`(`workspaceId`, `mediaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MediaInsight` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `mediaRowId` VARCHAR(191) NOT NULL,
    `collectedAt` DATETIME(3) NOT NULL,
    `ok` BOOLEAN NOT NULL,
    `motivo` TEXT NULL,
    `reach` INTEGER NULL,
    `views` INTEGER NULL,
    `likes` INTEGER NULL,
    `comments` INTEGER NULL,
    `saved` INTEGER NULL,
    `shares` INTEGER NULL,
    `totalInteractions` INTEGER NULL,
    `profileVisits` INTEGER NULL,
    `follows` INTEGER NULL,
    `avgWatchTime` DOUBLE NULL,
    `totalWatchTime` DOUBLE NULL,
    `skipRate` DOUBLE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MediaInsight_workspaceId_mediaRowId_collectedAt_idx`(`workspaceId`, `mediaRowId`, `collectedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `MediaInsight` ADD CONSTRAINT `MediaInsight_mediaRowId_fkey` FOREIGN KEY (`mediaRowId`) REFERENCES `InstagramMedia`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

