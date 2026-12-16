# Frontend Repository Cleanup Report

## 1. Original repository inventory

Inspected the entire working tree before cleanup: tracked files from Git, untracked files, root dotfiles/configs, source tree, contracts snapshot, vendor tarball, tests, docs, CI and ignored/generated artifacts.

| Area | Contents at audit |
|---|---|
| `src/app/` | 14 route pages (`/`, `/dashboard`, `/vault/new`, `/vault/[id]`, `/beneficiaries`, `/inherit/[id]`, `/verify`, `/verify/[id]`, `/how-it-works`, `/security`, `/faq`, `/docs`, `/privacy`, `/terms`), `/api/client-errors` route, `layout.tsx`, `providers.tsx`, `error.tsx`, `loading.tsx`, `not-found.tsx`, `globals.css` |
| `src/components/` | `ui/` primitives, `layout/` (including `ClientErrorMonitor`), `wallet/`, `vault/` (including `wizard/` and `PendingSetupPanel`), `beneficiaries/`, `guardians/`, `claims/`, `dashboard/` |
| `src/hooks/` | `useVault.tsx`, `useWallet`, `useBeneficiaries`, `useBeneficiaryVaults`, `useCountdown` (+ test) |
| `src/lib/` | `monitoring.ts`, `security/csp.ts`, `sdk/heirvault.ts`, `stellar/` (network, config, client, contract reads/decode, explorer, transactions, wallet + tests), `vault/` (types, calculations, validation, deployment resume, repository, strkey, fixtures + tests), `cn`, `format` |
| `src/proxy.ts` | Next.js 16 request proxy attaching per-request CSP nonce |
| `contracts/` | `deployed-testnet.json` manifest and `heirvault-contract-spec.json` ABI/interface snapshot — consumed by frontend read decoding and tests |
| `vendor/` | `heirvault-sdk-0.1.0.tgz` — packaged official SDK dependency (`package.json` uses `file:vendor/...`) |
| `tools/` | `heirvault-sdk-csp-loader.cjs` — narrow build loader rewriting only the SDK's optional Freighter `new Function` import helper for strict CSP |
| `e2e/`, `playwright.config.ts` | Playwright Testnet lifecycle spec and Playwright support shim/fixtures |
| `docs/` | Frontend audits, architecture, privacy, test/deployment/readiness/benchmark/cleanup reports and E2E evidence JSON |
| `.github/workflows/ci.yml` | Frontend typecheck/lint/audit/unit-test/build CI plus manual Testnet E2E job |
| Root config | `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `vitest.setup.ts`, `.env.example`, `.env.production`, `.nvmrc`, `.gitignore`, `README.md` |
| Generated/ignored | `.next/`, `node_modules/`, `tsconfig.tsbuildinfo`, `test-results/` |

No Rust/Soroban contract source, contract deployment CLI project, duplicate SDK source, backend service, experimental app, or abandoned standalone script was present in the repository tree. Previous repository history already had those removed; this cleanup verified imports, scripts, CI and environment usage to ensure nothing frontend-required was mistaken for out-of-scope material.

## 2. Classification of retained material

### A. Frontend core — retained
- `src/app/**` (routes, layouts, error/loading/not-found, global styles).
- `src/components/**` (UI primitives and feature components; all are imported by pages/tests — checked with an import scan; no dead components found).
- `src/hooks/**` (wallet/vault/beneficiary/countdown state).
- `src/lib/vault/**`, `src/lib/cn.ts`, `src/lib/format.ts` (domain calculations, validation, StrKey checks, repository/overlay, deterministic dev/test fixtures).
- `src/lib/stellar/explorer.ts`, `transactions.ts` (presentation/URL helpers and UI transaction state vocabulary).

### B. Frontend integration — retained
- `src/lib/sdk/heirvault.ts` — single adapter to official `heirvault-sdk` (`HeirVaultClient` configuration, wallet signer bridge, re-exported SDK helpers/errors). No contract ABI/write implementation is duplicated here.
- `src/lib/stellar/network.ts`, `config.ts`, `client.ts`, `contract.ts`, `wallet.ts` — network/env config, cached RPC/Horizon clients, SDK read decoding/mapping, Freighter adapter. `client.ts` only creates RPC/Horizon connections and health/balance probes; it does not implement contract logic.
- `src/lib/security/csp.ts`, `src/proxy.ts`, `src/lib/monitoring.ts`, `src/app/api/client-errors/route.ts`, `src/components/layout/ClientErrorMonitor.tsx` — frontend security headers/nonces and sanitized same-origin diagnostics; no backend user store.
- `src/components/wallet/**`, `src/components/vault/TransactionHistoryTable.tsx`, `src/components/vault/PendingSetupPanel.tsx`, `src/components/ui/TxStatus.tsx` — wallet UI, transaction presentation and partial-deployment resume UI.
- `vendor/heirvault-sdk-0.1.0.tgz` — packaged official SDK dependency vendored for standalone CI/Vercel builds; not source code of the SDK and not a duplicate implementation.
- `tools/heirvault-sdk-csp-loader.cjs` — build-time CSP compatibility shim for one SDK `new Function` helper; not a SDK fork.
- `contracts/deployed-testnet.json`, `contracts/heirvault-contract-spec.json` — frontend deployment defaults, verification manifest and ABI test fixture; no contract implementation.
- `playwright.config.ts`, `e2e/support.ts` — Playwright configuration and protocol-level Freighter test shim; test-only helper, not production wallet code.
- `.env.example`, `.env.production` — public build-time environment reference and public Testnet defaults (no secrets).

### C. Frontend testing — retained
- Co-located unit/component tests under `src/**/*.test.ts(x)`.
- `e2e/full-lifecycle.spec.ts`, `e2e/support.ts`, `playwright.config.ts`.
- `src/lib/vault/mock-data.ts` and `src/lib/vault/test-factories.ts` — deterministic, key-free fixtures used by tests and the explicit `NEXT_PUBLIC_ENABLE_DEV_FIXTURES=true` demo mode.
- `docs/frontend-e2e-evidence.json`, `docs/frontend-playwright-results.json` — recorded Testnet E2E evidence generated by Playwright.

### D. Frontend infrastructure — retained
- `next.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `vitest.setup.ts`.
- `package.json`, `package-lock.json`, `.nvmrc`, `.gitignore`.
- `.github/workflows/ci.yml`.
- No Vercel config file exists; deployment uses build-time `NEXT_PUBLIC_*` env vars documented in README.

### E. Frontend documentation — retained
- `README.md`, `docs/FRONTEND_ARCHITECTURE.md`, `docs/FRONTEND_BASELINE_AUDIT.md`, `docs/FRONTEND_PRIVACY_REVIEW.md`, `docs/FRONTEND_SECURITY_REVIEW.md`, `docs/FRONTEND_TEST_REPORT.md`, `docs/SOROWILL_FRONTEND_BENCHMARK.md`, `docs/FRONTEND_DEPLOYMENT_REPORT.md`, `docs/FRONTEND_PRODUCTION_READINESS.md`, `docs/FRONTEND_REPOSITORY_CLEANUP_REPORT.md`, `docs/COMPATIBILITY.md`, `docs/RELEASE.md`.

## 3. Removed / cleaned material

| Item | Location | Purpose | Reason for removal |
|---|---|---|---|
| Stale local-clone TypeScript excludes | `tsconfig.json` entries `heirvault-app-local`, `heirvault-contracts-local` | Leftover excludes for external repository clones used during earlier audits | Directories do not exist in this repository and are not part of frontend configuration |
| Stale local-clone ESLint ignores | `eslint.config.mjs` ignores/comment for `heirvault-app-local/**`, `heirvault-contracts-local/**` | Leftover reference to external audit clones | Same; replaced with ignores for Playwright artifact directories |
| Playwright artifacts directory | `test-results/` (untracked generated output) | Failed-run screenshots/traces | Generated test output must not be committed; added to `.gitignore` alongside `playwright-report/` |
| TypeScript incremental build info | `tsconfig.tsbuildinfo` (ignored generated file) | Local build cache | Obsolete generated artifact; already ignored and removed after verification |

No source file, component, route, test, contract snapshot or SDK dependency was removed because each was verified as used by the frontend, its tests, CI or deployment. No migration to another repository was needed or attempted; the repository already contains no code that belongs exclusively to `heirvault-contracts` or `heirvault-sdk`.

## 4. Dependency audit

Audited `package.json` and `package-lock.json` against imports and tooling:

- **Runtime dependencies:** `next`, `react`, `react-dom`, `@stellar/freighter-api`, `@stellar/stellar-sdk`, `heirvault-sdk` (vendored tarball). All are imported/used.
- **Dev/test/build dependencies:** TypeScript, ESLint + `@eslint/eslintrc` + `eslint-config-next` (via ESLint flat config extension), Tailwind/PostCSS/Autoprefixer, Vitest + `@vitejs/plugin-react` + jsdom + Testing Library packages, Playwright, React/Node type packages. All are required by configs/tests/build; no package used only by removed experiments was found.
- **Removed dependencies:** none confirmed unused. `@testing-library/dom` is retained as the required peer/runtime test dependency for React Testing Library usage.
- Lockfile regenerated/validated via `npm ci` compatibility in verification.

## 5. Final repository structure

```
HeirVault-app/
├── .github/workflows/ci.yml
├── .env.example, .gitignore, .nvmrc
├── README.md
├── contracts/                 # frontend Testnet manifest + ABI snapshot (not contract source)
├── docs/                      # frontend reports, architecture, compatibility, release, evidence
├── e2e/                       # Playwright Testnet journey tests
├── src/
│   ├── app/                   # Next.js routes/chrome + same-origin diagnostics API
│   ├── components/            # ui, layout, wallet, vault, beneficiaries, guardians, claims, dashboard
│   ├── hooks/                 # React state hooks
│   ├── lib/                   # sdk adapter, security, monitoring, stellar integration, vault domain
│   └── proxy.ts               # per-request CSP nonce proxy
├── tools/                     # narrow SDK CSP build loader
├── vendor/heirvault-sdk-0.1.0.tgz
├── next.config.ts, playwright.config.ts, vitest.config.ts
├── eslint.config.mjs, postcss.config.mjs, tailwind.config.ts, tsconfig.json
├── package.json, package-lock.json
```

The existing feature-oriented `src/components/<feature>` layout was retained instead of renaming to `src/features/*`; renaming would be churn with no functional benefit and the current grouping is already feature-separated without duplicate components.

## 6. Cleanup verification checklist

- [x] No unrelated smart contract implementation remains in this repository.
- [x] No duplicate SDK implementation remains; official SDK is consumed via adapter/vendored package.
- [x] No unrelated backend project or experimental app remains.
- [x] No unused npm dependency confirmed; all audited as used by configs/source/tests.
- [x] No dead frontend components found in import scan (Next.js route/special files intentionally have no direct imports).
- [x] Imports/routes verified by typecheck, lint, unit/component tests, production build and real Testnet browser E2E (23 test files / 216 passed + 3 opt-in skipped; `npm audit` 0 vulnerabilities; build passed; Playwright 2/2 passed on vault #16; 36/36 responsive/accessibility smoke clean; full details in `FRONTEND_TEST_REPORT.md`).
- [x] Required `NEXT_PUBLIC_*` env variables preserved and documented; `.env.example`/`.env.production` updated with `NEXT_PUBLIC_ENABLE_ERROR_REPORTING` (public config only, no secrets).
- [x] CI workflow and Playwright config remain valid; manual E2E workflow retained.
- [x] Frontend functionality preserved; no feature removed.
- [x] Blockchain integration retained (SDK writes, RPC reads, wallet network guard, public verification).
- [x] Documentation updated to final structure.

## 7. Remaining cleanup concerns

- Generated evidence files (`docs/frontend-e2e-evidence.json`, `docs/frontend-playwright-results.json`) have been refreshed from the successful Testnet run (vault #16, 14 transactions, 14/14 checks) and should be committed; generated `test-results/`, `playwright-report/` and `tsconfig.tsbuildinfo` remain ignored and are removed after verification.
- Dependency audits now report 0 vulnerabilities in production and full trees after the Next.js 16/React 19.3/Vitest 5 upgrade and `toml` override; continue routine audit monitoring in CI (`npm audit --audit-level=high`).
- The fresh Vercel production deployment from commit `935223b` was live-verified configured against Testnet (`Connected to Stellar Testnet`, nonce CSP/security headers, `/verify/16`/`/vault/16`/`/inherit/16` rendering vault #16 `Completed`, mobile overflow 0, diagnostic endpoint 204/403); Vercel project env vars were not set via API because credentials were unavailable, so public `.env.production` defaults are used; see `FRONTEND_DEPLOYMENT_REPORT.md` and `FRONTEND_PRODUCTION_READINESS.md`.
- No migration to contracts/SDK repositories was performed because none was authorized or needed; preserve separation by keeping contract/SDK changes in their own repositories.
