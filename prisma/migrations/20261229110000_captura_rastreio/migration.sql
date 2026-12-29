-- AlterTable
ALTER TABLE `Lead` ADD COLUMN `linkId` VARCHAR(40) NULL,
    ADD COLUMN `aceiteEm` DATETIME(3) NULL,
    ADD COLUMN `aceiteTexto` TEXT NULL;

-- CreateIndex
CREATE INDEX `Lead_workspaceId_linkId_idx` ON `Lead`(`workspaceId`, `linkId`);

-- CreateTable
CREATE TABLE `TrackedLink` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `codigo` VARCHAR(16) NOT NULL,
    `destino` VARCHAR(20) NOT NULL,
    `origem` VARCHAR(20) NOT NULL,
    `titulo` VARCHAR(120) NOT NULL,
    `date` CHAR(10) NULL,
    `slot` INTEGER NULL,
    `funnelId` VARCHAR(40) NULL,
    `pieceId` VARCHAR(40) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `naBio` BOOLEAN NOT NULL DEFAULT false,
    `cliques` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `TrackedLink_codigo_key`(`codigo`),
    INDEX `TrackedLink_workspaceId_createdAt_idx`(`workspaceId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CaptureConfig` (
    `workspaceId` VARCHAR(191) NOT NULL,
    `bioCodigo` VARCHAR(16) NOT NULL,
    `whatsapp` VARCHAR(20) NULL,
    `aceiteTexto` TEXT NULL,
    `politicaUrl` VARCHAR(500) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `CaptureConfig_bioCodigo_key`(`bioCodigo`),
    PRIMARY KEY (`workspaceId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
