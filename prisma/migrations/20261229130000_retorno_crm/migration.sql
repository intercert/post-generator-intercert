-- Retorno ao lead (quando o dono marcou como feito) e envio ao CRM (quando foi enviado, para não duplicar sem querer).
ALTER TABLE `Lead` ADD COLUMN `retornoEm` DATETIME(3) NULL,
    ADD COLUMN `crmEnviadoEm` DATETIME(3) NULL;
