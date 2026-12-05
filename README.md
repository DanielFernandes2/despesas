# Racha

**Português** · [English](README.en.md)

App web para dividir despesas em grupo, inspirado no Splitwise. Cada pessoa registra o que
pagou, o app calcula quanto cada uma deve ou tem a receber e sugere **o menor número
possível de transferências** para quitar tudo.

Projeto de portfólio full stack: Next.js 16, TypeScript, PostgreSQL, Prisma, Better Auth,
Vitest e Playwright, com CI no GitHub Actions.

**Demo:** [racha-wine.vercel.app](https://racha-wine.vercel.app). Entre com `ana@exemplo.com` e a
senha `demo-racha-2026` (dados fictícios, ver [Dados de demonstração](#dados-de-demonstração)).

![Grupos com o saldo de cada um](docs/screenshots/01-grupos.png)

| Saldos e quitação sugerida                | Resumo de gastos                          |
| ----------------------------------------- | ----------------------------------------- |
| ![Saldos](docs/screenshots/04-saldos.png) | ![Resumo](docs/screenshots/05-resumo.png) |

| Despesa com soma ao vivo                              | Histórico                                       | Celular                                            |
| ----------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------- |
| ![Nova despesa](docs/screenshots/03-nova-despesa.png) | ![Histórico](docs/screenshots/06-historico.png) | ![Celular](docs/screenshots/08-celular-saldos.png) |

## Funcionalidades

- **Contas:** cadastro com e-mail e senha ou login com GitHub/Google; perfil com nome e foto.
- **Grupos:** criar, renomear, sair (com saldo zerado) e convidar por **link com token único
  e validade de 7 dias** (revogável).
- **Despesas:** descrição, valor, quem pagou, data, categoria e divisão **igual, por valores
  ou por percentual**, com a soma conferida ao vivo ("Faltam R$ 0,30") e de novo no servidor.
- **Saldos:** quanto cada pessoa deve ou tem a receber, e a quitação com o mínimo de
  transferências.
- **Pagamentos:** total ou parcial, a partir da sugestão; podem ser desfeitos.
- **Histórico:** tudo que aconteceu no grupo, em linguagem natural.
- **Resumo:** gastos dos últimos 12 meses por categoria e por mês, do grupo ou só a sua parte.

## Stack

| Camada       | Escolha                                                                                                                                        |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Front e back | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript estrito                                                       |
| Estilo       | Tailwind CSS 4 com tokens próprios; componentes acessíveis escritos à mão                                                                      |
| Banco        | PostgreSQL 17 + Prisma 7 (driver adapter `pg`)                                                                                                 |
| Autenticação | Better Auth 1.7 (sessões no banco, limite de tentativas no banco)                                                                              |
| Testes       | Vitest (unitários, propriedades com fast-check, integração com Postgres real) e Playwright (E2E, acessibilidade com axe-core, tela de celular) |
| CI           | GitHub Actions (ações fixadas por SHA) + Dependabot                                                                                            |

## Decisões técnicas

Cada uma está explicada em [docs/arquitetura.md](docs/arquitetura.md).

1. **Dinheiro sempre em centavos inteiros.** O valor digitado ("1.234,56", "12.50") é lido
   como texto, nunca com `parseFloat`. A divisão usa o **método do maior resto**: as partes
   somam exatamente o total e ninguém fica a mais de 1 centavo do valor ideal — propriedades
   verificadas com testes gerados (`fast-check`).
2. **Simplificação de dívidas exata.** Minimizar transferências é NP-difícil; até 12 pessoas
   com saldo o app usa programação dinâmica sobre subconjuntos (ótimo), acima disso um
   algoritmo guloso (≤ n−1). Um teste compara o resultado com um **oráculo de força bruta**
   escrito à parte em 500 casos aleatórios.
3. **Autorização no servidor.** Toda leitura e escrita de grupo passa por
   `requireMembership`; quem não participa recebe **404** (nem fica sabendo que o grupo
   existe). O `proxy.ts` só faz redirecionamento otimista.
4. **Trava do grupo** (`SELECT … FOR UPDATE`) em toda operação que mexe em saldos. Um teste de
   concorrência ("sair do grupo" × "criar despesa com a pessoa" ao mesmo tempo) falhou 3 de 3
   vezes sem a trava.
5. **Login pelo endpoint HTTP, não por Server Action.** Um teste mostrou que chamadas diretas a
   `auth.api` ignoram o limite de tentativas do Better Auth; o formulário usa `/api/auth/*`.
6. **Content-Security-Policy com nonce** por requisição: um script injetado não executa.
7. **Integridade no banco:** `CHECK` constraints além das validações da aplicação.
8. **Gráficos sem biblioteca:** dois gráficos de uma série em HTML/CSS acessível, com tabela
   dos mesmos números — em vez de 19 pacotes do Recharts no navegador.
9. **Política de dependências:** versões exatas, **quarentena de 14 dias** para versões novas,
   scripts de instalação bloqueados, exceções só para correções de segurança (com o diff
   lido). Detalhes em [docs/dependencias.md](docs/dependencias.md).

Modelo de dados (diagrama Mermaid): [docs/modelo-de-dados.md](docs/modelo-de-dados.md).

## Como rodar localmente

Requisitos: **Node.js 24** (`.nvmrc`) e **Docker**.

```bash
cp .env.example .env          # depois gere BETTER_AUTH_SECRET: openssl rand -base64 32
npm ci                        # instala exatamente o lock auditado (scripts de instalação bloqueados)
npm run prisma:engines        # baixa o binário de migração do Prisma (único script liberado)
npm run db:up                 # Postgres em 127.0.0.1:5433 (bancos despesas_dev e despesas_test)
npm run db:migrate            # aplica as migrations no banco de desenvolvimento
npm run db:seed               # opcional: dados de demonstração (ver abaixo)
npm run dev                   # http://localhost:3000
```

O login com GitHub/Google é opcional: preencha `GITHUB_CLIENT_ID/SECRET` e/ou
`GOOGLE_CLIENT_ID/SECRET` no `.env` (instruções e URLs de callback no `.env.example`). Sem
elas, os botões não aparecem e o app funciona só com e-mail e senha.

### Dados de demonstração

`npm run db:seed` cria 5 pessoas fictícias, 3 grupos (apartamento dividido, viagem, futebol
semanal) e cerca de 6 meses de despesas e pagamentos.

| E-mail                                                                                              | Senha de demonstração |
| --------------------------------------------------------------------------------------------------- | --------------------- |
| `ana@exemplo.com`, `bruno@exemplo.com`, `carla@exemplo.com`, `davi@exemplo.com`, `elis@exemplo.com` | `demo-racha-2026`     |

São dados fictícios, não segredos (a senha pode ser trocada com `SEED_PASSWORD`). O seed só
roda em banco cujo nome termina em `_dev` e recusa apagar dados existentes sem
`npm run db:seed -- --reset`.

## Testes

| Comando                                                       | O que roda                                                                                                        |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `npm test`                                                    | Unitários: dinheiro, divisão, simplificação (com propriedades e oráculo), validações, CSP                         |
| `npm run test:integration`                                    | Serviços contra o Postgres `despesas_test`: autorização, concorrência, saldos, convites, seed                     |
| `npm run test:e2e`                                            | Playwright contra o build de produção: fluxos completos, acessibilidade (axe-core, WCAG 2.1 AA) e tela de celular |
| `npm run lint` / `npm run typecheck` / `npm run format:check` | ESLint (com regras de acessibilidade), TypeScript estrito, Prettier                                               |
| `npm run audit`                                               | `npm audit` + verificação das assinaturas do registro npm                                                         |
| `npm run screenshots`                                         | Gera os prints deste README a partir do seed                                                                      |

Na primeira execução do E2E: `PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium`
(o navegador fica dentro do projeto). O CI roda tudo isso a cada push e pull request
([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Segurança

- Senhas com hash (Better Auth); sessões no banco, revogáveis; limite de 5 tentativas de
  login/cadastro por minuto por IP, guardado no banco.
- Convites: token de 32 bytes mostrado uma única vez; no banco só o hash SHA-256.
- Redirecionamento após login validado contra open redirect.
- Cabeçalhos: CSP com nonce, `X-Frame-Options`, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`.
- Vínculo automático de contas desligado para e-mails não verificados (evita sequestro de
  conta pré-cadastrada).

**Nota de deploy:** o limite de tentativas usa o IP do cabeçalho `X-Forwarded-For`. Em
produção, o proxy reverso precisa **sobrescrever** esse cabeçalho com o IP real; se ele
repassar o valor enviado pelo cliente, o limite pode ser contornado. A Vercel, usada na demo,
sobrescreve. Passo a passo do deploy (Vercel + Neon, migrations no build, seed da demo) em
[docs/deploy.md](docs/deploy.md).

## Limitações e próximos passos

- Uma moeda por grupo; sem conversão de câmbio.
- Sem recuperação de senha nem verificação de e-mail (exigem um serviço de envio de e-mail).
- Sem upload de recibos ou de avatar (a foto vem do GitHub/Google).
- O gráfico mensal tem 12 paradas de Tab (a tabela cobre o acesso); navegação por setas
  seria mais confortável.
- "Ver despesas mais antigas" troca de página em vez de acrescentar à lista.

## Estrutura

```
src/
  domain/      regras puras: dinheiro, divisão, simplificação, textos do histórico
  server/      acesso a dados e autorização: serviços, sessão, auth (server-only)
  features/    telas por assunto: formulários, actions, componentes
  app/         rotas do Next.js (App Router)
  components/  componentes de interface compartilhados
prisma/        schema, migrations e seed
tests/         unit/, integration/, e2e/, screenshots/
docs/          arquitetura, modelo de dados, dependências, planos de cada fase
```

## Licença

[MIT](LICENSE)
