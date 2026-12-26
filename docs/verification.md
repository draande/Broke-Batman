# Verification

Verified locally on **2026-12-23** (Windows, Node 24, PostgreSQL 18, Chromium) and in production on **2026-12-26** (`https://broke-batman.vercel.app`, Vercel Hobby + Neon Postgres 17).

## Local Checks

| Check                                | Result                                                                                                                     |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Prisma config (`prisma.config.ts`)   | Passed; 3 checked-in migrations applied (`202610030001_initial`, `202610030002_intelligence`, `202612230001_utility_belt`) |
| Vitest config (`vitest.config.mts`)  | Passed; zero ESM/CommonJS warnings                                                                                         |
| Formatting (`npm run format:check`)  | Passed                                                                                                                     |
| TypeScript (`npm run typecheck`)     | Passed (0 errors)                                                                                                          |
| ESLint (`npm run lint`)              | Passed (0 errors, 0 warnings)                                                                                              |
| Vitest unit + PostgreSQL integration | **57 tests passed** across 8 files (**46 unit**, **11 integration**)                                                       |
| Batched demo seed + inbox smoke test | Passed against local PostgreSQL (`619 ms`: 24 cases, 5 inbox emails, 5 skills, 8 pending suggestions)                      |
| Production build (`npm run build`)   | Passed with `NODE_USE_SYSTEM_CA=1`; self-hosted **Oswald**, **DM Sans**, and **JetBrains Mono**                            |
| Production Chromium suites (`e2e`)   | **4/4 suites passed** (`case-management`, `flows`, `gmail`, `presentation`)                                                |
| Secret scan (tracked text files)     | Passed; no real keys, tokens, or remote database URLs matched                                                              |

## Live Production Checks (`https://broke-batman.vercel.app`)

| Check                                                    | Result                                                                                          |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `GET /api/health` (`SELECT 1` on Neon Postgres 17)       | `200` `{"status":"ok"}`                                                                         |
| `GET /`, `/demo`, `/login`, `/register`                  | `200` with CSP, `X-Frame-Options: DENY`, and `X-Content-Type-Options: nosniff`                  |
| `GET /api/bootstrap` (unauthenticated)                   | `401` (auth guard active)                                                                       |
| Fresh `/demo` launch (`POST /api/auth/demo`)             | Passed (`4,428 ms`): 24 fictional cases, 5 Bat-Inbox emails, 5 skills, zero page/console errors |
| Unauthenticated case access                              | `401`                                                                                           |
| Cross-session demo isolation (second fresh demo session) | `404` on first session's case ID                                                                |
| 390px mobile layout on live Bat-Inbox                    | Zero horizontal overflow                                                                        |
| Visual gallery + animated GIF                            | 11 screenshots + `demo-walkthrough.gif` (625 KB) captured from the live deployment              |

| Docker Compose (`Dockerfile`, `compose.yaml`) | Passed (Docker 29.10 / Compose v5.8): `web` (`346 MB`, healthy), `worker` (`2.44 GB`, up), `postgres:17-alpine` (healthy), 3 migrations applied, `/api/health` `200`, `/demo` `200`, `POST /api/auth/demo` `200` |

## Remaining Limits

- Real Google OAuth consent, live mailbox access, and restricted-scope publication review require owner-supplied credentials and remain unverified live.
- Optional AI extraction providers (`openai`, `anthropic`, `gemini`) and external `Ask Alfred` calls are not tested live; deterministic local engines are verified with zero AI key.
- The Docker `worker` image reuses the `builder` stage (`2.44 GB`) for simplicity rather than shipping a separate trimmed runtime target.
- Account lifecycle features (password reset, email verification, MFA) and automatic cleanup of expired demo workspaces are not implemented.
- No `LICENSE` file has been added on the owner's behalf.
- Deferred refactors: splitting `src/app/app/[[...view]]/page.tsx` into separate App Router segments, modularizing `src/app/globals.css`, and migrating CSP away from `'unsafe-inline'`.
