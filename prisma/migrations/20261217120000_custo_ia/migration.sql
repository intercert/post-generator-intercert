-- CreateTable
CREATE TABLE `AiUsage` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `task` VARCHAR(40) NOT NULL,
    `provider` VARCHAR(20) NOT NULL,
    `model` VARCHAR(80) NOT NULL,
    `inputTokens` INTEGER NULL,
    `outputTokens` INTEGER NULL,
    `costMicroUsd` INTEGER NULL,
    `ms` INTEGER NOT NULL,
    `ok` BOOLEAN NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AiUsage_workspaceId_createdAt_idx`(`workspaceId`, `createdAt`),
    INDEX `AiUsage_workspaceId_task_idx`(`workspaceId`, `task`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AiUsage` ADD CONSTRAINT `AiUsage_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

