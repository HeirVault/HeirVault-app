# Frontend Deployment Report

## Scope

Deployment configuration and verification for `HeirVault-app` only. No contract or SDK repository files were changed or deployed.

## Build verification

- Command: `npm run build` with committed public Testnet defaults in `.env.production` (`NEXT_PUBLIC_STELLAR_NETWORK=testnet`, verified contract `CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS`, native XLM SAC, `NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false`, `NEXT_PUBLIC_ENABLE_ERROR_REPORTING=true`).
- Result: passed. **Next.js `16.5.2` (Turbopack)** compiled successfully; TypeScript passed; all 16 routes are dynamic (`ƒ`) for per-request CSP nonce rendering, including `/api/client-errors`; Next.js 16 proxy middleware is active.
- Lockfile/install: `npm ci --dry-run --ignore-scripts` reports `up to date`; `heirvault-sdk` resolves from the vendored tarball `vendor/heirvault-sdk-0.1.0.tgz`, so Vercel/CI builds need no GitHub package credentials.
- Local production serve: `npm run start -- --port 3111` served the build. The responsive/runtime smoke check loaded 12 routes at 3 viewports (36 checks) with zero page/console errors, zero horizontal overflow, valid landmarks/labels and first-Tab skip-link focus.
- Local security runtime check: response includes strict per-request nonce CSP (`script-src 'self' 'nonce-…' 'strict-dynamic'`, no `'unsafe-eval'`, `connect-src` limited to self + Testnet RPC/Horizon) and all configured security headers; script tags carry the matching nonce. `POST /api/client-errors` same-origin returned 204 with sanitized `[heirvault-client-error]` runtime log entry; cross-origin returned 403.

## Required production environment variables

Set in the hosting provider (Vercel Project Settings → Environment Variables) before building; provider values override the committed public defaults in `.env.production`, which mirror the verified Testnet configuration for deployments built without dashboard vars:

```env
NEXT_PUBLIC_STELLAR_NETWORK=testnet
NEXT_PUBLIC_STELLAR_RPC_URL=https://soroban-testnet.stellar.org
NEXT_PUBLIC_STELLAR_HORIZON_URL=https://horizon-testnet.stellar.org
NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE=
NEXT_PUBLIC_HEIRVAULT_CONTRACT_ID=CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS
NEXT_PUBLIC_USDC_CONTRACT_ID=CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
NEXT_PUBLIC_USDC_SYMBOL=XLM
NEXT_PUBLIC_USDC_DECIMALS=7
NEXT_PUBLIC_EXPLORER_BASE_URL=https://stellar.expert/explorer/testnet
NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false
NEXT_PUBLIC_ENABLE_ERROR_REPORTING=true
```

All variables are public build-time `NEXT_PUBLIC_*` configuration; testnet contract/passphrase are public identifiers. Never add secrets, private keys or seed phrases. Values are inlined at build time, so changing them requires a rebuild/redeploy. `.env.production` intentionally contains only public defaults and no secret values.

## Hosting configuration (Vercel)

- No `vercel.json` is present; deployment relies on Vercel's Next.js preset detecting Next.js 16 from `package.json` and `package-lock.json`.
- Node.js runtime: `.nvmrc` pins `22`; `package.json` declares `engines.node >=22.12.0`.
- Build command: `npm run build`; output: `.next`; install: `npm ci` (vendored SDK tarball).
- Existing project name from repository history: `heir-vault-app`; production URL `https://heir-vault-app.vercel.app`.
- **Fresh live deployment verification on 2026-12-16:** pushed commits `e59cce7..935223b` to `main`; Vercel Git integration deployed the new build to Production. Live checks against `https://heir-vault-app.vercel.app` confirmed:
  - HTTP 200 with `Content-Security-Policy` containing a per-request nonce, `'strict-dynamic'` and no `'unsafe-eval'`; HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, COOP, CORP and `X-Permitted-Cross-Domain-Policies` headers present; `Server: Vercel`.
  - `/`, `/verify/16`, `/vault/16` and `/inherit/16` return HTTP 200. Real-browser Playwright checks against the live URL reported zero page/console errors; `/verify/16`, `/vault/16` and `/inherit/16` render vault #16 as `Completed` from chain, and mobile (375 px) overflow is 0 on all checked routes.
  - `POST /api/client-errors` returned 204 for same-origin and 403 for cross-origin on the deployed URL.
- Vercel CLI/API authentication was not available in this environment (`vercel whoami` logged out; no token env/config), so Vercel project-level environment variables could not be written through the API. Configuration is supplied by the committed public `.env.production` defaults (all `NEXT_PUBLIC_*`, no secrets). Setting the same variables in Vercel Project Settings remains the override path if provider-side configuration is preferred.
- Rollback: use Vercel's instant rollback/promote to the previous deployment (or revert the offending commit and redeploy). Frontend rollback does not alter Soroban contract state; no database migrations are involved.

## CI / GitHub Actions

`.github/workflows/ci.yml`:

- `verify` job on pushes to `main`, pull requests and manual dispatch: Node from `.nvmrc` (22) with npm cache, `npm ci`, `npm audit --audit-level=high`, typecheck, lint, unit/component tests, production build with `NEXT_TELEMETRY_DISABLED=1`; workflow-level `contents: read`; concurrency cancellation enabled.
- `e2e-testnet` job on manual `workflow_dispatch` only (network/Friendbot dependent): installs Chromium, runs `npm run test:e2e`, and uploads `docs/frontend-e2e-evidence.json`, `docs/frontend-playwright-results.json` and `test-results/` as an artifact even on failure. Timeout 15 minutes.

No CI workflow was weakened to get a green result; local verification used the same commands and the dependency audit now runs in CI.

## Failure visibility and monitoring

- Build/deploy failures are visible in Vercel/CI logs.
- In-app transaction failures are explicit (`Transaction failed`, `Signature rejected`, contract error messages) and never show success without a confirmed hash; partial wizard failures report the created vault id/hash and can be resumed idempotently from the wizard or `/vault/[id]`.
- Client runtime errors are reported by `ClientErrorMonitor` and the route error boundary through `src/lib/monitoring.ts` to same-origin `/api/client-errors`, which validates requests and logs sanitized `[heirvault-client-error]` JSON entries to Vercel Runtime Logs. Stellar keys (56-char `G`/`C`/`S`), 64-hex hashes and control characters are redacted; messages/paths are truncated; no stack traces or wallet data are sent. Ordinary users see only a reference digest.
- `NEXT_PUBLIC_ENABLE_ERROR_REPORTING=true` enables reporting; set to `false` to disable. No third-party telemetry/Sentry service is configured. Configure Vercel log drains/alerts if operational alert routing is required.

## Security headers / CDN

Security controls are implemented in the application and verified live:

- `src/proxy.ts` + `src/lib/security/csp.ts` generate a per-request nonce and build the CSP; root layout uses `await connection()` so all pages render dynamically with nonce-tagged scripts.
- `next.config.ts` sets `reactStrictMode`, disables `x-powered-by`, defines HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP, CORP and `X-Permitted-Cross-Domain-Policies`, and applies the SDK CSP build loader (`tools/heirvault-sdk-csp-loader.cjs`).
- `NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false` is set in production defaults; see [FRONTEND_SECURITY_REVIEW.md](FRONTEND_SECURITY_REVIEW.md).

## Deployment status summary

| Item | Status |
|---|---|
| Production build | Passed (local, configured Testnet env; Next.js 16.5.2) |
| Environment variables documented | Yes (`.env.example`, `.env.production`, README, this report) |
| Correct network/contract defaults | Yes for build/tests and live Vercel deployment (via committed public `.env.production` defaults) |
| SDK version compatible | Yes (`heirvault-sdk` 0.1.0 vendored, ABI/decode tests + Testnet E2E pass, CSP loader applied) |
| Dev fixtures disabled in production config | Yes (`NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false`) |
| No secrets exposed | Yes (public `NEXT_PUBLIC_*` only; working tree scanned) |
| CI verify workflow | Configured, includes dependency audit; commands verified locally |
| Security headers / CSP | Configured and verified live on Vercel (nonce CSP, strict headers) |
| Error monitoring | Configured (sanitized same-origin `/api/client-errors` -> Vercel Runtime Logs; live 204/403 verified) |
| Live Vercel production deployment | **Live and verified from commit `935223b`** (CSP/headers, routes `/` `/verify/16` `/vault/16` `/inherit/16`, browser zero errors, vault #16 `Completed`, mobile overflow 0, diagnostic endpoint 204/403) |
| Vercel project env vars | Not set via API (CLI/API auth unavailable); `.env.production` public defaults active; set dashboard/CLI vars to override |
| Rollback path | Vercel deployment promote/rollback; git revert and redeploy |
