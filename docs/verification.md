# Verification

Upgraded and verified locally on **2026-12-23**, using Windows, Node 24, PostgreSQL 18, and Chromium. Existing data and migrations were preserved; no external deployment was performed.

| Check                                 | Result                                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Prisma config (`prisma.config.ts`)    | Passed; zero deprecation warnings, additive migration `202612230001_utility_belt` applied                        |
| Vitest config (`vitest.config.mts`)   | Passed; zero ESM/CommonJS config warnings                                                                        |
| TypeScript (`npm run typecheck`)      | Passed (0 errors)                                                                                                |
| ESLint (`npm run lint`)               | Passed (0 errors, 0 warnings)                                                                                    |
| Prettier (`npm run format:check`)     | Passed; all matched files formatted                                                                              |
| Vitest unit + PostgreSQL integration  | **57 tests passed** across eight files (**46 unit**, **11 integration**)                                         |
| Production build (`npm run build`)    | Passed with `NODE_USE_SYSTEM_CA=1`; standalone bundle + self-hosted **Oswald**, **DM Sans**, **JetBrains Mono**  |
| Production Chromium workflows (`e2e`) | **4/4 suites passed** (`case-management`, `flows`, `gmail`, `presentation`)                                      |
| Themes & operating modes              | Verified Batcave, Wayne Manor, Gotham Noir, Beyond, Detective Vision, Stealth Mode (zero leaks + reload persist) |
| Responsive viewports                  | Verified 390px mobile (9 routes × 2 themes), 768px tablet, and 1440px desktop with zero horizontal overflow      |
| Keyboard and accessibility checks     | Ctrl+K, dialog focus containment/Escape, typing-safe Easter egg, reduced motion, primary-button contrast >= 4.5  |
| Intentional gallery                   | All nine screenshots refreshed and visually inspected via `npm run screenshots`                                  |
| Local documentation links/images      | Checked with `npm run docs:check` (23 links/images verified)                                                     |

## Remaining Limits

- Real Google consent, live mailbox access, and restricted-scope publication approval require deployment-specific credentials and remain unverified live.
- Optional AI extraction providers (`openai`, `anthropic`, `gemini`) and external `Ask Alfred` calls are not tested live; deterministic local engines are fully verified with zero AI key.
- Docker is unavailable on this machine; the updated `Dockerfile` and `compose.yaml` remain unexecuted locally.
- No `LICENSE` file has been added on the owner's behalf.
- Deferred deeper refactors: splitting `src/app/app/[[...view]]/page.tsx` into separate App Router segments, modularizing `src/app/globals.css`, and migrating CSP away from `'unsafe-inline'`.
