-- CreateTable
CREATE TABLE `Pipeline` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `estrategiaId` VARCHAR(191) NULL,
    `titulo` VARCHAR(200) NOT NULL,
    `dados` JSON NOT NULL,
    `imagem` LONGTEXT NULL,
    `publicacaoId` VARCHAR(191) NULL,
    `versao` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Pipeline_workspaceId_updatedAt_idx`(`workspaceId`, `updatedAt`),
    INDEX `Pipeline_estrategiaId_idx`(`estrategiaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Pipeline` ADD CONSTRAINT `Pipeline_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Pipeline` ADD CONSTRAINT `Pipeline_estrategiaId_fkey` FOREIGN KEY (`estrategiaId`) REFERENCES `SalesStrategy`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
