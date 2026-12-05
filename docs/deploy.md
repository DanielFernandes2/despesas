# Deploy — Vercel + Neon

A demo pública roda na **Vercel** (região `gru1`, São Paulo) com Postgres no **Neon**
(região `aws-sa-east-1`, São Paulo), ambos no plano gratuito.

## Por que essa combinação

- **Vercel:** feita pelos autores do Next.js; deploy a cada push na `main`.
  O cabeçalho `X-Forwarded-For` é **sobrescrito** pela Vercel com o IP real do
  cliente ([documentação](https://vercel.com/docs/headers/request-headers)), então o
  limite de tentativas de login por IP não pode ser burlado com um cabeçalho falso.
- **Neon:** Postgres gerenciado que "dorme" sem uso e acorda sozinho na primeira
  conexão. O Supabase gratuito, por comparação, **pausa** o projeto após uma semana
  sem acesso e exige reativação manual, o que é ruim para uma demo de portfólio.
- **Mesma região** para app e banco: cada página faz várias consultas, e a latência
  entre eles se soma.

## Como funciona

| Peça                    | O que faz                                                                                                                                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vercel.json`           | Região `gru1`; deploy **só da `main`** (sem previews de branches, que usariam o banco de produção).                                                                                                               |
| `npm run vercel-build`  | `scripts/vercel-build.mjs`: em produção baixa o motor de migrations, roda `prisma migrate deploy` pela conexão direta e depois o build. Se a migration falhar, o deploy falha e a versão anterior continua no ar. |
| `DATABASE_URL`          | Conexão **com pooler** (criada pela integração do Neon), usada pelo app em runtime.                                                                                                                               |
| `DATABASE_URL_UNPOOLED` | Conexão **direta**, usada só pelas migrations (não funcionam bem através do PgBouncer).                                                                                                                           |
| `BETTER_AUTH_SECRET`    | Segredo próprio da produção, nunca o do `.env` local. Variável marcada como _Sensitive_.                                                                                                                          |
| `BETTER_AUTH_URL`       | A URL pública (`https://…vercel.app`). Com `https`, a CSP ganha `upgrade-insecure-requests`.                                                                                                                      |

## Passo a passo (primeira vez)

1. **Projeto:** em [vercel.com/new](https://vercel.com/new), importe o repositório
   (o Next.js é detectado sozinho; o build usa `vercel-build`).
2. **Banco:** no projeto, _Storage → Create Database → Neon_, região
   **São Paulo (aws-sa-east-1)**, conectado ao ambiente **Production**. A integração
   cria `DATABASE_URL` e `DATABASE_URL_UNPOOLED`.
3. **Variáveis** (_Settings → Environment Variables_, ambiente Production):
   - `BETTER_AUTH_SECRET`: gere com `openssl rand -base64 32` e marque _Sensitive_;
   - `BETTER_AUTH_URL`: a URL do projeto, ex.: `https://racha.vercel.app`;
   - `NEXT_TELEMETRY_DISABLED=1` e `CHECKPOINT_DISABLE=1` (opcionais).
4. **Redeploy** (_Deployments → … → Redeploy_). As migrations rodam no build.
5. **Dados de demonstração**, uma vez, do seu terminal, com a conexão direta do Neon
   (_Storage → neon → .env.local_ → `DATABASE_URL_UNPOOLED`). O `read -s` evita que a
   URL, que contém a senha do banco, fique no histórico do shell:

   ```bash
   read -rs "DB?Cole a DATABASE_URL_UNPOOLED: " && DATABASE_URL="$DB" SEED_ALLOW_DATABASE=neondb npm run db:seed; unset DB
   ```

   A trava do seed recusa qualquer banco que não termine em `_dev`, a menos que o
   nome **exato** venha em `SEED_ALLOW_DATABASE`.

6. **Login social (opcional):** crie OAuth Apps com callback
   `https://<sua-url>/api/auth/callback/github` (e `/google`) e adicione
   `GITHUB_CLIENT_ID/SECRET` e/ou `GOOGLE_CLIENT_ID/SECRET` como _Sensitive_.

## Manutenção

- **Restaurar a demo** (visitantes podem alterar os dados, pois a senha é pública):
  repita o passo 5 com `npm run db:seed -- --reset`.
- **Novas migrations** entram sozinhas no próximo deploy da `main`. Prefira mudanças
  aditivas: a migration roda antes de a versão nova entrar no ar, enquanto a anterior
  ainda atende.
