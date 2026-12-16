-- Números diários da conta do Instagram e leitura semanal do público: uma linha nova por coleta, nunca atualizada.
-- Tabelas novas: nada que já existe muda. Gerada com "prisma migrate diff", sem acessar nenhum banco.


-- CreateTable
CREATE TABLE `AccountInsightDaily` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `igUserId` VARCHAR(40) NOT NULL,
    `day` CHAR(10) NOT NULL,
    `collectedAt` DATETIME(3) NOT NULL,
    `provisional` BOOLEAN NOT NULL,
    `followersCount` INTEGER NULL,
    `newFollowers` INTEGER NULL,
    `reach` INTEGER NULL,
    `views` INTEGER NULL,
    `profileViews` INTEGER NULL,
    `accountsEngaged` INTEGER NULL,
    `totalInteractions` INTEGER NULL,
    `profileLinksTaps` INTEGER NULL,
    `motivo` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AccountInsightDaily_workspaceId_day_collectedAt_idx`(`workspaceId`, `day`, `collectedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AudienceSnapshot` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `igUserId` VARCHAR(40) NOT NULL,
    `collectedAt` DATETIME(3) NOT NULL,
    `followersCount` INTEGER NULL,
    `ageGenderJson` TEXT NULL,
    `citiesJson` TEXT NULL,
    `countriesJson` TEXT NULL,
    `engagedJson` TEXT NULL,
    `onlineJson` MEDIUMTEXT NULL,
    `motivo` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AudienceSnapshot_workspaceId_collectedAt_idx`(`workspaceId`, `collectedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
