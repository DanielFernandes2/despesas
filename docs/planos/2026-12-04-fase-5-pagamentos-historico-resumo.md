# Fase 5 — Pagamentos, histórico, resumo de gastos e dados de demonstração: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Registrar pagamentos entre membros (total ou parcial, a partir da sugestão de quitação),
mostrar o histórico de atividades do grupo, um resumo de gastos por categoria e por mês, e um
seed com dados fictícios para demonstração.

**Architecture:** Mesmo padrão da Fase 4: regras puras em `src/domain/` (texto do histórico,
meses do resumo), serviços com trava do grupo + `Activity` na transação, abas novas no layout
do grupo. Gráficos **feitos à mão em HTML/CSS/SVG** (sem biblioteca), com tabela acessível.
Seed em TypeScript executado com `tsx`, reaproveitando `computeShares` do domínio.

**Tech Stack:** Fase 4 + `tsx@4.23.15` (dev, só para o seed).

**Spec:** [`docs/arquitetura.md`](../arquitetura.md)

## Global Constraints

- Tudo da Fase 4 continua valendo (centavos inteiros, trava do grupo, autorização no serviço,
  pt-BR, acessibilidade, mobile, sem commit sem autorização).
- Pagamento: valor de R$ 0,01 a R$ 1.000.000,00; quem paga ≠ quem recebe; ambos membros ativos.
- Pagamento que envolve quem saiu do grupo não pode ser desfeito (mesma regra das despesas).
- Gráficos (guia `dataviz`): uma série por gráfico → **sem legenda**, título diz o que é; cor única
  `caneta` (validada: contraste ≥ 3:1, todas as checagens passam); barras ≤ 24px, ponta
  arredondada 4px e base reta; 2px de respiro entre barras; grade em linha fina e discreta;
  valor na ponta da barra; tooltip ao passar o mouse **e** ao focar pelo teclado; **tabela com os
  mesmos números** sempre disponível; texto nunca na cor da série.
- Seed só escreve em banco cujo nome termina em `_dev` e só apaga dados com `--reset` explícito.

## Decisões que este plano fixa

1. **Sem Recharts.** A auditoria mostrou 19 pacotes que iriam para o navegador (Redux Toolkit,
   Immer, react-redux, partes do D3). Os dois gráficos necessários (barras horizontais por
   categoria e colunas por mês, uma série cada) cabem em ~150 linhas próprias, sem dependência,
   e ficam explicáveis linha a linha. A arquitetura citava Recharts; atualizo o D6.
2. **Pagamento parte da sugestão:** na aba Saldos, cada transferência sugerida ganha
   "Registrar pagamento", que abre o formulário já preenchido (de, para, valor). Mudar o valor =
   quitação parcial. Também há "Registrar outro pagamento" em branco.
3. **Quem registra:** qualquer membro (como no Splitwise), e o histórico mostra quem registrou.
4. **Histórico** em linguagem natural, montado na leitura a partir do `payload` gravado em cada
   `Activity` — os nomes vêm de quem é hoje (renomear o perfil atualiza o histórico).
5. **Resumo** cobre os **últimos 12 meses** pela data da despesa, com alternância
   **"Total do grupo" / "Minha parte"** (links, `?visao=minha`). Pagamentos não contam como gasto.
6. **Aba nova "Resumo"** (o pedido dizia "dashboard"; em pt-BR na interface).
7. **Seed:** 3 grupos fictícios (apartamento dividido, viagem, futebol semanal), 5 pessoas
   `@exemplo.com`, ~6 meses de despesas e alguns pagamentos, com senha de demonstração
   **documentada no README e no `.env.example`** (dados de teste, não segredo).

## Review Focus

1. **Pagamento com valor maior que a dívida** → aceito (pode virar crédito), mas o saldo continua fechando em zero. (Task 1)
2. **Link "Registrar pagamento" com parâmetros adulterados** (`?valor=-5`, `?de=<id de fora>`) → formulário vem vazio/corrigido e o servidor recusa ids de fora. (Task 4)
3. **Mês sem despesas** no meio do período → aparece com R$ 0,00 (o eixo não "pula" meses). (Task 2)
4. **Atividade com payload antigo ou incompleto** → texto genérico, nunca erro na página. (Task 3)
5. **Rodar o seed duas vezes** → a segunda recusa sem `--reset`; com `--reset` em banco que não é `_dev` → recusa. (Task 6)

---

### Task 1: Serviços de pagamento

**Files:**

- Create: `src/server/payments/payments.ts`, `tests/integration/payments.test.ts`

**Interfaces:**

- Produces: `type PaymentInput = { fromUserId: string; toUserId: string; amountCents: number; date: string; note: string | null }`
- Produces: `recordPayment(groupId, userId, input): Promise<{ id: string }>` (trava do grupo; ambos ativos senão `INACTIVE_PARTICIPANT`; `from === to` → `ConflictError('SAME_PERSON')`; `PAYMENT_CREATED` com payload `{ fromUserId, toUserId, amountCents }`)
- Produces: `deletePayment(groupId, paymentId, userId): Promise<void>` (soft delete; `INVOLVES_FORMER_MEMBER`; `PAYMENT_DELETED` com o mesmo payload)
- Produces: `listRecentPayments(groupId, userId, limit = 10): Promise<{ id, fromUserId, fromName, toUserId, toName, amountCents, date, note, removable }[]>`
- Modifies: `ConflictCode` += `'SAME_PERSON'`.

- [ ] **Step 1:** Testes: registra e zera o saldo sugerido; pagamento parcial reduz a dívida; valor maior que a dívida inverte o saldo e a soma do grupo continua 0; mesma pessoa → `SAME_PERSON`; pessoa de fora → `INACTIVE_PARTICIPANT`; não membro → `NotFoundError`; desfazer some do saldo e da lista e registra `PAYMENT_DELETED`; pagamento com quem saiu → `INVOLVES_FORMER_MEMBER`; id de outro grupo → `NotFoundError`.
- [ ] **Step 2:** FAIL → implementar → PASS.

### Task 2: Resumo de gastos (domínio + serviço)

**Files:**

- Create: `src/domain/months.ts`, `tests/unit/domain/months.test.ts`, `src/server/summary/summary.ts`, `tests/integration/summary.test.ts`

**Interfaces:**

- Produces: `lastTwelveMonths(todayIso: string): string[]` (`['2025-12', …, '2026-11']`… termina no mês de hoje); `fillMonths(months: string[], rows: { month: string; cents: number }[]): { month: string; cents: number }[]` (meses sem linha → 0).
- Produces: `getSpendingSummary(groupId, userId, { scope: 'group' | 'mine', today: string }): Promise<{ totalCents: number; byCategory: { category: ExpenseCategory; cents: number }[]; byMonth: { month: string; cents: number }[] }>` — `group` soma `amountCents`; `mine` soma a parte da pessoa; ignora excluídas; `byCategory` ordenado do maior para o menor, sem categorias zeradas.

- [ ] **Step 1:** Testes unitários: virada de ano (`2026-01-15` → começa em `2025-02`); 12 itens; `fillMonths` preenche buracos com 0 e ignora meses fora da janela.
- [ ] **Step 2:** Testes de integração: total do grupo × minha parte; despesa de 13 meses atrás fica fora; excluída fica fora; categorias ordenadas; mês vazio no meio aparece com 0.
- [ ] **Step 3:** FAIL → implementar (duas consultas agregadas com `date_trunc`/`to_char`) → PASS.

### Task 3: Histórico (domínio + serviço)

**Files:**

- Create: `src/domain/activity-text.ts`, `tests/unit/domain/activity-text.test.ts`, `src/domain/relative-time.ts`, `tests/unit/domain/relative-time.test.ts`, `src/server/activity/activity.ts`, `tests/integration/activity.test.ts`

**Interfaces:**

- Produces: `describeActivity(activity: { type: ActivityType; actorId: string; payload: unknown }, names: Map<string, string>, viewerId: string): string` — exemplos que os testes fixam:
  - GROUP_CREATED → "Ana criou o grupo **Viagem**" · GROUP_UPDATED → "Ana renomeou o grupo de **Casa** para **Casa nova**"
  - MEMBER_JOINED → "Bruno entrou no grupo" · MEMBER_LEFT → "Carla saiu do grupo"
  - INVITE_CREATED / INVITE_REVOKED → "Ana gerou um link de convite" / "…revogou um link de convite"
  - EXPENSE_CREATED → "Ana registrou **Jantar** (R$ 90,00)" · EXPENSE_UPDATED → "Ana editou **Jantar**: R$ 90,00 → R$ 120,00" (descrição mudou: "Ana renomeou a despesa **Jantar** para **Jantar de sábado**") · EXPENSE_DELETED → "Ana excluiu **Uber** (R$ 30,00)"
  - PAYMENT_CREATED → "Carla pagou R$ 50,00 para Ana" · PAYMENT_DELETED → "Ana desfez o pagamento de R$ 50,00 de Carla para Ana"
  - Quem vê é o ator → "Você …"; nome desconhecido → "Alguém"; payload inválido → "Ana fez uma alteração no grupo".
  - Saída como lista de pedaços `{ text: string; strong?: boolean }[]` para a UI pôr negrito sem HTML cru.
- Produces: `formatRelativeTime(date: Date, now: Date): string` ("agora", "há 5 min", "há 3 h", "ontem", "há 4 dias", depois data "12 de nov."), via `Intl.RelativeTimeFormat('pt-BR')`.
- Produces: `listActivity(groupId, userId, cursor?): Promise<{ items: { id, type, actorId, createdAt, parts }[]; nextCursor: string | null }>` (20 por página, mais recentes primeiro; nomes de todos os envolvidos numa consulta).

- [ ] **Step 1:** Testes de `describeActivity` (cada tipo acima, "Você", "Alguém", payload inválido) e `formatRelativeTime` (com `now` fixo).
- [ ] **Step 2:** Integração: criar grupo + despesa + pagamento produz 3 itens na ordem certa e com os textos certos; paginação de 25 atividades → 20 + 5; não membro → `NotFoundError`.
- [ ] **Step 3:** FAIL → implementar → PASS.

### Task 4: Telas de pagamento

**Files:**

- Create: `src/features/payments/{schemas,actions}.ts`, `tests/unit/payment-schemas.test.ts`, `src/features/payments/components/payment-form.tsx`, `src/app/(app)/grupos/[groupId]/pagamentos/novo/page.tsx`
- Modify: `src/app/(app)/grupos/[groupId]/(abas)/saldos/page.tsx`

- [ ] **Step 1:** `parsePaymentForm(formData)` (campos `fromUserId`, `toUserId`, `amount`, `date`, `note` ≤ 200) e `paymentPrefill(searchParams, memberIds)` (aceita `de`/`para` só se forem membros ativos e diferentes; `valor` em centavos inteiros positivos ≤ máximo; o resto é descartado). Testes cobrem parâmetros adulterados (Review Focus 2).
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Formulário (mesmo padrão controlado + `onSubmit` da Fase 4): "Quem pagou", "Para quem", "Valor" (prefixo R$), "Data", "Observação (opcional)"; aviso informativo quando o valor difere do sugerido ("Pagamento parcial: ainda faltarão R$ X").
- [ ] **Step 4:** Saldos: botão "Registrar pagamento" em cada transferência sugerida; "Registrar outro pagamento"; seção "Pagamentos registrados" (10 mais recentes) com "Desfazer" (`ConfirmDialog`), bloqueado com cadeado quando envolve quem saiu.
- [ ] **Step 5:** Verificar no navegador: quitação total zera; parcial reduz; desfazer volta; teclado; 375px.

### Task 5: Abas Histórico e Resumo

**Files:**

- Create: `src/app/(app)/grupos/[groupId]/(abas)/historico/page.tsx`, `src/app/(app)/grupos/[groupId]/(abas)/resumo/page.tsx`, `src/features/activity/components/activity-feed.tsx`, `src/features/summary/components/{category-bars,month-columns,summary-table,scope-toggle}.tsx`
- Modify: `src/features/groups/components/group-tabs.tsx` (Despesas · Saldos · Histórico · Resumo; rolagem horizontal das abas no celular)

- [ ] **Step 1:** Histórico: lista com avatar do ator, frase (negrito nos pedaços marcados) e `<time dateTime>` com tempo relativo; "Ver mais antigas" por cursor; estado vazio.
- [ ] **Step 2:** Resumo: alternância "Total do grupo / Minha parte" acima dos gráficos (links com `aria-current`); número em destaque "R$ X nos últimos 12 meses"; **barras por categoria** (HTML: rótulo à esquerda, barra proporcional ao maior valor, valor na ponta); **colunas por mês** (SVG, 12 colunas, rótulos de mês abreviados, valor do maior mês na ponta, tooltip com mês e valor ao passar o mouse ou focar a coluna via teclado); `<details>` "Ver os números em tabela" com as duas tabelas; estado vazio "Sem despesas nos últimos 12 meses."
- [ ] **Step 3:** Verificar no navegador: 375px, teclado chega a cada coluna e mostra o tooltip, `prefers-reduced-motion`, leitor de tela via tabela, console.

### Task 6: Seed de demonstração

**Files:**

- Create: `prisma/seed.ts`, `prisma/seed-data.ts`, `tests/integration/seed.test.ts`
- Modify: `package.json` (devDep `tsx`, script `db:seed`), `prisma.config.ts` (`migrations.seed`), `.env.example` (`SEED_PASSWORD`), `docs/dependencias.md`

**Interfaces:**

- Produces: `seedDatabase(prisma: PrismaClient, options: { today: string; password: string }): Promise<{ users: number; groups: number; expenses: number; payments: number }>` — usa `computeShares` do domínio, hash de senha do Better Auth (`better-auth/crypto`), grava `Activity` coerentes, datas relativas a `today` (últimos ~6 meses).
- CLI `prisma/seed.ts`: lê `DATABASE_URL`; recusa se o banco não terminar em `_dev`; recusa se já houver usuários, a menos que receba `--reset` (que faz TRUNCATE).

- [ ] **Step 1:** `npm install --save-dev --save-exact tsx@4.23.15` (lock só muda em `tsx`, `esbuild` e binários opcionais; `npm run audit` → 0); registrar em `docs/dependencias.md`.
- [ ] **Step 2:** Teste de integração (banco `_test`, chamando `seedDatabase` direto): toda despesa tem partes que somam o total; saldos de cada grupo fecham em 0; cada usuário consegue logar com a senha de demonstração (`auth.api.signInEmail`); há atividades de todos os tipos principais; contagens esperadas.
- [ ] **Step 3:** FAIL → implementar → PASS.
- [ ] **Step 4:** Teste da trava: função `assertSeedTarget(url, { reset, hasData })` (unitário) cobre os 4 casos do Review Focus 5.
- [ ] **Step 5:** **Com autorização do usuário** (apaga os dados fictícios atuais do banco de dev): `npm run db:seed -- --reset`; abrir o app e conferir os 3 grupos.

### Task 7: E2E, documentação e verificação final

**Files:**

- Create: `tests/e2e/payments-history-summary.spec.ts`
- Modify: `docs/arquitetura.md` (D6 sem Recharts; seção de pagamentos/histórico/resumo), `README.md` (dados de demonstração: `npm run db:seed`, logins e senha de demonstração), `.env.example`
- Delete (**com autorização**): `src/features/groups/components/member-list.tsx` (sem uso desde a Fase 4)

- [ ] **Step 1:** E2E (IP simulado próprio): grupo com 2 pessoas e uma despesa → Saldos → "Registrar pagamento" sugerido com valor menor (parcial) → saldo reduz → registrar o restante → "Ninguém deve nada" → Histórico mostra "pagou R$ … para …" → Resumo mostra o total, a categoria e a tabela; alternar "Minha parte" muda o total.
- [ ] **Step 2:** Rodar `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `test:e2e`, `audit` → todos exit 0.
- [ ] **Step 3:** Navegador com os dados do seed: 375px e desktop, teclado, console, requisições com falha.
- [ ] **Step 4: Checkpoint** — listar arquivos e pedir autorização para commit.
