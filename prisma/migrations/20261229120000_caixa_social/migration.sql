-- CreateTable
CREATE TABLE `CaixaSocialMarca` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `tipo` VARCHAR(12) NOT NULL,
    `chave` CHAR(64) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `CaixaSocialMarca_workspaceId_tipo_chave_key`(`workspaceId`, `tipo`, `chave`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
