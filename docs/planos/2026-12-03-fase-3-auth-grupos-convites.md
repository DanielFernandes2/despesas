# Fase 3 — Autenticação, grupos e convites: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pessoa cria conta (e-mail/senha ou GitHub/Google), edita o perfil, cria grupos,
convida por link com token único e expiração, entra por convite, renomeia o grupo e sai dele —
com autorização no servidor e interface acessível e responsiva.

**Architecture:** Better Auth (sessões no banco, rate limit no banco) exposto em
`/api/auth/[...all]`. Server Actions finas (`'use server'`) validam com Zod e chamam
**serviços** em `src/server/` (módulos `server-only`, testáveis com Vitest + Postgres), que fazem
autorização + transação + registro em `Activity`. `proxy.ts` só faz redirecionamento otimista.

**Tech Stack:** Fase 2 + `clsx@2.1.1`, `tailwind-merge@3.7.0`, `lucide-react@1.75.0`
(auditados em `docs/dependencias.md`), fontes via `next/font/google` (baixadas no build e
servidas pelo próprio app).

**Spec:** [`docs/arquitetura.md`](../arquitetura.md) · [`docs/dependencias.md`](../dependencias.md)

## Global Constraints

- Seguir `docs/dependencias.md`: instalar só as 3 dependências auditadas, com versão exata.
- Todo módulo em `src/server/**` começa com `import 'server-only'` (exceto `env-schema.ts`, puro).
  No Vitest, `server-only` é um alias para um módulo vazio (`tests/stubs/server-only.ts`).
- Autorização **só** no servidor: toda leitura/escrita de grupo passa por `requireMembership`.
  Não membro, grupo arquivado ou id inválido → **404** (`notFound()`), nunca 403 nem 500.
- Toda mutação de grupo roda em `prisma.$transaction` junto com a linha de `Activity`.
- Interface em pt-BR, sentence case, mensagens de erro dizem o que fazer. Sem emojis.
- Acessibilidade: todo campo com `<label>`; erro ligado por `aria-describedby` + `aria-invalid`;
  mensagens de formulário em região `aria-live="polite"`; foco visível em tudo que é clicável;
  `prefers-reduced-motion` respeitado; alvos de toque ≥ 44px.
- Mobile first: layouts testados a 375px sem rolagem horizontal.
- Nenhum commit sem autorização do usuário.

## Direção visual — "a notinha do bar"

Rachar a conta nasce na comanda: alguém anota a caneta quem pediu o quê. A identidade vem daí,
sem cair no "papel creme + serifa".

| Token         | Hex       | Uso                                                         | Contraste          |
| ------------- | --------- | ----------------------------------------------------------- | ------------------ |
| `tinta`       | `#17202A` | texto principal                                             | 14,9:1 sobre papel |
| `papel`       | `#F2F4F3` | fundo do app (cinza-esverdeado frio)                        | —                  |
| `branco`      | `#FFFFFF` | superfícies (cartões, campos)                               | —                  |
| `caneta`      | `#2440B8` | ação primária, links, foco (o azul da caneta esferográfica) | 8,4:1 texto branco |
| `recebe`      | `#11703F` | valores a receber                                           | 5,6:1 sobre papel  |
| `deve`        | `#B23A1C` | valores devidos e erros                                     | 5,4:1 sobre papel  |
| `grafite`     | `#55606B` | texto secundário                                            | 5,8:1 sobre papel  |
| `borda-campo` | `#7C8781` | borda de inputs (≥ 3:1, WCAG 1.4.11)                        | ≥ 3:1 sobre branco |
| `linha`       | `#CBD3CE` | divisórias decorativas                                      | —                  |

**Tipografia** (via `next/font/google`, variáveis CSS):

- Display: **Bricolage Grotesque** (600–800), só em títulos e no logotipo "Racha".
- Texto: **Figtree** (400–600), interface e formulários.
- Valores: **IBM Plex Mono** (500) com `tabular-nums` — todo valor em R$, como numa notinha.

**Assinatura (o único elemento ousado):** a borda **serrilhada de comanda** (máscara CSS com
`radial-gradient`) no rodapé do cartão de saldo de cada grupo, com o valor em mono. Usada só
ali; o resto da interface é quieto: cartões brancos, borda `linha`, raio 12px, sombra mínima.

**Layout:**

```
┌──────────────────────────────┐   ┌──────────────────────────────┐
│ Racha                (AV) ▾ │   │ ← Viagem a Paraty      ⚙     │
├──────────────────────────────┤   │ 3 pessoas · BRL              │
│ Seus grupos      [+ Criar]  │   ├──────────────────────────────┤
│ ┌──────────────────────────┐ │   │ Pessoas                      │
│ │ Viagem a Paraty          │ │   │ (AV) Ana Souza    dona       │
│ │ (AV)(AV)(AV) 3 pessoas   │ │   │ (AV) Bruno Lima              │
│ │ R$ 0,00 · tudo certo     │ │   │ [Convidar pessoas]           │
│ └^v^v^v^v^v^v^v^v^v^v^v^v^v┘ │   │ Despesas chegam na fase 4    │
└──────────────────────────────┘   └──────────────────────────────┘
       Início (375px)                       Grupo (375px)
```

Telas de entrar/criar conta: cartão central único, título em Bricolage, botões sociais abaixo
de um divisor "ou".

## Review Focus

1. **Id inválido na URL** (`/grupos/abc`, `/convite/xyz`) → página 404 em pt-BR, não erro 500. (Tasks 6, 7, 9)
2. **Open redirect** em `?next=https://evil.com`, `//evil.com` ou `/\evil.com` → cai em `/`. (Task 3)
3. **Convite aceito por quem já é membro ou já saiu** → sem membro duplicado; quem saiu volta a ser ativo. (Task 7)
4. **E-mail com maiúsculas** (`Ana@Exemplo.com`) no cadastro e `ana@exemplo.com` no login → funciona. (Task 2)
5. **Pessoa que saiu do grupo** abre a URL antiga → 404. (Task 6)

---

### Task 1: Dependências de UI, tokens, fontes, cabeçalhos de segurança e primitivas

**Files:**

- Modify: `package.json`, `package-lock.json`, `next.config.ts`, `src/app/globals.css`, `src/app/layout.tsx`, `vitest.config.ts`
- Create: `src/lib/cn.ts`, `src/lib/avatar.ts`, `src/components/ui/{button,submit-button,field,avatar,confirm-dialog,card}.tsx`, `tests/stubs/server-only.ts`, `tests/unit/avatar.test.ts`, `tests/e2e/security-headers.spec.ts`

**Interfaces:**

- Produces: `cn(...inputs: ClassValue[]): string`; `initialsOf(name: string): string`; `avatarHue(id: string): number` (0–359, determinístico)
- Produces: `<Button variant="primary|secondary|ghost|danger" size="md|sm">`, `<SubmitButton pendingLabel>` (usa `useFormStatus`, `aria-disabled` + `disabled` enquanto pendente), `<Field label name error hint>` (gera ids e liga `aria-describedby`), `<Avatar user={{id,name,image}} size>` (`next/image` se houver `image`, senão iniciais com cor `hsl(avatarHue, 45%, 35%)`), `<ConfirmDialog trigger title description confirmLabel action>` (`<dialog>` nativo com `showModal()`; fecha com Esc; foco volta ao gatilho), `<Card>`.

- [ ] **Step 1:** `npm install --save-exact clsx@2.1.1 tailwind-merge@3.7.0 lucide-react@1.75.0`; conferir que o lock mudou só nesses 3 pacotes; `npm run audit` → 0 vulnerabilidades.
- [ ] **Step 2:** `vitest.config.ts`: alias `server-only` → `tests/stubs/server-only.ts` (arquivo vazio com comentário) nos dois projetos.
- [ ] **Step 3:** Testes falhando em `tests/unit/avatar.test.ts`:
  - `initialsOf('Ana Souza') === 'AS'`; `initialsOf('  bruno  ') === 'B'`; `initialsOf('Maria da Silva Lima') === 'ML'` (primeira + última palavra); `initialsOf('') === '?'`; `initialsOf('élio') === 'É'`.
  - `avatarHue('abc') === avatarHue('abc')`; valor entre 0 e 359; `avatarHue('a') !== avatarHue('b')`.
- [ ] **Step 4:** Rodar `npm test` → FAIL; implementar `src/lib/avatar.ts` (hash FNV-1a 32 bits do id, módulo 360); rodar → PASS.
- [ ] **Step 5:** `globals.css`: `@theme` com os tokens da tabela (`--color-tinta` etc.) e `--font-display/--font-sans/--font-mono` ligadas às variáveis do `next/font`; foco visível global `:focus-visible { outline: 2px solid var(--color-caneta); outline-offset: 2px }`; `@media (prefers-reduced-motion: reduce)` zera transições; utilitário `.borda-comanda` (máscara serrilhada).
- [ ] **Step 6:** `next.config.ts`: `images.remotePatterns` para `avatars.githubusercontent.com` e `lh3.googleusercontent.com`; `headers()` em `/:path*` com `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- [ ] **Step 7:** `tests/e2e/security-headers.spec.ts` → `GET /` responde com os 4 cabeçalhos e sem `x-powered-by`. Rodar `npm run test:e2e` → PASS.
- [ ] **Step 8:** Primitivas em `src/components/ui/`. Verificar: `npm run lint && npm run typecheck`.

### Task 2: Better Auth no servidor

**Files:**

- Modify: `prisma/schema.prisma`, `src/server/env-schema.ts`, `tests/unit/env.test.ts`
- Create: `prisma/migrations/<ts>_auth_rate_limit/`, `src/server/auth.ts`, `src/app/api/auth/[...all]/route.ts`, `tests/integration/auth.test.ts`

**Interfaces:**

- Produces: `auth` (instância Better Auth) em `src/server/auth.ts`; `type SessionUser = { id: string; name: string; email: string; image: string | null }`.

- [ ] **Step 1 (deferred minor da Fase 2):** teste `rejeita BETTER_AUTH_URL que não é http(s)` (`javascript:alert(1)` e `ftp://x`) → FAIL; restringir com `z.url({ protocol: /^https?$/ })` → PASS.
- [ ] **Step 2:** Modelo `RateLimit { id String @id; key String @unique; count Int; lastRequest BigInt; @@map("rate_limits") }`; `npx prisma migrate dev --name auth_rate_limit`.
- [ ] **Step 3:** `auth.ts` com `betterAuth({...})`:
  - `database: prismaAdapter(prisma, { provider: 'postgresql' })`, `secret`/`baseURL` de `env`;
  - `emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true }`;
  - `socialProviders`: só os presentes em `env.social`;
  - `session: { expiresIn: 60*60*24*30, updateAge: 60*60*24 }`;
  - `account.accountLinking`: padrão (mantém `requireLocalEmailVerified: true`, sem `trustedProviders`) — impede sequestro de conta pré-cadastrada sem e-mail verificado; comentar o porquê;
  - `rateLimit: { enabled: true, storage: 'database', window: 60, max: 100, customRules: { '/sign-in/email': { window: 60, max: 5 }, '/sign-up/email': { window: 60, max: 5 } } }`;
  - `telemetry: { enabled: false }`; `plugins: [nextCookies()]` (último).
- [ ] **Step 4:** `route.ts`: `export const { GET, POST } = toNextJsHandler(auth)`.
- [ ] **Step 5:** `tests/integration/auth.test.ts` (headers com `x-forwarded-for: 203.0.113.<n>` por teste):
  - `cadastro grava hash, não a senha` → `accounts.password` existe, ≠ senha, `providerId === 'credential'`.
  - `e-mail com maiúsculas vira minúsculo e o login funciona` (Review Focus 4).
  - `senha errada → INVALID_EMAIL_OR_PASSWORD`.
  - `e-mail repetido → USER_ALREADY_EXISTS*`.
  - `6ª tentativa de login em 60s do mesmo IP → status 429`.
- [ ] **Step 6:** `npm run test:integration` → PASS.

### Task 3: Sessão, redirecionamento seguro e proxy

**Files:**

- Create: `src/lib/safe-return-path.ts`, `tests/unit/safe-return-path.test.ts`, `src/server/session.ts`, `src/proxy.ts`

**Interfaces:**

- Produces: `safeReturnPath(input: unknown, fallback = '/'): string`
- Produces: `getCurrentUser(): Promise<SessionUser | null>` (`React.cache` + `auth.api.getSession({ headers: await headers() })`); `requireUser(returnTo?: string): Promise<SessionUser>` (sem sessão → `redirect('/entrar?next=' + encodeURIComponent(safeReturnPath(returnTo)))`).

- [ ] **Step 1:** Testes de `safeReturnPath`: aceita `/grupos/1?x=2`; rejeita → `/` para `https://evil.com`, `//evil.com`, `/\evil.com`, `\\evil.com`, `javascript:alert(1)`, `''`, `undefined`, `123`, `/%2F%2Fevil.com`... (decodificado começa com `//`). FAIL → implementar → PASS.
- [ ] **Step 2:** `session.ts` (server-only) com `getCurrentUser`/`requireUser`.
- [ ] **Step 3:** `proxy.ts`: `getSessionCookie(request)` de `better-auth/cookies`; sem cookie em `/grupos/:path*`, `/perfil`, `/convite/:path*` → redirect para `/entrar?next=<path+search>`. Comentário: checagem **otimista**; a real é `requireUser`.

### Task 4: Telas de entrar, criar conta e sair

**Files:**

- Create: `src/features/auth/schemas.ts`, `tests/unit/auth-schemas.test.ts`, `src/features/auth/actions.ts`, `src/features/auth/auth-error-message.ts`, `tests/unit/auth-error-message.test.ts`, `src/app/(auth)/layout.tsx`, `src/app/(auth)/entrar/page.tsx`, `src/app/(auth)/criar-conta/page.tsx`, `src/features/auth/components/{sign-in-form,sign-up-form,social-buttons}.tsx`, `src/components/app-header.tsx`

**Interfaces:**

- Produces: `signInSchema` (`email` trim+lowercase e válido; `password` 1–128), `signUpSchema` (`name` trim 1–60; `email`; `password` 8–128); `type FormState = { status: 'idle' } | { status: 'error'; message?: string; fieldErrors?: Partial<Record<string, string>>; values?: Record<string, string> }`
- Produces: actions `signInAction(prev, formData)`, `signUpAction(prev, formData)` (sucesso → `redirect(safeReturnPath(next))`), `socialSignInAction(formData)` (`provider` ∈ providers configurados; `auth.api.signInSocial({ body: { provider, callbackURL: next, errorCallbackURL: '/entrar' } })` → `redirect(url)`), `signOutAction()` → `/`.
- Produces: `authErrorMessage(code: string | undefined): string`.

- [ ] **Step 1:** Testes dos schemas (e-mail normalizado; nome só espaços rejeitado; senha 7 chars rejeitada com mensagem "A senha precisa ter pelo menos 8 caracteres."). FAIL → PASS.
- [ ] **Step 2:** Testes de `authErrorMessage`: `INVALID_EMAIL_OR_PASSWORD` → "E-mail ou senha incorretos."; `USER_ALREADY_EXISTS` e `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` → "Já existe uma conta com este e-mail. Entre com ela."; `TOO_MANY_REQUESTS` → "Muitas tentativas. Espere um minuto e tente de novo."; `account_not_linked` → "Este e-mail já tem conta com senha. Entre com e-mail e senha."; desconhecido → "Não foi possível concluir. Tente de novo.". FAIL → PASS.
- [ ] **Step 3:** Actions (o código do erro vem de `APIError.body.code`; 429 vira `TOO_MANY_REQUESTS`). Formulários com `useActionState`, mantêm os valores digitados (exceto senha) após erro; `/entrar` lê `?error=` do callback OAuth e `?next=`.
- [ ] **Step 4:** `app-header.tsx`: logotipo, avatar + nome, link "Perfil", botão "Sair" (form com `signOutAction`).
- [ ] **Step 5:** Verificar no navegador: criar conta, sair, entrar, senha errada (mensagem anunciada), navegação só por teclado, 375px.

### Task 5: Perfil

**Files:**

- Create: `src/app/(app)/layout.tsx` (exige sessão, renderiza header), `src/app/(app)/perfil/page.tsx`, `src/features/profile/{schemas,actions}.ts`, `src/features/profile/components/profile-form.tsx`

- [ ] **Step 1:** `updateProfileAction`: `name` trim 1–60 → `auth.api.updateUser({ body: { name }, headers })`; `revalidatePath('/', 'layout')`; mensagem "Perfil atualizado." em `aria-live`.
- [ ] **Step 2:** Página mostra avatar (foto do GitHub/Google ou iniciais), e-mail (só leitura) e o formulário. Verificar no navegador.

### Task 6: Serviços de grupo e autorização

**Files:**

- Create: `src/server/errors.ts`, `src/server/groups/{membership,groups,balance}.ts`, `tests/integration/groups.test.ts`, `tests/integration/factories.ts`

**Interfaces:**

- Produces: `class NotFoundError`, `class ForbiddenError`, `class ConflictError { code: 'NONZERO_BALANCE' }`
- Produces: `requireMembership(groupId: string, userId: string): Promise<{ group: Group; member: GroupMember }>` — id não-UUID, sem membro ativo, ou grupo arquivado → `NotFoundError`.
- Produces: `createGroup(userId, { name }): Promise<Group>`; `listMyGroups(userId): Promise<GroupSummary[]>` (`{ id, name, currency, memberCount, members: {id,name,image}[] /* até 5 */, myBalanceCents }`); `getGroupDetail(groupId, userId)` (grupo + membros ativos com papel, ordenados por `joinedAt`); `renameGroup(groupId, userId, { name })` (só OWNER, senão `ForbiddenError`); `leaveGroup(groupId, userId)`.
- Produces: `getMemberBalanceCents(groupId, userId): Promise<number>` = Σ despesas pagas − Σ partes + Σ pagamentos enviados − Σ recebidos (ignora `deletedAt`), uma query agregada.
- Produces (tests): `createTestUser(overrides?)`, `createTestGroup(ownerId, overrides?)`.

- [ ] **Step 1:** Testes em `groups.test.ts`:
  - `createGroup cria grupo, dono OWNER e atividade GROUP_CREATED` (payload `{ name }`).
  - `requireMembership: não membro → NotFoundError`; `id 'abc' → NotFoundError` (Review Focus 1); `grupo arquivado → NotFoundError`.
  - `listMyGroups não lista grupos de que saí nem arquivados`.
  - `renameGroup por MEMBER → ForbiddenError`; por OWNER grava `GROUP_UPDATED` com `{ from, to }`.
  - `getMemberBalanceCents`: despesa de 100,00 paga por Ana dividida 50/50 com Bruno → Ana `+5000`, Bruno `−5000`; pagamento Bruno→Ana 50,00 → ambos `0`; despesa com `deletedAt` ignorada.
  - `leaveGroup com saldo ≠ 0 → ConflictError NONZERO_BALANCE`.
  - `leaveGroup com saldo 0 → leftAt preenchido e MEMBER_LEFT`; depois `requireMembership` → `NotFoundError` (Review Focus 5).
  - `último OWNER sai → membro ativo mais antigo vira OWNER`; `último membro sai → grupo arquivado`.
- [ ] **Step 2:** `npm run test:integration` → FAIL; implementar → PASS.

### Task 7: Convites

**Files:**

- Create: `src/server/invites/{token,invites}.ts`, `tests/unit/invite-token.test.ts`, `tests/integration/invites.test.ts`

**Interfaces:**

- Produces: `generateInviteToken(): string` (32 bytes `crypto.randomBytes` → base64url, 43 chars); `hashInviteToken(token: string): string` (SHA-256 hex, 64 chars).
- Produces: `INVITE_TTL_DAYS = 7`; `createInvite(groupId, userId): Promise<{ token: string; expiresAt: Date }>` (qualquer membro; grava só o hash; `INVITE_CREATED`); `listActiveInvites(groupId, userId)` (não revogados, não expirados; sem token); `revokeInvite(groupId, inviteId, userId)` (só OWNER; `INVITE_REVOKED`); `getInvitePreview(token): Promise<{ status: 'valid'; groupId; groupName; memberCount; inviterName } | { status: 'invalid' | 'expired' | 'revoked' }>`; `acceptInvite(token, userId): Promise<{ groupId: string }>`.

- [ ] **Step 1:** Unit: token tem 43 chars `[A-Za-z0-9_-]`; dois tokens diferentes; hash determinístico com 64 hex; hash ≠ token. FAIL → PASS.
- [ ] **Step 2:** Integração:
  - `createInvite grava hash e não o token` (nenhuma coluna contém o token).
  - `não membro não cria convite → NotFoundError`.
  - `preview: token inexistente/malformado → invalid; vencido → expired; revogado → revoked; grupo arquivado → invalid`.
  - `acceptInvite adiciona membro, incrementa useCount, MEMBER_JOINED`.
  - `aceitar de novo sendo membro → mesmo groupId, sem duplicar, useCount inalterado` (Review Focus 3).
  - `quem saiu e aceita de novo → leftAt null, papel MEMBER` (Review Focus 3).
  - `revokeInvite por MEMBER → ForbiddenError`.
- [ ] **Step 3:** FAIL → implementar (aceite em transação; `P2002` concorrente tratado como "já é membro") → PASS.

### Task 8: Telas de grupos e convite

**Files:**

- Create: `src/features/groups/{schemas,actions}.ts`, `tests/unit/group-schemas.test.ts`, `src/app/(app)/page.tsx` (move a home logada; `src/app/page.tsx` vira landing para quem não está logado — ou um único `page.tsx` que decide), `src/app/(app)/grupos/novo/page.tsx`, `src/app/(app)/grupos/[groupId]/{page,loading,not-found}.tsx`, `src/app/(app)/grupos/[groupId]/configuracoes/page.tsx`, `src/app/(app)/convite/[token]/page.tsx`, `src/app/not-found.tsx`, `src/app/error.tsx`, `src/features/groups/components/{group-card,create-group-form,rename-group-form,invite-panel,copy-link-button,leave-group-button,member-list}.tsx`, `src/components/money.tsx`

**Interfaces:**

- Produces: `groupNameSchema` (trim, 1–80, sem só espaços); actions `createGroupAction`, `renameGroupAction`, `createInviteAction` (retorna `{ inviteUrl }` = `${env.BETTER_AUTH_URL}/convite/${token}`), `revokeInviteAction`, `leaveGroupAction`, `acceptInviteAction`. Erros de serviço: `NotFoundError` → `notFound()`; `ForbiddenError` → "Só quem administra o grupo pode fazer isso."; `NONZERO_BALANCE` → "Quite seu saldo antes de sair do grupo.".
- Produces: `<Money cents currency>` (`Intl.NumberFormat('pt-BR', { style: 'currency', currency })`, fonte mono, `tabular-nums`).

- [ ] **Step 1:** Testes de `groupNameSchema` (vazio, só espaços, 81 chars → erro; " Casa " → "Casa"). FAIL → PASS.
- [ ] **Step 2:** Home: lista de grupos (cartão com assinatura serrilhada e `<Money>` do meu saldo: "tudo certo" quando 0) e estado vazio "Você ainda não tem grupos. Crie um para começar a dividir despesas." + botão "Criar grupo". Deslogado: landing curta com "Criar conta" e "Entrar".
- [ ] **Step 3:** Grupo: nome, nº de pessoas, lista de membros (avatar, nome, "administra" para OWNER), botão "Convidar pessoas" → configurações. `loading.tsx` com skeleton; `not-found.tsx` "Grupo não encontrado ou você não participa dele."
- [ ] **Step 4:** Configurações: renomear (só OWNER vê o formulário); convites — "Gerar link de convite" mostra o link **uma única vez** com "Copiar link" (Clipboard API; fallback seleciona o texto) e aviso "Guarde este link: por segurança ele não fica salvo. Vale por 7 dias."; lista de convites ativos com validade e "Revogar" (OWNER); "Sair do grupo" com `ConfirmDialog`.
- [ ] **Step 5:** `/convite/[token]`: válido → "Ana convidou você para **Viagem a Paraty** (3 pessoas)" + "Entrar no grupo"; já membro → vai direto ao grupo; inválido/vencido/revogado → mensagem específica e link para o início.
- [ ] **Step 6:** Verificar no navegador: fluxo completo, teclado, 375px, console e requisições com falha.

### Task 9: E2E dos fluxos principais

**Files:**

- Create: `tests/e2e/global-setup.ts`, `tests/e2e/helpers.ts`, `tests/e2e/auth-groups.spec.ts`
- Modify: `playwright.config.ts` (`globalSetup`)

- [ ] **Step 1:** `global-setup.ts`: `assertTestDatabase(DATABASE_URL_TEST)`, `prisma migrate deploy`, TRUNCATE (reusa `resetDatabase`).
- [ ] **Step 2:** `auth-groups.spec.ts`:
  - `cadastro, criar grupo e convidar`: Ana cria conta → vê estado vazio → cria "Viagem a Paraty" → gera link → sai.
  - `convidado entra pelo link`: abre o link deslogado → vai para `/entrar?next=/convite/...` → "Criar conta" preservando `next` → aceita → grupo mostra 2 pessoas.
  - `não membro recebe 404`: Carla abre `/grupos/<id>` → "Grupo não encontrado…"; `/grupos/abc` → 404 (Review Focus 1).
  - `senha errada mostra mensagem` e o campo de e-mail mantém o valor.
  - `?next=//evil.com após login fica no app` (Review Focus 2).
- [ ] **Step 3:** `npm run test:e2e` → PASS.

### Task 10: Verificação final e documentação

- [ ] **Step 1:** `docs/arquitetura.md`: D6 (UI) atualizado — sem shadcn/Radix nesta fase; `<dialog>` nativo; tokens e fontes desta seção; rotas reais em pt-BR.
- [ ] **Step 2:** `.env.example`: comentário sobre callbacks OAuth (`/api/auth/callback/github|google`) e porta do E2E.
- [ ] **Step 3:** Rodar `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `test:e2e`, `audit` → todos exit 0.
- [ ] **Step 4:** Navegador: fluxo principal em 375px e desktop, teclado, console sem erros, nenhuma requisição falhando.
- [ ] **Step 5: Checkpoint** — listar arquivos e pedir autorização para commit.
