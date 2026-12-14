# Decisões do dono sobre as funcionalidades

Fonte: lista `requisitos.html`, preenchida pelo dono em 2026-12-14. Registro fiel; os comentários do PM e do arquiteto estão em "Efeitos no plano".

## Vai ter (37)

R-02, R-03, R-04, R-05, R-06, R-07, R-08, R-09, R-10, R-11, R-12, R-13, R-14, R-15, R-16, R-17, R-19, R-21, R-22, R-23, R-24, R-25, R-26, R-27, R-28, R-29, R-30, R-31, R-34, R-35, R-36, R-37, R-38, R-39, R-40, R-41, R-42.

## Depois (5)

| ID | Funcionalidade |
|---|---|
| R-01 | Conectar a conta colando o token gerado no painel da Meta |
| R-18 | Publicar em outras redes (Facebook, LinkedIn) |
| R-20 | Registrar provedor, modelo e custo de cada chamada de IA |
| R-32 | White label: domínio, nome e identidade visual de cada cliente |
| R-33 | Planos, limites de uso e cobrança |

## Não vai ter

Nenhuma.

## Efeitos no plano (a confirmar com o dono)

| # | Efeito | Itens |
|---|---|---|
| 1 | O dono quer o **login do Instagram (OAuth)** e adiou o token colado. A arquitetura (AD-3) previa o token colado na primeira entrega; precisa mudar. O OAuth exige um endereço HTTPS público já em E01 | R-01 e R-31 |
| 2 | **Conflito:** o teto de gasto de IA precisa do custo registrado, mas o registro de custo ficou "Depois" | R-20 e R-21 |
| 3 | A fila de tarefas e o agendamento de publicação entram no plano. A AD-5 rejeitou fila externa na primeira entrega; precisa ser revista, e depende de onde o app roda (OQ-7) | R-17 e R-34 |
| 4 | Carrossel exige várias imagens por post (hoje o post tem uma); reels exigem um vídeo (o app não gera vídeo) | R-15 e R-16 |
| 5 | Login por usuário, várias empresas e papéis entram como "Vai ter"; white label e cobrança ficam "Depois" | R-28 a R-30, R-32, R-33 |
| 6 | Conectar contas de clientes exige revisão do app na Meta e verificação da empresa, com prazo que não controlamos | R-31 |
| 7 | O PRD e a arquitetura precisam ser refeitos com esse recorte antes de a Sofia fatiar | todos |
