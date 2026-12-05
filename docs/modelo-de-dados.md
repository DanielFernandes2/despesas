# Modelo de dados

Schema completo em [`prisma/schema.prisma`](../prisma/schema.prisma). Dinheiro é sempre
`Int` em **centavos**; percentuais em **pontos-base** (`10000` = 100%).

```mermaid
erDiagram
  User ||--o{ Session : "sessões"
  User ||--o{ Account : "e-mail/senha ou OAuth"
  User ||--o{ GroupMember : participa
  Group ||--o{ GroupMember : tem
  Group ||--o{ Invite : gera
  Group ||--o{ Expense : contém
  Group ||--o{ Payment : contém
  Group ||--o{ Activity : registra
  Expense ||--|{ ExpenseShare : "dividida em"
  User ||--o{ ExpenseShare : "tem parte"
  User ||--o{ Expense : pagou
  User ||--o{ Payment : "envia / recebe"
  User ||--o{ Activity : "fez"

  User {
    string id PK
    string name
    string email UK
    string image "foto do GitHub/Google"
  }
  Session {
    string id PK
    string token UK
    datetime expiresAt
    string userId FK
  }
  Account {
    string id PK
    string providerId "credential, github, google"
    string password "hash, só em credential"
    string userId FK
  }
  Group {
    uuid id PK
    string name
    char currency "BRL"
    datetime archivedAt
  }
  GroupMember {
    uuid id PK
    uuid groupId FK
    string userId FK
    enum role "OWNER | MEMBER"
    datetime leftAt "null = ativo"
  }
  Invite {
    uuid id PK
    uuid groupId FK
    char tokenHash UK "SHA-256 do token"
    datetime expiresAt
    datetime revokedAt
    int useCount
  }
  Expense {
    uuid id PK
    uuid groupId FK
    string description
    int amountCents "CHECK 1..100000000"
    string paidById FK
    date date
    enum category
    enum splitMethod "EQUAL | EXACT | PERCENT"
    datetime deletedAt
  }
  ExpenseShare {
    uuid id PK
    uuid expenseId FK
    string userId FK
    int shareCents "CHECK >= 0"
    int percentBp "CHECK 0..10000"
  }
  Payment {
    uuid id PK
    uuid groupId FK
    string fromUserId FK "CHECK from <> to"
    string toUserId FK
    int amountCents
    date date
    datetime deletedAt
  }
  Activity {
    uuid id PK
    uuid groupId FK
    string actorId FK
    enum type
    json payload
    datetime createdAt
  }
```

`Verification` (tokens do Better Auth) e `RateLimit` (contadores do limite de tentativas,
no banco para valer com várias instâncias) ficam fora do diagrama por não se relacionarem
com o domínio.

| Tabela                                           | Papel                                                                                                                |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `users`, `sessions`, `accounts`, `verifications` | Formato do Better Auth. A senha (hash) fica em `accounts`, não em `users`. Sessões no banco podem ser revogadas.     |
| `rate_limits`                                    | Tentativas de login/cadastro por IP (5 por minuto).                                                                  |
| `groups`                                         | Grupo e moeda. Nunca é apagado: é arquivado quando o último membro sai.                                              |
| `group_members`                                  | Participação. Sair = `leftAt` preenchido, porque despesas antigas apontam para a pessoa. `UNIQUE (groupId, userId)`. |
| `invites`                                        | Links de convite. Só o **hash** do token fica salvo; 7 dias de validade; até 10 ativos por grupo.                    |
| `expenses`                                       | Despesa. Exclusão lógica (`deletedAt`), para o histórico continuar fazendo sentido.                                  |
| `expense_shares`                                 | Parte de cada pessoa. Invariante: soma das partes = valor da despesa.                                                |
| `payments`                                       | Acertos entre pessoas (total ou parcial). Exclusão lógica.                                                           |
| `activities`                                     | Histórico append-only; o `payload` guarda o que mudou e o texto é montado na leitura.                                |

**Integridade no próprio banco:** além das chaves estrangeiras e `UNIQUE`, a primeira migração
tem restrições `CHECK` escritas à mão (valor entre R$ 0,01 e R$ 1.000.000,00, ninguém paga a si
mesmo, percentual entre 0 e 100%, partes não negativas, moeda ISO de 3 letras).

**Saldos não são guardados:** são calculados por uma consulta agregada (`UNION ALL` de
"pagou", "parte", "enviou", "recebeu" + `GROUP BY`) a cada leitura, então nunca ficam
desatualizados.
