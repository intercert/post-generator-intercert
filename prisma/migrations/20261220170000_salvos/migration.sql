-- CreateTable
CREATE TABLE `SavedTrafficPlan` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `titulo` VARCHAR(200) NOT NULL,
    `briefing` JSON NOT NULL,
    `resultado` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SavedTrafficPlan_workspaceId_createdAt_idx`(`workspaceId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SavedCampaign` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `pedido` VARCHAR(500) NOT NULL,
    `comPesquisa` BOOLEAN NOT NULL,
    `pesquisaId` VARCHAR(40) NULL,
    `estrategiaId` VARCHAR(40) NULL,
    `roteiroId` VARCHAR(40) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `SavedCampaign_workspaceId_createdAt_idx`(`workspaceId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StrategyArt` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `estrategiaId` VARCHAR(191) NOT NULL,
    `camada` INTEGER NOT NULL,
    `versao` INTEGER NOT NULL,
    `escolhida` BOOLEAN NOT NULL DEFAULT false,
    `titulo` VARCHAR(255) NOT NULL,
    `legenda` TEXT NOT NULL,
    `aviso` TEXT NOT NULL,
    `fileName` VARCHAR(120) NOT NULL,
    `mime` VARCHAR(40) NOT NULL,
    `imagem` LONGBLOB NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `StrategyArt_workspaceId_estrategiaId_idx`(`workspaceId`, `estrategiaId`),
    UNIQUE INDEX `StrategyArt_estrategiaId_camada_versao_key`(`estrategiaId`, `camada`, `versao`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SavedTrafficPlan` ADD CONSTRAINT `SavedTrafficPlan_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SavedCampaign` ADD CONSTRAINT `SavedCampaign_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StrategyArt` ADD CONSTRAINT `StrategyArt_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StrategyArt` ADD CONSTRAINT `StrategyArt_estrategiaId_fkey` FOREIGN KEY (`estrategiaId`) REFERENCES `SalesStrategy`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
