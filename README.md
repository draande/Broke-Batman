<img src="public/brand/mark.svg" width="64" alt="Broke Batman original geometric mark" />

# Broke Batman

> Gotham isn't paying the bills.

**Live app:** [broke-batman.vercel.app](https://broke-batman.vercel.app) · **Interactive demo:** [broke-batman.vercel.app/demo](https://broke-batman.vercel.app/demo) (no account or Gmail required) · **Walkthrough:** [Technical Walkthrough](docs/TECHNICAL_WALKTHROUGH.md) · **Build log:** [Development Process](docs/DEVELOPMENT.md)

The Batmobile needs gas. Wayne Manor has property taxes. Alfred would like to see a stable income.

**Broke Batman** is a full-stack job search command center that tracks applications, interviews, follow-ups, recruiter emails, and hiring analytics in one PostgreSQL-backed workspace. The presentation is a joke. The PostgreSQL transactions, OAuth integration, SSRF defenses, and hiring analytics are actual engineering.

I built it to work on harder problems than a standard CRUD tracker: messy external HTML, uncertain email matching, race conditions in background jobs and user approvals, honest metric denominators, and automation that knows when to stop and ask a human.

## Try the live demo

Open **[broke-batman.vercel.app/demo](https://broke-batman.vercel.app/demo)** and click **Launch live demo**.

- Creates a fresh, **isolated private workspace** per visitor with its own random identity and session cookie.
- Prepopulated with **24 fictional DC-inspired applications**, interviews, contacts, notes, skills profile, and **5 fictional Bat-Inbox emails** (8 pending suggestions ready for case linking and review).
- No account registration, no credit card, and no connection to your personal Gmail.

## Visual overview

Captured from the live Vercel deployment using fictional demo data.

![Interactive walkthrough of the deployed Broke Batman demo: /demo launch, Mission Control, Cases, Kanban, Bat-Inbox, Utility Belt, Skills, and Analytics](docs/screenshots/demo-walkthrough.gif)

**Mission Control**

![Mission Control dashboard with metrics, briefing, and upcoming missions](docs/screenshots/dashboard.png)

<details>
<summary>More views: Cases, Case Detail, Kanban, Job Extraction, Bat-Inbox, Utility Belt, Skills, and Analytics</summary>

![Searchable applications table](docs/screenshots/cases.png)
![Application detail view with history and actions](docs/screenshots/case-detail.png)
![Kanban pipeline board](docs/screenshots/kanban.png)
![Job posting extraction modal with parsed fictional role](docs/screenshots/job-extraction.png)
![Bat-Inbox with evidence and pending suggestions](docs/screenshots/bat-inbox.png)
![Bat-Inbox in Wayne Manor daylight theme](docs/screenshots/bat-inbox-daylight.png)
![Bat-Inbox mobile layout at 390px](docs/screenshots/bat-inbox-mobile.png)
![Utility Belt with four Gotham themes and operating modes](docs/screenshots/utility-belt.png)
![Skills profile and demand gap view](docs/screenshots/skills-profile.png)
![Hiring analytics and historical funnel](docs/screenshots/intelligence-expanded.png)

</details>

## Core features

- **Mission Control & Gotham Briefing:** Art Deco skyline strip, deterministic single-priority next-action briefing, and a clickable Bat-Signal notification queue.
- **Cases & Kanban:** URL-persisted search, filters, presets, inline status updates, formatted salary ranges, duplicate warnings, Case Dossier Drawer, 14-day continuous Applied follow-up rule, archive/restore, and bulk actions.
- **Job posting extraction:** Paste raw text or fetch a public posting URL (`schema.org/JobPosting` JSON-LD + text heuristics). Works locally with no AI key; supports optional OpenAI-compatible, Anthropic, and Gemini endpoints.
- **Bat-Inbox (Human-in-the-loop email review):** Gmail read-only OAuth or fictional inbox demo, deterministic classification, ATS-aware matching, visible confidence scores and reasons, `J`/`K`/`A`/`D` keyboard triage, `From -> To` approval previews, and timezone-safe interview confirmation with overlap warnings.
- **Ask Alfred:** Four local-first case actions (**Brief me**, **Find gaps**, **Tailor a bullet**, **Read the signal**) with explicit consent required before any optional external AI call. Never sends emails automatically.
- **Missions & Calendar:** Upcoming interviews, deadlines, and follow-ups with list/month views, `.ics` calendar export, and copyable follow-up/thank-you drafts.
- **Batcomputer Intelligence:** Historical funnel with consistent submitted-case denominators, total and positive response rates, median and mean response days, source conversion, weekly comparisons, company signals, and offer comparison.
- **Skills engine:** Single-source 88-term taxonomy with aliases across 7 categories, proficiency profile, demand vs. gap breakdown, and explained match scores (descriptive, not hiring predictions).
- **Utility Belt:** Four per-user themes (**Batcave**, **Wayne Manor**, **Gotham Noir**, **Beyond**) plus independent toggles for **Detective Vision**, **Stealth Mode** (display-only masking for screen sharing), **Alfred's Commentary**, and **Cinematic Effects**.

## Technology stack

| Layer             | Technologies                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| Frontend          | Next.js 16 (App Router), React 19, TypeScript, Recharts, Lucide, Radix Dialog                         |
| Backend           | Next.js route handlers, Zod validation, Cheerio, Undici, `ipaddr.js`, `csv-parse`/`csv-stringify`     |
| Data              | PostgreSQL 17, Prisma ORM (checked-in SQL migrations)                                                 |
| Auth & Crypto     | `jose` (HS256 revocable JWT sessions), `bcryptjs`, Node `crypto` (AES-256-GCM token vault, S256 PKCE) |
| Testing & Tooling | Vitest (unit + PostgreSQL integration), Playwright (Chromium E2E), ESLint, Prettier, GitHub Actions   |
| Hosting           | Vercel Hobby (`$0/mo`) + Neon Postgres 17 Free (`$0/mo`); Docker Compose included for self-hosting    |

## System architecture

```mermaid
flowchart LR
  Browser[React feature screens] -->|Same-origin HTTPS + cookie| API[Next.js API dispatchers]
  API --> Auth[Origin + Session + Zod]
  Auth --> Services[Domain services & transactions]
  Services --> DB[(PostgreSQL 17)]
  Gmail[Gmail read-only API] --> Worker[Leased sync job]
  Worker -->|Inline on Vercel or Node worker| Ingest[Classify / match / propose]
  Ingest --> DB
  Browser -->|Explicit approve / dismiss| API
```

One Next.js application and one optional Node mail worker (`scripts/mail-worker.ts`) share PostgreSQL with no separate Redis/broker dependency. On serverless Vercel, `INLINE_MAIL_SYNC=true` executes the same `runSyncJob()` function inline for demo and manual syncs. See [Architecture](docs/ARCHITECTURE.md) and [Technical Walkthrough](docs/TECHNICAL_WALKTHROUGH.md).

## Engineering highlights

- **No silent automation on uncertain matches:** Email ingestion creates `SuggestedAction` rows (`decision = "pending"`). Approval runs inside a transaction using an atomic conditional `updateMany` so concurrent clicks or tabs cannot double-apply a status or create duplicate interviews.
- **Disconnect vs. ingestion race prevention:** `ingestMail()` locks the user's `EmailConnection` row with `SELECT ... FOR UPDATE`, ensuring an in-flight sync cannot recreate deleted metadata after a user disconnects or purges inbox data.
- **SSRF-hardened job fetching:** Rejects embedded credentials, nonstandard ports, internal hostnames, and non-unicast IPs via `ipaddr.js`; validates every redirect (max 3); pins the resolved DNS record inside an Undici `Agent` callback to prevent DNS rebinding; caps responses at 2 MB and 12s.
- **ATS-aware email matching:** Excludes shared ATS sender domains (`greenhouse.io`, `lever.co`, `ashbyhq.com`, `myworkdayjobs.com`, etc.) so unrelated companies never cross-match on sender domain, strips HTML via Cheerio before text extraction, and parses natural recruiter date/time phrases into explicit IANA timezones.
- **Honest hiring analytics:** Funnel stages inspect `ApplicationStatusHistory` rather than snapshots, filter every stage by `dateApplied`, report `positiveResponseRate` alongside total response rate, and include `medianResponseDays` so outliers do not distort small samples.
- **Batched queries and lean projections:** Batched skill upserts inside `saveApplication()`, narrowed duplicate detection before reading full job descriptions, dedicated `listBoardApplications()` projection for Kanban, incremental Gmail `after:<unix>` sync cursors, and batched demo workspace seeding.

## Database design

PostgreSQL stores 22 Prisma models across 3 checked-in migrations (`prisma/migrations/`):

| Group                  | Models                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| Identity               | `User`, `Session`, `UserPreference`                                                       |
| Cases                  | `Application`, `Status`, `ApplicationStatusHistory`                                       |
| Case records           | `Interview`, `FollowUp`, `Contact`, `Note`, `Activity`                                    |
| Skills                 | `Skill`, `ApplicationSkill`, `UserSkill`, `SearchProfile`                                 |
| Email                  | `EmailConnection`, `OAuthAttempt`, `SyncState`, `EmailMessageMetadata`, `SuggestedAction` |
| Notifications & limits | `Notification`, `RateLimit`                                                               |

Row-level security is not enabled; isolation is enforced server-side on every query via `userId` and verified by multi-user integration and E2E tests. See [Database](docs/DATABASE.md) for invariants, indexes, and cascade rules.

## Gmail integration and email pipeline

```mermaid
flowchart TD
  G[Gmail read-only API or demo fixtures] --> R[MIME decode + Cheerio HTML strip]
  R --> C[Deterministic 10-category classifier]
  C --> M[ATS-aware matching + confidence + reasons]
  M --> P[Metadata <= 240-char excerpt + pending actions]
  P --> U[User links case / confirms timezone]
  U --> T[Transactional approve or dismiss]
  T --> H[Case update + audit Activity]
```

- Requests only [`gmail.readonly`](https://developers.google.com/workspace/gmail/api/auth/scopes) with single-use owner-bound `state`, S256 PKCE, and AES-256-GCM token encryption using an independent `GMAIL_TOKEN_KEY`.
- Processes full email bodies transiently in memory; persists only metadata, a maximum 240-character excerpt, classification, matching reasons, and proposed actions. Email content is never sent to any AI extraction provider.
- Live Google consent and mailbox access require owner-supplied OAuth credentials and remain unverified live; mocked provider exchanges, OAuth/PKCE flows, leases, retries, and approval races are covered by automated tests. See [Email Intelligence](docs/EMAIL_INTELLIGENCE.md).

## Authentication and security

- Passwords hashed with `bcryptjs` (cost 12, 72 UTF-8 byte limit).
- Signed HS256 JWT cookies (`HttpOnly`, `SameSite=Lax`, `Secure` in production) backed by revocable 7-day `Session` records in PostgreSQL; logout deletes the session immediately.
- `Origin` validation against `APP_URL` on all state-changing routes; streamed 1 MB JSON body limit; Zod boundary validation.
- Atomic PostgreSQL `RateLimit` table using `INSERT ... ON CONFLICT DO UPDATE` across auth, public demo creation, extraction, and Gmail actions.
- Security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`).
- See [Security](docs/SECURITY.md) for protections, non-goals, and known limits (no password reset, MFA, or email verification; CSP currently permits `'unsafe-inline'`).

## Testing and CI/CD

```sh
npm run format:check
npm run typecheck
npm run lint
npm run test:unit
npm run test:integration
npm run build
npm run docs:check
npx playwright install chromium
npm run test:e2e
```

GitHub Actions (`.github/workflows/ci.yml`) provisions PostgreSQL 17, runs `db:generate` and `db:migrate`, checks formatting/types/lint/docs, runs all **57 Vitest tests** (46 unit, 11 PostgreSQL integration), builds the production app, and executes **4 Playwright Chromium suites** against the production server plus a demo-only worker (`scripts/e2e-server.mjs`). See [Verification](docs/verification.md).

## Deployment

Production runs on **Vercel Hobby (`$0/mo`) + Neon Postgres 17 Free (`$0/mo`)**:

- `vercel.json` runs `npm run vercel-build` (`prisma generate && prisma migrate deploy && next build --webpack`) using Neon's direct (unpooled) connection string.
- `INLINE_MAIL_SYNC=true` handles demo and manual syncs inline with no separate worker service.
- `DEMO_ENABLED=true` enables isolated public demo workspaces on `/demo`.
- `GET /api/health` runs `SELECT 1` against Neon and returns `{"status":"ok"}`.
- Self-hosted Docker Compose (`Dockerfile`, `compose.yaml`) includes `db`, `web`, and `worker` services with health checks. Verified locally with Docker 29 / Compose v5: `web` (`346 MB`, non-root standalone Alpine), `worker` (`2.44 GB`, reuses `builder` stage), `postgres:17-alpine`, and all 3 migrations via `docker compose run --rm --no-deps worker ./node_modules/.bin/prisma migrate deploy`. See [Deploy Free on Vercel + Neon](docs/VERCEL.md).

## Local development

Requires **Node 22.12+**, npm, and PostgreSQL.

```sh
git clone https://github.com/draande/Broke-Batman.git
cd Broke-Batman
npm ci
```

Copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell; `cp .env.example .env` in a Unix shell), generate a secret, and set `SESSION_SECRET`:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Start the local development PostgreSQL instance (or point `DATABASE_URL` at your own database):

```sh
npm run db:local
```

In a second terminal:

```sh
npm run db:generate
npm run db:migrate
npm run dev
```

Open [localhost:3000](http://localhost:3000), register an account, or launch the isolated sandbox at [localhost:3000/demo](http://localhost:3000/demo).

<details>
<summary>Environment variables and optional seeded login</summary>

| Variable                                                                              | Purpose                                                                                             |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`, `SESSION_SECRET`, `APP_URL`                                           | Core runtime; `SESSION_SECRET` must be at least 32 characters                                       |
| `DEMO_ENABLED`, `DEMO_PASSWORD`                                                       | Toggle public `/demo` in production; password for optional `npm run db:seed` (`bruce@demo.example`) |
| `INLINE_MAIL_SYNC`                                                                    | Set `true` on serverless hosts to run sync inline without `scripts/mail-worker.ts`                  |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_TOKEN_KEY`                         | Optional live Gmail OAuth (`GMAIL_TOKEN_KEY` is an independent 32-byte hex key)                     |
| `EXTRACTION_PROVIDER`, `EXTRACTION_API_URL`, `EXTRACTION_API_KEY`, `EXTRACTION_MODEL` | Optional AI posting extraction (`openai`, `anthropic`, or `gemini`)                                 |

</details>

## Documentation

- [Technical Walkthrough](docs/TECHNICAL_WALKTHROUGH.md) — deep dive into OAuth, email matching, concurrency, SSRF protection, analytics, and testing
- [Development Process](docs/DEVELOPMENT.md) — commit-backed evolution, schema history, tradeoffs, and lessons learned
- [Architecture](docs/ARCHITECTURE.md) — system boundaries and module responsibilities
- [Database](docs/DATABASE.md) — models, invariants, indexes, and operational commands
- [Email Intelligence](docs/EMAIL_INTELLIGENCE.md) — Gmail setup, classification rules, retries, and privacy details
- [Security](docs/SECURITY.md) — controls, limitations, and deployment checklist
- [Deploy Free on Vercel + Neon](docs/VERCEL.md) — zero-cost production deployment guide
- [Verification](docs/verification.md) — verified checks and remaining limits
- [Contributing](docs/CONTRIBUTING.md) — workflow and PR checklist

## Disclaimer and license

An independent portfolio project inspired by Batman/DC themes. Not affiliated with or endorsed by DC Comics or Warner Bros. Original geometric SVG assets live in `public/brand/`; seed companies and demo inbox messages are fictional examples.

This repository currently has no `LICENSE` file; reuse rights are reserved by the owner until a license is added.
