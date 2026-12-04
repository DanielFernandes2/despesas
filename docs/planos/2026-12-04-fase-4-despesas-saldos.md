# Fase 4 — Despesas, saldos e simplificação de dívidas: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membros registram, editam e excluem despesas (divisão igual, por valores exatos ou por
percentual), veem o saldo de cada pessoa e a lista mínima de transferências para quitar tudo.

**Architecture:** O núcleo é **TypeScript puro** em `src/domain/` (dinheiro, rateio, simplificação),
testado com Vitest + testes de propriedade (`fast-check`). Serviços em `src/server/expenses/` e
`src/server/balances/` fazem autorização, **trava do grupo** (`SELECT … FOR UPDATE`) e transação com
`Activity`. A tela de saldos busca os saldos agregados no banco e chama `simplifyDebts`.

**Tech Stack:** Fase 3 + `fast-check@4.10.3` (dev, auditado em `docs/dependencias.md`).

**Spec:** [`docs/arquitetura.md`](../arquitetura.md) (seções 3 e 4)

## Global Constraints

- Dinheiro sempre em centavos `number` inteiro; nenhuma conta com `parseFloat` ou divisão sem arredondamento explícito.
- Percentual em pontos-base (`10000` = 100%).
- `src/domain/**` não importa nada de `src/server`, Prisma, Next ou React.
- Funções de domínio são determinísticas: mesma entrada (em qualquer ordem) → mesma saída.
- Erros de domínio são **valores** (`{ ok: false, error }`), não exceções; mensagens ficam na UI.
- Toda mutação de despesa: `requireMembership` + trava do grupo + validação + `Activity`, numa transação.
- Valor por despesa: R$ 0,01 a R$ 1.000.000,00 (igual ao `CHECK` do banco).
- Demais constraints da Fase 3 continuam (acessibilidade, mobile, pt-BR, sem commit sem autorização).

## Regras novas que este plano fixa

1. **Despesa que envolve quem saiu do grupo não pode ser editada nem excluída.** Sair exige saldo
   zero; mexer numa despesa antiga dessa pessoa criaria dívida para alguém que nem vê mais o grupo.
   A tela explica: "Esta despesa envolve quem já saiu do grupo e não pode mais ser alterada."
2. **Algoritmo exato até 12 pessoas com saldo ≠ 0** (a arquitetura dizia 15). A reconstrução das
   transferências custa `O(3ⁿ)`: 3¹² ≈ 530 mil passos (milissegundos); 3¹⁵ ≈ 14 milhões, lento
   demais para rodar a cada carregamento da página. Acima de 12, guloso (≤ n−1 transferências).
3. **Trava do grupo**: criar/editar/excluir despesa e sair do grupo começam com
   `SELECT id FROM groups WHERE id = $1 FOR UPDATE`. Sem isso, uma despesa criada no mesmo instante
   em que alguém sai poderia deixar essa pessoa com saldo ≠ 0.
4. **Centavo que sobra** na divisão igual/percentual vai, um a um, para quem tem o maior resto;
   empate desempata pelo `userId` (já previsto na arquitetura).
5. **Lista de despesas**: 30 por página, da mais recente para a mais antiga (data, depois criação),
   com "Ver mais" por cursor.

## Review Focus

1. **Valor digitado em formatos variados** ("1.234,56", "12,5", "12.50", " 10 ", "R$ 10") → centavos corretos ou mensagem clara; nunca um valor errado silencioso. (Task 1)
2. **Ordem diferente dos participantes** no formulário → mesma divisão. (Task 2)
3. **Participante ou pagador que não é membro ativo** (id forjado no formulário) → recusado no servidor. (Task 4)
4. **Saldos sempre fecham em zero** e as transferências sugeridas zeram todos. (Tasks 3 e 5)
5. **Editar despesa** troca as partes inteiras (sem sobrar parte antiga) e registra de/para no histórico. (Task 4)

---

### Task 1: `fast-check` e dinheiro

**Files:**

- Modify: `package.json`, `package-lock.json`, `docs/dependencias.md`
- Create: `src/domain/result.ts`, `src/domain/money.ts`, `tests/unit/domain/money.test.ts`

**Interfaces:**

- Produces: `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }`, `ok(value)`, `err(error)`.
- Produces: `MAX_AMOUNT_CENTS = 100_000_000`; `parseMoneyToCents(input: string): Result<number, 'EMPTY' | 'INVALID' | 'TOO_SMALL' | 'TOO_LARGE'>`; `centsToInputValue(cents: number): string` ("1234,56", sem separador de milhar, para preencher inputs); `parsePercentToBasisPoints(input: string): Result<number, 'EMPTY' | 'INVALID' | 'OUT_OF_RANGE'>` (0–100, até 2 casas).

- [ ] **Step 1:** `npm install --save-dev --save-exact fast-check@4.10.3`; conferir que o lock mudou só em `fast-check`, `pure-rand` e o aninhamento de `effect`; `npm run audit` → 0. Registrar em `docs/dependencias.md`.
- [ ] **Step 2:** Testes falhando (`parseMoneyToCents`):
  - `'1.234,56'` → 123456; `'12,5'` → 1250; `'12'` → 1200; `'0,01'` → 1; `' 10 '` → 1000; `'R$ 10,00'` → 1000; `'12.50'` → 1250 (ponto + 1–2 dígitos no fim = decimal); `'1.234'` → 123400 (ponto + 3 dígitos = milhar); `'1.000.000,00'` → 100000000.
  - Erros: `''`/`'  '` → EMPTY; `'abc'`, `'12,345'`, `'1.2.3'`, `'1.23.456,00'`, `'-5'`, `'12,'`, `'1e3'` → INVALID; `'0'`, `'0,00'` → TOO_SMALL; `'1.000.000,01'` → TOO_LARGE.
  - Propriedade: para todo inteiro `c` em [1, MAX], `parseMoneyToCents(centsToInputValue(c))` volta `c`.
- [ ] **Step 3:** Testes de `parsePercentToBasisPoints`: `'33,33'` → 3333; `'50'` → 5000; `'100'` → 10000; `'0'` → 0; `'33,333'` e `'abc'` → INVALID; `'100,01'` → OUT_OF_RANGE.
- [ ] **Step 4:** FAIL → implementar por análise de texto com regex (nunca `parseFloat`) → PASS.

### Task 2: Rateio e divisão de despesas

**Files:**

- Create: `src/domain/allocate.ts`, `src/domain/split.ts`, `tests/unit/domain/allocate.test.ts`, `tests/unit/domain/split.test.ts`

**Interfaces:**

- Produces: `allocate(totalCents: number, weights: readonly number[]): number[]` — maior resto (Hamilton); empate → menor índice. Pré-condição: inteiros ≥ 0, ao menos um > 0 (senão lança `RangeError`: erro de programação, não de usuário).
- Produces:

  ```ts
  type SplitInput =
    | { method: 'EQUAL'; participantIds: string[] }
    | { method: 'EXACT'; shares: { userId: string; cents: number }[] }
    | { method: 'PERCENT'; shares: { userId: string; basisPoints: number }[] }
  type Share = { userId: string; shareCents: number; percentBp: number | null }
  type SplitError =
    | { code: 'NO_PARTICIPANTS' }
    | { code: 'DUPLICATE_PARTICIPANT'; userId: string }
    | { code: 'NEGATIVE_VALUE'; userId: string }
    | { code: 'EXACT_SUM_MISMATCH'; differenceCents: number } // >0 falta, <0 sobra
    | { code: 'PERCENT_SUM_MISMATCH'; differenceBp: number }
  computeShares(amountCents: number, split: SplitInput): Result<Share[], SplitError>
  ```

  Saída ordenada por `userId`; pessoas com parte 0 em EXACT/PERCENT ficam de fora.

- [ ] **Step 1:** Testes de `allocate`: `(100, [1,1,1])` → `[34,33,33]`; `(10000, [3333,3333,3334])` → `[3333,3333,3334]`; `(1, [1,1])` → `[1,0]`; `(0, [1,2])` → `[0,0]`; `(7, [0,1])` → `[0,7]`; pesos inválidos lançam `RangeError`.
  - Propriedades: soma = total; cada parte difere do ideal `total*w/W` em < 1; determinístico.
- [ ] **Step 2:** Testes de `computeShares`:
  - EQUAL 100,00 entre `['c','a','b']` → a=3334, b=3333, c=3333 (ordem de entrada não importa).
  - EXACT que soma 99,70 em despesa de 100,00 → `EXACT_SUM_MISMATCH` com `differenceCents: 30`; somando 100,30 → `-30`.
  - PERCENT 33,33/33,33/33,34 de 100,00 → 3333/3333/3334, `percentBp` preenchido.
  - PERCENT somando 99% → `PERCENT_SUM_MISMATCH` `differenceBp: 100`.
  - participante repetido → DUPLICATE; lista vazia → NO_PARTICIPANTS; valor negativo → NEGATIVE_VALUE; EXACT com uma pessoa em 0 → ela não aparece.
  - Propriedade: para qualquer total e qualquer conjunto de ids, EQUAL soma exatamente o total e max−min ≤ 1.
- [ ] **Step 3:** FAIL → implementar → PASS.

### Task 3: Simplificar dívidas

**Files:**

- Create: `src/domain/simplify-debts.ts`, `tests/unit/domain/simplify-debts.test.ts`

**Interfaces:**

- Produces: `type Balance = { userId: string; cents: number }`; `type Transfer = { fromUserId: string; toUserId: string; cents: number }`; `EXACT_LIMIT = 12`; `simplifyDebts(balances: readonly Balance[]): Transfer[]` (lança `RangeError` se a soma ≠ 0 ou valores não inteiros); `greedySettle(balances): Transfer[]` (exportado para teste).
- Algoritmo (comentado no código, para entrevista):

  ```
  pessoas = saldos ≠ 0, ordenados por userId; n = quantidade
  se n > EXACT_LIMIT: return greedySettle(pessoas)
  soma[mask] para todos os subconjuntos (2ⁿ)
  melhor(mask) — só para mask com soma 0:
      0 se mask vazio
      senão: low = menor bit de mask
             para cada submask S de mask que contém low e tem soma[S] = 0:
                 candidato = 1 + melhor(mask sem S)
             guarda o S que dá o maior candidato (memo)
  grupos = cadeia dos S escolhidos a partir da mask cheia
  transferências = concat(greedySettle(grupo) para cada grupo)  // |grupo|−1 cada
  ```

  `greedySettle`: maior devedor paga ao maior credor; empates por `userId`. Saída final ordenada por (`fromUserId`, `toUserId`).

- [ ] **Step 1:** Testes de exemplo:
  - vazio / todos zero → `[]`.
  - `{a:+100, b:-100}` → `[b→a 100]`.
  - um credor e três devedores → 3 transferências.
  - `{a:+6, b:+4, c:-3, d:-3, e:-4}` (centavos) → **3** transferências; `greedySettle` do mesmo → 4 (prova que o exato é melhor).
  - soma ≠ 0 → `RangeError`; valor não inteiro → `RangeError`.
  - 13 pessoas → usa o guloso e mesmo assim zera todos.
- [ ] **Step 2:** Propriedades (`fast-check`, saldos aleatórios que somam zero, n de 0 a 14):
  - aplicar as transferências zera todos os saldos;
  - toda transferência tem valor > 0, vai de quem deve para quem recebe, e ninguém paga a si mesmo;
  - nº de transferências ≤ n−1 e ≤ `greedySettle`;
  - para n ≤ 7, nº de transferências = **ótimo por força bruta** (oráculo independente no próprio teste: maior partição em subgrupos de soma zero, por recursão sobre partições);
  - determinismo: embaralhar a entrada não muda a saída.
- [ ] **Step 3:** FAIL → implementar → PASS.

### Task 4: Serviços de despesa

**Files:**

- Create: `src/server/groups/lock.ts`, `src/server/expenses/expenses.ts`, `tests/integration/expenses.test.ts`
- Modify: `src/server/errors.ts` (novos códigos), `src/server/groups/groups.ts` (`leaveGroup` usa a trava)

**Interfaces:**

- Produces: `lockGroup(tx: Prisma.TransactionClient, groupId: string): Promise<void>`.
- Produces: `ConflictCode` += `'INVALID_SPLIT' | 'INACTIVE_PARTICIPANT' | 'INVOLVES_FORMER_MEMBER'`; `ConflictError` ganha `details?: SplitError`.
- Produces:

  ```ts
  type ExpenseInput = {
    description: string        // já validado: trim, 1–120
    amountCents: number        // já validado pelo domínio
    paidById: string
    date: string               // 'YYYY-MM-DD'
    category: ExpenseCategory
    split: SplitInput
  }
  createExpense(groupId, userId, input): Promise<{ id: string }>
  updateExpense(groupId, expenseId, userId, input): Promise<void>
  deleteExpense(groupId, expenseId, userId): Promise<void>   // soft delete
  getExpense(groupId, expenseId, userId): Promise<ExpenseDetail> // para o formulário de edição
  listExpenses(groupId, userId, cursor?: string): Promise<{ items: ExpenseListItem[]; nextCursor: string | null }>
  ```

  `ExpenseListItem = { id, description, amountCents, date, category, paidBy: {id,name}, myShareCents, editable }`.

- [ ] **Step 1:** Testes em `expenses.test.ts`:
  - `createExpense EQUAL grava despesa, partes que somam o total e EXPENSE_CREATED` (payload `{ description, amountCents }`).
  - `pagador que não é membro ativo → INACTIVE_PARTICIPANT`; `participante forjado → INACTIVE_PARTICIPANT` (Review Focus 3).
  - `EXACT que não fecha → ConflictError INVALID_SPLIT com details.code EXACT_SUM_MISMATCH`.
  - `não membro → NotFoundError`; `expenseId de outro grupo → NotFoundError`.
  - `updateExpense troca as partes inteiras` (não sobra parte antiga) e grava `EXPENSE_UPDATED` com `{ before: {description, amountCents}, after: {...} }` (Review Focus 5).
  - `deleteExpense marca deletedAt, some da lista e do saldo, EXPENSE_DELETED`.
  - `despesa com quem saiu → update e delete dão INVOLVES_FORMER_MEMBER`; na lista vem `editable: false`.
  - `listExpenses`: ordem (data desc, criação desc), 30 por página, `nextCursor` traz o resto, `myShareCents` correto.
  - `leaveGroup` continua passando os testes da Fase 3 (agora com trava).
- [ ] **Step 2:** FAIL → implementar → PASS. Cursor = `id` da última despesa (busca a linha para obter data/criação e usa comparação de tupla); cursor inválido → primeira página.

### Task 5: Saldos do grupo e da home

**Files:**

- Create: `src/server/balances/balances.ts`, `tests/integration/balances.test.ts`
- Modify: `src/server/groups/groups.ts` (`listMyGroups` sem N+1)

**Interfaces:**

- Produces: `getGroupBalances(groupId, userId): Promise<{ members: { id, name, image, cents, active: boolean }[]; transfers: (Transfer & { fromName: string; toName: string })[] }>` — uma consulta agregada (UNION ALL de pago/parte/enviado/recebido, `GROUP BY` pessoa), verificação de soma zero, `simplifyDebts`.
- Produces: `getMyBalancesByGroup(userId): Promise<Map<string, number>>` — uma consulta para todos os grupos da pessoa (substitui o N+1 de `listMyGroups`).

- [ ] **Step 1:** Testes: 3 pessoas, duas despesas e um pagamento → saldos esperados, soma 0, transferências que zeram; despesa excluída ignorada; quem saiu (saldo 0) aparece com `active: false` só se tiver histórico; `getMyBalancesByGroup` bate com `getMemberBalanceCents` em 3 grupos; `listMyGroups` mantém o resultado dos testes da Fase 3.
- [ ] **Step 2:** FAIL → implementar → PASS.

### Task 6: Telas do grupo — despesas e saldos

**Files:**

- Create: `src/app/(app)/grupos/[groupId]/layout.tsx` (cabeçalho do grupo + abas), `src/features/groups/components/group-tabs.tsx`, `src/app/(app)/grupos/[groupId]/saldos/page.tsx`, `src/features/expenses/components/{expense-list,category-label}.tsx`, `src/features/expenses/categories.ts`
- Modify: `src/app/(app)/grupos/[groupId]/page.tsx` (vira a aba Despesas; pessoas vão para um cartão menor)

- [ ] **Step 1:** `categories.ts`: rótulo pt-BR + ícone lucide por categoria (Alimentação, Mercado, Transporte, Moradia, Contas, Lazer, Viagem, Compras, Saúde, Outros).
- [ ] **Step 2:** Abas como links (`nav` com `aria-label="Seções do grupo"`, `aria-current="page"` na ativa): **Despesas · Saldos**.
- [ ] **Step 3:** Despesas: botão "Nova despesa"; lista agrupada por data ("3 de dezembro"), cada item com ícone da categoria, descrição, "Ana pagou", valor (`Money`) e "sua parte R$ X" / "você não participa"; "Ver mais" com `?cursor=`; estado vazio "Nenhuma despesa ainda. Registre a primeira para ver quem deve o quê." + botão.
- [ ] **Step 4:** Saldos: lista de pessoas com `BalanceLine` (recebe/deve/tudo certo) e, abaixo, "Como quitar com menos transferências": cada linha "Bruno paga **R$ 33,33** para Ana" no cartão com a borda de comanda. Tudo zerado → "Ninguém deve nada. Tudo certo por aqui."
- [ ] **Step 5:** Verificar no navegador (375px e desktop, teclado, console).

### Task 7: Formulário de despesa (criar, editar, excluir)

**Files:**

- Create: `src/features/expenses/{schemas,actions}.ts`, `tests/unit/expense-schemas.test.ts`, `src/features/expenses/components/expense-form.tsx`, `src/app/(app)/grupos/[groupId]/despesas/nova/page.tsx`, `src/app/(app)/grupos/[groupId]/despesas/[expenseId]/page.tsx`, `src/lib/today.ts`

**Interfaces:**

- Produces: `parseExpenseForm(formData: FormData): Result<ExpenseInput, FieldErrors>` (usa `parseMoneyToCents`, `parsePercentToBasisPoints`, `computeShares`; nomes dos campos: `description`, `amount`, `paidById`, `date`, `category`, `splitMethod`, `participants` (EQUAL, múltiplo), `exact:<userId>`, `percent:<userId>`); `splitErrorMessage(error: SplitError, formatMoney): string` ("Faltam R$ 0,30 para fechar o total.", "Sobram R$ 0,30…", "Os percentuais somam 99%; precisam somar 100%.").
- Produces: `todayInSaoPaulo(): string` ('YYYY-MM-DD' pelo fuso `America/Sao_Paulo`).

- [ ] **Step 1:** Testes unitários de `parseExpenseForm` (FormData montado no teste): caminho feliz para os 3 métodos; descrição vazia/121 chars; valor inválido; data inválida (`2026-02-30`); categoria fora da lista; EXACT que não fecha → erro no campo `split` com a mensagem de "Faltam…". Testes de `splitErrorMessage` e `todayInSaoPaulo` (com data fixa injetada).
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** `expense-form.tsx` (cliente): descrição, valor (`inputMode="decimal"`, prefixo "R$"), pagador (`select`), data (`type="date"`, padrão hoje), categoria (`select`), método em `fieldset` + `legend` com 3 rádios. Igual: checkboxes (todos marcados) com prévia por pessoa. Exatos/percentual: um campo por membro + linha **"Faltam R$ 0,30"/"Sobram…"/"Fecha certinho"** em `aria-live`, calculada com as mesmas funções do domínio. O servidor revalida tudo.
- [ ] **Step 4:** Actions `createExpenseAction`, `updateExpenseAction`, `deleteExpenseAction` (traduzem `INVALID_SPLIT`, `INACTIVE_PARTICIPANT` → "Alguém selecionado não participa mais do grupo. Recarregue a página.", `INVOLVES_FORMER_MEMBER`). Sucesso → volta para a lista do grupo.
- [ ] **Step 5:** Página de edição: formulário preenchido + "Excluir despesa" com `ConfirmDialog`; se `editable: false`, mostra os dados só para leitura com o aviso da regra 1.
- [ ] **Step 6:** Verificar no navegador: os 3 métodos, a soma ao vivo, erros, teclado, 375px.

### Task 8: E2E

**Files:**

- Create: `tests/e2e/expenses.spec.ts`; Modify: `tests/e2e/helpers.ts`

- [ ] **Step 1:** Cenário (banco zerado no global setup; usuários próprios deste arquivo para não depender da ordem): Ana cria grupo, convida Bruno e Carla.
  - Ana registra "Jantar" R$ 90,00 dividido igualmente → lista mostra a despesa e "sua parte R$ 30,00".
  - Bruno registra "Uber" R$ 30,00 por valores exatos; primeiro digita 10 + 10 → vê "Faltam R$ 10,00" e o envio é recusado com essa mensagem; corrige para 10/10/10 → salva.
  - Saldos: Ana recebe R$ 50,00; Bruno deve R$ 10,00; Carla deve R$ 40,00; quitação mostra **2** transferências.
  - Ana edita "Jantar" para R$ 120,00 → saldos atualizam; exclui "Uber" → some da lista.
- [ ] **Step 2:** `npm run test:e2e` → PASS (incluindo os 7 da Fase 3).

### Task 9: Verificação final e documentação

- [ ] **Step 1:** `docs/arquitetura.md`: seção 4 com o limite 12 e o porquê; regra de quem saiu; trava do grupo.
- [ ] **Step 2:** Rodar `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `test:e2e`, `audit` → todos exit 0.
- [ ] **Step 3:** Navegador: fluxo completo em 375px e desktop, teclado, console, requisições com falha.
- [ ] **Step 4: Checkpoint** — listar arquivos e pedir autorização para commit.
