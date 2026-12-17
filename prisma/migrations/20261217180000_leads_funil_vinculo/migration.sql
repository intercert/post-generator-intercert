-- AlterTable
ALTER TABLE `Funnel` ADD COLUMN `inicio` CHAR(10) NULL;

-- AlterTable
ALTER TABLE `FunnelPiece` ADD COLUMN `postDate` CHAR(10) NULL,
    ADD COLUMN `postSlot` INTEGER NULL;

-- CreateTable
CREATE TABLE `Lead` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `nome` VARCHAR(120) NOT NULL,
    `contato` VARCHAR(160) NULL,
    `origem` VARCHAR(20) NOT NULL,
    `funnelId` VARCHAR(40) NULL,
    `pieceId` VARCHAR(40) NULL,
    `estagio` ENUM('novo', 'conversando', 'proposta', 'ganho', 'perdido') NOT NULL DEFAULT 'novo',
    `valorCentavos` INTEGER NULL,
    `notas` TEXT NULL,
    `proximaAcao` VARCHAR(200) NULL,
    `proximaData` CHAR(10) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Lead_workspaceId_estagio_idx`(`workspaceId`, `estagio`),
    INDEX `Lead_workspaceId_funnelId_idx`(`workspaceId`, `funnelId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Lead` ADD CONSTRAINT `Lead_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

