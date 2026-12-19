-- CreateTable
CREATE TABLE `AiSpendLimit` (
    `workspaceId` VARCHAR(191) NOT NULL,
    `monthlyLimitCents` INTEGER NULL,
    `alertPct` INTEGER NOT NULL DEFAULT 80,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`workspaceId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AiSpendLimit` ADD CONSTRAINT `AiSpendLimit_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
