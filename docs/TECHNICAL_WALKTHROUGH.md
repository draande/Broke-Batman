# Technical Walkthrough

A deep dive for engineers and technical interviewers exploring how **Broke Batman** solves its core backend, data-integrity, integration, and testing problems. Every mechanism described here links directly to its implementation.

---

## 1. Gmail OAuth and Token Management

**Files:** [`src/server/integrations/gmail.ts`](../src/server/integrations/gmail.ts), [`src/server/integrations/token-vault.ts`](../src/server/integrations/token-vault.ts)

### How it works

1. **Authorization start (`startOAuth`):** Generates a 32-byte random `state` and 48-byte PKCE `verifier`, encrypts the verifier before persisting it in `OAuthAttempt` with a 10-minute TTL, and requests only the [`gmail.readonly`](https://developers.google.com/workspace/gmail/api/auth/scopes) scope with `access_type=offline`, `prompt=consent`, and `code_challenge_method=S256`.
2. **Callback verification (`finishOAuth`):** Runs inside a Prisma transaction that finds the unexpired `OAuthAttempt` scoped to `(state, userId)` and atomically deletes it with `deleteMany`. If two requests race with the same callback URL, only one deletes a row and proceeds; the second gets a `400` error.
3. **Token vault (`encryptToken` / `decryptToken`):** Uses **AES-256-GCM** with a random 12-byte IV per encryption and an independent 32-byte hex key (`GMAIL_TOKEN_KEY`, separate from `SESSION_SECRET`). Stored format is `base64url(iv).base64url(authTag).base64url(ciphertext)`.
4. **Refresh and revocation (`accessToken`, `disconnect`):** Access tokens refresh automatically when within 60 seconds of expiry. A `401` from Google flips `EmailConnection.state` to `"reconnect"` and clears the cached access token rather than looping retries. Disconnecting calls Google's revoke endpoint **before** deleting local credentials, `SyncState`, and `OAuthAttempt` rows.

### Tradeoffs

- Losing or rotating `GMAIL_TOKEN_KEY` invalidates stored tokens and forces users to reconnect Gmail — an intentional blast-radius boundary that keeps session-secret rotation decoupled from OAuth storage.
- `googleRequest()` validates every external JSON response with Zod schemas and uses `redirect: "error"` plus a 20-second `AbortSignal.timeout`.

---

## 2. Email Classification and Application Matching

**Files:** [`src/lib/email-intelligence.ts`](../src/lib/email-intelligence.ts), [`src/server/jobs/gmail-sync.ts`](../src/server/jobs/gmail-sync.ts), [`src/server/services/email-ingestion.ts`](../src/server/services/email-ingestion.ts)

### Pipeline

```mermaid
flowchart LR
  MIME[Gmail MIME / HTML part] --> Strip[Cheerio strip + newline conversion]
  Strip --> Classify[Rule-based classifyEmail]
  Classify -->|UNKNOWN| Drop[Skip storage]
  Classify -->|Category + reason| Match[matchEmail vs preloaded cases]
  Match --> Tx[Tx: lock EmailConnection + dedupe]
  Tx --> Store[Metadata <= 240-char excerpt + pending SuggestedAction]
```

### Key engineering details

- **Safe HTML-to-text conversion (`extractPlainText`):** Strips `<script>`, `<style>`, `<noscript>`, `<iframe>`, and `<head>`, converts `<br>` and block tags into newlines, and collapses whitespace via Cheerio. React never renders raw email HTML.
- **Deterministic classification (`classifyEmail`):** Classifies emails into 10 categories (`APPLICATION_CONFIRMATION`, `ONLINE_ASSESSMENT`, `RECRUITER_MESSAGE`, `INTERVIEW_REQUEST`, `INTERVIEW_CONFIRMATION`, `FOLLOW_UP`, `REJECTION`, `OFFER`, `APPLICATION_UPDATE`, `UNKNOWN`). Negative-context guards prevent scheduling phrases such as rescheduling a call from false-positiving as rejections.
- **ATS-aware matching (`domainMatchesCompany`, `matchEmail`):** Excludes shared ATS sender domains (`greenhouse.io`, `lever.co`, `ashbyhq.com`, `myworkdayjobs.com`, `smartrecruiters.com`, etc.) so two unrelated companies using Greenhouse never cross-match on sender domain. Handles subdomains (`careers.company.com`), hyphenated domains, and whole-phrase boundaries, combining signals from known contacts, sender domain, company name, and position tokens.
- **Natural-date & timezone parsing:** Converts natural recruiter formats (e.g., weekday + month/day + time + `PT`/`ET`/etc.) using `zonedDateTimeToISO()` (`src/lib/timezone.ts`) rather than relying on server UTC or browser local time.
- **Privacy boundary:** Full email bodies are processed transiently in memory; PostgreSQL persists only metadata, sender, subject, a 240-character excerpt, classification, matching reasons, and proposed actions.

### Tradeoffs

- Deterministic rules are explainable, zero-cost, fast, and never leak private email contents to third-party AI APIs. The tradeoff is lower recall on unusually worded recruiter emails compared to an LLM — mitigated by letting users manually link or adjust suggestions before approval.

---

## 3. Database Transactions and User Isolation

**Files:** [`prisma/schema.prisma`](../prisma/schema.prisma), [`src/server/auth.ts`](../src/server/auth.ts), [`src/server/services/suggestions.ts`](../src/server/services/suggestions.ts), [`src/server/services/applications.ts`](../src/server/services/applications.ts)

### How isolation is enforced

- **No RLS, strict server-side scoping:** Every private query scopes explicitly by `userId` derived from the verified `Session` row (`requireUser()`). Unauthorized record lookups return `404` rather than `403` to avoid confirming whether another user's ID exists.
- **Revocable sessions:** Cookies carry an HS256 JWT with fixed `issuer: "broke-batman"`, `audience: "batcave"`, and a 32-byte random `jti` pointing to a PostgreSQL `Session` row. Every authenticated request checks database presence and expiry, so logout immediately revokes the token.
- **CSRF defense:** `checkOrigin()` rejects state-changing requests (`POST`, `PATCH`, `PUT`, `DELETE`) whose `Origin` header does not match `new URL(APP_URL).origin`.
- **Double-approval prevention (`reviewSuggestion`):** Approving a suggestion runs inside a transaction that first executes an atomic conditional update:
  ```ts
  const claimed = await tx.suggestedAction.updateMany({
    where: { id, decision: "pending" },
    data: { decision: input.decision, decidedAt: new Date() },
  });
  if (!claimed.count)
    throw new APIError(409, "Suggestion was already reviewed.");
  ```
  Even under concurrent double-clicks or racing tabs, only one transaction wins the row claim, updates the case/history/interview/contact/follow-up, and logs an auditable `Activity` row.
- **Disconnect vs. ingestion race (`ingestMail`):** Ingestion locks the user's `EmailConnection` row with `SELECT "userId" FROM "EmailConnection" WHERE "userId" = ${userId} FOR UPDATE`. If the user disconnects or deletes email data concurrently, the in-flight sync sees no connection row and aborts before recreating deleted metadata.
- **Interview overlap warning:** When approving an interview suggestion, the service checks active scheduled interviews within ±45 minutes and returns non-blocking warnings so the user decides how to handle conflicts.

### Tradeoffs

- Application-level scoping requires discipline on every new query (verified by multi-user tests in `tests/integration/` and `tests/e2e/flows.spec.ts`), whereas PostgreSQL row-level security would add defense-in-depth at the cost of per-transaction session context plumbing with Prisma pooling.

---

## 4. Background Job Processing, Retries, and Concurrency

**Files:** [`src/server/jobs/gmail-sync.ts`](../src/server/jobs/gmail-sync.ts), [`scripts/mail-worker.ts`](../scripts/mail-worker.ts), [`src/server/http/intelligence-api.ts`](../src/server/http/intelligence-api.ts)

### PostgreSQL-backed leased queue

Rather than deploying Redis or BullMQ, `SyncState` stores the job state machine per user (`idle` → `queued` → `running` → `idle` / `failed`):

1. **Atomic job claim:** `runSyncJob()` claims work via `updateMany` matching either queued jobs whose `retryAt` is null/past, or `running` jobs whose 2-minute `leaseUntil` expired (crash recovery).
2. **Batch preloading:** Loads the user's matchable applications once per sync job and passes them into `ingestMail()`, avoiding N+1 queries per message.
3. **Incremental window:** Uses `after:<unix>` derived from `lastSyncedAt` minus a 2-day overlap buffer (falling back to `newer_than:90d` on first sync), checkpointing `pageToken` between pages of 25 messages.
4. **Retries and backoff:** Transient errors requeue with capped exponential backoff (`min(60s, 2s * 2^attempts)`) up to 5 attempts; `401` auth failures stop immediately and surface a persistent notification prompting reconnection.
5. **Dual execution mode:** Self-hosted/Docker runs `scripts/mail-worker.ts` (polling every 2s, with `--demo-only` filtering before provider access). Serverless Vercel sets `INLINE_MAIL_SYNC=true`, invoking the **exact same `runSyncJob()`** synchronously on demo or manual sync requests.

### Tradeoffs

- Zero extra infrastructure to run or pay for. The tradeoff is sequential per-user processing and no mid-job lease renewal heartbeat — acceptable for small mailboxes and 25-message page chunks, though large multi-tenant deployments would eventually want a dedicated queue and worker pool.

---

## 5. Job Posting Extraction and Skill Matching

**Files:** [`src/server/integrations/job-postings.ts`](../src/server/integrations/job-postings.ts), [`src/lib/skills-intelligence.ts`](../src/lib/skills-intelligence.ts), [`src/server/services/alfred.ts`](../src/server/services/alfred.ts)

### SSRF-hardened URL fetching (`fetchJobHTML`, `validatePublicURL`)

Fetching arbitrary user-supplied job links is a classic SSRF vector. The fetcher enforces layered defenses:

- Parses and rejects embedded URL credentials and nonstandard ports (only `80`/`443`).
- Rejects `localhost`, `*.localhost`, `*.local`, and `*.internal`.
- Resolves DNS records and validates every returned IP via `ipaddr.js` (`address.range() === "unicast"`), blocking loopback, RFC1918 private, link-local, multicast, and reserved ranges.
- **Pins the validated DNS record** into an Undici `Agent` custom `lookup` callback to prevent DNS rebinding between check and connect.
- Bounds redirects (max 3, re-validating every hop), content type (`html`), timeouts (10s headers/body, 12s abort), and streamed body size (max 2 MB).

### Extraction and single-source taxonomy

- **Local-first parsing (`extractHTML`, `parseText`):** Prefers `schema.org/JobPosting` JSON-LD when present, falling back to stripped page text heuristics for title, company, location, work mode, employment type, salary range/currency/period, requisition ID, dates, and experience requirements.
- **Optional AI adapter (`runAIExtraction`):** Supports `openai`, `anthropic`, and `gemini` endpoints validated against a strict Zod schema (`providerSchema`). Prompt instructions explicitly ignore directives inside posting text, and provider failures fall back cleanly to local extraction with a warning.
- **88-term single-source taxonomy (`SKILL_TAXONOMY`):** One list drives canonical names, aliases (`"js"` → `"JavaScript"`, `"postgres"` → `"PostgreSQL"`), categories (7 groups), extraction regexes, match scoring, and skills demand analytics — preventing taxonomy drift between ingestion and reporting.
- **Ask Alfred (`src/server/services/alfred.ts`):** Builds four deterministic actions (**Brief me**, **Find gaps**, **Tailor a bullet**, **Read the signal**) locally using saved case data and `UserSkill` proficiency. Nothing is sent externally without explicit consent (`consentExternalAI`).

---

## 6. Hiring Analytics and Metric Calculations

**Files:** [`src/lib/analytics.ts`](../src/lib/analytics.ts), [`src/server/services/intelligence.ts`](../src/server/services/intelligence.ts), [`src/lib/case-health.ts`](../src/lib/case-health.ts)

### Why the calculations are structured this way

- **Historical reach, not snapshots:** Funnel counts and response rates inspect `ApplicationStatusHistory` rather than only current `statusId`. A case that reached `technical-interview` and was later `rejected` still counts as having received a response and an interview.
- **Consistent submitted denominators:** `applied`, `responded`, `interviews`, `finals`, and `offers` inside `computeAnalytics()` all filter by `Boolean(a.dateApplied)`. Saved or preparing drafts never deflate response/offer rates.
- **Positive vs. total response rate:** Reports both total response rate (including rejections) and `positiveResponseRate` (excluding rejections) so fast rejections don't mask outreach effectiveness.
- **Median alongside mean response days:** `medianResponseDays` prevents a single 60-day delayed rejection from dominating a small sample's average. Unfinished observations (no response yet) are excluded from response-time arrays rather than treated as `0`.
- **Deterministic case health (`caseHealth`, `needsFourteenDayFollowUp`):** Classifies each active case into `CLOSED`, `ACTION REQUIRED`, `INTERVIEWING`, `STALE`, `FOLLOW-UP DUE` (14+ continuous days in `applied` since latest transition into `applied`, with no scheduled follow-up), `WAITING` (8+ days), or `ACTIVE`.
- **Timezone-correct streaks & heatmaps:** Uses `Intl.DateTimeFormat("en-CA", { timeZone })` to bucket application dates in the user's configured timezone rather than UTC midnight.

---

## 7. API Design and Validation

**Files:** [`src/app/api/[...path]/route.ts`](../src/app/api/[...path]/route.ts), [`src/server/http/router.ts`](../src/server/http/router.ts), [`src/server/http/intelligence-api.ts`](../src/server/http/intelligence-api.ts), [`src/schemas/`](../src/schemas)

- **Small explicit dispatcher:** Routes all REST calls through two readable dispatchers (`router.ts` and `intelligence-api.ts`) rather than dozens of boilerplate route files or a heavy framework wrapper.
- **Boundary validation:** `jsonBody()` enforces a streamed 1 MB request body limit before Zod schemas validate every payload, query parameter, and external provider response.
- **Atomic PostgreSQL rate limiting (`limit`):** Uses a single `INSERT ... ON CONFLICT DO UPDATE ... RETURNING "count"` against a SHA-256-hashed key in `RateLimit`, ensuring accurate throttling across concurrent serverless invocations without an external cache.
- **Consistent errors:** `APIError` maps domain conditions (`400`, `401`, `403`, `404`, `409`, `413`, `422`, `429`, `502`, `503`) through `errorResponse()` while keeping unexpected stack traces and sensitive details out of responses and logs.
- **Optimized read projections:** Dedicated `listBoardApplications()` avoids full case includes for Kanban; `ownedApplicationExists()` avoids eager joins on deletes/child mutations; `saveApplication()` narrows duplicate candidates before loading full `jobDescription` text.

---

## 8. Playwright End-to-End Testing

**Files:** [`scripts/e2e-server.mjs`](../scripts/e2e-server.mjs), [`playwright.config.ts`](../playwright.config.ts), [`tests/e2e/`](../tests/e2e)

- **Production-mode supervision (`e2e-server.mjs`):** CI sets `E2E_PRODUCTION=true`, spawning the actual built Next.js server alongside `scripts/mail-worker.ts --demo-only` so browser tests exercise compiled bundles, CSP headers, secure cookie behavior, and background job leasing together.
- **Real isolation and security assertions:**
  - `flows.spec.ts` creates a **second browser context/user**, verifies cross-user `GET /api/applications/:id` returns `404`, verifies forged `Origin` headers return `403`, and verifies `POST /api/extract` rejects `http://127.0.0.1/private` with `422`.
  - `case-management.spec.ts` intercepts a Kanban `PATCH` with `500` to verify optimistic UI error reporting and state rollback.
  - `gmail.spec.ts` runs the full fictional Gmail sync → case linking → status approval → timezone-safe interview creation → dismissal → skills normalization → disconnect flow.
  - `presentation.spec.ts` sweeps 9 routes across both dark and light themes at `390×844` mobile, verifying zero horizontal overflow, WCAG `>= 4.5` button contrast, dialog focus trapping + Escape dismissal, typing-safe Easter egg guards, reduced motion, and zero uncaught page errors.

---

## 9. Production Deployment Architecture

**Files:** [`vercel.json`](../vercel.json), [`next.config.ts`](../next.config.ts), [`docs/VERCEL.md`](VERCEL.md), [`Dockerfile`](../Dockerfile), [`compose.yaml`](../compose.yaml)

```mermaid
flowchart TB
  User[Browser / Recruiter] -->|HTTPS| Vercel[Vercel Hobby · Next.js 16]
  Vercel -->|Direct TLS · Prisma| Neon[Neon Postgres 17 Free]
  Vercel -.->|Optional, user-configured| GmailAPI[Google Gmail read-only API]
  Vercel -.->|Optional, consent-gated| AIAPI[OpenAI / Anthropic / Gemini]
```

- **Build-time migrations:** `vercel.json` runs `npm run vercel-build` (`prisma generate && prisma migrate deploy && next build --webpack`) using Neon's **Direct (unpooled)** connection string so advisory locks during migration deployment behave deterministically.
- **Zero-cost serverless sync:** `INLINE_MAIL_SYNC=true` executes `runSyncJob()` inline for demo and manual sync triggers without paying for an always-on worker dyno.
- **Self-hosted option:** `Dockerfile` (non-root runtime image with `output: "standalone"`) and `compose.yaml` (Postgres + web + worker with health checks) remain first-class for deployments that want continuous background Gmail polling.
- **Demo isolation:** Every click on `/demo` creates a fresh `demo-<24-hex>@demo.example` user with a random 32-byte bcrypt-hashed password, isolated rows across all tables, 24 fictional cases (batched via `createMany`), 5 ingested fictional Bat-Inbox emails, and a 7-day HttpOnly session cookie, guarded by `limit("public-demo", 30, 3600000)`.
