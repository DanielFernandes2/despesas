# Racha

[Português](README.md) · **English**

A web app for splitting group expenses, inspired by Splitwise. Each person records what they
paid; the app works out how much everyone owes or is owed and suggests **the smallest
possible number of transfers** to settle up. ("Racha" comes from the Brazilian expression
_rachar a conta_, "split the bill"; the interface is in Brazilian Portuguese.)

Full-stack portfolio project: Next.js 16, TypeScript, PostgreSQL, Prisma, Better Auth,
Vitest and Playwright, with CI on GitHub Actions.

**Live demo:** [racha-wine.vercel.app](https://racha-wine.vercel.app). Sign in as
`ana@exemplo.com` with the password `demo-racha-2026` (fictional data, see [Demo data](#demo-data)).

![Groups with each balance](docs/screenshots/01-grupos.png)

| Balances and suggested settlement           | Spending summary                           |
| ------------------------------------------- | ------------------------------------------ |
| ![Balances](docs/screenshots/04-saldos.png) | ![Summary](docs/screenshots/05-resumo.png) |

| Expense with live sum check                          | Activity history                              | Mobile                                            |
| ---------------------------------------------------- | --------------------------------------------- | ------------------------------------------------- |
| ![New expense](docs/screenshots/03-nova-despesa.png) | ![History](docs/screenshots/06-historico.png) | ![Mobile](docs/screenshots/08-celular-saldos.png) |

## Features

- **Accounts:** email and password sign-up, or GitHub/Google sign-in; profile with name and photo.
- **Groups:** create, rename, leave (only with a zero balance) and invite through a
  **single-use-token link that expires in 7 days** (revocable).
- **Expenses:** description, amount, payer, date, category and a split that is **equal, by
  exact amounts or by percentage** — the sum is checked live ("R$ 0.30 missing") and again
  on the server.
- **Balances:** who owes and who is owed, plus the settlement with the fewest transfers.
- **Payments:** full or partial, starting from the suggestion; they can be undone.
- **History:** everything that happened in the group, in plain language.
- **Summary:** last 12 months of spending by category and by month, for the group or only
  your share.

## Stack

| Layer              | Choice                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Front and back end | Next.js 16 (App Router, Server Components, Server Actions), React 19, strict TypeScript                                                          |
| Styling            | Tailwind CSS 4 with custom tokens; hand-written accessible components                                                                            |
| Database           | PostgreSQL 17 + Prisma 7 (`pg` driver adapter)                                                                                                   |
| Auth               | Better Auth 1.7 (database sessions, database-backed rate limiting)                                                                               |
| Tests              | Vitest (unit, property-based with fast-check, integration against a real Postgres) and Playwright (E2E, axe-core accessibility, mobile viewport) |
| CI                 | GitHub Actions (actions pinned by SHA) + Dependabot                                                                                              |

## Technical decisions

Each one is explained (in Portuguese) in [docs/arquitetura.md](docs/arquitetura.md).

1. **Money is always integer cents.** Typed amounts ("1.234,56", "12.50") are parsed as
   text, never with `parseFloat`. Splitting uses the **largest remainder method**: shares
   always add up to the total and nobody is more than one cent away from their exact share —
   properties checked with generated tests (`fast-check`).
2. **Exact debt simplification.** Minimising transfers is NP-hard; up to 12 people with a
   balance the app uses dynamic programming over subsets (optimal), and a greedy algorithm
   above that (≤ n−1 transfers). A test compares the result against an independent
   **brute-force oracle** on 500 random cases.
3. **Server-side authorization.** Every group read and write goes through
   `requireMembership`; non-members get a **404** (they never learn the group exists).
   `proxy.ts` only does an optimistic redirect.
4. **Group lock** (`SELECT … FOR UPDATE`) on every operation that changes balances. A
   concurrency test ("leave the group" vs "add an expense that includes that person" at the
   same time) failed 3 out of 3 runs without the lock.
5. **Sign-in through the HTTP endpoint, not a Server Action.** A test showed that direct
   `auth.api` calls skip Better Auth's rate limiter, so the form posts to `/api/auth/*`.
6. **Content-Security-Policy with a per-request nonce:** an injected script does not run.
7. **Integrity in the database:** `CHECK` constraints on top of application validation.
8. **Charts without a library:** two single-series charts in accessible HTML/CSS with a data
   table — instead of shipping 19 Recharts packages to the browser.
9. **Dependency policy:** exact versions, a **14-day quarantine** for new releases, install
   scripts blocked, exceptions only for security fixes (after reading the diff). Details in
   [docs/dependencias.md](docs/dependencias.md).

Data model (Mermaid diagram): [docs/modelo-de-dados.md](docs/modelo-de-dados.md).

## Running locally

Requirements: **Node.js 24** (`.nvmrc`) and **Docker**.

```bash
cp .env.example .env          # then generate BETTER_AUTH_SECRET: openssl rand -base64 32
npm ci                        # installs exactly the audited lockfile (install scripts blocked)
npm run prisma:engines        # downloads Prisma's migration engine (the only script allowed)
npm run db:up                 # Postgres on 127.0.0.1:5433 (despesas_dev and despesas_test)
npm run db:migrate            # applies migrations to the development database
npm run db:seed               # optional: demo data (see below)
npm run dev                   # http://localhost:3000
```

GitHub/Google sign-in is optional: fill in `GITHUB_CLIENT_ID/SECRET` and/or
`GOOGLE_CLIENT_ID/SECRET` in `.env` (instructions and callback URLs in `.env.example`).
Without them the buttons are hidden and the app works with email and password only.

### Demo data

`npm run db:seed` creates 5 fictional people, 3 groups (shared flat, trip, weekly football)
and about 6 months of expenses and payments.

| Email                                                                                               | Demo password     |
| --------------------------------------------------------------------------------------------------- | ----------------- |
| `ana@exemplo.com`, `bruno@exemplo.com`, `carla@exemplo.com`, `davi@exemplo.com`, `elis@exemplo.com` | `demo-racha-2026` |

This is fictional data, not a secret (the password can be changed with `SEED_PASSWORD`).
The seed only runs on a database whose name ends in `_dev` and refuses to delete existing
data without `npm run db:seed -- --reset`.

## Tests

| Command                                                       | What it runs                                                                                                     |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `npm test`                                                    | Unit: money, splitting, simplification (with properties and the oracle), validation, CSP                         |
| `npm run test:integration`                                    | Services against the `despesas_test` Postgres: authorization, concurrency, balances, invites, seed               |
| `npm run test:e2e`                                            | Playwright against the production build: full flows, accessibility (axe-core, WCAG 2.1 AA) and a mobile viewport |
| `npm run lint` / `npm run typecheck` / `npm run format:check` | ESLint (with accessibility rules), strict TypeScript, Prettier                                                   |
| `npm run audit`                                               | `npm audit` + npm registry signature verification                                                                |
| `npm run screenshots`                                         | Regenerates the screenshots in this README from the seed                                                         |

Before the first E2E run: `PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium`
(the browser stays inside the project). CI runs all of this on every push and pull request
([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Security

- Hashed passwords (Better Auth); revocable database sessions; at most 5 sign-in/sign-up
  attempts per minute per IP, stored in the database.
- Invites: a 32-byte token shown only once; only its SHA-256 hash is stored.
- Post-login redirect validated against open redirects.
- Headers: nonce-based CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`,
  `Permissions-Policy`.
- Automatic account linking disabled for unverified emails (prevents pre-registration
  account takeover).

**Deployment note:** rate limiting reads the client IP from `X-Forwarded-For`. In
production the reverse proxy must **overwrite** that header with the real IP; if it forwards
whatever the client sent, the limit can be bypassed. Vercel, which hosts the demo, does
overwrite it. Step-by-step deployment (Vercel + Neon, migrations at build time, demo seed) in
[docs/deploy.md](docs/deploy.md) (Portuguese).

## Limitations and next steps

- One currency per group; no exchange rates.
- No password reset or email verification (both need an email-sending service).
- No receipt or avatar upload (the photo comes from GitHub/Google).
- The monthly chart has 12 Tab stops (the data table covers access); arrow-key navigation
  would be nicer.
- "Older expenses" replaces the page instead of appending to the list.

## Project structure

```
src/
  domain/      pure rules: money, splitting, simplification, history text
  server/      data access and authorization: services, session, auth (server-only)
  features/    screens by topic: forms, actions, components
  app/         Next.js routes (App Router)
  components/  shared UI components
prisma/        schema, migrations and seed
tests/         unit/, integration/, e2e/, screenshots/
docs/          architecture, data model, dependencies, per-phase plans (Portuguese)
```

## License

[MIT](LICENSE)
