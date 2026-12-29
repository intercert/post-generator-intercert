-- Impulsionar: campanhas criadas na Meta (sempre pausadas) a partir de posts publicados
CREATE TABLE `Boost` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `mediaRowId` VARCHAR(40) NOT NULL,
    `chave` VARCHAR(64) NOT NULL,
    `trava` VARCHAR(40) NULL,
    `estado` VARCHAR(20) NOT NULL,
    `titulo` VARCHAR(200) NOT NULL,
    `adAccountId` VARCHAR(30) NOT NULL,
    `campaignId` VARCHAR(40) NULL,
    `adSetId` VARCHAR(40) NULL,
    `creativeId` VARCHAR(40) NULL,
    `adId` VARCHAR(40) NULL,
    `diarioCentavos` INTEGER NOT NULL,
    `totalCentavos` INTEGER NOT NULL,
    `inicio` CHAR(10) NOT NULL,
    `fim` CHAR(10) NOT NULL,
    `publico` TEXT NOT NULL,
    `linkCodigo` VARCHAR(16) NULL,
    `motivo` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Boost_workspaceId_chave_key`(`workspaceId`, `chave`),
    UNIQUE INDEX `Boost_workspaceId_trava_key`(`workspaceId`, `trava`),
    INDEX `Boost_workspaceId_createdAt_idx`(`workspaceId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
