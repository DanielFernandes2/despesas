# Racha

App web de divisão de despesas em grupo, inspirado no Splitwise (projeto de portfólio).

> 🚧 Em construção — fase 2 de 6 (setup). README completo, bilíngue e com prints na fase 6.

- Arquitetura, modelo de dados e plano de fases: [docs/arquitetura.md](docs/arquitetura.md)
- Política de dependências e auditoria de segurança: [docs/dependencias.md](docs/dependencias.md)

## Requisitos

- Node.js 24 (`.nvmrc`)
- Docker (para o PostgreSQL local)

## Como rodar localmente

```bash
cp .env.example .env          # depois gere BETTER_AUTH_SECRET: openssl rand -base64 32
npm ci                        # instala exatamente o lock auditado (scripts de instalação bloqueados)
npm run prisma:engines        # baixa o binário de migração do Prisma (único script liberado)
npm run db:up                 # sobe o Postgres em 127.0.0.1:5433 (bancos despesas_dev e despesas_test)
npm run db:migrate            # aplica as migrations no banco de desenvolvimento
npm run dev                   # http://localhost:3000
```

## Checks e testes

| Comando                    | O que faz                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `npm run lint`             | ESLint (inclui regras de acessibilidade)                                                                     |
| `npm run typecheck`        | TypeScript estrito                                                                                           |
| `npm run format:check`     | Prettier                                                                                                     |
| `npm test`                 | testes unitários (Vitest)                                                                                    |
| `npm run test:integration` | testes contra o banco `despesas_test` (Docker precisa estar rodando)                                         |
| `npm run test:e2e`         | Playwright contra o build de produção (1ª vez: `PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium`) |
| `npm run audit`            | `npm audit` + verificação de assinaturas do registro                                                         |
