-- CreateTable
CREATE TABLE `Funnel` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `titulo` VARCHAR(200) NOT NULL,
    `briefing` JSON NOT NULL,
    `resumo` TEXT NOT NULL,
    `etapas` JSON NOT NULL,
    `estado` ENUM('rascunho', 'aprovado', 'arquivado') NOT NULL DEFAULT 'rascunho',
    `taskId` VARCHAR(40) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Funnel_workspaceId_estado_idx`(`workspaceId`, `estado`),
    INDEX `Funnel_workspaceId_createdAt_idx`(`workspaceId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FunnelPiece` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `funnelId` VARCHAR(191) NOT NULL,
    `etapa` VARCHAR(20) NOT NULL,
    `tipo` VARCHAR(20) NOT NULL,
    `ordem` INTEGER NOT NULL,
    `titulo` VARCHAR(200) NOT NULL,
    `tema` VARCHAR(500) NOT NULL,
    `cta` VARCHAR(200) NOT NULL,
    `dia` INTEGER NOT NULL,
    `texto` TEXT NULL,
    `requestId` VARCHAR(40) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `FunnelPiece_funnelId_ordem_idx`(`funnelId`, `ordem`),
    INDEX `FunnelPiece_workspaceId_requestId_idx`(`workspaceId`, `requestId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Funnel` ADD CONSTRAINT `Funnel_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FunnelPiece` ADD CONSTRAINT `FunnelPiece_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FunnelPiece` ADD CONSTRAINT `FunnelPiece_funnelId_fkey` FOREIGN KEY (`funnelId`) REFERENCES `Funnel`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

