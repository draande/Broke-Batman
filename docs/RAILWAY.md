# Deploy on Railway

Broke Batman runs on Railway as **3 services** inside one project: **PostgreSQL**, **web** (`Dockerfile`), and **worker** (`Dockerfile.worker`).

## 1. Create the project

1. Go to [railway.com](https://railway.com) → **New Project** → **Deploy from GitHub repo** → select `draande/Broke-Batman`.
2. Click **+ New** → **Database** → **Add PostgreSQL**.
3. Click **+ New** → **GitHub Repo** → select `draande/Broke-Batman` a second time (this will be the **worker** service).

You should now have 3 services on the canvas: `Postgres`, `web`, and `worker`.

## 2. Configure the `web` service

- Railway reads [railway.json](../railway.json) automatically (`Dockerfile`, healthcheck `/api/health`).
- In **Settings → Networking**, click **Generate Domain** to get your `*.up.railway.app` HTTPS URL.
- In **Variables**, add:

| Variable         | Value                                                      |
| ---------------- | ---------------------------------------------------------- |
| `DATABASE_URL`   | `${{Postgres.DATABASE_URL}}`                               |
| `SESSION_SECRET` | 64-char random hex (generate locally below)                |
| `APP_URL`        | `https://${{RAILWAY_PUBLIC_DOMAIN}}`                       |
| `DEMO_ENABLED`   | `false` (set `true` only if you want public demo sign-ups) |

Generate secrets locally (run twice for two independent values if using Gmail):

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Optional variables (only if enabling real Gmail or AI extraction):

| Variable                                                       | Notes                              |
| -------------------------------------------------------------- | ---------------------------------- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                     | Google OAuth web client            |
| `GMAIL_TOKEN_KEY`                                              | Independent 32-byte hex key        |
| `EXTRACTION_PROVIDER`                                          | `openai`, `anthropic`, or `gemini` |
| `EXTRACTION_API_URL`, `EXTRACTION_API_KEY`, `EXTRACTION_MODEL` | Trusted HTTPS endpoint             |

## 3. Configure the `worker` service

- In **Settings → Config-as-Code**, set **Config File** to `/railway.worker.json` (this points the build to `Dockerfile.worker` and disables the HTTP healthcheck used by `web`).
- In **Variables**, add:

| Variable                                                      | Value                                    |
| ------------------------------------------------------------- | ---------------------------------------- |
| `DATABASE_URL`                                                | `${{Postgres.DATABASE_URL}}`             |
| `SESSION_SECRET`                                              | Same value as `web`                      |
| `APP_URL`                                                     | `https://${{web.RAILWAY_PUBLIC_DOMAIN}}` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_TOKEN_KEY` | Same as `web` (if using real Gmail)      |

`Dockerfile.worker` automatically runs `prisma migrate deploy` before starting `scripts/mail-worker.ts`, which handles both email sync (real Gmail or fictional demo inbox) and hourly cleanup of expired sessions/rate limits.

## 4. Verify after deploy

1. Check `https://<your-domain>/api/health` returns `{"status":"ok"}`.
2. Open `https://<your-domain>`, register your account (or enable `DEMO_ENABLED=true` temporarily to test the fictional workspace).
3. If using real Gmail OAuth, register exactly `https://<your-domain>/api/gmail/oauth/callback` as an authorized redirect URI in Google Cloud Console.
4. Confirm the `worker` deploy logs show migrations applied cleanly with zero errors.
