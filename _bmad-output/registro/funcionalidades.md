# Funcionalidades: decisão, fase e estado

Fonte da verdade do que será feito. Decisões do dono em 2026-12-14 ([decisoes](../decisoes-funcionalidades.md)). A coluna **Fase** é uma proposta minha, ainda sem aprovação do dono. A coluna **Estado** é atualizada a cada etapa; cada mudança também entra no [diário](diario.md).

| ID | Funcionalidade | Decisão do dono | Fase proposta | Épico | Estado |
|---|---|---|---|---|---|
| R-01 | Conectar a conta colando o token gerado no painel da Meta | Não vai ter (decisão do dono em 2026-12-14: só o login do Instagram) | - | E01 | descartado |
| R-02 | Mostrar o estado da conta (conectada, perto de vencer, vencida, revogada) | Vai ter | 1 | E01 | construída na história 1.1 (mostra o estado); a história 1.2 (construída) marca vencida/revogada quando a Meta recusa o token e avisa na tela, com "Conferir agora"; falta ver na Meta de verdade; falta testar com o banco real |
| R-03 | Renovar o token sozinho antes de vencer | Vai ter | 1 | E01 | descartada por ora (2026-12-15): o token do dono nunca expira; a revogação é coberta pela história 1.2 |
| R-04 | Desconectar a conta | Vai ter | 1 | E01 | construída na história 1.1; falta testar com o banco real |
| R-05 | Botão "Aprovar e publicar" na tela do post | Vai ter | 1 | E02 | construída na história 2.1; falta publicar de verdade (teste do dono no servidor) |
| R-06 | Publicar uma imagem com legenda no feed | Vai ter | 1 | E02 | construída na história 2.1; falta publicar de verdade (teste do dono no servidor) |
| R-07 | Marcar o item do calendário como "postado" sozinho | Vai ter | 1 | E02 | construída na história 2.1; falta publicar de verdade (teste do dono no servidor) |
| R-08 | Se a publicação falhar, mostrar o motivo e não marcar como postado | Vai ter | 1 | E02 | construída na história 2.1; falta publicar de verdade (teste do dono no servidor) |
| R-09 | Respeitar o limite diário de publicações da Meta | Vai ter | 1 | E02 | construída na história 2.1; falta publicar de verdade (teste do dono no servidor) |
| R-10 | Coletar os números de cada post publicado | Vai ter | 1 | E03 | construída na história 3.1; falta aplicar a migração, ligar o cron e testar com a Meta |
| R-11 | Tela com os números de cada post | Vai ter | 1 | E03 | construída na história 3.2; falta o dono ver com dados reais |
| R-12 | Botão "Atualizar insights" | Vai ter | 1 | E03 | construída na história 3.2; falta o dono ver com dados reais |
| R-13 | Comparar posts e ordenar por desempenho | Vai ter | 1 | E03 | construída na história 3.2 (ordenar por coluna e taxa de interação); falta o dono ver com dados reais |
| R-14 | Publicar stories | Vai ter | 2 | E02+ | decidido, não iniciado |
| R-15 | Publicar carrossel | Vai ter | 2 | E02+ | decidido, não iniciado |
| R-16 | Publicar reels e vídeo | Vai ter | 2 | E02+ | decidido, não iniciado |
| R-17 | Agendar a publicação para um dia e hora | Vai ter, **prioridade máxima do dono** | 1 (último passo, depois de publicar) | E02+ | construída na história 2.2; falta ligar o cron e testar no servidor |
| R-18 | Publicar em outras redes (Facebook, LinkedIn) | Depois | - | novo | decidido, não iniciado |
| R-19 | Escolher Claude, OpenAI ou Gemini por tarefa | Vai ter | 2 | E04 | decidido, não iniciado |
| R-20 | Registrar provedor, modelo e custo de cada chamada de IA | Depois (proposta: subir para Vai ter, pois R-21 depende) | 2 | E04 | decidido, não iniciado |
| R-21 | Teto de gasto de IA com aviso | Vai ter | 2 | E04 | decidido, não iniciado |
| R-22 | Mostrar erro em vez da foto padrão do Unsplash quando as IAs de imagem falham | Vai ter | 1 (fatia rápida) | E04 | construída em `feat/erro-sem-foto-padrao` (falta o dono ver na tela) |
| R-23 | Agente de pauta | Vai ter | 3 | E05 | decidido, não iniciado |
| R-24 | Agente de texto | Vai ter | 3 | E05 | decidido, não iniciado |
| R-25 | Agente de arte | Vai ter | 3 | E05 | decidido, não iniciado |
| R-26 | Agente revisor | Vai ter | 3 | E05 | decidido, não iniciado |
| R-27 | Agente analista | Vai ter | 3 | E05 | decidido, não iniciado |
| R-28 | Login por usuário | Vai ter | 4 | E06 | decidido, não iniciado |
| R-29 | Várias empresas no mesmo painel, isoladas | Vai ter | 4 | E06 | decidido, não iniciado |
| R-30 | Convidar pessoas e definir papéis | Vai ter | 4 | E06 | decidido, não iniciado |
| R-31 | Conectar o Instagram do cliente por login (login do Instagram, OAuth) | Vai ter | 1 (conta do dono) e 4 (clientes) | E01 e E06 | decidido, não iniciado |
| R-32 | White label: domínio, nome e identidade visual por cliente | Depois | 5 | E07 | decidido, não iniciado |
| R-33 | Planos, limites de uso e cobrança | Depois | 5 | E08 | decidido, não iniciado |
| R-34 | Fila de tarefas com nova tentativa | Vai ter | 2 | transversal | decidido, não iniciado |
| R-35 | Aprovação com comentários e histórico | Vai ter | 4 | E02+ | decidido, não iniciado |
| R-36 | Sugestão do melhor horário para postar | Vai ter | 3 | E03+ | decidido, não iniciado |
| R-37 | Relatório mensal automático | Vai ter | 3 | E03+ | decidido, não iniciado |
| R-38 | Banco de mídia e versões da marca | Vai ter | 4 | novo | decidido, não iniciado |
| R-39 | Registro de auditoria | Vai ter | 4 | E06 | decidido, não iniciado |
| R-40 | Alertas (token, falha ao publicar, custo) | Vai ter | 2 | transversal | decidido, não iniciado |
| R-41 | Sugestão de resposta a comentários pela IA, com aprovação | Vai ter | 3 | E05+ | decidido, não iniciado |
| R-42 | Monitoramento e testes automáticos a cada mudança (CI) | Vai ter | 1 (fatia rápida) | transversal | construída em `feat/ci-github-actions` (só a parte de testes; monitoramento em produção fica de fora; falta a primeira rodada no GitHub) |

Já existem e funcionam (R-00a a R-00d): gerar post com texto e arte e a marca; calendário de datas; marca aprendida de posts de exemplo; texto com Claude, OpenAI ou Gemini, com troca automática.

Contagem: 37 Vai ter, 4 Depois, 1 Não vai ter (R-01, descartado depois da lista inicial de 37, 5 e 0).
