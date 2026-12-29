-- Plano de anúncios: a análise e as aprovações, uma por estratégia ou funil
CREATE TABLE `AdPlan` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `origem` VARCHAR(12) NOT NULL,
    `origemId` VARCHAR(60) NOT NULL,
    `plano` JSON NOT NULL,
    `analisadoEm` DATETIME(3) NOT NULL,

    UNIQUE INDEX `AdPlan_workspaceId_origem_origemId_key`(`workspaceId`, `origem`, `origemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `AdPlan` ADD CONSTRAINT `AdPlan_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
