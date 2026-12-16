# Frontend Test Report

## Environment

- Date: 2026-12-16
- Working repository: `HeirVault-app` only (contracts/SDK repositories untouched)
- Local runtime: Node.js `v24.22.2`, npm, Linux x64
- CI runtime target: Node.js from `.nvmrc` (`22`), `engines.node >=22.12.0`
- Framework/tooling: Next.js `16.5.2` (Turbopack), React `19.3.1`, TypeScript strict, ESLint 9, Vitest `5.1.2`, Playwright `1.66`
- Network target for browser E2E: Stellar Testnet (`Test SDF Network ; September 2015`), verified contract `CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS`

## Static, build and dependency checks

| Check | Command | Result |
|---|---|---|
| TypeScript strict typecheck | `npm run typecheck` (`tsc --noEmit`) | Passed, 0 errors |
| ESLint | `npm run lint` (`eslint .`) | Passed, 0 errors/warnings |
| Production build | `npm run build` (Next.js 16.5.2 Turbopack) | Passed; 16 routes, all dynamic (`ƒ`) for per-request CSP nonce rendering; proxy middleware active |
| Dependency audit (high gate) | `npm audit --audit-level=high` | Passed: 0 vulnerabilities |
| Production dependency audit | `npm audit --omit=dev` | Passed: 0 vulnerabilities |
| Lockfile/install compatibility | `npm ci --dry-run --ignore-scripts` | Passed (`up to date in 1s`) |

The Next.js 16 build completed cleanly with no non-fatal warnings reported. It compiled in 3.2 s, type-checked in 6.2 s and generated 14/14 page-generation outputs in 250 ms.

## Unit and component tests

Command: `npm test` (`vitest run`, Vitest 5.1.2, jsdom + React Testing Library).

Result: **23 test files passed; 216 tests passed, 3 skipped, 219 total** in ~22 s.

| Test file | Tests |
|---|---|
| `src/app/api/client-errors/route.test.ts` | 3 passed |
| `src/components/beneficiaries/BeneficiaryManager.test.tsx` | 3 passed |
| `src/components/vault/WithdrawPanel.test.tsx` | 3 passed |
| `src/components/vault/DepositForm.test.tsx` | 2 passed |
| `src/components/vault/PendingSetupPanel.test.tsx` | 2 passed |
| `src/components/claims/ClaimPanel.test.tsx` | 2 passed |
| `src/components/vault/CheckInPanel.test.tsx` | 2 passed |
| `src/components/dashboard/DashboardStats.test.tsx` | 1 passed |
| `src/lib/stellar/contract-abi.test.ts` | 20 tests, 2 skipped (opt-in live RPC checks) |
| `src/lib/format.test.ts` | 17 passed |
| `src/hooks/useCountdown.test.tsx` | 6 passed |
| `src/lib/vault/strkey.test.ts` | 16 passed |
| `src/lib/vault/validation.test.ts` | 36 passed |
| `src/lib/vault/calculations.test.ts` | 37 passed |
| `src/lib/vault/deployment.test.ts` | 6 passed |
| `src/lib/stellar/contract-decode.test.ts` | 28 passed |
| `src/lib/stellar/explorer.test.ts` | 9 passed |
| `src/lib/stellar/network.test.ts` | 9 passed |
| `src/lib/stellar/testnet-e2e.test.ts` | 3 tests, 1 skipped (opt-in `HEIRVAULT_E2E=1` live read) |
| `src/lib/security/csp.test.ts` | 4 passed |
| `src/lib/monitoring.test.ts` | 4 passed |
| `src/hooks/vaultCache.test.ts` | 3 passed |
| `src/lib/cn.test.ts` | 3 passed |

Skipped tests are explicitly opt-in network/live-RPC checks and are documented in the source. No React `act(...)` stderr warnings were emitted in this run.

## Real-browser Testnet E2E

Command: `npm run test:e2e` (Playwright 1.66, Chromium, production build served locally with documented Testnet env under strict CSP). The suite funds six ephemeral independent actors via Friendbot and drives the real app and contract on Stellar Testnet through a protocol-level Freighter shim.

Result: **2/2 tests passed in 2.4 minutes** (143200.756 ms total; expected 2, unexpected 0, flaky 0), started `2026-12-16T00:26:49.444Z`.

- Test 1: `full 9-step vault lifecycle on Stellar Testnet with independent owner, guardian, keeper and beneficiary actors` — passed (121.0 s). Created on-chain vault **#16**; 14 real Testnet transactions signed and confirmed; final on-chain status `Completed`, vault balance `0 XLM`, total claimed `25 XLM`.
- Test 2: `wrong-network wallet is warned and blocked from signing` — passed (9.6 s). Wrong-network banner shown persistently and write preflight blocked the check-in transaction (`Transaction failed`), with no signature submission.
- Evidence files: `docs/frontend-e2e-evidence.json` and `docs/frontend-playwright-results.json` (evidence recorded `2026-12-16T00:29:12.272Z`).
- Verified roles: owner `GB7V5…SHGS`, heir A `GBVYQU…O2CRB`, heir B `GBTEHE…IH27`, guardian 1 `GCWBTW…E5UWE`, guardian 2 `GDEDVT…ZJAM`, keeper `GDQKOQ…6GP` (full addresses in evidence JSON).

### Evidence checks (14/14 passed)

| Check | Expected | Actual | Result |
|---|---|---|---|
| wizard created on-chain vault id | True | True | Pass |
| initial wizard deposit succeeded | True | True | Pass |
| rejected signature did not create a transaction | 7 | 7 | Pass |
| premature activation left vault active | True | True | Pass |
| vault activated on-chain before claims | Activated | Activated | Pass |
| vault balance before claims | 250000000 | 250000000 | Pass |
| final vault status | Completed | Completed | Pass |
| final vault balance | 0 | 0 | Pass |
| final total claimed | 250000000 | 250000000 | Pass |
| heir A balance delta within entitlement net of fee | True | True | Pass |
| heir B balance delta within entitlement net of fee | True | True | Pass |
| heir A claimed amount | 175000000 | 175000000 | Pass |
| heir B claimed amount | 75000000 | 75000000 | Pass |
| browser page errors | 0 | 0 | Pass |

### Negative scenarios recorded (5)

- **wizard rejects unallocated shares:** expected `Allocations must total exactly 100%`; observed `Total must equal 100% — Allocations currently total 70% of 100%. The vault cannot be created until the shares sum to exactly 100%.`
- **wallet signature rejection surfaces honestly:** expected `Signature rejected; no balance change`; observed `UI showed 'Signature rejected' and balance remained 20 XLM`.
- **activation before guardian threshold is rejected:** expected `Contract rejects with NotEligible (#34)`; observed `Transaction failed`.
- **beneficiary cannot claim before activation:** expected `Claim disabled, status Not yet eligible`; observed `Claim assets button disabled and status badge Not yet eligible`.
- **wrong network wallet refuses to submit:** expected `UI warns about wrong network and blocks transaction`; observed `Transaction failed`.

### Signed Testnet transactions (14)

| # | Role | Method | Transaction hash |
|---|---|---|---|
| 1 | `owner` | `create_vault` | `022c50297c04e02dbeb78c65c33be2f23cb5cb702bf19b289bdce4310fe2f131` |
| 2 | `owner` | `add_beneficiary` | `8071ea5a6fc1df0a72fa4588d4810f0169d05074f02aeda27e82cdb16beb553c` |
| 3 | `owner` | `add_beneficiary` | `87e54d74e07e6a3596a5ed0516c453a11647b4c4094bb6aa52e6595cd473726b` |
| 4 | `owner` | `add_guardian` | `b1005a0cb3a88756b4b10e40f10d8c3782a2cd160100846d45f14846caf556a3` |
| 5 | `owner` | `add_guardian` | `21d2dadc0422ed2ab9d5221b906f4ba902b6dc125d2295447cf47f61df9b1dc9` |
| 6 | `owner` | `set_guardian_threshold` | `5772b30f55f7dc9bb1a5439e0a6df47ae6493d6e28e73e5b24011f2cf2366b27` |
| 7 | `owner` | `deposit` | `5ae72f4a27dd22b1cf2a38ae920d61b10eaec3fc737700224d1749a0e9ce4a8d` |
| 8 | `owner` | `deposit` | `92ff3e71374893f600ec330e2afce58c36c7ce3c865b67198caf4f6472a154bd` |
| 9 | `owner` | `check_in` | `bfe3b4f77f8cb4f7e325a1af50c51941b1d8e1fd556632b371be426cb706bc89` |
| 10 | `guardian_1` | `guardian_approve` | `b722d3520471a012ff53b5dc36c87476dccba4b6a83b0065dc78d17961a9b494` |
| 11 | `guardian_2` | `guardian_approve` | `1728c24c8e04459ceaa962803e4e6980303fe3253878611e2ecac65730b62bcc` |
| 12 | `keeper` | `activate_vault` | `a01460c8ec3a31f93bf40b3211592096562a7facf7a6e9d15676af4ad21ee4a0` |
| 13 | `heir_a` | `claim` | `c99aeb1bc42da97ee2cf4928444b0c5e147e35c71d3a9ba3f57efad5cbccec14` |
| 14 | `heir_b` | `claim` | `5cbd7c84febb859c5877bccffb4b1187e65c24e48002bc8f0df8184dd5a896d7` |

### Final balances (base units, 7 decimals)

- Heir A: before `100000000000`, after `100174990704`, delta `174990704`, claimed `175000000`
- Heir B: before `100000000000`, after `100074990349`, delta `74990349`, claimed `75000000`
- Net deltas are claim entitlement minus each beneficiary's Stellar network fee.

## Responsive, accessibility and runtime checks

After the production build, a Chromium Playwright smoke check loaded **12 routes** (`/`, `/how-it-works`, `/security`, `/faq`, `/docs`, `/privacy`, `/terms`, `/verify`, `/dashboard`, `/verify/13`, `/vault/16`, `/inherit/16`) at 3 viewports — mobile 375×812, tablet 768×1024, desktop 1440×900 — for **36 page/viewport checks**.

The initial run of the expanded dynamic-route check found mobile horizontal overflow of 261 px on `/vault/16` and `/inherit/16` caused by responsive grids defaulting to an `auto` track whose min-content was widened by the beneficiary table. Fixed by adding explicit `grid-cols-1` (`minmax(0, 1fr)`) base tracks across the app's responsive grids.

Final run results:

- Horizontal overflow greater than 1 px: **0/36**
- Uncaught browser page errors and console errors: **0**
- Exactly one `<h1>` and one `<main>` per page: **36/36**
- `lang="en"` present: **36/36**
- Buttons without accessible text/name: **0**; form fields without labels: **0**
- Skip link present on every page and focused by the first `Tab` press: **36/36**

Additional local production runtime checks:

- CSP response header includes a per-request nonce with `script-src 'self' 'nonce-…' 'strict-dynamic'`, no `'unsafe-eval'`, and Testnet RPC/Horizon in `connect-src`; rendered script tags carry the matching nonce.
- Security headers present: HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP, CORP, `X-Permitted-Cross-Domain-Policies`.
- `POST /api/client-errors` same-origin returned 204 and logged a sanitized entry (`Boom [redacted-key] tx [redacted-hash]`); cross-origin returned 403.

## Build route output

Next.js 16.5.2 build output:

| Route | Rendering |
|---|---|
| `/` | Dynamic (`ƒ`) |
| `/_not-found` | Dynamic (`ƒ`) |
| `/api/client-errors` | Dynamic (`ƒ`) |
| `/beneficiaries` | Dynamic (`ƒ`) |
| `/dashboard` | Dynamic (`ƒ`) |
| `/docs` | Dynamic (`ƒ`) |
| `/faq` | Dynamic (`ƒ`) |
| `/how-it-works` | Dynamic (`ƒ`) |
| `/inherit/[id]` | Dynamic (`ƒ`) |
| `/privacy` | Dynamic (`ƒ`) |
| `/security` | Dynamic (`ƒ`) |
| `/terms` | Dynamic (`ƒ`) |
| `/vault/[id]` | Dynamic (`ƒ`) |
| `/vault/new` | Dynamic (`ƒ`) |
| `/verify` | Dynamic (`ƒ`) |
| `/verify/[id]` | Dynamic (`ƒ`) |
| Proxy (Middleware) | Active |

All pages are dynamically rendered so Next.js can attach the per-request CSP nonce to bootstrap scripts. No route-size figures are printed by the Next.js 16 build output.

## Live production verification

After pushing commits `e59cce7..935223b`, Vercel Git integration deployed a fresh production build at `https://heir-vault-app.vercel.app` (verified 2026-12-16):

- HTTP 200 with per-request nonce CSP and HSTS/security headers; `Server: Vercel`.
- `/`, `/verify/16`, `/vault/16` and `/inherit/16` all returned 200; browser checks reported zero page/console errors, vault #16 rendered `Completed` on verify/vault/inherit pages, and mobile (375 px) overflow was 0 on all checked routes.
- Live `POST /api/client-errors` returned 204 for same-origin and 403 for cross-origin.

## Failed scenarios and fixes during verification

Issues discovered by running verification/E2E and fixed at the root cause:

1. **Strict CSP blocked SDK `new Function` helper** used for optional Freighter dynamic import, breaking hydration. Added `tools/heirvault-sdk-csp-loader.cjs` and Turbopack/webpack rules to rewrite only that helper to native dynamic import; no SDK edit and no `'unsafe-eval'`.
2. **Static rendering omitted per-request CSP nonces.** Root layout now awaits `connection()` so all pages render dynamically with nonce-tagged scripts.
3. **Guardian approval dialog detached during vault detail load.** `useVault` repository refresh cleared explicitly fetched shared vaults when wallet state changed; removed the reset so `mergeFetchedVaults` retains guardian/beneficiary shared vaults.
4. **DepositForm React `act(...)` warning for non-owner.** Balance RPC lookup was scheduled for non-owners; now gated to the vault owner, eliminating the async state warning.
5. **Mobile overflow on `/vault/16` and `/inherit/16`.** Responsive grids without explicit base columns expanded to table min-content; added `grid-cols-1` across responsive grids and re-ran 36/36 checks clean.
6. **Permissions-Policy console warning** for obsolete `interest-cohort`; removed from `next.config.ts`.
7. Earlier fixes retained: page-object decoding, activation status honesty, shared-vault merge, stale config cleanup.

## Known warnings / residual test gaps

- Local machine used Node 24; CI pins Node 22 via `.nvmrc`/`setup-node`. Application code targets Node `>=22.12.0`.
- E2E covers the end-to-end Testnet lifecycle and wrong-network blocking; it is network-dependent and run manually in CI via `workflow_dispatch`.
- No automated axe/Lighthouse audit or cross-browser (Firefox/Safari) matrix is included; accessibility/responsive evidence is semantic markup, keyboard/focus handling in components and the 36-check Chromium smoke suite.
