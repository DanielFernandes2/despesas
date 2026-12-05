# Racha — arquitetura, modelo de dados e plano de fases

> Status: **implementado** (Fases 1–6, dezembro de 2026). Proposta aprovada em 2026-12-03;
> as mudanças feitas durante a implementação estão marcadas nas seções abaixo e resumidas aqui:
>
> - Autenticação com **Better Auth** em vez de Auth.js (v5 ainda em beta) — D2.
> - Login pelo endpoint HTTP, porque chamadas diretas a `auth.api` ignoram o rate limit — seção 7.
> - Interface sem shadcn/Radix e gráficos sem Recharts (dependências) — D6.
> - Simplificação exata até **12** pessoas (não 15), trava do grupo e regra de quem saiu — seção 4.
> - CSP com nonce, limite de 10 convites ativos, testes de acessibilidade e CI — Fase 6.
>
> Modelo de dados final: [`docs/modelo-de-dados.md`](modelo-de-dados.md).

## 1. Intenção

App web de divisão de despesas em grupo, inspirado no Splitwise, para portfólio.
Dois critérios guiam todas as escolhas:

1. **Qualidade de produção**: regras de dinheiro corretas, autorização no servidor,
   estados de erro/carregamento/vazio, acessibilidade, testes e CI.
2. **Explicável em entrevista**: cada peça deve ter um "porquê" curto. Quando houver
   escolha entre algo mágico e algo explícito, prefira o explícito.

### Objetivos (MVP)

Os 8 itens do pedido: auth + perfil, grupos + convites, despesas com 3 tipos de
divisão, saldos, simplificação de dívidas, pagamentos, histórico e dashboard.

### Não objetivos (fora do MVP, citados no README como "próximos passos")

- Múltiplas moedas e conversão (cada grupo tem **uma** moeda, padrão BRL).
- Recuperação de senha e verificação de e-mail (exigem serviço de envio de e-mail).
- Upload de arquivos (recibos, avatar por upload — ver decisão D5).
- Despesas recorrentes, notificações, exclusão de conta, app mobile nativo.
- Rate limiting distribuído do login (só documentado como risco conhecido).

### Antiobjetivos (falharia mesmo "funcionando")

- Qualquer valor monetário em `float` em qualquer camada.
- Saldo que não fecha em zero no grupo, ou soma de partes ≠ total da despesa.
- Autorização que dependa só do middleware/proxy ou da UI esconder botões.
- Código que eu não consiga justificar linha a linha numa entrevista.

## 2. Decisões principais (com alternativas)

### D1. Banco e acesso a dados — **Prisma + PostgreSQL (Docker local)** ✅ recomendado

| Opção                            | Prós                                                                                                                                                              | Contras                                                                                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Prisma + Postgres**            | Schema tipado e legível; migrations versionadas; regras de autorização em TypeScript, testáveis com Vitest; roda igual em Docker, CI e qualquer host (Neon, RDS…) | Escrevemos a camada de autorização nós mesmos                                                                                             |
| Supabase (Postgres + Auth + RLS) | Menos código de auth; RLS no banco                                                                                                                                | Regras de negócio divididas entre TS e políticas SQL; ambiente local exige Supabase CLI (vários contêineres); mais "mágica" para explicar |

**Por quê:** o pedido valoriza explicar o código. Uma camada `requireMembership()` em
TypeScript, coberta por testes de integração, é mais fácil de demonstrar que políticas RLS.

### D2. Autenticação — **Better Auth 1.7.26** (decidido em 2026-12-03)

Por que não Auth.js: ao conferir versões, o Auth.js v5 continuava **beta**
(`next-auth@5.0.0-beta.32`, jul/2026; a estável é a 4.x, com API antiga). Para
"qualidade de produção", preferimos uma biblioteca estável.

- E-mail/senha **nativo**; o hash da senha fica em `Account.password`
  (`providerId = "credential"`), não em `User`.
- Login social: **GitHub e Google**. Cada provider só aparece na tela se suas
  variáveis de ambiente existirem — o app roda localmente e no CI só com e-mail/senha.
  Validação em `src/server/env-schema.ts` (par id+secret incompleto é erro).
- **Sessões no banco** (tabela `sessions`): podem ser revogadas no servidor
  (ex.: "sair de todos os dispositivos"), o que JWT puro não permite.
- Tabelas no formato do Better Auth: `users`, `sessions`, `accounts`, `verifications`.
- Vínculo automático de contas com o mesmo e-mail e telemetria do Better Auth:
  configurados e verificados na Fase 3 (padrão seguro).

### D3. Mutações — **Server Actions + Zod**, leituras em Server Components

- Um schema Zod por formulário, usado no cliente (feedback imediato) e
  **revalidado no servidor** (fonte da verdade).
- Sem API REST pública no MVP: menos superfície; a única rota HTTP é a do Auth.js.

### D4. Camadas do código

```
src/
  domain/        # TS puro: money, allocate, balances, simplifyDebts (sem Prisma/Next)
  server/
    auth.ts      # config Auth.js, requireUser()
    dal/         # Data Access Layer: toda query passa por requireMembership()
    services/    # casos de uso: createExpense, recordPayment… (transação + activity)
  app/           # rotas App Router (pages, layouts, loading.tsx, error.tsx)
  components/    # UI (shadcn/ui sobre Radix: primitivas acessíveis)
prisma/          # schema, migrations, seed
tests/
  unit/          # Vitest — domain
  integration/   # Vitest + Postgres de teste — services e autorização
  e2e/           # Playwright
```

**Regra de ouro:** `domain/` não importa nada de infraestrutura. Isso é o que permite
testar o algoritmo e o arredondamento sem banco.

### D5. Avatar — **foto do GitHub/Google** (decidido; sem upload no MVP)

Upload exigiria um storage externo (S3, UploadThing, Supabase Storage). O avatar é a
foto que vem do GitHub/Google no login social. Quem usa só e-mail/senha (ou não tem
foto) vê um avatar com iniciais e cor derivada do id. O perfil edita o nome.

### D6. UI

- Tailwind 4 com tokens próprios (direção visual "a notinha do bar": papel frio, azul
  de caneta, valores em fonte mono, rodapé serrilhado de comanda nos cartões de saldo).
- Componentes escritos à mão em `src/components/ui/` (Button, Field, Avatar,
  ConfirmDialog…), sem shadcn/Radix: o CLI do shadcn instalaria dependências fora da
  quarentena (ver `docs/dependencias.md`). Confirmações usam o `<dialog>` nativo.
- Fontes Bricolage Grotesque / Figtree / IBM Plex Mono via `next/font` (servidas pelo app).
- Gráficos **feitos à mão em HTML/CSS, sem biblioteca** (Fase 5). O Recharts foi avaliado e
  descartado: 19 pacotes a mais no navegador (Redux Toolkit, Immer, react-redux, partes do D3)
  para dois gráficos de uma série cada. Seguem o guia de visualização de dados: cor única
  validada (contraste ≥ 3:1), sem legenda (uma série), barras ≤ 24px com ponta arredondada,
  rótulo de valor seletivo, tooltip no hover **e** no foco de teclado (só CSS) e uma
  **tabela com os mesmos números**.
- Interface em pt-BR; identificadores no código em inglês. Formatação com
  `Intl.NumberFormat('pt-BR', { style: 'currency', currency })`.

### D7. Ferramentas

- **npm** (já instalado; pnpm não está e exigiria instalação).
- Node 24 (instalado). Versões exatas de Next.js, Prisma, Auth.js e Tailwind serão
  conferidas na Fase 2 antes de instalar e listadas para aprovação.
- Postgres 17 via `docker compose`, porta publicada só em `127.0.0.1`, imagem ARM64.

## 3. Regras de dinheiro (o coração do domínio)

1. **Tudo em centavos `Int`.** Entrada do usuário ("12,34") é convertida por parsing de
   string → `1234`, nunca `parseFloat(x) * 100` (que dá `1233.9999…`).
2. **Percentuais em pontos-base inteiros**: 33,33% = `3333`; a soma deve ser `10000`.
3. **Uma única função de rateio**: `allocate(totalCents, weights[]) → cents[]`
   pelo _método do maior resto_ (Hamilton):
   - cada parte recebe `floor(total × peso / somaPesos)`;
   - os centavos que sobram (sempre `< n`) vão, um a um, para quem teve o
     maior resto fracionário; empate desempata pela ordem estável dos participantes
     (por `userId`).
   - Divisão igual = todos com peso 1. Divisão percentual = pesos em pontos-base.
   - Garantias testadas: soma exata, ninguém difere em mais de 1 centavo do ideal,
     mesma entrada → mesma saída.
4. **Divisão exata**: o usuário informa os centavos de cada um; o servidor valida
   `soma == total` e rejeita com mensagem clara ("faltam R$ 0,30").
5. Invariante gravado no banco: para toda despesa, `Σ ExpenseShare.shareCents = amountCents`.
6. Valor máximo por despesa: R$ 1.000.000,00 (cabe folgado em `Int`).

> Ponto de entrevista: com desempate por `userId`, o mesmo membro tende a receber
> o centavo extra em várias despesas. Alternativa futura: desempate rotativo
> semeado pelo id da despesa. Mantive o simples e documentado.

## 4. Saldos e simplificação de dívidas

**Saldo** de um membro no grupo (calculado na leitura, nunca armazenado):

```
saldo = Σ despesas que pagou − Σ suas partes + Σ pagamentos que enviou − Σ pagamentos que recebeu
```

Positivo = tem a receber; negativo = deve. A soma de todos os saldos é sempre 0
(invariante testado). Não guardar saldo evita dados "derivados" que divergem.

**Simplificar dívidas** (`simplifyDebts(balances) → transfers[]`):

- Minimizar o número de transferências é **NP-difícil** no caso geral. O mínimo é
  `n − k`, onde `n` = pessoas com saldo ≠ 0 e `k` = o maior número de subgrupos
  disjuntos cujo saldo soma zero.
- **Implementado (Fase 4)** em `src/domain/simplify-debts.ts`, de forma **híbrida**:
  - `n ≤ 12`: algoritmo **exato** por programação dinâmica sobre subconjuntos
    (bitmask + memo), encontra a partição máxima em subgrupos de soma zero e
    liquida cada subgrupo com o guloso (tamanho−1 transferências por subgrupo).
    O limite é 12 (e não 15, como na proposta) porque a reconstrução custa `O(3ⁿ)`:
    3¹² ≈ 530 mil passos; 3¹⁵ ≈ 14 milhões. Medido: pior caso com 12 pessoas ±1 em 0,6 ms.
  - `n > 12`: **guloso** (maior devedor paga ao maior credor), garante `≤ n−1`.
  - Saída determinística (desempates por `userId`) para testes estáveis.
- Testes de exemplo: grupo vazio; todos zerados; 1 devedor/1 credor; um credor e vários
  devedores; o caso em que o guloso faz 4 e o ótimo faz 3 (saldos `[+6, +4, −3, −3, −4]`:
  o ótimo vê os subgrupos `{+4, −4}` e `{+6, −3, −3}`; o guloso casa `+6` com `−4` e
  perde isso); soma ≠ 0 → erro; 13 pessoas (troca de estratégia).
- Testes de propriedade (`fast-check`): as transferências zeram todos; são positivas e
  vão de quem deve para quem recebe; ≤ n−1 e ≤ guloso; embaralhar a entrada não muda a
  saída; e, até 7 pessoas, o resultado é igual ao **ótimo por força bruta** (oráculo
  independente escrito no próprio teste, 500 casos aleatórios).

**Regras adicionais fixadas na Fase 4:**

- Despesa que envolve quem já saiu do grupo **não pode ser editada nem excluída**
  (sair exige saldo zero; mexer nela criaria dívida para quem não vê mais o grupo).
- **Trava do grupo** (`SELECT … FOR UPDATE` na linha do grupo) no início de toda
  operação que mexe em saldos e ao sair do grupo. Um teste de concorrência (sair ×
  criar despesa ao mesmo tempo) falhou 3 de 3 vezes sem a trava e passa com ela.
- Saldos vêm de **uma consulta agregada** (`UNION ALL` de movimentos + `GROUP BY`);
  a home busca o saldo de todos os grupos numa única consulta.

## 5. Modelo de dados

```mermaid
erDiagram
  User ||--o{ Account : "contas OAuth"
  User ||--o{ GroupMember : participa
  Group ||--o{ GroupMember : tem
  Group ||--o{ Invite : gera
  Group ||--o{ Expense : contem
  Group ||--o{ Payment : contem
  Group ||--o{ Activity : registra
  Expense ||--|{ ExpenseShare : "dividida em"
  User ||--o{ ExpenseShare : deve
  User ||--o{ Expense : pagou
  User ||--o{ Payment : "envia/recebe"

  User {
    string id PK
    string name
    string email UK
    string passwordHash "null se só OAuth"
    string image "null"
    datetime createdAt
  }
  Group {
    string id PK
    string name
    string currency "BRL"
    datetime archivedAt "null"
    datetime createdAt
  }
  GroupMember {
    string id PK
    string groupId FK
    string userId FK
    enum role "OWNER | MEMBER"
    datetime joinedAt
    datetime leftAt "null = ativo"
  }
  Invite {
    string id PK
    string groupId FK
    string tokenHash UK "sha256 do token"
    string createdById FK
    datetime expiresAt
    datetime revokedAt "null"
    int useCount
  }
  Expense {
    string id PK
    string groupId FK
    string description
    int amountCents
    string paidById FK
    date date
    enum category
    enum splitMethod "EQUAL | EXACT | PERCENT"
    string createdById FK
    datetime deletedAt "null"
  }
  ExpenseShare {
    string id PK
    string expenseId FK
    string userId FK
    int shareCents
    int percentBp "só em PERCENT"
  }
  Payment {
    string id PK
    string groupId FK
    string fromUserId FK
    string toUserId FK
    int amountCents
    date date
    string note
    datetime deletedAt "null"
  }
  Activity {
    string id PK
    string groupId FK
    string actorId FK
    enum type
    string entityId
    json payload "snapshot para exibir"
    datetime createdAt
  }
```

Tabelas padrão do Auth.js (`Account`, `VerificationToken`) entram pelo adapter.

**Detalhes que importam:**

- `GroupMember` único por `(groupId, userId)`. **Sair do grupo** = preencher `leftAt`
  (não apagar), porque despesas antigas continuam apontando para a pessoa.
  Só é permitido sair com **saldo zero** ("quite suas dívidas antes de sair").
  Se o último OWNER sai, o membro mais antigo vira OWNER; se ninguém sobra, o grupo é arquivado.
- **Convite**: token de 32 bytes aleatórios (base64url) mostrado uma vez no link;
  no banco fica só o **hash SHA-256** (se o banco vazar, os links não servem).
  Validade padrão 7 dias, uso múltiplo até expirar ou ser revogado.
  Fluxo: abrir link → se não logado, login e volta → confirmar entrada → membro.
  Já é membro? Só redireciona. Token inválido/expirado/revogado → página explicando.
- **Despesas e pagamentos** usam _soft delete_ (`deletedAt`) para o histórico fazer sentido.
- `date` é só data (`@db.Date`), sem fuso — "mês" do dashboard sai dela.
- **Categoria** é `enum` fixo: Alimentação, Mercado, Transporte, Moradia, Contas,
  Lazer, Viagem, Compras, Saúde, Outros.
- Índices: `Expense(groupId, date)`, `Payment(groupId, date)`, `Activity(groupId, createdAt desc)`,
  `GroupMember(userId)`.

## 6. Autorização e segurança

- `requireUser()` em toda Server Action/página protegida.
- `requireMembership(groupId)` antes de **qualquer** leitura/escrita de grupo; queries
  sempre filtradas por `groupId`. Não membro recebe **404** (não revela que o grupo existe).
- Middleware/proxy só faz redirecionamento otimista para `/login`; **nunca** é a checagem
  real (ponto de entrevista: bypass de middleware já virou CVE no Next.js).
- Toda mutação roda em `prisma.$transaction` junto com o registro em `Activity`.
- IDs de usuário em formulários (pagador, participantes) são revalidados: precisam
  ser membros ativos do grupo.
- Server Actions já checam `Origin` (proteção CSRF do Next). Senha mínima de 8 caracteres.
- `.env` fora do Git; `.env.example` só com placeholders; `AUTH_SECRET` gerado localmente por você.

## 7. Telas (rotas)

| Rota                                          | Conteúdo                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------ |
| `/entrar`, `/criar-conta`                     | e-mail/senha + botões sociais (aceitam `?next=` validado)                |
| `/` (logado)                                  | meus grupos com meu saldo em cada um; estado vazio com CTA "Criar grupo" |
| `/grupos/novo`                                | criar grupo                                                              |
| `/grupos/[id]`                                | abas: Despesas · Saldos · Histórico · Dashboard                          |
| `/grupos/[id]/despesas/nova` e `/[despesaId]` | formulário com divisão igual/exata/% e soma ao vivo                      |
| `/grupos/[id]/pagamentos/novo`                | pré-preenchido pela sugestão simplificada; editar = parcial              |
| `/grupos/[id]/configuracoes`                  | editar nome, convites (gerar/revogar), sair                              |
| `/convite/[token]`                            | aceitar convite                                                          |
| `/perfil`                                     | nome e avatar                                                            |

Cada rota tem `loading.tsx` (skeleton), `error.tsx` e estado vazio próprio.
Histórico paginado por cursor (20 itens). Dashboard: últimos 12 meses, por categoria
e por mês, com alternância **total do grupo / minha parte**; pagamentos não contam como gasto.

**Login por HTTP, não por Server Action (achado da Fase 3):** chamadas diretas a
`auth.api.*` no servidor **não passam pelo rate limit** do Better Auth (provado em teste:
7 tentativas, nenhuma bloqueada). Por isso entrar/criar conta usam o `authClient`, que
chama `/api/auth/*` — ali o limite (5 tentativas/min por IP, guardado no banco) e a
checagem de origem valem. O nome é normalizado no servidor por `databaseHooks`.

**Permissões dentro do grupo (minha proposta):** qualquer membro cria/edita/exclui
despesas e pagamentos e gera convites (como no Splitwise — tudo fica no histórico).
Só OWNER edita o nome, revoga convites e arquiva o grupo.

## 8. Decisões tomadas na revisão (2026-12-03)

1. **Avatar**: foto do GitHub/Google; iniciais como alternativa.
2. **Login social**: GitHub e Google.
3. **README bilíngue em arquivos separados**: `README.md` em português (padrão no GitHub)
   com link no topo para `README.en.md` em inglês, e vice-versa. Arquivos separados
   ficam mais legíveis que um README longo com as duas línguas misturadas.

## 9. Plano de fases

Cada fase termina com: checks rodados (lint, tipos, testes), validação no navegador
quando houver UI, e uma parada para sua revisão. Nenhum commit/push/deploy sem você pedir.

| Fase                                     | Entrega                                                                                                                                                                                                                                     | Validação                                                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Proposta**                          | Este documento                                                                                                                                                                                                                              | Sua revisão                                                                                                                              |
| **2. Setup**                             | Lista de dependências e versões para aprovação → scaffold Next+TS+Tailwind, ESLint/Prettier, Prisma + schema inicial, `docker-compose.yml`, `.env.example`, Vitest e Playwright configurados, scripts npm. Pedido separado para `git init`. | `npm run lint`, `typecheck`, `test` passando vazio; app sobe; migration aplica                                                           |
| **3. Auth + grupos + convites**          | Cadastro/login (e-mail + social), perfil, CRUD de grupo, sair, convites com hash e expiração, DAL de autorização                                                                                                                            | Testes de integração de autorização (não membro → 404), convite expirado/revogado; navegador: fluxo de cadastro → criar grupo → convidar |
| **4. Despesas + saldos + simplificação** | `domain/` com `allocate`, `balances`, `simplifyDebts` (TDD), formulário de despesa com 3 divisões, aba Saldos                                                                                                                               | Bateria de testes unitários de borda; navegador: teclado, mensagens de erro, soma ao vivo                                                |
| **5. Pagamentos, histórico, dashboard**  | Registrar pagamento total/parcial, histórico paginado, gráficos + tabela acessível, seed de demonstração                                                                                                                                    | Integração (pagamento zera saldo); navegador mobile/desktop; contraste                                                                   |
| **6. E2E, CI, README**                   | Playwright dos fluxos principais, workflow do GitHub Actions (Postgres como service), README com prints, decisões e diagrama                                                                                                                | CI verde localmente simulado; você decide quando fazer push                                                                              |

## 10. O que fica a critério da implementação

Nomes exatos de arquivos e componentes, paleta visual (definida na Fase 3 com um único
guia de design), mensagens de erro específicas, formato do seed (ex.: 3 grupos fictícios
com ~6 meses de despesas e usuários `@exemplo.com`).
