-- Link que leva para o site e as vendas que o site avisa
ALTER TABLE `TrackedLink` ADD COLUMN `url` VARCHAR(500) NULL;

CREATE TABLE `SiteSale` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `pedido` VARCHAR(80) NOT NULL,
    `linkId` VARCHAR(40) NOT NULL,
    `valorCentavos` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `SiteSale_workspaceId_pedido_key`(`workspaceId`, `pedido`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
