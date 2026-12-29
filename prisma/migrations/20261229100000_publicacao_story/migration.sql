-- Story do Instagram: a publicação guarda o tipo aprovado. As linhas existentes são todas de feed (padrão false).
-- AlterTable
ALTER TABLE `Publication` ADD COLUMN `story` BOOLEAN NOT NULL DEFAULT false;
