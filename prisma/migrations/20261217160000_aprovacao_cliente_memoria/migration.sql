-- CreateTable
CREATE TABLE `ClientApproval` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(40) NULL,
    `date` CHAR(10) NULL,
    `slot` INTEGER NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `estado` ENUM('aguardando', 'aprovado', 'ajustes', 'expirado', 'cancelado') NOT NULL DEFAULT 'aguardando',
    `nomeCliente` VARCHAR(120) NULL,
    `comentario` TEXT NULL,
    `expiraEm` DATETIME(3) NOT NULL,
    `respondidoEm` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ClientApproval_tokenHash_key`(`tokenHash`),
    INDEX `ClientApproval_workspaceId_estado_idx`(`workspaceId`, `estado`),
    INDEX `ClientApproval_workspaceId_taskId_idx`(`workspaceId`, `taskId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ClientMemory` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `tipo` VARCHAR(20) NOT NULL,
    `texto` TEXT NOT NULL,
    `origem` VARCHAR(20) NOT NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ClientMemory_workspaceId_ativo_idx`(`workspaceId`, `ativo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ClientApproval` ADD CONSTRAINT `ClientApproval_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ClientMemory` ADD CONSTRAINT `ClientMemory_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

