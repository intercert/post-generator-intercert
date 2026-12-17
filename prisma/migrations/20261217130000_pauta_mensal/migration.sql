-- CreateTable
CREATE TABLE `AgentSuggestion` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `agent` VARCHAR(30) NOT NULL,
    `date` CHAR(10) NOT NULL,
    `slot` INTEGER NOT NULL DEFAULT 1,
    `tema` VARCHAR(255) NOT NULL,
    `formato` VARCHAR(20) NOT NULL,
    `objetivo` VARCHAR(255) NOT NULL,
    `ocasiao` VARCHAR(255) NULL,
    `justificativa` TEXT NOT NULL,
    `status` ENUM('sugerida', 'aprovada', 'recusada') NOT NULL DEFAULT 'sugerida',
    `batchId` VARCHAR(40) NOT NULL,
    `calendarEntryId` VARCHAR(40) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AgentSuggestion_workspaceId_status_idx`(`workspaceId`, `status`),
    INDEX `AgentSuggestion_workspaceId_batchId_idx`(`workspaceId`, `batchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AgentSuggestion` ADD CONSTRAINT `AgentSuggestion_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

