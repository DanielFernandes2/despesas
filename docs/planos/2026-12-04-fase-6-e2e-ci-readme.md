# Fase 6 — E2E, CI e README: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fechar o projeto para portfólio: pendências de segurança e acessibilidade das fases
anteriores, testes E2E de acessibilidade e em tela de celular, CI no GitHub Actions, README
bilíngue com prints e diagrama do modelo de dados.

**Architecture:** Nada de feature nova. Segurança no `proxy.ts` (CSP com nonce por requisição),
uma regra nova no serviço de convites, testes E2E extras, arquivos em `.github/` e documentação.

**Tech Stack:** Fase 5 + `@axe-core/playwright@4.14.0` (dev). Ações do GitHub fixadas por SHA.

**Spec:** [`docs/arquitetura.md`](../arquitetura.md) · [`docs/dependencias.md`](../dependencias.md)

## Global Constraints

- Tudo das fases anteriores continua valendo.
- **Nada externo sem autorização:** o CI só roda no GitHub depois de um push, que só faço com o
  seu "sim". Antes disso, o CI é **simulado localmente** a partir de um clone limpo.
- Ações do GitHub fixadas por **SHA de commit** (com a tag em comentário), permissões mínimas
  (`contents: read`), nenhum segredo no workflow — o `BETTER_AUTH_SECRET` do CI é gerado na hora.
- Prints só com os **dados fictícios** do seed (banco de dev).

## Decisões que este plano propõe

1. **Content-Security-Policy com nonce** (pendência da Fase 2). O `proxy.ts` passa a rodar em
   todas as páginas: gera um nonce aleatório por requisição e envia
   `script-src 'self' 'nonce-…' 'strict-dynamic'` — um script injetado (XSS) não roda porque
   não tem o nonce. Também `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`,
   `form-action 'self'`. Estilos: `'unsafe-inline'` só em `style-src` (o app usa `style=`
   para larguras de barras e cores de avatar; estilo não executa código).
2. **Limite de convites** (pendência da Fase 3): no máximo **10 links ativos por grupo**;
   o 11º pede para revogar um antigo antes.
3. **Leitor de tela menos verboso** no formulário de despesa (pendência da Fase 4): a linha
   "Faltam R$ X" continua mudando na tela a cada tecla, mas só é **anunciada** depois de
   ~0,7 s sem digitar.
4. **Testes de acessibilidade automáticos** com `axe-core` nas 9 telas principais (falham com
   problemas "serious"/"critical") e um projeto Playwright **em tela de celular** (Pixel 7).
5. **Dependabot** com `cooldown` de 14 dias (a mesma quarentena da política de dependências)
   para npm, GitHub Actions e a imagem Docker. Só abre PRs depois do push.
6. **Licença:** pergunta em aberto (MIT é o padrão em portfólio; sem licença = todos os
   direitos reservados).

## Review Focus

1. **CSP quebrando a página** (script do Next bloqueado, fonte, imagem do avatar) → o smoke
   E2E falha se houver qualquer erro de console, em todas as telas visitadas. (Task 1)
2. **CSP no modo de desenvolvimento** → `'unsafe-eval'` só quando `NODE_ENV=development`. (Task 1)
3. **O CI passar no GitHub mas não do zero** (dependência de algo da minha máquina) → simulação
   a partir de um `git clone` limpo, com `.env` gerado só com valores de teste. (Task 4)
4. **Prints com dados reais** → só o seed fictício; conferir cada imagem antes de versionar. (Task 5)

---

### Task 1: Content-Security-Policy com nonce

**Files:** Modify `src/proxy.ts`, `src/app/layout.tsx` (se precisar ler o nonce), `tests/e2e/security-headers.spec.ts`, `tests/e2e/smoke.spec.ts`; Create `src/lib/csp.ts`, `tests/unit/csp.test.ts`

- [ ] **Step 1:** Testes de `buildCsp(nonce, { dev })`: contém `'nonce-<n>'` e `'strict-dynamic'` em `script-src`; sem `'unsafe-eval'` em produção e com ele em dev; `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`; nenhuma diretiva com `*`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** `proxy.ts`: matcher para todas as rotas exceto `_next/static`, `_next/image`, `favicon.ico`; gera nonce (`crypto.randomUUID` → base64), define o cabeçalho na resposta e em `x-nonce` na requisição; mantém o redirecionamento otimista de login só nas rotas protegidas.
- [ ] **Step 4:** E2E: cabeçalho presente com nonce diferente a cada requisição; smoke passa a visitar landing, entrar, criar conta e uma página logada sem nenhum erro de console (inclui violação de CSP).

### Task 2: Pendências pequenas

**Files:** Modify `src/server/invites/invites.ts`, `src/server/errors.ts`, `src/features/groups/actions.ts`, `src/features/groups/components/create-invite.tsx`, `src/features/expenses/components/expense-form.tsx`; Create `src/lib/use-debounced-value.ts`; Test `tests/integration/invites.test.ts`

- [ ] **Step 1:** Teste: com 10 links ativos, o 11º → `ConflictError('TOO_MANY_INVITES')`; revogar um libera. FAIL → implementar (contagem dentro da transação com a trava do grupo) → PASS.
- [ ] **Step 2:** Mensagem na tela: "Este grupo já tem 10 links ativos. Revogue um antes de gerar outro."
- [ ] **Step 3:** Formulário de despesa: texto visível imediato; região `aria-live` recebe o valor "debounced" (700 ms). Verificar no navegador.

### Task 3: E2E de acessibilidade e celular

**Files:** Modify `package.json`, `package-lock.json`, `playwright.config.ts`, `docs/dependencias.md`; Create `tests/e2e/a11y.spec.ts`

- [ ] **Step 1:** `npm install --save-dev --save-exact @axe-core/playwright@4.14.0` (lock muda só nesse pacote; `npm run audit` → 0).
- [ ] **Step 2:** `a11y.spec.ts` (IP simulado próprio): cria grupo com despesa e pagamento e roda `AxeBuilder` com tags WCAG 2.1 A/AA em landing, entrar, criar conta, home, despesas, nova despesa, saldos, histórico e resumo; falha em `serious`/`critical`. Corrigir o que aparecer.
- [ ] **Step 3:** Projeto `mobile` (`devices['Pixel 7']`) rodando `smoke` e `a11y`.

### Task 4: CI no GitHub Actions

**Files:** Create `.github/workflows/ci.yml`, `.github/dependabot.yml`

- [ ] **Step 1:** `ci.yml` — gatilhos `push` em `main` e `pull_request`; `permissions: contents: read`; `concurrency` cancela execuções antigas do mesmo branch.
  - Job **checks**: checkout → setup-node (versão do `.nvmrc`, cache npm) → `npm ci` → `npm run prisma:engines` → `format:check`, `lint`, `typecheck`, `test`, `audit`.
  - Job **integration-e2e**: serviço `postgres:17.12-alpine3.24@sha256:…` com `POSTGRES_DB=despesas_test`; `.env` gerado com `openssl rand` para o segredo; `test:integration`; Chromium do Playwright com `--with-deps`; `test:e2e`; envia o relatório do Playwright como artefato se falhar.
  - Ações: `actions/checkout@3d3c42e5…` (v7.0.1), `actions/setup-node@949feb24…` (v7.1.0), `actions/upload-artifact@cf430e03…` (v7.0.2).
- [ ] **Step 2:** `dependabot.yml`: npm (semanal, `cooldown: default-days: 14`, agrupando dev deps), github-actions (mensal) e docker (mensal).
- [ ] **Step 3:** **Simulação local**: `git clone` do repositório para uma pasta temporária, `.env` só com valores de teste, e os mesmos comandos dos dois jobs na mesma ordem → todos exit 0.

### Task 5: Prints para o README

**Files:** Create `playwright.screenshots.config.ts`, `tests/screenshots/capture.spec.ts`, `docs/screenshots/*.png`; Modify `package.json` (script `screenshots`)

- [ ] **Step 1:** Config separada (não roda no `test:e2e`), contra o servidor de dev com o seed: entra como `ana@exemplo.com` e captura, em desktop (1280×800): home, despesas, nova despesa (mostrando "Faltam R$ …"), saldos com quitação, resumo, histórico; em celular (Pixel 7): home e saldos.
- [ ] **Step 2:** Conferir cada imagem (só dados fictícios, sem erro na tela) antes de versionar.

### Task 6: Documentação final

**Files:** Create `README.en.md`, `docs/modelo-de-dados.md`; Modify `README.md`, `docs/arquitetura.md`

- [ ] **Step 1:** `docs/modelo-de-dados.md`: diagrama Mermaid `erDiagram` do schema **final** (incluindo `Session`, `Account`, `Verification`, `RateLimit`) + uma linha por tabela explicando o papel.
- [ ] **Step 2:** `README.md` (pt-BR) e `README.en.md` (inglês), um linkando o outro no topo, com: descrição em 2 frases; prints; funcionalidades; stack; **decisões técnicas** (dinheiro em centavos e maior resto, simplificação exata com oráculo de força bruta, trava do grupo + teste de concorrência, autorização no servidor + 404, login por HTTP por causa do rate limit, CSP, política de dependências); diagrama (link); como rodar; dados de demonstração; testes; segurança e notas de deploy (proxy deve sobrescrever `X-Forwarded-For`); limitações e próximos passos; estrutura de pastas.
- [ ] **Step 3:** `docs/arquitetura.md`: status "implementado", com o que mudou em relação à proposta.

### Task 7: Verificação final

- [ ] **Step 1:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `test:e2e`, `audit` → todos exit 0.
- [ ] **Step 2:** Navegador: fluxo completo em desktop e 375px, teclado, console sem erros (com a CSP ativa).
- [ ] **Step 3: Checkpoint** — pedir autorização para commit e, separadamente, para push (que dispara o CI no GitHub).
