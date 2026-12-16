# Pedido para o Google Stitch (versão 2: visual atual, sem cara de template)

Versão 2, pedida pelo dono em 2026-12-16: "algo moderno, tudo que as IAs fazem sai igual, muito genérico". Troca o menu lateral por uma barra flutuante e um campo de comando, e passa a tela escura como principal. A versão 1 (menu lateral escuro, fundo claro) continua no `DESIGN.md` até o dono aprovar esta.

Cole o texto do bloco abaixo no Stitch. Salve o que ele gerar (capturas, HTML e o `.stitch/DESIGN.md`) em `imports/` desta run e avise a Sally.

```text
Design a modern web app called "Painel de marketing". It is a Social Media Management (SMM) tool: a social media management dashboard where a company plans, creates with AI, publishes, schedules and measures its social content. Instagram is the first and central network. The user is a non-technical marketing owner, not a data analyst. Desktop-first (1440px), plus a mobile version (390px) of screen 1. Dark theme is the PRIMARY one; also deliver screen 1 in a light variant.

THE GOAL: DO NOT LOOK LIKE A TEMPLATE
Avoid the generic AI-generated SaaS look: no purple-to-blue gradients, no default Inter + white cards + soft drop shadows, no fixed left sidebar full of icons, no stock illustrations, no emoji, no rainbow charts. It must feel like a premium 2026 product from a top US design-led startup (think the craft level of Linear, Raycast, Arc, Vercel, Attio, Granola; inspired by, never copied). Confident, a little editorial, with one memorable idea per screen.

NAVIGATION: NO SIDEBAR
1. A slim top bar: logo mark and company name on the left (workspace switcher), a centered command field "Pedir ou buscar…  ⌘K" (AI-native: the user can type "criar post sobre Natal" or "mostrar alcance dos reels"), and on the right a connection pill "@intercertsolucoes · Conectada" with a pulsing green dot, plus an avatar.
2. A floating dock, centered at the bottom, pill shaped, translucent frosted glass (backdrop blur, 1px inner highlight, subtle refraction, in the spirit of Apple's Liquid Glass), hovering above the content. Items in order: Visão geral, Posts, Stories, Público, Relatórios | a thin divider | Criar post (highlighted, accent color) | Calendário, Identidade. Only the active item shows its label (the pill morphs open smoothly); the others are icon only with a tooltip. On mobile it becomes the bottom tab bar.
3. Details open in a right-side inspector drawer that slides over, not in a fixed column.

VISUAL LANGUAGE
- Base: warm near-black #0A0A0B, surfaces #111113 and #17171A, hairline borders rgba(255,255,255,0.08), a very faint film grain over the background and one soft ambient glow behind the main content.
- Accent: a single vivid signal color, electric blue #3D6BFF (brand token, replaceable) used for the active state, main button and main chart line; plus a sharp lime #C8FF4D used only for positive deltas and "best" highlights. Violet only for the "Agendado" state. Everything else is neutral. All colors defined as tokens because this is a white-label product.
- Type: a characterful modern grotesk for headings and the signature sentence (Bricolage Grotesque, Funnel Display or Host Grotesk), a clean sans for UI (Geist or Instrument Sans), and a monospace (Geist Mono) for numbers, small uppercase labels and the keyboard hints. Big numerals with tabular figures.
- Bento grid: cards of clearly different sizes and aspect ratios, 16-20px radius, tight consistent gutters. Cards get a cursor-following spotlight glow on hover.
- Charts: thin 1.5px lines, no gridlines, a gradient fade under the line, a glowing dot on the latest point, dashed line for the previous period, rounded heatmap cells. Sparklines inside KPI cards. Delta chips with arrows.
- Small details that signal quality: keyboard shortcut hints (⌘K, G then P), animated count-up on numbers, skeletons that match each card shape, a sliding thumb on segmented controls, a subtle "AI insight" chip with a sparkle icon on cards where the system explains a number in one line.
- Post thumbnails are solid or duotone gradient tiles (no photos).

SIGNATURE ELEMENT
Every data screen opens with ONE large plain-language sentence (36-44px, heading font), the key words highlighted in the accent color or with a soft underline. Example: "A conta cresceu 96 seguidores nos últimos 30 dias, e os reels foram o que mais alcançou."

SCREENS
1. Visão geral. Period switcher (7 dias, 30 dias, 90 dias, Escolher datas) and "Comparando com os 30 dias antes". Bento: one large hero card with the "Alcance por dia" line chart (current solid, previous dashed) and the big number 48,2 mil (+12%); three smaller KPI cards with sparklines: Interações 3.940 (+8%), Seguidores 4.612 (+96 no período), Toques no perfil 212 (-4%); a card "Quando seus seguidores estão online" with a mini bar chart and "19h às 21h é o melhor horário"; a wide strip "O que mais alcançou neste período" with four post tiles (type chip Reel or Feed, reach).
2. Posts. Grid of tiles with type chip (Feed, Reel, Carrossel), origin chip ("Pelo painel"), reach and interactions. Filter chips and a sort menu. Selecting a tile opens the right inspector drawer: reach, views, likes, saves, average watch time, "pulam no início 38%", and a small chart "Como os números evoluíram".
3. Público. Bento: age and gender bars, top cities and country with percentages, and a weekly heatmap of when followers are online (days by hours).
4. Criar post. Split view. Left: the command-style form with Tema (textarea), Formato (Quadrado, Retrato, Story) and IA do texto (Claude, OpenAI, Gemini) as segmented controls, button "Gerar post". Right: the generated art preview and caption ("186 de 2.200 caracteres"), then a card "Publicar em @intercertsolucoes" with the single primary button "Aprovar e publicar agora" and, beside a date-time picker, a secondary violet button "Aprovar e agendar".
5. The command palette open (⌘K) over screen 1, with suggestions: "Criar post sobre Natal", "Ver reels do mês", "Agendar para quinta às 19h", "Abrir Calendário".

STATES (small variants or one states sheet)
Loading skeletons; empty state "Ainda não temos os números desta conta" with button "Coletar agora"; banner "O Instagram recusou o acesso. Reconecte a conta para voltar a ver os números."; chip "provisório" on the last two days; "sem dado" instead of zero; publication chips Agendado (violet), Publicado (lime), Falhou (red).

RULES
All on-screen text in Brazilian Portuguese. Numbers in Brazilian format (48,2 mil, 4.612, 12%, 18/12/2026, 19h). One primary button per screen. Text contrast at least 4.5:1 on dark and light, nothing smaller than 12px (the uppercase mono labels included). 4px spacing scale and a consistent radius system. Respect reduced-motion.

OUTPUT
Screens 1 to 5 on desktop, screen 1 in the light variant and on mobile, and the design system exported as .stitch/DESIGN.md (color tokens, type scale, spacing, radii, glass and glow recipes, component list).
```

## Depois do Stitch

1. Salve capturas, HTML e o `.stitch/DESIGN.md` em `ux-system-painel/imports/`.
2. Avise a Sally. Ela confere cores e contraste (texto claro sobre fundo escuro e o vidro translúcido costumam falhar), preenche o que o gerador esquece (estados, erros, permissões, tom de voz) e atualiza o `DESIGN.md` e o `EXPERIENCE.md`.
3. O desenho atual continua valendo até o novo ser aprovado.
