# Política de dependências e auditoria de segurança

Objetivo: usar versões **estáveis**, **sem vulnerabilidades conhecidas** e com baixo risco
de ataque à cadeia de suprimentos (pacote comprometido publicado no npm).

## Regras

1. **Versões exatas** no `package.json` (`save-exact=true`) e `package-lock.json` versionado.
   Instalação reprodutível com `npm ci`.
2. **Quarentena de 14 dias**: a árvore é resolvida com `npm install --before=<hoje − 14 dias>`.
   Pacotes comprometidos costumam ser detectados e removidos em horas ou dias; esperar
   14 dias evita ser um dos primeiros a instalar.
3. **Exceção só para correção de segurança**: se `npm audit` apontar uma falha corrigida
   numa versão mais nova que a quarentena, a correção entra via `overrides`, depois de
   conferir quem publicou e ler o diff (`npm diff`).
4. **Scripts de instalação bloqueados** (`ignore-scripts=true` no `.npmrc`). Scripts de
   `postinstall` são o principal vetor de ataque; os necessários rodam de forma explícita.
5. **Sem pré-release** (beta, RC) em dependências de produção.
6. `npm audit` e `npm audit signatures` rodam no CI (Fase 6).

## Auditoria de 2026-12-03 (Fase 2)

Corte de quarentena: **2026-11-19**. Árvore: **637 pacotes**.

| Verificação                       | Resultado                                                                                                                                    |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm audit` (todas as deps)       | **0 vulnerabilidades** (após as 2 exceções abaixo)                                                                                           |
| `npm audit --omit=dev` (produção) | **0 vulnerabilidades**                                                                                                                       |
| Pacotes publicados há < 14 dias   | só as 2 exceções de segurança                                                                                                                |
| Pacotes depreciados               | `eslint@9.39.5` (ver "Riscos aceitos")                                                                                                       |
| Pacotes com script de instalação  | `prisma` (checa versão do Node), `@prisma/engines` (baixa o binário de migração), `fsevents` (recompila módulo nativo; já vem pré-compilado) |

### Exceções de segurança (overrides)

| Pacote        | De → para                     | Motivo                                                                                                                                                        | Verificação                                                                                                                                                                         |
| ------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cross-spawn` | 7.0.6 → **7.1.2** (3 dias)    | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), crítica: injeção de comando **só no Windows**. Usado pelo ESLint (dev).             | Mesmo mantenedor (`satazor`) das versões anteriores; diff lido: só reescreve o escape de argumentos do `cmd.exe`, sem rede, sem código ofuscado, sem novos scripts ou dependências. |
| `effect`      | 3.20.0 → **3.22.5** (14 dias) | [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw), alta: ReDoS. Usado só pelo **Prisma CLI** (`@prisma/config`, dev), que fixa 3.20.0. | Publicado pelo GitHub Actions do projeto com proveniência SLSA. Mesmo major (3.x); compatibilidade validada rodando os comandos do Prisma.                                          |

### Versões escolhidas (diretas)

| Pacote                                      | Versão                  | Observação                                               |
| ------------------------------------------- | ----------------------- | -------------------------------------------------------- |
| next / eslint-config-next                   | 16.4.6                  | 16.5.0 saiu em 2026-12-02 (dentro da quarentena)         |
| react / react-dom                           | 19.3.1                  |                                                          |
| better-auth                                 | 1.7.26                  | 1.7.29 dentro da quarentena                              |
| @prisma/client, @prisma/adapter-pg, prisma  | 7.10.1                  | `latest` do Prisma aponta para 8.0.0-rc (pré-release)    |
| zod                                         | 4.6.7                   |                                                          |
| typescript                                  | 6.0.3                   | TS 7 não é suportado pelo `typescript-eslint` (`<6.1.0`) |
| eslint                                      | 9.39.5                  | plugins do `eslint-config-next` não aceitam ESLint 10    |
| tailwindcss / @tailwindcss/postcss          | 4.3.5                   |                                                          |
| prettier / prettier-plugin-tailwindcss      | 3.10.1 / 0.8.1          |                                                          |
| vitest / vite                               | 5.1.1 / 8.3.8           |                                                          |
| @playwright/test                            | 1.65.1                  |                                                          |
| dotenv                                      | 18.0.10                 |                                                          |
| @types/node, @types/react, @types/react-dom | 24.19.2, 19.3.0, 19.3.0 |                                                          |

### Imagem do PostgreSQL

Imagem: `postgres:17.12-alpine3.24`, fixada por digest
`sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73` (publicada em 2026-11-21).

Docker Scout (críticas e altas, arm64):

| Componente                               | Achados              | Análise                                                                                                                                                                             |
| ---------------------------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/usr/local/bin/gosu` (Go stdlib 1.24.6) | 4 críticas, 30 altas | `gosu` só troca de usuário na inicialização do contêiner e encerra; não abre rede nem processa entrada externa. Presente em **todas** as variantes oficiais (17/18, alpine/debian). |
| openssl, busybox, libxml2, musl (Alpine) | 12 altas             | Correções já existem nos repositórios do Alpine; a imagem oficial ainda não foi reconstruída.                                                                                       |

**Risco aceito para desenvolvimento local**: o banco escuta só em `127.0.0.1`, guarda apenas
dados fictícios e não roda em produção. Em produção o banco seria gerenciado (Neon, RDS…),
fora desta imagem. A digest será atualizada quando a imagem oficial for reconstruída.

## Auditoria de 2026-12-03 (Fase 3 — interface)

Corte de quarentena: **2026-11-19**. Resolvidas sobre o lock da Fase 2 (nenhum outro pacote muda).

| Pacote           | Versão | Publicado  | Publicador                        | Deps transitivas | Script de instalação | `npm audit` |
| ---------------- | ------ | ---------- | --------------------------------- | ---------------- | -------------------- | ----------- |
| `clsx`           | 2.1.1  | 2024-04-23 | `lukeed` (autor)                  | 0                | não                  | 0           |
| `tailwind-merge` | 3.7.0  | 2026-09-12 | GitHub Actions, proveniência SLSA | 0                | não                  | 0           |
| `lucide-react`   | 1.75.0 | 2026-11-18 | GitHub Actions, proveniência SLSA | 0 (peer: react)  | não                  | 0           |

Avaliados e **não adotados**:

- **shadcn/ui CLI**: baixa código de um registro remoto e instala dependências por conta própria,
  fora da quarentena. Os poucos componentes necessários são escritos à mão no mesmo estilo.
- **Radix UI**: o diálogo de confirmação usa o `<dialog>` nativo do HTML (foco, Esc e
  `aria-modal` do próprio navegador). Reavaliar se surgir um componente complexo (ex.: combobox).
- **`server-only`**: o Next.js 16 resolve esse import internamente; no Vitest vira um alias vazio.

Fontes (Bricolage Grotesque, Figtree, IBM Plex Mono) via `next/font/google`: baixadas do Google
**no build** e servidas pelo próprio app — o navegador do usuário não faz requisição ao Google.

## Auditoria de 2026-12-04 (Fase 4 — testes de propriedade)

Corte de quarentena: **2026-11-20**.

| Pacote                           | Versão | Publicado  | Publicador                        | Script de instalação | `npm audit` |
| -------------------------------- | ------ | ---------- | --------------------------------- | -------------------- | ----------- |
| `fast-check` (dev)               | 4.10.3 | 2026-11-18 | GitHub Actions, proveniência SLSA | não                  | 0           |
| `pure-rand` (dep. do fast-check) | 8.4.2  | 2026-07-10 | GitHub Actions, proveniência SLSA | não                  | 0           |

O `fast-check` 3.23.2 já existia na árvore (dependência do `effect`, usado pelo Prisma CLI);
o npm o mantém aninhado em `node_modules/effect/` junto com o `pure-rand` 6.1.0 que ele usa.

## Auditoria de 2026-12-04 (Fase 5 — seed)

Corte de quarentena: **2026-11-20**. Só desenvolvimento (não vai para o build).

| Pacote                                                          | Versão  | Publicado  | Publicador                        | Script de instalação                    | `npm audit` |
| --------------------------------------------------------------- | ------- | ---------- | --------------------------------- | --------------------------------------- | ----------- |
| `tsx`                                                           | 4.23.15 | 2026-09-20 | GitHub Actions, proveniência SLSA | não                                     | 0           |
| `esbuild` (dep. do tsx)                                         | 0.28.2  | 2026-08-08 | GitHub Actions, proveniência SLSA | **sim** (`node install.js`) — bloqueado | 0           |
| `@esbuild/<plataforma>` (26 opcionais; instala só a da máquina) | 0.28.2  | 2026-08-08 | GitHub Actions, proveniência SLSA | não                                     | 0           |

O script do `esbuild` só confere o binário; com `ignore-scripts` o binário vem do pacote
opcional da plataforma e funciona normalmente (verificado com `npx tsx --version`).

Avaliado e **não adotado**: **Recharts** 3.11 — 19 pacotes de runtime no navegador
(`@reduxjs/toolkit`, `immer`, `react-redux`, `redux`, `victory-vendor`, `es-toolkit`…),
0 vulnerabilidades, mas peso e superfície desnecessários para dois gráficos simples.

## Auditoria de 2026-12-04 (Fase 6 — acessibilidade e CI)

| Item                         | Versão                                              | Publicado  | Publicador                        | Observação                                                                                                           |
| ---------------------------- | --------------------------------------------------- | ---------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `@axe-core/playwright` (dev) | 4.14.0                                              | 2026-10-15 | GitHub Actions, proveniência SLSA | único pacote novo; o `axe-core` 4.14.1 já vinha do `eslint-plugin-jsx-a11y`; sem script de instalação; `npm audit` 0 |
| `actions/checkout`           | v7.0.1 → `3d3c42e5aac5ba805825da76410c181273ba90b1` | 2026-07-20 | GitHub                            | fixada por SHA                                                                                                       |
| `actions/setup-node`         | v7.1.0 → `949feb2413d6458794dcd2491c4babbbce0c15c1` | 2026-10-08 | GitHub                            | v7.2.0 (2026-12-02) dentro da quarentena                                                                             |
| `actions/upload-artifact`    | v7.0.2 → `cf430e030ddbb5b0abf93d22962f4752f3646cd9` | 2026-10-07 | GitHub                            | fixada por SHA                                                                                                       |

Ações do GitHub são fixadas pelo **SHA do commit**, não pela tag: uma tag pode ser movida
para outro código pelo dono do repositório; um SHA, não. O Dependabot propõe as
atualizações (com `cooldown` de 14 dias, a mesma quarentena desta política).

### Exceção de segurança encontrada pelo CI (2026-12-04)

A simulação do CI rodou `npm audit` e encontrou um alerta publicado depois da auditoria
anterior: [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w)
(severidade baixa) no `minimatch` 11.0.6–11.0.9, aninhado em
`@typescript-eslint/typescript-estree` (lint, só em desenvolvimento).

| Pacote                                                            | De → para                     | Verificação                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `minimatch` (só dentro de `@typescript-eslint/typescript-estree`) | 11.0.9 → **11.0.10** (4 dias) | GitHub Actions com proveniência SLSA, como as versões anteriores; diff lido: o cache de padrões passa a usar `Object.create(null)`, então uma chave `__proto__` deixa de contaminar a chave do cache. Override com escopo, para não mexer nas outras versões do `minimatch` da árvore. |

## Auditoria de 2026-12-05 (PR do Dependabot: dependências de produção)

Primeiro PR do Dependabot. Ele só troca versões de pacotes que já estavam no projeto
(nenhuma dependência nova). O CI passou nos dois jobs, incluindo `npm audit`.

| Pacote                                     | De → para                     | Publicação | Verificação                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------ | ----------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `better-auth` + 7 pacotes `@better-auth/*` | 1.7.26 → **1.7.27** (14 dias) | 2026-11-20 | GitHub Actions com proveniência SLSA, sem scripts de instalação. Diff lido: proteção CSRF a mais no plugin `anonymous`, correções de `null` nos plugins `phone-number` e `username`, escolha de chave no `jwt` (nenhum desses plugins é usado aqui); no `core`, o `AsyncLocalStorage` passa a vir do módulo nativo do Node e a verificação de JWKS do OAuth aceita a chave em cache por até 2× a validade se o provedor ficar fora do ar. |
| `lucide-react`                             | 1.75.0 → **1.77.0** (14 dias) | 2026-11-20 | GitHub Actions com proveniência SLSA. Diff: ícones novos e `toKebabCase` reescrito com uma regex simples (sem risco de backtracking); o resto é cabeçalho de versão.                                                                                                                                                                                                                                                                      |
| `tailwind-merge`                           | 3.7.0 → **3.7.1** (15 dias)   | 2026-11-19 | GitHub Actions com proveniência SLSA. Diff: correções do parser de classes (aspas, modificador `!`) e reconhecimento de `--spacing()`, `--alpha()` e posições de máscara. Os "links" achados pela busca de padrões suspeitos eram só documentação.                                                                                                                                                                                        |

`better-auth` 1.7.28 e 1.7.29 já existem, mas ainda estão na quarentena (10 e 6 dias); o
Dependabot as propõe quando completarem 14 dias.

## Riscos aceitos

- **ESLint 9 fora do suporte oficial** (ESLint 10 saiu em 2026-02). Ferramenta de
  desenvolvimento que só analisa o nosso próprio código; não vai para o build. Migrar para 10
  hoje exigiria remover `eslint-plugin-jsx-a11y` (regras de acessibilidade), que ainda não
  suporta o 10. Reavaliar a cada fase.
- **Imagem do Postgres** com CVEs conhecidos (tabela acima), restrita ao ambiente local.
