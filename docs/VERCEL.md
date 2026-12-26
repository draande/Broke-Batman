# Deploy Free on Vercel + Neon (\$0/month)

Host Broke Batman for **\$0/month** with no credit card required using **Neon** (persistent free PostgreSQL) and **Vercel** (free Hobby Next.js hosting).

## 1. Create a free PostgreSQL database on Neon

1. Sign up at [neon.tech](https://neon.tech) (no credit card required).
2. Create a new project (e.g. `broke-batman`, Postgres 17).
3. Copy the **Connection string** — choose the **Direct connection** (unpooled) string so `prisma migrate deploy` runs cleanly during Vercel builds.

## 2. Deploy on Vercel

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. Click **Add New → Project** → import `draande/Broke-Batman`.
3. Vercel automatically detects [vercel.json](../vercel.json), which runs `prisma generate && prisma migrate deploy && next build --webpack`.
4. Before clicking **Deploy**, add these **Environment Variables**:

| Variable           | Value                                                                              |
| ------------------ | ---------------------------------------------------------------------------------- |
| `DATABASE_URL`     | Your Neon **Direct** connection string (`postgresql://...`)                        |
| `SESSION_SECRET`   | 64-char random hex (generate below)                                                |
| `APP_URL`          | `https://<your-project>.vercel.app` (exact final URL)                              |
| `INLINE_MAIL_SYNC` | `true` (runs demo/manual inbox sync inline without a worker)                       |
| `DEMO_ENABLED`     | `true` for a public portfolio demo (`/demo`), `false` for private-only deployments |

Generate `SESSION_SECRET` locally:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

5. Click **Deploy**. After the first deploy finishes, if your assigned Vercel domain differs from the `APP_URL` you entered, update `APP_URL` to match **exactly** (no trailing slash) and redeploy so `Origin` CSRF checks pass.

## 3. Optional Gmail / AI keys

Leave these blank for the free core app and fictional demo inbox. Add them later only if you want live access:

| Variable                                                       | Notes                                                                      |
| -------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                     | Google OAuth web client (`https://<your-domain>/api/gmail/oauth/callback`) |
| `GMAIL_TOKEN_KEY`                                              | Independent 32-byte hex key                                                |
| `EXTRACTION_PROVIDER`                                          | `openai`, `anthropic`, or `gemini`                                         |
| `EXTRACTION_API_URL`, `EXTRACTION_API_KEY`, `EXTRACTION_MODEL` | Trusted HTTPS endpoint                                                     |

## 4. Verify

1. Open `https://<your-domain>/api/health` → confirm `{"status":"ok"}`.
2. Open `https://<your-domain>`, create an account, or launch the isolated sandbox at `https://<your-domain>/demo` (when `DEMO_ENABLED=true`).
3. Demo workspaces automatically open with 24 fictional cases, skills, and 5 Bat-Inbox emails routed through the ingestion pipeline. For registered accounts with `INLINE_MAIL_SYNC=true`, clicking **Preferences → Batcomputer Integrations → Try fictional inbox demo** populates Bat-Inbox immediately with no separate worker service.
