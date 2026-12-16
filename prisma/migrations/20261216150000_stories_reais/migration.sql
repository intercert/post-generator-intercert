-- Stories reais: uma linha por story da conta (InstagramStory) e uma linha nova por coleta de números (StoryInsight).
-- Tabelas novas: nada que já existe muda. Gerada com "prisma migrate diff", sem acessar nenhum banco.

-- CreateTable
CREATE TABLE `InstagramStory` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `mediaId` VARCHAR(100) NOT NULL,
    `igUserId` VARCHAR(40) NOT NULL,
    `tipo` ENUM('imagem', 'video') NOT NULL,
    `permalink` VARCHAR(500) NULL,
    `miniatura` TEXT NULL,
    `legenda` TEXT NULL,
    `publicadoEm` DATETIME(3) NOT NULL,
    `expiraEm` DATETIME(3) NOT NULL,
    `primeiraVezVistoEm` DATETIME(3) NOT NULL,
    `ultimaVezVistoEm` DATETIME(3) NOT NULL,
    `expirado` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `InstagramStory_workspaceId_publicadoEm_idx`(`workspaceId`, `publicadoEm`),
    INDEX `InstagramStory_workspaceId_expirado_idx`(`workspaceId`, `expirado`),
    UNIQUE INDEX `InstagramStory_workspaceId_mediaId_key`(`workspaceId`, `mediaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StoryInsight` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `storyId` VARCHAR(191) NOT NULL,
    `collectedAt` DATETIME(3) NOT NULL,
    `ok` BOOLEAN NOT NULL,
    `motivo` TEXT NULL,
    `reach` INTEGER NULL,
    `views` INTEGER NULL,
    `replies` INTEGER NULL,
    `shares` INTEGER NULL,
    `follows` INTEGER NULL,
    `profileVisits` INTEGER NULL,
    `totalInteractions` INTEGER NULL,
    `tapsForward` INTEGER NULL,
    `tapsBack` INTEGER NULL,
    `exits` INTEGER NULL,
    `nextStory` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `StoryInsight_workspaceId_storyId_collectedAt_idx`(`workspaceId`, `storyId`, `collectedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `StoryInsight` ADD CONSTRAINT `StoryInsight_storyId_fkey` FOREIGN KEY (`storyId`) REFERENCES `InstagramStory`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

