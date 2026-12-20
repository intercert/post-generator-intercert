# Organização das telas e componentes

## Pastas

```text
app/(private)/<rota>/page.tsx  telas com login: só a rota (metadata e a tela)
app/(public)/<rota>/page.tsx   telas sem login (login, aprovar)
screens/<Tela>/
  index.tsx                  a tela
  types.ts                   tipos da tela (só quando houver)
  <arquivos sem JSX>         clientes de API, stores, hooks, regras e CSS só desta tela
  _components/<Componente>/  componente usado só nesta tela
    index.tsx
    types.ts
components/layout/<Componente>/   estrutura do app: casca, menus, topo, busca
components/ui/<Componente>/       peças usadas em mais de uma tela
styles/                           classes compartilhadas (constantes de Tailwind)
hooks/                            hooks compartilhados por mais de uma tela
lib/ e app/api/                   regras e API: não mudam
```

## Regras

- Pastas de telas e de componentes em PascalCase (`Calendario`, `PostModal`).
- Cada componente na própria pasta, com `index.tsx` e a tipagem (props e tipos dele) em `types.ts`. Sem nada para tipar, não crie `types.ts` vazio. O `index.tsx` tem o componente de verdade, não só um re-export.
- Componente usado por mais de uma tela vai para `components/ui` (ou `layout`). Uma tela não importa de dentro da pasta de outra.
- Importe pela pasta: `@/components/ui/Modal`, `@/screens/Calendario`. Tipos: `./types`.
- Os grupos `(public)` e `(private)` só organizam: não entram no endereço e não protegem nada (isso é o `proxy.ts`).
- A mudança é só de organização: nada de mudar comportamento, texto ou visual.
- Mova com `git mv`, para o histórico acompanhar. Comentários em português com acentos.
- Teste fica ao lado do que testa; ao mover, ajuste o `include` do `vitest.config`.
- `'use client'` acompanha o arquivo; `metadata` continua no `page.tsx`.
