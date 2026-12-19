-- AlterTable
ALTER TABLE `Post` ADD COLUMN `carouselTaskId` VARCHAR(40) NULL;

-- CreateTable
CREATE TABLE `CarouselSlide` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(40) NOT NULL,
    `ordem` INTEGER NOT NULL,
    `imageType` VARCHAR(40) NOT NULL,
    `image` LONGBLOB NOT NULL,
    `imageProvider` VARCHAR(160) NOT NULL,
    `aviso` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `CarouselSlide_taskId_ordem_key`(`taskId`, `ordem`),
    INDEX `CarouselSlide_workspaceId_taskId_idx`(`workspaceId`, `taskId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CarouselSlide` ADD CONSTRAINT `CarouselSlide_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
