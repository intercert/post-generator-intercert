-- CreateTable
CREATE TABLE `AgentRequest` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `titulo` VARCHAR(200) NOT NULL,
    `briefing` JSON NOT NULL,
    `estado` ENUM('rascunho', 'planejado', 'em_andamento', 'concluido', 'cancelado') NOT NULL DEFAULT 'rascunho',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AgentRequest_workspaceId_estado_idx`(`workspaceId`, `estado`),
    INDEX `AgentRequest_workspaceId_createdAt_idx`(`workspaceId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AgentTask` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `requestId` VARCHAR(191) NULL,
    `agent` VARCHAR(40) NOT NULL,
    `kind` VARCHAR(40) NOT NULL,
    `titulo` VARCHAR(200) NOT NULL,
    `input` JSON NULL,
    `output` JSON NULL,
    `estado` ENUM('pendente', 'em_andamento', 'aguardando_aprovacao', 'aprovada', 'recusada', 'falhou') NOT NULL DEFAULT 'pendente',
    `nota` TEXT NULL,
    `decididaEm` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AgentTask_workspaceId_estado_idx`(`workspaceId`, `estado`),
    INDEX `AgentTask_workspaceId_agent_idx`(`workspaceId`, `agent`),
    INDEX `AgentTask_requestId_idx`(`requestId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AgentSetting` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `agent` VARCHAR(40) NOT NULL,
    `autonomia` ENUM('sempre_pedir', 'pedir_so_o_importante') NOT NULL DEFAULT 'sempre_pedir',
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `AgentSetting_workspaceId_agent_key`(`workspaceId`, `agent`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AgentRequest` ADD CONSTRAINT `AgentRequest_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgentTask` ADD CONSTRAINT `AgentTask_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgentTask` ADD CONSTRAINT `AgentTask_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `AgentRequest`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgentSetting` ADD CONSTRAINT `AgentSetting_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

