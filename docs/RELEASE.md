# Release Notes — Frontend

## 2026-12-16 — Production readiness hardening

### Highlights

- **Next.js 16.5.2 upgrade:** React 19.3.1, Vitest 5.1.2, Node 22.12+ runtime, Turbopack production build; dependency audit clean (0 vulnerabilities in production and full trees).
- **Strict nonce CSP and security headers:** per-request nonce CSP in `src/proxy.ts`/`src/lib/security/csp.ts` with `'strict-dynamic'` and no `'unsafe-eval'`; HSTS, nosniff, frame deny, referrer, Permissions-Policy, COOP, CORP and cross-domain policy headers in `next.config.ts`; all routes dynamically rendered with nonce-tagged scripts. A narrow build loader replaces the SDK's optional Freighter `new Function` helper with native dynamic import.
- **Privacy-safe error monitoring:** sanitized same-origin `/api/client-errors` route plus global error listeners and route error boundary reference digest; Stellar keys, 64-hex hashes and control characters are redacted in runtime logs; third-party telemetry is not used.
- **Idempotent deployment resume:** interrupted multi-transaction setup is persisted with the created vault id and resumed from the wizard or `/vault/[id]` by re-reading chain state and submitting only missing transactions.
- **Responsive/UI hardening:** explicit `grid-cols-1` base tracks prevent mobile overflow from wide tables; async state in countdown, beneficiary discovery and deposit balance loading is derived/keyed without effect-driven reset races.
- **CI hardening:** verify workflow now runs `npm audit --audit-level=high` in addition to typecheck, lint, tests and production build.
- **Verification:** 23 test files / 216 tests passed (3 opt-in live tests skipped); Playwright Testnet E2E 2/2 passed on vault #16 with 14 confirmed transactions and 14/14 evidence checks; 36/36 responsive/accessibility smoke checks clean; fresh Vercel production deployment verified live with CSP/security headers, routes and diagnostic endpoint.

### Breaking/behavioral changes

- Root layout uses `await connection()` so all pages render dynamically for per-request CSP nonces; static page generation is no longer used for app routes.
- Client error reporting is enabled by default in `.env.production`/`.env.example` (`NEXT_PUBLIC_ENABLE_ERROR_REPORTING=true`); set `false` to disable.
- Partial setup failures now retain a resumable pending-setup marker; the wizard action reads **Resume setup** when a created vault's setup is incomplete.
- `npm` requires Node `>=22.12.0` (`.nvmrc` = `22`).

### Upgrade notes

- Run `npm install` (or `npm ci`; uses vendored SDK tarball) and `npm run verify`.
- Reconfigure hosting environment variables from the README deployment list; keep `NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false` in production and decide `NEXT_PUBLIC_ENABLE_ERROR_REPORTING` per policy.
- Changing any `NEXT_PUBLIC_*` value requires a rebuild/redeploy.
- Existing local overlay storage (`heirvault.vaults.v1`) remains compatible; no migration required.

## Earlier — Frontend transformation release

### Highlights

- **Official SDK everywhere:** all on-chain writes go through `heirvault-sdk` (`HeirVaultClient`), including owner withdraw and beneficiary add/update/remove management.
- **Complete owner operations:** withdraw remaining funds after cancellation, manage beneficiaries on-chain from `/beneficiaries`, top up, check in, cancel and activate.
- **Beneficiary and guardian journeys:** dashboard beneficiary assignment discovery via SDK index reads; shared vault-link guardian approval; claim flow shows eligibility and confirmation.
- **Honest transactions:** preflight network/config/wallet checks, simulate → sign → submit → confirm phases, confirmed hash only on success, partial deployment failure reports the created vault id and preserved hash.
- **Wallet robustness:** copy address, explorer link, session refresh, disconnect, persistent wrong-network warning.
- **Dashboard and transparency:** scoped vault listing, per-asset totals, guardian/claim metrics, recent activity, transaction history; public pages for how-it-works, security, FAQ, docs, privacy and terms.
- **Public verification:** wallet-free `/verify/[id]` chain-state view.
- **Testing and operations:** expanded component tests, Playwright real-browser Testnet lifecycle suite with evidence JSON, production build, CI with Node version file/cache/concurrency and manual Testnet E2E workflow.
- **Safer defaults:** `.env.example` disables development fixtures; README, architecture, compatibility, security and privacy docs updated.

### Breaking/behavioral changes

- Contract writes now require a configured contract id, connected wallet and matching network; otherwise the UI returns `not-configured`/preflight errors instead of attempting raw operations.
- New-vault deployment is explicitly presented as sequential wallet-signed transactions (create, beneficiaries, guardians, threshold, deposit), not a single transaction.
- Failed transaction copy no longer promises "nothing changed on-chain" because partial deployment can leave a created vault; the failure state includes the created vault id when known.
- `NEXT_PUBLIC_ENABLE_DEV_FIXTURES` default in `.env.example` is now `false`.

## Verification

See `FRONTEND_TEST_REPORT.md` for exact commands, unit/component/lint/typecheck/build results, and real Testnet Playwright evidence in `docs/frontend-e2e-evidence.json` and `docs/frontend-playwright-results.json`.
