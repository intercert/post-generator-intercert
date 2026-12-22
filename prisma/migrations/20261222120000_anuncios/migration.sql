-- CreateTable
CREATE TABLE `AdsConfig` (
    `workspaceId` VARCHAR(191) NOT NULL,
    `adAccountId` VARCHAR(30) NOT NULL,
    `pixelId` VARCHAR(30) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`workspaceId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AdsConfig` ADD CONSTRAINT `AdsConfig_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
