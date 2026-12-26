# Development Process

This document traces how **Broke Batman** was actually built, refactored, verified, and deployed, grounded in the repository's Git history, source code, migrations, and documentation.

## 1. Motivation and Problem Statement

Tracking an engineering job search quickly fragments across a spreadsheet for application status, a calendar for interviews, and an inbox full of recruiter emails that disagree with each other. The goal was to build a self-contained application that solves more interesting engineering problems than a basic CRUD tracker:

- **Messy external input:** public job postings vary wildly in markup and phrasing.
- **Uncertain automation:** matching a recruiter email to the right application is probabilistic and error-prone; silently mutating case status on a bad guess breaks user trust.
- **Honest analytics:** naive averages and inconsistent denominators distort response rates when pending applications are mixed with completed observations.
- **Third-party integration safely:** connecting read-only Gmail requires OAuth/PKCE, encrypted credentials, revocable sessions, retries, and strict user isolation.

The Batman/DC-inspired presentation ("Gotham isn't paying the bills.") keeps a stressful workflow memorable while keeping the database transactions, validation, and security boundaries serious.

## 2. Initial Architecture and Design (`a3f4f30`, 2026-10-03)

The initial commit established the complete vertical slice across 97 files:

- **Unified Next.js App Router + PostgreSQL stack:** One Next.js 16 application and one optional Node mail worker (`scripts/mail-worker.ts`) sharing PostgreSQL via Prisma. Using PostgreSQL as both primary store and job queue avoided operating a separate broker like Redis for a single-user/small-team app.
- **Data model (`prisma/migrations/202610030001_initial` and `202610030002_intelligence`):** Core identity and tracking tables (`User`, `Session`, `UserPreference`, `Status`, `Application`, `ApplicationStatusHistory`, `Interview`, `FollowUp`, `Contact`, `Note`, `Skill`, `ApplicationSkill`, `Activity`, `RateLimit`) alongside intelligence and email tables (`EmailConnection`, `OAuthAttempt`, `SyncState`, `EmailMessageMetadata`, `SuggestedAction`, `Notification`, `UserSkill`, `SearchProfile`).
- **Human-in-the-loop inbox:** Rather than auto-updating cases, ingested mail creates `SuggestedAction` records with `decision = "pending"`, visible confidence scores, and human-readable matching reasons.
- **Security baseline from day one:** bcrypt password hashing (cost 12, 72 UTF-8 byte guard), revocable HS256 JWT sessions backed by the `Session` table, `Origin` checks against `APP_URL`, AES-256-GCM token encryption (`src/server/integrations/token-vault.ts`), S256 PKCE for Gmail OAuth, DNS-pinned SSRF-safe job fetching, and zero raw HTML rendering.
- **Early verification:** Vitest unit and database integration tests plus Playwright end-to-end specs (`case-management`, `flows`, `gmail`) were checked in alongside the first feature implementation.

## 3. Refactoring and Portfolio Hardening (`efdc693`, 2026-10-03)

After the initial vertical slice worked end to end, the repository went through a structural cleanup pass to reduce monoliths and improve maintainability:

- **HTTP layer extraction:** The 470-line catch-all route `src/app/api/[...path]/route.ts` was slimmed down by moving handlers into `src/server/http/router.ts` (auth, bootstrap, applications, bulk actions, extraction, transfers) and `src/server/http/intelligence-api.ts` (Gmail, inbox, suggestions, skills, notifications, calendar, privacy).
- **Feature-oriented UI structure:** Flat components under `src/components/` were reorganized into `src/features/applications/`, `src/features/inbox/`, `src/features/intelligence/`, and `src/components/layout/`. The monolithic 490-line `search-intelligence.tsx` was split into focused components (`analytics-insights.tsx`, `case-scores.tsx`, `company-insights.tsx`, `dashboard-signals.tsx`, `skills-profile.tsx`).
- **Tooling and docs:** Added `docs/{ARCHITECTURE,CONTRIBUTING,DATABASE,EMAIL_INTELLIGENCE,SECURITY}.md`, `scripts/check-docs.mjs` (automated link and image validation), `scripts/e2e-server.mjs` (production server + demo worker supervisor for Playwright), `scripts/test-integration.mjs`, `scripts/capture-screenshots.mjs` (replacing ad-hoc `scripts/verify-ui.mjs`), and `src/app/opengraph-image.tsx` paired with original vector art in `public/brand/mark.svg`.
- **Two quick cleanup commits (`93e95d7`, `f2ccd85`, 2026-10-10):** Refined the README and removed redundant tracked files.

## 4. Major Upgrade Pass: Reliability, Utility Belt & Ask Alfred (`54ccddc`, 2026-12-23)

This pass fixed real correctness bugs, improved database efficiency, and added the flagship UX and local-first features:

### Correctness and Analytics Fixes

- **Consistent funnel denominators (`src/lib/analytics.ts`):** Filtered `finals` by `a.dateApplied` to align with `applied`, `interviews`, and `offers`. Added `positiveResponseRate` (excluding rejections) and `medianResponseDays` so long outliers do not skew typical response timing.
- **Timezone-safe interview confirmation (`src/lib/timezone.ts`, `src/features/inbox/components/bat-inbox.tsx`):** Stopped interpreting recruiter-entered date/time strings in browser local time; conversions now respect the explicitly selected IANA timezone and warn on overlapping scheduled interviews within a 45-minute window (`src/server/services/suggestions.ts`).
- **Email parsing and matching upgrades (`src/lib/email-intelligence.ts`, `src/server/jobs/gmail-sync.ts`):** Stripped `<script>`, `<style>`, `<noscript>`, `<iframe>`, and `<head>` tags and converted block tags/`<br>` into newlines before text extraction. Added ATS domain exclusion (`greenhouse.io`, `lever.co`, `ashbyhq.com`, `myworkdayjobs.com`, etc.), subdomain/hyphenated domain matching, whole-phrase boundaries, and natural-date parsing.
- **Auth and API hygiene (`src/server/auth.ts`, `src/server/http/router.ts`):** Passed explicit `{ algorithms: ["HS256"], issuer: "broke-batman", audience: "batcave" }` on logout verification, added `pruneExpiredAuthRecords()` for expired `Session`, `OAuthAttempt`, and `RateLimit` rows, and used lightweight ownership lookups (`ownedApplicationExists`) on deletes and child mutations.

### Database and Sync Performance

- **Batched skill upserts (`src/server/services/applications.ts`):** Replaced sequential per-skill upserts inside `saveApplication` transactions with `createMany({ skipDuplicates: true })`, a single `findMany`, and `createMany` for join rows.
- **Lightweight duplicate narrowing:** Narrowed duplicate checks by case-insensitive company/URL first before comparing full `jobDescription` texts via word-set overlap (`src/lib/duplicates.ts`).
- **Dedicated Kanban board query (`listBoardApplications`):** Replaced paginated loops with a single projection including computed `caseHealth` and distinct pending-email indicators.
- **Incremental Gmail sync (`src/server/jobs/gmail-sync.ts`):** Switched from repeatedly scanning 90 days to `after:<unix>` queries using `lastSyncedAt` minus a 2-day overlap buffer, and loaded matchable applications once per sync job instead of once per email.

### Schema Evolution (`prisma/migrations/`)

| Migration                   | Date       | Change                                                                                                                                                                                      |
| --------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `202610030001_initial`      | 2026-10-03 | Core auth, `Status`, `Application`, history, interviews, follow-ups, contacts, notes, skills, activities, and `RateLimit`.                                                                  |
| `202610030002_intelligence` | 2026-10-03 | Added `EmailConnection`, `OAuthAttempt`, `EmailMessageMetadata`, `SuggestedAction`, `Notification`, `UserSkill`, `SearchProfile`, `SyncState`, and email-source columns on `Activity`.      |
| `202612230001_utility_belt` | 2026-12-23 | Additive `UserPreference` columns (`detectiveVision`, `stealthMode`, `alfredCommentary`, `cinematicEffects`) with safe defaults so existing users migrated with zero downtime or data loss. |

### Product and Brand Features

- **Single-source skill taxonomy (`src/lib/skills-intelligence.ts`):** Consolidated 88 canonical skills and aliases across 7 categories into one module shared by job-posting extraction, match scoring, and skills analytics.
- **Ask Alfred (`src/server/services/alfred.ts`, `src/features/applications/components/ask-alfred.tsx`):** Four deterministic, local-first actions (**Brief me**, **Find gaps**, **Tailor a bullet**, **Read the signal**) with explicit consent before any optional external AI call.
- **Utility Belt (`src/components/layout/utility-belt.tsx`, `src/lib/stealth.ts`):** Four per-user themes (**Batcave**, **Wayne Manor**, **Gotham Noir**, **Beyond**) and four independent operating modes, including display-only Stealth Mode masking for screen sharing.
- **Missions, Calendar, and Drafting:** Added `.ics` export (`src/lib/ics.ts`), copyable follow-up/thank-you drafts (`src/lib/email-templates.ts`), Case Dossier Drawer (`src/features/applications/components/case-drawer.tsx`), and the 14-day continuous Applied follow-up rule (`src/lib/case-health.ts`).
- **Original vector branding:** Added `public/brand/bat-signal.svg` and `public/brand/skyline.svg` alongside `mark.svg`, paired with self-hosted `Oswald`, `DM Sans`, and `JetBrains Mono` via `next/font/google`.
- **Tooling upgrades:** Added `prisma.config.ts` and `vitest.config.mts`, expanding automated coverage to 57 Vitest tests (46 unit, 11 integration) and 4 Playwright suites.

## 5. Deployment Pivot to Free Cloud Hosting (`18e8acf` → `424aa3d` → `45588aa`, 2026-12-25)

The initial deployment attempt targeted Railway (`18e8acf`: `railway.json`, `railway.worker.json`, `Dockerfile.worker`, `docs/RAILWAY.md`) to run web and worker as separate containers. Because Railway requires paid usage beyond trial credits and the goal was zero-cost public portfolio hosting, all Railway files were cleanly removed in `424aa3d` in favor of **Vercel Hobby (\$0/mo) + Neon Postgres 17 Free (\$0/mo)**:

- Added `vercel.json` running `npm run vercel-build` (`prisma generate && prisma migrate deploy && next build --webpack`).
- Made `output: "standalone"` conditional in `next.config.ts` (`process.env.VERCEL ? undefined : "standalone"`) so Docker/self-hosting and Vercel both build cleanly.
- Added a `VERCEL_PROJECT_PRODUCTION_URL` fallback for `metadataBase` in `src/app/layout.tsx`.
- Added `INLINE_MAIL_SYNC=true` in `src/server/http/intelligence-api.ts` so serverless hosts without a long-running background worker process demo and manual sync requests inline via the exact same `runSyncJob()` logic.
- Updated `compose.yaml` so the local Docker `worker` service reuses the `builder` stage of `Dockerfile` instead of maintaining a duplicate `Dockerfile.worker`.
- Verified live on `https://broke-batman.vercel.app` (`GET /api/health` executes `SELECT 1` against Neon Postgres 17 and returns `200 {"status":"ok"}`).

## 6. Portfolio Demo Readiness (Current Iteration)

During the post-deployment portfolio audit, three friction points stood out for recruiters visiting the live URL:

1. **Demo route mismatch:** Landing page buttons linked to `/login?demo=1`, yet `src/app/login/page.tsx` and `src/components/auth-form.tsx` ignored the query parameter and rendered the standard Sign In form.
2. **Empty demo inbox & sequential seeding:** `seedDemo()` populated 24 fictional applications using ~150+ sequential database round trips (slow over remote serverless PostgreSQL) and left Bat-Inbox empty until the user manually visited Preferences.
3. **Production toggle:** `DEMO_ENABLED` defaulted to `"false"` on Vercel, returning `403 Demo creation is disabled on this deployment.`

This pass resolves all three:

- Added a dedicated `/demo` route (`src/app/demo/page.tsx`) and `?demo=1` support in `src/app/login/page.tsx` + `src/components/auth-form.tsx`. Demo creation stays a user-initiated `POST /api/auth/demo` so link prefetchers and crawlers never create orphan database rows.
- Batched `seedDemo()` writes (`createMany` inside a transaction) and seeded a fictional `UserSkill` profile and `SearchProfile` so match scores and the Skills view are immediately populated.
- Added `seedDemoInbox()` (`src/server/demo/seed.ts`) called from `POST /api/auth/demo`, routing the 5 fictional emails through the real `ingestMail()` pipeline so Bat-Inbox opens immediately with 8 pending suggested actions, visible confidence scores, and matching reasons (leaving ambiguous matches unlinked for manual review).

## 7. Testing Strategy

| Layer       | Runner                                           | Scope                                                                                                                                                                                                                                                                         |
| ----------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit        | Vitest (`tests/unit/`, 6 files, 46 tests)        | Analytics denominators, email classification/matching/HTML stripping, natural-date & timezone helpers, skill canonicalization, `.ics` export, client error parsing, provider boundaries, and Upgrade/Gotham rules.                                                            |
| Integration | Vitest (`tests/integration/`, 2 files, 11 tests) | Real PostgreSQL transactions: application lifecycle, duplicate detection, bulk actions, owner isolation, Gmail sync leases, suggestion replay protection, and privacy deletion locking.                                                                                       |
| End-to-End  | Playwright (`tests/e2e/`, 4 suites)              | Chromium against the production build + demo-only worker (`scripts/e2e-server.mjs`): full register/extract/interview/import/export flow, fictional Gmail triage flow, case management + Kanban error rollback, branding/focus/contrast/390px mobile sweep across both themes. |
| CI Pipeline | GitHub Actions (`.github/workflows/ci.yml`)      | Spins up Postgres 17, runs `db:generate`, `db:migrate`, `format:check`, `typecheck`, `lint`, `test` (`RUN_DB_TESTS=true`), `build`, `docs:check`, and `test:e2e`.                                                                                                             |

## 8. Lessons Learned

- **Visible uncertainty beats silent automation:** Turning uncertain recruiter emails into pending suggestions with explicit confidence scores and reasons avoids corrupting user data while keeping the inbox genuinely useful.
- **Database constraints eliminate whole classes of race bugs:** Atomic `updateMany` checks on `SyncState` leases and `SuggestedAction` decisions, combined with `SELECT ... FOR UPDATE` on `EmailConnection`, prevent duplicate ingestion and double-approval races without external distributed locks.
- **Honest denominators matter:** Separating submitted applications from saved/preparing drafts and reporting median response days alongside mean prevents misleading metrics on small or skewed searches.
- **Serverless vs. worker tradeoffs:** Keeping a single `runSyncJob()` function that runs either under a leased worker loop (self-hosted/Docker) or inline (`INLINE_MAIL_SYNC=true` on Vercel Hobby) avoids forking business logic across hosting models.

## 9. Known Limitations and Future Improvements

- **Account lifecycle:** Password reset, email verification, and MFA are not implemented.
- **Demo retention:** Public demo workspaces create persistent isolated rows in PostgreSQL; automatic expiry/cleanup scheduling for stale demo users is not yet implemented (`pruneExpiredAuthRecords()` currently cleans expired `Session`, `OAuthAttempt`, and `RateLimit` rows).
- **Live external verification:** Real Google OAuth consent (`gmail.readonly` restricted-scope review) and live calls to optional AI providers (`openai`, `anthropic`, `gemini`) require owner-supplied credentials and are tested via mocks/boundaries rather than live external traffic.
- **Background sync at scale:** Continuous Gmail background polling requires running `scripts/mail-worker.ts` on a persistent host; Vercel Hobby uses inline sync on manual trigger. Lease renewal for very long syncs is not implemented.
- **CSP and CSS modularity:** `Content-Security-Policy` still allows `'unsafe-inline'` for scripts/styles; moving to nonce-based CSP, splitting `src/app/app/[[...view]]/page.tsx` into separate App Router segments, and modularizing `src/app/globals.css` remain deferred refactors.
- **Docker build fix (`src/app/layout.tsx`) & Compose verification:** Running `docker compose build` on Docker Desktop 4.103 / Engine 29.10 caught a real Next.js 16 `next/font/google` bug: discrete weights on `Oswald` caused Google Fonts to return extensionless `/l/font?kit=...` URLs that crashed the loader. Switching `Oswald` to its variable font axis fixed the build cleanly. Verified `db` (`postgres:17-alpine`), `prisma migrate deploy` (all 3 migrations), `web` (`346 MB`, healthy), `worker` (`2.44 GB`, running), `/api/health` (`200`), `/demo` (`200`), and `POST /api/auth/demo` (`200`).
- **Docker worker image size:** `worker` reuses the `builder` stage (`2.44 GB`) rather than maintaining a separate `Dockerfile.worker`.
- **Licensing:** No `LICENSE` file has been added on the owner's behalf.
