-- CreateTable
CREATE TABLE `ProductContent` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NOT NULL,
    `funnelId` VARCHAR(40) NOT NULL,
    `pieceId` VARCHAR(40) NOT NULL,
    `tipo` VARCHAR(10) NOT NULL,
    `videoId` VARCHAR(40) NULL,
    `texto` MEDIUMTEXT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductContent_workspaceId_idx`(`workspaceId`),
    UNIQUE INDEX `ProductContent_productId_pieceId_key`(`productId`, `pieceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ProductContent` ADD CONSTRAINT `ProductContent_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

