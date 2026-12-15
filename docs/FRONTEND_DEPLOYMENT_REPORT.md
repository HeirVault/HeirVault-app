# Frontend Deployment Report

## Scope

Deployment configuration and verification for `HeirVault-app` only. No contract or SDK repository files were changed or deployed.

## Build verification

- Command: `npm run build` with the documented Testnet variables loaded from `.env.example` (`NEXT_PUBLIC_STELLAR_NETWORK=testnet`, verified contract `CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS`, native XLM SAC, `NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false`).
- Result: passed. Next.js `15.5.31` compiled in ~20 s, generated 14/14 static pages, produced the route table recorded in [FRONTEND_TEST_REPORT.md](FRONTEND_TEST_REPORT.md).
- Non-fatal warnings: webpack emits dynamic `require` warnings from `sodium-native`/`require-addon` inside the transitive Stellar SDK dependency; they do not fail build or runtime.
- Lockfile/install: `npm ci --dry-run --ignore-scripts` reports `up to date`; `heirvault-sdk` resolves from the vendored tarball `vendor/heirvault-sdk-0.1.0.tgz`, so Vercel/CI builds need no GitHub package credentials.
- Local production serve: `npm run start -- --port 3106` served the build; the responsive/runtime check loaded 9 routes at 3 viewports (27 checks) with zero page errors and zero horizontal overflow.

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
```

All variables are public build-time `NEXT_PUBLIC_*` configuration; testnet contract/passphrase are public identifiers. Never add secrets, private keys or seed phrases. Values are inlined at build time, so changing them requires a rebuild/redeploy.

## Hosting configuration (Vercel)

- No `vercel.json` is present; deployment relies on Vercel's Next.js preset detecting Next.js 15 from `package.json` and `package-lock.json`.
- Node.js runtime: `.nvmrc` pins `20`; `package.json` declares `engines.node >=20`.
- Build command: `npm run build`; output: `.next`; install: `npm ci` (vendored SDK tarball).
- Existing project name from repository history: `heir-vault-app`; historical production URL `https://heir-vault-app.vercel.app`.
- **Live deployment verification on 2026-12-15:** pushed commits `799a244` and `878c98a` to `main`; Vercel Git integration deployed them to Production. Deployment from `878c98a` completed successfully (`https://vercel.com/adelakunoluwaseyi1996-8385/heir-vault-app/5Mts97PVfcNaSTtbiv6rNHr4DDBS`). Live check of `https://heir-vault-app.vercel.app`: HTTP 200 with HSTS header; `/` shows `Connected to Stellar Testnet` and `Contract: CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS`; `/verify` returns 200; Playwright against live `/` and `/verify/13` returned 200, rendered vault #13 as `Completed` from chain, and reported zero page errors.
- Vercel CLI/API authentication was not available in this environment (`vercel whoami` logged out; no token env/config), so Vercel project-level environment variables could not be written through the API. Configuration is supplied by the committed public `.env.production` defaults (all `NEXT_PUBLIC_*`, no secrets). Setting the same variables in Vercel Project Settings remains the override path if provider-side configuration is preferred.
- Rollback: use Vercel's instant rollback/promote to the previous deployment (or revert the offending commit and redeploy).

## CI / GitHub Actions

`.github/workflows/ci.yml`:

- `verify` job on pushes to `main`, pull requests and manual dispatch: Node from `.nvmrc` with npm cache, `npm ci`, typecheck, lint, unit tests, production build with `NEXT_TELEMETRY_DISABLED=1`; workflow-level `contents: read`; concurrency cancellation enabled.
- `e2e-testnet` job on manual `workflow_dispatch` only (network/Friendbot dependent): installs Chromium, runs `npm run test:e2e`, and uploads `docs/frontend-e2e-evidence.json`, `docs/frontend-playwright-results.json` and `test-results/` as an artifact even on failure. Timeout 15 minutes.

No CI workflow was weakened to get a green result; local verification used the same commands.

## Failure visibility and monitoring

- Build/deploy failures are visible in Vercel/CI logs.
- In-app transaction failures are explicit (`Transaction failed`, `Signature rejected`, contract error messages) and never show success without a confirmed hash; partial wizard failures report the created vault id and preserve the confirmed creation hash.
- No application error-monitoring/telemetry service (for example Sentry) is configured or permitted by the current privacy stance; this is documented as a production-readiness limitation. No secrets or wallet data are sent to third parties.

## Security headers / CDN

`next.config.ts` enables `reactStrictMode`, disables `x-powered-by`, and restricts ESLint to `src`. It does not configure a full CSP/HSTS/Referrer-Policy/frame-ancestors policy because Next.js inline bootstrap scripts require nonce/hash handling. Configure these at Vercel/CDN/edge level before production launch; see [FRONTEND_SECURITY_REVIEW.md](FRONTEND_SECURITY_REVIEW.md).

## Deployment status summary

| Item | Status |
|---|---|
| Production build | Passed (local, configured Testnet env) |
| Environment variables documented | Yes (`.env.example`, README, this report) |
| Correct network/contract defaults | Yes for build/tests and live Vercel deployment (via committed public `.env.production` defaults) |
| SDK version compatible | Yes (`heirvault-sdk` 0.1.0 vendored, ABI/decode tests + Testnet E2E pass) |
| Dev fixtures disabled in production config | Yes (`NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false`) |
| No secrets exposed | Yes (public `NEXT_PUBLIC_*` only; working tree scanned) |
| CI verify workflow | Configured, commands verified locally |
| Live Vercel production deployment | **Live and verified configured** (commit `878c98a`; `/` and `/verify/13` checked, contract id shown, vault #13 `Completed`, zero page errors) |
| Vercel project env vars | Not set via API (CLI/API auth unavailable); `.env.production` public defaults active; set dashboard/CLI vars to override |
| Error monitoring | Not configured (documented limitation) |
| Rollback path | Vercel deployment promote/rollback; git revert |
