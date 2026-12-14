-- Conta do Instagram conectada a cada empresa. O token fica cifrado (AES-256-GCM) e nunca sai do servidor.
-- Tabela nova: nada que já existe muda. Gerada com "prisma migrate diff", sem acessar nenhum banco.


-- CreateTable
CREATE TABLE `InstagramAccount` (
    `id` VARCHAR(191) NOT NULL,
    `workspaceId` VARCHAR(191) NOT NULL,
    `igUserId` VARCHAR(40) NOT NULL,
    `username` VARCHAR(120) NOT NULL,
    `tokenCifrado` TEXT NOT NULL,
    `estado` ENUM('conectada', 'perto_de_vencer', 'vencida', 'revogada') NOT NULL DEFAULT 'conectada',
    `motivo` TEXT NULL,
    `venceEm` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `InstagramAccount_workspaceId_idx`(`workspaceId`),
    UNIQUE INDEX `InstagramAccount_workspaceId_igUserId_key`(`workspaceId`, `igUserId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `InstagramAccount` ADD CONSTRAINT `InstagramAccount_workspaceId_fkey` FOREIGN KEY (`workspaceId`) REFERENCES `Workspace`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

