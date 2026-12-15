# Frontend Test Report

## Environment

- Date: 2026-12-15
- Working repository: `HeirVault-app` only (contracts/SDK repositories untouched)
- Local runtime: Node.js `v24.22.2`, npm, Linux x64
- CI runtime target: Node.js from `.nvmrc` (`20`), `engines.node >=20`
- Network target for browser E2E: Stellar Testnet (`Test SDF Network ; September 2015`), verified contract `CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS`

## Static and build checks

| Check | Command | Result |
|---|---|---|
| TypeScript strict typecheck | `npm run typecheck` (`tsc --noEmit`) | Passed, 0 errors |
| ESLint | `npm run lint` (`eslint .`) | Passed, 0 errors/warnings |
| Production build | `npm run build` (Next.js 15.5.31) | Passed; 14/14 static pages generated; route sizes below |
| Dependency tree install compatibility | `npm ci --dry-run --ignore-scripts` | Passed (`up to date in 1s`) |

The build emits non-fatal webpack warnings from `sodium-native`/`require-addon` inside `@stellar/stellar-sdk` about dynamic `require` usage (import traced through `heirvault-sdk` → `useVault`). These do not fail compilation or runtime and come from the transitive SDK dependency.

## Unit and component tests

Command: `npm test` (`vitest run`, Vitest 3.2.7, jsdom + React Testing Library).

Result: **18 test files passed; 197 tests passed, 3 skipped, 200 total** in ~22.5 s.

| Test file | Tests |
|---|---|
| `src/components/beneficiaries/BeneficiaryManager.test.tsx` | 3 passed |
| `src/components/vault/WithdrawPanel.test.tsx` | 3 passed |
| `src/components/vault/DepositForm.test.tsx` | 2 passed |
| `src/components/claims/ClaimPanel.test.tsx` | 2 passed |
| `src/components/vault/CheckInPanel.test.tsx` | 2 passed |
| `src/components/dashboard/DashboardStats.test.tsx` | 1 passed |
| `src/lib/stellar/contract-abi.test.ts` | 20 tests, 2 skipped (opt-in live RPC checks) |
| `src/lib/format.test.ts` | 17 passed |
| `src/hooks/useCountdown.test.tsx` | 6 passed |
| `src/lib/vault/strkey.test.ts` | 16 passed |
| `src/lib/vault/validation.test.ts` | 36 passed |
| `src/lib/stellar/contract-decode.test.ts` | 28 passed |
| `src/lib/stellar/explorer.test.ts` | 9 passed |
| `src/lib/vault/calculations.test.ts` | 37 passed |
| `src/lib/stellar/network.test.ts` | 9 passed |
| `src/lib/stellar/testnet-e2e.test.ts` | 3 tests, 1 skipped (opt-in `HEIRVAULT_E2E=1` live read) |
| `src/hooks/vaultCache.test.ts` | 3 passed |
| `src/lib/cn.test.ts` | 3 passed |

Skipped tests are explicitly opt-in network/live-RPC checks and are documented in the source. `DepositForm.test.tsx` prints one non-failing React `act(...)` stderr warning during test cleanup; assertions pass.

## Real-browser Testnet E2E

Command: `npm run test:e2e` (Playwright 1.66, Chromium, production build served locally). The suite funds six ephemeral independent actors via Friendbot and drives the real app and contract on Stellar Testnet through a protocol-level Freighter shim.

Command: `npm run test:e2e` (Playwright 1.66, Chromium, production build served locally with documented Testnet env). The suite funds six ephemeral independent actors via Friendbot and drives the real app and contract on Stellar Testnet through a protocol-level Freighter shim.

Result: **2/2 tests passed in 3.2 minutes** (192310.302 ms total; expected 2, unexpected 0, flaky 0).

- Test 1: `full 9-step vault lifecycle on Stellar Testnet with independent owner, guardian, keeper and beneficiary actors` — passed (2.2 m). Created on-chain vault **#13**; 14 real Testnet transactions signed and confirmed; final on-chain status `Completed`, vault balance `0 XLM`, total claimed `25 XLM`.
- Test 2: `wrong-network wallet is warned and blocked from signing` — passed (9.6 s). Wrong-network banner shown persistently and write preflight blocked the check-in transaction (`Transaction failed`), with no signature submission.
- Evidence files: `docs/frontend-e2e-evidence.json` and `docs/frontend-playwright-results.json` (recorded `2026-12-15T23:32:32.083Z`).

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

- **wizard rejects unallocated shares:** expected `Allocations must total exactly 100%`; observed `Total must equal 100%

Allocations currently total 70% of 100%. The vault cannot be created until the shares sum to exactly 100%.`.
- **wallet signature rejection surfaces honestly:** expected `Signature rejected; no balance change`; observed `UI showed 'Signature rejected' and balance remained 20 XLM`.
- **activation before guardian threshold is rejected:** expected `Contract rejects with NotEligible (#34)`; observed `Transaction failed`.
- **beneficiary cannot claim before activation:** expected `Claim disabled, status Not yet eligible`; observed `Claim assets button disabled and status badge Not yet eligible`.
- **wrong network wallet refuses to submit:** expected `UI warns about wrong network and blocks transaction`; observed `Transaction failed`.

### Signed Testnet transactions (14)

| # | Role | Method | Transaction hash |
|---|---|---|---|
| 1 | `owner` | `create_vault` | `55c572c69bd665cdf0c5279d15f7af0c939270d3796977779a8101ae7c386c06` |
| 2 | `owner` | `add_beneficiary` | `37122de84fc92af2b82685519abc740685750a85950c6d5fac1a48105503b2d2` |
| 3 | `owner` | `add_beneficiary` | `5bdd6753999b04c1f8afdaf2b4c8534a8ff70ac7d95582c9450c567635428806` |
| 4 | `owner` | `add_guardian` | `bf2e79e13402b81c77b4f98a99a53057f36b8b00c58fadcdfcc8fc0ae438b97b` |
| 5 | `owner` | `add_guardian` | `fd97ca2616ee19688e8a22f3ba3af34ec0960fb2b7cd3998b266f872d6dcbd2e` |
| 6 | `owner` | `set_guardian_threshold` | `dc0739bc8c0e8ff2f105e7ebb00c26643e89197ecdf142e12f73c08cadcd57ac` |
| 7 | `owner` | `deposit` | `968c4b77b9a933cbce8deb866fe781c6771dc6a81931aa7e346487ee16267b72` |
| 8 | `owner` | `deposit` | `e98ac1b9438390a786ea6c9482e54a176112a5278a32015b92ab7691a27dfeff` |
| 9 | `owner` | `check_in` | `6a7cbdbc7fe3db66591314a8034c89f63a1bdacb9dd49101ef9bcc16b06b3654` |
| 10 | `guardian_1` | `guardian_approve` | `b921c3e5a12f89e9677995b3c85a033c739a8b60987e0e688c929e3f8445c9f1` |
| 11 | `guardian_2` | `guardian_approve` | `c51941a4abb2b19f63bbc50de9da29f7223127d9b0c31df56c9bddcd8248ea9b` |
| 12 | `keeper` | `activate_vault` | `29eb6df19aaf201f6411a767068600d50fd75969ae57acc389a9a94117c2670f` |
| 13 | `heir_a` | `claim` | `002d3e81bc87d5be670fa6c8090e843bd59f65abf7f815dc71c3bcb1f4dcf1eb` |
| 14 | `heir_b` | `claim` | `6fae14d540f73f5a0ad18ab58cb8b402d0df5d946d0efd57e69024dc458bae61` |

### Final balances (base units, 7 decimals)

- Heir A: before `100000000000`, after `100174990704`, delta `174990704`, claimed `175000000`
- Heir B: before `100000000000`, after `100074990349`, delta `74990349`, claimed `75000000`
- Net deltas are claim entitlement minus each beneficiary's Stellar network fee.

## Responsive, keyboard and runtime checks

After the production build, a Chromium Playwright check loaded 9 public/entry routes (`/`, `/how-it-works`, `/security`, `/faq`, `/docs`, `/privacy`, `/terms`, `/verify`, `/dashboard`) at 3 viewports — mobile 375×812, tablet 768×1024, desktop 1440×900 — for **27 page/viewport checks**.

Initial run found two real layout defects: a long unbroken contract id overflowed mobile `StatusBanners`, and the desktop nav appeared at 768 px causing 24 px overflow. Fixed by wrapping contract/RPC ids (`break-all`) and moving the desktop nav breakpoint to `lg` with the scrollable mobile nav below `lg`.

Final run results:

- Horizontal overflow greater than 1 px: **0/27**
- Uncaught browser page errors: **0**
- Exactly one `<h1>` and one `<main>` per page: **27/27**
- `lang="en"` present: **27/27**
- Buttons without accessible text/name: **0**; form fields without labels: **0**
- Skip link present on every page and focused by the first `Tab` press: **27/27**
- Local production navigation timing: average `load` 189–202 ms per viewport (max 307 ms); average `load`→`networkidle` 782 ms (max 926 ms). First `/` visit transferred 18 JS chunks (~420 KB) on localhost; these are local measurements, not field/lab Lighthouse scores.

## Performance and build footprint

Next.js build route output (configured Testnet build):

| Route | Route size | First Load JS |
|---|---|---|
| `/` | 1 kB | 373 kB |
| `/beneficiaries` | 3.85 kB | 385 kB |
| `/dashboard` | 7.73 kB | 380 kB |
| `/docs`, `/faq`, `/how-it-works`, `/security` | 172 B each | 106 kB |
| `/privacy`, `/terms` | 134 B each | 103 kB |
| `/inherit/[id]` | 6.48 kB | 383 kB |
| `/vault/[id]` | 10.4 kB | 387 kB |
| `/vault/new` | 9.93 kB | 391 kB |
| `/verify` | 4.41 kB | 376 kB |
| `/verify/[id]` | 5.96 kB | 378 kB |
| `/_not-found` | 134 B | 103 kB |
| shared JS | — | 103 kB |

`next build` reports 19.9 s compile and 14/14 static pages generated. The Stellar/Soroban SDK is the dominant client bundle contributor; public content pages stay at ~106 kB first-load JS. No images/fonts are loaded from third-party hosts.


## Failed scenarios and fixes during verification

Issues discovered by running the real Testnet browser suite and fixed at the root cause:

1. **Non-owner vault load failed with "Vault not found".** `get_claims`/`get_beneficiaries`/`get_guardians` return Soroban page objects `{items, meta}`, while decoders expected bare arrays; `ContractReadError` also dropped contract error codes. Added page unwrapping, preserved error code `2` (`VaultNotFound`) for repository not-found mapping, and made `useVaultById.notFound` require absence of a load error. Covered by `contract-decode.test.ts`.
2. **Guardian threshold approval appeared to activate the vault prematurely.** `deriveVaultState` promoted status to Triggered using computed conditions before the separate permissionless `activate_vault` transaction. Fixed so on-chain status stays Active/Grace until `activatedAt`/Triggered; added explicit "Activation conditions are met" notice and updated tests/E2E expectations. Claims remain unavailable until actual activation.
3. **Beneficiary claim dialog closed immediately on a fresh shared `/inherit/[id]` page.** A concurrent owner-scoped `get_vaults_by_owner` refresh returned `[]` and replaced the vault fetched by id, unmounting `ClaimPanel`. Added `mergeFetchedVaults` (`src/hooks/vaultCache.ts`) preserving explicitly fetched vaults across list refreshes, with unit tests.
4. **Stale local-clone excludes and Playwright artifacts** were cleaned from `tsconfig.json`/`eslint.config.mjs` and added to `.gitignore`; see `FRONTEND_REPOSITORY_CLEANUP_REPORT.md`.

## Known warnings / residual test gaps

- Local machine used Node 24; CI pins Node 20 via `.nvmrc`/`setup-node`. Application code targets Node `>=20`.
- E2E covers the end-to-end Testnet lifecycle and wrong-network blocking; it is network-dependent and run manually in CI via `workflow_dispatch`.
- No automated axe/Lighthouse audit is included; accessibility checks rely on semantic markup, keyboard/focus management in components and the automated responsive/accessibility smoke checks recorded below.
